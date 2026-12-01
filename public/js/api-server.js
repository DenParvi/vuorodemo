/* Palvelinversio: samat funktiot kuin api.js, mutta PHP-rajapinnan kautta.
   Kun sivu avataan tiedostona (file://), käytetään selaimen demodataa. */
(function (A) {
  'use strict';
  if (location.protocol === 'file:') return;

  var BASE = 'api/index.php?action=';

  function call(action, payload) {
    var opts = { method: payload ? 'POST' : 'GET', credentials: 'same-origin', headers: {} };
    if (payload) {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(payload);
    }
    return fetch(BASE + encodeURIComponent(action), opts).then(function (res) {
      return res.json().catch(function () {
        return { error: 'Palvelin ei vastannut. Lataa sivu uudelleen.' };
      }).then(function (json) {
        if (!res.ok || json.error) {
          var err = new Error(json.error || 'Tuntematon virhe.');
          err.status = res.status;
          if (res.status === 401 && action !== 'login') A.ui.setSession(null);
          throw err;
        }
        return json.data;
      });
    }, function () {
      throw new Error('Ei yhteyttä palvelimeen.');
    });
  }

  A.api = {
    login: function (u, p) { return call('login', { username: u, password: p }); },
    logout: function () { return call('logout', {}); },
    workers: function () { return call('workers'); },
    orders: function () { return call('orders'); },
    slots: function () { return call('slots'); },
    createOrder: function (data) { return call('createOrder', data); },
    takeOrder: function (id) { return call('take', { id: +id }); },
    cancelPart: function (id) { return call('cancel', { id: +id }); },
    markDone: function (id) { return call('done', { id: +id }); },
    assignWorker: function (id, wid) { return call('assign', { id: +id, worker: wid }); },
    replaceWorker: function (id, from, to) { return call('replace', { id: +id, from: from, to: to }); },
    addGuest: function (id) { return call('guest', { id: +id }); },
    resetDemo: function () { return call('reset', {}); }
  };
})(window.App);
