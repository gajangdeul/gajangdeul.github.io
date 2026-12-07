import * as THREE from 'three';

const INK = '#10131f';
const LAVENDER = '#bba5ed';
const PAPER = '#d9d6e4';
const PIXEL_FAMILY = '"Gajangdeul Pixel"';
const SANS = `${PIXEL_FAMILY},Impact,"Arial Black",sans-serif`;
const KOREAN = `${PIXEL_FAMILY},-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic",sans-serif`;
const MONO = `${PIXEL_FAMILY},ui-monospace,"SFMono-Regular",Consolas,monospace`;
let pixelFontReady = false;
let pixelFontsPromise;

function ensurePixelFonts() {
  if (pixelFontsPromise) return pixelFontsPromise;
  if (typeof FontFace !== 'function' || !document.fonts) return Promise.resolve(false);
  document.documentElement.dataset.billboardFont = 'loading';
  const files = [['Galmuri11.woff2', '400']];
  pixelFontsPromise = Promise.all(files.map(([file, weight]) => {
    const url = new URL('./assets/fonts/galmuri/' + file, import.meta.url).href;
    const face = new FontFace('Gajangdeul Pixel', `url("${url}") format("woff2")`, { weight, style: 'normal', display: 'swap' });
    return face.load().then(loaded => { document.fonts.add(loaded); return loaded; });
  })).then(() => {
    pixelFontReady = true;
    document.documentElement.dataset.billboardFont = 'galmuri11';
    document.documentElement.dataset.billboardFontWeight = '400';
    return true;
  }).catch(() => {
    document.documentElement.dataset.billboardFont = 'readable-fallback';
    return false;
  });
  return pixelFontsPromise;
}

function type(ctx, value, x, baseline, size, color = PAPER, family = MONO) {
  const fontSize = pixelFontReady ? Math.max(12, Math.round(size / 12) * 12) : size;
  ctx.font = `400 ${fontSize}px ${family}`;
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(value, x, baseline);
}

function fitted(ctx, value, x, baseline, maxWidth, size, color, family = KOREAN, expand = 1) {
  ctx.save();
  let fontSize = pixelFontReady ? Math.max(12, Math.floor(size / 12) * 12) : size;
  ctx.font = `400 ${fontSize}px ${family}`;
  // Galmuri's twelve-pixel em is enlarged by integer multiples: its real
  // Hangul grid stays crisp, without stretching or approximating glyphs.
  if (pixelFontReady) {
    while (fontSize > 12 && ctx.measureText(value).width > maxWidth) {
      fontSize -= 12; ctx.font = `400 ${fontSize}px ${family}`;
    }
  }
  const natural = Math.max(1, ctx.measureText(value).width);
  const scale = pixelFontReady ? 1 : Math.min(expand, maxWidth / natural);
  ctx.translate(x, baseline);
  ctx.scale(scale, 1);
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(value, 0, 0);
  const font = ctx.font;
  ctx.restore();
  return { font, fontSize, scale };
}

const MAIN_PUNCTUATION_PHASES = Object.freeze([
  { suffix: '.', seconds: 1.4, stage: 'IDEA' },
  { suffix: '…', seconds: 1.1, stage: 'IDEA' },
  { suffix: '!', seconds: 1.2, stage: 'DECISION' },
  { suffix: '!!', seconds: .8, stage: 'ACTION' },
  { suffix: '!', seconds: 3.5, stage: 'ACTION' },
]);
const MAIN_PUNCTUATION_SECONDS = MAIN_PUNCTUATION_PHASES.reduce((sum, phase) => sum + phase.seconds, 0);

export function sampleMainPunctuation(time = 0, motion = true) {
  if (!motion) {
    const index = MAIN_PUNCTUATION_PHASES.length - 1, phase = MAIN_PUNCTUATION_PHASES[index];
    return { ...phase, index, age: phase.seconds };
  }
  let age = ((time % MAIN_PUNCTUATION_SECONDS) + MAIN_PUNCTUATION_SECONDS) % MAIN_PUNCTUATION_SECONDS;
  for (let index = 0; index < MAIN_PUNCTUATION_PHASES.length; index++) {
    const phase = MAIN_PUNCTUATION_PHASES[index];
    if (age < phase.seconds || index === MAIN_PUNCTUATION_PHASES.length - 1) return { ...phase, index, age };
    age -= phase.seconds;
  }
}

function drawMainPunctuation(ctx, phase, x, baseline, layout) {
  ctx.save(); ctx.font = layout.font; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  const prefixWidth = ctx.measureText('작동하게').width;
  const suffixX = x + prefixWidth * layout.scale;
  const maximum = ctx.measureText('!!');
  const maxSpan = Math.max(maximum.width, maximum.actualBoundingBoxRight || 0);
  const gridAscent = layout.fontSize * 11 / 12, padding = 8;
  const left = suffixX - padding, right = suffixX + maxSpan * layout.scale + padding;
  const top = baseline - gridAscent - padding, bottom = baseline + padding;
  let fontSize = layout.fontSize;
  // Galmuri's ellipsis has a full Hangul advance. Use its actual regular
  // glyph at an integer twelve-pixel size to fit the unchanged two-! slot.
  while (fontSize > 12 && ctx.measureText(phase.suffix).width > maxSpan) {
    fontSize -= 12; ctx.font = layout.font.replace(/[\d.]+px/, `${fontSize}px`);
  }
  const metrics = ctx.measureText(phase.suffix);
  let suffixBaseline = baseline;
  if (fontSize !== layout.fontSize) {
    suffixBaseline = baseline - gridAscent / 2 + ((metrics.actualBoundingBoxAscent || 0) - (metrics.actualBoundingBoxDescent || 0)) / 2;
  }
  ctx.translate(suffixX, suffixBaseline); ctx.scale(layout.scale, 1);
  ctx.fillStyle = LAVENDER; ctx.fillText(phase.suffix, 0, 0);
  const font = ctx.font; ctx.restore();
  return { suffixX, maxSpan: maxSpan * layout.scale, fontSize,
    rectangle: [(left + right) / 2, (top + bottom) / 2, (right - left) / 2, (bottom - top) / 2],
    render: { suffix: phase.suffix, drawX: suffixX, baseline: suffixBaseline, font, advance: metrics.width * layout.scale,
      inkLeft: suffixX - (metrics.actualBoundingBoxLeft || 0) * layout.scale,
      inkRight: suffixX + (metrics.actualBoundingBoxRight || metrics.width) * layout.scale,
      inkTop: suffixBaseline - (metrics.actualBoundingBoxAscent || 0),
      inkBottom: suffixBaseline + (metrics.actualBoundingBoxDescent || 0) } };
}

function drawMainStageGuide(ctx, stage) {
  let x = 1435;
  for (const token of ['IDEA', ' > ', 'DECISION', ' > ', 'ACTION']) {
    type(ctx, token, x, 745, 24, token === stage ? '#18ff4e' : '#84778f');
    x += ctx.measureText(token).width;
  }
}

function rule(ctx, x, y, width, color = '#d9d6e42b') {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, width, 1.5);
}

function mainPoster(canvas, phase = sampleMainPunctuation()) {
  const ctx = canvas.getContext('2d');
  const front = 1995, edge = 64;
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  // The 65% front face carries one message. The return face is a separate module.
  type(ctx, 'PRODUCT / DESIGN / ENGINEERING', edge, 58, 25, '#9c91b4');
  fitted(ctx, '생각을', 48, 345, front - 112, 288, PAPER, KOREAN, 1.2);
  const secondLine = fitted(ctx, '작동하게', 48, 659, front - 112, 288, LAVENDER, KOREAN, 1.1);
  const focus = drawMainPunctuation(ctx, phase, 48, 659, secondLine);
  rule(ctx, edge, 700, front - edge * 2);
  type(ctx, '기획 · 디자인 · 개발', edge, 749, 35, '#bab1cf', KOREAN);
  drawMainStageGuide(ctx, phase.stage);

  ctx.fillStyle = LAVENDER;
  ctx.fillRect(front + 12, 0, canvas.width - front - 12, canvas.height);
  type(ctx, 'FROM IDEA TO PRODUCT', front + 74, 58, 24, '#433953');
  fitted(ctx, 'BUILD', front + 58, 440, 920, 345, INK, SANS, 1.2);
  rule(ctx, front + 74, 588, 916, '#342c4730');
  type(ctx, '만드는 일에 집중합니다.', front + 74, 655, 48, '#282134', KOREAN);
  type(ctx, 'STRATEGY / DESIGN / DEVELOPMENT', front + 74, 730, 23, '#51465f');
  return focus;
}

function pixelFrame(ctx, x, y, width, height, color, line = 4) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, width, line); ctx.fillRect(x, y + height - line, width, line);
  ctx.fillRect(x, y, line, height); ctx.fillRect(x + width - line, y, line, height);
}

function teamPixelIcon(ctx, kind, x, y) {
  const cell = 12, square = (a, b, w = 1, h = 1) => ctx.fillRect(x + a * cell, y + b * cell, w * cell, h * cell);
  ctx.fillStyle = LAVENDER;
  if (kind === 'code') {
    [4, 3, 2, 1, 0, 0, 1, 2, 3, 4].forEach((left, row) => { square(left, row + 3, 2); square(14 - left, row + 3, 2); });
    [9, 9, 8, 8, 7, 7, 6, 6].forEach((column, row) => square(column, row + 4));
  } else if (kind === 'nodes') {
    square(2, 2, 12); square(7, 2, 1, 12); square(2, 13, 12);
    for (const [column, row] of [[1, 1], [12, 1], [6, 7], [1, 12], [12, 12]]) square(column, row, 3, 3);
  } else if (kind === 'layout') {
    pixelFrame(ctx, x, y + cell, 16 * cell, 13 * cell, LAVENDER, cell);
    square(1, 4, 14); square(7, 5, 1, 7);
    ctx.fillStyle = INK; square(8, 7, 8, 9);
    ctx.fillStyle = LAVENDER;
    ['#.....', '##....', '###...', '####..', '#####.', '###...', '#.##..', '..##..'].forEach((row, j) => {
      [...row].forEach((value, i) => { if (value === '#') square(9 + i, 8 + j); });
    });
  } else {
    pixelFrame(ctx, x + 3 * cell, y, 10 * cell, 16 * cell, LAVENDER, cell);
    square(6, 1, 4); square(5, 5, 6); square(5, 7, 5); square(5, 9, 6); square(7, 13, 2);
  }
}

function aboutPoster(canvas) {
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = INK; ctx.fillRect(0, 0, canvas.width, canvas.height);
  pixelFrame(ctx, 36, 36, 1848, 1008, '#bba5ed80');
  ctx.fillStyle = '#1c1b2c'; ctx.fillRect(40, 40, 1840, 116);
  type(ctx, '가장들 / TEAM', 80, 128, 72, PAPER, KOREAN);
  type(ctx, 'EXPERTISE / TEAM', 1440, 110, 24, '#a99ac5');
  rule(ctx, 40, 156, 1840, '#bba5ed80');
  type(ctx, '깊은 경험, 확실한 실행.', 80, 230, 48, '#bfb6d3', KOREAN);
  const fields = [
    { tag: '[LEAD]', label: '테크리드', caption: 'TECH LEAD', icon: 'code' },
    { tag: '[SYSTEM]', label: '백엔드 · AI', caption: 'BACKEND / AI', icon: 'nodes' },
    { tag: '[PRODUCT]', label: '기획 · 디자인', caption: 'PLAN / DESIGN', icon: 'layout' },
    { tag: '[APP]', label: 'Flutter', caption: 'FLUTTER APP', icon: 'phone' },
  ];
  fields.forEach((field, index) => {
    const x = 80 + index % 2 * 896, y = 280 + Math.floor(index / 2) * 324;
    ctx.fillStyle = '#141722'; ctx.fillRect(x, y, 864, 292);
    pixelFrame(ctx, x, y, 864, 292, '#bba5ed66');
    type(ctx, field.tag, x + 24, y + 38, 24, '#9284ab');
    ctx.fillStyle = '#bba5ed33'; ctx.fillRect(x + 24, y + 52, 816, 2);
    teamPixelIcon(ctx, field.icon, x + 56, y + 64);
    type(ctx, field.label, x + 300, y + 140, 60, PAPER, KOREAN);
    type(ctx, field.caption, x + 300, y + 196, 24, '#a89ac3');
    type(ctx, 'CAPABILITY', x + 300, y + 252, 24, '#81758f');
  });
  rule(ctx, 80, 944, 1760, '#bba5ed66');
  type(ctx, 'EXPERTISE / TEAM  ·  ILLUSTRATION', 80, 1004, 24, '#9486aa');
  type(ctx, 'READY / CONNECTED', 1280, 1004, 24, '#aba0be');
  for (let index = 0; index < 4; index++) pixelFrame(ctx, 1656 + index * 36, 976, 24, 24, '#bba5ed80');
}

function textureFrom(kind, onFocus) {
  const canvas = document.createElement('canvas');
  canvas.width = kind === 0 ? 3072 : 1920;
  canvas.height = kind === 0 ? 768 : 1080;
  let phase = sampleMainPunctuation(), disposed = false;
  const draw = () => {
    canvas.getContext('2d').imageSmoothingEnabled = false;
    const focus = kind === 0 ? mainPoster(canvas, phase) : aboutPoster(canvas);
    if (focus) onFocus?.(focus);
  };
  draw();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false; texture.anisotropy = 1;
  texture.name = kind === 0 ? 'Pixel DOS / thought, decision, action' : 'Pixel DOS / expertise team roster';
  if (kind === 0) texture.userData.punctuation = { index: phase.index, suffix: phase.suffix, stage: phase.stage };
  texture.addEventListener('dispose', () => { disposed = true; });
  ensurePixelFonts().then(ready => {
    if (!ready || disposed) return;
    draw(); texture.needsUpdate = true;
  });
  return { texture, setPhase(next) {
    if (kind !== 0 || disposed || next.index === phase.index) return false;
    phase = next;
    draw(); texture.needsUpdate = true;
    texture.userData.punctuation = { index: phase.index, suffix: phase.suffix, stage: phase.stage };
    return true;
  } };
}

const VERTEX = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const FRAGMENT = `
uniform sampler2D posterMap;
uniform float time,art,kind,motionAllowed;
uniform vec3 colorA,colorB;
uniform vec2 ledResolution;
uniform vec4 cursorFocus;
uniform float punctuationAge;
varying vec2 vUv;
vec4 ribbonLoop(vec2 point,float t,float plate){
  // An analytic, shaded inflated loop: no raymarch or extra texture upload.
  float angle=.24*sin(t*.72+plate*.9);
  float c=cos(angle),s=sin(angle);
  vec2 q=mat2(c,-s,s,c)*point;
  float tilt=.64+.21*sin(t*.84+plate*.8);
  q.y/=tilt;
  float radius=length(q);
  float around=atan(q.y,q.x);
  float tube=.205+.035*sin(around*2.-t*.96);
  float distance=radius-.66;
  float aa=max(fwidth(distance),.006);
  float alpha=1.-smoothstep(tube-aa,tube+aa,abs(distance));
  if(alpha<.002)return vec4(0.);
  float z=sqrt(max(0.,tube*tube-distance*distance));
  vec2 direction=q/max(radius,.0001);
  vec3 normal=normalize(vec3(direction.x*distance,direction.y*distance/tilt,z));
  vec3 light=normalize(vec3(-.5,.75,1.25));
  float diffuse=max(0.,dot(normal,light));
  float specular=pow(max(0.,dot(normal,normalize(light+vec3(0.,0.,1.)))),32.);
  float sheen=pow(1.-max(0.,normal.z),2.6);
  float paint=.5+.5*sin(around*1.8-t*.82);
  vec3 lavender=mix(vec3(.64,.47,.88),vec3(.43,.30,.67),plate);
  vec3 ice=mix(vec3(.48,.76,.79),vec3(.29,.58,.64),plate);
  vec3 color=mix(lavender,ice,paint*.52)*(.31+.65*diffuse);
  color+=vec3(.77,.88,.94)*specular*.34;
  color+=vec3(.20,.22,.32)*sheen*.22;
  return vec4(min(color,vec3(.94)),alpha);
}
float blockCursor(vec2 p,vec2 halfSize){
  vec2 edge=halfSize-abs(p);
  vec2 aa=max(fwidth(p),vec2(.8));
  return smoothstep(-aa.x,aa.x,edge.x)*smoothstep(-aa.y,aa.y,edge.y);
}
void main(){
  // Approved typography is sampled without any UV distortion or glitch.
  vec3 col=texture2D(posterMap,vUv).rgb;
  float ink=max(col.r,max(col.g,col.b));
  float printedInk=ink;
  float t=time*motionAllowed;
  vec2 plateSize=kind<.5?vec2(3072.,768.):vec2(1920.,1080.);
  vec2 pixel=vec2(vUv.x,1.-vUv.y)*plateSize;
  if(kind>.5){
    // A roster, not another slogan: four expertise modules tick in sequence.
    // This is an illustrated capability map, never a live presence indicator.
    float selected=mod(floor(t/1.2),4.);
    vec2 origin=vec2(80.+mod(selected,2.)*896.,280.+floor(selected/2.)*324.);
    vec2 local=pixel-origin;
    float card=step(0.,local.x)*step(local.x,864.)*step(0.,local.y)*step(local.y,292.);
    float inner=step(5.,local.x)*step(local.x,859.)*step(5.,local.y)*step(local.y,287.);
    vec3 terminalGreen=vec3(.094,1.,.306);
    col=mix(col,terminalGreen,card*(1.-inner)*.76);
    float iconArea=step(56.,local.x)*step(local.x,248.)*step(64.,local.y)*step(local.y,256.);
    float iconInk=smoothstep(.20,.52,printedInk);
    col=mix(col,terminalGreen,iconArea*iconInk*.88);
    vec2 pip=pixel-vec2(1656.+selected*36.,976.);
    float activePip=step(0.,pip.x)*step(pip.x,24.)*step(0.,pip.y)*step(pip.y,24.);
    col=mix(col,terminalGreen,activePip*.95);
  }else{
    // The product board keeps its independent shaded pixel object and cursor.
    vec2 center=vec2(1660.+30.*sin(t*.65),242.+15.*cos(t*.81));
    float scale=235.;
    float clearPaper=(1.-smoothstep(.14,.36,ink))*(1.-smoothstep(1940.,1990.,pixel.x));
  // The shaded background object keeps its original depth/motion, rendered
  // on a coarse pixel grid like an early DOS demo rather than smooth plastic.
  vec2 sculpturePixel=floor(pixel/12.)*12.+6.;
  vec2 objectPoint=(sculpturePixel-center)/(scale*(1.+.035*sin(t*.7)));
  vec4 sculpture=ribbonLoop(objectPoint,t,kind);
  col=mix(col,sculpture.rgb,sculpture.a*clearPaper);
  // The editorial focus stays at the measured end-of-sentence slot.
  // Only punctuation changes; one short hard blink marks each edit.
  vec2 cursorPoint=pixel-cursorFocus.xy;
  float cursor=blockCursor(cursorPoint,cursorFocus.zw);
  float blink=motionAllowed>.5?step(.08,punctuationAge):1.;
  float typeMask=smoothstep(.23,.54,printedInk);
  vec3 cursorColor=vec3(.094,1.,.306);
  vec3 reversedType=vec3(.055,.067,.105);
  vec3 negativeType=mix(cursorColor,reversedType,typeMask);
  col=mix(col,negativeType,cursor*blink*.94);
  }
  col*=.985+.015*step(.5,fract(pixel.y/4.));
  // Moderate diode luminance keeps type and material shading intact.
  ink=max(col.r,max(col.g,col.b));
  float core=smoothstep(.10,.68,ink);
  float coreEmission=kind<.5?1.06:1.03;
  col*=mix(.94,coreEmission,core);
  vec2 ledUv=vUv*ledResolution;
  vec2 cell=fract(ledUv)-.5;
  vec2 footprint=fwidth(ledUv);
  float resolved=1.-smoothstep(.45,1.3,max(footprint.x,footprint.y));
  float diode=exp(-dot(cell,cell)*12.);
  float ledMask=mix(.97,.91+.12*diode,resolved);
  col*=mix(1.,ledMask,core);
  gl_FragColor=vec4(col,1.);
}`;

function createArt(kind) {
  const reducedMotion = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  const cursorFocus = new THREE.Vector4(0, 0, 1, 1);
  const artwork = textureFrom(kind, focus => { cursorFocus.fromArray(focus.rectangle); });
  const material = new THREE.ShaderMaterial({
    name: kind === 0 ? 'DOS thought, decision, action / fixed punctuation focus' : 'DOS expertise roster / four pixel fields',
    uniforms: {
      time: { value: 0 }, art: { value: 1 },
      motionAllowed: { value: reducedMotion?.matches ? 0 : 1 },
      colorA: { value: new THREE.Color(0xbda3ff) },
      colorB: { value: new THREE.Color(0x9aefed) },
      kind: { value: kind },
      ledResolution: { value: kind === 0 ? new THREE.Vector2(420, 120) : new THREE.Vector2(280, 158) },
      posterMap: { value: artwork.texture },
      cursorFocus: { value: cursorFocus },
      punctuationAge: { value: 0 },
    },
    vertexShader: VERTEX, fragmentShader: FRAGMENT,
    side: THREE.FrontSide, toneMapped: false,
  });
  // Three calls this for the normal and planar-reflection draw. Cached phase
  // indices guarantee just one canvas upload per edit, never one per frame.
  if (kind === 0) material.onBeforeRender = () => {
    const phase = sampleMainPunctuation(material.uniforms.time.value, material.uniforms.motionAllowed.value > .5);
    artwork.setPhase(phase);
    material.uniforms.punctuationAge.value = phase.age;
  };
  // An OS preference also gates the shader if interactive movement resumes the
  // app clock. Pausing the app still freezes the existing `time` uniform.
  if (reducedMotion) {
    const syncMotion = event => { material.uniforms.motionAllowed.value = event.matches ? 0 : 1; };
    reducedMotion.addEventListener('change', syncMotion);
    material.addEventListener('dispose', () => reducedMotion.removeEventListener('change', syncMotion));
  }
  return material;
}

export const createMainBillboardArt = () => createArt(0);
export const createAboutBillboardArt = () => createArt(1);
