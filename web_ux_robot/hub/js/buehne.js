/* Eine WebGL-Fläche für alle 3D-Bereiche: Modelle, Licht und Schatten werden einmal geladen,
   jede Bühne zeichnet in ihr eigenes Bild und ruht, sobald sie nicht sichtbar ist oder sich nichts bewegt. */
import * as THREE from '../three/three.module.min.js';
import {Rig, ik, decode} from './rig.js';
import {backdrop, studioEnv, table, props, signs, wallHit, TOP} from './studio.js';
import {ghostRig, ghostBody, plumb, tone, tint} from './geist.js';
export {THREE, TOP, tint};

export const rad = Math.PI / 180,
  clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
  lerp = (a, b, t) => a + (b - a) * t;
export const ss = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const ruhig = matchMedia('(prefers-reduced-motion:reduce)');
export const GO = 0.0089,
  FOV = 26;
const A = u => new URL(u, import.meta.url).href,
  V3 = (x, y, z) => new THREE.Vector3(x, y, z);

/* ---------- gemeinsamer Bestand ---------- */
let kit = null,
  laden = null,
  gw = 0,
  gh = 0,
  nacht = null;
export const holen = () =>
  (laden ??= (async () => {
    const r = new THREE.WebGLRenderer({antialias: true, alpha: true, stencil: true, powerPreference: 'high-performance'});
    r.setPixelRatio(1);
    r.setClearColor(0, 0);
    r.toneMapping = THREE.NeutralToneMapping;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.shadowMap.autoUpdate = false;
    const load = new THREE.TextureLoader(),
      tx = u =>
        load.loadAsync(A(u)).then(t => {
          t.anisotropy = 8;
          return t;
        });
    const [buf, l1, l2, ink, aru] = await Promise.all([
      fetch(A('../set/lite6.bin')).then(x => x.arrayBuffer()),
      tx('../set/licht1.jpg'),
      tx('../set/licht2.jpg'),
      tx('../set/tisch.png'),
      tx('../set/aruco.png'),
    ]);
    const phy = o => new THREE.MeshPhysicalMaterial(o),
      flach = o =>
        new THREE.MeshBasicMaterial({transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, ...o});
    const M = {
      white: phy({color: '#eeeeec', roughness: 0.36, clearcoat: 0.6, clearcoatRoughness: 0.1}),
      metal: phy({color: '#80868b', roughness: 0.36, metalness: 0.22, clearcoat: 0.2, clearcoatRoughness: 0.3}),
      grey: phy({color: '#6d7277', roughness: 0.45, metalness: 0.3}),
      rubber: phy({color: '#15171a', roughness: 0.62}),
      table: phy({roughness: 0.5, clearcoat: 0.15, clearcoatRoughness: 0.4}),
      top: phy({roughness: 0.46, clearcoat: 0.2, clearcoatRoughness: 0.35, transparent: true, opacity: 0.9}),
      ink: flach({polygonOffsetFactor: -1}),
      mark: flach({polygonOffsetFactor: -2}),
    };
    const mir = {};
    for (const k of ['white', 'metal', 'grey', 'rubber']) {
      const m = (mir[k] = M[k].clone());
      m.stencilWrite = true;
      m.stencilRef = 1;
      m.stencilFunc = THREE.EqualStencilFunc;
      m.clearcoat = 0;
    }
    kit = {r, M, mir, parts: decode(buf), env: studioEnv(r), l1, l2, ink, aru};
    farben(true);
    return kit;
  })());

/* fertige Materialien und Formen für eigene Aufbauten einer Bühne */
export const werk = () => kit;

/* ---------- Licht und Farben je Theme ---------- */
const lin = c => new THREE.Color().setStyle(c, THREE.LinearSRGBColorSpace);
const WAND = {hell: [lin('#e9f2f5'), lin('#86a9bb')], dunkel: [lin('#2c4a59'), lin('#0d161c')]};
const istNacht = () => (document.documentElement.dataset.theme === 'dark' ? 1 : 0);
function farben(neu) {
  const n = istNacht();
  if (n === nacht && !neu) return;
  nacht = n;
  if (!kit) return;
  const {M, r} = kit,
    t = new THREE.Color(n ? '#2c343a' : '#dfe3e4').lerp(new THREE.Color(n ? '#2c4a59' : '#e3f0f4'), 0.15),
    i = new THREE.Color(n ? '#aebbc4' : '#46525b');
  M.table.color.copy(t);
  M.top.color.copy(t);
  M.top.opacity = n ? 0.87 : 0.93;
  M.top.envMapIntensity = M.table.envMapIntensity = n ? 0.3 : 0.85;
  M.top.roughness = n ? 0.62 : 0.5;
  M.top.clearcoat = n ? 0.05 : 0.15;
  M.ink.color.copy(i);
  M.ink.opacity = n ? 0.7 : 0.8;
  M.mark.color.copy(i);
  M.mark.opacity = n ? 0.36 : 0.55;
  tone(n);
  r.toneMappingExposure = 1.01;
  for (const b of buehnen) b.licht();
}
new MutationObserver(() => farben()).observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme']});

/* ---------- Bahn: Stützpunkte → gleichmäßige Fahrt mit weich verschliffenen Ecken ---------- */
export const PK = ['th', 'r', 'z', 'phi', 'g'];
const DT = 1 / 60;
export class Bahn {
  constructor() {
    this.k = [];
    this.e = [];
    this.fest = [];
  }
  p(t, v) {
    this.k.push([t, PK.map(k => v[k])]);
    this.T = t;
    return this;
  }
  bei(t, f) {
    this.e.push([t, f]);
    return this;
  }
  exakt(t, v) {
    this.fest.push([t, PK.map(k => v[k])]);
    return this;
  } // beim Greifen und Loslassen exakt am Platz
  backen(s = 0.14) {
    const n = (this.n = Math.ceil(this.T / DT) + 2),
      K = this.k,
      m = 5,
      roh = new Float32Array(n * m),
      o = (this.o = new Float32Array(n * m));
    for (let i = 0, j = 0; i < n; i++) {
      const t = i * DT;
      while (j < K.length - 2 && t > K[j + 1][0]) j++;
      const a = K[j],
        b = K[Math.min(j + 1, K.length - 1)],
        f = b[0] > a[0] ? clamp((t - a[0]) / (b[0] - a[0])) : 1;
      for (let q = 0; q < m; q++) roh[i * m + q] = lerp(a[1][q], b[1][q], f);
    }
    for (let q = 0; q < m; q++) {
      const sg = q === 4 ? 0.045 : s,
        R = Math.ceil((sg * 3) / DT),
        w = [];
      let S = 0;
      for (let i = -R; i <= R; i++) {
        const v = Math.exp(-0.5 * ((i * DT) / sg) ** 2);
        w.push(v);
        S += v;
      }
      for (let i = 0; i < n; i++) {
        let a = 0;
        for (let k = -R; k <= R; k++) a += roh[clamp(i + k, 0, n - 1) * m + q] * w[k + R];
        o[i * m + q] = a / S;
      }
    }
    for (const [t, v] of this.fest)
      for (let i = Math.max(0, Math.floor((t - 0.25) / DT)); i <= Math.min(n - 1, (t + 0.25) / DT); i++) {
        const w = 1 - ss(0.06, 0.24, Math.abs(i * DT - t));
        for (let q = 0; q < 4; q++) o[i * m + q] = lerp(o[i * m + q], v[q], w);
      }
    // Start genau an der jetzigen Haltung
    const d = K[0][1].map((v, q) => v - o[q]);
    for (let i = 0; i < Math.min(n, 30); i++) {
      const w = 1 - ss(0, 29, i);
      for (let q = 0; q < m; q++) o[i * m + q] += d[q] * w;
    }
    return this;
  }
  lies(t, P) {
    const x = clamp(t / DT, 0, this.n - 1.001),
      i = Math.floor(x),
      f = x - i;
    for (let q = 0; q < 5; q++) P[q] = lerp(this.o[i * 5 + q], this.o[i * 5 + 5 + q], f);
    return P;
  }
}

/* ---------- Arm: eine Haltung (Drehung, Abstand, Höhe, Greiferdrehung, Backen) und drei Arten, sie zu ändern ---------- */
export const HEIM = {th: -118 * rad, r: 0.27, z: 0.235, phi: -118 * rad + 0.6, g: 0.0062};
export const GRENZE = {r0: 0.175, r1: 0.385, z0: 0.018, z1: 0.42, t0: -176 * rad, t1: -4 * rad};
export class Arm {
  constructor(rig) {
    this.rig = rig;
    this.P = Float32Array.from(PK.map(k => HEIM[k]));
    this.q = [];
    this.b = null;
    this.takt = 1;
    this.taktZ = 1;
    this.v = [0, 0, 0, 0];
    this.vi = [0, 0, 0, 0];
    this.ziel = null;
    this.zv = [0, 0, 0, 0];
    this.gz = null;
    this.tempo = 1;
    this.last = null;
    this.neu = true;
    this.tcp = V3();
    this.setze();
  }
  setze() {
    const P = this.P;
    this.rig.set(ik(P[0], P[1], P[2], P[3], 0, this.q), P[4]);
    this.tcp.set(Math.cos(P[0]) * P[1], P[2], -Math.sin(P[0]) * P[1]);
  }
  get lage() {
    return Object.fromEntries(PK.map((k, i) => [k, this.P[i]]));
  }
  sprung(v) {
    PK.forEach((k, i) => {
      if (v[k] != null) this.P[i] = v[k];
    });
    this.setze();
    this.neu = true;
  }
  fahr(bahn, tempo = 1) {
    this.frei();
    this.b = bahn;
    this.bt = 0;
    this.be = 0;
    this.bs = tempo;
    this.takt = 0;
    this.taktZ = 1;
    if (ruhig.matches) this.bs = 40;
    return new Promise(ok => {
      this.fertig = ok;
    });
  }
  frei() {
    this.ziel = null;
    this.gz = null;
    if (this.b) {
      const f = this.fertig;
      this.b = null;
      f?.(false);
    }
  }
  halt() {
    this.taktZ = 0;
    this.v.fill(0);
    this.gehalten = true;
  }
  weiter() {
    this.taktZ = 1;
    this.gehalten = false;
  }
  get faehrt() {
    return !!this.b && this.taktZ > 0;
  }
  greifer(zu, o) {
    this.gz = zu ? (o ? o.userData.g : 0.0016) : GO;
  }
  step(dt) {
    let an = this.neu;
    this.neu = false;
    const P = this.P;
    if (this.b) {
      this.takt += (this.taktZ - this.takt) * (1 - Math.exp(-dt * (this.taktZ ? 9 : 26)));
      if (this.takt > 0.002) {
        an = true;
        this.bt += dt * this.takt * this.bs;
        const E = this.b.e;
        while (this.be < E.length && this.bt >= E[this.be][0]) E[this.be++][1]();
        if (this.b) {
          this.b.lies(this.bt, P);
          if (this.bt >= this.b.T) {
            const f = this.fertig;
            this.b = null;
            f?.(true);
          }
        }
      }
    } else {
      // Verfahren von Hand: Geschwindigkeit in Raumrichtungen, vor den Grenzen weich gebremst
      let mv = 0;
      const k = 1 - Math.exp(-dt * 11);
      for (let i = 0; i < 4; i++) {
        this.vi[i] += ((this.gehalten ? 0 : this.v[i]) - this.vi[i]) * (this.gehalten ? 1 - Math.exp(-dt * 30) : k);
        if (Math.abs(this.vi[i]) < 1e-5) this.vi[i] = 0;
        mv += Math.abs(this.vi[i]);
      }
      if (this.ziel && !this.gehalten) {
        const Z = this.ziel,
          w = Z.w || 9;
        let d = 0;
        const s = i => {
          const e = Math.exp(-w * dt),
            a = P[i] - Z.p[i],
            c = this.zv[i] + w * a;
          P[i] = Z.p[i] + (a + c * dt) * e;
          this.zv[i] = (this.zv[i] - w * c * dt) * e;
          d += Math.abs(a);
        };
        for (let i = 0; i < 4; i++) s(i);
        if (d > 2e-4) an = true;
      } else if (mv) {
        this.schieb(this.vi[0] * dt, this.vi[1] * dt, this.vi[2] * dt, this.vi[3] * dt);
        an = true;
      }
      if (this.gz != null) {
        const d = this.gz - P[4];
        if (Math.abs(d) < 2e-5) {
          P[4] = this.gz;
          this.gz = null;
        } else {
          P[4] += clamp(d, -0.045 * dt, 0.045 * dt);
          an = true;
        }
      }
    }
    if (an) this.setze();
    return an;
  }
  /* kleiner Schritt in Raumrichtungen (x rechts, y hoch, z nach vorn); meldet, was gebremst hat */
  schieb(dx, dy, dz, dw = 0) {
    const P = this.P,
      G = GRENZE;
    let x = Math.cos(P[0]) * P[1] + dx,
      z = -Math.sin(P[0]) * P[1] + dz;
    const boden = Math.max(G.z0, this.boden?.() ?? 0);
    this.gebremst = '';
    if (dy < 0) {
      const f = clamp((P[2] - boden) / 0.045);
      if (f < 0.98) this.gebremst = 'boden';
      dy *= Math.max(f, P[2] - boden > 0.0004 ? 0.06 : 0);
    }
    P[2] = clamp(P[2] + dy, Math.min(P[2], boden), G.z1);
    let r = Math.hypot(x, z),
      th = Math.atan2(-z, x);
    if (th > 90 * rad) th -= 2 * Math.PI;
    if (r > G.r1 || r < G.r0) this.gebremst ||= 'reichweite';
    r = clamp(r, G.r0, G.r1);
    th = clamp(th, G.t0, G.t1);
    P[0] = th;
    P[1] = r;
    P[3] += dw;
  }
}

/* ---------- Bühne ---------- */
const buehnen = new Set();
const io = new IntersectionObserver(
  l => {
    for (const e of l) {
      const b = e.target._b;
      if (b) {
        b.vis = e.isIntersecting;
        if (b.vis) {
          b.dirty = true;
          los();
        }
      }
    }
  },
  {rootMargin: '80px'},
);
const ro = new ResizeObserver(l => {
  for (const e of l) e.target._b?.mass();
});
/* Fenster auf einen Bildschirm mit anderer Pixeldichte gezogen: alles neu vermessen */
const dichte = () =>
  matchMedia(`(resolution:${devicePixelRatio}dppx)`).addEventListener(
    'change',
    () => {
      for (const b of buehnen) if (b.ok) b.mass();
      dispatchEvent(new Event('dichte'));
      dichte();
    },
    {once: true},
  );
dichte();
let laeuft = false,
  alt = 0;
export const los = () => {
  if (!laeuft && !document.hidden) {
    laeuft = true;
    alt = performance.now();
    requestAnimationFrame(takt);
  }
};
document.addEventListener('visibilitychange', los);
function takt(now) {
  const dt = Math.max(0, Math.min(0.05, (now - alt) / 1000));
  alt = now;
  let an = false;
  for (const b of buehnen)
    if (b.vis) {
      an = true;
      b.frame(dt);
    }
  if (an && !document.hidden) requestAnimationFrame(takt);
  else laeuft = false;
}
const feder = (x, v, to, w, dt) => {
  const e = Math.exp(-w * dt),
    d = x - to,
    c = v + w * d;
  return [to + (d + c * dt) * e, (v - w * c * dt) * e];
};
const CK = ['tx', 'ty', 'tz', 'W', 'H', 'az', 'el', 'sx', 'sy'];
export class Buehne {
  constructor(host, o = {}) {
    this.host = host;
    this.o = o;
    host._b = this;
    this.c = document.createElement('canvas');
    this.c.className = 'c3d';
    this.c.setAttribute('aria-hidden', 'true');
    host.prepend(this.c);
    this.x2 = this.c.getContext('2d');
    this.vis = false;
    this.dirty = true;
    this.t = 0;
    this.m = {x: 0, y: 0, sx: 0, sy: 0, vx: 0, vy: 0, da: 0};
    this.K = {tx: 0, ty: 0.2, tz: 0, W: 1.6, H: 0.9, az: -10, el: 12, sx: 0.5, sy: 0.52, ...o.kam};
    this.kz = {...this.K};
    this.kv = Object.fromEntries(CK.map(k => [k, 0]));
    this.kw = 3.2;
    this.bereit = holen()
      .then(k => this.bau(k))
      .catch(e => {
        host.classList.add('ohne3d');
        reportError(e);
      });
    buehnen.add(this);
    io.observe(host);
    ro.observe(host);
    this.pm = e => {
      const b = host.getBoundingClientRect();
      this.m.x = clamp(((e.clientX - b.left) / b.width) * 2 - 1, -1, 1);
      this.m.y = clamp(((e.clientY - b.top) / b.height) * 2 - 1, -1, 1);
      this.m.da = 1;
      los();
    };
    this.pl = () => {
      this.m.x = this.m.y = this.m.da = 0;
    };
    host.addEventListener('pointermove', this.pm, {passive: true});
    host.addEventListener('pointerleave', this.pl);
  }
  weg() {
    this.tot = true;
    buehnen.delete(this);
    io.unobserve(this.host);
    ro.unobserve(this.host);
    this.host.removeEventListener('pointermove', this.pm);
    this.host.removeEventListener('pointerleave', this.pl);
    this.host._b = null;
    this.c.remove();
    this.o.weg?.(this);
    this.S?.traverse(m => {
      if (m.isDirectionalLight) m.shadow?.map?.dispose?.();
    });
  }
  bau(k) {
    if (this.tot) return;
    const o = this.o,
      S = (this.S = new THREE.Scene());
    S.environment = k.env;
    this.cam = new THREE.PerspectiveCamera(FOV, 1, 0.08, 16);
    if (o.wand) {
      this.wand = backdrop([k.l1, k.l2]);
      this.U = this.wand.userData.u;
      S.add(this.wand);
    }
    const W0 = (this.W0 = new THREE.Group());
    W0.rotation.x = -Math.PI / 2;
    S.add(W0);
    if (o.arm !== false) {
      const rig = new Rig(k.parts, k.M);
      W0.add(rig.root);
      this.arm = new Arm(rig);
    }
    if (o.ghost !== false) {
      const g = (this.gr = ghostRig(k.parts));
      W0.add(g.rig.root);
      this.ghost = new Arm(g.rig);
      this.ga = 0;
      this.gaZ = 0;
    }
    if (o.tisch !== false) {
      const tb = (this.tisch = table(null, k.ink, k.aru, k.M));
      if (o.blanko)
        tb.children.slice(3).forEach(c => {
          c.visible = false;
        });
      S.add(tb);
    }
    if (o.spiegel !== false && o.tisch !== false) {
      const mi = (this.mi = new THREE.Group()),
        W1 = new THREE.Group();
      mi.scale.y = -1;
      W1.rotation.x = -Math.PI / 2;
      mi.add(W1);
      S.add(mi);
      this.r1 = new Rig(k.parts, k.mir);
      W1.add(this.r1.root);
    }
    this.koerper = [];
    if (o.koerper !== false) {
      const p = props();
      S.add(p);
      this.koerper = p.userData.bodies;
      this.koerper.forEach((b, i) => {
        b.userData.name = ['Zylinder', 'Würfel', 'Quader'][i];
        b.userData.gb = ghostBody(b);
        S.add(b.userData.gb.group);
        b.userData.y0 = b.rotation.y;
        b.userData.heim = b.position.clone();
        if (this.mi) {
          const s = (b.userData.sp = new THREE.Mesh(
            b.geometry,
            Object.assign(b.material.clone(), {
              stencilWrite: true,
              stencilRef: 1,
              stencilFunc: THREE.EqualStencilFunc,
              stencilZPass: THREE.KeepStencilOp,
              clearcoat: 0,
            }),
          ));
          s.matrixAutoUpdate = false;
          this.mi.add(s);
        }
      });
    }
    this.mi?.traverse(m => {
      if (m.isMesh) {
        m.castShadow = m.receiveShadow = false;
        m.renderOrder = -5;
      }
    });
    if (o.lot) {
      this.lot = plumb();
      this.la0 = 0;
      this.laZ = 0;
      S.add(this.lot.group);
    }
    this.zg = signs();
    this.Z = this.zg.userData;
    this.Z.ptr.visible = o.arm !== false && o.tisch !== false;
    S.add(this.zg);
    const key = (this.key = new THREE.DirectionalLight('#fffaf3', 2.6));
    key.position.set(-0.95, 1.6, 1.45);
    key.target.position.set(0.02, 0.1, 0);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, {left: -0.72, right: 0.72, top: 0.72, bottom: -0.72, near: 0.9, far: 3.4});
    key.shadow.camera.updateProjectionMatrix();
    key.shadow.bias = -0.0012;
    key.shadow.normalBias = 0.0016;
    this.rim = new THREE.DirectionalLight('#dbe9ff', 1.4);
    this.rim.position.set(1.4, 0.9, -1.6);
    this.hemi = new THREE.HemisphereLight('#fff', '#888', 0.35);
    S.add(key, key.target, this.rim, this.hemi);
    this.ray = new THREE.Raycaster();
    this.licht();
    this.ok = true;
    this.mass();
    if (this.arm) this.arm.boden = () => this.stuetze(this.arm.tcp.x, this.arm.tcp.z, this.last).boden;
    o.start?.(this);
    los();
    this.host.classList.add('hat3d');
  }
  licht() {
    if (!this.S) return;
    const n = nacht,
      [a, b] = n ? WAND.dunkel : WAND.hell;
    this.key.intensity = n ? 1.35 : 1.75;
    this.rim.intensity = n ? 2.2 : 0.9;
    this.S.environmentIntensity = n ? 0.36 : 0.6;
    this.hemi.color.copy(a).convertSRGBToLinear();
    this.hemi.groundColor.copy(b).convertSRGBToLinear();
    this.hemi.intensity = n ? 0.9 : 0.55;
    this.Z.col.value.copy(tint.uE.value);
    this.Z.mP.color.copy(tint.uE.value).convertSRGBToLinear();
    const U = this.U;
    if (U) {
      for (const [x, y] of [
        ['uLit', 'uShade'],
        ['uLitB', 'uShadeB'],
      ]) {
        U[x].value.copy(a);
        U[y].value.copy(b);
      }
      U.uGlow.value.copy(a).lerp(new THREE.Color(1, 1, 1), n ? 0.38 : 0.75);
      U.uGlowB.value.copy(U.uGlow.value);
      U.uW1.value.set(0, 1, 0);
      U.uW2.value.set(0, 0, 0);
      U.uW1B.value.copy(U.uW1.value);
      U.uW2B.value.copy(U.uW2.value);
      U.uFr.value = 9;
      U.uDark.value = n;
      U.uGA.value = n ? 0.62 : 0.8;
      U.uL.value.set(n ? 0.7 : -1.5, n ? 0.6 : 1.1, n ? 1.5 : 2.1, n ? 0.95 : 1.5);
      U.uG.value.set(0.39, 0.42, 2.3);
    }
    this.dirty = true;
    los();
  }
  mass() {
    const w = this.host.clientWidth,
      h = this.host.clientHeight;
    if (!w || !h) return;
    this.host.classList.remove('eng');
    this.flaeche(w, h, 0);
    this.o.mass?.(this);
    los();
  }
  /* Bildfläche: Breite, Höhe und Abstand vom oberen Rand der Bühne in px */
  flaeche(w, h, oy) {
    this.w = w;
    this.h = h;
    this.oy = oy;
    this.c.style.top = oy + 'px';
    this.c.style.height = h + 'px';
    const cap = this.o.cap || 5e6,
      d = Math.min(devicePixelRatio || 1, 2, Math.max(0.8, Math.sqrt(cap / (w * h))));
    this.c.width = Math.round(w * d);
    this.c.height = Math.round(h * d);
    this.U?.uRes.value.set(this.c.width, this.c.height);
    this.dirty = true;
  }
  /* schmal: setzt den Inhalt (halbe Breite b, oben o, unten u in m um den Blickpunkt) in das freie Feld [oben, unten] der Bühne in px; gerechnet wird nur dieses Feld plus Auslauf */
  feld(z, [y0, y1], {b, o, u}, w, sofort) {
    const f = Math.max(120, y1 - y0),
      m = Math.min((this.w - 16) / (2 * b), f / (o + u)),
      oy = Math.round(Math.max(0, y0 - 150)),
      h = Math.round(Math.min(this.host.clientHeight, y0 + f + 120) - oy);
    this.host.classList.add('eng');
    if (oy !== this.oy || h !== this.h) this.flaeche(this.w, h, oy);
    this.kamera({...z, W: this.w / m, H: this.h / m, sx: 0.5, sy: (y0 - oy + (f - m * (o + u)) / 2 + m * o) / this.h}, w, sofort);
  }
  kamera(z, w = 3.2, sofort = false) {
    Object.assign(this.kz, z);
    this.kw = w;
    if (sofort || ruhig.matches) {
      Object.assign(this.K, this.kz);
      for (const k of CK) this.kv[k] = 0;
    }
    this.dirty = true;
    los();
  }
  blick(dt) {
    let an = false;
    for (const k of CK) {
      const d = Math.abs(this.K[k] - this.kz[k]) + Math.abs(this.kv[k]);
      if (d > 1e-5) {
        [this.K[k], this.kv[k]] = feder(this.K[k], this.kv[k], this.kz[k], this.kw, dt);
        if (d > 4e-4) an = true;
      }
    }
    const m = this.m,
      p = ruhig.matches ? 0 : (this.o.parallaxe ?? 1),
      sx = m.sx,
      sy = m.sy;
    [m.sx, m.vx] = feder(m.sx, m.vx, m.x * p, 4, dt);
    [m.sy, m.vy] = feder(m.sy, m.vy, m.y * p, 4, dt);
    if (Math.abs(sx - m.sx) + Math.abs(sy - m.sy) > 2e-4) an = true;
    const K = this.K,
      asp = this.w / this.h,
      az = (K.az + m.sx * 3.2) * rad,
      el = clamp(K.el + m.sy * 1.6, 0.5, 88) * rad,
      d = Math.max(K.H, K.W / asp) / (2 * Math.tan((FOV * rad) / 2)),
      c = this.cam;
    c.aspect = asp;
    c.position.set(K.tx + Math.sin(az) * Math.cos(el) * d, K.ty + Math.sin(el) * d, K.tz + Math.cos(az) * Math.cos(el) * d);
    c.lookAt(K.tx, K.ty, K.tz);
    c.updateProjectionMatrix();
    const e = c.projectionMatrix.elements;
    e[8] = -(2 * K.sx - 1);
    e[9] = -(1 - 2 * K.sy);
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    c.updateMatrixWorld();
    const px = (2 * Math.tan((FOV * rad) / 2)) / this.h;
    this.Z.u.uPx.value = px;
    for (const b of this.koerper) b.userData.gb.u.uPx.value = px;
    return an;
  }
  frame(dt) {
    if (!this.ok || !this.w) return;
    this.t += dt;
    let an = this.dirty;
    this.dirty = false;
    let mv = false;
    if (this.arm) mv = this.arm.step(dt) || mv;
    if (this.ghost) {
      const g = this.ghost.step(dt);
      an = an || (g && this.ga > 0.002);
      const a = this.ga;
      this.ga += (this.gaZ - this.ga) * (1 - Math.exp(-dt * 7));
      if (Math.abs(a - this.ga) > 1e-4) an = true;
      this.gr.rig.root.visible = this.ga > 0.004;
      this.gr.u.uA.value = this.ga;
    }
    mv = this.tragen(dt) || mv;
    if (this.r1 && (mv || an)) this.r1.set(this.arm.q, this.arm.P[4]);
    if (this.arm) this.Z.ptr.rotation.y = this.arm.P[0];
    if (this.lot) {
      const a = this.la0;
      this.la0 += (this.laZ - a) * (1 - Math.exp(-dt * 8));
      this.lot.u.uA.value = this.la0;
      this.lot.group.visible = this.la0 > 0.01;
      if (this.lot.group.visible) {
        const p = this.last
          ? V3(this.arm.tcp.x, Math.max(0.002, this.arm.tcp.y - this.last.userData.h), this.arm.tcp.z)
          : this.arm.tcp;
        this.lot.set(p, this.cam);
      }
      if (Math.abs(a - this.la0) > 1e-4) an = true;
    }
    const R = this.Z.ring;
    if (R.visible) {
      this.Z.rT.value += dt / 0.9;
      an = true;
      if (this.Z.rT.value >= 1) R.visible = false;
    }
    if (this.o.frame?.(this, dt)) an = true;
    if (this.blick(dt)) an = true;
    if (this.U && !ruhig.matches) {
      this.U.uT.value += dt;
      const M = this.U.uM.value;
      if (this.m.da) {
        const d = V3(this.m.sx, -this.m.sy, 0.5).unproject(this.cam).sub(this.cam.position).normalize(),
          h = wallHit(this.cam.position, d);
        if (h) {
          M.x += (h[0] - M.x) * 0.08;
          M.y += (h[1] - M.y) * 0.08;
        }
      }
      M.z += ((this.m.da ? 0.8 : 0) - M.z) * 0.05;
      an = true;
    }
    if (an || mv) this.zeichne(mv || this.erst !== false);
    this.erst = false;
  }
  zeichne(schatten) {
    const r = kit.r,
      W = this.c.width,
      H = this.c.height;
    if (gw < W || gh < H) {
      gw = Math.max(gw, W);
      gh = Math.max(gh, H);
      r.setSize(gw, gh, false);
    }
    r.setViewport(0, 0, W, H);
    r.setScissor(0, 0, W, H);
    r.setScissorTest(true);
    if (schatten) r.shadowMap.needsUpdate = true;
    r.render(this.S, this.cam);
    this.x2.clearRect(0, 0, W, H);
    this.x2.drawImage(r.domElement, 0, gh - H, W, H, 0, 0, W, H);
    this.o.nach?.(this);
  }
  /* ---------- Raum ↔ Bild ---------- */
  px(v) {
    const p = (this._p ??= V3()).copy(v).project(this.cam);
    return [((p.x + 1) / 2) * this.w, ((1 - p.y) / 2) * this.h + this.oy, p.z];
  }
  strahl(e) {
    const b = this.host.getBoundingClientRect();
    this.ray.setFromCamera(
      new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top - this.oy) / this.h) * 2),
      this.cam,
    );
    return this.ray.ray;
  }
  ebene(e, y = 0) {
    const s = this.strahl(e),
      t = (y - s.origin.y) / s.direction.y;
    return t > 0 ? s.at(t, V3()) : null;
  }
  greifbar(e, n = 46) {
    const b = this.host.getBoundingClientRect(),
      x = e.clientX - b.left,
      y = e.clientY - b.top;
    let g = null,
      m = n;
    for (const o of this.koerper) {
      if (!o.visible) continue;
      const p = this.px(V3(o.position.x, o.position.y + o.userData.h / 2, o.position.z)),
        d = Math.hypot(p[0] - x, p[1] - y);
      if (d < m) {
        m = d;
        g = o;
      }
    }
    return g;
  }
  /* ---------- Körper: tragen, fallen, stapeln ---------- */
  stuetze(x, z, ohne) {
    // was liegt unter der Stelle?
    let oben = 0,
      b = null,
      boden = 0;
    for (const o of this.koerper) {
      if (o === ohne || !o.visible || o.userData.fall) continue;
      const d = Math.hypot(o.position.x - x, o.position.z - z),
        t = o.position.y + o.userData.h;
      if (d < 0.026 && t > oben) {
        oben = t;
        b = o;
      }
      if (d < 0.05) boden = Math.max(boden, ohne ? t + 0.002 : d < 0.012 ? o.position.y + o.userData.h - 0.021 : t + 0.008);
    }
    return {oben, b, boden: ohne ? boden + (ohne.userData.h - 0.0195) : boden};
  }
  griff(o) {
    return o.position.y + o.userData.h - 0.0195;
  }
  tragen(dt) {
    let an = false;
    const L = this.last;
    if (L) {
      const A = this.arm,
        u = L.userData;
      L.position.set(A.tcp.x, A.tcp.y - (u.h - 0.0195), A.tcp.z);
      L.rotation.y = u.y0 + A.P[3] - u.ph;
      an = A.faehrt || true;
    }
    for (const o of this.koerper) {
      const f = o.userData.fall;
      if (f) {
        an = true;
        f.v += 9.81 * dt * 0.55;
        o.position.y -= f.v * dt;
        if (o.position.y <= f.y) {
          o.position.y = f.y;
          o.userData.fall = null;
          this.welle(o.position);
        }
      }
      const s = o.userData.sp;
      if (s && (an || this.erst !== false)) {
        o.updateWorldMatrix(true, false);
        s.matrix.copy(o.matrixWorld);
      }
    }
    return an;
  }
  nimm(o) {
    const u = o.userData;
    u.y0 = o.rotation.y;
    u.ph = this.arm.P[3];
    u.fall = null;
    this.last = o;
    this.welle(this.arm.tcp);
  }
  lass() {
    const o = this.last;
    if (!o) return;
    this.last = null;
    const s = this.stuetze(o.position.x, o.position.z, o);
    if (s.b) {
      o.position.x = lerp(o.position.x, s.b.position.x, 0.35);
      o.position.z = lerp(o.position.z, s.b.position.z, 0.35);
    }
    if (o.position.y > s.oben + 0.0008) o.userData.fall = {v: 0, y: s.oben};
    else {
      o.position.y = s.oben;
      this.welle(o.position);
    }
  }
  welle(p) {
    const Z = this.Z;
    Z.ring.position.set(p.x, 0.0009, p.z);
    Z.rT.value = 0;
    Z.ring.visible = !ruhig.matches;
  }
  /* von Hand: schließt der Greifer über einem Körper, hält er ihn */
  greifen() {
    const A = this.arm;
    if (this.last) {
      this.lass();
      A.greifer(false);
      return 'auf';
    }
    const o = this.koerper.find(
      b => Math.hypot(b.position.x - A.tcp.x, b.position.z - A.tcp.z) < 0.024 && Math.abs(A.tcp.y - this.griff(b)) < 0.016,
    );
    if (o) {
      o.position.x = A.tcp.x;
      o.position.z = A.tcp.z;
      A.greifer(true, o);
      this.nimm(o);
      return 'hält';
    }
    const zu = A.P[4] > 0.004;
    A.greifer(zu);
    return zu ? 'zu' : 'auf';
  }
  phi(o, th) {
    const w = th + 0.6,
      s = o.userData.sym,
      b = o.rotation.y;
    return s ? b + Math.round((w - b) / s) * s : w;
  }
  ort(x, z, y, phi, g) {
    let th = Math.atan2(-z, x);
    if (th > 90 * rad) th -= 2 * Math.PI;
    return {th, r: Math.hypot(x, z), z: y, phi, g};
  }
  /* freie Stelle: in Reichweite und mit Abstand zu den anderen Körpern; direkt über einem Körper = stapeln */
  platz(o, x, z) {
    let th = Math.atan2(-z, x);
    if (th > 90 * rad) th -= 2 * Math.PI;
    th = clamp(th, -170 * rad, -10 * rad);
    let r = clamp(Math.hypot(x, z), 0.19, 0.35);
    x = Math.cos(th) * r;
    z = -Math.sin(th) * r;
    for (const b of this.koerper)
      if (b !== o) {
        const d = Math.hypot(b.position.x - x, b.position.z - z);
        if (d < 0.034 && b.position.y < 0.01) return {x: b.position.x, z: b.position.z, y: b.userData.h, auf: b};
        if (d < 0.062) {
          const k = 0.062 / (d || 1);
          x = b.position.x + (x - b.position.x) * k;
          z = b.position.z + (z - b.position.z) * k;
        }
      }
    return {x, z, y: 0};
  }
  /* Greifen und Ablegen als Bahn ab der jetzigen Haltung; er = Ereignisse beim Greifen, Loslassen */
  planPP(von, o, Z, er = {}, heim = HEIM) {
    const u = o.userData,
      B = new Bahn(),
      x = o.position.x,
      z = o.position.z,
      g0 = this.griff(o),
      th0 = this.ort(x, z, 0).th,
      th1 = this.ort(Z.x, Z.z, 0).th,
      ph0 = this.phi(o, th0),
      ph1 = ph0 + (th1 - th0),
      g1 = Z.y + u.h - 0.0195,
      hoch = Math.max(0.15, g0 + 0.09, g1 + 0.09),
      weit = (a, b) => 0.44 + Math.abs(a - b) / 1.75;
    const a = (h, g) => this.ort(x, z, h, ph0, g),
      b = (h, g) => this.ort(Z.x, Z.z, h, ph1, g);
    let t = 0.22;
    const cur = {...von};
    B.p(0, cur).p(t, cur);
    if (cur.z < hoch - 0.02) B.p((t += 0.3 + (hoch - cur.z)), {...cur, z: hoch, g: GO});
    B.p((t += weit(cur.th, th0)), a(hoch, GO))
      .p((t += 0.5), a(g0, GO))
      .p((t += 0.1), a(g0, GO))
      .p((t += 0.13), a(g0, u.g))
      .exakt(t, a(g0, u.g));
    B.bei(t, () => er.nimm?.());
    const tN = t;
    B.p((t += 0.16), a(g0, u.g))
      .p((t += 0.48), a(hoch, u.g))
      .p((t += weit(th0, th1)), b(hoch, u.g))
      .p((t += 0.5), b(g1, u.g))
      .p((t += 0.1), b(g1, u.g))
      .exakt(t, b(g1, u.g))
      .p((t += 0.12), b(g1, GO));
    B.bei(t - 0.08, () => er.lass?.());
    const tL = t - 0.08;
    B.p((t += 0.14), b(g1, GO)).p((t += 0.46), b(hoch, GO));
    if (heim) B.p((t += Math.max(0.6, weit(th1, heim.th))), heim);
    B.p((t += 0.3), heim || b(hoch, GO));
    B.tN = tN;
    B.tL = tL;
    return B.backen();
  }
  /* der Arm hält schon etwas: vom jetzigen Ort aus ablegen und heimfahren */
  planAb(von, o, Z, er = {}, heim = HEIM) {
    const B = new Bahn(),
      u = o.userData,
      th1 = this.ort(Z.x, Z.z, 0).th,
      ph = von.phi + (th1 - von.th),
      g1 = Z.y + u.h - 0.0195,
      hoch = Math.max(0.12, von.z, g1 + 0.07),
      b = (h, g) => this.ort(Z.x, Z.z, h, ph, g);
    let t = 0.2;
    B.p(0, von)
      .p(t, von)
      .p((t += 0.45 + Math.abs(von.th - th1) / 1.8), b(hoch, u.g))
      .p((t += 0.5), b(g1, u.g))
      .p((t += 0.1), b(g1, u.g))
      .exakt(t, b(g1, u.g))
      .p((t += 0.12), b(g1, GO))
      .bei(t - 0.08, () => er.lass?.())
      .p((t += 0.12), b(g1, GO))
      .p((t += 0.45), b(hoch, GO))
      .p((t += 0.5 + Math.abs(th1 - heim.th) / 1.8), heim)
      .p((t += 0.3), heim);
    return B.backen();
  }
  /* einfache Fahrt zu einer Haltung über einen Zwischenpunkt */
  planZu(von, zu, hoch = 0) {
    const B = new Bahn(),
      d = Math.abs(von.th - zu.th),
      T = 0.55 + d / 1.5 + Math.abs(von.z - zu.z) * 1.6 + Math.abs(von.r - zu.r) * 2;
    B.p(0, von).p(0.2, von);
    if (hoch)
      B.p(0.2 + T * 0.5, {...Object.fromEntries(PK.map(k => [k, lerp(von[k], zu[k], 0.5)])), z: Math.max(von.z, zu.z) + hoch});
    B.p(0.2 + T, zu).p(0.5 + T, zu);
    return B.backen(0.17);
  }
  /* geplante Bahn als Linie im Raum */
  linie(B, a = 0.9, t0 = 0, t1 = B?.T) {
    const Z = this.Z;
    if (!B) {
      this.la = 0;
      Z.u.uA.value = 0;
      this.dirty = true;
      return;
    }
    const N = Z.N,
      P = [],
      v = [];
    for (let i = 0; i < N; i++) {
      B.lies(lerp(t0, t1, i / (N - 1)), P);
      v.push([Math.cos(P[0]) * P[1], P[2], -Math.sin(P[0]) * P[1]]);
    }
    for (let i = 0; i < N; i++) {
      const q = v[Math.max(0, i - 1)],
        w = v[Math.min(N - 1, i + 1)];
      for (const s of [0, 1]) {
        const k = i * 2 + s;
        Z.pos.setXYZ(k, ...v[i]);
        Z.dir.setXYZ(k, w[0] - q[0], w[1] - q[1], w[2] - q[2]);
      }
    }
    Z.pos.needsUpdate = Z.dir.needsUpdate = true;
    Z.u.uA.value = a;
    this.dirty = true;
    los();
  }
}
export const vek = V3;
