import * as THREE from 'three';

const OUTLINE_FLAG = 'isCharacterOutline';

function isExcluded(object, root, exclude) {
  if (exclude?.(object)) return true;
  for (let current = object; current; current = current.parent) {
    if (current.userData?.skipCharacterOutline || current.userData?.[OUTLINE_FLAG]) return true;
    if (current === root) break;
  }
  return false;
}

function isVisibleThroughRoot(object, root) {
  for (let current = object; current; current = current.parent) {
    if (!current.visible) return false;
    if (current === root) break;
  }
  return true;
}

/**
 * Position-welded, area-weighted normals for the outline hull only.
 * The source's UV splits, normals and geometry are never rewritten.
 */
function makeSmoothNormals(geometry, relativeTolerance = 1e-5) {
  const positions = geometry.getAttribute('position');
  if (!positions || positions.itemSize !== 3) return null;

  const bounds = new THREE.Box3().setFromBufferAttribute(positions);
  const size = bounds.getSize(new THREE.Vector3());
  const tolerance = Math.max(Math.max(size.x, size.y, size.z) * relativeTolerance, 1e-8);
  const inverseTolerance = 1 / tolerance;
  const groups = new Map();
  const vertexGroups = new Array(positions.count);

  for (let i = 0; i < positions.count; i += 1) {
    const key = `${Math.round(positions.getX(i) * inverseTolerance)},${Math.round(positions.getY(i) * inverseTolerance)},${Math.round(positions.getZ(i) * inverseTolerance)}`;
    let group = groups.get(key);
    if (!group) { group = [0, 0, 0]; groups.set(key, group); }
    vertexGroups[i] = group;
  }

  const index = geometry.getIndex();
  const count = index ? index.count : positions.count;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const ab = new THREE.Vector3(), ac = new THREE.Vector3(), faceNormal = new THREE.Vector3();
  for (let offset = 0; offset + 2 < count; offset += 3) {
    const ia = index ? index.getX(offset) : offset;
    const ib = index ? index.getX(offset + 1) : offset + 1;
    const ic = index ? index.getX(offset + 2) : offset + 2;
    a.fromBufferAttribute(positions, ia);
    b.fromBufferAttribute(positions, ib);
    c.fromBufferAttribute(positions, ic);
    ab.subVectors(b, a);
    ac.subVectors(c, a);
    faceNormal.crossVectors(ab, ac);
    for (const vertex of [ia, ib, ic]) {
      const group = vertexGroups[vertex];
      group[0] += faceNormal.x;
      group[1] += faceNormal.y;
      group[2] += faceNormal.z;
    }
  }

  const normals = new Float32Array(positions.count * 3);
  const sourceNormals = geometry.getAttribute('normal');
  const normal = new THREE.Vector3();
  for (let i = 0; i < positions.count; i += 1) {
    normal.fromArray(vertexGroups[i]);
    if (normal.lengthSq() < 1e-16 && sourceNormals) normal.fromBufferAttribute(sourceNormals, i);
    if (normal.lengthSq() < 1e-16) normal.set(0, 1, 0);
    normal.normalize().toArray(normals, i * 3);
  }
  return new THREE.BufferAttribute(normals, 3);
}

function makeGeometryView(sourceGeometry, options) {
  const geometry = new THREE.BufferGeometry();
  geometry.name = `${sourceGeometry.name || 'CharacterGeometry'} / outline view`;
  geometry.setIndex(sourceGeometry.getIndex());
  for (const [name, attribute] of Object.entries(sourceGeometry.attributes)) geometry.setAttribute(name, attribute);
  geometry.morphAttributes = sourceGeometry.morphAttributes;
  geometry.morphTargetsRelative = sourceGeometry.morphTargetsRelative;
  geometry.groups = sourceGeometry.groups.map((group) => ({ ...group }));
  geometry.setDrawRange(sourceGeometry.drawRange.start, sourceGeometry.drawRange.count);
  const normal = options.smoothNormals === false && sourceGeometry.getAttribute('normal')
    ? sourceGeometry.getAttribute('normal')
    : makeSmoothNormals(sourceGeometry, options.weldTolerance);
  geometry.setAttribute('characterOutlineNormal', normal);
  return geometry;
}

function makeMaterial(source, uniforms, options) {
  // Black basic material stays independent of lights and tone mapping. A source
  // alpha cutout is retained for any genuinely transparent card geometry.
  const useCutout = !!source && (source.alphaTest > 0 || source.transparent);
  const material = new THREE.MeshBasicMaterial({
    name: `${source?.name || 'CharacterMaterial'} / black silhouette`,
    color: options.color ?? 0x000000,
    side: THREE.BackSide,
    depthTest: true,
    depthWrite: false,
    toneMapped: false,
    fog: false,
    map: useCutout ? source.map || null : null,
    alphaMap: useCutout ? source.alphaMap || null : null,
    alphaTest: useCutout ? Math.max(source.alphaTest || 0, 0.05) : 0,
  });
  material.userData[OUTLINE_FLAG] = true;
  material.customProgramCacheKey = () => 'character-outline-css-pixels-v1-three-r187';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.characterOutlineResolution = uniforms.resolution;
    shader.uniforms.characterOutlineWidth = uniforms.width;
    shader.uniforms.characterOutlineDepthBias = uniforms.depthBias;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec3 characterOutlineNormal;
uniform vec2 characterOutlineResolution;
uniform float characterOutlineWidth;
uniform float characterOutlineDepthBias;`)
      // MeshBasic only calculates normals for env maps/skinning by default.
      // The hull needs them for every mesh, including static Tripo exports.
      .replace('#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )', '#if 1')
      .replace('#include <beginnormal_vertex>', THREE.ShaderChunk.beginnormal_vertex.replace(
        'vec3 objectNormal = vec3( normal );', 'vec3 objectNormal = vec3( characterOutlineNormal );',
      ))
      .replace('#include <project_vertex>', `#include <project_vertex>
// defaultnormal_vertex flips normals for BackSide. Undo only that flip so
// the enlarged back-face hull moves along the source's OUTWARD normals.
vec3 characterOutlineViewNormal = transformedNormal;
#ifdef FLIP_SIDED
  characterOutlineViewNormal = -characterOutlineViewNormal;
#endif
characterOutlineViewNormal = normalize(characterOutlineViewNormal);
vec4 characterOutlineProjectedNormal = projectionMatrix * vec4(characterOutlineViewNormal, 0.0);
// Derivative of perspective projection; also valid for orthographic cameras.
vec2 characterOutlineDirection = characterOutlineProjectedNormal.xy
  - (gl_Position.xy / max(abs(gl_Position.w), 0.00001)) * characterOutlineProjectedNormal.w;
vec2 characterOutlinePixelDirection = characterOutlineDirection * characterOutlineResolution;
float characterOutlineDirectionLength = length(characterOutlinePixelDirection);
if (characterOutlineDirectionLength > 0.00001 && gl_Position.w > 0.0) {
  characterOutlinePixelDirection /= characterOutlineDirectionLength;
  gl_Position.xy += characterOutlinePixelDirection
    * (2.0 * characterOutlineWidth / max(characterOutlineResolution, vec2(1.0))) * gl_Position.w;
  gl_Position.z += characterOutlineDepthBias * gl_Position.w;
}`);
  };
  return material;
}

function makeHull(source, geometry, materials) {
  let hull;
  if (source.isSkinnedMesh) {
    hull = new THREE.SkinnedMesh(geometry, materials);
    hull.skeleton = source.skeleton;
    hull.bindMode = source.bindMode;
    hull.bindMatrix.copy(source.bindMatrix);
    hull.bindMatrixInverse.copy(source.bindMatrixInverse);
  } else if (source.isInstancedMesh) {
    hull = new THREE.InstancedMesh(geometry, materials, source.count);
    hull.instanceMatrix = source.instanceMatrix;
  } else {
    hull = new THREE.Mesh(geometry, materials);
  }
  hull.name = `${source.name || 'CharacterMesh'} / outline`;
  hull.matrixAutoUpdate = false;
  hull.frustumCulled = false;
  hull.castShadow = false;
  hull.receiveShadow = false;
  hull.renderOrder = (source.renderOrder || 0) - 1;
  hull.layers.mask = source.layers.mask;
  hull.userData[OUTLINE_FLAG] = true;
  hull.userData.skipCharacterOutline = true;
  hull.raycast = () => {};
  if (source.morphTargetInfluences) {
    hull.morphTargetInfluences = source.morphTargetInfluences;
    hull.morphTargetDictionary = source.morphTargetDictionary;
  }
  return hull;
}

/**
 * Add a separate inverse-hull pass without changing source materials/geometry.
 * Width is in CSS pixels, independent of model scale, DPR and camera zoom.
 *
 * Call after mesh/eye setup; call update AFTER animation/blink updates and
 * BEFORE rendering. The returned group is attached directly below root.
 * Dispose this helper BEFORE disposing the source GLB.
 *
 * Options: width (default 3), enabled, color (default black), smoothNormals,
 * weldTolerance (relative, default 1e-5), depthBias (NDC, default 0.00001),
 * exclude(mesh). userData.skipCharacterOutline=true excludes a whole branch.
 */
export function createCharacterOutlines(root, options = {}) {
  if (!root?.isObject3D) throw new TypeError('createCharacterOutlines requires a Three.js Object3D.');
  const group = new THREE.Group();
  group.name = 'Character black outlines';
  group.userData[OUTLINE_FLAG] = true;
  group.userData.skipCharacterOutline = true;
  const uniforms = {
    resolution: { value: new THREE.Vector2(1, 1) },
    width: { value: 3 },
    depthBias: { value: Number.isFinite(options.depthBias) ? options.depthBias : 0.00001 },
  };
  const meshes = [];
  root.traverse((source) => {
    if (source.isMesh && !source.isBatchedMesh && source.geometry?.getAttribute('position')?.itemSize === 3 && !isExcluded(source, root, options.exclude)) meshes.push(source);
  });
  const records = meshes.map((source) => {
    const geometry = makeGeometryView(source.geometry, options);
    const sources = Array.isArray(source.material) ? source.material : [source.material];
    const materials = sources.map((material) => makeMaterial(material, uniforms, options));
    const hull = makeHull(source, geometry, Array.isArray(source.material) ? materials : materials[0]);
    group.add(hull);
    return { source, sourceGeometry: source.geometry, position: source.geometry.getAttribute('position'), geometry, materials, hull };
  });
  root.add(group);
  let enabled = options.enabled !== false;
  let disposed = false;
  const inverseRoot = new THREE.Matrix4();
  const viewport = new THREE.Vector2();

  function setEnabled(value) {
    enabled = !!value;
    group.visible = enabled && uniforms.width.value > 0 && !disposed;
  }

  function setWidth(value) {
    const parsed = Number(value);
    uniforms.width.value = THREE.MathUtils.clamp(Number.isFinite(parsed) ? parsed : 2, 0, 16);
    setEnabled(enabled);
  }

  function update(camera, renderer) {
    if (disposed) return;
    if (renderer?.getSize) {
      renderer.getSize(viewport);
      uniforms.resolution.value.set(Math.max(1, viewport.x), Math.max(1, viewport.y));
    }
    // The camera's projection and normalMatrix uniforms are supplied by Three
    // for every draw, so this works for both perspective and orthographic views.
    if (!camera?.isCamera && camera !== undefined && camera !== null) throw new TypeError('Outline update camera must be a Three.js Camera.');
    root.updateWorldMatrix(true, false);
    inverseRoot.copy(root.matrixWorld).invert();
    for (const record of records) {
      const { source, hull } = record;
      const sourceGeometry = source.geometry;
      if (sourceGeometry !== record.sourceGeometry || sourceGeometry.getAttribute('position') !== record.position) {
        const previous = record.geometry;
        record.geometry = makeGeometryView(sourceGeometry, options);
        record.sourceGeometry = sourceGeometry;
        record.position = sourceGeometry.getAttribute('position');
        hull.geometry = record.geometry;
        previous.dispose();
      } else {
        // BufferAttribute references follow CPU deformations directly; keep
        // morph arrays/index in sync if the blink helper adds them later.
        for (const [name, attribute] of Object.entries(sourceGeometry.attributes)) {
          if (record.geometry.getAttribute(name) !== attribute) record.geometry.setAttribute(name, attribute);
        }
        if (record.geometry.getIndex() !== sourceGeometry.getIndex()) record.geometry.setIndex(sourceGeometry.getIndex());
        record.geometry.morphAttributes = sourceGeometry.morphAttributes;
        record.geometry.morphTargetsRelative = sourceGeometry.morphTargetsRelative;
        record.geometry.setDrawRange(sourceGeometry.drawRange.start, sourceGeometry.drawRange.count);
      }
      source.updateWorldMatrix(true, false);
      hull.matrix.multiplyMatrices(inverseRoot, source.matrixWorld);
      hull.matrixWorldNeedsUpdate = true;
      hull.visible = isVisibleThroughRoot(source, root) && !isExcluded(source, root, options.exclude);
      hull.layers.mask = source.layers.mask;
      if (source.morphTargetInfluences) {
        hull.morphTargetInfluences = source.morphTargetInfluences;
        hull.morphTargetDictionary = source.morphTargetDictionary;
      }
      if (source.isSkinnedMesh) {
        hull.skeleton = source.skeleton;
        hull.bindMode = source.bindMode;
        hull.bindMatrix.copy(source.bindMatrix);
        hull.bindMatrixInverse.copy(source.bindMatrixInverse);
      }
      if (source.isInstancedMesh) {
        hull.instanceMatrix = source.instanceMatrix;
        hull.count = source.count;
      }
    }
    group.updateWorldMatrix(false, true);
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    group.removeFromParent();
    for (const record of records) {
      record.materials.forEach((material) => material.dispose());
      record.geometry.dispose();
    }
    records.length = 0;
    group.clear();
  }

  setWidth(options.width ?? 3);
  return { group, setEnabled, setWidth, update, dispose };
}
