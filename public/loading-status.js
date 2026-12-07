export const LOADING_STATUS_CONFIG=Object.freeze({
  text:'가장들의 공간을 불러오는 중',
  characterMs:82,
  dotMs:420,
  holdMs:650
});

// Korean syllables stay intact: no decomposed consonant/vowel flicker.
export function loadingStatusFrame(elapsedMs,reduced=false){
  const characters=Array.from(LOADING_STATUS_CONFIG.text);
  if(reduced)return {text:LOADING_STATUS_CONFIG.text,dots:'',complete:true};
  const count=Math.min(characters.length,Math.floor(Math.max(0,elapsedMs)/LOADING_STATUS_CONFIG.characterMs)+1);
  const typedAt=(characters.length-1)*LOADING_STATUS_CONFIG.characterMs;
  const afterTyping=Math.max(0,elapsedMs-typedAt-LOADING_STATUS_CONFIG.holdMs);
  const dots=count===characters.length?'.'.repeat(Math.floor(afterTyping/LOADING_STATUS_CONFIG.dotMs)%4):'';
  return {text:characters.slice(0,count).join(''),dots,complete:count===characters.length};
}

export function mountLoadingStatus(root=document){
  const loading=root.querySelector('#loading');
  const status=loading?.querySelector('[data-loading-status]');
  if(!status||status.textContent.trim()!==LOADING_STATUS_CONFIG.text||loading.hidden)return null;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const terminal=root.createElement('span');
  terminal.className='loading-status-terminal';terminal.setAttribute('aria-hidden','true');
  const reserve=root.createElement('span');
  reserve.className='loading-status-reserve';reserve.textContent=LOADING_STATUS_CONFIG.text+'... █';
  const line=root.createElement('span');line.className='loading-status-line';
  const typed=root.createElement('span');typed.dataset.loadingTyped='';
  const dots=root.createElement('span');dots.dataset.loadingDots='';
  const cursor=root.createElement('span');cursor.className='loading-status-cursor';
  line.append(typed,dots,cursor);terminal.append(reserve,line);
  // Screen readers receive one complete status, not a new announcement for
  // every keystroke. The invisible reserve keeps the line's origin fixed.
  status.setAttribute('aria-label',LOADING_STATUS_CONFIG.text);
  status.replaceChildren(terminal);
  status.dataset.loadingTyping='true';
  let timer,stopped=false,elapsed=0,last=performance.now();
  const hidden=()=>root.hidden;
  function clearTimer(){clearTimeout(timer);timer=undefined;}
  function advance(){
    const now=performance.now();
    if(!hidden())elapsed+=now-last;
    last=now;
  }
  function render(){
    if(stopped||!status.contains(terminal))return;
    const frame=loadingStatusFrame(elapsed,reduced.matches);
    typed.textContent=frame.text;dots.textContent=frame.dots;
    status.dataset.loadingTypingComplete=String(frame.complete);
  }
  function schedule(){
    clearTimer();
    if(stopped||hidden()||reduced.matches)return;
    timer=setTimeout(()=>{advance();render();schedule();},LOADING_STATUS_CONFIG.characterMs);
  }
  function onVisibility(){
    // Account only for active time; a background tab resumes where it paused.
    if(hidden()){elapsed+=performance.now()-last;clearTimer();}
    status.dataset.loadingTypingPaused=String(hidden());
    last=performance.now();schedule();
  }
  function onReduced(){advance();render();schedule();}
  function stop(){
    if(stopped)return;
    stopped=true;clearTimer();observer.disconnect();
    root.removeEventListener('visibilitychange',onVisibility);
    reduced.removeEventListener('change',onReduced);
    window.removeEventListener('gajangdeul:intro-complete',stop);
    window.removeEventListener('pagehide',stop);
    status.dataset.loadingTyping='false';
  }
  const observer=new MutationObserver(()=>{
    if(!status.contains(terminal)){
      // The loader/error boundary owns replacement messages. Never restore the
      // animated sentence over an error or a long-wait instruction.
      status.removeAttribute('aria-label');stop();return;
    }
    if(loading.hidden||['handoff','revealing','closed'].includes(loading.dataset.introState))stop();
  });
  observer.observe(loading,{attributes:true,attributeFilter:['hidden','data-intro-state'],childList:true,subtree:true});
  root.addEventListener('visibilitychange',onVisibility);
  reduced.addEventListener('change',onReduced);
  window.addEventListener('gajangdeul:intro-complete',stop);
  window.addEventListener('pagehide',stop);
  render();schedule();
  return {stop};
}

if(typeof document!=='undefined')mountLoadingStatus();
