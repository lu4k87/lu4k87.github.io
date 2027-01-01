// Schrift und Zeichen als Maske: Rot = Schriftfarbe, Grün = Akzent, Blau = Schrift auf Akzent. Die Farben kommen erst im Shader dazu, darum bleibt alles in Hell und Dunkel scharf und richtig
import * as THREE from 'three';
import { farbe } from '../buehne.js';
import { schein } from './helfer.js';
export const TINTE = '#f00', AKZENT = '#0f0', AUF = '#00f';
/** Bild b × h Meter mit m Punkten je Meter; male(z) bekommt Helfer in Metern, Ursprung oben links */
export function maske(b, h, m, male) {
  const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); // bleibt nach einem Verlust des Grafikspeichers erhalten
  c.width = Math.round(b * m); c.height = Math.round(h * m);
  x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = 'lighter';
  male({
    text(t, px, py, g, o = {}) {
      x.fillStyle = o.f || TINTE; x.textAlign = o.a || 'left'; x.textBaseline = 'alphabetic';
      x.font = `${o.d || 400} ${g * m}px "Geist"`; x.letterSpacing = `${(o.s || 0) * g * m}px`;
      const w = x.measureText(t).width;
      if (o.b && w > o.b * m) x.font = `${o.d || 400} ${g * m * o.b * m / w}px "Geist"`;
      x.fillText(t, px * m, py * m);
      return Math.min(w / m, o.b || 9);
    },
    zeichen(n, px, py, g, f = AKZENT, d = 1.5) {
      const s = document.getElementById('z-' + n), k = g * m / 24;
      x.save(); x.translate((px - g / 2) * m, (py - g / 2) * m); x.scale(k, k); x.fillStyle = x.strokeStyle = f; x.lineWidth = d; x.lineCap = x.lineJoin = 'round';
      for (const p of s?.querySelectorAll('path') || []) { const w = new Path2D(p.getAttribute('d')); if (p.hasAttribute('fill') || s.getAttribute('fill') === 'currentColor') x.fill(w); else x.stroke(w); }
      x.restore();
    }
  });
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 16; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}
/** Tafel ohne Grund: nur die Schrift, zeigt nach −y */
export function schrift(b, h, m, male) {
  const t = maske(b, h, m, male);
  return schein(new THREE.PlaneGeometry(b, h).rotateX(Math.PI / 2), 'vec3 q=min(texture2D(tM,u).rgb*1.45,1.); a=max(q.r,max(q.g,q.b)); c=mix(uInk,uAkz,step(q.r+.01,q.g)); c=mix(c,uAuf,step(max(q.r,q.g)+.01,q.b)); a*=uDa;',
    { ordnung: 11, kopf: 'uniform sampler2D tM; uniform vec3 uInk,uAkz,uAuf; uniform float uDa;', u: { tM: { value: t }, uInk: { value: farbe('text') }, uAkz: { value: farbe('akzent') }, uAuf: { value: new THREE.Color('#ffffff') }, uDa: { value: 1 } } });
}
