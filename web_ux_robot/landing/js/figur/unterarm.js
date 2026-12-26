// Unterarm dreht sich wie Elle und Speiche: Die Figur hat nur einen Unterarmknochen, eine gedrehte Handfläche schnürte ihr Handgelenk sonst ein.
// Drehknochen liegen auf dem Unterarm und übernehmen die Drehung der Hand stufenweise, vom Ellbogen (nichts) bis zum Handgelenk (ganz)
import * as THREE from 'three';
const STUFEN = 6, VON = 0.12, BIS = 0.94; // Anteil der Unterarmlänge, auf dem sich die Haut dreht
const M = THREE.Matrix4, Q = THREE.Quaternion, V = THREE.Vector3;
const name = (b) => b.name.replace(/[ _]/g, '').replace(/^Bip01/, '');

/** Gewichte des Unterarmknochens auf die Drehknochen verteilen; je Ecke zählen höchstens vier Knochen */
function gewichte(netz, arme, erster) {
  const g = netz.geometry, P = g.attributes.position, I = g.attributes.skinIndex, W = g.attributes.skinWeight, n = P.count,
    i2 = new Uint16Array(n * 4), w2 = new Float32Array(n * 4), v = new V();
  for (let e = 0; e < n; e++) {
    const L = [];
    for (let j = 0; j < 4; j++) {
      const k = I.getComponent(e, j), w = W.getComponent(e, j), a = arme.findIndex((x) => x.k === k);
      if (!w) continue;
      if (a < 0) {
        L.push([k, w]);
        continue;
      }
      const { inv, achse, lang } = arme[a], t = v.fromBufferAttribute(P, e).applyMatrix4(netz.bindMatrix).applyMatrix4(inv).dot(achse) / lang,
        s = THREE.MathUtils.clamp((t - VON) / (BIS - VON), 0, 1) * STUFEN, u = Math.min(STUFEN - 1, Math.floor(s)), nr = (x) => (x ? erster + a * STUFEN + x - 1 : k);
      L.push([nr(u), w * (1 - s + u)], [nr(u + 1), w * (s - u)]);
    }
    L.sort((a, b) => b[1] - a[1]).length = Math.min(4, L.length);
    const summe = L.reduce((x, [, w]) => x + w, 0) || 1;
    L.forEach(([k, w], j) => {
      i2[e * 4 + j] = k;
      w2[e * 4 + j] = w / summe;
    });
  }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(i2, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(w2, 4));
}

/** Drehknochen einbauen; liefert die Funktion, die sie nach jeder neuen Haltung nachführt */
export function unterarme(gruppe) {
  const netze = new Map(), drehen = [];
  gruppe.traverse((o) => {
    if (o.isSkinnedMesh && o.skeleton.bones.some((b) => name(b) === 'RForearm')) netze.set(o.skeleton, [...(netze.get(o.skeleton) || []), o]);
  });
  for (const [alt, liste] of netze) {
    const arme = ['L', 'R'].map((s) => {
      const k = alt.bones.findIndex((b) => name(b) === s + 'Forearm'), h = alt.bones.findIndex((b) => name(b) === s + 'Hand'), inv = alt.boneInverses[k],
        ruhe = new M().multiplyMatrices(inv, alt.boneInverses[h].clone().invert()), achse = new V().setFromMatrixPosition(ruhe), lang = achse.length(),
        glied = Array.from({ length: STUFEN }, (_, i) => Object.assign(new THREE.Bone(), { name: `${s}Unterarm${i + 1}` }));
      alt.bones[k].add(...glied);
      return { k, inv, achse: achse.divideScalar(lang), lang, glied, hand: alt.bones[h], ruhe: new Q().setFromRotationMatrix(new M().extractRotation(ruhe)).invert() };
    }), neu = new THREE.Skeleton([...alt.bones, ...arme.flatMap((a) => a.glied)], [...alt.boneInverses, ...arme.flatMap((a) => a.glied.map(() => a.inv.clone()))]);
    for (const g of new Set(liste.map((o) => o.geometry))) gewichte(liste.find((o) => o.geometry === g), arme, alt.bones.length);
    for (const o of liste) o.skeleton = neu;
    drehen.push(...arme);
  }
  const q = new Q();
  return () => {
    for (const { achse, glied, hand, ruhe } of drehen) {
      q.multiplyQuaternions(hand.quaternion, ruhe);
      let w = 2 * Math.atan2(q.x * achse.x + q.y * achse.y + q.z * achse.z, q.w);
      if (w > Math.PI) w -= 2 * Math.PI;
      if (w < -Math.PI) w += 2 * Math.PI;
      glied.forEach((b, i) => b.quaternion.setFromAxisAngle(achse, w * (i + 1) / STUFEN));
    }
  };
}
