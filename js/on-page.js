// Case studies, phones only: the "On this page" links stay pinned under the header (css: .on-page)
// and the link of the section being read is marked. The links arrive with the unlocked case study
// (js/unlock.js sends "case:revealed"), so this waits for them.
(function () {
  var root = document.documentElement;
  var head = document.querySelector('.site-head');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var nav = null, links = [], bands = [], current = null;

  // The pinned row sits right under the header, whatever height the header has.
  function headHeight() {
    if (head) root.style.setProperty('--head-h', head.offsetHeight + 'px');
  }

  // Cheap enough to run on every scroll event: one read per section.
  function mark() {
    if (!nav || !nav.offsetParent) return; // hidden above the phone breakpoint
    var box = nav.getBoundingClientRect(), line = box.bottom + 8, active = null;
    // Nothing is marked until the row is pinned: before that it is a plain list of the sections.
    if (box.top <= (head ? head.offsetHeight : 0) + 2) {
      bands.forEach(function (band, i) {
        if (band.getBoundingClientRect().top <= line) active = links[i];
      });
    }
    if (active === current) return;
    if (current) current.removeAttribute('aria-current');
    current = active;
    if (!active) return;
    active.setAttribute('aria-current', 'true');
    // Keep the marked link in view when the row is wider than the screen.
    var row = active.closest('ul'), r = row.getBoundingClientRect(), a = active.getBoundingClientRect();
    if (a.left < r.left + 20 || a.right > r.right - 20) {
      row.scrollBy({ left: a.left - r.left - 20, behavior: reduce.matches ? 'auto' : 'smooth' });
    }
  }
  function init() {
    if (nav) return;
    nav = document.querySelector('.on-page');
    if (!nav) return;
    nav.querySelectorAll('a[href^="#"]').forEach(function (a) {
      var band = document.getElementById(a.getAttribute('href').slice(1));
      if (band) { links.push(a); bands.push(band); }
    });
    headHeight();
    window.addEventListener('scroll', mark, { passive: true });
    window.addEventListener('resize', function () { headHeight(); mark(); });
    mark();
  }

  headHeight();
  document.addEventListener('case:revealed', init);
  init();
})();
