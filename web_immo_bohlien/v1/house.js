// Klinkerhaus am Niederrhein: 11 × 9 m, 45° Satteldach, Zwerchgiebel über der Haustür.
// Alle Teile hängen am Baustand U.build; lift hebt Obergeschoss und Dach an (Schnittmodell).
import * as THREE from 'three';
import { Batch, BRICK_TABLE, U, brickTextures, flyMesh, lerp, mat4, oakTextures, ramp, rng, smooth } from './util.js';

export const W = 11, D = 9, PL = .25, YS = 3.25, EAVE = PL + 47 / 12, SPLIT = PL + 36 / 12;     // Maße in m; Schichthöhe 1/12
const XC = 1.5, ZW = 1.8, ZSIDE = EAVE + 11 / 12, ZAPEX = ZSIDE + ZW;                             // Zwerchgiebel: Mitte, halbe Breite, Höhen
const ROOF = .16;                                                                                 // Dachfläche über Mauerkrone
const COURSE = 1 / 12, R = rng(21);

// Bauabschnitte auf der Uhr 0 … 1
export const PHASES = [['Grundriss', 0, .055], ['Fundament', .055, .1], ['Mauerwerk', .1, .56], ['Dachstuhl', .56, .7], ['Eindeckung', .7, .88], ['Fenster und Tür', .88, .95], ['Garten und Licht', .95, 1.01]];
const T = { plan: [.0, .05], slab: [.055, .1], gf: [.1, .35], deck: [.34, .39], uf: [.38, .56], raft: [.56, .67], board: [.65, .73], tile: [.71, .88], win: [.86, .94], door: [.92, .96], trim: [.86, .95], scaf: [.2, .4] };

// Wände in eigenen Koordinaten: s nach rechts (von außen gesehen), y hoch, z nach außen
const gable = L => y => { const o = Math.max(0, y - EAVE); return [o, L - o]; };
const WALLS = {
  front: { at: [-W / 2, 0, D / 2], ry: 0, L: W, span: y => y < EAVE ? [0, W] : y < ZSIDE ? [XC - ZW + W / 2, XC + ZW + W / 2] : [XC - ZW + (y - ZSIDE) + W / 2, XC + ZW - (y - ZSIDE) + W / 2], top: ZAPEX,
    holes: [[1.3, 3.3, .95, 2.55], [6.15, 7.85, PL, 2.6], [8.95, 10.15, 1.15, 2.55], [6.1, 7.9, 3.95, 5.75]] },
  back: { at: [W / 2, 0, -D / 2], ry: Math.PI, L: W, span: () => [0, W], top: EAVE, holes: [[6.9, 10.1, PL, 2.6], [1.3, 2.9, 1.15, 2.55]] },
  right: { at: [W / 2, 0, D / 2], ry: Math.PI / 2, L: D, span: gable(D), top: EAVE + D / 2 - .02, holes: [[3.9, 5.3, 1.15, 2.55], [2.35, 3.65, 4.0, 5.4], [5.35, 6.65, 4.0, 5.4], [4.1, 4.9, 6.75, 7.6]] },
  left: { at: [-W / 2, 0, -D / 2], ry: -Math.PI / 2, L: D, span: gable(D), top: EAVE + D / 2 - .02, holes: [[1.4, 2.8, .95, 2.55], [6.2, 7.6, .95, 2.55], [2.35, 3.65, 4.0, 5.4], [5.35, 6.65, 4.0, 5.4], [4.1, 4.9, 6.75, 7.6]] },
};
const wallM = w => new THREE.Matrix4().makeRotationY(w.ry).setPosition(...w.at);

export function createHouse(mats, q) {
  const house = new THREE.Group(), gf = new THREE.Group(), uf = new THREE.Group(), roof = new THREE.Group(), site = new THREE.Group();
  house.add(site, gf, uf, roof);
  const tex = brickTextures(q.high ? 2048 : 1024), oak = oakTextures(q.high ? 1024 : 512);
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .85, ...o });
  Object.assign(mats, {
    brick: std(0xffffff, { ...tex, roughness: .9, normalScale: new THREE.Vector2(.8, .8) }),
    brickRaw: std(0xffffff, { roughness: .92 }),
    block: std(0xd9d6cd, { roughness: .95 }),
    concrete: std(0xa9a69e, { roughness: .95 }),
    stone: std(0x5b5f60, { roughness: .7 }),
    white: std(0xeeece5, { roughness: .45 }),
    green: std(0x1f3a1a, { roughness: .42 }),
    timber: std(0xc79a62, { roughness: .8 }),
    board: std(0xb48a58, { roughness: .9 }),
    tile: std(0x3b3d40, { roughness: .55 }),
    zinc: std(0x8d9598, { roughness: .35, metalness: .75 }),
    iron: std(0x1b1d1e, { roughness: .5, metalness: .4 }),
    brass: std(0xb58a3f, { roughness: .3, metalness: .9 }),
    glass: std(0x1a2226, { roughness: .06, metalness: .1, transparent: true, opacity: .3, depthWrite: false }),
    lamp: std(0xfff2dc, { emissive: 0xffb45e, emissiveIntensity: 0 }),
    plaster: std(0xf1ece2, { roughness: .95 }),
    oak: std(0xffffff, { ...oak, roughness: .5 }),
  });
  mats.glass.userData.noCast = true;

  // ---------- Mauerwerk: fliegende Steine (Bau) + fertige Schale mit Textur ----------
  const bricks = { gf: [], uf: [] }, blocks = { gf: [], uf: [] };
  const white = new THREE.Color(1, 1, 1);
  const lay = (w, list, { len, h, d, back, y0, tone, holes = w.holes, top = w.top, mod }) => {
    const M = wallM(w);
    for (let row = 0, y = y0; y + h * .6 < top; row++, y += h) {
      const pad = back ? .13 : 0, a = w.span(y + h * .5)[0] + pad, b = w.span(y + h * .5)[1] - pad, cut = holes.filter(o => y + h * .5 > o[2] && y + h * .5 < o[3]);
      const lvl = y < SPLIT - .01 ? 'gf' : 'uf', [t0, t1] = lvl === 'gf' ? T.gf : T.uf, f = lvl === 'gf' ? (y - y0) / (SPLIT - y0) : (y - SPLIT) / (EAVE + D / 2 - SPLIT);
      for (let i = -1, s = row % 2 ? -len / 2 : 0; s < b; s += len, i++) {
        let segs = [[Math.max(s, a), Math.min(s + len, b)]];
        for (const o of cut) segs = segs.flatMap(([p, r]) => r <= o[0] || p >= o[1] ? [[p, r]] : [[p, Math.min(r, o[0])], [Math.max(p, o[1]), r]].filter(z => z[1] - z[0] > .02));
        for (const [p, r] of segs) {
          if (r - p < .04) continue;
          const m = M.clone().multiply(mat4((p + r) / 2, y + h / 2, -back - d / 2, 0, 0, 0, (r - p - .01) / (len - .01), 1, 1));
          const t = lerp(t0, t1 - .035, clampf(f) * .94 + .06 * (s / w.L)) - (mod || 0);
          list[lvl].push({ m, c: tone ? BRICK_TABLE[Math.round((y) / COURSE) % 24][((Math.round(s / .25 + (row % 2 ? .5 : 0)) % 8) + 8) % 8] : white, t, d: .035,
            off: [(R() - .5) * 1.2, 1.4 + R() * 1.8, (R() - .5) * 1.2], rot: [(R() - .5) * 2.4, (R() - .5) * 2.4, (R() - .5) * 1.6] });
        }
      }
    }
  };
  const clampf = x => Math.min(1, Math.max(0, x));
  for (const w of Object.values(WALLS)) {
    lay(w, bricks, { len: .25, h: COURSE, d: .115, back: 0, y0: PL, tone: true });
    lay(w, blocks, { len: .5, h: .25, d: .175, back: .135, y0: PL, mod: .006 });
  }
  const brickGeo = new THREE.BoxGeometry(.24, COURSE - .011, .115), blockGeo = new THREE.BoxGeometry(.49, .24, .175);
  const raw = {}, done = { gf: [], uf: [] }, inner = { gf: [], uf: [] };
  for (const [k, g] of [['gf', gf], ['uf', uf]]) raw[k] = { brick: flyMesh(brickGeo, mats.brickRaw, bricks[k], g), block: flyMesh(blockGeo, mats.block, blocks[k], g) };

  const outline = (w, y0, y1, pad = 0) => {                                                  // Wandumriss zwischen y0 und y1 als Shape
    const pts = [], ys = [...new Set([y0, ...[EAVE - 1e-4, EAVE, ZSIDE, w.top].filter(y => y > y0 && y < y1), y1])];
    ys.forEach(y => pts.push([w.span(y)[1] - pad, y])); [...ys].reverse().forEach(y => pts.push([w.span(y)[0] + pad, y]));
    const sh = new THREE.Shape(pts.filter((p, i) => !i || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 1e-3).map(p => new THREE.Vector2(...p)));
    w.holes.filter(o => o[2] >= y0 - .3 && o[3] <= y1 + .01).forEach(([a, b, c, d]) => sh.holes.push(new THREE.Path([[a, Math.max(c, y0 + .001)], [b, Math.max(c, y0 + .001)], [b, d], [a, d]].map(p => new THREE.Vector2(...p)))));
    return sh;
  };
  for (const w of Object.values(WALLS)) for (const [k, g, y0, y1] of [['gf', gf, PL, SPLIT], ['uf', uf, SPLIT, w.top]]) {
    const sh = outline(w, y0, y1), si = outline(w, y0, y1, .12), M = wallM(w);
    const mk = (sh, depth, back, mat, list) => { const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false }).translate(0, 0, -back - depth), mat); m.applyMatrix4(M); m.castShadow = m.receiveShadow = true; g.add(m); list.push(m); };
    mk(sh, .115, 0, mats.brick, done[k]); mk(si, .195, .115, mats.plaster, inner[k]);
  }

  // Rollschicht (stehende Steine) über jeder Öffnung, Fensterbänke
  const trim = { gf: new Batch(), uf: new Batch(), roof: new Batch() };
  for (const w of Object.values(WALLS)) for (const [a, b, c, d] of w.holes) {
    const M = wallM(w), k = d < SPLIT ? 'gf' : 'uf', n = Math.round((b - a + .24) / .0775);
    for (let i = 0; i < n; i++) trim[k].add(mats.solid || (mats.solid = std(0x6b4238, { roughness: .92 })), new THREE.BoxGeometry(.066, .235, .02), M.clone().multiply(mat4(a - .12 + (i + .5) * (b - a + .24) / n, d + .125, .003)));
    if (c > .5) trim[k].add(mats.stone, new THREE.BoxGeometry(b - a + .16, .05, .3), M.clone().multiply(mat4((a + b) / 2, c - .02, -.06, .06)));
  }

  // ---------- Grundriss, Fundament, Decken ----------
  const chalk = new THREE.MeshBasicMaterial({ color: 0xfdfcf6, transparent: true }), lines = [];
  const line = (x0, z0, x1, z1, w = .07) => { const L = Math.hypot(x1 - x0, z1 - z0), g = new THREE.Group(), m = new THREE.Mesh(new THREE.PlaneGeometry(L, w).rotateX(-Math.PI / 2).translate(L / 2, 0, 0), chalk); g.position.set(x0, .035, z0); g.rotation.y = -Math.atan2(z1 - z0, x1 - x0); g.add(m); site.add(g); lines.push(g); };
  const hw = W / 2, hd = D / 2;
  [[-hw, hd, hw, hd], [hw, hd, hw, -hd], [hw, -hd, -hw, -hd], [-hw, -hd, -hw, hd], [-hw + .3, hd - .3, hw - .3, hd - .3], [hw - .3, hd - .3, hw - .3, -hd + .3], [hw - .3, -hd + .3, -hw + .3, -hd + .3], [-hw + .3, -hd + .3, -hw + .3, hd - .3],
    [.4, hd - .3, .4, 3.3], [.4, .9, .4, -hd + .3], [2.9, hd - .3, 2.9, .4], [2.9, -.6, 2.9, -hd + .3], [.4, -1.4, 2.9, -1.4]].forEach(l => line(...l));
  for (const [x, z] of [[.65, hd], [2.35, hd]]) line(x, z - .2, x, z + .25, .05);
  const arc = new THREE.Mesh(new THREE.RingGeometry(1.08, 1.13, 40, 1, 0, Math.PI / 2).rotateX(-Math.PI / 2), chalk); arc.position.set(.7, .035, hd - .15); arc.rotation.y = 0; site.add(arc);
  const slab = new THREE.Mesh(new THREE.BoxGeometry(W + .06, PL, D + .06).translate(0, PL / 2, 0), mats.concrete); slab.castShadow = slab.receiveShadow = true; site.add(slab);
  const floorGeo = new THREE.PlaneGeometry(W - .6, D - .6).rotateX(-Math.PI / 2); { const p = floorGeo.attributes.position, u = floorGeo.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i), p.getZ(i)); }
  const floor = new THREE.Mesh(floorGeo, mats.oak); floor.position.y = .3; floor.receiveShadow = true; gf.add(floor);
  const screed = new THREE.Mesh(new THREE.BoxGeometry(W - .6, .05, D - .6), mats.concrete); screed.position.y = .272; gf.add(screed);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(W - .27, .25, D - .27), mats.plaster); deck.position.y = 3.125; deck.castShadow = deck.receiveShadow = true; uf.add(deck);
  const floor2 = floor.clone(); floor2.position.y = 3.256; uf.add(floor2);

  // Innenwände: Rohbau aus Steinen, danach verputzt
  const partGF = [
    { at: [.34, 0, hd - .31], ry: Math.PI / 2, L: D - .62, holes: [[.89, 3.29, 0, 2.6]] },
    { at: [2.84, 0, hd - .31], ry: Math.PI / 2, L: D - .62, holes: [[3.79, 4.79, 0, 2.4]] },
    { at: [.4, 0, -1.4], ry: 0, L: 2.5, holes: [[.7, 1.6, 0, 2.35]] }];
  const raw2 = [];
  for (const w of partGF) {
    Object.assign(w, { span: () => [0, w.L], top: 3.0 });
    lay(w, { gf: raw2, uf: raw2 }, { len: .5, h: .25, d: .12, back: 0, y0: .3, mod: -.004 });
    const sh = new THREE.Shape([[0, .3], [w.L, .3], [w.L, 3], [0, 3]].map(p => new THREE.Vector2(...p)));
    w.holes.forEach(([a, b, , d]) => { sh.holes.push(new THREE.Path([[a, .301], [b, .301], [b, d], [a, d]].map(p => new THREE.Vector2(...p)))); });
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: .14, bevelEnabled: false }).translate(0, 0, -.13), mats.plaster); m.applyMatrix4(wallM(w)); m.castShadow = m.receiveShadow = true; gf.add(m); inner.gf.push(m);
  }
  raw.part = flyMesh(new THREE.BoxGeometry(.49, .24, .12), mats.block, raw2, gf);
  for (const x of [-1.6, 2.6]) {                                                     // Obergeschoss: Trennwände bis unter die Schräge
    const z = hd - .32, h = EAVE - YS, sh = new THREE.Shape([[-z, 0], [z, 0], [z, h], [.8, h + z - .8], [-.8, h + z - .8], [-z, h]].map(p => new THREE.Vector2(...p)));
    sh.holes.push(new THREE.Path([[-.45, .01], [.45, .01], [.45, 2.05], [-.45, 2.05]].map(p => new THREE.Vector2(...p))));
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: .12, bevelEnabled: false }), mats.plaster); m.rotation.y = Math.PI / 2; m.position.set(x, YS, 0); m.castShadow = m.receiveShadow = true; uf.add(m); inner.uf.push(m);
  }

  // ---------- Dach ----------
  const roofY = z => EAVE + ROOF + (hd - Math.abs(z)), c45 = Math.SQRT1_2;
  const zwY = x => ZSIDE + ROOF + (ZW - Math.abs(x - XC));
  const inZw = (x, z, pad = 0) => z > 0 && Math.abs(x - XC) < ZW - .02 - pad && roofY(z) < zwY(x) - pad;
  const rafters = [], raf = (m, i, n, side) => rafters.push({ m, t: lerp(T.raft[0], T.raft[1] - .05, i / n), d: .05, off: [0, 3.2, side * 1.5], rot: [side * .5, 0, 0] });
  const RL = (hd + .5) / c45, nR = 15;
  const slope = (x, d, side, h = 0) => { const z = hd + .5 - d * c45; return [x, EAVE + ROOF - .5 + d * c45 + h * c45, side * (z + h * c45)]; };   // Punkt auf der Dachfläche: d ab Traufe, h über Fläche
  for (let i = 0; i <= nR; i++) for (const side of [1, -1]) {
    const x = -hw + .06 + i * (W - .12) / nR, skip = side > 0 && Math.abs(x - XC) < ZW - .1;
    const d0 = skip ? (ZAPEX - EAVE + .3 - Math.abs(x - XC)) / c45 : 0, len = RL - d0;
    const p = slope(x, d0 + len / 2, side, -.12);
    raf(mat4(...p, side * Math.PI / 4, 0, 0, 1, 1, len), i, nR, side);
  }
  const rafterMesh = flyMesh(new THREE.BoxGeometry(.08, .18, 1), mats.timber, rafters, roof);
  const beams = [[0, roofY(0) - .3, 0, W + .3, .12, .24, 0], [0, EAVE + .05, hd - .2, W, .16, .12, 0], [0, EAVE + .05, -hd + .2, W, .16, .12, 0], [0, roofY(2.1) - .32, 2.1, W, .14, .2, 0], [0, roofY(2.1) - .32, -2.1, W, .14, .2, 0]]
    .map(([x, y, z, l, w, h], i) => ({ m: mat4(x, y, z, 0, 0, 0, l, h, w), t: T.raft[0] - .01 + i * .004, d: .045, off: [0, 4, 0], rot: [0, .25, 0] }));
  for (let i = 0; i < 6; i++) for (const s of [1, -1]) beams.push({ m: mat4(XC + s * (ZW + .2) / 2, zwY(XC + ZW / 2 + .1) - .14, hd - .1 - i * .5, 0, 0, s * -Math.PI / 4, (ZW + .3) / c45 - .1, .16, .08), t: .625 + i * .004, d: .045, off: [0, 2.4, 1], rot: [0, 0, s * .4] });
  const beamMesh = flyMesh(new THREE.BoxGeometry(1, 1, 1), mats.timber, beams, roof);

  const boards = [], split = (x0, x1, n) => Array.from({ length: n }, (_, i) => [x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n]);
  const cols = [...split(-hw - .22, XC - ZW, 6), ...split(XC - ZW, XC + ZW, 4), ...split(XC + ZW, hw + .22, 3)];   // Bahnen enden an den Wangen des Zwerchgiebels
  for (const side of [1, -1]) for (let r = 0; r < 12; r++) cols.forEach(([x0, x1], i) => {
    const bl = RL / 12, x = (x0 + x1) / 2, p = slope(x, (r + .5) * bl, side, .0);
    if (side > 0 && inZw(x, p[2], .1)) return;
    boards.push({ m: mat4(...p, side * Math.PI / 4, 0, 0, x1 - x0 - .006, 1, 1), t: lerp(T.board[0], T.board[1] - .03, (r + i * .05) / 12.7), d: .03, off: [0, 1.5, side * 1.5], rot: [side * .8, 0, 0] });
  });
  flyMesh(new THREE.BoxGeometry(1, .025, RL / 12 - .006), mats.board, boards, roof);
  const zB = [];
  for (const s of [1, -1]) for (let i = 0; i < 9; i++) { const len = (ZW + .26) / c45, z = hd + .22 - i * .4 - .2; const keep = z > 1.5; if (keep) zB.push({ m: mat4(XC + s * (ZW + .26) / 2, zwY(XC + (ZW + .26) / 2), z, 0, 0, -s * Math.PI / 4, len, 1, 1), t: .7 + i * .003, d: .03, off: [0, 1.6, .6] }); }
  flyMesh(new THREE.BoxGeometry(1, .025, .395), mats.board, zB, roof);

  // Hohlpfannen: gewellter Querschnitt, je Ziegel eine Instanz
  const tileGeo = (() => {
    const P = 7, w = .235, l = .4, pos = [], h = i => .026 * Math.sin((i / P) * Math.PI * 2 - .7) + .02, x = i => (i / P - .5) * w * 1.1;
    const quad = (a, b, c, d) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    for (let i = 0; i < P; i++) {
      const A = [x(i), h(i) + .035, l / 2], B = [x(i + 1), h(i + 1) + .035, l / 2], C = [x(i + 1), h(i + 1), -l / 2], E = [x(i), h(i), -l / 2];
      quad(A, B, C, E); quad([x(i), h(i) + .01, l / 2], [x(i + 1), h(i + 1) + .01, l / 2], B, A);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
  })();
  const tiles = [], tint = () => new THREE.Color().setHSL(.58 + R() * .05, .02 + R() * .05, .5 + R() * .34);
  const NX = Math.round((W + .5) / .235), NR = Math.round(RL / .34);
  for (const side of [1, -1]) for (let r = 0; r < NR; r++) for (let i = 0; i < NX; i++) {
    const x = -hw - .25 + (i + .5) * (W + .5) / NX, d = (r + .5) * RL / NR, p = slope(x, d, side, .03);
    if (side > 0 && inZw(x, p[2])) continue;
    if (side > 0 && x > -3.75 && x < -2.55 && d > 3.0 && d < 4.62) continue;             // Dachfenster
    const m = mat4(...p, Math.PI / 4, 0, 0); if (side < 0) m.premultiply(new THREE.Matrix4().makeRotationY(Math.PI)).setPosition(...p);
    tiles.push({ m, c: tint(), t: lerp(T.tile[0], T.tile[1] - .03, (r + i / NX * .9) / (NR + .9)), d: .03, off: [(R() - .5) * .6, 1 + R(), side * (1 + R())], rot: [side * 1.1, (R() - .5), 0] });
  }
  const zr = Math.round((ZW + .3) / c45 / .34), zn = Math.round(4.2 / .235);
  for (const s of [1, -1]) for (let r = 0; r < zr; r++) for (let i = 0; i < zn; i++) {
    const z = hd + .28 - (i + .5) * .235, d = (r + .5) * (ZW + .3) / c45 / zr, dx = ZW + .3 - d * c45, x = XC + s * dx, y = ZSIDE + ROOF + ZW - dx + .035;
    if (y + .02 < roofY(z)) continue;
    const m = new THREE.Matrix4().makeRotationY(s * Math.PI / 2).multiply(mat4(0, 0, 0, Math.PI / 4)); m.setPosition(x + s * .02, y, z);
    tiles.push({ m, c: tint(), t: lerp(T.tile[0] + .05, T.tile[1] - .03, (r + i / zn) / (zr + 1)), d: .03, off: [s * 1.2, 1.2, 0], rot: [.8, 0, 0] });
  }
  const tileMesh = flyMesh(tileGeo, new THREE.MeshStandardMaterial({ color: mats.tile.color, roughness: .55, side: THREE.DoubleSide }), tiles, roof);
  const ridge = [], cap = new THREE.CylinderGeometry(.11, .125, .4, 10, 1, true, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2).rotateY(Math.PI / 2);
  for (let i = 0, n = 30; i < n; i++) ridge.push({ m: mat4(-hw - .25 + (i + .5) * (W + .5) / n, roofY(0) + .0, 0), c: tint(), t: lerp(.86, .885, i / n), d: .02, off: [0, 1.5, 0] });
  for (let i = 0; i < 9; i++) ridge.push({ m: mat4(XC, zwY(XC) - .0, hd + .12 - i * .37, 0, Math.PI / 2), c: tint(), t: .87 + i * .001, d: .02, off: [0, 1.5, 0] });
  flyMesh(cap, new THREE.MeshStandardMaterial({ color: mats.tile.color, roughness: .55, side: THREE.DoubleSide }), ridge, roof);

  // Kehlbleche, Ortgang, Rinnen, Fallrohre, Kamin, Dachfenster
  const tr = trim.roof;
  for (const s of [1, -1]) {
    const a = new THREE.Vector3(XC + s * (ZW + .26), ZSIDE + ROOF - .26 + .05, 0), b = new THREE.Vector3(XC, zwY(XC) + .05, 0); a.z = hd - (a.y - .05 - EAVE - ROOF); b.z = hd - (b.y - .05 - EAVE - ROOF);
    const mid = a.clone().lerp(b, .5), len = a.distanceTo(b), m = new THREE.Matrix4().lookAt(a, b, new THREE.Vector3(0, 1, .4)); m.setPosition(mid);
    tr.add(mats.zinc, new THREE.BoxGeometry(.3, .012, len), m);
    for (const z of [hd + .3]) tr.box(mats.white, .04, .2, (ZW + .32) / c45, XC + s * (ZW + .3) / 2, zwY(XC + (ZW + .3) / 2) - .07, z, 0, 0, 0);
    // Wangen des Zwerchgiebels
    const sh = new THREE.Shape([[0, 0], [0, ZSIDE - EAVE + .1], [-(ZSIDE - EAVE + .1), ZSIDE - EAVE + .1]].map(p => new THREE.Vector2(...p)));
    const g = new THREE.ExtrudeGeometry(sh, { depth: .1, bevelEnabled: false }).rotateY(-Math.PI / 2); tr.add(mats.brick, g, mat4(XC + s * ZW + (s < 0 ? .1 : 0), EAVE, hd));
  }
  // Ortgangbretter: an den schrägen Kanten ausgerichtet
  tr.parts.get(mats.white)?.splice(0);
  const verge = (x0, y0, z0, x1, y1, z1, w = .04, h = .2) => { const a = new THREE.Vector3(x0, y0, z0), b = new THREE.Vector3(x1, y1, z1), m = new THREE.Matrix4().lookAt(a, b, new THREE.Vector3(0, 1, 0)); m.setPosition(a.clone().lerp(b, .5)); tr.add(mats.white, new THREE.BoxGeometry(w, h, a.distanceTo(b)), m); };
  for (const s of [1, -1]) for (const side of [1, -1]) verge(s * (hw + .27), EAVE + ROOF - .5 - .04, side * (hd + .5), s * (hw + .27), roofY(0) - .04, 0);
  for (const s of [1, -1]) verge(XC + s * (ZW + .3), ZSIDE + ROOF - .3 - .04, hd + .3, XC, zwY(XC) - .04, hd + .3);
  const gutter = (x0, x1, y, z) => { const L = Math.abs(x1 - x0); tr.add(mats.zinc2 || (mats.zinc2 = Object.assign(mats.zinc.clone(), { side: THREE.DoubleSide })), new THREE.CylinderGeometry(.075, .075, L, 10, 1, true, -Math.PI / 2, Math.PI).rotateX(Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI / 2), mat4((x0 + x1) / 2, y, z)); };
  gutter(-hw - .25, XC - ZW - .3, EAVE + ROOF - .52, hd + .58); gutter(XC + ZW + .3, hw + .25, EAVE + ROOF - .52, hd + .58); gutter(-hw - .25, hw + .25, EAVE + ROOF - .52, -hd - .58);
  for (const x of [-hw + .12, hw - .12]) { trim.gf.cyl(mats.zinc, .045, .045, YS - .1, x, YS / 2, hd + .07, 10); trim.uf.cyl(mats.zinc, .045, .045, .3, x, YS + .05, hd + .07, 10); trim.uf.cyl(mats.zinc, .045, .045, .6, x, 3.57, hd + .3, 10, .95); }
  { const g = new THREE.BoxGeometry(.75, 2.4, .75), p = g.attributes.position, u = g.attributes.uv, n = g.attributes.normal; for (let i = 0; i < p.count; i++) u.setXY(i, Math.abs(n.getX(i)) > .5 ? p.getZ(i) : p.getX(i), p.getY(i)); tr.add(mats.brick, g, mat4(-1.9, roofY(-1.0) + .55, -1.0)); tr.box(mats.zinc, .95, .06, .95, -1.9, roofY(-1.0) + 1.78, -1.0); tr.box(mats.iron, .5, .22, .5, -1.9, roofY(-1.0) + 1.9, -1.0); tr.box(mats.zinc, .85, .05, .85, -1.9, roofY(-1.0) + 2.04, -1.0); }
  { const p = slope(-3.15, 3.82, 1, .08), m = mat4(...p, Math.PI / 4); tr.add(mats.iron, new THREE.BoxGeometry(1.2, .1, 1.62), m); tr.add(mats.glass, new THREE.BoxGeometry(1.0, .02, 1.42), mat4(...slope(-3.15, 3.82, 1, .14), Math.PI / 4)); }

  // ---------- Fenster, Läden, Tür ----------
  const units = [];
  const unit = (w, hole, i, opt = {}) => {
    const [a, b, c0, d] = hole, c = Math.max(c0, .3), g = new THREE.Group(), B = new Batch(), ww = b - a, hh = d - c, F = .07;
    g.applyMatrix4(wallM(w).multiply(mat4((a + b) / 2, (c + d) / 2, -.13)));
    const fr = opt.frame || mats.white, bar = (x, y, bw, bh, z = 0, bd = .07) => B.box(fr, bw, bh, bd, x, y, z);
    bar(0, hh / 2 - F / 2, ww, F); bar(0, -hh / 2 + F / 2, ww, F); bar(-ww / 2 + F / 2, 0, F, hh); bar(ww / 2 - F / 2, 0, F, hh);
    const n = opt.n || (ww > 1.7 ? 3 : 2);
    for (let k = 1; k < n; k++) bar(-ww / 2 + k * ww / n, 0, .09, hh);
    if (!opt.plain) for (let k = 0; k < n; k++) bar(-ww / 2 + (k + .5) * ww / n, hh * .2, ww / n, .032, .012, .05);
    B.add(mats.glass, new THREE.PlaneGeometry(ww - .08, hh - .08));
    if (opt.shut) for (const s of [-1, 1]) { const sw = Math.min(.62, ww / 2 * .9), x = s * (ww / 2 + sw / 2 + .02), z = .16; B.box(mats.green, sw, hh + .04, .035, x, 0, z); for (const y of [-.25, .25]) B.box(mats.green, sw - .14, hh * .42, .05, x, y * hh, z); for (const y of [-.36, .36]) B.box(mats.iron, sw * .8, .035, .06, x, y * hh, z + .002); }
    if (opt.rail) { for (let k = 0; k <= 12; k++) B.cyl(mats.iron, .011, .011, .95, -ww / 2 - .06 + k * (ww + .12) / 12, -hh / 2 + .5, .22, 6); for (const y of [.03, .97]) B.box(mats.iron, ww + .16, .035, .035, 0, -hh / 2 + y, .22); }
    B.build(g); (d < SPLIT ? gf : uf).add(g);
    units.push({ g, n: new THREE.Vector3(Math.sin(w.ry), 0, Math.cos(w.ry)), p: g.position.clone(), t: lerp(T.win[0], T.win[1] - .03, i / 14) });
  };
  const wf = WALLS.front, wb = WALLS.back, wr = WALLS.right, wl = WALLS.left;
  [[wf, 0, { shut: 1, n: 3 }], [wl, 0, { shut: 1 }], [wl, 1, { shut: 1 }], [wf, 2, { shut: 1 }], [wr, 0, { shut: 1 }], [wb, 0, { n: 3, plain: 1 }], [wb, 1, {}], [wf, 3, { rail: 1, n: 2 }], [wl, 2, {}], [wl, 3, {}], [wr, 1, {}], [wr, 2, {}], [wl, 4, { n: 1 }], [wr, 3, { n: 1 }]].forEach(([w, i, o], k) => unit(w, w.holes[i], k, o));

  const door = new THREE.Group(), leaf = new THREE.Group(), DB = new Batch(), LB = new Batch(); door.position.set(0, 0, hd - .13); gf.add(door);
  for (const [x, w] of [[.685, .07], [1.79, .07], [2.315, .07]]) DB.box(mats.white, w, 2.3, .1, x, 1.45, 0);
  DB.box(mats.white, 1.7, .07, .1, 1.5, 2.565, 0); DB.box(mats.green, .46, .8, .05, 2.05, .7, 0); DB.box(mats.white, .5, .05, .08, 2.05, 1.12, 0); DB.add(mats.glass, new THREE.PlaneGeometry(.46, 1.4), mat4(2.05, 1.84, 0)); DB.box(mats.stone, 1.7, .05, .34, 1.5, .275, .05);
  DB.build(door);
  leaf.position.set(.72, .3, 0); door.add(leaf);
  LB.box(mats.green, 1.03, .92, .055, .52, .46, 0); for (const x of [.09, .95]) LB.box(mats.green, .17, 1.3, .055, x, 1.57, 0); LB.box(mats.green, 1.03, .14, .055, .52, 2.16, 0); LB.box(mats.green, .7, .04, .05, .52, 1.56, 0); LB.box(mats.green, .04, 1.2, .05, .52, 1.52, 0);
  for (const x of [.3, .74]) for (const s of [1, -1]) LB.box(mats.green, .32, .62, .02, x, .46, s * .032);
  LB.add(mats.glass, new THREE.PlaneGeometry(.7, 1.2), mat4(.52, 1.52, 0)); for (const s of [1, -1]) { LB.cyl(mats.brass, .014, .014, .5, .95, 1.1, s * .07, 10); LB.box(mats.brass, .03, .03, .06, .95, 1.3, s * .05); LB.box(mats.brass, .03, .03, .06, .95, .9, s * .05); }
  LB.box(mats.brass, .26, .035, .01, .52, .84, .035);
  LB.build(leaf);
  // Vordach, Stufen, Leuchte, Hausnummer
  const porch = new Batch();
  porch.box(mats.zinc, 2.3, .05, 1.15, 1.5, 2.93, hd + .55, .06); porch.box(mats.white, 2.22, .12, 1.05, 1.5, 2.84, hd + .53, .06);
  for (const x of [.5, 2.5]) { porch.box(mats.green, .07, .07, 1.0, x, 2.74, hd + .5); porch.box(mats.green, .07, .75, .07, x, 2.4, hd + .05); porch.box(mats.green, .06, .06, 1.0, x, 2.42, hd + .38, -.8); }
  porch.box(mats.stone, 2.1, .14, 1.2, 1.5, .07 + .11, hd + .55); porch.box(mats.stone, 2.5, .11, 1.6, 1.5, .055, hd + .75);
  porch.box(mats.iron, .12, .26, .1, 2.75, 1.95, hd + .06); porch.box(mats.lamp, .09, .17, .09, 2.75, 1.95, hd + .1);
  const porchG = new THREE.Group(); porch.build(porchG); gf.add(porchG);

  const trimG = {}; for (const [k, g] of [['gf', gf], ['uf', uf], ['roof', roof]]) { trimG[k] = new THREE.Group(); trim[k].build(trimG[k]); g.add(trimG[k]); }

  // ---------- Gerüst + Kran (nur während des Baus) ----------
  const poles = [], pl = (m, t, out) => poles.push({ m, t, d: .04, out, off: [0, 2.2, 0] });
  const scaf = (L, M, lv) => {
    for (let s = -.4; s <= L + .5; s += 2.15) for (const z of [.55, 1.35]) pl(M.clone().multiply(mat4(s, lv * 1.0, z, 0, 0, 0, .05, lv * 2, .05)), .2 + s * .004, .85);
    for (let k = 1; k < lv + 1; k++) { const y = k * 1.95 - .1; if (y > lv * 2) continue; pl(M.clone().multiply(mat4(L / 2, y, .95, 0, 0, 0, L + .9, .045, .72)), .22 + k * .045, .845); pl(M.clone().multiply(mat4(L / 2, y + 1, 1.35, 0, 0, 0, L + .9, .045, .045)), .23 + k * .045, .84); pl(M.clone().multiply(mat4(L / 2, y + .5, 1.35, 0, 0, 0, L + .9, .045, .045)), .23 + k * .045, .84); }
  };
  scaf(W, wallM(wf), 2.2); scaf(D, wallM(wl), 3.4); scaf(D, wallM(wr), 3.4);
  flyMesh(new THREE.BoxGeometry(1, 1, 1), std(0xb9bcb8, { roughness: .5, metalness: .4 }), poles, site);

  const crane = new THREE.Group(), jib = new THREE.Group(), cb = new Batch(), jb = new Batch(), my = std(0xd9a514, { roughness: .5 });
  const truss = (B, L, w, f) => { for (const a of [-w / 2, w / 2]) for (const b of [-w / 2, w / 2]) f(L / 2, a, b, L, .07, 0); for (let s = 0; s < L; s += w) for (const e of [-w / 2, w / 2]) { f(s + w / 2, e, 0, w * 1.35, .035, 1); f(s + w / 2, 0, e, w * 1.35, .035, 2); } };
  truss(cb, 17, .9, (s, a, b, l, t, k) => cb.box(my, t, l, t, a, s, b, k === 1 ? Math.PI / 4 : 0, 0, k === 2 ? Math.PI / 4 : 0));
  cb.box(mats.concrete, 2.6, .5, 2.6, 0, .25, 0);
  truss(jb, 19, .7, (s, a, b, l, t, k) => jb.box(my, l, t, t, s, a, b, 0, k === 2 ? Math.PI / 4 : 0, k === 1 ? Math.PI / 4 : 0));
  jb.box(my, 5.5, .3, .7, -2.75, 0, 0); jb.box(mats.concrete, 1.5, 1.3, .9, -4.8, -.5, 0); jb.box(my, .3, 2.6, .3, 0, 1.4, 0);
  { const l1 = Math.hypot(13, 2.4), l2 = Math.hypot(4.8, 2.4); jb.box(mats.iron, l1, .04, .04, 6.5, 1.5, 0, 0, 0, -Math.atan2(2.4, 13)); jb.box(mats.iron, l2, .04, .04, -2.4, 1.5, 0, 0, 0, Math.atan2(2.4, 4.8)); }
  const hook = new THREE.Group(), hb = new Batch(); hb.box(mats.iron, .03, 6, .03, 0, -3, 0); hb.box(mats.timber, 2.4, .3, .5, 0, -6.2, 0); hb.build(hook); hook.position.set(11, 0, 0); jib.add(hook);
  cb.build(crane); jb.build(jib); jib.position.y = 17; crane.add(jib); crane.position.set(6.5, 0, -10.5); site.add(crane);

  // ---------- Zustand ----------
  const state = { lift: 0, door: 0 };
  const update = ({ b, lift, door: dr, lamp }) => {
    U.build.value = b;
    site.visible = b < .999 || true;
    lines.forEach((g, i) => { g.scale.x = Math.max(.001, smooth(ramp(i * .0028, .012 + i * .0028, b))); });
    chalk.opacity = 1 - ramp(.06, .09, b); arc.visible = b > .03 && b < .09; lines.forEach(g => { g.visible = b < .09 && b > .001; });
    slab.scale.y = Math.max(.001, smooth(ramp(...T.slab, b))); slab.visible = b > T.slab[0];
    const g1 = b > T.gf[1] + .005, u1 = b > T.uf[1] + .005, fine = b > .8;
    raw.gf.brick.visible = !g1 && b > T.gf[0] - .02; raw.uf.brick.visible = !u1 && b > T.uf[0] - .02;
    done.gf.forEach(m => { m.visible = g1; }); done.uf.forEach(m => { m.visible = u1; });
    raw.gf.block.visible = raw.uf.block.visible = raw.part.visible = !fine; inner.gf.forEach(m => { m.visible = fine; }); inner.uf.forEach(m => { m.visible = fine; });
    floor.visible = floor2.visible = fine; screed.visible = b > T.slab[1];
    const dk = smooth(ramp(...T.deck, b)); deck.visible = dk > 0; deck.position.y = 3.125 + (1 - dk) * 5;
    for (const u of units) { const k = smooth(ramp(u.t, u.t + .03, b)); u.g.visible = k > 0; u.g.position.copy(u.p).addScaledVector(u.n, (1 - k) * 1.6); }
    const dk2 = smooth(ramp(...T.door, b)); door.visible = dk2 > 0; door.position.z = hd - .13 + (1 - dk2) * 1.8; leaf.rotation.y = dr * 1.75;
    const tk = smooth(ramp(...T.trim, b)); for (const k in trimG) { trimG[k].visible = tk > .02; trimG[k].position.y = (1 - tk) * (k === 'roof' ? 1.2 : 0); } porchG.visible = tk > .3; porchG.position.z = (1 - smooth(ramp(.3, 1, tk))) * 1.5;
    crane.visible = b > .09 && b < .93; crane.scale.setScalar(Math.max(.001, smooth(ramp(.09, .16, b)) * (1 - smooth(ramp(.87, .92, b))))); jib.rotation.y = 2.0 + Math.sin(b * 34) * .55; hook.position.x = 11 + Math.sin(b * 50) * 3;
    uf.position.y = lift * 3.4; roof.position.y = lift * 7.2;
    mats.lamp.emissiveIntensity = lamp * 5;
    state.lift = lift; state.door = dr;
  };
  return { group: house, gf, uf, roof, site, update, state, tileMesh };
}
