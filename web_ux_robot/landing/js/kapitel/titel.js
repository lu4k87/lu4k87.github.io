// Deckblatt und Titelblätter vor jedem Teil (User 2026-12-27, Deck:A): links groß die Frage (css/titel.css), rechts arbeitet der Arm ruhig vor sich hin.
// Danach „Warum?“ mit den sechs Gelenken im Labor und „Was?“ mit allen Geräten auf dem Ring: dieselben Szenen wie in ihren Kapiteln weiter hinten
import { Ablauf } from '../ablauf.js';
import { gelenke, uebersicht } from './grund.js';
import { LABOR } from './helfer.js';
import { angeschlossen } from './leitungen.js';
import { welten } from './szenen.js';

/** Im Raum steht der Arm auf dem Labortisch, sonst auf der Bühne; ohnePerson (figur/person.js): Der Tisch bleibt leer */
const LAB = { raum: LABOR, ohnePerson: true };
const blatt = (c, f, o = {}) => ({
  ohneKlein: true,
  dauer: 5,
  kamera: [{ c, t: [0, 0, 0.2], f }],
  async bau(A) {
    if (this.raum) await welten(A).bereit('raum');
    const L = new Ablauf(A, { orte: [[0.31, -0.13, 0.2], [0.25, 0.18, 0.9]], tempo: 0.2 });
    return {
      fuehrt: true,
      teile: { blau: [0.31, -0.13, 0.2], rot: [0.36, 0.05, 0.5], gruen: [0.20, 0.10, 0] },
      an: () => L.an(),
      tu: {
        rundgang() {
          A.band.spiele(true);
          A.band.blaettern(1);
        }
      },
      bild({ aktiv, dt }) { if (aktiv) L.schritt(dt, null); }
    };
  },
  ...o
});
const imRaum = (kapitel) => ({
  ...kapitel,
  ...LAB,
  async bau(A, k) {
    await welten(A).bereit('raum');
    return kapitel.bau(A, k);
  }
});

export const deckblatt = blatt([1.55, -0.75, 0.5], 26, { ...LAB, dauer: 9 });
export const teil_start = blatt([1.42, 0.92, 0.62], 27, LAB);
export const teil_steuer = { ...angeschlossen(uebersicht), kamera: [{ c: [2.1, 1.25, 1.5], t: [0, 0, 0.02], f: 32 }], ring: -0.6, dauer: 5 };
export const teil_sicher = blatt([1.25, -1.15, 0.6], 27);
export const teil_szenen = blatt([1.62, -1.35, 0.72], 30, { raum: LABOR }); // die Person aus dem Kapitel davor bleibt am Tisch
export const teil_technik = blatt([1.45, 0.5, 0.28], 25);
export const teil_ende = blatt([1.2, -1.4, 1.1], 30);
export const warum = imRaum(gelenke);
export const was = angeschlossen(uebersicht);
