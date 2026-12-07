import * as THREE from 'three';

const clamp = THREE.MathUtils.clamp;
const smooth = (v) => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };

function iconAtlas() {
  const cell = 64, count = 8, bytes = new Uint8Array(cell * cell * count * 4);
  const paths = [[], [[0, .7], [.16, .16], [.7, 0], [.16, -.16], [0, -.7], [-.16, -.16], [-.7, 0], [-.16, .16], [0, .7]],
    [[-.5, 0], [.5, 0], null, [0, -.5], [0, .5]],
    [[-.15, -.45], [-.6, 0], [-.15, .45], null, [.15, -.45], [.6, 0], [.15, .45]],
    [[-.35, -.10], [-.23, -.30], [0, -.36], [.23, -.30], [.35, -.10]],
    [[-.55, .25], [-.35, .55], [0, .25], [.35, .55], [.55, .25], [.5, -.05], [0, -.6], [-.5, -.05], [-.55, .25]],
    [[0, .65], [.48, 0], [0, -.65], [-.48, 0], [0, .65]],
    [[-.42, -.42], [.42, .42], null, [-.42, .42], [.42, -.42]]];
  const distanceToSegment = (x, y, a, b) => {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy), 0, 1);
    return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t);
  };
  for (let glyph = 0; glyph < count; glyph++) for (let py = 0; py < cell; py++) for (let px = 0; px < cell; px++) {
    const x = (px + .5) / cell * 2 - 1, y = (py + .5) / cell * 2 - 1;
    let distance = glyph === 0 ? Math.max(0, Math.hypot(x, y) - .15) : 10;
    const path = paths[glyph];
    for (let i = 1; i < path.length; i++) if (path[i] && path[i - 1]) distance = Math.min(distance, distanceToSegment(x, y, path[i - 1], path[i]));
    if (glyph === 4) distance = Math.min(distance, Math.abs(Math.hypot(x, y) - .60), Math.max(0, Math.hypot(x - .22, y - .19) - .055), Math.max(0, Math.hypot(x + .22, y - .19) - .055));
    const core = 1 - smooth((distance - .025) / .055);
    const halo = Math.exp(-(distance * distance) / .035) * .26;
    const offset = ((py * cell * count) + glyph * cell + px) * 4;
    bytes[offset] = bytes[offset + 1] = bytes[offset + 2] = 255;
    bytes[offset + 3] = Math.round(Math.max(core, halo) * 255);
  }
  const texture = new THREE.DataTexture(bytes, cell * count, cell, THREE.RGBAFormat);
  texture.name = 'Neon movement icon atlas / procedural';
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Two-draw-call, world-space movement particles. Position/velocity use scene
 * world units (the current character height is about 2.1). Billboarding uses
 * the active render camera, including the planar-reflection camera.
 *
 * update({delta,time,position,velocity,running,jumping,enabled,camera}) returns
 * one reused diagnostics object. Velocity is optional and otherwise derived
 * from successive positions. Particle storage is fixed and reused per frame.
 */
export function createMovementEffects(scene, options = {}) {
  const count = clamp(Math.floor(options.particles ?? 104), 8, 256);
  const lineCount = clamp(Math.floor(options.lines ?? 24), 4, 64);
  const maxActiveLines = Math.min(lineCount, clamp(Math.floor(options.maxStreaks ?? 3), 1, 3));
  const random = options.random || Math.random;
  const group = new THREE.Group(); group.name = 'Mixed neon steps and speed ribbons';
  group.userData.skipCharacterOutline = true;
  scene.add(group); group.visible = false;
  const positions = new Float32Array(count * 3), sizes = new Float32Array(count), opacity = new Float32Array(count);
  const angles = new Float32Array(count), glyphs = new Float32Array(count), colors = new Float32Array(count * 3);
  const velocity = new Float32Array(count * 3), ages = new Float32Array(count), lives = new Float32Array(count);
  const baseSizes = new Float32Array(count), spin = new Float32Array(count), floors = new Float32Array(count);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const attributes = {};
  for (const [name, array, width] of [['aPosition', positions, 3], ['aSize', sizes, 1], ['aOpacity', opacity, 1], ['aRotation', angles, 1], ['aGlyph', glyphs, 1], ['aColor', colors, 3]]) {
    const attribute = new THREE.InstancedBufferAttribute(array, width).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute(name, attribute); attributes[name] = attribute;
  }
  geometry.instanceCount = count;
  const dynamicAttributes = Object.values(attributes);
  const atlas = iconAtlas();
  const material = new THREE.ShaderMaterial({
    name: 'Mixed neon emissive icon billboards', transparent: true, depthWrite: false, depthTest: true,
    blending: THREE.AdditiveBlending, toneMapped: false,
    uniforms: { iconAtlas: { value: atlas } },
    vertexShader: `attribute vec3 aPosition; attribute float aSize; attribute float aOpacity; attribute float aRotation; attribute float aGlyph; attribute vec3 aColor;
      varying vec2 vUv; varying float vOpacity; varying vec3 vColor;
      void main(){ float c=cos(aRotation),s=sin(aRotation); vec2 p=mat2(c,-s,s,c)*position.xy*aSize;
        vec4 center=modelViewMatrix*vec4(aPosition,1.0); center.xy+=p; gl_Position=projectionMatrix*center;
        vUv=vec2((uv.x+floor(aGlyph+.5))/8.0,uv.y);vOpacity=aOpacity;vColor=aColor; }`,
    fragmentShader: `uniform sampler2D iconAtlas; varying vec2 vUv; varying float vOpacity; varying vec3 vColor;
      void main(){float a=texture2D(iconAtlas,vUv).a*vOpacity;if(a<.008)discard;gl_FragColor=vec4(vColor*1.05,a);}`,
  });
  const mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false; mesh.renderOrder = 8;
  mesh.userData.skipCharacterOutline = true; group.add(mesh);
  const linePositions = new Float32Array(lineCount * 6), lineAlpha = new Float32Array(lineCount);
  const lineColors = new Float32Array(lineCount * 3), lineWidths = new Float32Array(lineCount);
  const lineAge = new Float32Array(lineCount), lineLife = new Float32Array(lineCount);
  const lineBaseAlpha = new Float32Array(lineCount);
  const lineGeometry = new THREE.InstancedBufferGeometry();
  lineGeometry.setAttribute('position', new THREE.Float32BufferAttribute([0, -.5, 0, 1, -.5, 0, 1, .5, 0, 0, .5, 0], 3));
  lineGeometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  lineGeometry.setIndex([0, 1, 2, 0, 2, 3]); lineGeometry.instanceCount = lineCount;
  const linePositionData = new THREE.InstancedInterleavedBuffer(linePositions, 6).setUsage(THREE.DynamicDrawUsage);
  const lineOpacityAttribute = new THREE.InstancedBufferAttribute(lineAlpha, 1).setUsage(THREE.DynamicDrawUsage);
  const lineColorAttribute = new THREE.InstancedBufferAttribute(lineColors, 3).setUsage(THREE.DynamicDrawUsage);
  const lineWidthAttribute = new THREE.InstancedBufferAttribute(lineWidths, 1).setUsage(THREE.DynamicDrawUsage);
  lineGeometry.setAttribute('aStart', new THREE.InterleavedBufferAttribute(linePositionData, 3, 0));
  lineGeometry.setAttribute('aEnd', new THREE.InterleavedBufferAttribute(linePositionData, 3, 3));
  lineGeometry.setAttribute('aOpacity', lineOpacityAttribute); lineGeometry.setAttribute('aColor', lineColorAttribute); lineGeometry.setAttribute('aWidth', lineWidthAttribute);
  const lineMaterial = new THREE.ShaderMaterial({
    name: 'Mixed neon long speed ribbons', transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, toneMapped: false,
    uniforms: { flowDirection: { value: new THREE.Vector2(-1, 0) } },
    vertexShader: `attribute vec3 aStart;attribute vec3 aEnd;attribute float aOpacity;attribute vec3 aColor;attribute float aWidth;uniform vec2 flowDirection;
      varying float vOpacity;varying vec3 vColor;varying vec2 vUv;
      void main(){vec4 a=modelViewMatrix*vec4(aStart,1.0),b=modelViewMatrix*vec4(aEnd,1.0);
        vec2 d=b.xy-a.xy;float len=length(d);vec2 direction=normalize(flowDirection);
        vec2 perpendicular=vec2(-direction.y,direction.x);vec4 p=mix(a,b,uv.x);
        float visibleLength=max(len,length(aEnd-aStart)*.78);
        p.xy=(a.xy+b.xy)*.5+direction*visibleLength*(uv.x-.5)+perpendicular*position.y*aWidth;
        gl_Position=projectionMatrix*p;vOpacity=aOpacity;vColor=aColor;vUv=uv;}`,
    fragmentShader: `varying vec3 vColor;varying float vOpacity;varying vec2 vUv;
      void main(){float edge=1.0-smoothstep(.24,.5,abs(vUv.y-.5));float tip=smoothstep(0.0,.12,vUv.x)*(1.0-smoothstep(.75,1.0,vUv.x));
        float alpha=vOpacity*edge*tip;if(alpha<.008)discard;gl_FragColor=vec4(vColor,alpha);}`,
  });
  const lines = new THREE.Mesh(lineGeometry, lineMaterial); lines.frustumCulled = false; lines.renderOrder = 7;
  lines.userData.skipCharacterOutline = true; group.add(lines);
  const palette = [new THREE.Color(0xcfbef4), new THREE.Color(0xa2dde5), new THREE.Color(0xeeb6da), new THREE.Color(0xead8a8), new THREE.Color(0xf2edf2)];
  function chooseColor() { const r = random(); return palette[r < .30 ? 0 : r < .55 ? 1 : r < .75 ? 2 : r < .95 ? 3 : 4]; }
  const info = { activeParticles: 0, activeLines: 0, emitting: false, capacity: count + lineCount, maxLines: maxActiveLines, drawCalls: 0 };
  let cursor = 0, lineCursor = 0, emit = 0, emitLines = 0, disposed = false, previousJump = false, hasPrevious = false;
  let previousX = 0, previousZ = 0;
  let flowSign = -1;
  const viewFlow = new THREE.Vector3();

  function particle(x, y, z, dx, dz, running, burst = false) {
    const i = cursor; cursor = (cursor + 1) % count;
    const side = (random() - .5) * (burst ? .65 : .45), back = random() * .18;
    positions[i * 3] = x - dx * back - dz * side;
    positions[i * 3 + 1] = y + .035 + (random() < .18 ? .20 * random() : .035 * random());
    positions[i * 3 + 2] = z - dz * back + dx * side;
    const scatter = (random() - .5) * (burst ? 1.4 : .7), trail = .15 + random() * (running ? .75 : .35);
    velocity[i * 3] = -dx * trail - dz * scatter;
    velocity[i * 3 + 1] = .25 + random() * (burst ? .65 : .45);
    velocity[i * 3 + 2] = -dz * trail + dx * scatter;
    glyphs[i] = random() < .35 ? 0 : 1 + Math.floor(random() * 7);
    baseSizes[i] = glyphs[i] === 0 ? .040 + random() * .020 : .10 + random() * .050;
    angles[i] = glyphs[i] === 4 || glyphs[i] === 3 ? 0 : random() * Math.PI * 2;
    spin[i] = glyphs[i] === 4 || glyphs[i] === 3 ? 0 : (random() - .5) * 2.0;
    lives[i] = .42 + random() * .22; ages[i] = 0; floors[i] = y;
    const color = chooseColor();
    colors[i * 3] = color.r; colors[i * 3 + 1] = color.g; colors[i * 3 + 2] = color.b;
  }
  function stroke(x, y, z, dx, dz, running) {
    let alive = 0;
    for (let j = 0; j < lineCount; j++) if (lineLife[j] > lineAge[j]) alive++;
    if (alive >= maxActiveLines) return;
    const i = lineCursor; lineCursor = (lineCursor + 1) % lineCount;
    const side = (random() < .5 ? -1 : 1) * (.65 + random() * .25), back = .25 + random() * .65, length = 2 + random() * 2;
    const px = x - dx * back - dz * side, pz = z - dz * back + dx * side, py = y + .12 + random() * .55;
    linePositions[i * 6] = px; linePositions[i * 6 + 1] = py; linePositions[i * 6 + 2] = pz;
    linePositions[i * 6 + 3] = px - dx * length; linePositions[i * 6 + 4] = py - .025; linePositions[i * 6 + 5] = pz - dz * length;
    lineAge[i] = 0; lineLife[i] = .22 + random() * .13; lineWidths[i] = .025 + random() * .015;
    lineBaseAlpha[i] = .25 + random() * .20;
    const color = chooseColor(); lineColors[i * 3] = color.r; lineColors[i * 3 + 1] = color.g; lineColors[i * 3 + 2] = color.b;
  }
  function clear() {
    lives.fill(0); lineLife.fill(0); opacity.fill(0); sizes.fill(0); lineAlpha.fill(0);
    info.activeParticles = info.activeLines = info.drawCalls = 0; info.emitting = false; emit = emitLines = 0;
  }
  return {
    group,
    update({ delta = 0, position, velocity: inputVelocity, running = false, jumping = false, enabled = true, camera } = {}) {
      if (disposed) return info;
      const dt = clamp(Number.isFinite(delta) ? delta : 0, 0, .05);
      if (!position || !Number.isFinite(position.x + position.y + position.z)) return info;
      let vx = inputVelocity?.x, vz = inputVelocity?.z;
      if (!Number.isFinite(vx) || !Number.isFinite(vz)) {
        vx = hasPrevious && dt > 0 ? (position.x - previousX) / dt : 0;
        vz = hasPrevious && dt > 0 ? (position.z - previousZ) / dt : 0;
      }
      previousX = position.x; previousZ = position.z; hasPrevious = true;
      if (!enabled) { clear(); group.visible = false; previousJump = false; attributes.aOpacity.needsUpdate = attributes.aSize.needsUpdate = lineOpacityAttribute.needsUpdate = true; return info; }
      group.visible = true;
      const speed = Math.min(Math.hypot(vx, vz), 16), moving = speed > .08;
      const dx = speed > .001 ? vx / Math.hypot(vx, vz) : 0, dz = speed > .001 ? vz / Math.hypot(vx, vz) : 1;
      if (moving && camera?.matrixWorldInverse) {
        viewFlow.set(-dx, 0, -dz).transformDirection(camera.matrixWorldInverse);
        if (Math.abs(viewFlow.x) > .12) flowSign = viewFlow.x < 0 ? -1 : 1;
        lineMaterial.uniforms.flowDirection.value.set(flowSign * Math.max(.65, Math.abs(viewFlow.x)), clamp(viewFlow.y, -.10, .10)).normalize();
      }
      const damping = Math.exp(-dt * 1.8);
      for (let i = 0; i < count; i++) if (lives[i] > 0) {
        ages[i] += dt;
        if (ages[i] >= lives[i]) { lives[i] = sizes[i] = opacity[i] = 0; continue; }
        velocity[i * 3] *= damping; velocity[i * 3 + 2] *= damping; velocity[i * 3 + 1] -= .65 * dt;
        positions[i * 3] += velocity[i * 3] * dt; positions[i * 3 + 1] = Math.max(floors[i] + .018, positions[i * 3 + 1] + velocity[i * 3 + 1] * dt); positions[i * 3 + 2] += velocity[i * 3 + 2] * dt;
        angles[i] += spin[i] * dt;
      }
      if (jumping !== previousJump) for (let i = 0; i < (jumping ? 5 : 3); i++) particle(position.x, position.y, position.z, dx, dz, running, true);
      previousJump = jumping;
      if (moving) {
        emit += dt * 23 * clamp(speed / 2, .45, 1);
        emitLines += dt * 9;
        while (emit >= 1) { particle(position.x, position.y, position.z, dx, dz, running); emit--; }
        while (emitLines >= 1) { stroke(position.x, position.y, position.z, dx, dz, running); emitLines--; }
      } else emit = emitLines = 0;
      info.activeParticles = info.activeLines = 0; info.emitting = moving;
      for (let i = 0; i < count; i++) if (lives[i] > 0) {
        const t = ages[i] / lives[i]; opacity[i] = .40 * smooth(ages[i] / .055) * (1 - smooth((t - .48) / .52));
        sizes[i] = baseSizes[i] * (.5 + .5 * smooth(ages[i] / .065)) * (1 - .2 * t); info.activeParticles++;
      }
      for (let i = 0; i < lineCount; i++) {
        lineAge[i] += dt;
        const alpha = lineLife[i] > lineAge[i] ? lineBaseAlpha[i] * (1 - smooth((lineAge[i] / lineLife[i] - .12) / .88)) : 0;
        lineAlpha[i] = alpha;
        if (alpha > 0) info.activeLines++;
      }
      for (const attribute of dynamicAttributes) attribute.needsUpdate = true;
      linePositionData.needsUpdate = lineOpacityAttribute.needsUpdate = lineColorAttribute.needsUpdate = lineWidthAttribute.needsUpdate = true;
      mesh.visible = info.activeParticles > 0; lines.visible = info.activeLines > 0;
      group.visible = mesh.visible || lines.visible;
      info.drawCalls = Number(mesh.visible) + Number(lines.visible);
      return info;
    },
    getInfo: () => info,
    dispose() { if (disposed) return; disposed = true; clear(); group.removeFromParent(); group.clear(); geometry.dispose(); material.dispose(); atlas.dispose(); lineGeometry.dispose(); lineMaterial.dispose(); },
  };
}
