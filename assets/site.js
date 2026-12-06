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
  });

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

  // ---- Sector filter (Stocks page) -----------------------------------------
  var sel = document.getElementById("catfilter");
  function applyFilter() {
    var cat = sel ? sel.value : "";
    document.querySelectorAll("table.filterable tbody tr").forEach(function (tr) {
      var c = tr.cells[2] ? tr.cells[2].getAttribute("data-v") : "";
      tr.style.display = (!cat || c === cat) ? "" : "none";
    });
  }
  if (sel) sel.addEventListener("change", applyFilter);
  var params = new URLSearchParams(location.search);
  if (sel && params.get("sector")) { sel.value = params.get("sector"); applyFilter(); }

  // ---- Search -------------------------------------------------------------
  var q = document.getElementById("q"), res = document.getElementById("qres");
  var idx = window.RE13F_INDEX || [], root = window.RE13F_ROOT || "";
  var pick = -1;
  function render(list) {
    res.innerHTML = list.map(function (it, i) {
      return '<a href="' + root + it.u + '"' + (i === pick ? ' class="sel"' : "") + ">" +
        it.l.replace(/&/g, "&amp;").replace(/</g, "&lt;") + "<span>" + (it.s || "") + "</span></a>";
    }).join("");
    res.style.display = list.length ? "block" : "none";
  }
  var current = [];
  if (q) {
    q.addEventListener("input", function () {
      var s = q.value.trim().toLowerCase();
      pick = -1;
      if (!s) { current = []; render(current); return; }
      current = idx.filter(function (it) { return (it.l + " " + (it.k || "")).toLowerCase().indexOf(s) >= 0; })
        .sort(function (a, b) {
          var as = a.l.toLowerCase().indexOf(s) === 0 ? 0 : 1, bs = b.l.toLowerCase().indexOf(s) === 0 ? 0 : 1;
          return as - bs || (b.o || 0) - (a.o || 0);
        }).slice(0, 12);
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
