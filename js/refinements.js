// The header gets a thin line once the page is scrolled, and other rules know its height.
(function () {
  const root = document.documentElement;
  const header = document.querySelector('.site-head');
  const update = () => root.classList.toggle('has-scrolled', scrollY > 3);
  new ResizeObserver(() => root.style.setProperty('--mast-height', header.offsetHeight + 'px')).observe(header);
  window.addEventListener('scroll', update, { passive: true });
  update();
})();
