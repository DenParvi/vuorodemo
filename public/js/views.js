/* Näkymät: etusivu, kirjautuminen, asiakas, työntekijä, yritys. */
(function (A) {
  'use strict';
  var L = A.logic;
  var ui = A.ui;
  var esc = ui.esc;
  var icon = ui.icon;
  var api = A.api;

  function loadAll() {
    return Promise.all([api.orders(), api.workers()]).then(function (r) {
      var byId = {};
      r[1].forEach(function (w) { byId[w.id] = w; });
      return { orders: r[0], workers: r[1], workersById: byId };
    });
  }

  function workerName(wid, byId) {
    if (wid.indexOf('vieras') === 0) return 'Vierastyöntekijä';
    var w = byId[wid];
    return w ? w.first + ' ' + w.last : '?';
  }

  function statusBadge(o) {
    if (o.done) return '<span class="badge ok">' + icon('check') + 'Valmis</span>';
    if (L.hasEnded(o)) return L.needsWorkers(o) ? '<span class="badge danger">Jäi tekemättä</span>' : '<span class="badge">Odottaa kuittausta</span>';
    if (L.needsWorkers(o)) return '<span class="badge danger">' + o.workers.length + '/2 tekijää</span>';
    return '<span class="badge ok">2/2 tekijää</span>';
  }

  function when(o) {
    return L.weekday(o.date) + ' ' + L.fmtDate(o.date) + ' klo ' + L.fmtRange(o);
  }

  function place(o) { return o.district || o.address.split(' ')[0]; }

  function detailsList(o, byId) {
    var t = L.typeById(o.type);
    var rows = [
      ['Aika', when(o) + ' (' + o.duration + ' h)'],
      ['Siivous', (t ? t.name : o.type) + ', ' + o.area + ' m²'],
      ['Likaisuus', L.dirtName(o.dirt)],
      ['Osoite', o.address + (o.district ? ', ' + o.district : '')],
      ['Asiakas', o.customer + ', ' + o.phone]
    ];
    if (o.comment) rows.push(['Lisätiedot', o.comment]);
    if (byId) {
      rows.push(['Tekijät', o.workers.length ? o.workers.map(function (w) { return workerName(w, byId); }).join(', ') : 'Ei vielä ketään']);
    }
    return '<dl class="details">' + rows.map(function (r) {
      return '<dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd>';
    }).join('') + '</dl>';
  }

  function emptyState(text) { return '<p class="empty">' + esc(text) + '</p>'; }

  // Virhe tietojen latauksessa: istunto vanhentunut → kirjautumaan, muuten ilmoitus
  function failed(ex) {
    if (ex && ex.status === 401) {
      ui.setSession(null);
      ui.closeModal();
      location.hash = '#/';
      ui.toast('Istunto vanhentui. Kirjaudu uudelleen.', 'error');
      return;
    }
    ui.toast((ex && ex.message) || 'Tietojen lataus epäonnistui.', 'error');
  }

  /* ================= ETUSIVU ================= */
  function home(root) {
    root.innerHTML = ui.header() +
      '<main class="page home">' +
      '<div class="hero">' +
      '<p class="eyebrow">Demo · siivousyrityksen vuorosuunnittelu</p>' +
      '<h1>Varaukset, vuorot ja työnjohto yhdessä palvelussa</h1>' +
      '<p class="lead">Valitse rooli ja kokeile, miten varaus kulkee asiakkaalta työntekijöille ja miten poikkeustilanteet hoidetaan.</p>' +
      '</div>' +
      '<div class="role-grid">' +
      roleCard('#/asiakas', 'user', 'Asiakas', 'Täytä lyhyt lomake ja valitse vapaa aika. Järjestelmä laskee siivouksen keston.', 'Varaa siivous') +
      roleCard('#/kirjaudu/tyontekija', 'broom', 'Työntekijä', 'Omat työt, uudet keikat ja tehdyt tunnit. Ensimmäinen ottaja saa työn.', 'Kirjaudu') +
      roleCard('#/kirjaudu/yritys', 'building', 'Yritys', 'Päivän vuorot, avoimet työt ja tekijöiden määrääminen.', 'Kirjaudu') +
      '</div>' +
      '<p class="note">Kaikki tiedot ovat kuvitteellisia. <button class="link" data-action="reset">Palauta demodata</button></p>' +
      '</main>';
    root.querySelector('[data-action="reset"]').addEventListener('click', function () {
      api.resetDemo().then(function () { ui.toast('Demodata palautettu.'); });
    });
  }

  function roleCard(href, ic, title, text, cta) {
    return '<a class="role-card" href="' + href + '">' +
      '<span class="role-icon">' + icon(ic) + '</span>' +
      '<h2>' + esc(title) + '</h2><p>' + esc(text) + '</p>' +
      '<span class="go">' + esc(cta) + icon('right') + '</span></a>';
  }

  /* ================= KIRJAUTUMINEN ================= */
  function login(root, role) {
    var isWorker = role === 'tyontekija';
    var accounts = isWorker ? A.data.WORKERS : [A.data.ADMIN];
    var hint = accounts.map(function (a) {
      return '<button type="button" class="hint-row" data-u="' + esc(a.login) + '" data-p="' + esc(a.first.toLowerCase()) + '">' +
        '<span>' + esc(a.first + ' ' + a.last) + '</span><code>' + esc(a.login) + '</code><code>' + esc(a.first.toLowerCase()) + '</code></button>';
    }).join('');

    root.innerHTML = ui.header({ back: true }) +
      '<main class="page narrow">' +
      '<div class="card login-card">' +
      '<p class="eyebrow">' + (isWorker ? 'Työntekijä' : 'Yritys') + '</p>' +
      '<h1>Kirjaudu sisään</h1>' +
      '<form class="form" novalidate>' +
      '<label class="field"><span>Käyttäjätunnus</span><input name="u" autocomplete="username" required></label>' +
      '<label class="field"><span>Salasana</span><input name="p" type="password" autocomplete="current-password" required></label>' +
      '<p class="form-error" hidden></p>' +
      '<button class="btn btn-primary btn-block" type="submit">Kirjaudu</button>' +
      '</form></div>' +
      '<div class="card hint-card"><h2>Demotunnukset</h2>' +
      '<p class="muted">Tunnus on etu- ja sukunimi yhteen kirjoitettuna, salasana on etunimi. Napauta riviä täyttääksesi kentät.</p>' +
      '<div class="hint-head"><span>Nimi</span><span>Tunnus</span><span>Salasana</span></div>' + hint + '</div>' +
      '</main>';

    var form = root.querySelector('form');
    var err = root.querySelector('.form-error');
    root.querySelectorAll('.hint-row').forEach(function (b) {
      b.addEventListener('click', function () {
        form.u.value = b.getAttribute('data-u');
        form.p.value = b.getAttribute('data-p');
        form.u.focus();
      });
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      err.hidden = true;
      api.login(form.u.value, form.p.value).then(function (s) {
        if (s.role !== role) throw new Error('Tunnus ei kuulu tähän rooliin.');
        ui.setSession(s);
        location.hash = s.role === 'yritys' ? '#/yritys' : '#/tyontekija';
      }).catch(function (ex) {
        err.textContent = ex.message;
        err.hidden = false;
      });
    });
  }

  /* ================= ASIAKAS ================= */
  var booking = null;        // asiakkaan varaus
  var companyBooking = null; // yrityksen kirjaama tilaus (esim. puhelimessa)
  function newBooking() {
    return { step: 1, type: 'perus', area: '', dirt: 'normaali', address: '', customer: '', phone: '', comment: '',
      date: null, start: null, cal: { scale: 'viikko', focus: L.today() } };
  }

  function steps(current) {
    var names = ['Tiedot', 'Aika', 'Vahvistus'];
    return '<ol class="steps">' + names.map(function (n, i) {
      var s = i + 1;
      return '<li class="' + (s === current ? 'active' : s < current ? 'done' : '') + '"><span>' + s + '</span>' + n + '</li>';
    }).join('') + '</ol>';
  }

  // company = true: yritys kirjaa tilauksen asiakkaan puolesta (sama lomake ja kalenteri)
  function asiakas(root, company) {
    var s = ui.session;
    if (company && (!s || s.role !== 'yritys')) { location.hash = '#/kirjaudu/yritys'; return; }
    if (company) { if (!companyBooking) companyBooking = newBooking(); }
    else if (!booking) booking = newBooking();
    var b = company ? companyBooking : booking;
    var dur = L.duration(b.type, +b.area);

    function draw() { asiakas(root, company); }
    function top() {
      return company ? ui.header({ user: s.name, role: 'Yritys' }) : ui.header({ back: true, role: 'Asiakas' });
    }
    function stepsBar(n) {
      return (company ? '<p class="help"><a class="link" href="#/yritys">' + icon('left') + 'Takaisin kalenteriin</a></p>' : '') + steps(n);
    }

    if (b.step === 1) {
      var typeOpts = L.TYPES.map(function (t) {
        return '<option value="' + t.id + '"' + (t.id === b.type ? ' selected' : '') + '>' + esc(t.name) + '</option>';
      }).join('');
      var dirtOpts = L.DIRT.map(function (d) {
        return '<label class="seg-opt"><input type="radio" name="dirt" value="' + d.id + '"' + (d.id === b.dirt ? ' checked' : '') + '><span>' + esc(d.name) + '</span></label>';
      }).join('');

      root.innerHTML = top() +
        '<main class="page narrow">' + stepsBar(1) +
        '<div class="card">' +
        '<h1>' + (company ? 'Uusi tilaus' : 'Varaa siivous') + '</h1>' +
        '<form class="form" novalidate>' +
        '<label class="field"><span>Siivouksen tyyppi</span><select name="type">' + typeOpts + '</select></label>' +
        '<label class="field"><span>Pinta-ala (m²)</span><input name="area" type="number" inputmode="numeric" min="10" max="500" value="' + esc(b.area) + '" placeholder="esim. 65" required></label>' +
        '<div class="field"><span>Likaisuus (oma arvio)</span><div class="seg-group">' + dirtOpts + '</div></div>' +
        '<div class="estimate" aria-live="polite"></div>' +
        '<label class="field"><span>Osoite</span><input name="address" autocomplete="street-address" value="' + esc(b.address) + '" placeholder="Katu, talo, asunto, kaupunginosa" required></label>' +
        '<div class="field-row">' +
        '<label class="field"><span>Nimi</span><input name="customer" autocomplete="name" value="' + esc(b.customer) + '" required></label>' +
        '<label class="field"><span>Puhelin</span><input name="phone" type="tel" autocomplete="tel" value="' + esc(b.phone) + '" required></label>' +
        '</div>' +
        '<label class="field"><span>Lisätiedot <em>(vapaaehtoinen)</em></span><textarea name="comment" rows="3" placeholder="Esim. lemmikit, avaimet, erityistoiveet">' + esc(b.comment) + '</textarea></label>' +
        '<p class="form-error" hidden></p>' +
        '<button class="btn btn-primary btn-block" type="submit">Valitse aika' + icon('right') + '</button>' +
        '</form></div></main>';

      bindCommon(root);
      var form = root.querySelector('form');
      var est = root.querySelector('.estimate');
      var err = root.querySelector('.form-error');
      function sync() {
        b.type = form.type.value;
        b.area = form.area.value;
        b.dirt = (form.querySelector('[name="dirt"]:checked') || {}).value || 'normaali';
        b.address = form.address.value;
        b.customer = form.customer.value;
        b.phone = form.phone.value;
        b.comment = form.comment.value;
        var d = L.duration(b.type, +b.area);
        est.innerHTML = d
          ? icon('clock') + '<span>Arvioitu kesto <strong>' + d + ' h</strong> (sisältää matka-ajan)</span>'
          : icon('clock') + '<span class="muted">Anna pinta-ala, niin lasketaan kesto.</span>';
      }
      form.addEventListener('input', sync);
      form.addEventListener('change', sync);
      sync();
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        sync();
        var missing = [];
        if (!(+b.area >= 10)) missing.push('pinta-ala');
        if (!b.address.trim()) missing.push('osoite');
        if (!b.customer.trim()) missing.push('nimi');
        if (!b.phone.trim()) missing.push('puhelin');
        if (missing.length) {
          err.textContent = 'Täytä vielä: ' + missing.join(', ') + '.';
          err.hidden = false;
          return;
        }
        b.step = 2;
        draw();
      });
      return;
    }

    if (b.step === 2) {
      api.slots().then(function (slots) {
        var data = { orders: slots };
        var t = L.typeById(b.type);
        var opts = {
          mode: 'asiakas', orders: data.orders, duration: dur,
          onSlot: function (date, hour) { b.date = date; b.start = hour; b.step = 3; draw(); }
        };
        root.innerHTML = top() +
          '<main class="page">' + stepsBar(2) +
          '<div class="summary-bar"><span><strong>' + esc(t.name) + '</strong> · ' + esc(b.area) + ' m² · ' + dur + ' h</span>' +
          '<button class="btn btn-ghost btn-sm" data-action="edit">Muuta tietoja</button></div>' +
          '<p class="muted help">Vihreä ruutu = vapaa työpari koko siivouksen ajaksi. Valitse aloitusaika.</p>' +
          A.cal.render(b.cal, opts) + '</main>';
        bindCommon(root);
        root.querySelector('[data-action="edit"]').addEventListener('click', function () { b.step = 1; draw(); });
        A.cal.bind(root, b.cal, opts, draw);
      }).catch(failed);
      return;
    }

    if (b.step === 3) {
      var preview = {
        date: b.date, start: b.start, duration: dur, type: b.type, area: +b.area, dirt: b.dirt,
        address: b.address, district: '', customer: b.customer, phone: b.phone, comment: b.comment, workers: []
      };
      root.innerHTML = top() +
        '<main class="page narrow">' + stepsBar(3) +
        '<div class="card"><h1>Tarkista varaus</h1>' + detailsList(preview) +
        '<p class="form-error" hidden></p>' +
        '<div class="actions"><button class="btn btn-ghost" data-action="back">' + icon('left') + 'Vaihda aika</button>' +
        '<button class="btn btn-primary" data-action="confirm">Vahvista varaus</button></div></div></main>';
      bindCommon(root);
      root.querySelector('[data-action="back"]').addEventListener('click', function () { b.step = 2; draw(); });
      root.querySelector('[data-action="confirm"]').addEventListener('click', function () {
        api.createOrder(preview).then(function () {
          b.step = 4; draw();
        }).catch(function (ex) {
          var err = root.querySelector('.form-error');
          err.textContent = ex.message; err.hidden = false;
        });
      });
      return;
    }

    // Vaihe 4: valmis
    root.innerHTML = top() +
      '<main class="page narrow"><div class="card success">' +
      '<span class="success-icon">' + icon('check') + '</span>' +
      '<h1>' + (company ? 'Tilaus on kirjattu' : 'Kiitos, varaus on vastaanotettu') + '</h1>' +
      '<p>' + esc(L.weekday(b.date) + ' ' + L.fmtDate(b.date) + ' klo ' + L.fmtHour(b.start)) + '</p>' +
      '<p class="muted">Ilmoitus lähti vapaille työntekijöille. Kaksi ensimmäistä, jotka ottavat työn, tulevat siivoamaan.</p>' +
      '<div class="actions center"><button class="btn btn-primary" data-action="new">' + (company ? 'Uusi tilaus' : 'Tee uusi varaus') + '</button>' +
      (company ? '<a class="btn btn-ghost" href="#/yritys">Takaisin kalenteriin</a>' : '<a class="btn btn-ghost" href="#/">Etusivulle</a>') +
      '</div></div></main>';
    bindCommon(root);
    root.querySelector('[data-action="new"]').addEventListener('click', function () {
      if (company) companyBooking = newBooking(); else booking = newBooking();
      draw();
    });
  }

  /* ================= TYÖNTEKIJÄ ================= */
  var workerCal = null;

  function offerItem(o) {
    var t = L.typeById(o.type);
    return '<li class="offer">' +
      '<div class="offer-main"><strong>' + esc(L.weekday(o.date) + ' ' + L.fmtDay(o.date) + ' klo ' + L.fmtRange(o)) + '</strong>' +
      '<span class="muted">' + esc(t.name + ' · ' + place(o) + ' · ' + o.duration + ' h') + '</span></div>' +
      '<span class="badge danger">' + o.workers.length + '/2</span>' +
      '<button class="btn btn-primary btn-sm" data-take="' + esc(o.id) + '">Ota työ</button></li>';
  }

  function tyontekija(root) {
    var s = ui.session;
    if (!s || s.role !== 'tyontekija') { location.hash = '#/kirjaudu/tyontekija'; return; }
    if (!workerCal) workerCal = { scale: 'viikko', focus: L.today() };
    function draw() { tyontekija(root); }

    loadAll().then(function (data) {
      var offers = L.offersFor(data.orders, s.id);
      var now = new Date();
      var hrs = L.monthHours(data.orders, s.id, now.getFullYear(), now.getMonth());
      var monthName = L.MONTHS[now.getMonth()];
      var total = hrs.done + hrs.planned;
      var pct = total ? Math.round(hrs.done / total * 100) : 0;

      var opts = {
        mode: 'tyontekija', orders: data.orders, wid: s.id, workersById: data.workersById,
        onOrder: function (id) { workerOrderModal(id, data, s, draw); }
      };

      root.innerHTML = ui.header({ user: s.name, role: 'Työntekijä', bell: offers.length }) +
        '<main class="page">' +
        '<div class="panels">' +
        '<section class="card"><div class="card-head"><h2>Uudet työt</h2><span class="badge">' + offers.length + '</span></div>' +
        (offers.length ? '<ul class="offer-list">' + offers.slice(0, 4).map(offerItem).join('') + '</ul>' +
          (offers.length > 4 ? '<button class="link" data-action="offers">Näytä kaikki (' + offers.length + ')</button>' : '')
          : emptyState('Ei uusia töitä juuri nyt.')) +
        '</section>' +
        '<section class="card"><div class="card-head"><h2>Tunnit · ' + monthName + '</h2></div>' +
        '<div class="hours-stats"><div><span class="big">' + hrs.done + ' h</span><span class="muted">tehty</span></div>' +
        '<div><span class="big">' + hrs.planned + ' h</span><span class="muted">tulossa</span></div></div>' +
        '<div class="progress"><span style="width:' + pct + '%"></span></div>' +
        '</section></div>' +
        A.cal.render(workerCal, opts) + '</main>';

      bindCommon(root);
      bindTake(root, s, draw);
      var all = root.querySelector('.card [data-action="offers"]');
      var bell = root.querySelector('.topbar .bell');
      [all, bell].forEach(function (el) {
        if (el) el.addEventListener('click', function () { offersModal(offers, s, draw); });
      });
      A.cal.bind(root, workerCal, opts, draw);
    }).catch(failed);
  }

  function bindTake(scope, s, draw) {
    scope.querySelectorAll('[data-take]').forEach(function (b) {
      b.addEventListener('click', function () {
        b.disabled = true;
        api.takeOrder(b.getAttribute('data-take'), s.id).then(function () {
          ui.closeModal();
          ui.toast('Työ on nyt sinun.', 'ok');
          draw();
        }).catch(function (ex) { ui.toast(ex.message, 'error'); draw(); });
      });
    });
  }

  function offersModal(offers, s, draw) {
    ui.openModal('<h2>Uudet työt</h2><p class="muted">Ensimmäiset kaksi, jotka ottavat työn, saavat sen.</p>' +
      (offers.length ? '<ul class="offer-list">' + offers.map(offerItem).join('') + '</ul>' : emptyState('Ei uusia töitä.')),
      function (m) { bindTake(m, s, draw); });
  }

  function workerOrderModal(id, data, s, draw) {
    var o = data.orders.filter(function (x) { return x.id === id; })[0];
    if (!o) return;
    var actions = '';
    if (o.done) {
      actions = '<p class="muted">Työ on merkitty valmiiksi.</p>';
    } else if (L.hasStarted(o.date, o.start)) {
      actions = '<button class="btn btn-primary" data-act="done">' + icon('check') + 'Merkitse valmiiksi</button>';
    } else {
      actions = '<button class="btn btn-danger" data-act="cancel">Peru osallistumiseni</button>' +
        '<p class="muted small">Peruessasi työ palaa vapaille työntekijöille ja ensimmäinen ottaja saa paikkasi.</p>';
    }
    ui.openModal('<h2>' + esc(L.typeById(o.type).name) + '</h2>' + statusBadge(o) +
      detailsList(o, data.workersById) + '<div class="actions">' + actions + '</div>', function (m) {
      var done = m.querySelector('[data-act="done"]');
      var cancel = m.querySelector('[data-act="cancel"]');
      if (done) done.addEventListener('click', function () {
        api.markDone(o.id, s.id).then(function () { ui.closeModal(); ui.toast('Merkitty valmiiksi.', 'ok'); draw(); })
          .catch(function (ex) { ui.toast(ex.message, 'error'); });
      });
      if (cancel) cancel.addEventListener('click', function () {
        api.cancelPart(o.id, s.id).then(function () {
          ui.closeModal(); ui.toast('Peruttu. Työ tarjottiin muille.', 'ok'); draw();
        }).catch(function (ex) { ui.toast(ex.message, 'error'); });
      });
    });
  }

  /* ================= YRITYS ================= */
  var companyCal = null;

  function orderRow(o, data) {
    var t = L.typeById(o.type);
    var staff = o.workers.map(function (w) { return workerName(w, data.workersById); }).join(', ') || 'Ei tekijöitä';
    var fix = '';
    if (L.needsWorkers(o) && !L.hasStarted(o.date, o.start)) {
      var free = L.freeWorkersFor(data.orders, data.workers, o);
      fix = '<div class="fix">' +
        '<select data-assign-select="' + esc(o.id) + '"' + (free.length ? '' : ' disabled') + '>' +
        (free.length ? free.map(function (w) { return '<option value="' + w.id + '">' + esc(w.first + ' ' + w.last) + '</option>'; }).join('')
          : '<option>Ei vapaita työntekijöitä</option>') + '</select>' +
        '<button class="btn btn-sm btn-primary" data-assign="' + esc(o.id) + '"' + (free.length ? '' : ' disabled') + '>Määrää työntekijä</button>' +
        '<button class="btn btn-sm btn-ghost" data-guest="' + esc(o.id) + '">Lisää vierastyöntekijä</button></div>';
    }
    return '<li class="order-row' + (fix ? ' needs' : '') + '">' +
      '<div class="order-main" data-open="' + esc(o.id) + '" role="button" tabindex="0">' +
      '<strong>' + esc(L.fmtRange(o)) + '</strong>' +
      '<span>' + esc(t.name + ' · ' + place(o)) + '</span>' +
      '<span class="muted">' + esc(staff) + '</span></div>' +
      statusBadge(o) + fix + '</li>';
  }

  function bindFix(scope, data, draw, reopen) {
    function after(msg) {
      ui.toast(msg, 'ok');
      draw();
      if (reopen) loadAll().then(reopen);
    }
    scope.querySelectorAll('[data-assign]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-assign');
        var sel = scope.querySelector('[data-assign-select="' + id + '"]');
        api.assignWorker(id, sel.value).then(function () { after('Työntekijä määrätty.'); })
          .catch(function (ex) { ui.toast(ex.message, 'error'); });
      });
    });
    scope.querySelectorAll('[data-guest]').forEach(function (b) {
      b.addEventListener('click', function () {
        api.addGuest(b.getAttribute('data-guest')).then(function () { after('Vierastyöntekijä lisätty.'); })
          .catch(function (ex) { ui.toast(ex.message, 'error'); });
      });
    });
    scope.querySelectorAll('[data-open]').forEach(function (el) {
      var go = function () { companyOrderModal(el.getAttribute('data-open'), draw); };
      el.addEventListener('click', go);
      el.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
    });
  }

  function timeline(date, data) {
    var list = L.ordersOn(data.orders, date);
    var span = L.DAY_END - L.DAY_START;
    var scale = '';
    for (var h = L.DAY_START; h <= L.DAY_END; h++) {
      scale += '<span style="left:' + ((h - L.DAY_START) / span * 100) + '%">' + h + '</span>';
    }
    function bars(filterFn) {
      return list.filter(filterFn).map(function (o) {
        return '<span class="tl-bar ' + (o.done ? 'is-done' : '') + '" style="left:' + ((o.start - L.DAY_START) / span * 100) +
          '%;width:' + (o.duration / span * 100) + '%" title="' + esc(L.fmtRange(o) + ' ' + o.address) + '">' + esc(place(o)) + '</span>';
      }).join('');
    }
    var rows = data.workers.map(function (w) {
      return '<div class="tl-row"><span class="tl-name">' + esc(w.first + ' ' + w.last.charAt(0) + '.') + '</span>' +
        '<div class="tl-track">' + bars(function (o) { return o.workers.indexOf(w.id) !== -1; }) + '</div></div>';
    }).join('');
    var hasGuest = list.some(function (o) { return o.workers.some(function (x) { return x.indexOf('vieras') === 0; }); });
    if (hasGuest) {
      rows += '<div class="tl-row"><span class="tl-name">Vieras</span><div class="tl-track">' +
        bars(function (o) { return o.workers.some(function (x) { return x.indexOf('vieras') === 0; }); }) + '</div></div>';
    }
    return '<div class="timeline"><div class="tl-scroll"><div class="tl-row tl-scale"><span class="tl-name"></span><div class="tl-track">' + scale + '</div></div>' +
      rows + '</div></div>';
  }

  function dayModal(date, draw) {
    loadAll().then(function (data) {
      var list = L.ordersOn(data.orders, date).sort(L.byTime);
      ui.openModal('<h2>' + esc(L.weekday(date) + ' ' + L.fmtDate(date)) + '</h2>' +
        '<p class="muted">' + list.length + ' työtä</p>' +
        timeline(date, data) +
        '<h3>Päivän työt</h3>' +
        (list.length ? '<ul class="order-list">' + list.map(function (o) { return orderRow(o, data); }).join('') + '</ul>' : emptyState('Ei töitä tänä päivänä.')),
        function (m) { bindFix(m, data, draw, function () { dayModal(date, draw); }); });
    });
  }

  function openOrdersModal(draw) {
    loadAll().then(function (data) {
      var list = data.orders.filter(function (o) { return L.needsWorkers(o) && !L.hasStarted(o.date, o.start); }).sort(L.byTime);
      ui.openModal('<h2>Avoimet työt</h2><p class="muted">Näihin töihin ei ole vielä kahta tekijää. Ilmoitus on lähetetty vapaille työntekijöille.</p>' +
        (list.length ? '<ul class="order-list">' + list.map(function (o) {
          return '<li class="order-date">' + esc(L.weekday(o.date) + ' ' + L.fmtDate(o.date)) + '</li>' + orderRow(o, data);
        }).join('') + '</ul>' : emptyState('Kaikissa töissä on tekijät.')),
        function (m) { bindFix(m, data, draw, function () { openOrdersModal(draw); }); });
    });
  }

  // Yritys voi vaihtaa jo määrätyn tekijän (vain työt, jotka eivät ole alkaneet)
  function swapControls(o, data) {
    if (o.done || L.hasStarted(o.date, o.start) || !o.workers.length) return '';
    var free = L.freeWorkersFor(data.orders, data.workers, o);
    var options = free.map(function (w) {
      return '<option value="' + esc(w.id) + '">' + esc(w.first + ' ' + w.last) + '</option>';
    }).join('') + '<option value="vieras">Vierastyöntekijä</option>';
    return '<h3>Vaihda tekijä</h3><ul class="order-list">' + o.workers.map(function (wid, i) {
      return '<li class="order-row"><div class="order-main"><strong>' + esc(workerName(wid, data.workersById)) + '</strong></div>' +
        '<div class="fix"><select data-swap-select="' + i + '">' + options + '</select>' +
        '<button class="btn btn-sm btn-primary" data-swap="' + i + '">Vaihda</button></div></li>';
    }).join('') + '</ul>';
  }

  function companyOrderModal(id, draw) {
    loadAll().then(function (data) {
      var o = data.orders.filter(function (x) { return x.id === id; })[0];
      if (!o) return;
      var reopen = function () { companyOrderModal(id, draw); };
      ui.openModal('<h2>' + esc(L.typeById(o.type).name) + '</h2>' + statusBadge(o) + detailsList(o, data.workersById) +
        '<ul class="order-list">' + (L.needsWorkers(o) && !L.hasStarted(o.date, o.start) ? orderRow(o, data) : '') + '</ul>' +
        swapControls(o, data),
        function (m) {
          bindFix(m, data, draw, reopen);
          m.querySelectorAll('[data-swap]').forEach(function (b) {
            b.addEventListener('click', function () {
              var i = b.getAttribute('data-swap');
              var to = m.querySelector('[data-swap-select="' + i + '"]').value;
              api.replaceWorker(o.id, o.workers[+i], to).then(function () {
                ui.toast('Tekijä vaihdettu.', 'ok'); draw(); reopen();
              }).catch(function (ex) { ui.toast(ex.message, 'error'); });
            });
          });
        });
    });
  }

  function yritys(root) {
    var s = ui.session;
    if (!s || s.role !== 'yritys') { location.hash = '#/kirjaudu/yritys'; return; }
    if (!companyCal) companyCal = { scale: 'viikko', focus: L.today() };
    function draw() { yritys(root); }

    loadAll().then(function (data) {
      var t = L.today();
      var todayList = L.ordersOn(data.orders, t);
      var open = data.orders.filter(function (o) { return L.needsWorkers(o) && !L.hasStarted(o.date, o.start); });
      var working = {};
      todayList.forEach(function (o) { o.workers.forEach(function (w) { working[w] = true; }); });

      var opts = {
        mode: 'yritys', orders: data.orders, workersById: data.workersById,
        onDay: function (date) { dayModal(date, draw); },
        onOrder: function (id) { companyOrderModal(id, draw); }
      };

      root.innerHTML = ui.header({ user: s.name, role: 'Yritys' }) +
        '<main class="page">' +
        '<div class="stats">' +
        '<button class="stat" data-action="today"><span class="big">' + todayList.length + '</span><span class="muted">työtä tänään</span></button>' +
        '<button class="stat' + (open.length ? ' alert' : '') + '" data-action="open"><span class="big">' + open.length + '</span><span class="muted">avointa työtä</span></button>' +
        '<div class="stat"><span class="big">' + Object.keys(working).length + '/' + data.workers.length + '</span><span class="muted">töissä tänään</span></div>' +
        '</div>' +
        '<div class="toolbar"><p class="muted help">Napauta päivää nähdäksesi vuorot. Punainen = työstä puuttuu tekijä.</p>' +
        '<a class="btn btn-primary btn-sm" href="#/yritys/uusi">Uusi tilaus</a></div>' +
        A.cal.render(companyCal, opts) + '</main>';

      bindCommon(root);
      root.querySelector('[data-action="today"]').addEventListener('click', function () { dayModal(t, draw); });
      root.querySelector('[data-action="open"]').addEventListener('click', function () { openOrdersModal(draw); });
      A.cal.bind(root, companyCal, opts, draw);
    }).catch(failed);
  }

  function bindCommon(root) {
    var out = root.querySelector('[data-action="logout"]');
    if (out) out.addEventListener('click', function () {
      api.logout().catch(function () { /* istunto poistetaan joka tapauksessa */ });
      ui.setSession(null);
      workerCal = null; companyCal = null; companyBooking = null;
      location.hash = '#/';
    });
  }

  A.views = { home: home, login: login, asiakas: asiakas, tyontekija: tyontekija, yritys: yritys };
})(window.App);
