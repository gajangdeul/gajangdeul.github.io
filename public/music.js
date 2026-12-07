/* Music defaults on, independently of scene/model loading. */
const button = document.querySelector('#music-toggle');
const status = document.querySelector('#music-status');
const stage = document.querySelector('#stage');
const audio = document.querySelector('#city-music');
const SOURCE = '/assets/audio/city-night-bgm.mp3';
const VOLUME = .18;
const reviewMuted = new URLSearchParams(location.search).get('mute') === '1';
let wanted = !reviewMuted, request = 0, fadeFrame = 0, pending = false;

const METER_CONFIG=Object.freeze({fps:30,fftSize:512,smoothing:.65,bands:[[60,280],[280,2200],[2200,9000]],gain:[1.15,1.4,1.8]});
const meterBars=[...button.querySelectorAll('.music-bars i')];
const motionReduced=matchMedia('(prefers-reduced-motion: reduce)');
const restingBars=[.24,.48,.32];
const meterLevels=[...restingBars];
let meterGraph=null,meterFrame=0,lastMeterPaint=-Infinity,meterUnavailable=false;
if(!document.querySelector('link[data-bgm-meter]')){
  const sheet=document.createElement('link');sheet.rel='stylesheet';sheet.href='/bgm-meter.css';sheet.dataset.bgmMeter='';document.head.append(sheet);
}
function meterMode(mode){
  if(button.dataset.meter!==mode)button.dataset.meter=mode;
  if(stage)stage.dataset.bgmMeterMode=mode;
}
function paintMeter(levels){
  meterBars.forEach((bar,index)=>bar.style.setProperty('--bgm-bar-level',levels[index].toFixed(3)));
  if(stage)stage.dataset.bgmMeterBands=levels.map(level=>level.toFixed(3)).join(',');
}
function canMeterPlay(){
  return wanted&&!document.hidden&&!audio.paused&&!audio.ended&&!audio.muted&&audio.volume>.0001&&button.dataset.state==='playing';
}
function stopMeter(){
  cancelAnimationFrame(meterFrame);meterFrame=0;lastMeterPaint=-Infinity;
  meterLevels.splice(0,3,...restingBars);paintMeter(restingBars);meterMode('idle');
}
function meterTick(now){
  meterFrame=0;
  if(!canMeterPlay()||motionReduced.matches){stopMeter();return;}
  const graph=meterGraph;
  if(!graph?.source||!graph.analyser||graph.context.state!=='running'||graph.meterFailed){syncMeter();return;}
  if(now-lastMeterPaint>=1000/METER_CONFIG.fps){
    lastMeterPaint=now;
    try{
      graph.analyser.getByteFrequencyData(graph.frequencies);
      graph.analyser.getByteTimeDomainData(graph.waveform);
      let square=0;
      for(const value of graph.waveform){const sample=(value-128)/128;square+=sample*sample;}
      const rms=Math.sqrt(square/graph.waveform.length);
      const binHz=graph.context.sampleRate/graph.analyser.fftSize;
      METER_CONFIG.bands.forEach(([low,high],index)=>{
        const first=Math.max(1,Math.floor(low/binHz));
        const end=Math.min(graph.frequencies.length,Math.ceil(high/binHz));
        let power=0;
        for(let bin=first;bin<end;bin++)power+=(graph.frequencies[bin]/255)**2;
        const energy=Math.sqrt(power/Math.max(1,end-first));
        const target=Math.min(1,Math.max(.12,energy*METER_CONFIG.gain[index]+rms*1.6));
        meterLevels[index]+=(target-meterLevels[index])*(target>meterLevels[index] ? .58 : .2);
      });
      paintMeter(meterLevels);
    }catch{graph.meterFailed=true;syncMeter();return;}
  }
  meterFrame=requestAnimationFrame(meterTick);
}
function syncMeter(){
  if(!canMeterPlay()||motionReduced.matches){stopMeter();return;}
  // A suspended, already-routed context is silent. Do not animate a false beat.
  if(meterGraph?.source&&meterGraph.context.state!=='running'){stopMeter();return;}
  if(meterGraph?.source&&meterGraph.analyser&&!meterGraph.meterFailed){
    meterMode('audio');
    if(!meterFrame)meterFrame=requestAnimationFrame(meterTick);
  }else{
    cancelAnimationFrame(meterFrame);meterFrame=0;
    meterMode('fallback');
  }
}
function connectMeterSource(){
  const graph=meterGraph;
  if(!graph||graph.sourceAttempted||graph.context.state!=='running'||!wanted||motionReduced.matches)return;
  graph.sourceAttempted=true;
  try{
    // Exactly one source and one audible destination path for this audio element.
    graph.source=graph.context.createMediaElementSource(audio);
    graph.source.connect(graph.analyser);graph.analyser.connect(graph.context.destination);
  }catch{
    graph.meterFailed=true;
    // If analysis routing failed after source creation, preserve audible playback.
    if(graph.source){try{graph.source.disconnect();graph.source.connect(graph.context.destination);}catch{}}
  }
  syncMeter();
}
function unlockMeter(event){
  if(!event?.isTrusted||!wanted||document.hidden||motionReduced.matches||meterUnavailable)return;
  const Context=window.AudioContext||window.webkitAudioContext;
  if(!Context)return;
  if(!meterGraph){
    try{
      const context=new Context();const analyser=context.createAnalyser();
      analyser.fftSize=METER_CONFIG.fftSize;analyser.smoothingTimeConstant=METER_CONFIG.smoothing;
      meterGraph={context,analyser,source:null,sourceAttempted:false,meterFailed:false,frequencies:new Uint8Array(analyser.frequencyBinCount),waveform:new Uint8Array(analyser.fftSize)};
      context.addEventListener('statechange',syncMeter);
    }catch{meterUnavailable=true;syncMeter();return;}
  }
  const context=meterGraph.context;
  if(context.state==='running'){connectMeterSource();return;}
  // Resume is invoked directly in the trusted handler. Route only after success,
  // so an autoplay restriction cannot silence the existing HTMLAudio playback.
  try{Promise.resolve(context.resume()).then(connectMeterSource).catch(syncMeter);}catch{syncMeter();}
}
motionReduced.addEventListener('change',syncMeter);
for(const event of ['pause','ended','emptied','volumechange'])audio.addEventListener(event,syncMeter);
paintMeter(restingBars);

function draw(state, message = '') {
  button.dataset.state = state;
  button.setAttribute('aria-pressed', String(wanted));
  button.setAttribute('aria-label', wanted ? 'BGM 끄기' : 'BGM 켜기');
  button.title = wanted ? '배경음악 끄기' : '배경음악 켜기';
  button.classList.toggle('is-playing', state === 'playing');
  if (stage) Object.assign(stage.dataset, { bgmState:state, bgmDefault:'on' });
  if (status) status.textContent = message;
  syncMeter();
}
function stopFade() { cancelAnimationFrame(fadeFrame); fadeFrame = 0; }
function fadeIn() {
  stopFade();
  const started = performance.now(), from = audio.volume;
  const tick = now => {
    if (!wanted || audio.paused) return;
    const progress = Math.max(0, Math.min(1, (now - started) / 650));
    audio.volume = Math.max(0, Math.min(1, from + (VOLUME - from) * progress));
    if (progress < 1) fadeFrame = requestAnimationFrame(tick);
  };
  fadeFrame = requestAnimationFrame(tick);
}
async function play() {
  if (!wanted || document.hidden || pending) return;
  const token = ++request;
  pending = true;
  audio.autoplay = true;
  if (!audio.getAttribute('src')) audio.src = SOURCE;
  if (audio.error) audio.load();
  draw('loading', '배경음악을 불러오는 중');
  try {
    // This also runs synchronously from the first trusted gesture when needed.
    await audio.play();
    if (token !== request || !wanted || document.hidden) {
      if (!wanted || document.hidden) audio.pause();
      return;
    }
    if(meterGraph?.source&&meterGraph.context.state!=='running'){
      try{await meterGraph.context.resume();}catch{}
      if(meterGraph.context.state!=='running'){
        pending=false;audio.pause();draw('armed','음악 재생 대기');return;
      }
    }
    pending = false;
    fadeIn();
    draw('playing', '배경음악 재생');
  } catch (error) {
    if (token !== request) return;
    pending = false;
    stopFade();
    if (error.name === 'NotAllowedError') {
      // Preserve the default-on preference; the next gesture unlocks playback.
      draw('armed', '음악 재생 대기');
    } else {
      wanted = false;
      audio.pause();
      draw('error', '음악을 불러오지 못했어요. BGM 버튼으로 다시 시도해 주세요.');
    }
  }
}
function pause() {
  wanted = false; request++; pending = false;
  audio.autoplay = false;
  stopFade(); audio.pause(); audio.volume = 0;
  draw('off', '배경음악 정지');
}
audio.loop = true;
audio.autoplay = wanted;
audio.preload = reviewMuted ? 'none' : 'auto';
audio.volume = 0;
button.addEventListener('click', event => {
  if (wanted) pause();
  else { wanted = true; unlockMeter(event); play(); }
});
const unlock = event => {
  if (event.target?.closest?.('#music-toggle')) return;
  unlockMeter(event);
  if (wanted && audio.paused && !document.hidden) play();
};
window.addEventListener('pointerdown', unlock, { capture:true, passive:true });
window.addEventListener('touchend', unlock, { capture:true, passive:true });
window.addEventListener('keydown', unlock, { capture:true });
audio.addEventListener('waiting', () => { if (wanted && !document.hidden) draw('loading'); });
audio.addEventListener('playing', () => {
  if (!wanted || document.hidden) { audio.pause(); return; }
  fadeIn(); draw('playing');
});
audio.addEventListener('error', () => {
  if (!wanted) return;
  wanted = false; request++; pending = false; stopFade();
  draw('error', '음악을 불러오지 못했어요. BGM 버튼으로 다시 시도해 주세요.');
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    request++; pending = false; stopFade(); audio.pause(); audio.volume = 0;
    draw(wanted ? 'suspended' : 'off');
  } else if (wanted) play();
});
window.addEventListener('pagehide', () => { request++; pending = false; stopFade(); audio.pause(); stopMeter(); });
window.addEventListener('pageshow', () => { if (wanted && audio.paused && !document.hidden) play(); });
draw(wanted ? 'armed' : 'off');
if (wanted) play();
