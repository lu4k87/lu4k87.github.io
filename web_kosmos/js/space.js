// Gemeinsamer Raum des Sonnensystems (Kamerafahrten: worldpath.js): alle Stationen zeigen denselben Ort zur selben Zeit unter
// demselben Sternhimmel, nur mit eigenem Maßstab und eigenen Achsen.
//   lv.space = { q, get, rate, set }  q = Drehung Ekliptik → Achsen der Station · get = Uhr (Julianisches Datum), rate = ihr Tempo
//              (Tage je s) · set(jd) rechnet die Station samt Heimpose für die neue Zeit
//            + dark()  Mond gerade im Schatten seines Planeten (Rundgang tour.js meidet diese Zeit)
//            + at()    eigener Ort in der äußeren Station (Raumstationen, Teleskope), sonst gilt ihr Abzeichen dort
//            + fit(o)  Achsen frei wählbar (Sonne, Asteroid, Miranda): vor dem Anflug passend drehen, o = { q Lage der Kamera in
//                      Ekliptik-Achsen, outer, a Ort in der äußeren Station }
//            + free(jd) nächste Zeit, zu der man das Ziel auch sieht (Phobos: nach der Finsternis)
//            + big     Körper vergrößert gezeichnet (Sonnensystem) → Maßstab aus ihrer Größe
import * as THREE from 'three';
import { eclDir } from './astro.js';
import { createStarfield } from './stars.js';
import { createCatalogSky } from './catalog.js';

// Richtung zum galaktischen Nordpol und zum Zentrum der Milchstraße in Ekliptik-Achsen
const NGP = new THREE.Vector3(...eclDir(180.02, 29.81)), GC = new THREE.Vector3(...eclDir(266.84, -5.54));

// Vergrößert gezeichnete Monde (Faktor v) auf dem Anflug p = 0 … 1: bis zur Überblendung stufenlos auf die echte Größe, die sie in
// ihrer eigenen Station haben – sie wachsen dabei trotzdem durchgehend, weil die Kamera schneller näher kommt
export const shrink = (v, p) => Math.pow(v, 1 - THREE.MathUtils.smoothstep(p, 0, 0.7));

// Himmel der Sonnensystem-Stationen: Yale-Katalog und Band der Milchstraße (ohne Katalog: statistischer Himmel). Stationen mit
// eigenen Achsen drehen die Gruppe (sky.quaternion = space.q), so stehen die Sterne in jeder Station an derselben Stelle.
// Vorher hatte jede Station eigene, zufällige Sterne – beim Übergang sprang der ganze Himmel
export function solarSky(ctx, { gain = 1.8, band = 1 } = {}) {
  const sky = new THREE.Group(), base = createStarfield({ count: 1, ngp: NGP, gc: GC, gain: 0, band, glint: false, tex: ctx.tex });
  let stars = null, pr = 1;
  sky.add(base);
  // Belichtung auf ein helles Ziel im Fernrohrblick: Sterne und Band nur noch f-mal so hell
  sky.userData.dim = (f) => sky.traverse((o) => {
    const u = o.material && o.material.uniforms, g = u && (u.uBand || u.uGain);
    if (g) { g.full ??= g.value; g.value = g.full * f; }
  });
  sky.userData.setPixelRatio = (p) => { pr = p; if (stars) stars.userData.setPixelRatio(p); };
  sky.userData.ready = createCatalogSky({ gain, limit: 6.5 }).catch((err) => {
    console.warn('[kosmos] Sternkatalog nicht geladen, statistischer Himmel:', err);
    return createStarfield({ ngp: NGP, gc: GC, gain: 0.9, seed: 11, band: 0 });
  }).then((g) => { stars = g; g.userData.setPixelRatio(pr); sky.add(g); return g; });
  return sky;
}
