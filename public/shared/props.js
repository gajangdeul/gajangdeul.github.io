import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createBackpack } from './backpack.js';

// Every authored dimension/target uses the source mesh's height=1 frame:
// +X is forward, +Y is up, +Z is the character's left side. Attach at the bind
// pose, before an AnimationMixer starts. External scale/yaw is handled in world
// space; neither the source geometry nor the head/face bones are modified.
const records = new WeakMap();
const PALETTE = Object.freeze({
  shell: 0xeeeae3, trim: 0xb59fe1, inset: 0x697184,
  ivory: 0xfffcf1, keyDark: 0xb89ae9, screen: 0x8cd9ff,
  screenInk: 0xf1fbff, indicator: 0xa7e9c9,
});

const SPECS = Object.freeze({
  'sim-jaeyoon': {
    type: 'keyboard', calibrated: true, profile: 'sim-v6-shoulder-keyboard', hand: 'right', wearMode: 'shoulder', propScale: 1.4,
    position: [0.065, -0.020, -0.410], rotation: [-2.673460769714171, 0, -Math.PI / 2],
    wrists: { left: [0.150, -0.235, 0.170], right: [0.035, -0.145, -0.350] },
    elbowDirection: { left: [0, -0.45, 1], right: [0, -0.45, -1] },
    fingerDirection: [0, 0.45, -0.89],
    palmDirections: { right: [1, 0, 0] },
  },
  'ji-jungyeop': {
    type: 'backpack', calibrated: true, profile: 'ji-v6-backpack', wearMode: 'back', propScale: 1.05,
    position: [-0.140, -0.285, 0], rotation: [0, 0, 0],
    wrists: { left: [0.105, -0.205, 0.120], right: [0.105, -0.205, -0.180] },
    elbowDirection: { left: [0, -0.45, 1], right: [0, -0.45, -1] },
    fingerDirection: [0.15, -0.989, 0],
  },
  'jin-kwangyong': {
    type: 'laptop-wings', calibrated: true, profile: 'jin-v6-laptop-wings', wearMode: 'back', propScale: 1.4,
    position: [-0.120, -0.255, 0], rotation: [0, 0, 0],
    wrists: { left: [0.130, -0.180, 0.115], right: [0.130, -0.180, -0.185] },
    elbowDirection: { left: [0, -0.45, 1], right: [0, -0.45, -1] },
    fingerDirection: [0.15, -0.989, 0],
    palmDirections: { left: [0.55, 0, -0.835], right: [0.55, 0, 0.835] },
  },
  'kim-sungjin': {
    type: 'smartphone', calibrated: true, profile: 'kim-v6-one-hand-smartphone', hand: 'right', wearMode: 'hand', propScale: 1.25,
    position: [0.125, -0.225, -0.225], rotation: [0.08, -0.35, -0.16],
    wrists: { right: [0.09, -0.24, -0.175] },
    elbowDirection: { right: [0, -0.45, -1] },
    fingerDirection: [0.12, -0.94, -0.32],
    palmDirections: { right: [1, 0, 0] },
  },
});

export function getWorkPropSpec(modelId) {
  const spec = SPECS[modelId];
  return spec ? JSON.parse(JSON.stringify(spec)) : null;
}

function normalizeType(type) {
  if (type === 'mini-server') return 'server';
  if (!['keyboard', 'laptop', 'server', 'laptop-wings', 'backpack', 'smartphone'].includes(type)) throw new TypeError(`Unknown work prop: ${type}`);
  return type;
}

function material(record, name, color, options = {}) {
  const result = new THREE.MeshStandardMaterial({
    name: `Work prop / ${name}`, color, roughness: 0.76, metalness: 0.04, ...options,
  });
  record.materials.add(result);
  return result;
}

function mesh(record, geometry, sourceMaterial, name, position = [0, 0, 0], outline = true) {
  record.geometries.add(geometry);
  const result = new THREE.Mesh(geometry, sourceMaterial);
  result.name = name;
  result.position.fromArray(position);
  result.castShadow = true;
  result.receiveShadow = true;
  if (!outline) result.userData.skipCharacterOutline = true;
  record.originalMaterials.set(result, sourceMaterial);
  return result;
}

function rounded(record, dimensions, radius, sourceMaterial, name, position, outline = true) {
  return mesh(record, new RoundedBoxGeometry(...dimensions, 2, radius), sourceMaterial, name, position, outline);
}

function addKeys(record, parent, rows, options = {}) {
  const pitch = options.pitch ?? 0.020;
  const rowPitch = options.rowPitch ?? 0.025;
  const startX = options.startX ?? -0.0375;
  const height = options.height ?? 0.014;
  const count = rows.reduce((sum, row) => sum + row.length, 0);
  const geometry = new RoundedBoxGeometry(1, 1, 1, 1, 0.13);
  record.geometries.add(geometry);
  const keyMaterial = material(record, 'ivory keycaps', 0xffffff);
  const keys = new THREE.InstancedMesh(geometry, keyMaterial, count);
  keys.name = 'Separate sculpted keycaps';
  keys.userData.skipCharacterOutline = true; // A 2px hull on every tiny key obscures the key bed.
  keys.castShadow = true;
  keys.receiveShadow = true;
  record.originalMaterials.set(keys, keyMaterial);
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const position = new THREE.Vector3(), scale = new THREE.Vector3();
  const color = new THREE.Color();
  let index = 0;
  rows.forEach((row, rowIndex) => {
    const units = row.reduce((sum, width) => sum + width, 0);
    let cursor = units * pitch / 2;
    row.forEach((unitsWide, column) => {
      position.set(startX + rowIndex * rowPitch, height, cursor - unitsWide * pitch / 2);
      scale.set(pitch - 0.003, options.keyHeight ?? 0.006, unitsWide * pitch - 0.003);
      matrix.compose(position, quaternion, scale);
      keys.setMatrixAt(index, matrix);
      color.setHex((rowIndex === 0 && column === 0) ? PALETTE.keyDark : PALETTE.ivory);
      keys.setColorAt(index, color);
      cursor -= unitsWide * pitch;
      index += 1;
    });
  });
  keys.instanceMatrix.needsUpdate = true;
  if (keys.instanceColor) keys.instanceColor.needsUpdate = true;
  parent.add(keys);
}

function keyboard(record) {
  const group = record.group;
  const shell = material(record, 'keyboard charcoal shell', PALETTE.shell);
  const plate = material(record, 'keyboard inset', PALETTE.inset);
  group.add(rounded(record, [0.120, 0.018, 0.270], 0.005, shell, 'Rounded keyboard chassis'));
  group.add(rounded(record, [0.109, 0.003, 0.258], 0.003, plate, 'Recessed key plate', [0, 0.010, 0], false));
  addKeys(record, group, [
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    [1.5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.5],
    [1.75, 1, 1, 1, 1, 1, 1, 1, 1, 2.25],
    [1.5, 1, 6, 1, 1, 1.5],
  ]);
  const port = material(record, 'dark socket', PALETTE.inset);
  group.add(rounded(record, [0.002, 0.005, 0.018], 0.001, port, 'Small USB socket', [-0.0605, 0, 0.075], false));
  group.userData.workProp.dimensions = { depth: 0.122, height: 0.026, width: 0.270 };
  group.userData.workProp.gripEdges = [[0, -0.001, 0.135], [0, -0.001, -0.135]];
}

function laptop(record, options) {
  const group = record.group;
  const shell = material(record, 'laptop charcoal metal', PALETTE.shell, { metalness: 0.22, roughness: 0.56 });
  const inset = material(record, 'laptop keyboard well', PALETTE.inset);
  const trim = material(record, 'laptop hinge', PALETTE.trim, { metalness: 0.3, roughness: 0.5 });
  group.add(rounded(record, [0.140, 0.012, 0.220], 0.004, shell, 'Slim laptop base'));
  group.add(rounded(record, [0.073, 0.002, 0.193], 0.002, inset, 'Laptop key well', [-0.018, 0.0065, 0], false));
  addKeys(record, group, Array.from({ length: 3 }, () => Array(10).fill(1)), {
    pitch: 0.018, rowPitch: 0.018, startX: -0.043, height: 0.009, keyHeight: 0.003,
  });
  group.add(rounded(record, [0.030, 0.0015, 0.055], 0.002, trim, 'Trackpad', [0.039, 0.0065, 0], false));
  const hinge = new THREE.Group();
  hinge.name = 'Laptop hinge and open lid';
  hinge.position.set(-0.057, 0.008, 0);
  hinge.rotation.z = THREE.MathUtils.degToRad(90 - THREE.MathUtils.clamp(options.openAngle ?? 102, 35, 130));
  group.add(hinge);
  hinge.add(rounded(record, [0.008, 0.140, 0.220], 0.004, shell, 'Laptop lid frame', [0, 0.072, 0]));
  const screen = material(record, 'dark screen', PALETTE.screen, { roughness: 0.6, emissive: PALETTE.screen, emissiveIntensity: 0.16 });
  hinge.add(rounded(record, [0.0015, 0.116, 0.194], 0.002, screen, 'Laptop display', [0.0048, 0.073, 0], false));
  const ink = material(record, 'screen abstract blocks', PALETTE.screenInk, { emissive: PALETTE.screenInk, emissiveIntensity: 0.25 });
  [[0.114, 0.164], [0.088, 0.128], [0.071, 0.151], [0.054, 0.097], [0.037, 0.139]].forEach(([y, width], i) => {
    hinge.add(rounded(record, [0.0015, i ? 0.004 : 0.007, width], 0.001, ink, `Screen graphic ${i + 1}`, [0.0058, y, (0.164 - width) / 2], false));
  });
  group.userData.workProp.dimensions = { depth: 0.140, height: 0.152, width: 0.220 };
  group.userData.workProp.gripEdges = [[0.02, -0.004, 0.110], [0.02, -0.004, -0.110]];
}

function server(record) {
  const group = record.group;
  const shell = material(record, 'server charcoal shell', PALETTE.shell, { metalness: 0.15 });
  const bayMaterial = material(record, 'server drive bays', PALETTE.trim);
  const black = material(record, 'server slot', PALETTE.inset);
  const ivory = material(record, 'server indicator', PALETTE.ivory);
  const light = material(record, 'server status light', PALETTE.indicator, { emissive: PALETTE.indicator, emissiveIntensity: 0.65 });
  group.add(rounded(record, [0.100, 0.140, 0.125], 0.007, shell, 'Two-bay mini server'));
  [-0.028, 0.028].forEach((y, bay) => {
    group.add(rounded(record, [0.006, 0.040, 0.106], 0.003, bayMaterial, `Drive bay ${bay + 1}`, [0.051, y, 0], false));
    group.add(rounded(record, [0.002, 0.005, 0.065], 0.001, black, `Drive slot ${bay + 1}`, [0.0545, y + 0.005, 0.010], false));
    group.add(rounded(record, [0.0025, 0.004, 0.013], 0.001, ivory, `Bay tab ${bay + 1}`, [0.055, y - 0.009, 0.033], false));
    const led = mesh(record, new THREE.CylinderGeometry(0.0035, 0.0035, 0.002, 10), light, `Status lamp ${bay + 1}`, [0.056, y, -0.039], false);
    led.rotation.z = -Math.PI / 2;
    group.add(led);
  });
  for (let i = 0; i < 4; i += 1) group.add(rounded(record, [0.002, 0.0025, 0.045], 0.0007, black, `Top vent ${i + 1}`, [0.0505, 0.052 + i * 0.004, 0.005], false));
  group.userData.workProp.dimensions = { depth: 0.112, height: 0.140, width: 0.125 };
  group.userData.workProp.gripEdges = [[0, 0, 0.063], [0, 0, -0.063]];
}

function laptopWings(record) {
  const group=record.group;
  const aluminum=material(record,'anodized silver aluminum',0xc9ced4,{metalness:.65,roughness:.38});
  const edge=material(record,'polished aluminum edge',0xe8ecee,{metalness:.7,roughness:.28});
  const bezel=material(record,'thin graphite bezel',0x282d34,{roughness:.55});
  const keys=material(record,'graphite sculpted keys',0x414956,{roughness:.75});
  const glass=material(record,'dark laptop glass',0x172b36,{roughness:.3,metalness:.18,emissive:0x254755,emissiveIntensity:.14});
  const code=material(record,'display code',0xb8e8e4,{emissive:0x7ac6ca,emissiveIntensity:.3});
  const muted=material(record,'display secondary code',0x698b9f,{emissive:0x456976,emissiveIntensity:.15});
  for(const sign of [-1,1]) {
    const wing=new THREE.Group();wing.name=sign===1?'Laptop keyboard wing':'Laptop display wing';wing.rotation.y=-sign*.48;group.add(wing);
    wing.add(rounded(record,[.010,.212,.178],.0045,edge,'Laptop machined edge',[0,0,sign*.089]));
    wing.add(rounded(record,[.011,.207,.173],.004,aluminum,'Laptop aluminum panel',[.001,0,sign*.089]));
    if(sign===1) {
      wing.add(rounded(record,[.002,.181,.114],.003,bezel,'Recessed keyboard well',[-.0065,0,.071],false));
      for(let row=0;row<4;row++)for(let col=0;col<11;col++){
        const isAccent=row===0&&col===0;
        wing.add(rounded(record,[.003,.0125,.020],.0015,isAccent?edge:keys,'Laptop sculpted key',[-.0085,-.078+col*.0156,.028+row*.026],false));
      }
      wing.add(rounded(record,[.002,.076,.034],.003,bezel,'Trackpad inset',[-.0068,0,.148],false));
      wing.add(rounded(record,[.001,.072,.030],.0025,aluminum,'Flush silver trackpad',[-.008,0,.148],false));
      for(const y of [-.092,.092])for(let i=0;i<8;i++)wing.add(rounded(record,[.0015,.0025,.008],.0005,bezel,'Speaker grille',[-.0075,y,.027+i*.013],false));
      for(const y of [-.075,.075])wing.add(rounded(record,[.002,.022,.009],.002,bezel,'Underside rubber foot',[.008,y,.145],false));
    } else {
      wing.add(rounded(record,[.002,.194,.160],.0035,bezel,'Slim black screen bezel',[-.0068,0,-.089],false));
      wing.add(rounded(record,[.0015,.180,.146],.0025,glass,'Dark glass screen',[-.0084,0,-.089],false));
      for(let row=0;row<7;row++){
        const length=[.094,.070,.108,.058,.083,.097,.064][row];
        wing.add(rounded(record,[.0015,.004,length],.0007,row%3===0?muted:code,'Laptop code line',[-.0095,.062-row*.018,-.084],false));
      }
      wing.add(rounded(record,[.0015,.004,.004],.001,edge,'Webcam',[-.0085,.095,-.089],false));
      wing.add(rounded(record,[.0015,.043,.006],.001,bezel,'Exterior studio mark vertical',[.008,0,-.089],false));
      wing.add(rounded(record,[.0015,.006,.030],.001,bezel,'Exterior studio mark crossbar',[.008,0,-.089],false));
    }
    for(const y of [-.092,.092])for(const z of [sign*.018,sign*.16]){
      const screw=mesh(record,new THREE.CylinderGeometry(.0018,.0018,.002,8),bezel,'Panel screw',[.008,y,z],false);screw.rotation.z=Math.PI/2;wing.add(screw);
    }
    for(const y of [-.045,.02])wing.add(rounded(record,[.002,.018,.003],.0007,bezel,'USB-C side port',[0,y,sign*.178],false));
  }
  const hinge=mesh(record,new THREE.CylinderGeometry(.008,.008,.210,14),bezel,'Laptop central hinge');group.add(hinge);
  for(const y of [-.088,.088])group.add(mesh(record,new THREE.CylinderGeometry(.010,.010,.025,14),aluminum,'Silver hinge barrel',[0,y,0]));
  group.userData.workProp.dimensions={depth:.12,height:.22,width:.34};
}

function backpack(record, options) {
  const bag=createBackpack({strapReach:options.strapReach ?? .205});
  bag.traverse(object=>{if(!object.isMesh)return;record.geometries.add(object.geometry);const materials=Array.isArray(object.material)?object.material:[object.material];materials.forEach(mat=>record.materials.add(mat));record.originalMaterials.set(object,object.material);});
  record.group.add(bag);
  record.group.userData.workProp.dimensions={depth:.22,height:.30,width:.25};
}

function smartphone(record) {
  const group=record.group;
  const cyan=material(record,'phone anodized ice-blue frame',0x79c9e9,{metalness:.42,roughness:.35});
  const rim=material(record,'phone polished bevel',0xd9f4ff,{metalness:.55,roughness:.26});
  const bezel=material(record,'phone graphite bezel',0x172a3c,{roughness:.46});
  const glass=material(record,'phone pale cyan display',0xb8edff,{emissive:0x72b7d2,emissiveIntensity:.12,roughness:.38});
  const blue=material(record,'app blue accent',0x178ed3,{emissive:0x1475b0,emissiveIntensity:.10});
  const white=material(record,'app white interface',0xf0fbff,{emissive:0xb4e9f4,emissiveIntensity:.08});
  group.add(rounded(record,[.017,.180,.096],.011,rim,'Phone machined rounded frame'));
  group.add(rounded(record,[.019,.175,.091],.010,cyan,'Phone blue metal casing'));
  group.add(rounded(record,[.002,.167,.083],.009,bezel,'Phone inset graphite bezel',[.010,0,0]));
  group.add(rounded(record,[.0015,.154,.074],.007,glass,'Phone readable glass display',[.0115,0,0],false));
  group.add(rounded(record,[.0016,.006,.025],.002,bezel,'Phone camera island',[.0128,.068,0],false));
  group.add(rounded(record,[.0017,.024,.052],.003,blue,'Flutter app header',[.0128,.040,0],false));
  for(let row=0;row<3;row++){
    group.add(rounded(record,[.0018,.021,.052],.003,white,`Phone app card ${row+1}`,[.013,-.001-row*.026,0],false));
    group.add(rounded(record,[.002,.009,.009],.0018,blue,`Phone app icon ${row+1}`,[.014,-.001-row*.026,-.017],false));
    group.add(rounded(record,[.002,.003,.025],.001,blue,`Phone app line ${row+1}`,[.014,.003-row*.026,.005],false));
  }
  group.add(rounded(record,[.002,.003,.021],.001,white,'Phone home indicator',[.013,-.072,0],false));
  group.add(rounded(record,[.004,.018,.002],.001,bezel,'Phone power button',[0,.027,-.048],false));
  group.add(rounded(record,[.004,.028,.002],.001,bezel,'Phone volume rocker',[0,.029,.048],false));
  for(const z of [-.018,.018]){
    const camera=mesh(record,new THREE.CylinderGeometry(.009,.009,.004,14),bezel,'Phone rear camera',[-.012,.058,z],false);
    camera.rotation.z=Math.PI/2;group.add(camera);
  }
  group.userData.workProp.dimensions={depth:.024,height:.180,width:.096};
  group.userData.workProp.gripEdges=[[0,-.022,.048],[0,-.022,-.048]];
}

/** Build a standalone source-height=1 prop. Its local +X is front, +Y top, +Z width. */
export function createWorkProp(type, options = {}) {
  type = normalizeType(type);
  const group = new THREE.Group();
  group.name = `Work prop / ${type}`;
  group.userData.workProp = { type, sourceHeight: 1, forward: '+X', up: '+Y', widthAxis: 'Z' };
  const record = { group, geometries: new Set(), materials: new Set(), originalMaterials: new Map(), toonMaterials: new Map(), gradient: null, ownsGradient: false, disposed: false };
  records.set(group, record);
  if (type === 'keyboard') keyboard(record);
  else if (type === 'laptop') laptop(record, options);
  else if (type === 'laptop-wings') laptopWings(record);
  else if (type === 'backpack') backpack(record, options);
  else if (type === 'smartphone') smartphone(record);
  else server(record);
  setWorkPropMode(group, options.mode ?? 'pbr', options.gradientMap);
  return group;
}

/** Optional standalone shading. The app may instead collect the PBR materials and use its own toon pipeline. */
export function setWorkPropMode(group, mode = 'pbr', gradientMap = null) {
  const record = records.get(group);
  if (!record || record.disposed) return;
  if (mode === 'original') mode = 'pbr';
  if (!['pbr', 'toon'].includes(mode)) throw new TypeError(`Unknown work prop material mode: ${mode}`);
  if (mode === 'toon' && !gradientMap && !record.gradient) {
    record.gradient = new THREE.DataTexture(new Uint8Array([56, 156, 255]), 3, 1, THREE.RedFormat);
    record.gradient.minFilter = record.gradient.magFilter = THREE.NearestFilter;
    record.gradient.generateMipmaps = false;
    record.gradient.colorSpace = THREE.NoColorSpace;
    record.gradient.needsUpdate = true;
    record.ownsGradient = true;
  }
  for (const [object, source] of record.originalMaterials) {
    if (mode === 'pbr') { object.material = source; continue; }
    let toon = record.toonMaterials.get(source);
    if (!toon) {
      toon = new THREE.MeshToonMaterial({
        name: `${source.name} / Toon`, color: source.color.clone(),
        emissive: source.emissive.clone(), emissiveIntensity: source.emissiveIntensity,
        gradientMap: gradientMap || record.gradient,
      });
      record.toonMaterials.set(source, toon);
    }
    toon.gradientMap = gradientMap || record.gradient;
    object.material = toon;
  }
  group.userData.workProp.materialMode = mode;
}

export function disposeWorkProp(group) {
  const record = records.get(group);
  if (!record || record.disposed) return;
  record.disposed = true;
  group.removeFromParent();
  record.geometries.forEach((geometry) => geometry.dispose());
  record.materials.forEach((item) => item.dispose());
  record.toonMaterials.forEach((item) => item.dispose());
  if (record.ownsGradient) record.gradient?.dispose();
  group.clear();
  records.delete(group);
}

function boneMap(root) {
  const result = new Map();
  root.traverse((object) => {
    if (!object.isBone) return;
    const name = object.name.replace(/^(?:mixamorig[:_]?|custom[:_]?)/i, '').replace(/[ _:-]/g, '').toLowerCase();
    result.set(name, object);
  });
  return result;
}

function unsupported(reason, modelId) {
  return {
    supported: false, reason, modelId, group: null, anchor: null, enabled: false,
    update() { return { supported: false, reason }; },
    setEnabled() {}, setMode() {}, dispose() {},
    getInfo() { return { supported: false, reason, modelId }; },
  };
}

function rotateBoneTowardChild(bone, child, worldTarget) {
  // Child translations/segment lengths never change. Only the parent's local rotation does.
  const target = bone.parent.worldToLocal(worldTarget.clone()).sub(bone.position);
  const direction = child.position.clone().multiply(bone.scale);
  if (target.lengthSq() < 1e-12 || direction.lengthSq() < 1e-12) return false;
  bone.quaternion.setFromUnitVectors(direction.normalize(), target.normalize());
  bone.updateWorldMatrix(true, true);
  return true;
}

function solveArm(chain, target, bendWorld) {
  const { upper, lower, hand } = chain;
  const shoulder = upper.getWorldPosition(new THREE.Vector3());
  const elbow = lower.getWorldPosition(new THREE.Vector3());
  const wrist = hand.getWorldPosition(new THREE.Vector3());
  const lengthUpper = elbow.distanceTo(shoulder), lengthLower = wrist.distanceTo(elbow);
  if (!(lengthUpper > 1e-8 && lengthLower > 1e-8)) return { solved: false, reason: 'degenerate bone lengths' };
  const desired = target.clone().sub(shoulder);
  const requestedDistance = desired.length();
  if (requestedDistance < 1e-8) return { solved: false, reason: 'target equals shoulder' };
  const direction = desired.normalize();
  const minimum = Math.abs(lengthUpper - lengthLower) + 1e-6;
  const maximum = (lengthUpper + lengthLower) * 0.997;
  const distance = THREE.MathUtils.clamp(requestedDistance, minimum, maximum);
  const reachableTarget = shoulder.clone().addScaledVector(direction, distance);
  const along = (lengthUpper * lengthUpper - lengthLower * lengthLower + distance * distance) / (2 * distance);
  const bend = bendWorld.clone().addScaledVector(direction, -bendWorld.dot(direction));
  if (bend.lengthSq() < 1e-8) bend.copy(new THREE.Vector3(0, -1, 0).cross(direction));
  if (bend.lengthSq() < 1e-8) bend.set(0, 0, 1);
  bend.normalize();
  const side = Math.sqrt(Math.max(0, lengthUpper * lengthUpper - along * along));
  const targetElbow = shoulder.clone().addScaledVector(direction, along).addScaledVector(bend, side);
  rotateBoneTowardChild(upper, lower, targetElbow);
  rotateBoneTowardChild(lower, hand, reachableTarget);
  const achieved = hand.getWorldPosition(new THREE.Vector3());
  return {
    solved: true, clamped: Math.abs(requestedDistance - distance) > 1e-5,
    error: achieved.distanceTo(target), lengthUpper, lengthLower,
  };
}

function orientHand(hand, sign, anchorQuaternion, fingerDirection, palmDirection) {
  const x = palmDirection?.clone().normalize() || new THREE.Vector3(0, 0, -sign);
  const z = fingerDirection.clone().normalize().multiplyScalar(sign);
  z.addScaledVector(x, -z.dot(x)).normalize();
  const y = new THREE.Vector3().crossVectors(z, x).normalize();
  z.crossVectors(x, y).normalize();
  const sourceToCarry = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  const desiredWorld = anchorQuaternion.clone().multiply(sourceToCarry);
  const parentQuaternion = hand.parent.getWorldQuaternion(new THREE.Quaternion());
  hand.quaternion.copy(parentQuaternion.invert().multiply(desiredWorld));
  hand.updateWorldMatrix(true, true);
}

/**
 * Attach at the source bind pose, BEFORE material/outline collection and BEFORE
 * starting an AnimationMixer. API: attachWorkProp(root, id, enabled=true, options={}).
 * Passing options as the third argument is also supported.
 *
 * Per frame: mixer.update → controller.update → blink → outlines → render.
 * update runs rigid Chest-follow plus two-bone IK of the carrying arm only.
 * The other arm remains entirely owned by its Walk/Run/Stand animation.
 * setEnabled(false) hides the prop and restores captured bind rotations; the
 * mixer's next update restores its current animation pose. No mesh vertices,
 * bone translations/scales, Chest, Head, neck, face or source files are edited.
 *
 * Default material mode is PBR so the app's existing PBR/toon collector works.
 * All three v6 custom rigs have separate carry calibration. Static originals
 * explicitly return supported:false rather than floating props. Other rigs
 * need a separately calibrated pose override.
 */
export function attachWorkProp(root, modelId, enabled = true, options = {}) {
  if (!root?.isObject3D) throw new TypeError('attachWorkProp requires a Three.js Object3D.');
  if (typeof enabled === 'object') { options = enabled; enabled = options.enabled !== false; }
  const authored = getWorkPropSpec(modelId);
  if (!authored) return unsupported(`No work-prop configuration for ${modelId}.`, modelId);
  const spec = { ...authored, ...(options.pose || {}) };
  const bones = boneMap(root);
  const chest = bones.get('chest') || bones.get('spine2');
  const carrySides = spec.wearMode === 'back' ? [] : spec.hand === 'both' ? ['left', 'right'] : [spec.hand || 'right'];
  if (carrySides.some((side) => !['left', 'right'].includes(side))) throw new TypeError('Carry hand must be left, right or both.');
  const chains = carrySides.map((side) => ({
    side, sign: side === 'left' ? 1 : -1,
    upper: bones.get(`${side}arm`) || bones.get(`${side}upperarm`),
    lower: bones.get(`${side}forearm`) || bones.get(`${side}lowerarm`),
    hand: bones.get(`${side}hand`),
  }));
  if (!chest || chains.some((chain) => !chain.upper || !chain.lower || !chain.hand)) {
    return unsupported('The current model has no supported Chest/Arm/ForeArm/Hand carry rig.', modelId);
  }
  if (!spec.calibrated && !options.pose) return unsupported('This character’s new rig still needs a calibrated carry pose.', modelId);
  const group = createWorkProp(options.type || spec.type, { mode: options.mode || 'pbr', gradientMap: options.gradientMap });
  group.position.fromArray(spec.position);
  group.rotation.fromArray([...spec.rotation, 'XYZ']);
  const propScale = options.propScale ?? spec.propScale ?? 1;
  if (Array.isArray(propScale)) {
    if (propScale.length !== 3 || !propScale.every((value) => Number.isFinite(value) && value > 0)) throw new TypeError('propScale needs three positive finite values.');
    group.scale.fromArray(propScale);
  } else {
    if (!Number.isFinite(propScale) || propScale <= 0) throw new TypeError('propScale must be positive and finite.');
    group.scale.setScalar(propScale);
  }
  const anchor = new THREE.Group();
  anchor.name = 'Work prop / source-frame Chest anchor';
  root.updateWorldMatrix(true, true);
  anchor.matrixAutoUpdate = false;
  anchor.matrix.copy(chest.matrixWorld).invert().multiply(root.matrixWorld);
  chest.add(anchor);
  anchor.add(group);
  const bindRotations = new Map(chains.flatMap((chain) => [chain.upper, chain.lower, chain.hand]).map((bone) => [bone, bone.quaternion.clone()]));
  const wristTargets = Object.fromEntries(carrySides.map((side) => [side, new THREE.Vector3().fromArray(spec.wrists[side])]));
  const bendDirections = Object.fromEntries(carrySides.map((side) => [side, new THREE.Vector3().fromArray(spec.elbowDirection[side])]));
  const fingerDirection = new THREE.Vector3().fromArray(spec.fingerDirection || [0.15, -0.989, 0]).normalize();
  const palmDirections = spec.palmDirections
    ? Object.fromEntries(carrySides.filter(side=>spec.palmDirections[side]).map((side) => [side, new THREE.Vector3().fromArray(spec.palmDirections[side])]))
    : null;
  let active = !!enabled, disposed = false;
  let diagnostics = { supported: true, modelId, type: spec.type, profile: spec.profile, carryingHands: carrySides, wearMode:spec.wearMode||'hand', hideDuringGesture:spec.wearMode!=='back', enabled: active, arms: [] };
  anchor.visible = active;

  function update() {
    if (disposed || !active) return diagnostics;
    root.updateWorldMatrix(true, true);
    const quaternion = anchor.getWorldQuaternion(new THREE.Quaternion());
    const arms = chains.map((chain) => {
      const target = anchor.localToWorld(wristTargets[chain.side].clone());
      const bend = bendDirections[chain.side].clone().applyQuaternion(quaternion).normalize();
      const result = solveArm(chain, target, bend);
      if (result.solved) orientHand(chain.hand, chain.sign, quaternion, fingerDirection, palmDirections?.[chain.side]);
      return { side: chain.side, ...result };
    });
    diagnostics = { ...diagnostics, enabled: active, arms };
    return diagnostics;
  }

  function setEnabled(value) {
    active = !!value && !disposed;
    anchor.visible = active;
    if (!active) {
      bindRotations.forEach((rotation, bone) => bone.quaternion.copy(rotation));
      root.updateWorldMatrix(true, true);
    }
    diagnostics = { ...diagnostics, enabled: active };
  }

  function dispose() {
    if (disposed) return;
    setEnabled(false);
    disposed = true;
    disposeWorkProp(group);
    anchor.removeFromParent();
  }

  return {
    supported: true, reason: null, modelId, group, anchor,
    get enabled() { return active; },
    update, setEnabled, dispose,
    setMode(mode, gradientMap = null) { setWorkPropMode(group, mode, gradientMap); },
    getInfo() { return { ...diagnostics, prop: group.userData.workProp }; },
  };
}
