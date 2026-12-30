// „Das Zusammenspiel“ (User 2026-12-30, Mensch:B): Die KI erkennt, was auf dem Tisch liegt, der digitale Zwilling zeigt, was möglich ist, der Mensch entscheidet, beide führen es aus.
// Die Person steht auf einem Kreis aus vier Bögen, einer je Schritt; ein Faden verbindet sie mit dem, was gerade geschieht. Links steht je Schritt, was Roboter und Mensch tun (tools/landing/kapitel.py, umgebung).
// Ohne Besucher läuft es von selbst; ein Klick auf einen Schritt springt dorthin, ein Klick auf ein Teil lässt es reichen.
import * as THREE from 'three';
import { ik } from '../arm.js';
import { farbe } from '../buehne.js';
import { Faden, kreis } from '../faden.js';
import { klemm, nach, sanft, stufe, T } from '../hilfe.js';
import { BODEN, person, PLATZ } from '../figur/person.js';
import { LABOR, NAMEN, schein, V } from './helfer.js';
import { anStrecke, geist, strecke } from './grund.js';
import { schritte } from './schrittlicht.js';
import { kasten, MASSE } from './sicher.js';
import { Lauf, warte, welten } from './szenen.js';
import { HEIMAT, Tisch, UEB, warteBis } from './tisch.js';

const REIHE = ['blau', 'rot', 'gruen'];
const SIEHT = 0, SCHLAEGT = 1, ENTSCHEIDET = 2, HANDELT = 3;
const DEN = { blau: ['den blauen Würfel', 'the blue cube'], rot: ['das rote Rechteck', 'the red rectangle'], gruen: ['den grünen Zylinder', 'the green cylinder'] };
const bitte = (n) => T(`„Gib mir bitte ${DEN[n][0]}.“`, `“Please hand me ${DEN[n][1]}.”`);
/** Ansatz der Schilder: über, rechts neben und vor dem Teil, damit keines ein Teil verdeckt (die Kamera schaut von vorn, +x) */
const OBEN = new V(0, 0, 0.056), RECHTS = new V(0, 0.035, 0.03), VORN = new V(0.05, 0, 0);

export const umgebung = {
  raum: LABOR,
  ohneKlein: true,
  dicht: 0.95,
  dauer: 34,
  kamera: [
    { c: [2.25, -0.80, 1.52], t: [0.15, 0.40, -0.02], f: 41, b: 0.003 },
    { c: [2.30, -0.67, 1.54], t: [0.15, 0.40, -0.02], f: 41, b: 0.003 }
  ],
  async bau(A, k) {
    await welten(A).bereit('raum');
    const { F, teile, griffe } = A, P = await person(A), am = new Tisch(A, k, P), g = new THREE.Group(), blau = farbe('twin'), ak = farbe('akzent'), licht = schritte(k);
    A.B.S.add(g);
    const G = await geist(A, blau), bahn = new Faden(122, { farbe: blau, breite: 3.4, schweif: 0.1, grundk: 0.42 });
    g.add(G, bahn);
    const v = new V(), p = new V();
    let phase = -1, seit = 0, wahl = null, wunsch = null, gast = false, nr = 0, q = null, gk = 0, W = null, ab = -1, zeiger = null, ek = 0, sprung = null;

    // ---------- erkannte Objekte: Rahmen, Name und was damit möglich ist ----------
    const dinge = REIHE.map((n, i) => {
      const [x, y, z] = MASSE[n], m = kasten(x + 0.008, y + 0.008, z + 0.008, 'akzent'), o = { n, t: teile[n], m, z, i, k: 0, hell: 0 };
      m.material.uniforms.uF.value = ak;
      g.add(m);
      A.schilder.neu({
        kap: k, still: true, rang: 3, seite: ['o', 'u', 'r'][i],
        text: NAMEN[n],
        ort: () => (i === 1 ? v.copy(o.t.m.position).add(VORN) : v.copy(o.t.m.position).add(i ? RECHTS : OBEN)),
        da: () => (F.teil === o.t || P.teil === o.t ? 0 : o.k)
      });
      return o;
    });
    /* Lichtwelle über den Tisch: Hier schaut die KI gerade */
    const wU = { uW: { value: 0 } }, welle = schein(
      new THREE.CircleGeometry(0.535, 96),
      'float r=length(p.xy); a=smoothstep(.10,.0,uW-r)*step(r,uW)*.42*(1.-smoothstep(.42,.60,uW));',
      { kopf: 'uniform float uW;', u: wU, farbe: ak, ordnung: 3 }
    );
    welle.position.z = 0.0015;
    g.add(welle);

    // ---------- Kreis um den Menschen, Fäden zu dem, was gerade geschieht ----------
    const RAD = 0.36, TEILUNG = Math.PI / 2, mitte = new V(PLATZ.x, PLATZ.y, 0);
    const boegen = [0, 1, 2, 3].map((i) => {
      const a = -Math.PI * 0.75 + i * TEILUNG + 0.06, f = new Faden(48, { farbe: ak, breite: 9 }), r = new Faden(48, { farbe: farbe('text'), breite: 2, grundk: 0.5 }), P0 = kreis(RAD, BODEN + 0.008, 48, a, a + TEILUNG - 0.12, mitte);
      f.setze(P0);
      r.setze(P0);
      g.add(f, r);
      return { f, r, k: 0 };
    });
    const scheibe = schein(new THREE.CircleGeometry(RAD, 96), 'float r=length(p.xy)/.36; a=.10+.22*pow(r,3.);', { farbe: ak, ordnung: 2 });
    scheibe.position.set(PLATZ.x, PLATZ.y, BODEN + 0.006);
    g.add(scheibe);
    const band = new Faden(40, { farbe: ak, breite: 3, schweif: 0.22, grundk: 0.35 }), herz = new V(), ziel = new V();
    band.visible = false;
    g.add(band);

    // ---------- Text links ----------
    const stufen = [...k.el.querySelectorAll('.anteil [data-tu]')], zeig = () => {
      licht(phase < 0 ? null : phase);
      stufen.forEach((b, i) => {
        if (i === phase) b.setAttribute('aria-current', 'step');
        else b.removeAttribute('aria-current');
      });
    }, stand = (n) => {
      phase = n;
      seit = A.zeit;
      zeig();
    };

    // ---------- Ablauf ----------
    const plane = (t) => {
      const auf = v.set(t.p.x, t.p.y, t.h + 0.012);
      W = [...strecke(F.p, auf, []), ...strecke(auf, UEB, [])];
      bahn.setze(W);
    };
    const runde = async (da) => {
      if (P.weg || teile.blau.da < 0.95) return warte(A, 0.15, da);
      const vor = sprung;
      sprung = null;
      if (!(vor > SIEHT)) {
        wahl = W = null;
        stand(SIEHT);
        ab = A.zeit;
        P.schau(() => p.set(0.27, 0.02, 0.03));
        F.fahre([{ p: new V(0.24, 0.02, 0.30), w: 0, tempo: 0.4 }]);
        await warteBis(A, () => wunsch || sprung != null, 3.6, da);
        if (!da() || sprung != null) return;
      }
      if (ab < 0) ab = A.zeit - 3;
      wahl = wunsch || REIHE[nr++ % REIHE.length];
      wunsch = null;
      const t = teile[wahl], meint = t.m;
      plane(t);
      P.schau(() => meint.position);
      stand(SCHLAEGT);
      const stoert = () => sprung != null || (wunsch && phase < HANDELT);
      if (vor !== HANDELT) {
        if (vor !== ENTSCHEIDET) await warteBis(A, stoert, 3, da);
        if (!da() || stoert()) return;
        stand(ENTSCHEIDET);
        P.schau(null);
        await warteBis(A, stoert, am.sage(bitte(wahl)) + 0.5, da);
        if (!da() || stoert()) return;
      }
      stand(HANDELT);
      A.fluss.puls();
      if (!await am.gib(t, da)) return;
      await warteBis(A, () => wunsch || sprung != null, 3.2, da);
      if (da()) await am.zurueck(t, HEIMAT[wahl], da);
      if (da()) await warte(A, 0.6, da);
    }, lauf = new Lauf(A, runde);

    const unter = (e) => {
      let best = null, d = 90;
      for (const n of REIHE) {
        const t = teile[n];
        if (F.teil === t || P.teil === t || t.da < 0.5) continue;
        const o = griffe.px(v.copy(t.m.position).setZ(t.m.position.z + t.h / 2)), x = Math.hypot(o.x - e.clientX, o.y - e.clientY);
        if (x < d) [best, d] = [n, x];
      }
      return best;
    };
    return {
      gruppe: P.g,
      fuehrt: true,
      teile: HEIMAT,
      haelt: () => gast && phase >= SCHLAEGT,
      wort: () => T('Klick: dieses Objekt reichen lassen', 'Click: have this object handed over'),
      ueber: (e) => !!(zeiger = unter(e)),
      klick(e) {
        const n = unter(e);
        if (!n) return;
        wunsch = n;
        gast = true;
      },
      tu: { schritt: (b) => { sprung = +b.dataset.n; } },
      an() {
        wunsch = wahl = W = sprung = null;
        gast = false;
        nr = 0;
        ab = -1;
        stand(-1);
        P.geh(PLATZ.x, PLATZ.y, 0);
        lauf.start();
      },
      aus() {
        lauf.halt();
        wahl = null;
        am.heim();
        P.ruhe();
        stand(-1);
      },
      bild({ aktiv, e, dt, t }) {
        const d = dt || 0.016, vor = aktiv && W && (phase === SCHLAEGT || phase === ENTSCHEIDET), alt = ab < 0 ? 0 : A.zeit - ab;
        am.bild(d, aktiv);
        ek = nach(ek, aktiv ? 1 : 0, 6, d);
        g.visible = ek > 0.01 && e > 0.004;
        if (!g.visible) return;
        wU.uW.value = stufe(alt, 0.1, 2.2) * 0.62;
        welle.visible = phase === SIEHT && alt < 2.4;
        for (const o of dinge) {
          o.k = nach(o.k, aktiv && alt > 0.7 + o.i * 0.45 ? 1 : 0, 7, d);
          o.hell = nach(o.hell, !wahl || wahl === o.n || zeiger === o.n ? 1 : 0.3, 6, d);
          o.m.visible = o.k > 0.02;
          o.m.position.copy(o.t.m.position).setZ(o.t.m.position.z + o.z / 2);
          o.m.quaternion.copy(o.t.m.quaternion);
          o.m.scale.setScalar(1 + 0.5 * (1 - o.k));
          o.m.material.uniforms.uK.value = o.k * o.hell * ek;
        }
        gk = nach(gk, vor ? 1 : 0, 8, d);
        G.visible = bahn.visible = gk > 0.01;
        if (G.visible && W) { /* ohne Bahn (neue Runde) blendet er dort aus, wo er steht */
          const s = sanft(klemm((A.zeit - seit - 0.2) / 2.6)), x = phase === SCHLAEGT ? s : 1;
          q = ik(anStrecke(W, x, p), q || F.q, 0);
          G.stelle(q);
          G.stoff.uniforms.uK.value = bahn.U.uK.value = gk * e;
          bahn.U.uKopf.value = x * bahn.laenge;
        }
        boegen.forEach((b, i) => {
          b.k = nach(b.k, phase === i ? 1 : 0, 7, d);
          b.f.U.uK.value = b.k * ek;
          b.r.U.uK.value = (1 - b.k) * ek;
        });
        scheibe.material.uniforms.uK.value = ek;
        /* Faden vom Menschen dorthin, wo gerade etwas geschieht: Er ist an jedem Schritt beteiligt */
        P.fig.pos('Spine2', herz);
        if (phase === SIEHT) ziel.set(0.27, 0.02, 0.05);
        else ziel.copy(phase === HANDELT ? A.arm.spitze : phase === SCHLAEGT && W ? anStrecke(W, bahn.U.uKopf.value / bahn.laenge, p) : teile[wahl || 'blau'].m.position);
        band.visible = phase >= 0;
        band.setze(Array.from({ length: 40 }, (_, i) => {
          const s = i / 39, o = herz.clone().lerp(ziel, s);
          o.z += Math.sin(s * Math.PI) * 0.09;
          return o;
        }));
        band.U.uK.value = ek * 0.9;
        band.U.uKopf.value = (phase === ENTSCHEIDET ? t * 0.8 % 1.2 : 1.2 - t * 0.8 % 1.2) * band.laenge;
      }
    };
  }
};
