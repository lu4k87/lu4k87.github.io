// Eintauchen in den Monitor: Aus dem Kapitel davor fährt die Kamera vor den Bildschirm, bis sein Bild genau dort steht, wo das große Fenster stehen wird. Dort löst das Fenster ihn ab; dahinter wechselt der Raum unbemerkt.
import * as THREE from 'three';
import { RUHIG, klemm, misch, rad, sanft, stufe } from '../hilfe.js';
const DAUER = 3.2, DA = 0.5, SCHNITT = 0.54, WINKEL = 30; // s · Anteile: Monitor steht an der Stelle des Fensters, der Raum wechselt · Bildwinkel davor (°)
const p = new THREE.Vector3(), q = new THREE.Quaternion(), m = new THREE.Matrix4(), rechts = new THREE.Vector3(), hoch = new THREE.Vector3(), vorn = new THREE.Vector3();

/** k = Kapitel des Fensters F · flaeche() = Bildschirm im Kapitel davor (ebene Fläche, Bild zeigt nach −y) oder nichts · rahmen(frei) = Lage des Fensters */
export function tauchen(A, k, F, flaeche, rahmen) {
  const R = A.regie, Z = { t: 0, an: false, auf: 0 };
  /** Schilder und Knöpfe des Kapitels davor: Sie hingen sonst über dem fertigen Fenster */
  const schilder = (deckung) => { R.kap[k.i - 1].el.querySelector('.griffe').style.opacity = deckung; };
  /** Bühnenkamera K zum Anteil s in die Lage mischen, in der der Bildschirm genau das Rechteck r der Seite füllt */
  const davor = (K, S, r, s) => {
    const { width: b } = S.geometry.parameters, V = K.view, W = innerWidth, H = V?.fullHeight || innerHeight, f = Math.tan(WINKEL * rad / 2);
    S.updateWorldMatrix(true, false);
    S.matrixWorld.extractBasis(rechts, vorn, hoch);
    p.setFromMatrixPosition(S.matrixWorld).addScaledVector(vorn.normalize(), -b * rechts.length() * H / (2 * f * r.w));
    q.setFromRotationMatrix(m.makeBasis(rechts.normalize(), hoch.normalize(), vorn.negate()));
    K.position.lerp(p, s);
    K.quaternion.slerp(q, s);
    K.fov = 2 * Math.atan(misch(Math.tan(K.fov * rad / 2), f, s)) / rad;
    K.setViewOffset(W, H, misch(V?.offsetX || 0, W / 2 - r.x - r.w / 2, s), misch(V?.offsetY || 0, H / 2 - r.y - r.h / 2, s), W, H);
    K.updateMatrixWorld();
  };
  const ende = () => {
    Z.an = false;
    F.verdeckt(0, 0);
    schilder('');
  };
  (A.immer ||= []).push((dt) => {
    const w = R.weiter;
    if (!Z.an) {
      if (RUHIG || A.pause || !R.quer || !R.start || !F.N || w?.i !== k.i || w.fertig || w.d !== 1 || R.akt !== k.i - 1 || !flaeche()) return;
      Object.assign(Z, { an: true, t: 0, auf: 0, war: false });
      F.hol(null);
      F.N.setze('basis');
      F.N.aufbau(1);
    }
    if (w?.i !== k.i || !F.N) return ende(); // der Besucher will woandershin
    Z.t = Math.min(1, Z.t + Math.min(dt || 0, 0.05) / DAUER);
    Z.auf = stufe(Z.t, 0.4, DA);
    schilder(1 - stufe(Z.t, 0, 0.12));
    if (!Z.war) {
      /* Die Regie wartet im Kapitel davor, solange die Kamera zum Bildschirm fährt */
      w.t = 0;
      w.ziel = w.von;
      if (R.start) R.start.t = 0;
      const r = rahmen(R.platzVon(k));
      F.zeig(Z.auf);
      F.lage(r);
      F.schritt(dt || 0.016, true);
      davor(A.B.K, flaeche(), r, sanft(klemm(Z.t / DA)));
      if (Z.t >= SCHNITT) {
        A.B.zeichne(A.zeit);
        F.halte(A.B.R.domElement);
        R.weiter = { i: k.i, von: R.anf(k.i), nach: R.anf(k.i), ziel: R.anf(k.i), t: 1, dauer: 1.4, spiel: 0, d: 1 };
        R.g = R.anf(k.i);
        R.start = null;
        R.sprung();
        Z.war = true;
      }
    }
    F.verdeckt(Z.t < 0.6 ? stufe(Z.t, 0.3, DA) : 1 - stufe(Z.t, 0.62, 0.98), 1 - stufe(Z.t, 0.58, 0.86));
    if (Z.t >= 1) ende();
  });
  return Z;
}
