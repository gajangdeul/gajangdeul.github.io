import * as THREE from 'three';

const clamp = THREE.MathUtils.clamp;
const smooth = (v) => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
const radians = THREE.MathUtils.degToRad;
const normalizeName = (name) => name.replace(/^(?:mixamorig[:_]?|custom[:_]?)/i, '').replace(/[ _:-]/g, '').toLowerCase();
function hash(text) { let value = 2166136261; for (let i = 0; i < text.length; i++) value = Math.imul(value ^ text.charCodeAt(i), 16777619); return value >>> 0; }

const PERSONALITIES = {
  'sim-jaeyoon': { gesture:'shoulder-keyboard-wave', rise:.38, hold:.7, recover:.68, interval:[8.5,12.5], waveHz:9, waveDegrees:8 },
  'ji-jungyeop': { gesture:'backpack-groove', rise:.46, hold:.9, recover:.72, interval:[10,14], waveHz:7, waveDegrees:12 },
  'jin-kwangyong': { gesture:'winged-hop-cheer', rise:.4, hold:.44, recover:.9, interval:[9,13], waveHz:8, waveDegrees:4 },
  'kim-sungjin': { gesture:'phone-hello', rise:.46, hold:.72, recover:.75, interval:[11,15], waveHz:11, waveDegrees:13 },
};

/**
 * Individual idle gestures for the calibrated team rigs; call AFTER mixer.update().
 * It preserves the native finger morph and all Head/Neck rotations. Arms use
 * an outward raised V beside the large head. A .15-second, .008-unit Hips dip
 * bends the actual leg chains while both ankles remain at Stand anchors, then
 * eases back up. Tiny independent Chest translation adds breathing.
 *
 * createIdleGesture(gltf.scene, {
 *   modelId, standClip, initialDelay: 3, interval: [8, 10],
 *   onStart: keepUserPropState,
 *   onEnd: keepUserPropState,
 * })
 *
 * update({delta,time,moving,jumping,enabled}) returns a REUSED object:
 * {supported,legSupported,active,weight,phase,blink,breath,dip,nextAt}. Call blinkController.blink()
 * only on the frame with blink=true. Keep all props visible and call carry.update()
 * AFTER this idle overlay so the held arm stays attached while free arms gesture.
 * Apply hop/lean to the actor placement, and gate idleEnabled separately from
 * user-driven locomotion when reduced motion is requested.
 */
export function createIdleGesture(root, options = {}) {
  const modelId = options.modelId || root.name || 'character';
  const personality=PERSONALITIES[modelId]||PERSONALITIES['jin-kwangyong'];
  let seed = hash(modelId) || 1;
  const random = options.random || (() => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; });
  const memberIndex = /ji-jungyeop/.test(modelId) ? 1 : /jin-kwangyong/.test(modelId) ? 2 : 0;
  const initialDelay = Math.max(0, options.initialDelay ?? options.firstDelay ?? (3 + memberIndex * 1.2));
  const interval = options.interval || personality.interval;
  const preparation = .18, rise = personality.rise, hold = personality.hold, recover = personality.recover, duration = preparation + rise + hold + recover;
  const preparationDip = clamp(options.dip ?? .008, .002, .012);
  const cancelDuration = Math.max(.04, options.cancelDuration ?? .12);
  const breathPeriod = options.breathPeriod ?? (3.5 + random() * .9);
  const breathPhase = options.phaseOffset ?? random() * Math.PI * 2;
  const breathAmplitude = options.breathAmplitude ?? (.0028 + random() * .0006);
  const boneMap = new Map();
  root.traverse((node) => { if (node.isBone) boneMap.set(normalizeName(node.name), node); });
  const records = [];
  const axisX = new THREE.Vector3(1, 0, 0), axisY = new THREE.Vector3(0, 1, 0), axisZ = new THREE.Vector3(0, 0, 1);
  const temporary = new THREE.Quaternion();
  for (const [side, sign] of [['Left', 1], ['Right', -1]]) for (const part of ['Shoulder', 'Arm', 'ForeArm', 'Hand']) {
    const bone = boneMap.get(normalizeName(side + part));
    if (!bone) continue;
    const track = options.standClip?.tracks.find((item) => item.name === `${bone.name}.quaternion`);
    const stand = new THREE.Quaternion();
    if (track?.values.length >= 4) stand.fromArray(track.values).normalize();
    else if (part === 'Hand') stand.setFromAxisAngle(axisZ, radians(-70));
    else stand.setFromAxisAngle(axisX, radians(sign * (part === 'Shoulder' ? 3 : part === 'Arm' ? 75 : 2)));
    records.push({ bone, side, sign, part, stand, target: stand.clone(), frameBase: stand.clone(), lastBase: stand.clone(), lastOutput: stand.clone(), applied: false });
  }
  const supported = records.length === 8;
  const chest = boneMap.get('chest');
  const hips = boneMap.get('hips'), hipTrack = options.standClip?.tracks.find((track) => track.name === `${hips?.name}.position`);
  const hipStand = hipTrack ? new THREE.Vector3().fromArray(hipTrack.values) : hips?.position.clone();
  const hipFrameBase = hipStand?.clone(), hipLastBase = hipStand?.clone(), hipLastOutput = hipStand?.clone();
  let hipApplied = false;
  const legs = [];
  for (const side of ['Left', 'Right']) {
    const upper = boneMap.get(normalizeName(side + 'UpLeg')), lower = boneMap.get(normalizeName(side + 'Leg')), foot = boneMap.get(normalizeName(side + 'Foot'));
    if (!upper || !lower || !foot || !hips) continue;
    const jointRecords = [upper, lower, foot].map((bone) => {
      const track = options.standClip?.tracks.find((item) => item.name === `${bone.name}.quaternion`);
      const stand = track ? new THREE.Quaternion().fromArray(track.values).normalize() : new THREE.Quaternion();
      return { bone, stand, frameBase: stand.clone(), lastBase: stand.clone(), lastOutput: stand.clone(), goal: stand.clone(), applied: false };
    });
    const hipOffset = upper.position.clone(), kneeOffset = lower.position.clone(), ankleOffset = foot.position.clone();
    legs.push({ joints: jointRecords, hipOffset, kneeOffset, ankleOffset, anchor: hipStand.clone().add(hipOffset).add(kneeOffset).add(ankleOffset),
      l1: Math.hypot(kneeOffset.x, kneeOffset.y), l2: Math.hypot(ankleOffset.x, ankleOffset.y),
      upperRest: Math.atan2(kneeOffset.x, -kneeOffset.y), lowerRest: Math.atan2(ankleOffset.x, -ankleOffset.y) });
  }
  const legSupported = legs.length === 2;
  const state = { supported, legSupported, active: false, weight: 0, phase: supported ? 'waiting' : 'unsupported', blink: false, breath: 0, dip: 0, hop:0, lean:0, gesture:personality.gesture, nextAt: null, modelId };
  let idleSince = null, nextAt = null, startedAt = null, cancellationAt = null, cancellationWeight = 0;
  let blinkSent = false, disposed = false, manuallyTriggered = false, breathingWeight = 0;
  let cancellationDip = 0, cancellationHop=0, cancellationLean=0;
  let chestBaseY = chest?.position.y || 0, chestLastY = chestBaseY, chestApplied = false;

  function readMixerPose() {
    for (const record of records) {
      // AnimationMixer skips writes when a constant Stand value is unchanged.
      // Recognize our prior output and reuse its base instead of accumulating.
      if (record.applied && Math.abs(record.bone.quaternion.dot(record.lastOutput)) > 1 - 1e-12) record.frameBase.copy(record.lastBase);
      else record.frameBase.copy(record.bone.quaternion);
    }
    if (legSupported) {
      for (const leg of legs) for (const record of leg.joints) {
        if (record.applied && Math.abs(record.bone.quaternion.dot(record.lastOutput)) > 1 - 1e-12) record.frameBase.copy(record.lastBase);
        else record.frameBase.copy(record.bone.quaternion);
      }
      if (hipApplied && hips.position.distanceToSquared(hipLastOutput) < 1e-18) hipFrameBase.copy(hipLastBase);
      else hipFrameBase.copy(hips.position);
    }
  }
  function apply(weight, cancelling, time) {
    const wave=Math.sin((time-startedAt-preparation)*personality.waveHz)*personality.waveDegrees;
    for (const record of records) {
      const { part, sign } = record;
      const freeLeft=record.side==='Left';
      record.target.copy(record.stand);
      if(personality.gesture==='winged-hop-cheer'){
        if(part==='Shoulder')record.target.setFromAxisAngle(axisX,radians(-sign*5));
        else if(part==='Arm'){record.target.setFromAxisAngle(axisX,radians(-sign*(36+wave*.3)));temporary.setFromAxisAngle(axisY,radians(sign*8));record.target.premultiply(temporary);}
        else if(part==='ForeArm')record.target.setFromAxisAngle(axisX,radians(-sign*10));
      }else if(personality.gesture==='backpack-groove'){
        if(part==='Shoulder')record.target.setFromAxisAngle(axisX,radians(-sign*4));
        else if(part==='Arm')record.target.setFromAxisAngle(axisX,radians(sign*(freeLeft?8+wave*.4:47-wave*.4)));
        else if(part==='ForeArm')record.target.setFromAxisAngle(axisX,radians(-sign*(freeLeft?31+wave:19-wave*.5)));
      }else if(freeLeft){
        if(part==='Shoulder')record.target.setFromAxisAngle(axisX,radians(-6));
        else if(part==='Arm')record.target.setFromAxisAngle(axisX,radians(personality.gesture==='phone-hello'?-29:-13));
        else if(part==='ForeArm')record.target.setFromAxisAngle(axisX,radians(-25+wave));
      }
      record.lastBase.copy(cancelling ? record.frameBase : record.stand);
      record.bone.quaternion.copy(record.lastBase).slerp(record.target, weight).normalize();
      record.lastOutput.copy(record.bone.quaternion); record.applied = weight > 0;
    }
  }
  function lowerBody(dip, blend, cancelling) {
    if (!legSupported) return;
    hipLastBase.copy(cancelling ? hipFrameBase : hipStand);
    hips.position.copy(hipLastBase).lerp(hipStand, blend);
    hips.position.y -= dip * blend;
    hipLastOutput.copy(hips.position); hipApplied = blend > 0;
    for (const leg of legs) {
      const targetX = leg.anchor.x - hips.position.x - leg.hipOffset.x;
      const targetY = leg.anchor.y - hips.position.y - leg.hipOffset.y;
      const distance = clamp(Math.hypot(targetX, targetY), Math.abs(leg.l1 - leg.l2) + 1e-6, leg.l1 + leg.l2 - 1e-6);
      const alpha = Math.atan2(targetX, -targetY) + Math.acos(clamp((leg.l1 * leg.l1 + distance * distance - leg.l2 * leg.l2) / (2 * leg.l1 * distance), -1, 1));
      const beta = Math.atan2(targetX - leg.l1 * Math.sin(alpha), -(targetY + leg.l1 * Math.cos(alpha)));
      const upper = alpha - leg.upperRest, lower = beta - leg.lowerRest - upper;
      const angles = [upper, lower, -upper - lower];
      for (let i = 0; i < 3; i++) {
        const record = leg.joints[i];
        record.goal.setFromAxisAngle(axisZ, angles[i]);
        record.lastBase.copy(cancelling ? record.frameBase : record.stand);
        record.bone.quaternion.copy(record.lastBase).slerp(record.goal, blend).normalize();
        record.lastOutput.copy(record.bone.quaternion); record.applied = blend > 0;
      }
    }
    state.dip = dip * blend;
  }
  function restoreLowerBody() {
    if (!legSupported) return;
    for (const leg of legs) for (const record of leg.joints) {
      if (record.applied && Math.abs(record.bone.quaternion.dot(record.lastOutput)) > 1 - 1e-12) record.bone.quaternion.copy(record.lastBase);
      record.applied = false;
    }
    if (hipApplied && hips.position.distanceToSquared(hipLastOutput) < 1e-18) hips.position.copy(hipLastBase);
    hipApplied = false; state.dip = 0;
  }
  function restoreArms() {
    for (const record of records) {
      if (record.applied && Math.abs(record.bone.quaternion.dot(record.lastOutput)) > 1 - 1e-12) record.bone.quaternion.copy(record.lastBase);
      record.applied = false;
    }
  }
  function finish(cancelled, time) {
    const wasActive = state.active;
    restoreLowerBody();
    startedAt = cancellationAt = null; state.active = false; state.weight = 0; state.phase = 'waiting';
    state.hop=state.lean=0;
    if (cancelled) { idleSince = time; nextAt = time + initialDelay; }
    else nextAt = time + Math.max(.1, interval[0] + random() * (interval[1] - interval[0]) - duration);
    if (wasActive) options.onEnd?.({ cancelled });
  }
  function breathe(time, dt, allowed) {
    if (!chest) return;
    if (chestApplied && Math.abs(chest.position.y - chestLastY) < 1e-9) chest.position.y = chestBaseY;
    chestBaseY = chest.position.y;
    breathingWeight += ((allowed ? 1 : 0) - breathingWeight) * (1 - Math.exp(-dt * 7));
    if (!allowed && breathingWeight < .001) breathingWeight = 0;
    state.breath = Math.sin(time * Math.PI * 2 / breathPeriod + breathPhase) * breathAmplitude * breathingWeight;
    chest.position.y = chestBaseY + state.breath; chestLastY = chest.position.y; chestApplied = state.breath !== 0;
  }
  return {
    supported,
    update({ delta = 0, time = globalThis.performance.now() / 1000, moving = false, jumping = false, enabled = true } = {}) {
      if (disposed || !supported) return state;
      const dt = clamp(Number.isFinite(delta) ? delta : 0, 0, .08);
      if (!Number.isFinite(time)) return state;
      state.blink = false;
      readMixerPose();
      const quiet = enabled && !moving && !jumping;
      breathe(time, dt, quiet);
      if (!enabled) {
        restoreArms(); restoreLowerBody();
        if (chest && chestApplied) { chest.position.y = chestBaseY; chestApplied = false; }
        state.breath = 0; state.hop=state.lean=0; breathingWeight = 0;
        if (state.active) finish(true, time);
        idleSince = nextAt = null; state.nextAt = null; state.phase = 'disabled'; return state;
      }
      if (!quiet) {
        idleSince = null; nextAt = null;
        if (state.active && cancellationAt === null) { cancellationAt = time; cancellationWeight = state.weight; cancellationDip = state.dip; cancellationHop=state.hop; cancellationLean=state.lean; }
      } else if (idleSince === null) { idleSince = time; nextAt = time + initialDelay; }
      if (!state.active && quiet && (manuallyTriggered || time >= nextAt)) {
        manuallyTriggered = false; startedAt = time; cancellationAt = null; blinkSent = false;
        state.active = true; options.onStart?.();
      }
      if (state.active) {
        if (cancellationAt !== null) {
          const t = (time - cancellationAt) / cancelDuration;
          state.weight = cancellationWeight * (1 - smooth(t)); state.phase = 'cancel';
          apply(state.weight, true, time);
          lowerBody(cancellationDip, 1 - smooth(t), true);
          state.hop=cancellationHop*(1-smooth(t));state.lean=cancellationLean*(1-smooth(t));
          if (t >= 1) finish(true, time);
        } else {
          const elapsed = time - startedAt;
          let dip;
          if (elapsed < preparation) { state.weight = 0; state.phase = 'prep'; dip = preparationDip * smooth(elapsed / preparation); }
          else if (elapsed < preparation + rise) { const t = smooth((elapsed - preparation) / rise); state.weight = t; state.phase = 'rise'; dip = THREE.MathUtils.lerp(preparationDip, .0015, t); }
          else if (elapsed < preparation + rise + hold) { state.weight = 1; state.phase = 'hold'; dip = .0015 + .0007 * Math.sin((elapsed - preparation - rise) / hold * Math.PI * 2); }
          else { const t = smooth((elapsed - preparation - rise - hold) / recover); state.weight = 1 - t; state.phase = 'recover'; dip = .0015 * (1 - t); }
          apply(state.weight, false, time);
          const flight=clamp((elapsed-preparation-.07)/.7,0,1);
          state.hop=personality.gesture==='winged-hop-cheer'?.095*4*flight*(1-flight):0;
          state.lean=personality.gesture==='backpack-groove'?Math.sin(elapsed*5)*.025*state.weight:personality.gesture==='phone-hello'?-.018*state.weight:0;
          if(personality.gesture==='backpack-groove')dip+=.003*(.5+.5*Math.sin(elapsed*10))*state.weight;
          lowerBody(dip, 1, false);
          if (!blinkSent && elapsed >= preparation + rise) { blinkSent = true; state.blink = true; }
          if (elapsed >= duration) finish(false, time);
        }
      } else { restoreLowerBody(); state.phase = quiet ? 'waiting' : 'moving'; }
      state.nextAt = nextAt;
      return state;
    },
    trigger() { manuallyTriggered = true; },
    getInfo: () => state,
    dispose() {
      if (disposed) return;
      restoreArms(); restoreLowerBody();
      if (chest && chestApplied && Math.abs(chest.position.y - chestLastY) < 1e-9) chest.position.y = chestBaseY;
      if (state.active) options.onEnd?.({ cancelled: true });
      disposed = true; state.active = false; state.weight = 0; state.blink = false; state.breath = 0; state.phase = 'disposed';
    },
  };
}
