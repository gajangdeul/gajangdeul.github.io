import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { attachBlink } from '/shared/blink.js';
import { attachWorkProp } from '/shared/props.js';
import { createCharacterOutlines } from '/shared/outlines.js';
import { createIdleGesture } from './idle-gesture.js';
import { createMovementEffects } from './movement-effects.js';
import { SIM_V8_PROP_POSE } from './sim-jaeyoon-v8-pose.js';

export const TEAM = [
  { id: 'jin-kwangyong', name: '진광용', height: 1.08, offset: [-.82, 0, .65], phase: 0 },
  { id: 'ji-jungyeop', name: '지중엽', height: .97, offset: [.82, 0, .65], phase: .43 },
  { id: 'sim-jaeyoon', name: '심재윤', height: 1, offset: [2.45, 0, -.95], phase: .19, assetVersion: 'sim-v8', blinkProfile: 'sim-jaeyoon-v8', propPose: SIM_V8_PROP_POSE },
  { id: 'kim-sungjin', name: '김성진', height: 1.15, offset: [-2.45, 0, -.95], phase: .67, idleDelay: 6.6 },
];

// ABOUT reads left-to-right like its team profiles. Keep this separate from
// the default camera-aware V formation used by Explore and Works.
const ABOUT_SCREEN_X = Object.freeze({
  'ji-jungyeop': -2.7,
  'jin-kwangyong': -.9,
  'kim-sungjin': .9,
  'sim-jaeyoon': 2.7,
});

// Jump is authored in the GLB animation, rather than a separate physics body.
// Increase airborne lift and compress its timing without deepening the crouch.
export const JUMP_CONFIG=Object.freeze({heightScale:1.8,playbackRate:1.2});
// Lift only the actors' existing diffuse colors; city lights and exposure stay fixed.
export const CHARACTER_RENDER_CONFIG=Object.freeze({diffuseGain:1.22});
function tuneJumpClip(source){
  const clip=source.clone();
  for(const track of clip.tracks){
    if(!/(?:^|[./])Hips\.position$/i.test(track.name)||track.getValueSize()!==3)continue;
    const restY=track.values[1];
    for(let index=1;index<track.values.length;index+=3){
      const lift=track.values[index]-restY;
      if(lift>0)track.values[index]=restY+lift*JUMP_CONFIG.heightScale;
    }
  }
  return clip;
}

/** Independent actors in one input/camera formation; source assets stay intact. */
export function createTeamFormation(parent, { gradient, effectScene = parent.parent || parent, onChange = () => {} } = {}) {
  const runtimes = new Map();
  const slots = new Map();
  let propsEnabled = true, visible = true, outlineEnabled = true, animated = true;
  let presentationMode = 'default';
  let jumping = false, moving = false, running = false, disposed = false;
  const info = { loaded: 0, failed: [], jumping: false, members: [], idleGestureWeight: 0, idleGestureActive: false, activeMotion: 'Stand', activeNeonParticles: 0, activeNeonLines: 0 };
  const cameraForward=new THREE.Vector3(),cameraBack=new THREE.Vector3(),cameraRight=new THREE.Vector3(),worldUp=new THREE.Vector3(0,1,0),offset=new THREE.Vector3(),inverseParent=new THREE.Quaternion();
  for (const spec of TEAM) {
    const slot = new THREE.Group();slot.name=`V formation / ${spec.name}`;slot.position.fromArray(spec.offset);parent.add(slot);slots.set(spec.id,slot);
  }
  function notify(){getInfo();onChange(info);}
  function materialResources(gltf){const geometries=new Set(),materials=new Set(),textures=new Set(),skeletons=new Set();gltf.scene.traverse(node=>{if(!node.isMesh)return;geometries.add(node.geometry);if(node.skeleton)skeletons.add(node.skeleton);(Array.isArray(node.material)?node.material:[node.material]).forEach(mat=>{materials.add(mat);Object.values(mat).forEach(value=>{if(value?.isTexture)textures.add(value);});});});return{geometries,materials,textures,skeletons};}
  function discard(gltf){const r=materialResources(gltf);r.geometries.forEach(g=>g.dispose());r.materials.forEach(m=>m.dispose());r.textures.forEach(t=>t.dispose());r.skeletons.forEach(s=>s.dispose());}
  function release(record){
    record.mixer.stopAllAction();record.mixer.uncacheRoot(record.gltf.scene);record.idle?.dispose();record.outlines.dispose();record.carry.dispose();record.blink?.dispose();record.effects.dispose();
    const remaining=materialResources(record.gltf);remaining.geometries.forEach(g=>g.dispose());remaining.skeletons.forEach(s=>s.dispose());
    record.originalMaterials.forEach(m=>m.dispose());record.textures.forEach(t=>t.dispose());record.toons.forEach(m=>m.dispose());slots.get(record.spec.id).clear();
  }
  function restoreAnimatedArms(record){
    const action=record.active;if(!action)return;
    const tracks=record.armTracks.get(action.getClip());
    for(const {bone,interpolant}of tracks||[])bone.quaternion.fromArray(interpolant.evaluate(action.time)).normalize();
    record.gltf.scene.updateWorldMatrix(true,true);
  }
  function setPropGate(record,enabled){
    const desired=!!enabled,previous=!!record.carry.enabled;
    if(previous===desired)return;
    record.carry.setEnabled(desired);
    // Disabling carry restores bind rotations. Constant animation tracks may be
    // cached by AnimationMixer, so explicitly resample the active arm channels.
    if(previous&&!desired)restoreAnimatedArms(record);
  }
  function play(record,name,oneShot=false){
    const next=record.actions[name]||record.actions.Stand||record.actions.Walk;
    if(!next||(!oneShot&&next===record.active))return;
    const previous=record.active;
    next.reset().setLoop(oneShot?THREE.LoopOnce:THREE.LoopRepeat,oneShot?1:Infinity).play();next.clampWhenFinished=oneShot;
    next.time=oneShot?0:record.spec.phase*next.getClip().duration;
    if(previous&&previous!==next)next.crossFadeFrom(previous,oneShot ? .08 : .14,false);
    record.active=next;record.motion=name;
  }
  async function load(spec){
    const existing=runtimes.get(spec.id);if(existing?.ready||existing?.loading)return;
    const pending={spec,loading:true,ready:false,error:null};runtimes.set(spec.id,pending);notify();
    try{
      const modelURL=`/assets/${spec.id}.glb${spec.assetVersion?`?v=${encodeURIComponent(spec.assetVersion)}`:''}`;
      const gltf=await new GLTFLoader().loadAsync(modelURL);
      if(disposed){discard(gltf);return;}
      const slot=slots.get(spec.id),orientation=new THREE.Group();orientation.rotation.y=-Math.PI/2;orientation.add(gltf.scene);
      const box=new THREE.Box3().setFromObject(orientation),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
      if(!Number.isFinite(size.y)||size.y<=0)throw new Error('Model has no finite display height');
      const placement=new THREE.Group();placement.scale.setScalar(2.1*spec.height/size.y);placement.position.set(-center.x*placement.scale.x,-box.min.y*placement.scale.y,-center.z*placement.scale.z);placement.add(orientation);slot.add(placement);
      const blink=attachBlink(gltf.scene,spec.blinkProfile||`${spec.id}-v6`);blink?.setEnabled(animated);
      const carry=attachWorkProp(gltf.scene,spec.id,propsEnabled,spec.propPose?{pose:spec.propPose}:{});
      const propObjects=new Set();carry.group?.traverse(node=>propObjects.add(node));
      const originalMaterials=new Set(),textures=new Set(),toons=new Set(),cache=new Map();
      gltf.scene.traverse(node=>{
        if(!node.isMesh)return;
        const originals=Array.isArray(node.material)?node.material:[node.material];
        const output=originals.map(source=>{
          if(!propObjects.has(node)){originalMaterials.add(source);Object.values(source).forEach(value=>{if(value?.isTexture)textures.add(value);});}
          if(cache.has(source))return cache.get(source);
          const toon=new THREE.MeshToonMaterial({color:source.color?.clone()||new THREE.Color(0xffffff),map:source.map||null,gradientMap:gradient,side:source.side,vertexColors:source.vertexColors||false,emissive:source.emissive?.clone()||new THREE.Color(0x080b16),emissiveIntensity:source.emissiveIntensity??.25,transparent:source.transparent||false,opacity:source.opacity??1,alphaTest:source.alphaTest||0});
          if(!propObjects.has(node))toon.color.multiplyScalar(CHARACTER_RENDER_CONFIG.diffuseGain);
          cache.set(source,toon);toons.add(toon);return toon;
        });
        node.material=Array.isArray(node.material)?output:output[0];node.castShadow=node.receiveShadow=true;node.frustumCulled=false;
      });
      const outlines=createCharacterOutlines(gltf.scene,{width:3,enabled:outlineEnabled});
      const mixer=new THREE.AnimationMixer(gltf.scene),actions={};
      for(const name of ['Stand','Walk','Run','Jump']){const clip=gltf.animations.find(c=>c.name.toLowerCase()===name.toLowerCase())||gltf.animations.find(c=>c.name.toLowerCase().includes(name.toLowerCase()));if(clip)actions[name]=mixer.clipAction(name==='Jump'?tuneJumpClip(clip):clip);}
      const bones=new Map();gltf.scene.traverse(node=>{if(node.isBone)bones.set(node.name,node);});
      const armTracks=new Map(Object.values(actions).map(action=>action.getClip()).map(clip=>[clip,clip.tracks.filter(track=>/\.(?:quaternion)$/.test(track.name)&&/(?:left|right)(?:shoulder|arm|forearm|hand)$/i.test(track.name.split('.')[0])).map(track=>({bone:bones.get(track.name.split('.')[0]),interpolant:track.createInterpolant()})).filter(item=>item.bone)]));
      const record={spec,gltf,blink,carry,outlines,mixer,actions,armTracks,placement,placementBaseY:placement.position.y,active:null,motion:'Stand',jumpDone:false,idle:null,idleState:{active:false,weight:0,hop:0,lean:0},originalMaterials,textures,toons,ready:true,loading:false,error:null,effects:createMovementEffects(effectScene,{particles:64,lines:16}),effectPosition:new THREE.Vector3(),previousEffectPosition:new THREE.Vector3(),effectVelocity:new THREE.Vector3(),hasEffectPosition:false,effectInfo:{activeParticles:0,activeLines:0}};
      record.idle=createIdleGesture(gltf.scene,{modelId:spec.id,standClip:actions.Stand?.getClip(),phaseOffset:spec.phase*Math.PI*2,initialDelay:spec.idleDelay,onStart(){setPropGate(record,propsEnabled);mixer.update(0);},onEnd(){setPropGate(record,propsEnabled);}});
      mixer.addEventListener('finished',event=>{if(event.action===actions.Jump)record.jumpDone=true;});
      play(record,'Stand');mixer.update(0);carry.update();runtimes.set(spec.id,record);notify();
    }catch(error){pending.loading=false;pending.error=error.message;console.warn(`${spec.name} could not load`,error);notify();}
  }
  function setLocomotion(isMoving,isRunning){moving=!!isMoving;running=!!isRunning;if(!jumping)for(const record of runtimes.values())if(record.ready)play(record,moving?(running?'Run':'Walk'):'Stand');}
  function jump(){
    const ready=Array.from(runtimes.values()).filter(r=>r.ready&&r.actions.Jump);
    if(jumping||!ready.length)return false;
    jumping=true;for(const record of ready){record.jumpDone=false;play(record,'Jump',true);}info.jumping=true;return true;
  }
  function update({delta,time,moving:isMoving,running:isRunning,enabled=true,idleEnabled=true,playbackRate=1,camera,renderer,effectVelocity=null}){
    // Keep all four silhouettes separate on screen even when heading diagonally.
    // Bodies inherit parent yaw; slot positions counter-rotate into camera space.
    if(camera){camera.getWorldDirection(cameraForward);cameraForward.y=0;cameraForward.normalize();cameraBack.copy(cameraForward).negate();cameraRight.crossVectors(cameraForward,worldUp);parent.getWorldQuaternion(inverseParent).invert();
      for(const spec of TEAM){
        const x=presentationMode==='about'?ABOUT_SCREEN_X[spec.id]:spec.offset[0];
        const depth=presentationMode==='about'?0:spec.offset[2];
        offset.copy(cameraRight).multiplyScalar(x).addScaledVector(cameraBack,depth).applyQuaternion(inverseParent);
        slots.get(spec.id).position.copy(offset);
      }parent.updateWorldMatrix(true,true);
    }
    animated=!!enabled;setLocomotion(isMoving,isRunning);
    for(const record of runtimes.values())if(record.ready&&enabled)record.mixer.update(delta*(jumping?JUMP_CONFIG.playbackRate:playbackRate));
    const ready=Array.from(runtimes.values()).filter(r=>r.ready&&r.actions.Jump);
    if(jumping&&ready.length&&ready.every(r=>r.jumpDone)){
      jumping=false;for(const record of ready){record.actions.Jump.stop();record.active=null;play(record,moving?(running?'Run':'Walk'):'Stand');record.mixer.update(0);}
    }
    for(const record of runtimes.values())if(record.ready){
      record.idleState=record.idle.update({delta,time,moving,jumping,enabled:enabled&&idleEnabled});
      record.placement.position.y=record.placementBaseY+(record.idleState.hop||0)*record.placement.scale.y;
      record.placement.rotation.z=record.idleState.lean||0;
      if(record.idleState.blink)record.blink?.blink();
      record.carry.update();
      record.blink?.update(time);record.outlines.update(camera,renderer);
      slots.get(record.spec.id).getWorldPosition(record.effectPosition);
      // A stationary ABOUT Run uses the same foot emitter with a virtual
      // heading. Explore still derives velocity from actual world movement.
      if(effectVelocity&&moving)record.effectVelocity.copy(effectVelocity);
      else if(record.hasEffectPosition&&delta>0&&moving)record.effectVelocity.copy(record.effectPosition).sub(record.previousEffectPosition).multiplyScalar(1/delta);else record.effectVelocity.set(0,0,0);
      record.previousEffectPosition.copy(record.effectPosition);record.hasEffectPosition=true;
      record.effectInfo=record.effects.update({delta,time,position:record.effectPosition,velocity:record.effectVelocity,running,jumping,enabled:enabled&&visible,camera});
    }
    return getInfo();
  }
  function getInfo(){
    info.presentationMode=presentationMode;
    info.loaded=0;info.failed=[];info.members=[];info.idleGestureWeight=0;info.idleGestureActive=false;info.jumping=jumping;info.activeMotion=jumping?'Jump':moving?(running?'Run':'Walk'):'Stand';info.activeNeonParticles=info.activeNeonLines=0;
    for(const spec of TEAM){const r=runtimes.get(spec.id);if(r?.ready){info.loaded++;info.idleGestureWeight=Math.max(info.idleGestureWeight,r.idleState.weight);info.idleGestureActive ||= r.idleState.active;info.activeNeonParticles+=r.effectInfo.activeParticles;info.activeNeonLines+=r.effectInfo.activeLines;info.members.push({id:spec.id,ready:true,motion:r.motion,phase:spec.phase,clipTime:r.active?.time||0,clipDuration:r.active?.getClip().duration||0,blink:!!r.blink,blinkAmount:r.blink?.getAmount()||0,props:!!r.carry.enabled,idleWeight:r.idleState.weight,idleActive:r.idleState.active,idleGesture:r.idleState.gesture,idleHop:r.idleState.hop||0,activeParticles:r.effectInfo.activeParticles,worldPosition:r.effectPosition.toArray()});}else{if(r?.error)info.failed.push(spec.id);info.members.push({id:spec.id,ready:false,error:r?.error||null});}}
    return info;
  }
  return {
    runtimes,load(){return Promise.allSettled(TEAM.map(load));},retry(){return Promise.allSettled(TEAM.filter(spec=>!runtimes.get(spec.id)?.ready).map(load));},jump,update,getInfo,
    setPresentationMode(value){presentationMode=value==='about'?'about':'default';return presentationMode;},
    resetMotion(){jumping=moving=running=false;for(const r of runtimes.values())if(r.ready){r.mixer.stopAllAction();r.active=null;r.jumpDone=false;play(r,'Stand');r.mixer.update(0);}},
    setVisible(value){visible=!!value;for(const slot of slots.values())slot.visible=visible;},
    setProps(value){propsEnabled=!!value;for(const r of runtimes.values())if(r.ready)setPropGate(r,propsEnabled);},
    setOutline(value){outlineEnabled=!!value;for(const r of runtimes.values())if(r.ready)r.outlines.setEnabled(outlineEnabled);},
    setAnimated(value){animated=!!value;for(const r of runtimes.values())if(r.ready)r.blink?.setEnabled(animated);},
    dispose(){disposed=true;for(const r of runtimes.values())if(r.ready)release(r);for(const slot of slots.values())slot.removeFromParent();runtimes.clear();},
  };
}
