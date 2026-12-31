// The header gets a thin line once the page is scrolled, and other rules know its height.
(function () {
  const root = document.documentElement;
  const header = document.querySelector('.site-head');
  const update = () => root.classList.toggle('has-scrolled', scrollY > 3);
  new ResizeObserver(() => root.style.setProperty('--mast-height', header.offsetHeight + 'px')).observe(header);
  window.addEventListener('scroll', update, { passive: true });
  update();
})();

// My work on a phone: two tabs choose which column of the AI table shows (Stav, 31 Dec 2026).
document.addEventListener('click', function (event) {
  var tab = event.target.closest && event.target.closest('.fold-tabs button');
  if (!tab) return;
  var fold = tab.closest('.fold');
  if (fold.dataset.view === tab.value) return;
  fold.dataset.view = tab.value;
  fold.querySelectorAll('.fold-tabs button').forEach(function (b) { b.setAttribute('aria-pressed', String(b === tab)); });
  fold.classList.remove('turned');
  void fold.offsetWidth;
  fold.classList.add('turned');
});
