export function initParallaxScene(hero) {
  if (!hero) return;
  if (hero.dataset.parallaxReady === 'true') return;
  hero.dataset.parallaxReady = 'true';
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const canHover=matchMedia('(hover:hover) and (pointer:fine)');
  const reset=()=>{hero.style.setProperty('--scene-x','0px');hero.style.setProperty('--scene-y','0px');};
  const move=event=>{
    if(reduced.matches||!canHover.matches||document.documentElement.classList.contains('motion-paused'))return;
    const r=hero.getBoundingClientRect();
    if(!r.width||!r.height)return;
    const x=Math.max(-1,Math.min(1,((event.clientX-r.left)/r.width-.5)*2));
    const y=Math.max(-1,Math.min(1,((event.clientY-r.top)/r.height-.5)*2));
    hero.style.setProperty('--scene-x',`${x*Math.min(72,r.width*.035)}px`);
    hero.style.setProperty('--scene-y',`${y*Math.min(36,r.height*.025)}px`);
  };
  // Automatic travel lives on each image; pointer depth stays on its parent.
  // This keeps the camera moving in a non-interactive billboard iframe too.
  hero.addEventListener('pointermove',move,{passive:true});
  hero.addEventListener('pointerleave',reset);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)reset();});
  reduced.addEventListener('change',reset);
  canHover.addEventListener('change',reset);
  if ('IntersectionObserver' in window) {
    const observer=new IntersectionObserver(entries=>{
      const visible=entries.some(entry=>entry.isIntersecting);
      hero.classList.toggle('parallax-out-of-view',!visible);
      if(!visible)reset();
    },{threshold:0});
    observer.observe(hero);
  }
}
