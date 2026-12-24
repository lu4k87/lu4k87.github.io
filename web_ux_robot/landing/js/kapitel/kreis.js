// Vorstellung des Projekts: Mensch, KI und Roboter auf einem offenen Ring. Zwischen KI und Roboter gibt es keine Verbindung: Jeder Vorschlag läuft über den Menschen.
// Die Kamera fährt durch sechs Stationen (Idee, Mensch, KI, Roboter, Evaluierung, Ziel), der Text der Station steht links (tools/landing/kapitel.py, kreis).
import * as THREE from 'three';
import { farbe, MASS } from '../buehne.js';
import { Faden, kreis as rund } from '../faden.js';
import { RUHIG, klemm, misch, nach, rad, sanft, stufe, winkelnah } from '../hilfe.js';
import { Ablauf } from '../ablauf.js';
import { V, hand, schein } from './helfer.js';
import { Zeichen } from './sicher.js';
import { anStrecke, geist } from './grund.js';

const F0 = -52 * rad, R7 = (MASS.prA + MASS.prB) / 2, HOCH = 0.2, BOGEN = 0.085;
const pol = (r, w, z = 0) => new V(Math.cos(w) * r, Math.sin(w) * r, z);
const ORT = { links: [0.24, -0.23, 0.2], rechts: [0.19, 0.26, 1.0] };
/** Handgelenk über dem Bogen „Mensch“: Von hier zeigt die Hand auf den Würfel, und beide Kameras (Stationen 2 und 6) sehen sie von der Seite */
const HAND = pol(R7 - 0.04, F0 - 28 * rad, 0.2);
/** [Mitte, halbe Weite] je Beteiligtem; hinten bleibt der Ring offen */
const SEG = { mensch: [F0, 60 * rad], ki: [F0 - 112 * rad, 48 * rad], roboter: [F0 + 112 * rad, 48 * rad] };
const kurve = (x, y, r, a, b, n = 20) => Array.from({ length: n + 1 }, (_, i) => {
  const w = (a + (b - a) * i / n) * rad;
  return [x + Math.cos(w) * r, y + Math.sin(w) * r];
});
const BILD = {
  mensch: [kurve(0, 4.6, 3.6, 0, 360, 30), kurve(0, -8.4, 7.4, 172, 8, 24)],
  ki: [kurve(-6, 4, 2.6, 0, 360, 18), kurve(6, 5.4, 2.6, 0, 360, 18), kurve(0, -5.6, 2.6, 0, 360, 18), [[-3.5, 4.3], [3.5, 5.1]], [[-4.7, 1.7], [-1.4, -3.4]], [[4.8, 3.1], [1.4, -3.4]]],
  roboter: [[[-7, -8.5], [7, -8.5]], [[-3, -8.5], [-3, -5], [3, -5], [3, -8.5]], [[0, -5], [0, 1], [5.4, 6]], [[5.4, 6], [8.6, 4.4]], kurve(0, 1, 1.7, 0, 360, 14), kurve(5.4, 6, 1.4, 0, 360, 14)]
};
const NAME = {
  mensch: ['<b>Mensch</b><br> gibt das Ziel, entscheidet', '<b>Human</b><br> sets the goal, decides'],
  ki: ['<b>KI</b><br> plant und schlägt vor', '<b>AI</b><br> plans and proposes'],
  roboter: ['<b>Roboter</b><br> führt die geprüfte Bahn aus', '<b>Robot</b><br> runs the checked path']
};
/** Kameralage je Station; dazwischen eine Mittellage, damit die Lage genau in der Mitte des Abschnitts steht */
const LAGE = [
  { c: [1.06, -1.02, 0.42], t: [0.05, 0, 0.21], f: 29, b: 0.006 },
  { c: [1.50, -0.53, 0.64], t: [0.20, -0.31, 0.13], f: 35, b: 0.004 },
  { c: [0.40, -1.62, 0.70], t: [0.02, -0.02, 0.13], f: 34, b: 0.003 },
  { c: [1.30, -0.72, 0.52], t: [0.12, 0.05, 0.13], f: 31, b: 0.005 },
  { c: [0.92, -0.98, 1.34], t: [0.16, 0.0, 0.03], f: 31, b: 0.001 },
  { c: [1.70, -1.90, 1.55], t: [0.0, 0.0, 0.05], f: 35, b: 0 }
];
const zwischen = (a, b) => ({ c: a.c.map((x, i) => (x + b.c[i]) / 2), t: a.t.map((x, i) => (x + b.t[i]) / 2), f: (a.f + b.f) / 2, b: 0.003 });
/** wer je Station leuchtet und wie deutlich die Hand zu sehen ist */
const STATION = [
  { hell: [], hand: 0 },
  { hell: ['mensch'], hand: 1 },
  { hell: ['ki'], hand: 0 },
  { hell: ['roboter'], hand: 0 },
  { hell: ['mensch'], hand: 0 },
  { hell: ['mensch', 'ki', 'roboter'], hand: 1 }
];
/** Bahn vom Würfel zum Ziel in Fahrthöhe, um den Sockel herum */
const bahnweg = (a, b) => {
  const wa = Math.atan2(a.y, a.x), wb = winkelnah(Math.atan2(b.y, b.x), wa), ra = Math.hypot(a.x, a.y), rb = Math.hypot(b.x, b.y);
  return Array.from({ length: 61 }, (_, i) => {
    const x = i / 60, s = Math.sin(Math.PI * x);
    return pol(misch(ra, rb, x) + 0.02 * s, misch(wa, wb, x), HOCH + 0.12 * s);
  });
};

export const kreis = {
  kamera: LAGE.flatMap((p, i) => (i ? [zwischen(LAGE[i - 1], p), p] : [p, p])).concat(LAGE[5]),
  ring: -0.6,
  ohneKlein: true,
  dauer: 48,
  async bau(A, k) {
    const F = A.F, g = new THREE.Group(), el = k.el;
    A.B.S.add(g);
    const FARBE = { mensch: farbe('akzent'), ki: farbe('twin'), roboter: farbe('text') };
    const [G, H] = await Promise.all([geist(A, FARBE.ki), hand(A)]);
    g.add(G, H);
    G.visible = false;
    H.pose('zeigen');
    const [hx, hy] = [ORT.links[0] - HAND.x, ORT.links[1] - HAND.y];
    H.rotation.set(-Math.atan2(HAND.z - 0.04, Math.hypot(hx, hy)), 0, Math.atan2(hy, hx) - Math.PI / 2, 'ZYX');
    H.scale.setScalar(1.5);

    // ── drei Bögen mit Zeichen und Namen ──
    let auf = 0, station = -1;
    const B = Object.entries(SEG).map(([n, [w, h]]) => {
      const geo = new THREE.CylinderGeometry(R7, R7, BOGEN, 64, 1, true, w - h + Math.PI / 2, 2 * h);
      geo.rotateX(Math.PI / 2);
      geo.translate(0, 0, BOGEN / 2 + 0.001);
      const U = { uAn: { value: 0 } };
      const m = schein(
        geo,
        'float h=u.y,r=smoothstep(.006,.0015,min(u.x,1.-u.x)),un=exp(-h*16.),ob=smoothstep(.035,.0,1.-h),q=smoothstep(.10,.0,abs(fract(h-uZeit*.55)-.5)); float sp=smoothstep(.46,.5,abs(fract(u.x*72.)-.5)); a=(.05+.17*pow(1.-h,2.2)+.6*un+.34*r*(1.-.5*h)+.32*ob+uAn*(.26+.42*pow(1.-h,1.4)+.42*ob+.18*q)+.05*sp*(1.-h))*(.7+.65*uAn);',
        { u: U, kopf: 'uniform float uAn;', ordnung: 3, farbe: FARBE[n] }
      );
      const z = new Zeichen(BILD[n], { mass: 0.088, farbe: FARBE[n], breite: 3 });
      z.g.position.copy(pol(R7, w, 0.155));
      g.add(m, z.g);
      const teil = { n, m, U, z, k: 0 };
      teil.s = A.schilder.neu({ kap: k, text: NAME[n], still: true, rang: 1, seite: n === 'mensch' ? 'r' : 'o', ort: () => (n === 'mensch' ? pol(R7, w + 34 * rad, 0.03) : pol(R7, w, 0.215)), da: () => auf * stufe(teil.k, 0.3, 0.8) });
      return teil;
    });
    /* offene Stelle hinten: von der KI führt kein Weg zum Roboter */
    const luecke = new Faden(24, { farbe: farbe('text'), breite: 1.2, strich: 0.012 });
    luecke.setze(rund(R7, 0.003, 24, F0 + 162 * rad, F0 + 198 * rad));

    // ── Licht, das zwischen den Beteiligten läuft (letzte Station) ──
    const LAUF = [['mensch', 'ki'], ['ki', 'mensch'], ['mensch', 'roboter'], ['roboter', 'mensch']].map(([a, b]) => ({ farbe: FARBE[a], weg: rund(R7, 0.012, 120, SEG[a][0], winkelnah(SEG[b][0], SEG[a][0])) }));
    const licht = new Faden(120, { farbe: FARBE.mensch, breite: 4.4, schweif: 0.24, grundk: 0 });
    let laufNr = -1;

    // ── Vorschlag der KI, Ziel und gefahrene Spur ──
    const bahn = new Faden(61, { farbe: FARBE.ki, breite: 3.2, schweif: 0.1, grundk: 0.42 }),
      spur = new Faden(220, { farbe: FARBE.mensch, breite: 2.2, grundk: 1 }),
      ziel = [[0.036, 2.4], [0.046, 1.2]].map(([r, breite]) => {
        const f = new Faden(56, { farbe: FARBE.mensch, breite });
        f.setze(rund(r, 0.003, 56, 0, Math.PI * 2));
        return f;
      });
    g.add(luecke, licht, bahn, spur, ...ziel);

    const AB = new Ablauf(A, { frei: true, tempo: 0.3 }), P = new V(), v = new V(), spurP = [];
    let Q = null, wohin = 'rechts', t0 = 0, lauf = 0, hk = 0, zk = 0, gq = null;
    const wuerfel = () => A.teile.blau;
    const plane = () => {
      const p = wuerfel().p;
      wohin = Math.hypot(ORT.rechts[0] - p.x, ORT.rechts[1] - p.y) < 0.12 ? 'links' : 'rechts';
      Q = bahnweg(p, new V(...ORT[wohin]));
      bahn.setze(Q);
      for (const f of ziel) f.position.set(ORT[wohin][0], ORT[wohin][1], 0);
      t0 = A.zeit;
    };
    const umsetzen = async (id) => {
      const q = Q, Z = ORT[wohin];
      if (await AB.hole(wuerfel()) && id === lauf && await F.fahre([{ bahn: (x, aus) => anStrecke(q, x, aus), T: 2.8 }]) && id === lauf) await AB.lege(Z);
    };

    // ── Text der Station und Leiste darunter ──
    const texte = [...el.querySelectorAll('[data-st]')], tasten = [...el.querySelectorAll('.st-band button')];
    const wechsle = (s) => {
      station = s;
      lauf++;
      texte.forEach((a, i) => a.classList.toggle('da', i === s));
      tasten.forEach((b, i) => {
        b.setAttribute('aria-pressed', i === s);
        b.classList.toggle('war', i < s);
      });
      if (s !== 4) spurP.length = 0;
      if (s === 2 || s === 3) plane();
      else Q = null;
      if (s === 3) umsetzen(lauf);
      else if (F.teil) AB.lege([F.p.x, F.p.y, F.w, 0]);
    };

    return {
      gruppe: g,
      fuehrt: true,
      teile: { blau: ORT.links, rot: [-0.06, 0.33, 0.5], gruen: [0.35, 0.03, 0] }, /* der Zylinder steht nicht in Zeigerichtung der Hand */
      an() {
        station = -1;
        F.fahre([{ p: new V(0.27, 0, 0.26), w: 0 }]);
      },
      aus() { lauf++; },
      tu: Object.fromEntries(LAGE.map((_, i) => ['st' + i, () => {
        A.regie.spule((i + 0.5) / 6, true);
        A.schmutz = true;
      }])),
      bild({ u, e, t, dt, aktiv }) {
        auf = stufe(e, 0.2, 0.9);
        g.visible = e > 0.002;
        if (!g.visible) return;
        if (aktiv) {
          const s = Math.min(5, Math.floor(u * 6 + 1e-6));
          if (s !== station) wechsle(s);
          if (s !== 2 && s !== 3 && !F.plan && !F.teil) F.folge(v.set(0.27 + 0.07 * Math.sin(t * 0.7), 0.20 * Math.sin(t * 0.5), 0.19 + 0.07 * Math.sin(t * 0.9 + 1)), 0);
        }
        const S = STATION[Math.max(0, station)], kam = A.regie.auge || P;
        for (const b of B) {
          b.k = nach(b.k, S.hell.includes(b.n) ? 1 : 0, 7, dt);
          b.U.uAn.value = b.k;
          b.m.scale.z = Math.max(0.001, auf);
          b.m.material.uniforms.uK.value = e * (station < 1 ? 0.35 : 1);
          b.z.bild(auf, e * (0.55 + 0.8 * b.k) * (b.n === 'mensch' ? 1 - hk : 1), kam); /* ist die Hand da, steht sie für den Menschen */
          b.s.el.classList.toggle('stark', b.k > 0.6);
        }
        luecke.U.uK.value = 0.4 * e;
        // Licht wandert Mensch → KI → Mensch → Roboter → Mensch
        licht.visible = station === 5;
        if (licht.visible) {
          const z = t / 1.1, n = Math.floor(z) % 4, x = z % 1;
          if (n !== laufNr) {
            laufNr = n;
            licht.setze(LAUF[n].weg);
            licht.U.uF.value = LAUF[n].farbe;
          }
          licht.U.uKopf.value = sanft(x) * licht.laenge;
          licht.U.uK.value = e * (1 - stufe(x, 0.9, 1));
        }
        // Vorschlag: Der blaue Arm fährt die Bahn vor, der echte wartet
        const zeig = station === 2 && !!Q, l = (t - t0) % 3.4, kk = sanft(klemm((l - 0.2) / 2.1));
        if (Q) {
          anStrecke(Q, kk, P);
          G.stelle(gq = A.ik(v.copy(P), gq || F.q, 0));
          bahn.U.uKopf.value = zeig ? kk * bahn.laenge : -1;
        }
        const gk = G.stoff.uniforms.uK;
        gk.value = nach(gk.value, zeig ? e * stufe(l, 0, 0.3) * (1 - stufe(l, 2.9, 3.35)) : 0, 14, dt);
        G.visible = gk.value > 0.01;
        bahn.U.uK.value = nach(bahn.U.uK.value, Q ? e * (zeig ? 1 : 0.45) : 0, 9, dt);
        zk = nach(zk, Q ? 1 : 0, 9, dt);
        for (const f of ziel) f.U.uK.value = zk * e;
        ziel[0].U.uF.value = zeig ? FARBE.ki : FARBE.mensch;
        // gefahrene Spur = Messung
        if (aktiv && dt < 0.2 && (station === 3 || station === 4)) {
          const s = A.arm.spitze, a = spurP.at(-1);
          if (!a || a.distanceTo(s) > 0.006) {
            spurP.push(s.clone());
            if (spurP.length > 220) spurP.shift();
            spur.setze(spurP);
          }
        }
        spur.visible = spurP.length > 2;
        spur.U.uK.value = e * 0.85;
        // die Hand schwebt hoch genug, dass nichts sie durchschneidet
        hk = nach(hk, S.hand * auf, 6, dt);
        H.zeige(hk);
        H.position.copy(HAND).z += 0.03 * (1 - hk) + (RUHIG ? 0 : 0.006 * Math.sin(t * 1.4));
      }
    };
  }
};
