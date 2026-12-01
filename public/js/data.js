/* Kuvitteellinen demodata. Ei oikeita henkilötietoja.
   Vaiheessa 2 data siirtyy MySQL-tietokantaan. */
(function (A) {
  'use strict';
  var L = A.logic;

  function loginOf(first, last) {
    return (first + last).toLowerCase()
      .replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/å/g, 'a');
  }

  var WORKERS = [
    ['w1', 'Anna', 'Virtanen'], ['w2', 'Mikko', 'Korhonen'], ['w3', 'Liisa', 'Mäkinen'],
    ['w4', 'Juha', 'Nieminen'], ['w5', 'Sari', 'Heikkinen'], ['w6', 'Timo', 'Koskinen'],
    ['w7', 'Laura', 'Järvinen'], ['w8', 'Pekka', 'Lehtonen']
  ].map(function (r) {
    return { id: r[0], first: r[1], last: r[2], login: loginOf(r[1], r[2]) };
  });

  var ADMIN = { id: 'a1', first: 'Kaisa', last: 'Salminen', login: loginOf('Kaisa', 'Salminen') };

  var PLACES = [
    ['Fleminginkatu', 'Kallio'], ['Runeberginkatu', 'Töölö'], ['Mäkelänkatu', 'Vallila'],
    ['Laajalahdentie', 'Munkkiniemi'], ['Hiihtäjäntie', 'Herttoniemi'], ['Tapiolantie', 'Tapiola'],
    ['Asematie', 'Tikkurila'], ['Kalevankatu', 'Kamppi'], ['Ratapihantie', 'Pasila'],
    ['Kauppakartanonkatu', 'Itäkeskus'], ['Leppävaarankatu', 'Leppävaara'], ['Malminkaari', 'Malmi']
  ];

  var CUSTOMERS = ['Helena Laine', 'Jari Kallio', 'Marja Hämäläinen', 'Ville Rantanen',
    'Tiina Leppänen', 'Antti Saarinen', 'Kirsi Ojala', 'Markku Lindqvist', 'Eeva Peltonen',
    'Jukka Turunen', 'Riikka Aalto', 'Sami Hirvonen', 'Noora Salo', 'Olli Väisänen'];

  var COMMENTS = ['Kissa kotona, ei saa päästää ulos.', 'Avain noudetaan toimistolta.',
    'Uunin puhdistus myös, kiitos.', 'Parkkipaikka pihalla.', 'Allergia: ei hajusteita.',
    'Hissi on remontissa, 4. kerros.'];

  // Toistettava satunnaisluku, jotta demodata on joka kerta samanlainen
  function mulberry32(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function generate() {
    var rnd = mulberry32(20261129);
    function pick(arr) { return arr[Math.floor(rnd() * arr.length)]; }
    function shuffle(arr) {
      for (var i = arr.length - 1; i > 0; i--) {
        var j = Math.floor(rnd() * (i + 1)); var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
      }
      return arr;
    }

    var orders = [];
    var nextId = 1;
    var t = L.today();

    for (var off = -35; off <= 35; off++) {
      var date = L.addDays(t, off);
      var dow = L.parseYmd(date).getDay();
      if (dow === 0) continue; // sunnuntaisin ei töitä
      var count = dow === 6 ? 1 + Math.floor(rnd() * 2) : 2 + Math.floor(rnd() * 4);

      for (var i = 0; i < count; i++) {
        var type = pick(L.TYPES);
        var area = pick([32, 45, 58, 66, 74, 88, 96, 112, 140]);
        var dur = L.duration(type.id, area);
        var starts = L.startHours(dur).filter(function (h) {
          return L.freeSlots(orders, date, h, dur) > 0;
        });
        if (!starts.length) continue;
        var start = pick(starts);
        var place = pick(PLACES);

        var order = {
          id: 'o' + (nextId++),
          date: date,
          start: start,
          duration: dur,
          type: type.id,
          area: area,
          dirt: pick(['vahan', 'normaali', 'normaali', 'paljon']),
          address: place[0] + ' ' + (2 + Math.floor(rnd() * 40)) + ' ' + pick(['A', 'B', 'C']) + ' ' + (1 + Math.floor(rnd() * 30)),
          district: place[1],
          customer: pick(CUSTOMERS),
          phone: '040 ' + (100 + Math.floor(rnd() * 900)) + ' ' + (1000 + Math.floor(rnd() * 9000)),
          comment: rnd() < 0.3 ? pick(COMMENTS) : '',
          workers: [],
          done: false
        };

        // Montako työntekijää on jo ottanut työn
        var want = 2;
        if (off > 0) {
          var r = rnd();
          if (off <= 7) { if (r < 0.05) want = 0; else if (r < 0.14) want = 1; }
          else { if (r < 0.1) want = 0; else if (r < 0.25) want = 1; }
        }
        var free = shuffle(WORKERS.filter(function (w) {
          return !L.workerBusy(orders, w.id, date, start, dur);
        }).map(function (w) { return w.id; }));
        order.workers = free.slice(0, Math.min(want, free.length));

        if (L.hasEnded(order) && order.workers.length === 2) {
          order.done = rnd() < 0.85; // osa jätetään merkitsemättä, jotta toiminnon voi kokeilla
        }
        orders.push(order);
      }
    }
    return { version: 1, orders: orders, nextId: nextId };
  }

  /* --- Tallennus selaimeen (vain demo) --- */
  var KEY = 'vuorodemo-v1';

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var d = JSON.parse(raw);
        if (d && d.version === 1 && Array.isArray(d.orders)) return d;
      }
    } catch (e) { /* selain ei salli tallennusta: käytetään muistia */ }
    return generate();
  }

  var db = null; // luodaan vasta tarvittaessa (palvelinversiossa ei käytetä)

  function getDb() {
    if (!db) db = load();
    return db;
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(getDb())); } catch (e) { /* ei haittaa demossa */ }
  }

  function reset() {
    db = generate();
    save();
  }

  A.data = {
    WORKERS: WORKERS,
    ADMIN: ADMIN,
    db: getDb,
    save: save,
    reset: reset
  };
})(window.App);
