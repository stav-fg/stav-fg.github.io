// Case studies: tap or click a screen to see it larger, in a dialog that can be scrolled and pinched.
// The screens arrive after the password (js/unlock.js), so the click is caught on the document.
//
// On a phone, a wide picture opens in landscape (Stav, 1 Dec 2026): the page goes full screen and
// turns to landscape where the browser allows it (Android). Where it doesn't (iPhone Safari has no
// full screen or orientation lock for pages), a phone held upright shows the picture turned on its
// side, filling the screen; held sideways, the picture simply fills the screen.
(function () {
  'use strict';
  var dialog, big, size = null;
  var phone = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches &&
                 Math.min(screen.width, screen.height) <= 600);

  function exitLandscape() {
    if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(function () {});
    try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) { /* not supported */ }
  }

  // Fit the picture to the screen; turn it on its side while the phone is held upright.
  function layout() {
    if (!dialog || !dialog.open || !size) return;
    var vw = window.innerWidth, vh = window.innerHeight, ratio = size.w / size.h;
    var upright = vh > vw;
    dialog.classList.toggle('is-rotated', upright);
    var w = upright ? Math.min(vh, vw * ratio) : Math.min(vw, vh * ratio);
    big.style.width = Math.floor(w * 0.98) + 'px';
  }

  function build() {
    dialog = document.createElement('dialog');
    dialog.className = 'zoom';
    dialog.setAttribute('aria-label', 'Enlarged screen');
    dialog.innerHTML = '<button type="button" class="zoom-close" aria-label="Close">×</button>' +
                       '<div class="zoom-pan"><img alt=""></div>';
    document.body.appendChild(dialog);
    big = dialog.querySelector('.zoom-pan img');
    dialog.querySelector('.zoom-close').addEventListener('click', function () { dialog.close(); });
    // A tap on the dark area around the screen closes it too.
    dialog.addEventListener('click', function (e) {
      if (e.target === dialog || e.target.classList.contains('zoom-pan')) dialog.close();
    });
    dialog.addEventListener('close', function () {
      if (size) exitLandscape();
      size = null;
      dialog.classList.remove('is-landscape', 'is-rotated');
      big.style.width = '';
    });
    // Leaving full screen with the phone's back gesture closes the picture as well.
    document.addEventListener('fullscreenchange', function () {
      if (!document.fullscreenElement && dialog.open && size) dialog.close();
    });
    window.addEventListener('resize', layout);
  }

  document.addEventListener('click', function (e) {
    var open = e.target.closest && e.target.closest('.zoom-open');
    if (!open) return;
    var img = open.querySelector('img');
    if (!img || !img.currentSrc) return;
    if (!dialog) build();
    big.src = img.currentSrc;
    big.alt = img.alt;
    var nw = img.naturalWidth || 2 * img.clientWidth, nh = img.naturalHeight || nw;

    if (phone && nw > nh * 1.1) {
      size = { w: nw, h: nh };
      dialog.classList.add('is-landscape');
      dialog.showModal();
      layout();
      var root = document.documentElement;
      var full = root.requestFullscreen ? root.requestFullscreen({ navigationUI: 'hide' }) : null;
      Promise.resolve(full)
        .then(function () {
          if (document.fullscreenElement && screen.orientation && screen.orientation.lock) {
            return screen.orientation.lock('landscape');
          }
        })
        .catch(function () { /* the browser said no: the turned picture is the fallback */ })
        .then(layout);
      return;
    }

    // Screens are exported at twice their size: show at least that, or twice what the page shows.
    big.style.width = Math.round(Math.min(nw, Math.max(nw / 2, 2 * img.clientWidth))) + 'px';
    dialog.showModal();
    dialog.querySelector('.zoom-pan').scrollTo(0, 0);
  });
})();
