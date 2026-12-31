/* Home and My work in paper. Home: the first screen goes from sketch to finished, once, pushed by the small
   agent (js/agent.js), and he has three small moments further down. My work: each picture opens as a sketch.
   Everything is there without this script, and nothing moves for people who ask for less motion.
   js/motion.js swaps the page without a reload, so each page is started and stopped here. */
{
const $ = (s, r = document) => r.querySelector(s);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches, small = () => innerWidth <= 900;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), soft = k => k <= 0 ? 0 : k >= 1 ? 1 : k * k * k * (k * (k * 6 - 15) + 10);
/* soft start, an even pace, soft stop */
const even = (k, a = .3) => { const r = x => a * (x * x * x - x * x * x * x / 2); return (k < a ? r(k / a) : k > 1 - a ? 1 - a - r((1 - k) / a) : a / 2 + k - a) / (1 - a) };
let played = false;

function home(main, signal) {
let alive = true; signal.addEventListener('abort', () => { alive = false });
const on = (t, e, f, o) => t.addEventListener(e, f, { ...o, signal });
const hero = $('.hero', main), stage = $('.stage', hero);

/* ---------- 1. the first screen: he pushes the finished page over the sketch. When he reaches her he lets go, the line glides on alone, and he sits down beside her ---------- */
const cp = $('.copy', hero).cloneNode(true);
cp.querySelectorAll('[id]').forEach(e => e.removeAttribute('id')); cp.querySelectorAll('a').forEach(a => a.tabIndex = -1);
const HILL = (n, w, d) => `<svg class="hill hill--${n}" viewBox="0 0 1440 ${w}" preserveAspectRatio="none"><path d="${d}" vector-effect="non-scaling-stroke"/></svg>`;
stage.insertAdjacentHTML('beforeend', `<div class="bot bot--back" role="img" aria-label="A small folded paper agent sitting next to her"></div><div class="bot bot--front" aria-hidden="true"></div><div class="line"><button class="grip" type="button" role="slider" aria-label="Sketch or finished page" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 6 2 11l5 5M15 6l5 5-5 5"/></svg></button></div>`);
$('.her', stage).insertAdjacentHTML('beforebegin', `<div class="sk" aria-hidden="true">${HILL('far', 260, 'M0 200C300 190 560 178 800 126S1210 46 1440 70V260H0Z')}${HILL('near', 200, 'M0 58C240 54 470 52 720 42S1190 12 1440 20V200H0Z')}<div class="k her" style="--z:2"><i class="ph"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M0 0 100 100M100 0 0 100" vector-effect="non-scaling-stroke"/></svg><svg class="ic" viewBox="0 0 40 32"><rect x="1.5" y="1.5" width="37" height="29" rx="4"/><circle cx="12" cy="11" r="3.2"/><path d="m2 26 11-9 7 6 8-9 10 10"/></svg></i></div></div>`);
$('.sk', stage).append(cp);
const her = $(':scope>.her', stage), B0 = $('.bot--back', stage), B1 = $('.bot--front', stage), grip = $('.grip', stage), bot = new Agent(200), c2 = bot.front();
B0.append(bot.c); B1.append(c2);
/* he lies in two sheets, behind and in front of her knee */
const put = (x, y, s) => { B0.style.transform = B1.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) scale(${s.toFixed(4)})` };
const U = () => her.offsetWidth / (small() ? 290 : 336), BIG = () => (small() ? 206 : 236) * U(), REACH = .385;
/* where he sits: behind her knee, a little further back than she is */
const seat = () => { const w = her.offsetWidth; return { x: her.offsetLeft - w * .122, y: her.offsetTop + her.offsetHeight - w * .125 } };
const END = () => 100.4, FROM = () => small() ? 16 : 9;
const first = { p: 0, going: false, mine: false, want: null, t: 0, line: null, sat: 0, x: 0, y: 0, s: 1 };
const setLine = v => { first.p = clamp(v, 2, END()); stage.style.setProperty('--p', first.p + '%'); stage.style.setProperty('--g', Math.min(0, (100 - first.p) / 100 * stage.offsetWidth - 30).toFixed(1) + 'px'); grip.setAttribute('aria-valuenow', Math.min(100, Math.round(first.p))) };
const pc = x => x / stage.offsetWidth * 100;
/* start of the walk: his palms are on the line */
const walkAt = k => { const q = seat(), h = bot.h, s0 = small() ? .84 : .74, s = s0 + (1 - s0) * soft(clamp((k - .4) / .6, 0, 1)), x0 = FROM() / 100 * stage.offsetWidth - h * s0 * REACH, e = even(k, .24); return { x: x0 + (q.x - x0) * e, y: q.y + (small() ? 6 : 76) * U() * (1 - soft(clamp((k - .42) / .58, 0, 1))), s } };
const WALK = () => small() ? 2600 : 3900;
/* the line, on its own */
function glide(dt) { const f = first;
  if (f.line) { const l = f.line; if (l.t < 1) { l.t = Math.min(1, l.t + dt / l.T); const k = l.t, d = END() - l.from, v = Math.min(l.v * l.T, 2.9 * d); if (!f.mine) setLine(l.from + d * k * k * (3 - 2 * k) + v * k * (1 - k) * (1 - k)) } }
  if (f.want !== null) { const d = f.want - f.p; if (Math.abs(d) < .05) { setLine(f.want); f.want = null } else setLine(f.p + d * (1 - Math.exp(-dt * 14))) }
  return (f.line && f.line.t < 1) || f.want !== null }
/* typing: a few short taps, then he just watches */
const seated = () => { bot.w = 7.5; bot.pose('type'); bot.tap = 0; first.sat = 1.5 };
function open1(dt) { const f = first; if (!f.going) return false; if (!dt) return true;
  if (f.t < 1) { const v0 = f.x; f.t = Math.min(1, f.t + dt * 1000 / WALK()); const q = walkAt(f.t); bot.walk((q.x - f.x) / q.s); bot.drift((q.x - v0) / dt); Object.assign(f, q);
    const hand = pc(q.x + bot.h * q.s * REACH);
    if (!f.line && f.t > .8) { f.line = { from: f.p, v: (hand - f.last) / dt, t: 0, T: 2.5 }; bot.pose('walk') }
    if (!f.line && !f.mine) setLine(hand); f.last = hand;
    if (f.t > .93 && bot.to === 'walk') { bot.pose('crouch'); bot.w = 8 }
    if (f.t >= 1) seated() }
  else if (f.sat > 0) { const b = f.sat; f.sat = Math.max(0, f.sat - dt); if (b > .75 && f.sat <= .75) bot.tap = 1.5; if (!f.sat) f.rest = 2.2 }
  else if (f.rest > 0) { f.rest -= dt; if (f.rest <= 0) { bot.w = 5; bot.pose('sit'); bot.blink = .22 } }
  return f.t < 1 || f.sat > 0 || f.rest > 0 }
/* the finished state, at once */
const settle = () => { const f = first, q = seat(); f.going = true; f.t = 1; f.sat = f.rest = 0; f.line = { t: 1 }; f.want = null; Object.assign(f, q, { s: 1 }); setLine(END()); bot.ft = 1 };
const drag = v => { first.mine = true; first.want = clamp(v, 2, END()); first.going = true; wake() };
grip.onpointerdown = e => { drag(first.p); grip.setPointerCapture(e.pointerId); grip.onpointermove = m => { const h = hero.getBoundingClientRect(); drag((m.clientX - h.left) / h.width * 100) } };
grip.onpointerup = grip.onpointercancel = () => { grip.onpointermove = null; if ((first.want ?? first.p) > 90) drag(END()) };
grip.onkeydown = e => { const d = { ArrowLeft: -4, ArrowRight: 4, Home: -100, End: 100 }[e.key]; if (d) { drag((first.want ?? first.p) + d); e.preventDefault() } };
const begin = () => { bot.size(Math.round(BIG())); bot.ft = 1;
  if (still || played) { settle(); bot.set('sit'); bot.draw(); put(first.x, first.y, 1); return }
  played = true; bot.set('push'); bot.gait = 1; Object.assign(first, walkAt(0)); setLine(FROM()); put(first.x, first.y, first.s); bot.draw();
  const wait = () => { if (first.going || !alive) return; if (stage.getBoundingClientRect().top + (small() ? stage.offsetHeight * .6 : 140) > innerHeight) return setTimeout(wait, 250); first.last = pc(first.x + bot.h * first.s * REACH); first.going = true; wake() }; setTimeout(wait, 800) };

/* ---------- 2. down the page: nothing follows the scroll. Each picture turns from a sketch into the finished one, once; at three places he has a small moment of his own, then he stays still ---------- */
const P = [...main.querySelectorAll('.project')], reco = $('.reco', main);
const S = [{ el: P[0], kind: 'peek' }, { el: P[1] }, { el: P[2] }, { el: P[3], kind: 'lift' }, { el: P[4] }, { el: reco, kind: 'wave' }];
/* the frame of a device, on the page */
const FRAME = { laptop: [92, 29, 376, 236], monitor: [82, 30, 392, 238], tablet: [76, 29, 409, 278] };
const frameOf = v => { const q = v.getBoundingClientRect(), k = q.width / 560, f = FRAME[/visual--(laptop|monitor|tablet)/.exec(v.className)[1]]; return { left: q.left + f[0] * k, top: q.top + f[1] * k, width: f[2] * k, bottom: q.top + (f[1] + f[3]) * k } };
/* three small moments, each different and each once. There is only one of him: he is never in two places in the same view (see look()). Each has its own window: what lies outside it is behind the screen, or past the edge of the page */
const UP = 1.9, HOLD = 1.9, SMALL = () => innerWidth < 600, grin = (t, a) => soft((t - a) / .35) - soft((t - a - HOLD) / .4), ease = k => { k = clamp(k, 0, 1); return soft(k) * .35 + (1 - (1 - k) ** 3 * (1 + 2 * k)) * .65 };
const HAND = '<svg viewBox="0 0 30 40"><path d="M4 9 11 2h9l6 7v21l-5 7H9l-5-7z" fill="#6a4ba6"/><path d="M4 9 11 2h9l-7 13z" fill="#a48cd4"/><path d="M20 2l6 7-13 6z" fill="#8f74c6"/><path d="M4 9l9 6-4 22-5-7z" fill="#7e61bb"/><path d="M13 15l13-6v21l-5 7H9z" fill="#6a4ba6"/><path d="M15 20v14M20.500 18v15" stroke="#4f3490" stroke-width="1.300"/></svg>';
const TILT = 3.4;
const KIND = {
/* he looks out over the top edge and smiles */
peek: { pose: 'peek', greet: UP + 1.4, end: UP + 1.4 + HOLD + .5,
  place(o) { const v = $('.visual', o.el), b = frameOf(v), q = v.getBoundingClientRect(), h = SMALL() ? 96 : 128, x = b.left - q.left + b.width * (SMALL() ? .71 : .752), y = b.top - q.top; o.bot.size(h); o.win.style.cssText = `left:${x - h * .75}px;top:${y - h * 1.1 + .5}px;width:${h * 1.5}px;height:${h * 1.1}px`; o.hold.style.cssText = `left:${h * .75}px;top:${h * 1.755}px`; if (!o.hands) { o.hands = document.createElement('div'); o.hands.className = 'hands'; o.hands.setAttribute('aria-hidden', 'true'); o.hands.innerHTML = HAND + HAND; o.win.after(o.hands) } o.hands.style.cssText = `left:${x}px;top:${y}px;font-size:${h}px` },
  show(o, t) { o.up = ease((t - UP - .25) / 1.15) * (1 - soft(o.out || 0)); o.hold.style.transform = `translateY(${(o.bot.h * .64 * (1 - o.up)).toFixed(2)}px)`; o.hands.style.setProperty('--h', (soft((t - UP) / .4) * (1 - soft((o.out || 0) * 1.4 - .4))).toFixed(3)); o.bot.sm = o.quiet ? 0 : grin(t, this.greet) } },
/* the tablet hangs a little crooked: he steps out from behind it, pushes the low corner up, and looks at you */
lift: { pose: 'walk', greet: UP + 3.5, end: UP + 3.5 + HOLD + .5,
  place(o) { const v = $('.visual', o.el), b = frameOf(v), q = v.getBoundingClientRect(), li = o.el.getBoundingClientRect(), n = $('p', o.el).getBoundingClientRect(), h = SMALL() ? 72 : innerWidth <= 900 ? 92 : 118, floor = Math.min(n.top > b.bottom ? n.top - 9 : li.bottom - 1, b.bottom + h * .54) - q.top;
    o.bot.size(h); o.box = $('.device', v); o.edge = h * .86; o.hi = clamp((floor - (b.bottom - q.top) + h * .07) / h * 410, 190, 300); o.lo = o.hi - Math.sin(TILT * Math.PI / 180) * b.width / 2 / h * 410;
    o.win.style.cssText = `left:${b.left - q.left - o.edge}px;top:${floor - h * 1.3}px;width:${o.edge}px;height:${h * 1.3 + 8}px`; o.hold.style.cssText = `left:0;top:${h * 1.3}px` },
  show(o, t) { if (!o.box) return; const B = o.bot, h = B.h, k = clamp((t - UP) / 1.15, 0, 1), x = o.edge + h * (.42 - .72 * even(k, .35)); o.up = k; if (o.x !== undefined && t > UP && t < 90) B.walk(x - o.x); o.x = x; o.hold.style.transform = `translateX(${x.toFixed(2)}px)`; o.win.style.overflow = k < 1 ? 'hidden' : 'visible';
    const s = t < UP + 1 ? 0 : o.quiet ? 3 : t < UP + 2 ? 1 : t < UP + 3.1 ? 2 : 3; if (s > 1) o.done = 1; if (s !== o.s || t > 90) { o.s = s; B.o = s === 1 ? { Ry: o.lo, Ly: o.lo - 12 } : s === 2 ? { Ry: o.hi, Ly: o.hi - 12 } : {}; B.w = s === 2 ? 5.5 : 9; B.ft = s ? 1 : -1; const n = ['walk', 'lift', 'lift', 'hello'][s]; if (t > 90 || !s) B.set(n); else B.pose(n) }
    const e = s < 2 ? 0 : s > 2 ? 1 : soft((B.p.Ry - o.lo) / (o.hi - o.lo)); o.e = o.quiet ? 1 : s < 2 ? 0 : Math.max(o.e || 0, e); o.box.style.rotate = (-TILT * (1 - o.e)).toFixed(3) + 'deg'; B.sm = o.quiet ? 0 : grin(t, this.greet) } },
/* he leans in from the side of the page and waves */
wave: { pose: 'wave', greet: UP + 1, end: UP + 1 + HOLD + .6,
  place(o) { const h = innerWidth <= 900 ? 104 : innerWidth <= 1100 ? 128 : 176; o.bot.size(h); o.win.style.cssText = `right:0;bottom:${SMALL() ? 26 : 34}px;width:${h * 1.35}px;height:${h * 1.3}px;pointer-events:auto`; o.hold.style.cssText = `left:${h * 1.3}px;top:${h * 1.3}px` },
  show(o, t) { o.up = ease((t - UP) / 1.2) * (1 - soft(o.out || 0)); const k = 1 - o.up, h = o.bot.h; o.hold.style.transform = `translateX(${(h * 1.05 * k).toFixed(2)}px) rotate(${(-24 + 15 * k).toFixed(2)}deg)`; o.bot.sm = o.quiet ? 0 : grin(t, this.greet); o.bot.wv = o.quiet ? 0 : soft((t - this.greet + .2) / .3) - soft((t - this.greet - 1.5) / .5); o.bot.wt = Math.max(0, t - this.greet + .2) } } };
const place = o => { if (!o.k) return; o.k.place(o); view(o); o.bot.draw() },
/* o.m: seconds since he came to this place, null when he is not here. o.out: he is on his way out */
view = o => o.k.show(o, o.m === null ? 0 : UP + o.m);
S.forEach(o => { if (!o.kind) return; o.k = KIND[o.kind]; o.win = document.createElement('div'); o.win.className = 'peek'; o.win.setAttribute('aria-hidden', 'true'); o.hold = document.createElement('div'); o.bot = new Agent(120); o.up = 0; o.m = o.out = null; o.quiet = still; o.bot.set(o.k.pose); o.hold.append(o.bot.c); o.win.append(o.hold); ($('.visual', o.el) || o.el).append(o.win);
  /* point at him and he greets you again */
  o.win.addEventListener('pointerenter', () => { if (still || who !== o || o.out !== null || UP + o.m < over(o)) return; o.quiet = 0; o.m = o.k.greet - .2 - UP; wake() }) });
/* one picture's few seconds: the sketch fades (css), then his moment can come */
const READY = 1.85, playing = new Set();
const finish = o => { o.el.classList.remove('wire'); o.t = 99; playing.delete(o) };
/* one agent, one place. He sits beside her at the top; further down he is at the one place you are looking at, and he only comes when the others are out of view and the page is not rushing by. A place you rush past keeps its moment for when you stop there; after that he is simply there, without the joke */
const Q = S.filter(o => o.k), over = o => o.quiet ? UP + 1.8 : o.k.end; let who = null, fast = 0, seen = scrollY, moved = -1e9;
const leave = o => { if (UP + o.m >= o.k.greet + 1) o.done = 1; o.m = o.out = null; o.quiet = o.done; view(o); o.bot.draw(); if (who === o) who = null; moved = performance.now() };
const come = o => { who = o; o.quiet = still || o.done; if (still) o.done = 1; o.m = still ? 99 : 0; o.out = null; view(o); o.bot.draw() };
const look = () => { const H = innerHeight, a = stage.getBoundingClientRect().top + seat().y + 8,
    near = o => { const r = o.win.getBoundingClientRect(); return r.bottom > 0 && r.top < H };
  if (who) { const n = near(who); if (a > 10 || (!n && a > -6)) leave(who); else if (n && a > -6 && who.out === null) { if (still) leave(who); else who.out = 0 } if (who && n) return }
  if (a > -26 || fast > 1100) return;
  const o = Q.find(o => { const r = o.win.getBoundingClientRect(), c = (r.top + r.bottom) / 2; return o !== who && c > H * .1 && c < H * .9 && o.t >= READY }); if (o) { if (who) leave(who); come(o) } };
const him = dt => { look(); let go = false; for (const o of Q) { if (o.m !== null && (o.out !== null || UP + o.m < over(o))) { o.m += dt; if (o.out !== null && (o.out += dt / .28) >= 1) { leave(o); continue } const b = o.bot, was = b.sm + 9 * b.wv; view(o); if (b.wv || was !== b.sm + 9 * b.wv) b.dirty = 1; go = true } if (o.m !== null && o.bot.tick(dt)) go = true } return go };
on(window, 'scroll', () => { moved = performance.now(); look(); wake() }, { passive: true });
let raf = 0, last = 0;
const frame = t => { raf = 0; if (!alive) return; const real = Math.max(.004, (t - last) / 1000), dt = Math.min(.04, Math.max(0, (t - last) / 1000)); last = t; fast = Math.max(Math.abs(scrollY - seen) / real, fast * Math.exp(-real * 9)); seen = scrollY; let go = open1(dt); if (glide(dt)) go = true; put(first.x, first.y, first.s); if (bot.tick(dt)) go = true;
  for (const o of playing) { o.t += dt; if (o.t < READY + .1) go = true; else { playing.delete(o); moved = t } } if (him(dt) || t - moved < 600) go = true; if (go) raf = requestAnimationFrame(frame) };
const wake = () => { if (alive && !raf) { last = performance.now(); raf = requestAnimationFrame(frame) } };
if (still) S.forEach(finish); else { S.forEach(o => { o.t = 0; o.el.classList.add('wire') });
  const O = new IntersectionObserver(l => l.forEach(e => { const o = S.find(o => e.target === ($('.visual', o.el) || o.el)); if (!o || o.t > 0) return; if (e.boundingClientRect.bottom < 0) { O.unobserve(e.target); finish(o) } else if (e.isIntersecting && e.intersectionRatio >= .45) { O.unobserve(e.target); o.t = .0001; o.el.classList.remove('wire'); playing.add(o); wake() } }), { rootMargin: '0px 0px -10% 0px', threshold: [0, .45] });
  S.forEach(o => O.observe($('.visual', o.el) || o.el)); signal.addEventListener('abort', () => O.disconnect()) }
/* a new width, and pictures or fonts that arrive late, move things: put him back in his place */
const again = () => { if (!alive) return; bot.size(Math.round(BIG())); if (first.going) { const walking = first.t < 1; if (!walking) { settle(); bot.pose('sit') } } else { Object.assign(first, walkAt(0)); setLine(FROM()) } put(first.x, first.y, first.s); S.forEach(place); wake() };
let wide = innerWidth, high = hero.offsetHeight;
const size = new ResizeObserver(() => { if (innerWidth === wide && hero.offsetHeight === high) return; wide = innerWidth; high = hero.offsetHeight; if (first.t < 1 && first.going && !still) first.t = 1, seated(); again() });
size.observe(hero); signal.addEventListener('abort', () => size.disconnect());
on(window, 'load', () => S.forEach(place));
$('img', her).decode?.().catch(() => {}).then(() => { if (alive && (!first.going || first.t >= 1)) again() });
begin(); S.forEach(place); wake();
document.documentElement.classList.remove('start');
}

/* My work: every picture opens as a sketch and turns, once, into the finished one */
function work(main, signal) {
  if (still || !window.IntersectionObserver) return;
  const O = new IntersectionObserver(l => l.forEach(e => { if (e.isIntersecting || e.boundingClientRect.bottom < 0) { e.target.classList.remove('wire'); O.unobserve(e.target) } }), { rootMargin: '0px 0px -12% 0px', threshold: .3 });
  main.querySelectorAll('.project').forEach(p => { p.classList.add('wire'); O.observe(p) });
  signal.addEventListener('abort', () => O.disconnect());
}

let page = null;
const start = () => { page?.abort(); page = new AbortController(); const main = $('body > main'); if (!main) return;
  try { if ($('.hero', main)) home(main, page.signal); else if ($('.top--work', main)) work(main, page.signal) }
  finally { document.documentElement.classList.remove('start') } };
document.addEventListener('page:shown', start);
start();
}
