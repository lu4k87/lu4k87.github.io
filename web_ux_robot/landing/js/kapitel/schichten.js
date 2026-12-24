// Architektur: sieben Schichten als Turm über dem Arm. Der Inhalt jeder Ebene schaut zum Betrachter; die gewählte Ebene klappt auf und tritt hervor.
import * as THREE from 'three';
import { ik } from '../arm.js';
import { Ablauf } from '../ablauf.js';
import { farbe, sektor } from '../buehne.js';
import { Faden, kreis } from '../faden.js';
import { klemm, nach, rad, sanft, stufe } from '../hilfe.js';
import { ladeModell } from '../modell.js';
import { Schirm } from '../schirm.js';
import { machStoff } from '../stoffe.js';
import { rund, walze } from '../teile.js';
import { V, schein } from './helfer.js';
import { anStrecke, geist, strecke } from './grund.js';
import { mitAo, netz } from './sicher.js';
import { Wahl } from './technik1.js';

const N = 6, RT = 0.44, Z0 = 0.62, DZ = 0.146, AUF = 0.058; // Ebenen · Radius · Höhe der untersten · Abstand · zusätzlicher Platz über der gewählten
const BLICK = -50 * rad; // Mitte der Kamerafahrt: dorthin schaut die Vorderseite (örtlich −y) aller Ebenen
const SAEULEN = [0, 62, 118, 180].map((g) => g * rad), RS = RT - 0.008; // rechts, zwei hinten, links: keine läuft vor dem Inhalt vorbei
const NR = ['L-07', 'L-06', 'L-05', 'L-04', 'L-03', 'L-02', 'L-01'], FLECKEN = 8;

/** Platz auf einem flachen Bogen hinter der Mitte, dem Betrachter zugewandt (w in Grad, 0 = Mitte) */
const bogen = (o, w, r = 0.52, y = -0.37) => {
  o.position.set(Math.sin(w * rad) * r, Math.cos(w * rad) * r + y, 0);
  o.rotation.z = -w * rad;
  return o;
};
const box = new THREE.Box3(), mass = new V();
/** Gerät auf Breite (oder Höhe) b bringen, mittig auf einen Sockel der Höhe h stellen */
function stelle(m, b, h, hoch = false) {
  const g = new THREE.Group();
  m.scale.multiplyScalar(b / box.setFromObject(m).getSize(mass)[hoch ? 'z' : 'x']);
  m.updateMatrixWorld(true);
  box.setFromObject(m);
  m.position.x -= (box.min.x + box.max.x) / 2;
  m.position.y -= (box.min.y + box.max.y) / 2;
  m.position.z += h - box.min.z;
  g.add(m);
  if (h > 0.002) g.add(netz(walze(0.034, h, 0.0014, 48), 'stahl', null));
  return g;
}
const bildschirm = (A, b, h, px, datei, x = {}) => Schirm.lade(A, { mass: [b, h], px, bilder: { a: datei }, ...x });

const inhalt = {
  /** Mensch und Geräte: eine Reihe wie im Schauraum */
  async 0(A) {
    const g = new THREE.Group();
    const lade = (n) => ladeModell(A.basis + 'geraete/' + n + '_k', {});
    const [mikro, tobii, pad, quest, panel, leap, ml2] = await Promise.all(['mikro', 'tobii', 'pad', 'quest', 'panel', 'leap', 'ml2'].map(lade));
    pad.rotation.x = 58 * rad;
    quest.rotation.set(6 * rad, 0, -20 * rad, 'ZYX');
    tobii.rotation.z = 18 * rad;
    ml2.rotation.set(8 * rad, 0, -14 * rad, 'ZYX');
    leap.rotation.x = 34 * rad;
    panel.rotation.x = -16 * rad;
    const s = await bildschirm(A, 0.217, 0.136, [1280, 800], 'touch');
    s.m.position.y = -0.0022;
    panel.add(s.m);
    g.schirme = [s];
    [
      [mikro, 0.104, 0.002, -45, true],
      [tobii, 0.112, 0.022, -32],
      [quest, 0.116, 0.008, -16.5],
      [panel, 0.136, 0.002, 0],
      [pad, 0.116, 0.008, 15.5],
      [leap, 0.080, 0.022, 28.5],
      [ml2, 0.100, 0.016, 44]
    ].forEach(([m, b, h, w, hoch]) => g.add(bogen(stelle(m, b, h, hoch), w, 0.52, -0.33)));
    return g;
  },
  /** Oberflächen: fünf Bildschirme; im Fenster von UX | Control Interface läuft der Digital Twin live */
  async 1(A) {
    const g = new THREE.Group();
    g.schirme = await Promise.all([
      [0, 0.196, 0.110, [1920, 1080], 'rcu', { blick: [91, 99, 1484, 896], kamera: 'ui' }],
      [-20.5, 0.150, 0.099, [1820, 1200], 'nexus'],
      [20.5, 0.172, 0.097, [1600, 900], 'monitoring'],
      [-39, 0.118, 0.0885, [1600, 1200], 'tablet'],
      [40, 0.139, 0.087, [1600, 1000], 'touch']
    ].map(async ([w, b, h, px, datei, x]) => {
      const s = await bildschirm(A, b, h, px, datei, x), o = bogen(new THREE.Group(), w), p = new THREE.Group();
      const rahmen = netz(rund(b + 0.007, 0.006, h + 0.007, 0.0028), 'alu_dunkel', null),
        hals = netz(rund(0.020, 0.005, 0.030, 0.002), 'alu_dunkel', null),
        fuss = netz(rund(0.066, 0.046, 0.004, 0.0018), 'alu_dunkel', null);
      rahmen.position.z = -h / 2 - 0.0035;
      s.m.position.y = -0.0034;
      p.add(rahmen, s.m);
      p.position.z = h / 2 + 0.016;
      p.rotation.x = -5 * rad;
      hals.position.y = 0.008;
      fuss.position.y = 0.008;
      o.add(p, hals, fuss);
      g.add(o);
      return s;
    }));
    return g;
  },
  /** Server und Brücken: rosbridge vorn in der Mitte, alle Server hängen nur an ihr */
  async 2() {
    const g = new THREE.Group(), ak = farbe('akzent'), M = new V(0, -0.17, 0), W = [-39, -20, 0, 20, 39];
    const nabe = netz(walze(0.058, 0.026, 0.003, 6), 'alu_dunkel', null), ring = new Faden(72, { farbe: ak, breite: 2.6 });
    nabe.position.copy(M);
    ring.setze(kreis(0.040, 0.0268, 72, 0, Math.PI * 2, M));
    g.add(nabe, ring);
    g.faeden = [];
    const kasten = rund(0.112, 0.066, 0.092, 0.004), front = new THREE.PlaneGeometry(0.098, 0.082).rotateX(Math.PI / 2);
    /* vier Einschübe je Schrank: Fuge, Lichtbalken und zwei Lampen, die im Takt der Daten flackern */
    const EIN = `float z=(p.z+.041)/.0205,j=floor(z),y=(fract(z)-.5)*.0205,x=p.x,w=fwidth(p.x)+1e-5;
      float zu=fract(sin(j*12.9+uNr*78.2)*43758.5),l=.020+.030*zu;
      float fuge=smoothstep(w,0.,abs(abs(y)-.0093)-.0002),b=smoothstep(w,-w,abs(y)-.0016)*smoothstep(-w,w,x+.038)*smoothstep(w,-w,x+.038-l);
      float t=floor(uZeit*(3.+4.*zu)+zu*9.),an=.25+.75*step(.45,fract(sin(t*7.7+j+uNr*3.1)*137.3));
      float d=smoothstep(w,-w,length(vec2(x-.038,y))-.0021)*an+smoothstep(w,-w,length(vec2(x-.030,y))-.0021);
      c=mix(vec3(.34,.38,.40),uF,clamp(b+d,0.,1.)); a=max(fuge*.45,max(b,d)*(.45+.55*uAn));`;
    g.fronten = [];
    W.forEach((w, i) => {
      const o = bogen(new THREE.Group(), w), s = netz(kasten.clone(), 'schale_schwarz', null, { c: [0.030, 0.032, 0.035] }),
        f = schein(front, EIN, { kopf: 'uniform float uNr,uAn;', u: { uNr: { value: i + 1 }, uAn: { value: 0 } }, ordnung: 5 });
      f.position.set(0, -0.0335, 0.046);
      g.fronten.push(f.material.uniforms.uAn);
      o.add(s, f);
      g.add(o);
      o.updateMatrix();
      const a = new V(0, -0.033, 0.012).applyMatrix4(o.matrix), z = a.clone().sub(M).setZ(0).setLength(0.056).add(M).setZ(0.016);
      const l = new Faden(26, { farbe: ak, breite: 2.2, schweif: 0.05, grundk: 0.3 });
      l.setze(Array.from({ length: 26 }, (_, j) => {
        const x = j / 25, p = new V().lerpVectors(a, z, x);
        p.z += Math.sin(x * Math.PI) * 0.022;
        return p;
      }));
      g.add(l);
      g.faeden.push(l);
    });
    return g;
  },
  /** Koordination und Sicherheit: sieben Prüfungen als geschlossener Ring um den Not-Aus */
  async 3(A) {
    const g = new THREE.Group(), W7 = Math.PI * 2 / 7, not = await ladeModell(A.basis + 'geraete/notaus_k', {}), v = -Math.PI / 2 - W7 / 2;
    g.add(stelle(not, 0.086, 0));
    g.tore = [];
    for (let i = 0; i < 7; i++) {
      const a = v + i * W7;
      g.add(netz(sektor(0.255, 0.375, a + 0.022, a + W7 - 0.022, 0.019, 0.016), 'alu_dunkel', null));
      const f = new Faden(24, { farbe: farbe('akzent'), breite: 3.2 });
      f.setze(kreis(0.315, 0.0196, 24, a + 0.10, a + W7 - 0.10));
      g.add(f);
      g.tore.push(f);
    }
    return g;
  },
  /** Wahrnehmung: Die Stereokamera sieht den Tisch, jedes Objekt bekommt seine 3D-Box */
  async 4(A) {
    const g = new THREE.Group(), blau = farbe('twin'), KAM = new V(-0.27, -0.12, 0.078);
    [
      [0.00, 0.02, 0.056, '#0a6b34', 0, walze(0.026, 0.056, 0.002, 48), 0.032, 0.032],
      [0.13, -0.09, 0.050, '#c01a16', 0.45, rund(0.096, 0.050, 0.050, 0.003), 0.054, 0.031],
      [0.25, 0.01, 0.052, '#164fc4', -0.35, rund(0.052, 0.052, 0.052, 0.003), 0.032, 0.032]
    ].forEach(([x, y, h, c, w, geo, a, b]) => {
      const m = netz(geo, 'weiss', null), o = new THREE.Group(), H = h + 0.006;
      m.material.color.set(c);
      o.position.set(x, y, 0);
      o.rotation.z = w;
      o.add(m);
      const E = [[-a, -b], [a, -b], [a, b], [-a, b], [-a, -b]], linie = (P) => o.add(new Faden(P.length, { farbe: blau, breite: 2 }).setze(P));
      for (const z of [0.001, H]) linie(E.map(([p, q]) => new V(p, q, z)));
      for (const [p, q] of E.slice(1)) linie([new V(p, q, 0.001), new V(p, q, H)]);
      g.add(o);
    });
    // Blickfeld: vom Objektiv auf den Tisch, dort das Belegungsraster
    const F = [[-0.12, -0.20], [0.34, -0.20], [0.34, 0.08], [-0.12, 0.08]].map(([x, y]) => new V(x, y, 0.0012)), P = [];
    F.forEach((p, i) => P.push(KAM, p, F[(i + 1) % 4]));
    g.add(schein(new THREE.BufferGeometry().setFromPoints(P), 'a=.016;', { farbe: blau, ordnung: 3 }));
    const raster = schein(
      new THREE.PlaneGeometry(0.46, 0.28),
      'vec2 q=p.xy/.02,w=fwidth(q)*1.1,l=smoothstep(w,vec2(0.),abs(fract(q-.5)-.5)); a=.02+.22*max(l.x,l.y);',
      { farbe: blau, ordnung: 3 }
    );
    raster.position.set(0.11, -0.06, 0.0012);
    g.add(raster);
    for (const p of F) g.add(new Faden(2, { farbe: blau, breite: 1.4, grundk: 0.45 }).setze([KAM, p]));
    const z = await ladeModell(A.basis + 'geraete/zedm_k', {}), st = netz(walze(0.0045, 0.068, 0.001, 24), 'alu', null), fu = netz(walze(0.028, 0.004, 0.0012, 48), 'alu_dunkel', null);
    z.scale.setScalar(1.15);
    z.position.copy(KAM);
    z.rotation.set(20 * rad, 0, 78 * rad, 'ZYX');
    st.position.set(KAM.x - 0.004, KAM.y, 0);
    fu.position.set(KAM.x - 0.004, KAM.y, 0);
    g.add(z, st, fu);
    return g;
  },
  /** Bewegung: Der Geist-Arm fährt die geplante Bahn ab */
  async 5(A) {
    const g = new THREE.Group(), blau = farbe('twin'), G = await geist(A, blau), m = new THREE.Group(), S = 0.33;
    const P = strecke(new V(0.20, -0.33, 0.10), new V(0.20, 0.33, 0.12), [{ x: 0.36, y: 0, r: 0.06, h: 0.20 }]),
      f = new Faden(P.length, { farbe: blau, breite: 3.2, schweif: 0.05, grundk: 0.55 });
    m.add(G);
    m.scale.setScalar(S);
    m.rotation.z = -Math.PI / 2;
    m.position.y = 0;
    m.updateMatrix();
    f.setze(P.map((p) => p.clone().applyMatrix4(m.matrix)));
    g.add(m, f);
    for (const p of [P[0], P[P.length - 1]])
      g.add(new Faden(40, { farbe: blau, breite: 2.4 }).setze(kreis(0.016, 0, 40, 0, Math.PI * 2, p.clone().applyMatrix4(m.matrix))));
    g.spiel = (t) => {
      const x = 0.5 - 0.5 * Math.cos(t * 0.9);
      g.q = ik(anStrecke(P, sanft(x), new V()), g.q || [0, 0.4, 0.9, 0, 0.9, 0], 0);
      G.stelle(g.q);
      f.U.uKopf.value = sanft(x) * f.laenge;
      G.stoff.uniforms.uK.value = 1;
    };
    return g;
  }
};

/** Scheibe: klares Rauchglas mit Kontaktschatten, Teilstrichen am Rand und Metallring; uAn = gewählt */
function scheibe(flecken) {
  const g = new THREE.Group(), u = { uAn: { value: 0 }, uFl: { value: flecken } }, r = RT.toFixed(3),
    kopf = `uniform float uAn; uniform vec4 uFl[${FLECKEN}];`, flaeche = new THREE.CircleGeometry(RT - 0.006, 128);
  const glas = schein(
    flaeche,
    `float s=0.; for(int i=0;i<${FLECKEN};i++) if(uFl[i].z>0.) s=max(s,smoothstep(1.25,.45,length((p.xy-uFl[i].xy)/uFl[i].zw)));
     float g=mix(.34,.30,uHell); a=mix(g,1.,s*mix(.55,.30,uHell)); c=mix(uF,vec3(0.),s*mix(.55,.30,uHell)/a);`,
    { farbe: farbe('grund'), kopf, u, ordnung: 1 }
  );
  const f = farbe('text').clone(), marken = schein(
    flaeche,
    `float r=length(p.xy),x=atan(p.y,p.x)/6.2831853,w=fwidth(r)*1.2; vec2 q=vec2(120.,24.),d=abs(fract(x*q+.5)-.5)/q*6.2831853*r;
     float t=max(smoothstep(w,0.,d.x-.0003)*step(${r}-.020,r)*.6,smoothstep(w,0.,d.y-.0004)*step(${r}-.028,r))*step(r,${r}-.012);
     a=t*(.34+.40*uAn)+smoothstep(.14,0.,${r}-r)*.085*uAn*mix(1.,2.4,uHell)+.010*uAn*mix(1.,3.,uHell);`,
    { farbe: f, kopf, u, ordnung: 2 }
  );
  marken.position.z = 0.0005;
  const a = RT - 0.008, h = 0.0085, k = 0.0014,
    ring = netz(
      new THREE.LatheGeometry(
        [[a, -h], [RT - k, -h], [RT, k - h], [RT, -k], [RT - k, 0], [a + k, 0], [a, -k], [a, -h]].map(([x, y]) => new THREE.Vector2(x, y)),
        192
      ).rotateX(Math.PI / 2),
      'stahl',
      null
    ),
    rand = new Faden(192, { farbe: f, breite: 2, schweif: 0.35 });
  ring.castShadow = false;
  rand.setze(kreis(RT - 0.001, 0.0004, 192));
  const kupplung = new THREE.InstancedMesh(mitAo(walze(0.0105, 0.020, 0.0016, 32)), machStoff('stahl', {}), SAEULEN.length), M = new THREE.Matrix4();
  SAEULEN.forEach((w, i) => kupplung.setMatrixAt(i, M.makeTranslation(Math.cos(w) * RS, Math.sin(w) * RS, -0.0142)));
  g.add(glas, marken, ring, rand, kupplung);
  return { g, u, f, rand };
}
/** Standflächen der Dinge auf einer Ebene, für die Kontaktschatten */
function flecken(g) {
  const F = Array.from({ length: FLECKEN }, () => new THREE.Vector4());
  let i = 0;
  for (const o of g.children) {
    if (!o.isGroup || i >= FLECKEN) continue;
    box.makeEmpty();
    o.traverse((x) => { if (x.isMesh && x.geometry.boundingBox !== undefined && !(x instanceof Faden)) box.expandByObject(x); });
    if (box.isEmpty()) continue;
    F[i++].set((box.min.x + box.max.x) / 2, (box.min.y + box.max.y) / 2, (box.max.x - box.min.x) / 2, (box.max.y - box.min.y) / 2);
  }
  return F;
}

let blickhoehe = 0.75; // Höhe der gewählten Ebene: dorthin führt der Zoom
export const schichten = {
  ohneKlein: true,
  ring: -0.6,
  dreh: 'rund',
  nah: (c) => c.set(0, 0, blickhoehe),
  /* lange Brennweite: alle Ebenen sind fast gleich geneigt und verdecken sich kaum */
  kamera: [
    { c: [4.38, -4.60, 1.98], t: [0, 0, 0.695], f: 16.4, b: 0, hub: 0.05 },
    { c: [3.78, -5.10, 1.90], t: [0, 0, 0.695], f: 16.4, b: 0 }
  ],
  async bau(A, k) {
    const T = new THREE.Group(), ak = farbe('akzent'), hell = farbe('text'), W = new Wahl(k, 7), r = new V(), p = new V();
    T.rotation.z = BLICK + Math.PI / 2;
    A.B.S.add(T);
    const L = await Promise.all(Array.from({ length: N }, async (_, n) => {
      const innen = await inhalt[n](A);
      innen.traverse((o) => { if (o.isMesh) o.castShadow = false; });
      innen.updateMatrixWorld(true);
      return { ...scheibe(flecken(innen)), innen, k: 0 };
    }));
    for (const l of L) {
      l.g.add(l.innen);
      T.add(l.g);
    }
    const saeulen = SAEULEN.map((w) => {
      const m = netz(walze(0.0030, 1, 0.0005, 20), 'stahl', null), fuss = netz(walze(0.013, 0.006, 0.0014, 32), 'stahl', null),
        f = new Faden(2, { farbe: ak, breite: 2, schweif: 0.10, grundk: 0 });
      for (const o of [m, fuss]) o.position.set(Math.cos(w) * RS, Math.sin(w) * RS, 0);
      m.castShadow = false;
      T.add(m, fuss, f);
      return { m, f, x: Math.cos(w) * RS, y: Math.sin(w) * RS - 0.004 };
    });
    const ort = (n) => {
      const w = A.regie.pose.w + A.regie.dreh; // immer am rechten Rand, auch wenn der Nutzer dreht
      r.set(-Math.sin(w), Math.cos(w), 0);
      return p.copy(r).multiplyScalar(RT + 0.012).setZ(n < N ? L[n].g.position.z : 0.01);
    };
    const namen = [...k.el.querySelectorAll('.schichten button > span:nth-child(2)')].map((e) => [e.dataset.de || e.innerHTML, e.dataset.en || e.innerHTML]);
    const schilder = NR.map((nr, n) => {
      const s = A.schilder.neu({
        kap: k,
        text: namen[n].map((x) => `${nr}<span class="ebene"> ${x}</span>`),
        still: true,
        seite: 'r',
        ort: () => ort(n),
        da: () => stufe(k.e, 0.75, 1)
      });
      A.griffe.neu({
        kap: k,
        name: ['Schicht ' + nr, 'Layer ' + nr],
        art: 'leer',
        mass: 48,
        ort: () => ort(n).clone().addScaledVector(r, 0.05),
        an: () => k.e > 0.9,
        klick: () => W.nimm(n)
      });
      return s;
    });
    const B = new Ablauf(A, { orte: [[0.30, -0.14, 0.2], [0.24, 0.20, 0.9]], tempo: 0.2 });
    /* Name neben der Nummer nur, wenn rechts neben dem Turm Platz für den längsten ist (Fenster, Zoom) */
    const rahmen = k.el.querySelector('.griffe');
    let breit = 0, knapp = false, anZeit = 0;
    const platz = () => {
      if (!A.regie.pose) return; // erstes Bild nach einem direkten Aufruf: die Kamera steht noch nicht
      const F = A.regie.frei, frei = F.x + F.w - A.griffe.px(ort(0)).x - 26;
      if (!knapp) breit = Math.max(breit, ...schilder.map((s) => s.w));
      const neu = frei < breit + (knapp ? 6 : 0);
      if (neu !== knapp) rahmen.classList.toggle('knapp', knapp = neu);
    };
    return {
      fuehrt: true,
      gruppe: T,
      teile: { blau: [0.30, -0.14, 0.2], rot: [0.36, 0.05, 0.5], gruen: [0.17, 0.25, 0] },
      tu: { schicht: (b) => W.nimm(+b.dataset.n) },
      an: () => {
        B.an();
        anZeit = A.zeit;
      },
      bild({ u, e, dt, t, aktiv }) {
        T.visible = e > 0.01;
        if (!T.visible) return;
        const d = dt || 0.016, auf = sanft(klemm((e - 0.25) / 0.75));
        W.bild(stufe(u, 0.06, 1));
        for (let n = 0; n < N; n++) L[n].k = nach(L[n].k, W.i === n ? 1 : 0, 5, d);
        for (let n = 0; n < N; n++) {
          const { g, u: U, f, rand, innen, k: an } = L[n], unten = N - 1 - n;
          let hoch = 0;
          for (let j = n + 1; j < N; j++) hoch += L[j].k * AUF;
          g.position.z = Z0 + (unten * DZ + hoch) * auf;
          g.visible = e > 0.12 + n * 0.02;
          g.scale.setScalar(Math.max(0.001, stufe(e, 0.2 + unten * 0.07, 0.62 + unten * 0.07)));
          U.uAn.value = an;
          f.copy(hell).lerp(ak, an);
          rand.U.uK.value = 0.34 + 0.9 * an;
          rand.U.uGrundk.value = 0.8;
          rand.U.uKopf.value = an > 0.05 ? (t * 0.9 % 1) * rand.laenge : -1;
          innen.scale.setScalar(1 + 0.12 * an);
          innen.spiel?.(t);
          innen.fronten?.forEach((x) => { x.value = an; });
          innen.schirme?.forEach((s) => {
            s.bild(d, stufe(e, 0.7, 1));
            s.U.uKraft.value = 0.62 + 0.42 * an;
          });
          innen.faeden?.forEach((x, i) => {
            x.U.uKopf.value = ((t * 0.55 + i * 0.37) % 1.3) * x.laenge;
            x.U.uK.value = 0.55 + 0.6 * an;
          });
          innen.tore?.forEach((x, i) => {
            x.U.uK.value = 0.30 + (0.35 + 0.8 * an) * Math.exp(-((t * 0.8 - i / 7 + 10) % 1) * 4);
          });
        }
        const oben = L[0].g.position.z;
        blickhoehe = W.i < N ? L[Math.max(0, W.i)].g.position.z + 0.04 : 0.25;
        for (const s of saeulen) {
          s.m.scale.z = Math.max(0.001, oben * auf);
          s.f.setze([new V(s.x, s.y, oben * auf), new V(s.x, s.y, 0.004)]);
          s.f.U.uK.value = auf;
          s.f.U.uKopf.value = ((t * 0.42) % 1.25) * s.f.laenge;
        }
        platz();
        schilder.forEach((s, n) => s.el.classList.toggle('stark', W.i === n));
        if (aktiv) B.schritt(d, null);
        if (aktiv && A.zeit - anZeit > 0.4) A.fluss.fest.fill(W.i === N ? 0.5 : 0);
      },
      aus() { A.fluss.fest.fill(0); }
    };
  }
};
