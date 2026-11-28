/* «Справочники»: поиск по шпаргалке команд, версия курса и журнал обновлений. */
(function () {
  "use strict";
  var A = window.Acad;
  var $ = function (sel) { return document.querySelector(sel); };
  var dict = {};

  /* ── Поиск по командам ── */
  var rows = Array.prototype.slice.call(document.querySelectorAll(".cmd-list li"));
  var groups = Array.prototype.slice.call(document.querySelectorAll(".cmd-group"));
  rows.forEach(function (li) { li.setAttribute("data-text", li.textContent.toLowerCase()); });
  $("#cellCmds").textContent = rows.length;

  function filterCmds() {
    var q = $("#cmdFilter").value.trim().toLowerCase();
    var shown = 0;
    rows.forEach(function (li) {
      var ok = !q || li.getAttribute("data-text").indexOf(q) !== -1;
      li.hidden = !ok;
      if (ok) shown++;
    });
    groups.forEach(function (g) { g.hidden = !g.querySelector("li:not([hidden])"); });
    $("#cmdMsg").textContent = !q ? "" :
      shown ? A.t(dict, "cmdFound", { n: shown }) : A.t(dict, "cmdNone", { q: $("#cmdFilter").value.trim() });
  }
  $("#cmdFilter").addEventListener("input", filterCmds);

  /* ── Версия и журнал ── */
  Promise.all([A.getJSON("data/course.json"), A.getJSON("i18n/ru.json")]).then(function (r) {
    var course = r[0]; dict = r[1];
    var upd = A.parseISO(course.updated);
    $("#cellVersion").textContent = course.version;
    $("#cellUpdated").textContent = upd ? A.fmt(upd) : "—";
    $("#updLog").innerHTML = (course.log || []).map(function (e) {
      var d = A.parseISO(e.date);
      return '<li><time datetime="' + A.esc(e.date) + '">' + (d ? A.fmt(d) : A.esc(e.date)) + "</time><span>" + A.esc(e.text) + "</span></li>";
    }).join("");
    filterCmds();
  }).catch(function () {
    $("#updLog").innerHTML = '<li class="plan-error" role="alert"><span>Не удалось загрузить журнал. Обновите страницу.</span></li>';
  });
})();
