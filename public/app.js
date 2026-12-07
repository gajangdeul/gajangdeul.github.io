import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createCharacterOutlines } from '/shared/outlines.js';
import { createNightWorld, PALETTES } from './world.js';
import { createTeamFormation, TEAM } from './team.js';
import { createSpatialPages, sampleWorkCameraPose } from './spatial-pages.js';
import { createAboutAtmosphere } from './about-atmosphere.js';
import { createMobileControls } from './joystick.js';
import { PLAZA_LAYOUT } from './plaza-layout.js';
import { createZoneEntryGate } from './zone-entry-gate.js';
import { createZoneArrivalFeedback } from './zone-arrival-vfx.js';
import { markSceneReady } from './loading-intro.js';

const $ = selector => document.querySelector(selector);
const stage = $('#stage'), viewport = $('#viewport');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const state = { palette:'amber', wetness:.15, art:1, animate:!reduced.matches, outline:true, character:true, props:true, clock:0, reflectionPasses:0, target:null, view:'character', follow:true, overlay:false, page:'explore' };
const query = new URLSearchParams(location.search);
if(PALETTES[query.get('palette')])state.palette=query.get('palette');
if(query.has('wetness'))state.wetness=THREE.MathUtils.clamp(Number(query.get('wetness'))||.15,.15,1);
if(query.has('art'))state.art=THREE.MathUtils.clamp(Math.round(Number(query.get('art'))||0),0,2);
for(const [param,key] of [['outline','outline'],['character','character'],['props','props']])if(query.get(param)==='0')state[key]=false;

const renderer = new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));
renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;
renderer.domElement.setAttribute('aria-label','네 명의 캐릭터가 함께 달리는 야간 도시. WASD 이동 즉시 달리기, SPACE 점프.');
renderer.domElement.tabIndex=0;
renderer.domElement.addEventListener('pointerdown',()=>renderer.domElement.focus({preventScroll:true}));
viewport.append(renderer.domElement);
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(45,1,.1,400);
const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.07;
scene.add(new THREE.HemisphereLight(0x7697c3,0x172232,1.05));
const moon=new THREE.DirectionalLight(0x9bbbd9,1.1);moon.position.set(-12,27,14);moon.castShadow=true;moon.shadow.mapSize.set(2048,2048);
Object.assign(moon.shadow.camera,{left:-34,right:34,top:36,bottom:-30,near:1,far:85});moon.shadow.normalBias=.025;moon.shadow.bias=-.0002;scene.add(moon);
const world=createNightWorld(scene,renderer),reflect=world.floor.onBeforeRender;
world.floor.onBeforeRender=function(...args){state.reflectionPasses++;return reflect.apply(this,args);};
const environmentOutlines=createCharacterOutlines(world.group,{width:2,enabled:state.outline});
const spatialPages=createSpatialPages(scene,{getAspect:()=>camera.aspect,positions:{works:PLAZA_LAYOUT.works.screen},lookAt:PLAZA_LAYOUT.works.lookAt,occluders:world.group});
const aboutAtmosphere=createAboutAtmosphere(scene);
const composer=new EffectComposer(renderer);composer.addPass(new RenderPass(scene,camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(1280,720),.25,.32,1.0));composer.addPass(new OutputPass());

const characterRoot=new THREE.Group();characterRoot.name='YOURS012 / Four-member formation';characterRoot.position.fromArray(PLAZA_LAYOUT.spawn);scene.add(characterRoot);
let teamInfo={loaded:0,failed:[],members:[],jumping:false,idleGestureWeight:0,idleGestureActive:false,activeMotion:'Stand'};
const team=createTeamFormation(characterRoot,{gradient:world.gradient,effectScene:scene,onChange(info){teamInfo=info;stage.dataset.characterReady=String(info.loaded===TEAM.length);stage.dataset.teamLoaded=String(info.loaded);if(info.failed.length){$('#error').replaceChildren(document.createTextNode('일부 캐릭터를 불러오지 못했습니다. '));const retry=document.createElement('button');retry.type='button';retry.textContent='다시 불러오기';retry.addEventListener('click',()=>{$('#error').hidden=true;team.retry();});$('#error').append(retry);$('#error').hidden=false;}}});
const keys=new Set(),directionKeys=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight'];
const forward=new THREE.Vector3(),right=new THREE.Vector3(),move=new THREE.Vector3(),lastPosition=characterRoot.position.clone(),velocity=new THREE.Vector3(),frameDeltaPosition=new THREE.Vector3();
// Keyboard, joystick and click-to-move share the same immediate running pace.
const RUN_CONFIG=Object.freeze({speed:5.5,animationStrideSpeed:2.9});
const RUN_SPEED=RUN_CONFIG.speed,RUN_ANIMATION_RATE=RUN_SPEED/RUN_CONFIG.animationStrideSpeed,WORLD_BOUNDS=PLAZA_LAYOUT.bounds;
let moveStartedAt=null,movementHeldSeconds=0,runTransitionCount=0,lastRunReason='',wasRunning=false,cameraTween=null,targetYaw=0;
let frames=0,last=0,lastDiagnostics=0,sceneReadySignalled=false;
let mobileControls=null;
const touchMove={x:0,y:0,active:false};
let workFocus=null,currentWorkIndex=0,aboutRun=null,workOrbitTime=0,workOrbitDragging=false,workEntryCount=0;
let nearbyPage=null;
const entryZones={works:PLAZA_LAYOUT.works,about:PLAZA_LAYOUT.about};
const zoneEntry=createZoneEntryGate({zones:entryZones,expectedCount:TEAM.length});
const zoneArrival=createZoneArrivalFeedback(scene);
let zoneNoticeSignature='',zoneEntryCount=0,lastZoneEntry='';
let fpsStartedAt=null,fpsFrameCount=0,liveFPS=0;
const gl=renderer.getContext(),engineName=/WebGL 2/i.test(gl.getParameter(gl.VERSION))?'WEBGL 2':'WEBGL';
const workPose={position:new THREE.Vector3(),target:new THREE.Vector3(),yawDegrees:0,pitchDegrees:0,radius:0};
const workCameraOffset=new THREE.Vector3();
const aboutEffectVelocity=new THREE.Vector3();
function workAudiencePosition(focus){
  const outward=focus.position.clone().sub(focus.target);outward.y=0;outward.normalize();
  return focus.target.clone().addScaledVector(outward,(PLAZA_LAYOUT.works.audienceDistance-1.2)).setY(PLAZA_LAYOUT.spawn[1]);
}
function updateNearbyDestination(){
  let page='',distance=Infinity;
  if(state.page==='explore')for(const candidate of ['works','about']){const zone=PLAZA_LAYOUT[candidate],d=Math.hypot(characterRoot.position.x-zone.entrance[0],characterRoot.position.z-zone.entrance[2]);if(d<=zone.radius&&d<distance){page=candidate;distance=d;}}
  if(page===nearbyPage)return;
  nearbyPage=page;stage.dataset.nearbyPage=page;
  const zone=page?PLAZA_LAYOUT[page]:null;
  window.dispatchEvent(new CustomEvent('yours012:nearby',{detail:{page,label:zone?.label||'',caption:zone?.caption||''}}));
}
function updateZoneEntry(delta){
  const result=zoneEntry.update({delta,members:teamInfo.members,enabled:state.page==='explore'&&!state.overlay});
  Object.assign(stage.dataset,{zoneEntryPhase:result.phase,zonePendingPage:result.page,zoneInsideCount:String(result.inside),zoneTotalCount:String(result.total),zoneFeedbackProgress:result.progress.toFixed(3),zoneEntryCount:String(zoneEntryCount),zoneLastEnteredPage:lastZoneEntry,zoneMemberPositions:teamInfo.members.filter(member=>member.ready).map(member=>`${member.id}:${member.worldPosition[0].toFixed(2)},${member.worldPosition[2].toFixed(2)}`).join('|')});
  const signature=`${result.page}|${result.phase}|${result.inside}`;
  if(signature!==zoneNoticeSignature){zoneNoticeSignature=signature;window.dispatchEvent(new CustomEvent('yours012:zoneentry',{detail:{page:result.page,phase:result.phase,inside:result.inside,total:result.total}}));}
  for(const event of result.events){
    if(event.type==='feedback')zoneArrival.start(entryZones[event.page],teamInfo.members,!reduced.matches);
    else if(event.type==='cancel')zoneArrival.cancel();
    else if(event.type==='commit'){
      zoneEntryCount++;lastZoneEntry=event.page;
      stage.dataset.zoneEntryCount=String(zoneEntryCount);stage.dataset.zoneLastEnteredPage=event.page;
      // Finish the current Explore frame before changing the camera. The next
      // frame can then orient every formation slot for the destination camera.
      queueMicrotask(()=>{
        if(state.page==='explore'&&!state.overlay)window.dispatchEvent(new CustomEvent('yours012:navigate',{detail:{page:event.page,source:'zone-arrival'}}));
      });
    }
  }
  zoneArrival.update(delta);
}
function applyWorkViewingPose(focus,{placeAudience=false,resetOrbit=false}={}){
  workFocus={position:focus.position.clone(),target:focus.target.clone(),fov:focus.fov,portrait:focus.portrait};
  if(resetOrbit)workOrbitTime=0;
  if(placeAudience){characterRoot.position.copy(workAudiencePosition(focus));lastPosition.copy(characterRoot.position);velocity.set(0,0,0);frameDeltaPosition.set(0,0,0);const heading=focus.target.clone().sub(characterRoot.position);targetYaw=Math.atan2(heading.x,heading.z);characterRoot.rotation.y=targetYaw;}
  state.follow=false;cameraTween=null;workOrbitDragging=false;
  camera.fov=workFocus.fov||35;camera.updateProjectionMatrix();
  const offset=focus.position.clone().sub(focus.target),azimuth=Math.atan2(offset.x,offset.z),polar=Math.acos(offset.y/offset.length()),angle=THREE.MathUtils.degToRad(focus.portrait?2.5:3.5);
  controls.enablePan=false;controls.enableZoom=false;controls.enableDamping=false;controls.maxTargetRadius=Infinity;controls.minDistance=offset.length();controls.maxDistance=offset.length();controls.minAzimuthAngle=azimuth-angle;controls.maxAzimuthAngle=azimuth+angle;controls.minPolarAngle=polar-.014;controls.maxPolarAngle=polar+.014;
  sampleWorkCameraPose(workFocus,workOrbitTime,workPose);
  camera.position.copy(workPose.position);controls.target.copy(workPose.target);controls.update();
  // Consume any damping left by Explore before the first Works frame is drawn.
  camera.position.copy(workPose.position);controls.target.copy(workPose.target);controls.update();camera.lookAt(controls.target);
  stage.dataset.workEntryMode='direct-view';stage.dataset.workCameraTween='false';
}

function characterCamera(){
  setAboutMode(false);
  state.view='character';state.follow=true;state.page='explore';cameraTween=null;spatialPages.setActive('explore');
  const radians=THREE.MathUtils.degToRad;
  const verticalFov=Math.min(115,THREE.MathUtils.radToDeg(Math.max(radians(45),2*Math.atan(Math.tan(radians(72)/2)/camera.aspect))));
  const distance=18.5*Math.tan(radians(45)/2)/Math.tan(radians(verticalFov)/2);
  camera.fov=verticalFov;camera.updateProjectionMatrix();
  controls.target.copy(characterRoot.position).add(new THREE.Vector3(0,2.65,0));
  camera.position.copy(characterRoot.position).add(new THREE.Vector3(0,2.3,distance));
  controls.enablePan=false;controls.enableZoom=true;controls.enableDamping=true;controls.minAzimuthAngle=-Infinity;controls.maxAzimuthAngle=Infinity;controls.minDistance=distance*.68;controls.maxDistance=distance*1.8;controls.minPolarAngle=1.15;controls.maxPolarAngle=Math.PI/2+.1;controls.maxTargetRadius=Infinity;controls.update();
stage.dataset.cameraMode='character-follow';
}
// ABOUT uses a stationary run loop. The camera never follows an orbit, so the
// city and each member's screen position stay still while the profiles scroll.
function applyAboutViewingPose(){
  if(!aboutRun)return;
  const {width,height}=viewport.getBoundingClientRect();if(!width||!height)return;
  const space=$('#about-character-space'),rect=space?.getBoundingClientRect(),scrollTop=$('#about-content')?.scrollTop||0;
  const screenY=rect?.height?rect.top+scrollTop+rect.height*.48:height*.54;
  const availableHeight=rect?.height||height*.34;
  const fov=42,tan=Math.tan(THREE.MathUtils.degToRad(fov)/2);
  const distance=Math.max(10.4,7.7/(2*tan*camera.aspect),2.7*height/(2*tan*Math.max(160,availableHeight*.87)));
  camera.fov=fov;camera.clearViewOffset();camera.updateProjectionMatrix();
  controls.target.copy(aboutRun.origin).add(new THREE.Vector3(0,1.05,0));
  camera.position.copy(controls.target).add(new THREE.Vector3(0,1.35,distance));
  camera.setViewOffset(width,height,0,height*.5-screenY,width,height);
  camera.lookAt(controls.target);cameraTween=null;state.follow=false;controls.enabled=false;
  aboutRun.screenY=screenY/height;aboutRun.needsLayout=false;
  aboutRun.clipTop=rect?.height?(rect.top+scrollTop)/height:.3;aboutRun.clipBottom=rect?.height?(rect.bottom+scrollTop)/height:.75;aboutRun.castDepth=distance;
  stage.dataset.cameraMode='about-fixed-run';
}
function updateAboutScroll(){
  const editorial=$('#about-content'),space=$('#about-character-space');
  const fadeDistance=Math.max(150,(space?.offsetHeight||250)*.85);
  const opacity=1-THREE.MathUtils.clamp((editorial?.scrollTop||0)/fadeDistance,0,1);
  stage.style.setProperty('--about-scene-opacity',opacity.toFixed(3));
  stage.dataset.aboutSceneOpacity=opacity.toFixed(3);
  if(aboutRun)aboutRun.opacity=opacity;
}
$('#about-content')?.addEventListener('scroll',updateAboutScroll,{passive:true});
function setAboutMode(active){
  aboutAtmosphere.setActive(active);world.group.visible=!active;spatialPages.group.visible=!active;
  world.setAboutStage(active,characterRoot.position);
  team.setPresentationMode(active?'about':'default');
  team.setVisible(state.character);team.setAnimated(state.animate&&!reduced.matches);
  controls.enabled=!active;
  if(!active){camera.clearViewOffset();stage.style.removeProperty('--about-scene-opacity');}
  world.setPalette(state.palette);renderer.toneMappingExposure=active?1.2:1.25;team.setProps(state.props);
  stage.dataset.aboutAtmosphere=String(active);
}
function navigate(page,immediate=false){
  if(!['explore','works','about'].includes(page))return;
  const previousPage=state.page;
  if(page==='explore'&&previousPage!=='explore')zoneEntry.lockUntilExit(previousPage);
  zoneEntry.cancel(true);zoneArrival.cancel();
  if(immediate&&page==='works'&&previousPage==='works'){applyWorkViewingPose(spatialPages.focus(page));return;}
  aboutRun=null;
  clearInput();mobileControls?.setPage(page);team.resetMotion();spatialPages.setActive(page);
  if(page==='explore'){characterCamera();renderer.domElement.focus({preventScroll:true});}
  else if(page==='about'){
    characterRoot.position.fromArray(PLAZA_LAYOUT.about.entrance);lastPosition.copy(characterRoot.position);velocity.set(0,0,0);frameDeltaPosition.set(0,0,0);
    state.page=page;state.view=page;state.follow=false;spatialPages.setActive(page);setAboutMode(true);
    targetYaw=Math.PI*.36;characterRoot.rotation.y=targetYaw;
    aboutRun={origin:characterRoot.position.clone(),yaw:targetYaw,opacity:1,needsLayout:true,screenY:.54};
    updateAboutScroll();
  }
  else{
    setAboutMode(false);state.page=page;state.view=page;spatialPages.setActive(page);
    const focus=spatialPages.focus(page);
    if(focus){
      applyWorkViewingPose(focus,{placeAudience:true,resetOrbit:true});workEntryCount++;
      scene.updateMatrixWorld(true);
      const ray=new THREE.Raycaster(),point=new THREE.Vector3(),direction=new THREE.Vector3(),obstructions=[];
      for(const x of [-PLAZA_LAYOUT.works.width*.4,0,PLAZA_LAYOUT.works.width*.4])for(const y of [-PLAZA_LAYOUT.works.height*.4,0,PLAZA_LAYOUT.works.height*.4]){
        point.set(x,y,.31);focus.board.localToWorld(point);direction.copy(point).sub(focus.position);const distance=direction.length();ray.set(focus.position,direction.normalize());ray.near=.05;ray.far=distance-.12;
        const hit=ray.intersectObject(world.group,true).find(item=>{for(let node=item.object;node;node=node.parent)if(!node.visible)return false;return true;});if(hit)obstructions.push(hit.object.name||hit.object.type);
      }
      stage.dataset.spatialOccluders=String(obstructions.length);stage.dataset.spatialOccluderNames=Array.from(new Set(obstructions)).join('|');
    }

    window.dispatchEvent(new CustomEvent('yours012:requestwork'));
  }
  updateNearbyDestination();stage.dataset.spatialPage=page;window.dispatchEvent(new CustomEvent('yours012:pagechange',{detail:{page}}));
  if(page==='about')updateAboutScroll();
}
function updateUI(){
  world.setPalette(state.palette);world.setWetness(state.wetness);world.setArt(state.art);
  environmentOutlines.setEnabled(state.outline);team.setOutline(state.outline);team.setVisible(state.character);team.setProps(state.props);team.setAnimated(state.animate&&!reduced.matches);
  Object.assign(stage.dataset,{palette:state.palette,wetness:String(state.wetness),billboardArt:String(state.art),outline:String(state.outline),characterOutlineWidth:'3',environmentOutlineWidth:'2',characterVisible:String(state.character),reflection:'real-planar-render-target',teamFormation:'kim-left-back|jin-left-front|ji-right-front|sim-right-back',teamSize:String(TEAM.length),plazaSpawn:PLAZA_LAYOUT.spawn.join(','),plazaBounds:[WORLD_BOUNDS.minX,WORLD_BOUNDS.maxX,WORLD_BOUNDS.minZ,WORLD_BOUNDS.maxZ].join(','),worksWorldPosition:PLAZA_LAYOUT.works.screen.join(','),aboutWorldPosition:PLAZA_LAYOUT.about.screen.join(',')});
}
function resumeAnimation(){if(!state.animate){state.animate=true;team.setAnimated(!reduced.matches);}}
function clearInput(){keys.clear();state.target=null;moveStartedAt=null;movementHeldSeconds=0;mobileControls?.reset('clear-input');}
function hasDirection(){return touchMove.active||directionKeys.some(key=>keys.has(key));}
function playJump(){if(team.jump())resumeAnimation();}
mobileControls=createMobileControls({stage,force:query.get('touch')==='1',onAvailability(available){renderer.domElement.setAttribute('aria-label',available?'네 명의 캐릭터가 함께 달리는 야간 도시. 왼쪽 조이스틱으로 이동, 오른쪽 버튼으로 점프. 조작부 바깥을 드래그해 둘러보세요.':'네 명의 캐릭터가 함께 달리는 야간 도시. WASD 이동 즉시 달리기, SPACE 점프.');},onMove(input){
  touchMove.x=input.x;touchMove.y=input.y;touchMove.active=input.active;
  if(input.active){state.target=null;if(moveStartedAt===null)moveStartedAt=performance.now();resumeAnimation();}
  else if(!hasDirection()){moveStartedAt=null;movementHeldSeconds=0;}
},onJump:playJump});

controls.addEventListener('start',()=>{cameraTween=null;if(state.page==='works')workOrbitDragging=true;});
controls.addEventListener('end',()=>{if(state.page==='works')workOrbitDragging=false;});
const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2(),ground=new THREE.Plane(new THREE.Vector3(0,1,0),-.032),hit=new THREE.Vector3();
renderer.domElement.addEventListener('dblclick',event=>{if(state.overlay||state.page!=='explore')return;const rect=renderer.domElement.getBoundingClientRect();pointer.set((event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1);raycaster.setFromCamera(pointer,camera);if(raycaster.ray.intersectPlane(ground,hit)){state.target=new THREE.Vector3(THREE.MathUtils.clamp(hit.x,WORLD_BOUNDS.minX,WORLD_BOUNDS.maxX),PLAZA_LAYOUT.spawn[1],THREE.MathUtils.clamp(hit.z,WORLD_BOUNDS.minZ,WORLD_BOUNDS.maxZ));resumeAnimation();}});
window.addEventListener('keydown',event=>{
  if(event.defaultPrevented||event.isComposing||event.keyCode===229||event.ctrlKey||event.altKey||event.metaKey||state.overlay||state.page!=='explore'||document.querySelector('dialog[open]')||/INPUT|SELECT|TEXTAREA/.test(event.target?.tagName||'')||event.target?.isContentEditable)return;
  if(event.code==='Space'&&event.target.tagName!=='BUTTON'){event.preventDefault();if(!event.repeat)playJump();return;}
  if(directionKeys.includes(event.code)||/^Shift/.test(event.code)){const held=hasDirection();event.preventDefault();keys.add(event.code);if(directionKeys.includes(event.code)){renderer.domElement.focus({preventScroll:true});state.target=null;if(!held)moveStartedAt=performance.now();}resumeAnimation();}
});
window.addEventListener('keyup',event=>{keys.delete(event.code);if(!hasDirection()){moveStartedAt=null;movementHeldSeconds=0;}});
window.addEventListener('blur',clearInput);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){fpsStartedAt=null;fpsFrameCount=0;}});
window.addEventListener('yours012:overlay',event=>{state.overlay=!!event.detail?.open;if(state.overlay){zoneEntry.cancel(true);zoneArrival.cancel();}clearInput();mobileControls?.setEnabled(!state.overlay);controls.enabled=!state.overlay&&state.page!=='about';});
window.addEventListener('yours012:navigate',event=>navigate(event.detail?.page));
window.addEventListener('yours012:workchange',event=>{const {index,item}=event.detail||{};if(!item||!Number.isInteger(index))return;currentWorkIndex=index;spatialPages.setWork(index,item);});
reduced.addEventListener('change',event=>{if(event.matches){state.animate=false;team.setAnimated(false);clearInput();}});
const resize=new ResizeObserver(()=>{
  const {width,height}=viewport.getBoundingClientRect();if(!width||!height)return;
  mobileControls?.reset('viewport-resize');
  renderer.setSize(width,height,false);composer.setSize(width,height);spatialPages.resize(width,height);camera.aspect=width/height;
  if(state.page==='about'&&aboutRun){aboutRun.needsLayout=true;}
  else if(state.follow){
    const page=state.page,view=state.view;characterCamera();
    if(page!=='explore'){state.page=page;state.view=view;spatialPages.setActive(page);setAboutMode(page==='about');}
  }else if(state.page!=='explore')navigate(state.page,true);else camera.updateProjectionMatrix();
});resize.observe(viewport);
characterCamera();updateUI();team.load();

renderer.setAnimationLoop(time=>{
  const delta=last?Math.min((time-last)/1000,.08):0;last=time;if(document.hidden)return;
  if(state.page==='about'&&aboutRun?.needsLayout)applyAboutViewingPose();
  const xInput=THREE.MathUtils.clamp(Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'))+touchMove.x,-1,1);
  const zInput=THREE.MathUtils.clamp(Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'))+touchMove.y,-1,1);
  let moving=state.page==='explore'&&!state.overlay&&(!!state.target||xInput!==0||zInput!==0);
  movementHeldSeconds=hasDirection()&&moveStartedAt!==null?(time-moveStartedAt)/1000:0;
  const speed=RUN_SPEED;
  lastPosition.copy(characterRoot.position);
  if(state.animate){
    state.clock+=delta;
    if(state.page==='explore'&&state.target&&!state.overlay){move.copy(state.target).sub(characterRoot.position);move.y=0;const distance=move.length();if(distance<.04)state.target=null;else{move.multiplyScalar(1/distance);characterRoot.position.addScaledVector(move,Math.min(speed*delta,distance));targetYaw=Math.atan2(move.x,move.z);}}
    if(state.page==='explore'&&(xInput||zInput)&&!state.overlay){forward.copy(controls.target).sub(camera.position);forward.y=0;forward.normalize();right.crossVectors(forward,new THREE.Vector3(0,1,0));move.copy(right).multiplyScalar(xInput).addScaledVector(forward,zInput).normalize();characterRoot.position.addScaledVector(move,speed*delta);characterRoot.position.x=THREE.MathUtils.clamp(characterRoot.position.x,WORLD_BOUNDS.minX,WORLD_BOUNDS.maxX);characterRoot.position.z=THREE.MathUtils.clamp(characterRoot.position.z,WORLD_BOUNDS.minZ,WORLD_BOUNDS.maxZ);targetYaw=Math.atan2(move.x,move.z);}
    if(state.page==='about'&&aboutRun&&!reduced.matches){
      characterRoot.position.copy(aboutRun.origin);targetYaw=aboutRun.yaw;
      moving=!state.overlay&&aboutRun.opacity>.02;
    }
  }
  const yawDifference=THREE.MathUtils.euclideanModulo(targetYaw-characterRoot.rotation.y+Math.PI,Math.PI*2)-Math.PI;characterRoot.rotation.y+=yawDifference*(1-Math.exp(-delta*14));
  frameDeltaPosition.copy(characterRoot.position).sub(lastPosition);velocity.copy(frameDeltaPosition).multiplyScalar(delta>0?1/delta:0);
  if(state.follow){camera.position.add(frameDeltaPosition);controls.target.add(frameDeltaPosition);if(cameraTween){for(const key of ['from','targetFrom','to','target'])cameraTween[key].add(frameDeltaPosition);}}
  if(cameraTween){const a=Math.min(1,(time-cameraTween.started)/(cameraTween.duration||950)),t=a*a*(3-2*a);camera.position.lerpVectors(cameraTween.from,cameraTween.to,t);controls.target.lerpVectors(cameraTween.targetFrom,cameraTween.target,t);if(a===1)cameraTween=null;}
  else if(state.page==='works'&&workFocus){
    if(state.animate&&!reduced.matches)workOrbitTime+=delta;
    if(!workOrbitDragging){sampleWorkCameraPose(workFocus,workOrbitTime,workPose);const blend=1-Math.exp(-delta*4);camera.position.lerp(workPose.position,blend);controls.target.lerp(workPose.target,blend);workCameraOffset.copy(camera.position).sub(controls.target).setLength(workPose.radius);camera.position.copy(controls.target).add(workCameraOffset);}
  }
  if(state.page==='about'||(state.page==='works'&&!workOrbitDragging))camera.lookAt(controls.target);else controls.update();
  const aboutVisible=state.page!=='about'||(aboutRun?.opacity??1)>.02;
  // Profile reading fully covers the stage. Stop its reflection pass too,
  // rather than spending a second scene render behind a transparent canvas.
  world.floor.visible=aboutVisible;
  world.aboutCity.visible=state.page==='about'&&aboutVisible;
  aboutAtmosphere.setActive(state.page==='about'&&aboutVisible);
  aboutEffectVelocity.set(Math.sin(targetYaw),0,Math.cos(targetYaw)).multiplyScalar(RUN_SPEED);
  teamInfo=team.update({delta,time:time/1000,moving:state.animate&&moving,running:moving,enabled:state.animate&&aboutVisible,idleEnabled:!reduced.matches,playbackRate:moving?(state.page==='about'?1:RUN_ANIMATION_RATE):1,camera,renderer,effectVelocity:state.page==='about'&&moving?aboutEffectVelocity:null});
  updateNearbyDestination();
  updateZoneEntry(delta);
  const actualRun=teamInfo.activeMotion==='Run'&&teamInfo.loaded>0;
  if(actualRun&&!wasRunning){lastRunReason='movement';runTransitionCount++;stage.dataset.runTransitionCount=String(runTransitionCount);stage.dataset.lastRunReason=lastRunReason;}wasRunning=actualRun;
  world.update(state.clock,{motion:state.animate&&!reduced.matches});spatialPages.update(state.clock,camera);environmentOutlines.update(camera,renderer);aboutAtmosphere.update({time:state.clock,delta,camera,motion:state.animate&&!reduced.matches,clipTop:aboutRun?.clipTop,clipBottom:aboutRun?.clipBottom,castDepth:aboutRun?.castDepth,members:state.character?teamInfo.members:[]});composer.render();frames++;
  if(fpsStartedAt===null){fpsStartedAt=time;fpsFrameCount=0;}else fpsFrameCount++;
  if(time-fpsStartedAt>=500){liveFPS=fpsFrameCount*1000/(time-fpsStartedAt);fpsStartedAt=time;fpsFrameCount=0;}
  if(!sceneReadySignalled&&frames>=2&&teamInfo.loaded===TEAM.length){sceneReadySignalled=true;stage.dataset.ready='true';markSceneReady();}
  if(time-lastDiagnostics>150){
    Object.assign(stage.dataset,{runSpeed:String(RUN_SPEED),runPlaybackRate:String(moving&&!teamInfo.jumping?(state.page==='about'?1:RUN_ANIMATION_RATE):1)});
    const center=characterRoot.position.clone().add(new THREE.Vector3(0,1.05,0)).project(camera);
    Object.assign(stage.dataset,{frames:String(frames),reflectionPasses:String(state.reflectionPasses),sceneTime:state.clock.toFixed(2),cameraMode:state.page==='about'?'about-fixed-run':state.follow?'character-follow':'city-inspection',view:state.view,characterReady:String(teamInfo.loaded===TEAM.length),teamLoaded:String(teamInfo.loaded),teamMembers:teamInfo.members.filter(r=>r.ready).map(r=>r.id).join('|'),characterScreenX:((center.x+1)*.5).toFixed(3),characterScreenY:((1-center.y)*.5).toFixed(3),characterWorldX:characterRoot.position.x.toFixed(3),characterWorldZ:characterRoot.position.z.toFixed(3),characterWorldYaw:characterRoot.rotation.y.toFixed(3),moving:String(moving),movementHeldSeconds:movementHeldSeconds.toFixed(3),autoRunTransitionCount:'0',runTransitionCount:String(runTransitionCount),lastRunReason,motion:teamInfo.activeMotion,jumping:String(teamInfo.jumping),worldSpeed:velocity.length().toFixed(3),activeNeonParticles:String(teamInfo.activeNeonParticles),activeNeonLines:String(teamInfo.activeNeonLines),memberNeonParticles:teamInfo.members.filter(r=>r.ready).map(r=>`${r.id}:${r.activeParticles}`).join('|'),idleGestureWeight:teamInfo.idleGestureWeight.toFixed(3),idleGestureActive:String(teamInfo.idleGestureActive),blinkSupported:String(teamInfo.members.some(r=>r.blink)),blinkAmounts:teamInfo.members.filter(r=>r.ready).map(r=>`${r.id}:${r.blinkAmount.toFixed(3)}`).join('|'),props:String(state.props),verticalFov:camera.fov.toFixed(2),horizontalFov:THREE.MathUtils.radToDeg(2*Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov)/2)*camera.aspect)).toFixed(2)});
    lastDiagnostics=time;
    const workInfo=spatialPages.getWorkInfo();Object.assign(stage.dataset,{workIndex:String(workInfo.index),workKind:workInfo.kind||'',workURL:workInfo.url||'',workFrameLoaded:String(workInfo.ready),workMediaLoading:String(workInfo.loading),workNoiseActive:String(workInfo.noiseActive),workReadiness:workInfo.readiness||'',workMediaError:workInfo.error||'',workTransition:workInfo.transition.toFixed(3),workReflection:workInfo.reflection,workBoardVisible:String(workInfo.inWorldVisible),workBoardDistance:workInfo.distance.toFixed(2),workTravelActive:'false',workTravelWaypoint:'-1',workCameraMotion:state.page==='works'?'shallow-orbit':'off',workCameraTween:String(state.page==='works'&&!!cameraTween),workOrbitSeconds:workOrbitTime.toFixed(3),workOrbitYawDegrees:workPose.yawDegrees.toFixed(3),workOrbitPitchDegrees:workPose.pitchDegrees.toFixed(3),workOrbitRadius:workPose.radius.toFixed(3),workOrbitDragging:String(workOrbitDragging),workEntryCount:String(workEntryCount),aboutRunActive:String(state.page==='about'&&!!aboutRun),aboutTrailsActive:String(state.page==='about'&&aboutAtmosphere.getInfo().active),aboutRunPath:'stationary-one-way',aboutRibbonCount:String(aboutAtmosphere.getInfo().ribbons),aboutRibbonHeadX:aboutAtmosphere.getInfo().sampleHeadX.toFixed(3),aboutRibbonSpeed:aboutAtmosphere.getInfo().sampleSpeedNdcPerSecond.toFixed(3),aboutRibbonDirection:'left-to-right',aboutFootEffects:'shared-movement-emitter',sceneSameWorld:'true',renderEngine:engineName,renderFPS:liveFPS.toFixed(1)});
    stage.dataset.renderFrameMs=liveFPS?(1000/liveFPS).toFixed(2):'';
    const stats=$('#runtime-stats');if(stats){for(const [selector,value]of [['[data-stat-engine]',engineName],['[data-stat-fps]',`FPS ${liveFPS?Math.round(liveFPS):'—'}`],['[data-stat-frame]',`FRAME ${liveFPS?(1000/liveFPS).toFixed(1):'—'}ms`],['[data-stat-members]',`TEAM ${teamInfo.loaded}/${TEAM.length}`]]){const item=stats.querySelector(selector);if(item)item.textContent=value;}}
  }
});
window.sceneLab=Object.freeze({getState:()=>({...state,target:state.target?.toArray()||null,movementHeldSeconds,runTransitionCount,lastRunReason,team:team.getInfo()})});
