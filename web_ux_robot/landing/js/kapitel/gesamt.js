// Gesamtübersicht (User-Wahl 2026-12-26, Alles:C): In der Mitte der Arm mit den elf Steuerungskomponenten, darum die sieben Szenen als Inseln.
// Breit bleibt der Überblick mit allen sieben Inseln stehen (User 2026-12-27); links wählt der Besucher ein Eingabe-Paar (multimodal) oder eine Insel, derselbe Knopf führt zurück.
// Schmal führt das Scrollen vom Überblick über die Paare zu jeder Insel.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { ik, ladeArm } from '../arm.js';
import { farbe } from '../buehne.js';
import { Faden, kreis } from '../faden.js';
import { nach, rad, stufe } from '../hilfe.js';
import { walze } from '../teile.js';
import { Welt } from '../welt.js';
import { V } from './helfer.js';
import { DECKUNG, leitungen } from './leitungen.js';
import { netz } from './sicher.js';
import { leeresGlas } from './szenen.js';

const h1 = new V(), h2 = new V(), h4 = new THREE.Matrix4(), box = new THREE.Box3();
/** Szene je Insel (Reihenfolge der Kapitel): Welten, Ausschnitt der Szene in Metern (Mitte m, Radius r, Unterkante b, Oberkante h), Blickhöhe auf der Insel; oben = Höhe des Schilds, wenn etwas höher ist als der Arm, ohne(x, y, z) = Teile, die der Rand sonst nur anschneidet.
 *  Nah am Roboter (User 2026-12-27): Tische und Tresen enden knapp unter der Arbeitsfläche, vom Rest der Halle bleibt nur, was der Arm erreicht. */
const SZENE = [
  { welt: ['raum'], m: [0.16, 0, 0], r: 0.60, b: -0.025, h: 1.1, blick: 0.24 },
  { welt: ['logistik'], m: [0.24, 0, 0], r: 0.66, b: -0.025, h: 1.2, blick: 0.24, ohne: (x, y, z) => x < -0.2 || y < -0.445 || y > 0.4 || (y < -0.42 && z < -0.01) || (y < -0.34 && z > 0.012) || (x > 0.85 && z > 0.06) }, // Schutzzaun, Untergestell, Monitor (sein Fuß bleibt: der Schatten ist eingerechnet), Bandende
  { welt: ['amr'], m: [0.10, 0, -0.1], r: 0.66, b: -0.2, h: 0.9, blick: 0.28 },
  { welt: ['bau'], m: [0.02, 0, 0], r: 0.74, b: -0.06, h: 1.2, blick: 0.40, oben: 1.0 },
  { welt: ['bar'], m: [0.14, 0, 0], r: 0.60, b: -0.06, h: 0.74, blick: 0.38, oben: 0.83 },
  { welt: ['raum', 'labor'], m: [0.16, 0, 0], r: 0.60, b: -0.025, h: 1.1, blick: 0.24 },
  { welt: [], blick: 0.2 } // Feld: eigener Boden mit dem Rover
];

// ── Lage: Halbkreis hinter der Bühne, aus Sicht der Kamera ──
/** Radius einer Insel · Abstand zur Mitte · Winkel und Höhe je Insel */
const RI = 0.57, WEIT = 2.02, WINKEL = [-22, 24, 62, 100, 138, 176, 222], HOCH = [0.02, 0.22, 0.30, 0.34, 0.30, 0.22, 0.02];
const BLICK = -50 * rad, RECHTS = new V(-Math.sin(BLICK), Math.cos(BLICK), 0), VORN = new V(Math.cos(BLICK), Math.sin(BLICK), 0);
const PLATZ = WINKEL.map((g, i) => new V().addScaledVector(RECHTS, Math.cos(g * rad) * WEIT * 1.12).addScaledVector(VORN, -Math.sin(g * rad) * WEIT * 0.92).setZ(HOCH[i]));

// ── Kamera ──
const ALLES = { c: [3.72, -4.43, 3.05], t: [-0.32, 0.38, 0.02], f: 30.5, b: 0 }, MITTE = { c: [1.98, -2.36, 1.86], t: [0, 0, 0.06], f: 33, b: 0 };
/** Die Inseln rechts zeigt die Kamera von der Seite (Grad), „Standard“ am weitesten: Sonst läge die Bühne hinter dem Text */
const SEITLICH = [38, 6, 4, 0, 0, 0, 0];
const NAH = PLATZ.map((p, i) => {
  const w = SEITLICH[i] * rad, z = p.z + SZENE[i].blick,
    c = p.clone().addScaledVector(VORN, 1.95 * Math.cos(w)).addScaledVector(RECHTS, 1.95 * Math.sin(w)).addScaledVector(h1.copy(p).setZ(0).normalize(), 0.10);
  return { c: [c.x, c.y, z + 0.80], t: [p.x, p.y, z], f: 33, b: 0.004 };
});
/** Zwischen zwei Halten: etwas höher und weiter offen */
const zwischen = (a, b) => ({ c: a.c.map((x, i) => (x + b.c[i]) / 2 + (i === 2 ? 0.25 : 0)), t: a.t.map((x, i) => (x + b.t[i]) / 2), f: 36, b: 0 });
const LAGEN = [ALLES, ALLES, MITTE, MITTE, ...NAH.flatMap((n, i) => [zwischen(NAH[i - 1] || MITTE, n), n])];
/** Halte: 0 Überblick · 1 Eingabe-Paare · 2 … 8 Inseln; Ablauf des Kapitels u = 0 … 1 */
const ENDE = LAGEN.length - 1, UEBERBLICK = 0, PAARE = 1, INSEL = 2;
const zuU = (s) => (s === UEBERBLICK ? 0.02 : (s === PAARE ? 2.4 : 5 + 2 * (s - INSEL)) / ENDE);
const haltBei = (u) => {
  const x = u * ENDE;
  return x < 1.5 ? UEBERBLICK : x < 4 ? PAARE : Math.min(INSEL + 6, Math.round((x - 5) / 2) + INSEL);
};
/** Breite : Höhe, die das Bild je Lage mindestens braucht; ist neben dem Text weniger frei, öffnet sich der Bildwinkel */
const BRAUCHT = [2, 2, 1.45, 1.45, 1.25];
function passeAn(A, k) {
  const F = A.regie.frei, v = F && F.w / F.h;
  if (!v || Math.abs(v - (k.passt || 0)) < 0.01) return;
  k.passt = v;
  k.poses.forEach((p, i) => {
    p.f0 ??= p.f;
    p.f = 2 * Math.atan(Math.tan(p.f0 * rad / 2) * Math.max(1, (BRAUCHT[i] ?? BRAUCHT.at(-1)) / v)) / rad;
  });
}

// ── Inseln ──
const ohneSchatten = (g) => g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = false; });
/** Feld: runder Acker mit flachen Wellen, darauf der Räum-Rover */
async function feld(A, g) {
  const L = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), [{ scene }, t] = await Promise.all([
      L.loadAsync(A.basis + 'feld/rover.glb'), new THREE.TextureLoader().loadAsync(A.basis + 'feld/insel_boden.webp')
    ]), P = new THREE.RingGeometry(0.0001, RI, 96, 40), p = P.attributes.position;
  for (let j = 0; j < p.count; j++) {
    const x = p.getX(j), y = p.getY(j);
    p.setZ(j, (Math.sin(x * 21 + 1) * Math.cos(y * 17) + 0.5 * Math.sin(x * 47 + y * 39)) * 0.006 + 0.012);
  }
  P.computeVertexNormals();
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  box.setFromObject(scene).getSize(h1);
  const s = RI * 1.25 / Math.max(h1.x, h1.y, h1.z), m = box.getCenter(h2);
  scene.scale.multiplyScalar(s);
  scene.position.set(-m.x * s, -m.y * s, 0.012 - box.min.z * s);
  g.add(new THREE.Mesh(P, new THREE.MeshStandardMaterial({ map: t, roughness: 1 })), scene);
  ohneSchatten(g);
}
/** Eine Halle ist viel größer als ihre Insel: Nur die Dreiecke im Ausschnitt bleiben. Die Eckpunkte teilt sie mit der großen Szene. */
function schneide(m, { m: [mx, my], r, b, h, ohne }) {
  const { index: { array: I }, attributes: at } = m.geometry, n = at.position.count, x = new Float32Array(n), y = new Float32Array(n), z = new Float32Array(n), bleibt = [];
  for (let i = 0; i < n; i++) {
    h1.fromBufferAttribute(at.position, i).applyMatrix4(m.matrixWorld);
    x[i] = h1.x - mx;
    y[i] = h1.y - my;
    z[i] = h1.z;
  }
  const weg = (w, p, q, s, g) => (w[p] > g && w[q] > g && w[s] > g) || (w[p] < -g && w[q] < -g && w[s] < -g);
  for (let i = 0; i < I.length; i += 3) {
    const [p, q, s] = [I[i], I[i + 1], I[i + 2]];
    if (!weg(x, p, q, s, r) && !weg(y, p, q, s, r) && Math.min(z[p], z[q], z[s]) < h && Math.max(z[p], z[q], z[s]) > b - 0.004
      && !ohne?.((x[p] + x[q] + x[s]) / 3 + mx, (y[p] + y[q] + y[s]) / 3 + my, (z[p] + z[q] + z[s]) / 3)) bleibt.push(p, q, s);
  }
  if (!bleibt.length) return (m.visible = false);
  if (bleibt.length < I.length) {
    const g = new THREE.BufferGeometry();
    for (const k in at) g.setAttribute(k, at[k]);
    g.setIndex(new THREE.BufferAttribute(new I.constructor(bleibt), 1));
    g.boundingSphere = m.geometry.boundingSphere.radius < r ? m.geometry.boundingSphere : new THREE.Sphere(new V(mx, my, (b + h) / 2).applyMatrix4(h4.copy(m.matrixWorld).invert()), Math.hypot(r, (h - b) / 2 + 0.1));
    m.geometry = g;
  }
}
/** Halle, verkleinert auf die Insel; ihr Arm arbeitet mit */
async function halle(A, g, S) {
  const s = RI / S.r;
  g.scale.setScalar(s);
  g.position.set(-S.m[0] * s, -S.m[1] * s, -S.b * s);
  g.welten = await Promise.all(S.welt.map(async (n) => {
    const w = await new Welt(A, n, { licht: { restDunkel: 0.55 } }).lade();
    w.g.visible = true;
    w.u.uHoch.value = S.h - S.m[2];
    w.u.uTief.value = S.b - S.m[2] - 0.004;
    w.u.uRest.value = 0.85;
    if (n === 'raum' && w.teile.labor) w.teile.labor.visible = false;
    leeresGlas(w);
    ohneSchatten(w.g);
    w.g.updateMatrixWorld(true);
    w.g.traverse((m) => {
      if (!m.isMesh) return;
      if (m.material.colorWrite) schneide(m, S);
      else m.visible = false; // Tiefe von Glas zählt nur für die Unschärfe
    });
    g.add(w.g);
    return w;
  }));
  g.arm = await ladeArm(A.basis);
  ohneSchatten(g.arm);
  g.arm.stelle(ik(h1.set(0.27, 0.05, 0.22), [0, 0, 0, 0, 0, 0], 0));
  g.add(g.arm);
}
async function insel(A, S, nr) {
  const g = new THREE.Group(), innen = new THREE.Group(), rand = new Faden(160, { farbe: farbe('akzent'), breite: 2.6, schweif: 0.5, grundk: 0.7 }), platte = netz(walze(RI * 1.07, 0.02, 0.004, 128), 'alu_dunkel', null);
  rand.setze(kreis(RI * 1.04, 0.002, 160));
  platte.position.z = -0.022;
  platte.castShadow = false;
  g.add(platte, rand, innen);
  g.oben = S.r ? ((S.oben ?? 0.62) - S.b) * RI / S.r : RI * 0.85;
  /* Datei nicht ladbar: Die Insel bleibt leer, die übrigen stehen */
  await (S.r ? halle(A, innen, S) : feld(A, innen)).catch((e) => console.warn('Insel', nr, e));
  g.bild = (da, t) => {
    g.visible = da > 0.004;
    if (!g.visible) return;
    g.updateWorldMatrix(true, true);
    for (const w of innen.welten || []) {
      w.u.uMasse.value = 1 / innen.getWorldScale(h2).x;
      innen.localToWorld(w.u.uMitte.value.set(...S.m));
      w.u.uRadius.value = S.r * 0.98 * Math.min(1, 0.05 + da);
      w.licht();
      w.u.uRest.value = 0.85;
    }
    innen.arm?.stelle(ik(h1.set(0.27 + 0.05 * Math.sin(t * 0.7 + nr), 0.12 * Math.sin(t * 0.5 + nr * 1.7), 0.20 + 0.05 * Math.sin(t + nr * 0.6)), innen.arm.q, 0));
    rand.U.uKopf.value = (t * 0.25 % 1) * rand.laenge;
  };
  return g;
}

/** Wechsel zum nächsten Paar (s); ein selbst gewähltes bleibt, bis der Besucher weitergeht · danach läuft der Auftrag von der Mitte zu den Inseln */
const WECHSEL = 4.6, HINAUS = 1.5;
export const gesamt = {
  kleinAb: true,
  leitung: true,
  dreh: 'rund',
  ring: (u) => -0.6 + u * 0.35,
  bis: 0.9 / ENDE, // bis hierher steht die Kamera im Überblick
  dauer: 18, // im Rundgang: jedes Paar einmal
  ruhe: 0.02,
  kamera: LAGEN,
  async bau(A, k) {
    await A.ladeKleinLauf;
    const G = new THREE.Group(), L = leitungen(A), ak = farbe('akzent'), je = (s) => [...k.el.querySelectorAll(s)], inseln = je('[data-tu="g_insel"]'), tasten = je('[data-tu="g_paar"]'), saetze = je('.g-satz > div');
    /* dieselben Paare und Namen wie in „Multimodal“ und der Übersicht */
    const paare = [...document.querySelectorAll('#multi [data-paar][data-tu]')].map((b) => b.dataset.paar.split(',').map(Number)), namen = [...document.querySelectorAll('#uebersicht .wahl a')];
    A.B.S.add(G);
    let halt = -1, an = 0, uhr = WECHSEL, seit = 0, zeigt = -1;
    const X = await Promise.all(SZENE.map(async (S, i) => {
      const g = await insel(A, S, i), p = PLATZ[i], a = p.clone().setZ(0).normalize(), von = a.clone().multiplyScalar(1.10), bis = p.clone().addScaledVector(a, -RI * 1.06),
        f = new Faden(60, { farbe: ak, breite: 3, schweif: 0.3, grundk: 0.3 }), stiel = netz(walze(0.05, 1, 0.004, 40), 'alu_dunkel', null);
      f.setze(Array.from({ length: 60 }, (_, j) => new V().lerpVectors(von, bis, j / 59).add(h1.set(0, 0, 0.10 * Math.sin(Math.PI * j / 59)))));
      stiel.castShadow = false;
      stiel.position.copy(p).setZ(-0.05);
      g.position.copy(p);
      G.add(g, f, stiel);
      return { g, f, stiel, k: 0, da: 1 };
    }));
    X.forEach(({ g }, i) => {
      const b = inseln[i].querySelector('b');
      A.schilder.neu({ kap: k, text: [b.dataset.de, b.dataset.en], seite: 'o', still: true, rang: 1, ort: () => h2.copy(PLATZ[i]).setZ(PLATZ[i].z + g.oben + 0.05), da: () => stufe(k.e, 0.6, 1) * +(X[i].da > 0.6) });
    });
    A.schilder.neu({ kap: k, text: ['<b>UX Robot</b>'], seite: 'o', still: true, rang: 3, ort: () => h2.set(0, 0, 0.62), da: () => +(halt <= PAARE) });
    namen.forEach((a, i) => A.schilder.neu({
      kap: k, text: [a.dataset.kurz, a.dataset.kurzEn], seite: 'o', still: true, art: 'stark', rang: 2,
      ort: () => A.B.plaetze[i].getWorldPosition(h2).setZ(0.19),
      da: () => +(halt <= PAARE && paare[an].includes(i))
    }));
    const nimm = (i, bleibt = WECHSEL) => {
      an = i;
      uhr = bleibt;
      seit = 0;
      zeigt = -1;
    };
    const spule = (s) => {
      A.regie.spule(zuU(s), true);
      A.schmutz = true;
    };
    const zurInsel = (i) => spule(halt === INSEL + i ? UEBERBLICK : INSEL + i);
    /** Insel unter dem Zeiger */
    const unter = (e) => PLATZ.findIndex((p) => {
      const q = A.griffe.px(h1.copy(p)), x = q.x, y = q.y, r = A.griffe.px(h1.copy(p).addScaledVector(RECHTS, RI));
      return Math.hypot(e.clientX - x, (e.clientY - y) / 0.75) < Math.abs(r.x - x);
    });
    return {
      fuehrt: true,
      gruppe: G,
      teile: { blau: [0.24, -0.215, 0.8], rot: [0.33, 0.125, 1.5], gruen: [0.17, 0.25, 0] }, // zwischen den Leitungen, wie in der Übersicht
      tu: {
        g_insel: (b) => zurInsel(Number(b.dataset.g)),
        g_paar: (b) => {
          if (b.getAttribute('aria-pressed') === 'true') return spule(UEBERBLICK);
          nimm(Number(b.dataset.g), Infinity);
          spule(PAARE);
        }
      },
      ueber: (e) => unter(e) >= 0,
      klick(e) {
        const i = unter(e);
        if (i >= 0) zurInsel(i);
      },
      aus(n) {
        if (!n?.leitung) L.weg();
      },
      bild({ u, e, dt, t, aktiv }) {
        G.visible = e > 0.01;
        if (!G.visible) return;
        passeAn(A, k);
        const d = Math.min(dt || 0.016, 0.1), s = haltBei(u), mitte = s <= PAARE;
        if (aktiv && (uhr -= d) < 0) nimm((an + 1) % paare.length);
        seit += d;
        const satz = s === UEBERBLICK ? 0 : s === PAARE ? 1 + an : 1 + paare.length + s - INSEL;
        if (halt === PAARE && s !== PAARE) uhr = WECHSEL;
        if (s !== halt || satz !== zeigt) {
          halt = s;
          zeigt = satz;
          inseln.forEach((b, i) => b.setAttribute('aria-pressed', String(s === INSEL + i)));
          tasten.forEach((b, i) => {
            b.setAttribute('aria-pressed', String(s === PAARE && i === an));
            b.classList.toggle('an', mitte && i === an);
          });
          saetze.forEach((x, i) => x.classList.toggle('da', i === satz));
        }
        /* Überblick: Ein Auftrag aus zwei Eingaben läuft zur Mitte und von dort zu den Inseln. Hinter dem Text und dicht vor der Kamera steht keine Insel, beim Halt „Paare“ gar keine. */
        const hinaus = (seit - HINAUS) / 1.6;
        X.forEach((x, i) => {
          const dran = s === INSEL + i;
          if (A.regie.quer) {
            const p = A.griffe.px(h1.copy(PLATZ[i])).x, r = Math.abs(A.griffe.px(h1.copy(PLATZ[i]).addScaledVector(RECHTS, RI)).x - p);
            x.imText = p - r / 2 < A.regie.frei.x + (x.imText ? 24 : -8);
          } else x.imText = false;
          const davor = !mitte && A.B.K.position.distanceTo(PLATZ[i]) < 1.75; // Nachbar zwischen Kamera und Insel
          x.da = nach(x.da, s === PAARE || (!dran && (x.imText || davor)) ? 0 : 1, 3.5, d);
          const a = stufe(e, 0.25 + i * 0.05, 0.65 + i * 0.05) * stufe(x.da, 0.05, 0.95);
          x.k = nach(x.k, dran ? 1 : 0, 5, d);
          x.g.scale.setScalar(Math.max(0.001, a * (1 + 0.04 * x.k)));
          x.g.position.z = PLATZ[i].z + 0.03 * x.k;
          x.g.bild(a, t);
          x.stiel.visible = a > 0.01;
          x.stiel.scale.z = (PLATZ[i].z + 0.03) * Math.max(0.01, a);
          x.f.U.uK.value = a * (0.7 + 0.5 * x.k);
          x.f.U.uKopf.value = (mitte ? (hinaus < 0 || hinaus > 1.4 ? -1 : hinaus) : dran ? t * 0.35 % 1.3 : -1) * x.f.laenge;
        });
        if (!aktiv) return;
        A.B.plaetze.forEach((p, j) => { p.userData.l.material.uniforms.uK.value = mitte && paare[an].includes(j) ? 1.2 : 0.12; });
        L.bild(dt, e > 0.3 ? 1 : 0, mitte ? paare[an] : [], DECKUNG.paar);
        A.F.folge(h1.set(0.26 + 0.05 * Math.sin(t * 0.8), 0.10 * Math.sin(t * 0.55), 0.19 + 0.05 * Math.sin(t * 1.1)), 0);
      }
    };
  }
};
