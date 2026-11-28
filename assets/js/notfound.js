/* Страница 404: адрес, подсказка для несуществующего дня, кнопка «Продолжить» по прогрессу. */
(function () {
  "use strict";
  var A = window.Acad;
  var $ = function (sel) { return document.querySelector(sel); };

  /* Адрес относительно корня сайта (корень уже стоит в <base>) */
  var base = new URL(document.baseURI).pathname;
  var path = decodeURIComponent(location.pathname);
  if (path.indexOf(base) === 0) path = "/" + path.slice(base.length);
  $("#cellPath").textContent = path;
  $("#cellPath").title = path;

  /* /day/0/, /day/25/, /day/abc/ — подскажем, что дней 21 */
  var m = /^\/day\/([^/]*)/i.exec(path);
  var hint = $("#nfHint");
  if (m) {
    hint.textContent = "В курсе 21 день: страницы от /day/1/ до /day/21/. Все дни — в программе курса.";
    hint.hidden = false;
  }

  Promise.all([A.getJSON("data/course.json"), A.getJSON("i18n/ru.json")]).then(function (r) {
    var course = r[0], dict = r[1];
    A.renderStamp(course, dict, A.load());
    $("#cmdline").textContent = A.t(dict, "cmdNotFound", { path: path });
  }).catch(function () { /* Без данных курса остаются кнопка «Начать с дня 1» и ссылки на разделы */ });
})();
