// Wahrnehmung: der Weg vom Kamerabild zum Griff, daneben das Bild der Kamera (die sieben Prüfungen: kette.js)
import * as THREE from 'three';
import { farbe, uni } from '../buehne.js';
import { Faden, kreis } from '../faden.js';
import { ladeModell } from '../modell.js';
import { machStoff } from '../stoffe.js';
import { bauU, walze } from '../teile.js';
import { fenster, ebene } from '../fenster.js';
import { RUHIG, klemm, anteil, misch, nach, rad, sanft, stufe, sprachlich } from '../hilfe.js';
import { V, hand, schein, schritte, NAMEN } from './helfer.js';
import { geist, anStrecke } from './grund.js';

export const mitAo = (g) => {
  g.setAttribute('ao', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(1), 1));
  return g;
};
export const netz = (geo, stoff, bau, o = {}) => {
  const m = new THREE.Mesh(mitAo(geo), machStoff(stoff, { ...o, bau }));
  m.castShadow = m.receiveShadow = true;
  return m;
};
/** Zeichen aus Leuchtlinien (Raster ±10), zeichnet sich mit k 0…1 selbst */
export class Zeichen {
  constructor(linien, o = {}) {
    const m = (o.mass || 0.05) / 20;
    this.g = new THREE.Group();
    this.L = linien.map((l) => {
      const f = new Faden(l.length, { farbe: o.farbe || farbe('akzent'), breite: o.breite || 2.6 });
      f.setze(l.map(([x, y]) => new V(x * m, 0, y * m)));
      this.g.add(f);
      return f;
    });
    this.k = -1;
  }
  bild(k, hell, kam) {
    this.g.visible = k > 0.01;
    if (!this.g.visible) return;
    for (const f of this.L) {
      f.U.uBis.value = f.laenge * k + 1e-4;
      f.U.uK.value = hell;
    }
    const p = this.g.position;
    this.g.rotation.z = Math.atan2(kam.y - p.y, kam.x - p.x) + Math.PI / 2;
  }
}

// ── Vom Kamerabild zum Griff ──
const ZED = { p: new V(0.473, 0, 0.368), neig: 57.5 * rad, bh: Math.tan(45 * rad), bv: Math.tan(30 * rad) };
/** Punktwolke aus einer echten Tiefenmessung der Szene: kleines Bild aus Sicht der ZED Mini, daraus Punkte im Raum */
class Wolke {
  constructor(A, nx = 232, ny = 134) {
    this.A = A;
    const K = this.K = new THREE.PerspectiveCamera(60, ZED.bh / ZED.bv, 0.08, 1.5);
    K.up.set(0, 0, 1);
    K.position.copy(ZED.p);
    K.lookAt(ZED.p.x - Math.cos(ZED.neig), 0, ZED.p.z - Math.sin(ZED.neig));
    K.updateMatrixWorld();
    this.rt = new THREE.WebGLRenderTarget(nx, ny, { type: THREE.HalfFloatType });
    this.rt.depthTexture = new THREE.DepthTexture(nx, ny, THREE.UnsignedIntType);
    const n = nx * ny, p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      p[i * 3] = (i % nx + 0.5) / nx;
      p[i * 3 + 1] = (Math.floor(i / nx) + 0.5) / ny;
      p[i * 3 + 2] = Math.random();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.U = {
      tF: { value: this.rt.texture },
      tT: { value: this.rt.depthTexture },
      uInv: { value: new THREE.Matrix4().multiplyMatrices(K.matrixWorld, K.projectionMatrixInverse) },
      uFront: { value: 0 },
      uK: { value: 1 },
      uPx: { value: 1 },
      uObj: { value: 0 },
      uF: { value: farbe('akzent') },
      uZeit: uni.uZeit,
      uHell: uni.uHell
    };
    this.m = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: this.U,
      vertexShader: `uniform sampler2D tF,tT; uniform mat4 uInv; uniform float uFront,uPx,uObj,uZeit,uHell; uniform vec3 uF; varying vec4 vC; void main(){ float z=textureLod(tT,position.xy,0.).r; vec4 w=uInv*vec4(position.xy*2.-1.,z*2.-1.,1.); w/=w.w; float r=length(w.xy),q=1.-position.y,d=uFront-q; float an=step(z,.9999)*step(r,.585)*step(0.,d); float ob=smoothstep(.004,.010,w.z); float ra=fract(position.z*57.3+floor(uZeit*9.+position.z*3.)*.618); w.xyz+=normalize(${`vec3(${ZED.p.x},0.,${ZED.p.z})`}-w.xyz)*(.0012+ra*.0016); vec3 c=textureLod(tF,position.xy,0.).rgb; float kante=exp(-d*26.); vec3 f=mix(mix(uF*.55,c*1.5+uF*.12,ob),uF*1.9,kante); vC=vec4(f,an*mix(mix(.55,.95,ob),.35*(1.-ob)*(1.-uObj)+.95*ob,uObj)*(.75+.25*ra)); vec4 m=viewMatrix*vec4(w.xyz,1.); vC.a*=smoothstep(.06,.24,-m.z); gl_Position=vC.a<.01?vec4(2.,2.,2.,1.):projectionMatrix*m; gl_PointSize=min(uPx*mix(.0026,.0031,ob)*(1.+kante*.9)/-m.z,uPx*.018); }`,
      fragmentShader: `varying vec4 vC; uniform float uK; void main(){ float d=length(gl_PointCoord-.5); float a=smoothstep(.5,.32,d)*vC.a*uK; if(a<.01) discard; gl_FragColor=vec4(vC.rgb,a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
    }));
    this.m.frustumCulled = false;
    this.m.renderOrder = 5;
    A.B.S.add(this.m);
  }
  bild(front, k, obj) {
    const { A, U } = this, B = A.B, R = B.R;
    this.m.visible = k > 0.01 && front > 0.001;
    if (!this.m.visible) return;
    U.uFront.value = front;
    U.uK.value = k;
    U.uObj.value = obj;
    U.uPx.value = B.h * A.dpr / 2 / Math.tan(B.K.fov * rad / 2);
    const weg = B.S.children.filter((o) => o.visible && !o.isLight && o !== B.dinge && o !== B.buehne);
    for (const o of weg) o.visible = false;
    const s = R.shadowMap.autoUpdate;
    R.shadowMap.autoUpdate = false;
    R.setRenderTarget(this.rt);
    R.clear();
    R.render(B.S, this.K);
    R.shadowMap.autoUpdate = s;
    for (const o of weg) o.visible = true;
    R.setRenderTarget(null);
  }
}
/** Maße der drei Teile (m) */
export const MASSE = { blau: [0.04, 0.04, 0.04], rot: [0.04, 0.08, 0.04], gruen: [0.045, 0.045, 0.05] };
/** Kasten um ein Teil: Ecken (erkannt) → Kollisionskörper (oben offen) */
export function kasten(x, y, z, f = 'twin') {
  const U = { uEck: { value: 1 }, uFuell: { value: 0 }, uB: { value: farbe(f) }, uM: { value: new V(x, y, z) } };
  const m = schein(
    new THREE.BoxGeometry(x, y, z),
    `vec2 w=fwidth(u),e=min(u,1.-u),d=e/max(w,1e-5); float lx=1.-smoothstep(1.1,2.3,d.x),ly=1.-smoothstep(1.1,2.3,d.y); float lang=max(lx,ly),eck=max(lx*smoothstep(.34,.28,e.y),ly*smoothstep(.34,.28,e.x)); if(uFuell>.5&&p.z>uM.z*.5-.010) discard; float str=smoothstep(.42,.5,abs(fract((p.z+p.x+p.y)*70.)-.5)); c=mix(uF,uB,uFuell); a=max(eck*uEck,lang*uFuell)*.95+uFuell*(.16+.10*str);`,
    { u: U, kopf: 'uniform float uEck,uFuell; uniform vec3 uB,uM;', ordnung: 6 }
  );
  m.userData.U = U;
  return m;
}
/** roter Greifpunkt oben auf dem Teil, wie im Digital Twin */
export const greifpunkt = () => new THREE.Mesh(
  new THREE.SphereGeometry(0.0052, 24, 16),
  new THREE.MeshStandardMaterial({ color: '#ff2a22', emissive: '#c4120c', emissiveIntensity: 0.55, roughness: 0.35 })
);
/** Tiefe als Farbe: nah gelb, fern dunkelblau */
const tiefe = new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  vertexShader: 'varying float d; void main(){ vec4 q=modelViewMatrix*vec4(position,1.); d=-q.z; gl_Position=projectionMatrix*q; }',
  fragmentShader: 'varying float d; void main(){ float k=clamp((d-.22)/.62,0.,1.); vec3 a=vec3(1.,.86,.22),b=vec3(.90,.22,.20),c=vec3(.36,.10,.52),e=vec3(.03,.05,.22); vec3 f=k<.33?mix(a,b,k/.33):k<.66?mix(b,c,(k-.33)/.33):mix(c,e,(k-.66)/.34); float s=smoothstep(.06,0.,abs(fract(k*14.)-.5)); gl_FragColor=vec4(pow(f,vec3(1.9))*(1.+.18*s),1.); }'
});
/** Tasse aus weißem Porzellan, steht auf z = 0 */
export const tassenform = (bau) => {
  const pr = [[0, 0.004], [0.030, 0.004], [0.0325, 0], [0.0365, 0.0025], [0.0385, 0.012], [0.0395, 0.05], [0.0395, 0.0925], [0.0385, 0.095], [0.0372, 0.0942], [0.0362, 0.090], [0.0360, 0.020], [0.031, 0.010], [0, 0.009]].map(([a, b]) => new THREE.Vector2(a, b)),
    henkel = new THREE.CatmullRomCurve3([[0.0375, 0, 0.076], [0.056, 0, 0.080], [0.067, 0, 0.060], [0.062, 0, 0.036], [0.038, 0, 0.024]].map((p) => new V(...p))),
    g = new THREE.Group(), m = netz(new THREE.LatheGeometry(pr, 96).rotateX(Math.PI / 2), 'weiss_glanz', bau);
  m.material.side = THREE.DoubleSide;
  g.add(m, netz(new THREE.TubeGeometry(henkel, 48, 0.0046, 16), 'weiss_glanz', bau));
  return g;
};
const ARTEN = [['farbe', 'Farbe', 'Colour'], ['tiefe', 'Tiefe', 'Depth'], ['erkannt', 'Erkannt', 'Detected']];
/** Die zwei Raspberry-Pi-Kameras am Greifer, Namen wie im UX | Control Interface: Fenster (Name, was es zeigt), Vorlesetext, Schild an der Kamera, Seite des Schilds */
const PI = [
  { titel: ['Live Stream 1', 'Live Stream 1'], zusatz: ['Nozzle', 'Nozzle'], name: ['Livebild der Raspberry-Pi-Kamera 1, schräg auf den Saugnapf', 'Live image of Raspberry Pi camera 1, angled at the suction cup'], schild: ['Raspberry-Pi-Kamera 1:<br> Blick auf die Nozzle', 'Raspberry Pi camera 1:<br> looks at the nozzle'], seite: 'l' },
  { titel: ['Live Stream 2', 'Live Stream 2'], zusatz: ['nach unten', 'Down'], name: ['Livebild der Raspberry-Pi-Kamera 2, vorn am Greifer, gerade nach unten', 'Live image of Raspberry Pi camera 2, at the front of the gripper, straight down'], schild: ['Raspberry-Pi-Kamera 2:<br> gerade nach unten', 'Raspberry Pi camera 2:<br> straight down'], seite: 'r' }
];
/** Drei Fenster neben der Szene (User 2026-12-28): dasselbe Geschehen aus Sicht der ZED Mini, als Farbbild, als Tiefenbild oder mit den erkannten Teilen (Vorschau Sehen:A), darunter die zwei Raspberry-Pi-Kameras am Greifer. Das erste folgt den Schritten, bis der Besucher selbst wählt */
const kamerabild = (A, k, tasse) => {
  const S = A.B.S, p = new V(), n = ['blau', 'rot', 'gruen'], ui = document.createElement('div'), wahl = document.createElement('div');
  let art = '', selbst = false, runde = 0;
  /* Steht der Arm vor einem Teil, erkennt die Kamera es nicht: je Bild ein Teil mit einem Strahl geprüft */
  const strahl = new THREE.Raycaster(), verdeckt = {}, pruefe = (n) => {
    const P = A.teile[n].m, weg = p.set(0, 0, MASSE[n][2] / 2).applyMatrix4(P.matrixWorld).sub(ZED.p), weit = weg.length();
    strahl.set(ZED.p, weg.normalize());
    strahl.far = weit - 0.04;
    verdeckt[n] = strahl.intersectObjects(Object.values(A.arm.glied), true).length > 0;
  };
  ebene(tasse, 1);
  ui.className = 'erkannt';
  ui.innerHTML = `<svg aria-hidden="true">${n.map(() => '<rect rx="3"/>').join('')}</svg>${n.map((t) => `<span data-en="${NAMEN[t][1]}">${NAMEN[t][0]}</span>`).join('')}`;
  wahl.className = 'bildart';
  wahl.role = 'group';
  wahl.ariaLabel = 'Bild der Kamera';
  wahl.dataset.enAria = 'Camera image';
  wahl.innerHTML = ARTEN.map(([w, de, en]) => `<button type="button" data-art="${w}" data-en="${en}" aria-pressed="false">${de}</button>`).join('');
  const tasten = [...wahl.children], R = [...ui.querySelectorAll('rect')].map((r, i) => ({ r, t: ui.children[i + 1], n: n[i] })), stell = (w) => {
    if (w === art) return;
    art = w;
    for (const b of tasten) b.setAttribute('aria-pressed', String(b.dataset.art === w));
  };
  for (const b of tasten) b.addEventListener('click', () => {
    A.beruehrt();
    selbst = true;
    stell(b.dataset.art);
  });
  const f = fenster(A).neu({
    kap: k,
    titel: ['ZED M Live Stream', 'ZED M Live Stream'],
    zusatz: ['Tisch', 'Table'],
    name: ['Livebild der 3D-Stereokamera über dem Tisch', 'Live image of the 3D stereo camera above the table'],
    form: ZED.bh / ZED.bv,
    inhalt: 1.25,
    nebel: 80,
    takt: 1 / 30, // so viele Bilder liefert die echte Kamera
    reihe: true, // das Tischbild groß, die zwei Greiferkameras nebeneinander darunter (User 2026-12-28, Kamera:C)
    fov: 60,
    ui,
    kamera(K) {
      K.fov = 60;
      K.near = 0.05;
      K.position.copy(ZED.p);
      K.up.set(0, 0, 1);
      K.lookAt(p.set(ZED.p.x - Math.cos(ZED.neig), 0, ZED.p.z - Math.sin(ZED.neig)));
    },
    vor() {
      const x = k.u * SCHRITTE;
      if (!selbst) stell(x < 0.55 ? 'farbe' : x < 1.25 ? 'tiefe' : 'erkannt');
      S.overrideMaterial = art === 'tiefe' ? tiefe : null;
    },
    nach() {
      S.overrideMaterial = null;
      const b = f.px.w, h = f.px.h, belegt = [];
      if (art === 'erkannt') pruefe(n[runde++ % 3]);
      for (const q of R) { // Ecken jedes Teils ins Kamerabild gerechnet
        const P = A.teile[q.n], m = MASSE[q.n], da = art === 'erkannt' && P.da > 0.6 && !verdeckt[q.n];
        q.r.style.opacity = q.t.style.opacity = +da;
        if (!da) continue;
        let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
        P.m.updateWorldMatrix(true, false);
        for (let i = 0; i < 8; i++) {
          p.set((i & 1 ? 1 : -1) * m[0] / 2, (i & 2 ? 1 : -1) * m[1] / 2, i & 4 ? m[2] : 0).applyMatrix4(P.m.matrixWorld).project(f.K);
          x0 = Math.min(x0, (p.x + 1) / 2 * b);
          x1 = Math.max(x1, (p.x + 1) / 2 * b);
          y0 = Math.min(y0, (1 - p.y) / 2 * h);
          y1 = Math.max(y1, (1 - p.y) / 2 * h);
        }
        for (const [a, w] of [['x', x0 - 8], ['y', y0 - 8], ['width', x1 - x0 + 16], ['height', y1 - y0 + 16]]) q.r.setAttribute(a, w.toFixed(1));
        /* Name über dem Rahmen; liegt dort schon einer, darunter (User-Bild 2026-12-28: „Grüner Zylinder“ lag auf „Blauer Würfel“) */
        const tb = q.t.offsetWidth, th = q.t.offsetHeight, x = Math.round(klemm(x0 - 9, 0, Math.max(0, b - tb))), frei = (y) => y >= 0 && y + th <= h && belegt.every((o) => x >= o.x + o.b || x + tb <= o.x || y >= o.y + th || y + th <= o.y),
          y = [y0 - 9 - th, y1 + 9, y0 - 9 - th * 2, y1 + 9 + th].map(Math.round).find(frei);
        if (y === undefined) q.t.style.opacity = 0;
        else {
          belegt.push({ x, y, b: tb });
          q.t.style.transform = `translate(${x}px,${y}px)`;
        }
      }
    }
  });
  PI.forEach((o, i) => {
    let zeigt = false; // Zeiger oder Tastatur auf dem Fenster: Das Schild nennt die Kamera am Greifer
    const g = fenster(A).neu({ kap: k, unter: f, ...o, form: f.form, takt: 1 / 20, kamera: (K) => A.halter.blick(i, K) });
    for (const [art_, an] of [['pointerenter', true], ['pointerleave', false], ['focusin', true], ['focusout', false]]) g.el.addEventListener(art_, () => {
      zeigt = an;
      A.schmutz = true;
    });
    A.schilder.neu({ kap: k, text: o.schild, still: true, rang: 2, seite: o.seite, ort: () => p.setFromMatrixPosition(A.halter.kams[i].w.matrixWorld), da: () => (zeigt ? 1 : 1 - stufe(k.u * SCHRITTE, 0.85, 1.05)) });
  });
  f.el.append(wahl); // neben dem Bild, nicht darin: Ein Bild (role="img") verbirgt seine Tasten vor Vorleseprogrammen
  for (const x of [wahl, ...tasten]) sprachlich(x);
  return { neu: () => { selbst = false; } };
};
const TASSE = { x: 0.325, y: 0.035, r: 0.040, h: 0.095 }, START = new V(0.13, 0.27, 0.20), SW = 0.9, UEBER = 0.070;
const SCHRITTE = 7, sch = (u, i, a = 0.0, b = 0.45) => stufe(u * SCHRITTE - i, a, b);
export const sehen = {
  ohneKlein: true,
  kamera: [
    // der Arm bleibt ganz im Bild, das Stativ steht rechts neben den Teilen statt davor
    { c: [0.86, -1.10, 0.62], t: [0.25, 0.00, 0.20], f: 32, b: 0.003 },
    { c: [0.74, -1.14, 0.60], t: [0.22, 0.00, 0.19], f: 32, b: 0.001 },
    { c: [0.70, -1.12, 0.66], t: [0.22, 0.00, 0.18], f: 31.5, b: 0.002 },
    { c: [0.76, -1.10, 0.60], t: [0.22, 0.01, 0.18], f: 31.5, b: 0.002 },
    { c: [0.82, -1.06, 0.56], t: [0.20, 0.02, 0.19], f: 32, b: 0.002 },
    { c: [0.86, -1.04, 0.52], t: [0.20, 0.01, 0.19], f: 32, b: 0.002 },
    { c: [0.90, -0.98, 0.46], t: [0.20, -0.02, 0.20], f: 34, b: 0.003 },
    { c: [0.94, -0.96, 0.46], t: [0.19, -0.02, 0.21], f: 35, b: 0.003 }
  ],
  ring: 9.5,
  dauer: 24,
  zoom: [1, 2.3],
  nah: (c) => c.set(PLATZ.blau[0], PLATZ.blau[1], 0.05),
  async bau(A, k) {
    const F = A.F, S = A.B.S, ak = farbe('akzent'), bl = farbe('twin'), O = new THREE.Group(), g = new THREE.Group();
    A.B.dinge.add(O);
    S.add(g);
    const li = [...k.el.querySelectorAll('.kette li')];
    schritte(A, li);
    const bau = bauU(-0.005, 0.42, ak), tb = bauU(-0.002, 0.10, ak);
    const [Z, G] = await Promise.all([
      ladeModell(A.basis + 'geraete/zedm', { bau, stoffe: { led: { stoff: 'led', ei: 2.4 } } }),
      geist(A, bl)
    ]);
    Z.position.copy(ZED.p);
    Z.rotation.set(0, -ZED.neig, -Math.PI / 2, 'XYZ');
    O.add(Z);
    g.add(G);
    G.visible = false;
    // Stativ
    const rohr = new THREE.CatmullRomCurve3(
      [
        [0.497, 0, 0.353],
        [0.527, 0, 0.332],
        [0.552, 0, 0.292],
        [0.556, 0, 0.22],
        [0.556, 0, 0.10],
        [0.556, 0, 0.004]
      ].map(
        (p) => new V(...p)
      )
    );
    O.add(netz(new THREE.TubeGeometry(rohr, 60, 0.0055, 20), 'alu_dunkel', bau));
    const fuss = netz(walze(0.052, 0.009, 0.003, 96), 'mattschwarz', bau);
    fuss.position.set(0.556, 0, 0);
    const muffe = netz(walze(0.010, 0.022, 0.002, 48), 'alu', bau);
    muffe.position.set(0.556, 0, 0.008);
    O.add(fuss, muffe);
    // unbekanntes Objekt: Tasse
    const T = TASSE, tasse = tassenform(tb);
    tasse.position.set(T.x, T.y, 0);
    tasse.rotation.z = 0.7;
    O.add(tasse);
    const bild = kamerabild(A, k, tasse);
    // Sichtfeld der Kamera bis zur Tischplatte
    const c = Math.cos(ZED.neig), s = Math.sin(ZED.neig), auf = ([sx, sy]) => {
      const d = new V(-c - s * ZED.bv * sy, ZED.bh * sx, -s + c * ZED.bv * sy), t = ZED.p.z / -d.z;
      return ZED.p.clone().addScaledVector(d, t);
    }, E = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(auf), spitze = ZED.p.clone().add(
      new V(-c, 0, -s).multiplyScalar(0.012)
    ), pg = new THREE.BufferGeometry(), pp = [], uu = [];
    for (let i = 0; i < 4; i++) {
      const a = E[i], b = E[(i + 1) % 4];
      pp.push(...spitze.toArray(), ...a.toArray(), ...b.toArray());
      uu.push(0.5, 1, 0, 0, 1, 0);
    }
    pg.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3));
    pg.setAttribute('uv', new THREE.Float32BufferAttribute(uu, 2));
    pg.computeVertexNormals();
    const kegel = schein(
      pg,
      'float h=1.-u.y,q=u.x; float kante=smoothstep(.0,1.,1.-min(abs((q-.5)/max(h*.5,1e-3)+1.),abs((q-.5)/max(h*.5,1e-3)-1.))*28.*h); float ring=smoothstep(.05,.0,abs(fract(h*5.-uZeit*.5)-.5)); a=(.030+.055*ring+.34*kante)*smoothstep(1.02,.55,h*.9)*smoothstep(.02,.16,h);',
      { ordnung: 4 }
    );
    g.add(kegel);
    const rand = new Faden(5, { farbe: ak, breite: 1.8, strich: 0.02 });
    rand.setze([...E, E[0]].map((p) => p.clone().setZ(0.002)));
    const front = new Faden(2, { farbe: ak, breite: 3 });
    g.add(rand, front);
    const wolke = new Wolke(A), dinge = ['blau', 'rot', 'gruen'].map((n) => {
      const t = A.teile[n],
        [x, y, z] = MASSE[n],
        m = kasten(x + 0.006, y + 0.006, z + 0.006),
        ku = greifpunkt();
      g.add(m, ku);
      const o = { n, t, m, ku, h: z, k: 0 };
      const mm = (v) => String(Math.round(v * 1000)).replace('-', '−'), P0 = PLATZ[n];
      o.s = A.schilder.neu({
        kap: k,
        text: NAMEN[n].map((name) => `<b>${name}</b><br> <span class="mono">x ${mm(P0[0])} · y ${mm(P0[1])} mm</span>`),
        still: true,
        seite: 'o',
        ort: () => new V(t.p.x, t.p.y, t.p.z + z + 0.012),
        da: () => o.name || 0
      });
      return o;
    });
    // Voxel der OctoMap (30 mm) um die Tasse
    const VX = [], VM = 0.03;
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) for (let l = 0; l < 4; l++) {
      const gx = Math.round(T.x / VM) + i,
        gy = Math.round(T.y / VM) + j,
        x = gx * VM,
        y = gy * VM,
        d = Math.hypot(x - T.x, y - T.y),
        hx = T.x + Math.cos(0.7) * 0.055,
        hy = T.y + Math.sin(0.7) * 0.055;
      if (l * VM < T.h && (d < T.r + 0.010 || (Math.hypot(x - hx, y - hy) < 0.017 && l < 3)))
        VX.push(new V(x, y, (l + 0.5) * VM));
    }
    const vg = new THREE.InstancedBufferGeometry(), wb = new THREE.BoxGeometry(VM * 0.94, VM * 0.94, VM * 0.94);
    for (const n of ['position', 'normal', 'uv']) vg.setAttribute(n, wb.attributes[n]);
    vg.setIndex(wb.index);
    vg.setAttribute('ort', new THREE.InstancedBufferAttribute(new Float32Array(VX.flatMap((p) => p.toArray())), 3));
    vg.setAttribute(
      'nr',
      new THREE.InstancedBufferAttribute(
        new Float32Array(VX.map((p) => klemm(p.z / 0.12 * 0.6 + Math.random() * 0.4))),
        1
      )
    );
    vg.instanceCount = VX.length;
    const vU = { uF: { value: bl }, uAuf: { value: 0 }, uK: { value: 1 }, uHell: uni.uHell },
      vox = new THREE.Mesh(vg, new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: vU,
        vertexShader: 'attribute vec3 ort; attribute float nr; uniform float uAuf; varying vec2 vU; varying vec3 vN,vV; varying float vA,vH; void main(){ float k=clamp(uAuf*2.2-nr*1.2,0.,1.); k=k*k*(3.-2.*k); vA=k; vU=uv; vH=ort.z; vec4 m=modelViewMatrix*vec4(position*k+ort+vec3(0.,0.,(1.-k)*.03),1.); vN=normalMatrix*normal; vV=-m.xyz; gl_Position=projectionMatrix*m; }',
        fragmentShader: `uniform vec3 uF; uniform float uK,uHell; varying vec2 vU; varying vec3 vN,vV; varying float vA,vH; void main(){ vec2 w=fwidth(vU),d=min(vU,1.-vU)/max(w,1e-5); float l=1.-smoothstep(1.,2.2,min(d.x,d.y)); float f=.5+.5*abs(normalize(vN).z); float a=(.17*f+l*.8)*vA*uK; if(a<.004) discard; gl_FragColor=vec4(mix(uF,vec3(.75,.93,1.),clamp(vH/.12,0.,1.)*.45)*mix(1.25,.9,uHell),a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`
      }));
    vox.frustumCulled = false;
    vox.renderOrder = 6;
    g.add(vox);
    const boden = schein(
      new THREE.PlaneGeometry(1.16, 1.16),
      'float r=length(p.xy); vec2 q=abs(fract(p.xy/.06-.5)-.5)*.06,w=fwidth(p.xy); float l=max(1.-smoothstep(.0002,.0002+w.x*1.4,q.x),1.-smoothstep(.0002,.0002+w.y*1.4,q.y)); float f=uW*.62; a=(.05+.34*l+.9*smoothstep(.03,.0,abs(r-f)))*step(r,f)*smoothstep(.58,.42,r); c=uB;',
      { u: { uW: { value: 0 }, uB: { value: bl } }, kopf: 'uniform float uW; uniform vec3 uB;', ordnung: 2 }
    );
    boden.position.z = 0.0012;
    g.add(boden);
    // Bahn: Start → 70 mm über der Greifkugel → 2 mm darüber
    const b0 = PLATZ.blau,
      KU = new V(b0[0], b0[1], 0.04),
      vorp = KU.clone().setZ(0.04 + UEBER),
      P = new THREE.CatmullRomCurve3(
        [START, new V(0.235, 0.205, 0.235), new V(0.330, 0.045, 0.232), new V(0.332, -0.062, 0.180), vorp],
        false,
        'centripetal'
      ).getSpacedPoints(
        60
      ),
      griff = KU.clone().setZ(0.0412),
      bahn = new Faden(61, { farbe: bl, breite: 3.6, schweif: 0.09, grundk: 0.62 }),
      lot = new Faden(2, { farbe: bl, breite: 2, strich: 0.010 }),
      vr = new Faden(48, { farbe: bl, breite: 2.4 }),
      haken = new Zeichen([[[-5, 0], [-1.4, -4], [6, 4.4]]], { mass: 0.055, breite: 5 }),
      uhr = new Faden(72, { farbe: ak, breite: 4 }),
      uhr0 = new Faden(72, { farbe: ak, breite: 1.4, grundk: 0.5 });
    bahn.setze(P);
    lot.setze([vorp, KU]);
    vr.setze(kreis(0.020, 0, 48, 0, Math.PI * 2, vorp));
    g.add(bahn, lot, vr, haken.g, uhr, uhr0);
    const UO = vorp.clone();
    for (const f of haken.L) f.U.uF.value = ak;
    let sk = 0, gq = null, bt = 0;
    const h = new V(),
      h2 = new V(),
      st = () => k.u * SCHRITTE,
      zwischen = (a, b) => () => stufe(st(), a, a + 0.22) * (1 - stufe(st(), b - 0.2, b));
    const sag = (de, en, ort, a, b, seite = 'r', art) => A.schilder.neu({
      kap: k,
      text: [de, en],
      still: true,
      seite,
      ort,
      da: zwischen(a, b),
      art
    });
    sag(
      '3D-Stereokamera: 0,47&nbsp;m vor dem Roboterarm,<br> 57,5° geneigt',
      '3D stereo camera: tilted 57.5°,<br> 0.47&nbsp;m in front of the robot arm',
      () => h.set(0.44, 0.0, 0.405),
      0.0,
      1.05,
      'o'
    );
    sag(
      'Kollisionskörper: oben offen,<br> der Greifer kommt von oben',
      'Collision body: open at the top,<br> the gripper comes from above',
      () => h.set(b0[0] + 0.026, b0[1] - 0.012, 0.004),
      2.35,
      3.3,
      'r'
    );
    sag(
      'ohne Klasse:<br> Voxel mit 30&nbsp;mm Kante',
      'no class:<br> voxels with 30&nbsp;mm edges',
      () => h.set(T.x, T.y, 0.135),
      2.35,
      3.3,
      'o'
    );
    sag('70&nbsp;mm über der Greifkugel', '70&nbsp;mm above the grasp point', () => h.lerpVectors(vorp, KU, 0.5), 3.7, 4.12, 'l'); // am Maß selbst und erst, wenn es gezeichnet ist
    sag(
      'Bahn ausführen?<br> Der Plan verfällt nach 15&nbsp;s.',
      'Run this path?<br> The plan expires after 15&nbsp;s.',
      () => h.set(UO.x - 0.036, UO.y - 0.01, UO.z), // links neben dem Ring der Uhr, sonst liegt die Frage auf dem Arm
      4.1,
      4.75,
      'l'
    );
    sag('Bestätigt', 'Confirmed', () => h.copy(UO).setZ(UO.z + 0.085), 4.72, 5.25, 'o', 'stark');
    sag(
      'Sauger an,<br> 2&nbsp;mm über der Greifkugel',
      'Suction on,<br> 2&nbsp;mm above the grasp point',
      () => h.set(b0[0] + 0.030, b0[1] - 0.012, 0.004),
      5.5,
      6.15,
      'r'
    );
    sag(
      'Greifprüfung bestanden',
      'Grasp check passed',
      () => h.copy(A.arm.spitze).setZ(A.arm.spitze.z + 0.02),
      6.3,
      9,
      'l',
      'stark'
    );
    A.griffe.neu({
      kap: k,
      name: ['Bahn bestätigen', 'Confirm the path'],
      art: 'leer',
      mass: 64,
      ort: () => h2.copy(UO),
      an: () => st() > 4.1 && st() < 5,
      klick: () => {
        A.regie.spule(0.985);
      }
    });
    const TEILE = Object.fromEntries(Object.entries(PLATZ));
    const kq = (s) => (s < 0.62
      ? anStrecke(P, sanft(s / 0.62), h)
      : s < 0.80
        ? h.lerpVectors(vorp, griff, sanft((s - 0.62) / 0.18))
        : h.lerpVectors(griff, vorp, sanft(anteil(s, 0.84, 1))).setZ(
          misch(griff.z, vorp.z + 0.035, sanft(anteil(s, 0.84, 1)))
        ));
    return {
      gruppe: g,
      fuehrt: true,
      teile: TEILE,
      an: () => {
        sk = klemm(st() - 5) >= 1 ? 1 : 0;
        if (sk) sk = 0;
        bild.neu();
      },
      aus: () => li.forEach((l) => l.classList.remove('an', 'war')),
      bild({ u, e, aktiv, dt, t }) {
        const da = stufe(e, 0.3, 0.95), x = u * SCHRITTE;
        bau.uBau.value = stufe(e, 0.1, 0.8);
        tb.uBau.value = stufe(e, 0.35, 0.85);
        g.visible = O.visible = e > 0.002;
        if (!g.visible) {
          wolke.m.visible = false;
          return;
        }
        if (aktiv) li.forEach((l, i) => {
          const an = Math.min(6, Math.floor(x + 0.02)) === i;
          l.classList.toggle('an', an);
          l.classList.toggle('war', i < x - 0.98);
        });
        // 1 Erfassen: Tiefenbild läuft als Front über den Tisch
        const fr = RUHIG ? 1.1 : 1.12 * stufe(x, 0.12, 1.25),
          kegelK = da * stufe(x, 0.05, 0.75) * (1 - 0.82 * sch(u, 2, 0, 0.6)) * (1 - stufe(x, 3.6, 4));
        kegel.material.uniforms.uK.value = kegelK;
        kegel.visible = kegelK > 0.01;
        rand.U.uK.value = kegelK * 0.8;
        wolke.bild(fr, da * (1 - 0.55 * sch(u, 3, 0, 0.5)) * (1 - 0.5 * sch(u, 5, 0, 0.4)), sch(u, 2, 0, 0.6));
        const fa = klemm(1 - fr, 0, 1), dz = -s + c * ZED.bv * (fa * 2 - 1), fz = (y) => {
          const d = new V(-c - s * ZED.bv * (fa * 2 - 1), ZED.bh * y, dz), q = ZED.p.z / -d.z;
          return ZED.p.clone().addScaledVector(d, q).setZ(0.003);
        };
        front.visible = fr > 0.01 && fr < 1.0;
        if (front.visible) {
          front.setze([fz(-1), fz(1)]);
          front.U.uK.value = da * 0.9;
        }
        // 2 Erkennen, 3 Kollisionswelt
        dinge.forEach((o, i) => {
          const an = sch(u, 1, 0.12 + i * 0.14, 0.34 + i * 0.14) * da,
            ko = sch(u, 2, 0.05 + i * 0.05, 0.4 + i * 0.05),
            frei = o.n === 'blau' ? 1 - stufe(x, 5.35, 5.6) : 1;
          o.name = sch(u, 1, 0.25 + i * 0.14, 0.45 + i * 0.14) * (1 - sch(u, 2, 0.0, 0.25));
          const U = o.m.userData.U;
          o.m.visible = an > 0.01 && frei > 0.01;
          o.m.position.set(o.t.p.x, o.t.p.y, o.t.p.z + o.h / 2);
          if (o.n === 'blau' && F.teil) o.m.visible = false;
          o.m.rotation.z = o.t.w;
          o.m.scale.setScalar(1 + 0.45 * (1 - an));
          o.m.material.uniforms.uK.value = an * frei * misch(1, 0.72, stufe(x, 3.4, 4));
          U.uEck.value = 1 - ko;
          U.uFuell.value = ko;
          o.ku.visible = an > 0.5;
          o.ku.position.set(o.t.p.x, o.t.p.y, o.t.p.z + o.h + 0.001);
          if (o.n === 'blau' && x > 5.62) o.ku.visible = !F.teil && o.ku.visible;
          o.ku.scale.setScalar(0.001 + stufe(an, 0.5, 1) * (o.n === 'blau' && x > 2.9 ? 1.25 : 1));
        });
        const vk = sch(u, 2, 0.12, 0.7);
        vU.uAuf.value = vk;
        vU.uK.value = da * misch(1, 0.6, stufe(x, 3.4, 4)) * (1 - 0.55 * stufe(x, 5, 5.5));
        vox.visible = vk > 0.01;
        boden.material.uniforms.uW.value = sanft(anteil(x, 2.0, 2.75));
        boden.material.uniforms.uK.value = da * (1 - 0.65 * stufe(x, 3.2, 3.8)) * (1 - stufe(x, 5, 5.6));
        boden.visible = x > 2.01;
        // 4 Planen, 5 Bestätigen
        const pk = stufe(x, 3.05, 3.75), ja = stufe(x, 4.66, 4.86), los = stufe(x, 5.9, 6.3);
        bahn.visible = pk > 0.01 && los < 0.99;
        bahn.U.uBis.value = pk * bahn.laenge;
        bahn.U.uK.value = da * (1 - los);
        bahn.U.uF.value = lot.U.uF.value = vr.U.uF.value = ja > 0.5 ? ak : bl;
        lot.visible = vr.visible = pk > 0.95 && los < 0.5;
        bahn.U.uKopf.value = ja > 0.5 ? -1 : (t * 0.42 % 1.3) * bahn.laenge;
        const gg = pk * (1 - stufe(x, 4.9, 5.1)) * da;
        G.visible = gg > 0.02 && pk > 0.3;
        if (G.visible) {
          G.stoff.uniforms.uK.value = gg * 0.85;
          const q = x < 4 ? sanft(klemm(anteil(x, 3.15, 3.85))) : sanft(klemm((t * 0.36) % 1.35));
          G.stelle(gq = A.ik(anStrecke(P, q, h), gq || F.q, misch(SW, 0.25, q)));
        }
        const fk = stufe(x, 4.05, 4.25) * (1 - stufe(x, 5.0, 5.2)) * da;
        bt = x > 4.05 && x < 4.66 ? bt + dt : 0;
        uhr.visible = uhr0.visible = fk > 0.01;
        const kr = (b) => {
          const K = A.B.K,
            rx = h2.setFromMatrixColumn(K.matrixWorld, 0).clone(),
            ry = new V().setFromMatrixColumn(K.matrixWorld, 1);
          void rx;
          void ry;
          return kreis(0.036, 0, 72, -0.6, -0.6 + b, UO);
        };
        if (uhr.visible) {
          uhr0.setze(kr(6.2832));
          uhr0.U.uK.value = fk * 0.6;
          uhr.setze(kr(6.2832 * (ja > 0.02 ? 1 : 1 - (bt % 15) / 15) + 1e-3));
          uhr.U.uK.value = fk;
        }
        haken.g.position.copy(UO).setZ(UO.z + 0.045);
        haken.bild(ja, fk, A.regie.auge || UO);
        // 6 Greifen, 7 Prüfen: der Arm folgt dem Scrollen, aber höchstens mit Arbeitstempo
        const soll = anteil(x, 5.05, 6.05);
        sk += klemm(soll - sk, -dt * 0.75, dt * 0.55);
        if (aktiv) {
          const p = kq(sk), w = sk < 0.62 ? misch(SW, b0[2], sanft(sk / 0.62)) : b0[2];
          F.folge(p, w);
          const B = A.teile.blau;
          if (sk > 0.815 && !F.teil && B.da > 0.9 && F.p.distanceTo(griff) < 0.004) F.greife(B);
          if (sk < 0.80 && F.teil) {
            F.loese();
            B.nach(...b0);
          }
        }
        haken.g.visible = haken.g.visible && fk > 0.02;
      }
    };
  },
};
const PLATZ = { blau: [0.300, -0.125, 0.25, 0], rot: [0.345, 0.190, 0.35, 0], gruen: [0.175, -0.205, 0, 0] };
