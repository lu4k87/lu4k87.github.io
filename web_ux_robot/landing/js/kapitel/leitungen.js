// Elf Leitungen führen von den Plätzen der Steuerungskomponenten in einen Kern um den Sockel: die UX Robot Software.
// Die Leitung der Komponente, die gerade dran ist, leuchtet; so sieht man in jedem Gerätekapitel, dass alle in derselben Software zusammenlaufen.
import * as THREE from 'three';
import { farbe } from '../buehne.js';
import { Faden, kreis } from '../faden.js';
import { RUHIG, klemm, misch, nach, sanft } from '../hilfe.js';
import { V } from './helfer.js';
const R = 0.155, N = 48;
/** So deutlich stehen die übrigen Leitungen: in der Übersicht, neben einem Gerät, neben einem Paar */
export const DECKUNG = { alle: 0.34, geraet: 0.2, paar: 0.14 };
/** Breite in Bildpunkten: ruhend, leuchtend (User 2026-12-26: dünner und dezenter) */
const BREITE = [1.1, 2.4];

export function leitungen(A) {
  if (A.leitungen) return A.leitungen;
  const g = new THREE.Group(), ak = farbe('akzent'), v = new V();
  g.visible = false;
  A.B.ring.add(g);
  const L = A.B.plaetze.map(({ position: { x, y } }) => {
    const w = Math.atan2(y, x), r = Math.hypot(x, y) - 0.085, f = new Faden(N, { farbe: ak, breite: BREITE[0], schweif: 0.2, grundk: 1 });
    f.setze(Array.from({ length: N }, (_, i) => {
      const s = i / (N - 1), a = w + 0.62 * sanft(s) * (1 - 0.2 * s), d = misch(r, R, s);
      return new V(Math.cos(a) * d, Math.sin(a) * d, 0.007 + 0.022 * Math.sin(Math.PI * s));
    }));
    g.add(f);
    return { f, k: DECKUNG.alle };
  });
  const ringe = [[0.008, 2], [0.046, 1.1]].map(([z, breite]) => {
      const f = new Faden(96, { farbe: ak, breite });
      f.setze(kreis(R, z, 96));
      return f;
    }),
    wand = new THREE.Mesh(
      new THREE.CylinderGeometry(R, R, 0.038, 96, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.027),
      new THREE.MeshBasicMaterial({ color: ak, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })
    );
  wand.renderOrder = 5;
  g.add(...ringe, wand);
  let da = 0;
  return (A.leitungen = {
    /** an = 0 oder 1 · dran = Plätze, die gerade einen Befehl schicken · grund = Deckung der übrigen */
    bild(dt, an, dran, grund) {
      da = nach(da, an, 5, dt);
      g.visible = da > 0.01;
      if (!g.visible) return;
      L.forEach((l, i) => {
        const jetzt = dran.includes(i);
        l.k = nach(l.k, jetzt ? 1 : grund, 7, dt);
        l.f.U.uK.value = da * l.k;
        l.f.U.uBreite.value = misch(...BREITE, klemm((l.k - grund) / (1 - grund)));
        l.f.U.uKopf.value = jetzt && !RUHIG ? (A.zeit * 0.62 + i * 0.13) % 1.35 * l.f.laenge : -1;
      });
      for (const r of ringe) r.U.uK.value = 0.7 * da;
      wand.material.opacity = 0.1 * da;
    },
    weg() {
      da = 0;
      g.visible = false;
    },
    /** Schild „UX Robot Software“ am Kern, auf der Seite der Kamera */
    schild(k) {
      A.schilder.neu({
        kap: k,
        text: ['<b>UX Robot Software</b>'],
        still: true,
        art: 'stark',
        rang: 4,
        seite: 'u',
        ort: () => {
          const c = A.B.K.position, a = Math.atan2(c.y, c.x);
          return v.set(Math.cos(a) * R, Math.sin(a) * R, 0.03);
        }
      });
    }
  });
}
/** Kapitel an den Kern anschließen; nr = Platz der Komponente (0 … 10), ohne = Übersicht: Dort leuchtet die Leitung des Geräts, das gerade dran ist */
export const angeschlossen = (kapitel, nr) => ({
  ...kapitel,
  async bau(A, k) {
    const f = await kapitel.bau(A, k), L = leitungen(A), { bild, aus } = f, links = nr == null ? [...k.el.querySelectorAll('.wahl a')] : null;
    L.schild(k);
    f.bild = (x) => {
      bild.call(f, x);
      if (!x.aktiv) return;
      const i = links ? links.findIndex((a) => a.matches('.stark, .an')) : nr;
      L.bild(x.dt, x.e > 0.35 ? 1 : 0, i < 0 ? [] : [i], links ? DECKUNG.alle : DECKUNG.geraet);
    };
    f.aus = (n) => {
      aus?.call(f, n);
      if (!n?.leitung) L.weg();
    };
    return f;
  },
  leitung: true
});
