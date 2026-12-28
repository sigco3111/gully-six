// GULLY SIX - lighting looks. A: golden hour (default). B: blue hour, for later.
export const LOOKS = {
  A: {
    el: 0.26, az: -0.16,
    sun: { color: '#ffb877', intensity: 4.6 },
    hemi: { sky: '#9ab6de', ground: '#b07a4e', intensity: 1.55 },
    fog: { col: '#e0b48c', colK: 0.9, sun: '#ff9a4a', sunK: 0.9, den: 0.0021, h: 0.0052, glow: 0.55 },
    sky: { zen: '#25457e', mid: '#e9a878', sunCol: '#ffcf9a', sunK: 3.4, cloudLit: '#ffd7b0', cloudDark: '#7d7fa6', cloud: 0.42 },
    post: { exposure: 0.96, bloom: 0.42, rays: 0.42, sat: 1.08, contrast: 1.06, vig: 0.36, shadowTint: '#2b2a5e', shadowK: 0.09, highTint: '#ffd9b0' },
  },
  B: {
    el: 0.09, az: -0.9,
    sun: { color: '#9fc4ff', intensity: 1.6 },
    hemi: { sky: '#5a7ab0', ground: '#3a2f4a', intensity: 1.5 },
    fog: { col: '#3a4c78', colK: 0.9, sun: '#ff9a5a', sunK: 0.35, den: 0.0022, h: 0.0042, glow: 0.6 },
    sky: { zen: '#0b1b3a', mid: '#3f5f96', sunCol: '#ffb27a', sunK: 1.2, cloudLit: '#c9b8d8', cloudDark: '#2a3358', cloud: 0.5 },
    post: { exposure: 1.35, bloom: 0.62, rays: 0.18, sat: 1.06, contrast: 1.1, vig: 0.42, shadowTint: '#1b2a66', shadowK: 0.14, highTint: '#ffe0c0' },
    lamps: [[-5, '#ffb066', 9], [-11, '#ffb066', 9], [-17, '#ffb066', 9], [-23, '#ffb066', 9], [-29, '#ffb066', 9], [-35, '#ffb066', 9]],
  },
};
export function applyLook(L, { sun, hemi, sky, U, look }) {
  sun.color.set(L.sun.color); sun.intensity = L.sun.intensity;
  hemi.color.set(L.hemi.sky); hemi.groundColor.set(L.hemi.ground); hemi.intensity = L.hemi.intensity;
  U.uFogCol.value.set(L.fog.col).multiplyScalar(L.fog.colK); U.uFogSun.value.set(L.fog.sun).multiplyScalar(L.fog.sunK);
  U.uFogDen.value = L.fog.den; U.uFogH.value = L.fog.h; U.uGlow.value = L.fog.glow;
  sky.u.uZen.value.set(L.sky.zen); sky.u.uMid.value.set(L.sky.mid); sky.u.uSunCol.value.set(L.sky.sunCol).multiplyScalar(L.sky.sunK);
  sky.u.uCloudLit.value.set(L.sky.cloudLit); sky.u.uCloudDark.value.set(L.sky.cloudDark); sky.u.uCloud.value = L.sky.cloud;
  const p = L.post;
  look.exposure.value = p.exposure; look.bloom.value = p.bloom; look.rays.value = p.rays; look.sat.value = p.sat;
  look.contrast.value = p.contrast; look.vig.value = p.vig;
  look.shadowTint.value.set(p.shadowTint).multiplyScalar(p.shadowK); look.highTint.value.set(p.highTint);
}
