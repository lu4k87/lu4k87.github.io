// Schablone: drei Ausschnitte in der Arbeitsfläche, in die Würfel, Quader und Zylinder genau hineinpassen (kleines Pick & Place zum Mitmachen).
// Außerhalb der Geräte-Kapitel sind sie zu: Dann liegt wieder die volle Scheibe. Beim Öffnen sinken die Böden ab, die Gravur läuft darauf weiter.
import * as THREE from 'three';
import { LOCH, farbe, leuchtband, metall, uni } from './buehne.js';
import { RUHIG, anteil, klemm, nach, sanft, stufe, winkelnah } from './hilfe.js';
const TAU = Math.PI * 2;
/** Tiefe der Ausschnitte, Fase an der Kante, Radius der Ecken (m) */
export const TIEF = 0.014;
const FASE = 0.0012, ECKE = 0.004;
/** Ausschnitt je Teil: Mitte, Drehung und Maße mit 1 mm Luft je Seite · sym: um diesen Winkel gedreht passt die Form wieder (0 = immer) · r: Platzbedarf */
export const FORM = {
  blau: { x: 0.305, y: 0.075, w: 0.24, b: 0.042, l: 0.042, sym: Math.PI / 2, r: 0.03 },
  rot: { x: 0.255, y: 0.185, w: 0.63, b: 0.042, l: 0.082, sym: Math.PI, r: 0.046 },
  gruen: { x: 0.165, y: 0.265, w: 0, rund: 0.0235, sym: 0, r: 0.0235 }
};
/** Oberseite des runden Labortischs (tools/landing/rundtisch.mjs, OBEN) */
export const TISCH = -0.004;
/** Startplätze gegenüber · Plätze im Ausschnitt, beides als [x, y, Drehung, z] */
export const START = { blau: [0.30, -0.10, -0.2, 0], rot: [0.24, -0.205, -0.65, 0], gruen: [0.155, -0.275, 0, 0] };
export const SITZ = Object.fromEntries(Object.entries(FORM).map(([n, f]) => [n, [f.x, f.y, f.w, -TIEF]]));
/** So nah am eigenen Ausschnitt setzt „Loslassen“ das Teil ein (m) */
const FANG = 0.06;

/** Umriss eines Ausschnitts gegen den Uhrzeigersinn, um d nach außen versetzt; ganz = in den Koordinaten der Scheibe */
function umriss(f, d, ganz = true) {
  const P = [];
  if (f.rund) for (let i = 0; i < 72; i++) P.push([Math.cos(i / 72 * TAU) * (f.rund + d), Math.sin(i / 72 * TAU) * (f.rund + d)]);
  else [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([a, b], j) => {
    for (let i = 0; i <= 9; i++) {
      const w = (j + i / 9) * Math.PI / 2;
      P.push([a * (f.b / 2 - ECKE) + Math.cos(w) * (ECKE + d), b * (f.l / 2 - ECKE) + Math.sin(w) * (ECKE + d)]);
    }
  });
  const c = ganz ? Math.cos(f.w) : 1, s = ganz ? Math.sin(f.w) : 0;
  return P.map(([x, y]) => new THREE.Vector2(x * c - y * s + (ganz ? f.x : 0), x * s + y * c + (ganz ? f.y : 0)));
}
const flaeche = (P) => new THREE.ShapeGeometry(new THREE.Shape(P));
/** Band zwischen zwei Umrissen gleicher Punktzahl; n(i) = Normale am Punkt i */
function band(A, za, B, zb, n) {
  const p = [], q = [], I = [], N = A.length;
  for (let i = 0; i < N; i++) {
    p.push(A[i].x, A[i].y, za, B[i].x, B[i].y, zb);
    const v = n(i);
    q.push(...v, ...v);
    const a = i * 2, b = (i + 1) % N * 2;
    I.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(q, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(N * 4), 2));
  g.setIndex(I);
  return g;
}
/** Scheibe mit den drei Löchern: Rand der vollen Scheibe (gleiche Normalen), dazu eine neue Oberseite */
function gelocht(voll) {
  const p = voll.attributes.position, I = voll.index.array, r = (i) => Math.hypot(p.getX(i), p.getY(i)), rand = [];
  let oben = 0;
  for (let i = 0; i < p.count; i++) if (p.getZ(i) > -1e-6) oben = Math.max(oben, r(i));
  for (let i = 0; i < I.length; i += 3) if (Math.min(r(I[i]), r(I[i + 1]), r(I[i + 2])) > oben / 2) rand.push(I[i], I[i + 1], I[i + 2]);
  /* dieselben 256 Punkte wie der Rand: sonst blitzt der Boden durch feine Spalten */
  const s = new THREE.Shape(Array.from({ length: 256 }, (_, i) => new THREE.Vector2(Math.sin(i / 256 * TAU) * oben, -Math.cos(i / 256 * TAU) * oben)));
  for (const f of Object.values(FORM)) s.holes.push(new THREE.Path(umriss(f, FASE).reverse()));
  const o = new THREE.ShapeGeometry(s), g = new THREE.BufferGeometry();
  for (const [n, k] of [['position', 3], ['normal', 3], ['uv', 2]]) g.setAttribute(n, new THREE.Float32BufferAttribute([...voll.attributes[n].array, ...o.attributes[n].array], k));
  g.setIndex([...rand, ...Array.from(o.index.array, (i) => i + p.count)]);
  return g;
}
/** Schatten der Kante auf dem Boden des Ausschnitts: aus dem Abstand zum Rand gerechnet, ohne Korn und ohne eigene Schattenkarte */
function dunkel(f, sonne) {
  const s = new THREE.Vector2(sonne.x / sonne.z, sonne.y / sonne.z).rotateAround(new THREE.Vector2(), -f.w);
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uT: { value: 0 },
      uMass: { value: f.rund ? new THREE.Vector2(f.rund, f.rund) : new THREE.Vector2(f.b / 2, f.l / 2) },
      uRund: { value: f.rund || ECKE },
      uSonne: { value: s },
      uHell: uni.uHell,
      uWeg: uni.uWeg,
      uDa: uni.uDa
    },
    vertexShader: 'varying vec2 p; varying vec3 vWm; void main(){ p=position.xy; vWm=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 p; varying vec3 vWm; uniform vec2 uMass,uSonne; uniform float uT,uRund,uHell,uWeg,uDa;
    float ab(vec2 q){ vec2 d=abs(q)-uMass+uRund; return length(max(d,0.))+min(max(d.x,d.y),0.)-uRund; }
    void main(){ ${LOCH('vWm')} float a=max(exp(ab(p)/.0055)*.6,smoothstep(-.002,.002,ab(p+uSonne*uT))*.78); gl_FragColor=vec4(0.,0.,0.,a*min(1.,uT/.006)*mix(1.,.62,uHell)); }`
  });
}
/** Drehung w so ergänzen, dass die Form (Drehung ziel, Symmetrie sym) passt, mit dem kleinsten Weg */
export const passend = (ziel, w, sym) => {
  if (!sym) return w;
  const z = winkelnah(ziel, w);
  return z + Math.round((w - z) / sym) * sym;
};

/** Ein Ausschnitt: Boden in voller Tiefe, Schatten der Kante, Leuchtrand (endet um rand vor der Kante, m), Fase und Wand */
export function ausschnitt(f, boden, wand, sonne, rand = 0.0036) {
  const a = umriss(f, FASE), b = umriss(f, 0), ein = (j) => new THREE.Vector2().subVectors(b[j], a[j]).normalize(), W = Math.SQRT1_2,
    s = {
      boden: new THREE.Mesh(flaeche(b), boden), schatten: new THREE.Mesh(flaeche(umriss(f, 0, false)), dunkel(f, sonne)),
      rand: new THREE.Mesh(band(umriss(f, rand), 0.0005, umriss(f, 0.0019), 0.0005, () => [0, 0, 1]), leuchtband())
    };
  s.boden.receiveShadow = true;
  s.boden.position.z = -TIEF;
  s.schatten.position.set(f.x, f.y, 0.0003 - TIEF);
  s.schatten.rotation.z = f.w;
  s.schatten.material.uniforms.uT.value = TIEF;
  s.schatten.renderOrder = 1;
  s.rand.renderOrder = 2;
  s.rand.material.uniforms.uGrundk.value = 1;
  s.alle = [
    s.boden, s.schatten, s.rand,
    new THREE.Mesh(band(a, 0, b, -FASE, (j) => [ein(j).x * W, ein(j).y * W, W]), wand),
    new THREE.Mesh(band(b, -FASE, b, -TIEF - 0.001, (j) => [ein(j).x, ein(j).y, 0]), wand)
  ];
  return s;
}
/** Dieselben Löcher für einen fertigen Tisch ohne eigenes Netz: Abstand (GLSL, m) des Punkts p (vec2) zum nächsten Ausschnitt, innen negativ. Die Kante liegt mitten unter der Fase, damit keine Fuge bleibt */
export const lochRand = (p) => Object.values(FORM).map((f) => {
  const z = (x) => x.toFixed(6), q = `(${p}-vec2(${z(f.x)},${z(f.y)}))`, c = z(Math.cos(f.w)), s = Math.sin(f.w);
  return f.rund ? `length(${q})-${z(f.rund + FASE / 2)}`
    : `length(max(abs(mat2(${c},${z(-s)},${z(s)},${c})*${q})-vec2(${z(f.b / 2 - ECKE)},${z(f.l / 2 - ECKE)}),0.))-${z(ECKE + FASE / 2)}`;
}).reduce((a, b) => `min(${a},${b})`);
/** Löcher in die gebackene Tischplatte der Welt w: nur ihre Oberseite, die Unterseite bleibt zu. offen: { value: 0 | 1 } */
export function lochTisch(w, offen = { value: 1 }) {
  w.g.traverse(({ material: m }) => {
    if (!m || m.transparent || m.map) return;
    const vorher = m.onBeforeCompile, name = m.customProgramCacheKey();
    m.onBeforeCompile = (s, R) => {
      vorher(s, R);
      s.uniforms.uLoch = offen;
      s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float uLoch;\nvoid main() {')
        .replace('#include <color_fragment>', `if(uLoch>.5&&abs(vWe.z-(${TISCH}))<.002){ float d=${lochRand('vWe.xy')}; diffuseColor.a*=clamp(d/max(fwidth(d),1e-6)+.5,0.,1.); if(diffuseColor.a<=0.) discard; }\n #include <color_fragment>`);
    };
    m.alphaToCoverage = true; // glatte Kante wie bei einem echten Netz
    m.customProgramCacheKey = () => name + '|schablone';
  });
}

export class Schablone {
  constructor(A) {
    const { B } = this.A = A, g = this.g = new THREE.Group(), wand = metall({ f: 'metall2', r: 0.34 }, 0);
    this.voll = B.innen.geometry;
    this.loch = gelocht(this.voll);
    this.offen = false; // das Kapitel hat Ausschnitte
    this.auf = 0;
    this.vor = true; // die Vorführung führt den Arm, nicht der Besucher
    this.gesperrt = null; // eben eingesetzt: erst nach dem Anheben wieder greifbar
    this.falsch = null;
    this.hoerer = [];
    this.name = new Map(Object.entries(A.teile).map(([n, t]) => [t, n]));
    this.S = this.schneide(g, B.mInnen, wand);
    B.buehne.add(g);
  }
  schneide(g, boden, wand, rand) {
    return Object.entries(FORM).map(([n, f], i) => {
      const s = ausschnitt(f, boden, wand, this.A.B.sonne.position, rand);
      g.add(...s.alle);
      return { n, f, i, ...s, k: 0 };
    });
  }
  /** Dieselben Ausschnitte im Tisch der Welt w (Kapitel mit schablone: 'tisch'). Vor dem ersten Zeichnen der Welt aufrufen */
  imTisch(w) {
    const stoff = (c, r, m) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }), g = new THREE.Group(), loch = { value: 0 }, S = this.schneide(g, stoff('#3a4048', 0.6, 0.2), stoff('#8d949c', 0.38, 0.85), 0.006);
    lochTisch(w, loch);
    /* Schatten und Kontur gehören zum Raum: Sie kommen und gehen mit seiner Welle, nicht mit der Bühne */
    for (const s of S) for (const m of [s.schatten.material, s.rand.material]) Object.assign(m.uniforms, { uWeg: w.u.uInnen, uDa: w.u.uRadius });
    g.position.z = TISCH;
    g.visible = false; // bis bild() sie zeigt
    this.A.B.S.add(g);
    this.tisch = { g, S, w, loch, auf: 0, warte: 0 };
  }
  /** Programme vorab übersetzen, dann warten sie unsichtbar */
  async waerme() {
    await this.A.B.waerme([this.g]);
    this.g.visible = this.auf > 0;
  }
  /** Das Teil n steckt in seinem Ausschnitt */
  sitzt(n) {
    const t = this.A.teile[n], f = FORM[n];
    return !!t && t !== this.A.F.teil && !t.wohin && t.soll > 0 && t.p.z < -TIEF / 2 && Math.hypot(t.p.x - f.x, t.p.y - f.y) < 0.002;
  }
  /** Teile, die noch nicht sitzen */
  fehlt() { return Object.keys(FORM).filter((n) => !this.sitzt(n) && (this.A.teile[n].soll || this.A.teile[n].wohin)); }
  /** Alle Teile lösen sich auf und stehen wieder am Start */
  zurueck(wo) { for (const n in FORM) this.A.teile[n].nach(...(wo[n] || SITZ[n])); }
  /** Nächstes Teil unter der Spitze p: zuerst eines, das noch fehlt */
  naechstes(p, alle = true) {
    let b = null, e = 9;
    for (const n in FORM) {
      const t = this.A.teile[n], l = Math.hypot(t.p.x - p.x, t.p.y - p.y), s = this.sitzt(n);
      if (t.da < 0.5 || t.wohin || t === this.A.F.teil || (s && !alle)) continue;
      const w = l + (s && l > 0.03 ? 1 : 0);
      if (w < e) {
        e = w;
        b = t;
      }
    }
    return b;
  }
  /** Steht die Spitze p genau über einem Teil, das schon sitzt? */
  sitztUnter(p) { return Object.keys(FORM).some((n) => this.sitzt(n) && Math.hypot(FORM[n].x - p.x, FORM[n].y - p.y) < 0.025); }
  /** Wo „Loslassen“ das Teil t hinlegt: im eigenen Ausschnitt, sonst auf der freien Fläche; null = dort passt es nicht */
  ablage(t, x, y, w) {
    if (!this.offen) return [x, y, w, 0];
    const n = this.name.get(t), f = FORM[n];
    if (Math.hypot(x - f.x, y - f.y) < FANG) return [f.x, f.y, passend(f.w, w, f.sym), -TIEF];
    for (const m in FORM) {
      const o = this.A.teile[m], g = FORM[m];
      if (Math.hypot(x - g.x, y - g.y) < g.r + t.r || (o !== t && o.da > 0.5 && Math.hypot(x - o.p.x, y - o.p.y) < o.r + t.r + 0.004)) {
        this.falsch = { n: m, bis: this.A.zeit + 2.4, frei: Math.hypot(x - g.x, y - g.y) < g.r + t.r && !this.sitzt(m) };
        return null;
      }
    }
    return [x, y, w, 0];
  }
  /** Fügehilfe: Sinkt die Greiferspitze (Ziel p, Drehung w), zieht sie ein Trichter genau über das Teil bzw. seinen Ausschnitt. Beim Aufsetzen saugt sie an, im Ausschnitt lässt sie los.
   *  u: gewünschte Geschwindigkeit (null: p ist ein Ort, z. B. beim Ziehen am Controller) · quer: Die Eingabe kennt nur quer und hoch, die Tiefe kommt von hier. Ändert p, setzt F.unten, liefert w */
  fuehre(p, w, { u, dt, quer }) {
    const { F, teile } = this.A, t = F.teil;
    if (!this.offen) return w;
    const n = t && this.name.get(t), f = t ? FORM[n] : null, q = t ? null : this.naechstes(p), x = f ? f.x : q?.p.x, y = f ? f.y : q?.p.y, sinkt = !u || u.z < -1e-3,
      auf = (rate) => (u ? 1 - Math.exp(-dt * rate) : 1);
    let boden = t ? t.h + 0.002 : 0.006;
    if (t || q) {
      if (quer) {
        const a = (x - p.x) * quer.x + (y - p.y) * quer.y, b = (y - p.y) * quer.x - (x - p.x) * quer.y, s = (1 - stufe(Math.abs(a), 0.03, 0.11)) * auf(5);
        p.x -= quer.y * b * s;
        p.y += quer.x * b * s;
      }
      const ziel = t ? t.h : q.p.z + q.h, wz = t ? passend(f.w - t.dw, w, f.sym) : w, steckt = t && t.m.position.z < -0.001;
      const hilfe = sinkt ? (1 - stufe(Math.hypot(x - p.x, y - p.y), 0.012, 0.05)) * (1 - stufe(p.z - ziel, 0.03, 0.1)) : 0, k = steckt ? 1 : hilfe * (u ? 1 - Math.exp(-dt * 13 * hilfe) : 1);
      p.x += (x - p.x) * k;
      p.y += (y - p.y) * k;
      w += (wz - w) * (u || steckt ? k : 1 - Math.exp(-dt * 13 * hilfe));
      const ab = Math.hypot(F.p.x - x, F.p.y - y);
      if (t && ab < 0.0035 && Math.hypot(p.x - x, p.y - y) < 0.0035 && Math.abs(F.w - wz) < 0.02) {
        boden = t.h - TIEF + 0.0005;
        if (F.p.z < boden + 0.0025) this.setze(n);
      } else if (q) {
        if (ab < 0.02) boden = ziel + 0.001;
        if (q !== this.gesperrt && sinkt && ab < 0.005 && F.p.z < ziel + 0.004) F.greife(q);
      }
    }
    /* über andere Teile steigt der Greifer hinweg, statt hindurchzufahren */
    for (const m in teile) {
      const o = teile[m];
      if (o === t || o === q || o.da < 0.5) continue;
      const nah = 1 - stufe(Math.hypot(p.x - o.p.x, p.y - o.p.y) - o.r - (t ? t.r : 0.012), 0.002, 0.024);
      boden = Math.max(boden, (o.p.z + o.h + (t ? t.h : 0) + 0.003) * nah);
    }
    F.unten = boden;
    /* über einem fremden Ausschnitt abgesetzt: sagen, wohin er gehört */
    if (t && sinkt && F.p.z < t.h + 0.006) for (const m in FORM) if (m !== n && Math.hypot(p.x - FORM[m].x, p.y - FORM[m].y) < 0.032) this.falsch = { n: m, bis: this.A.zeit + 1.2, frei: true };
    return w;
  }
  /** Teil n rastet in seinem Ausschnitt ein */
  setze(n) {
    const { F, teile } = this.A, t = teile[n], f = FORM[n];
    if (F.teil !== t) return;
    F.loese();
    t.p.set(f.x, f.y, -TIEF);
    t.w = passend(f.w, t.w, f.sym);
    this.gesperrt = t;
  }
  bild(dt) {
    const { A } = this, k = A.regie.kap[A.akt], R = document.documentElement.classList, sofort = RUHIG || A.pause || R.contains('geschnitten');
    this.offen = !!k.schablone;
    if (this.kap !== k) {
      this.kap = k;
      this.vor = true;
      this.falsch = this.gesperrt = this.trug = null;
    }
    const T = this.tisch, tisch = k.schablone === 'tisch';
    this.oeffne(this, this.offen && !tisch, sofort || !A.B.buehne.visible, dt);
    const an = this.auf > 0;
    if (this.g.visible !== an) {
      this.g.visible = an;
      A.B.innen.geometry = an ? this.loch : this.voll;
    }
    if (T) {
      this.oeffne(T, tisch, sofort || !T.w.g.visible, dt);
      T.loch.value = +(T.g.visible = T.auf > 0 && T.w.g.visible);
    }
    if (this.falsch && (A.zeit > this.falsch.bis || !this.offen)) this.falsch = null;
    const t = this.gesperrt;
    if (t && (A.F.p.z > t.p.z + t.h + 0.03 || Math.hypot(A.F.p.x - t.p.x, A.F.p.y - t.p.y) > 0.04)) this.gesperrt = null;
    /* aus der Hand in den Ausschnitt: Auftrag (auftrag.js) sagt Bescheid */
    const teil = A.F.teil, n = this.trug && this.trug !== teil && this.name.get(this.trug);
    this.trug = teil;
    if (n && this.offen && this.sitzt(n)) for (const f of this.hoerer) f(n);
    if (an) this.zeige(this, 0, sofort, dt);
    if (T?.g.visible) this.zeige(T, TISCH, sofort, dt);
  }
  /** Ein Satz Ausschnitte geht auf oder zu: erst lösen sich die Teile auf, dann heben sich die Böden */
  oeffne(o, offen, sofort, dt) {
    o.warte = offen ? 0 : Math.min(1, (o.warte || 0) + dt);
    if (sofort) o.auf = +offen;
    else if (offen || o.warte > 0.3) o.auf = klemm(o.auf + (offen ? dt : -dt) / 1.1);
  }
  /** Böden und Konturen; z = Oberseite der Fläche: Die Teile stehen immer gleich tief, gemessen ab 0 */
  zeige(o, z, sofort, dt) {
    const { A } = this, dran = this.offen ? this.dran() : null, ganz = TIEF + z;
    for (const s of o.S) {
      const tief = ganz * sanft(anteil(o.auf, s.i * 0.16, s.i * 0.16 + 0.68)), falsch = this.falsch?.n === s.n, u = s.rand.material.uniforms;
      s.boden.position.z = -tief;
      s.schatten.position.z = 0.0003 - tief;
      s.schatten.material.uniforms.uT.value = tief;
      /* Kontur: ruhig = frei, hell und pulsierend = hier geht es hin, leise = besetzt, rot = passt nicht */
      const soll = falsch ? 1.1 : this.sitzt(s.n) ? 0.1 : dran === s.n ? 0.95 + (sofort ? 0 : 0.35 * Math.sin(A.zeit * 4)) : z ? 0.7 : 0.42; // auf dem hellen Tisch kräftiger
      s.k = sofort ? soll : nach(s.k, soll, 9, dt);
      u.uK.value = s.k * tief / ganz;
      u.uF.value = farbe(falsch ? 'rot' : 'akzent');
    }
  }
  /** Ausschnitt, der als Nächstes dran ist: der des Teils in der Hand */
  dran() { return this.A.F.teil ? this.name.get(this.A.F.teil) : null; }
}
