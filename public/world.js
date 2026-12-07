import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { PLAZA_LAYOUT } from './plaza-layout.js';
import { createMainBillboardArt, createAboutBillboardArt } from './billboard-art.js';
import { createBillboardHardware } from './billboard-hardware.js';

export const PALETTES = {
  blue: { name: '차가운 푸른 밤', sky: 0x071225, fog: 0x0b1931, a: 0x64dfff, b: 0x9e83f1, window: 0x819fc5, lamp: 0xffd59b },
  violet: { name: '라벤더 나이트', sky: 0x100e24, fog: 0x1a162d, a: 0xb5a7f3, b: 0xd0d9fa, window: 0xbaa3cc, lamp: 0xffccab },
  amber: { name: '따뜻한 불빛이 남은 밤', sky: 0x141222, fog: 0x241f2f, a: 0xffbc7b, b: 0xe78caa, window: 0xc3b69e, lamp: 0xffcc91 },
};

const unit = new THREE.BoxGeometry(1, 1, 1);
const materialCache = new Map();
const band = new THREE.DataTexture(new Uint8Array([95, 150, 210, 255]), 4, 1, THREE.RedFormat);
band.minFilter = band.magFilter = THREE.NearestFilter; band.generateMipmaps = false; band.needsUpdate = true;
function material(color, options = {}) {
  const key = `${color}:${JSON.stringify(options)}`;
  if (!materialCache.has(key)) materialCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: .6, metalness: .15, ...options }));
  return materialCache.get(key);
}
function box(parent, size, position, color, options = {}, outline = true) {
  const mesh = new THREE.Mesh(unit, material(color, options));
  mesh.scale.set(...size); mesh.position.set(...position);
  mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.userData.skipCharacterOutline = !outline;
  parent.add(mesh); return mesh;
}
function cylinder(parent, a, b, radius, color, options = {}) {
  const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), delta = q.clone().sub(p);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, delta.length(), 8), material(color, options));
  mesh.position.copy(p).add(q).multiplyScalar(.5); mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
  mesh.castShadow = true; parent.add(mesh); return mesh;
}
function sphere(parent, position, radius, color, options = {}, segments = 10) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, segments, 6), material(color, options));
  mesh.position.set(...position); mesh.castShadow = true; parent.add(mesh); return mesh;
}
function canvasTexture(width, height, draw) {
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4; return texture;
}
function label(parent, text, position, size, color = '#e0f7ff', background = '#14263a', rotation = 0, fontSize = 100) {
  const texture = canvasTexture(1024, 256, (ctx, w, h) => {
    ctx.fillStyle = background; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `600 ${fontSize}px -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", sans-serif`;
    ctx.fillText(text, w / 2, h / 2 + 3, w * .9);
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(...size), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
  mesh.position.set(...position); mesh.rotation.y = rotation; mesh.userData.skipCharacterOutline = true; parent.add(mesh); return mesh;
}
function roundedFootprint(width, depth, radius, height) {
  const x = -width / 2, y = -depth / 2, s = new THREE.Shape();
  s.moveTo(x + radius, y); s.lineTo(x + width - radius, y); s.quadraticCurveTo(x + width, y, x + width, y + radius);
  s.lineTo(x + width, y + depth - radius); s.quadraticCurveTo(x + width, y + depth, x + width - radius, y + depth);
  s.lineTo(x + radius, y + depth); s.quadraticCurveTo(x, y + depth, x, y + depth - radius);
  s.lineTo(x, y + radius); s.quadraticCurveTo(x, y, x + radius, y);
  const geometry = new THREE.ExtrudeGeometry(s, { depth: height, bevelEnabled: false, curveSegments: 12 });
  geometry.rotateX(-Math.PI / 2); return geometry;
}
function slab(parent, width, depth, height, position, color, radius = .15) {
  const mesh = new THREE.Mesh(roundedFootprint(width, depth, radius, height), material(color));
  mesh.position.set(...position); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
}

export function makeBillboardGeometry() {
  const path = [];
  for (let i = 0; i <= 24; i++) path.push(new THREE.Vector2(-12 + i, -8.82));
  for (let i = 1; i <= 24; i++) { const a = Math.PI / 2 * (1 - i / 24); path.push(new THREE.Vector2(12 + 3.18 * Math.cos(a), -12 + 3.18 * Math.sin(a))); }
  for (let i = 1; i <= 12; i++) path.push(new THREE.Vector2(15.18, -12 - i * .64));
  const positions = [], uvs = [], indices = [], lengths = [0];
  for (let i = 1; i < path.length; i++) lengths.push(lengths.at(-1) + path[i].distanceTo(path[i - 1]));
  path.forEach((p, i) => { positions.push(p.x, 7.6, p.y, p.x, 16.4, p.y); const u = lengths[i] / lengths.at(-1); uvs.push(u, 0, u, 1); if (i) { const a = (i - 1) * 2, b = i * 2; indices.push(a, b, b + 1, a, b + 1, a + 1); } });
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); geometry.setIndex(indices); geometry.computeVertexNormals(); return geometry;
}

function billboardMaterial() { return createMainBillboardArt(); }

function facadeTexture(seed = 1) {
  let r = seed;
  const random = () => { r = (r * 1664525 + 1013904223) >>> 0; return r / 4294967296; };
  return canvasTexture(512, 1024, (ctx, w, h) => {
    ctx.fillStyle = '#15243b'; ctx.fillRect(0, 0, w, h);
    for (let x = 10; x < w; x += 34) for (let y = 10; y < h; y += 28) {
      const on = random(); ctx.fillStyle = on > .75 ? '#d3bf93' : on > .58 ? '#6a94ba' : '#23374e';
      ctx.globalAlpha = on > .58 ? .75 : .5; ctx.fillRect(x, y, 22, 15);
    }
    ctx.globalAlpha = 1; ctx.fillStyle = '#152235'; for (let x = 0; x < w; x += 34) ctx.fillRect(x, 0, 4, h);
  });
}
function tower(parent, x, z, width, depth, height, seed) {
  const map = facadeTexture(seed);
  const glass = new THREE.MeshStandardMaterial({ color: 0x667994, map, emissiveMap: map, emissive: 0x7f9ec0, emissiveIntensity: .6, metalness: .65, roughness: .3 });
  const sides = [glass, glass, material(0x1d2b40), material(0x0b1627), glass, glass];
  const mesh = new THREE.Mesh(unit, sides); mesh.scale.set(width, height, depth); mesh.position.set(x, height / 2, z); mesh.castShadow = true; mesh.userData.skipCharacterOutline = true; parent.add(mesh);
  box(parent, [width + .18, .3, depth + .18], [x, height + .15, z], 0x2d3b51);
  box(parent, [width * .44, 1.1, depth * .6], [x, height + .8, z], 0x1b293d);
  return mesh;
}
function lamp(parent, x, z, rotation = 0, height = 4.5) {
  const g = new THREE.Group(); g.position.set(x, .16, z); g.rotation.y = rotation; parent.add(g);
  cylinder(g, [0, 0, 0], [0, height, 0], .065, 0x354052);
  cylinder(g, [0, height, 0], [0, height, 1.15], .055, 0x354052);
  box(g, [.48, .13, .9], [0, height - .06, 1.0], 0xc8bba4, { emissive: 0xffd094, emissiveIntensity: 1.5 }, false);
  const light = new THREE.PointLight(0xffcf98, 25, 10, 2); light.position.set(0, height - .2, 1.05); g.add(light);
  return light;
}
function trafficSignal(parent, x, z, rotation) {
  const g = new THREE.Group(); g.position.set(x, .16, z); g.rotation.y = rotation; parent.add(g);
  cylinder(g, [0, 0, 0], [0, 4.1, 0], .075, 0x323e4e);
  cylinder(g, [0, 4, 0], [3.2, 4, 0], .065, 0x323e4e);
  box(g, [1.5, .47, .32], [2.4, 3.88, 0], 0x121b27);
  [0xff665e, 0x493f32, 0x32453e].forEach((color, i) => sphere(g, [1.9 + i * .46, 3.88, .19], .13, color, { emissive: color, emissiveIntensity: i === 0 ? 1.9 : .1 }, 12));
}
function planter(parent, x, z, scale = 1) {
  const g = new THREE.Group(); g.position.set(x, .16, z); g.scale.setScalar(scale); parent.add(g);
  slab(g, 1.6, 1.6, .6, [0, 0, 0], 0x283842, .3);
  cylinder(g, [0, .6, 0], [.05, 2.6, .02], .085, 0x54524c);
  [[0,2.75,0,.8],[-.5,2.4,.15,.6],[.5,2.55,.2,.65],[0,3.25,0,.63]].forEach(([px,py,pz,r],i) => sphere(g,[px,py,pz],r,[0x254c4d,0x315f58,0x345e53,0x3a6d60][i],{roughness:.95,metalness:0}));
}
function bench(parent, x, z, rotation = 0) {
  const g = new THREE.Group(); g.position.set(x, .16, z); g.rotation.y = rotation; parent.add(g);
  for (let i = 0; i < 4; i++) box(g, [2.0, .08, .12], [0, .48, i * .15 - .22], 0x776253, {}, false);
  box(g, [2.0, .12, .13], [0, .91, -.29], 0x776253);
  for (const px of [-.74,.74]) { box(g,[.11,.5,.6],[px,.25,0],0x303c4e); box(g,[.09,.5,.09],[px,.7,-.28],0x303c4e); }
}

function cityMedia(kind, a, b, brightness = .62, aspect = 1) {
  return new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, kind: { value: kind }, colorA: { value: new THREE.Color(a) }, colorB: { value: new THREE.Color(b) }, brightness: { value: brightness }, aspect: { value: aspect } },
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 vUv;uniform float time;uniform float kind;uniform float brightness;uniform float aspect;uniform vec3 colorA;uniform vec3 colorB;
      void main(){vec2 p=(vUv-.5)*vec2(aspect,1.);float t=time*.23;vec3 col;
      if(kind<.5){float d=length(p-vec2(.08*sin(t),.06*cos(t)));float rings=pow(.5+.5*sin(d*34.-t*3.),8.);col=mix(colorA,colorB,smoothstep(.05,.6,d))*(.12+rings*1.6);}
      else if(kind<1.5){float bands=smoothstep(.35,.65,.5+.5*sin(p.y*16.+p.x*7.-t));float edge=pow(.5+.5*cos(p.y*5.-p.x*9.+t),5.);col=mix(colorA,colorB,bands)*(.18+edge*1.6);}
      else{float moon=1.-smoothstep(.2,.215,length(p-vec2(0.,.12)));float horizon=exp(-abs(p.y+.25-.05*sin(p.x*9.+t))*18.);col=colorB*.12+colorA*moon*1.8+mix(colorA,colorB,.5)*horizon;}
      float trim=step(.025,vUv.x)*step(vUv.x,.975)*step(.018,vUv.y)*step(vUv.y,.982);col*=trim;gl_FragColor=vec4(col*brightness,1.);}`,
  });
}
function mediaPanel(parent, media, { x, y, z, width, height, rotation = 0, kind = 0, a = 0xc49eff, b = 0x62dbec, brightness = .58, double = false }) {
  const g = new THREE.Group();g.position.set(x,y,z);g.rotation.y=rotation;parent.add(g);
  box(g,[width+.28,height+.28,.34],[0,0,0],0x101b29,{metalness:.6,roughness:.3});
  const mat=cityMedia(kind,a,b,brightness,width/height);media.push(mat);
  const front=new THREE.Mesh(new THREE.PlaneGeometry(width,height),mat);front.position.z=.182;front.userData.skipCharacterOutline=true;g.add(front);
  if(double){const back=front.clone();back.position.z=-.182;back.rotation.y=Math.PI;g.add(back);}
  return g;
}
function curvedTower(parent,x,z,height){
  const g=new THREE.Group();g.position.set(x,0,z);parent.add(g);
  const texture=facadeTexture(143);
  const mesh=new THREE.Mesh(new THREE.CylinderGeometry(7.3,9.1,height,32),new THREE.MeshStandardMaterial({color:0x476b77,map:texture,emissiveMap:texture,emissive:0x6699af,emissiveIntensity:.34,metalness:.7,roughness:.23}));mesh.position.y=height/2;mesh.scale.z=.78;mesh.userData.skipCharacterOutline=true;g.add(mesh);
  for(let y=4;y<height;y+=4.4){const ring=new THREE.Mesh(new THREE.TorusGeometry(9.1-y/height*1.8,.065,4,48),material(0x77959e,{metalness:.8,roughness:.3}));ring.rotation.x=Math.PI/2;ring.scale.y=.78;ring.position.y=y;ring.userData.skipCharacterOutline=true;g.add(ring);}
  for(const angle of [-.8,-.3,.2,.7,1.2]){const r=8.8;cylinder(g,[Math.sin(angle)*r,1,Math.cos(angle)*r*.78],[Math.sin(angle)*7.4,height,Math.cos(angle)*7.4*.78],.065,0x397c8b,{emissive:0x337d9e,emissiveIntensity:.4});}
  cylinder(g,[0,height,0],[0,height+3,0],.13,0x536c7f);sphere(g,[0,height+3.2,0],.18,0xc3d7df,{emissive:0xbed8ef,emissiveIntensity:1.2});
}
function steppedTower(parent,x,z){
  const g=new THREE.Group();g.position.set(x,0,z);parent.add(g);
  tower(g,0,0,17,13,34,47);tower(g,-1.8,-1.3,13,10,51,129);tower(g,-3,-2,8.5,8,67,72);
  for(const y of [34,51]){box(g,[18-y*.09,.3,14-y*.06],[-1,y+.35,-.5],0x596774);for(let i=0;i<4;i++)box(g,[1.5,.9,1.2],[-5+i*2,y+.9,-1],0x344552,{metalness:.3});}
}
function shopStack(parent,media,x,z,height,style=0){
  const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=x<0?.16:-.15;parent.add(g);
  const colors=[0x514044,0x394b5c,0x5b5752];box(g,[7,height,7],[0,height/2,0],colors[style%3],{metalness:.12,roughness:.8});
  for(let y=3;y<height;y+=2.8){box(g,[7.3,.16,7.25],[0,y,0],0x77828b);for(const px of [-2.25,0,2.25])box(g,[1.3,1.6,.08],[px,y-1.2,3.56],0x20334d,{emissive:style===2?0x9a8061:0x3a647c,emissiveIntensity:.45,roughness:.3,metalness:.4},false);}
  box(g,[7.8,.2,1.6],[0,1.65,4],0x263746);box(g,[2.1,1.3,1.6],[-1.7,height+.65,0],0x68737c);box(g,[1.4,2.1,1.4],[1.4,height+1.05,-1],0x3c515c);
  cylinder(g,[-3.05,1,3.65],[-3.05,height+1,3.65],.075,0x78949d);
  mediaPanel(g,media,{x:2.1,y:height-2.2,z:3.65,width:1.1,height:3.6,kind:style%3,a:[0xf09bcf,0x7de1e7,0xffcb87][style%3],b:0x6a7de1,brightness:.38});
}

const reflectionShader = {
  name: 'Night wet pavement / actual planar reflection',
  uniforms: { color: { value: new THREE.Color(0x7f7f7f) }, tDiffuse: { value: null }, textureMatrix: { value: new THREE.Matrix4() }, time: { value: 0 }, wetness: { value: .7 }, tint: { value: new THREE.Color(0x101c30) }, aboutStage: { value: 0 }, aboutOrigin: { value: new THREE.Vector2() } },
  vertexShader: 'uniform mat4 textureMatrix;varying vec4 vUv;varying vec2 vGround;varying vec2 vWorldGround;void main(){vUv=textureMatrix*vec4(position,1.);vGround=position.xy;vWorldGround=(modelMatrix*vec4(position,1.)).xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform sampler2D tDiffuse;uniform float time;uniform float wetness;uniform vec3 tint;uniform float aboutStage;uniform vec2 aboutOrigin;varying vec4 vUv;varying vec2 vGround;varying vec2 vWorldGround;
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    void main(){vec2 uv=vUv.xy/vUv.w;float n=sin(vGround.x*3.+sin(vGround.y*2.))*sin(vGround.y*5.+vGround.x);vec2 ripple=vec2(sin(vGround.y*25.+time*.3),cos(vGround.x*20.-time*.2))*.00015;float blur=mix(mix(.00375,.000375,wetness),.00875,aboutStage);vec3 reflection=texture2D(tDiffuse,uv+ripple).rgb*.5;reflection+=texture2D(tDiffuse,uv+vec2(blur,0.)).rgb*.125;reflection+=texture2D(tDiffuse,uv-vec2(blur,0.)).rgb*.125;reflection+=texture2D(tDiffuse,uv+vec2(0.,blur*.7)).rgb*.125;reflection+=texture2D(tDiffuse,uv-vec2(0.,blur*.7)).rgb*.125;
      float surfacePatch=.65+.35*smoothstep(-.7,.8,n);float strength=mix(.11,.73,wetness)*surfacePatch;vec3 col=mix(tint*.23,reflection*.84,strength);float grain=hash(floor(vGround*180.));col*=.93+.11*grain;vec2 p=abs(fract(vGround*1.4)-.5);float joint=1.-smoothstep(.483,.5,max(p.x,p.y));col*=.91+.09*joint;
      if(aboutStage>.5){vec2 q=vWorldGround-aboutOrigin;float pool=exp(-dot(q/vec2(5.8,3.5),q/vec2(5.8,3.5)));float fade=1.-smoothstep(1.1,2.8,length(q/vec2(6.5,4.5)));vec3 pavement=vec3(.007,.010,.018)+vec3(.014,.022,.035)*pool;col=pavement+reflection*.18*pool;col*=.97+.035*grain;gl_FragColor=vec4(col,fade*.92);return;}
      gl_FragColor=vec4(col,1.);}`,
};

function makeAboutPreview(parent, spec) {
  const group = new THREE.Group(); group.name = 'ABOUT / connected team LED';
  group.position.fromArray(spec.screen);
  group.rotation.y = Math.atan2(spec.lookAt[0] - spec.screen[0], spec.lookAt[2] - spec.screen[2]);
  parent.add(group);
  const hardware = createBillboardHardware(group, { width: spec.width, height: spec.height, label: 'ABOUT', index: '02', caption: '팀 소개' });
  const artwork = createAboutBillboardArt();
  const face = new THREE.Mesh(new THREE.PlaneGeometry(spec.width, spec.height), artwork);
  face.name = 'ABOUT / luminous connected team artwork'; face.userData.skipCharacterOutline = true;
  hardware.faceAnchor.add(face);
  return { group, hardware, artwork };
}

function wayfindingPad(parent, spec, direction) {
  const group = new THREE.Group(); group.name = spec.label + ' / approach circle';
  group.position.set(spec.entrance[0], .026, spec.entrance[2]); parent.add(group);
  const fill = new THREE.Mesh(new THREE.CircleGeometry(spec.radius, 72), new THREE.MeshBasicMaterial({ color: 0xbda3ff, transparent: true, opacity: .025, depthWrite: false, toneMapped: false }));
  fill.rotation.x = -Math.PI / 2; fill.userData.skipCharacterOutline = true; group.add(fill);
  const glowMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xbda3ff).multiplyScalar(1.15), transparent: true, opacity: .5, depthWrite: false, toneMapped: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(spec.radius - .035, spec.radius, 96), glowMaterial);
  ring.rotation.x = -Math.PI / 2; ring.position.y = .004; ring.userData.skipCharacterOutline = true; group.add(ring);
  const sign = label(group, direction < 0 ? 'WORKS  ←' : 'ABOUT  →', [0, .012, 0], [3.8, .85], '#cbb6ff', 'rgba(0,0,0,0)');
  sign.material.transparent = true; sign.material.depthWrite = false;
  sign.rotation.x = -Math.PI / 2;
  group.userData.zone = { page: spec.label.toLowerCase(), radius: spec.radius };
  return { group, glowMaterial };
}

/** Ground directions share their endpoints with the actual destination circles. */
export function getPlazaWayfindingRoutes(layout = PLAZA_LAYOUT) {
  const fork = [layout.spawn[0], layout.spawn[2] - 1.4];
  const start = [layout.spawn[0], Math.max(layout.bounds.maxZ + 13, layout.spawn[2] + 14)];
  const branches = ['works', 'about'].map(page => {
    const zone = layout[page], center = [zone.entrance[0], zone.entrance[2]];
    // Enter each ring from its inner edge, keeping the arrowheads legible in
    // the narrow front camera without moving the destinations themselves.
    const approach = [fork[0], center[1] + .55];
    const dx = center[0] - approach[0], dz = center[1] - approach[1], distance = Math.hypot(dx, dz);
    const direction = [dx / distance, dz / distance];
    const clearance = zone.radius + .85;
    const tip = [center[0] - direction[0] * clearance, center[1] - direction[1] * clearance];
    const arrowLength = Math.min(.95, (distance - clearance) * .35);
    const neck = [tip[0] - direction[0] * arrowLength, tip[1] - direction[1] * arrowLength];
    const bend = Math.min(3.0, Math.hypot(neck[0] - fork[0], neck[1] - fork[1]) * .45);
    const control = [neck[0] - direction[0] * bend, neck[1] - direction[1] * bend];
    return { page, center, radius: zone.radius, from: [...fork], control, neck, tip, direction, arrowLength };
  });
  return { start, fork, branches, lineWidth: .26, arrowWidth: .95, height: .025 };
}

function makePlazaWayfindingPaint(parent) {
  const routes = getPlazaWayfindingRoutes();
  const guide = new THREE.Group(); guide.name = 'Plaza / single solid Y floor guide';
  guide.position.y = routes.height;
  guide.userData.skipCharacterOutline = true;
  guide.userData.wayfinding = routes;
  parent.add(guide);
  const paint = new THREE.MeshBasicMaterial({
    color: 0x9faeab, transparent: true, opacity: .035, depthWrite: false,
    toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  function face(name, points, indices) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points.flatMap(([x, z]) => [x, 0, z]), 3));
    geometry.setIndex(indices); geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, paint); mesh.name = name;
    mesh.userData.skipCharacterOutline = true; guide.add(mesh);
  }
  function stripe(name, from, to) {
    const dx = to[0] - from[0], dz = to[1] - from[1], length = Math.hypot(dx, dz);
    const nx = -dz / length * routes.lineWidth / 2, nz = dx / length * routes.lineWidth / 2;
    face(name, [[from[0] + nx, from[1] + nz], [to[0] + nx, to[1] + nz],
      [to[0] - nx, to[1] - nz], [from[0] - nx, from[1] - nz]], [0, 1, 2, 0, 2, 3]);
  }
  stripe('Ground guide / one continuous stem', routes.start, routes.fork);
  for (const branch of routes.branches) {
    const points = [], indices = [], steps = 24;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, inverse = 1 - t;
      const x = inverse * inverse * branch.from[0] + 2 * inverse * t * branch.control[0] + t * t * branch.neck[0];
      const z = inverse * inverse * branch.from[1] + 2 * inverse * t * branch.control[1] + t * t * branch.neck[1];
      const tx = inverse * (branch.control[0] - branch.from[0]) + t * (branch.neck[0] - branch.control[0]);
      const tz = inverse * (branch.control[1] - branch.from[1]) + t * (branch.neck[1] - branch.control[1]);
      const length = Math.hypot(tx, tz), nx = -tz / length * routes.lineWidth / 2, nz = tx / length * routes.lineWidth / 2;
      points.push([x + nx, z + nz], [x - nx, z - nz]);
      if (i) { const a = (i - 1) * 2, b = i * 2; indices.push(a, b, b + 1, a, b + 1, a + 1); }
    }
    face('Ground guide / ' + branch.page + ' continuous branch', points, indices);
    const nx = -branch.direction[1] * routes.arrowWidth / 2, nz = branch.direction[0] * routes.arrowWidth / 2;
    face('Ground guide / ' + branch.page + ' flat arrowhead', [branch.tip,
      [branch.neck[0] - nx, branch.neck[1] - nz], [branch.neck[0] + nx, branch.neck[1] + nz]], [0, 1, 2]);
  }
  return guide;
}

function createAboutCity(scene) {
  const group = new THREE.Group();
  group.name = 'ABOUT / quiet city street in three depth layers';
  group.visible = false;
  group.userData.skipCharacterOutline = true;
  scene.add(group);
  const facade = canvasTexture(256, 512, (ctx, w, h) => {
    ctx.fillStyle = '#0d1727'; ctx.fillRect(0, 0, w, h);
    let seed = 9137;
    const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    for (let x = 9; x < w; x += 25) for (let y = 10; y < h; y += 29) {
      const light = random();
      ctx.fillStyle = light > .89 ? '#607078' : light > .69 ? '#354e66' : '#15253a';
      ctx.fillRect(x, y, 12, 15);
    }
    ctx.fillStyle = '#0a1320';
    for (let x = 0; x < w; x += 25) ctx.fillRect(x, 0, 3, h);
  });
  const matrix = new THREE.Matrix4(), layers = [];
  const specs = [
    { z:-43, speed:.09, tint:0x6b7990, buildings:[[-41,8,10,7],[-28,8,15,7],[-14,10,12,7],[1,7,18,7],[15,11,13,8],[31,9,16,7],[44,7,11,6]] },
    { z:-25, speed:.22, tint:0x8292ac, buildings:[[-39,8,7,6],[-26,9,10,7],[-12,7,6,6],[0,9,8,7],[14,8,11,7],[27,11,7,7],[42,8,9,7]] },
    { z:-13, speed:.40, tint:0xa0adc1, buildings:[[-42,7,7,6],[-29,7,9,5],[-17,6,6,6],[17,7,8,6],[30,8,6,6],[43,7,10,6]] },
  ];
  for (const spec of specs) {
    const material = new THREE.MeshBasicMaterial({ map:facade, color:spec.tint, fog:true });
    const mesh = new THREE.InstancedMesh(unit, material, spec.buildings.length);
    mesh.name = `ABOUT / architecture depth ${-spec.z}`;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    group.add(mesh); layers.push({ ...spec, mesh });
  }
  let lastTime = null, travelTime = 0;
  return {
    group,
    reset(){ lastTime = null; travelTime = 0; },
    update(time, motion=true){
      if (!group.visible) { lastTime = null; return; }
      if (lastTime !== null && motion) travelTime += Math.max(0, time - lastTime);
      lastTime = time;
      for (const layer of layers) {
        const travel = travelTime * layer.speed;
        for (const [i, [x, width, height, depth]] of layer.buildings.entries()) {
          // Wrap well outside the view. Closer blocks pass slightly faster,
          // giving the fixed run a street rather than a cutout backdrop.
          const px = THREE.MathUtils.euclideanModulo(x - travel + 48, 96) - 48;
          matrix.makeScale(width, height, depth);
          matrix.setPosition(px, height / 2, layer.z);
          layer.mesh.setMatrixAt(i, matrix);
        }
        layer.mesh.instanceMatrix.needsUpdate = true;
      }
    },
  };
}

export function createNightWorld(scene, renderer) {
  const group = new THREE.Group(); group.name = 'YOURS012 / compact city square'; scene.add(group);
  group.userData.layout = { footprint: [90, 84], walkBounds: { ...PLAZA_LAYOUT.bounds }, openPlayArea: { minX: -8, maxX: 8, minZ: 1, maxZ: 17 } };
  const floor = new Reflector(new THREE.PlaneGeometry(90, 84), { color: 0x7f7f7f, textureWidth: 1536, textureHeight: 1024, clipBias: .003, multisample: 2, shader: reflectionShader });
  floor.name = 'Compact wet-pavement square / 90 by 84 metres';
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, .005, -4); floor.userData.skipCharacterOutline = true;
  floor.material.uniforms.wetness.value = .15; group.add(floor);
  const aboutCity = createAboutCity(scene);

  // All raised sidewalks and furniture stay outside the playable square.
  slab(group, 8, 65, .16, [-31, -.01, -7], 0x2b303b, .25);
  slab(group, 8, 65, .16, [31, -.01, -7], 0x2b303b, .25);
  slab(group, 26, 8, .16, [-19, -.01, 28], 0x2e303a, .25);
  slab(group, 26, 8, .16, [19, -.01, 28], 0x2e303a, .25);
  for (const side of [-1, 1]) slab(group, .38, 50, .36, [side * 27.3, -.01, -4], 0x303441, .14);
  const paint = { roughness: .45, metalness: .08, emissive: 0x3c3650, emissiveIntensity: .12 };
  makePlazaWayfindingPaint(group);
  for (const side of [-1, 1]) for (let z = -24; z < 22; z += 4.8) box(group, [.07, .012, 2.2], [side * 26.1, .022, z], 0x9a937c, paint, false);

  const landmark = new THREE.Group(); landmark.name = 'Main IT EXPERTS / compact curved landmark';
  landmark.position.fromArray(PLAZA_LAYOUT.main.position); landmark.scale.setScalar(PLAZA_LAYOUT.main.scale); group.add(landmark);
  const base = new THREE.Mesh(roundedFootprint(30, 13, 3, 7.4), material(0x23344b, { roughness: .3, metalness: .65 }));
  base.position.z = -15.5; base.castShadow = true; landmark.add(base);
  const shell = new THREE.Mesh(roundedFootprint(30.1, 13.1, 3.05, 9.1), material(0x091424, { roughness: .3, metalness: .65 }));
  shell.position.set(0, 7.4, -15.5); shell.castShadow = true; landmark.add(shell);
  for (let x = -11.6; x <= 12; x += 1.55) {
    box(landmark, [1.38, 5.4, .06], [x, 3.9, -8.94], 0x283f54, { emissive: 0x19324a, emissiveIntensity: .45, roughness: .19, metalness: .65 }, false);
    box(landmark, [.08, 6.8, .13], [x - .73, 3.6, -8.87], 0x7b8c9b, { roughness: .35, metalness: .75 }, false);
  }
  for (const y of [1.2, 3.5, 5.8, 7.25]) box(landmark, [24, .1, .15], [0, y, -8.82], 0x81909f, { metalness: .7, roughness: .3 }, false);
  const screen = new THREE.Mesh(makeBillboardGeometry(), billboardMaterial());
  screen.name = 'Live curved LED / lavender IT EXPERTS'; screen.userData.skipCharacterOutline = true; screen.material.uniforms.art.value = 1; landmark.add(screen);
  box(landmark, [9, .22, 2.1], [-1.3, 3, -7.7], 0x33455a, { metalness: .7, roughness: .25 });
  for (const x of [-5.2, 2.7]) cylinder(landmark, [x, .17, -6.8], [x, 2.9, -6.8], .07, 0x8998aa, { metalness: .8, roughness: .2 });
  for (const x of [-3.5, -1.75, 0, 1.75, 3.5]) box(landmark, [1.55, 2.5, .1], [x, 1.6, -8.76], 0x19283b, { roughness: .15, metalness: .6 }, false);

  // WORKS owns its live page and hardware; ABOUT shares that hardware language.
  const aboutDisplay = makeAboutPreview(group, PLAZA_LAYOUT.about);
  const aboutPanel = aboutDisplay.group;
  const approaches = [wayfindingPad(group, PLAZA_LAYOUT.works, -1), wayfindingPad(group, PLAZA_LAYOUT.about, 1)];

  // Short streets enclose the square while leaving the camera-to-board triangles
  // x[-22,0]/[0,22], z[-16,8] and the central run/jump area free of solid props.
  const media = [];
  const leftSteps = new THREE.Group(); leftSteps.name = 'West stepped office / outer ring'; leftSteps.position.set(-33, 0, -29); leftSteps.scale.setScalar(.58); group.add(leftSteps); steppedTower(leftSteps, 0, 0);
  curvedTower(group, 34, -30, 35);
  const buildings = [
    [-33, -12, 8, 8, 27, 12], [-34, 5, 8, 9, 34, 28], [-33, 24, 9, 8, 21, 35],
    [33, -11, 8, 8, 23, 49], [34, 8, 8, 8, 37, 55], [32, 27, 9, 8, 24, 63],
    [-23, -38, 9, 8, 30, 76], [-9, -42, 9, 5, 42, 84], [7, -42, 11, 5, 34, 92], [25, -38, 9, 8, 28, 105],
    [-17, 29, 9, 8, 28, 113], [17, 29, 9, 8, 32, 124], [-3, 39, 11, 4, 31, 136], [10, 38, 8, 4, 41, 148],
    [-40, -28, 6, 7, 22, 159], [40, -8, 6, 7, 30, 167], [-40, 15, 6, 7, 18, 178], [40, 24, 6, 7, 19, 186],
  ];
  buildings.forEach(([x, z, width, depth, height, seed]) => { const building = tower(group, x, z, width, depth, height, seed); building.name = 'Outer-ring glass office / ' + seed; });
  for (const side of [-1, 1]) for (const [i, z] of [-21, -3, 15].entries()) {
    const street = new THREE.Group(); street.name = (side < 0 ? 'West' : 'East') + ' / low street frontage ' + i;
    street.position.set(side * 30.7, 0, z); street.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2; group.add(street);
    shopStack(street, media, 0, 0, [12, 16, 10][i], (i + (side > 0 ? 1 : 0)) % 3);
  }
  for (const side of [-1, 1]) {
    const rearShop = new THREE.Group(); rearShop.name = 'South street frontage / ' + side;
    rearShop.position.set(side * 20, 0, 26.7); rearShop.rotation.y = Math.PI; group.add(rearShop);
    shopStack(rearShop, media, 0, 0, side < 0 ? 13 : 16, side < 0 ? 2 : 1);
    for (const z of [-21, -8, 6, 20]) planter(group, side * 28.2, z, .85);
    bench(group, side * 28.1, 12, side < 0 ? Math.PI / 2 : -Math.PI / 2);
    bench(group, side * 27.9, -17, side < 0 ? Math.PI / 2 : -Math.PI / 2);
    trafficSignal(group, side * 27.8, 23, side < 0 ? Math.PI / 2 : -Math.PI / 2);
  }
  // The rear centre remains a small camera street rather than a wall at z=28.
  for (const x of [-12, 12]) planter(group, x, 25.6, .9);
  const lamps = [
    lamp(group, -27, -2, -Math.PI / 2), lamp(group, 27, -2, Math.PI / 2),
    lamp(group, -27, 18, -Math.PI / 2), lamp(group, 27, 18, Math.PI / 2),
    lamp(group, -10.5, 27.5, Math.PI), lamp(group, 10.5, 27.5, Math.PI),
  ];
  const blueLight = new THREE.PointLight(PALETTES.amber.a, 95, 26, 2); blueLight.position.set(-9, 8, -9); group.add(blueLight);
  const pinkLight = new THREE.PointLight(PALETTES.amber.b, 80, 24, 2); pinkLight.position.set(12, 7, -9); group.add(pinkLight);
  const frontFill = new THREE.DirectionalLight(0x96b3d3, .8); frontFill.position.set(8, 10, 18); group.add(frontFill);
  let disposed = false;
  return {
    group, floor, screen, gradient: band, aboutPanel, aboutCity:aboutCity.group,
    update(time, { motion=true } = {}) {
      if (disposed) return;
      aboutCity.update(time, motion);
      screen.material.uniforms.time.value = time; floor.material.uniforms.time.value = time;
      aboutDisplay.artwork.uniforms.time.value = time; aboutDisplay.hardware.update(time);
      media.forEach((mat, i) => { mat.uniforms.time.value = time + i * 5.7; });
      approaches.forEach(({ glowMaterial }, i) => { glowMaterial.opacity = .46 + .07 * Math.sin(time * 1.5 + i * .7); });
    },
    setWetness(value) { floor.material.uniforms.wetness.value = THREE.MathUtils.clamp(value, 0, 1); },
    setArt(value) { screen.material.uniforms.art.value = value; },
    setAboutStage(active, origin) {
      // The editorial ABOUT view supplies its own heading; the landmark
      // returns when the shared plaza is visible again.
      aboutDisplay.hardware.setLabelVisible(!active);
      // Reuse the existing reflector and its render target; ABOUT adds no
      // second reflection buffer to the mobile scene.
      (active ? scene : group).add(floor);
      aboutCity.group.visible = !!active;
      if (active) {
        aboutCity.reset();
        if (origin) aboutCity.group.position.copy(origin).setY(0);
      }
      floor.material.uniforms.aboutStage.value = active ? 1 : 0;
      if (origin) floor.material.uniforms.aboutOrigin.value.set(origin.x, origin.z);
      floor.material.transparent = !!active;
      floor.material.depthWrite = !active;
      floor.material.needsUpdate = true;
    },
    setPalette(key) {
      const p = PALETTES[key] || PALETTES.amber;
      screen.material.uniforms.colorA.value.set(p.a); screen.material.uniforms.colorB.value.set(p.b);
      blueLight.color.set(p.a); pinkLight.color.set(p.b); floor.material.uniforms.tint.value.set(p.fog);
      lamps.forEach(light => light.color.set(p.lamp));
      scene.background = new THREE.Color(p.sky); scene.fog = new THREE.Fog(p.fog, 38, 120);
    },
    dispose() {
      if (disposed) return; disposed = true;
      group.add(floor);
      group.add(aboutCity.group);
      const geometries = new Set(), materials = new Set(), textures = new Set(), sharedMaterials = new Set(materialCache.values());
      group.traverse(object => {
        if (object.isInstancedMesh) object.dispose();
        if (object.geometry && object.geometry !== unit) geometries.add(object.geometry);
        const objectMaterials = Array.isArray(object.material) ? object.material : object.material ? [object.material] : [];
        objectMaterials.forEach(mat => {
          if (!sharedMaterials.has(mat) && mat !== floor.material) materials.add(mat);
          Object.values(mat).forEach(value => { if (value?.isTexture && value !== band) textures.add(value); });
          Object.values(mat.uniforms || {}).forEach(uniform => { if (uniform.value?.isTexture && uniform.value !== band) textures.add(uniform.value); });
        });
      });
      textures.delete(floor.getRenderTarget().texture); floor.dispose();
      geometries.forEach(resource => resource.dispose()); materials.forEach(resource => resource.dispose()); textures.forEach(resource => resource.dispose());
      group.removeFromParent();
    },
  };
}
