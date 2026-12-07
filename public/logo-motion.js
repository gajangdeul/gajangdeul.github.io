// Reusable motion settings. Original SVG path coordinates remain unchanged.
export const LOGO_MOTION_CONFIG=Object.freeze({
  maxDpr:2,
  maxFps:30,
  slipStrength:9,           // CSS px at a 1000px-wide logo; scales down on phones.
  glitchEveryMs:5600,
  glitchStartMs:1780,
  glitchBurstMs:67,
  scanPeriodMs:6200,
  scanBandFraction:.17,
  breathPeriodMs:4600,
  breathStrength:.035,
  asciiCellWidth:6.2,
  asciiMinColumns:64,
  asciiMaxColumns:190,
  asciiCellAspect:1.42,
  asciiFlipMs:96,
  asciiCascadeMs:400,
  asciiRollMs:340,
  asciiCharacters:'01/\\|_:=+*#%@',
  asciiAlphaThreshold:.105,
  ASCII_BRIEF_INTERVAL_MS:7000,
  ASCII_BRIEF_START_MS:4800,
  ASCII_BRIEF_DURATION_MS:1500,
  ASCII_BRIEF_FADE_MS:0,
  color:'#18ff4e'
});

// Every cell is replaced on its own clock; the overall logo never simply fades out.
// Timing is derived from the active clock, so pause/resume cannot leave queued flips behind.
export function logoLoopFrame(timeMs,settings=LOGO_MOTION_CONFIG){
  const interval=Math.max(1,settings.ASCII_BRIEF_INTERVAL_MS);
  const duration=Math.min(interval,Math.max(0,settings.ASCII_BRIEF_DURATION_MS));
  const start=Math.min(interval-duration,Math.max(0,settings.ASCII_BRIEF_START_MS));
  const phase=((timeMs%interval)+interval)%interval;
  const asciiTime=phase-start;
  const active=asciiTime>=0&&asciiTime<duration;
  return {asciiOpacity:active?1:0,crtOpacity:active?0:1,phase:active?'ascii':'crt',asciiTime,duration};
}

function cellNoise(column,row,salt=0){
  const value=Math.sin(column*127.1+row*311.7+salt*74.7)*43758.5453;
  return value-Math.floor(value);
}

// The stagger runs across the word while small local offsets keep hundreds of glyphs
// from flipping in lockstep. Returning to CRT follows the same cell-by-cell rhythm.
export function logoAsciiCellFrame(timeMs,column,row,columns,rows,settings=LOGO_MOTION_CONFIG,continuous=false){
  const seed=cellNoise(column,row);
  const spread=.56*column/Math.max(1,columns-1)+.16*row/Math.max(1,rows-1)+.28*seed;
  const duration=settings.ASCII_BRIEF_DURATION_MS;
  const cascade=Math.min(settings.asciiCascadeMs,duration*.3);
  const roll=Math.min(settings.asciiRollMs,duration*.24);
  const enter=spread*cascade;
  const leave=duration-roll-cascade+(1-spread)*cascade;
  if(!continuous&&(timeMs<enter||timeMs>=leave+roll))return {active:false};
  const local=timeMs-enter;
  const returning=!continuous&&timeMs>=leave;
  const rolling=continuous||local<roll||returning;
  const pace=settings.asciiFlipMs*(.72+seed*.64);
  const flipTime=timeMs+seed*pace+cellNoise(column,row,1)*137;
  const flipIndex=Math.floor(flipTime/pace);
  // A vertical hinge, like a monochrome split-flap readout; no spatial explosion.
  const scaleY=rolling?Math.max(.08,Math.abs(Math.cos(flipTime/pace*Math.PI))):1;
  const glyphSeed=cellNoise(column,row,flipIndex+2);
  return {active:true,rolling,returning,scaleY,glyphSeed,flipIndex,brightness:.8+seed*.2};
}

export async function mountLogoMotion(stage,overrides={}){
  const config={...LOGO_MOTION_CONFIG,...overrides};
  const surface=stage.querySelector('.logo-surface');
  const svg=stage.querySelector('[data-logo-svg]');
  const ink=svg.querySelector('[data-logo-ink]');
  const originalPaths=[...ink.querySelectorAll('path')];
  const refresh=svg.querySelector('[data-logo-refresh]');
  const band=svg.querySelector('[data-logo-band]');
  const canvas=stage.querySelector('[data-logo-ascii]');
  const context=canvas.getContext('2d',{alpha:true});
  const dimensions=svg.viewBox.baseVal;
  const sourceWidth=dimensions.width;
  const sourceHeight=dimensions.height;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let mode='loop';
  let modeStartedAt=0;
  let paused=false;
  let visible=true;
  let frame=0;
  let elapsed=0;
  let previousTimestamp=null;
  let nextPaint=0;
  let width=1,height=1,dpr=1;
  let asciiReady=false;
  let density=[];
  let columns=0,rows=0;
  let destroyed=false;
  const asciiInk=document.createElement('canvas');
  const asciiContext=asciiInk.getContext('2d',{alpha:true});
  const sampler=document.createElement('canvas');
  const samplerContext=sampler.getContext('2d',{alpha:true,willReadFrequently:true});
  const originalTransforms=new Map(originalPaths.map(path=>[path,path.getAttribute('transform')]));
  const shifts=new Float32Array(originalPaths.length);
  const rowY=originalPaths.map(path=>{const box=path.getBBox();return box.y+box.height/2;});
  let sourceImage;

  function burst(time){
    const phase=time%config.glitchEveryMs-config.glitchStartMs;
    const windows=[0,150,315];
    const index=windows.findIndex(start=>phase>=start&&phase<start+config.glitchBurstMs);
    return index<0?null:{index,phase};
  }
  function clearPathShift(path,index){
    if(shifts[index]===0)return;
    shifts[index]=0;
    const original=originalTransforms.get(path);
    if(original===null)path.removeAttribute('transform');else path.setAttribute('transform',original);
  }
  function drawCrt(time,briefSwitch=false){
    const breathing=1-config.breathStrength+config.breathStrength*Math.sin(time/config.breathPeriodMs*Math.PI*2)*.5;
    ink.setAttribute('opacity',String(reduced.matches?1:breathing));
    const active=reduced.matches?null:briefSwitch?{index:1}:burst(time);
    const slip=config.slipStrength*Math.min(1,width/1000)*sourceWidth/width;
    originalPaths.forEach((path,index)=>{
      const selected=active&&(index===(6+active.index*3)%originalPaths.length||index===(17+active.index*2)%originalPaths.length);
      if(!selected){clearPathShift(path,index);return;}
      const amount=slip*(index%2===0?1:-.65);
      if(shifts[index]!==amount){shifts[index]=amount;path.setAttribute('transform',`translate(${amount.toFixed(3)} 0)`);}
    });
    const bandHeight=sourceHeight*config.scanBandFraction;
    const travel=(time%config.scanPeriodMs)/config.scanPeriodMs;
    band.setAttribute('height',String(bandHeight));
    band.setAttribute('y',String(travel*(sourceHeight+2*bandHeight)-bandHeight));
    refresh.setAttribute('opacity',reduced.matches?'0':'1');
  }
  function sampleAscii(){
    if(!sourceImage||!samplerContext)return;
    columns=Math.max(config.asciiMinColumns,Math.min(config.asciiMaxColumns,Math.floor(width/config.asciiCellWidth)));
    const cell=width/columns;
    rows=Math.max(12,Math.round(height/(cell*config.asciiCellAspect)));
    // Average several pixels per cell so the native scanline gaps do not alias away Hangul strokes.
    const sampleX=4,sampleY=6;
    sampler.width=columns*sampleX;
    sampler.height=rows*sampleY;
    samplerContext.clearRect(0,0,sampler.width,sampler.height);
    samplerContext.drawImage(sourceImage,0,0,sampler.width,sampler.height);
    const pixels=samplerContext.getImageData(0,0,sampler.width,sampler.height).data;
    density=new Float32Array(columns*rows);
    for(let row=0;row<rows;row++){
      for(let column=0;column<columns;column++){
        let alpha=0;
        for(let y=0;y<sampleY;y++)for(let x=0;x<sampleX;x++)alpha+=pixels[((row*sampleY+y)*sampler.width+column*sampleX+x)*4+3];
        density[row*columns+column]=alpha/(sampleX*sampleY*255);
      }
    }
  }
  function paintAsciiTexture(time,asciiTime,continuous=false){
    if(!asciiContext||!density.length)return;
    asciiContext.setTransform(dpr,0,0,dpr,0,0);
    asciiContext.clearRect(0,0,width,height);
    const cellWidth=width/columns,cellHeight=height/rows;
    const fontSize=cellWidth/.6;
    const characters=config.asciiCharacters;
    // During the loop window this is a replacement surface: untouched cells retain
    // their exact scanline pixels while neighboring cells roll into live characters.
    if(!continuous)asciiContext.drawImage(sourceImage,0,0,width,height);
    asciiContext.font=`600 ${fontSize}px "SFMono-Regular",Consolas,"Liberation Mono",monospace`;
    asciiContext.textAlign='center';
    asciiContext.textBaseline='middle';
    asciiContext.fillStyle=config.color;
    for(let row=0;row<rows;row++){
      for(let column=0;column<columns;column++){
        const amount=density[row*columns+column];
        if(amount<config.asciiAlphaThreshold)continue;
        const cellState=logoAsciiCellFrame(asciiTime,column,row,columns,rows,config,continuous);
        if(!cellState.active)continue;
        const left=column*cellWidth,top=row*cellHeight;
        asciiContext.clearRect(left,top,cellWidth+.1,cellHeight+.1);
        const settledIndex=Math.min(characters.length-1,Math.floor(amount*(characters.length-1)));
        const index=cellState.rolling?Math.floor(cellState.glyphSeed*characters.length):settledIndex;
        asciiContext.save();
        asciiContext.beginPath();asciiContext.rect(left,top,cellWidth+.1,cellHeight+.1);asciiContext.clip();
        asciiContext.translate(left+cellWidth*.5,top+cellHeight*.5);
        asciiContext.scale(1,cellState.scaleY);
        asciiContext.globalAlpha=cellState.brightness*(.76+Math.min(1,amount*1.5)*.24);
        asciiContext.fillText(characters[index],0,0);
        asciiContext.restore();
      }
    }
    asciiContext.globalAlpha=1;
  }
  function drawAscii(time,asciiTime,continuous=false){
    if(!context||!asciiReady)return;
    // All cells use independent counters; 30Hz repaint keeps the short flip cascade
    // visible at the actual 176–340px header size, as well as the larger preview.
    paintAsciiTexture(time,asciiTime,continuous);
    context.setTransform(dpr,0,0,dpr,0,0);
    context.clearRect(0,0,width,height);
    context.globalCompositeOperation='source-over';
    context.globalAlpha=.2;
    context.filter='blur(1.4px)';
    context.drawImage(asciiInk,0,0,width,height);
    context.filter='none';
    context.globalAlpha=1;
    context.drawImage(asciiInk,0,0,width,height);
    const active=reduced.matches?null:burst(time);
    if(active){
      const slip=config.slipStrength*Math.min(1,width/1000);
      [6+active.index*3,17+active.index*2].forEach((pathIndex,index)=>{
        const y=rowY[pathIndex%rowY.length]/sourceHeight*height;
        const stripe=Math.max(2,height/rows*.8);
        const top=Math.max(0,y-stripe/2);
        context.clearRect(0,top,width,stripe);
        context.drawImage(asciiInk,0,top*dpr,asciiInk.width,stripe*dpr,index%2===0?slip:-slip*.65,top,width,stripe);
      });
    }
    context.globalCompositeOperation='source-over';
    context.globalAlpha=1;
  }
  function paint(){
    const layers=mode==='loop'&&asciiReady&&!reduced.matches
      ?logoLoopFrame(elapsed-modeStartedAt,config)
      :{crtOpacity:mode==='ascii'&&asciiReady?0:1,asciiOpacity:mode==='ascii'&&asciiReady?1:0,phase:mode==='ascii'&&asciiReady?'ascii':'crt'};
    const transition=layers.asciiOpacity>0&&layers.asciiOpacity<1;
    if(layers.crtOpacity>0)drawCrt(elapsed,transition);
    if(layers.asciiOpacity>0)drawAscii(elapsed,reduced.matches?0:mode==='ascii'?elapsed:layers.asciiTime,mode==='ascii');
    svg.toggleAttribute('hidden',layers.crtOpacity===0);
    canvas.hidden=layers.asciiOpacity===0;
    svg.style.opacity=String(layers.crtOpacity);
    canvas.style.opacity=String(layers.asciiOpacity);
    stage.dataset.mode=mode;
    stage.dataset.logoPhase=layers.phase;
  }
  function canPlay(){return !destroyed&&!paused&&!reduced.matches&&!document.hidden&&visible;}
  function tick(timestamp){
    frame=0;
    if(!canPlay())return;
    if(previousTimestamp!==null)elapsed+=Math.min(100,timestamp-previousTimestamp);
    previousTimestamp=timestamp;
    if(timestamp>=nextPaint){paint();nextPaint=timestamp+1000/config.maxFps;}
    frame=requestAnimationFrame(tick);
  }
  function sync(){
    cancelAnimationFrame(frame);frame=0;
    previousTimestamp=null;nextPaint=0;
    paint();
    if(canPlay())frame=requestAnimationFrame(tick);
  }
  function resize(){
    const bounds=surface.getBoundingClientRect();
    width=Math.max(1,bounds.width);height=Math.max(1,bounds.height);
    dpr=Math.max(1,Math.min(config.maxDpr,devicePixelRatio||1));
    for(const target of [canvas,asciiInk]){target.width=Math.round(width*dpr);target.height=Math.round(height*dpr);}
    sampleAscii();paint();
  }
  const resizeObserver=new ResizeObserver(resize);resizeObserver.observe(surface);
  let intersectionObserver;
  if('IntersectionObserver' in window){intersectionObserver=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;sync();},{rootMargin:'80px'});intersectionObserver.observe(stage);}
  document.addEventListener('visibilitychange',sync);
  reduced.addEventListener('change',sync);
  resize();sync();

  if(context&&asciiContext&&samplerContext){
    // Decode the exact source paths locally. There are no remote assets or font dependencies.
    const sourceSvg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    sourceSvg.setAttribute('xmlns','http://www.w3.org/2000/svg');
    sourceSvg.setAttribute('width',String(sourceWidth));sourceSvg.setAttribute('height',String(sourceHeight));
    sourceSvg.setAttribute('viewBox',`0 0 ${sourceWidth} ${sourceHeight}`);
    originalPaths.forEach(path=>{const copy=path.cloneNode(true);copy.removeAttribute('id');const original=originalTransforms.get(path);if(original===null)copy.removeAttribute('transform');else copy.setAttribute('transform',original);sourceSvg.append(copy);});
    const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(sourceSvg)],{type:'image/svg+xml'}));
    try{
      sourceImage=new Image();
      await new Promise((resolve,reject)=>{sourceImage.onload=resolve;sourceImage.onerror=reject;sourceImage.src=url;});
      asciiReady=true;sampleAscii();modeStartedAt=elapsed;paint();
    }catch{
      asciiReady=false;
    }finally{URL.revokeObjectURL(url);}
  }
  return {
    get asciiReady(){return asciiReady;},
    get mode(){return mode;},
    setMode(next){if(next==='ascii'&&!asciiReady)return false;mode=['loop','crt','ascii'].includes(next)?next:'loop';modeStartedAt=elapsed;paint();return true;},
    setPaused(value){paused=Boolean(value);sync();},
    setBackground(value){stage.dataset.background=['black','checker','purple'].includes(value)?value:'black';},
    destroy(){destroyed=true;cancelAnimationFrame(frame);resizeObserver.disconnect();intersectionObserver?.disconnect();document.removeEventListener('visibilitychange',sync);reduced.removeEventListener('change',sync);originalPaths.forEach(clearPathShift);}
  };
}

// Only the standalone preview owns these controls. Brand instances mount through the exported API.
const stage=document.querySelector('.logo-preview [data-logo-stage]');
if(stage){
  const preview=stage.closest('.logo-preview');
  const modeButtons=[...preview.querySelectorAll('[data-mode-button]')];
  const backgroundButtons=[...preview.querySelectorAll('[data-background-button]')];
  const pauseButton=preview.querySelector('[data-pause-button]');
  const pauseLabel=preview.querySelector('[data-pause-label]');
  const pauseIcon=preview.querySelector('[data-pause-icon]');
  const note=preview.querySelector('[data-motion-note]');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let userPaused=false;
  let controller;
  function updatePause(){
    const stopped=userPaused||reduced.matches;
    controller?.setPaused(stopped);
    pauseButton.setAttribute('aria-pressed',String(stopped));
    pauseButton.disabled=reduced.matches;
    pauseIcon.textContent=stopped?'▷':'Ⅱ';
    pauseLabel.textContent=reduced.matches?'정지 화면':stopped?'모션 재생':'일시정지';
    const copy={loop:'수백 개 문자가 차례로 뒤집히고, 다시 CRT로.',crt:'느린 스캔, 짧은 흔들림. 형태는 그대로.',ascii:'각자의 박자로 뒤집히는 문자, 가장들의 형태.'};
    note.textContent=reduced.matches?'모션 줄이기 설정에 맞춰 정지 화면으로 보여드립니다.':copy[controller?.mode||'loop'];
  }
  mountLogoMotion(stage).then(result=>{
    controller=result;
    modeButtons.find(button=>button.dataset.modeButton==='ascii').disabled=!result.asciiReady;
    modeButtons.forEach(button=>button.addEventListener('click',()=>{
      if(!controller.setMode(button.dataset.modeButton))return;
      modeButtons.forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
      preview.querySelector('[data-mode-label]').textContent=button.dataset.modeButton.toUpperCase();
      updatePause();
    }));
    backgroundButtons.forEach(button=>button.addEventListener('click',()=>{
      controller.setBackground(button.dataset.backgroundButton);
      backgroundButtons.forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
    }));
    pauseButton.addEventListener('click',()=>{userPaused=!userPaused;updatePause();});
    updatePause();
  }).catch(()=>{note.textContent='원본 로고의 CRT 모션을 보여드립니다.';});
  reduced.addEventListener('change',updatePause);
  window.addEventListener('pagehide',()=>controller?.setPaused(true));
  window.addEventListener('pageshow',updatePause);
}
