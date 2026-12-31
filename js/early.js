// Runs before the first paint. Home waits a moment for js/paper.js, so its first screen never jumps from
// finished to sketch. A case study whose password is kept hides the lock while js/unlock.js tries it.
(function () {
  var root = document.documentElement, path = location.pathname;
  function wait(name, ms) {
    root.classList.add(name);
    setTimeout(function () { root.classList.remove(name); }, ms);
  }
  try {
    if (/^\/(index\.html)?$/.test(path) && !matchMedia('(prefers-reduced-motion: reduce)').matches) wait('start', 2500);
    else if (/^\/work\/[\w-]+\.html$/.test(path) && path !== '/work/index.html' && sessionStorage.getItem('unlock:pw')) root.classList.add('unlocking');
  } catch (e) { /* storage off */ }
})();
