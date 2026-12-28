// Bildschirm der Packzelle: zeigt den echten Stand der Szene statt eines festen Bildes
import * as THREE from 'three';
import { T } from '../hilfe.js';
/** Fläche des gebackenen Bildschirms (m): linke untere und rechte obere Ecke */
const A0 = [0.3432, -0.3992, 0.156], B0 = [0.6898, -0.6364, 0.416];
export function monitor(A, w) {
  const b = Math.hypot(B0[0] - A0[0], B0[1] - A0[1]), h = B0[2] - A0[2], c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
  c.width = 1024;
  c.height = Math.round(1024 * h / b);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(b, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }));
  const x = new THREE.Vector3((B0[0] - A0[0]) / b, (B0[1] - A0[1]) / b, 0), z = new THREE.Vector3(0, 0, 1), n = new THREE.Vector3().crossVectors(x, z);
  m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, z, n));
  m.position.set((A0[0] + B0[0]) / 2, (A0[1] + B0[1]) / 2, (A0[2] + B0[2]) / 2).addScaledVector(n, 0.0012);
  w.g.add(m);
  let alt = '';
  const DD = { L: [0.097, 0.1303], M: [0.0637, 0.097], S: [0.047, 0.0637] };
  const zeig = ({ n: i, greift, PACK }) => {
    const s = [i, greift, document.documentElement.lang].join();
    if (s === alt) return;
    alt = s;
    const W = c.width, H = c.height, S = (px, d = 500) => { g.font = `${d} ${px}px "Hanken Grotesk", sans-serif`; };
    g.fillStyle = '#0b1220';
    g.fillRect(0, 0, W, H);
    g.fillStyle = i < 8 ? '#19b36b' : '#2b7de0';
    g.beginPath();
    g.roundRect(44, 40, 236, 74, 14);
    g.fill();
    g.fillStyle = '#fff';
    S(40, 600);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(i < 8 ? T('LÄUFT', 'RUNNING') : T('FERTIG', 'DONE'), 162, 79);
    g.textAlign = 'left';
    S(46);
    g.fillStyle = '#dfe8f5';
    g.fillText(T('Palette 1', 'Pallet 1'), 316, 79);
    S(250, 600);
    g.fillStyle = '#fff';
    g.fillText(i, 48, 300);
    const zb = g.measureText(i).width;
    S(76);
    g.fillStyle = '#9fb3cc';
    g.fillText(T('von 8', 'of 8'), 72 + zb, 352);
    S(46);
    g.fillStyle = '#dfe8f5';
    g.fillText(i < 8 ? (greift ? T('Roboterarm setzt ab', 'Robot arm is placing') : T('Karton kommt', 'Carton arriving')) : T('Palette voll', 'Pallet full'), 48, 486);
    for (let j = 0; j < 8; j++) {
      g.fillStyle = j < i ? '#2ee6c8' : '#24344c';
      g.fillRect(48 + j * 56, 556, 46, 26);
    }
    /* Packplan von oben: fertige Kartons voll, der nächste umrandet */
    const f = 2350, X = (v) => 760 + v * f, Y = (v) => 330 - v * f;
    g.strokeStyle = '#42597a';
    g.lineWidth = 5;
    g.strokeRect(X(-0.072), Y(0.105), 0.144 * f, 0.21 * f);
    PACK.forEach(([k, x0, y0, e, w0], j) => {
      if (j > i) return;
      const d = w0 ? [DD[k[0]][1], DD[k[0]][0]] : DD[k[0]], l = X(x0 - d[0] / 2) + 4, o = Y(y0 + d[1] / 2) + 4, br = d[0] * f - 8, ho = d[1] * f - 8;
      if (j < i) {
        g.fillStyle = ['#a8743c', '#c48d4f', '#dfae74'][e];
        g.fillRect(l, o, br, ho);
      } else {
        g.strokeStyle = '#2ee6c8';
        g.lineWidth = 9;
        g.setLineDash([22, 14]);
        g.strokeRect(l, o, br, ho);
        g.setLineDash([]);
      }
    });
    t.needsUpdate = true;
  };
  return { m, zeig };
}
