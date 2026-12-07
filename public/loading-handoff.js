// The approved outline is registered to the generated film's stable ink bounds.
// Keep this in sync with scripts/rebuild_loading_intro.py, not end.png margins.
export const LOADING_HANDOFF_CONFIG=Object.freeze({
  ink:Object.freeze({left:356/1920,top:359/1080,width:1171/1920,height:327/1080}),
  durationMs:750,
  easing:'cubic-bezier(.22,1,.36,1)'
});

function validRect(rect){
  return rect&&[rect.left,rect.top,rect.width,rect.height].every(Number.isFinite)&&rect.width>0&&rect.height>0;
}

export function videoRectForInk(ink,normalized=LOADING_HANDOFF_CONFIG.ink){
  if(!validRect(ink)||!validRect(normalized))return null;
  const width=ink.width/normalized.width,height=ink.height/normalized.height;
  return {left:ink.left-normalized.left*width,top:ink.top-normalized.top*height,width,height};
}

export function measureHeaderInk(root=document){
  const svg=root.querySelector('#hud-home [data-logo-svg]');
  const ink=svg?.querySelector('[data-logo-ink]');
  if(!svg||!ink)return null;
  try{
    const box=ink.getBBox();
    if(!(box.width>0&&box.height>0))return null;
    const matrix=ink.getScreenCTM?.();
    if(matrix){
      const points=[[box.x,box.y],[box.x+box.width,box.y],[box.x,box.y+box.height],[box.x+box.width,box.y+box.height]].map(([x,y])=>({x:matrix.a*x+matrix.c*y+matrix.e,y:matrix.b*x+matrix.d*y+matrix.f}));
      const left=Math.min(...points.map(p=>p.x)),top=Math.min(...points.map(p=>p.y));
      const rect={left,top,width:Math.max(...points.map(p=>p.x))-left,height:Math.max(...points.map(p=>p.y))-top};
      if(validRect(rect))return rect;
    }
    // Default SVG preserveAspectRatio is xMidYMid meet. This fallback also
    // accounts for any empty export margin around the actual outline paths.
    const screen=svg.getBoundingClientRect(),view=svg.viewBox.baseVal;
    const scale=Math.min(screen.width/view.width,screen.height/view.height);
    const rect={left:screen.left+(screen.width-view.width*scale)/2+(box.x-view.x)*scale,top:screen.top+(screen.height-view.height*scale)/2+(box.y-view.y)*scale,width:box.width*scale,height:box.height*scale};
    return validRect(rect)?rect:null;
  }catch{return null;}
}

function applyRect(media,rect,container){
  Object.assign(media.style,{left:`${rect.left-container.left}px`,top:`${rect.top-container.top}px`,width:`${rect.width}px`,height:`${rect.height}px`,transform:'none'});
}

export function startLogoHandoff({loading,video,durationMs=LOADING_HANDOFF_CONFIG.durationMs}={}){
  const media=video?.closest('.loading-intro-media');
  const ink=measureHeaderInk();
  const target=videoRectForInk(ink);
  if(!loading||!media||!target||typeof media.animate!=='function')return null;
  const from=media.getBoundingClientRect(),container=loading.getBoundingClientRect();
  if(!validRect(from)||!validRect(container))return null;
  loading.dataset.handoffInkTarget=[ink.left,ink.top,ink.width,ink.height].map(n=>n.toFixed(3)).join(',');
  loading.dataset.handoffVideoTarget=[target.left,target.top,target.width,target.height].map(n=>n.toFixed(3)).join(',');
  applyRect(media,from,container);
  video.pause();
  video.style.objectFit='fill';
  let animation,timer,settled=false,resolve;
  const finished=new Promise(done=>{resolve=done;});
  function settle(aligned){
    if(settled)return;
    settled=true;
    clearTimeout(timer);
    window.removeEventListener('resize',onResize);
    document.removeEventListener('visibilitychange',onVisibility);
    // A resize can move the header while the video is travelling. Recalculate
    // once and finish safely at the current header position instead of hanging.
    const end=videoRectForInk(measureHeaderInk())||target;
    applyRect(media,end,loading.getBoundingClientRect());
    try{animation?.cancel();}catch{}
    loading.dataset.handoffAligned=String(aligned);
    resolve({aligned,target:end});
  }
  function onResize(){settle(false);}
  function onVisibility(){if(document.hidden)settle(false);}
  window.addEventListener('resize',onResize);
  document.addEventListener('visibilitychange',onVisibility);
  try{
    animation=media.animate([
      {left:`${from.left-container.left}px`,top:`${from.top-container.top}px`,width:`${from.width}px`,height:`${from.height}px`},
      {left:`${target.left-container.left}px`,top:`${target.top-container.top}px`,width:`${target.width}px`,height:`${target.height}px`}
    ],{duration:durationMs,easing:LOADING_HANDOFF_CONFIG.easing,fill:'forwards'});
    animation.finished.then(()=>settle(true),()=>settle(false));
    timer=setTimeout(()=>settle(false),durationMs+350);
  }catch{settle(false);}
  return {finished,cancel:()=>settle(false)};
}
