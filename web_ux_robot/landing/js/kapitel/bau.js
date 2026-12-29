// Bau: Reihe 5 des Verlegeplans legen, dann mit gehobenem Arm zur Malwand fahren: spachteln, schleifen, streichen und den Schriftzug sprühen oder das Wort, das der Besucher tippt
import * as THREE from 'three';
import { farbe } from '../buehne.js';
import { ik } from '../arm.js';
import { rund } from '../teile.js';
import { machStoff } from '../stoffe.js';
import { klemm, stufe, sanft, misch, nach, feder, winkelnah, rad, T } from '../hilfe.js';
import { V } from './helfer.js';
import { OFFEN } from './plan_bau.js';
import { welten, Stueck, kontakt } from './szenen.js';
import { wort, saubere } from './strichschrift.js';
import { TT, beide } from './zwei.js';
import { schritte, legeKarte } from './schrittlicht.js';
import { bauWerkzeuge } from './bauwerkzeug.js';
import { HALT, TRAGLAGE, BAND, SPUREN } from './wandjob.js';
import { Wandlauf, wirkung, TEXT } from './wandlauf.js';
import { malwand } from './bauwand.js';
/** Kameralage wie in regie.js, damit sie je Bild neu gesetzt werden kann */
const lageVon = ({ c: [x, y, z], t: [a, b, c], f, b: u = 0 }) => ({ r: Math.hypot(x - a, y - b), w: Math.atan2(y - b, x - a), z: z - c, t: [a, b, c], f, b: u, fo: Math.hypot(x - a, y - b, z - c), v: [0, 0], vs: 0, s: 1, q: 1.02 });
/** Stand, ab dem der Roboter zur Trennwand fährt: Dann steht die Kamera schon auf seiner Seite der Wand */
const ZUR_WAND = 0.52;
/** Läuft die Erzählung von selbst, fährt der Roboter schon ab hier los, sobald eine Fliese liegt */
const ABSPRUNG = 0.37;
/** Fahrt der Basis: Reisetempo (m/s), Anfahren und Bremsen (m/s²) */
const REISE = 0.6, ANFAHRT = 0.35;
/** So schnell darf sich das Bild beim Schwenk zwischen Verlegefeld und Trennwand höchstens bewegen (Grad je Sekunde) */
const WANDTEMPO = 11;
/** Kameralagen an der Wand (Karte, m): beim Arbeiten schräg von links auf Feld und Ständer, bei der Schrift weiter weg */
const NAH = { c: [1.035, 4.94, 0.98], t: [2.5, 6.5, 0.62], f: 42 }, WEIT = { c: [1.66, 4.24, 1.08], t: [3.28, 6.55, 0.53], f: 41 };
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
    const ABL = V3(-0.14, -0.33, 0.181), S0 = 3.8125, DX = 0.303, N = 5, YR = 2.038, BY0 = 1.748,
      ZIEL = V3(YR - BY0, S0 - 3.6425, UNTEN - L0), RUH = V3(0.27, 0, 0.27);
    /* nächste Fliese, Ort der Basis (x folgt weich der Vorgabe soll), Höhe der Hubsäule, Pause bis zur nächsten Fliese */
    let i = 1, by = BY0, hub = L0, pause = 0, frueh = false;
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
    /** Die Erzählung läuft gerade von selbst zur Wand: Eine weitere Fliese würde nicht mehr fertig */
    const bald = () => {
      const w = A.regie.weiter;
      return !!w && w.i === k.i && !w.halt && !w.fertig && k.u > ABSPRUNG;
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
    // Wand: Ständer mit den Werkzeugen, Ablauf nach Plan, Oberfläche aus dem Stand der Arbeit
    const WZ = bauWerkzeuge(HALT.hub), LAUF = new Wandlauf(WZ.W), wirke = wirkung(WZ.W, H);
    WZ.g.position.copy(inHalle(HALT.x, HALT.y, HALT.hub));
    H.add(WZ.g);
    let MW = null;
    H.traverse((m) => {
      if (m.userData.kopf?.map === 8) MW = m;
      if (m.userData.kopf?.map === 9) m.visible = false; // leere Ebene für den alten Schriftzug
    });
    const W0 = malwand(MW, BAND);
    /* Schrift als Bild: rot = gesprühte Farbe, grün = Linien des Malplans */
    const wx = 2.60, wb = 1.84, wz = BAND.wort - 0.05, wh = 0.54, PM = 2048 / wb, mc = document.createElement('canvas');
    mc.width = 2048;
    mc.height = Math.round(wh * PM);
    const mg = mc.getContext('2d', { alpha: false }), mt = new THREE.CanvasTexture(mc);
    mt.colorSpace = THREE.NoColorSpace;
    mt.anisotropy = 8;
    const X = (x) => (x - wx) * PM, Y = (z) => mc.height - (z - wz) * PM;
    /** Sprühstrahl: weicher Tupfer, dicht aneinandergesetzt */
    const RT = 0.031 * PM, tupfer = document.createElement('canvas');
    {
      tupfer.width = tupfer.height = Math.ceil(RT * 2);
      const g = tupfer.getContext('2d', { willReadFrequently: true }), v = g.createRadialGradient(RT, RT, 0, RT, RT, RT);
      for (const [q, a] of [[0, 0.62], [0.66, 0.5], [0.84, 0.14], [1, 0]]) v.addColorStop(q, `rgba(255,0,0,${a})`);
      g.fillStyle = v;
      g.fillRect(0, 0, tupfer.width, tupfer.height);
    }
    const lege2 = ([x, z]) => mg.drawImage(tupfer, X(x) - RT, Y(z) - RT);
    let deckung = 1, pause2 = 0, meins = false;
    /** Neues Wort: Striche, Halte der Basis, je Strich die gesprühte Spur */
    const schrift = (text, art) => {
      const W = wort(text, { mitte: 3.52, breit: 1.62, hoch: 0.44, unten: BAND.wort });
      return LAUF.schrift = {
        ...W, n: 0, art, eilig: false, spur: W.S.map(() => []),
        tupfe(x, z) {
          if (!this.spur[this.n]) return;
          this.spur[this.n].push([x, z]);
          lege2([x, z]);
          mt.needsUpdate = true;
        },
        nach() {
          if (++this.n < this.S.length) return;
          this.art = meins ? 'lauer' : 'pause'; // das eigene Wort bleibt stehen
          pause2 = 5;
        }
      };
    };
    /** Wand ganz neu: Plan gestrichelt, Fertiges gesprüht */
    const male = () => {
      const S = LAUF.schrift;
      mg.fillStyle = '#000';
      mg.fillRect(0, 0, mc.width, mc.height);
      mg.lineCap = mg.lineJoin = 'round';
      mg.lineWidth = 4;
      mg.setLineDash([15, 12]);
      mg.strokeStyle = '#0f0';
      for (let j = S.n; j < S.S.length; j++) {
        mg.beginPath();
        S.S[j][1].forEach(([x, z], i) => mg[i ? 'lineTo' : 'moveTo'](X(x), Y(z)));
        mg.stroke();
      }
      mg.setLineDash([]);
      for (const L of S.spur) L.forEach(lege2);
      mt.needsUpdate = true;
    };
    /** Schrift nach der Pause weich ausblenden und von vorn beginnen; die gestrichene Wand bleibt */
    const schriftlauf = (d) => {
      const S = LAUF.schrift;
      if (S.art !== 'pause') return;
      pause2 -= d;
      deckung = klemm(pause2 / 0.8);
      if (pause2 > 0) return;
      deckung = 1;
      schrift('UX LAB', 'halt');
      male();
    };
    /** Werkzeug am Greifer oder an seinem Platz im Ständer */
    let hand = null;
    const greife = (name) => {
      if (name === hand) return;
      if (hand) {
        const w = WZ.W[hand];
        WZ.g.add(w.g);
        w.g.matrix.copy(w.platz);
        w.g.matrixWorldNeedsUpdate = true;
      }
      if (hand = name) {
        const w = WZ.W[name];
        A.arm.glied.sauger.add(w.g);
        w.g.matrix.identity();
        w.g.matrixWorldNeedsUpdate = true;
      }
    };
    // Fahrt um das Verlegefeld herum; Hubsäule hebt den Arm unterwegs
    let weg = 0, C = null, zust = '';
    /** feld = Fliesen · heben = Arm in die Traghaltung · fahrt · wand · senken = Arm wieder über das Feld */
    let phase = 'feld';
    /* zurückgelegter Weg in m: Vorgabe mit Reisetempo, dahinter eine kurze Feder gegen Knicke */
    const reise = { m: 0, soll: 0, v: 0, lang: 1, tempo: [] };
    /** Gelenkweg von q0 nach q1 mit weichem Anfang und Ende */
    const dreh = { q0: null, q1: null, t: 0, T: 1 }, drehe = (q0, q1, p) => {
      phase = p;
      Object.assign(dreh, { q0: q0.slice(), q1, t: 0, T: Math.max(0.6, 1.875 * Math.max(...q0.map((x, j) => Math.abs(x - q1[j]))) / 1.5) });
    }, gedreht = () => {
      const g = sanft(klemm(dreh.t / dreh.T));
      return dreh.q0.map((x, j) => misch(x, dreh.q1[j], g));
    };
    /** Weg vom Feld bei x0 bis zum Ständer an der Wand; in den Bögen langsamer: höchstens 0,5 m/s² zur Seite */
    const kurve = (x0) => {
      C = new THREE.CatmullRomCurve3(
        [[x0, BY0], [3.60, 1.748], [3.42, 1.768], [3.285, 1.865], [3.215, 2.03], [3.12, 2.28], [2.86, 2.62], [2.54, 3.2], [2.36, 4.2], [2.2, 5.05], [2.07, 5.5], [HALT.x, HALT.y]].map(([x, y]) => V3(x, y, 0)),
        false,
        'centripetal'
      );
      C.arcLengthDivisions = 300;
      C.updateArcLengths();
      const L = reise.lang = C.getLength(), n = 240, ds = L / n, P = Array.from({ length: n + 1 }, (_, i) => C.getPointAt(i / n)),
        v = P.map((p, i) => {
          if (!i || i === n) return REISE;
          const a = Math.atan2(p.y - P[i - 1].y, p.x - P[i - 1].x), b = Math.atan2(P[i + 1].y - p.y, P[i + 1].x - p.x);
          return Math.min(REISE, Math.sqrt(0.5 * ds / Math.max(1e-6, Math.abs(winkelnah(b, a) - a))));
        });
      for (let i = 1; i <= n; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] ** 2 + 1.7 * ANFAHRT * ds));
      for (let i = n - 1; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 1.7 * ANFAHRT * ds));
      reise.tempo = v;
    }, tempoBei = (m) => {
      const v = reise.tempo, x = klemm(m / reise.lang) * (v.length - 1), i = Math.min(v.length - 2, Math.floor(x));
      return misch(v[i], v[i + 1], x - i);
    };
    /** Die Kamera schwenkt mit eigenem ruhigem Tempo zur Wand (zurWand.k) und zurück. Auf dem Hinweg ist die Sicht dabei immer frei; auf dem Rückweg (zurückgespult)
     *  stünde die Trennwand im Bild, schwenkte sie zu früh: Erst fährt die Basis daran vorbei, und sie wartet, wenn die Kamera noch nicht an der Wand war */
    const zurWand = { k: 0, v: 0, heim: false }, blickziel = () => (phase === 'feld' || phase === 'heben' ? 0 : zurWand.heim ? stufe(weg, 0.15, 0.6) : stufe(weg, 0.2, 0.9)), wartet = () => (zurWand.heim ? klemm(1.1 - 4 * (blickziel() - zurWand.k), 0.06, 1) : 1);
    /** Ein Bild weiterfahren, hin zur Wand oder heim zum Feld; umkehren geht jederzeit, erst nach dem Ausrollen */
    const fahre = (hin, d) => {
      zurWand.heim = !hin;
      const R = reise, ende = hin ? R.lang : 0, rest = ende - R.soll, v = Math.sign(rest) * Math.min(tempoBei(R.soll) * (d ? wartet() : 1), Math.sqrt(2 * ANFAHRT * Math.abs(rest)));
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
      hub = misch(L0, HALT.hub, stufe(weg, 0.25, 0.8));
    };
    const o = V3(0, 0, 0), ecke = V3(0, 0, 0), RUHLAGE = ik(RUH, TRAGLAGE, 0);
    /** Gelenke, solange nicht die Führung den Arm bewegt */
    const eigen = () => (phase === 'wand' ? LAUF.lage.q : phase === 'fahrt' ? TRAGLAGE : gedreht());
    /** Mitte der Säule in der Höhe z; ihr Kopf reicht von 0,89 bis 0,945 m */
    const saeule = (z) => o.set(-0.16, 0, z + L0 - hub);
    /** Linker Rand des Säulenkopfs, so wie er gerade im Bild steht, auf halber Höhe */
    const kopfrand = () => {
      let x = 1;
      for (let i = 0; i < 8; i++) x = Math.min(x, saeule(i & 4 ? 0.943 : 0.892).add(ecke.set(i & 1 ? 0.063 : -0.063, i & 2 ? 0.073 : -0.073, 0)).project(A.B.K).x);
      return saeule(0.918).project(A.B.K).setX(x).unproject(A.B.K);
    };
    /* Das Schild steht links neben dem Säulenkopf, dort ist immer freie Wand: Darüber braucht das Eingabefeld den Platz */
    const schild = A.schilder.neu({
      kap: k,
      text: [''],
      still: true,
      art: 'stark',
      seite: 'l',
      schmal: 'o',
      ort: () => (schild.jetzt === 'o' ? saeule(0.985) : kopfrand()),
      da: () => (zust ? 1 : 0)
    }), zs = schild.el.lastElementChild; // nicht schild.t: Im Fenster der Gesamtübersicht gibt es nur das Element (auffuehrung.js)
    zs.removeAttribute('data-en');
    let um = k.poses[0].w;
    const K0 = k.poses.map((P) => ({ ...P, w: (um = winkelnah(P.w, um)) })),
      /** Kameralage an der Wand (Karte): 0 = beim Arbeiten, 1 = bei der Schrift; geht mit eigenem ruhigem Tempo ineinander über */
      sicht = { k: 0 }, WK = (k2) => {
        const m = (a, b) => a.map((x, i) => misch(x, b[i], k2));
        return { c: m(NAH.c, WEIT.c), t: m(NAH.t, WEIT.t), f: misch(NAH.f, WEIT.f, k2) };
      };
    /** Aufbruch zur Wand: Der Arm ist frei und hebt sich zuerst in die Traghaltung */
    const malen = () => {
      kurve(basis.x);
      Object.assign(reise, { m: 0, mV: 0, soll: 0, v: 0 });
      LAUF.stelle();
      drehe(A.F.q, TRAGLAGE, 'heben');
      A.F.eigen = eigen;
    };
    /** Der Arm steht in der Ruhelage über dem Verlegefeld, ab hier bewegt ihn wieder die Führung */
    const amFeld = () => {
      phase = 'feld';
      frueh = false;
      A.F.q = RUHLAGE.slice();
      A.F.eigen = null;
      A.F.p.copy(RUH);
      A.F.ziel.copy(RUH);
      A.F.w = A.F.zw = 0;
    };
    /** Aufbruch zum Feld, sobald das Werkzeug im Ständer steckt */
    const heim = () => {
      phase = 'fahrt';
      kurve(feld());
      Object.assign(reise, { m: reise.lang, mV: 0, soll: reise.lang, v: 0 });
    };
    schrift('UX LAB', 'halt');
    male();
    const zeige = schritte(k);
    const beginn = () => {
      deckung = 1;
      meins = true;
      if (LAUF.gang === 'schreiben') LAUF.leer = true; // das alte Wort wird nicht mehr zu Ende gesprüht
    };
    /** Solange der Roboter an der Trennwand ist, bleibt die Kamera auf seiner Seite. Hinge der Schwenk am Weg der Basis, addierte er sich je nach Abfahrt zur Fahrt der Erzählung */
    const vorher = {};
    const blicke = (d) => {
      const ziel = blickziel();
      if (!d) Object.assign(zurWand, { k: ziel, v: 0 });
      if (!zurWand.k && !ziel) return void (k.poses = K0);
      const S = LAUF.gang === 'schreiben' && !LAUF.lage.wechsel ? 1 : 0; // beim Werkzeugwechsel davor bliebe der Ständer sonst hinter der Säule
      if (d) feder(sicht, 'k', S, 3.4, d);
      else Object.assign(sicht, { k: S, kV: 0 });
      const { c, t, f } = WK(sicht.k), W = lageVon({ c: [c[1] - by, basis.x - c[0], c[2] - hub], t: [t[1] - by, basis.x - t[0], t[2] - hub], f });
      W.w = winkelnah(W.w, um); // immer auf demselben Weg herum: Der jeweils kürzere kippte mitten im Schwenk auf die andere Seite
      if (d) {
        const P = A.regie.poseVon({ poses: K0 }, k.u), ort = (L) => [L.t[0] + Math.cos(L.w) * L.r, L.t[1] + Math.sin(L.w) * L.r], [px, py] = ort(P), [wx, wy] = ort(W), nah = misch(P.r, W.r, zurWand.k), // so weit ist die Kamera gerade weg: Beim Schwenk rückt sie heran, das Bild dreht sich dann schneller
          winkel = Math.max(0.3, Math.abs(P.w - W.w), Math.hypot(wx - px, wy - py) / nah), eigen = d && vorher.p ? Math.hypot(px - vorher.p[0], py - vorher.p[1]) / nah / d / rad : 0, // so schnell bewegt die Erzählung das Bild gerade selbst
          fahrt = Math.min(zurWand.k, 1 - zurWand.k) * Math.abs(reise.v) / nah / rad, // mitten im Schwenk zieht auch die Basis am Bild
          vm = Math.max(0.4, WANDTEMPO - eigen - fahrt) * rad / winkel;
        vorher.p = [px, py];
        zurWand.v = nach(zurWand.v, klemm((ziel - zurWand.k) * 1.5, -vm, vm), 2.5, d);
        zurWand.k = klemm(zurWand.k + zurWand.v * d);
        if ((ziel === 0 || ziel === 1) && Math.abs(ziel - zurWand.k) < 1e-3 && Math.abs(zurWand.v) < 1e-2) Object.assign(zurWand, { k: ziel, v: 0 });
      }
      const m = zurWand.k, M = [0.6, 0.8, 1].map((q) => A.regie.poseVon({ poses: K0 }, q));
      k.poses = K0.map((_, j) => {
        const P = j < 3 ? A.regie.poseVon({ poses: K0 }, misch(j / 5, 0.6, m)) : M[j - 3];
        return { ...A.regie.poseVon({ poses: [P, W] }, m), w: misch(P.w, W.w, m) };
      });
    };
    const pult = k.el ? wandpult() : null; // im Fenster der Gesamtübersicht gibt es nichts zu tippen
    function wandpult() {
      const el = document.createElement('form'), wo = V3(0, 0, 0);
      el.className = 'wandpult';
      el.innerHTML = `<label for="wandwort">${TT('Dein Wort an der Wand', 'Your word on the wall')}</label><span><input id="wandwort" type="text" maxlength="10" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go" placeholder="UX LAB"><button type="submit">${TT('Sprühen', 'Spray')}</button></span>`;
      beide(el);
      const lege = legeKarte(A, k, el);
      for (const t of ['pointerdown', 'keydown', 'keyup', 'click', 'dblclick']) el.addEventListener(t, (e) => {
        A.beruehrt();
        e.stopPropagation();
      });
      {
        const F = el.querySelector('input');
        let zuletzt = 0;
        const los = () => {
          clearTimeout(zuletzt);
          const S = LAUF.schrift;
          if (S.S.length && S.art === 'lauer' && !S.n) Object.assign(S, { art: 'halt', eilig: true });
        };
        F.addEventListener('input', () => {
          beginn();
          schrift(saubere(F.value), 'lauer');
          male();
          clearTimeout(zuletzt);
          if (LAUF.schrift.S.length) zuletzt = setTimeout(los, 2600); // fertig getippt: Der Roboter fängt von selbst an
        });
        el.addEventListener('submit', (e) => {
          e.preventDefault();
          if (!F.value.trim()) {
            F.value = 'UX LAB';
            F.dispatchEvent(new Event('input'));
          }
          los();
        });
      }
      let ruhe = 0, alt = null;
      return (da, d) => {
        lege();
        if (da && A.regie.quer) {
          const { regie: R, B: { K } } = A, b = el.offsetWidth / 2, q = A.griffe.px(wo.copy(inHalle(3.0, 6.55, 1.55)).applyMatrix4(H.matrixWorld)), y = Math.max(q.y, R.kopf + 2 + el.offsetHeight), // über der Säule, unter der Kopfleiste
            p = A.griffe.px(wo.copy(saeule(0.945))), kopf = 0.1 * R.Hv / 2 / Math.tan(K.fov / 2 * rad) / K.position.distanceTo(wo);
          el.style.transform = `translate(${q.x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`;
          /* Schwenkt die Kamera noch zur Wand, steht die Säule zu hoch im Bild. Das Feld erscheint deshalb erst, wenn das Bild ruhig ist und es weder Säulenkopf noch Schild verdeckt; wer darin tippt, behält es */
          const eng = q.x - b < R.frei.x || q.x + b > R.frei.x + R.frei.w || (p.y < y + 5 && p.x - kopf - 14 - schild.w < q.x + b && p.x + kopf > q.x - b),
            zieht = d && alt != null && Math.abs(q.x - alt) > 0.02 * innerWidth * d;
          alt = q.x;
          if (eng) ruhe = 0;
          else if (ruhe < 0.3) ruhe = zieht ? 0 : d ? ruhe + d : 1;
          da = ruhe >= 0.3 || el.contains(document.activeElement);
        } else {
          ruhe = 0;
          alt = null;
        }
        el.classList.toggle('da', da);
      };
    }
    // wird beim Streichen je Bild neu gemalt, das kann nur die Grafikkarte schnell genug: nach einem Verlust des Grafikspeichers neu malen
    mc.addEventListener('contextrestored', male);
    return {
      fuehrt: true,
      haelt: () => meins && !A.selbst(6),
      /** Rundgang (band.js): Er geht erst weiter, wenn die Wand gestrichen ist (User 2026-12-29) */
      bleibt: () => LAUF.felder[0].farbe < BAND.bahnen,
      /* Leerlauf-Kamera (idle.js): beim Arbeiten nah heran, bei Fahrt und Werkzeugwechsel die Übersicht, während der Schrift nach der Uhr */
      szene: () => (phase !== 'wand' || LAUF.lage.wechsel ? -1 : LAUF.gang === 'schreiben' ? null : 0),
      stand: () => ({ art: LAUF.schrift.art, striche: LAUF.schrift.S.length, fertig: LAUF.schrift.n, wort: meins, gang: LAUF.gang, offen: LAUF.offen.length }),
      an: (u = k.u) => {
        phase = 'feld';
        frueh = false;
        weg = 0;
        i = 1;
        pause = 0;
        Object.assign(basis, { x: feld(), xV: 0, soll: feld() });
        by = BY0;
        hub = L0;
        greife(null);
        LAUF.neu();
        if (!meins) {
          deckung = 1;
          schrift('UX LAB', 'halt');
          male();
        }
        trag.setze(ABL, 0);
        if (u > ZUR_WAND) {
          trag.m.visible = false;
          malen();
          phase = 'wand';
          reise.m = reise.soll = reise.lang;
          fahre(true, 0);
          blicke(0);
        }
      },
      /** Klick auf das laufende Kapitel: Die Seite blendet kurz ab, dann steht alles wieder am Anfang. Zurückspulen hieße: Werkzeug wegstellen und 17 s durch die leere Halle heimfahren */
      vonVorn() {
        this.aus();
        this.an(0);
        amFeld();
      },
      aus: () => {
        A.F.abbruch();
        A.F.eigen = null;
        greife(null);
        wirke(null, 0);
        phase = 'feld';
        Object.assign(zurWand, { k: 0, v: 0, heim: false });
        k.poses = K0;
        if (A.F.teil) A.F.loese();
      },
      bild({ u, e, dt, aktiv }) {
        if (aktiv && dt) {
          const d = Math.min(dt, 0.05), soll = u > ZUR_WAND || (frueh && u > ABSPRUNG - 0.02);
          if (phase === 'heben' || phase === 'senken') {
            dreh.t += d;
            if (dreh.t >= dreh.T) {
              if (phase === 'heben') phase = 'fahrt';
              else {
                amFeld();
                pause = 1.2;
              }
            }
          } else if (phase === 'fahrt') {
            fahre(soll, d);
            if (soll && weg === 1) phase = 'wand';
            else if (!soll && weg === 0) drehe(TRAGLAGE, RUHLAGE, 'senken');
          } else if (phase === 'wand') {
            LAUF.heim = !soll;
            if (soll) LAUF.daheim = false;
            LAUF.schritt(d, meins ? 1.14 : 1); // ein getipptes Wort so zügig, wie es der Arm kann (180°/s)
            schriftlauf(d);
            const L = LAUF.lage;
            Object.assign(basis, { x: L.x, xV: 0, soll: L.x });
            by = L.y;
            greife(L.hand);
            if (LAUF.daheim && !LAUF.P) heim();
          } else if (A.F.plan) {
            if (soll) leer();
          } else if (soll || (i > 1 && bald())) {
            frueh = !soll;
            malen();
          } else {
            /* Arm in Ruhe: Basis rückt vor das nächste Feld, dann erst die nächste Fliese */
            nachschub(d);
            if (ruecke(feld(), d) && !pause) lege();
          }
          wirke(phase === 'wand' ? LAUF : null, d);
          blicke(d);
        }
        const G2 = LAUF.lage.wechsel || LAUF.gang, faehrt = phase === 'fahrt';
        zust = !aktiv ? '' : faehrt ? T('Basis fährt, Roboterarm gesperrt', 'Base moving, robot arm locked') : phase === 'wand' && G2 ? T(...TEXT[G2]) : '';
        if (zust && zs.textContent !== zust) zs.textContent = zust;
        zeige(phase === 'feld' ? 0 : LAUF.felder[0].schliff < SPUREN ? 1 : 2);
        gelegt.forEach((m, j) => {
          m.visible = j < i;
        });
        pult?.(aktiv && phase === 'wand', dt);
        W0.setze(LAUF.felder);
        W0.schrift(mt, [wx, wz, wb, wh], deckung);
        lage();
        trag.bild();
        G.visible = e > 0.35;
      }
    };
  },
};
