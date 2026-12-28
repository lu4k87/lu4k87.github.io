// Steuerungskomponenten 10 und 11: UX | Compact Interface · Remote Control
import * as THREE from 'three';
import { Auftritt } from '../auftritt.js';
import { Ablauf } from '../ablauf.js';
import { LAPTOP } from '../modell.js';
import { Schirm, zahlenfeld } from '../schirm.js';
import { Faden } from '../faden.js';
import { rund, walze } from '../teile.js';
import { farbe } from '../buehne.js';
import { geistStoff } from './grund.js';
import { achsTasten, Halten, mauszeiger } from './steuer1.js';
import { V, hand, Finger, schloss } from './helfer.js';
import { HEIM } from '../fuehrung.js';
import { klemm, nach, stufe, misch, sanft, rad, RUHIG } from '../hilfe.js';

const mm = (v) => {
  const s = (v * 1000).toFixed(1);
  return s === '-0.0' ? '0.0' : s;
};
export const bogen = (a, b, h, n = 40) => Array.from({ length: n }, (_, i) => {
  const k = i / (n - 1);
  return new V().lerpVectors(a, b, k).setZ(misch(a.z, b.z, k) + Math.sin(Math.PI * k) * h);
});
/** Laptop mit Oberfläche: Deckel klappt beim Aufbau auf */
export async function laptop(A, P, o) {
  const m = await P.lade('laptop', { ort: [0, 0, 0.004] }), T = m.teile;
  const s = await Schirm.lade(A, { mass: LAPTOP.mass, px: [1456, 960], ...o });
  s.m.position.set(...LAPTOP.ort);
  T.glas.add(s.m);
  const auf = (k) => {
    const w = misch(88, -17, sanft(k)) * rad;
    T.deckel.rotation.x = T.glas.rotation.x = w;
  };
  auf(1);
  return { m, s, auf };
}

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
    { c: [1.24, -0.68, 0.34], t: [0.752, -0.52, 0.112], f: 24, b: 0.010, fo: 0.53 },
    { c: [1.54, -0.52, 0.52], t: [0.52, -0.36, 0.20], f: 39, b: 0.003, fo: 1.11 },
    { c: [1.58, -0.44, 0.54], t: [0.50, -0.35, 0.20], f: 37.5, b: 0.003, fo: 1.11 }
  ],
  ring: 9,
  schablone: true,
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
      name: ['Startposition', 'Start position'],
      rect: TK.heim,
      klick: () => {
        tipp('heim');
        B.heim();
      }
    }], true);
    return {
      gruppe: P.g,
      fuehrt: true,
      teile: B.satz,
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

const RJ = {
  'x+': [1206.9, 402.5, 108.1, 49.2],
  'x-': [1206.9, 514.9, 108.1, 49.2],
  'y+': [1180.2, 429.2, 49.2, 108.1],
  'y-': [1292.6, 429.2, 49.2, 108.1],
  'z+': [1358, 398.3, 46, 44],
  'z-': [1358, 524.3, 46, 44]
};
/** Schulter des Roboters: Dort steht der Arm in jeder Haltung, die Linie endet sichtbar an ihm */
const SCHULTER = new V(0, 0, 0.24);
/** Linie vom offenen Schloss zum Roboter: Breite in Bildpunkten (hell: Zugabe auf hellem Grund), Deckung, Auslauf an beiden Enden in m */
const LINIE = { breite: 2.4, hell: 1.6, deckung: 0.66, weich: 0.20, schein: 30, glut: 0.26, glutHell: 0.36 };
export const remote = {
  schmal: 1.1,
  kamera: [
    { c: [1.44, -0.50, 0.42], t: [0.752, -0.515, 0.12], f: 27, b: 0.006, fo: 0.72 },
    /* ab der Mitte beide Rechner im Bild: Dort sind beide Schlösser zu sehen */
    { c: [1.74, -0.42, 0.56], t: [0.66, -0.27, 0.215], f: 37, b: 0.002, fo: 1.10 },
    { c: [1.78, -0.32, 0.56], t: [0.64, -0.26, 0.215], f: 35.5, b: 0.002, fo: 1.15 }
  ],
  ring: 10,
  schablone: true,
  ruhe: 0.8,
  async bau(A, k) {
    const P = new Auftritt(A, 10),
      F = A.F,
      B = new Ablauf(A, { tempo: 0.17 }),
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
    const PW = new Auftritt(A, 0), { mo } = await PW.arbeitsplatz(0.46);
    PW.klein = null;
    PW.innen.rotation.z = 86 * rad;
    const sw = await Schirm.lade(
      A,
      { mass: [0.597, 0.336], px: [1920, 1080], bilder: { a: 'rcu' }, blick: [91, 99, 1484, 896], kamera: 'ui' }
    );
    sw.m.position.set(0, -0.0034, 0.3315);
    mo.add(sw.m);
    P.spanne();
    PW.spanne();
    /* Über jedem Platz ein Schloss: offen = steuert, zu = sieht zu. Eine Linie führt vom offenen Schloss zum Roboter (User 2026-12-28, Vorschau Steuer:A:
       weich auslaufend, leicht durchsichtig, dezenter Schein) */
    const recht = new THREE.Group(), sL = schloss(), sW = schloss(),
      linie = new Faden(48, { farbe: ak.clone(), schweif: 0.16, weich: LINIE.weich }),
      schein = new Faden(48, { farbe: linie.U.uF.value, breite: LINIE.schein, weich: LINIE.weich * 1.3, schein: true, ordnung: 5 });
    recht.add(sL, sW, linie, schein);
    recht.visible = false;
    S.add(recht);
    const z = mauszeiger();
    z.scale.setScalar(0.010);
    L.m.teile.glas.add(z);
    const pL = new V(),
      pW = new V(),
      h = new V(),
      zp = new V(0, -0.0036, 0.10),
      hm = new V();
    let ph = 'a', pt = 0, wer = 0, lage = 0, seit = 9, riss = 0, von = 0, blende = 1, bahn = [], halt = 0, eigen = false; /* eigen: Der Besucher hat die Übergabe erlaubt */
    /* wer: 0 = Arbeitsplatz steuert, 1 = Laptop · seit: Sekunden seit dem letzten Wechsel, erst geht das alte Schild, dann kommt das neue · von: Platz, an dem die Linie gerade beginnt */
    const sagt = A.schilder.neu({
      kap: k,
      text: ['Halt nach 0,4&nbsp;s', 'Stopped after 0.4&nbsp;s'],
      still: true,
      seite: 'r',
      ort: () => h.copy(A.arm.spitze).setZ(A.arm.spitze.z + 0.05),
      da: () => halt
    }),
      n4 = A.schilder.neu({
        kap: k,
        text: ['Erlauben oder ablehnen?', 'Allow or deny?'],
        still: true,
        seite: 'r',
        ort: () => h.copy(pW).setZ(pW.z - 0.06),
        da: () => (ph === 'b' ? stufe(pt, 0.5, 0.8) : 0)
      });
    void sagt;
    void n4;
    const amLaptop = () => L.m.teile.glas.localToWorld(h.set(-0.105, 0, 0.212)), amPlatz = () => mo.localToWorld(h.set(-0.20, 0, 0.518));
    for (const [text, art, ort, gilt] of [
      [['Laptop steuert', 'Laptop controls'], 'stark', amLaptop, () => wer && !riss],
      [['Laptop sieht zu', 'Laptop watches'], '', amLaptop, () => !wer && !riss],
      [['Laptop getrennt', 'Laptop disconnected'], '', amLaptop, () => riss],
      [['Arbeitsplatz steuert', 'Workstation controls'], 'stark', amPlatz, () => !wer && !riss],
      [['Arbeitsplatz sieht zu', 'Workstation watches'], '', amPlatz, () => wer || riss]
    ]) A.schilder.neu({ kap: k, text, still: true, art, seite: 'o', ort, da: () => (gilt() && seit > 0.2 ? stufe(k.u, 0.1, 0.4) : 0) });
    const satz = A.schilder.neu({
      kap: k,
      text: ['Nur einer steuert', 'Only one controls'],
      still: true,
      art: 'weit',
      seite: 'o',
      ort: () => h.copy(bahn[von ? 20 : 12] || SCHULTER),
      da: () => stufe(k.u, 0.2, 0.5)
    });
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
      erlauben(taste) {
        if (ph !== 'b') return;
        eigen = !!taste;
        geh('c', 'c');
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
      teile: B.satz,
      an: () => {
        B.an();
        s.setze('a', true);
        geh('a');
        wer = lage = von = riss = 0;
        seit = 9;
        blende = 1;
      },
      aus: () => {
        F.faktor = 1;
      },
      tu,
      recht: { laptop: sL, platz: sW, linie, schein }, // für tools/test_project_docs.py
      dran: () => (riss ? [] : [wer ? 10 : 0]),
      softwareOrt: (v) => v.set(0.50, -0.17, 0.004), // frei zwischen beiden Plätzen
      mit: () => eigen,
      bild({ e, aktiv, dt, t }) {
        P.zeige(stufe(e, 0.1, 0.7));
        PW.zeige(stufe(e, 0.3, 0.9));
        if (aktiv || e > 0.02) A.klein[0].soll = e > 0.02 ? 0 : 1;
        if (!P.g.visible) {
          A.klein[0].soll = 1;
          recht.visible = false;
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
            else if (ph === 'c' && pt > 7.5 && !(eigen && A.schablone.fehlt().length)) tu.trennen(); /* erlaubt der Besucher, darf der Laptop erst fertig einsetzen */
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
        const nun = riss ? 2 : +(ph === 'c');
        seit = RUHIG ? 9 : nun !== lage ? 0 : seit + (dt || 0);
        lage = nun;
        wer = +(nun > 0);
        recht.visible = da > 0.02;
        L.m.teile.glas.updateWorldMatrix(true, true);
        mo.updateWorldMatrix(true, true);
        mo.localToWorld(pW.set(0, 0, 0.51));
        L.m.teile.glas.localToWorld(sL.position.set(0.045, 0, 0.232));
        mo.localToWorld(sW.position.set(0.07, 0, 0.545));
        [sL, sW].forEach((q, i) => {
          if (!A.regie.quer) q.position.z += 0.085; // schmales Fenster: Die Schilder sind im Verhältnis größer, das Schloss steht darüber
          if (!RUHIG) q.position.z += Math.sin(t * 1.5 + i * 2) * 0.0015;
          /* Anfrage: Das Schloss am Laptop rüttelt */
          q.rotation.z = A.regie.pose.w + Math.PI / 2 + (ph === 'b' && !i && !RUHIG ? Math.sin(pt * 22) * 0.16 * Math.max(0, Math.sin(pt * 3)) : 0);
          q.scale.setScalar((i ? 1.02 : 1.2) * da);
          q.auf(+(i ? !wer : wer && !riss), dt || 1);
        });
        /* Übergabe: Die Linie blendet am alten Platz aus und am neuen ein */
        if (von !== wer && !riss) {
          blende = RUHIG || !dt ? 0 : Math.max(0, blende - dt * 3.5);
          if (!blende) von = wer;
        }
        if (von === wer && !riss) blende = RUHIG || !dt ? 1 : Math.min(1, blende + dt * 1.6);
        if (riss && pt > 1.4) von = blende = 0; // ausgelaufen; am Arbeitsplatz blendet sie wieder ein, sobald er übernimmt
        bahn = bogen(pL.copy((von ? sL : sW).position).setZ((von ? sL : sW).position.z + 0.03), SCHULTER, 0.10, 48);
        satz.seite = von ? 'o' : 'r'; // vom Arbeitsplatz läuft die Linie steil vor den Arm: Der Satz steht daneben
        linie.setze(bahn);
        schein.setze(bahn);
        const st = da * sanft(blende) * (riss ? klemm(1.4 - pt) : 1);
        linie.U.uF.value.copy(farbe(riss ? 'rot' : 'akzent'));
        linie.U.uStrich.value = riss ? 0.03 : 0;
        const fein = klemm(innerWidth / 1400, 0.5, 1);
        linie.U.uBreite.value = (LINIE.breite + LINIE.hell * A.hell) * fein;
        schein.U.uBreite.value = LINIE.schein * fein;
        linie.U.uK.value = LINIE.deckung * st;
        schein.U.uK.value = misch(LINIE.glut, LINIE.glutHell, A.hell) * st;
        linie.U.uKopf.value = F.v > 0.006 && !RUHIG ? (t * 0.7 % 1.4) * linie.laenge : -1;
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
            ((r[0] + r[2] * 0.5) / 1456 - 0.5) * LAPTOP.mass[0],
            -0.0036,
            LAPTOP.ort[2] + (0.5 - (r[1] + r[3] * 0.6) / 960) * LAPTOP.mass[1]
          );
        zp.lerp(hm, 1 - Math.exp(-(dt || 1) * 9));
        z.position.copy(zp);
        z.visible = da > 0.9;
      }
    };
  },
};
