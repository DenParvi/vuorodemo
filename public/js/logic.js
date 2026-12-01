/* Liiketoimintalogiikka: kestot, kapasiteetti, päivämäärät.
   Sama logiikka siirretään vaiheessa 2 myös PHP-rajapintaan. */
window.App = window.App || {};
(function (A) {
  'use strict';

  var DAY_START = 6;          // työpäivä alkaa 06:00
  var DAY_END = 16;           // työpäivä päättyy 16:00
  var WORKERS_PER_ORDER = 2;  // jokaiseen työhön tarvitaan kaksi
  var CAPACITY = 4;           // 8 työntekijää / 2 = 4 samanaikaista kohdetta

  // Kestot tunteina kokoluokittain: [alle 50 m², 50–100 m², yli 100 m²]
  var TYPES = [
    { id: 'yllapito', name: 'Ylläpitosiivous', short: 'Ylläpito', hours: [2, 3, 4] },
    { id: 'perus', name: 'Perussiivous', short: 'Perus', hours: [3, 4, 5] },
    { id: 'suur', name: 'Suursiivous', short: 'Suur', hours: [4, 6, 8] },
    { id: 'ikkuna', name: 'Ikkunanpesu', short: 'Ikkunat', hours: [2, 2, 3] },
    { id: 'muutto', name: 'Muuttosiivous', short: 'Muutto', hours: [4, 6, 8] }
  ];

  var DIRT = [
    { id: 'vahan', name: 'Vähän' },
    { id: 'normaali', name: 'Normaali' },
    { id: 'paljon', name: 'Paljon' }
  ];

  var WEEKDAYS = ['su', 'ma', 'ti', 'ke', 'to', 'pe', 'la'];
  var MONTHS = ['tammikuu', 'helmikuu', 'maaliskuu', 'huhtikuu', 'toukokuu', 'kesäkuu',
    'heinäkuu', 'elokuu', 'syyskuu', 'lokakuu', 'marraskuu', 'joulukuu'];

  function typeById(id) {
    for (var i = 0; i < TYPES.length; i++) if (TYPES[i].id === id) return TYPES[i];
    return null;
  }

  function dirtName(id) {
    for (var i = 0; i < DIRT.length; i++) if (DIRT[i].id === id) return DIRT[i].name;
    return '';
  }

  function sizeTier(m2) {
    if (m2 < 50) return 0;
    if (m2 <= 100) return 1;
    return 2;
  }

  function duration(typeId, m2) {
    var t = typeById(typeId);
    if (!t || !(m2 > 0)) return 0;
    return t.hours[sizeTier(m2)];
  }

  /* --- Päivämäärät (paikallinen aika, muoto YYYY-MM-DD) --- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseYmd(s) {
    var p = s.split('-');
    return new Date(+p[0], +p[1] - 1, +p[2]);
  }
  function addDays(s, n) {
    var d = parseYmd(s);
    d.setDate(d.getDate() + n);
    return ymd(d);
  }
  function today() { return ymd(new Date()); }
  function nowHour() { var d = new Date(); return d.getHours() + d.getMinutes() / 60; }

  function fmtDay(s) { var d = parseYmd(s); return d.getDate() + '.' + (d.getMonth() + 1) + '.'; }
  function fmtDate(s) { return fmtDay(s) + parseYmd(s).getFullYear(); }
  function weekday(s) { return WEEKDAYS[parseYmd(s).getDay()]; }
  function fmtHour(h) { return pad(h) + ':00'; }
  function fmtRange(o) { return pad(o.start) + '–' + pad(o.start + o.duration); }

  /* Onko aika jo mennyt (työ alkanut tai päivä ohi) */
  function isPastDay(date) { return date < today(); }
  function hasStarted(date, hour) {
    var t = today();
    if (date < t) return true;
    if (date > t) return false;
    return hour <= nowHour();
  }
  function hasEnded(o) { return hasStarted(o.date, o.start + o.duration); }

  /* --- Kapasiteetti --- */
  function overlaps(o, h1, h2) { return o.start < h2 && o.start + o.duration > h1; }

  function ordersOn(orders, date) {
    return orders.filter(function (o) { return o.date === date; });
  }

  // Montako kohdetta on käynnissä tunnilla h
  function usedAt(orders, date, h) {
    return ordersOn(orders, date).filter(function (o) { return overlaps(o, h, h + 1); }).length;
  }

  // Montako vapaata paikkaa (paria) on koko välille start..start+dur
  function freeSlots(orders, date, start, dur) {
    if (start < DAY_START || start + dur > DAY_END) return 0;
    var min = CAPACITY;
    for (var h = start; h < start + dur; h++) {
      min = Math.min(min, CAPACITY - usedAt(orders, date, h));
    }
    return Math.max(0, min);
  }

  // Kaikki mahdolliset aloitustunnit tietyn pituiselle työlle
  function startHours(dur) {
    var res = [];
    for (var h = DAY_START; h + dur <= DAY_END; h++) res.push(h);
    return res;
  }

  function workerBusy(orders, wid, date, start, dur, ignoreId) {
    return ordersOn(orders, date).some(function (o) {
      return o.id !== ignoreId && o.workers.indexOf(wid) !== -1 && overlaps(o, start, start + dur);
    });
  }

  function needsWorkers(o) { return o.workers.length < WORKERS_PER_ORDER; }

  function freeWorkersFor(orders, workers, o) {
    return workers.filter(function (w) {
      return o.workers.indexOf(w.id) === -1 && !workerBusy(orders, w.id, o.date, o.start, o.duration, o.id);
    });
  }

  // Työntekijälle tarjottavat uudet työt (kuten taksissa: ensimmäinen ottaa)
  function offersFor(orders, wid) {
    return orders.filter(function (o) {
      return needsWorkers(o) &&
        !hasStarted(o.date, o.start) &&
        o.workers.indexOf(wid) === -1 &&
        !workerBusy(orders, wid, o.date, o.start, o.duration, o.id);
    }).sort(byTime);
  }

  function byTime(a, b) {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    return a.start - b.start;
  }

  // Tunnit kuukaudessa: tehty (valmis) ja suunniteltu (tulevat)
  function monthHours(orders, wid, year, month) {
    var res = { done: 0, planned: 0 };
    orders.forEach(function (o) {
      if (o.workers.indexOf(wid) === -1) return;
      var d = parseYmd(o.date);
      if (d.getFullYear() !== year || d.getMonth() !== month) return;
      if (o.done) res.done += o.duration;
      else if (!hasEnded(o)) res.planned += o.duration;
    });
    return res;
  }

  // Kaistat viikkonäkymää varten (enintään CAPACITY rinnakkain)
  function assignLanes(dayOrders) {
    var sorted = dayOrders.slice().sort(function (a, b) { return a.start - b.start; });
    var laneEnd = [];
    var lanes = {};
    sorted.forEach(function (o) {
      var lane = 0;
      while (lane < laneEnd.length && laneEnd[lane] > o.start) lane++;
      laneEnd[lane] = o.start + o.duration;
      lanes[o.id] = lane;
    });
    return lanes;
  }

  A.logic = {
    DAY_START: DAY_START, DAY_END: DAY_END, CAPACITY: CAPACITY, WORKERS_PER_ORDER: WORKERS_PER_ORDER,
    TYPES: TYPES, DIRT: DIRT, WEEKDAYS: WEEKDAYS, MONTHS: MONTHS,
    typeById: typeById, dirtName: dirtName, sizeTier: sizeTier, duration: duration,
    ymd: ymd, parseYmd: parseYmd, addDays: addDays, today: today, nowHour: nowHour,
    fmtDay: fmtDay, fmtDate: fmtDate, weekday: weekday, fmtHour: fmtHour, fmtRange: fmtRange,
    isPastDay: isPastDay, hasStarted: hasStarted, hasEnded: hasEnded,
    ordersOn: ordersOn, usedAt: usedAt, freeSlots: freeSlots, startHours: startHours,
    workerBusy: workerBusy, needsWorkers: needsWorkers, freeWorkersFor: freeWorkersFor,
    offersFor: offersFor, byTime: byTime, monthHours: monthHours, assignLanes: assignLanes
  };
})(window.App);
