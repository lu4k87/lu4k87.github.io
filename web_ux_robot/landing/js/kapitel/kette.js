// Sieben Prüfungen: Der Besucher schickt selbst einen Befehl los und sieht an der Wand aus Glastafeln, wer Nein sagt (User 2026-12-28, Vorschau Kette:A)
import * as THREE from 'three';
import { farbe } from '../buehne.js';
import { Faden, kreis } from '../faden.js';
import { ladeModell } from '../modell.js';
import { bauU, rund } from '../teile.js';
import { klemm, anteil, misch, nach, rad, sanft, stufe, T, beiSprache } from '../hilfe.js';
import { V } from './helfer.js';
import { geist } from './grund.js';
import { netz } from './sicher.js';
import { Glas, linien, satz } from './glas.js';

const bogenlinie = (x, y, r, a, b, n = 22) => Array.from({ length: n + 1 }, (_, i) => {
  const w = (a + (b - a) * i / n) * rad;
  return [x + Math.cos(w) * r, y + Math.sin(w) * r];
}), eck = (n, r, w0 = 0) => Array.from({ length: n + 1 }, (_, i) => {
  const w = (w0 + i * 360 / n) * rad;
  return [Math.cos(w) * r, Math.sin(w) * r];
});
/** Zeichen der sieben Prüfungen */
const S7 = [
  [
    [[-6, -8], [6, -8], [6, 1], [-6, 1], [-6, -8]],
    [[-3.8, 1], ...bogenlinie(0, 4, 3.8, 180, 0), [3.8, 1]],
    [[0, -2.2], [0, -5]]
  ],
  [bogenlinie(0, -4, 9, 180, 0), [[0, -4], [5, 2.4]], [[-9, -4], [-6.4, -4]], [[6.4, -4], [9, -4]], [[0, 5], [0, 2.6]]],
  [[[-9, -8], [2, -8], [2, 3], [-9, 3], [-9, -8]], [[-2, -3], [9, -3], [9, 8], [-2, 8], [-2, -3]]],
  [Array.from({ length: 28 }, (_, i) => {
    const x = -9 + i * 17 / 27;
    return [x, 6.5 * Math.tanh((x + 0.5) * 0.42)];
  }), [[4.4, 9], [8.6, 6.5], [4.4, 4]], bogenlinie(-9, -6.5, 1.6, 0, 360, 14)],
  [eck(6, 9, 90), [[0, 0], [0, -9]], [[0, 0], [7.8, 4.5]], [[0, 0], [-7.8, 4.5]]],
  [bogenlinie(0, 0, 9, 0, 360, 44), [[-4.2, 0], [-1.1, -3.4], [4.8, 3.6]]],
  [eck(8, 9.4, 22.5), bogenlinie(0, 0, 4, 0, 360, 30)],
];

/** Wirkung der vier Tasten (Reihenfolge wie texte.py, befehle): nein = Prüfung (0…6), die ablehnt · brems = Prüfung, die nur langsamer macht */
const BEFEHLE = [
  {},
  { nein: 2, satz: ['Halt: Da ist der Tisch.', 'Stop: the table is there.'] },
  { brems: 1 },
  { nein: 0, satz: ['Halt: Du steuerst gerade, das zweite Gerät muss warten.', 'Stop: you are in control, the second device has to wait.'] }
], TISCH = 1, // Taste „In den Tisch fahren“: zeigt die geplante Haltung
  JA = 5, // Prüfung „Du sagst Ja“
  ZIELE = [[0.30, -0.14, 0.17, 0.2], [0.23, 0.20, 0.21, 0.9], [0.33, 0.06, 0.15, 0.3]].map(([x, y, z, w]) => ({ p: new V(x, y, z), w })),
  IM_TISCH = new V(0.31, -0.02, -0.045),
  NOTAUS = new V(0.62, -0.50, 0),
  /** Wand aus sieben Tafeln hinter dem Arm: Abstand, Winkel je Tafel, Höhe, Breite (m) · kam = Blickpunkt, dem sie sich zudrehen · weg = Höhe der Kugel davor */
  WAND = { r: 0.90, w: [206, 166, 142, 121, 79, 57, 26].map((w) => w * rad), h: 0.66, b: 0.29, kam: [0.6, -2.08], weg: 0.36 },
  FORM = 1.52; // Seitenverhältnis, das die Wand im Bild braucht

/** Ein Befehl auf dem Weg: s zählt in Prüfungen (0 = Gerät, 1…7 = Prüfungen, 8 = Arm) */
class Pruefung {
  constructor() {
    this.tor = Array.from({ length: 7 }, () => ({ k: 0, war: false, nein: 0 }));
    this.weg();
  }
  weg() {
    this.b = null;
    this.s = this.v = this.ende = 0;
    this.art = 'ruhe'; // ruhe · laeuft · wartet (auf das Ja) · nein · fertig
    this.ja = this.selbst = this.faehrt = this.da = false;
    for (const t of this.tor) Object.assign(t, { war: false, nein: 0 });
  }
  los(n) {
    this.weg();
    this.b = { ...BEFEHLE[n] }; // eigenes Objekt je Befehl: Die Fahrt eines abgebrochenen meldet sich nicht beim nächsten
    this.n = n;
    this.art = 'laeuft';
  }
  /** nächste Prüfung vor oder an der Kugel */
  get dran() { return klemm(Math.ceil(this.s - 0.3), 1, 7) - 1; }
  schritt(dt) {
    const B = this.b;
    if (this.art === 'laeuft' || this.art === 'wartet') {
      const stop = B.nein != null ? B.nein + 0.72 : this.ja ? 8 : JA + 0.72,
        nah = this.s > 0.5 && this.s < 7.5 ? Math.exp(-(((this.s - Math.round(this.s)) / 0.22) ** 2)) : 0,
        v0 = (B.brems == null ? 1.75 : this.s < B.brems + 0.9 ? 3.6 : 1.15) * misch(1, 0.5, nah);
      this.v = nach(this.v, Math.min(v0, Math.sqrt(Math.max(0, stop - this.s) * 7) + 0.02), 14, dt);
      this.s = Math.min(stop, this.s + this.v * dt);
      this.tor.forEach((t, i) => { if (this.s > i + 1.12) t.war = true; });
      if (stop - this.s < 0.012) {
        if (B.nein != null) {
          this.tor[B.nein].nein = 1;
          this.art = 'nein';
        } else this.art = this.ja ? 'fertig' : 'wartet';
      }
    } else if (B) this.ende += dt;
    const an = this.art === 'ruhe' || this.art === 'fertig' ? -1 : this.dran;
    this.tor.forEach((t, i) => { t.k = nach(t.k, i === an ? 1 : 0, i === an ? 12 : 4, dt); });
  }
  /** Antwort des Besuchers an der sechsten Prüfung */
  sag(ja) {
    if (this.art !== 'wartet') return;
    this.ja = ja;
    this.selbst = !ja;
    if (!ja) this.tor[JA].nein = 1;
    this.art = ja ? 'laeuft' : 'nein';
  }
}

/** Kugel = der Befehl; für jede bestandene Prüfung legt sich ein Ring um sie */
class Kugel {
  constructor(g, mass = 0.019) {
    this.g = new THREE.Group();
    this.stoff = new THREE.MeshBasicMaterial({ transparent: true });
    this.k = new THREE.Mesh(new THREE.SphereGeometry(mass, 28, 20), this.stoff);
    this.ringe = Array.from({ length: 7 }, (_, i) => {
      const r = new THREE.Mesh(new THREE.TorusGeometry(mass * (1.55 + i * 0.13), mass * 0.055, 8, 56), this.stoff);
      r.rotation.set(i * 0.9, i * 1.7, 0);
      r.userData.k = 0;
      this.g.add(r);
      return r;
    });
    this.g.add(this.k);
    this.spur = new Faden(48, { farbe: farbe('akzent').clone(), breite: 3.4, schweif: 0.16, grundk: 0 });
    this.Q = Array.from({ length: 48 }, () => new V());
    this.rot = 0;
    g.add(this.g, this.spur);
  }
  bild(P, weg, k, dt, t, hell) {
    this.rot = nach(this.rot, P.art === 'nein' ? 1 : 0, 14, dt);
    this.g.visible = k > 0.02;
    this.spur.visible = this.g.visible && P.v > 0.05;
    if (!this.g.visible) return;
    weg(P.s, this.g.position);
    this.stoff.color.copy(farbe('akzent')).lerp(farbe('rot'), this.rot).multiplyScalar(misch(1.9, 1, hell));
    this.stoff.opacity = k;
    this.k.scale.setScalar(k * (1 + 0.08 * Math.sin(t * 6)));
    this.ringe.forEach((r, i) => {
      r.userData.k = nach(r.userData.k, P.tor[i].war ? 1 - this.rot : 0, 9, dt);
      r.scale.setScalar(Math.max(0.001, r.userData.k * k));
      r.rotation.x += dt * (0.5 + i * 0.13);
      r.rotation.y += dt * (0.7 - i * 0.17);
    });
    if (!this.spur.visible) return;
    const L = klemm(P.v * 0.22, 0.12, 0.9), U = this.spur.U;
    this.spur.setze(this.Q.map((q, i) => weg(Math.max(0, P.s - L * (1 - i / 47)), q)));
    U.uKopf.value = this.spur.laenge;
    U.uSchweif.value = Math.max(0.02, this.spur.laenge * 0.4);
    U.uF.value.copy(this.stoff.color);
    U.uK.value = k;
  }
}

/** Ist die Fläche neben dem Text schmaler, als die Wand breit ist, rückt die Kamera weiter weg */
const einpassen = (A, k) => {
  const F = A.regie.platzVon(k), x = klemm(FORM * (A.regie.quer ? 1 : 1.15) / Math.max(F.w / F.h, 1), 1, 1.8); // unter 1 : 1 weitet schon regie.js
  k.breitUr ||= k.poses.map((p) => p.f);
  k.poses.forEach((p, i) => { p.f = 2 * Math.atan(Math.tan(k.breitUr[i] * rad / 2) * x) / rad; });
};

export const kette = {
  ohneKlein: true,
  haeltStopp: true,
  ring: 9.5,
  kamera: [
    { c: [0.52, -2.10, 0.86], t: [0, 0.10, 0.24], f: 35.5, b: 0.001, v: [0, -0.065] },
    { c: [0.66, -2.06, 0.82], t: [0, 0.10, 0.24], f: 35, b: 0.001, v: [0, -0.065] }
  ],
  async bau(A, k) {
    const F = A.F, $ = (s) => k.el.querySelector(s), g = new THREE.Group(), O = new THREE.Group(), P = new Pruefung(), rot = farbe('rot'),
      namen = [...k.el.querySelectorAll('.pruefliste li > span')], name = (i) => namen[i].textContent.trim();
    A.B.S.add(g);
    A.B.dinge.add(O);
    const bau = bauU(-0.005, 0.13, farbe('akzent')), [N, G] = await Promise.all([ladeModell(A.basis + 'geraete/notaus', { bau }), geist(A, rot)]);
    N.scale.setScalar(1.3);
    N.position.copy(NOTAUS);
    N.rotation.z = -58 * rad;
    O.add(N, G);
    G.visible = false;
    const { pilz, pfeile } = N.teile, oben = NOTAUS.clone().setZ(0.101), kugel = new Kugel(g), w = new V(), h = new V(),
      ring = new Faden(72, { farbe: farbe('akzent'), breite: 3 }), treff = new Faden(72, { farbe: rot, breite: 3 });
    g.add(ring, treff);

    // ---------- Wand ----------
    const tafeln = S7.map((zeichen, i) => {
      const G = new Glas(WAND.b, WAND.h, (x, b, h) => {
        linien(x, zeichen, b / 2, h * 0.135, b * 0.30, b * 0.017);
        x.font = `500 ${b * 0.146}px "Geist"`;
        satz(x, name(i), b / 2, h * 0.29, b * 0.94, b * 0.17);
        x.font = `300 ${b * 0.30}px "Geist"`;
        x.fillText(String(i + 1), b / 2, h * 0.94);
      }, 560), w = WAND.w[i], x = Math.cos(w) * WAND.r, y = Math.sin(w) * WAND.r, zumArm = w + Math.PI, zurKam = Math.atan2(WAND.kam[1] - y, WAND.kam[0] - x);
      G.ort = [x, y];
      G.dreh = zumArm + Math.atan2(Math.sin(zurKam - zumArm), Math.cos(zurKam - zumArm)) * 0.68 + Math.PI / 2;
      G.m.rotation.set(Math.PI / 2, 0, G.dreh, 'ZXY');
      G.vor = G.an = 0;
      G.matt = 1;
      G.bau = bauU(-0.002, 0.02, farbe('akzent'));
      G.boden = netz(rund(WAND.b * 0.94, 0.03, 0.012, 0.004), 'alu_dunkel', G.bau);
      G.boden.rotation.z = G.dreh;
      G.boden.position.set(x, y, 0);
      g.add(G.m);
      O.add(G.boden);
      return G;
    });
    const start = new V(-0.62, -0.62, 0.05), sockel = new V(0, 0, 0.12), mitte = new V(0, 0.1, 0.24), q = new V();
    /** Ort des Befehls: vom Gerät an den Tafeln entlang zum Sockel */
    const weg = (s, aus) => {
      const i = klemm(s, 1, 7) - 1, j = Math.floor(i), w = misch(WAND.w[j], WAND.w[Math.min(6, j + 1)], i - j), r = WAND.r - 0.13;
      aus.set(Math.cos(w) * r, Math.sin(w) * r, WAND.weg + 0.012 * Math.sin(s * 9));
      if (s < 1) aus.lerp(start, 1 - sanft(s)).setZ(misch(start.z, WAND.weg, sanft(s)));
      if (s > 7) aus.lerp(sockel, sanft(s - 7));
      return aus;
    };
    const schild = A.schilder.neu({
      kap: k,
      text: [''],
      still: true,
      art: 'stark weit',
      rang: 3,
      seite: 'o',
      ort: () => q.set(Math.cos(WAND.w[P.dran]) * 0.84, Math.sin(WAND.w[P.dran]) * 0.84, WAND.h + 0.035),
      da: () => (P.art === 'nein' || P.art === 'wartet' ? 1 : 0)
    });

    // ---------- Bedienung ----------
    const U = $('.urteil'), fort = $('.fort'), satzfeld = U.querySelector('p'), [kurz, lang] = satzfeld.children, tasten = [...k.el.querySelectorAll('[data-tu=befehl]')], ja = $('[data-tu=ja]'), nein = $('[data-tu=nein]'), lo = $('[data-tu=entriegeln]');
    let gq = null, gk = 0, gsoll = 0, ziel = 0, warte = 1.2, reihe = 0, nutzer = false, druck = 0, dSoll = 0, dreh = 0, drehSoll = 0, wort = '', oberhalb = '', an = 0, welle = 9, halt = 0;
    const warum = () => (P.selbst ? T('Du hast Nein gesagt.', 'You said no.') : T(...P.b.satz)), sage = () => {
      const i = P.dran, [a, b] = F.stopp
        ? [T('E-STOP gedrückt', 'E-STOP pressed'), T('Der Roboter steht. Drehen entriegelt ihn.', 'The robot has stopped. Turning releases it.')]
        : P.art === 'laeuft'
          ? [T(`Prüfung ${i + 1} von 7`, `Check ${i + 1} of 7`), name(i)]
          : P.art === 'wartet'
            ? [T('Prüfung 6 von 7', 'Check 6 of 7'), T('Soll der Roboter losfahren?', 'Shall the robot set off?')]
            : P.art === 'nein'
              ? [T(`Prüfung ${i + 1} sagt Nein`, `Check ${i + 1} says no`), P.selbst ? T('Nichts bewegt sich.', 'Nothing moves.') : warum()]
              : P.art === 'fertig'
                ? [T('Alle sieben sagen Ja', 'All seven say yes'), P.b.brems != null ? T('Der Roboter fährt, aber langsamer.', 'The robot moves, but more slowly.') : T('Der Roboter fährt.', 'The robot moves.')]
                : [T('Bereit', 'Ready'), T('Der Roboter wartet auf einen Befehl.', 'The robot is waiting for a command.')];
      if (a + b === wort) return;
      wort = a + b;
      satzfeld.ariaLive = nutzer ? 'polite' : 'off'; // die Vorführung soll kein Vorleseprogramm unterbrechen
      kurz.textContent = a;
      lang.textContent = b;
      U.dataset.art = F.stopp ? 'nein' : P.art;
      fort.style.setProperty('--n', F.stopp ? 0 : { laeuft: i + 1, wartet: 6, nein: i + 1, fertig: 7 }[P.art] || 0);
      ja.disabled = nein.disabled = P.art !== 'wartet' || F.stopp;
      tasten.forEach((t, n) => t.setAttribute('aria-pressed', String(!!P.b && P.n === n && !F.stopp)));
      const s = P.art === 'nein' ? warum() : P.art === 'wartet' ? T('Deine Entscheidung', 'Your decision') : oberhalb;
      if (s !== oberhalb) schild.el.lastElementChild.textContent = oberhalb = s;
      schild.el.dataset.zone = P.art === 'nein' ? '0' : '';
    };
    beiSprache(() => { wort = ''; });
    const los = (n) => {
      if (F.stopp) return;
      F.abbruch();
      P.los(n);
      gsoll = 0;
      gq = null;
    }, ruhe = () => {
      P.weg();
      gsoll = 0;
    }, stoppe = () => { if (!F.stopp) dSoll = 1; }, loese = () => { if (F.stopp) drehSoll = 1; }, vonHand = (f) => (b) => {
      nutzer = true;
      f(b);
    };
    A.griffe.neu({
      kap: k,
      name: ['E-STOP drücken oder entriegeln', 'Press or release the E-STOP'],
      art: 'leer',
      mass: 96,
      ort: () => w.copy(oben),
      klick: vonHand(() => (F.stopp ? loese() : stoppe())),
      an: () => bau.uBau.value > 0.9
    });
    let form = '';
    return {
      gruppe: g,
      fuehrt: true,
      pruefung: P,
      geschehen: (aus) => (P.b && P.art !== 'ruhe' && P.art !== 'fertig' ? weg(P.s, aus).lerp(mitte, 0.55) : null), // Idle-Kamera: geht ein Stück mit dem Befehl von Tafel zu Tafel mit
      teile: { blau: [0.30, -0.14, 0.2], rot: [0.30, 0.12, 0.5], gruen: [0.16, 0.24, 0] },
      an() {
        ruhe();
        warte = 1.2;
        reihe = 0;
        nutzer = false;
        dSoll = druck = drehSoll = 0;
      },
      aus() {
        ruhe();
        dSoll = drehSoll = 0;
        if (F.stopp) A.stopp(false);
      },
      tu: {
        befehl: vonHand((b) => los(+b.dataset.n)),
        ja: vonHand(() => P.sag(true)),
        nein: vonHand(() => P.sag(false)),
        estop: vonHand(stoppe),
        entriegeln: vonHand(loese)
      },
      bild({ e, aktiv, dt, t }) {
        const da = stufe(e, 0.25, 0.9);
        bau.uBau.value = stufe(e, 0.1, 0.8);
        g.visible = O.visible = e > 0.002;
        if (!g.visible) return;
        const Z = A.regie.platzVon(k), neu = `${Math.round(Z.w)}x${Math.round(Z.h)}`;
        if (neu !== form) {
          form = neu;
          einpassen(A, k);
        }
        if (aktiv && dt < 1) {
          if (!F.stopp) P.schritt(dt);
          /* Vorführung: der Reihe nach alle vier Befehle, bis der Besucher selbst drückt */
          if (nutzer && A.selbst(14)) nutzer = false;
          if (P.art === 'ruhe' && !nutzer && !F.stopp && !F.plan && (warte -= dt) < 0) {
            los(reihe++ % BEFEHLE.length);
            warte = 1.4;
          }
          if (P.art !== 'wartet') halt = 0;
          else if (!nutzer && (halt += dt) > 2.2) P.sag(true);
          if (P.art === 'nein' && P.n === TISCH && !P.selbst) gsoll = 1;
          if (P.art === 'fertig' && !P.faehrt) {
            const z = ZIELE[ziel++ % ZIELE.length], b = P.b;
            P.faehrt = true;
            welle = 0;
            F.fahre([{ warte: 0.15 }, { p: z.p, w: z.w, tempo: b.brems != null ? 0.12 : 0.27 }]).then(() => { if (P.b === b) P.da = true; });
          }
          if ((P.da && P.ende > 1.6) || (P.art === 'nein' && P.ende > (nutzer ? 4.2 : 3))) ruhe();
          sage();
        }

        // ---------- E-STOP ----------
        druck = nach(druck, dSoll, dSoll ? 26 : 9, dt);
        if (dSoll && druck > 0.86 && !F.stopp && aktiv) {
          A.stopp(true);
          ruhe();
          dreh = drehSoll = 0;
        }
        if (F.stopp) dSoll = 0;
        if (drehSoll) {
          dreh = Math.min(1, dreh + dt / 0.55);
          if (dreh >= 1) {
            A.stopp(false);
            drehSoll = 0;
            warte = 1.2;
          }
        } else if (!F.stopp) dreh = nach(dreh, 0, 6, dt);
        if (lo.ariaDisabled !== String(!F.stopp)) lo.ariaDisabled = String(!F.stopp);
        const tief = F.stopp ? 1 : druck;
        pilz.position.z = pilz.userData.ort.z - 6.2e-3 * tief;
        pfeile.position.z = pfeile.userData.ort.z - 6.2e-3 * tief;
        pilz.rotation.z = pfeile.rotation.z = -dreh * 52 * rad;

        // ---------- Befehl unterwegs; ist er da, läuft ein Ring vom Sockel nach außen ----------
        an = nach(an, P.b && P.art !== 'fertig' && !(P.art === 'nein' && P.ende > 1.4) ? 1 : 0, 10, dt);
        kugel.bild(P, weg, an * da, dt, t, A.hell);
        welle += dt;
        ring.visible = welle < 1.1;
        if (ring.visible) {
          ring.setze(kreis(misch(0.08, 0.34, sanft(klemm(welle / 1.1))), 0.004, 72));
          ring.U.uK.value = da * (1 - welle / 1.1);
        }

        // ---------- geplante Haltung im Tisch ----------
        gk = nach(gk, gsoll * da, 8, dt);
        G.visible = treff.visible = gk > 0.02;
        if (G.visible) {
          G.stoff.uniforms.uK.value = gk * 1.15;
          G.stelle(gq = A.ik(h.copy(IM_TISCH), gq || F.q, 0.3));
          treff.setze(kreis(0.045 + 0.012 * Math.sin(t * 5), 0.003, 72, 0, Math.PI * 2, w.set(IM_TISCH.x, IM_TISCH.y, 0)));
          treff.U.uK.value = gk;
        }

        // ---------- Tafeln: wachsen nacheinander aus dem Tisch, die ablehnende tritt vor ----------
        const ab = P.tor.findIndex((x) => x.nein);
        tafeln.forEach((G, i) => {
          const x = P.tor[i], auf = sanft(anteil(e, 0.25 + i * 0.05, 0.62 + i * 0.05)), U = G.U;
          G.vor = nach(G.vor, x.nein, 7, dt);
          G.an = nach(G.an, x.war && ab < 0 ? 1 : 0, 9, dt);
          G.matt = nach(G.matt, ab >= 0 && ab !== i ? 0.82 : 1, 7, dt);
          G.m.position.set(G.ort[0] + Math.sin(G.dreh) * 0.12 * G.vor, G.ort[1] - Math.cos(G.dreh) * 0.12 * G.vor, 0.012 + WAND.h / 2 * auf);
          G.m.scale.y = Math.max(0.001, auf);
          G.m.visible = G.boden.visible = auf > 0.01;
          G.bau.uBau.value = auf;
          U.uRot.value = G.vor;
          U.uAn.value = G.an;
          U.uScan.value = x.k > 0.05 && !x.war && !x.nein ? klemm((P.s - i - 0.2) / 0.9) : -1;
          U.uMatt.value = G.matt * da;
        });
      }
    };
  }
};
