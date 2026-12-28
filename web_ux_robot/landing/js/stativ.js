// ZED Mini auf dem gedruckten Stativ: Maße aus 3d Prints (CAD)/zed_mini_stand/zed_mini_stand.py (Fuß, Aluprofil 30 × 30, Manschette, Rastgelenk, Kameraplatte)
import * as THREE from 'three';
import { mergeGeometries } from '../lib/addons/utils/BufferGeometryUtils.js';
import { ladeModell } from './modell.js';
import { walze } from './teile.js';
import { TISCH } from './schablone.js';
import { netz } from './kapitel/sicher.js';
import { rad } from './hilfe.js';
/** mm: Achse des Gelenks vor der Profilmitte und über dem Fuß der Manschette · Kamera seitlich und über der Achse */
const VOR = 43, HOCH = 22, SEITE = -31.25, UEBER = 45.25;
const kasten = (x0, x1, y0, y1, z0, z1) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
/** Rundteil ab dem Punkt (x, y, z), Achse nach oben, nach hinten (−x) oder zur Seite (+y) */
const rund = (r, h, x, y, z, achse = 'z') => {
  const g = walze(r, h, 0.8, 40);
  if (achse === 'x') g.rotateY(-Math.PI / 2);
  if (achse === 'y') g.rotateX(-Math.PI / 2);
  return g.translate(x, y, z);
};
const eins = (L) => mergeGeometries(L.map((g) => (g.index ? g.toNonIndexed() : g))).scale(1e-3, 1e-3, 1e-3);
function fuss() {
  const L = [kasten(-18.75, 18.75, -18.75, 18.75, 0, 35), kasten(-26.75, -18, -10, 10, 0, 30), rund(9, 11, -26.75, 0, 20, 'x')];
  for (let i = 0; i < 4; i++) {
    const s = new THREE.Shape([[24.5, 0], [100, 0], [100, 6], [24.5, 30]].map(([x, y]) => new THREE.Vector2(x, y)));
    const rippe = new THREE.ExtrudeGeometry(s, { depth: 4, bevelEnabled: false }).translate(0, 0, -2).rotateX(Math.PI / 2);
    for (const g of [rippe, kasten(24.5, 100, -7, 7, 0, 2.5), rund(14, 3, 100, 0, 0)]) L.push(g.rotateZ((45 + 90 * i) * rad));
  }
  return eins(L);
}
/** Aluprofil mit vier Nuten, h in mm */
function profil(h) {
  const P = [];
  for (let i = 0; i < 4; i++)
    for (const [x, y] of [[15, 15], [4, 15], [4, 12.8], [8, 12.8], [8, 11], [4.5, 7.5], [-4.5, 7.5], [-8, 11], [-8, 12.8], [-4, 12.8], [-4, 15]])
      P.push(new THREE.Vector2(x, y).rotateAround(new THREE.Vector2(), i * Math.PI / 2));
  return eins([new THREE.ExtrudeGeometry(new THREE.Shape(P), { depth: h, bevelEnabled: false })]);
}
const manschette = () => eins([
  kasten(-19.25, 19.25, -19.25, 19.25, 0, 44), kasten(18, VOR, -19.25, -11.75, 0, 44), rund(22, 7.8, VOR, -19.25, HOCH, 'y'),
  kasten(-27.25, -18.5, -19.25, 8, 12, 32), rund(9, 11, -27.25, 0, HOCH, 'x')
]);
/** Kopf mit der Kameraplatte, gemessen ab der Gelenkachse */
const kopf = () => eins([
  rund(22, 7.8, 0, -11.05, 0, 'y'), kasten(-13.25, 13.25, -10.5, -3.25, 0, 25.5), kasten(-16, 16, -43.25, -3.25, 25, 30),
  kasten(-16, -13.5, -43.25, -3.25, 30, 33), kasten(13.5, 16, -43.25, -3.25, 30, 33), rund(9, 11, 0, -3.25, 0, 'y')
]);
/** ort = Kamera in m · neig = Grad nach unten (das Gelenk rastet alle 7,5°) · Blick zum Arm, also nach −x */
export async function stativ(A, { ort, neig }, bau) {
  const g = new THREE.Group(), K = new THREE.Group(), n = neig * rad, L = UEBER / 1000;
  const achse = ort[2] - TISCH - L * Math.cos(n), M = netz(manschette(), 'druck_dunkel', bau), Z = await ladeModell(A.basis + 'geraete/zedm', { bau, stoffe: { led: { stoff: 'led', ei: 2.4 } } });
  M.position.z = achse - HOCH / 1000;
  K.position.set(VOR / 1000, 0, achse);
  K.rotation.y = n;
  Z.rotation.z = Math.PI / 2;
  Z.position.set(0, SEITE / 1000, L);
  K.add(netz(kopf(), 'druck_dunkel', bau), Z);
  g.add(netz(fuss(), 'druck_dunkel', bau), netz(profil((achse + 0.03) * 1000), 'alu', bau), M, K);
  g.rotation.z = Math.PI;
  g.position.set(ort[0] + VOR / 1000 + L * Math.sin(n), ort[1] + SEITE / 1000, TISCH);
  return g;
}
