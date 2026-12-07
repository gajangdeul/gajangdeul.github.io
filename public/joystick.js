/** Pointer-owned mobile controls. Camera gestures remain on the canvas. */
export function createMobileControls(options = {}) {
  const stage = options.stage || document.querySelector('#stage');
  const root = options.root || document.querySelector('#mobile-joystick');
  const stick = options.stick || document.querySelector('#mobile-stick');
  const jump = options.jump || document.querySelector('#mobile-jump');
  const coarse = matchMedia('(pointer: coarse)');
  const anyCoarse = matchMedia('(any-pointer: coarse)');
  const forceTouchUI = options.force === true;
  const listeners = [];
  const state = { available:forceTouchUI || coarse.matches || anyCoarse.matches, enabled:options.enabled !== false, page:'explore', active:false, x:0, y:0, pointerId:null, jumpPressed:false, jumpCount:0, resetReason:'initial' };
  const jumpPointers = new Set();
  const blockedPointers = new Map();
  const center = {x:0, y:0};
  const thumb = {x:0, y:0};
  let disposed = false, touchObserved = false;

  function listen(target, type, listener, opts) {
    if(!target)return;
    target.addEventListener(type, listener, opts);
    listeners.push(() => target.removeEventListener(type, listener, opts));
  }
  function draw() {
    if(stick){const travel=thumbTravel();stick.style.setProperty('--stick-x',`${thumb.x * travel}px`);stick.style.setProperty('--stick-y',`${-thumb.y * travel}px`);}
    root?.classList.toggle('is-active',state.pointerId!==null);
    jump?.classList.toggle('is-active',state.jumpPressed);
    root?.setAttribute('aria-valuetext',state.active?'이동 중':'정지');
    if(jump)jump.setAttribute('aria-pressed',String(state.jumpPressed));
    if(stage)Object.assign(stage.dataset,{touchControls:String(state.available),touchControlsForced:String(forceTouchUI),joystickPressed:String(state.pointerId!==null),joystickActive:String(state.active),joystickX:state.x.toFixed(3),joystickY:state.y.toFixed(3),touchJumpPressed:String(state.jumpPressed),touchJumpCount:String(state.jumpCount),touchResetReason:state.resetReason});
  }
  function radius(){const rect=root?.getBoundingClientRect();return Math.max(16,Number(root?.dataset.radius)||Math.min(44,(rect?.width||128)*.34));}
  // Keep the visual thumb inside its fixed ring without changing input strength.
  function thumbTravel(){
    const base=root?.getBoundingClientRect(),knob=stick?.getBoundingClientRect();
    const outer=Math.min(base?.width||100,base?.height||100);
    const inner=Math.max(knob?.width||42,knob?.height||42);
    return Math.max(0,(outer-inner)/2-2);
  }
  function canUse(){return !disposed && state.enabled && state.page==='explore';}
  function release(target,pointerId){try{if(target?.hasPointerCapture?.(pointerId))target.releasePointerCapture(pointerId);}catch{/* A cancelled pointer may already have lost capture. */}}
  function stopEvent(event){if(event.cancelable)event.preventDefault();event.stopPropagation();}
  function emit(){draw();options.onMove?.(state);}
  function markTouch(event){
    if(event.pointerType!=='touch')return;
    touchObserved=true;
    if(!state.available){state.available=true;draw();options.onAvailability?.(true);}
  }
  function clearMove(reason='release'){
    const pointerId=state.pointerId;
    state.pointerId=null;state.x=0;state.y=0;thumb.x=thumb.y=0;state.active=false;state.resetReason=reason;
    release(root,pointerId);emit();
  }
  function reset(reason='reset'){
    clearMove(reason);
    for(const pointerId of jumpPointers)release(jump,pointerId);
    jumpPointers.clear();
    for(const [pointerId,target] of blockedPointers)release(target,pointerId);
    blockedPointers.clear();state.jumpPressed=false;draw();
  }
  function movePointer(event){
    if(event.pointerId!==state.pointerId)return;
    stopEvent(event);
    if(!canUse()){clearMove('disabled');return;}
    const dx=event.clientX-center.x,dy=center.y-event.clientY,length=Math.hypot(dx,dy),r=radius();
    const threshold=Math.min(.8,Math.max(0,Number(options.deadZone??.1))),power=Math.min(1,length/r),magnitude=power>threshold?power:0;
    thumb.x=length>0?dx/length*power:0;thumb.y=length>0?dy/length*power:0;
    state.x=length>0?dx/length*magnitude:0;state.y=length>0?dy/length*magnitude:0;state.active=magnitude>0;state.resetReason='';emit();
  }
  function startMove(event){
    markTouch(event);
    if(!canUse()||(event.pointerType==='mouse'&&event.button!==0))return;
    stopEvent(event);
    if(state.pointerId!==null){blockedPointers.set(event.pointerId,root);try{root.setPointerCapture(event.pointerId);}catch{}return;}
    const rect=root.getBoundingClientRect();
    center.x=rect.left+rect.width/2;center.y=rect.top+rect.height/2;
    state.pointerId=event.pointerId;try{root.setPointerCapture(event.pointerId);}catch{/* Window listeners still guarantee release. */}
    options.onStart?.();draw();
  }
  function finishMove(event){
    if(event.pointerId!==state.pointerId)return;
    stopEvent(event);clearMove(event.type==='pointercancel'?'pointercancel':event.type==='lostpointercapture'?'lostcapture':'release');
  }
  function startJump(event){
    markTouch(event);
    if(!canUse()||(event.pointerType==='mouse'&&event.button!==0))return;
    stopEvent(event);
    if(jumpPointers.has(event.pointerId))return;
    jumpPointers.add(event.pointerId);state.jumpPressed=true;try{jump.setPointerCapture(event.pointerId);}catch{}
    state.jumpCount++;draw();options.onJump?.();
  }
  function finishJump(event){
    if(!jumpPointers.has(event.pointerId))return;
    stopEvent(event);jumpPointers.delete(event.pointerId);release(jump,event.pointerId);state.jumpPressed=jumpPointers.size>0;draw();
  }
  function finishBlocked(event){
    const target=blockedPointers.get(event.pointerId);if(!target)return;
    stopEvent(event);blockedPointers.delete(event.pointerId);release(target,event.pointerId);
  }
  function availability(){state.available=forceTouchUI||touchObserved||coarse.matches||anyCoarse.matches;draw();options.onAvailability?.(state.available);}

  if(root){root.style.touchAction='none';listen(root,'pointerdown',startMove,{passive:false});listen(root,'lostpointercapture',finishMove);listen(root,'lostpointercapture',finishBlocked);listen(root,'contextmenu',stopEvent);}
  if(jump){jump.style.touchAction='none';listen(jump,'pointerdown',startJump,{passive:false});listen(jump,'lostpointercapture',finishJump);listen(jump,'contextmenu',stopEvent);listen(jump,'click',event=>{stopEvent(event);if(event.detail===0&&canUse()){state.jumpCount++;draw();options.onJump?.();}});}
  // Capture before document: OrbitControls also listens there while another
  // finger orbits the camera. Owned UI pointers must never enter its tracker.
  listen(window,'pointermove',event=>{if(jumpPointers.has(event.pointerId)||blockedPointers.has(event.pointerId))stopEvent(event);else movePointer(event);},{capture:true,passive:false});
  for(const type of ['pointerup','pointercancel']){listen(window,type,finishMove,{capture:true,passive:false});listen(window,type,finishJump,{capture:true,passive:false});listen(window,type,finishBlocked,{capture:true,passive:false});}
  listen(window,'pointerdown',markTouch,{capture:true,passive:true});
  listen(window,'blur',()=>reset('blur'));
  listen(window,'pagehide',()=>reset('pagehide'));
  listen(window,'orientationchange',()=>reset('orientationchange'));
  listen(document,'visibilitychange',()=>{if(document.hidden)reset('hidden');});
  listen(coarse,'change',availability);listen(anyCoarse,'change',availability);
  draw();options.onAvailability?.(state.available);
  return {
    reset,
    setEnabled(value){state.enabled=!!value;if(!state.enabled)reset('disabled');},
    setPage(page){state.page=page;if(page!=='explore')reset('navigation');},
    getState:()=>state,
    dispose(){if(disposed)return;reset('dispose');disposed=true;listeners.forEach(remove=>remove());},
  };
}
