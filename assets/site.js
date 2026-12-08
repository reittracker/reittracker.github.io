// RE13F: sortable tables, tabs, sector filter, search. No dependencies.
(function () {
  // ---- Sortable tables -------------------------------------------------
  function cellKey(td) {
    var v = td.getAttribute("data-v");
    if (v === null) v = td.textContent.trim();
    var n = parseFloat(v);
    return isNaN(n) || !/^-?[\d.eE+-]+$/.test(v) ? v.toLowerCase() : n;
  }
  document.querySelectorAll("table.sortable").forEach(function (table) {
    var ths = table.querySelectorAll("thead th");
    ths.forEach(function (th, i) {
      th.addEventListener("click", function () {
        var numeric = th.classList.contains("n");
        var asc = th.classList.contains("desc") ? true : th.classList.contains("asc") ? false : !numeric;
        ths.forEach(function (h) { h.classList.remove("asc", "desc"); });
        th.classList.add(asc ? "asc" : "desc");
        var body = table.tBodies[0];
        var rows = Array.prototype.slice.call(body.rows);
        rows.sort(function (a, b) {
          var x = cellKey(a.cells[i]), y = cellKey(b.cells[i]);
          if (typeof x !== typeof y) { x = String(x); y = String(y); }
          return (x < y ? -1 : x > y ? 1 : 0) * (asc ? 1 : -1);
        });
        rows.forEach(function (r) { body.appendChild(r); });
      });
    });
  });

  // ---- Download CSV under each main table --------------------------------
  // Built from the table on the page, in its current sort order. Numbers are written so Excel reads
  // them as numbers: "5.00%" stays a percentage, "$9.03B" becomes the full dollar figure.
  function csvCell(td, unit) {
    var t = td.textContent.replace(/\s+/g, " ").trim(), v = td.getAttribute("data-v"), m;
    if (/^[+-]?[\d,.]+%$/.test(t)) return t.replace(/,/g, "");
    if ((m = t.match(/^([+-]?[\d,.]+) pts$/))) { unit.pts = 1; return m[1].replace(/,/g, ""); }
    if (/^\$[\d,.]+[KMB]?$/.test(t) && v !== null && !isNaN(parseFloat(v))) { unit.usd = 1; return String(Math.round(parseFloat(v))); }
    if (/^[+-]?[\d,]+(\.\d+)?$/.test(t)) return t.replace(/,/g, "");
    return t;
  }
  function csvQuote(s) { return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
  document.querySelectorAll("table.grid.sortable").forEach(function (table) {
    if (table.tBodies[0].rows.length < 5) return;
    var wrap = table.closest(".tw") || table, link = document.createElement("p");
    link.className = "csvdl";
    link.innerHTML = '<a href="#">Download CSV</a>';
    wrap.parentNode.insertBefore(link, wrap.nextSibling);
    link.querySelector("a").addEventListener("click", function (e) {
      e.preventDefault();
      var heads = Array.prototype.map.call(table.tHead.rows[0].cells, function (th) { return th.textContent.trim(); });
      // Leave out columns that are only a small chart (nothing to put in a spreadsheet).
      var keep = heads.map(function (h, i) {
        return Array.prototype.some.call(table.tBodies[0].rows, function (tr) { return tr.cells[i] && tr.cells[i].textContent.trim(); });
      });
      var units = heads.map(function () { return {}; }), body = [];
      Array.prototype.forEach.call(table.tBodies[0].rows, function (tr) {
        if (tr.style.display === "none") return;   // respects the sector filter
        var cells = [];
        Array.prototype.forEach.call(tr.cells, function (td, i) { if (keep[i]) cells.push(csvQuote(csvCell(td, units[i]))); });
        body.push(cells.join(","));
      });
      var head = heads.map(function (h, i) { return h + (units[i].pts ? " (pts)" : units[i].usd ? " ($)" : ""); })
        .filter(function (h, i) { return keep[i]; }).map(csvQuote).join(",");
      var lines = [head].concat(body);
      var page = location.pathname.split("/").pop().replace(/\.html$/, "") || "index";
      var pane = table.closest(".pane");
      var name = page + (pane ? "-" + pane.id : "") + ".csv";
      var blob = new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = name;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    });
  });

  // ---- Tabs ---------------------------------------------------------------
  var tabBars = document.querySelectorAll(".tabs");
  tabBars.forEach(function (bar) {
    var links = bar.querySelectorAll("a[data-tab]");
    function show(id) {
      var found = false;
      links.forEach(function (a) {
        var on = a.getAttribute("data-tab") === id;
        a.classList.toggle("on", on);
        var pane = document.getElementById(a.getAttribute("data-tab"));
        if (pane) pane.classList.toggle("on", on);
        found = found || on;
      });
      return found;
    }
    links.forEach(function (a) {
      a.addEventListener("click", function (e) {
        e.preventDefault();
        var id = a.getAttribute("data-tab");
        show(id);
        history.replaceState(null, "", "#" + id);
      });
    });
    var hash = location.hash.replace("#", "");
    if (!hash || !show(hash)) show(links[0].getAttribute("data-tab"));
    // Links elsewhere on the page to one of these tabs (e.g. the summary cards on a REITs page).
    window.addEventListener("hashchange", function () {
      var h = location.hash.replace("#", "");
      if (h && show(h)) bar.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });

  // A REITs stock page opened on a tracker's tab (#buybacks): stay at the top, where the summary is.
  if (document.querySelector(".cards") && location.hash) {
    window.addEventListener("load", function () { setTimeout(function () { window.scrollTo(0, 0); }, 30); });
  }

  // ---- Hover tooltips for chart points (data-tip) --------------------------
  var tip = null;
  function showTip(e) {
    var t = e.target.closest ? e.target.closest("[data-tip]") : null;
    if (!t) { if (tip) tip.style.display = "none"; return; }
    if (!tip) { tip = document.createElement("div"); tip.id = "tip"; document.body.appendChild(tip); }
    var r = t.getBoundingClientRect();
    tip.textContent = t.getAttribute("data-tip");
    tip.style.left = (r.left + r.width / 2) + "px";
    tip.style.top = r.top + "px";
    tip.style.display = "block";
  }
  document.addEventListener("mouseover", showTip);
  document.addEventListener("click", showTip);
  window.addEventListener("scroll", function () { if (tip) tip.style.display = "none"; }, { passive: true });

  // ---- Line chart with series picker (Sectors > History) ------------------
  // Colors come from a colorblind-checked categorical palette and stick to a series while it is
  // shown, so turning one line off never repaints the others.
  // Every pair of these five passes the colorblind check (any five can be on screen together).
  var SLOTS = ["#257de0", "#00b894", "#f2a600", "#008a17", "#ec4647"];
  var SVGNS = "http://www.w3.org/2000/svg";
  function el(name, attrs, parent) {
    var e = document.createElementNS(SVGNS, name);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function niceMax(v) {
    if (v <= 0) return 0.01;
    var p = Math.pow(10, Math.floor(Math.log10(v))), steps = [1, 2, 2.5, 5, 10];
    for (var i = 0; i < steps.length; i++) if (steps[i] * p >= v) return steps[i] * p;
    return 10 * p;
  }
  function pctTxt(v, d) { return (v * 100).toFixed(d) + "%"; }
  document.querySelectorAll(".lc").forEach(function (box) {
    var qs = JSON.parse(box.getAttribute("data-q"));
    var series = JSON.parse(box.getAttribute("data-s"));
    var byName = {}; series.forEach(function (s) { byName[s.n] = s; });
    var color = {};   // name -> slot color, for shown series only
    var chips = box.parentNode.querySelectorAll(".chip");
    var note = box.parentNode.querySelector(".chipnote");
    function freeSlot() {
      var used = Object.keys(color).map(function (n) { return color[n]; });
      for (var i = 0; i < SLOTS.length; i++) if (used.indexOf(SLOTS[i]) < 0) return SLOTS[i];
      return null;
    }
    JSON.parse(box.getAttribute("data-on")).forEach(function (n) { if (byName[n]) color[n] = freeSlot(); });
    var tipBox = document.createElement("div"); tipBox.className = "lctip"; box.appendChild(tipBox);
    var hoverI = -1;

    function shown() { return series.filter(function (s) { return color[s.n]; }); }
    function syncChips() {
      chips.forEach(function (c) {
        var n = c.getAttribute("data-n"), on = !!color[n];
        c.setAttribute("aria-pressed", on ? "true" : "false");
        c.querySelector("i").style.background = on ? color[n] : "";
      });
    }
    function draw() {
      var old = box.querySelector("svg"); if (old) box.removeChild(old);
      var W = box.clientWidth, narrow = W < 520, H = narrow ? 230 : 300;
      var m = { l: 44, r: 14, t: 12, b: 28 };
      var svg = el("svg", { width: W, height: H, viewBox: "0 0 " + W + " " + H });
      box.insertBefore(svg, tipBox);
      var S = shown(), max = 0;
      S.forEach(function (s) { s.v.forEach(function (v) { if (v > max) max = v; }); });
      var top = niceMax(max || 0.01), pw = W - m.l - m.r, ph = H - m.t - m.b;
      function x(i) { return m.l + (qs.length === 1 ? pw / 2 : i * pw / (qs.length - 1)); }
      function y(v) { return m.t + ph - (v / top) * ph; }
      var ticks = 4, dec = top / ticks * 100 < 1 ? 1 : 0;
      for (var t = 0; t <= ticks; t++) {
        var v = top * t / ticks, yy = y(v);
        el("line", { x1: m.l, x2: W - m.r, y1: yy, y2: yy, class: t === 0 ? "lcbase" : "lcgrid" }, svg);
        el("text", { x: m.l - 6, y: yy + 4, class: "lcax", "text-anchor": "end" }, svg).textContent = pctTxt(v, dec);
      }
      qs.forEach(function (q, i) {
        if (narrow && i % 2 && i !== qs.length - 1) return;
        var a = i === 0 ? "start" : i === qs.length - 1 ? "end" : "middle";
        el("text", { x: x(i), y: H - 8, class: "lcax", "text-anchor": a }, svg).textContent = q;
      });
      if (hoverI >= 0) el("line", { x1: x(hoverI), x2: x(hoverI), y1: m.t, y2: m.t + ph, class: "lccross" }, svg);
      S.forEach(function (s) {
        el("polyline", { points: s.v.map(function (v, i) { return x(i) + "," + y(v); }).join(" "),
                         stroke: color[s.n], class: "lcline" }, svg);
        s.v.forEach(function (v, i) {
          if (hoverI === i || qs.length <= 8)
            el("circle", { cx: x(i), cy: y(v), r: hoverI === i ? 5 : 3.5, fill: color[s.n], class: "lcdot" }, svg);
        });
      });
      if (!S.length) {
        el("text", { x: m.l + pw / 2, y: m.t + ph / 2, class: "lcax", "text-anchor": "middle" }, svg).textContent =
          "Pick a sector below to draw its line";
      }
      // Hover / touch: snap to the nearest quarter.
      var hit = el("rect", { x: m.l - 10, y: 0, width: pw + 20, height: H, fill: "transparent" }, svg);
      function move(e) {
        var r = svg.getBoundingClientRect(), px = e.clientX - r.left;
        var i = Math.round((px - m.l) / (pw / Math.max(qs.length - 1, 1)));
        i = Math.max(0, Math.min(qs.length - 1, i));
        if (i !== hoverI) { hoverI = i; draw(); }
        showTip(r, x(i));
      }
      hit.addEventListener("pointermove", move);
      hit.addEventListener("pointerdown", move);
      hit.addEventListener("pointerleave", function () { hoverI = -1; tipBox.style.display = "none"; draw(); });
      function showTip(r, px) {
        if (!S.length || hoverI < 0) { tipBox.style.display = "none"; return; }
        var rows = S.slice().sort(function (a, b) { return b.v[hoverI] - a.v[hoverI]; });
        tipBox.innerHTML = "<b>" + qs[hoverI] + "</b>" + rows.map(function (s) {
          return '<div><i style="background:' + color[s.n] + '"></i><span>' +
            s.n.replace(/&/g, "&amp;").replace(/</g, "&lt;") + "</span><em>" + pctTxt(s.v[hoverI], 2) + "</em></div>";
        }).join("");
        tipBox.style.display = "block";
        var tw = tipBox.offsetWidth, left = px + 14;
        if (left + tw > W) left = px - tw - 14;
        tipBox.style.left = Math.max(0, left) + "px";
        tipBox.style.top = m.t + "px";
      }
    }
    chips.forEach(function (c) {
      c.addEventListener("click", function () {
        var n = c.getAttribute("data-n");
        if (color[n]) { delete color[n]; }
        else {
          var slot = freeSlot();
          if (!slot) { if (note) note.classList.add("warn"); return; }
          color[n] = slot;
        }
        if (note) note.classList.remove("warn");
        syncChips(); draw();
      });
    });
    var clear = box.parentNode.querySelector(".chipclear");
    if (clear) clear.addEventListener("click", function () {
      color = {};
      if (note) note.classList.remove("warn");
      syncChips(); draw();
    });
    syncChips(); draw();
    var lastW = box.clientWidth;
    window.addEventListener("resize", function () { if (box.clientWidth !== lastW) { lastW = box.clientWidth; draw(); } });
    // The chart may start inside a hidden tab: draw again once it becomes visible.
    document.querySelectorAll(".tabs a[data-tab]").forEach(function (a) {
      a.addEventListener("click", function () { setTimeout(function () { lastW = box.clientWidth; draw(); }, 0); });
    });
  });

  // ---- Sector filter (Stocks page) -----------------------------------------
  var sel = document.getElementById("catfilter"), hidePlan = document.getElementById("hideplanned");
  function applyFilter() {
    var cat = sel ? sel.value : "", noPlan = hidePlan && hidePlan.checked;
    document.querySelectorAll("table.filterable tbody tr").forEach(function (tr) {
      var c = tr.cells[2] ? (tr.cells[2].getAttribute("data-v") || tr.cells[2].textContent.trim()) : "";
      var hide = (cat && c !== cat) || (noPlan && tr.querySelector(".plan"));
      tr.style.display = hide ? "none" : "";
    });
  }
  if (sel) sel.addEventListener("change", applyFilter);
  if (hidePlan) hidePlan.addEventListener("change", applyFilter);
  var params = new URLSearchParams(location.search);
  if (sel && params.get("sector")) { sel.value = params.get("sector"); applyFilter(); }

  // ---- Search -------------------------------------------------------------
  var q = document.getElementById("q"), res = document.getElementById("qres");
  // Each tracker searches only its own pages.
  var section = window.RE13F_SECTION || "13f", root = window.RE13F_ROOT || "";
  // The search list is fetched the first time someone uses the search box, not with every page.
  var idx = [], idxState = 0;
  function loadIdx() {
    if (idxState || !window.RE13F_IDX_URL) return;
    idxState = 1;
    var s = document.createElement("script");
    s.src = window.RE13F_IDX_URL;
    s.onload = function () {
      idx = (window.RE13F_INDEX || []).filter(function (it) { return it.x === "all" || (it.x || "13f") === section; });
      idxState = 2;
      if (q.value.trim()) q.dispatchEvent(new Event("input"));
    };
    s.onerror = function () { idxState = 0; };
    document.head.appendChild(s);
  }
  var notHeldText = { "13f": "Not held by any tracked manager", "funds": "Not held by any tracked fund",
                      "insiders": "No insider trades tracked" }[section] || "Not tracked";
  var pick = -1;
  function escTxt(t) { return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;"); }
  var extra = [];   // listed companies that no tracked manager holds (plain text, not links)
  var extraFirst = false;   // an exact ticker typed: its answer goes above looser name matches
  function render(list) {
    var links = list.map(function (it, i) {
      return '<a href="' + root + it.u + '"' + (i === pick ? ' class="sel"' : "") + ">" +
        escTxt(it.l) + "<span>" + (it.s || "") + "</span></a>";
    }).join(""), nh = extra.map(function (t) {
      return '<div class="nh">' + escTxt(t) + "<span>" + (t.indexOf("No match") === 0 ? "" : notHeldText) + "</span></div>";
    }).join("");
    res.innerHTML = extraFirst ? nh + links : links + nh;
    res.style.display = list.length || extra.length ? "block" : "none";
  }
  // SEC list of every listed ticker, fetched the first time someone uses the search box.
  var tickers = null, loading = false;
  function loadTickers() {
    if (tickers || loading) return;
    loading = true;
    fetch(root + "assets/tickers.json").then(function (r) { return r.json(); })
      .then(function (d) { tickers = d; if (q.value.trim()) q.dispatchEvent(new Event("input")); })
      .catch(function () { loading = false; });
  }
  function notHeld(s, list) {
    var out = [], up = s.toUpperCase();
    if (!tickers) return out;
    var heldT = {};
    idx.forEach(function (it) { if (it.t) heldT[it.t.toUpperCase()] = 1; });
    if (tickers[up] && !heldT[up]) out.push(up + " · " + tickers[up]);
    if (!list.length && !out.length && s.length >= 3) {
      for (var t in tickers) {
        if (tickers[t].toLowerCase().indexOf(s) >= 0 && !heldT[t]) { out.push(t + " · " + tickers[t]); if (out.length >= 3) break; }
      }
    }
    return out;
  }
  var current = [];
  if (q) {
    q.addEventListener("focus", function () { loadIdx(); loadTickers(); });
    q.addEventListener("input", function () {
      var s = q.value.trim().toLowerCase();
      pick = -1;
      loadIdx();
      loadTickers();
      if (!s) { current = []; extra = []; render(current); return; }
      current = idx.filter(function (it) { return (it.l + " " + (it.k || "")).toLowerCase().indexOf(s) >= 0; })
        .sort(function (a, b) {
          var as = a.l.toLowerCase().indexOf(s) === 0 ? 0 : 1, bs = b.l.toLowerCase().indexOf(s) === 0 ? 0 : 1;
          return as - bs || (b.o || 0) - (a.o || 0);
        }).slice(0, 12);
      extra = notHeld(s, current);
      extraFirst = !!(tickers && tickers[s.toUpperCase()] && extra.length);
      if (!current.length && !extra.length && tickers) extra = ['No match for "' + q.value.trim() + '"'];
      render(current);
    });
    q.addEventListener("keydown", function (e) {
      if (!current.length) return;
      if (e.key === "ArrowDown") { pick = Math.min(pick + 1, current.length - 1); render(current); e.preventDefault(); }
      else if (e.key === "ArrowUp") { pick = Math.max(pick - 1, 0); render(current); e.preventDefault(); }
      else if (e.key === "Enter") { location.href = root + current[Math.max(pick, 0)].u; }
      else if (e.key === "Escape") { current = []; render(current); }
    });
    document.addEventListener("click", function (e) { if (!res.contains(e.target) && e.target !== q) res.style.display = "none"; });
  }
})();
