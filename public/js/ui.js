/* Yleiset käyttöliittymäapurit: suojaus, modaali, ilmoitus, ikonit, istunto. */
(function (A) {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  var ICONS = {
    home: '<path d="M4 11l8-7 8 7"/><path d="M6 10v9h12v-9"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 20c1.5-4 5-5 8-5s6.5 1 8 5"/>',
    broom: '<path d="M14 4l6 6"/><path d="M17 7l-7 7"/><path d="M10 14l-5 2-1 4 4-1 2-5z"/>',
    building: '<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2"/>',
    bell: '<path d="M6 16V11a6 6 0 0112 0v5l2 2H4z"/><path d="M10 20a2 2 0 004 0"/>',
    left: '<path d="M15 5l-7 7 7 7"/>',
    right: '<path d="M9 5l7 7-7 7"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    check: '<path d="M5 12l5 5 9-10"/>',
    logout: '<path d="M15 4h4v16h-4"/><path d="M10 8l-4 4 4 4"/><path d="M6 12h10"/>',
    clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>'
  };

  function icon(name, cls) {
    return '<svg class="icon ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
  }

  /* --- Modaali --- */
  var modalRoot;
  function openModal(html, onBind) {
    modalRoot = modalRoot || document.getElementById('modal-root');
    modalRoot.innerHTML =
      '<div class="modal-backdrop" data-close="1">' +
      '<div class="modal" role="dialog" aria-modal="true">' +
      '<button class="icon-btn modal-close" data-close="1" aria-label="Sulje">' + icon('close') + '</button>' +
      html + '</div></div>';
    document.body.classList.add('no-scroll');
    var backdrop = modalRoot.firstChild;
    backdrop.addEventListener('click', function (e) {
      var t = e.target.closest('[data-close]');
      if (t && (t === backdrop ? e.target === backdrop : true)) closeModal();
    });
    if (onBind) onBind(backdrop.querySelector('.modal'));
  }
  function closeModal() {
    if (modalRoot) modalRoot.innerHTML = '';
    document.body.classList.remove('no-scroll');
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeModal(); });

  /* --- Ilmoitus --- */
  var toastTimer;
  function toast(msg, kind) {
    var el = document.getElementById('toast');
    el.textContent = msg;
    el.className = 'toast show ' + (kind || '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.className = 'toast'; }, 2800);
  }

  /* --- Istunto (vain demo) --- */
  var SKEY = 'vuorodemo-session';
  function getSession() {
    try { return JSON.parse(sessionStorage.getItem(SKEY)); } catch (e) { return null; }
  }
  function setSession(s) {
    try {
      if (s) sessionStorage.setItem(SKEY, JSON.stringify(s));
      else sessionStorage.removeItem(SKEY);
    } catch (e) { /* ei haittaa */ }
    A.ui.session = s;
  }

  /* --- Yläpalkki --- */
  function header(opts) {
    opts = opts || {};
    var right = '';
    if (opts.user) {
      right =
        (opts.bell != null ? '<button class="icon-btn bell" data-action="offers" aria-label="Uudet työt">' + icon('bell') +
          (opts.bell > 0 ? '<span class="dot-count">' + opts.bell + '</span>' : '') + '</button>' : '') +
        '<span class="who">' + esc(opts.user) + '</span>' +
        '<button class="icon-btn" data-action="logout" aria-label="Kirjaudu ulos" title="Kirjaudu ulos">' + icon('logout') + '</button>';
    } else if (opts.back) {
      right = '<a class="link" href="#/">' + icon('left') + 'Etusivu</a>';
    }
    return '<header class="topbar"><a class="brand" href="#/"><span class="brand-mark"></span>Vuorodemo</a>' +
      (opts.role ? '<span class="role-tag">' + esc(opts.role) + '</span>' : '') +
      '<div class="topbar-right">' + right + '</div></header>';
  }

  A.ui = {
    esc: esc, icon: icon, openModal: openModal, closeModal: closeModal, toast: toast,
    getSession: getSession, setSession: setSession, header: header, session: getSession()
  };
})(window.App);
