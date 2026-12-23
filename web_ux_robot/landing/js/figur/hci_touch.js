// Unverändert aus UX Robot übernommen (Stand 584f8182), nur der Teil für die Figur
import * as THREE from 'three';
// Rote Haut ueber einem Koerperteil: gleiche Netze und Knochen, nur die Dreiecke der Knochen in bones
export function buildTint(meshes, bones) {
  const out = [];
  for (const m of meshes) {
    if (!m.isSkinnedMesh) continue;
    const { skinIndex, skinWeight } = m.geometry.attributes, idx = m.geometry.index;
    const own = m.skeleton.bones.map(b => bones(b.name)), tris = [];
    const on = (v) => {
      let w = 0;
      for (let k = 0; k < 4; k++) if (own[skinIndex.getComponent(v, k)]) w += skinWeight.getComponent(v, k);
      return w > 0.5;
    };
    for (let i = 0, n = idx ? idx.count : skinIndex.count; i < n; i += 3) {
      const t = [0, 1, 2].map(k => (idx ? idx.getX(i + k) : i + k));
      if (t.every(on)) tris.push(...t);
    }
    if (!tris.length) continue;
    const geo = new THREE.BufferGeometry();
    for (const k of ['position', 'normal', 'skinIndex', 'skinWeight']) geo.setAttribute(k, m.geometry.attributes[k]);
    geo.setIndex(tris);
    const skin = new THREE.SkinnedMesh(geo, new THREE.MeshStandardMaterial({
      color: RED,
      emissive: RED,
      emissiveIntensity: 0.3,
      transparent: true,
      opacity: 0.72,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }));
    skin.frustumCulled = false;
    skin.position.copy(m.position);
    skin.quaternion.copy(m.quaternion);
    skin.scale.copy(m.scale);
    m.parent.add(skin);
    skin.updateMatrixWorld(true);
    skin.bind(m.skeleton, m.bindMatrix);
    out.push(skin);
  }
  return out;
}
