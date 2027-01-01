// Guide (User-Wahl 2026-12-28, Guide:A): Auf dem großen Bildschirm laufen die echten Anleitungen. Ein Ring markiert die nächste Taste, der Besucher drückt sie, der Arm führt sie aus.
// Nach 8 s drückt der Guide selbst. Je Themengruppe eine Vorführung (Aufnahmen m/ui/guide_*.webp)
import * as THREE from 'three';
import { farbe } from '../buehne.js';
import { klemm, misch, nach, stufe, T, beiSprache } from '../hilfe.js';
import { V, LABOR } from './helfer.js';
import { HEIMAT, oben } from './tisch.js';
import { welten } from './szenen.js';
import { netz } from './sicher.js';
import { Schirm, textur } from '../schirm.js';
import { bauU, rund } from '../teile.js';
import { person, BODEN } from '../figur/person.js';
import { Strahl } from './mensch.js';
const WARTET = 8, HOME = new V(0.29, 0, 0.27), PLATZ = [2.33, 0.34, -0.30], SCHIRM = { x0: 0.49, x1: 2.05, y0: 0.38, y1: 0.80 }, ABLAGE = [0.16, -0.25, 0.9];
const KAMERA = { c: [1.02, -1.56, 0.52], t: [1.02, 0.30, 0.255], f: 44 };
/** 3D-Fenster in den Aufnahmen (px); in „Demo aufnehmen“ ist es schmal, weil der Assistent offen ist */
const PX = [1456, 960], BLICK = [508.7, 99.3, 602.3, 775.8], SCHMAL = [926.3, 99.3, 184.7, 775.8], WEITER = [247.3, 833, 217.4, 44];
/** Themengruppen wie im Text (data-n). Schritt: bild · rect = Taste auf dem Bildschirm (px) oder ort = Stelle am Tisch · n = Schild an der Taste · fertig = Schild am Arm · zeigt = Stelle, auf die die Person zeigt (px) · vor = Arm vor dem Drücken · tu = Arm danach */
const GRUPPE = [
  { // Erste Schritte: Tour, dabei bewegt sich nichts
    schritte: [
      { bild: 'tour2', rect: WEITER, zeigt: [1050, 42], n: ['Sicherheitsleiste gesehen: weiter', 'Safety bar seen: next'] },
      { bild: 'tour4', rect: WEITER, zeigt: [40, 480], n: ['Bereichsleiste gesehen: weiter', 'Area bar seen: next'] },
      { bild: 'tour6', rect: WEITER, zeigt: [810, 520], n: ['3D-Fenster gesehen: weiter', '3D view seen: next'] }
    ]
  },
  { // Bedienung: Roboter steuern
    start: new V(0.29, -0.15, 0.20),
    schritte: [
      { bild: 'move1', rect: [250.9, 638.2, 130.9, 36], n: ['Steuerung übernehmen', 'Take control'], fertig: ['Du steuerst jetzt den Roboterarm', 'You are in control now'] },
      { bild: 'move5', rect: [250.9, 518.4, 132.5, 36], n: ['Home: zurück in die Grundstellung', 'Home: back to the start pose'], fertig: ['Der Roboterarm fährt nach Hause', 'The robot arm drives home'], tu: (S) => S.fahre([{ p: HOME, w: 0, tempo: 0.24 }]) },
      { bild: 'move6', rect: [1358, 398.3, 46, 44], seite: 'l', n: ['Z+: Roboterarm nach oben', 'Z+: robot arm up'], fertig: ['Der Roboterarm fährt nach oben', 'The robot arm moves up'], tu: (S) => S.fahre([{ p: HOME.clone().setZ(0.37), w: 0, tempo: 0.16 }]) }
    ]
  },
  { // Aufgaben: Greifen und ablegen
    schritte: [
      { bild: 'pick2', danach: 'pick3', ort: (S) => S.t.p, n: ['Klick den Würfel an', 'Click the cube'], fertig: ['Der Roboterarm greift ihn von oben', 'The robot arm grasps it from above'], tu: (S) => S.nimm() },
      { bild: 'pick4', ort: () => ({ x: ABLAGE[0], y: ABLAGE[1] }), n: ['Klick, wo er hin soll', 'Click where it should go'], fertig: ['Der Roboterarm legt ihn dort ab', 'The robot arm places it there'], tu: (S) => S.lege() },
      { bild: 'pick5', rect: WEITER, n: ['Ergebnis stimmt: fertig', 'Result is right: finish'] }
    ]
  },
  { // Einrichtung: Werkzeug wechseln
    start: new V(0.29, -0.15, 0.20),
    schritte: [
      { bild: 'tool1', rect: [250.9, 497.9, 132.5, 36], n: ['Home: sichere Stellung', 'Home: safe pose'], fertig: ['Jetzt kannst du das Werkzeug wechseln', 'Now you can change the tool'], tu: (S) => S.fahre([{ p: HOME, w: 0, tempo: 0.24 }]) },
      { bild: 'tool5', rect: [1253.3, 458.3, 73.3, 60], seite: 'l', vor: (S) => S.runter(), n: ['Close: Greifer hält', 'Close: gripper holds'], fertig: ['Das Teil haftet', 'The part holds'], tu: (S) => S.hebe() },
      { bild: 'tool5', rect: [1172, 458.3, 73.3, 60], seite: 'l', n: ['Open: Greifer lässt los', 'Open: gripper releases'], fertig: ['Das Teil ist frei', 'The part is free'], tu: (S) => S.senke() }
    ]
  },
  { // Eingabe: Gamepad
    schritte: [
      { bild: 'pad2', danach: 'pad3', rect: [250.9, 462.9, 173.1, 36], n: ['Tastenbelegung zeigen', 'Show the button map'] },
      { bild: 'pad3', rect: [250.9, 500.9, 130.9, 36], n: ['Steuerung übernehmen', 'Take control'], fertig: ['Jetzt gilt das Gamepad', 'The gamepad is in control now'] },
      { bild: 'pad5', rect: WEITER, n: ['Linker Stick: Roboterarm zur Seite', 'Left stick: robot arm sideways'], fertig: ['So folgt der Roboterarm dem linken Stick', 'This is how the robot arm follows the left stick'], tu: (S) => S.fahre([[0.28, 0.14], [0.28, -0.12], [0.29, 0]].map(([x, y]) => ({ p: new V(x, y, 0.27), w: 0, tempo: 0.24 }))) }
    ]
  },
  { // Daten: Demo aufnehmen
    blick: SCHMAL,
    schritte: [
      { bild: 'demo2', rect: [508.7, 829, 373.7, 48], n: ['Aufnahme starten', 'Start recording'], fertig: ['Aufnahme läuft: Aufgabe vormachen', 'Recording: show the task'], tu: async (S) => (await S.nimm()) && S.lege() },
      { bild: 'demo4', rect: [508.7, 829, 243.9, 48], n: ['Demo speichern', 'Save the demo'], fertig: ['Gespeichert als Trainingsdaten', 'Saved as training data'] }
    ]
  }
];
const lageVon = ({ c: [x, y, z], t: [a, b, c], f }) => ({ r: Math.hypot(x - a, y - b), w: Math.atan2(y - b, x - a), z: z - c, t: [a, b, c], f, b: 0.004, fo: Math.hypot(x - a, y - b, z - c), v: [0, 0], vs: 0, s: 1, q: 1.02 });
export const guide = {
  raum: LABOR,
  ohneKlein: true,
  kamera: [KAMERA, KAMERA],
  async bau(A, k) {
    await welten(A).bereit('raum');
    const P = await person(A), F = A.F, sz = new THREE.Group(), mass = [1.5, 0.989], mitte = 0.385, unten = mitte - mass[1] / 2 - 0.028;
    A.B.S.add(sz);
    sz.userData.deckt = true; // das Logo an der Wand weicht aus (logoplatz.js)
    let nah = 0; // schmal: Der Bildschirm füllt das Bild, für Stellen am Tisch schwenkt die Kamera zum Arm
    const stelle = (d) => {
      nah = nach(nah, i >= 0 && !zu && schritt().ort ? 1 : 0, 3, d);
      const s = klemm((2.5 - innerWidth / innerHeight) / 0.48, 0, 1.3), x = 0.22 * s, [a, ...b] = KAMERA.c, [u, ...v] = KAMERA.t; // 16:9: weitwinkliger, damit neben dem Text Roboter und Person ganz ins Bild passen
      const p = lageVon(A.regie.quer ? { c: [a + x, ...b], t: [u + x, ...v], f: KAMERA.f + 8 * s } : { ...KAMERA, c: [misch(1.27, 0.36, nah), -1.56, 0.52], t: [misch(1.27, 0.36, nah), 0.30, misch(0.255, 0.12, nah)] });
      k.poses = [p, p];
    };
    const b = bauU(BODEN - 0.02, 0.9, farbe('akzent'));
    for (const [q, z, y] of [[rund(mass[0] + 0.05, 0.036, mass[1] + 0.056, 0.014), unten, 0], [rund(0.13, 0.05, unten - BODEN + 0.2, 0.012), BODEN, 0.045], [rund(0.72, 0.40, 0.014, 0.014), BODEN, 0.03]]) {
      const m = netz(q, z === unten ? 'mattschwarz' : 'alu', b);
      m.position.set(0, y, z);
      sz.add(m);
    }
    sz.position.set(1.27, 0.56, 0);
    sz.rotation.z = 0.03;
    /* Aufnahmen je Gruppe: Es liegen nur die der laufenden und der nächsten Gruppe im Grafikspeicher */
    const blicke = Object.fromEntries(GRUPPE.flatMap((g) => g.schritte.flatMap((s) => [s.bild, s.danach].filter(Boolean).map((n) => [n, g.blick || BLICK]))));
    const lade = (g) => Promise.all([...new Set(GRUPPE[g].schritte.flatMap((s) => [s.bild, s.danach].filter(Boolean)))].map(async (n) => { scr.bilder[n] ||= await textur(A, A.basis + 'ui/guide_' + n + '.webp'); }));
    const scr = await Schirm.lade(A, { mass, px: PX, bilder: { move1: 'guide_move1' }, blick: BLICK, blicke, kamera: 'ui' });
    scr.m.position.set(0, -0.0186, mitte);
    sz.add(scr.m);
    let g = 1, i = -1, seit = 0, ab = 0, fertig = false, selbst = 0, zu = 0, an = false, los = 0, gewaehlt = false;
    /* Handgriffe des Arms; jeder meldet true, wenn er ganz gefahren wurde */
    const S = {
      get t() { return A.teile.blau; },
      fahre: (L) => F.fahre(L.map((s) => ({ ...s, p: s.p.clone() }))),
      runter: () => S.fahre([{ p: oben(S.t).setZ(0.22), w: S.t.w, tempo: 0.3 }, { p: oben(S.t), tempo: 0.18 }]),
      hebe: () => { F.greife(S.t); return S.fahre([{ p: oben(S.t).setZ(0.16), tempo: 0.14 }]); },
      nimm: () => F.fahre([{ p: oben(S.t).setZ(0.22), w: S.t.w, tempo: 0.34 }, { p: oben(S.t), tempo: 0.18, tu: () => F.greife(S.t), warte: 0.2 }, { p: oben(S.t).setZ(0.22), tempo: 0.24 }]),
      ab: (x, y, w) => {
        const z = new V(x, y, S.t.h + 0.002);
        return F.fahre([{ p: z.clone().setZ(0.22), w, tempo: 0.3 }, { p: z, tempo: 0.16, tu: () => { S.t.p.set(x, y, 0); F.loese(); S.t.p.z = 0; }, warte: 0.2 }, { p: z.clone().setZ(0.24), tempo: 0.24 }]);
      },
      lege: () => S.ab(...ABLAGE),
      senke: () => S.ab(...HEIMAT.blau)
    };
    const schritt = () => GRUPPE[g].schritte[Math.max(0, i)], str = new Strahl(A), pz = new V(), pk = new V(), pa = new V(), ps = new V();
    /** Mitte der Taste oder die Stelle am Tisch */
    const taste = (v) => {
      const s = schritt();
      if (!s.ort) return scr.punkt(s.rect[0] + s.rect[2] / 2, s.rect[1] + s.rect[3] / 2, v);
      const o = s.ort(S);
      return v.set(o.x, o.y, 0.03);
    };
    const ziel = () => (schritt().zeigt ? scr.punkt(...schritt().zeigt, pz) : taste(pz));
    const marke = (n) => {
      i = n;
      ab = 0;
      fertig = false;
      seit = A.zeit;
      const s = schritt();
      scr.setze(s.bild);
      schild.seite = s.seite || (s.ort ? 'o' : 'u');
      beschrifte();
      P.arm('Right', 'zeig', ziel);
      P.beugeSoll = 0.04;
      s.vor?.(S);
      A.schmutz = true;
      if (n !== 1) return;
      const naechste = (g + 1) % GRUPPE.length, bleibt = new Set([g, naechste].flatMap((x) => GRUPPE[x].schritte.flatMap((q) => [q.bild, q.danach])));
      lade(naechste);
      for (const [q, t] of Object.entries(scr.bilder)) if (!bleibt.has(q)) t.dispose(); // liegt weiter im Arbeitsspeicher und kommt bei Bedarf zurück
    };
    const drueck = async (hand) => {
      if (ab || i < 0 || zu) return;
      const nr = los, s = schritt();
      ab = A.zeit;
      if (hand) {
        A.beruehrt();
        gewaehlt = true;
        selbst++;
      }
      if (s.danach) scr.setze(s.danach);
      const gut = s.tu ? await s.tu(S) : true;
      if (nr === los && gut) fertig = true;
    };
    const waehle = async (n, hand) => {
      const nr = ++los;
      F.abbruch();
      if (F.teil) F.loese();
      for (const q of k.el?.querySelectorAll('.themen [data-tu]') || []) q.setAttribute('aria-pressed', String(+q.dataset.n === n));
      g = n;
      i = -1;
      zu = selbst = 0;
      gewaehlt = !!hand;
      P.ruhe();
      await lade(n);
      if (nr !== los || !an) return;
      A.ordne(HEIMAT);
      S.fahre([{ p: GRUPPE[n].start || HOME, w: 0, tempo: 0.3 }]);
      marke(0);
    };
    /* Tasten: ein Ring läuft in 8 s ab */
    const ring = (G, form) => {
      G.b.classList.add('naechste');
      G.b.insertAdjacentHTML('beforeend', `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${form}</svg>`);
      return G;
    }, frei = (x, n) => an && g === x && i === n && !ab;
    const K = GRUPPE.flatMap((q, x) => q.schritte.map((s, n) => {
      if (!s.ort) return ring(scr.knoepfe(k, [{ n, name: s.n, rect: s.rect, klick: () => drueck(true), an: () => frei(x, n) }])[0], '<rect x="0" y="0" width="100" height="100" pathLength="100" vector-effect="non-scaling-stroke"/>');
      const G = ring(A.griffe.neu({ kap: k, name: s.n, art: 'leer feld rund', mass: 72, an: () => frei(x, n), ort: () => taste(pk), klick: () => drueck(true) }), '<circle cx="50" cy="50" r="50" pathLength="100" vector-effect="non-scaling-stroke"/>');
      return G;
    }));
    stelle(1);
    const schrift = (s, [de, en]) => {
      const e = s.el.lastElementChild, t = T(de, en);
      if (e.textContent !== t) e.textContent = t;
    }, neu = (o) => {
      const s = A.schilder.neu({ kap: k, text: [''], still: true, art: 'stark', ...o });
      s.el.lastElementChild.removeAttribute('data-en');
      return s;
    };
    const schild = neu({
      seite: 'u',
      ort: () => {
        const s = schritt();
        if (s.ort) return taste(ps).setZ(0.075);
        return s.seite === 'l' ? scr.punkt(s.rect[0] - 6, s.rect[1] + s.rect[3] / 2, ps) : scr.punkt(s.rect[0] + s.rect[2] / 2, s.rect[1] + s.rect[3] + 6, ps);
      },
      da: () => (an && i >= 0 && !ab && A.zeit - seit > 0.7 ? 1 : 0)
    });
    const am = neu({ seite: 'o', ort: () => pa.copy(A.arm.spitze).setZ(A.arm.spitze.z + 0.24), da: () => (an && (zu || (ab && schritt().fertig)) ? 1 : 0) });
    const beschrifte = () => {
      schrift(schild, schritt().n);
      schrift(am, schritt().fertig || ['', '']);
    };
    beiSprache(beschrifte);
    return {
      fuehrt: true,
      gruppe: sz,
      teile: HEIMAT,
      tu: { thema: (q) => waehle(+q.dataset.n, true) },
      geschehen: (aus) => scr.punkt(PX[0] / 2, PX[1] * 0.45, aus).lerp(ziel(), 0.25).lerp(pz.set(P.k.x, P.k.y, 0.3), 0.3), // Idle-Kamera: Bildschirm und Person, ein Stück zur nächsten Taste hin
      stand: () => ({ g, i, ab: !!ab, zu: !!zu, selbst, bild: scr.nun, halt: F.teil === A.teile.blau, ort: S.t.p.toArray() }),
      an() {
        an = true;
        P.zug = null;
        P.hindernis.schirm = SCHIRM;
        P.geh(...PLATZ, 1.05);
        P.schau(() => A.regie.auge);
        waehle(1);
      },
      aus() {
        an = false;
        los++;
        i = -1;
        zu = 0;
        F.abbruch();
        if (F.teil) F.loese();
        P.ruhe();
        P.schau(null);
      },
      bild({ e, dt, aktiv }) {
        const d = Math.min(dt || 0.016, 0.1);
        sz.visible = e > 0.03;
        P.hindernis.schirm = sz.visible || (an && aktiv) ? SCHIRM : null; // sie geht hinten um den Bildschirm herum
        stelle(d);
        b.uBau.value = stufe(e, 0.05, 0.7);
        scr.bild(d, stufe(e, 0.6, 1));
        if (!aktiv || !an || !dt || e <= 0.85 || P.weg || i < 0) {
          str.bild(d, P, 'Right', pz, false);
          if (P.weg) seit = A.zeit;
          return;
        }
        const t = A.zeit - seit, L = GRUPPE[g].schritte;
        if (!ab && t > WARTET + 0.7) drueck(false);
        if (ab && fertig && !zu && A.zeit - ab > (schritt().fertig ? 2.2 : 0.7)) {
          if (i < L.length - 1) marke(i + 1);
          else {
            zu = A.zeit;
            const m = L.length;
            schrift(am, selbst ? [`Geschafft: ${selbst} von ${m} Tasten selbst gedrückt`, `Done: you pressed ${selbst} of ${m} keys`] : ['Geschafft: So führt der Guide', 'Done: this is how the guide leads you']);
            P.ruhe();
          }
        }
        if (zu && A.zeit - zu > 3.2) waehle(gewaehlt && !A.selbst(20) ? g : (g + 1) % GRUPPE.length);
        for (const G of K) if (G.da) G.b.style.setProperty('--um', (100 - 100 * klemm((t - 0.4) / WARTET)).toFixed(1));
        P.schau(t < 2.2 && !ab ? ziel : () => A.regie.auge);
        str.bild(d, P, 'Right', ziel(), !ab && !zu);
      }
    };
  }
};
