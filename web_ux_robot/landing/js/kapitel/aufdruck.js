// Zeichen und Namen als Bild auf einer Fläche in der Szene: weiß auf durchsichtig, die Farbe kommt aus dem Werkstoff (js/kapitel/sternbild.js, js/kapitel/hardware.js)
import * as THREE from 'three';

export const schrift = () => document.fonts.load('600 40px "Hanken Grotesk"').catch(() => {});
/** z = Name des Zeichens (<symbol id="z-…">) oder leer · text · px = Höhe des Bilds, breit = Seitenverhältnis · kreis = Rand als dünner Kreis · gross = Schriftgröße, mass = Zeichengröße (Anteil der Höhe) */
export function aufdruck({ z = '', text = '', px = 256, breit = 1, kreis = false, gross = 0.62, mass = 0.52 }) {
  const c = document.createElement('canvas'), b = c.width = Math.round(px * breit), s = px * mass / 24;
  c.height = px;
  // willReadFrequently: Zeichnung bleibt im Arbeitsspeicher, sonst ist sie nach einem Verlust des Grafikspeichers leer
  const x = c.getContext('2d', { willReadFrequently: true }), pfad = z && document.getElementById('z-' + z)?.querySelector('path');
  x.fillStyle = x.strokeStyle = '#fff';
  x.lineCap = x.lineJoin = 'round';
  if (kreis) {
    x.lineWidth = px * 0.022;
    x.beginPath();
    x.arc(b / 2, px / 2, px * 0.485, 0, Math.PI * 2);
    x.stroke();
  }
  if (pfad) {
    x.save();
    x.translate(b / 2 - 12 * s, px / 2 - 12 * s);
    x.scale(s, s);
    x.lineWidth = 1.6;
    const p = new Path2D(pfad.getAttribute('d'));
    if (pfad.hasAttribute('fill')) x.fill(p); else x.stroke(p);
    x.restore();
  }
  if (text) {
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.font = `600 ${px * gross}px "Hanken Grotesk"`;
    const w = x.measureText(text).width;
    if (w > b * 0.98) x.font = `600 ${px * gross * b * 0.98 / w}px "Hanken Grotesk"`;
    x.fillText(text, b / 2, px / 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 16;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}
/** Fläche ohne Licht und Schatten, anfangs unsichtbar */
export function flaeche(geo, ordnung, o = {}) {
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0, ...o }));
  m.renderOrder = ordnung;
  m.userData.ohneBau = true;
  return m;
}
