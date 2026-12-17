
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

(function(){
  const example = document.querySelector('.sample-decision');
  if(!example || document.documentElement.classList.contains('is-unlocked')) return;
  const suggest = example.querySelector('#suggest');
  const fill = example.querySelector('#autofill');
  const track = example.querySelector('.decision-track');
  const rail = track.querySelector('.decision-rail');
  const score = 78;
  const message = example.querySelector('.decision-result');
  const outcomes = ['The agent decides', 'AI suggests “Billing”', 'AI fills in “Billing”'];
  let last;
  function update(){
    const low = suggest.valueAsNumber, high = fill.valueAsNumber;
    // Keep native keyboard and assistive technology limits in sync with both handles.
    suggest.max = high-1;
    fill.min = low+1;
    rail.style.setProperty('--low', low+'%');
    rail.style.setProperty('--high', high+'%');
    for (const input of [suggest,fill]) {
      example.querySelector('output[for="'+input.id+'"]').value = input.value+'%';
      input.setAttribute('aria-valuetext', input.value+' percent');
    }
    const state = score < low ? 0 : score < high ? 1 : 2;
    const explanation = [
      '78% is below '+low+'%, so the agent chooses a category without a suggestion.',
      '78% meets the '+low+'% minimum for suggestions. Auto-fill starts at '+high+'%.',
      '78% meets the '+high+'% minimum for auto-fill. The agent can still change the category.'
    ][state];
    const reason = message.querySelector('p');
    if (reason.textContent!==explanation) reason.textContent = explanation;
    if (state===last) return;
    message.querySelector('strong').textContent = outcomes[state];
    if (last!==undefined && matchMedia('(prefers-reduced-motion: no-preference)').matches && message.animate) {
      message.getAnimations().forEach(a=>a.cancel());
      message.animate([{transform:'translateY(3px)',opacity:.76},{transform:'none',opacity:1}],{duration:160,easing:'ease-out'});
    }
    last = state;
  }
  [suggest,fill].forEach(input=>input.addEventListener('input',update));
  // A shared pointer target makes both halves selectable even when the handles meet.
  let held, start, offset;
  const position = x => {
    const rect = rail.getBoundingClientRect();
    return 100*(x-rect.left)/rect.width;
  };
  function move(x){
    held.value = Math.round(position(x)-offset);
    update();
  }
  track.addEventListener('pointerdown', e=>{
    if(held || e.button!==0 || !e.isPrimary) return;
    const pos = position(e.clientX);
    held = pos <= (suggest.valueAsNumber+fill.valueAsNumber)/2 ? suggest : fill;
    start = e.clientX;
    offset = pos-held.valueAsNumber;
    if(Math.abs(offset)*rail.clientWidth/100>12) offset = 0;
    track.setPointerCapture(e.pointerId);
    held.focus({preventScroll:true});
    held.classList.add('dragging');
    if(e.pointerType!=='touch') move(e.clientX);
  });
  track.addEventListener('pointermove',e=>{
    if(held && track.hasPointerCapture(e.pointerId) && Math.abs(e.clientX-start)>1) move(e.clientX);
  });
  track.addEventListener('pointerup',e=>{
    if(held && track.hasPointerCapture(e.pointerId)) move(e.clientX);
  });
  track.addEventListener('lostpointercapture',()=>{
    held?.classList.remove('dragging');
    held = null;
  });
  example.hidden = false;
  const followHash = () => {
    if (location.hash === '#example') example.open = true;
  };
  followHash();
  window.addEventListener('hashchange',followHash);
  document.addEventListener('case:revealed',()=>example.remove(),{once:true});
  update();
})();
