// Unverändert aus UX Robot übernommen (Stand 584f8182), nur Importpfade angepasst
// ── Blick der HCI-Figur: erst Augen, dann Kopf, dann Oberkoerper ─────────
// Vorschau 2026-12-20, Koerper:A. Die Ablaeufe nennen nur das Blickziel (oder null = geradeaus);
// dieses Modul laesst Augen, Kopf und Oberkoerper ihm nacheinander folgen. Dadurch springt kein
// Blickwechsel mehr, auch nicht am Phasenwechsel (gemessen: 39 Grad Kopfsprung beim Weggehen).
// Reine Rechnung ohne Szene; step(dt) laeuft im festen Teilschritt des Ablaufs, also unabhaengig
// von der Bildrate. Feder kritisch gedaempft: weich an und aus, kein Ueberschwingen.
import * as THREE from 'three';

// Zeitkonstante [s] je Koerperteil: nach rund 4 x tau ist das Ziel erreicht
export const GAZE_TAU = Object.freeze({ eyes: 0.035, head: 0.13, body: 0.24 });
const EPS_M = 2e-3, EPS_W = 2e-3;

export function createHciGaze() {
  const parts = {};
  for (const k in GAZE_TAU)
    parts[k] = { tau: GAZE_TAU[k], pos: new THREE.Vector3(), vel: new THREE.Vector3(), w: 0, wv: 0 };
  const want = new THREE.Vector3(), d = new THREE.Vector3(), a = new THREE.Vector3();
  let on = false, fresh = true;

  // ein Schritt der Feder x'' = -2x'/tau - x/tau^2 (geschlossene Loesung, stabil fuer jedes dt)
  function spring(p, dt) {
    const k = dt / p.tau, e = Math.exp(-k);
    if (on) {
      d.subVectors(p.pos, want);
      a.copy(p.vel).addScaledVector(d, 1 / p.tau).multiplyScalar(dt);
      p.pos.copy(want).addScaledVector(d, e).addScaledVector(a, e);
      p.vel.addScaledVector(a, -1 / p.tau).multiplyScalar(e);
    }
    const goal = on ? 1 : 0, dw = p.w - goal, aw = (p.wv + dw / p.tau) * dt;
    p.w = goal + (dw + aw) * e;
    p.wv = (p.wv - aw / p.tau) * e;
  }
  return {
    parts,
    // Ziel im Rahmen der Figur-Eltern; null = wieder geradeaus
    aim(target) {
      on = !!target;
      if (!on) {
        fresh = false;
        return;
      }
      want.copy(target);
      // aus dem Geradeaus heraus beginnt der Blick direkt am Ziel, nur das Gewicht blendet ein
      for (const k in parts) {
        const p = parts[k];
        if (p.w < 1e-3) {
          p.pos.copy(want);
          p.vel.set(0, 0, 0);
        }
      }
      if (fresh) this.snap();
    },
    step(dt) { if (dt > 0) for (const k in parts) spring(parts[k], dt); },
    // ohne Uebergang ans Ziel (Neustart: die Figur steht ohnehin woanders)
    snap() {
      fresh = false;
      for (const k in parts) {
        const p = parts[k];
        if (on) p.pos.copy(want);
        p.vel.set(0, 0, 0);
        p.w = on ? 1 : 0;
        p.wv = 0;
      }
    },
    reset() {
      fresh = true;
      on = false;
    },
    moving() {
      return Object.values(parts).some(
        p => Math.abs(p.w - (on ? 1 : 0)) > EPS_W || (on && p.pos.distanceTo(want) > EPS_M)
      );
    },
  };
}
