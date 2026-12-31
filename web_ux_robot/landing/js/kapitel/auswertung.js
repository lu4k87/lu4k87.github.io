// UX | Monitoring: ein großer Bildschirm neben dem Arm zeigt alle 13 Ansichten · Diagnose: derselbe Bildschirm zeigt acht typische Störungen · UX | Evaluierung: Usability-Test in fünf Schritten mit Testperson im Labor
import * as THREE from 'three';
import { farbe } from '../buehne.js';
import { Schirm, textur } from '../schirm.js';
import { bauU, rund, walze } from '../teile.js';
import { Faden, kreis } from '../faden.js';
import { misch, nach, rad, stufe } from '../hilfe.js';
import { Ablauf } from '../ablauf.js';
import { ladeModell } from '../modell.js';
import { BODEN, person, PLATZ } from '../figur/person.js';
import { V, LABOR } from './helfer.js';
import { netz } from './sicher.js';
import { Wahl } from './technik1.js';
import { welten } from './szenen.js';

/** Aufnahmen der App in px: ganze Ansicht (1600 × 1000, 1,25-fach) · Fragebogen am Tablet */
const GANZ = [2000, 1250], BOGEN = [1025, 1375], RAND = 0.012;
/** Die Zeit des Kapitels steht, solange der Bildschirm groß im Bild ist oder der Besucher eine Ansicht gewählt hat; nach 20 s ohne Eingabe läuft sie weiter */
const haelt = (A, W) => () => !!A.regie.nah || (W.hand != null && !A.selbst(20));
/** Bildschirm b m breit im flachen Gehäuse, Vorderseite nach −y */
const bildschirm = async (A, k, bild, b, px = GANZ, vor = 'mon_') => {
  const h = b * px[1] / px[0], g = new THREE.Group(), u = bauU(-h, h, farbe('akzent')),
    rahmen = netz(rund(b + RAND, 0.0066, h + RAND, 0.0032), 'alu_dunkel', u),
    s = await Schirm.lade(A, { mass: [b, h], px, bilder: { [bild]: vor + bild } });
  u.uBau.value = 1.2;
  rahmen.position.z = -(h + RAND) / 2;
  s.m.position.y = -0.0037;
  g.add(rahmen, s.m);
  g.userData.deckt = true; // das Logo an der Wand weicht aus (logoplatz.js)
  A.B.S.add(g);
  return { g, s, k: 0, ...s.lupe(k, [b + RAND, h + RAND]) };
};
const schild = (A, k, text, ort, o) => A.schilder.neu({ kap: k, text, still: true, art: 'stark', ort, da: () => stufe(k.e, 0.7, 1), ...o });

/** Bildschirm auf dem Tisch mit Fuß und E-STOP daneben; namen = Aufnahmen m/ui/<vor><name>.webp in der Reihenfolge der Tasten im Text (tools/landing/texte.py, ansichten) */
const NOTAUS = [0.06, -0.60], STAND = new V(0.56, 0.50, 0.40), BLICKT = 122 * rad;
const tischschirm = async (A, k, namen, vor) => {
  const ak = farbe('akzent'), W = new Wahl(k, namen.length), x = await bildschirm(A, k, namen[0], 0.98, GANZ, vor), bilder = x.s.bilder, u = bauU(-1, 1, ak);
  u.uBau.value = 1.2;
  const fuss = netz(rund(0.40, 0.22, 0.008, 0.004), 'alu', u), hals = netz(rund(0.07, 0.014, 0.16, 0.004), 'alu', u);
  x.g.position.copy(STAND);
  fuss.position.set(STAND.x, STAND.y, 0);
  hals.position.set(STAND.x + Math.cos(BLICKT) * 0.008, STAND.y + 0.008, 0.004);
  x.g.rotation.z = fuss.rotation.z = hals.rotation.z = BLICKT - Math.PI / 2;
  A.B.S.add(fuss, hals);
  const nu = bauU(-0.005, 0.13, ak), N = await ladeModell(A.basis + 'geraete/notaus', { bau: nu }), oben = new V(...NOTAUS, 0.09);
  nu.uBau.value = 1.2;
  N.scale.setScalar(1.05);
  N.position.set(...NOTAUS, 0);
  N.rotation.z = -40 * rad;
  A.S.add(N);
  let geladen = null;
  const p = new V(), ursprung = [];
  return {
    W, x, oben,
    gelenk: () => p.setFromMatrixPosition(A.arm.M[2]),
    /** Je ein Schild an der Stelle, von der die gezeigten Werte kommen: [Nummer, Text, Ort] */
    schilder: (liste) => {
      for (const [n, text, ort] of liste) {
        const z = { n, k: 0 };
        schild(A, k, text, ort, { seite: 'l', da: () => z.k * stufe(k.e, 0.8, 1) });
        ursprung.push(z);
      }
    },
    an: () => {
      /* die übrigen Bilder erst, wenn der Besucher da ist, eins nach dem anderen */
      geladen ||= (async () => { for (const n of namen) bilder[n] ||= await textur(A, `${A.basis}ui/${vor}${n}.webp`); })().catch(() => { geladen = null; });
    },
    aus: () => {
      W.hand = null;
      for (const t of Object.values(bilder)) if (t !== x.s.U.tA.value && t !== x.s.U.tB.value) t.dispose(); // Grafikspeicher frei, three.js lädt bei Bedarf neu
    },
    bild: (stand, e, d) => {
      const auf = stufe(e, 0.25, 0.8);
      W.bild(stand);
      x.s.setze(namen[W.i]);
      x.g.visible = fuss.visible = hals.visible = N.visible = auf > 0.01;
      x.s.bild(d, auf);
      for (const z of ursprung) z.k = nach(z.k, z.n === W.i ? 1 : 0, 6, d);
      return auf;
    }
  };
};
const tischkamera = [
  { c: [1.55, -1.42, 0.66], t: [0.33, 0.10, 0.335], f: 36, b: 0.002, hub: 0.03 },
  { c: [1.57, -1.38, 0.64], t: [0.33, 0.10, 0.335], f: 35.5, b: 0.002 }
];

// ── UX | Monitoring ──
const ANSICHTEN = ['uebersicht', 'system', 'prozesse', 'dienste', 'graph', 'topics', 'nutzung', 'griffe', 'vla', 'hci', 'nutzer', 'bericht', 'ereignisse'];
const [NUTZUNG, GRIFFE, EREIGNISSE] = ['nutzung', 'griffe', 'ereignisse'].map((n) => ANSICHTEN.indexOf(n));
export const monitoring = {
  ohneKlein: true,
  quer: 1.62,
  schmal: 1.38,
  ring: -0.6,
  dauer: 44,
  kamera: tischkamera,
  async bau(A, k) {
    const T = await tischschirm(A, k, ANSICHTEN, 'mon_'), { W, x } = T, B = new Ablauf(A, { orte: [[0.34, -0.14, 0.2], [0.20, -0.30, 0.9]], tempo: 0.3 });
    A.griffe.neu({ kap: k, name: ['Ereignisse rund um den E-STOP zeigen', 'Show the events around the E-STOP'], art: 'leer', mass: 92, ort: () => T.oben, klick: () => W.nimm(EREIGNISSE), an: () => k.e > 0.7 });
    /* Woher die Werte kommen: je ein Schild am Greifer, an den Gelenken und am E-STOP, solange die passende Ansicht läuft */
    T.schilder([
      [GRIFFE, ['Greifer: jeder Griff mit Ort und Ziel', 'Gripper: every grasp with origin and target'], () => A.arm.spitze],
      [EREIGNISSE, ['E-STOP: 60 s davor, 5 s danach', 'E-STOP: 60 s before, 5 s after'], () => T.oben],
      [NUTZUNG, ['Gelenke: Fahrten, Dauer, Erfolg', 'Joints: motions, duration, success'], T.gelenk]
    ]);
    /* Demo-Versuch P07: Der rote Würfel liegt vorn, zwei Griffe gingen daneben, der dritte traf */
    const Z = new V(0.47, -0.33, 0.0025), spuren = new THREE.Group();
    A.B.S.add(spuren);
    [
      [0.045, 0.085, ['1. Griff: daneben', '1st grasp: missed'], 'r'],
      [-0.030, -0.080, ['2. Griff: daneben', '2nd grasp: missed'], 'l'],
      [0, 0, ['3. Griff: getroffen', '3rd grasp: hit'], 'u']
    ].forEach(([x, y, text, seite], i) => {
      const daneben = i < 2, zeichen = [new Faden(48, { farbe: farbe(daneben ? 'text' : 'akzent'), breite: 3 }).setze(kreis(daneben ? 0.017 : 0.066, 0, 48))];
      if (daneben) for (const s of [1, -1]) zeichen.push(new Faden(2, { farbe: farbe('text'), breite: 3 }).setze([new V(-0.011, -0.011 * s, 0), new V(0.011, 0.011 * s, 0)]));
      for (const o of zeichen) {
        o.position.set(Z.x + x, Z.y + y, Z.z);
        spuren.add(o);
      }
      const ort = daneben ? new V(Z.x + x, Z.y + y, 0.004) : new V(Z.x + 0.045, Z.y - 0.045, 0.004);
      schild(A, k, text, () => ort, { seite, art: daneben ? '' : 'stark', da: () => stufe(k.e, 0.8, 1) });
    });
    return {
      fuehrt: true,
      teile: { blau: [0.34, -0.14, 0.2], rot: [Z.x, Z.y, 0], gruen: [0.42, 0.04, 0] },
      klick: x.klick,
      ueber: x.ueber,
      haelt: haelt(A, W),
      tu: { ansicht: (b) => W.nimm(+b.dataset.n) },
      an: () => {
        B.an();
        T.an();
      },
      aus: T.aus,
      bild({ u, e, dt, aktiv }) {
        const d = dt || 0.016;
        spuren.visible = T.bild(u, e, d) > 0.4;
        if (aktiv) B.schritt(d, null);
      }
    };
  }
};

// ── Diagnose ──
/** Aufnahmen des UX | Control Interface mit geöffneter Diagnose, je Störung eine Karte */
const FAELLE = ['gamepad', 'kamera', 'sprache', 'gelenke', 'planung', 'notaus', 'blackbox', 'alle'];
const [GELENKE, PLANUNG, GESTOPPT] = ['gelenke', 'planung', 'notaus'].map((n) => FAELLE.indexOf(n));
export const diagnose = {
  ohneKlein: true,
  quer: 1.62,
  schmal: 1.38,
  ring: -0.6,
  dauer: 32,
  kamera: tischkamera,
  async bau(A, k) {
    const T = await tischschirm(A, k, FAELLE, 'diag_'), { W, x } = T, B = new Ablauf(A, { orte: [[0.34, -0.14, 0.2], [0.20, -0.30, 0.9]], tempo: 0.3 });
    A.griffe.neu({ kap: k, name: ['Diagnose bei aktivem E-STOP zeigen', 'Show the diagnostics with the E-STOP active'], art: 'leer', mass: 92, ort: () => T.oben, klick: () => W.nimm(GESTOPPT), an: () => k.e > 0.7 });
    T.schilder([
      [GELENKE, ['Gelenke: keine Werte', 'Joints: no values'], T.gelenk],
      [GESTOPPT, ['E-STOP: gedrückt', 'E-STOP: pressed'], () => T.oben]
    ]);
    return {
      fuehrt: true,
      teile: { blau: [0.34, -0.14, 0.2], rot: [0.47, -0.33, 0], gruen: [0.42, 0.04, 0] },
      klick: x.klick,
      ueber: x.ueber,
      haelt: haelt(A, W),
      tu: { ansicht: (b) => W.nimm(+b.dataset.n) },
      an: () => {
        B.an();
        T.an();
      },
      aus: T.aus,
      bild({ u, e, dt, aktiv }) {
        const d = dt || 0.016;
        T.bild(u, e, d);
        if (aktiv && ![GELENKE, PLANUNG, GESTOPPT].includes(W.i)) B.schritt(d, null); // bei diesen Störungen steht der Roboterarm
      }
    };
  }
};

// ── UX | Evaluierung ──
/** Je Schritt der Bildschirm aus der App; der Fragebogen (Schritt 4) kommt hochkant wie am Tablet */
const SCHRITTE = ['tests', 'person', 'griffe', 'bogen', 'bericht'], FRAGT = 3, ZIEL = [0.20, -0.27], ORT = new V(1.02, 0.50, 0.44), DREH = 38 * rad;
export const evaluierung = {
  raum: LABOR,
  ohneKlein: true,
  quer: 1.5,
  schmal: 1.36,
  dauer: 30,
  kamera: [
    { c: [1.76, -1.62, 0.85], t: [0.505, 0.25, 0.43], f: 42.7, b: 0.004, hub: 0 },
    { c: [1.79, -1.58, 0.83], t: [0.505, 0.25, 0.43], f: 42.2, b: 0.004 }
  ],
  async bau(A, k) {
    await welten(A).bereit('raum');
    const P = await person(A), W = new Wahl(k, SCHRITTE.length), B = new Ablauf(A, { orte: [[0.33, -0.14, 0.2], [...ZIEL, 0.9]], tempo: 0.3 }), X = [];
    for (const n of SCHRITTE) X.push(n === 'bogen' ? await bildschirm(A, k, n, 0.42, BOGEN) : await bildschirm(A, k, n, 0.80));
    const feld = new Faden(72, { farbe: farbe('akzent'), breite: 4 }), kopf = new V();
    feld.setze(kreis(0.055, 0.003, 72));
    feld.position.set(...ZIEL, 0);
    A.B.S.add(feld);
    /* Ständer auf dem Boden: Der Bildschirm steht neben dem Tisch, er schwebt nicht */
    const u = bauU(-1, 1, farbe('akzent')), rohr = netz(walze(0.017, ORT.z - BODEN, 0.002, 40), 'alu', u), fuss = netz(rund(0.46, 0.34, 0.016, 0.006), 'alu_dunkel', u), staender = new THREE.Group();
    u.uBau.value = 1.2;
    rohr.position.y = 0.024;
    staender.add(rohr, fuss);
    staender.position.copy(ORT).setZ(BODEN);
    staender.rotation.z = DREH;
    A.B.S.add(staender);
    schild(A, k, ['Testperson P07', 'Participant P07'], () => kopf.set(P.k.x - 0.02, P.k.y, 0.99), { seite: 'o' });
    schild(A, k, ['Aufgabe: Würfel in das Zielfeld, 90 s', 'Task: cube into the target field, 90 s'], () => feld.position, { seite: 'u' });
    return {
      fuehrt: true,
      teile: { blau: [0.33, -0.14, 0.2], rot: [0.345, 0.045, 1.2], gruen: [0.20, 0.17, 0] },
      klick: (e) => X[W.i]?.klick(e),
      ueber: (e) => !!X[W.i]?.ueber(e),
      haelt: haelt(A, W),
      tu: { schritt: (b) => W.nimm(+b.dataset.n) },
      an: () => {
        B.an();
        P.ruhe();
        P.stelle(PLATZ.x, PLATZ.y, PLATZ.yaw);
        P.schau(() => (W.i === FRAGT ? X[FRAGT].g.position : A.arm.spitze));
      },
      aus: () => {
        W.hand = null;
        P.schau(null);
      },
      bild({ u, e, dt, aktiv }) {
        const d = dt || 0.016;
        if (W.bild(u) && A.regie.nah) A.regie.vorFlaeche(null); // der vergrößerte Bildschirm ist weg
        if (aktiv) B.schritt(d, null);
        feld.visible = staender.visible = e > 0.3;
        X.forEach((x, i) => {
          x.k = nach(x.k, i === W.i ? 1 : 0, 7, d);
          const auf = x.k * stufe(e, 0.3, 0.8);
          x.g.visible = auf > 0.02;
          x.g.position.copy(ORT).setZ(ORT.z - (1 - x.k) * 0.05);
          x.g.rotation.z = DREH;
          x.g.scale.setScalar(misch(0.92, 1, x.k));
          x.s.bild(d, auf);
        });
      }
    };
  }
};
