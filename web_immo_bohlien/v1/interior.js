// Innenräume: Wohnzimmer (Ziel der Kamerafahrt), Flur mit Treppe, Küche, Zimmer oben.
import * as THREE from 'three';
import { RoundedBoxGeometry } from '../vendor/addons/RoundedBoxGeometry.js';
import { Batch, canvas, mat4, rng, texture } from './util.js';

export function createInterior(mats, roomEnv, house, q) {
  const R = rng(9), rr = (a, b) => a + (b - a) * R(), all = [];
  const std = (color, o = {}) => { const m = new THREE.MeshStandardMaterial({ color, roughness: .85, envMap: roomEnv, ...o }); all.push(m); return m; };
  for (const k of ['plaster', 'oak']) { mats[k].envMap = roomEnv; all.push(mats[k]); }
  const M = { linen: std(0xd8cdb9), sage: std(0x55684a), clay: std(0x9c5a3e), wood: std(0x9a6d42, { roughness: .55 }), dark: std(0x2b2623, { roughness: .5 }), rug: std(0xffffff), steel: std(0xb9bcbd, { roughness: .3, metalness: .8 }), brass: std(0xb58a3f, { roughness: .28, metalness: .9 }), cab: std(0x2f4a2a, { roughness: .5 }), top: std(0xe6e0d4, { roughness: .35 }), paper: std(0xefe9dc), leafy: std(0x37552b, { roughness: .5, side: THREE.DoubleSide }), curtain: std(0xece4d4, { side: THREE.DoubleSide }), shade: std(0xf6e6c8, { emissive: 0xffc37a, emissiveIntensity: 0, side: THREE.DoubleSide }) };
  M.shade.userData.noCast = true;
  const B = new Batch(), Y = .3, rb = (mat, w, h, d, x, y, z, r = .04, ry = 0, rx = 0) => B.add(mat, new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), mat4(x, y, z, rx, ry));

  // Teppich: gewebtes Streifenmuster
  { const c = canvas(512, 384), g = c.getContext('2d'); g.fillStyle = '#cdbfa6'; g.fillRect(0, 0, 512, 384); for (let y = 0; y < 384; y += 3) { g.fillStyle = `rgba(${R() > .5 ? '255,250,238' : '92,72,48'},${rr(.05, .2)})`; g.fillRect(0, y, 512, 1.5); } g.strokeStyle = '#6b5a41'; g.lineWidth = 5; g.strokeRect(22, 22, 468, 340); g.lineWidth = 2; g.strokeRect(34, 34, 444, 316); for (let i = 0; i < 7; i++) for (let j = 0; j < 5; j++) { g.save(); g.translate(88 + i * 56, 84 + j * 54); g.rotate(Math.PI / 4); g.strokeRect(-11, -11, 22, 22); g.restore(); } M.rug.map = texture(c); }
  B.add(M.rug, new RoundedBoxGeometry(2.5, .024, 3.5, 2, .01), mat4(-3.15, Y + .014, .1));
  // Sofa an der linken Wand, Blick in den Raum
  const sx = -4.62; rb(M.linen, .98, .26, 2.75, sx, Y + .3, 0, .07); rb(M.linen, .26, .62, 2.75, sx - .37, Y + .52, 0, .09); for (const s of [-1, 1]) rb(M.linen, .96, .5, .22, sx, Y + .4, s * 1.34, .09); for (const s of [-.6, .6]) { rb(M.linen, .74, .17, 1.18, sx + .1, Y + .5, s, .07); rb(M.linen, .2, .46, 1.14, sx - .2, Y + .78, s, .09, 0); }
  for (const [z, m, a] of [[-1.02, M.sage, .35], [-.68, M.clay, .15], [1.02, M.sage, -.35]]) rb(m, .16, .42, .42, sx + .0, Y + .8, z, .07, a); for (const x of [-.4, .4]) for (const z of [-1.25, 1.25]) B.cyl(M.wood, .022, .016, .18, sx + x, Y + .09, z, 8);
  rb(M.sage, .8, .035, .95, sx + .16, Y + .6, 1.0, .015);
  // Couchtisch, Bücher, Schale
  B.cyl(M.wood, .5, .5, .04, -3.05, Y + .4, .15, 48); for (let i = 0; i < 3; i++) { const a = i * 2.094; B.cyl(M.wood, .03, .022, .4, -3.05 + Math.cos(a) * .33, Y + .2, .15 + Math.sin(a) * .33, 10); }
  rb(M.sage, .3, .03, .22, -3.15, Y + .437, .3, .006, .3); rb(M.paper, .26, .026, .2, -3.14, Y + .466, .3, .006, .45); B.add(M.clay, new THREE.LatheGeometry([[0, 0], [.07, 0], [.13, .05], [.15, .1], [.14, .1], [.12, .055], [.0, .02]].map(p => new THREE.Vector2(...p)), 28), mat4(-2.86, Y + .42, .02));
  // Sessel
  const chairG = new THREE.Group(); house.gf.add(chairG);
  { const g = new Batch(), m = mat4(-1.75, Y, -.75, 0, -2.0 + Math.PI), a = (mt, w, h, d, x, y, z, r, rx = 0) => g.add(mt, new RoundedBoxGeometry(w, h, d, 3, r), m.clone().multiply(mat4(x, y, z, rx))); a(M.sage, .74, .18, .72, 0, .38, 0, .07); a(M.sage, .74, .66, .18, 0, .72, -.34, .08, -.18); for (const s of [-1, 1]) a(M.sage, .14, .36, .72, s * .38, .5, 0, .06); for (const x of [-.3, .3]) for (const z of [-.28, .28]) g.cyl(M.wood, .022, .015, .3, 0, 0, 0, 8).parts.get(M.wood).at(-1).applyMatrix4(m.clone().multiply(mat4(x, .15, z))); g.build(chairG); }
  // Stehlampe neben dem Sofa
  const L1 = [-4.7, 1.86, 1.72]; B.cyl(M.brass, .15, .16, .025, L1[0], Y + .012, L1[2], 28); B.cyl(M.brass, .011, .011, 1.5, L1[0], Y + .76, L1[2], 10); B.add(M.shade, new THREE.CylinderGeometry(.16, .23, .3, 32, 1, true), mat4(L1[0], L1[1], L1[2]));
  // Bild über dem Sofa: Kopfweiden am Wasser
  { const c = canvas(768, 512), g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, '#8fa7b5'); gr.addColorStop(.45, '#e9cfa6'); gr.addColorStop(.52, '#c98f5e'); gr.addColorStop(.56, '#5f6a3a'); gr.addColorStop(1, '#3c4a2c'); g.fillStyle = gr; g.fillRect(0, 0, 768, 512); g.fillStyle = '#d9b98c'; g.beginPath(); g.moveTo(300, 290); g.bezierCurveTo(420, 330, 200, 380, 330, 512); g.lineTo(590, 512); g.bezierCurveTo(430, 400, 520, 330, 330, 290); g.fill(); g.strokeStyle = '#2c2a1e'; for (const [x, y, s] of [[150, 390, 1.5], [560, 350, 1], [655, 330, .7], [70, 330, .6]]) { g.lineWidth = 20 * s; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 3, y - 80 * s); g.stroke(); g.lineWidth = 2.4 * s; for (let i = 0; i < 26; i++) { const a = -Math.PI * rr(.08, .92), l = rr(55, 100) * s; g.beginPath(); g.moveTo(x + 3, y - 84 * s); g.quadraticCurveTo(x + Math.cos(a) * l * .4, y - 84 * s + Math.sin(a) * l * .7, x + Math.cos(a) * l, y - 84 * s + Math.sin(a) * l); g.stroke(); } } M.art = std(0xffffff, { map: texture(c), roughness: .7 }); B.add(M.art, new THREE.PlaneGeometry(1.5, 1), mat4(-5.155, 1.98, 0, 0, Math.PI / 2)); for (const [w, h, y, z] of [[1.56, .035, 1.5, 0], [1.56, .035, 2.46, 0]]) B.box(M.wood, .035, h, w, -5.17, y + .0, z); for (const s of [-1, 1]) B.box(M.wood, .035, 1.0, .035, -5.17, 1.98, s * .765); }
  // Esstisch mit Stühlen und Pendelleuchte vor der Terrassentür
  const tx = -2.75, tz = -2.75; rb(M.wood, 2.1, .045, .92, tx, Y + .75, tz, .02); for (const x of [-.9, .9]) for (const z of [-.34, .34]) B.box(M.dark, .05, .74, .05, tx + x, Y + .37, tz + z);
  for (const [x, s] of [[-.62, 1], [0, 1], [.62, 1], [-.62, -1], [0, -1], [.62, -1]]) { const z = tz + s * .62; rb(M.wood, .42, .035, .42, tx + x, Y + .46, z, .015); rb(M.wood, .42, .2, .028, tx + x, Y + .8, z + s * .2, .012); for (const a of [-.18, .18]) for (const b of [-.18, .18]) B.cyl(M.dark, .012, .012, b * s > 0 ? .84 : .46, tx + x + a, Y + (b * s > 0 ? .42 : .23), z + b, 6); }
  B.add(M.shade, new THREE.SphereGeometry(.25, 32, 12, 0, 6.3, 0, Math.PI / 2), mat4(tx, Y + 1.5, tz)); B.cyl(M.dark, .006, .006, .95, tx, 2.52, tz, 6); B.add(M.paper, new THREE.LatheGeometry([[0, 0], [.06, 0], [.075, .1], [.045, .2], [.055, .26]].map(p => new THREE.Vector2(...p)), 24), mat4(tx + .2, Y + .775, tz));
  // Bücherregal an der Flurwand
  const bx = .13, z0 = -3.95, z1 = -.2; for (let i = 0; i < 6; i++) B.box(M.wood, .28, .03, z1 - z0, bx, Y + .1 + i * .43, (z0 + z1) / 2); for (let i = 0; i < 5; i++) B.box(M.wood, .28, 2.2, .03, bx, Y + 1.18, z0 + i * (z1 - z0) / 4);
  const bc = [M.sage, M.clay, M.paper, M.dark, M.linen, M.wood]; for (let s = 0; s < 5; s++) for (let i = 0; i < 4; i++) { let z = z0 + i * (z1 - z0) / 4 + .05; const e = z + (z1 - z0) / 4 * rr(.45, .92) - .08; while (z < e) { const w = rr(.022, .05), h = rr(.2, .33); B.box(bc[R() * 6 | 0], .2, h, w - .003, bx - .01, Y + .115 + s * .43 + h / 2, z + w / 2); z += w; } }
  // Zimmerpflanze, Vorhänge
  { const px = -4.7, pz = -3.72; B.cyl(M.clay, .2, .15, .36, px, Y + .18, pz, 24); for (let i = 0; i < 26; i++) { const a = rr(0, 6.28), h = rr(.55, 1.75), l = rr(.16, .5); B.add(M.leafy, new THREE.CircleGeometry(.15, 7), mat4(px + Math.cos(a) * l, Y + h, pz + Math.sin(a) * l * .8, rr(-1.2, -.3), a, rr(-.4, .4), .8, 1.35, 1)); } for (let i = 0; i < 4; i++) B.cyl(M.wood, .012, .016, 1.3, px + rr(-.05, .05), Y + .85, pz + rr(-.05, .05), 6, rr(-.12, .12), 0, rr(-.12, .12)); }
  const curtain = (x, z, w, ry) => { const g = new THREE.PlaneGeometry(w, 2.42, 40, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 42) * .035); g.computeVertexNormals(); B.add(M.curtain, g, mat4(x, 1.62, z, 0, ry)); };
  curtain(-4.8, -4.02, .5, 0); curtain(-1.15, -4.02, .5, 0); curtain(-4.5, 4.03, .45, 0); curtain(-1.95, 4.03, .45, 0); for (const [x, w, z] of [[-2.98, 4.3, -4.05], [-3.2, 3.4, 4.05]]) B.cyl(M.brass, .012, .012, w, x, 2.84, z, 8, 0, 0, Math.PI / 2);

  // Flur: Treppe, Läufer, Garderobe
  for (let i = 0; i < 14; i++) { B.box(M.wood, .9, .045, .3, 2.36, Y + .19 * (i + 1), 2.35 - i * .25); B.box(mats.plaster, .88, .15, .02, 2.36, Y + .19 * i + .09, 2.48 - i * .25); } B.cyl(M.wood, .024, .024, 4.35, 1.88, Y + 2.32, .72, 8, Math.PI / 2 - .648); for (let i = 0; i < 14; i++) B.cyl(M.dark, .008, .008, .95, 1.88, Y + .19 * (i + 1) + .47, 2.35 - i * .25, 6);
  B.box(M.sage, 1.0, .012, 1.7, 1.2, Y + .008, 2.7);
  // Küche
  rb(M.cab, .6, .84, 5.4, 4.88, Y + .47, -1.35, .015); B.box(M.top, .64, .04, 5.44, 4.86, Y + .91, -1.35); for (let i = 0; i < 9; i++) { B.box(M.dark, .004, .8, .006, 4.577, Y + .47, -4.05 + i * .6); B.box(M.brass, .02, .018, .16, 4.565, Y + .76, -3.75 + i * .6); } B.box(M.wood, .26, .035, 2.2, 5.03, Y + 1.55, -2.6); rb(M.cab, .62, 2.1, .62, 4.86, Y + 1.07, 1.72, .015); B.box(M.steel, .5, .012, .62, 4.86, Y + .935, -2.7); B.cyl(M.brass, .012, .012, .3, 5.05, Y + 1.07, -.2, 8);
  rb(M.wood, .7, .04, 1.3, 3.55, Y + .75, 2.9, .015); for (const z of [2.4, 3.4]) B.box(M.dark, .05, .74, .05, 3.55, Y + .37, z);
  const gfG = new THREE.Group(), ufG = new THREE.Group(); house.gf.add(gfG); house.uf.add(ufG);
  B.build(gfG);

  // Obergeschoss: zwei Schlafzimmer, Arbeitsplatz am Giebelfenster
  const U2 = new Batch(), y2 = 3.27, r2 = (mat, w, h, d, x, y, z, r = .04) => U2.add(mat, new RoundedBoxGeometry(w, h, d, 3, Math.min(r, h / 2.1, d / 2.1, w / 2.1)), mat4(x, y2 + y, z));
  r2(M.wood, 1.9, .28, 2.1, -3.7, .2, 0); r2(M.linen, 1.8, .2, 2.0, -3.7, .44, 0, .08); r2(M.sage, 1.84, .07, 1.3, -3.7, .56, .38, .03); r2(M.wood, 1.95, .95, .07, -3.7, .5, -1.05); for (const s of [-.45, .45]) r2(M.paper, .7, .14, .42, -3.7 + s, .6, -.72, .06); for (const s of [-1.25, 1.25]) r2(M.wood, .42, .42, .4, -3.7 + s, .22, -.85);
  r2(M.wood, 1.7, .04, .7, 1.5, .74, 3.2); for (const x of [.75, 2.25]) r2(M.dark, .05, .72, .6, x, .37, 3.2); r2(M.sage, .5, .06, .5, 1.5, .46, 2.55); r2(M.sage, .5, .5, .06, 1.5, .75, 2.3);
  r2(M.paper, .85, .55, 1.8, 4.3, .28, -.6, .16); r2(M.wood, 1.0, .5, .5, 4.4, .55, 1.6); U2.box(M.rug, 2.2, .02, 1.5, .4, y2 + .02, 0);
  U2.build(ufG);

  // Leuchten
  const lamp = (x, y, z, d) => { const l = new THREE.PointLight(0xffb469, 0, d, 2); l.position.set(x, y, z); house.gf.add(l); return l; };
  const lights = [lamp(L1[0] + .05, L1[1] - .02, L1[2], 13), lamp(tx, Y + 1.42, tz, 12), lamp(1.25, 2.65, 1.6, 8), lamp(2.75, 2.0, 4.85, 9)];
  if (q.high) for (const l of lights.slice(0, 3)) { l.castShadow = true; l.shadow.mapSize.set(512, 512); l.shadow.bias = -.004; l.shadow.normalBias = .03; l.shadow.radius = 5; l.shadow.autoUpdate = false; l.shadow.camera.near = .28; }
  let lit = false;
  let on = 1;
  return { mats: all, lights, lampPos: new THREE.Vector3(...L1),
    update({ glow, b, inside, lamp = 1 }) {
      on += (lamp - on) * .2;                                                                     // Schalter blendet weich
      gfG.visible = ufG.visible = chairG.visible = b > .87;                                        // Möbel kommen erst ins geschlossene Haus
      const e = (.42 + glow * (.95 - inside * .5)) * (1 - glow * (1 - on) * .74);                    // glow: Abendlicht 0…1, inside: Kamera im Raum 0…1
      for (const m of all) m.envMapIntensity = e;
      M.shade.emissiveIntensity = glow * on * (1.1 + inside * .1);
      lights[0].intensity = glow * on * 5.5; lights[1].intensity = glow * on * 6; lights[2].intensity = glow * (.6 + on * 2.8); lights[3].intensity = glow * 4.5;
      if (glow > .02 && !lit) for (const l of lights) if (l.castShadow) l.shadow.needsUpdate = true;
      lit = glow > .02;
    } };
}
