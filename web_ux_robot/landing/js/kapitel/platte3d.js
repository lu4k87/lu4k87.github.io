// Tafel mit Logo und Name: steht auf einer Ebene oder dem Tisch und zeigt nach vorn (örtlich −y)
import * as THREE from 'three';
import { rund } from '../teile.js';
import { netz } from './sicher.js';
/** z = Zeichen aus dem Symbolvorrat der Seite · name, dazu = zweite Zeile · quer = Zeichen links neben dem Namen · fuell = Grundfarbe */
export function druckbild(b, h, { z, name = '', dazu = '', quer = false, grund = '#10171b', farbe = '#2ee6c8', schrift = '#fff', luft = 0.1, px = 640 }) {
  const c = document.createElement('canvas'), m = px / b, H = c.height = Math.round(h * m), x = c.getContext('2d', { willReadFrequently: true });
  c.width = px;
  x.fillStyle = grund;
  x.fillRect(0, 0, px, H);
  const sym = z && document.getElementById('z-' + z), male = (mx, my, g) => {
    const s = g / 24;
    x.save();
    x.translate(mx - g / 2, my - g / 2);
    x.scale(s, s);
    for (const p of sym?.querySelectorAll('path') || []) {
      const w = new Path2D(p.getAttribute('d'));
      if (p.hasAttribute('fill') || sym.getAttribute('fill') === 'currentColor') { x.fillStyle = farbe; x.fill(w); }
      else { x.strokeStyle = farbe; x.lineWidth = 1.7; x.lineCap = x.lineJoin = 'round'; x.stroke(w); }
    }
    x.restore();
  }, text = (t, mx, my, g, breit, links, dick = 500) => {
    x.fillStyle = schrift;
    x.textAlign = links ? 'left' : 'center';
    x.textBaseline = 'middle';
    x.font = `${dick} ${g}px "Hanken Grotesk"`;
    const w = x.measureText(t).width;
    if (w > breit) x.font = `${dick} ${g * breit / w}px "Hanken Grotesk"`;
    x.fillText(t, mx, my);
  };
  if (quer) {
    const g = z ? H * 0.62 : 0, l = px * luft * 0.6;
    if (z) male(l + g / 2, H / 2, g);
    const tx = l + g + (z ? H * 0.22 : 0), br = px - tx - l;
    if (dazu) { text(name, tx, H * 0.36, H * 0.36, br, true); text(dazu, tx, H * 0.70, H * 0.22, br, true, 400); }
    else text(name, tx, H / 2, H * 0.46, br, true);
  } else {
    male(px / 2, H * 0.37, H * 0.5);
    text(name, px / 2, H * 0.82, H * 0.2, px * (1 - luft));
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  return t;
}
export function platte(b, h, o = {}) {
  const g = new THREE.Group(), t = o.tief ?? 0.012, k = netz(rund(b, t, h, Math.min(0.003, t / 3)), 'alu_dunkel', null),
    m = new THREE.MeshBasicMaterial({ map: druckbild(b * 0.95, h * 0.93, o), toneMapped: false }), f = new THREE.Mesh(new THREE.PlaneGeometry(b * 0.95, h * 0.93).rotateX(Math.PI / 2), m);
  f.position.set(0, -t / 2 - 0.0006, h / 2);
  f.userData.ohneBau = true;
  g.add(k, f);
  g.front = f;
  return g;
}
