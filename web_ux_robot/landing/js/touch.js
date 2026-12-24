// Quest-Controller (Touch Plus) mit beweglichen Tasten: Bühne und „Blick in die Brille“ nutzen dieselbe Steuerung
import * as THREE from 'three';
import { ladeModell } from './modell.js';
const ROT = new THREE.Color(1, 0.05, 0.03);
/** Tasten bekommen je einen eigenen Werkstoff (nr), damit sie einzeln leuchten */
const stoffe = (e) => Object.fromEntries([['seite', 'dunkelgrau'], ['abzug', 'mattschwarz'], ['stick', 'mattschwarz'], ['taste_a', 'glanzschwarz'], ['taste_b', 'glanzschwarz']]
  .map(([n, stoff], nr) => [n, { stoff, e, ei: 0, nr }]));
/** Ruhezustand: griff, abzug, a, b = 0…1 · x, y = Stick −1…1 (rechts, vor) · stopp = 0…1 (Griff und Abzug rot) */
export const RUHEND = { griff: 0, abzug: 0, a: 0, b: 0, x: 0, y: 0, stopp: 0 };
/** links = gespiegelt: Taste A wird X, Taste B wird Y · e = Leuchtfarbe (linear) · grund = Griff leuchtet immer so stark */
export async function ladeTouch(basis, { links = false, e = [0.10, 0.85, 0.74], grund = 0, bau } = {}) {
  const m = await ladeModell(basis + 'geraete/touch', { stoffe: stoffe(e), bau }), T = m.teile, f = new THREE.Color(...e), s = links ? -1 : 1,
    z = { taste_a: T.taste_a.position.z, taste_b: T.taste_b.position.z }, hell = (n, k) => { T[n].material.emissiveIntensity = k; };
  m.scale.x = s;
  m.stelle = (o) => {
    hell('seite', Math.max(grund, o.griff * 0.55));
    hell('abzug', o.abzug * 0.5);
    for (const n of ['seite', 'abzug']) T[n].material.emissive.copy(f).lerp(ROT, o.stopp);
    T.abzug.rotation.x = o.abzug * 0.12;
    T.stick.rotation.set(-o.y * 0.34, o.x * s * 0.34, 0);
    hell('stick', Math.min(1, Math.hypot(o.x, o.y)) * 0.5);
    for (const [n, k] of [['taste_a', o.a], ['taste_b', o.b]]) {
      T[n].position.z = z[n] - 0.0012 * k;
      hell(n, k * 0.9);
    }
  };
  m.stelle(RUHEND);
  return m;
}
