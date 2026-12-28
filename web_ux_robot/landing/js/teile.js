// Greifbare Teile der Grundszene (Maße wie im Projekt): blue cube 40 mm · red rectangle 40×80×40 · green cylinder ⌀45×50
import * as THREE from 'three';
import { patch, bauTiefe } from './stoffe.js';
const V = THREE.Vector3;
/** Quader mit runden Kanten, z ab 0 */
export function rund(x, y, z, r = 0.003, n = 4) {
  const s = new THREE.Shape(), a = x / 2 - r, b = y / 2 - r, R = r;
  s.moveTo(-a, -b - R + r);
  const e = [[a, -b, -Math.PI / 2], [a, b, 0], [-a, b, Math.PI / 2], [-a, -b, Math.PI]];
  s.moveTo(-a, -y / 2);
  for (const [cx, cy, w] of e) s.absarc(cx, cy, r, w, w + Math.PI / 2);
  const f = r * 0.7,
    g = new THREE.ExtrudeGeometry(
      s,
      {
        depth: z - 2 * f,
        bevelEnabled: true,
        bevelThickness: f,
        bevelSize: f,
        bevelOffset: -f,
        bevelSegments: n,
        curveSegments: n + 2
      }
    );
  g.translate(0, 0, f);
  return g;
}
export function walze(r, h, f = 0.002, n = 64) {
  const p = [
    [0, 0],
    [r - f, 0],
    [r - f * 0.3, f * 0.3],
    [r, f],
    [r, h - f],
    [r - f * 0.3, h - f * 0.3],
    [r - f, h],
    [0, h]
  ].map(
    ([x, y]) => new THREE.Vector2(x, y)
  ),
    g = new THREE.LatheGeometry(p, n);
  g.rotateX(Math.PI / 2);
  return g;
}
export const bauU = (von = 0, bis = 0.1, glut) => ({
  uBau: { value: 0 },
  uVon: { value: von },
  uBis: { value: bis },
  uAchse: { value: new V(0, 0, 1) },
  uGlut: { value: glut || new THREE.Color('#2ee6c8') },
  uForm: { value: new THREE.Vector2(0.10, 0.055) }
}); /* uForm: Ausfransung und Breite der Leuchtkante */
const lack = (c, bau, r = 0.34) => patch(
  new THREE.MeshPhysicalMaterial({ color: c, roughness: r, clearcoat: 0.35, clearcoatRoughness: 0.25 }),
  { korn: 0.25, bau }
);
export class Teil {
  constructor(name, geo, farbe, h, glut, r) {
    this.name = name;
    this.h = h;
    this.r = r;
    this.bau = bauU(0, h, glut);
    this.m = new THREE.Mesh(geo, lack(farbe, this.bau));
    this.m.castShadow = this.m.receiveShadow = true;
    this.m.customDepthMaterial = bauTiefe(this.bau);
    this.p = new V();
    this.w = 0;
    this.los = true;
    this.da = 0;
    this.soll = 0;
    this.wohin = null;
    this.vz = 0;
    this.auf = 0; // Höhe, auf der es liegt (m): 0 = Tisch, sonst Oberkante des Teils darunter
    this.m.visible = false;
  }
  /** neuer Platz: am alten auflösen, am neuen aufbauen */
  nach(x, y, w = 0, z = 0) {
    if (this.soll && this.da > 0.5 && Math.hypot(this.p.x - x, this.p.y - y) < 0.002 && Math.abs(this.p.z - z) < 0.002)
      return;
    this.wohin = { x, y, z, w };
    this.auf = Math.max(0, z);
  }
  weg() {
    this.soll = 0;
    this.wohin = null;
  }
  schritt(dt, boden) {
    if (boden != null) boden = Math.max(boden, this.auf);
    if (this.wohin) {
      this.da -= dt * 4;
      if (this.da <= 0) {
        this.da = 0;
        Object.assign(this.p, { x: this.wohin.x, y: this.wohin.y, z: this.wohin.z });
        this.w = this.wohin.w;
        this.wohin = null;
        this.soll = 1;
        this.vz = 0;
      }
    } else this.da += Math.sign(this.soll - this.da) * Math.min(Math.abs(this.soll - this.da), dt * 2.2);
    if (this.los && this.da > 0 && boden != null && this.p.z > boden) {
      this.vz += 9.81 * dt;
      this.p.z = Math.max(boden, this.p.z - this.vz * dt);
      if (this.p.z <= boden) this.vz = 0;
    }
    this.m.visible = this.da > 0.001;
    if (this.los) {
      this.m.position.copy(this.p);
      this.m.rotation.z = this.w;
    }
    this.bau.uBau.value = this.da;
    this.bau.uVon.value = this.m.position.z - 0.001;
    this.bau.uBis.value = this.m.position.z + this.h + 0.001;
  }
}
/** Höhe, auf der t liegen bleibt: der Tisch oder ein Teil genau darunter */
export const unter = (t, alle) => alle.reduce((h, u) => {
  const q = u.wohin || u.p;
  return u !== t && u.los && (u.soll || u.wohin) && t.p.z > q.z + u.h - 0.012 && Math.hypot(q.x - t.p.x, q.y - t.p.y) < 0.02 ? Math.max(h, (q.z || 0) + u.h) : h;
}, 0);
export function baueTeile(glut) {
  return {
    blau: new Teil('blue cube', rund(0.04, 0.04, 0.04), '#164fc4', 0.04, glut, 0.028),
    rot: new Teil('red rectangle', rund(0.04, 0.08, 0.04), '#c01a16', 0.04, glut, 0.042),
    gruen: new Teil('green cylinder', walze(0.0225, 0.05), '#12804a', 0.05, glut, 0.0225)
  };
}
