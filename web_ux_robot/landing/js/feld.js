// Räum-Rover: die Szene „Field – demining“ der UX | Control Interface im Bild der Landingpage. js/feld/ sind ihre unveränderten Module.
// Sie hat ihr eigenes Licht und ihre eigene Nachbearbeitung, teilt sich aber die Grafik mit der Bühne: Nur eine von beiden wird gezeichnet, beide nur während der Welle.
// Kamera, Drehen und Zoomen führt weiter die Regie: 1 m auf der Bühne sind anker.s Meter im Feld. So steht der Rover dort, wo sonst der Arm steht.
import * as THREE from 'three';
import { loadField } from './feld/field.js';
import { Sky, LIGHTS } from './feld/sky.js';
import { Terrain } from './feld/terrain.js';
import { Water } from './feld/water.js';
import { Post } from './feld/post.js';
import { Nature } from './feld/nature.js';
import { Fx } from './feld/fx.js';
import { Rover } from './feld/rover.js';
import { Targets } from './feld/targets.js';
import { Live } from './feld/live.js';
import { overlayUniforms } from './feld/overlay_glsl.js';
import { Sieb } from './sieb.js';
import { farbe } from './buehne.js';
import { RAUSCH } from './stoffe.js';
import { anteil, klemm, misch, feder, holeJson, nochmal, winkelnah, RUHIG } from './hilfe.js';
const V = THREE.Vector3, Z = new V(0, 0, 1);
LIGHTS.evening.exposure = 0.875; // ein Viertel heller als in der UX | Control Interface (User 2026-12-28); sky.js bleibt unverändert
const STUFEN = {
  hoch: { samples: 4, ao: true, shadow: 4096, reflect: 0.34, grass: 1, step: 1 },
  mittel: { samples: 4, ao: true, shadow: 2048, reflect: 0.25, grass: 0.5, step: 1 },
  klein: { samples: 0, ao: false, shadow: 1024, reflect: 0, grass: 0.2, step: 2 }
};
/** schreibt das fertige Bild in ein eigenes Ziel statt auf den Bildschirm */
class Bildkette extends Post {
  pass(m, ziel, leeren) { super.pass(m, ziel ?? this.ziel, leeren); }
}
/** Anzeige im Feld (Messbild, Ringe, Weg, Kapseln) aus der Aufnahme statt aus ROS */
class Anzeige extends Live {
  setState(d) {
    this.state = d;
    this.rings();
  }
  karte(m) {
    if (!this.scan) {
      const data = new Uint8Array(m.w * m.h * 2), tex = new THREE.DataTexture(data, m.w, m.h, THREE.RGFormat), u = this.s.overlay;
      tex.minFilter = tex.magFilter = THREE.LinearFilter;
      this.scan = { data, tex, goal: data.slice(), busy: 0 };
      u.tScan.value = tex;
      u.uScan.value.set(m.x0, m.y0, 1 / (m.w * 0.1), 1 / (m.h * 0.1));
    }
    const g = this.scan.goal, b = m.b;
    for (let i = 0; i < b.length; i++) {
      g[2 * i] = b[i] ? b[i] - 1 : 0;
      g[2 * i + 1] = b[i] ? 255 : 0;
    }
    this.scan.busy = 1;
  }
}
const entpacke = async (d) => new Uint8Array(await new Response(new Blob([Uint8Array.from(atob(d), (c) => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
const LED = (s) => (['await', 'armed'].includes(s.phase) ? 'warn' : s.busy ? 'work' : 'idle');

export class Feld {
  constructor(A) {
    Object.assign(this, { A, hidden: [], time: 0, t: 0, tempo: 1, deckt: 0, hell: null, gezeigt: {} });
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.12, 1500);
    this.camera.matrixAutoUpdate = false;
    this.overlay = overlayUniforms();
    this.rig = { watch() {} }; // Kamerafahrt der UX | Control Interface: hier führt die Regie
    this.anker = { x: 0, y: 0, z: 0, yaw: 0, s: 3 };
    this.ziel = { ...this.anker };
    this.mi = new V();
    this.q = new THREE.Quaternion();
    this.bildziel = new THREE.WebGLRenderTarget(8, 8, { depthBuffer: false });
    this.blende = new THREE.ShaderMaterial({
      uniforms: { t: { value: this.bildziel.texture }, mitte: { value: new THREE.Vector2() }, form: { value: 1 }, r: { value: 0 }, innen: { value: 0 }, glut: { value: farbe('akzent') }, licht: { value: 1 } },
      vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `varying vec2 u; uniform sampler2D t; uniform vec2 mitte; uniform float form,r,innen,licht; uniform vec3 glut; ${RAUSCH}
        void main(){ vec2 p=(u-mitte)*vec2(form,1.); float d=length(p)+(rausch(vec3(p*9.,1.))-.5)*.1+(rausch(vec3(p*34.,2.))-.5)*.03;
          float a=smoothstep(r,r-.004,d)*(innen>0.?smoothstep(innen,innen+.004,d):1.); if(a<=0.) discard;
          float g=max(smoothstep(.03+r*.05,0.,r-d),innen>0.?smoothstep(.03+innen*.05,0.,d-innen):0.);
          gl_FragColor=vec4(texture2D(t,u).rgb*licht+glut*g*g*1.4,a); }`,
      transparent: true, depthTest: false, depthWrite: false, toneMapped: false
    });
    this.flaeche = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.blende);
    this.flaeche.frustumCulled = false;
    this.fs = new THREE.Scene().add(this.flaeche);
    this.fk = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  async lade() {
    const { A } = this, R = this.renderer = A.B.R, base = A.basis + 'feld', S = this.scene;
    this.tier = STUFEN[A.handy ? 'klein' : A.B.guete > 2 ? 'hoch' : 'mittel'];
    const [band, field] = await Promise.all([holeJson(base + '/einsatz.json'), nochmal(() => loadField(base))]);
    this.field = field;
    this.spur = {};
    for (const [t, k, v] of band.ereignisse) (this.spur[k] ||= []).push({ t, v });
    for (const e of this.spur.karte) e.v.b = await entpacke(e.v.d);
    this.band = band;
    this.sky = new Sky({ renderer: R, scene: S, base });
    this.terrain = new Terrain({ renderer: R, field, overlay: this.overlay, base });
    this.hell = A.hell > 0.5;
    const [jetzt, spaeter] = this.hell ? ['day', 'evening'] : ['evening', 'day'];
    await Promise.all([nochmal(() => this.sky.set(jetzt)), nochmal(() => this.sky.load(spaeter)), nochmal(() => this.terrain.load({ step: this.tier.step }))]);
    S.add(this.terrain.group);
    this.water = new Water({ renderer: R, field, sky: this.sky, noise: this.terrain.uniforms.tNoise.value, overlay: this.overlay });
    S.add(this.water.mesh);
    const tu = this.terrain.uniforms, wu = this.water.uniforms, U = this.shared = {
      tHeight: wu.tHeight, tNoise: tu.tNoise, uFieldSize: wu.uFieldSize, uWater: tu.uWater, uMoist: tu.uMoist, tTrack: tu.tTrack, uTrack: tu.uTrack,
      uTime: this.overlay.uTime, uSunDirW: { value: new V() }, uSunColW: { value: new V() }
    };
    this.nature = new Nature({ field, base, uniforms: U, renderer: R, tier: this.tier });
    await nochmal(() => this.nature.load());
    this.sieb = new Sieb(this.nature.group);
    this.fx = new Fx({ uniforms: U, wind: this.nature.wind });
    this.rover = new Rover({ field, base, uniforms: U, terrain: this.terrain, water: this.water, fx: this.fx });
    await nochmal(() => this.rover.load());
    this.targets = new Targets({ field, uniforms: U });
    this.rover.setFlag(this.targets.flag('red'), () => this.targets.rolled());
    S.add(this.nature.group, this.fx.mesh, this.rover.group, this.targets.group);
    this.hidden.push(this.nature.grass, this.nature.pebbles, this.fx.mesh, this.targets.group);
    this.live = new Anzeige(this);
    const a = band.gebiet;
    this.overlay.uArea.value.set(a.x + a.w / 2, a.y + a.h / 2, a.w / 2, a.h / 2);
    this.post = new Bildkette(R);
    this.post.ziel = this.bildziel;
    this.post.useAo = this.tier.ao;
    const L = this.sky.sun.shadow;
    L.mapSize.set(this.tier.shadow, this.tier.shadow);
    Object.assign(L, { bias: -0.0006, normalBias: 0.03, radius: 2.2 });
    wu.uPlanar.value = this.tier.reflect > 0 ? 1 : 0;
    this.licht();
    this.springe(this.t);
    this.masse();
    /* Programme und Texturen vorab auf die Grafikkarte, sonst ruckelt das Kapitel davor */
    const z = R.getRenderTarget();
    R.setRenderTarget(this.post.main);
    const p = R.compileAsync(S, this.camera);
    R.setRenderTarget(z);
    await p;
    this.fertig = true;
    return this;
  }
  /** Grafikspeicher war weg: terrain.js gibt die Bodenbilder nach dem Hochladen frei → nur sie neu laden, das Gelände selbst steht noch; Himmelslicht und Reifenspuren neu rechnen */
  async nachVerlust() {
    if (!(await this.geladen.then(() => true, () => false))) return;
    const { terrain: t } = this, nix = () => {};
    await Terrain.prototype.load.call({ base: t.base, renderer: t.renderer, uniforms: t.uniforms, weights: nix, buildTrack: nix, buildCore: nix, buildHills: nix });
    await this.sky.set(this.hell ? 'day' : 'evening');
    this.licht();
    t.clearTracks();
  }
  /** Tag im hellen, Abend im dunklen Licht der Seite */
  licht() {
    const { look, dir } = this.sky, w = this.water.uniforms, amb = look.env * 0.9 + look.power * Math.max(0, dir.z) * 0.5, F = this.fx.uniforms;
    w.uSunCol.value.fromArray(look.sun).multiplyScalar(look.power * (look.scatter > 0.2 ? 1 : 0.25));
    w.uAmbient.value.set(amb, amb * 0.97, amb * 0.92);
    this.shared.uSunDirW.value.copy(dir);
    this.shared.uSunColW.value.fromArray(look.sun).multiplyScalar(look.power);
    F.uAmb.value.set(look.env * 0.62, look.env * 0.64, look.env * 0.70);
    F.uDustCol.value.fromArray(look.dust).multiplyScalar(0.62);
  }
  masse() {
    /* Freies Gelände kostet je Bildpunkt mehr als eine Halle: Obergrenze je Stufe der Bildrate (app.js, guete) */
    const N = this.A.B.nach, f = Math.min(1, Math.sqrt([1.2e6, 1.6e6, 2.4e6, 3.4e6][this.A.B.guete] / (N.w * N.h))), w = Math.round(N.w * f), h = Math.round(N.h * f);
    this.groesse(w, h);
  }
  /** Bild der Landschaft in w × h Bildpunkten; true = neu angelegt */
  groesse(w, h) {
    if (w === this.b && h === this.h) return false;
    Object.assign(this, { b: w, h });
    this.post.setSize(w, h, this.tier.samples);
    this.water.setSize(w * this.tier.reflect, h * this.tier.reflect);
    this.bildziel.setSize(w, h);
    return true;
  }
  /** Aufnahme an eine Stelle setzen (s): Rover ohne Nachlauf dorthin */
  springe(t) {
    this.t = klemm(t, 0, this.band?.dauer ?? 1e3);
    this.schnitt = true;
    if (!this.live) return;
    this.rover.pose.ready = false;
    this.stelle(0);
  }
  /** Bildrate-unabhängig weiterspielen; tempo = Zeitraffer, bis = dort anhalten */
  spiele(dt, tempo = 1, bis = Infinity) {
    const n = Math.min(this.t + dt * tempo, bis, this.band.dauer);
    this.tempo = dt > 0 ? (n - this.t) / dt : 0;
    this.t = n;
  }
  stelle(dt) {
    const { band, t, rover: { state: r }, live: L } = this, x = t / band.takt, i = Math.min(band.bilder.length - 2, Math.floor(x)), k = klemm(x - i), a = band.bilder[i], b = band.bilder[i + 1], m = (n) => misch(a[n], b[n], k) / 1000;
    r.x = m(0);
    r.y = m(1);
    r.yaw = misch(a[2] / 1000, winkelnah(b[2] / 1000, a[2] / 1000), k);
    r.v = m(3) * this.tempo;
    r.w = m(4) * this.tempo;
    r.arm = [5, 6, 7, 8, 9, 10].map(m);
    [r.grip, r.probe, r.fold, r.head] = [11, 12, 13, 14].map(m);
    const neu = {};
    for (const n in this.spur) {
      const E = this.spur[n];
      let j = this.gezeigt[n] ?? -1;
      if (j >= 0 && E[j].t > t) j = -1;
      while (j + 1 < E.length && E[j + 1].t <= t) j++;
      if (j < 0) j = 0; // vor dem ersten Eintrag gilt der erste
      if (j !== this.gezeigt[n]) {
        this.gezeigt[n] = j;
        neu[n] = E[j].v;
      }
    }
    if (neu.stand) {
      this.stand = neu.stand;
      Object.assign(r, { pods: neu.stand.pods, carry: neu.stand.carry, led: LED(neu.stand), beacon: neu.stand.phase !== 'await' && neu.stand.busy ? 1 : 0 });
      L.setState(neu.stand);
    }
    if (neu.funde) L.setDetections({ items: this.funde = neu.funde });
    if (neu.weg) L.setPlan({ path: neu.weg, lanes: band.bahnen });
    if (neu.karte) L.karte(neu.karte);
    if (neu.ziele || neu.kapseln) L.setTruth({ items: this.spur.ziele[this.gezeigt.ziele].v, placed: this.spur.kapseln[this.gezeigt.kapseln].v, flags: [] });
  }
  /** Anker weich nachführen; Winkel auf dem kürzeren Weg */
  fuehre(dt) {
    const a = this.anker, z = this.ziel;
    z.yaw = winkelnah(z.yaw, a.yaw);
    z.z = this.field.height(z.x, z.y);
    for (const n of ['x', 'y', 'z', 'yaw', 's'])
      if (this.schnitt || RUHIG || !dt || dt > 1) {
        a[n] = z[n];
        a[n + 'V'] = 0;
      } else feder(a, n, z[n], this.weich || 0.9, dt);
    this.schnitt = false;
  }
  /** Punkt im Feld → Punkt an der Bühne (für Schilder und Griffe) */
  zuBuehne(p, o = new V()) {
    const a = this.anker;
    return o.set(p.x - a.x, p.y - a.y, p.z - a.z).applyAxisAngle(Z, -a.yaw).divideScalar(a.s);
  }
  kamera() {
    const { anker: a, camera: C, A } = this, K = A.B.K, p = C.position.copy(K.position).multiplyScalar(a.s).applyAxisAngle(Z, a.yaw);
    p.x += a.x;
    p.y += a.y;
    p.z = Math.max(p.z + a.z, this.field.height(p.x, p.y) + 0.3);
    C.quaternion.copy(K.quaternion).premultiply(this.q.setFromAxisAngle(Z, a.yaw));
    C.matrix.compose(p, C.quaternion, C.scale);
    C.matrixWorldNeedsUpdate = true;
    C.updateMatrixWorld(true);
    const e = C.projectionMatrix.copy(K.projectionMatrix).elements, n = C.near, f = C.far;
    e[10] = -(f + n) / (f - n);
    e[14] = -2 * f * n / (f - n);
    C.projectionMatrixInverse.copy(C.projectionMatrix).invert();
    return a.s * this.weite();
  }
  weite() { return this.A.regie.blick ? this.A.B.K.position.distanceTo(this.A.regie.blick) : 2; }
  /** ein Schritt der Szene (vom Kapitel gerufen, nachdem es Zeit und Anker gesetzt hat) */
  schritt(dt) {
    const d = dt > 1 ? 0 : dt;
    this.dt = d;
    this.time += d;
    this.overlay.uTime.value = this.time;
    if (this.hell !== this.A.hell > 0.5) {
      this.hell = this.A.hell > 0.5;
      this.sky.set(this.hell ? 'day' : 'evening').then(() => this.licht());
    }
    this.stelle(d);
    this.fuehre(dt);
    this.rover.update(d);
    this.live.update(d);
    this.targets.update(d);
    this.terrain.flushTracks();
    this.water.update(d);
  }
  /** Wie weit ist die Welle? k = Kapitel; liefert true, wenn die Bühne ganz verdeckt ist */
  welle(k) {
    const { A } = this, R = A.regie, K = R.kap, n = K[k.i + 1], ein = (q) => { const x = R.g - q.s; return RUHIG ? (x >= -0.03 ? 1 : 0) : anteil(x, -0.24, 0.2); };
    const e = this.fertig ? ein(k) : 0, v = n ? ein(n) : 0, weit = (x) => (x <= 0 ? 0 : x >= 1 ? 9 : 0.01 + 2.6 * x * x);
    this.auf = e;
    this.e = v >= 1 ? 0 : e;
    this.blende.uniforms.r.value = weit(e);
    this.blende.uniforms.innen.value = weit(v);
    return (this.deckt = e >= 1 && v <= 0);
  }
  /** Landschaft aus Sicht von camera nach bildziel; Schatten im Umkreis weit (m) um mitte */
  rechne(mitte, weit) {
    const { renderer: R, camera: C, scene: S, post: P } = this;
    this.sky.followShadow(mitte, weit);
    this.nature.update(C);
    this.sieb?.siebe(C, this.sky.dir, mitte, weit, this.water.mesh.position.z);
    this.fx.update(this.dt || 0, C);
    R.shadowMap.needsUpdate = true;
    this.water.reflect(S, C, this.hidden);
    R.setRenderTarget(P.main);
    R.clear();
    R.render(S, C);
    P.render(C, this.sky, this.time);
  }
  zeichne() {
    if (!this.fertig || !(this.e > 0)) return;
    const { renderer: R, A } = this, abstand = (this.masse(), this.kamera()), a = this.anker;
    if (this.deckt) R.info.reset();
    this.rechne(this.mi.set(a.x, a.y, a.z), klemm(abstand * 1.7, 12, 34));
    const u = this.blende.uniforms, m = this.mi.set(0, 0, 0.12).project(A.B.K);
    u.mitte.value.set(m.x / 2 + 0.5, m.y / 2 + 0.5);
    u.form.value = this.b / this.h;
    R.setRenderTarget(null);
    const auto = R.autoClear;
    R.autoClear = false;
    R.render(this.fs, this.fk);
    R.autoClear = auto;
  }
}
