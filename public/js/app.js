/* Reititys (#/polku) ja uudelleenpiirto ikkunan koon muuttuessa. */
(function (A) {
  'use strict';
  var root;
  var current = null;

  function route() {
    var hash = location.hash || '#/';
    var parts = hash.replace(/^#\/?/, '').split('/');
    A.ui.closeModal();
    window.scrollTo(0, 0);

    switch (parts[0]) {
      case 'asiakas': current = function () { A.views.asiakas(root); }; break;
      case 'kirjaudu':
        var role = parts[1] === 'yritys' ? 'yritys' : 'tyontekija';
        var s = A.ui.session;
        if (s && s.role === role) { location.hash = '#/' + role; return; }
        current = function () { A.views.login(root, role); };
        break;
      case 'tyontekija': current = function () { A.views.tyontekija(root); }; break;
      case 'yritys':
        current = parts[1] === 'uusi' ? function () { A.views.asiakas(root, true); } : function () { A.views.yritys(root); };
        break;
      default: current = function () { A.views.home(root); };
    }
    current();
  }

  // Näkyvien päivien määrä (1/3/7) riippuu leveydestä: piirretään uudelleen kun se muuttuu
  var lastDays = 0;
  var timer;
  window.addEventListener('resize', function () {
    clearTimeout(timer);
    timer = setTimeout(function () {
      var n = A.cal.visibleDays();
      if (n !== lastDays) {
        lastDays = n;
        if (current && document.querySelector('.calendar')) current();
      }
    }, 150);
  });

  document.addEventListener('DOMContentLoaded', function () {
    root = document.getElementById('app');
    lastDays = A.cal.visibleDays();
    window.addEventListener('hashchange', route);
    route();
  });
})(window.App);
