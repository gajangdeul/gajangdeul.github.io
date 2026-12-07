import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Source height=1, +X character front, +Y up, +Z character left.
// The pack's outward face is -X; origin and strapReach match the original API.
const PROFILE = [
  [-0.144, 0.168, 0.062], [-0.139, 0.202, 0.089],
  [-0.123, 0.229, 0.108], [-0.092, 0.246, 0.117],
  [-0.044, 0.250, 0.120], [0.015, 0.244, 0.119],
  [0.061, 0.232, 0.112], [0.096, 0.216, 0.101],
  [0.121, 0.190, 0.081], [0.137, 0.155, 0.052],
  [0.143, 0.112, 0.025],
];
const signedPower = (value, power) => Math.sign(value) * Math.abs(value) ** power;

function shellGeometry() {
  const positions = [], indices = [], count = 48, power = 2 / 3.4;
  PROFILE.forEach(([y, width, depth]) => {
    for (let i = 0; i < count; i += 1) {
      const angle = i / count * Math.PI * 2;
      positions.push(depth / 2 * signedPower(Math.cos(angle), power), y,
        width / 2 * signedPower(Math.sin(angle), power));
    }
  });
  for (let row = 0; row < PROFILE.length - 1; row += 1) {
    for (let i = 0; i < count; i += 1) {
      const a = row * count + i, n = row * count + (i + 1) % count, b = a + count;
      indices.push(a, b, n, n, b, n + count);
    }
  }
  const bottom = positions.length / 3; positions.push(0, -0.145, 0);
  const top = positions.length / 3; positions.push(0, 0.145, 0);
  for (let i = 0; i < count; i += 1) {
    const next = (i + 1) % count, last = (PROFILE.length - 1) * count;
    indices.push(bottom, i, next, top, last + next, last + i);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  return geometry;
}

function sectionAt(y) {
  if (y <= PROFILE[0][0]) return PROFILE[0].slice(1);
  for (let i = 1; i < PROFILE.length; i += 1) {
    if (y <= PROFILE[i][0]) {
      const a = PROFILE[i - 1], b = PROFILE[i], t = (y - a[0]) / (b[0] - a[0]);
      return [THREE.MathUtils.lerp(a[1], b[1], t), THREE.MathUtils.lerp(a[2], b[2], t)];
    }
  }
  return PROFILE.at(-1).slice(1);
}
function frontPoint(y, z, offset = 0) {
  const [width, depth] = sectionAt(y);
  const edge = Math.min(0.999, Math.abs(z) / (width / 2));
  const x = -depth / 2 * Math.max(0, 1 - edge ** 3.4) ** (1 / 3.4) - offset;
  return [x, y, z];
}

// A flattened, solid swept tube provides an actual padded S strap, rather than
// a round cord or a ribbon card. Width follows the character's lateral axis.
function strapGeometry(curve, width = 0.027, thickness = 0.007, widthAxis = new THREE.Vector3(0, 0, 1)) {
  const positions = [], indices = [], steps = 36, ring = 10;
  const lateral = new THREE.Vector3(), normal = new THREE.Vector3();
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps, point = curve.getPoint(t), tangent = curve.getTangent(t).normalize();
    lateral.copy(widthAxis).addScaledVector(tangent, -widthAxis.dot(tangent));
    if (lateral.lengthSq() < 1e-8) lateral.set(1, 0, 0).addScaledVector(tangent, -tangent.x);
    lateral.normalize();
    normal.crossVectors(tangent, lateral).normalize();
    const taper = 1 - 0.23 * THREE.MathUtils.smoothstep(t, 0.58, 1);
    for (let j = 0; j < ring; j += 1) {
      const a = j / ring * Math.PI * 2;
      const p = point.clone().addScaledVector(normal, signedPower(Math.cos(a), 0.65) * thickness / 2)
        .addScaledVector(lateral, signedPower(Math.sin(a), 0.65) * width / 2 * taper);
      positions.push(...p.toArray());
    }
  }
  for (let i = 0; i < steps; i += 1) {
    for (let j = 0; j < ring; j += 1) {
      const a = i * ring + j, n = i * ring + (j + 1) % ring, b = a + ring;
      indices.push(a, b, n, n, b, n + ring);
    }
  }
  const start = positions.length / 3; positions.push(...curve.getPoint(0).toArray());
  const end = positions.length / 3; positions.push(...curve.getPoint(1).toArray());
  for (let j = 0; j < ring; j += 1) {
    const n = (j + 1) % ring, last = steps * ring;
    indices.push(start, n, j, end, last + j, last + n);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  return geometry;
}

export function createBackpack(options = {}) {
  const group = new THREE.Group(); group.name = 'Ji / stone technical backpack';
  const strapReach = options.strapReach ?? 0.245;
  if (!Number.isFinite(strapReach) || strapReach < 0.095) {
    throw new RangeError('Backpack strapReach must be a finite value of at least 0.095.');
  }
  const fabric = (name, color, extra = {}) => new THREE.MeshStandardMaterial({
    name: 'Backpack / ' + name, color, roughness: 0.96, metalness: 0, ...extra,
  });
  const stone = fabric('stone canvas shell', options.color ?? 0xd3d6d2);
  const panel = fabric('off-white front panel', options.ivory ?? 0xe4e5df);
  const sideFabric = fabric('grey stretch side pockets', 0xa4aba9, { side: THREE.DoubleSide });
  const charcoal = fabric('charcoal padded straps', 0x303537);
  const seam = fabric('graphite seams and webbing', 0x68706e);
  const hardware = fabric('graphite zipper hardware', 0x444c4e, { roughness: 0.54, metalness: 0.28 });
  const lavender = fabric('small lavender pull tab', options.accent ?? 0xbda3ff);

  const add = (name, geometry, material, position = [0, 0, 0], outlined = false) => {
    const mesh = new THREE.Mesh(geometry, material); mesh.name = name;
    mesh.position.fromArray(position); mesh.castShadow = true; mesh.receiveShadow = true;
    if (!outlined) mesh.userData.skipCharacterOutline = true;
    group.add(mesh); return mesh;
  };
  const rounded = (name, size, radius, material, position, outlined = false) =>
    add(name, new RoundedBoxGeometry(...size, 2, radius), material, position, outlined);
  const curve = points => new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, 'centripetal');
  const tube = (name, points, radius, material, segments = 32) =>
    add(name, new THREE.TubeGeometry(curve(points), segments, radius, 5, false), material);

  add('Backpack tapered sculpted main compartment', shellGeometry(), stone, undefined, true);

  // A flush, curved fabric front panel: no protruding rounded-box pouch.
  const panelRows = [[-0.128, 0.049], [-0.117, 0.074], [-0.074, 0.083],
    [-0.018, 0.082], [0.034, 0.074], [0.069, 0.058], [0.078, 0.036]];
  const positions = [], indices = [], columns = 16;
  panelRows.forEach(([y, halfWidth]) => {
    for (let i = 0; i <= columns; i += 1) positions.push(...frontPoint(y, (i / columns * 2 - 1) * halfWidth, 0.0013));
  });
  for (let r = 0; r < panelRows.length - 1; r += 1) {
    for (let i = 0; i < columns; i += 1) {
      const a = r * (columns + 1) + i, b = a + columns + 1;
      indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const frontGeometry = new THREE.BufferGeometry();
  frontGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  frontGeometry.setIndex(indices); frontGeometry.computeVertexNormals();
  add('Backpack curved flush front stash panel', frontGeometry, panel);
  for (const sign of [-1, 1]) {
    tube('Backpack front panel edge seam ' + sign,
      panelRows.map(([y, width]) => frontPoint(y, sign * width, 0.002)), 0.00085, seam, 28);
  }
  tube('Backpack front panel lower seam', [
    frontPoint(-0.128, -0.049, 0.002), frontPoint(-0.133, 0, 0.002), frontPoint(-0.128, 0.049, 0.002),
  ], 0.00085, seam, 16);

  const mainZip = [
    [-0.067, -0.105], [0.025, -0.098], [0.082, -0.079],
    [0.113, -0.052], [0.124, 0], [0.113, 0.052],
    [0.082, 0.079], [0.025, 0.098], [-0.067, 0.105],
  ].map(([y, z]) => frontPoint(y, z, 0.002));
  tube('Backpack recessed main zipper track', mainZip, 0.0018, charcoal, 56);
  const stashZip = [[-0.098, 0.023], [-0.038, 0.038], [0.025, 0.046], [0.051, 0.042]]
    .map(([y, z]) => frontPoint(y, z, 0.003));
  tube('Backpack diagonal front stash zipper', stashZip, 0.00145, hardware, 28);
  rounded('Backpack front zipper slider', [0.005, 0.008, 0.006], 0.001, hardware, frontPoint(0.040, 0.044, 0.004));
  const pull = rounded('Backpack restrained lavender fabric pull', [0.003, 0.023, 0.006], 0.001,
    lavender, frontPoint(0.023, 0.044, 0.006));
  pull.rotation.x = -0.12;

  // Breathable dark pads and webbing remain behind the body-facing surface.
  for (const sign of [-1, 1]) {
    const side = sign === 1 ? 'left' : 'right';
    rounded('Backpack ' + side + ' back padding', [0.012, 0.183, 0.060], 0.005,
      charcoal, [0.059, -0.022, sign * 0.045]);
    const strapCurve = curve([
      [0.049, 0.101, sign * 0.060], [0.107, 0.151, sign * 0.066],
      [strapReach - 0.030, 0.125, sign * 0.079],
      [strapReach, 0.065, sign * 0.097],
      [strapReach - 0.005, -0.009, sign * 0.104],
      [strapReach - 0.030, -0.081, sign * 0.091],
      [0.057, -0.118, sign * 0.081],
    ]);
    add('Backpack ' + side + ' padded S shoulder strap', strapGeometry(strapCurve), charcoal);
    rounded('Backpack ' + side + ' low-profile strap adjuster', [0.010, 0.018, 0.029], 0.002,
      hardware, [strapReach - 0.007, -0.035, sign * 0.103]);
    rounded('Backpack ' + side + ' adjuster webbing bar', [0.011, 0.003, 0.023], 0.0008,
      seam, [strapReach - 0.009, -0.035, sign * 0.103]);

    // Open-top stretch bottle pocket with an actual curved wall and dark lip.
    const pocketVertices = [], pocketIndices = [], rows = 8, cols = 12;
    for (let r = 0; r <= rows; r += 1) {
      const v = r / rows, y = -0.119 + v * 0.095;
      const half = THREE.MathUtils.lerp(0.025, 0.037, Math.sin(v * Math.PI / 2));
      const [width] = sectionAt(y);
      for (let i = 0; i <= cols; i += 1) {
        const u = i / cols, x = (u * 2 - 1) * half;
        const z = sign * (width / 2 - 0.008 + Math.sin(u * Math.PI) * (0.007 + 0.010 * v));
        pocketVertices.push(x, y - 0.007 * Math.sin(u * Math.PI) * v, z);
      }
    }
    for (let r = 0; r < rows; r += 1) {
      for (let i = 0; i < cols; i += 1) {
        const a = r * (cols + 1) + i, b = a + cols + 1;
        if (sign > 0) pocketIndices.push(a, a + 1, b, a + 1, b + 1, b);
        else pocketIndices.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
    const pocketGeometry = new THREE.BufferGeometry();
    pocketGeometry.setAttribute('position', new THREE.Float32BufferAttribute(pocketVertices, 3));
    pocketGeometry.setIndex(pocketIndices); pocketGeometry.computeVertexNormals();
    add('Backpack ' + side + ' open stretch bottle pocket', pocketGeometry, sideFabric);
    const lip = [];
    for (let i = 0; i <= 8; i += 1) {
      const u = i / 8, [width] = sectionAt(-0.024);
      lip.push([(u * 2 - 1) * 0.037, -0.024 - 0.007 * Math.sin(u * Math.PI),
        sign * (width / 2 - 0.008 + 0.017 * Math.sin(u * Math.PI))]);
    }
    tube('Backpack ' + side + ' bottle pocket bound rim', lip, 0.0018, charcoal, 20);
    rounded('Backpack ' + side + ' side compression buckle', [0.021, 0.013, 0.007], 0.002,
      hardware, [0.002, 0.005, sign * 0.123]);
    rounded('Backpack ' + side + ' side compression webbing', [0.073, 0.007, 0.002], 0.0008,
      seam, [0, 0.005, sign * 0.121]);
  }

  const handleCurve = curve([
    [0.011, 0.129, -0.035], [0.014, 0.164, -0.030], [0.016, 0.173, 0],
    [0.014, 0.164, 0.030], [0.011, 0.129, 0.035],
  ]);
  add('Backpack compact charcoal top handle', strapGeometry(handleCurve, 0.013, 0.006, new THREE.Vector3(1, 0, 0)), charcoal);
  group.userData.backpack = {
    sourceHeight: 1, dimensions: { depth: 0.12, height: 0.29, width: 0.25 },
    characterForward: '+X', pocketFacing: '-X', strapReach,
    design: 'tapered technical canvas / charcoal S straps',
  };
  return group;
}
