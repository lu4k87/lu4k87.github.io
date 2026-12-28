// Ausweichen (User 2026-12-28, Vorschau Weg:A + Misch:A): Der Greifer bringt den Würfel von links nach rechts. Eine echte Tasse und ein digitaler Karton stehen in derselben Karte;
// der direkte Weg (rot) endet an der ersten Kollision, die geplante Bahn (blau) führt darüber. Beide Dinge lassen sich verschieben und wegnehmen.
import * as THREE from 'three';
import { farbe } from '../buehne.js';
import { ebene } from '../fenster.js';
import { Faden, kreis } from '../faden.js';
import { klemm, nach, sanft, stufe } from '../hilfe.js';
import { bauU } from '../teile.js';
import { anStrecke, strecke } from './grund.js';
import { V, schein } from './helfer.js';
import { kasten, tassenform } from './sicher.js';
const START = new V(0.235, -0.255, 0.062), ZIEL = new V(0.235, 0.255, 0.062), ANFAHRT = START.clone().setZ(0.13), GRIFF = START.clone().setZ(0.041);
const KARTON = [0.07, 0.07, 0.11], TASSE = { r: 0.04, h: 0.095 }, WUERFEL = 0.029; // Umkreis des Würfels
const UNTEN = 0.042; // Unterkante des getragenen Würfels unter der Greiferspitze
const RAND = 0.055, LUFT = 0.022; // Abstand der Bahn: seitlich um das Hindernis, über seiner Oberkante
/** Digitales Ding: Glas in der Farbe des Digital Twin mit Kanten und Raster */
const digital = ([x, y, z], f) => {
  const g = new THREE.Group(), m = schein(new THREE.BoxGeometry(x, y, z), 'vec2 w=fwidth(u),e=min(u,1.-u)/max(w,1e-5); float l=1.-smoothstep(1.4,2.8,min(e.x,e.y)); vec2 q=abs(fract(u*vec2(4.,6.)+.5)-.5)/max(fwidth(u*vec2(4.,6.)),1e-5); float r=1.-smoothstep(.4,1.4,min(q.x,q.y)); a=.26+.62*l+.16*r;', { farbe: f, ordnung: 6 });
  m.position.z = z / 2;
  g.add(m);
  g.stoff = m.material;
  return g;
};
/** Geplante Bahn: gerader Weg, über jedem Hindernis so weit gehoben wie nötig. Die Höhe wird verbreitert und dann geglättet: keine Knicke und nirgends tiefer als nötig */
export const plane = (hind) => {
  const P = strecke(START, ZIEL, []), N = P.length, B = 9,
    noetig = P.map((p) => Math.max(0, ...hind.map((d) => (Math.hypot(p.x - d.p.x, p.y - d.p.y) < d.r + RAND ? d.h + LUFT + UNTEN - p.z : 0)))),
    breit = noetig.map((_, i) => Math.max(...noetig.slice(Math.max(0, i - B), i + B + 1))), W = Array.from({ length: 2 * B + 1 }, (_, i) => Math.cos((i - B) / (B + 1) * Math.PI / 2) ** 2), S = W.reduce((a, b) => a + b);
  P.forEach((p, i) => { p.z += W.reduce((z, w, j) => z + w * (breit[i + j - B] || 0), 0) / S * sanft(Math.min(1, i / 7, (N - 1 - i) / 7)); });
  return P;
};
/** Kollisionsdetektion: erste Stelle, an der Würfel und Hindernis sich berühren */
export const kollision = (P, hind) => {
  for (const [i, p] of P.entries()) for (const d of hind) if (Math.hypot(p.x - d.p.x, p.y - d.p.y) < d.r + WUERFEL && p.z - UNTEN < d.h) return { i, d, p };
  return null;
};
export const ausweichen = {
  ohneKlein: true,
  kamera: [
    { c: [1.16, -0.48, 0.60], t: [0.15, 0.0, 0.175], f: 34, b: 0.001 },
    { c: [1.20, -0.23, 0.60], t: [0.15, 0.0, 0.175], f: 34, b: 0.001 }
  ],
  ring: -0.6,
  dauer: 24,
  async bau(A, k) {
    const g = new THREE.Group(), blau = farbe('twin'), rot = new THREE.Color('#e5332a'), F = A.F, bau = bauU(-0.002, 0.10, farbe('akzent'));
    A.B.dinge.add(g);
    const TA = tassenform(bau), KA = digital(KARTON, blau), huelle = kasten(0.09, 0.09, 0.099, 'twin');
    TA.rotation.z = 0.9;
    KA.rotation.z = 0.2;
    ebene(TA, 1);
    g.add(TA, KA, huelle);
    const din = {
      tasse: { m: TA, p: new V(0.318, 0.075, 0), r: TASSE.r, h: TASSE.h, an: true, k: 1, text: ['Tasse · <b>echt</b>', 'Cup · <b>real</b>'], name: ['Tasse verschieben', 'Move the cup'] },
      karton: { m: KA, p: new V(0.330, -0.085, 0), r: 0.048, h: KARTON[2], an: true, k: 1, art: 'digi', text: ['Karton · <b>digital</b>', 'Box · <b>digital</b>'], name: ['Digitalen Karton verschieben', 'Move the digital box'] }
    }, L = Object.values(din), D = strecke(START, ZIEL, []), h = new V(), hp = new V(), rx = new V(), ry = new V();
    const direkt = new Faden(61, { farbe: rot, breite: 5, scharf: true }), rest = new Faden(61, { farbe: rot, breite: 2.4, strich: 0.014, grundk: 0.75 }), bahn = new Faden(181, { farbe: blau, breite: 5.5, schweif: 0.09, grundk: 0.85, scharf: true }),
      kreuz = [1, -1].map(() => new Faden(2, { farbe: rot, breite: 7, tief: false, ordnung: 12 })), reif = new Faden(48, { farbe: rot, breite: 3, tief: false, ordnung: 12 }), ziel = new Faden(64, { farbe: blau, breite: 2.6 }), warn = [direkt, rest, ...kreuz, reif];
    g.add(bahn, ziel, ...warn);
    ziel.setze(kreis(0.030, 0.002, 64, 0, Math.PI * 2, ZIEL.clone().setZ(0)));
    let P = D, hit = null, lauf = 0;
    const neu = () => {
      const da = L.filter((d) => d.an);
      P = plane(da);
      hit = kollision(D, da);
      bahn.setze(new THREE.CatmullRomCurve3(P).getPoints(180)); // feiner als die Rechenpunkte: keine Ecken im Bogen
      const n = hit ? hit.i : 60;
      direkt.setze(D.map((p, i) => (i <= n ? p : D[n])));
      rest.setze(D.map((p, i) => (i >= n ? p : D[n])));
      if (hit) hp.copy(hit.p).addScaledVector(h.subVectors(hit.d.p, hit.p).setZ(0).normalize(), WUERFEL);
    };
    neu();
    for (const d of L) {
      A.schilder.neu({ kap: k, text: d.text, art: d.art, still: true, seite: 'o', ort: () => h.set(d.p.x, d.p.y, d.h + 0.012), da: () => d.k });
      A.griffe.neu({
        kap: k, name: d.name, art: 'leer', mass: 84, ort: () => h.set(d.p.x, d.p.y, d.h / 2), an: () => d.an,
        zieh: (dx, dy, e) => {
          const q = A.griffe.aufEbene(e, 0.004, h);
          if (!q) return;
          const r = klemm(Math.hypot(q.x, q.y), 0.2, 0.4), w = klemm(Math.atan2(q.y, q.x), -0.4, 0.4), x = Math.cos(w) * r, y = Math.sin(w) * r;
          if (L.some((o) => o !== d && o.an && Math.hypot(o.p.x - x, o.p.y - y) < o.r + d.r + 0.03)) return; // Dinge schieben sich nicht ineinander
          d.p.set(x, y, 0);
          neu();
        }
      });
    }
    A.schilder.neu({ kap: k, text: ['Direkter Weg:<br> Kollision erkannt', 'Direct path:<br> collision detected'], still: true, rang: 3, seite: 'l', ort: () => h.copy(hp).addScaledVector(ry, -0.036), da: () => +!!hit });
    A.schilder.neu({ kap: k, text: ['Geplante Bahn', 'Planned path'], still: true, rang: 2, seite: 'o', ort: () => h.copy(P[34]).setZ(P[34].z + 0.01), da: () => 1 });
    const tasten = [...k.el.querySelectorAll('[data-tu=ding]')], zeig = () => tasten.forEach((b) => b.setAttribute('aria-pressed', String(din[b.dataset.n].an)));
    zeig();
    /** hin und zurück; jede Fahrt nimmt die Bahn, die gerade gilt */
    const pendeln = async () => {
      let hin = true, ok = true;
      while (ok) {
        const W = hin ? P.slice() : P.slice().reverse();
        ok = await F.fahre([{ bahn: (x, aus) => anStrecke(W, x, aus), T: 5, warte: 1 }]);
        hin = !hin;
      }
    };
    return {
      gruppe: g,
      fuehrt: true,
      teile: { blau: [START.x, START.y, 0, 0] },
      din,
      bahn: () => P,
      kollision: () => hit,
      neu,
      an() {
        lauf = 0;
        F.fahre([{ p: ANFAHRT, w: 0 }, { p: GRIFF, tu: () => F.greife(A.teile.blau) }, { p: START }]).then((ok) => ok && pendeln());
      },
      aus: () => F.loese(),
      tu: {
        ding(b) {
          const d = din[b.dataset.n];
          d.an = !d.an;
          neu();
          zeig();
        }
      },
      bild({ e, t, dt }) {
        g.visible = e > 0.004;
        if (!g.visible) return;
        for (const d of L) {
          d.k = nach(d.k, +d.an, 9, dt);
          d.m.position.copy(d.p);
          d.m.visible = d.k > 0.02;
        }
        bau.uBau.value = stufe(e, 0.2, 0.8) * din.tasse.k;
        KA.stoff.uniforms.uK.value = e * din.karton.k;
        huelle.visible = din.tasse.k > 0.02;
        huelle.position.set(din.tasse.p.x, din.tasse.p.y, 0.0495);
        huelle.material.uniforms.uK.value = e * din.tasse.k;
        const da = stufe(e, 0.6, 1);
        lauf += dt;
        bahn.U.uK.value = ziel.U.uK.value = da;
        bahn.U.uKopf.value = (lauf * 0.2 % 1.2) * bahn.laenge;
        for (const f of warn) {
          f.visible = !!hit;
          f.U.uK.value = da;
        }
        if (!hit) return;
        const M = A.B.K.matrixWorld, s = 0.011 * (1 + 0.08 * Math.sin(t * 4)), punkt = (x, y) => hp.clone().addScaledVector(rx, x * s).addScaledVector(ry, y * s);
        rx.setFromMatrixColumn(M, 0);
        ry.setFromMatrixColumn(M, 1);
        kreuz.forEach((f, i) => f.setze([-1, 1].map((q) => punkt(q, i ? -q : q))));
        reif.setze(Array.from({ length: 48 }, (_, i) => punkt(Math.cos(i / 47 * Math.PI * 2) * 2.1, Math.sin(i / 47 * Math.PI * 2) * 2.1)));
      }
    };
  }
};
