// 7 Feld: Räum-Rover (Warthog mit xArm 6) auf einem Übungsfeld. Er spielt einen aufgezeichneten Einsatz der echten Simulation ab (m/feld/einsatz.json).
// Der Besucher gibt das Ausbrennen selbst frei: erst die Kapsel, dann aus 6 m Entfernung das Zünden (User 2026-12-26).
import { Feld } from '../feld.js';
import { T, RUHIG } from '../hilfe.js';
import { V } from './helfer.js';
import { schritte } from './schrittlicht.js';
/** Stellen der Aufnahme (s) */
const M = { frage: 96.8, zurueck: 123.3, scharf: 131.4, heim: 140.5, messen: 150.7, sauber: 167.8, ende: 171 };
const grad = Math.PI / 180;
/** Blickrichtung der Kamera im Feld (Grad, 0 = Osten) → Drehung des Ankers; die Kamera der Bühne steht bei −49° */
const aus = (w) => (w + 49.4) * grad;
/** Zustand als Satz am Rover */
const LAGE = {
  inspect: ['Prüft mit der Sonde', 'Checking with the probe'],
  await: ['Wartet auf dich', 'Waiting for you'],
  place: ['Setzt die Kapsel', 'Placing the capsule'],
  retreat: ['Fährt 6 m zurück', 'Backing off 6 m'],
  armed: ['Wartet auf dich', 'Waiting for you'],
  burn: ['Brennt aus', 'Burning out'],
  return: ['Kommt zurück', 'Coming back'],
  recheck: ['Misst nach', 'Checking again']
};
/** Zeitraffer je Abschnitt: Fahrt und Feuer in echt, Messraster und Handgriffe schneller */
const tempo = (t) => (t < M.frage ? 3 : t < M.zurueck ? 3.2 : t < M.scharf ? 1.5 : t < M.heim ? 1 : t < M.messen ? 2 : 3);

/** Gelände laden, einmal: für dieses Kapitel und das Feld-Fenster der Gesamtübersicht */
export const feldVorab = (A) => {
  A.feld ||= new Feld(A);
  return (A.feld.geladen ||= A.feld.lade());
};
export const sz_feld = {
  ohneKlein: true,
  dreh: 1.2,
  kamera: [{ c: [1.5, -1.75, 0.86], t: [0, 0, 0.24], f: 34, b: 0 }, { c: [1.46, -1.70, 0.80], t: [0, 0, 0.24], f: 34, b: 0 }],
  vorab: feldVorab,
  bau(A, k) {
    const F = A.feld, P = k.el.querySelector('.einsatz'), knopf = P.querySelector('[data-tu="feld_frei"]');
    F.kapitel = k;
    const v = new V(), rover = new V(), S = { frei: false, zuend: false };
    /* Ohne Bewegung (Systemeinstellung, „Bewegung anhalten“) springt jede Bedienung gleich zum nächsten Halt */
    const still = () => RUHIG || A.pause, start = () => (still() ? M.frage : M.frage - 14);
    const setze = (t) => {
      F.springe(t);
      S.frei = t > M.frage;
      S.zuend = t > M.scharf;
    };
    setze(start());
    /** Wohin schaut die Kamera? Anker = Mitte des Geschehens, s = Maßstab (groß = weit weg) */
    const anker = () => {
      const r = F.rover.state, z = F.ziel, mine = F.funde?.find((d) => d.id === 'T2'), mitte = (a) => { z.x = r.x + (mine.x - r.x) * a; z.y = r.y + (mine.y - r.y) * a; };
      F.weich = 1.1;
      if (F.t < M.zurueck) return mitte(0.6), Object.assign(z, { yaw: aus(66), s: 1.8 });
      if (F.t < M.heim) return mitte(0.24), Object.assign(z, { yaw: aus(-150), s: 3.7 });
      return mitte(0.6), Object.assign(z, { yaw: aus(66), s: 1.95 });
    };
    anker();
    A.schilder.neu && (S.schild = A.schilder.neu({ kap: k, text: [''], still: true, art: 'stark', seite: 'o', ort: () => F.zuBuehne(rover.copy(F.rover.group.position).setZ(F.rover.group.position.z + 1.35), v), da: () => (F.deckt ? 1 : 0) }));
    const mv = new V();
    S.fund = A.schilder.neu({ kap: k, text: [''], still: true, seite: 'u', ort: () => { const d = F.funde?.find((q) => q.id === 'T2'); return d ? F.zuBuehne(mv.set(d.x, d.y, F.field.height(d.x, d.y) + (F.t > M.zurueck ? 0.1 : -0.28)), mv) : mv.set(0, 0, 0); }, da: () => (F.deckt && F.funde?.some((q) => q.id === 'T2' && q.state !== 'suspect') ? 1 : 0) });
    for (const s of [S.schild, S.fund]) s.el.lastElementChild.removeAttribute('data-en');
    const schreibe = (el, t) => { if (el && el.textContent !== t) el.textContent = t; };
    const zeige = schritte(k), wartet = () => (!S.frei ? M.frage : !S.zuend ? M.scharf - 0.1 : M.ende);
    return {
      fuehrt: true,
      an() { setze(start()); },
      tu: {
        feld_frei() {
          if (!S.frei && F.t >= M.frage - 0.05) still() ? setze(M.scharf - 0.1) : (S.frei = true);
          else if (S.frei && !S.zuend && F.t >= M.scharf - 0.15) still() ? setze(M.sauber + 0.1) : (S.zuend = true);
        },
        feld_neu() { setze(start()); }
      },
      bild({ dt, aktiv }) {
        const h = wartet();
        F.spiele(aktiv && dt < 1 ? dt : 0, tempo(F.t), h);
        anker();
        F.schritt(dt);
        const p = F.stand?.phase, da = h < M.ende && F.t >= h - 0.02, fertig = F.t >= M.sauber, mine = F.funde?.find((d) => d.id === 'T2');
        schreibe(S.schild.el.lastElementChild, fertig ? T('Geräumt', 'Cleared') : da ? T(...LAGE.await) : T(...(LAGE[p === 'await' ? 'place' : p] || LAGE.inspect)));
        if (mine) schreibe(S.fund.el.lastElementChild, mine.state === 'cleared' ? T('Boden wieder frei', 'Ground clear again') : mine.state === 'clutter' ? T('Harmlos', 'Harmless') : T(`Mine, ${Math.round(mine.depth * 100)} cm tief`, `Mine, ${Math.round(mine.depth * 100)} cm deep`));
        zeige(fertig || S.frei || da ? 2 : F.t < 60 ? 0 : 1);
        const lage = fertig ? 'fertig' : !S.frei ? (da ? 'frage' : 'pruefen') : !S.zuend ? (da ? 'zuenden' : 'setzen') : F.t < M.heim ? 'brand' : 'messen';
        if (P.dataset.lage === lage) return;
        P.dataset.lage = lage;
        knopf.disabled = !da;
        for (const e of P.querySelectorAll('[data-bei]')) e.hidden = !e.dataset.bei.split(' ').includes(lage);
      }
    };
  }
};
