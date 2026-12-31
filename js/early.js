// Runs before the first paint. Home waits a moment for js/paper.js, so its first screen never jumps from
// finished to sketch. A case study whose password is kept never shows the password page: the top of the
// opened case (title, colours, hills, room for the device) is there from the first frame, while
// js/unlock.js tries the password.
(function () {
  var root = document.documentElement, path = location.pathname;
  function wait(name, ms) {
    root.classList.add(name);
    setTimeout(function () { root.classList.remove(name); }, ms);
  }
  try {
    if (/^\/(index\.html)?$/.test(path) && !matchMedia('(prefers-reduced-motion: reduce)').matches) wait('start', 2500);
    else if (/^\/work\/[\w-]+\.html$/.test(path) && path !== '/work/index.html' && sessionStorage.getItem('unlock:pw')) {
      root.classList.add('unlocking');
      // The page is still arriving. As soon as the template is complete, put its copy in place.
      var arriving = new MutationObserver(function () {
        var open = document.getElementById('open');
        if (!open || !document.getElementById('locked')) return;
        arriving.disconnect();
        var hero = open.content.querySelector('.case-hero').cloneNode(true);
        hero.classList.add('waiting');
        var room = document.createElement('div');
        room.className = document.body.className.replace(/.*\bcase-(\w+).*/, 'dev dev--$1');
        hero.querySelector('.case-stage').append(room);
        document.querySelector('.entry').after(hero);
      });
      arriving.observe(root, { childList: true, subtree: true });
    }
  } catch (e) { /* storage off */ }
})();
