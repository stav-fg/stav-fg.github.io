
(function(){
  const root = document.documentElement;
  const header = document.querySelector('.site-head');
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  let timeline, stops, selected, pending = false;
  const update = () => {
    pending = false;
    root.classList.toggle('has-scrolled', scrollY > 3);
    if (!timeline) return;
    // The final entry can sit below the usual reading line even at full scroll.
    const remaining = Math.max(0, root.scrollHeight - scrollY - innerHeight);
    const line = Math.max(header.offsetHeight + 98, innerHeight * .37, innerHeight - remaining * 1.8);
    const first = stops[0].getBoundingClientRect().top;
    const last = stops[stops.length-1].getBoundingClientRect().top;
    const progress = Math.min(1, Math.max(0, (line-first)/(last-first || 1)));
    timeline.style.setProperty('--read', (progress*100).toFixed(2)+'%');
    const active = stops.filter(el => el.getBoundingClientRect().top < line).pop() || stops[0];
    if (active !== selected) {
      selected?.classList.remove('in-view');
      active.classList.add('in-view');
      selected = active;
    }
  };
  const schedule = () => { if (!pending) { pending = true; requestAnimationFrame(update); } };
  function refresh(){
    timeline = document.querySelector('body > main .journey');
    stops = timeline ? Array.from(timeline.querySelectorAll('.stop')) : [];
    const art = document.querySelector('body > main .landing-art');
    if (art && !art.dataset.ready) {
      art.dataset.ready = 'true';
      const offset = (x,y) => {
        art.style.setProperty('--art-x', x+'px');
        art.style.setProperty('--art-y', y+'px');
      };
      art.addEventListener('pointermove',e=>{
        if (e.pointerType !== 'mouse' || !motion.matches) return;
        const r=art.getBoundingClientRect();
        offset((e.clientX-r.x-r.width/2)*.032,(e.clientY-r.y-r.height/2)*.024);
      });
      art.addEventListener('pointerleave',()=>offset(0,0));
    }
    schedule();
  }
  new ResizeObserver(()=>{root.style.setProperty('--mast-height',header.offsetHeight+'px');schedule();}).observe(header);
  new MutationObserver(refresh).observe(document.body,{childList:true});
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',schedule);
  refresh();
})();
