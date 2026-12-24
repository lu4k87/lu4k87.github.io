// Gemeinsames der Steuerungskapitel: Hände, Richtungen aus Sicht des Betrachters, Achspfeil am Greifer
import * as THREE from 'three';
import { ladeHand } from '../hand.js';
import { tiefe } from '../stoffe.js';
import { Faden, kreis } from '../faden.js';
import { farbe, uni } from '../buehne.js';
import { klemm, nach, stufe, T, beiSprache } from '../hilfe.js';
export const V = THREE.Vector3;
export async function hand(A, o = {}) {
  const h = await ladeHand(A.basis, o);
  A.haende.push(h);
  h.zeige = (k) => {
    h.visible = k > 0.01;
    h.stoff.uniforms.uDeck.value = k;
    h.linien.material.opacity = 0.5 * k;
    h.gelenke.material.opacity = 0.95 * k;
  };
  h.traverse((x) => {
    x.userData.ohneBau = true;
  });
  h.zeige(0);
  return h;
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
/** Raum des UX-Labors, in dem die Kamera bleibt: x0, x1, y0, y1, z1 */
export const LABOR = [-2.1, 3.2, -3.2, 2.3, 1.95];
export const NAMEN = { blau: 'blue cube', rot: 'red rectangle', gruen: 'green cylinder' };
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
      text: [NAMEN[n]],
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
/** Blick-Brille mit zwei Augen, die ein Ziel ansehen, und je einem Sehstrahl */
export class Blick {
  constructor(A, m) {
    this.A = A;
    this.m = m;
    this.augen = [-1, 1].map((s) => {
      const g = new THREE.SphereGeometry(0.0118, 48, 32),
        o = schein(
          g,
          `vec3 o=normalize(p); float w=acos(clamp(-o.y,-1.,1.)),f=pow(1.-abs(dot(n,v)),2.2),x=atan(o.z,o.x); c=mix(uF*.35,uF*1.25,f); a=.12+.7*f; float iris=smoothstep(.52,.49,w),pup=smoothstep(.215,.195,w),st=.5+.5*sin(x*34.+sin(x*7.)*3.); c=mix(c,uF*(.30+.85*st*smoothstep(.2,.42,w)),iris); a=mix(a,.96,iris); c+=uF*smoothstep(.028,.0,abs(w-.50))*.9; c=mix(c,vec3(.001),pup); a=mix(a,1.,pup); float k=smoothstep(.016,.0,abs(w-.262)); c=mix(c,vec3(1.),k*.9); for(int i=0;i<4;i++){ float q=float(i)*1.5708+.785; vec3 l=normalize(vec3(cos(q)*.26,-1.,sin(q)*.26)); float d=length(o-l); c=mix(c,vec3(1.2),smoothstep(.05,.02,d)); }`,
          { ordnung: 4, seite: THREE.FrontSide }
        );
      o.position.set(s * 0.0315, 0.027, 0.001);
      const tief = new THREE.Mesh(g, tiefe(o.material.uniforms.uK));
      tief.scale.setScalar(0.985);
      tief.renderOrder = 3;
      tief.userData.ohneBau = true;
      o.add(tief);
      m.add(o);
      return o;
    });
    this.str = [0, 1].map(() => {
      const f = new Faden(2, { farbe: farbe('akzent'), breite: 1.8, schweif: 0.09, grundk: 0.42 });
      A.B.S.add(f);
      return f;
    });
    this.a = new V();
    this.b = new V();
    this.q = new THREE.Quaternion();
    this.d = new V();
    this.V0 = new V(0, -1, 0);
  }
  /** Ziel in Weltkoordinaten ansehen */
  bild(ziel, k, t) {
    this.augen.forEach((o, i) => {
      this.m.worldToLocal(this.a.copy(ziel));
      this.d.copy(this.a).sub(o.position).normalize();
      o.quaternion.setFromUnitVectors(this.V0, this.d);
      o.material.uniforms.uK.value = k;
      o.visible = k > 0.01;
      const f = this.str[i];
      f.visible = k > 0.02;
      if (!f.visible) return;
      this.b.copy(o.position).addScaledVector(this.d, 0.036);
      this.m.localToWorld(this.b);
      f.setze([this.b.clone(), ziel.clone()]);
      f.U.uK.value = k * 0.85;
      f.U.uKopf.value = (t * 0.9 % 1.25) * f.laenge;
    });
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
    this.H.gelenkeNeu();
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
/** Vorhängeschloss: das Zeichen für das Steuerungsrecht (Control-Lock) */
export function schloss() {
  const g = new THREE.Group(),
    f = farbe('akzent'),
    m = new THREE.MeshPhysicalMaterial({ roughness: 0.3, clearcoat: 0.6, metalness: 0.2, emissiveIntensity: 0.55 });
  m.color = f;
  m.emissive = f;
  const s = new THREE.Shape(), b = 0.0125, h = 0.010, r = 0.0035;
  s.moveTo(-b + r, -h);
  s.lineTo(b - r, -h);
  s.quadraticCurveTo(b, -h, b, -h + r);
  s.lineTo(b, h - r);
  s.quadraticCurveTo(b, h, b - r, h);
  s.lineTo(-b + r, h);
  s.quadraticCurveTo(-b, h, -b, h - r);
  s.lineTo(-b, -h + r);
  s.quadraticCurveTo(-b, -h, -b + r, -h);
  const k = new THREE.Mesh(
    new THREE.ExtrudeGeometry(
      s,
      {
        depth: 0.007,
        bevelEnabled: true,
        bevelThickness: 0.0012,
        bevelSize: 0.0012,
        bevelSegments: 4,
        curveSegments: 8
      }
    ),
    m
  );
  k.geometry.translate(0, 0, -0.0035);
  k.rotation.x = Math.PI / 2;
  const c = new THREE.CatmullRomCurve3(
    [
      [-0.008, 0.008],
      [-0.008, 0.016],
      [-0.0055, 0.0215],
      [0, 0.0235],
      [0.0055, 0.0215],
      [0.008, 0.016],
      [0.008, 0.008]
    ].map(
      ([x, z]) => new V(x, 0, z)
    )
  ),
    q = new THREE.Mesh(
      new THREE.TubeGeometry(c, 40, 0.0019, 12),
      new THREE.MeshPhysicalMaterial({ color: '#e8eeee', metalness: 1, roughness: 0.22 })
    ),
    l = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0026, 0.0026, 0.012, 20),
      new THREE.MeshBasicMaterial({ color: '#04211c' })
    );
  g.add(k, q, l);
  g.traverse((o) => {
    o.userData.ohneBau = true;
  });
  return g;
}
