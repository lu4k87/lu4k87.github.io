// Architektur: sechs Schichten als Turm über dem Roboter. Der Inhalt jeder Ebene schaut zum Betrachter; die gewählte Ebene klappt auf und tritt hervor.
import * as THREE from 'three';
import { Ablauf } from '../ablauf.js';
import { farbe, sektor } from '../buehne.js';
import { Faden, kreis } from '../faden.js';
import { klemm, nach, rad, sanft, stufe } from '../hilfe.js';
import { ladeModell } from '../modell.js';
import { Schirm } from '../schirm.js';
import { machStoff } from '../stoffe.js';
import { rund, walze } from '../teile.js';
import { V, schein } from './helfer.js';
import { mitAo, netz } from './sicher.js';
import { Wahl } from './technik1.js';
import { person } from '../figur/person.js';
import { clone } from '../../lib/addons/utils/SkeletonUtils.js';
import { baueMaus } from '../maus.js';
import { baueTastatur } from '../tastatur.js';
import { druckbild, platte } from './platte3d.js';

const PLAN = ['mensch', 'eingabe', 'oberflaechen', 'software', 'sicherheit']; // von oben nach unten; die sechste Schicht ist der Roboter auf dem Tisch
const N = PLAN.length, RT = 0.44, Z0 = 0.62, DZ = 0.178, AUF = 0.058; // Ebenen · Radius · Höhe der untersten · Abstand · zusätzlicher Platz über der gewählten
const BLICK = -50 * rad; // Mitte der Kamerafahrt: dorthin schaut die Vorderseite (örtlich −y) aller Ebenen
const SAEULEN = [0, 62, 118, 180].map((g) => g * rad), RS = RT - 0.008; // rechts, zwei hinten, links: keine läuft vor dem Inhalt vorbei
const NR = Array.from({ length: N + 1 }, (_, i) => `L-0${N + 1 - i}`), FLECKEN = 12;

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
  /** Eingabegeräte: eine Reihe wie im Schauraum, davor Tastatur und Maus */
  async eingabe(A) {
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
    ].forEach(([m, b, h, w, hoch]) => g.add(bogen(stelle(m, b, h, hoch), w, 0.52, -0.29)));
    const tasten = stelle(baueTastatur(null, true), 0.250, 0), maus = stelle(baueMaus(null, true), 0.052, 0);
    tasten.position.set(-0.040, -0.150, 0);
    maus.position.set(0.140, -0.145, 0);
    g.add(tasten, maus);
    return g;
  },
  /** Oberflächen: fünf Bildschirme; im Fenster von UX | Control Interface läuft der Digital Twin live */
  async oberflaechen(A) {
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
  /** Sicherheit: sieben Prüfungen als geschlossener Ring um die beiden E-STOPs */
  async sicherheit(A) {
    const g = new THREE.Group(), W7 = Math.PI * 2 / 7, not = await ladeModell(A.basis + 'geraete/notaus_k', {}), v = -Math.PI / 2 - W7 / 2;
    /* zwei Wege anzuhalten: Schalter am Tisch und Taste auf dem Bildschirm, beide zum Betrachter gedreht */
    const s = stelle(not, 0.094, 0), p = new THREE.Group(), T = new THREE.Group(), rot = '#dc2626',
      rahmen = netz(rund(0.176, 0.112, 0.010, 0.006), 'alu_dunkel', null), glas = new THREE.Mesh(new THREE.PlaneGeometry(0.164, 0.100), new THREE.MeshBasicMaterial({ color: '#0d141c', toneMapped: false })),
      taste = new THREE.Mesh(rund(0.142, 0.056, 0.018, 0.009), new THREE.MeshPhysicalMaterial({ color: rot, roughness: 0.35, clearcoat: 0.6, emissive: rot, emissiveIntensity: 0.35 })),
      wort = new THREE.Mesh(new THREE.PlaneGeometry(0.122, 0.038), new THREE.MeshBasicMaterial({ map: druckbild(0.122, 0.038, { z: 'stopp', name: 'E-STOP', quer: true, grund: rot, farbe: '#fff', luft: 0.06 }), toneMapped: false })),
      stiel = netz(rund(0.020, 0.012, 0.030, 0.003), 'alu_dunkel', null), fuss = netz(rund(0.090, 0.070, 0.005, 0.002), 'alu_dunkel', null);
    glas.position.z = 0.0106;
    taste.position.z = 0.0108;
    wort.position.z = 0.0296;
    p.add(rahmen, glas, taste, wort);
    p.rotation.x = 62 * rad;
    p.position.set(0, 0, 0.070);
    stiel.position.y = fuss.position.y = 0.018;
    T.add(p, stiel, fuss);
    s.position.set(-0.105, -0.13, 0);
    T.position.set(0.080, -0.13, 0);
    g.add(s, T);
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
  /** Mensch: steht über allem, der Ring darunter ist sein Platz */
  async mensch(A) {
    const g = new THREE.Group(), o = new THREE.Group(), P = await person(A), f = clone(P.fig.group), h = 0.27;
    g.haut = [];
    f.traverse((x) => {
      x.frustumCulled = false;
      if (!x.isMesh) return;
      x.material = [x.material].flat().map((m) => Object.assign(m.clone(), { emissiveMap: m.map, emissive: new THREE.Color(m.map ? '#fff' : m.color) }));
      g.haut.push(...x.material);
      if (x.material.length === 1) [x.material] = x.material;
    });
    f.position.set(0, 0, 0);
    f.rotation.set(0, 0, 0);
    o.add(f);
    o.scale.setScalar(h / 1.72);
    g.add(o);
    for (const r of [0.10, 0.16]) g.add(new Faden(96, { farbe: farbe('akzent'), breite: r < 0.12 ? 3 : 1.6, grundk: r < 0.12 ? 1 : 0.6 }).setze(kreis(r, 0.002, 96)));
    return g;
  },
  /** Software: vorn der Weg eines Befehls durch ROS 2, dahinter Kamera, KI und Betriebssystem */
  async software() {
    await document.fonts.load('500 40px "Hanken Grotesk"').catch(() => {});
    const g = new THREE.Group(), ak = farbe('akzent'), stein = (z, name, b, h, x) => platte(b, h, { z, name, ...x });
    g.faeden = [];
    const linie = (P, x = {}) => {
      const f = new Faden(P.length, { farbe: ak, breite: 3, schweif: 0.05, grundk: 0.5, ...x }).setze(P);
      g.add(f);
      g.faeden.push(f);
    }, bahn = (a, b, hoch = 0.03) => Array.from({ length: 30 }, (_, i) => { const p = new V().lerpVectors(a, b, i / 29); p.z += Math.sin(i / 29 * Math.PI) * hoch; return p; });
    const y = -0.26, X = [-0.30, -0.155, 0.012, 0.180, 0.318];
    [['three', 'three.js'], ['bruecke', 'rosbridge'], ['ros', 'ROS 2 Jazzy'], ['bahn', 'MoveIt 2'], ['regelkreis', 'ros2_control']].forEach(([z, n], i) => {
      const gross = i === 2, o = stein(z, n, gross ? 0.150 : 0.108, gross ? 0.108 : 0.078, gross ? { grund: '#0a6b5c', farbe: '#fff', tief: 0.02 } : {});
      o.position.set(X[i], y + Math.abs(X[i]) * 0.25, 0);
      g.add(o);
      if (i) linie(bahn(new V(X[i - 1], y - 0.03 + Math.abs(X[i - 1]) * 0.25, 0.010), new V(X[i], y - 0.03 + Math.abs(X[i]) * 0.25, 0.010), 0));
    });
    const stufe_ = netz(rund(0.62, 0.10, 0.060, 0.006), 'alu_dunkel', null);
    stufe_.position.set(0, 0.00, 0);
    g.add(stufe_);
    [['stereo', 'ZED SDK'], ['ultralytics', 'YOLOv8'], ['ollama', 'Ollama'], ['welle', 'whisper.cpp'], ['ubuntu', 'Ubuntu']].forEach(([z, n], i) => {
      const o = stein(z, n, 0.104, 0.076);
      o.position.set(-0.236 + i * 0.118, -0.015, 0.060);
      g.add(o);
      linie(bahn(new V(o.position.x, -0.025, 0.064), new V(0.012, y + 0.02, 0.108), 0.02), { grundk: 0.35, breite: 2.2 });
    });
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
    { c: [4.38, -4.60, 1.98], t: [0, 0, 0.79], f: 18.8, b: 0, hub: 0.05 },
    { c: [3.78, -5.10, 1.90], t: [0, 0, 0.79], f: 18.8, b: 0 }
  ],
  async bau(A, k) {
    const T = new THREE.Group(), ak = farbe('akzent'), hell = farbe('text'), W = new Wahl(k, N + 1), r = new V(), p = new V();
    T.rotation.z = BLICK + Math.PI / 2;
    A.B.S.add(T);
    const L = await Promise.all(Array.from({ length: N }, async (_, n) => {
      const innen = await inhalt[PLAN[n]](A);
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
          g.scale.setScalar(Math.max(0.001, stufe(e, 0.2 + unten * 0.35 / (N - 1), 0.62 + unten * 0.35 / (N - 1))));
          U.uAn.value = an;
          f.copy(hell).lerp(ak, an);
          rand.U.uK.value = 0.34 + 0.9 * an;
          rand.U.uGrundk.value = 0.8;
          rand.U.uKopf.value = an > 0.05 ? (t * 0.9 % 1) * rand.laenge : -1;
          innen.scale.setScalar(1 + 0.12 * an);
          innen.haut?.forEach((m) => { m.emissiveIntensity = 0.45 * (1 - A.hell); }); // im Dunkeln steht die Person über dem Lichtkegel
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
