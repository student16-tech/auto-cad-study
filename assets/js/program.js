/* «Программа курса»: штамп, фильтр по неделям, переход к сегодняшнему дню. */
(function () {
  "use strict";
  var A = window.Acad;
  var $ = function (sel) { return document.querySelector(sel); };
  var course = null, dict = {};
  var filter = "all";
  var tabs = document.querySelectorAll("[data-filter]");

  /* Неделя из адреса: program/#week-2 */
  function filterFromHash() {
    var m = /^#week-([1-3])$/.exec(location.hash);
    return m ? m[1] : "all";
  }

  function render() {
    var s = A.load();
    var c = A.renderStamp(course, dict, s);
    $("#toToday").hidden = !(c.ti >= 0 && c.ti < c.total);
    $("#plan").innerHTML = A.renderPlan(course, dict, s, { level: 3, detail: true });
    applyFilter(false);
  }

  function applyFilter(announce) {
    tabs.forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-filter") === filter)); });
    document.querySelectorAll("#plan .week").forEach(function (w) {
      w.hidden = filter !== "all" && w.getAttribute("data-week") !== filter;
    });
    var list = filter === "all" ? course.days : course.days.filter(function (d) { return String(d.week) === filter; });
    $("#cmdline").textContent = filter === "all" ? A.t(dict, "cmdProgramAll") :
      A.t(dict, "cmdProgram", { w: filter, from: list[0].n, to: list[list.length - 1].n });
    if (announce) {
      $("#filterMsg").textContent = A.t(dict, "filterShown", {
        what: filter === "all" ? dict.filterAll : A.t(dict, "week", { n: filter }) + " — " + course.weeks[filter]
      });
    }
  }

  function setFilter(value, announce) {
    filter = value;
    var hash = value === "all" ? "" : "#week-" + value;
    if (location.hash !== hash) history.replaceState(null, "", location.pathname + location.search + hash);
    applyFilter(announce);
  }

  tabs.forEach(function (b) {
    b.addEventListener("click", function () { setFilter(b.getAttribute("data-filter"), true); });
  });

  $("#toToday").addEventListener("click", function () {
    var s = A.load(), ti = A.todayIndex(s);
    var d = course.days[ti];
    if (!d) return;
    if (filter !== "all" && filter !== String(d.week)) setFilter(String(d.week), true);
    var link = document.getElementById("day-" + d.n);
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    link.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
    link.focus({ preventScroll: true });
  });

  window.addEventListener("hashchange", function () { if (course) { filter = filterFromHash(); applyFilter(true); } });

  Promise.all([A.getJSON("data/course.json"), A.getJSON("i18n/ru.json")]).then(function (r) {
    course = r[0]; dict = r[1];
    filter = filterFromHash();
    render();
    window.addEventListener("storage", function (e) { if (e.key === A.KEY) render(); });
  }).catch(function () {
    $("#plan").innerHTML = '<p class="ak-panel plan-error" role="alert">Не удалось загрузить программу курса. Обновите страницу.</p>';
  });
})();
