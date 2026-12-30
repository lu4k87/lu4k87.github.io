// Sechs Szenen: die Bühne löst sich in einer Kugelwelle auf, die echte Szene wächst um den Arm; dort arbeitet er an der jeweiligen Aufgabe
import * as THREE from 'three';
import { Welt } from '../welt.js';
import { uni, farbe } from '../buehne.js';
import { Faden } from '../faden.js';
import { rund } from '../teile.js';
import { laborwand } from '../laborwand.js';
import { raster } from '../raster.js';
import { klemm, anteil, stufe, nach, rad, T, RUHIG } from '../hilfe.js';
import { V } from './helfer.js';
import { ladewanne, Umschlag } from './umschlag.js';
import { schritte } from './schrittlicht.js';
import { monitor } from './monitor.js';
const WELT = {
    deckblatt: ['raum'],
    teil_start: ['raum'],
    warum: ['raum'],
    umgebung: ['raum'],
    held: ['raum'],
    rcu: ['raum'],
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
  raum: { himmel: [0.5, 0.52, 0.54], licht: { restDunkel: 0.51 }, fertig: (w) => { raster(w); laborwand(w); } },
  logistik: { weit: [2.6, 6.5], himmel: [0.62, 0.65, 0.68], licht: { restDunkel: 0.54 } },
  amr: { himmel: [0.62, 0.65, 0.68], mitte: [0, 0, 0], auge: [0.5, 0, 0.5], licht: { restDunkel: 0.54 } },
  bau: { himmel: [0.5, 0.53, 0.56], auge: [0.3, 0.3, 0.45], licht: { restDunkel: 0.51 } },
  bar: {
    huelle: [0.016, 0.011, 0.008],
    himmel: [0.02, 0.018, 0.016],
    auge: [0.34, 0, 0.32],
    licht: { restHell: 2.3, restDunkel: 2.2, umHell: 1.73, umDunkel: 1.88, sonneHell: 1.6, sonneDunkel: 2.13 }
  },
  labor: { himmel: [0.5, 0.52, 0.54], licht: { restDunkel: 0.51 } },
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
      if (E[x] > 0 && naechst(y) < 1) sicht.set(w, { r: RADIUS(E[x]), i: RADIUS(naechst(y)), mensch: !WELT[REIHE[x]].includes('labor'), fern: OPT[WELT[REIHE[y + 1]]?.[0]]?.huelle ? 1 - 0.98 * stufe(naechst(y), 0.02, LICHT) : 1 });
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
      const s = K[a].ohnePerson ? null : sicht.get('raum');
      A.person.r = s?.mensch ? s.r : 0; // am Tisch mit den Reagenzgläsern steht niemand
      A.person.i = s?.mensch ? s.i : 0;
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
      w.mitWelle(s?.r ?? 1e3, s?.i ?? 0);
      if (s) {
        w.u.uRadius.value = s.r;
        w.u.uInnen.value = s.i;
        w.u.uFern.value = s.fern;
        if (w.uHuelle) w.uHuelle.value = licht === p ? 1e3 : s.r; // die dunkle Hülle steht schon hinter der Welle, sonst scheint der helle Seitengrund durch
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
export const HOCH = { L: 0.0667, M: 0.05, S: 0.0333 };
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
    /* Ampel: nur Grün leuchtet, solange die Zelle arbeitet */
    for (const m of w.teile.fest.children) {
      const b = m.isMesh && (m.geometry.boundingBox || (m.geometry.computeBoundingBox(), m.geometry.boundingBox));
      if (b && b.min.x > 1.1 && b.max.x < 1.2 && b.min.y > -0.16 && b.max.y < -0.07 && b.min.z > 0.39 && m.geometry.attributes.position.count === 82) {
        m.material = m.material.clone();
        m.material.color?.multiplyScalar(0.22);
        m.material.emissive?.multiplyScalar(0.1);
      }
    }
    const M = monitor(A, w);
    const pal = w.teile.palette, z0 = 0.026, ebene = [z0, z0 + HOCH.L, z0 + HOCH.L + HOCH.M];
    let i = 0;
    const ziel = ([, x, y, e, g]) => ({ p: new V(0.300 + x, y, ebene[e]), w: g * rad });
    /* Die Bänder liefern: Kartons rollen durch das Lichtgitter bis an den Anschlag */
    const rollt = new Map(), liefere = (weit) => PACK.forEach(([n], j) => {
      if (j >= i) rollt.set(n, weit + 0.09 * j);
    });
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
        liefere(1.25);
        for (const e of PACK) S[e[0]].weg = 0;
        return;
      }
      while (da() && (rollt.get(PACK[i][0]) || 0) > 0.001) await warte(A, 0.05, da);
      if (!da()) return;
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
    const zeige = schritte(k);
    return {
      fuehrt: true,
      an: () => {
        stelle(i = 2);
        rollt.clear();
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
        for (const [n, x] of rollt) {
          const v = Math.max(0, x - 0.42 * Math.min(1, x * 6 + 0.12) * Math.min(dt || 0, 0.05));
          rollt.set(n, v);
          if (S[n].los && S[n] !== A.F.teil) S[n].m.position.x = S[n].p.x + v;
        }
        zeige(i >= 8 || (rollt.get(PACK[i][0]) || 0) > 0.001 ? 0 : A.F.teil ? 2 : 1);
        M.zeig({ n: Math.min(i, 8), greift: !!A.F.teil, PACK });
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
/** Fassung für das Fenster der Gesamtübersicht: feste Strecke. Das Kapitel selbst steht in fahrt.js */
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

/** Bar: Platz der Flasche n = 1…16 im Karussell */
export const slot = (n, r = 0.30) => {
  const a = n * 2 * Math.PI / 17;
  return [Math.cos(a) * r, Math.sin(a) * r];
};
/** Bar: Das Glas aus dem Projekt bleibt, seine Füllung (eine große rote Fläche) nicht */
export const leeresGlas = ({ teile: { drink0 } }) => drink0?.children.forEach((m) => {
  const { center, radius } = m.geometry.boundingSphere;
  if (Math.max(...center.toArray().map(Math.abs)) + radius > 0.4) m.visible = false;
});
