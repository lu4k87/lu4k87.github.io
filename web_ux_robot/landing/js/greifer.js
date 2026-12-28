// Vacuum Gripper Lite: Anschlusskabel, Saugnapf und Schrauben (Flansch-Achsen in mm, z vom Flansch weg, Buchse bei +y)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** Buchse am J6 (Stirnfläche) und Kabelabgang am Gehäuse: gemessen an link6.stl und vacuum_gripper_lite.stl */
const BUCHSE = V(0, 46, -9), ABGANG = V(0, 37, 27), KNIE = 62, R_KABEL = 2.4;
/** Kabelweg (User 2026-12-28, „Kabel:A“, löst Kabel:C ab): Winkelstecker und Bogen zeigen nach hinten zum Sockel (-x), 88 mm statt 102 mm. Biegelinie eines Kabels dieser Länge; der letzte Punkt steckt in der Tülle */
const LEG = V(-1, 0, 0), WEG = [
  [-20, 62, -9], [-26.4, 62.2, -8.4], [-34.2, 63.8, -3.2], [-36.9, 65.5, 2.3], [-36.6, 68.2, 11.5], [-33.6, 69.6, 17.1],
  [-26.1, 70.7, 23.3], [-19.9, 70.3, 25.6], [-10.6, 67.1, 27], [-5.4, 63, 27.1], [-0.6, 54.5, 27], [0, 45, 27]
].map((p) => V(...p));
/** Drehkörper um die Strecke a → b; profil = [Weg, Radius] in mm */
function dreh(a, b, profil, n = 28) {
  const g = new THREE.LatheGeometry(profil.map(([s, r]) => new THREE.Vector2(r, s)), n),
    d = b.clone().sub(a).normalize();
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d));
  return g.translate(a.x, a.y, a.z);
}
/** zusammenfassen, in Meter; ao = Umgebungsschatten, für alle Ecken gleich */
function fertig(L, ao = 225) {
  const g = mergeGeometries(L.map((x) => {
    const y = x.index ? x.toNonIndexed() : x;
    y.deleteAttribute('uv');
    return y;
  }));
  g.scale(0.001, 0.001, 0.001);
  g.setAttribute('ao', new THREE.BufferAttribute(new Uint8Array(g.attributes.position.count).fill(ao), 1, true));
  g.computeBoundingSphere();
  return g;
}
const rund = (s0, s1, r, f = 0.8) => [[s0, 0], [s0, r - f], [s0 + f * 0.3, r - f * 0.3], [s0 + f, r], [s1 - f, r], [s1 - f * 0.3, r - f * 0.3], [s1, r - f], [s1, 0]];
function kabel() {
  const knie = V(0, KNIE, BUCHSE.z), schwarz = [];
  schwarz.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(WEG), 120, R_KABEL, 14));
  // Winkelstecker: kurzer Körper quer zur Überwurfmutter, Knickschutz mit Rillen
  schwarz.push(dreh(V(0, 55, BUCHSE.z), knie, rund(0, 7, 5.4)), new THREE.SphereGeometry(5.5, 28, 18).translate(0, KNIE, BUCHSE.z));
  schwarz.push(dreh(knie, knie.clone().add(LEG), [[0, 5.5], [9, 5.5], [10, 5.1], [10.6, 4.2], [11.4, 4.2], [11.8, 4.9], [13, 4.8], [13.4, 3.8], [14.2, 3.8], [14.6, 4.5], [15.8, 4.4], [16.2, 3.4], [17, 3.4], [17.4, 4], [19, 3.8], [21, 3], [21, 0]]));
  // Tülle am Gehäuse
  schwarz.push(dreh(ABGANG.clone().setY(35), ABGANG, [[0, 5.6], [2.8, 5.6], [3.6, 5.2], [4.4, 4.2], [5.2, 4.2], [5.6, 4.6], [7, 4.4], [9, 3.6], [12.5, 2.9], [12.5, 0]]));
  // Überwurfmutter mit Rändel
  const mutter = [dreh(V(0, 43, BUCHSE.z), knie, rund(0, 12.4, 5.5, 0.6))];
  for (let i = 0; i < 26; i++) {
    const a = i / 26 * 2 * Math.PI, r = 5.5;
    mutter.push(new THREE.BoxGeometry(0.55, 6.6, 0.55).rotateY(-a).translate(Math.cos(a) * r, 50.6, BUCHSE.z + Math.sin(a) * r));
  }
  return { gummi: fertig(schwarz), nickel: fertig(mutter) };
}
/** zwei Schrauben M6 am Flansch (quer zur Buchse) und zwei kleine neben dem Saugnapf */
function schrauben() {
  const L = [];
  const kopf = (x, y, z, r, h) => {
    L.push(dreh(V(x, y, z), V(x, y, z + 1), [[0, r], [h - 0.5, r], [h, r - 0.5], [h, r * 0.55]], 26));
    const g = new THREE.CylinderGeometry(r * 0.56, r * 0.56, h * 0.55, 6, 1, true).rotateX(Math.PI / 2).translate(x, y, z + h * 0.72);
    g.index.array.reverse(); // Innensechskant: Wände von innen zu sehen
    g.attributes.normal.array.forEach((v, i, a) => { a[i] = -v; });
    L.push(g, new THREE.CircleGeometry(r * 0.56, 6).translate(x, y, z + h * 0.45));
  };
  for (const s of [-1, 1]) {
    kopf(s * 31.5, 0, 3.2, 4.6, 5);
    kopf(0, s * 14, 48.9, 2.7, 1.9);
  }
  return fertig(L, 205);
}
/** Saugnapf mit zwei Falten, Spitze bei 61 mm */
function napf() {
  return fertig([dreh(V(0, 0, 47), V(0, 0, 48), [
    [0, 6.4], [2.6, 6.4], [3.1, 6.0], [3.5, 5.2], [4.2, 5.0], [4.9, 5.4], [6.0, 7.3], [6.8, 7.9], [7.5, 7.7], [8.3, 6.2], [8.9, 5.5], [9.5, 5.6],
    [10.6, 6.6], [12.4, 7.9], [13.7, 8.4], [14.0, 8.2], [13.4, 7.2], [11.6, 5.0], [10.8, 2.2], [10.6, 1.3], [6, 1.2]
  ], 48)], 235);
}
let teile;
/** Netze in Metern; alle Arme der Seite teilen sie sich */
export const greiferTeile = () => (teile ||= { ...kabel(), schrauben: schrauben(), napf: napf() });
