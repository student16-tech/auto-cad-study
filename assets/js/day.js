/* Страница дня: материалы с отметками, отложенный плеер YouTube, практика, самопроверка, «Отметить день пройденным». */
(function () {
  "use strict";
  var A = window.Acad;
  var N = +document.documentElement.getAttribute("data-day");
  var $ = function (sel) { return document.querySelector(sel); };
  var course, dict, day, idx, justDone = false;
  var SRC = { a: "Autodesk", s: "SourceCAD", r: "RU" };

  var setMeter = A.setMeter;

  /* Строится один раз; при изменении прогресса обновляется через refresh() */
  function build() {
    var e = A.esc;
    var cmds = day.commands.map(function (c) { return '<code class="ak-code">' + e(c) + "</code>"; }).join("");
    var res = day.materials.map(function (m) {
      var video = "";
      if (m.youtube) {
        var watch = "https://www.youtube.com/watch?v=" + encodeURIComponent(m.youtube);
        video = (m.embed === false ? "" :
          '<span class="yt" data-yt="' + e(m.youtube) + '"><button type="button" class="yt-play" aria-label="' + e(A.t(dict, "playVideo", { title: m.title })) + '">' +
          '<img src="https://i.ytimg.com/vi/' + e(m.youtube) + '/hqdefault.jpg" alt="" loading="lazy" width="480" height="360">' +
          '<span class="yt-icon" aria-hidden="true">▶</span></button></span>') +
          '<a class="yt-open" href="' + e(watch) + '" target="_blank" rel="noopener">' + e(dict.openYouTube) + "</a>";
      }
      return '<li class="ak-res" data-id="' + e(m.id) + '">' +
        '<input type="checkbox" id="' + e(m.id) + '" aria-label="' + e(A.t(dict, "markSeen", { title: m.title })) + '">' +
        '<span class="ak-src">' + SRC[m.source] + "</span>" +
        '<span class="res-body"><a href="' + e(m.url) + '" target="_blank" rel="noopener">' + e(m.title) + "</a>" +
        (m.minutes ? ' <span class="ak-res-min">~' + m.minutes + " мин</span>" : "") +
        (m.note ? '<span class="ak-res-note">' + e(m.note) + "</span>" : "") + video + "</span></li>";
    }).join("");

    $("#dayBody").innerHTML =
      '<section class="day-block" aria-labelledby="bCmd"><h2 class="ak-block-title" id="bCmd">Команды и клавиши</h2><div class="chips">' + cmds + "</div></section>" +
      '<section class="day-block" aria-labelledby="bRes"><h2 class="ak-block-title" id="bRes">Материалы <span class="res-count" id="resCount"></span></h2>' +
        '<p class="note">' + e(dict.resHint) + '</p><ul class="res-list">' + res + "</ul></section>" +
      '<section class="day-block" aria-labelledby="bPr"><h2 class="ak-block-title" id="bPr">Практика</h2><ol class="tasks">' +
        day.practice.map(function (p) { return "<li>" + e(p) + "</li>"; }).join("") + "</ol></section>" +
      '<section class="day-block" aria-labelledby="bQ"><h2 class="ak-block-title" id="bQ">Самопроверка</h2><ul class="qs">' +
        day.questions.map(function (q) { return "<li>" + e(q) + "</li>"; }).join("") + "</ul></section>" +
      '<div class="done-row"><button type="button" class="ak-btn ak-btn-primary" id="doneBtn"></button><p class="done-msg" id="doneMsg" aria-live="polite"></p></div>';
  }

  function refresh() {
    var s = A.load();
    var start = A.startDate(s), ti = A.todayIndex(s);
    var date = A.addDays(start, idx);
    var isToday = ti === idx, isDone = !!s.days[N];
    var seen = 0;

    day.materials.forEach(function (m) {
      var on = !!s.res[m.id]; if (on) seen++;
      var cb = document.getElementById(m.id);
      cb.checked = on;
      cb.closest(".ak-res").classList.toggle("is-checked", on);
    });

    $("#cellDate").textContent = A.weekday(date) + ", " + A.fmt(date);
    $("#cellWeek").textContent = day.week + " из 3";
    $("#cellToday").textContent = A.todayLabel(dict, { ti: ti, total: course.days.length });
    $("#cellRes").textContent = seen + " / " + day.materials.length;
    setMeter($("#meterRes"), seen / day.materials.length);
    $("#cellStatus").textContent = isDone ? dict.statusDone : seen ? dict.statusProgress : dict.statusNew;
    $("#resCount").textContent = seen + "/" + day.materials.length;

    $("#dayPills").innerHTML =
      (isToday ? '<span class="ak-pill ak-pill-today">' + A.esc(dict.pillToday) + "</span>" : "") +
      (day.tag === "proj" ? '<span class="ak-pill ak-pill-proj">' + A.esc(dict.pillProj) + "</span>" : "") +
      (day.tag === "test" ? '<span class="ak-pill ak-pill-test">' + A.esc(dict.pillTest) + "</span>" : "");
    $("#dayPills").hidden = !$("#dayPills").innerHTML;

    var btn = $("#doneBtn");
    btn.textContent = isDone ? dict.dayMarked : dict.markDay;
    btn.className = "ak-btn " + (isDone ? "ak-btn-done" : "ak-btn-primary");
    btn.setAttribute("aria-pressed", String(isDone));
    $("#doneMsg").textContent = isDone && justDone ? (N < course.days.length ? dict.doneMsg : dict.doneMsgLast) : "";

    A.renderHeader(s);
  }

  function bind() {
    $("#dayBody").addEventListener("change", function (e) {
      if (e.target.type !== "checkbox") return;
      var s = A.load();
      if (e.target.checked) s.res[e.target.id] = true; else delete s.res[e.target.id];
      A.save(s); refresh();
    });
    $("#dayBody").addEventListener("click", function (e) {
      /* Плеер загружается только после нажатия, с домена youtube-nocookie.com */
      var play = e.target.closest(".yt-play");
      if (play) {
        var box = play.parentNode, id = box.getAttribute("data-yt");
        var f = document.createElement("iframe");
        f.src = "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(id) + "?autoplay=1&rel=0&cc_load_policy=1";
        f.title = play.getAttribute("aria-label");
        f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
        f.allowFullscreen = true;
        box.replaceChildren(f);
        f.focus();
        return;
      }
      if (e.target.closest("#doneBtn")) {
        var s = A.load();
        if (s.days[N]) { delete s.days[N]; justDone = false; } else { s.days[N] = true; justDone = true; }
        A.save(s); refresh();
      }
    });
    window.addEventListener("storage", function (e) { if (e.key === A.KEY) refresh(); });
  }

  Promise.all([A.getJSON("data/course.json"), A.getJSON("i18n/ru.json")]).then(function (r) {
    course = r[0]; dict = r[1];
    idx = N - 1; day = course.days[idx];
    if (!day) throw new Error("day " + N);
    $("#dayEyebrow").textContent = A.t(dict, "dayOf", { n: N, total: course.days.length }) + " · " +
      A.t(dict, "week", { n: day.week }) + " · " + course.weeks[day.week];
    $("#cmdline").textContent = A.t(dict, "cmdDay", { n: N, title: day.title });
    build(); bind(); refresh();
  }).catch(function () {
    $("#dayBody").innerHTML = '<p class="ak-panel plan-error" role="alert">Не удалось загрузить материалы дня. Обновите страницу.</p>';
  });
})();
