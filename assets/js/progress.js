/* «Мой прогресс»: сводка, сетка дней, дата старта, код переноса, сброс. */
(function () {
  "use strict";
  var A = window.Acad;
  var $ = function (sel) { return document.querySelector(sel); };
  var course = null, dict = {}, pending = null;

  /* ── Код прогресса ───────────────────────────────
     Байты: версия, дата старта (2 байта, дни от 01.01.2024; FFFF — не выбрана),
     пройденные дни (3 байта, бит n-1), по байту на день — просмотренные материалы
     (бит k-1 для id «dNN-mK», так замена ссылки не сдвигает отметки), контрольный байт.
     Запись — Crockford Base32 группами по 5 символов. */
  var ALPH = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
  var EPOCH = Date.UTC(2024, 0, 1);
  var RES_ID = /^d(\d{2})-m(\d+)$/;

  function checksum(bytes) { return bytes.reduce(function (a, b) { return (a * 31 + b) % 251; }, 7); }

  function encode(s) {
    var b = [1];
    var d = A.parseISO(s.start);
    var off = d ? Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - EPOCH) / 86400000) : 0xFFFF;
    if (off < 0 || off > 0xFFFE) off = 0xFFFF;
    b.push(off >> 8, off & 255);
    var days = 0;
    for (var n = 1; n <= 21; n++) if (s.days[n]) days |= 1 << (n - 1);
    b.push(days >> 16 & 255, days >> 8 & 255, days & 255);
    var res = new Array(21).fill(0);
    Object.keys(s.res).forEach(function (id) {
      var m = RES_ID.exec(id);
      if (!m || !s.res[id]) return;
      var dn = +m[1], k = +m[2];
      if (dn >= 1 && dn <= 21 && k >= 1 && k <= 8) res[dn - 1] |= 1 << (k - 1);
    });
    while (res.length && res[res.length - 1] === 0) res.pop();
    b = b.concat(res);
    b.push(checksum(b));
    var out = "", buf = 0, bits = 0;
    b.forEach(function (x) {
      buf = (buf << 8) | x; bits += 8;
      while (bits >= 5) { out += ALPH[(buf >> (bits - 5)) & 31]; bits -= 5; }
      buf &= (1 << bits) - 1;
    });
    if (bits) out += ALPH[(buf << (5 - bits)) & 31];
    return out.match(/.{1,5}/g).join("-");
  }

  function decode(code) {
    var str = String(code).toUpperCase().replace(/[\s-]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1");
    if (!str || /[^0-9A-HJKMNP-TV-Z]/.test(str)) return null;
    var bytes = [], buf = 0, bits = 0;
    for (var i = 0; i < str.length; i++) {
      buf = (buf << 5) | ALPH.indexOf(str[i]); bits += 5;
      if (bits >= 8) { bytes.push((buf >> (bits - 8)) & 255); bits -= 8; buf &= (1 << bits) - 1; }
    }
    if (bytes.length < 7 || bytes[0] !== 1) return null;
    var sum = bytes.pop();
    if (checksum(bytes) !== sum || bytes.length > 27) return null;
    var s = { v: 1, start: null, days: {}, res: {} };
    var off = bytes[1] << 8 | bytes[2];
    if (off !== 0xFFFF) {
      var d = new Date(EPOCH + off * 86400000);
      s.start = A.toISO(new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
    }
    var days = bytes[3] << 16 | bytes[4] << 8 | bytes[5];
    for (var n = 1; n <= 21; n++) if (days & (1 << (n - 1))) s.days[n] = true;
    bytes.slice(6).forEach(function (mask, di) {
      for (var k = 1; k <= 8; k++) if (mask & (1 << (k - 1))) s.res["d" + String(di + 1).padStart(2, "0") + "-m" + k] = true;
    });
    return s;
  }

  /* ── Отрисовка ── */
  function counts(s) { return A.stats(course, s); }

  function render() {
    var s = A.load();
    var c = A.renderStamp(course, dict, s, { startLabel: dict.notChosen, doneHref: "program/" });
    var start = c.start, ti = c.ti;
    $("#cmdline").textContent = A.t(dict, "cmdStatus", { d: c.days, total: c.total, r: c.res, all: c.resAll });

    $("#dayGrid").innerHTML = course.days.map(function (d, i) {
      var done = !!s.days[d.n], today = i === ti;
      var seen = d.materials.filter(function (m) { return s.res[m.id]; }).length;
      var label = A.t(dict, "day", { n: d.n }) + ". " + d.title + " — " +
        (done ? dict.statusDone : seen ? A.t(dict, "gridSeen", { n: seen, all: d.materials.length }) : dict.statusNew) +
        (today ? ", " + dict.pillToday : "");
      return '<li><a href="' + A.ROOT + "day/" + d.n + '/" class="' + (done ? "is-done " : "") + (today ? "is-today" : "") +
        '" aria-label="' + A.esc(label) + '" title="' + A.esc(label) + '"' + (today ? ' aria-current="date"' : "") + ">" + d.n + "</a></li>";
    }).join("");

    var dateInput = $("#startForm .date-input");
    if (document.activeElement !== dateInput) dateInput.value = A.toISO(start);
    $("#codeOut").value = encode(s);
  }

  /* Одно сообщение за раз: новое действие убирает подсказки от прошлых */
  function msg(el, text, isError) {
    document.querySelectorAll(".form-msg").forEach(function (m) { if (m !== el) { m.textContent = ""; m.classList.remove("is-error"); } });
    el.textContent = text; el.classList.toggle("is-error", !!isError);
  }

  function bind() {
    $("#startForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var m = $("#startForm").parentNode.querySelector(".form-msg");
      var d = A.parseISO($("#startForm .date-input").value);
      if (!d) { msg(m, dict.dateInvalid, true); return; }
      var s = A.load(); s.start = A.toISO(d); A.save(s); render();
      msg(m, dict.dateSaved);
    });

    $("#codeOut").addEventListener("focus", function () { this.select(); });
    $("#copyBtn").addEventListener("click", function () {
      var field = $("#codeOut"), text = field.value, m = $("#copyMsg");
      function fallback() {
        field.focus(); field.select();
        var ok = false; try { ok = document.execCommand("copy"); } catch (e) {}
        msg(m, ok ? dict.codeCopied : dict.codeSelect);
      }
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(function () { msg(m, dict.codeCopied); }, fallback);
      } else fallback();
    });

    $("#pasteForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var m = $("#pasteMsg"), s = decode($("#codeIn").value);
      $("#pasteConfirm").hidden = true;
      if (!s) { pending = null; msg(m, dict.codeInvalid, true); $("#codeIn").focus(); return; }
      pending = s;
      var c = counts(s);
      msg(m, "");
      $("#pasteSummary").innerHTML = "<b>" + A.esc(A.t(dict, "codeSummary", {
        start: s.start ? A.fmt(A.parseISO(s.start)) : dict.notChosen, d: c.days, r: c.res
      })) + "</b> " + A.esc(dict.codeReplace);
      $("#pasteConfirm").hidden = false;
      $("#pasteYes").focus();
    });
    $("#pasteYes").addEventListener("click", function () {
      if (!pending) return;
      A.save(pending); pending = null;
      $("#pasteConfirm").hidden = true; $("#codeIn").value = "";
      render(); msg($("#pasteMsg"), dict.codeRestored);
    });
    $("#pasteNo").addEventListener("click", function () {
      pending = null; $("#pasteConfirm").hidden = true; $("#codeIn").focus();
    });

    $("#resetBtn").addEventListener("click", function () {
      $("#resetBtn").hidden = true; $("#resetConfirm").hidden = false; msg($("#resetMsg"), ""); $("#resetNo").focus();
    });
    $("#resetNo").addEventListener("click", function () {
      $("#resetConfirm").hidden = true; $("#resetBtn").hidden = false; $("#resetBtn").focus();
    });
    $("#resetYes").addEventListener("click", function () {
      try { localStorage.removeItem(A.KEY); } catch (e) {}
      $("#resetConfirm").hidden = true; $("#resetBtn").hidden = false;
      render(); msg($("#resetMsg"), dict.resetDone); $("#resetBtn").focus();
    });

    window.addEventListener("storage", function (e) { if (e.key === A.KEY) render(); });
  }

  window.AcadCode = { encode: encode, decode: decode };

  Promise.all([A.getJSON("data/course.json"), A.getJSON("i18n/ru.json")]).then(function (r) {
    course = r[0]; dict = r[1];
    render(); bind();
  }).catch(function () {
    $("#dayGrid").outerHTML = '<p class="ak-panel plan-error" role="alert">Не удалось загрузить данные курса. Обновите страницу.</p>';
  });
})();
