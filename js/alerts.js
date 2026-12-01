// Visit alerts. Every page also loads GoatCounter (gc.zgo.at/count.js), which counts visits without
// cookies; its dashboard is at https://stavfg.goatcounter.com.
//
// This file sends a push to Stav's phone through ntfy (https://ntfy.sh, the ntfy app subscribed to
// TOPIC) when:
//   - a new visit starts (once per visit: the first page, where the visitor came from, the device),
//   - a case study opens (once per case study per visit, and whether the password was just typed),
//   - the CV is downloaded.
// Nothing is sent from localhost, from bots, or from a browser marked as Stav's own: open any page
// with #me at the end of the address to mark the browser, #not-me to undo it (GoatCounter's own
// #toggle-goatcounter does the same, so it stops counting that browser too). #alert-test sends one
// test alert, even from a marked browser.
(function () {
  var TOPIC = 'portfolio-jlj2inoh25ap78fb91i6';
  var SITE = 'Stav Fisher Gross';

  function storage(kind) { try { return window[kind]; } catch (e) { return null; } }
  var local = storage('localStorage'), session = storage('sessionStorage');
  function get(store, key) { try { return store ? store.getItem(key) : null; } catch (e) { return null; } }
  function set(store, key, value) {
    try { if (store) { if (value === null) store.removeItem(key); else store.setItem(key, value); } } catch (e) { /* fine */ }
  }
  function dropHash() { history.replaceState(null, '', location.pathname + location.search); }

  var hash = location.hash;
  if (hash === '#me' || hash === '#not-me') {
    set(local, 'skipgc', hash === '#me' ? 't' : null);
    dropHash();
    window.alert(hash === '#me'
      ? 'This browser is now marked as yours: no alerts and no counting from it.'
      : 'This browser is no longer marked as yours.');
  }
  var test = hash === '#alert-test';
  if (test) dropHash();

  var ua = navigator.userAgent;
  var isLocal = location.protocol === 'file:' || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  var isBot = navigator.webdriver || /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|embedly|quora/i.test(ua);
  var off = isLocal || isBot || get(local, 'skipgc') === 't';

  function device() {
    if (/iPad|Tablet/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'a tablet';
    return /Mobi|Android|iPhone/i.test(ua) ? 'a phone' : 'a computer';
  }
  function pageName() {
    var t = document.title;
    if (t.indexOf(SITE + ' · ') === 0) return 'Home';
    return t.replace(' · ' + SITE, '');
  }
  // Where the visitor came from: another site's name, or null when they came from this site.
  function source() {
    if (!document.referrer) return 'a direct link or an app';
    try {
      var h = new URL(document.referrer).hostname.replace(/^www\./, '');
      return h === location.hostname ? null : h;
    } catch (e) { return 'unknown'; }
  }

  // A plain-text POST with the details in the address, so the browser sends it without a CORS
  // preflight, and sendBeacon still delivers it when the page is closing (the CV download).
  function send(title, lines, tags, force) {
    if (off && !force) return;
    var url = 'https://ntfy.sh/' + TOPIC +
      '?title=' + encodeURIComponent(title) +
      '&tags=' + encodeURIComponent(tags) +
      '&click=' + encodeURIComponent(location.origin + location.pathname);
    var body = lines.join('\n');
    try { if (navigator.sendBeacon && navigator.sendBeacon(url, body)) return; } catch (e) { /* try fetch */ }
    try { fetch(url, { method: 'POST', body: body, mode: 'no-cors', keepalive: true }); } catch (e) { /* give up */ }
  }
  // Also log it as a GoatCounter event, so the dashboard lists it next to the visits.
  function count(path, title) {
    if (off) return;
    try { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: path, title: title, event: true }); } catch (e) { /* fine */ }
  }
  // Each kind of alert once per visit (a visit = this browser tab until it is closed).
  function once(key) {
    if (off || get(session, 'alert:' + key)) return false;
    set(session, 'alert:' + key, '1');
    return true;
  }

  if (test) send('Test alert', ['Alerts from your portfolio reach this phone.'], 'white_check_mark', true);

  // A new visit: the first page opened from outside the site.
  var from = source();
  if (from !== null && once('visit')) {
    send('New visitor on your portfolio', ['Opened: ' + pageName(), 'From: ' + from, 'On: ' + device()], 'wave');
  }

  // A case study opened (js/unlock.js sends "case:revealed"; this file loads before it).
  document.addEventListener('case:revealed', function (e) {
    var slug = location.pathname.replace(/^.*\/|\.html$/g, '');
    if (!slug || !once('case:' + slug)) return;
    var name = pageName();
    var typed = e.detail && e.detail.how === 'password';
    send(typed ? 'Someone entered your password' : 'Case study opened',
         ['Opened: ' + name, typed ? 'They typed the password just now.' : 'Already signed in during this visit.', 'On: ' + device()],
         'unlock');
    count('case-opened-' + slug, 'Case study opened: ' + name);
  });

  // The CV downloaded, from any Download CV link.
  document.addEventListener('click', function (e) {
    var link = e.target.closest && e.target.closest('a[href$="stav-fisher-gross-cv.pdf"]');
    if (!link || !once('cv')) return;
    send('Your CV was downloaded', ['From the ' + pageName() + ' page', 'On: ' + device()], 'page_facing_up');
    count('cv-download', 'CV downloaded');
  });
})();
