/* Главная: штамп с прогрессом, выбор даты старта, план на 21 день. */
(function () {
  "use strict";
  var A = window.Acad;
  var $ = function (sel) { return document.querySelector(sel); };
  var course = null, dict = {};

  function render() {
    var s = A.load();
    var c = A.renderStamp(course, dict, s);
    var start = c.start, ti = c.ti;

    $("#cmdline").textContent =
      ti < 0 ? A.t(dict, "cmdStart", { date: A.fmt(start) }) :
      ti >= c.total ? A.t(dict, "cmdDone") :
      A.t(dict, "cmdDay", { n: ti + 1, title: course.days[ti].title });

    /* Дата старта: на первом визите — крупный блок, потом — компактная панель */
    $("#startSetup").hidden = !!s.start;
    $("#startPanel").hidden = !s.start;
    $("#startValue").textContent = A.fmt(start);
    document.querySelectorAll(".date-input").forEach(function (i) { if (document.activeElement !== i) i.value = A.toISO(start); });

    $("#plan").innerHTML = A.renderPlan(course, dict, s, { level: 3 });
  }

  /* Сохранение даты старта (оба варианта формы) */
  document.querySelectorAll(".date-form").forEach(function (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var input = form.querySelector(".date-input"), msg = form.parentNode.querySelector(".form-msg");
      var d = A.parseISO(input.value);
      if (!d) { msg.textContent = A.t(dict, "dateInvalid"); input.focus(); return; }
      var s = A.load(); s.start = A.toISO(d); A.save(s);
      render();
      var panelMsg = document.querySelector("#startPanel .form-msg");
      panelMsg.textContent = A.t(dict, "dateSaved");
      if (form.closest("#startSetup")) document.querySelector("#startPanel .date-input").focus();
    });
  });

  Promise.all([A.getJSON("data/course.json"), A.getJSON("i18n/ru.json")]).then(function (r) {
    course = r[0]; dict = r[1];
    render();
    window.addEventListener("storage", function (e) { if (e.key === A.KEY) render(); });
  }).catch(function () {
    $("#plan").innerHTML = '<p class="ak-panel plan-error" role="alert">Не удалось загрузить программу курса. Обновите страницу.</p>';
  });
})();
