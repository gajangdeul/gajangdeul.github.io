import { startLogoHandoff } from './loading-handoff.js';

// The renderer signals readiness once; media controls only how it is revealed.
export const LOADING_INTRO_CONFIG=Object.freeze({
  videoURL:'/assets/loading/gajangdeul-dos-intro-aligned-v35.mp4',
  sessionKey:'gajangdeul:intro-seen:v1',
  mediaStartTimeoutMs:4000,
  focusAtSeconds:2.2,
  maximumWaitMs:12000,
  revealMs:360
});

const stage=document.querySelector('#stage');
const loading=document.querySelector('#loading');
const video=loading?.querySelector('[data-loading-video]');
const status=loading?.querySelector('[data-loading-status]');
const retry=loading?.querySelector('[data-loading-retry]');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const query=new URLSearchParams(location.search);
const forced=query.get('intro')==='1';
let seen=false;
try{seen=sessionStorage.getItem(LOADING_INTRO_CONFIG.sessionKey)==='1';}catch{}
let sceneReady=stage?.dataset.ready==='true';
let introDone=reduced.matches||seen&&!forced||query.get('intro')==='0';
let completed=false;
let revealing=false;
let handoff=null;
let mediaCompleted=false;
let mediaStarted=false;
let mediaStartTimer;
let maximumTimer;

function rememberIntro(){
  if(!mediaCompleted)return;
  try{sessionStorage.setItem(LOADING_INTRO_CONFIG.sessionKey,'1');}catch{}
}

function completeReveal(){
  if(completed||!loading)return;
  completed=true;
  clearTimeout(mediaStartTimer);
  clearTimeout(maximumTimer);
  video?.pause();
  rememberIntro();
  loading.dataset.introState='revealing';
  loading.classList.add('is-closing');
  loading.setAttribute('aria-busy','false');
  stage?.removeAttribute('aria-busy');
  stage?.setAttribute('data-intro-open','false');
  setTimeout(()=>{
    loading.hidden=true;loading.dataset.introState='closed';
    window.dispatchEvent(new CustomEvent('gajangdeul:intro-complete'));
  },reduced.matches?0:LOADING_INTRO_CONFIG.revealMs);
}

async function reveal(){
  if(completed||revealing||!sceneReady||!introDone||!loading)return;
  revealing=true;
  clearTimeout(mediaStartTimer);
  video?.pause();
  if(mediaCompleted&&mediaStarted&&!reduced.matches&&loading.dataset.introMode==='video'){
    loading.dataset.introState='handoff';
    try{
      handoff=startLogoHandoff({loading,video});
      if(handoff)await handoff.finished;
    }catch{}
  }
  completeReveal();
}

function useStaticFallback(reason){
  if(completed)return;
  clearTimeout(mediaStartTimer);
  video?.pause();
  introDone=true;
  if(loading){loading.dataset.introMode='static';loading.dataset.introReason=reason;}
  if(revealing){handoff?.cancel();completeReveal();return;}
  reveal();
}

function playVideo(){
  if(completed||introDone||!video||document.hidden)return;
  let promise;
  try{promise=video.play();}catch{useStaticFallback('autoplay');return;}
  promise?.catch(()=>useStaticFallback('autoplay'));
}

export function markSceneReady(){
  sceneReady=true;
  if(loading)loading.dataset.sceneReady='true';
  reveal();
}

if(loading&&video){
  loading.dataset.introMode='static';
  loading.dataset.introPhase='field';
  loading.dataset.introState='loading';
  loading.dataset.sceneReady=String(sceneReady);
  stage?.setAttribute('aria-busy','true');
  stage?.setAttribute('data-intro-open','true');
  video.muted=true;
  video.defaultMuted=true;
  video.volume=0;
  video.addEventListener('playing',()=>{
    if(completed||introDone){video.pause();return;}
    mediaStarted=true;
    clearTimeout(mediaStartTimer);
    loading.dataset.introMode='video';
    loading.dataset.introState='playing';
  });
  video.addEventListener('timeupdate',()=>{
    if(video.currentTime>=LOADING_INTRO_CONFIG.focusAtSeconds)loading.dataset.introPhase='focus';
  });
  video.addEventListener('ended',()=>{
    // The registered outline follows the film's shrinking ink, then holds
    // the same final geometry for 1.1 seconds before the header handoff.
    mediaCompleted=true;
    introDone=true;
    loading.dataset.introPhase='focus';
    loading.dataset.introState='complete';
    reveal();
  });
  video.addEventListener('error',()=>useStaticFallback('video-error'));
  retry?.addEventListener('click',()=>location.reload());
  reduced.addEventListener('change',()=>{if(reduced.matches)useStaticFallback('reduced-motion');});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)video.pause();else playVideo();});
  window.addEventListener('pagehide',()=>video.pause());
  window.addEventListener('pageshow',event=>{
    if(!event.persisted)return;
    introDone=true;
    sceneReady=stage?.dataset.ready==='true';
    reveal();
  });
  maximumTimer=setTimeout(()=>{
    if(completed)return;
    if(revealing){handoff?.cancel();completeReveal();return;}
    introDone=true;
    video.pause();
    if(sceneReady){useStaticFallback('maximum-wait');return;}
    // Do not expose an unrendered city if its module graph failed. Boot's
    // existing error boundary can replace this with its own retry message.
    loading.dataset.introMode='static';
    loading.dataset.introState='scene-wait';
    if(status)status.textContent='공간을 불러오는 데 시간이 걸리고 있어요.';
    if(retry)retry.hidden=false;
  },LOADING_INTRO_CONFIG.maximumWaitMs);
  if(introDone){
    loading.dataset.introReason=reduced.matches?'reduced-motion':seen&&!forced?'session':'skipped';
    reveal();
  }else{
    video.src=video.dataset.src||LOADING_INTRO_CONFIG.videoURL;
    video.preload='auto';
    video.load();
    mediaStartTimer=setTimeout(()=>{if(!mediaStarted)useStaticFallback('media-start-timeout');},LOADING_INTRO_CONFIG.mediaStartTimeoutMs);
    playVideo();
  }
}
