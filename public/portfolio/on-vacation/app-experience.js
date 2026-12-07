const rail=document.querySelector('[data-ov-rail]');
if(rail){
  const cards=[...rail.querySelectorAll('.ov-screen-card')];
  const previous=document.querySelector('[data-ov-prev]');
  const next=document.querySelector('[data-ov-next]');
  const count=document.querySelector('[data-ov-count]');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let current=0;
  let scheduled=false;
  function update(){
    const maximum=rail.scrollWidth-rail.clientWidth;
    current=cards.reduce((best,card,index)=>Math.abs(card.offsetLeft-cards[0].offsetLeft-rail.scrollLeft)<Math.abs(cards[best].offsetLeft-cards[0].offsetLeft-rail.scrollLeft)?index:best,0);
    previous.disabled=rail.scrollLeft<=3;
    next.disabled=rail.scrollLeft>=maximum-3;
    count.textContent=`${current+1} / ${cards.length}`;
    scheduled=false;
  }
  function move(direction){
    const gap=cards[1]?cards[1].offsetLeft-cards[0].offsetLeft:rail.clientWidth;
    rail.scrollBy({left:direction*gap,behavior:reduced.matches?'instant':'smooth'});
  }
  previous.addEventListener('click',()=>move(-1));
  next.addEventListener('click',()=>move(1));
  rail.addEventListener('keydown',event=>{
    if(event.target!==rail)return;
    if(event.key==='ArrowLeft'||event.key==='ArrowRight'){
      event.preventDefault();move(event.key==='ArrowRight'?1:-1);
    }
    if(event.key==='Home'||event.key==='End'){
      event.preventDefault();rail.scrollTo({left:event.key==='Home'?0:rail.scrollWidth,behavior:reduced.matches?'instant':'smooth'});
    }
  });
  rail.addEventListener('scroll',()=>{if(!scheduled){scheduled=true;requestAnimationFrame(update);}},{passive:true});
  new ResizeObserver(update).observe(rail);
  update();
}

// The cover and full case share the same actual-app sequence. Screens retain
// their native proportions; only the phone frame is tilted, never the UI pixels.
const heroPhone=document.querySelector('.hero-service-phone.ov-phone');
if(heroPhone){
  const initialImage=heroPhone.querySelector('img');
  const sourceCards=[...document.querySelectorAll('.ov-screen-card')];
  const screens=sourceCards.map(card=>({
    source:card.querySelector('img')?.getAttribute('src'),
    alt:card.querySelector('img')?.alt||'',
    label:card.querySelector('h3')?.textContent.trim()||'실제 앱 화면'
  })).filter(screen=>screen.source);
  if(initialImage&&screens.length>1){
    // This artwork now includes real controls; keep those reachable while
    // the illustrative payment board remains decorative.
    heroPhone.closest('.hero-art')?.removeAttribute('aria-hidden');
    heroPhone.parentElement?.querySelectorAll('.hero-payment-backdrop,.ov-cover-connector,.ov-hero-source').forEach(element=>element.setAttribute('aria-hidden','true'));
    const root=document.documentElement;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const viewport=document.createElement('div');viewport.className='ov-hero-viewport';
    const track=document.createElement('div');track.className='ov-hero-track';
    viewport.append(track);
    const images=screens.map(screen=>{
      const image=document.createElement('img');
      image.src=screen.source;image.alt=screen.alt;image.width=1000;image.height=2174;
      image.decoding='async';image.loading='eager';image.draggable=false;
      track.append(image);return image;
    });
    let current=Math.max(0,screens.findIndex(screen=>screen.source===initialImage.getAttribute('src')));
    initialImage.replaceWith(viewport);
    heroPhone.setAttribute('aria-roledescription','캐러셀');
    heroPhone.setAttribute('aria-label','ON VACATION 실제 앱 화면');
    const caption=heroPhone.querySelector('figcaption')||document.createElement('figcaption');
    if(!caption.parentNode)heroPhone.append(caption);
    const label=document.createElement('span');label.className='ov-hero-label';
    const controls=document.createElement('span');controls.className='ov-hero-dots';
    controls.setAttribute('role','group');controls.setAttribute('aria-label','실제 앱 화면 선택');
    const dots=screens.map((screen,index)=>{
      const button=document.createElement('button');button.type='button';
      button.setAttribute('aria-label',`${screen.label} 화면 보기 (${index+1}/${screens.length})`);
      button.addEventListener('click',()=>select(index));
      controls.append(button);return button;
    });
    caption.replaceChildren(label,controls);
    let timer=0,hovered=false,focused=false,inView=true,pageHidden=false,pointerStart=null;
    function render(){
      track.style.transform=`translateX(${-100*current}%)`;
      label.textContent=`${screens[current].label} · ${current+1} / ${screens.length}`;
      images.forEach((image,index)=>image.setAttribute('aria-hidden',String(index!==current)));
      dots.forEach((button,index)=>button.setAttribute('aria-pressed',String(index===current)));
      heroPhone.dataset.ovHeroSlide=String(current);
    }
    function allowed(){
      return !document.hidden&&!pageHidden&&inView&&!hovered&&!focused&&!reduced.matches&&
        !root.classList.contains('motion-paused')&&!root.classList.contains('cover-motion-suspended')&&
        document.querySelector('[data-motion-toggle]')?.getAttribute('aria-pressed')!=='true';
    }
    function sync(){
      clearTimeout(timer);timer=0;
      const playing=allowed();heroPhone.dataset.ovHeroAutoplay=String(playing);
      if(playing)timer=setTimeout(()=>{if(allowed()){current=(current+1)%screens.length;render();}sync();},3000);
    }
    function select(index){current=(index+screens.length)%screens.length;render();sync();}
    heroPhone.addEventListener('pointerenter',event=>{if(event.pointerType==='mouse'){hovered=true;sync();}});
    heroPhone.addEventListener('pointerleave',()=>{hovered=false;sync();});
    heroPhone.addEventListener('focusin',()=>{focused=true;sync();});
    heroPhone.addEventListener('focusout',()=>queueMicrotask(()=>{focused=heroPhone.contains(document.activeElement);sync();}));
    heroPhone.addEventListener('keydown',event=>{
      if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();select(current+(event.key==='ArrowRight'?1:-1));}
      if(event.key==='Home'||event.key==='End'){event.preventDefault();select(event.key==='Home'?0:screens.length-1);}
    });
    viewport.addEventListener('pointerdown',event=>{pointerStart={x:event.clientX,y:event.clientY};},{passive:true});
    viewport.addEventListener('pointerup',event=>{
      if(!pointerStart)return;
      const dx=event.clientX-pointerStart.x,dy=event.clientY-pointerStart.y;pointerStart=null;
      if(Math.abs(dx)>25&&Math.abs(dx)>Math.abs(dy)*1.2)select(current+(dx<0?1:-1));
    },{passive:true});
    viewport.addEventListener('pointercancel',()=>{pointerStart=null;},{passive:true});
    if('IntersectionObserver'in window){
      new IntersectionObserver(entries=>{inView=entries[0].isIntersecting;sync();},{threshold:0}).observe(heroPhone);
    }
    const observer=new MutationObserver(sync);
    observer.observe(root,{attributes:true,attributeFilter:['class']});
    const toggle=document.querySelector('[data-motion-toggle]');
    if(toggle)observer.observe(toggle,{attributes:true,attributeFilter:['aria-pressed']});
    document.addEventListener('visibilitychange',sync);
    reduced.addEventListener('change',sync);
    window.addEventListener('yours012:cover-motion-state',sync);
    window.addEventListener('pagehide',()=>{pageHidden=true;clearTimeout(timer);timer=0;});
    window.addEventListener('pageshow',()=>{pageHidden=false;sync();});
    render();sync();
  }
}
