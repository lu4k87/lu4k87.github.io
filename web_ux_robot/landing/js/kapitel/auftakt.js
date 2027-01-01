// Deckblatt (User 2026-12-28, Auftakt:A): Der Arm folgt dem Zeiger über den Labortisch, ein Klick greift, der nächste legt ab. Im Tisch ist die Schablone:
// Aufgabe ist, alle drei Teile in ihre Ausschnitte zu setzen. Wer nichts tut, sieht dem Arm dabei zu.
import * as THREE from 'three';
import { Ablauf } from '../ablauf.js';
import { farbe } from '../buehne.js';
import { Faden, kreis } from '../faden.js';
import { klemm, nach, T, winkelnah } from '../hilfe.js';
import { FORM, passend } from '../schablone.js';
import { LABOR, V } from './helfer.js';
import { welten } from './szenen.js';

/** So nah am Teil bzw. am eigenen Ausschnitt rastet der Greifer ein · Tisch, auf dem er folgt (m) · so lange gilt ein ruhender Zeiger (s) */
const NAH = 0.075, FANG = 0.06, TISCH = 0.56, GILT = 6;
/** Höhe der Spitze: leer · mit Teil in der Hand · über einem Teil (m) */
const LEER = 0.14, VOLL = 0.16, UEBER = 0.05;
/** Tempo der Spitze am Zeiger und nach einem Klick (m/s) · Sockel und Greifer drehen höchstens so schnell (rad/s) · Nachlauf (s) */
const TEMPO = 0.25, DREH = 1, HAND = 1.6, NACHLAUF = 0.25;

export const deckblatt = {
  raum: LABOR,
  zeiger: true, // der Arm folgt dem Zeiger: Führe die Kamera dabei weiter, wanderte das Ziel mit
  ohnePerson: true, // der Tisch bleibt leer (figur/person.js)
  ohneKlein: true,
  schablone: 'tisch',
  dauer: 9,
  kamera: [{ c: [1.93, -0.34, 0.93], t: [0.08, 0, 0.17], f: 26 }], // von vorn und von oben: links die drei Teile, rechts ihre Ausschnitte, alles vor dem Arm (User 2027-01-01)
  async bau(A) {
    await welten(A).bereit('raum');
    const F = A.F, S = A.schablone, L = new Ablauf(A, { tempo: 0.2 }), g = new THREE.Group(), ak = farbe('akzent'),
      ring = new Faden(72, { farbe: ak, breite: 2.8, scharf: true }), lot = new Faden(2, { farbe: ak, breite: 1.6, strich: 0.014, weich: 0.01 });
    g.add(ring, lot);
    A.B.S.add(g);
    let zeiger = null, seit = -9, nah = null, kr = 0, faehrt = false, da = false, danach = null;
    const p = new V(), ziel = new V(), s = new V(), m = new V(), a = new V(), b = new V(), tempo = new V(), weg = new V();
    const merk = (e) => {
      zeiger = { clientX: e.clientX, clientY: e.clientY };
      seit = A.zeit;
    };
    /** Punkt auf dem Tisch unter dem Zeiger, null = daneben */
    const punkt = () => (zeiger && A.zeit - seit < GILT && A.griffe.aufEbene(zeiger, 0, p) && Math.hypot(p.x, p.y) < TISCH ? p : null);
    /** Teil unter dem Zeiger; was schon sitzt, erst wenn der Zeiger genau darauf steht */
    const teilBei = (q) => {
      let t = null, e = NAH;
      for (const n in FORM) {
        const x = A.teile[n], l = Math.hypot(x.p.x - q.x, x.p.y - q.y) + (S.sitzt(n) ? NAH / 2 : 0);
        if (x.da > 0.5 && !x.wohin && x !== F.teil && l < e) {
          e = l;
          t = x;
        }
      }
      return t;
    };
    /** Schritt von s zum Ziel wie ein echter Arm: um den Sockel herum statt quer darüber, mit begrenztem Tempo, weich an und weich aus */
    const naeher = (dt) => {
      const r = Math.hypot(s.x, s.y), w = Math.atan2(s.y, s.x);
      weg.set(Math.atan2(ziel.y, ziel.x) - w, Math.hypot(ziel.x, ziel.y) - r, ziel.z - s.z).divideScalar(NACHLAUF);
      weg.multiplyScalar(Math.min(1, TEMPO / Math.max(1e-6, Math.hypot(weg.x * r, weg.y, weg.z)), DREH / Math.max(1e-6, Math.abs(weg.x))));
      tempo.lerp(weg, 1 - Math.exp(-dt * 4 / NACHLAUF));
      const n = r + tempo.y * dt, v = w + tempo.x * dt;
      s.set(Math.cos(v) * n, Math.sin(v) * n, s.z + tempo.z * dt);
    };
    /** Der eigene Ausschnitt des Teils in der Hand, wenn der Zeiger nah dran ist */
    const ausschnittBei = (q) => {
      const f = F.teil && FORM[S.name.get(F.teil)];
      return f && Math.hypot(f.x - q.x, f.y - q.y) < FANG ? f : null;
    };
    const klick = (e) => {
      merk(e);
      const q = punkt();
      if (!q) return;
      A.beruehrt();
      F.klemme(ziel.copy(q)); // außer Reichweite: so nah wie möglich
      if (faehrt) {
        /* Schon der nächste Handgriff: kommt dran, sobald der Arm fertig ist. Ein Doppelklick auf dieselbe Stelle zählt einmal */
        if (Math.hypot(ziel.x - s.x, ziel.y - s.y) > FANG) danach = e;
        return;
      }
      const vorgefuehrt = F.teil && !L.nutzer; // die Vorführung hält gerade ein Teil: Der Besucher übernimmt es
      L.nutzer = L.half = true;
      S.vor = false;
      if (vorgefuehrt && !ausschnittBei(q)) return;
      let lauf;
      if (F.teil) {
        const o = S.ablage(F.teil, ziel.x, ziel.y, F.w + F.teil.dw);
        lauf = o && L.lege(o, TEMPO);
      } else {
        const t = teilBei(q);
        lauf = t && L.hole(t, TEMPO);
      }
      if (!lauf) return;
      faehrt = true;
      s.copy(ziel); // hierhin ist er unterwegs, bild() rührt s solange nicht an
      lauf.then(() => {
        const n = danach;
        faehrt = false;
        danach = null;
        if (n && da) klick(n);
      });
    };
    return {
      fuehrt: true,
      alle: true, // Auftrag: erst mit allen drei Teilen geschafft
      gruppe: g,
      teile: L.satz,
      wort: () => (F.teil ? T('Klick: ablegen', 'Click: put down') : nah ? T('Klick: greifen', 'Click: pick up') : ''),
      an() {
        L.an();
        zeiger = nah = danach = null;
        faehrt = false;
      },
      ueber(e) {
        merk(e);
        const q = punkt();
        if (q) A.letzte = A.zeit;
        return !!q && (!!F.teil || !!teilBei(q));
      },
      klick,
      bild({ aktiv, dt }) {
        da = aktiv;
        if (!aktiv) {
          g.visible = false;
          return;
        }
        const q = punkt();
        kr = nach(kr, q ? 1 : 0, 7, dt);
        g.visible = kr > 0.01;
        nah = q && !F.teil && !faehrt ? teilBei(q) : null;
        const f = q && !faehrt ? ausschnittBei(q) : null;
        if (q && !faehrt && dt) {
          if (F.plan) F.abbruch(); // die Vorführung macht dem Besucher Platz
          L.nutzer = L.half = true;
          S.vor = false;
          m.set((nah?.p ?? f ?? q).x, (nah?.p ?? f ?? q).y, 0);
          F.klemme(ziel.copy(m).setZ(F.teil ? VOLL : nah ? nah.p.z + nah.h + UEBER : LEER));
          m.set(ziel.x, ziel.y, 0);
          s.copy(F.ziel);
          naeher(dt);
          const w = f ? passend(f.w - F.teil.dw, F.zw, f.sym) : nah ? winkelnah(nah.w, F.zw) : F.zw;
          F.folge(s, F.zw + klemm((w - F.zw) * (1 - Math.exp(-dt / 0.1)), -HAND * dt, HAND * dt));
        } else {
          if (dt) tempo.set(0, 0, 0);
          if (!faehrt) L.schritt(dt, null);
        }
        if (!g.visible) return;
        ring.setze(kreis(nah ? nah.r + 0.018 : f ? f.r + 0.018 : 0.034, 0.003, 72, 0, Math.PI * 2, m)).U.uK.value = kr;
        lot.setze([a.copy(m).setZ(0.004), b.copy(A.arm.spitze)]).U.uK.value = kr * (nah || faehrt ? 0 : 0.6);
      }
    };
  }
};
