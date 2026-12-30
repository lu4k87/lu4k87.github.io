// Logo des UX Lab der Hochschule Rhein-Waal (User 2026-12-30, Ort:C): an der Wand des Laborraums und graviert in der Platte des letzten Kapitels.
// Quelle: m/lab/ (aus UX Lab Orga, unverändert, immer mit Slogan)
import * as THREE from 'three';
/** Breite durch Höhe des Logos */
export const FORMAT = 1290 / 401;
/** An der Wand x = WAND: Mitte y, z und Breite (m), über der Leiste zwischen Textspalte und Roboter: In 16:9 reicht die Überschrift „Du führst, er folgt.“ weit nach rechts */
const WAND = -2.3, MITTE = [0.71, 0.53], BREIT = 0.75;
const N = 2048, H = Math.round(N / FORMAT);
/** Rand im Bild der Gravur: Dort liegt die Kante der Nut (Bildpunkte) */
const LUFT = 24;
const flaeche = (n, h) => {
  const c = Object.assign(document.createElement('canvas'), { width: n, height: h });
  return [c, c.getContext('2d', { willReadFrequently: true })];
};
let datei = null, farbig = null, form = null;
const lade = () => (datei ||= (async () => {
  const b = new Image();
  b.src = new URL('../m/lab/logo-light.svg', import.meta.url).href;
  await b.decode();
  return b;
})());
/** Das farbige Logo; bis es geladen ist, bleibt die Wand leer */
function bild(A) {
  if (farbig) return farbig;
  const [c, x] = flaeche(N, H), t = new THREE.CanvasTexture(c);
  Object.assign(t, { colorSpace: THREE.SRGBColorSpace, anisotropy: 16 });
  lade().then((b) => {
    x.drawImage(b, 0, 0, N, H);
    t.needsUpdate = true;
    A.schmutz = true;
  }).catch((e) => console.warn('Logo des UX Lab fehlt', e));
  return (farbig = { value: t });
}
/** Malt das Logo auf die Wand der Welt w: Es bekommt Licht und Schatten wie sie. Weiß im Dunkeln, blau im Hellen. Vor dem ersten Zeichnen der Welt aufrufen */
export function wandlogo(w) {
  w.g.traverse(({ material: m }) => {
    if (!m || m.transparent || !m.map) return; // nur die Wand mit ihrem Putzbild, alles andere behält sein Programm
    const vorher = m.onBeforeCompile, name = m.customProgramCacheKey();
    m.onBeforeCompile = (s, r) => {
      vorher(s, r);
      s.uniforms.uLabLogo = bild(w.A);
      s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform sampler2D uLabLogo;\nvoid main() {').replace('diffuseColor.rgb*=vA.rgb;', `diffuseColor.rgb*=vA.rgb;
      { vec2 q=(vWe.yz-vec2(${MITTE.map((v) => v.toFixed(4))}))/vec2(${BREIT.toFixed(4)},${(BREIT / FORMAT).toFixed(4)})+.5, dx=dFdx(q), dy=dFdy(q);
        if(abs(vWe.x-(${WAND.toFixed(3)}))<.002&&all(greaterThan(q,vec2(0.)))&&all(lessThan(q,vec2(1.)))) {
          vec4 t=textureGrad(uLabLogo,q,dx,dy);
          diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.94),t.rgb,uHell),t.a*.94);
        } }`);
    };
    m.customProgramCacheKey = () => name + '|lablogo';
  });
}
/** Bild einer Gravur wie nutbild() in kapitel/ende.js: rot = mit Kante, grün = Vertiefung. Das Logo füllt es bis auf den Rand (rand = Anteil der Breite je Seite) */
export async function gravur() {
  if (form) return form;
  const b = await lade(), n = N + 2 * LUFT, h = H + 2 * LUFT, [c, x] = flaeche(n, h), [f, y] = flaeche(n, h);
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
