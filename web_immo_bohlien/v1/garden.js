// Umgebung: Grundstück, Gras, Hecken, Bäume, Kopfweiden, Nachbarhäuser, Halle, Bauplatz.
import * as THREE from 'three';
import { Batch, U, canvas, clamp, flyMesh, lerp, mat4, rng, texture } from './util.js';

const R = rng(5), rr = (a, b) => a + (b - a) * R();
const WIND = /* glsl */`uniform float uTime; uniform float uGarden; attribute vec3 aC; attribute float aG;\n`;

export function createGarden(mats, tex, q) {
  const g = new THREE.Group(), std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .95, ...o });

  // ---------- Boden: gemalte Karte 96 × 96 m um das Haus, dahinter Felder ----------
  const S = q.high ? 3072 : 1536, M = 96, k = S / M, c = canvas(S), x = c.getContext('2d'), P = (wx, wz) => [(wx + M / 2) * k, (wz + M / 2) * k];
  const rect = (x0, z0, x1, z1, col) => { x.fillStyle = col; const [a, b] = P(x0, z0); x.fillRect(a, b, (x1 - x0) * k, (z1 - z0) * k); };
  rect(-48, -48, 48, 48, '#66763a');
  for (let i = 0; i < 9000; i++) { const [a, b] = P(rr(-48, 48), rr(-48, 48)), r = rr(.15, 1.1) * k; x.fillStyle = ['rgba(88,112,48,.16)', 'rgba(122,134,68,.13)', 'rgba(70,92,42,.17)', 'rgba(150,146,88,.07)'][i % 4]; x.beginPath(); x.ellipse(a, b, r, r * rr(.4, 1), rr(0, 3), 0, 7); x.fill(); }
  rect(-48, 13.4, 48, 19.4, '#6b6b68'); rect(-48, 11.7, 48, 13.4, '#b3a99a'); rect(-48, 13.32, 48, 13.48, '#cfcac0'); rect(-48, 19.4, 48, 19.55, '#c4bfb5');           // Straße, Gehweg
  for (let z = 11.7; z < 13.4; z += .3) for (let a = -48; a < 48; a += .6) { x.fillStyle = `rgba(${90 + R() * 60 | 0},${80 + R() * 50 | 0},${68 + R() * 40 | 0},.22)`; const [u, v] = P(a + (Math.round(z / .3) % 2) * .3, z); x.fillRect(u + 1, v + 1, .6 * k - 2, .3 * k - 2); }
  for (let i = 0; i < 5000; i++) { const [a, b] = P(rr(-48, 48), rr(13.5, 19.3)); x.fillStyle = R() > .5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.07)'; x.fillRect(a, b, rr(1, 5), rr(1, 5)); }
  for (let a = -46; a < 48; a += 6) rect(a, 16.35, a + 2.6, 16.5, 'rgba(240,238,228,.75)');
  rect(6.6, -5.5, 10, 11.7, '#9b8f80'); rect(-5.4, -9, .4, -4.4, '#a99d8c');                                                                                      // Zufahrt, Terrasse
  for (const [x0, z0, x1, z1] of [[6.6, -5.5, 10, 11.7], [-5.4, -9, .4, -4.4]]) for (let z = z0; z < z1 - .01; z += .4) for (let a = x0; a < x1 - .01; a += .4) { x.fillStyle = `rgba(${R() > .5 ? '255,250,240' : '40,30,20'},${R() * .14})`; const [u, v] = P(a, z); x.fillRect(u + 1, v + 1, .4 * k - 2, .4 * k - 2); }
  rect(16.5, -12, 34, 11.7, '#8f8c86'); for (let a = 18; a < 33; a += 2.6) rect(a, 5.2, a + .09, 10, 'rgba(240,238,228,.8)');                                        // Hof der Halle
  rect(-29, -8, -15, 10.6, '#7d6f4a'); for (let i = 0; i < 1500; i++) { const [a, b] = P(rr(-29, -15), rr(-8, 10.6)); x.fillStyle = ['rgba(96,110,56,.4)', 'rgba(142,122,84,.3)', 'rgba(104,88,58,.3)'][i % 3]; x.beginPath(); x.ellipse(a, b, rr(2, .5 * k), rr(2, .3 * k), rr(0, 3), 0, 7); x.fill(); }
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(M, M).rotateX(-Math.PI / 2), std(0xffffff, { map: texture(c), roughness: 1 })); ground.receiveShadow = true; g.add(ground);

  const fc = canvas(1024), f = fc.getContext('2d'); f.fillStyle = '#6d7d40'; f.fillRect(0, 0, 1024, 1024);
  const cols = ['#75853f', '#8a8a4a', '#b09c5a', '#5f7638', '#94955a', '#c2ac6a', '#687d3c', '#80704a'];
  for (let i = 0; i < 90; i++) { f.save(); f.translate(rr(0, 1024), rr(0, 1024)); f.rotate(rr(-.12, .12) + (R() > .6 ? 1.57 : 0)); const w = rr(60, 210), h = rr(30, 90); f.fillStyle = cols[i % 8]; f.fillRect(-w / 2, -h / 2, w, h); f.fillStyle = 'rgba(40,50,20,.10)'; for (let j = -h / 2; j < h / 2; j += 3) f.fillRect(-w / 2, j, w, 1); f.restore(); }
  const far = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), std(0xffffff, { map: texture(fc, { rx: 2, ry: 2 }), roughness: 1 })); far.position.y = -.06; g.add(far);
  // Straße läuft über die Karte hinaus
  for (const s of [1, -1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(250, 6).rotateX(-Math.PI / 2), std(0x565653)); m.position.set(s * 173, -.03, 16.4); g.add(m); }

  // Baugrund: heller Sand, verschwindet mit dem Garten
  const sc = canvas(512), sx = sc.getContext('2d'), gr = sx.createRadialGradient(256, 256, 120, 256, 256, 256); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.75, 'rgba(255,255,255,.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); sx.fillStyle = '#a58c66'; sx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) { sx.fillStyle = ['rgba(120,96,64,.25)', 'rgba(190,166,126,.25)', 'rgba(90,72,48,.14)'][i % 3]; sx.beginPath(); sx.ellipse(rr(0, 512), rr(0, 512), rr(1, 16), rr(1, 6), rr(0, 3), 0, 7); sx.fill(); } sx.globalCompositeOperation = 'destination-in'; sx.fillStyle = gr; sx.fillRect(0, 0, 512, 512);
  const soil = new THREE.Mesh(new THREE.CircleGeometry(12.6, 64).rotateX(-Math.PI / 2), std(0xffffff, { map: texture(sc), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 })); soil.position.set(0, .012, 0); soil.receiveShadow = true; g.add(soil);

  // Klinkerweg zur Tür
  const pg = new THREE.PlaneGeometry(1.7, 6.6).rotateX(-Math.PI / 2), pu = pg.attributes.uv, pp = pg.attributes.position; for (let i = 0; i < pu.count; i++) pu.setXY(i, pp.getZ(i) , pp.getX(i));
  const path = new THREE.Mesh(pg, std(0xcfc3b8, { map: tex.map, normalMap: tex.normalMap })); path.position.set(1.5, .03, 8.45); path.receiveShadow = true; g.add(path);

  // ---------- Laub: ein InstancedMesh für alle Kronen, Hecken und Stauden ----------
  const leaves = [], col = new THREE.Color(), trunk = new Batch(), bark = std(0x5c4a38), v = new THREE.Vector3();
  const leaf = (px, py, pz, cx, cy, cz, s, h, sa, l, grow = 0) => leaves.push({ m: mat4(px, py, pz, rr(-1.2, 1.2), rr(0, 6.3), rr(-1, 1), s, s, s), n: v.set(px - cx, (py - cy) * 1.05 + .25, pz - cz).normalize().toArray(), c: col.setHSL(h + rr(-.018, .018), sa, l * rr(.72, 1.25)).getHex(), g: grow });
  const crown = (cx, cy, cz, rx, ry, rz, n, s, h, sa, l, grow) => { for (let i = 0; i < n; i++) { const u = rr(-1, 1), a = rr(0, 6.283), r = Math.pow(R(), .28), q1 = Math.sqrt(1 - u * u); leaf(cx + Math.cos(a) * q1 * rx * r, cy + u * ry * r, cz + Math.sin(a) * q1 * rz * r, cx, cy, cz, s * rr(.7, 1.3), h, sa, l, grow); } };
  const D = q.leaf;
  const limb = (a, b, r0, r1) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), m = new THREE.Matrix4(), q1 = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); m.compose(A.clone().lerp(B, .5), q1, new THREE.Vector3(1, 1, 1)); trunk.add(bark, new THREE.CylinderGeometry(r1, r0, A.distanceTo(B), 7), m); };
  const tree = (tx, tz, H, W, n, h = .24, sa = .38, l = .26) => {
    limb([tx, -.1, tz], [tx + rr(-.2, .2), H * .42, tz + rr(-.2, .2)], .05 * H * .5, .03 * H * .5);
    const lobes = 7; for (let i = 0; i < lobes; i++) { const a = i / lobes * 6.283 + rr(-.3, .3), d = i ? W * rr(.4, .62) : 0, y = H * (i ? rr(.48, .74) : .8), bx = tx + Math.cos(a) * d, bz = tz + Math.sin(a) * d; limb([tx, H * .36, tz], [bx, y, bz], .012 * H, .006 * H); const r = W * rr(.42, .58); crown(bx, y, bz, r, r * .82, r, n * 2 * D / lobes | 0, .023 * H, h, sa, l); }
  };
  const birch = (tx, tz, H) => { trunk.cyl(std(0xd9d6cc), .05, .1, H * .9, tx, H * .45, tz, 8); for (let i = 0; i < 9; i++) { const a = rr(0, 6.3), y = H * rr(.35, .98), d = (1 - y / H) * 1.5 + .25; crown(tx + Math.cos(a) * d, y, tz + Math.sin(a) * d, .75, .85, .75, 240 * D | 0, .105, .2, .42, .33); } };
  const willow = (tx, tz) => { const h = rr(2, 2.6); trunk.cyl(bark, .34, .42, h, tx, h / 2, tz, 9); trunk.add(bark, new THREE.IcosahedronGeometry(.52, 1), mat4(tx, h + .1, tz)); for (let i = 0; i < 34; i++) { const a = rr(0, 6.283), e = rr(.5, 1.45), L = rr(1.7, 2.7), dx = Math.cos(a) * Math.cos(e) * L, dz = Math.sin(a) * Math.cos(e) * L, dy = Math.sin(e) * L; limb([tx + dx * .15, h + .2, tz + dz * .15], [tx + dx, h + .2 + dy, tz + dz], .028, .008); for (let j = 0; j < 9 * D; j++) { const k1 = rr(.35, 1.05); leaf(tx + dx * k1 + rr(-.1, .1), h + .2 + dy * k1 + rr(-.1, .1), tz + dz * k1 + rr(-.1, .1), tx, h + .8, tz, .16, .22, .3, .36); } } };   // Kopfweide
  const poplar = (tx, tz, H) => { limb([tx, 0, tz], [tx, H * .5, tz], .25, .12); crown(tx, H * .56, tz, H * .1, H * .46, H * .1, 240 * D | 0, .7, .25, .3, .2); };
  const hedge = (x0, z0, x1, z1, h, d = .7) => { const L = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(z1 - z0, x1 - x0), n = L * 430 * D | 0, ca = Math.cos(a), sa = Math.sin(a); for (let i = 0; i < n; i++) { const s = rr(0, L), f = R(); let o, y; if (f < .34) { o = rr(-d / 2, d / 2); y = h; } else { o = (f < .67 ? 1 : -1) * d / 2; y = rr(.05, h); } o += rr(-.04, .04); y += rr(-.05, .03); const px = x0 + ca * s - sa * o, pz = z0 + sa * s + ca * o; leaf(px, y, pz, x0 + ca * s, h * .45, z0 + sa * s, .075, .27, .34, .2, 1); } hedgeCore.push({ m: mat4((x0 + x1) / 2, h * .47, (z0 + z1) / 2, 0, -a, 0, L - .06, h * .9, d - .08), t: .95, d: .04, off: [0, -h, 0] }); };
  const hedgeCore = [];
  const ball = (bx, bz, r) => { crown(bx, r * .92, bz, r, r, r, 2100 * r * D | 0, .065, .27, .36, .2, 1); hedgeCore.push({ m: mat4(bx, r * .9, bz, 0, 0, 0, r * 1.3, r * 1.3, r * 1.3), t: .95, d: .04, off: [0, -r, 0] }); };
  hedge(-12, 11.2, .35, 11.2, .95); hedge(2.65, 11.2, 6.3, 11.2, .95); hedge(-12, 10.9, -12, -14, 1.5); hedge(11.6, 11.2, 11.6, -14, 1.5); hedge(-12, -14, 11.6, -14, 1.7);
  ball(.2, 5.6, .42); ball(2.95, 5.6, .42); ball(-5.1, 5.6, .5); ball(5.0, 5.5, .45); ball(-6.4, -2, .55); ball(-6.4, 3.4, .5);
  // Hortensien und Lavendel
  const bloomP = (bx, bz, r, h, s, l) => { crown(bx, r * .75, bz, r, r * .8, r, 220 * D | 0, .13, .26, .4, .22, 1); for (let i = 0; i < 15; i++) { const a = rr(0, 6.28), e = rr(.1, 1.4); crown(bx + Math.cos(a) * Math.cos(e) * r, r * .8 + Math.sin(e) * r * .75, bz + Math.sin(a) * Math.cos(e) * r, .12, .1, .12, 26, .06, h, s, l, 1); } };
  [[-3.9, 5.35, .55, .6, .4, .62], [-2.9, 5.3, .5, .9, .35, .68], [-1.9, 5.4, .55, .62, .42, .6], [3.9, 5.3, .45, .92, .3, .72]].forEach(a => bloomP(...a));
  for (const s of [-1, 1]) for (let z = 6.4; z < 10.7; z += .36) { const lx = 1.5 + s * 1.18; for (let i = 0; i < 34 * D; i++) { const a = rr(0, 6.28), t = rr(.15, 1), r = .26 * t; leaf(lx + Math.cos(a) * r, .1 + t * .42, z + Math.sin(a) * r, lx, .1, z, t > .62 ? .05 : .06, t > .62 ? .74 : .3, t > .62 ? .34 : .16, t > .62 ? .5 : .36, 1); } }
  tree(-6.5, -13, 9.0, 3.2, 2400, .23, .4, .27); tree(4.5, -12, 11, 3.9, 2600, .25, .36, .24); tree(-3, -17, 12, 4.4, 2400, .22, .4, .26); birch(10.9, -8.5, 8.2); birch(9.4, -10.4, 6.8); 
  tree(14, -8.6, 9, 3.1, 1700, .24, .36, .25); tree(-41, -13, 9, 3.4, 1300, .23, .38, .26); tree(37, 9.8, 8.4, 3, 1300, .22, .38, .27);  tree(28, 23.5, 10, 3.6, 1500, .23, .4, .26);
  for (let i = 0; i < 9; i++) willow(-52 + i * 7.5 + rr(-1, 1), -26 + rr(-1, 1)); for (let i = 0; i < 3; i++) willow(-42 + i * 6.5, 25.5 + rr(-.6, .6));
  for (let i = 0; i < 26; i++) poplar(-150 + i * 11 + rr(-2, 2), -112 + rr(-3, 3), rr(17, 23)); for (let i = 0; i < 12; i++) poplar(-140 + rr(-3, 3), -90 + i * 11, rr(15, 21)); for (let i = 0; i < 12; i++) poplar(150 + rr(-3, 3), -90 + i * 12, rr(15, 21));
  trunk.build(g);
  flyMesh(new THREE.BoxGeometry(1, 1, 1), std(0x26351a), hedgeCore, g);

  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute([0, -.6, 0, .42, .05, .1, 0, .75, 0, -.42, .05, .1], 3)); lg.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); lg.setIndex([0, 1, 2, 0, 2, 3]);
  const lm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, envMapIntensity: .75, side: THREE.DoubleSide });
  const sway = sh => {
    sh.uniforms.uTime = U.time; sh.uniforms.uGarden = U.garden;
    sh.vertexShader = WIND + sh.vertexShader
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n vec3 wn = normalize(aC + .35 * (mat3(instanceMatrix) * objectNormal) / length(instanceMatrix[0].xyz));')
      .replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal = normalMatrix * wn;')
      .replace('#include <project_vertex>', /* glsl */`
        vec4 wp = instanceMatrix * vec4(transformed * mix(1., smoothstep(0., .6, uGarden), aG), 1.);
        wp.y *= mix(1., uGarden, aG);
        float wa = sin(uTime * 1.3 + wp.x * .35 + wp.z * .27) * .5 + sin(uTime * 2.7 + wp.x * 1.3) * .22; wp.x += wa * .012 * wp.y; wp.z += wa * .007 * wp.y; wp.y += sin(uTime * 5. + wp.x * 9. + wp.z * 7.) * .008;
        vec4 mvPosition = modelViewMatrix * wp; gl_Position = projectionMatrix * mvPosition;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  lm.onBeforeCompile = sway;
  const ld = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  ld.onBeforeCompile = sh => { sh.uniforms.uGarden = U.garden; sh.vertexShader = 'uniform float uGarden; attribute float aG;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed *= mix(1., step(.5, uGarden), aG);'); };
  const near = leaves.filter(l => Math.hypot(l.m.elements[12], l.m.elements[14]) < 42), distant = leaves.filter(l => Math.hypot(l.m.elements[12], l.m.elements[14]) >= 42);
  for (const [list, cast] of [[near, true], [distant, false]]) {
    const mesh = new THREE.InstancedMesh(lg.clone(), lm, list.length), N = new Float32Array(list.length * 3), G = new Float32Array(list.length);
    list.forEach((l, i) => { mesh.setMatrixAt(i, l.m); mesh.setColorAt(i, col.setHex(l.c)); N.set(l.n, i * 3); G[i] = l.g; });
    mesh.geometry.setAttribute('aC', new THREE.InstancedBufferAttribute(N, 3)); mesh.geometry.setAttribute('aG', new THREE.InstancedBufferAttribute(G, 1));
    mesh.customDepthMaterial = ld; mesh.castShadow = cast; mesh.receiveShadow = cast; mesh.frustumCulled = false; g.add(mesh);
  }

  // ---------- Gras ----------
  const n = q.grass, bg = new THREE.BufferGeometry(), bp = [], bn = [];
  for (let i = 0; i < 5; i++) { const a = rr(0, 6.28), dx = Math.cos(a), dz = Math.sin(a), ox = rr(-.07, .07), oz = rr(-.07, .07), h = rr(.6, 1.1), w = .011; bp.push(ox - dx * w, 0, oz - dz * w, ox + dx * w, 0, oz + dz * w, ox + dz * .05, h, oz - dx * .05); for (let j = 0; j < 3; j++) bn.push(0, 1, 0); }
  bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); bg.setAttribute('normal', new THREE.Float32BufferAttribute(bn, 3));
  const gm = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  gm.onBeforeCompile = sh => {
    sh.uniforms.uTime = U.time; sh.uniforms.uGarden = U.garden;
    sh.vertexShader = 'uniform float uTime, uGarden;\n' + sh.vertexShader.replace('#include <begin_vertex>', /* glsl */`#include <begin_vertex>
      vec2 gp = instanceMatrix[3].xz; float gr = mix(clamp(uGarden * 1.6 - length(gp) * .045, 0., 1.), 1., smoothstep(11.8, 12.8, length(gp)));
      float gw = sin(uTime * 1.7 + gp.x * .6 + gp.y * .4) * .5 + sin(uTime * 3.1 + gp.x * 2.) * .2; transformed.x += gw * .18 * transformed.y * transformed.y; transformed *= gr;`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0., 1., 0.);').replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal = normalMatrix * vec3(0., 1., 0.);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  const hard = (a, b) => (Math.abs(a) < 5.75 && Math.abs(b) < 4.75) || (a > .55 && a < 2.45 && b > 4 && b < 11.8) || (a > 6.5 && a < 10.1 && b > -5.6 && b < 11.8) || (b > 11.6 && b < 19.7) || (a > -5.5 && a < .5 && b > -9.1 && b < -4) || a > 16.4;
  const grass = new THREE.InstancedMesh(bg, gm, n); let i = 0;
  while (i < n) { const nearH = R() < .68, a = nearH ? rr(-13, 12) : rr(-30, 16), b = nearH ? rr(-10, 11.6) : rr(-14, 27); if (hard(a, b)) continue; const wild = a < -15 && b < 10.6 && b > -8, h = wild ? rr(.14, .42) : b > 19 ? rr(.1, .24) : rr(.05, .1); grass.setMatrixAt(i, mat4(a, 0, b, 0, rr(0, 6.28), 0, 1.25, h, 1.25)); grass.setColorAt(i, col.setHSL(wild ? rr(.15, .2) : rr(.19, .235), rr(.34, .46), rr(.23, .36))); i++; }
  grass.receiveShadow = true; grass.frustumCulled = false; g.add(grass);

  // ---------- Garage, Zaun, Nachbarn, Halle ----------
  const B = new Batch(), lit = std(0x1c2327, { roughness: .12, emissive: 0xffa552, emissiveIntensity: 0 }), roofM = std(0x4a4745, { roughness: .7 }), red = std(0x7c4a38, { roughness: .8 }), wallM = [std(0xe6e0d3), std(0xffffff, { map: tex.map }), std(0xcfc5b2)];
  const uvBox = (w, h, d) => { const b = new THREE.BoxGeometry(w, h, d), p = b.attributes.position, u = b.attributes.uv, nn = b.attributes.normal; for (let j = 0; j < p.count; j++) u.setXY(j, Math.abs(nn.getX(j)) > .5 ? p.getZ(j) : p.getX(j), p.getY(j) + h / 2); return b; };
  B.add(wallM[1], uvBox(3.4, 2.6, 6.2), mat4(8.3, 1.3, -3.2)); B.box(mats.zinc, 3.7, .16, 6.5, 8.3, 2.66, -3.2); B.box(mats.green, 2.6, 2.15, .06, 8.3, 1.1, -.08); for (let j = 1; j < 5; j++) B.box(mats.iron, 2.6, .02, .07, 8.3, j * .43, -.078);
  const home = (hx, hz, w, d, h, ry, wm, rm) => {
    const M = mat4(hx, 0, hz, 0, ry), at = (geo, mat, m) => B.add(mat, geo, M.clone().multiply(m)), rh = d / 2 * .95;
    at(uvBox(w, h, d), wm, mat4(0, h / 2, 0)); const s = new THREE.Shape([[-d / 2, 0], [d / 2, 0], [0, rh]].map(p => new THREE.Vector2(...p))); at(new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }), wm, mat4(-w / 2, h, 0, 0, Math.PI / 2));
    const L = Math.hypot(d / 2, rh) + .5, an = Math.atan2(rh, d / 2); for (const q1 of [1, -1]) at(new THREE.BoxGeometry(w + .5, .16, L), rm, mat4(0, h + rh / 2 - .08, q1 * (d / 4 + .12), q1 * an)); at(uvBox(.6, 1.4, .6), wallM[1], mat4(w * .2, h + rh * .95, -.6));
    for (const q1 of [1, -1]) for (let e = 0; e < Math.floor(w / 2.6); e++) { const px = -w / 2 + 1.5 + e * (w - 3) / Math.max(1, Math.floor(w / 2.6) - 1); at(new THREE.BoxGeometry(1.25, 1.35, .06), mats.white, mat4(px, 1.6, q1 * (d / 2 + .01))); at(new THREE.BoxGeometry(1.08, 1.18, .07), lit, mat4(px, 1.6, q1 * (d / 2 + .02))); if (h > 4) { at(new THREE.BoxGeometry(1.15, 1.25, .06), mats.white, mat4(px, 4.2, q1 * (d / 2 + .01))); at(new THREE.BoxGeometry(.98, 1.08, .07), lit, mat4(px, 4.2, q1 * (d / 2 + .02))); } }
    for (const q1 of [1, -1]) for (const e of [-1.5, 1.5]) { at(new THREE.BoxGeometry(.06, 1.25, 1.05), mats.white, mat4(q1 * (w / 2 + .01), h + .3, e)); at(new THREE.BoxGeometry(.07, 1.08, .88), lit, mat4(q1 * (w / 2 + .02), h + .3, e)); }
  };
  [[-41, 1, 10, 9, 3.6, .06, 0, 0], [-56, -1, 11, 9, 5.2, -.05, 1, 1], [-73, 2, 10, 9, 3.4, .03, 2, 0], [46, 1.5, 11, 9, 3.6, -.04, 1, 0], [62, -1, 10, 9.4, 5.2, .04, 0, 1], [79, 1, 11, 9, 3.4, 0, 1, 0], [-16, -34, 10, 9, 3.6, .3, 1, 1], [2, -40, 11, 9, 5.2, -.1, 0, 0], [22, -37, 10, 9, 3.4, .15, 1, 0], [42, -33, 10, 9, 3.6, -.25, 2, 1], [-36, -42, 10, 9, 3.6, .1, 1, 0]].forEach(([a, b, w, d, h, ry, wm, rm]) => home(a, b, w, d, h, ry, wallM[wm], rm ? red : roofM));
  // Dorfkirche am Horizont
  B.add(wallM[1], uvBox(6, 24, 6), mat4(-104, 12, -118)); B.add(roofM, new THREE.ConeGeometry(4.6, 17, 4), mat4(-104, 32.5, -118, 0, Math.PI / 4)); B.add(wallM[1], uvBox(20, 11, 11), mat4(-91, 5.5, -118)); { const s = new THREE.Shape([[-6, 0], [6, 0], [0, 7]].map(p => new THREE.Vector2(...p))); B.add(roofM, new THREE.ExtrudeGeometry(s, { depth: 20, bevelEnabled: false }), mat4(-101, 11, -118, 0, Math.PI / 2)); }
  // Gewerbehalle
  const hallM = std(0xc9cdcc, { roughness: .45, metalness: .35 }), hx = 25.5, hz = -5; B.box(hallM, 15, 5.6, 11, hx, 2.8, hz); B.box(mats.iron, 15.3, .5, 11.3, hx, 5.75, hz);
  for (let j = 0; j < 38; j++) B.box(hallM, .1, 5.5, .08, hx - 7.4 + j * .4, 2.8, hz + 5.52); for (let j = 0; j < 27; j++) for (const s of [1, -1]) B.box(hallM, .08, 5.5, .1, hx + s * 7.52, 2.8, hz - 5.3 + j * .4);
  B.box(lit, 5.2, 4.2, .14, hx - 4.4, 2.2, hz + 5.56); for (let j = 0; j < 5; j++) B.box(mats.iron, .08, 4.3, .2, hx - 7 + j * 1.3, 2.2, hz + 5.6); B.box(mats.iron, 5.3, .08, .2, hx - 4.4, 2.6, hz + 5.6); B.box(mats.iron, 5.3, .1, .2, hx - 4.4, 4.35, hz + 5.6);
  for (const e of [1.2, 5]) { B.box(mats.white, 3.1, 3.7, .16, hx + e, 1.85, hz + 5.56); for (let j = 0; j < 6; j++) B.box(mats.zinc, 3.0, .03, .18, hx + e, .35 + j * .6, hz + 5.57); B.box(lit, 2.6, .35, .18, hx + e, 2.45, hz + 5.57); } B.box(mats.green, 6.4, .16, 1.5, hx - 4.4, 4.55, hz + 6.2);
  B.build(g);

  // Bauplatz: Pfosten und gespannte Schnur, Schild
  const plot = new THREE.Group(), pb = new Batch(), cord = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .6, emissive: 0x59b130, emissiveIntensity: 0 });
  const cs = [[-28.4, -7.4], [-15.6, -7.4], [-15.6, 10], [-28.4, 10]]; cs.forEach(([a, b], j) => { const [e, h] = cs[(j + 1) % 4], L = Math.hypot(e - a, h - b); pb.cyl(mats.timber, .05, .05, 1.2, a, .6, b, 8); pb.box(mats.white, .11, .12, .11, a, 1.18, b); for (const y of [.55, 1]) pb.box(cord, L, .035, .035, (a + e) / 2, y, (b + h) / 2, 0, -Math.atan2(h - b, e - a)); });
  pb.build(plot); g.add(plot);

  return { group: g, update({ garden, glow, hot }) { U.garden.value = garden; soil.material.opacity = clamp(1.4 - garden * 1.6); soil.visible = garden < .87; lit.emissiveIntensity = glow * 1.6; cord.emissiveIntensity = lerp(cord.emissiveIntensity, hot === 'plot' ? 2.2 : 0, .12); } };
}
