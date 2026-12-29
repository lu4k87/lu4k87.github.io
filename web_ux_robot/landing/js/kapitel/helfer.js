// Gemeinsames der Steuerungskapitel: Hände, Richtungen aus Sicht des Betrachters, Achspfeil am Greifer
import * as THREE from 'three';
import { ladeHand } from '../hand.js';
import { Faden, kreis } from '../faden.js';
import { farbe, uni } from '../buehne.js';
import { klemm, nach, stufe, T, beiSprache, sprachlich } from '../hilfe.js';
import { rund } from '../teile.js';
import { ton } from '../ton.js';
export const V = THREE.Vector3;
const C43 = Math.cos(43 * Math.PI / 180), S43 = Math.sin(43 * Math.PI / 180);
/** Tischplatte aus Sicht der Kapitelkamera: x nach rechts, y nach vorn → [x, y] in der Welt */
export const lage = (x, y) => [C43 * x + S43 * y, S43 * x - C43 * y];
export async function hand(A, o = {}) {
  const h = await ladeHand(A.basis, o);
  A.haende.push(h);
  h.zeige = (k) => {
    h.visible = k > 0.01;
    h.stoff.uniforms.uDeck.value = k;
  };
  h.traverse((x) => {
    x.userData.ohneBau = true;
  });
  h.zeige(0);
  return h;
}
/** Schalter „Ton an/aus“: Zeichen im Kreis, in jedem Kapitel oben rechts in der Tafel (User 2026-12-27; steht schon im HTML, damit beim Laden nichts springt: kapitel.py, MIT_TON). Alle Schalter der Seite zeigen denselben Stand */
const tonTasten = [];
export function tonTaste(k) {
  const tk = k.el.querySelector('.ton'), zeig = () => {
    tk.setAttribute('aria-checked', ton.an);
    tk.innerHTML = `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="${ton.an ? 'M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11' : 'M16 9.5l5 5M21 9.5l-5 5'}"/></svg>`;
  };
  if (!tk) return; // „kreis“ baut die Person ohne eigene Tafel ein
  tk.addEventListener('click', () => {
    ton.schalte(!ton.an);
    for (const f of tonTasten) f();
    if (ton.wecke()) ton.spiel('klick', { laut: 0.8 });
  });
  tonTasten.push(zeig);
  zeig();
}
/** Richtungen aus Sicht der Kamera auf den Tisch: vor = vom Betrachter weg, rechts */
export const sicht = (A) => {
  const w = (A.regie.pose?.w ?? 0) + Math.PI;
  return { vx: Math.cos(w), vy: Math.sin(w), rx: Math.sin(w), ry: -Math.cos(w) };
};
/** Nummerierte Liste wird anwählbar: Klick spult das Kapitel zu diesem Schritt (Mitte des Abschnitts) und hält dort */
export function schritte(A, li) {
  li.forEach((l, i) => {
    const b = document.createElement('button'), text = l.textContent.trim();
    b.type = 'button';
    b.className = 'schritt';
    b.dataset.auditIgnore = ''; /* liegt absichtlich deckungsgleich über der Zeile */
    b.addEventListener('click', () => {
      A.regie.spule((i + 0.75) / li.length, true);
      A.schmutz = true;
    });
    beiSprache(() => b.setAttribute('aria-label', T('Zum Schritt: ', 'Go to step: ') + (l.querySelector('[data-en]')?.textContent.trim() || text)));
    l.append(b);
  });
}
/** Netz in linke und rechte Hälfte teilen (x < 0 | x > 0) */
export function halbiere(m) {
  const g = m.geometry, I = g.index.array, p = g.attributes.position;
  const h = [[], []];
  for (let i = 0; i < I.length; i += 3) {
    const x = p.getX(I[i]) + p.getX(I[i + 1]) + p.getX(I[i + 2]);
    h[x < 0 ? 0 : 1].push(I[i], I[i + 1], I[i + 2]);
  }
  return h.map((ix) => {
    const q = new THREE.BufferGeometry();
    for (const n in g.attributes) q.setAttribute(n, g.attributes[n]);
    q.setIndex(ix);
    q.computeBoundingSphere();
    q.boundingBox = g.boundingBox;
    const o = new THREE.Mesh(q, m.material);
    o.castShadow = m.castShadow;
    o.receiveShadow = true;
    o.position.copy(m.position);
    m.parent.add(o);
    m.visible = false;
    m.userData.ohneBau = true;
    return o;
  });
}
/** Pfeil der gefahrenen Achse an der Greiferspitze (X rot, Y grün, Z blau wie in der Oberfläche) */
export class Achspfeil {
  constructor(A) {
    this.A = A;
    this.g = new THREE.Group();
    this.f = ['#f0565b', '#2fbf7f', '#4aa8ff'].map((c, i) => {
      const f = new Faden(2, { farbe: new THREE.Color(c), breite: 3.2 }),
        s = new THREE.Mesh(
          new THREE.ConeGeometry(0.0055, 0.016, 20),
          new THREE.MeshBasicMaterial({ color: c, transparent: true, depthWrite: false })
        );
      s.renderOrder = 6;
      this.g.add(f, s);
      return { f, s, k: 0, i };
    });
    A.B.S.add(this.g);
    this.p = new V();
    this.q = new V();
  }
  bild(dt, a, an) {
    const S = this.A.arm.spitze;
    let da = false;
    for (const { f, s, i } of this.f) {
      const x = [a.x, a.y, a.z][i], o = this.f[i];
      o.k = nach(o.k, an ? klemm(Math.abs(x) * 2.2) : 0, 14, dt);
      if (Math.abs(x) > 0.03) o.v = Math.sign(x);
      const zeig = o.k > 0.02;
      f.visible = s.visible = zeig;
      if (!zeig) continue;
      da = true;
      const v = o.v || 1, l = 0.05 + 0.05 * o.k;
      this.p.copy(S);
      this.p.setComponent(i, this.p.getComponent(i) + v * 0.032);
      if (i < 2) this.p.z += 0.012;
      this.q.copy(this.p);
      this.q.setComponent(i, this.q.getComponent(i) + v * l);
      f.setze([this.p.clone(), this.q.clone()]);
      s.position.copy(this.q);
      s.quaternion.setFromUnitVectors(new V(0, 1, 0), new V().setComponent(i, v));
      f.U.uK.value = o.k;
      s.material.opacity = o.k;
    }
    this.g.visible = da;
  }
}

/** Achsenkreuz an der Greiferspitze, erklärt die kartesische Bewegung (User 2026-12-27, Ort:A): alle drei Richtungen zugleich, scheint durch den Arm.
 *  Fein und kurz, nur X, Y, Z als Namen (User 2026-12-28, Achse:C, Badge:C); Z zeigt nach unten, vom Greifer weg, Y bleibt links */
export class Achsenkreuz {
  constructor(A, k, g) {
    this.A = A;
    this.f = ['X', 'Y', 'Z'].map((n, i) => {
      const c = farbe('achse' + n),
        r = new V().setComponent(i, i === 2 ? -1 : 1),
        ende = new V(),
        fein = !!k.achsen, // neben der Weglinie („Warum?“) feiner und ohne Leuchten (User 2026-12-29)
        f = new Faden(2, { farbe: c, breite: fein ? 1 : 1.3, matt: fein, scharf: true, ordnung: 11 }),
        s = new THREE.Mesh(new THREE.ConeGeometry(fein ? 0.0026 : 0.0034, fein ? 0.0085 : 0.0105, 24), new THREE.MeshBasicMaterial({ transparent: true }));
      /* immer vorn und trotzdem in der Tiefe eingetragen: Ohne Tiefentest schreibt WebGL keine Tiefe, dann verschwimmen die Pfeile mit dem Raum dahinter */
      for (const m of [f, s]) m.material.depthFunc = THREE.AlwaysDepth;
      s.material.color = c; // lebt: folgt Hell und Dunkel
      s.renderOrder = 12;
      s.quaternion.setFromUnitVectors(new V(0, 1, 0), r);
      g.add(f, s);
      const G = A.schilder.neu({
        kap: k,
        text: [`<b class="ax-${n.toLowerCase()}">${n}</b>`],
        art: 'kurz',
        ort: () => ende,
        seite: ['u', 'o', 'u'][i],
        schmal: ['u', 'r', 'u'][i],
        rand: 120, // bei 1440 × 900 ragt die Pfeilspitze zeitweise bis 90 px aus dem Fenster
        still: true,
        rang: 4,
        da: () => +(A.regie.quer || A.schilder.passt(G)) // Handy: ragt der Pfeil aus dem Bild, läge der Name sonst auf dem Greifer; breit rückt er am Rand ein
      });
      return { f, s, r, ende, G, vz: i === 2 ? -1 : 1 };
    });
    this.a = new V();
    this.namen = k.achsen;
    if (!k.achsen) return;
    for (const { G } of this.f) G.t.removeAttribute('data-en');
    beiSprache(() => this.f.forEach((_, i) => this.nenne(i)));
  }
  /** k.achsen = je Achse { Richtung (1 oder -1): [deutsch, englisch] } */
  nenne(i) {
    const { G, vz } = this.f[i], n = 'XYZ'[i];
    if (i === 1) G.seite = vz > 0 ? 'r' : 'l'; // neben der Pfeilspitze, darüber stehen die Namen der Gelenke
    G.t.innerHTML = `<b class="ax-${n.toLowerCase()}">${n} ${T(...this.namen[i][vz])}</b>`;
  }
  /** Achse i zeigt ab jetzt in Richtung vz und heißt auch so */
  richte(i, vz) {
    const P = this.f[i];
    if (P.vz === vz) return;
    P.vz = vz;
    P.r.setComponent(i, vz);
    P.s.quaternion.setFromUnitVectors(this.a.set(0, 1, 0), P.r);
    this.nenne(i);
  }
  bild(e, spitze) {
    for (const { f, s, r, ende } of this.f) {
      s.position.copy(spitze).addScaledVector(r, 0.08);
      s.material.opacity = e;
      f.setze([this.a.copy(spitze).addScaledVector(r, 0.012), s.position]).U.uK.value = e;
      ende.copy(s.position).addScaledVector(r, 0.018);
    }
  }
}

const VS = 'varying vec3 vO,vN,vV; varying vec2 vU; void main(){ vO=position; vU=uv; vN=normalMatrix*normal; vec4 q=modelViewMatrix*vec4(position,1.); vV=-q.xyz; gl_Position=projectionMatrix*q; }',
  AUS = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }`;
/** durchscheinender Körper mit eigenem Muster: frag setzt a (Deckung) und c (Farbe) aus p, n, v, u */
export function schein(geo, frag, o = {}) {
  const m = new THREE.Mesh(
    geo,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: o.seite ?? THREE.DoubleSide,
      uniforms: {
        uF: { value: o.farbe || farbe('akzent') },
        uK: { value: o.k ?? 1 },
        uZeit: uni.uZeit,
        uHell: uni.uHell,
        ...(o.u || {})
      },
      vertexShader: VS,
      fragmentShader: `varying vec3 vO,vN,vV; varying vec2 vU; uniform vec3 uF; uniform float uK,uZeit,uHell; ${o.kopf || ''} void main(){ vec3 p=vO,n=normalize(vN),v=normalize(vV); vec2 u=vU; float a=0.; vec3 c=uF; ${frag} gl_FragColor=vec4(c*mix(1.25,.92,uHell),clamp(a*uK,0.,1.));${AUS}`
    })
  );
  m.renderOrder = o.ordnung ?? 3;
  m.userData.ohneBau = true;
  return m;
}
/** Sichtfeld als Pyramide: Spitze oben (Kamera nach unten) oder unten (Sensor nach oben) */
export function sichtfeld(oben, unten, h, o = {}) {
  const g = new THREE.CylinderGeometry(oben, unten, h, 4, 24, true, Math.PI / 4);
  g.rotateX(Math.PI / 2);
  const auf = oben > unten ? 1 : -1;
  return schein(
    g,
    `float h=p.z/${h.toFixed(3)}+.5; ${auf < 0 ? 'h=1.-h;' : ''} float l=smoothstep(.06,0.,abs(fract(h*6.-uZeit*.4)-.5)); float k=smoothstep(.012,.0,abs(fract(u.x*4.+.5)-.5)); a=(.045+.10*l+.30*k)*mix(1.,2.3,uHell)*smoothstep(1.,.15,h);`,
    o
  );
}
/** Wortweise eingeblendeter Satz an einem 3D-Punkt */
export class Worte {
  constructor(A, k, o) {
    this.k = 0;
    this.S = A.schilder.neu({ kap: k, text: [''], still: true, ...o, da: () => this.k });
    this.s = this.S.el.lastElementChild;
    this.s.removeAttribute('data-en');
    this.t = null;
    this.w = [];
    this.n = -1;
  }
  setze(t) {
    if (t === this.t) return;
    this.t = t;
    this.s.innerHTML = t.split(' ').map((w) => `<span class="wort">${w}</span>`).join(' ');
    this.w = [...this.s.children];
    this.n = -1;
  }
  bis(n) {
    if (n === this.n) return;
    this.n = n;
    this.w.forEach((w, i) => w.classList.toggle('da', i < n));
  }
}
/** Untertitel im 3D-Bild: steht fest unten in der Mitte der freien Fläche, statt mit dem Arm zu wandern oder Arm und Person zu verdecken. texte: [Zeichen, de, en]; f: Live-Fenster daneben, seine Fläche zählt nicht mit */
export class Bildtext {
  constructor(A, k, texte, f) {
    const el = this.el = document.createElement('div');
    this.A = A;
    this.k = k;
    this.f = f;
    this.n = -1;
    el.className = 'bildtext';
    el.setAttribute('aria-hidden', 'true'); // dasselbe steht als Schritt im Text
    el.innerHTML = texte.map(([z, de, en]) => `<span><svg class="z" viewBox="0 0 24 24"><use href="#z-${z}"/></svg><span data-en="${en}">${de}</span></span>`).join('');
    for (const s of el.querySelectorAll('[data-en]')) sprachlich(s);
    k.el.querySelector('.griffe').append(el);
  }
  /** Text n zeigen, -1 = keiner */
  zeig(n) {
    if (n === this.n) return;
    this.n = n;
    this.ort = null; // Breite neu messen
    [...this.el.children].forEach((s, i) => s.classList.toggle('da', i === n));
  }
  bild() {
    if (this.n < 0) return;
    const { regie: R } = this.A, F = R.frei, f = this.f, re = f?.zeigt && f.lage === 'neben' && !f.gross ? f.klein.x : F.x + F.w,
      u = F.y + F.h + R.zeile(this.k), ort = [F.x, re, u, R.hud?.y].map(Math.round).join();
    if (ort === this.ort) return;
    this.ort = ort;
    const b = this.el.children[this.n].offsetWidth / 2, x = (F.x + re) / 2, luft = R.quer && R.band ? 30 : 12,
      y = u - luft, hud = R.hud && x + b > R.hud.x - 12 ? R.hud.y - 10 : y; // über der Statusanzeige, wenn beide nicht nebeneinander passen
    this.el.style.transform = `translate(${Math.round(x)}px,${Math.round(Math.min(y, hud))}px) translate(-50%,-100%)`;
  }
}
/** Raum des UX-Labors, in dem die Kamera bleibt: x0, x1, y0, y1, z1 */
export const LABOR = [-2.1, 3.2, -3.2, 2.3, 1.95];
export const GREIFEN = { blau: ['den blauen Würfel', 'the blue cube'], rot: ['das rote Rechteck', 'the red rectangle'], gruen: ['den grünen Zylinder', 'the green cylinder'] };
/** Rückfrage vor dem Greifen als Untertitel, je Teil einer */
export const fragen = (teile) => teile.map((n) => ['chat', `<b>KI</b> fragt: „Soll ich ${GREIFEN[n][0]} greifen?“`, `<b>AI</b> asks: “Shall I grasp ${GREIFEN[n][1]}?”`]);
export const NAMEN = { blau: ['Blauer Würfel', 'Blue cube'], rot: ['Rotes Rechteck', 'Red rectangle'], gruen: ['Grüner Zylinder', 'Green cylinder'] };
/** Ring um ein Teil (mit Fortschritt) und sein Name */
export class Marke {
  constructor(A, k, n, o = {}) {
    this.A = A;
    this.n = n;
    this.k = 0;
    this.a = new Faden(72, { farbe: farbe(o.farbe || 'akzent'), breite: 1.6 });
    this.b = new Faden(72, { farbe: farbe(o.farbe2 || o.farbe || 'akzent'), breite: 4.4 });
    A.B.S.add(this.a, this.b);
    this.p = new V();
    this.s = A.schilder.neu({
      kap: k,
      text: NAMEN[n],
      still: true,
      rand: -14,
      seite: o.seite || 'r',
      schmal: 'o',
      ort: () => {
        const t = A.teile[n];
        return this.p.set(t.p.x, t.p.y, t.p.z + t.h + 0.012);
      },
      da: () => this.k * (o.ohneName || (o.still && !A.regie.quer && o.still()) ? 0 : 1)
    });
  }
  bild(dt, soll, fort = 0, r = 0) {
    const t = this.A.teile[this.n];
    if (!dt && !soll) this.k = 0;
    this.k = nach(this.k, soll * (t.da > 0.5 ? 1 : 0), 12, dt);
    const an = this.k > 0.02;
    this.a.visible = an;
    this.b.visible = an && fort > 0.005;
    if (!an) return;
    const R = (r || t.r + 0.016) + 0.012 * (1 - this.k), m = new V(t.p.x, t.p.y, t.p.z + 0.002);
    this.a.setze(kreis(R, 0, 72, 0, Math.PI * 2, m));
    this.a.U.uK.value = this.k * 0.75;
    if (this.b.visible) {
      this.b.setze(kreis(R, 0, 72, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * klemm(fort), m));
      this.b.U.uK.value = this.k;
    }
  }
}
/** Sehstrahlen der Blick-Brille: je Auge eine Linie zum Ziel, die Augen selbst bleiben unsichtbar */
export class Blick {
  constructor(A, m) {
    this.m = m;
    this.str = [-1, 1].map((s) => {
      const f = new Faden(2, { farbe: farbe('akzent'), breite: 1.8, schweif: 0.09, grundk: 0.42 });
      f.auge = new V(s * 0.0315, 0.027, 0.001);
      A.B.S.add(f);
      return f;
    });
    this.a = new V();
    this.b = new V();
    this.d = new V();
  }
  /** Ziel in Weltkoordinaten ansehen */
  bild(ziel, k, t) {
    for (const f of this.str) {
      f.visible = k > 0.02;
      if (!f.visible) continue;
      this.m.worldToLocal(this.a.copy(ziel));
      this.d.copy(this.a).sub(f.auge).normalize();
      this.b.copy(f.auge).addScaledVector(this.d, 0.036);
      this.m.localToWorld(this.b);
      f.setze([this.b.clone(), ziel.clone()]);
      f.U.uK.value = k * 0.85;
      f.U.uKopf.value = (t * 0.9 % 1.25) * f.laenge;
    }
  }
}
/** Blickspur: letzte Fixationen als Kreise, verbunden durch Sprünge */
export class Spurbild {
  constructor(A, n = 6) {
    this.A = A;
    this.n = n;
    this.L = [];
    this.f = Array.from({ length: n }, () => {
      const f = new Faden(40, { farbe: farbe('akzent'), breite: 1.6 });
      A.B.S.add(f);
      return f;
    });
    this.l = new Faden(n + 1, { farbe: farbe('akzent'), breite: 1.2, grundk: 0.6 });
    A.B.S.add(this.l);
    this.alt = new V();
    this.ruh = 0;
  }
  leer() { this.L.length = 0; }
  bild(p, k, dt, achsen) {
    const weg = this.alt.distanceTo(p);
    this.alt.lerp(p, 1 - Math.exp(-dt * 20));
    if (weg < 0.02) {
      this.ruh += dt;
      if (this.ruh > 0.14) {
        const l = this.L[this.L.length - 1];
        if (!l || l.p.distanceTo(p) > 0.035) {
          this.L.push({ p: p.clone(), d: 0.1 });
          if (this.L.length > this.n) this.L.shift();
        } else {
          l.d = Math.min(2, l.d + dt);
          l.p.lerp(p, 0.1);
        }
      }
    } else this.ruh = 0;
    const [x, y] = achsen || [new V(1, 0, 0), new V(0, 1, 0)];
    this.f.forEach((f, i) => {
      const o = this.L[i];
      f.visible = !!o && k > 0.02;
      if (!f.visible) return;
      const r = 0.007 + 0.009 * Math.sqrt(o.d), P = [];
      for (let j = 0; j < 40; j++) {
        const w = j / 39 * 6.2832;
        P.push(new V().copy(o.p).addScaledVector(x, Math.cos(w) * r).addScaledVector(y, Math.sin(w) * r));
      }
      f.setze(P);
      f.U.uK.value = k * (0.25 + 0.6 * (i + 1) / this.L.length);
    });
    this.l.visible = this.L.length > 1 && k > 0.02;
    if (this.l.visible) {
      this.l.setze([...this.L.map((o) => o.p), p]);
      this.l.U.uK.value = k * 0.5;
    }
  }
}
void stufe;
void T;
/** Zeigefinger einer durchscheinenden Hand, der Punkte auf einer Fläche antippt */
export class Finger {
  constructor(A, H, eltern, { dreh, normal, reihe = 'ZYX', weg = 0.022 }) {
    this.A = A;
    this.H = H;
    this.n = normal;
    this.weg = weg;
    H.pose('zeigen');
    this.w0 = Array.from(H.winkel);
    this.w = new Float32Array(21);
    H.rotation.set(...dreh, reihe);
    eltern.add(H);
    this.v = new V();
    this.p = new V();
    this.erst = true;
    this.messe();
  }
  messe() {
    const H = this.H;
    H.updateWorldMatrix(true, true);
    H.spitze.z.getWorldPosition(this.v);
    H.worldToLocal(this.v);
    this.v.applyEuler(H.rotation);
  }
  bild(ziel, druck, dt, t) {
    const w = this.w;
    w.set(this.w0);
    w[6] += druck * 5;
    w[7] += druck * 4;
    w[0] += Math.sin(t * 0.9) * 1.5;
    this.H.stelle(w);
    this.messe();
    const d = this.weg * (1 - druck) + 0.0016;
    if (this.erst) {
      this.p.copy(ziel);
      this.erst = false;
    } else this.p.lerp(ziel, 1 - Math.exp(-dt * 11));
    this.H.position.copy(this.p).sub(this.v).addScaledVector(this.n, d);
    this.H.updateWorldMatrix(true, true);
  }
  nah(ziel) { return this.p.distanceTo(ziel); }
}
/** Zielkreuz am Greifer: Pfeile (verschieben) oder Ringe (drehen) in den Achsfarben der Oberfläche */
export class Zielkreuz {
  constructor(A, eltern) {
    this.g = new THREE.Group();
    (eltern || A.B.S).add(this.g);
    this.k = 0;
    this.t = 1;
    this.r = 0;
    const F = ['#f0565b', '#2fbf7f', '#4aa8ff'].map((c) => new THREE.Color(c));
    this.pf = F.map((c, i) => {
      const f = new Faden(2, { farbe: c, breite: 3.4 }),
        s = new THREE.Mesh(
          new THREE.ConeGeometry(0.006, 0.018, 24),
          new THREE.MeshBasicMaterial({ color: c, transparent: true, depthWrite: false })
        );
      s.renderOrder = 6;
      const a = new V().setComponent(i, 1);
      f.setze([a.clone().multiplyScalar(0.016), a.clone().multiplyScalar(0.092)]);
      s.position.copy(a).multiplyScalar(0.099);
      s.quaternion.setFromUnitVectors(new V(0, 1, 0), a);
      this.g.add(f, s);
      return { f, s, a };
    });
    this.ri = F.map((c, i) => {
      const f = new Faden(72, { farbe: c, breite: 3 }), P = kreis(0.074, 0, 72);
      for (const p of P) i === 0 ? p.set(0, p.x, p.y) : i === 1 ? p.set(p.x, 0, p.y) : 0;
      f.setze(P);
      this.g.add(f);
      return f;
    });
    this.an = -1;
  }
  bild(p, w, k, dreh, dt, achse = -1) {
    this.k = nach(this.k, k, 12, dt);
    this.t = nach(this.t, dreh ? 0 : 1, 12, dt);
    this.g.visible = this.k > 0.02;
    if (!this.g.visible) return;
    this.g.position.copy(p);
    this.g.rotation.z = w;
    const a = this.k * this.t, b = this.k * (1 - this.t), h = (i) => (achse < 0 ? 0.85 : achse === i ? 1 : 0.35);
    this.pf.forEach(({ f, s }, i) => {
      f.U.uK.value = a * h(i);
      s.material.opacity = a * h(i);
      f.visible = s.visible = a > 0.02;
    });
    this.ri.forEach((f, i) => {
      f.U.uK.value = b * h(i);
      f.visible = b > 0.02;
    });
  }
}
/** Vorhängeschloss: das Zeichen für das Steuerungsrecht (Control-Lock). Vorderseite −y; auf(soll, dt): 1 = offen und grün, 0 = zu und grau */
export function schloss() {
  const g = new THREE.Group(), ak = farbe('akzent'), grau = new THREE.Color('#79858a'), R = 0.0135, H = 0.036,
    lack = new THREE.MeshPhysicalMaterial({ roughness: 0.34, clearcoat: 0.7, clearcoatRoughness: 0.2, metalness: 0.25 }),
    stahl = new THREE.MeshPhysicalMaterial({ color: '#dfe6e8', metalness: 1, roughness: 0.24 }),
    dunkel = new THREE.MeshStandardMaterial({ color: '#0c1012', roughness: 0.6 }),
    leib = new THREE.Mesh(rund(0.046, 0.017, H, 0.0055, 5), lack),
    loch = new THREE.Mesh(new THREE.CylinderGeometry(0.0046, 0.0046, 0.0012, 32), dunkel),
    schlitz = new THREE.Mesh(new THREE.BoxGeometry(0.0034, 0.0012, 0.011), dunkel),
    buegel = new THREE.Group();
  /* linker Schenkel kurz, rechter lang: Angehoben steht nur der rechte noch im Schloss, um ihn schwenkt der Bügel auf */
  const weg = [[-R, -0.003], [-R, 0.004], [-R, 0.010]];
  for (let i = 1; i < 12; i++) weg.push([-Math.cos(Math.PI * i / 12) * R, 0.010 + Math.sin(Math.PI * i / 12) * R]);
  weg.push([R, 0.010], [R, -0.004], [R, -0.022]);
  const linie = new THREE.CatmullRomCurve3(weg.map(([x, z]) => new V(x - R, 0, H + z)), false, 'centripetal');
  buegel.add(new THREE.Mesh(new THREE.TubeGeometry(linie, 90, 0.0032, 16), stahl));
  buegel.position.x = R;
  loch.position.set(0, -0.0087, 0.021);
  schlitz.position.set(0, -0.0087, 0.0155);
  g.add(leib, buegel, loch, schlitz);
  g.traverse((o) => {
    o.userData.ohneBau = true;
    o.castShadow = !!o.isMesh;
  });
  lack.emissive = ak;
  g.offen = 0;
  g.auf = (soll, dt) => {
    const k = g.offen = nach(g.offen, soll, 7, dt);
    buegel.position.z = k * 0.0125;
    buegel.rotation.z = -k * 0.62;
    lack.color.copy(grau).lerp(ak, k);
    lack.emissiveIntensity = 0.42 * k;
  };
  g.auf(0, 1);
  return g;
}
