import * as THREE from 'three';

/** An open east–west street linking the main square to the WORKS district. */
export function createCityConnectors(parent, { gradient } = {}) {
  const group = new THREE.Group();
  group.name = 'Continuous city / west connecting street';
  parent.add(group);
  const geometries = new Set(), materials = new Set();
  const cube = new THREE.BoxGeometry(1, 1, 1); geometries.add(cube);
  const batches = new Map(), animated = [];
  const matrix = new THREE.Matrix4(), position = new THREE.Vector3(), scale = new THREE.Vector3(), rotation = new THREE.Quaternion();
  const axisY = new THREE.Vector3(0, 1, 0);
  let disposed = false;

  function mat(color, glow = 0, intensity = 0, roughness = .7) {
    const key = `${color}:${glow}:${intensity}:${roughness}`;
    if (batches.has(key)) return batches.get(key);
    const common = { color, emissive: glow, emissiveIntensity: intensity };
    const material = gradient
      ? new THREE.MeshToonMaterial({ ...common, gradientMap: gradient })
      : new THREE.MeshStandardMaterial({ ...common, roughness, metalness: .12 });
    materials.add(material);
    const batch = { material, placements: [] }; batches.set(key, batch); return batch;
  }
  function detail(size, point, color, glow = 0, intensity = 0, angle = 0) {
    mat(color, glow, intensity).placements.push({ size, point, angle });
  }
  function body(size, point, color, options = {}) {
    const material = mat(color, 0, 0, options.roughness ?? .7).material;
    const mesh = new THREE.Mesh(cube, material);
    mesh.scale.set(...size); mesh.position.set(...point); mesh.rotation.y = options.angle || 0;
    mesh.castShadow = true; mesh.receiveShadow = true;
    group.add(mesh); return mesh;
  }
  function cylinder(point, radius, height, color, sides = 10) {
    const geo = new THREE.CylinderGeometry(radius, radius, height, sides); geometries.add(geo);
    const mesh = new THREE.Mesh(geo, mat(color).material);
    mesh.position.set(...point); mesh.castShadow = true; mesh.receiveShadow = true;
    group.add(mesh); return mesh;
  }
  function screen(center, width, height, facing, a, b, seed) {
    const geometry = new THREE.PlaneGeometry(width, height); geometries.add(geometry);
    const material = new THREE.ShaderMaterial({
      uniforms: { time: { value: 0 }, phase: { value: seed }, colorA: { value: new THREE.Color(a) }, colorB: { value: new THREE.Color(b) } },
      vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 vUv;uniform float time;uniform float phase;uniform vec3 colorA;uniform vec3 colorB;
        void main(){vec2 p=vUv-.5;float t=time*.19+phase;float ribbon=p.y-.19*sin(p.x*7.+t);float glow=exp(-abs(ribbon)*13.);float rings=pow(.5+.5*sin(length(p-vec2(.13*sin(t),0.))*30.-t*3.),8.);vec3 col=mix(colorA,colorB,.5+.5*sin(p.x*4.+t))*(.08+.5*glow+.22*rings);float frame=step(.018,vUv.x)*step(vUv.x,.982)*step(.018,vUv.y)*step(vUv.y,.982);gl_FragColor=vec4(col*frame,1.);}`,
      toneMapped: false,
    });
    materials.add(material); animated.push(material);
    const mesh = new THREE.Mesh(geometry, material); mesh.position.set(...center); mesh.rotation.y = facing;
    mesh.userData.skipCharacterOutline = true; group.add(mesh);
  }

  // Keep the existing Reflector visible: road markings sit just above it,
  // while raised sidewalks sit outside the board / camera / running corridor.
  detail([84, .12, 4.8], [-43, .07, 35.8], 0x303643);
  detail([74, .12, 4.4], [-43, .07, -1.6], 0x343945);
  detail([84, .19, .28], [-43, .105, 33.3], 0x68717a);
  detail([74, .19, .28], [-43, .105, .72], 0x626d79);
  for (let x = -80; x < -8; x += 4.8) {
    for (const z of [16.5, 16.8]) detail([2.5, .012, .065], [x, .025, z], 0xaaa17c, 0x44392c, .15);
    detail([.06, .012, 3.8], [x, .026, 35.6], 0x495462);
  }
  // Two crossings continue the same pedestrian language as the main square.
  for (const x of [-13, -60]) for (let i = 0; i < 8; i++) {
    detail([3.6, .014, .64], [x, .028, 8.7 + i * 1.15], 0xa5afbb, 0x34465b, .12);
  }
  // Drain grilles and curb reflectors anchor the street at pedestrian scale.
  for (const x of [-18, -37, -56, -75]) {
    detail([1.15, .015, .5], [x, .03, 32.75], 0x17222e);
    for (let n = 0; n < 5; n++) detail([.07, .018, .4], [x - .42 + n * .21, .041, 32.75], 0x596574);
  }

  const shops = [
    [-29, -9.5, 7.8, 8.8, 8.6, 0x5a474e, 0],
    [-41, -10.5, 9.2, 14.5, 9.1, 0x425060, 1],
    [-55, -10.0, 8.4, 10.8, 8.5, 0x625850, 2],
    [-70, -9.5, 10.0, 18.0, 9.4, 0x3c4e58, 3],
    [-22, 43.8, 8.8, 11.2, 10.2, 0x4a4b5b, 1],
    [-35, 44.5, 9.4, 17.6, 9.0, 0x5c5456, 2],
    [-49, 43.8, 8.0, 8.2, 8.2, 0x425862, 0],
    [-62, 44.7, 9.2, 14.6, 9.4, 0x564551, 3],
    [-76, 44.8, 8.4, 21.0, 9.8, 0x394956, 1],
  ];
  shops.forEach(([x, z, width, height, depth, color, style], index) => {
    const facing = z > 0 ? Math.PI : 0, direction = z > 0 ? -1 : 1;
    const front = z + direction * (depth / 2 + .055);
    body([width, height, depth], [x, height / 2, z], color);
    // Setbacks, rooftop rooms and asymmetric canopies keep individual silhouettes.
    if (style % 2) body([width * .7, 3.2, depth * .68], [x - width * .1, height + 1.6, z - direction * .5], 0x354554);
    detail([width + .3, .25, depth + .25], [x, height + .12, z], 0x68727d);
    detail([2.1, .8, 1.6], [x + width * .22, height + .65, z], 0x78828b);
    detail([1.0, 1.3, 1.0], [x - width * .22, height + .9, z - direction], 0x465661);
    const floors = Math.floor((height - 3) / 3.0);
    for (let floor = 0; floor < floors; floor++) {
      const y = 4.6 + floor * 3;
      detail([width + .15, .12, .7], [x, y + 1.05, front + direction * .25], 0x79838c);
      for (let col = 0; col < 3; col++) {
        const px = x + (col - 1) * width * .27, lit = (index + floor * 3 + col * 5) % 5 !== 0;
        detail([width * .18, 1.62, .09], [px, y, front], 0x233447, lit ? (index % 3 === 0 ? 0xb49a79 : 0x56738c) : 0x243247, lit ? .45 : .05);
      }
    }
    for (const offset of [-.27, 0, .27]) detail([width * .22, 1.7, .1], [x + width * offset, 1.15, front], 0x263849, 0x607d8d, .32);
    detail([width + .6, .2, 1.2], [x, 2.85, front + direction * .45], [0x5d4451, 0x3e525e, 0x5b5755, 0x3a4758][style]);
    // Occasional quiet vertical media, never an entire wall of bright rectangles.
    if (index === 1 || index === 5 || index === 8) {
      const sx = x + width * .34;
      detail([1.18, 4.0, .18], [sx, Math.min(height - 1.7, 7.4), front + direction * .16], 0x111a29);
      screen([sx, Math.min(height - 1.7, 7.4), front + direction * .27], 1.0, 3.8, facing, 0xb7a5de, index % 2 ? 0x75a7bd : 0xd4b18f, index);
    }
  });

  // A rounded glass tower and a terraced office block sit behind the WORKS
  // screen (x < -82), so neither intersects its front-facing camera cone.
  cylinder([-91, 27, -6], 6.1, 54, 0x354653, 12);
  for (let floor = 1; floor <= 13; floor++) {
    const y = floor * 3.8;
    detail([.18, .12, 10.5], [-84.92, y, -6], 0x647581);
    for (let n = -2; n <= 2; n++) detail([.14, 2.25, 1.25], [-84.89, y - 1.3, -6 + n * 1.85], 0x273d51, n % 2 ? 0x64809d : 0x8c819b, .33);
  }
  cylinder([-91, 54.8, -6], 5.4, 1.6, 0x697380, 12);
  cylinder([-91, 58.2, -6], .14, 5.3, 0x718495, 8);
  screen([-84.76, 20.4, -6], 6.1, 10.5, Math.PI / 2, 0x9b92ce, 0x68a4b6, 2.2);
  body([12.5, 25, 11], [-92, 12.5, 47], 0x4e4d5b);
  body([10, 17, 9], [-93.2, 33.5, 47.5], 0x3c4b5c);
  body([7, 10, 7], [-94.2, 47, 48], 0x314557);
  for (const [y, width, depth] of [[25, 13.2, 11.5], [42, 10.6, 9.5], [52, 7.6, 7.5]]) detail([width, .3, depth], [-92 - y * .025, y + .12, 47.3], 0x6a7885);
  for (let y = 4; y < 41; y += 3.6) for (let z = 43; z < 52; z += 2.4) detail([.12, 1.65, 1.4], [y < 25 ? -85.7 : -88.15, y, z], 0x253c4c, 0x72859d, .36);
  screen([-85.63, 12.5, 47], 7.0, 5.0, Math.PI / 2, 0xc3abc8, 0xa5c4cf, 4.1);

  for (let i = 0; i < 6; i++) {
    const x = -15 - i * 12;
    for (const z of [2.0, 32.0]) {
      const direction = z > 15 ? -1 : 1;
      // Fixtures are small, outside the central running lane; only four actual
      // point lights are needed because window and media surfaces are emissive.
      detail([.10, 4.8, .10], [x, 2.55, z], 0x3c4b5a);
      detail([.13, .10, 1.3], [x, 4.95, z + direction * .58], 0x576675);
      detail([.5, .12, .8], [x, 4.87, z + direction * 1.0], 0xc5bcae, 0xffcd9a, 1.1);
      if (i === 1 || i === 4) {
        const light = new THREE.PointLight(0xffcba1, 24, 13, 2);
        light.position.set(x, 4.65, z + direction); group.add(light);
      }
      if (i % 2) {
        detail([1.8, .48, 1.2], [x + 3, .38, z + direction * -2.0], 0x34434b);
        detail([1.5, .55, .95], [x + 3, .88, z + direction * -2.0], 0x365653);
      }
    }
  }
  // Lightweight return-side context extends the district without creating a wall.
  for (const z of [64, 82]) {
    body([10, z === 64 ? 12 : 18, 11], [-71, z === 64 ? 6 : 9, z], 0x46515f);
    detail([10.4, .22, 11.4], [-71, z === 64 ? 12.1 : 18.1, z], 0x6e7985);
  }

  for (const { material, placements } of batches.values()) {
    if (!placements.length) continue;
    const mesh = new THREE.InstancedMesh(cube, material, placements.length);
    mesh.name = 'City details / shared instanced material'; mesh.receiveShadow = true;
    mesh.userData.skipCharacterOutline = true;
    placements.forEach((v, i) => {
      position.set(...v.point); scale.set(...v.size); rotation.setFromAxisAngle(axisY, v.angle);
      matrix.compose(position, rotation, scale); mesh.setMatrixAt(i, matrix);
    });
    mesh.instanceMatrix.needsUpdate = true; mesh.computeBoundingBox(); mesh.computeBoundingSphere(); group.add(mesh);
  }
  group.userData.clearCorridor = { minX: -80, maxX: -8, minZ: 4, maxZ: 30 };
  group.userData.connector = { from: [0, 0, 12.5], to: [-68, 0, 20], district: 'WORKS', shopCount: shops.length, towerCount: 2 };
  return {
    group,
    update(time) { if (!disposed) for (const material of animated) material.uniforms.time.value = time; },
    dispose() {
      if (disposed) return; disposed = true; group.removeFromParent();
      geometries.forEach(geo => geo.dispose()); materials.forEach(material => material.dispose());
    },
  };
}
