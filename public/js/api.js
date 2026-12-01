/* Rajapintakerros. Vaiheessa 1 toimii selaimen muistissa (mock).
   Vaiheessa 2 samat funktiot kutsuvat PHP-rajapintaa (fetch → JSON),
   joten käyttöliittymää ei tarvitse muuttaa. */
(function (A) {
  'use strict';
  var L = A.logic;
  var D = A.data;

  function ok(v) { return Promise.resolve(JSON.parse(JSON.stringify(v))); }
  function fail(msg) { return Promise.reject(new Error(msg)); }
  function find(id) {
    var list = D.db().orders;
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  function name(w) { return w.first + ' ' + w.last; }

  A.api = {
    login: function (username, password) {
      var u = String(username || '').trim().toLowerCase();
      var p = String(password || '').trim().toLowerCase();
      var all = D.WORKERS.map(function (w) { return { user: w, role: 'tyontekija' }; })
        .concat([{ user: D.ADMIN, role: 'yritys' }]);
      for (var i = 0; i < all.length; i++) {
        var a = all[i];
        if (a.user.login === u && a.user.first.toLowerCase() === p) {
          return ok({ id: a.user.id, role: a.role, name: name(a.user), first: a.user.first });
        }
      }
      return fail('Väärä käyttäjätunnus tai salasana.');
    },

    workers: function () { return ok(D.WORKERS); },

    orders: function () { return ok(D.db().orders); },

    // Asiakkaalle vain varatut ajat ilman muiden asiakkaiden tietoja
    slots: function () {
      return ok(D.db().orders.map(function (o) {
        return { date: o.date, start: o.start, duration: o.duration, workers: [] };
      }));
    },

    logout: function () { return ok(true); },

    createOrder: function (data) {
      var dur = L.duration(data.type, +data.area);
      if (!dur) return fail('Tarkista siivouksen tyyppi ja pinta-ala.');
      if (!data.address || !data.customer || !data.phone) return fail('Täytä pakolliset kentät.');
      if (L.hasStarted(data.date, data.start)) return fail('Valittu aika on jo mennyt.');
      if (L.freeSlots(D.db().orders, data.date, data.start, dur) < 1) {
        return fail('Valittu aika ehdittiin juuri varata. Valitse toinen aika.');
      }
      var db = D.db();
      var order = {
        id: 'o' + (db.nextId++),
        date: data.date, start: data.start, duration: dur,
        type: data.type, area: +data.area, dirt: data.dirt,
        address: data.address, district: data.district || '',
        customer: data.customer, phone: data.phone, comment: data.comment || '',
        workers: [], done: false
      };
      db.orders.push(order);
      D.save();
      return ok(order);
    },

    // "Kuten taksissa": ensimmäiset kaksi saavat työn
    takeOrder: function (orderId, wid) {
      var o = find(orderId);
      if (!o) return fail('Työtä ei löytynyt.');
      if (!L.needsWorkers(o)) return fail('Joku ehti jo ottaa tämän työn.');
      if (o.workers.indexOf(wid) !== -1) return fail('Olet jo tässä työssä.');
      if (L.workerBusy(D.db().orders, wid, o.date, o.start, o.duration, o.id)) return fail('Sinulla on jo työ samaan aikaan.');
      o.workers.push(wid);
      D.save();
      return ok(o);
    },

    cancelPart: function (orderId, wid) {
      var o = find(orderId);
      if (!o) return fail('Työtä ei löytynyt.');
      if (L.hasStarted(o.date, o.start)) return fail('Alkanutta työtä ei voi perua.');
      var i = o.workers.indexOf(wid);
      if (i === -1) return fail('Et ole tässä työssä.');
      o.workers.splice(i, 1);
      D.save();
      return ok(o);
    },

    markDone: function (orderId, wid) {
      var o = find(orderId);
      if (!o) return fail('Työtä ei löytynyt.');
      if (o.workers.indexOf(wid) === -1) return fail('Et ole tässä työssä.');
      if (!L.hasStarted(o.date, o.start)) return fail('Työ ei ole vielä alkanut.');
      o.done = true;
      D.save();
      return ok(o);
    },

    assignWorker: function (orderId, wid) {
      var o = find(orderId);
      if (!o) return fail('Työtä ei löytynyt.');
      if (!L.needsWorkers(o)) return fail('Työssä on jo tarpeeksi tekijöitä.');
      if (L.workerBusy(D.db().orders, wid, o.date, o.start, o.duration, o.id)) return fail('Työntekijällä on jo työ samaan aikaan.');
      o.workers.push(wid);
      D.save();
      return ok(o);
    },

    replaceWorker: function (orderId, fromWid, toWid) {
      var o = find(orderId);
      if (!o) return fail('Työtä ei löytynyt.');
      if (o.done || L.hasStarted(o.date, o.start)) return fail('Alkanutta työtä ei voi muuttaa.');
      var i = o.workers.indexOf(fromWid);
      if (i === -1) return fail('Tekijä ei ole enää tässä työssä.');
      if (toWid === 'vieras') toWid = 'vieras-' + Date.now();
      else {
        if (o.workers.indexOf(toWid) !== -1) return fail('Työntekijä on jo tässä työssä.');
        if (L.workerBusy(D.db().orders, toWid, o.date, o.start, o.duration, o.id)) return fail('Työntekijällä on jo työ samaan aikaan.');
      }
      o.workers[i] = toWid;
      D.save();
      return ok(o);
    },

    addGuest: function (orderId) {
      var o = find(orderId);
      if (!o) return fail('Työtä ei löytynyt.');
      if (!L.needsWorkers(o)) return fail('Työssä on jo tarpeeksi tekijöitä.');
      o.workers.push('vieras-' + Date.now());
      D.save();
      return ok(o);
    },

    resetDemo: function () { D.reset(); return ok(true); }
  };
})(window.App);
