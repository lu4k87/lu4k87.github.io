// Platz des UX-Lab-Logos im Bild (laborwand.js): oben mit etwas Abstand zum Rand, links oder rechts vom Roboter, nie hinter ihm (User 2026-12-31).
// Was davor steht, wird je Bild auf den Bildschirm gerechnet. Daraus folgen die freien Strecken, auf denen die Mitte des Kreises liegen darf.
import * as THREE from 'three';
import { feder, klemm, nach } from './hilfe.js';
/** Abstand zum oberen Rand · zum Roboter und allem anderen davor (Anteil der Bildhöhe) */
const OBEN = 0.07, LUFT = 0.05;
/** So viel vom Weg der Wand geht das Logo mit, wenn sich die Kamera dreht · so schnell kehrt es danach zurück (1/s) */
const MIT = 0.5, ZURUECK = 0.9;
/** Von gut bis knapp. neben = auch nicht über etwas, sonst nur nicht verdeckt · gross, luft = Anteil von Größe und Abstand · malus = so ungern (1 = 30 % der Bildbreite Weg vom Platz des Kapitels). Passt nichts davon, blendet das Logo aus */
const STUFEN = [
  { neben: true, gross: 1, luft: 1, malus: 0 },
  { gross: 1, luft: 1, malus: 0.35 },
  { gross: 1, luft: 0.5, malus: 0.8 },
  { gross: 0.86, luft: 0.5, malus: 2 },
  { gross: 0.72, luft: 0.5, malus: 2.6 }
];
/** Halbmesser um die Gelenke einer Figur, um ihren Kopf (m) */
const LEIB = 0.12, KOPF = 0.2;
/** Rand der Tischplatte (m), Maße wie in tools/landing/rundtisch.mjs */
const RAND = Array.from({ length: 48 }, (_, i) => [Math.cos(i * Math.PI / 24) * 0.54, Math.sin(i * Math.PI / 24) * 0.54]);

const v = new THREE.Vector3(), punkte = new WeakMap();
/** Stützpunkte eines Netzes (Nummern der Ecken): die äußersten in 14 Richtungen, dazu gleichmäßig verteilte. Gelesen werden sie je Bild neu, Kabel verformen sich */
function stuetzen(g) {
  if (punkte.has(g)) return punkte.get(g);
  const p = g.attributes.position, weit = Array.from({ length: 14 }, () => [-1e9, 0]), L = new Set(), schritt = Math.max(1, Math.floor(p.count / 16));
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (i % schritt === 0) L.add(i);
    for (let r = 0; r < 14; r++) {
      const w = r < 6 ? [x, -x, y, -y, z, -z][r] : (r & 1 ? x : -x) + (r & 2 ? y : -y) + (r & 4 ? z : -z);
      if (w > weit[r][0]) weit[r] = [w, i];
    }
  }
  for (const [, i] of weit) L.add(i);
  punkte.set(g, [...L]);
  return punkte.get(g);
}
export const sichtbar = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };

/** Freie Strecken [von, bis] für die Mitte eines Kreises mit Halbmesser r auf der Höhe y. D = Dinge davor: { l, r, F: [links, rechts, oben, unten, …] } (px) · neben = auch nicht darüber (gilt nicht für den Tisch, der reicht fast durchs ganze Bild) */
export function strecken(D, y, r, luft, a, b, neben) {
  const R = r + luft, Z = [];
  for (const d of D) {
    if (neben && !d.tisch) Z.push([d.l - R, d.r + R]);
    else for (let i = 0; i < d.F.length; i += 4) {
      const h = Math.max(d.F[i + 2] - y, 0, y - d.F[i + 3]);
      if (h < R) { const w = Math.sqrt(R * R - h * h); Z.push([d.F[i] - w, d.F[i + 1] + w]); }
    }
  }
  Z.sort((p, q) => p[0] - q[0]);
  const frei = [];
  let x = a;
  for (const [p, q] of Z) {
    if (p >= b) break;
    if (p >= x) frei.push([x, p]);
    x = Math.max(x, q);
  }
  if (x <= b) frei.push([x, b]);
  return frei;
}

export class Logoplatz {
  constructor(A) {
    Object.assign(this, { A, dinge: [], gesucht: -9, quellen: [], x: 0, y: 0, r: 0, sx: 0, sy: 0, art: 0 });
  }
  /** Alles, was vor der Wand stehen kann: Tisch, Arme, Figuren, Bildschirme (userData.deckt), Karten im Bild (auch solange sie noch ausgeblendet sind) */
  suche(k) {
    const L = this.quellen = [{ art: 'tisch' }];
    this.A.B.S.traverseVisible((o) => {
      if (o.glied) { const n = []; o.traverseVisible((e) => { if (e.isMesh) n.push(e); }); L.push({ o, art: 'arm', n }); }
      else if (o.name === 'person') { const b = []; o.traverse((e) => { if (e.isBone) b.push(e); }); L.push({ o, art: 'figur', b }); }
      else if (o.userData.deckt) L.push({ o, art: 'ding' });
    });
    for (const e of k.el.querySelectorAll('.szkarte')) {
      const q = e.getBoundingClientRect();
      if (q.width) L.push({ art: 'karte', F: [q.left, q.right, q.top, q.bottom] });
    }
  }
  /** Umrisse auf dem Bildschirm (px) */
  umrisse(cam, W, H) {
    this.dinge = [];
    for (const q of this.quellen) {
      if (q.o && !sichtbar(q.o)) continue;
      q.o?.updateWorldMatrix(true, true); // gerechnet wird vor dem Zeichnen
      const F = q.F ? [...q.F] : [];
      const auf = (r) => { // v (Welt) mit Halbmesser r
        v.applyMatrix4(cam.matrixWorldInverse);
        if (v.z > -0.05) return;
        const h = r * cam.projectionMatrix.elements[5] / -v.z * H / 2;
        v.applyMatrix4(cam.projectionMatrix);
        const x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H;
        F.push(x - h, x + h, y - h, y + h);
      };
      if (q.art === 'tisch') for (const [x, y] of RAND) auf(0, v.set(x, y, 0));
      else if (q.art === 'arm') for (const e of q.n) for (const i of stuetzen(e.geometry)) auf(0, v.fromBufferAttribute(e.geometry.attributes.position, i).applyMatrix4(e.matrixWorld));
      else if (q.art === 'figur') for (const b of q.b) auf(/head$/i.test(b.name) ? KOPF : LEIB, v.setFromMatrixPosition(b.matrixWorld));
      else if (q.art === 'ding') q.o.traverseVisible((o) => {
        if (!o.isMesh) return;
        const n = F.length, { min, max } = o.geometry.boundingBox || (o.geometry.computeBoundingBox(), o.geometry.boundingBox);
        for (let i = 0; i < 8; i++) auf(0, v.set(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z).applyMatrix4(o.matrixWorld));
        const E = F.splice(n), s = (j, f) => f(...E.filter((_, i) => i % 4 === j));
        if (E.length) F.push(s(0, Math.min), s(1, Math.max), s(2, Math.min), s(3, Math.max)); // ganze Fläche statt der Ecken
      });
      if (!F.length) continue;
      let l = 1e9, r = -1e9;
      for (let i = 0; i < F.length; i += 4) l = Math.min(l, F[i]), r = Math.max(r, F[i + 1]);
      this.dinge.push({ l, r, F, tisch: q.art === 'tisch' });
    }
  }
  /** Alle freien Plätze: { art, r, a, b } · oben = Abstand des Kreises zum oberen Rand (px) */
  plaetze(r, oben, F, W, luft) {
    const rand = klemm(W * 0.02, 16, 64), L = [];
    STUFEN.forEach((s, art) => {
      const h = r * s.gross;
      for (const [a, b] of strecken(this.dinge, oben + h, h, luft * s.luft, F.x + rand + h, F.x + F.w - rand - h, s.neben)) L.push({ art, r: h, a, b });
    });
    return L;
  }
  /** Nächstes Bild: heim, r = Platz und Halbmesser des Kapitels (px) · decke = hier endet die Wand oben (px) · wand = so weit ist sie seit dem letzten Bild gewandert (px) · neu = ausgeblendet, darf an jeden Platz springen · ruht = Bewegung angehalten: ohne Weg gleich ans Ziel.
   *  Danach gelten x, y, r. false: kein Platz, oder das Logo muss erst ausblenden, weil der bessere auf der anderen Seite liegt */
  bild(cam, k, heim, r, decke, F, W, H, wand, dt, neu, ruht) {
    const { zeit, regie: R } = this.A, kopf = R.quer ? 0 : R.kopf + 8 /* hochkant liegt die Kopfzeile über dem Bild */, luft = H * LUFT, ab = Math.exp(-ZURUECK * dt);
    /* so weit nimmt die Wand das Logo gerade mit */
    this.sx = ruht || neu ? 0 : klemm(this.sx * ab + wand[0] * MIT, -r * 0.7, r * 0.7);
    this.sy = ruht || neu ? 0 : klemm(this.sy * ab + wand[1] * MIT, -H * 0.03, H * 0.05);
    const oben = Math.max(Math.max(H * OBEN, kopf, decke + H * 0.02) + this.sy, kopf, decke + 4);
    if (neu || zeit - this.gesucht > 0.7 || zeit < this.gesucht) { this.suche(k); this.gesucht = zeit; }
    this.umrisse(cam, W, H);
    const L = this.plaetze(r, oben, F, W, luft), malus = (p) => STUFEN[p.art].malus + Math.min(1.2, Math.abs(klemm(heim, p.a, p.b) - heim) / (0.3 * F.w)),
      best = L.reduce((q, p) => (!q || malus(p) < malus(q) - 1e-6 ? p : q), null);
    if (neu) {
      if (!best) return false;
      /* reicht die Strecke bis an den Platz des Kapitels: so nah wie möglich, sonst mitten in die freie Fläche */
      const will = heim > best.a - r && heim < best.b + r ? heim : (best.a + best.b) / 2, x = klemm(will, best.a, best.b);
      Object.assign(this, { will, bleibt: x, soll: x, x, xV: 0, r: best.r, y: oben + best.r, yV: 0, art: best.art, drang: 0, eng: 0, rest: 0 });
      return true;
    }
    /* Strecke, auf der es gerade steht. Ist sie zugegangen, rückt es höchstens um einen halben Kreis; größer wird es erst nach einer Sekunde Platz */
    const hier = L.filter((p) => Math.abs(klemm(this.x, p.a, p.b) - this.x) < p.r * 0.5), gut = hier.reduce((q, p) => (!q || p.art < q.art ? p : q), null);
    this.eng = gut && gut.art < this.art ? this.eng + dt : 0;
    const jetzt = gut && (this.eng > 0 && this.eng < 1 && hier.find((p) => p.art === this.art) || gut);
    this.drang = jetzt && best && !hier.includes(best) && malus(best) + 0.6 < STUFEN[jetzt.art].malus ? this.drang + dt : 0;
    if (!jetzt || this.drang > (ruht ? 0 : 0.4)) return false;
    if (jetzt.art && !this.art) this.bleibt = this.soll - this.sx; // kein Platz mehr ganz daneben: dort bleiben, wo es ist, solange nichts es verdeckt
    const andere = this.art !== jetzt.art;
    this.art = jetzt.art;
    const { a, b } = jetzt, will = this.art ? this.bleibt : this.will;
    this.soll = klemm(will + this.sx, a, b);
    if (ruht) Object.assign(this, { x: this.soll, r: jetzt.r, y: oben + jetzt.r });
    else {
      this.r = nach(this.r, jetzt.r, jetzt.r < this.r ? 9 : 2, dt);
      /* schneller als die Feder darf der Arm nur an einen Teil der Luft heran, dann schiebt er das Logo vor sich her. Wird mehr Luft frei, gleitet es dorthin (rest = so weit steht es noch zu nah) */
      const druck = luft * STUFEN[jetzt.art].luft * 0.6 - Math.max(0, this.r - jetzt.r);
      this.rest = andere ? Math.max(0, a - druck - this.x, this.x - b - druck) : nach(this.rest, 0, 3, dt);
      feder(this, 'x', this.soll, 0.7, dt);
      const x = klemm(this.x, a - druck - this.rest, b + druck + this.rest);
      if (x !== this.x) this.x = x, this.xV = 0;
      feder(this, 'y', oben + this.r, 0.25, dt);
    }
    return true;
  }
}
