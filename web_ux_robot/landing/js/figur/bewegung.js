// Haltung aus echten Bewegungsaufnahmen (Microsoft Rocketbox, MIT; Datei m/figur/bewegung.bin aus tools/landing/gang.py): Gang und ruhiges Stehen.
// Die Aufnahmen gehören zum selben Skelett wie die Figur; hier werden sie einmal auf ihr Führ-Skelett (hci_human.js) umgerechnet
import * as THREE from 'three';
import { nochmal } from '../hilfe.js';
const Q = THREE.Quaternion, FPS = 10;
/** Knochen der Datei → [Führ-Knochen, sein Elternteil] in dieser Reihenfolge */
const KETTE = [['Hips', null, 'Pelvis'], ['Spine1', 0, 'Spine1'], ['Spine2', 1, 'Spine2'], ['Neck', 2, 'Neck'], ['Head', 3, 'Head'],
  ...[['Left', 'L', 5], ['Right', 'R', 9]].flatMap(([s, k, i]) => [[s + 'Shoulder', 2, k + 'Clavicle'], [s + 'Arm', i, k + 'UpperArm'], [s + 'ForeArm', i + 1, k + 'Forearm'], [s + 'Hand', i + 2, k + 'Hand']])];
export async function bewegung(fig, url = new URL('../../m/figur/bewegung.bin', import.meta.url).href) {
  const D = await nochmal(async () => {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${url}: ${r.status}`);
    return r.arrayBuffer();
  }), [K, nG, nS, nF] = new Uint16Array(D, 0, 4), roh = new Int16Array(D, 8, (nG + nS) * K * 4), zahl = new Float32Array(D.slice(8 + roh.byteLength));
  if (K !== KETTE.length) throw new Error(`bewegung.bin: ${K} Knochen statt ${KETTE.length}`);
  /* Ruhelage der Figur-Knochen (Führ-Skelett ohne Drehung) */
  const ruhe = {}, gross = new THREE.Vector3(), ort = new THREE.Vector3();
  fig.reset();
  fig.place(0, 0, 0, 0);
  fig.update();
  fig.group.traverse((o) => {
    if (o.isBone) o.matrixWorld.decompose(ort, ruhe[o.name.replace(/[ _]/g, '').replace(/^Bip01/, '')] = new Q(), gross);
  });
  const welt = KETTE.map(() => new Q()), lokal = new Float32Array(roh.length);
  for (let b = 0; b < nG + nS; b++) KETTE.forEach(([, v, k], i) => {
    const o = (b * K + i) * 4;
    welt[i].set(roh[o], roh[o + 1], roh[o + 2], roh[o + 3]).normalize().multiply(ruhe[k].clone().invert());
    (v === null ? welt[i].clone() : welt[v].clone().invert().multiply(welt[i])).toArray(lokal, o);
  });
  const a = new Q(), s = new Q(), hol = (ab, n, x, i, z) => {
    const j = Math.floor(x), o = (ab + j % n) * K + i, p = (ab + (j + 1) % n) * K + i;
    return z.fromArray(lokal, o * 4).slerp(s.fromArray(lokal, p * 4), x - j);
  }, B = KETTE.map(([n]) => fig.bones[n]), mass = gross.x * 100, hoch = zahl.subarray(0, nG), fuss = zahl.subarray(nG);
  return {
    /** Fußkurve an der Stelle u (0 = Ballen löst sich): [Weg 0…1, Ballenhöhe m, Neigung rad] */
    kurve(u) {
      const x = u * nF, j = Math.floor(x), t = x - j, o = (j % nF) * 3, p = ((j + 1) % nF) * 3;
      return [0, 1, 2].map((i) => fuss[o + i] + ((i || p ? fuss[p + i] : 1) - fuss[o + i]) * t);
    },
    /** Haltung setzen: t = Zeit im Stehen (s), phase = Umlauf des Gangs 0…1, g = Anteil des Gangs */
    setze(t, phase, g) {
      const x = phase * nG % nG, y = Math.max(0, t) * FPS % nS;
      B.forEach((k, i) => {
        hol(nG, nS, y, i, k.quaternion);
        if (g > 0.001) k.quaternion.slerp(hol(0, nG, x, i, a), g);
      });
      if (g <= 0.001) return;
      const j = Math.floor(x), h = hoch[j % nG] + (hoch[(j + 1) % nG] - hoch[j % nG]) * (x - j);
      fig.bones.Hips.position.z += h * mass * g;
      fig.bones.Hips.position.x -= 0.018 * Math.cos(2 * Math.PI * (phase - 0.21)) * g; // Gewicht über dem Standbein (die Aufnahme hat das Schwanken herausgerechnet)
    }
  };
}
