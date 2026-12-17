// Case studies: tap or click a screen to see it larger. The screens arrive after the password
// (js/unlock.js), so the click is caught on the document.
//
// Computer: the picture as Stav set it in Figma, in the middle of the window (see fitToWindow).
// Phone (Stav, 16 Dec 2026): the picture opens full screen on black, upright and as large as the
// screen allows. Where the browser allows it (Android), the page also goes truly full screen, so the
// browser's own bars disappear; iPhone Safari does not allow that for pictures, so there it fills
// the browser window. Pinch or double-tap to zoom in, drag to move around. One press of the phone's
// Back button or one back swipe closes the picture and returns to the same spot on the page, as
// does the X. On a computer, Escape, Back or a click on the dark area around the picture close it.
(function () {
  'use strict';
  var dialog, crop, big, size = null, closing = null, pushed = false, wentFull = false;
  var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var phone = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches &&
                 Math.min(screen.width, screen.height) <= 600);

  // --- Phone: fit, then pinch, double-tap and drag -----------------------------------------------
  var view = { s: 1, x: 0, y: 0 }, base = { x: 0, y: 0, w: 0, h: 0 }, MAX = 5;

  // keep: the screen changed size while open (full screen starting, browser bars, turning the
  // phone); keep the zoom the reader chose instead of starting over.
  function fitPhone(keep) {
    var vw = window.innerWidth, vh = window.innerHeight, ratio = size.w / size.h;
    var w = Math.min(vw, vh * ratio), h = w / ratio;
    base = { x: (vw - w) / 2, y: (vh - h) / 2, w: w, h: h };
    big.style.width = w + 'px';
    big.style.height = h + 'px';
    big.style.left = base.x + 'px';
    big.style.top = base.y + 'px';
    if (keep && view.s > 1) clamp();
    else view = { s: 1, x: 0, y: 0 };
    paint();
  }

  // Keep the picture on screen: centred while it is smaller than the screen, edges never pulled in.
  function clamp() {
    var vw = window.innerWidth, vh = window.innerHeight;
    var w = base.w * view.s, h = base.h * view.s;
    view.x = w <= vw ? (vw - w) / 2 - base.x : Math.min(-base.x, Math.max(vw - w - base.x, view.x));
    view.y = h <= vh ? (vh - h) / 2 - base.y : Math.min(-base.y, Math.max(vh - h - base.y, view.y));
  }

  function paint(animate) {
    big.style.transition = animate && !still ? 'transform 260ms cubic-bezier(.2, .7, .2, 1)' : 'none';
    big.style.transform = 'translate(' + view.x + 'px,' + view.y + 'px) scale(' + view.s + ')';
  }

  // Zoom to scale s around a point on the screen (px, py).
  function zoomAt(s, px, py, animate) {
    s = Math.max(1, Math.min(MAX, s));
    var k = s / view.s;
    view.x = px - base.x - (px - base.x - view.x) * k;
    view.y = py - base.y - (py - base.y - view.y) * k;
    view.s = s;
    clamp();
    paint(animate);
  }

  var pts = {}, start = null, lastTap = 0, lastTapAt = null, moved = false;
  function count() { return Object.keys(pts).length; }
  function pair() { var k = Object.keys(pts); return [pts[k[0]], pts[k[1]]]; }

  function onDown(e) {
    if (!dialog.classList.contains('is-phone') || e.target.closest('.zoom-close')) return;
    pts[e.pointerId] = { x: e.clientX, y: e.clientY };
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) { /* keep going without capture */ }
    moved = false;
    if (count() === 2) {
      var p = pair();
      start = { d: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y), s: view.s,
                mx: (p[0].x + p[1].x) / 2, my: (p[0].y + p[1].y) / 2, x: view.x, y: view.y };
    } else if (count() === 1) {
      start = { px: e.clientX, py: e.clientY, x: view.x, y: view.y };
    }
  }

  function onMove(e) {
    if (!pts[e.pointerId]) return;
    pts[e.pointerId] = { x: e.clientX, y: e.clientY };
    if (count() === 2 && start && start.d) {
      var p = pair(), d = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
      var mx = (p[0].x + p[1].x) / 2, my = (p[0].y + p[1].y) / 2;
      // Move with the fingers' midpoint, then scale around it.
      view.x = start.x + (mx - start.mx);
      view.y = start.y + (my - start.my);
      view.s = start.s;
      zoomAt(start.s * d / start.d, mx, my, false);
      moved = true;
    } else if (count() === 1 && start && start.px !== undefined) {
      var dx = e.clientX - start.px, dy = e.clientY - start.py;
      if (Math.abs(dx) + Math.abs(dy) > 6) moved = true;
      if (view.s > 1) { view.x = start.x + dx; view.y = start.y + dy; clamp(); paint(false); }
    }
  }

  function onUp(e) {
    if (!pts[e.pointerId]) return;
    if (e.type === 'pointercancel') { moved = true; lastTap = 0; }
    delete pts[e.pointerId];
    if (count() === 1) {   // one finger left after a pinch: carry on dragging from here
      var k = Object.keys(pts)[0];
      start = { px: pts[k].x, py: pts[k].y, x: view.x, y: view.y };
      return;
    }
    if (count() > 0) return;
    start = null;
    if (moved) { lastTap = 0; return; }
    // Double-tap: zoom in on that spot, or back out.
    var now = Date.now();
    if (now - lastTap < 320 && lastTapAt && Math.hypot(e.clientX - lastTapAt.x, e.clientY - lastTapAt.y) < 30) {
      if (view.s > 1.05) { view.s = 1; view.x = 0; view.y = 0; clamp(); paint(true); }
      else zoomAt(2.5, e.clientX, e.clientY, true);
      lastTap = 0;
    } else {
      lastTap = now; lastTapAt = { x: e.clientX, y: e.clientY };
    }
  }

  // --- Computer ----------------------------------------------------------------------------------
  // Each picture is set as Stav set it in Figma (page "web full screen image", 14 Dec 2026), in a
  // 1440 x 900 window: its width, corner radius, crop and whether a white card sits behind it.
  // data-zoom on the picture holds them: "width radius top right bottom left white", and for the
  // tablet screens an eighth number, the width of the black line inside the edge (15 Dec), width as
  // a share of 1440, the crop as shares of the picture. Other windows scale the same design, and the
  // picture always sits in the middle, whatever the close button does.
  function fitToWindow(vw, vh) {
    var z = size.zoom, k = Math.min(vw / 1440, vh / 900);
    var cw = z.w * 1440 * k, ch = cw * size.h / size.w;
    var room = Math.min(1, (vw - 16) / cw, (vh - 16) / ch);   // never larger than the window
    cw *= room; ch *= room; k *= room;
    var full = cw / (1 - z.l - z.r);
    crop.style.width = Math.round(cw) + 'px';
    crop.style.height = Math.round(ch) + 'px';
    crop.style.borderRadius = Math.round(z.radius * k) + 'px';
    crop.style.background = z.white ? '#fff' : 'none';
    crop.style.setProperty('--edge', z.edge ? Math.max(1, Math.round(z.edge * k)) + 'px' : '0px');
    big.style.width = Math.round(full) + 'px';
    big.style.marginLeft = -Math.round(z.l * full) + 'px';
    big.style.marginTop = -Math.round(z.t * full * size.nh / size.nw) + 'px';
  }

  function layout() {
    if (!dialog || !dialog.open || !size) return;
    if (size.fit) fitToWindow(window.innerWidth, window.innerHeight);
    else fitPhone(true);
  }

  function zoomOf(img, nw, nh) {
    var v = (img.getAttribute('data-zoom') || '').split(' ').map(Number);
    if ((v.length === 7 || v.length === 8) && v.every(function (x) { return !isNaN(x); })) {
      return { w: v[0], radius: v[1], t: v[2], r: v[3], b: v[4], l: v[5], white: v[6] === 1, edge: v[7] || 0 };
    }
    // A picture not set in Figma: as wide as most of hers (1337 of 1440), at most 800 of 900 high.
    return { w: Math.min(1337, 800 * nw / nh) / 1440, radius: 10, t: 0, r: 0, b: 0, l: 0, white: false };
  }

  // --- Opening and closing -----------------------------------------------------------------------
  var source;
  function travel(back) {
    if (still || !source || !dialog.animate) return;
    var pan = dialog.querySelector('.zoom-pan');
    // A quick second tap starts the return at the exact frame the reader saw.
    var current = back ? getComputedStyle(pan).transform : 'none';
    var alpha = back ? getComputedStyle(dialog).opacity : 0;
    [pan, dialog].forEach(function (el) {
      el.getAnimations().forEach(function (animation) { animation.cancel(); });
    });
    var duration = back ? 230 : 300;
    var a = source.getBoundingClientRect(), b = big.getBoundingClientRect();
    if (a.width && a.height && b.width && b.height) {
      var r = pan.getBoundingClientRect();
      var sx = a.width / b.width, sy = a.height / b.height;
      var x = a.left - r.left - (b.left - r.left) * sx;
      var y = a.top - r.top - (b.top - r.top) * sy;
      var small = 'translate(' + x + 'px,' + y + 'px) scale(' + sx + ',' + sy + ')';
      pan.style.transformOrigin = '0 0';
      pan.animate({ transform: back ? [current, small] : [small, 'none'] }, {
        duration: duration, easing: back ? 'cubic-bezier(.32,0,.2,1)' : 'cubic-bezier(.2,.72,.24,1)',
        fill: back ? 'forwards' : 'none'
      });
    }
    return dialog.animate({ opacity: [alpha, back ? 0 : 1] }, {
      duration: duration, easing: back ? 'ease-in-out' : 'ease-out', fill: back ? 'forwards' : 'none'
    });
  }

  function shut() {
    if (!dialog.open || closing) return;
    closing = travel(true);
    if (!closing) { dialog.close(); return; }
    closing.onfinish = function () {
      closing = null;
      dialog.close();
    };
  }

  // True full screen (Android and other browsers that allow it), asked for in the tap itself.
  function goFull() {
    var el = document.documentElement, ask = el.requestFullscreen || el.webkitRequestFullscreen;
    if (!ask || document.fullscreenElement || document.webkitFullscreenElement) return;
    try {
      var p = ask.call(el, { navigationUI: 'hide' });
      wentFull = true;
      if (p && p.catch) p.catch(function () { wentFull = false; });
    } catch (err) { wentFull = false; }
  }

  function leaveFull() {
    if (!wentFull) return;
    wentFull = false;
    var out = document.exitFullscreen || document.webkitExitFullscreen;
    if ((document.fullscreenElement || document.webkitFullscreenElement) && out) {
      try { var p = out.call(document); if (p && p.catch) p.catch(function () {}); } catch (err) { /* fine */ }
    }
  }

  // Back on Android first leaves full screen. Close the picture with it, so one press is enough.
  function onFullChange() {
    if (document.fullscreenElement || document.webkitFullscreenElement) return;
    if (wentFull && dialog && dialog.open) { wentFull = false; shut(); }
  }

  function reset() {
    size = null;
    pts = {}; start = null; lastTap = 0;
    dialog.classList.remove('has-gutter', 'is-fit', 'is-phone');
    document.documentElement.style.removeProperty('--zoom-gutter');
    dialog.getAnimations({ subtree: true }).forEach(function (animation) { animation.cancel(); });
    closing = null;
    source = null;
    crop.removeAttribute('style');
    big.removeAttribute('style');
  }

  function build() {
    dialog = document.createElement('dialog');
    dialog.className = 'zoom';
    dialog.setAttribute('aria-label', 'Enlarged screen');
    dialog.innerHTML = '<button type="button" class="zoom-close" aria-label="Close"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 2L14 14M14 2L2 14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>' +
                       '<div class="zoom-pan"><div class="zoom-crop"><img alt="" draggable="false"></div></div>';
    document.body.appendChild(dialog);
    crop = dialog.querySelector('.zoom-crop');
    big = crop.querySelector('img');
    var pan = dialog.querySelector('.zoom-pan');
    dialog.querySelector('.zoom-close').addEventListener('click', shut);
    // A click on the dark area around a computer picture closes it too.
    dialog.addEventListener('click', function (e) {
      if (dialog.classList.contains('is-phone')) return;
      if (e.target === dialog || e.target.classList.contains('zoom-pan')) shut();
    });
    // Escape (and on Android, Back while the picture is open) fades out too.
    dialog.addEventListener('cancel', function (e) { e.preventDefault(); shut(); });
    dialog.addEventListener('close', function () {
      if (dialog.open) return;   // opened again before this close event arrived
      reset();
      leaveFull();
      // Closed by the X, Escape or a tap: take back the history step added on opening.
      if (pushed) { pushed = false; history.back(); }
    });
    pan.addEventListener('pointerdown', onDown);
    pan.addEventListener('pointermove', onMove);
    pan.addEventListener('pointerup', onUp);
    pan.addEventListener('pointercancel', onUp);
    window.addEventListener('resize', layout);
    document.addEventListener('fullscreenchange', onFullChange);
    document.addEventListener('webkitfullscreenchange', onFullChange);
    // iPhone Safari: keep its own page zoom out of the way while a picture is open.
    dialog.addEventListener('gesturestart', function (e) { e.preventDefault(); });
    // The phone's Back button or back swipe (and the browser's Back) closes the picture.
    window.addEventListener('popstate', function () {
      if (pushed && dialog.open) { pushed = false; shut(); }
    });
  }

  document.addEventListener('click', function (e) {
    var open = e.target.closest && e.target.closest('.zoom-open');
    if (!open) return;
    var img = open.querySelector('img');
    if (!img || !img.currentSrc || img.classList.contains('media-pending')) return;
    if (!dialog) build();
    if (dialog.open) return;
    source = img;
    var root = document.documentElement;
    var gutter = window.innerWidth - root.clientWidth;
    dialog.classList.toggle('has-gutter', gutter > 0);
    if (gutter) root.style.setProperty('--zoom-gutter', gutter + 'px');
    big.src = img.currentSrc;
    big.alt = img.alt;
    var nw = img.naturalWidth || 2 * img.clientWidth, nh = img.naturalHeight || nw;

    if (phone) {
      dialog.classList.add('is-phone');
      goFull();
      size = { w: nw, h: nh };
      dialog.showModal();
      fitPhone();
      // The tablet screens keep their thin black edge.
      if (zoomOf(img, nw, nh).edge) { big.style.outline = '1px solid #000'; big.style.outlineOffset = '-1px'; }
    } else {
      // Computer: the picture as set in Figma, in the middle of the window, no scrolling (Stav, 14 Dec 2026).
      dialog.classList.add('is-fit');
      dialog.showModal();
      // Sized from the picture on the page; if that has not loaded yet, from the enlarged copy.
      var place = function () {
        var w0 = img.naturalWidth || big.naturalWidth || nw, h0 = img.naturalHeight || big.naturalHeight || nh;
        var z = zoomOf(img, w0, h0);
        size = { fit: true, zoom: z, nw: w0, nh: h0,
                 w: w0 * (1 - z.l - z.r), h: h0 * (1 - z.t - z.b) };
        layout();
      };
      if (img.naturalWidth) place();
      else if (big.decode) big.decode().then(place, place);
      else big.addEventListener('load', place, { once: true });
    }
    travel(false);
    // One history step, so Back closes the picture instead of leaving the page.
    if (!pushed) { history.pushState({ zoom: true }, ''); pushed = true; }
  });
})();
