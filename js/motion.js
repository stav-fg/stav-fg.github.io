// Blocks rise softly into place the first time they scroll into view (Stav, 15 Dec 2026).
// Only blocks below the first screen are hidden, so nothing on screen blinks when a page opens;
// after a password is typed, the case study that appears rises in as well. Nothing moves for
// people who ask for less motion, and without this script everything simply shows.
(function () {
  'use strict';
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  if (!('IntersectionObserver' in window)) return;

  // Home, the pictures on My work, About and the CV have their own (js/paper.js, js/scroll.js).
  var BLOCKS = '.reco figure, .strengths, .fold, .band .prose, .band .shot, .band .chart, .product, .next-title, .next-lead';

  var seen = new IntersectionObserver(function (entries) {
    var n = 0;
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      e.target.style.transitionDelay = Math.min(n++, 4) * 80 + 'ms';   // a short stagger
      e.target.classList.add('rv-in');
      seen.unobserve(e.target);
    });
  }, { rootMargin: '0px 0px -40px 0px' });

  // all: also blocks already on screen (a case study that has just been unlocked).
  function scan(all) {
    var vh = window.innerHeight;
    document.querySelectorAll(BLOCKS).forEach(function (el) {
      if (el.closest('.rv')) return;                       // inside a block that already moves
      if (!all && el.getBoundingClientRect().top < vh) return;
      if (el.querySelector('.rv')) return;                 // holds a block that already moves
      el.classList.add('rv');
      seen.observe(el);
    });
  }

  scan(false);
  // Let the browser handle cases, downloads, fragments, and modified clicks.
  // The four public pages share a header. Keeping it mounted lets visitors
  // switch again while a page is loading without losing the next click.
  var pages = ['/', '/index.html', '/about.html', '/work/', '/work/index.html', '/cv.html'];
  var current = location.pathname;
  if (pages.includes(current) && Element.prototype.animate && window.AbortController) {
    var request, transition;
    function styles(d) {
      return Array.from(d.querySelectorAll('link[rel=stylesheet]'), function (l) { return l.getAttribute('href'); }).join();
    }
    function cancel() {
      if (request) request.abort();
    }
    window.addEventListener('pagehide', cancel);
    window.addEventListener('popstate', function () {
      cancel();
      // Let a history traversal restore the original document and its scroll.
      if (current !== location.pathname) location.reload();
    });
    document.addEventListener('click', async function (event) {
      if (event.defaultPrevented || event.button || event.ctrlKey || event.shiftKey ||
          event.metaKey || event.altKey) return;
      var link = event.target.closest('a[href]');
      if (!link) return;
      cancel();
      if (!link.closest('.site-head') || link.target || link.hasAttribute('download') ||
          link.origin !== location.origin || link.hash || link.search || !pages.includes(link.pathname)) return;
      event.preventDefault();
      if (link.href === location.href) {
        window.scrollTo({ top: 0 });
        return;
      }
      request = new AbortController();
      var signal = request.signal;
      try {
        // Fetch immediately, but allow a second quick selection to replace
        // this one before committing a new history entry or starting a fade.
        var settled = new Promise(function (resolve) { setTimeout(resolve, 80); });
        var response = await fetch(link.href, { signal: signal, mode: 'same-origin', redirect: 'error' });
        if (!response.ok) throw new Error('Navigation unavailable');
        var doc = new DOMParser().parseFromString(await response.text(), 'text/html');
        var main = doc.getElementById('main');
        var footer = doc.querySelector('.site-foot');
        if (!main || !footer || !doc.querySelector('.site-nav')) throw new Error('Missing page');
        // A new version of the site was published since this page was opened: load it whole.
        if (styles(doc) !== styles(document)) throw new Error('New version');
        await settled;
        if (signal.aborted) return;
        var previous = transition || document.activeViewTransition;
        if (previous) await previous.finished;
        if (signal.aborted) return;
        seen.disconnect();
        var oldMain = document.getElementById('main');
        var oldFoot = document.querySelector('.site-foot');
        var layer = document.createElement('div');
        layer.className = 'previous-page';
        layer.inert = true;
        layer.setAttribute('aria-hidden', 'true');
        layer.style.top = oldMain.getBoundingClientRect().top + 'px';
        oldMain.replaceWith(main);
        oldFoot.replaceWith(footer);
        layer.append(oldMain, oldFoot);
        layer.querySelectorAll('[id]').forEach(function (el) { el.removeAttribute('id'); });
        document.body.append(layer);
        document.title = doc.title;
        var metadata = 'link[rel=canonical], meta[name=description], meta[property^="og:"]';
        document.head.querySelectorAll(metadata).forEach(function (node) { node.remove(); });
        document.head.append(...doc.head.querySelectorAll(metadata));
        document.querySelectorAll('.site-nav a').forEach(function (a) {
          if (a.pathname === link.pathname) a.setAttribute('aria-current', 'page');
          else a.removeAttribute('aria-current');
        });
        history.pushState(null, '', link.href);
        current = location.pathname;
        window.scrollTo({ top: 0, behavior: 'instant' });
        document.dispatchEvent(new CustomEvent('page:shown'));
        scan(false);
        // The old content fades above the new page but below the live header.
        // Native transition snapshots can intercept pointer events on fast clicks.
        transition = layer.animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: 220, easing: 'cubic-bezier(.25,.6,.3,1)', fill: 'both'
        });
        try { await transition.finished; } finally { layer.remove(); transition = null; }
      } catch (error) {
        if (!signal.aborted) location.assign(link.href);
      }
    });
  } else if (!('onpagereveal' in window)) {
    document.documentElement.classList.add('page-arriving');
  }

  document.addEventListener('case:revealed', function (e) {
    scan(!!(e.detail && e.detail.how === 'password'));
  });
})();
