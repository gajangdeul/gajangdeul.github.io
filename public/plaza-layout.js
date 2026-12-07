/** Shared coordinates for the compact, walkable portfolio square. */
export const PLAZA_LAYOUT = Object.freeze({
  spawn: [0, .032, 9],
  bounds: { minX: -25, maxX: 25, minZ: -8, maxZ: 21 },
  main: { position: [0, 0, -13], scale: 1.15 },
  works: {
    screen: [-20, 7.2, -12], lookAt: [0, 3, 9], width: 12, height: 6.75,
    entrance: [-12, .032, 3], radius: 4.5, audienceDistance: 6,
    camera: {
      desktop: { distance: 23, height: 4.6, targetHeight: 4.6, fov: 40 },
      portrait: { distance: 14, height: 2.8, targetHeight: 4.6, fov: 80 },
    },
    label: 'WORKS', caption: '작업 보기',
  },
  about: {
    screen: [20, 7.2, -12], lookAt: [0, 3, 9], width: 12, height: 6.75,
    entrance: [12, .032, 3], radius: 4.5, audienceDistance: 6,
    run: { radiusX: 4, radiusZ: 2.5 },
    label: 'ABOUT', caption: '팀 소개',
  },
});
