/* About and CV: sheets settle once as they come into view, and the route is drawn with the scroll.
   Only the script hides things (class sc-w), so without it every word and picture is simply there. */
(() => {
const still = matchMedia('(prefers-reduced-motion: reduce)');
if (still.matches || !window.IntersectionObserver || !window.ResizeObserver || !Element.prototype.animate) return;
const $$ = (s, r) => [...r.querySelectorAll(s)], clamp = (v, a, b) => v < a ? a : v > b ? b : v, narrow = () => innerWidth <= 900;
const OUT = 'cubic-bezier(.2,.7,.2,1)', SOFT = 'cubic-bezier(.3,.1,.3,1)', SETTLE = 'cubic-bezier(.36,.18,.18,1)';
/* the last keyframe is left out on purpose: each move ends wherever the element really is */
const move = (el, from, ms, delay, easing = OUT) => el && el.animate([{ ...from, offset: 0 }], { duration: ms, delay, easing, fill: 'backwards' });
const fade = (el, ms, delay) => move(el, { opacity: 0 }, ms, delay, SOFT);
const pile = (f, i) => { const s = i % 2 ? 1 : -1, u = f.querySelector('.sheet'), t = f.querySelector('.photo'), k = narrow() ? .8 : 1;
  move(u, { translate: `0 ${12 * k}px`, rotate: `${s * 2.5}deg` }, 700, 0, SETTLE); fade(u, 220, 0);
  move(t, { translate: `0 ${-8 * k}px` }, 560, 150, SETTLE); fade(t, 240, 150);
  fade(f.querySelector('figcaption'), 300, 320) };
const rise = (els, d, ms) => els.forEach(e => { move(e, { translate: `0 ${d}px` }, ms, 0); fade(e, ms * .65, 0) });

function begin(main, signal) {
const about = main.querySelector('.stops'), cv = main.querySelector('.roles'), list = about || cv;
if (!list) return;
const items = new Map(), wait = (el, play) => { if (el.getBoundingClientRect().top < innerHeight * .98 && el.tagName !== 'FIGURE') return; el.classList.add('sc-w'); items.set(el, play) };
/* ---------- 1. things that arrive once ---------- */
$$('.pictures figure', main).forEach((f, i) => wait(f, () => pile(f, i)));
if (about) $$('.stop', main).forEach(s => wait(s, () => rise([...s.querySelector('.stop-body').children], 7, 650)));
if (cv) { $$('.role', main).forEach(r => wait(r, () => rise([...r.querySelector('.role-body').children], 5, 600))); $$('.cv-more > .wrap', main).forEach(g => { g.classList.add('sc-g'); wait(g, () => rise([g], 5, 600)) }) }
const show = (el, play) => { const p = items.get(el); if (!p) return; items.delete(el); sheets.unobserve(el); words.unobserve(el); el.classList.remove('sc-w'); if (play) p() };
/* the area reaches far above the window: what was jumped over counts as seen */
const watch = m => new IntersectionObserver(l => l.forEach(e => { if (e.isIntersecting) show(e.target, e.boundingClientRect.bottom > 0) }), { rootMargin: `99999px 0px ${m} 0px` });
const sheets = watch('-8%'), words = watch('0%');
items.forEach((p, el) => (el.tagName === 'FIGURE' ? sheets : words).observe(el));

/* ---------- 2. the line that follows the scroll ---------- */
const V = { row: about ? '.stop' : '.role', head: about ? main.querySelector('.journey h2') : null };
list.classList.add(about ? 'sc-route' : 'sc-jobs');
const piles = $$('.pictures figure', main).map(f => ({ f, u: f.querySelector('.sheet'), t: 0, h: 0, v: null }));
let raf = 0, last = 0;
const S = { x: 0, v: 0, w: 18 }, L = { x: 0, v: 0, w: 9 };
/* critically damped, solved exactly: the same path at any frame rate, never past its goal */
const follow = (s, to, dt) => { const d = s.x - to, c = s.v + s.w * d, e = Math.exp(-s.w * dt); s.x = to + (d + c * dt) * e; s.v = (s.v - s.w * c * dt) * e; if (Math.abs(s.x - to) < .15 && Math.abs(s.v) < 4) { s.x = to; s.v = 0; return false } return true };
const measure = () => {
  /* a new width moves the stops: the line stays at the same stop, not at the same pixel */
  const o = V.rows, at = o && V.tip > V.a ? o.findLastIndex(r => r.t <= V.tip) : -1, part = at < 0 ? 0 : (V.tip - o[at].t) / o[at].h;
  const y = scrollY, top = e => e.getBoundingClientRect().top + y; V.vh = innerHeight; V.max = document.documentElement.scrollHeight - V.vh;
  piles.forEach(p => { const r = p.f.firstElementChild.getBoundingClientRect(); p.t = r.top + y; p.h = r.height });
  const one = matchMedia('(max-width:40rem)').matches;
  V.rows = $$(V.row, list).map((el, i, a) => { const t = top(el), h = el.offsetHeight, r = { el, t, h, m: one && V.head ? el.firstElementChild.offsetHeight : 0, d: null, e: null };
    if (!V.head) { r.t = t + 13; r.none = i === a.length - 1 } else if (!i) { r.t += 10; r.h -= 10; if (r.m) r.m -= 10 } r.dot = V.head ? t + 10 : t + 13; return r });
  V.a = V.rows[0].t; const z = V.rows.at(-1); V.b = V.head ? z.t + z.h : z.t;
  if (at >= 0) { const n = V.rows[at], t = Math.min(V.b, n.t + n.h * part); L.x += t - V.tip; V.tip = t } };
/* the line's tip stands a little below the middle of the window; near the end of the page it runs on to the last stop */
const goal = () => { const y = scrollY, k = clamp((y - V.max + V.vh * .5) / (V.vh * .5), 0, 1); return clamp(y + V.vh * (.64 + .36 * k * k * (3 - 2 * k)), V.a, V.b) };
const set = (r, key, name, v) => { v = Math.round(v * 1e4) / 1e4; if (r[key] !== v) { r[key] = v; r.el.style.setProperty(name, v) } };
const paint = () => { const y = S.x, far = narrow() ? 4 : 6;
  for (const p of piles) { const c = clamp((p.t + p.h / 2 - y - V.vh / 2) / (V.vh / 2 + p.h / 2), -1, 1), v = (-far * c).toFixed(1); if (v !== p.v) { p.v = v; p.u.style.translate = `0 ${v}px` } }
  const x = V.tip = Math.max(V.tip ?? 0, L.x); let now = null;
  for (const r of V.rows) { if (!r.none) { if (r.m) set(r, 'e', '--e', clamp((x - r.t) / r.m, 0, 1)); set(r, 'd', '--d', clamp((x - r.t - r.m) / (r.h - r.m), 0, 1)) }
    if (V.head) { const on = x >= r.dot; if (on !== r.on) { r.on = on; r.el.classList.toggle('sc-on', on) } if (on) now = r.el } }
  if (V.head) { if (now !== V.now) { V.now?.classList.remove('in-view'); now?.classList.add('in-view'); V.now = now }
    const h = Math.round(clamp((x - V.a) / (V.b - V.a), 0, 1) * 200) / 2; if (h !== V.read) { V.read = h; V.head.style.setProperty('--read', h + '%') } } };
const frame = t => { raf = 0; if (signal.aborted) return; const dt = clamp((t - last) / 1000, .001, .05); last = t; const a = follow(S, scrollY, dt), b = follow(L, Math.max(goal(), V.tip || 0), dt); paint(); if (a || b) raf = requestAnimationFrame(frame) };
const wake = () => { if (!raf && !signal.aborted) { last = performance.now(); raf = requestAnimationFrame(frame) } };
measure(); S.x = scrollY; L.x = V.a; paint(); wake();
const size = new ResizeObserver(() => { measure(); wake() }); size.observe(main);
addEventListener('scroll', wake, { passive: true, signal });
addEventListener('resize', () => { measure(); wake() }, { signal });
still.addEventListener?.('change', () => { if (still.matches) [...items.keys()].forEach(e => show(e)) }, { signal });
signal.addEventListener('abort', () => { size.disconnect(); sheets.disconnect(); words.disconnect(); cancelAnimationFrame(raf) });
}
let page = null;
const start = () => { page?.abort(); page = new AbortController(); const main = document.querySelector('body > main'); if (main) begin(main, page.signal) };
document.addEventListener('page:shown', start);
start();
})();
