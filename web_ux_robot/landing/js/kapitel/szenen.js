// Sechs Szenen: die Bühne löst sich in einer Kugelwelle auf, die echte Szene wächst um den Arm; dort arbeitet er an der jeweiligen Aufgabe
import * as THREE from 'three';
import { Welt, tiefe } from '../welt.js';
import { uni, farbe } from '../buehne.js';
import { Faden, kreis } from '../faden.js';
import { ikFrei, ik } from '../arm.js';
import { rund } from '../teile.js';
import { machStoff, patch } from '../stoffe.js';
import { klemm, anteil, stufe, sanft, misch, nach, feder, rad, winkelnah, T, RUHIG } from '../hilfe.js';
import { V, schein, LABOR } from './helfer.js';
import { Ablauf } from '../ablauf.js';
import { STRICHE, HALTE, OFFEN } from './plan_bau.js';
import { finRay } from './finray.js';
import { ladewanne, Umschlag } from './umschlag.js';
const WELT = {
    deckblatt: ['raum'],
    teil_start: ['raum'],
    warum: ['raum'],
    held: ['raum'],
    figur: ['raum'],
    teil_szenen: ['logistik'],
    guide: ['raum'],
    sz_standard: ['raum'],
    sz_logistik: ['logistik'],
    sz_amr: ['amr'],
    sz_bau: ['bau'],
    sz_bar: ['bar'],
    sz_labor: ['raum', 'labor'],
    evaluierung: ['raum']
  };
/** Aufeinanderfolgende Kapitel in Hallen (Einstieg, Szenen), dazwischen liegt die Bühne. block = Kapitel mit derselben Szene: nur an deren Rändern läuft die Welle */
const folgen = (K) => {
  const F = [];
  K.forEach((k, i) => {
    if (!WELT[k.id]) return;
    if (F.at(-1)?.bis === i - 1) F.at(-1).bis = i;
    else F.push({ von: i, bis: i });
  });
  return F.map((f) => {
    const reihe = K.slice(f.von, f.bis + 1).map((k) => k.id);
    return { ...f, reihe, block: [...new Set(reihe.flatMap((id) => WELT[id]))].flatMap((w) => {
      const L = [];
      reihe.forEach((id, i) => {
        if (!WELT[id].includes(w)) return;
        const l = L.at(-1);
        if (l && l.b === i - 1) l.b = i;
        else L.push({ w, a: i, b: i });
      });
      return L;
    }) };
  });
};
export const OPT = {
  raum: { himmel: [0.5, 0.52, 0.54], licht: { restDunkel: 0.40 } },
  logistik: { weit: [2.6, 6.5], himmel: [0.62, 0.65, 0.68], licht: { restDunkel: 0.42 } },
  amr: { himmel: [0.62, 0.65, 0.68], mitte: [0, 0, 0], auge: [0.5, 0, 0.5], licht: { restDunkel: 0.42 } },
  bau: { himmel: [0.5, 0.53, 0.56], auge: [0.3, 0.3, 0.45], licht: { restDunkel: 0.40 } },
  bar: {
    huelle: [0.016, 0.011, 0.008],
    himmel: [0.02, 0.018, 0.016],
    auge: [0.34, 0, 0.32],
    licht: { restHell: 1.8, restDunkel: 1.35, umHell: 1.35, umDunkel: 1.15, sonneHell: 1.6, sonneDunkel: 1.3 }
  },
  labor: { himmel: [0.5, 0.52, 0.54], licht: { restDunkel: 0.40 } },
};
/** Stand der Welle, ab dem der neue Raum das Bild füllt (rund 1 m um den Arm): Dann wechselt das Licht */
const LICHT = 0.4;
const RADIUS = (e) => (e <= 0 ? 0 : e >= 1 ? 1e3 : 0.03 + 15 * e * e * e);
export class Welten {
  constructor(A) {
    this.A = A;
    this.da = new Map();
    this.akt = null;
  }
  hole(n) {
    if (!this.da.has(n)) {
      const w = new Welt(this.A, n, OPT[n]);
      this.da.set(n, w.lade().then(() => {
        this.A.B.S.add(w.g);
        w.licht();
        if (n === 'raum') this.A.schablone.imTisch(w); // vor dem ersten Übersetzen: später müsste der ganze Raum neu übersetzt werden
        return (w.fertig = w);
      }));
    }
    return this.da.get(n);
  }
  /** Lage im Scrollweg: welche Szene wächst, welche gibt den Raum frei, welches Licht gilt */
  bild() {
    const A = this.A,
      B = A.B,
      K = A.regie.kap,
      g = A.regie.g,
      /* die Folge, die gerade näher liegt; dazwischen steht nur die Bühne */
      { von: a, reihe: REIHE, block } = (this.folgen ||= folgen(K)).reduce((x, f) => (g > (K[x.bis].s + K[f.von].s) / 2 ? f : x)),
      n = REIHE.length,
      ein = (i) => {
        const k = K[i];
        if (!k) return 0;
        if (!i) return 1; // die Seite beginnt in der Halle
        const x = g - k.s;
        return RUHIG ? (x >= -0.03 ? 1 : 0) : anteil(x, -0.24, 0.2);
      };
    const E = REIHE.map((_, i) => ein(a + i)), nach_ = K[a + n]?.id === 'sz_feld' && A.feld?.fertig ? +(ein(a + n) >= 1) : ein(a + n); // vor dem Feld bleibt die Halle stehen, bis es sie ganz verdeckt. Nicht A.feld.auf: Das kennt erst das nächste Bild, dazwischen blitzte das Labor im laufenden Kapitel auf
    let licht = null, dip = 1;
    const vor = E[0];
    uni.uWeg.value = nach_ > 0 ? 0 : RADIUS(vor);
    uni.uDa.value = nach_ > 0 ? RADIUS(nach_) : 1e3;
    let buehne = vor < 1 || nach_ > 0;
    B.buehne.visible = B.flur.visible = buehne;
    B.su.uDa.value = vor > 0.3 && nach_ < 0.6 ? 0 : 1;
    const sicht = new Map(), naechst = (i) => (i < n - 1 ? E[i + 1] : nach_);
    for (const { w, a: x, b: y } of block)
      if (E[x] > 0 && naechst(y) < 1) sicht.set(w, { r: RADIUS(E[x]), i: RADIUS(naechst(y)), erst: !x });
    REIHE.forEach((id, i) => {
      const e = E[i],
        v = naechst(i),
        neu = !i || WELT[REIHE[i - 1]][0] !== WELT[id][0],
        geht = i === n - 1 || WELT[REIHE[i + 1]][0] !== WELT[id][0];
      if (e > LICHT) {
        licht = WELT[id][0];
        if (neu) dip = klemm((e - LICHT) / 0.14);
      } else if (!i && e > 0) dip = klemm((LICHT - e) / 0.14);
      if (geht && e > LICHT && v > 0 && v <= LICHT) dip = Math.min(dip, klemm((LICHT - v) / 0.14));
    });
    if (A.person) {
      const s = sicht.get('raum');
      A.person.r = s?.erst ? s.r : 0;
      A.person.i = s?.erst ? s.i : 0;
    }
    if (nach_ > LICHT) {
      licht = null;
      dip = klemm((nach_ - LICHT) / 0.14);
    }
    for (const p of this.da.keys()) {
      const w = this.liste?.get(p);
      if (!w) continue;
      const s = sicht.get(p);
      w.g.visible = !!s;
      if (s) {
        w.u.uRadius.value = s.r;
        w.u.uInnen.value = s.i;
        w.licht();
      }
    }
    const w = licht && this.liste?.get(licht);
    if (licht && !w) {
      /* Halle noch nicht da oder nicht ladbar: Der Arm bleibt auf der Bühne statt im Leeren */
      uni.uWeg.value = 0;
      uni.uDa.value = 1e3;
      B.buehne.visible = B.flur.visible = buehne = true;
      B.su.uDa.value = 1;
    }
    if (w && !w.karte) w.backeKarte();
    if (w) {
      B.weltlicht(w, dip);
      this.akt = w;
    } else if (this.akt) {
      this.akt = null;
      B.weltlicht(null);
    }
    const d = !w && ((nach_ > 0 && nach_ < 1) || (vor > 0 && vor < 1)) ? 0.75 + 0.25 * dip : 1;
    if (d !== B.dip) {
      B.dip = d;
      if (!w) B.setzeHell(B.hell);
    }
    B.nach.himmelAus = !buehne;
    B.raus = nach_ > 0;
  }
  /** Lichtkarten der geladenen Szenen im Voraus backen */
  async lichtkarten() { for (const w of this.liste?.values() || []) if (!w.karte) await w.karteVoraus(); }
  async bereit(...namen) {
    for (const n of namen) {
      const w = await this.hole(n);
      (this.liste ||= new Map()).set(n, w);
    }
    return namen.map((n) => this.liste.get(n));
  }
}
export const welten = (A) => (A.welten ||= new Welten(A));
/** Greifbares Stück einer Szene (Ursprung unten Mitte) */
export class Stueck {
  constructor(m, h) {
    this.m = m;
    this.h = h;
    this.p = m.position.clone();
    this.w = m.rotation.z;
    this.los = true;
    this.da = 1;
    this.heim = { p: this.p.clone(), w: this.w };
  }
  setze(p, w) {
    this.los = true;
    this.p.copy(p);
    this.w = w;
    this.m.position.copy(p);
    this.m.rotation.z = w;
  }
  zurueck() {
    this.setze(this.heim.p, this.heim.w);
  }
  bild() {
    if (this.los) {
      this.m.position.copy(this.p);
      this.m.rotation.z = this.w;
    }
  }
}
export const warte = (A, s, da) => new Promise((r) => {
  const e = A.zeit + s, f = () => (!da() || A.zeit >= e ? r() : requestAnimationFrame(f));
  f();
});
/** Endlosablauf, der nur läuft, solange das Kapitel aktiv ist */
export class Lauf {
  constructor(A, f) {
    this.A = A;
    this.f = f;
    this.nr = 0;
    this.an = false;
  }
  start() {
    if (this.an) return;
    this.an = true;
    const nr = ++this.nr, da = () => this.an && nr === this.nr;
    (async () => {
      while (da()) {
        await this.f(da);
        await new Promise((r) => requestAnimationFrame(r));
      }
    })();
  }
  halt() {
    this.an = false;
    this.nr++;
    this.A.F.abbruch();
  }
}

// ── 1 Standard: Labor mit Tisch, Kamera, greifbaren Objekten ──
export const sz_standard = {
  raum: LABOR,
  ohneKlein: true,
  kamera: [
    { c: [1.45, -1.80, 0.74], t: [0.32, 0.01, 0.25], f: 37, b: 0.008, hub: 0.0 },
    { c: [1.70, -2.05, 0.80], t: [0.40, 0, 0.22], f: 38, b: 0.006 }, // die Person steht ganz im Bild, auch in breiten Fenstern
    { c: [-0.45, -1.72, 0.78], t: [0.33, 0.09, 0.22], f: 36, b: 0.004 }
  ],
  async bau(A, k) {
    await welten(A).bereit('raum');
    const L = new Ablauf(A, { orte: [[0.31, -0.15, 0.2], [0.27, 0.19, 0.9]] });
    return {
      fuehrt: true,
      teile: { blau: [0.31, -0.15, 0.2], rot: [0.36, 0.05, 0.5], gruen: [0.24, 0.10, 0] },
      an: () => {
        L.an();
        const P = A.person;
        if (P) {
          P.ruhe();
          P.schau(null);
          P.geh(1.05, 1.55, -0.45); // Blick zum Tisch
        }
      },
      bild({ aktiv, dt }) {
        if (aktiv) L.schritt(dt, null);
      }
    };
  },
};

// ── 2 Logistik: Kartons von zwei Bändern nach Packplan auf die Palette ──
const PACK = [
  ['L1', 0, -0.05, 0, 90],
  ['L2', 0, 0.05, 0, 90],
  ['M1', -0.0333, -0.05, 1, 0],
  ['M2', 0.0333, -0.05, 1, 0],
  ['M3', -0.0333, 0.05, 1, 0],
  ['S1', 0.0333, 0.0265, 1, 90],
  ['S2', 0.0333, 0.0765, 1, 90],
  ['S3', -0.0333, -0.05, 2, 0]
];
const HOCH = { L: 0.0667, M: 0.05, S: 0.0333 };
export const sz_logistik = {
  ohneKlein: true,
  kamera: [
    { c: [-0.42, -1.55, 0.92], t: [0.24, 0, 0.10], f: 33, b: 0.008, hub: 0.04 },
    { c: [-0.40, -2.10, 1.45], t: [0.50, 0.02, 0], f: 39, b: 0 },
    { c: [-0.20, -1.10, 0.78], t: [0.28, 0, 0.10], f: 38, b: 0.012 }
  ],
  async bau(A, k) {
    const [w] = await welten(A).bereit('logistik'), S = {};
    for (const [n] of PACK) S[n] = new Stueck(w.teile['karton_' + n], HOCH[n[0]]);
    const pal = w.teile.palette, z0 = 0.026, ebene = [z0, z0 + HOCH.L, z0 + HOCH.L + HOCH.M];
    let i = 0, zahl = null;
    const ziel = ([, x, y, e, g]) => ({ p: new V(0.300 + x, y, ebene[e]), w: g * rad });
    const stelle = (n) => PACK.forEach((e, j) => {
      const s = S[e[0]];
      if (j < n) {
        const z = ziel(e);
        s.setze(z.p, z.w);
      } else s.zurueck();
    });
    stelle(2);
    i = 2;
    // Packplan als feine Umrisse auf der Palette
    const plan = PACK.map((e) => {
      const z = ziel(e),
        d = { L: [0.097, 0.1303], M: [0.0637, 0.097], S: [0.047, 0.0637] }[e[0][0]],
        c = Math.cos(z.w),
        s = Math.sin(z.w),
        f = new Faden(5, { farbe: farbe('akzent'), breite: 1.6, strich: 0.012 });
      f.setze(
        [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].map(
          ([a, b]) => new V(
            z.p.x + (a * d[0] * c - b * d[1] * s) / 2,
            z.p.y + (a * d[0] * s + b * d[1] * c) / 2,
            z.p.z + 0.0015
          )
        )
      );
      A.B.S.add(f);
      f.visible = false;
      return f;
    });
    const lauf = new Lauf(A, async (da) => {
      const F = A.F;
      if (i >= PACK.length) {
        await warte(A, 2.4, da);
        if (!da()) return;
        for (const e of PACK) S[e[0]].weg = 1;
        await warte(A, 0.5, da);
        stelle(0);
        i = 0;
        for (const e of PACK) S[e[0]].weg = 0;
        return;
      }
      const e = PACK[i],
        s = S[e[0]],
        z = ziel(e),
        auf = new V(s.p.x, s.p.y, s.p.z + s.h + 0.001),
        o = auf.clone().setZ(0.235),
        ab = new V(z.p.x, z.p.y, z.p.z + s.h + 0.0015),
        oz = ab.clone().setZ(Math.max(0.235, ab.z + 0.07));
      let gut = await F.fahre([
        { p: o, w: 0, tempo: 0.42 },
        { p: auf, tempo: 0.22, tu: () => F.greife(s), warte: 0.12 },
        { p: o, tempo: 0.3 },
        { p: oz, w: z.w, tempo: 0.42 },
        {
          p: ab,
          tempo: 0.18,
          tu: () => {
            F.loese();
            s.setze(z.p, z.w);
          },
          warte: 0.1
        }, { p: oz, tempo: 0.34 }]);
      if (gut && da()) i++;
      else if (!da() && s.los === false) {
        F.loese();
        s.zurueck();
      }
    });
    const schild = A.schilder.neu({
      kap: k,
      text: ['PAL-01'],
      still: true,
      seite: 'r',
      ort: () => pv.set(0.300 + 0.075, -0.1, 0.02),
      da: () => (k.te)
    }),
      pv = new V();
    const sp = schild.el.lastElementChild;
    sp.removeAttribute('data-en');
    let alt = '';
    return {
      fuehrt: true,
      an: () => {
        stelle(i = 2);
        lauf.start();
      },
      aus: () => {
        lauf.halt();
        if (A.F.teil) A.F.loese();
      },
      bild({ e, dt }) {
        for (const [n] of PACK) {
          S[n].bild();
          S[n].m.visible = true;
        }
        plan.forEach((f, j) => {
          f.visible = e > 0.9 && j === i && A.akt === k.i;
          if (f.visible) f.U.uZug.value = A.zeit * 0.02;
        });
        const t = `PAL-01 · ${Math.min(i, 8)}/8`;
        if (t !== alt) {
          alt = t;
          sp.textContent = t;
        }
      }
    };
  },
};

/** weicher Kontaktschatten unter einer fahrenden Basis */
export function kontakt(l, b, z, x = 0) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(l + 0.5, b + 0.5),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        h: { value: new THREE.Vector2(l / 2, b / 2) },
        g: { value: new THREE.Vector2(l + 0.5, b + 0.5) },
        k: { value: 1 }
      },
      vertexShader: 'varying vec2 u; void main(){ u=uv-.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec2 u; uniform vec2 h,g; uniform float k; void main(){ vec2 d=abs(u*g)-h+.05; float s=length(max(d,0.))+min(max(d.x,d.y),0.); float a=1.-smoothstep(-.06,.20,s); gl_FragColor=vec4(0.,0.,0.,a*a*.62*k); }'
    })
  );
  m.position.set(x, 0, z);
  m.renderOrder = 1;
  return m;
}
// ── 3 Intralogistik: Arm lädt Kartons auf die Basis, sie fährt durch die Halle, nach dem Halt lädt er ab ──
const BL = [0.60, 0.43, 0.004]; // Grundfläche der fahrenden Basis
const STATION = [
  [['Regal', 'Shelf'], 1.5, 5.35, 1.95],
  [['Maschine', 'Machine'], 6.4, 4.9, 1.55],
  [['Palettierzelle', 'Palletizing cell'], 7.0, 1.6, 1.15],
  [['Ladestation', 'Charging station'], 0.35, 1.2, 0.62]
];
/** höchstens so viel der Strecke je Sekunde: Die Basis hat gewartet, bis der Karton steht, und holt auf, ohne zu springen */
const AUFHOLEN = 1;
/** Stellen im Kapitel, bis zu denen (Start) und ab denen (Ziel) die Basis auf den Arm wartet; dazwischen ist die Kamera schon so weit, dass sie am Tisch in der Wand stünde */
const WARTET = [0.35, 0.72];
export const sz_amr = {
  dauer: 26, // laden, fahren, abladen
  raum: [-2.8, 4.4, -1.9, 3.3, 2.2],
  ohneKlein: true,
  kamera: [
    { c: [1.50, -1.75, 0.95], t: [0.05, 0, 0.12], f: 31, b: 0.010, hub: 0.03 },
    { c: [0.35, -1.98, 1.45], t: [0.12, 0.02, 0.10], f: 36, b: 0 },
    { c: [-1.10, -1.90, 1.25], t: [0.22, 0.03, 0.08], f: 36, b: 0 },
    { c: [-1.45, -1.75, 1.08], t: [0.30, 0, 0.09], f: 35, b: 0 },
    { c: [-1.42, -1.30, 0.88], t: [0.30, 0.02, 0.12], f: 35, b: 0.004 }
  ],
  async bau(A, k) {
    const [w] = await welten(A).bereit('amr'), H = k.raumIn = w.teile.halle, X0 = 3.2, Y0 = 2.3, lager = await new Welt(A, 'logistik').lade();
    lager.u = w.u; // die Kartons der Logistik gehören hier zur Welle dieser Halle
    w.teile.basis.traverse((m) => {
      if (m.isMesh) m.castShadow = true;
    });
    w.teile.basis.add(ladewanne());
    w.teile.basis.add(kontakt(BL[0], BL[1], -0.2 + 0.007, BL[2]));
    const P = [
      [1.0, 1.25],
      [1.0, 1.9],
      [1.12, 2.2],
      [1.45, 2.3],
      [2.6, 2.3],
      [4.4, 2.3],
      [5.7, 2.3],
      [6.03, 2.2],
      [6.15, 1.95],
      [6.15, 1.6]
    ].map(
      ([x, y]) => new V(x, y, 0)
    ),
      C = new THREE.CatmullRomCurve3(P, false, 'centripetal'),
      n = 200,
      L = C.getSpacedPoints(n);
    C.arcLengthDivisions = 400;
    const weg = new Faden(n + 1, { farbe: farbe('akzent'), breite: 5, grundk: 0.5, strich: 0.16 }),
      zieh = new Faden(n + 1, { farbe: farbe('akzent'), breite: 5, grundk: 0.9 });
    const zH = -0.2 + 0.012;
    for (const f of [weg, zieh]) {
      f.setze(L.map((p) => new V(p.x - X0, p.y - Y0, zH)));
      H.add(f);
      f.renderOrder = 1;
    }
    const o = new V(), t = new V(), hv = new V();
    let s = 0, v = 0, frei = 0;
    const pose = (u) => {
      C.getPointAt(klemm(u), o);
      const yaw = Math.PI / 2 * (1 - stufe(u, 0.10, 0.27));
      const c = Math.cos(-yaw), si = Math.sin(-yaw), dx = X0 - o.x, dy = Y0 - o.y;
      H.rotation.z = -yaw;
      H.position.set(dx * c - dy * si, dx * si + dy * c, 0);
    };
    const ware = ['M1', 'M2', 'M3'].map((n) => {
      const m = lager.teile['karton_' + n];
      w.g.add(m);
      return new Stueck(m, HOCH.M);
    }), U = new Umschlag(A.F, H, pose, ware);
    U.beginne(false);
    pose(0);
    for (const [text, x, y, z] of STATION) A.schilder.neu({
      kap: k,
      text,
      still: true,
      seite: 'o',
      ort: () => hv.set(x - X0, y - Y0, z - 0.2).applyMatrix4(H.matrixWorld),
      da: () => {
        const d = hv.set(x - X0, y - Y0, 0).applyMatrix4(H.matrixWorld).distanceTo(A.regie.auge);
        return stufe(d, 0.9, 1.6) * (1 - stufe(d, 5.6, 6.6)) * (A.griffe.px(hv).vorn
          ? 1
          : 0) * (A.griffe.px(hv).x > A.regie.frei.x + 90
            ? 1
            : 0);
      }
    });
    const zust = A.schilder.neu({
      kap: k,
      text: [''],
      still: true,
      art: 'stark',
      seite: 'o',
      ort: () => t.set(0, 0, 0.72),
      da: () => 1
    }),
      zs = zust.el.lastElementChild;
    zs.removeAttribute('data-en');
    let alt = '';
    const PARK = new V(0.16, 0, 0.30), ENDE = 0.004;
    /** Stelle auf der Strecke; an beiden Enden des Kapitels steht die Basis am Tisch */
    const stelle = (u) => klemm((u - 0.10) / 0.76);
    /** Ende der Strecke, an dem die Basis gerade steht: 0, 1 oder null */
    const ende = () => (s < ENDE ? 0 : s > 1 - ENDE ? 1 : null);
    return {
      fuehrt: true,
      an() {
        s = stelle(k.u);
        U.beginne(s > ENDE);
      },
      aus() {
        A.F.abbruch();
        U.lass();
      },
      strecke: () => s,
      /** An diesem Ende ist nichts mehr zu tun */
      fertig: () => ende() !== null && !A.F.plan && !U.naechster(ende()),
      bild({ u, e, dt, aktiv }) {
        const an = ende(), warten = aktiv && A.F.plan && (an === 0 ? u < WARTET[0] : an === 1 && u > WARTET[1]);
        const soll = warten ? s : stelle(u), alt_ = s;
        s = dt >= 9 || !dt ? soll : s + klemm(nach(s, soll, 5, dt) - s, -AUFHOLEN * dt, AUFHOLEN * dt);
        v = dt && dt < 1 ? nach(v, Math.abs(s - alt_) / dt, 8, dt) : 0;
        pose(s);
        U.bild(s);
        zieh.U.uBis.value = s * zieh.laenge;
        weg.U.uVon.value = s * zieh.laenge;
        weg.U.uZug.value = -A.zeit * 0.05;
        const F = A.F, faehrt = v > 0.006;
        frei = nach(frei, faehrt ? 0 : 1, 3, dt || 0.016);
        if (aktiv && dt) {
          if (faehrt) {
            F.abbruch();
            F.folge(o.copy(PARK), 0);
          } else if (frei > 0.7 && !F.plan) {
            if (F.teil) U.setzeAb(); // schnell weitergescrollt: Der Karton fuhr am Greifer mit
            else if (ende() !== null && U.naechster(ende())) U.setzeUm(ende());
            else F.folge(o.copy(PARK), 0);
          }
        }
        const te = faehrt
          ? T('Basis fährt, Roboterarm gesperrt', 'Base moving, robot arm locked')
          : T('Basis steht, Roboterarm frei', 'Base at rest, robot arm enabled');
        if (te !== alt) {
          alt = te;
          zs.textContent = te;
        }
      }
    };
  },
};

// ── 4 Bau: Reihe 5 des Verlegeplans legen, dann mit gehobenem Arm zur Malwand fahren und den Schriftzug sprühen ──
/** Stand, ab dem der Roboter zur Trennwand fährt: Dann steht die Kamera schon auf seiner Seite der Wand */
const ZUR_WAND = 0.52;
/** Fahrt der Basis: Reisetempo (m/s), Anfahren und Bremsen (m/s²) */
const REISE = 0.6, ANFAHRT = 0.35;
export const sz_bau = {
  /* so lang, dass bis ZUR_WAND eine ganze Fliese liegt */
  dauer: 24,
  raum: [-1.6, 5.7, -7.65, 3.65, 5.6],
  blende: true,
  ruhe: 0.2,
  ohneKlein: true,
  dreh: 0.6,
  kamera: [
    { c: [1.42, 0.62, 0.62], t: [0.02, 0.06, 0.10], f: 34, b: 0.012, hub: 0.02 },
    { c: [1.52, 0.80, 0.80], t: [0.04, 0.10, 0.05], f: 38, b: 0.006 },
    { c: [1.08, -1.18, 0.76], t: [0.06, 0.02, 0.10], f: 38, b: 0.004 },
    { c: [0.05, -1.95, 1.05], t: [0.14, 0.05, 0.14], f: 38, b: 0 },
    { c: [-0.76, -1.10, 1.22], t: [0.36, -0.08, 0.16], f: 39, b: 0 },
    { c: [-0.40, 1.58, 0.68], t: [0.29, -0.05, 0.24], f: 38, b: 0 }
  ],
  async bau(A, k) {
    const [w] = await welten(A).bereit('bau'), H = k.raumIn = w.teile.halle, CH = w.teile.chassis;
    w.teile.werkzeug.visible = false;
    for (const g of [CH, w.teile.schlitten]) g.traverse((m) => {
      if (m.isMesh) m.castShadow = true;
    });
    const V3 = (x, y, z) => new V(x, y, z),
      BX = 4.0,
      BY = 1.95,
      L0 = 0.06,
      inHalle = (x, y, z) => V3(y - BY, BX - x, z - L0);
    const schatten = kontakt(0.54, 0.40, -L0 + 0.0125, -0.38);
    CH.add(schatten);
    // Boden: offene Fliesen als Plan, Kleber unter der ganzen Reihe
    const px = 512, pc = document.createElement('canvas');
    pc.width = 2.6 * px;
    pc.height = 2.0 * px;
    {
      const g = pc.getContext('2d', { willReadFrequently: true }), X = (x) => (x - 3.1) * px, Y = (y) => (3.5 - y) * px;
      g.strokeStyle = '#fff';
      g.lineJoin = 'round';
      for (const [x, y, b, t, schnitt] of OFFEN) {
        const l = X(x - b / 2) + 5, o = Y(y + t / 2) + 5, B = b * px - 10, T_ = t * px - 10;
        g.lineWidth = 3;
        g.setLineDash(schnitt ? [12, 9] : []);
        g.strokeRect(l, o, B, T_);
        if (schnitt) {
          g.save();
          g.beginPath();
          g.rect(l, o, B, T_);
          g.clip();
          g.setLineDash([]);
          g.globalAlpha = 0.45;
          g.lineWidth = 2;
          for (let q = -T_; q < B; q += 17) {
            g.beginPath();
            g.moveTo(l + q, o + T_);
            g.lineTo(l + q + T_, o);
            g.stroke();
          }
          g.restore();
        }
      }
    }
    const pt = new THREE.CanvasTexture(pc);
    pt.anisotropy = 8;
    const plan = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 2.0),
      new THREE.MeshBasicMaterial({ map: pt, transparent: true, depthWrite: false, opacity: 0.9 })
    );
    plan.material.color = farbe('akzent');
    plan.rotation.z = -Math.PI / 2;
    plan.position.copy(inHalle(4.4, 2.5, 0.0045));
    plan.renderOrder = 1;
    H.add(plan);
    /* wie die fertigen Fliesen der Halle: 300 mm, Fuge 3 mm, Oberkante 10,1 mm über dem Boden; Nullpunkt der Form ist die Unterkante */
    const DICKE = 0.009, UNTEN = 0.0011,
      geo = rund(0.3, 0.3, DICKE, 0.0025),
      roh = machStoff('weiss', { c: [0.81, 0.775, 0.70], r: 0.22, koern: 0, cc: 0.35, ccr: 0.1 });
    geo.setAttribute('ao', new THREE.BufferAttribute(new Uint8Array(geo.attributes.position.count).fill(255), 1, true));
    const neu = () => {
      const m = new THREE.Mesh(geo, roh);
      m.castShadow = m.receiveShadow = true;
      return m;
    }, trag = new Stueck(neu(), DICKE), gelegt = [], G = new THREE.Group();
    A.B.S.add(G);
    G.add(trag.m);
    const ABL = V3(-0.14, -0.33, 0.181), S0 = 3.942, DX = 0.303, N = 6, YR = 2.038, BY0 = 1.968,
      ZIEL = V3(YR - BY0, S0 - 3.6425, UNTEN - L0), RUH = V3(0.27, 0, 0.27);
    /* nächste Fliese, Ort der Basis (x folgt weich der Vorgabe soll), Höhe der Hubsäule, Pause bis zur nächsten Fliese */
    let i = 1, by = BY0, hub = L0, pause = 0;
    const feld = () => S0 + Math.min(i, N - 1) * DX, basis = { x: feld(), soll: feld() };
    for (let j = 0; j < N; j++) {
      const m = neu();
      m.visible = false;
      H.add(m);
      m.position.copy(inHalle(3.6425 + j * DX, YR, UNTEN));
      gelegt.push(m);
    }
    const bett = new THREE.Mesh(
      new THREE.PlaneGeometry(0.3, (N - 1) * DX),
      machStoff('weiss', { c: [0.34, 0.285, 0.21], r: 0.8, koern: 0 })
    );
    bett.geometry.setAttribute('ao', new THREE.BufferAttribute(new Uint8Array(4).fill(255), 1, true));
    bett.receiveShadow = true;
    bett.position.copy(inHalle(3.6425 + N / 2 * DX, YR, 0.003));
    H.add(bett);
    /** Basis seitlich nach x rücken, weich an und weich aus; true = angekommen */
    const ruecke = (x, d) => {
      basis.soll += klemm(x - basis.soll, -0.3 * d, 0.3 * d);
      feder(basis, 'x', basis.soll, 0.3, d);
      return Math.abs(basis.x - x) < 5e-4;
    };
    const lage = () => {
      H.position.set(BY - by, -(BX - basis.x), L0 - hub);
      CH.position.z = L0 - hub;
    };
    const ueber = (q, z) => q.clone().setZ(q.z + z), auf = ueber(ABL, DICKE), ab = ueber(ZIEL, DICKE), o1 = auf.clone().setZ(0.30), o2 = ab.clone().setZ(0.12);
    /** Bahn vom Tablett vor dem Arm herum bis über das Feld */
    const quer = (k2, z) => {
      const a = misch(Math.atan2(o1.y, o1.x), Math.atan2(o2.y, o2.x), k2),
        r = misch(Math.hypot(o1.x, o1.y), Math.hypot(o2.x, o2.y), k2) - 0.06 * Math.sin(Math.PI * k2);
      z.set(Math.cos(a) * r, Math.sin(a) * r, misch(o1.z, o2.z, k2) + 0.03 * Math.sin(Math.PI * k2));
    };
    /** Eine Fliese vom Tablett ins Feld legen; endet immer in der Ruhelage */
    const lege = () => {
      const F = A.F;
      F.unten = -0.05;
      F.achse = null;
      F.fahre([
        { p: o1, w: 0, tempo: 0.4 },
        { p: auf, tempo: 0.16, tu: () => F.greife(trag), warte: 0.25 },
        { p: o1, tempo: 0.2 },
        { p: o2, w: 0, bahn: quer, T: 3.4 },
        { p: ueber(ab, 0.02), tempo: 0.14 },
        {
          p: ab,
          tempo: 0.03,
          tu: () => {
            F.loese();
            trag.m.visible = false;
            gelegt[i].visible = true;
            i++;
            pause = 1.2;
          },
          warte: 0.5
        },
        { p: o2, tempo: 0.2 },
        { p: RUH, tempo: 0.4 }]);
    };
    /** Noch nichts gegriffen: nach dem laufenden Stück leer zurück in die Ruhelage */
    const leer = () => {
      const P = A.F.plan;
      if (A.F.teil || P.i > 1 || P.liste.length < 4) return;
      P.liste[P.i].tu = null;
      P.liste.splice(P.i + 1, 9, { p: RUH.clone(), tempo: 0.4 });
    };
    /** Neue Fliese auf dem Tablett: hebt sich aus dem Rahmen, während die Basis ein Feld weiterrückt */
    const nachschub = (d) => {
      pause = Math.max(0, pause - d);
      if (i >= N) {
        if (!pause) {
          i = 1;
          pause = 1.2;
        }
        return;
      }
      trag.setze(ABL, 0);
      trag.p.z -= 0.0115 * sanft(klemm(pause / 0.9));
      trag.m.visible = true;
    };
    // Wand: Schriftzug nach Malplan, Pistole statt Sauger
    const wx = 1.80, wb = 2.40, wz = 0.24, wh = 0.56, PM = 2048 / wb, mc = document.createElement('canvas');
    mc.width = 2048;
    mc.height = Math.round(wh * PM);
    const mg = mc.getContext('2d'), mt = new THREE.CanvasTexture(mc);
    mt.colorSpace = THREE.SRGBColorSpace;
    mt.anisotropy = 8;
    const wand = new THREE.Mesh(
      new THREE.PlaneGeometry(wb, wh),
      new THREE.MeshStandardMaterial({ map: mt, transparent: true, depthWrite: false, roughness: 0.5 })
    );
    wand.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V3(0, -1, 0), V3(0, 0, 1), V3(-1, 0, 0)));
    wand.position.copy(inHalle(wx + wb / 2, 6.55, wz + wh / 2));
    wand.position.x -= 0.0035;
    wand.renderOrder = 1;
    H.add(wand);
    const LG = STRICHE.map(([, P]) => {
      let l = 0;
      const s = [0];
      for (let j = 1; j < P.length; j++) s.push(l += Math.hypot(P[j][0] - P[j - 1][0], P[j][1] - P[j - 1][1]));
      return s;
    }), punkt = (n, s, z) => {
      const P = STRICHE[n][1], L = LG[n];
      let j = 1;
      while (j < P.length - 1 && L[j] < s) j++;
      const q = klemm((s - L[j - 1]) / (L[j] - L[j - 1]));
      return z.set(misch(P[j - 1][0], P[j][0], q), misch(P[j - 1][1], P[j][1], q));
    }, laenge = (n) => LG[n][LG[n].length - 1], v2 = new THREE.Vector2(), X = (x) => (x - wx) * PM, Y = (z) =>
      mc.height - (z - wz) * PM;
    const strich = (n, s) => {
      const P = STRICHE[n][1], L = LG[n];
      mg.beginPath();
      mg.moveTo(X(P[0][0]), Y(P[0][1]));
      for (let j = 1; j < P.length && L[j] <= s; j++) mg.lineTo(X(P[j][0]), Y(P[j][1]));
      punkt(n, s, v2);
      mg.lineTo(X(v2.x), Y(v2.y));
      mg.stroke();
    };
    const male = (n, s) => {
      mg.clearRect(0, 0, mc.width, mc.height);
      mg.lineCap = mg.lineJoin = 'round';
      mg.strokeStyle = 'rgba(29,78,216,.85)';
      mg.lineWidth = 4;
      mg.setLineDash([15, 12]);
      for (let j = n; j < STRICHE.length; j++) strich(j, laenge(j));
      mg.setLineDash([]);
      mg.strokeStyle = mg.shadowColor = '#1e3a5f';
      mg.shadowBlur = 6;
      mg.lineWidth = 0.05 * PM - 5;
      for (let j = 0; j < n; j++) strich(j, laenge(j));
      if (s > 0) strich(n, s);
      mg.shadowBlur = 0;
      mt.needsUpdate = true;
    };
    const pist = new THREE.Group(), tn = (r0, r1, h, z, stoff, x = 0) => {
      const g = new THREE.CylinderGeometry(r1, r0, h, 40).rotateX(Math.PI / 2);
      g.setAttribute('ao', new THREE.BufferAttribute(new Uint8Array(g.attributes.position.count).fill(235), 1, true));
      const m = new THREE.Mesh(g, machStoff(stoff));
      m.position.set(x, 0, z);
      m.castShadow = m.receiveShadow = true;
      pist.add(m);
      return m;
    };
    tn(0.031, 0.031, 0.008, 0.004, 'alu');
    tn(0.022, 0.019, 0.034, 0.025, 'mattschwarz');
    tn(0.013, 0.013, 0.008, 0.046, 'messing');
    tn(0.009, 0.004, 0.011, 0.0555, 'messing');
    tn(0.006, 0.006, 0.05, 0.027, 'mattschwarz', 0.030).rotation.y = Math.PI / 2;
    tn(0.0075, 0.0075, 0.028, 0.027, 'messing', 0.062).rotation.y = Math.PI / 2;
    pist.visible = false;
    A.arm.flansch.add(pist);
    const navy = new THREE.Color('#1e3a5f'),
      kegel = new THREE.Mesh(
        new THREE.ConeGeometry(0.025, 0.078, 40, 1, true).rotateX(-Math.PI / 2).translate(0, 0, 0.061 + 0.039),
        new THREE.MeshBasicMaterial({
          color: navy,
          transparent: true,
          opacity: 0.30,
          depthWrite: false,
          side: THREE.DoubleSide
        })
      );
    const NP = 420, np = new Float32Array(NP * 3);
    for (let j = 0; j < NP; j++) {
      const t = Math.sqrt(Math.random()), r = 0.026 * t * Math.sqrt(Math.random()), a = Math.random() * 6.2832;
      np.set([Math.cos(a) * r, Math.sin(a) * r, 0.061 + t * 0.078], j * 3);
    }
    const ng = new THREE.BufferGeometry();
    ng.setAttribute('position', new THREE.BufferAttribute(np, 3));
    const nebel = new THREE.Points(
      ng,
      new THREE.PointsMaterial({ color: navy, size: 0.0026, transparent: true, opacity: 0.8, depthWrite: false })
    );
    kegel.visible = nebel.visible = false;
    pist.add(kegel, nebel);
    // Fahrt um das Verlegefeld herum; Hubsäule hebt den Arm unterwegs
    let weg = 0, fort = false, C = null, n = 3, s = 0, art = 'an', warten = 0, alt = -1, rein = 1, kipp = 0, zust = '';
    /* zurückgelegter Weg in m: Vorgabe mit Reisetempo, dahinter eine kurze Feder gegen Knicke */
    const reise = { m: 0, soll: 0, v: 0, lang: 1, hub: L0 };
    const Z0 = 3;
    /** Weg vom Feld bei x0 bis an die Wand bei x1 */
    const kurve = (x0, x1) => {
      C = new THREE.CatmullRomCurve3(
        [
          V3(x0, BY0, 0),
          V3(3.3, 1.72, 0),
          V3(2.52, 2.05, 0),
          V3(2.38, 3.3, 0),
          V3(2.42, 4.9, 0),
          V3(2.75, 5.85, 0),
          V3(x1, 6.1, 0)
        ],
        false,
        'centripetal'
      );
      C.arcLengthDivisions = 300;
      C.updateArcLengths();
      reise.lang = C.getLength();
    };
    /** Ein Bild weiterfahren, hin zur Wand oder heim zum Feld; umkehren geht jederzeit, erst nach dem Ausrollen */
    const fahre = (hin, d) => {
      const R = reise, ende = hin ? R.lang : 0, rest = ende - R.soll, v = Math.sign(rest) * Math.min(REISE, Math.sqrt(2 * ANFAHRT * Math.abs(rest)));
      R.v += klemm(v - R.v, -ANFAHRT * d, ANFAHRT * d);
      if (Math.abs(rest) < 5e-4 && Math.abs(R.v) < 0.03) {
        R.soll = ende;
        R.v = 0;
      } else R.soll = klemm(R.soll + R.v * d, 0, R.lang);
      feder(R, 'm', R.soll, 0.35, d);
      if (R.soll === ende && Math.abs(R.m - ende) < 5e-4) {
        R.m = ende;
        R.mV = 0;
      }
      weg = klemm(R.m / R.lang);
      C.getPointAt(weg, o);
      Object.assign(basis, { x: o.x, xV: 0, soll: o.x });
      by = o.y;
      hub = misch(L0, R.hub, stufe(weg, 0.25, 0.8));
    };
    const ziel = V3(0.27, 0, 0.27),
      p = V3(0.27, 0, 0.27),
      a = V3(0, 0, -1),
      o = V3(0, 0, 0),
      zu = V3(0, 0, 0),
      VOR = V3(1, 0, 0),
      AB = V3(0, 0, -1),
      sch = V3(0, 0, 0),
      zug = V3(0, 0, 0),
      wo = (m, t) => {
        punkt(m, t, v2);
        return zu.set(6.55 - 6.1 - 0.08, basis.x - v2.x, v2.y - hub);
      };
    const eigen = (dt, q) => {
      const d = Math.min(dt, 0.05);
      /* Handgelenk nur kippen, wenn der Arm gerade nach vorn steht: sonst klappt es um */
      if (Math.abs(p.y) < 0.004) kipp += klemm(stufe(weg, 0.3, 0.6) - kipp, -d, d);
      a.lerpVectors(AB, VOR, kipp).normalize();
      let spritz = false;
      if (weg < 1) ziel.copy(RUH);
      else {
        const [st] = STRICHE[n] || [0], [hx, hl] = HALTE[st];
        if (art === 'halt') {
          const da = ruecke(hx, d);
          hub += klemm(hl - hub, -0.05 * d, 0.05 * d);
          ziel.copy(RUH);
          if (da && kipp === 1 && Math.abs(hl - hub) < 1e-3) art = 'an';
        }
        else if (art === 'an') {
          ziel.copy(wo(n, s));
          if (p.distanceTo(ziel) < 0.012) {
            sch.x += d;
            if (sch.x > 0.25) {
              art = 'spritz';
              sch.x = 0;
            }
          }
        }
        else if (art === 'spritz') {
          spritz = true;
          s = Math.min(laenge(n), s + 0.24 * d);
          ziel.copy(wo(n, s));
          if (s >= laenge(n)) {
            n++;
            s = 0;
            male(n, 0);
            alt = -1;
            if (n >= STRICHE.length) {
              art = 'pause';
              warten = 5;
            } else art = STRICHE[n][0] !== st ? 'halt' : 'an';
          } else if (A.zeit - alt > 0.033) {
            alt = A.zeit;
            male(n, s);
          }
        }
        else {
          ziel.copy(RUH);
          warten -= d;
          rein = klemm(warten / 0.8);
          wand.material.opacity = rein;
          if (warten <= 0) {
            n = 0;
            s = 0;
            male(0, 0);
            wand.material.opacity = 1;
            art = 'halt';
          }
        }
      }
      zug.subVectors(ziel, p).multiplyScalar(1 - Math.exp(-d / (art === 'spritz' ? 0.045 : 0.20)));
      p.add(art === 'spritz' ? zug : zug.clampLength(0, 0.4 * d));
      kegel.visible = nebel.visible = spritz && p.distanceTo(ziel) < 0.02;
      nebel.rotation.z += d * 7;
      const f = ikFrei(p, a, q, 16);
      if (weg > 0.3) return f;
      /* Arm wieder nach unten: weich in die Gelenklage, mit der das Legen weitergeht */
      const r = ik(p, f, 0), g = 1 - Math.exp(-d / 0.3);
      return f.map((x, j) => misch(x, r[j], g));
    };
    const zs = A.schilder.neu({
      kap: k,
      text: [''],
      still: true,
      art: 'stark',
      seite: 'o',
      ort: () => o.set(-0.16, 0, 0.985 + L0 - hub),
      da: () => (zust ? 1 : 0)
    }).el.lastElementChild;
    zs.removeAttribute('data-en');
    const hz = V3(0, 0, 0),
      sb = (text, x, y) => A.schilder.neu({
        kap: k,
        text,
        still: true,
        seite: 'o',
        ort: () => hz.copy(inHalle(x, y, 0.02)).applyMatrix4(H.matrixWorld),
        da: () => (weg < 0.02 && k.u < 0.42 ? 1 : 0)
      });
    sb(['Roboter: 30 Fliesen', 'Robot: 30 tiles'], 4.25, 2.64);
    /** Werkzeugwechsel unterwegs: der Sauger zieht sich in den Flansch zurück, dann kommt die Pistole heraus */
    const werkzeug = (w) => {
      const S = A.arm.glied.sauger, a = 1 - stufe(w, 0.36, 0.42), b = stufe(w, 0.42, 0.48);
      S.visible = a > 0.01;
      for (const m of S.children) m.scale.setScalar(Math.max(a, 0.01));
      pist.visible = b > 0.01;
      pist.scale.setScalar(Math.max(b, 0.01));
    };
    const K0 = k.poses;
    /** Aufbruch zur Wand: der Arm ist frei und in der Ruhelage */
    const malen = () => {
      fort = true;
      if (n >= STRICHE.length) n = Z0;
      wand.material.opacity = 1;
      const [hx, hl] = HALTE[STRICHE[n][0]];
      kurve(basis.x, hx);
      Object.assign(reise, { m: 0, mV: 0, soll: 0, v: 0, hub: hl });
      art = 'halt';
      kipp = 0;
      A.F.q = ik(p.copy(A.F.p), A.F.q, 0);
      A.F.eigen = eigen;
      male(n, s);
    };
    /** Aufbruch zum Feld: von der Stelle, an der die Basis an der Wand gerade steht */
    const heim = () => {
      kurve(feld(), basis.x);
      Object.assign(reise, { m: reise.lang, mV: 0, soll: reise.lang, v: 0, hub });
      art = art === 'pause' ? art : 'halt';
    };
    male(Z0, 0);
    // wird beim Streichen je Bild neu gemalt, das kann nur die Grafikkarte schnell genug: nach einem Verlust des Grafikspeichers neu malen
    mc.addEventListener('contextrestored', () => male(n, s));
    return {
      fuehrt: true,
      an: () => {
        fort = false;
        weg = 0;
        i = 1;
        pause = 0;
        Object.assign(basis, { x: feld(), xV: 0, soll: feld() });
        by = BY0;
        hub = L0;
        n = Z0;
        s = 0;
        trag.setze(ABL, 0);
        if (k.u > ZUR_WAND) {
          trag.m.visible = false;
          malen();
          reise.m = reise.soll = reise.lang;
          fahre(true, 0);
        }
      },
      aus: () => {
        A.F.abbruch();
        A.F.eigen = null;
        werkzeug(0);
        kegel.visible = nebel.visible = false;
        fort = false;
        k.poses = K0;
        if (A.F.teil) A.F.loese();
      },
      bild({ u, e, dt, aktiv }) {
        if (aktiv && dt) {
          const d = Math.min(dt, 0.05), soll = u > ZUR_WAND;
          if (fort) {
            if (!soll && weg === 1) heim();
            if (weg < 1 || !soll) fahre(soll, d);
            if (!soll && weg === 0) {
              fort = false;
              A.F.eigen = null;
              A.F.p.copy(RUH);
              A.F.ziel.copy(RUH);
              A.F.w = A.F.zw = 0;
              pause = 1.2;
            }
          } else if (A.F.plan) {
            if (soll) leer();
          } else if (soll) malen();
          else {
            /* Arm in Ruhe: Basis rückt vor das nächste Feld, dann erst die nächste Fliese */
            nachschub(d);
            if (ruecke(feld(), d) && !pause) lege();
          }
          /* Solange der Roboter an der Trennwand ist, bleibt die Kamera auf seiner Seite */
          const m = fort ? stufe(weg, 0.55, 0.95) : 0;
          k.poses = m ? K0.map((P, j) => (j < 3 ? A.regie.poseVon({ poses: K0 }, misch(j / 5, 0.6, m)) : P)) : K0;
        }
        if (aktiv) werkzeug(weg);
        zust = aktiv && weg > 0.02 && weg < 0.985 ? T('Basis fährt, Roboterarm gesperrt', 'Base moving, robot arm locked') : '';
        if (zust && zs.textContent !== zust) zs.textContent = zust;
        gelegt.forEach((m, j) => {
          m.visible = j < i;
        });
        lage();
        trag.bild();
        G.visible = e > 0.35;
      }
    };
  },
};

// ── 5 Bar: Shaker unter die Flaschen, schütteln, einschenken ──
const slot = (n, r = 0.30) => {
  const a = n * 2 * Math.PI / 17;
  return [Math.cos(a) * r, Math.sin(a) * r];
};
/** Bar: Das Glas aus dem Projekt bleibt, seine Füllung (eine große rote Fläche) nicht */
export const leeresGlas = ({ teile: { drink0 } }) => drink0?.children.forEach((m) => {
  const { center, radius } = m.geometry.boundingSphere;
  if (Math.max(...center.toArray().map(Math.abs)) + radius > 0.4) m.visible = false;
});
export const sz_bar = {
  raum: [-0.9, 3.8, -1.46, 3.3, 1.45],
  ohneKlein: true,
  kamera: [
    { c: [1.32, -0.93, 0.60], t: [0.12, 0, 0.31], f: 35, b: 0.014, hub: 0.02 },
    { c: [1.62, -1.00, 0.52], t: [0.05, 0.02, 0.38], f: 42, b: 0.0 },
    { c: [1.02, -0.60, 0.42], t: [0.20, 0.0, 0.29], f: 40, b: 0.02 }
  ],
  async bau(A, k) {
    const [w] = await welten(A).bereit('bar'), W = w.teile.werkzeug, SH = w.teile.shaker;
    for (const g of [W, SH]) if (g) {
      g.position.set(0, 0, 0);
      g.quaternion.identity();
      g.updateMatrix();
    }
    const an = new THREE.Group();
    an.visible = false;
    A.arm.flansch.add(an);
    an.rotation.z = Math.PI / 2; // J6 steht in dieser Szene fest: Werkzeug in den Achsen der Buchse
    if (W) an.add(W);
    if (SH) {
      SH.position.set(0, 0, 0.0836);
      an.add(SH);
    }
    leeresGlas(w); // die Füllung wächst mit
    const rot = new THREE.MeshPhysicalMaterial({
      color: '#7d0f0a',
      roughness: 0.04,
      transparent: true,
      opacity: 0.86,
      clearcoat: 1
    }),
      voll = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0335, 0.031, 1, 48).rotateX(Math.PI / 2).translate(0, 0, 0.5),
        rot
      );
    voll.position.set(0.34, 0.013, 0.013);
    voll.scale.z = 0.0001;
    w.g.add(voll);
    voll.renderOrder = 2;
    const strahl = [0, 1].map(() => {
      const m = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0022, 0.0030, 1, 14, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5),
        new THREE.MeshPhysicalMaterial({
          color: '#e8d8c8',
          roughness: 0.05,
          transparent: true,
          opacity: 0.75,
          clearcoat: 1
        })
      );
      m.visible = false;
      w.g.add(m);
      return m;
    });
    // Bewegung: Shakermitte c, Kippung k (rad) um die Anfahrtsachse
    const FL = [[1, '#dfeaec'], [8, '#c4161c'], [10, '#6e1423']], RUH = { c: [0.25, 0, 0.30], k: 0 }, Z = 0.55 - 0.08;
    const S = [{ ...RUH, T: 0.8 }];
    for (const [n, f] of FL) {
      const [x, y] = slot(n);
      S.push(
        { c: [x, y, Z - 0.07], k: 0, T: 1.5 },
        { c: [x, y, Z + 0.002], k: 0, T: 0.6 },
        { c: [x, y, Z + 0.002], k: 0, T: 1.2, dose: f, n },
        { c: [x, y, Z - 0.07], k: 0, T: 0.6 }
      );
    }
    S.push(
      { c: [0.30, 0.18, 0.30], k: 0.52, T: 1.4 },
      { c: [0.30, 0.18, 0.30], k: 0.52, T: 3.6, schuettel: 1 },
      { c: [0.34, -0.02 + 0.012, 0.255], k: 0, T: 1.4 },
      { c: [0.34, -0.02 + 0.012, 0.255], k: 2.1, T: 1.8, giess: 0 },
      { c: [0.34, -0.02 + 0.012, 0.255], k: 2.23, T: 1.9, giess: 1 },
      { c: [0.34, -0.02 + 0.012, 0.255], k: 0, T: 1.4 },
      { ...RUH, T: 1.6 },
      { ...RUH, T: 1.6, leer: 1 }
    );
    let t = 0, i = 0, q = null, st = { c: new V(...RUH.c), k: 0 }, von = { c: new V(...RUH.c), k: 0 }, fuell = 0;
    const c = new V(),
      a = new V(),
      p = new V(),
      x = new V(),
      u = new V(),
      se = new V(),
      z = new V(0, 0, 1),
      M = new THREE.Matrix4();
    const eigen = (dt, qa) => {
      const s = S[i];
      t += Math.min(dt, 0.05);
      const g = klemm(t / s.T), kk = sanft(g);
      const w0 = Math.atan2(von.c.y, von.c.x),
        w1 = winkelnah(Math.atan2(s.c[1], s.c[0]), w0),
        r0 = Math.hypot(von.c.x, von.c.y),
        r1 = Math.hypot(s.c[0], s.c[1]),
        w_ = misch(w0, w1, kk),
        r = misch(r0, r1, kk);
      c.set(
        Math.cos(w_) * r,
        Math.sin(w_) * r,
        misch(von.c.z, s.c[2], kk) - 0.04 * Math.sin(Math.PI * kk) * Math.min(1, Math.abs(w1 - w0) * 2)
      );
      let kipp = misch(von.k, s.k, kk);
      a.set(Math.cos(w_), Math.sin(w_), 0);
      se.crossVectors(z, a).negate();
      if (s.schuettel) {
        const f = Math.sin(t * 2 * Math.PI * 2.3) * stufe(g, 0, 0.12) * (1 - stufe(g, 0.88, 1));
        u.copy(z).multiplyScalar(Math.cos(kipp)).addScaledVector(se, Math.sin(kipp));
        c.addScaledVector(u, 0.035 * f);
        kipp += f * 0.17;
      }
      u.copy(z).multiplyScalar(Math.cos(kipp)).addScaledVector(se, Math.sin(kipp));
      p.copy(c).addScaledVector(a, -(0.0836 - 0.061));
      qa = ikFrei(p, a, qa, 16);
      A.arm.stelle(qa);
      const e = A.arm.M[5].elements;
      x.set(e[0], e[1], e[2]);
      const y = new V(e[4], e[5], e[6]), wi = Math.atan2(u.dot(y), u.dot(x));
      qa = qa.slice();
      qa[5] += wi;
      st = { c, k: kipp };
      if (s.giess === 1) fuell = Math.max(fuell, g);
      if (s.leer) fuell = Math.max(0, 1 - stufe(g, 0.5, 1));
      if (t >= s.T) {
        von = { c: new V(...s.c), k: s.k };
        i = (i + 1) % S.length;
        t = 0;
      }
      return qa;
    };
    return {
      fuehrt: true,
      an: () => {
        an.visible = true;
        A.arm.glied.sauger.visible = false;
        q = null;
        i = 0;
        t = 0;
        von = { c: A.F.p.clone().setZ(Math.max(0.25, A.F.p.z)), k: 0 };
        A.F.eigen = (dt, qa) => eigen(dt, qa);
      },
      aus: () => {
        an.visible = false;
        A.arm.glied.sauger.visible = true;
        A.F.eigen = null;
        A.F.q = ik(A.F.p.set(0.27, 0, 0.26), [0, 0.2, 0.9, 0, 0.7, 0], 0);
        A.F.ziel.copy(A.F.p);
        A.F.w = A.F.zw = 0;
      },
      bild({ aktiv, dt }) {
        const s = S[i];
        voll.scale.z = 0.0001 + 0.044 * fuell;
        voll.visible = fuell > 0.01;
        const d = strahl[0], g = strahl[1];
        d.visible = aktiv && !!s.dose && t > 0.12 && t < s.T - 0.08;
        if (d.visible) {
          const [sx, sy] = slot(s.n);
          d.position.set(sx, sy, 0.45);
          d.scale.z = 0.098;
          d.material.color.set(s.dose);
        }
        g.visible = aktiv && s.giess === 1;
        if (g.visible) {
          g.position.set(0.34, 0.013, 0.013 + 0.044 * fuell);
          g.scale.z = 0.155 - 0.044 * fuell;
          g.material.color.set('#8c1a12');
        }
      }
    };
  },
};

// ── 6 Labor: Glas aus IN durch das Lichttor nach OK oder DEFECT ──
const toWorld = (deg, x = 0, y = 0) => {
  const c = Math.cos(deg * rad), s = Math.sin(deg * rad);
  return [(0.30 + x) * c - y * s, (0.30 + x) * s + y * c];
};
const RACK = { in: [52, 4, 5], ok: [-42, 4, 5], defect: [-84, 2, 5] }, PL = (n, i) => {
  const [deg, cols, rows] = RACK[n], r = Math.floor(i / cols), c = i % cols;
  const [x, y] = toWorld(deg, (r - (rows - 1) / 2) * 0.022, (c - (cols - 1) / 2) * 0.022);
  return new V(x, y, 0.010);
};
export const sz_labor = {
  raum: LABOR,
  ohneKlein: true,
  kamera: [
    { c: [1.46, -0.44, 0.86], t: [0.13, -0.02, 0.155], f: 41, b: 0.012, hub: 0.03, v: [0, -0.05] }, // Halter und Lichttor bleiben über der Überschrift
    { c: [1.22, -0.22, 0.74], t: [0.12, -0.03, 0.145], f: 43, b: 0.012, v: [0, -0.05] },
    { c: [1.14, -0.52, 0.58], t: [0.13, -0.04, 0.14], f: 43, b: 0.016, v: [0, -0.05] }
  ],
  async bau(A, k) {
    const [, w] = await welten(A).bereit('raum', 'labor'), W = w.teile.werkzeug, GL = w.teile.glas;
    W.position.set(0, 0, 0);
    W.quaternion.identity();
    const an = new THREE.Group();
    an.visible = false;
    A.arm.flansch.add(an);
    // Vom Werkzeug der Szene bleibt das Gehäuse, statt der starren Backen greifen Fin-Ray-Finger
    const gehaeuse = W.children.reduce((a, m) => (m.geometry.attributes.position.count > a.geometry.attributes.position.count ? m : a)), greifer = finRay();
    W.remove(...W.children.filter((m) => m !== gehaeuse));
    an.add(W, greifer.g);
    GL.visible = false;
    // zwanzig Gläser mit Füllung; defekte haben einen Riss
    const koerper = GL.children.filter((m) => m.userData.kopf?.typ === 'Physical'),
      riss = GL.children.find((m) => m.userData.kopf?.typ === 'Basic'),
      DEF = new Set([3, 9, 14, 17]),
      liq = new THREE.CylinderGeometry(0.0066, 0.0066, 1, 24).rotateX(Math.PI / 2).translate(0, 0, 0.5),
      farb = ['#2aa198', '#d08a1d', '#8a5bd0', '#2f7fd0'].map(
        (c) => new THREE.MeshPhysicalMaterial({
          color: c,
          roughness: 0.08,
          transparent: true,
          opacity: 0.72,
          clearcoat: 1
        })
      );
    const G = Array.from({ length: 20 }, (_, i) => {
      const g = new THREE.Group();
      g.name = 'glas';
      for (const m of koerper) {
        const x = new THREE.Mesh(m.geometry, m.material);
        x.renderOrder = 5;
        g.add(x, tiefe(m.geometry, m.material.side));
      }
      if (DEF.has(i)) {
        const x = new THREE.Mesh(riss.geometry, riss.material);
        x.renderOrder = 7;
        g.add(x);
      }
      const f = new THREE.Mesh(liq, farb[i % 4]);
      f.position.z = 0.005;
      f.scale.z = 0.050;
      f.renderOrder = 4;
      f.castShadow = true;
      g.add(f);
      w.g.add(g);
      const s = new Stueck(g, greifer.rand + 0.039); // Glasboden unter der Greiferspitze des Arms: Glas 100 mm, Spitze 61 mm unter dem Flansch
      s.nr = i;
      s.def = DEF.has(i);
      return s;
    });
    let n = 0, ok = 0, de = 0, scan = 0, urteil = 0;
    const grund = (vor) => {
      ok = de = 0;
      G.forEach((s, i) => {
        if (i < vor) s.setze(PL(s.def ? 'defect' : 'ok', s.def ? de++ : ok++), 0);
        else s.setze(PL('in', 19 - i), 0);
      });
      n = vor;
    };
    grund(5);
    const SC = new V(...toWorld(2), 0.032);
    const F = A.F;
    F.unten = null;
    let zu = 0;
    const setz = (s, z) => {
      F.loese();
      s.setze(z, s.w);
    };
    const lauf = new Lauf(A, async (da) => {
      if (n >= 20) {
        await warte(A, 2.2, da);
        if (da()) grund(0);
        return;
      }
      const s = G[n],
        a = s.p.clone(),
        z = PL(s.def ? 'defect' : 'ok', s.def ? de : ok),
        // schräg zum Raster: so passen die Finger zwischen die Nachbargläser; von den beiden Schrägen die, bei der man beide Finger sieht
        w0 = (RACK.in[0] + 45) * rad,
        w1 = (RACK[s.def ? 'defect' : 'ok'][0] + 135) * rad,
        wt = 92 * rad,
        P = (p, boden) => new V(p.x, p.y, boden + s.h);
      scan = 0;
      urteil = 0;
      F.unten = 0.1;
      const gut = await F.fahre([
        { p: P(a, 0.115), w: w0, tempo: 0.42 },
        { p: P(a, a.z), w: w0, tempo: 0.22, tu: () => F.greife(s), warte: 0.4 },
        { p: P(a, 0.115), w: w0, tempo: 0.26 },
        { p: P(SC, 0.115), w: wt, tempo: 0.36 },
        {
          p: P(SC, SC.z),
          w: wt,
          tempo: 0.16,
          tu: () => {
            scan = 0.001;
          },
          warte: 1.15
        }, {
          p: P(SC, 0.115),
          w: wt,
          tempo: 0.24,
          tu: () => {
            scan = 0;
          }
        }, { p: P(z, 0.115), w: w1, tempo: 0.38 }, {
          p: P(z, z.z),
          w: w1,
          tempo: 0.18,
          tu: () => setz(s, z),
          warte: 0.35
        }, { p: P(z, 0.115), w: w1, tempo: 0.3 }]);
      if (gut && da()) {
        n++;
        s.def ? de++ : ok++;
        urteil = 0;
      } else {
        setz(s, PL('in', 19 - s.nr));
      }
    });
    // Prüfebene im Lichttor, vom Glasboden bis unter die Finger
    const eb = schein(
      new THREE.PlaneGeometry(0.11, 0.057).rotateX(Math.PI / 2),
      `float y=u.y; float s=abs(y-uP); a=(smoothstep(.035,.0,s)*.95+exp(-max(uP-y,0.)*9.)*step(y,uP)*.28)*smoothstep(.5,.42,abs(u.x-.5));`,
      { farbe: farbe('akzent'), kopf: 'uniform float uP;', u: { uP: { value: 0 } }, ordnung: 8 }
    );
    eb.position.set(SC.x, SC.y, 0.0605);
    eb.rotation.z = 92 * rad;
    w.g.add(eb);
    eb.visible = false;
    const pv = new V(),
      sch = A.schilder.neu({
        kap: k,
        text: [''],
        still: true,
        art: 'stark',
        seite: 'r',
        ort: () => pv.set(SC.x + 0.03, SC.y - 0.05, 0.19),
        da: () => urteil
      }),
      ss = sch.el.lastElementChild;
    ss.removeAttribute('data-en');
    for (const [t, deg] of [['IN', 52], ['OK', -42], ['DEFECT', -84]]) {
      const [x, y] = toWorld(deg, 0.085);
      A.schilder.neu({ kap: k, text: [t], still: true, seite: 'o', ort: () => pv2.set(x, y, 0.03), da: () => k.te });
    }
    const pv2 = new V();
    return {
      fuehrt: true,
      an: () => {
        grund(5);
        zu = 0;
        an.visible = true;
        A.arm.glied.sauger.visible = false;
        F.unten = 0.1;
        lauf.start();
      },
      aus: () => {
        lauf.halt();
        an.visible = false;
        A.arm.glied.sauger.visible = true;
        F.unten = null;
        F.loese();
      },
      bild({ dt }) {
        zu = nach(zu, F.teil ? 1 : 0, 14, dt);
        greifer.stelle(zu);
        for (const s of G) s.bild();
        if (scan > 0) {
          scan = Math.min(1, scan + dt / 1.0);
          eb.visible = scan < 1;
          eb.material.uniforms.uP.value = scan;
          if (scan > 0.75 && !urteil) {
            urteil = 1;
            const s = G[n];
            ss.textContent = s.def ? 'DEFECT' : 'OK';
            sch.el.classList.toggle('schlecht', s.def);
          }
        } else {
          eb.visible = false;
        }
      }
    };
  },
};
