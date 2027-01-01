// Logo des UX Lab der Hochschule Rhein-Waal (User 2026-12-30, Ort:C): an der Wand des Laborraums (laborwand.js, Köpfe über der Schrift) und graviert in der Platte des letzten Kapitels.
// Quelle: m/lab/ (Köpfe aus dem Logo „Usability Lab“, Schriftzug „UX LAB“ in Montserrat Medium; Logo:A und Wand:C, User 2026-12-30, Schriftzug und Strich dünner 2026-12-31), immer mit Slogan
import * as THREE from 'three';
/** Breite durch Höhe des Logos · seiner gestapelten Fassung für die Wand */
export const FORMAT = 1410 / 401, WANDFORMAT = 760 / 806;
const N = 2048, H = Math.round(N / FORMAT);
/** Rand im Bild der Gravur: Dort liegt die Kante der Nut (Bildpunkte) */
const LUFT = 24;
const flaeche = (n, h) => {
  const c = Object.assign(document.createElement('canvas'), { width: n, height: h });
  return [c, c.getContext('2d', { willReadFrequently: true })];
};
const dateien = {};
let form = null;
/** Das farbige Logo als Bild, je Fassung einmal geladen: light = breit, wand = gestapelt */
export const ladeLogo = (fassung = 'light') => (dateien[fassung] ||= (async () => {
  const b = new Image();
  b.src = new URL(`../m/lab/logo-${fassung}.svg`, import.meta.url).href;
  await b.decode();
  return b;
})());
/** Bild einer Gravur wie nutbild() in kapitel/ende.js: rot = mit Kante, grün = Vertiefung. Das Logo füllt es bis auf den Rand (rand = Anteil der Breite je Seite) */
export async function gravur() {
  if (form) return form;
  const b = await ladeLogo(), n = N + 2 * LUFT, h = H + 2 * LUFT, [c, x] = flaeche(n, h), [f, y] = flaeche(n, h);
  const lage = (farbe, breiter) => {
    y.globalCompositeOperation = 'source-over';
    y.clearRect(0, 0, n, h);
    for (let i = 0; i < (breiter ? 16 : 1); i++) y.drawImage(b, LUFT + breiter * Math.cos(i * Math.PI / 8), LUFT + breiter * Math.sin(i * Math.PI / 8), N, H);
    y.globalCompositeOperation = 'source-in';
    y.fillStyle = farbe;
    y.fillRect(0, 0, n, h);
    x.drawImage(f, 0, 0);
  };
  x.fillRect(0, 0, n, h);
  x.globalCompositeOperation = 'lighter';
  lage('#f00', 2.5);
  lage('#0f0', 0);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 16;
  return (form = { bild: t, rand: LUFT / N, format: n / h });
}
