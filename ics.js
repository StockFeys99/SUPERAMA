/* Superama — lecture d'un calendrier .ics (iCloud public) en événements simples.
   Gère : journées entières, heures locales (TZID) ou UTC (Z), événements récurrents simples
   (RRULE DAILY / WEEKLY / MONTHLY / YEARLY avec INTERVAL, COUNT, UNTIL, BYDAY), exceptions (EXDATE)
   et occurrences modifiées (RECURRENCE-ID). Renvoie [{ key, uid, t, date, s, e, allDay, place }]. */
(function () {
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function isoOf(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function unesc(v) { return String(v || '').replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim(); }
  function parseDT(val, params) {
    var v = String(val || '').trim();
    if (/^\d{8}$/.test(v) || /VALUE=DATE(?!-)/i.test(params || '')) {
      return { allDay: true, d: new Date(+v.slice(0, 4), +v.slice(4, 6) - 1, +v.slice(6, 8), 12) };
    }
    var m = v.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/);
    if (!m) return null;
    var d = m[7] ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0))) // UTC → heure de l'appareil
                 : new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0));          // heure locale (TZID de Paris)
    return { allDay: false, d: d };
  }
  function lines(text) {
    var raw = String(text || '').replace(/\r\n/g, '\n').split('\n'), out = [];
    raw.forEach(function (l) { if (/^[ \t]/.test(l) && out.length) out[out.length - 1] += l.slice(1); else out.push(l); });
    return out;
  }
  var DAYS = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };

  function parse(text, fromIso, toIso) {
    var evs = [], cur = null;
    lines(text).forEach(function (l) {
      if (l === 'BEGIN:VEVENT') { cur = { exdates: [] }; return; }
      if (l === 'END:VEVENT') { if (cur) evs.push(cur); cur = null; return; }
      if (!cur) return;
      var i = l.indexOf(':'); if (i < 0) return;
      var head = l.slice(0, i), val = l.slice(i + 1);
      var name = head.split(';')[0].toUpperCase(), params = head.slice(name.length);
      if (name === 'UID') cur.uid = val.trim();
      else if (name === 'SUMMARY') cur.t = unesc(val);
      else if (name === 'LOCATION') cur.place = unesc(val);
      else if (name === 'DTSTART') cur.start = parseDT(val, params);
      else if (name === 'DTEND') cur.end = parseDT(val, params);
      else if (name === 'RRULE') cur.rrule = val.trim();
      else if (name === 'EXDATE') val.split(',').forEach(function (x) { var p = parseDT(x, params); if (p) cur.exdates.push(isoOf(p.d)); });
      else if (name === 'RECURRENCE-ID') cur.recId = parseDT(val, params);
      else if (name === 'STATUS') cur.status = val.trim().toUpperCase();
    });

    var from = new Date(fromIso + 'T00:00:00'), to = new Date(toIso + 'T23:59:59');
    var overrides = {};
    evs.forEach(function (e) { if (e.recId && e.uid) overrides[e.uid + '|' + isoOf(e.recId.d)] = true; });
    var out = [];

    function emit(e, startD) {
      var durMs = e.end && e.start ? (e.end.d - e.start.d) : (e.start && e.start.allDay ? 86400000 : 3600000);
      if (e.start.allDay) {
        var days = Math.max(1, Math.round(durMs / 86400000));
        for (var k = 0; k < days && k < 60; k++) {
          var dd = new Date(startD); dd.setDate(dd.getDate() + k);
          if (dd < from || dd > to) continue;
          var iso = isoOf(dd);
          out.push({ key: (e.uid || e.t) + '|' + iso, uid: e.uid, t: e.t || '(sans titre)', date: iso, allDay: true, place: e.place || '' });
        }
        return;
      }
      if (startD < from || startD > to) return;
      var iso2 = isoOf(startD), s = startD.getHours() + startD.getMinutes() / 60;
      var endD = new Date(startD.getTime() + durMs);
      var eH = isoOf(endD) === iso2 ? endD.getHours() + endD.getMinutes() / 60 : 24;
      out.push({ key: (e.uid || e.t) + '|' + iso2, uid: e.uid, t: e.t || '(sans titre)', date: iso2, s: s, e: Math.max(s + 0.25, eH), allDay: false, place: e.place || '' });
    }

    evs.forEach(function (e) {
      if (!e.start || e.status === 'CANCELLED') return;
      if (e.recId) { emit(e, e.start.d); return; }                 // occurrence modifiée
      if (!e.rrule) { emit(e, e.start.d); return; }
      var r = {}; e.rrule.split(';').forEach(function (p) { var kv = p.split('='); r[kv[0].toUpperCase()] = kv[1]; });
      var freq = r.FREQ, interval = Math.max(1, +(r.INTERVAL || 1)), count = r.COUNT ? +r.COUNT : Infinity;
      var until = r.UNTIL ? parseDT(r.UNTIL, '').d : null;
      var byday = r.BYDAY ? r.BYDAY.split(',').map(function (x) { return DAYS[x.slice(-2)]; }).filter(function (x) { return x !== undefined; }) : null;
      var n = 0, base = new Date(e.start.d), guard = 0;
      var accept = function (d) {
        if (until && d > until) return false;
        if (n >= count) return false;
        n++;
        var iso = isoOf(d);
        if (e.exdates.indexOf(iso) >= 0 || overrides[(e.uid || '') + '|' + iso]) return true;
        emit(e, d); return true;
      };
      if (freq === 'WEEKLY' && byday && byday.length) {
        var wk = new Date(base); wk.setDate(wk.getDate() - wk.getDay()); // dimanche de la semaine de départ
        while (guard++ < 600) {
          var stop = false;
          for (var j = 0; j < 7; j++) {
            if (byday.indexOf(j) < 0) continue;
            var d = new Date(wk); d.setDate(d.getDate() + j); d.setHours(base.getHours(), base.getMinutes(), 0, 0);
            if (d < base) continue;
            if (d > to || !accept(d)) { stop = true; break; }
          }
          if (stop) break;
          wk.setDate(wk.getDate() + 7 * interval);
        }
        return;
      }
      var d2 = new Date(base);
      while (guard++ < 2000) {
        if (d2 > to || !accept(new Date(d2))) break;
        if (freq === 'DAILY') d2.setDate(d2.getDate() + interval);
        else if (freq === 'WEEKLY') d2.setDate(d2.getDate() + 7 * interval);
        else if (freq === 'MONTHLY') d2.setMonth(d2.getMonth() + interval);
        else if (freq === 'YEARLY') d2.setFullYear(d2.getFullYear() + interval);
        else break;
      }
    });
    out.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : (a.allDay ? -1 : a.s) - (b.allDay ? -1 : b.s); });
    return out;
  }
  window.SuperamaICS = { parse: parse };
})();
