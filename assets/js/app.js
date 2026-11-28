/* Общий код для всех страниц: прогресс в localStorage, даты, загрузка данных, шапка. */
(function () {
  "use strict";
  var KEY = "acad21:v1";
  var TOTAL_DAYS = 21;
  var ROOT = document.documentElement.getAttribute("data-root") || "./";

  /* ── Хранилище прогресса (только этот браузер) ── */
  function blank() { return { v: 1, start: null, days: {}, res: {} }; }
  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY) || "null");
      if (s && s.v === 1) { s.days = s.days || {}; s.res = s.res || {}; return s; }
    } catch (e) {}
    return blank();
  }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }

  /* ── Даты ── */
  function today() { var d = new Date(); d.setHours(0, 0, 0, 0); return d; }
  function parseISO(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || "");
    if (!m) return null;
    var d = new Date(+m[1], +m[2] - 1, +m[3]);
    return d.getMonth() === +m[2] - 1 ? d : null;
  }
  function toISO(d) {
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function addDays(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function fmt(d) { return String(d.getDate()).padStart(2, "0") + "." + String(d.getMonth() + 1).padStart(2, "0") + "." + d.getFullYear(); }
  function weekday(d) { return d.toLocaleDateString("ru-RU", { weekday: "short" }).replace(".", ""); }
  /* Дата старта: сохранённая или сегодня (пока ученик её не выбрал) */
  function startDate(s) { return parseISO(s.start) || today(); }
  /* Индекс сегодняшнего дня курса, 0 = день 1 */
  function todayIndex(s) { return Math.round((today() - startDate(s)) / 86400000); }

  /* ── Строки и данные ── */
  function t(dict, key, vars) {
    var str = dict[key] || key;
    for (var k in vars || {}) str = str.split("{" + k + "}").join(vars[k]);
    return str;
  }
  function getJSON(path) {
    return fetch(ROOT + path, { cache: "no-cache" }).then(function (r) {
      if (!r.ok) throw new Error(path + " " + r.status);
      return r.json();
    });
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; });
  }

  /* ── Шапка: пройдено X / 21 ── */
  function countDone(s) { var n = 0; for (var k in s.days) if (s.days[k]) n++; return n; }
  function renderHeader(s) {
    var done = countDone(s);
    document.querySelectorAll("[data-days-done]").forEach(function (el) { el.textContent = done + " / " + TOTAL_DAYS; });
    document.querySelectorAll("[data-days-meter]").forEach(function (el) {
      el.setAttribute("aria-valuenow", Math.round(done / TOTAL_DAYS * 100));
      el.firstElementChild.style.width = (done / TOTAL_DAYS * 100) + "%";
    });
  }

  /* ── Сводка прогресса и штамп (главная, «Программа», «Мой прогресс») ── */
  function setMeter(el, part) {
    if (!el) return;
    el.setAttribute("aria-valuenow", Math.round(part * 100));
    el.firstElementChild.style.width = (part * 100) + "%";
  }
  /* Пройденные дни, просмотренные материалы, первый непройденный день, «сегодня» */
  function stats(course, s) {
    var c = { days: 0, res: 0, resAll: 0, firstOpen: null, total: course.days.length,
      start: startDate(s), ti: todayIndex(s) };
    course.days.forEach(function (d) {
      if (s.days[d.n]) c.days++; else if (c.firstOpen === null) c.firstOpen = d.n;
      d.materials.forEach(function (m) { c.resAll++; if (s.res[m.id]) c.res++; });
    });
    return c;
  }
  function todayLabel(dict, c) {
    return c.ti < 0 ? t(dict, "startIn", { n: -c.ti }) :
      c.ti >= c.total ? t(dict, "finished") : t(dict, "day", { n: c.ti + 1 });
  }
  /* Заполняет ячейки штампа и кнопки, какие есть на странице:
     #cellStart #cellEnd #cellToday #cellLeft #cellDays #cellRes #meterDays #meterRes,
     #ctaMain («Начать / Продолжить / Курс пройден ✓») и #ctaToday («К сегодняшнему дню»).
     o.startLabel — текст вместо даты, пока ученик её не выбрал; o.doneHref — куда ведёт «Курс пройден ✓». */
  function renderStamp(course, dict, s, o) {
    o = o || {};
    var c = stats(course, s);
    function set(id, text) { var el = document.getElementById(id); if (el) el.textContent = text; }
    set("cellStart", !s.start && o.startLabel ? o.startLabel : fmt(c.start));
    set("cellEnd", fmt(addDays(c.start, c.total - 1)));
    set("cellToday", todayLabel(dict, c));
    set("cellLeft", String(c.total - c.days));
    set("cellDays", c.days + " / " + c.total);
    set("cellRes", c.res + " / " + c.resAll);
    setMeter(document.getElementById("meterDays"), c.days / c.total);
    setMeter(document.getElementById("meterRes"), c.resAll ? c.res / c.resAll : 0);
    renderHeader(s);

    var cta = document.getElementById("ctaMain");
    if (cta) {
      if (c.firstOpen === null) {
        cta.textContent = t(dict, "ctaAllDone");
        cta.className = "ak-btn ak-btn-done";
        cta.href = ROOT + (o.doneHref || "progress/");
      } else {
        cta.textContent = (c.days === 0 && c.res === 0) ? t(dict, "ctaStart") : t(dict, "ctaContinue", { n: c.firstOpen });
        cta.className = "ak-btn ak-btn-primary";
        cta.href = ROOT + "day/" + c.firstOpen + "/";
      }
    }
    var toToday = document.getElementById("ctaToday");
    if (toToday) {
      /* Не дублируем главную кнопку, если сегодняшний день и есть следующий непройденный */
      var show = c.ti >= 0 && c.ti < c.total && (c.ti + 1) !== c.firstOpen;
      toToday.hidden = !show;
      if (show) toToday.href = ROOT + "day/" + (c.ti + 1) + "/";
    }
    return c;
  }

  /* ── План курса по неделям (главная и «Программа курса») ──
     o.level — уровень заголовка недели (день на уровень ниже), по умолчанию 3;
     o.detail — показывать цель дня, команды и время на материалы. */
  function renderPlan(course, dict, s, o) {
    o = o || {};
    var hw = o.level || 3, hd = hw + 1;
    var start = startDate(s), ti = todayIndex(s);
    var html = "", week = 0;
    function weekStats(w) {
      var list = course.days.filter(function (d) { return d.week === w; });
      var done = list.filter(function (d) { return s.days[d.n]; }).length;
      return { total: list.length, done: done };
    }
    course.days.forEach(function (d, i) {
      if (d.week !== week) {
        if (week) html += "</ol></section>";
        week = d.week;
        var st = weekStats(week);
        html += '<section class="week" data-week="' + week + '" aria-labelledby="w' + week + '"><div class="week-head"><h' + hw + ' id="w' + week + '">' +
          esc(t(dict, "week", { n: week })) + "</h" + hw + "><span>" + esc(course.weeks[week]) + "</span>" +
          (o.detail ? '<span class="week-count">' + esc(t(dict, "weekDone", { d: st.done, total: st.total })) + "</span>" : "") +
          '</div><ol class="days">';
      }
      var date = addDays(start, i);
      var isToday = i === ti, isDone = !!s.days[d.n];
      var seen = d.materials.filter(function (m) { return s.res[m.id]; }).length;
      var pills = (isToday ? '<span class="ak-pill ak-pill-today">' + esc(dict.pillToday) + "</span>" : "") +
        (d.tag === "proj" ? '<span class="ak-pill ak-pill-proj">' + esc(dict.pillProj) + "</span>" : "") +
        (d.tag === "test" ? '<span class="ak-pill ak-pill-test">' + esc(dict.pillTest) + "</span>" : "");
      var extra = "";
      if (o.detail) {
        var mins = d.materials.reduce(function (a, m) { return a + (m.minutes || 0); }, 0);
        extra = '<span class="plan-goal">' + esc(d.goal) + "</span>" +
          '<span class="plan-cmds">' + d.commands.map(function (c) { return '<code class="ak-code">' + esc(c) + "</code>"; }).join("") + "</span>";
        pills += '<span>' + esc(t(dict, "materialsMin", { n: d.materials.length, m: mins })) + "</span>";
      }
      html += '<li><a class="ak-day plan-day' + (o.detail ? " is-detail" : "") + (isToday ? " is-today" : "") + (isDone ? " is-done" : "") +
        '" id="day-' + d.n + '" href="' + ROOT + "day/" + d.n + '/"' + (isToday ? ' aria-current="date"' : "") + ">" +
        '<span class="ak-num" aria-hidden="true">' + d.n + "</span>" +
        '<span class="ak-day-title"><h' + hd + '><span class="visually-hidden">' + esc(t(dict, "day", { n: d.n })) + ". </span>" + esc(d.title) + "</h" + hd + ">" +
        '<span class="ak-day-meta"><span>' + weekday(date) + ", " + fmt(date) + "</span><span>" + esc(course.hours) + "</span>" + pills + "</span>" + extra + "</span>" +
        '<span class="ak-day-prog">' + (isDone ? esc(dict.dayDone) : seen + "/" + d.materials.length) + "</span></a></li>";
    });
    return html + "</ol></section>";
  }

  window.Acad = {
    KEY: KEY, TOTAL_DAYS: TOTAL_DAYS, ROOT: ROOT,
    load: load, save: save, today: today, parseISO: parseISO, toISO: toISO, addDays: addDays,
    fmt: fmt, weekday: weekday, startDate: startDate, todayIndex: todayIndex,
    t: t, getJSON: getJSON, esc: esc, countDone: countDone, renderHeader: renderHeader, renderPlan: renderPlan,
    setMeter: setMeter, stats: stats, todayLabel: todayLabel, renderStamp: renderStamp
  };

  renderHeader(load());
  /* Прогресс, отмеченный в другой вкладке */
  window.addEventListener("storage", function (e) { if (e.key === KEY) renderHeader(load()); });
})();
