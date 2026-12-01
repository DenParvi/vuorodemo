/* Kalenteri: viikkonäkymä (päivänauha, tunnit 6–16) ja kuukausinäkymä.
   Tilat: asiakas (vapaat ajat), tyontekija (omat työt), yritys (kaikki työt). */
(function (A) {
  'use strict';
  var L = A.logic;
  var esc = A.ui.esc;
  var icon = A.ui.icon;

  function visibleDays() {
    var w = window.innerWidth;
    if (w < 640) return 1;
    if (w < 1024) return 3;
    return 7;
  }

  function weekDays(focus, n) {
    var before = Math.floor(n / 2);
    var res = [];
    for (var i = -before; i < n - before; i++) res.push(L.addDays(focus, i));
    return res;
  }

  function title(state) {
    if (state.scale === 'kuukausi') {
      var d = L.parseYmd(state.focus);
      var m = L.MONTHS[d.getMonth()];
      return m.charAt(0).toUpperCase() + m.slice(1) + ' ' + d.getFullYear();
    }
    var days = weekDays(state.focus, visibleDays());
    if (days.length === 1) return L.weekday(days[0]) + ' ' + L.fmtDate(days[0]);
    return L.fmtDay(days[0]) + '–' + L.fmtDate(days[days.length - 1]);
  }

  function toolbar(state) {
    return '<div class="cal-toolbar">' +
      '<div class="cal-nav">' +
      '<button class="icon-btn" data-nav="-1" aria-label="Edellinen">' + icon('left') + '</button>' +
      '<button class="btn btn-ghost btn-sm" data-nav="0">Tänään</button>' +
      '<button class="icon-btn" data-nav="1" aria-label="Seuraava">' + icon('right') + '</button>' +
      '<h2 class="cal-title">' + esc(title(state)) + '</h2>' +
      '</div>' +
      '<div class="segmented" role="tablist">' +
      '<button class="' + (state.scale === 'viikko' ? 'active' : '') + '" data-scale="viikko">Viikko</button>' +
      '<button class="' + (state.scale === 'kuukausi' ? 'active' : '') + '" data-scale="kuukausi">Kuukausi</button>' +
      '</div></div>';
  }

  /* --- Viikkonäkymä --- */
  function initials(wid, workersById) {
    if (wid.indexOf('vieras') === 0) return 'V';
    var w = workersById[wid];
    return w ? w.first.charAt(0) + w.last.charAt(0) : '?';
  }

  function orderClass(o) {
    if (o.done) return 'is-done';
    if (L.hasEnded(o)) return L.needsWorkers(o) ? 'is-missed' : 'is-ended';
    if (L.needsWorkers(o)) return 'is-open';
    return 'is-full';
  }

  function block(o, lane, lanes, opts) {
    var t = L.typeById(o.type);
    var staff = o.workers.map(function (w) {
      return '<span class="chip">' + esc(initials(w, opts.workersById)) + '</span>';
    }).join('');
    var status = o.done ? '<span class="b-status">' + icon('check') + 'Valmis</span>'
      : '<span class="b-status">' + o.workers.length + '/2</span>';
    return '<button class="block ' + orderClass(o) + '" data-order="' + esc(o.id) + '" ' +
      'style="--s:' + (o.start - L.DAY_START) + ';--d:' + o.duration + ';--l:' + lane + ';--lanes:' + lanes + '">' +
      '<span class="b-time">' + L.fmtRange(o) + '</span>' +
      '<span class="b-type">' + esc(t ? t.short : o.type) + '</span>' +
      '<span class="b-place">' + esc(o.district || o.address.split(' ')[0]) + '</span>' +
      '<span class="b-foot">' + staff + status + '</span>' +
      '</button>';
  }

  function dayContent(date, opts) {
    var html = '';
    if (opts.mode === 'asiakas') {
      L.startHours(opts.duration).forEach(function (h) {
        var past = L.hasStarted(date, h);
        var free = past ? 0 : L.freeSlots(opts.orders, date, h, opts.duration);
        var sq = '';
        for (var i = 0; i < L.CAPACITY; i++) sq += '<span class="sq' + (i < free ? ' on' : '') + '"></span>';
        html += '<button class="slot" style="--s:' + (h - L.DAY_START) + '" data-slot="' + h + '" data-date="' + date + '"' +
          (free ? '' : ' disabled') + ' aria-label="' + L.fmtHour(h) + (free ? ' vapaa' : ' varattu') + '">' +
          '<span class="slot-time">' + L.fmtHour(h) + '</span><span class="squares">' + sq + '</span></button>';
      });
      return html;
    }
    var list = L.ordersOn(opts.orders, date);
    if (opts.mode === 'tyontekija') {
      list = list.filter(function (o) { return o.workers.indexOf(opts.wid) !== -1; });
      list.forEach(function (o) { html += block(o, 0, 1, opts); });
      return html;
    }
    var lanes = L.assignLanes(list);
    list.forEach(function (o) { html += block(o, lanes[o.id], L.CAPACITY, opts); });
    return html;
  }

  function nowLine(date) {
    if (date !== L.today()) return '';
    var h = L.nowHour();
    if (h < L.DAY_START || h > L.DAY_END) return '';
    return '<div class="now-line" style="--s:' + (h - L.DAY_START) + '"></div>';
  }

  function week(state, opts) {
    var n = visibleDays();
    var days = weekDays(state.focus, n);
    var t = L.today();
    var hours = '';
    for (var h = L.DAY_START; h <= L.DAY_END; h++) {
      hours += '<span class="hour-label" style="--s:' + (h - L.DAY_START) + '">' + L.fmtHour(h) + '</span>';
    }
    var head = days.map(function (d) {
      var cls = (d === t ? ' is-today' : '') + (d < t ? ' is-past' : '') + (opts.onDay ? ' clickable' : '');
      return '<div class="day-head' + cls + '" data-day="' + d + '"' + (opts.onDay ? ' role="button" tabindex="0"' : '') + '>' +
        '<span class="dow">' + L.weekday(d) + '</span><span class="dnum">' + L.fmtDay(d) + '</span></div>';
    }).join('');
    var cols = days.map(function (d) {
      return '<div class="day-col' + (d < t ? ' is-past' : '') + (d === t ? ' is-today' : '') + '">' +
        dayContent(d, opts) + nowLine(d) + '</div>';
    }).join('');
    return '<div class="week days-' + n + (opts.mode === 'asiakas' ? ' is-booking' : '') + '" style="--days:' + n + '">' +
      '<div class="week-head"><div class="corner"></div>' + head + '</div>' +
      '<div class="week-body"><div class="hours">' + hours + '</div>' + cols + '</div></div>';
  }

  /* --- Kuukausinäkymä --- */
  function monthCell(date, opts) {
    var t = L.today();
    var past = date < t;
    if (opts.mode === 'asiakas') {
      var starts = L.startHours(opts.duration);
      var freeCount = past ? 0 : starts.filter(function (h) {
        return !L.hasStarted(date, h) && L.freeSlots(opts.orders, date, h, opts.duration) > 0;
      }).length;
      var ratio = starts.length ? freeCount / starts.length : 0;
      var lvl = past ? 'none' : ratio > 0.5 ? 'high' : ratio > 0 ? 'low' : 'none';
      var label = past ? '' : lvl === 'high' ? 'Vapaata' : lvl === 'low' ? 'Vähän' : 'Täynnä';
      return { cls: 'lvl-' + lvl, html: label ? '<span class="m-label">' + label + '</span>' : '' };
    }
    var list = L.ordersOn(opts.orders, date);
    if (opts.mode === 'tyontekija') {
      var own = list.filter(function (o) { return o.workers.indexOf(opts.wid) !== -1; });
      var hrs = own.reduce(function (s, o) { return s + o.duration; }, 0);
      return { cls: '', html: own.length ? '<span class="m-dot"></span><span class="m-label">' + hrs + ' h</span>' : '' };
    }
    var open = past ? 0 : list.filter(function (o) { return L.needsWorkers(o) && !L.hasEnded(o); }).length;
    return {
      cls: '',
      html: (list.length ? '<span class="m-label">' + list.length + ' työtä</span>' : '') +
        (open ? '<span class="badge danger">' + open + '</span>' : '')
    };
  }

  function month(state, opts) {
    var f = L.parseYmd(state.focus);
    var first = new Date(f.getFullYear(), f.getMonth(), 1);
    var last = new Date(f.getFullYear(), f.getMonth() + 1, 0);
    var startOffset = (first.getDay() + 6) % 7; // maanantai ensin
    var start = L.addDays(L.ymd(first), -startOffset);
    var endOffset = (7 - ((last.getDay() + 6) % 7) - 1);
    var end = L.addDays(L.ymd(last), endOffset);
    var t = L.today();
    var cells = '';
    for (var d = start; d <= end; d = L.addDays(d, 1)) {
      var inMonth = L.parseYmd(d).getMonth() === f.getMonth();
      var c = monthCell(d, opts);
      cells += '<button class="m-cell ' + c.cls + (inMonth ? '' : ' is-out') + (d === t ? ' is-today' : '') +
        (d < t ? ' is-past' : '') + '" data-mday="' + d + '">' +
        '<span class="m-num">' + L.parseYmd(d).getDate() + '</span>' + c.html + '</button>';
    }
    var head = ['ma', 'ti', 'ke', 'to', 'pe', 'la', 'su'].map(function (x) { return '<span>' + x + '</span>'; }).join('');
    return '<div class="month"><div class="m-head">' + head + '</div><div class="m-grid">' + cells + '</div></div>';
  }

  function render(state, opts) {
    return '<section class="calendar">' + toolbar(state) +
      (state.scale === 'kuukausi' ? month(state, opts) : week(state, opts)) + '</section>';
  }

  function shift(state, dir) {
    if (dir === 0) { state.focus = L.today(); return; }
    if (state.scale === 'kuukausi') {
      var d = L.parseYmd(state.focus);
      var target = new Date(d.getFullYear(), d.getMonth() + dir, 1);
      state.focus = L.ymd(target);
    } else {
      state.focus = L.addDays(state.focus, dir * visibleDays());
    }
  }

  function bind(root, state, opts, rerender) {
    root.querySelectorAll('[data-nav]').forEach(function (b) {
      b.addEventListener('click', function () { shift(state, +b.getAttribute('data-nav')); rerender(); });
    });
    root.querySelectorAll('[data-scale]').forEach(function (b) {
      b.addEventListener('click', function () { state.scale = b.getAttribute('data-scale'); rerender(); });
    });
    root.querySelectorAll('[data-mday]').forEach(function (b) {
      b.addEventListener('click', function () {
        state.focus = b.getAttribute('data-mday');
        state.scale = 'viikko';
        rerender();
      });
    });
    if (opts.onDay) {
      root.querySelectorAll('.day-head[data-day]').forEach(function (el) {
        var go = function () { opts.onDay(el.getAttribute('data-day')); };
        el.addEventListener('click', go);
        el.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
      });
    }
    if (opts.onSlot) {
      root.querySelectorAll('[data-slot]').forEach(function (b) {
        b.addEventListener('click', function () { opts.onSlot(b.getAttribute('data-date'), +b.getAttribute('data-slot')); });
      });
    }
    if (opts.onOrder) {
      root.querySelectorAll('[data-order]').forEach(function (b) {
        b.addEventListener('click', function () { opts.onOrder(b.getAttribute('data-order')); });
      });
    }
    // Pyyhkäisy puhelimella
    var body = root.querySelector('.week-body');
    if (body) {
      var x0 = null, y0 = null;
      body.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
      body.addEventListener('touchend', function (e) {
        if (x0 === null) return;
        var dx = e.changedTouches[0].clientX - x0;
        var dy = e.changedTouches[0].clientY - y0;
        x0 = null;
        if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) { shift(state, dx < 0 ? 1 : -1); rerender(); }
      });
    }
  }

  A.cal = { render: render, bind: bind, visibleDays: visibleDays };
})(window.App);
