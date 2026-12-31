// Decrypt one case in this document. After one correct password the browser keeps it for this
// tab's session (sessionStorage, gone when the tab or browser closes), so the other cases open
// without asking again (Stav, 17 Dec 2026). A kept password that no longer works is dropped.
// Each person can have their own password (Stav, 23 Dec 2026). The page's key is sealed once per
// password, in a slot that also holds a number. Opening a case with a personal password reports that
// number and the case to Stav's visitor counter. It sends no name and no password.
(function () {
  'use strict';
  var root = document.documentElement;
  var form = document.querySelector('.gate');
  var holder = document.getElementById('locked');
  // js/early.js shows the top of the opened case while a kept password is tried. If it does not open, take it back.
  function showLock() {
    var early = document.querySelector('.case-hero.waiting');
    if (early) early.remove();
    root.classList.remove('unlocking');
  }
  if (!form || !holder || !window.crypto || !crypto.subtle || !window.TextEncoder || !window.TextDecoder) {
    showLock();
    return;
  }

  var button = form.querySelector('button');
  var payload = JSON.parse(holder.textContent);
  var msg = form.querySelector('.gate-msg');
  var field = form.querySelector('#pw');
  var KEEP = 'unlock:pw';
  function kept() { try { return sessionStorage.getItem(KEEP) || ''; } catch (e) { return ''; } }
  function keep(pw) { try { sessionStorage.setItem(KEEP, pw); } catch (e) { /* storage off: ask each time */ } }
  function forget() { try { sessionStorage.removeItem(KEEP); } catch (e) { /* fine */ } }
  msg.id = 'gate-feedback';
  field.setAttribute('aria-describedby', msg.id);
  function clearError() {
    if (!field.hasAttribute('aria-invalid')) return;
    field.removeAttribute('aria-invalid');
    msg.textContent = '';
  }
  field.addEventListener('input', clearError);

  function bytes(b64) {
    var s = atob(b64), out = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }
  function open(key, blob) {
    return crypto.subtle.decrypt({ name: 'AES-GCM', iv: blob.slice(0, 12) }, key, blob.slice(12));
  }
  // Personal passwords look like abcd-efgh-jkmn-pqrs. Forgive spaces and capitals from a pasted message.
  function tidy(password) {
    var code = password.trim().toLowerCase();
    return /^[a-z2-9]{4}(-[a-z2-9]{4}){3}$/.test(code) ? code : password;
  }
  function derive(password) {
    return crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey'])
      .then(function (base) {
        return crypto.subtle.deriveKey(
          { name: 'PBKDF2', salt: bytes(payload.salt), iterations: payload.rounds, hash: 'SHA-256' },
          base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
      });
  }

  // Which slot does this password open? Resolves to the page's key and the viewer number.
  async function unseal(wrap) {
    if (!payload.slots) return { key: wrap, viewer: 0 }; // a page built before personal passwords
    for (var i = 0; i < payload.slots.length; i++) {
      var plain;
      try {
        plain = await open(wrap, bytes(payload.slots[i]));
      } catch (error) {
        if (error.name === 'OperationError') continue;
        throw error;
      }
      var slot = JSON.parse(new TextDecoder().decode(plain));
      return {
        key: await crypto.subtle.importKey('raw', bytes(slot.k), 'AES-GCM', false, ['decrypt']),
        viewer: slot.n
      };
    }
    throw new DOMException('No slot opens with this password', 'OperationError');
  }
  // Number 0 is the main password, which is not reported. Only the live site reports.
  function report(viewer) {
    if (!viewer || location.hostname !== 'stav-fg.github.io') return;
    var path = 'viewer-' + String(viewer).padStart(2, '0') + '-' + form.dataset.slug;
    fetch('https://stavfg.goatcounter.com/count?e=true&p=' + path + '&t=' + path + '&rnd=' + Math.random().toString(36).slice(2),
      { mode: 'no-cors', credentials: 'omit', keepalive: true }).catch(function () { /* blocked: the case still opens */ });
  }

  async function reveal(key, page, how) {
    // Older cases have no dimensions. Decode their unsized images off-screen
    // before inserting the case. Rebuilt cases can load just the visible media.
    function fragment(html) {
      var box = document.createElement('div');
      box.innerHTML = html;
      return box;
    }
    var visual = fragment(page.hero);
    var body = fragment(page.body);
    var unsized = [];
    [visual, body].forEach(function (box) {
      box.querySelectorAll('img[data-locked]:not([width][height])').forEach(function (img) {
        img.loading = 'eager';
        unsized.push(loadMedia(img));
      });
    });
    await Promise.all(unsized);
    if (leftPage) return;
    // The top of the opened case takes the place of the password screen.
    var section = document.querySelector('.case-hero.waiting');
    function swap() {
      if (!section) {
        section = document.getElementById('open').content.querySelector('.case-hero').cloneNode(true);
        form.closest('.entry').after(section);
      }
      section.classList.remove('waiting');
      section.querySelector('.case-stage').replaceChildren(...visual.childNodes);
      form.closest('.entry').remove();
      section.after(...body.childNodes);
      root.classList.add('is-unlocked');
    }
    // After a typed password the case fades in over the lock; nothing is swapped in plain sight.
    if (how === 'password' && document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      var fade = document.startViewTransition(swap);
      fade.ready.catch(function () { /* the case still opens, without the fade */ });
      fade.finished.catch(function () { /* same */ });
      await fade.updateCallbackDone;
    } else swap();
    if (section.nextElementSibling) {
      var content = section.nextElementSibling;
      if (!content.hasAttribute('tabindex')) content.tabIndex = -1;
      content.focus({ preventScroll: true });
    }
    document.dispatchEvent(new CustomEvent('case:revealed', { detail: { how: how } }));
    function blobUrl(path, type) {
      return fetch(path, { credentials: 'omit', mode: 'same-origin' })
        .then(function (r) {
          if (!r.ok) throw new Error('Missing media');
          return r.arrayBuffer();
        })
        .then(function (buf) { return open(key, new Uint8Array(buf)); })
        .then(function (plain) { return URL.createObjectURL(new Blob([plain], { type: type })); });
    }
    function reserve(el) {
      var zoom = el.closest('.zoom-open');
      if (zoom) zoom.disabled = true;
      el.classList.add('media-pending');
      if (el.tagName === "IMG") {
        var w = Number(el.getAttribute('width')) || 1;
        var h = Number(el.getAttribute('height')) || 1;
        el.src = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '"/>');
      }
    }
    function loadMedia(el, tries) {
      tries = tries || 0;
      var poster = el.tagName === 'VIDEO';
      var image = poster ? new Image() : el;
      var zoom = el.closest('.zoom-open');
      return blobUrl(poster ? el.dataset.poster : el.dataset.locked,
                     poster ? el.dataset.posterType : el.dataset.type)
        .then(function (url) {
          image.src = url;
          return image.decode().catch(function () {
            // decode() can refuse a good picture when memory is short. Keep it if it loaded.
            if (image.complete && image.naturalWidth) return;
            if (image.complete) throw new Error('Unreadable media');
            return new Promise(function (resolve, reject) { image.onload = resolve; image.onerror = reject; });
          });
        }).then(function () {
          if (poster && el.hasAttribute('src')) return;
          if (poster) el.poster = image.src;
          if (!el.hasAttribute('width') || !el.hasAttribute('height')) {
            el.width = image.naturalWidth;
            el.height = image.naturalHeight;
          }
          if (zoom) zoom.disabled = false;
          el.classList.add('media-ready');
        }).catch(function () {
          // One lost download used to leave a broken picture for good. Try again three times, then
          // once more whenever the connection comes back.
          if (tries < 3) {
            return new Promise(function (resolve) { setTimeout(resolve, 600 * Math.pow(4, tries)); })
              .then(function () { return loadMedia(el, tries + 1); });
          }
          if (zoom) zoom.disabled = true;
          if (!poster) el.removeAttribute('src');
          window.addEventListener('online', function () { loadMedia(el, 3); }, { once: true });
        }).finally(function () { el.classList.remove('media-pending'); });
    }
    // Reserve every slot now. Fetch the hero first and decrypt later sections as they approach.
    var hero = [];
    var nearby = window.IntersectionObserver && new IntersectionObserver(function (entries, observer) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        loadMedia(entry.target);
      });
    }, { rootMargin: '500px 0px' });
    document.querySelectorAll('img[data-locked], video[data-poster]').forEach(function (el) {
      if (el.classList.contains('media-ready')) return;
      reserve(el);
      if (el.closest('.hero-visual')) hero.push(loadMedia(el));
      else if (nearby) nearby.observe(el);
      else loadMedia(el);
    });
    Promise.all(hero).then(function () { root.classList.add('just-unlocked'); });
    document.querySelectorAll('.video-play').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var frame = btn.closest('.video-frame');
        var v = frame && frame.querySelector('video[data-locked]');
        if (!v) return;
        btn.disabled = true;
        frame.classList.add('is-loading');
        blobUrl(v.dataset.locked, v.dataset.type)
          .then(function (url) {
            v.classList.remove('media-pending');
            v.src = url;
            v.controls = true;
            btn.remove();
            frame.classList.remove('is-loading');
            return v.play();
          })
          .catch(function () {
            btn.disabled = false;
            frame.classList.remove('is-loading');
          });
      });
    });
  }

  // Keep the controls disabled until the handler is ready. The input has no
  // name, so even a native submission cannot serialize the password.
  form.addEventListener('submit', function (event) {
    event.preventDefault();
    if (button.disabled || !field.value) return;
    clearError();
    button.disabled = field.disabled = true;
    form.setAttribute('aria-busy', 'true');
    msg.textContent = 'Checking…';
    var typed = tidy(field.value);
    field.value = '';
    attempt(typed, 'password').then(function () { keep(typed); }).catch(function (error) {
      if (error.name === 'OperationError') {
        field.setAttribute('aria-invalid', 'true');
        msg.textContent = 'Incorrect password. Try again.';
      } else {
        msg.textContent = 'Unable to open the case. Reload and try again.';
      }
      form.removeAttribute('aria-busy');
      button.disabled = field.disabled = false;
      field.focus({ preventScroll: true });
    });
  });

  function attempt(pw, how) {
    return derive(pw).then(unseal).then(function (slot) {
      return open(slot.key, bytes(payload.data)).then(function (plain) {
        report(slot.viewer);
        return reveal(slot.key, JSON.parse(new TextDecoder().decode(plain)), how);
      });
    });
  }

  // A restored history snapshot must not show the previous visitor's work.
  var leftPage = false;
  window.addEventListener('pagehide', function () {
    leftPage = true;
    field.value = '';
    if (root.classList.contains('is-unlocked') || button.disabled) root.hidden = true;
  });
  window.addEventListener('pageshow', function (event) {
    if (event.persisted && root.hidden) location.reload();
    else leftPage = false;
  });
  function ready() {
    msg.textContent = '';
    form.removeAttribute('aria-busy');
    field.disabled = button.disabled = false;
  }
  var saved = kept();
  if (!saved) { showLock(); ready(); return; }
  // Opened with the password from an earlier case: keep the lock hidden while it is tried.
  root.classList.add('unlocking');
  form.setAttribute('aria-busy', 'true');
  msg.textContent = 'Opening…';
  attempt(saved, 'saved').catch(function () {
    forget();
    ready();
  }).finally(showLock);
})();
