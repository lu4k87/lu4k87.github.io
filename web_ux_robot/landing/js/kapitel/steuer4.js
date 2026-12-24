// Steuerungskomponenten 9 bis 12: VLA-M · UX | Compact Interface · Tastatur · Remote Control
import * as THREE from 'three';
import { Auftritt } from '../auftritt.js';
import { Ablauf } from '../ablauf.js';
import { Schirm, zahlenfeld } from '../schirm.js';
import { Faden, kreis } from '../faden.js';
import { rund, walze } from '../teile.js';
import { farbe } from '../buehne.js';
import { baueTastatur } from '../tastatur.js';
import { geist, geistStoff } from './grund.js';
import { achsTasten, Halten, mauszeiger } from './steuer1.js';
import { V, hand, Finger, Zielkreuz, schloss } from './helfer.js';
import { HEIM } from '../fuehrung.js';
import { klemm, nach, stufe, misch, sanft, rad, RUHIG } from '../hilfe.js';

const mm = (v) => {
  const s = (v * 1000).toFixed(1);
  return s === '-0.0' ? '0.0' : s;
};
const bogen = (a, b, h, n = 40) => Array.from({ length: n }, (_, i) => {
  const k = i / (n - 1);
  return new V().lerpVectors(a, b, k).setZ(misch(a.z, b.z, k) + Math.sin(Math.PI * k) * h);
});
/** Laptop mit Oberfläche: Deckel klappt beim Aufbau auf */
async function laptop(A, P, o) {
  const m = await P.lade('laptop', { ort: [0, 0, 0.004] }), T = m.teile;
  const s = await Schirm.lade(A, { mass: [0.3044, 0.2012], px: [1456, 960], ...o });
  s.m.position.set(0, -0.0030, 0.102);
  T.glas.add(s.m);
  const auf = (k) => {
    const w = misch(88, -17, sanft(k)) * rad;
    T.deckel.rotation.x = T.glas.rotation.x = w;
  };
  auf(1);
  return { m, s, auf };
}

const BLAU = [0.300, -0.140, 0],
  ROT = [0.330, 0.060, 0],
  GRUEN = [0.230, 0.150, 0],
  LAGER = [[0.135, -0.285, 0], [0.075, -0.315, 0]];
export const vla = {
  schmal: 1.14,
  kamera: [
    {
      c: [1.42, -0.56, 0.40],
      t: [0.752, -0.515, 0.115],
      f: 26,
      b: 0.006,
      fo: 0.72
    }, /* so weit zurück, dass alle nummerierten Punkte des Plans neben dem Laptop im Bild sind */
    { c: [2.00, -0.47, 0.75], t: [0.46, -0.300, 0.20], f: 34, b: 0.003, fo: 1.35 }
  ],
  ring: 8,
  async bau(A, k) {
    const P = new Auftritt(A, 8),
      F = A.F,
      B = new Ablauf(A, { frei: true, hoch: 0.17 }),
      NB = ['1a', '1b', '1c', '1d', '1e', '1f', '1x', '2a', '2b', '2c', '2d', '2e', '2g', '2h', '2f', '2x'],
      L = await laptop(
        A,
        P,
        {
          bilder: Object.fromEntries(NB.map((n) => [n, 'vla_' + n])),
          blicke: Object.fromEntries(NB.filter((n) => !/[ab]$/.test(n)).map((n) => [n, [91, 99, 1020, 776]])),
          kamera: 'ui'
        }
      ),
      s = L.s;
    P.innen.rotation.z = 96 * rad;
    P.spanne();
    const ai = farbe('twin'), S = A.B.S;
    // Plan im Raum wie auf der Karte im Fenster: Ring um das Teil, gestrichelter Ring am Ablageplatz, Bögen, nummerierte Schritte. Fensterbilder: a getippt · b Plan wartet · c…h je Schritt · f fertig · x abgebrochen
    const gB = new THREE.Mesh(rund(0.04, 0.04, 0.04), geistStoff(ai)),
      gG = new THREE.Mesh(walze(0.0225, 0.05), geistStoff(ai));
    for (const g of [gB, gG]) {
      g.renderOrder = 5;
      S.add(g);
    }
    const bo = [0, 1].map(() => {
      const f = new Faden(40, { farbe: ai, breite: 2.6, strich: 0.013 });
      S.add(f);
      return f;
    }), ring = [0, 1].map(() => {
      const f = new Faden(64, { farbe: ai, breite: 2 });
      S.add(f);
      return f;
    }), lager = LAGER.map((p) => {
      const f = new Faden(64, { farbe: ai, breite: 1.8, strich: 0.012 });
      f.setze(kreis(0.031, 0.002, 64, 0, 6.2832, new V(p[0], p[1], 0)));
      S.add(f);
      return f;
    });
    const PLAN = {
      1: [[0.30, -0.14, 0.055], [0.33, 0.06, 0.10], [0.27, 0, 0.21]],
      2: [[0.30, -0.14, 0.055], [0.135, -0.285, 0.06], [0.23, 0.15, 0.065], [0.075, -0.315, 0.07], [0.27, 0, 0.21]]
    },
      h = new V();
    let auf = 1, ph = 'a', pt = 0, lauf = 0, plan = 0, schritt = 0, wahl = null, halt = 0;
    const nr = [0, 1, 2, 3, 4].map(
      (i) => A.schilder.neu({
        kap: k,
        text: [String(i + 1)],
        art: 'zahl',
        still: true,
        ort: () => h.set(...(PLAN[auf][i] || [0, 0, 0])),
        da: () => (PLAN[auf][i] ? plan : 0),
        matt: () => (wahl == null || wahl === i ? 1 : 0.5)
      })
    ),
      sl = A.schilder.neu({
        kap: k,
        text: ['freie Plätze', 'free spots'],
        still: true,
        seite: 'o',
        ort: () => h.set(0.095, -0.305, 0.095),
        da: () => plan * (auf === 2 && A.regie.quer && !(ph === 'c' && schritt > 4) ? 1 : 0)
      });
    void sl; /* schmal: Platz für die Nummern */
    const kn = {};
    k.el.querySelectorAll('[data-tu]').forEach((b) => {
      kn[b.dataset.tu] = b;
    });
    const zust = () => {
      kn.v_1.classList.toggle('gedrueckt', auf === 1);
      kn.v_2.classList.toggle('gedrueckt', auf === 2);
      kn.ausfuehren.setAttribute('aria-disabled', String(ph !== 'b'));
      kn.abbruch.setAttribute('aria-disabled', String(ph !== 'b' && ph !== 'c'));
      kn.abbruch.classList.toggle('faehrt', ph !== 'b');
    };
    const START = { blau: [...BLAU], rot: [...ROT], gruen: [...GRUEN] }, waehle = (n, hart) => {
      lauf++;
      F.abbruch();
      if (F.teil) F.loese();
      A.ordne(START);
      auf = n;
      ph = 'a';
      pt = 0;
      schritt = 0;
      s.setze(n + 'a', hart);
      zust();
    }, setzePh = (p, bild) => {
      ph = p;
      pt = 0;
      if (bild) s.setze(auf + bild);
      zust();
    };
    const los = async () => {
      if (ph !== 'b') return;
      const l = ++lauf, ok = () => l === lauf;
      A.fluss.puls();
      setzePh('c', 'c');
      const T = A.teile;
      const zeig = (n) => {
        schritt = n;
        s.setze(auf + 'cdegh'[n - 1]);
      };
      schritt = 1;
      if (!await B.hole(T.blau) || !ok()) return;
      zeig(2);
      if (!await B.lege(auf === 1 ? [ROT[0], ROT[1], 0, 0.04] : LAGER[0]) || !ok()) return;
      zeig(3);
      if (auf === 2) {
        if (!await B.hole(T.gruen) || !ok()) return;
        zeig(4);
        if (!await B.lege(LAGER[1]) || !ok()) return;
        zeig(5);
      }
      if (!await F.fahre([{ p: HEIM, w: 0, tempo: 0.3 }]) || !ok()) return;
      schritt = 9;
      setzePh('f', 'f');
    };
    /* „No, change it“: der Satz steht wieder im Eingabefeld · „Abort“: die Fahrt hält an */
    const ab = () => {
      if (ph !== 'b' && ph !== 'c') return;
      s.setze(auf + (ph === 'b' ? 'a' : 'x'));
      lauf++;
      F.abbruch();
      halt = 2.8;
      ph = 'x';
      pt = 0;
      zust();
    };
    return {
      gruppe: P.g,
      fuehrt: true,
      teile: START,
      an: () => {
        B.an();
        waehle(1, true);
      },
      aus: () => {
        lauf++;
      },
      tu: { v_1: () => waehle(1), v_2: () => waehle(2), ausfuehren: los, abbruch: ab },
      bild({ e, aktiv, dt, t }) {
        P.zeige(stufe(e, 0.1, 0.7));
        if (P.g.visible) L.auf(stufe(e, 0.25, 0.85));
        s.bild(dt, P.g.visible ? stufe(e, 0.7, 1) : 0);
        if (aktiv) {
          B.schritt(dt, null);
          pt += dt;
          if (ph === 'a' && pt > 1.3) {
            setzePh('b', 'b');
            A.fluss.puls(5);
          } else if (ph === 'b' && pt > 3.4 && A.selbst(6)) los();
          else if (ph === 'f' && pt > 3.2 && A.selbst(5)) waehle(auf === 1 ? 2 : 1);
          else if (ph === 'x' && pt > halt) waehle(auf);
        }
        plan = nach(plan, aktiv && (ph === 'b' || ph === 'c') ? stufe(e, 0.7, 1) : 0, 7, dt);
        wahl = ph === 'c' ? schritt - 1 : null;
        nr.forEach((x, i) => x.el.classList.toggle('fertig', ph === 'c' && i < schritt));
        const an = plan > 0.01, eins = auf === 1;
        gB.visible = an && !(ph === 'c' && schritt > 2);
        gG.visible = an && !eins && schritt < 5;
        gB.position.set(...(eins ? [ROT[0], ROT[1], 0.0405] : LAGER[0]));
        gG.position.set(...LAGER[1]);
        gB.material.uniforms.uK.value = gG.material.uniforms.uK.value = plan * (0.75 + 0.25 * Math.sin(t * 3));
        const A1 = new V(BLAU[0], BLAU[1], 0.045),
          Z1 = eins ? new V(ROT[0], ROT[1], 0.085) : new V(LAGER[0][0], LAGER[0][1], 0.045),
          A2 = new V(GRUEN[0], GRUEN[1], 0.055),
          Z2 = new V(LAGER[1][0], LAGER[1][1], 0.055);
        bo[0].visible = an;
        bo[1].visible = an && !eins;
        if (an) {
          bo[0].setze(bogen(A1, Z1, eins ? 0.075 : 0.09));
          bo[0].U.uK.value = plan * (schritt > 2 ? 0.25 : 0.95);
          bo[0].U.uZug.value = t * 0.05;
          if (!eins) {
            bo[1].setze(bogen(A2, Z2, 0.17));
            bo[1].U.uK.value = plan * 0.9;
            bo[1].U.uZug.value = t * 0.05;
          }
        }
        lager.forEach((f, i) => {
          f.visible = an && !eins && !(ph === 'c' && schritt > (i ? 4 : 2));
          f.U.uK.value = plan * 0.8;
        });
        [BLAU, GRUEN].forEach((p, i) => {
          ring[i].visible = an && (i === 0 || !eins) && !(ph === 'c' && schritt > (i ? 3 : 1));
          if (ring[i].visible) {
            ring[i].setze(kreis(i ? 0.038 : 0.042, 0.002, 64, 0, 6.2832, h.set(p[0], p[1], 0)));
            ring[i].U.uK.value = plan * 0.85;
          }
        });
      }
    };
  },
};

const TF = {
  'x+': [320.1, 334.3, 203.5, 92.5],
  'x-': [320.1, 545.9, 203.5, 92.5],
  'y+': [269.8, 384.6, 92.5, 203.5],
  'y-': [481.4, 384.6, 92.5, 203.5],
  'z+': [593.9, 326.4, 56, 56],
  'z-': [593.9, 590.4, 56, 56]
},
  TK = { saug: [971, 144, 137, 76], los: [826, 144, 137, 76], heim: [826, 307, 137, 60] };
const TN = {
  'x+': ['Vor, X+', 'Forward, X+'],
  'x-': ['Zurück, X−', 'Back, X−'],
  'y+': ['Links, Y+', 'Left, Y+'],
  'y-': ['Rechts, Y−', 'Right, Y−'],
  'z+': ['Hoch, Z+', 'Up, Z+'],
  'z-': ['Runter, Z−', 'Down, Z−']
};
export const touch = {
  schmal: 1.06,
  kamera: [
    { c: [1.22, -0.70, 0.34], t: [0.752, -0.520, 0.120], f: 25, b: 0.010, fo: 0.53 },
    { c: [1.71, -0.52, 0.73], t: [0.47, -0.320, 0.21], f: 35, b: 0.003, fo: 1.11 }
  ],
  ring: 9,
  async bau(A, k) {
    const P = new Auftritt(A, 9),
      F = A.F,
      B = new Ablauf(A, { tempo: 0.17 }),
      O = new THREE.Group(),
      [m, H] = await Promise.all([P.lade('panel', { in: O }), hand(A)]);
    P.innen.add(O);
    P.innen.rotation.z = 86 * rad;
    O.position.z = 0.112;
    O.rotation.x = -18 * rad;
    O.scale.setScalar(1.05);
    P.spanne();
    void m;
    const s = await Schirm.lade(
      A,
      {
        mass: [0.217, 0.136],
        px: [1280, 800],
        bilder: { a: 'touch' },
        an: { datei: 'touch_an', feld: [0, 0, 1280, 800] }
      }
    );
    s.m.position.set(0, -0.0022, 0);
    O.add(s.m);
    achsTasten(s, TF, [421.9, 486.4], 152);
    for (const [x, a] of [[355, 'x'], [424.5, 'y'], [494.6, 'z']])
      s.zahl(
        [x, 299, 48.6, 18],
        zahlenfeld(() => mm(F.p[a]), { gross: 13.07, fett: 700, aus: 'right', grund: '#0d1529' })
      );
    const fi = new Finger(A, H, O, { dreh: [38 * rad, -8 * rad, 24 * rad], normal: new V(0, -1, 0), weg: 0.020 }),
      HT = new Halten(),
      z = new V(),
      z2 = new V(),
      welle = new Faden(48, { farbe: farbe('akzent'), breite: 2.4 });
    A.B.S.add(welle);
    let zi = 'x+', dr = 0, wt = 9, wp = [420, 380], tip = null, tipT = 0;
    const lokal = (r, aus) => aus.set(
      ((r[0] + r[2] / 2) / 1280 - 0.5) * 0.217,
      -0.0024,
      (0.5 - (r[1] + r[3] / 2) / 800) * 0.136
    ),
      tipp = (n) => {
        tip = n;
        tipT = 0.42;
      };
    s.knoepfe(k, [...Object.keys(TF).map((n) => ({ n, name: TN[n], rect: TF[n], halt: (an) => HT.setze(n, an) })), {
      n: 'saug',
      name: ['Ansaugen', 'Suction'],
      rect: TK.saug,
      klick: () => {
        tipp('saug');
        if (!F.teil) B.greifer();
      }
    }, {
      n: 'los',
      name: ['Loslassen', 'Release'],
      rect: TK.los,
      klick: () => {
        tipp('los');
        if (F.teil) B.greifer();
      }
    }, {
      n: 'heim',
      name: ['Home-Pose', 'Home'],
      rect: TK.heim,
      klick: () => {
        tipp('heim');
        B.heim();
      }
    }], true);
    return {
      gruppe: P.g,
      fuehrt: true,
      teile: B.teile,
      an: () => B.an(),
      halt: (id, an) => HT.setze(id, an),
      tu: {
        heim() {
          tipp('heim');
          B.heim();
        },
        saug() {
          tipp('saug');
          if (!F.teil) B.greifer();
        },
        los() {
          tipp('los');
          if (F.teil) B.greifer();
        }
      },
      aus: () => { HT.t = {}; },
      bild({ e, aktiv, dt, t }) {
        P.zeige(stufe(e, 0.1, 0.8));
        if (!P.g.visible) {
          welle.visible = false;
          H.zeige(0);
          return;
        }
        const da = stufe(e, 0.7, 1);
        H.zeige(da);
        s.bild(dt, stufe(e, 0.6, 1));
        if (aktiv) B.schritt(dt, HT.wert(0.12));
        const a = B.achse(0.10);
        let b = 0.24, w = null;
        for (const n in TF) {
          const q = HT.t[n] ? 9 : a[n[0]] * (n[1] === '+' ? 1 : -1);
          if (q > b) {
            b = q;
            w = n;
          }
        }
        if (!aktiv) w = null;
        tipT -= dt;
        if (tipT > 0) w = null;
        if (w && w !== zi) {
          zi = w;
        }
        const ziel = tipT > 0 ? TK[tip] : TF[zi];
        lokal(ziel, z);
        const nahe = fi.nah(z) < 0.012;
        for (const n in TF) s.druck(n, n === w && nahe ? 1 : 0); /* leuchtet erst unter dem Finger */
        const soll = (w && nahe) || (tipT > 0 && tipT < 0.32) ? 1 : 0;
        if (soll && dr < 0.2 && wt > 0.3) {
          wt = 0;
          wp = [ziel[0] + ziel[2] / 2, ziel[1] + ziel[3] / 2];
        }
        dr = nach(dr, soll, soll ? 18 : 12, dt);
        fi.bild(z, dr, dt || 1, RUHIG ? 0 : t);
        wt += dt;
        const q = klemm(wt / 0.55);
        welle.visible = q < 1 && da > 0.5;
        if (welle.visible) {
          const Q = [];
          for (let j = 0; j < 48; j++) {
            const x = j / 47 * 6.2832, r = 22 + 80 * q;
            Q.push(s.punkt(wp[0] + Math.cos(x) * r, wp[1] + Math.sin(x) * r, new V()));
          }
          welle.setze(Q);
          welle.U.uK.value = (1 - q) * da;
        }
        void z2;
      }
    };
  },
};

export const tastatur = {
  schmal: 1.08,
  kamera: [
    { c: [1.24, -0.72, 0.36], t: [0.745, -0.520, 0.020], f: 25, b: 0.010, fo: 0.58 },
    { c: [1.84, -0.67, 0.74], t: [0.45, -0.290, 0.185], f: 36, b: 0.003, fo: 1.25 }
  ],
  ring: 10,
  haeltStopp: false,
  async bau(A, k) {
    const P = new Auftritt(A, 10),
      F = A.F,
      blau = farbe('twin'),
      [G, H] = await Promise.all([geist(A, blau), hand(A)]),
      tb = baueTastatur(P.bau);
    P.innen.add(tb);
    tb.position.z = 0.012;
    tb.rotation.set(7 * rad, 0, 84 * rad, 'ZYX');
    tb.scale.setScalar(0.92);
    const g = new THREE.Group();
    A.B.dinge.add(g);
    g.add(G);
    P.spanne();
    const ZK = new Zielkreuz(A), bahn = new Faden(40, { farbe: blau, breite: 3, schweif: 0.09, grundk: 0.45 });
    A.B.S.add(bahn);
    const fi = new Finger(A, H, tb, { dreh: [-34 * rad, -6 * rad, 26 * rad], normal: new V(0, 0, 1), weg: 0.016 }),
      z = new V(),
      h = new V();
    let modus = 't',
      sicht = 1,
      achse = 0,
      wart = false,
      dreh = 0,
      skript = 0,
      st = 0.6,
      dr = 0,
      gq = null,
      faehrt = false,
      kx = 0;
    const ziel = new V(0.27, 0, 0.26),
      start = new V(),
      name = {
        t: ['T: Ziel verschieben', 'T: move target'],
        r: ['R: Ziel drehen', 'R: rotate target'],
        g: ['G: Ziel ein- und ausblenden', 'G: show or hide target'],
        enter: ['Enter: Bahn ausführen', 'Enter: run path'],
        entf: ['Entf: Bahn verwerfen', 'Delete: discard path'],
        esc: ['Esc: Ziel zurücksetzen', 'Esc: reset target'],
        leer: ['Leertaste: E-STOP', 'Space bar: E-STOP']
      };
    const drueck = (n) => {
      const q = tb.taste[n];
      if (!q) return;
      q.soll = 1;
      q.t = 0.24;
      kx = 1;
      this_.letzt = n;
    }, this_ = { letzt: 't' };
    const verschiebe = () => {
      const O = [[0.31, -0.13, 0.17], [0.23, 0.19, 0.20], [0.33, 0.05, 0.13], [0.20, -0.21, 0.26]], o = O[skript++ % 4];
      start.copy(F.p);
      ziel.set(...o);
      achse = skript % 3;
      wart = true;
    }, tu = {
      t() {
        modus = 't';
        sicht = 1;
        if (!faehrt) verschiebe();
      },
      r() {
        modus = 'r';
        sicht = 1;
        achse = 2;
        if (!faehrt) {
          start.copy(F.p);
          ziel.copy(F.p);
          dreh = F.w + (Math.abs(F.w) > 0.8 ? -F.w : 1.35);
          wart = true;
        }
      },
      g() {
        sicht = sicht ? 0 : 1;
      },
      async enter() {
        if (!wart || faehrt || F.stopp) return;
        faehrt = true;
        A.fluss.puls();
        const ok = await F.fahre([{ warte: 0.25 }, { p: ziel, w: modus === 'r' ? dreh : F.zw, tempo: 0.26 }]);
        faehrt = false;
        if (ok) wart = false;
      },
      entf() {
        wart = false;
        ziel.copy(F.p);
        dreh = F.w;
      },
      esc() {
        wart = false;
        ziel.copy(F.p);
        dreh = F.w;
      },
      leer() {
        A.stopp(!F.stopp);
        faehrt = false;
      }
    };
    const taste = (n) => {
      A.beruehrt();
      drueck(n);
      tu[n]();
    };
    for (const n in name)
      A.griffe.neu({
        kap: k,
        name: name[n],
        art: 'leer',
        mass: n === 'leer' ? 60 : 44,
        ort: () => tb.taste[n].m.getWorldPosition(h),
        an: () => P.k > 0.9,
        klick: () => taste(n)
      });
    addEventListener('keydown', (e) => {
      if (A.regie?.kap[A.regie.akt] !== k || k.te < 0.5 || e.ctrlKey || e.metaKey || e.altKey || e.repeat ||
        e.target.closest?.('button,a,input,dialog'))
        return;
      const n = { t: 't', r: 'r', g: 'g', enter: 'enter', delete: 'entf', escape: 'esc' }[e.key.toLowerCase()];
      if (n) {
        e.preventDefault();
        taste(n);
      }
    });
    const s1 = A.schilder.neu({
      kap: k,
      text: ['<span></span>', '<span></span>'],
      still: true,
      seite: 'o',
      ort: () => {
        tb.taste[this_.letzt].m.getWorldPosition(h);
        h.z += 0.03;
        return h;
      },
      da: () => kx
    });
    s1.el.lastElementChild.removeAttribute('data-en');
    let alt = '';
    const FOLGE = ['t', 'enter', 'r', 'enter', 't', 'entf', 't', 'enter'];
    return {
      gruppe: P.g,
      fuehrt: true,
      teile: { gruen: [0.14, 0.30, 0] },
      tu: Object.fromEntries(Object.keys(name).map((n) => ['t_' + n, () => taste(n)])),
      an: () => {
        skript = 0;
        st = 0.5;
        wart = faehrt = false;
        modus = 't';
        sicht = 1;
        ziel.copy(F.p);
        dreh = F.w;
        this_.i = 0;
      },
      aus: () => {
        faehrt = false;
      },
      bild({ e, aktiv, dt, t }) {
        P.zeige(stufe(e, 0.1, 0.8));
        const da = stufe(e, 0.65, 1);
        g.visible = P.g.visible;
        if (!P.g.visible) {
          ZK.bild(F.p, 0, 0, 0, dt);
          bahn.visible = false;
          H.zeige(0);
          return;
        }
        for (const m of tb.schrift) m.opacity = stufe(e, 0.55, 0.95);
        H.zeige(da);
        if (aktiv && A.selbst(4.5) && !F.stopp && !faehrt) {
          st -= dt;
          if (st < 0) {
            const n = FOLGE[(this_.i = (this_.i || 0) + 1) % FOLGE.length];
            drueck(n);
            tu[n]();
            st = n === 'enter' ? 1.0 : 1.7;
          }
        }
        if (aktiv && A.selbst(6) && F.stopp) A.stopp(false);
        let nd = 0;
        for (const n in tb.taste) {
          const q = tb.taste[n];
          q.t = (q.t || 0) - dt;
          if (q.t < 0) q.soll = 0;
          q.k = nach(q.k, q.soll, q.soll ? 40 : 16, dt);
          q.m.position.z = -q.k * 0.0034;
          q.s?.color.set('#7ff5e2').multiplyScalar(1 + q.k * 1.6);
          if (n === this_.letzt) nd = q.k;
        }
        kx = nach(kx, tb.taste[this_.letzt].t > -1.0 ? 1 : 0, 8, dt);
        const L = tb.taste[this_.letzt];
        z.set(L.x, L.y - 0.001, tb.oben - L.k * 0.0034);
        dr = nach(dr, L.soll, 24, dt);
        fi.bild(z, dr, dt || 1, RUHIG ? 0 : t);
        void nd;
        const tx = name[this_.letzt][document.documentElement.lang === 'en' ? 1 : 0];
        if (tx !== alt) {
          alt = tx;
          s1.el.lastElementChild.textContent = tx;
        }
        const p = wart || faehrt ? ziel : F.p, w = modus === 'r' && (wart || faehrt) ? dreh : F.w;
        ZK.bild(h.copy(p).setZ(p.z), w, aktiv ? sicht * da : 0, modus === 'r', dt, wart && !faehrt ? achse : -1);
        const vor = wart && sicht ? (faehrt ? 0.35 : 1) : 0;
        G.stoff.uniforms.uK.value = nach(G.stoff.uniforms.uK.value, vor * da * 0.9, 9, dt);
        G.visible = G.stoff.uniforms.uK.value > 0.01;
        if (G.visible) {
          const l = klemm(((t * 0.55) % 1.35)),
            kk = faehrt ? 1 : sanft(l),
            q = new V().lerpVectors(faehrt ? ziel : start, ziel, kk);
          G.stelle(gq = A.ik(q, gq || F.q, misch(F.w, w, kk)));
        }
        bahn.visible = vor > 0 && da > 0.1 && modus === 't';
        if (bahn.visible) {
          bahn.setze(bogen(start, ziel, 0));
          bahn.U.uK.value = da * vor;
          bahn.U.uKopf.value = (t * 0.55 % 1.35) * bahn.laenge;
        }
      }
    };
  },
};

const RJ = {
  'x+': [1206.9, 402.5, 108.1, 49.2],
  'x-': [1206.9, 514.9, 108.1, 49.2],
  'y+': [1180.2, 429.2, 49.2, 108.1],
  'y-': [1292.6, 429.2, 49.2, 108.1],
  'z+': [1358, 398.3, 46, 44],
  'z-': [1358, 524.3, 46, 44]
};
export const remote = {
  schmal: 1.1,
  kamera: [
    {
      c: [1.44, -0.50, 0.42],
      t: [0.752, -0.515, 0.120],
      f: 27,
      b: 0.006,
      fo: 0.72
    }, /* ab der Mitte beide Rechner im Bild: das Schloss wandert sichtbar zwischen ihnen */
    { c: [1.90, -0.42, 0.72], t: [0.74, -0.24, 0.10], f: 35, b: 0.002, fo: 1.1 },
    { c: [1.96, -0.31, 0.67], t: [0.73, -0.235, 0.105], f: 35, b: 0.002, fo: 1.15 }
  ],
  ring: 11,
  ruhe: 0.8,
  async bau(A, k) {
    const P = new Auftritt(A, 11),
      F = A.F,
      B = new Ablauf(A, { tempo: 0.12 }),
      L = await laptop(
        A,
        P,
        {
          bilder: { a: 'remote_a', b: 'remote_b', c: 'remote_c' },
          blick: [91, 99, 1020, 776],
          blicke: { a: [91, 99, 1020, 776], b: [91, 99, 1020, 776], c: [91, 99, 1020, 776] },
          kamera: 'ui'
        }
      ),
      s = L.s;
    P.innen.rotation.z = 98 * rad;
    const S = A.B.S, ak = farbe('akzent');
    // zweiter Platz: der Arbeitsplatz-Monitor auf dem Nachbarteller
    const wl = new THREE.Group(), PW = new Auftritt(A, 0), mo = await PW.lade('monitor', { mass: 0.46 });
    PW.klein = null;
    PW.g.rotation.z = -A.B.plaetze[0].rotation.z * 0;
    mo.rotation.z = 86 * rad;
    const sw = await Schirm.lade(
      A,
      { mass: [0.597, 0.336], px: [1920, 1080], bilder: { a: 'rcu' }, blick: [91, 99, 1484, 896], kamera: 'ui' }
    );
    sw.m.position.set(0, -0.0034, 0.3315);
    mo.add(sw.m);
    PW.innen.position.z = 0.004;
    P.spanne();
    PW.spanne();
    void wl;
    const Sl = schloss();
    Sl.scale.setScalar(1.25);
    S.add(Sl);
    const lin = [
      new Faden(48, { farbe: ak, breite: 2.6, schweif: 0.08, grundk: 0.5 }),
      new Faden(48, { farbe: ak, breite: 2.6, schweif: 0.08, grundk: 0.5 })
    ];
    S.add(...lin);
    const z = mauszeiger();
    z.scale.setScalar(0.010);
    L.m.teile.glas.add(z);
    const pL = new V(),
      pW = new V(),
      pA = new V(0.02, 0, 0.36),
      h = new V(),
      zp = new V(0, -0.0036, 0.10),
      hm = new V();
    let ph = 'a', pt = 0, tok = 0, riss = 0, halt = 0;
    const sagt = A.schilder.neu({
      kap: k,
      text: ['Halt nach 0,4&nbsp;s', 'Stopped after 0.4&nbsp;s'],
      still: true,
      seite: 'r',
      ort: () => h.copy(A.arm.spitze).setZ(A.arm.spitze.z + 0.05),
      da: () => halt
    }),
      n1 = A.schilder.neu({
        kap: k,
        text: ['Laptop<span class="nam"> im Heimnetz</span>', 'Laptop<span class="nam"> on the home network</span>'],
        still: true,
        seite: 'o',
        ort: () => L.m.teile.glas.localToWorld(h.set(-0.105, 0, 0.212)),
        da: () => stufe(k.u, 0.1, 0.4)
      }),
      n2 = A.schilder.neu({
        kap: k,
        text: ['Arbeitsplatz', 'Workstation'],
        still: true,
        seite: 'o',
        ort: () => mo.localToWorld(h.set(-0.20, 0, 0.518)),
        da: () => stufe(k.u, 0.1, 0.4)
      }),
      n3 = A.schilder.neu({
        kap: k,
        text: ['Control-Lock'],
        still: true,
        art: 'weit',
        seite: 'r',
        ort: () => h.setFromMatrixColumn(A.B.K.matrixWorld, 0).multiplyScalar(0.018).add(Sl.position),
        da: () => stufe(k.u, 0.2, 0.5)
      }),
      n4 = A.schilder.neu({
        kap: k,
        text: ['„Allow“ oder „Deny“?', '“Allow” or “Deny”?'],
        still: true,
        seite: 'r',
        ort: () => h.copy(pW).setZ(pW.z - 0.06),
        da: () => (ph === 'b' ? stufe(pt, 0.5, 0.8) : 0)
      });
    void sagt;
    void n1;
    void n2;
    void n3;
    void n4;
    const kn = {};
    k.el.querySelectorAll('[data-tu]').forEach((b) => {
      kn[b.dataset.tu] = b;
    });
    const geh = (p, bild) => {
      ph = p;
      pt = 0;
      if (bild) s.setze(bild);
      kn.anfragen.setAttribute('aria-disabled', String(p !== 'a'));
      kn.erlauben.setAttribute('aria-disabled', String(p !== 'b'));
      kn.trennen.setAttribute('aria-disabled', String(p !== 'c'));
    };
    const tu = {
      anfragen() {
        if (ph === 'a') {
          geh('b', 'b');
        }
      },
      erlauben() {
        if (ph === 'b') geh('c', 'c');
      },
      trennen() {
        if (ph === 'c') {
          geh('r');
          riss = 1;
        }
      }
    };
    return {
      gruppe: P.g,
      fuehrt: true,
      teile: B.teile,
      an: () => {
        B.an();
        s.setze('a', true);
        geh('a');
        tok = 0;
        riss = 0;
      },
      aus: () => {
        F.faktor = 1;
      },
      tu,
      bild({ e, aktiv, dt, t }) {
        P.zeige(stufe(e, 0.1, 0.7));
        PW.zeige(stufe(e, 0.3, 0.9));
        if (aktiv || e > 0.02) A.klein[0].soll = e > 0.02 ? 0 : 1;
        if (!P.g.visible) {
          A.klein[0].soll = 1;
          Sl.visible = false;
          lin.forEach((f) => {
            f.visible = false;
          });
          return;
        }
        L.auf(stufe(e, 0.25, 0.85));
        s.bild(dt, stufe(e, 0.7, 1));
        sw.bild(dt, stufe(e, 0.7, 1));
        const da = stufe(e, 0.7, 1);
        if (aktiv) {
          pt += dt;
          const auto = A.selbst(5);
          if (auto) {
            if (ph === 'a' && pt > 1.8) tu.anfragen();
            else if (ph === 'b' && pt > 2.0) tu.erlauben();
            else if (ph === 'c' && pt > 7.5) tu.trennen();
          }
          if (ph === 'r' && pt > 0.4 && !halt) {
            F.abbruch();
            halt = 1;
          }
          if (ph === 'r' && pt > 3.2) {
            halt = 0;
            riss = 0;
            geh('a', 'a');
          }
          B.frei = !(ph === 'c' && pt > 0.9) && !(ph === 'r' && pt < 0.4);
          if (ph === 'a' && F.teil && !F.plan) { /* Teil bleibt gehalten */ }
          B.schritt(dt, null);
        }
        tok = nach(tok, ph === 'c' || (ph === 'r' && pt < 1.4) ? 1 : 0, 5, dt);
        L.m.teile.glas.updateWorldMatrix(true, true);
        L.m.teile.glas.localToWorld(pL.set(0, 0, 0.205));
        mo.updateWorldMatrix(true, true);
        mo.localToWorld(pW.set(0, 0, 0.51));
        const Q1 = bogen(pL, pW, 0.10, 48), Q2 = bogen(tok > 0.5 ? pL : pW, pA, 0.10, 48);
        lin[0].setze(Q1);
        lin[1].setze(Q2);
        lin[0].visible = lin[1].visible = da > 0.01;
        const ris = riss ? 0.12 + 0.12 * (Math.sin(t * 60) > 0.4 ? 1 : 0) * (pt < 0.5 ? 1 : 0) : 1;
        lin[0].U.uK.value = da * (ph === 'a' ? 0.4 : 0.9);
        lin[1].U.uK.value = da * ris;
        lin[0].U.uKopf.value = ph === 'b' ? (pt * 0.9 % 1.2) * lin[0].laenge : -1;
        lin[1].U.uKopf.value = F.v > 0.006 ? (t * 1.1 % 1.2) * lin[1].laenge : -1;
        lin[1].U.uF.value = farbe(riss ? 'rot' : 'akzent');
        const j = tok * 47, i = Math.min(46, Math.floor(47 - j));
        Sl.visible = da > 0.02;
        h.lerpVectors(Q1[i], Q1[i + 1], klemm(47 - j - i));
        Sl.position.copy(h);
        Sl.position.z += 0.028 * (1 - 0.0) + (RUHIG ? 0 : Math.sin(t * 1.6) * 0.003);
        Sl.rotation.z = A.regie.pose.w + Math.PI / 2 + Math.sin(t * 0.8) * 0.25;
        Sl.scale.setScalar(1.25 * da);
        const a = B.achse(0.10);
        let b = 0.24, w = null;
        if (ph === 'c') for (const n in RJ) {
          const q = a[n[0]] * (n[1] === '+' ? 1 : -1);
          if (q > b) {
            b = q;
            w = n;
          }
        }
        const r = ph === 'a' ? [984, 152, 136, 33] : w ? RJ[w] : null;
        if (r)
          hm.set(
            ((r[0] + r[2] * 0.5) / 1456 - 0.5) * 0.3044,
            -0.0036,
            0.102 + (0.5 - (r[1] + r[3] * 0.6) / 960) * 0.2012
          );
        zp.lerp(hm, 1 - Math.exp(-(dt || 1) * 9));
        z.position.copy(zp);
        z.visible = da > 0.9;
      }
    };
  },
};
