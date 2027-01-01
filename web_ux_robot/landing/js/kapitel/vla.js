// Steuerungskomponente 9: VLA-M (User 2026-12-28, Vorschau Satz:C; „Wie weit?“ und zwei Karten: User 2026-12-31, Vorschau Pult:B, Weite:B). Der Besucher setzt seinen Satz aus Bausteinen zusammen, liest den Plan und gibt ihn frei; ohne sein Ja fährt sein Auftrag nie
import * as THREE from 'three';
import { Auftritt } from '../auftritt.js';
import { Ablauf } from '../ablauf.js';
import { Faden, kreis } from '../faden.js';
import { rund, walze } from '../teile.js';
import { farbe } from '../buehne.js';
import { HEIM } from '../fuehrung.js';
import { T, beiSprache, nach, rad, stufe } from '../hilfe.js';
import { Satzbild } from '../satzbild.js';
import { geistStoff } from './grund.js';
import { V } from './helfer.js';
import { bogen, laptop } from './steuer4.js';

const START = { blau: [0.300, -0.140, 0], rot: [0.330, 0.060, 0], gruen: [0.230, 0.150, 0] }, SEITE = { rechts: -1, links: 1 },
  /** Ablage links oder rechts: so weit vor dem Roboter (m) und wählbarer Abstand zur Seite (cm), beides in Reichweite des Arms */
  VORN = 0.135, WEIT = '28',
  /** Höhe und halbe Weite der Teile (m) */
  HOEHE = { blau: 0.04, rot: 0.04, gruen: 0.05 }, WEITE = { blau: 0.042, rot: 0.056, gruen: 0.038 },
  WER = { blau: ['den blauen Würfel', 'the blue cube'], rot: ['das rote Rechteck', 'the red rectangle'], gruen: ['den grünen Zylinder', 'the green cylinder'] },
  HIN = { rechts: ['rechts vom Roboter', 'to the right of the robot'], links: ['links vom Roboter', 'to the left of the robot'] },
  /** Auftrag der Vorführung: [Teil, Ziel] */
  VOR = ['blau', 'rot'],
  /** Pause des Besuchers (s), nach der sein Auftrag verfällt und die Vorführung von vorn beginnt */
  VERFALL = 45;
const teilHtml = (n) => `<i data-n="${n}" aria-hidden="true"></i><b>${T(...WER[n])}</b>`;

export const vla = {
  schmal: 1.14,
  kamera: [
    { c: [1.42, -0.56, 0.40], t: [0.752, -0.515, 0.115], f: 26, b: 0.006, fo: 0.72 },
    /* so weit zurück, dass alle nummerierten Punkte des Plans neben dem Laptop im Bild sind */
    { c: [1.70, -0.48, 0.55], t: [0.50, -0.33, 0.195], f: 37, b: 0.003, fo: 1.35 },
    { c: [1.74, -0.41, 0.57], t: [0.48, -0.32, 0.195], f: 36, b: 0.003, fo: 1.35 }
  ],
  ring: 7,
  async bau(A, k) {
    const P = new Auftritt(A, 7), F = A.F, B = new Ablauf(A, { frei: true, hoch: 0.17 }), ai = farbe('twin'), h = new V();
    const L = await laptop(A, P, Satzbild.schirm), s = L.s, fenster = new Satzbild(A, s);
    P.innen.rotation.z = 96 * rad;
    P.spanne();
    const zu = (x) => {
      x.visible = false;
      A.B.S.add(x);
      return x;
    }, faden = (n, o) => zu(new Faden(n, { farbe: ai, ...o }));
    const geister = Object.fromEntries([['blau', rund(0.04, 0.04, 0.04)], ['rot', rund(0.04, 0.08, 0.04)], ['gruen', walze(0.0225, 0.05)]].map(([n, g]) => {
      const m = zu(new THREE.Mesh(g, geistStoff(ai)));
      m.renderOrder = 5;
      return [n, m];
    }));
    const weg = faden(40, { breite: 2.6, strich: 0.013 }), ring = faden(64, { breite: 2 }), platz = faden(64, { breite: 1.8, strich: 0.012 });
    /* ph: a getippt · b Plan wartet auf das Ja · c läuft (schritt 1 bis 3) · f fertig · x abgebrochen; eigen = Auftrag des Besuchers */
    let teil, ziel, weit = WEIT, ort, plan, ph = 'a', pt = 0, lauf = 0, schritt = 0, da = 0, eigen = false;
    const nr = [0, 1, 2].map((i) => A.schilder.neu({
      kap: k,
      text: [String(i + 1)],
      art: 'zahl',
      still: true,
      ort: () => h.set(...plan[i]),
      da: () => da,
      matt: () => (ph !== 'c' || schritt === i + 1 ? 1 : 0.5)
    }));
    const kn = Object.fromEntries(['ausfuehren', 'abbruch'].map((n) => [n, k.el.querySelector(`[data-tu="${n}"]`)])), satz = k.el.querySelector('.fertig'), reihe = k.el.querySelector('.satzbau .weit'),
      wahl = [...k.el.querySelectorAll('.satzbau button')];
    const zeige = () => {
      const seite = !!HIN[ziel];
      reihe.classList.toggle('ohne', !seite); // beim Stapeln gibt es keine Strecke zu wählen
      for (const b of wahl) {
        const hin = b.dataset.tu === 'v_hin';
        b.setAttribute('aria-pressed', String(b.dataset.n === (hin ? ziel : b.dataset.tu === 'v_weit' ? seite && weit : teil)));
        b.hidden = hin && b.dataset.n === teil; // auf sich selbst kann kein Teil
      }
      satz.innerHTML = `${T('„Lege', '“Put')} ${teilHtml(teil)} ${seite ? `<b>${weit}&nbsp;cm ${T(...HIN[ziel])}</b>` : `${T('auf', 'onto')} ${teilHtml(ziel)}`}${T('“', '”')}${seite ? `<small>${T('aus seiner Sicht', 'from its point of view')}</small>` : ''}`; // im Bild schaut der Roboter zum Besucher: sein Rechts liegt dort links
    };
    beiSprache(() => teil && zeige());
    const setzePh = (p, hart) => {
      ph = p;
      pt = 0;
      fenster.zeige(teil, HIN[ziel] ? ziel + weit : ziel, p + (p === 'c' ? schritt : ''), hart);
      kn.ausfuehren.setAttribute('aria-disabled', String(p !== 'b'));
      kn.abbruch.setAttribute('aria-disabled', String(p !== 'b' && p !== 'c'));
      kn.abbruch.classList.toggle('faehrt', p !== 'b');
    };
    const waehle = (was, hin, hart) => {
      lauf++;
      F.abbruch();
      if (F.teil) F.loese();
      A.ordne(START);
      teil = was;
      ziel = hin;
      ort = HIN[ziel] ? [VORN, SEITE[ziel] * weit / 100, 0, 0] : [...START[ziel], HOEHE[ziel]];
      const a = START[teil], H = HOEHE[teil];
      plan = [[a[0], a[1], H + 0.015], [ort[0], ort[1], ort[3] + H + 0.02], HEIM.toArray ? HEIM.toArray() : HEIM];
      schritt = 0;
      setzePh('a', hart);
      zeige();
      weg.setze(bogen(new V(a[0], a[1], H + 0.005), new V(ort[0], ort[1], ort[3] + H + 0.005), ort[3] ? 0.075 : 0.09));
      ring.setze(kreis(WEITE[teil], 0.002, 64, 0, 6.2832, h.set(a[0], a[1], 0)));
      platz.setze(kreis(Math.max(0.031, WEITE[teil] - 0.008), 0.002, 64, 0, 6.2832, h.set(ort[0], ort[1], 0)));
    };
    const los = async (taste) => {
      if (ph !== 'b') return;
      const l = ++lauf, ok = () => l === lauf, weiter = (n) => {
        schritt = n;
        setzePh('c');
      };
      A.fluss.puls();
      weiter(1);
      if (!await B.hole(A.teile[teil]) || !ok()) return;
      weiter(2);
      if (!await B.lege([ort[0], ort[1], 0, ort[3]]) || !ok()) return;
      weiter(3);
      if (!await F.fahre([{ p: HEIM, w: 0, tempo: 0.3 }]) || !ok()) return;
      setzePh('f');
      if (taste) A.auftrag.gut(k);
    };
    const ab = () => {
      if (ph !== 'b' && ph !== 'c') return;
      lauf++;
      F.abbruch();
      setzePh('x');
    };
    const vorfuehrung = (hart) => {
      eigen = false;
      weit = WEIT;
      waehle(...VOR, hart);
    }, eigener = (was, hin) => {
      eigen = true;
      waehle(was, hin);
    };
    return {
      gruppe: P.g,
      fuehrt: true,
      vorfuehrung: () => !eigen, // Auftragskarte (js/auftrag.js)
      teile: START,
      an: () => {
        B.an();
        vorfuehrung(true);
      },
      aus: () => { lauf++; },
      tu: {
        v_was: ({ dataset: { n } }) => eigener(n, n !== ziel ? ziel : n === 'rot' ? 'blau' : 'rot'),
        v_hin: ({ dataset: { n } }) => eigener(teil, n),
        v_weit: ({ dataset: { n } }) => {
          weit = n;
          eigener(teil, ziel);
        },
        ausfuehren: los,
        abbruch: ab
      },
      bild({ e, aktiv, dt, t }) {
        P.zeige(stufe(e, 0.1, 0.7));
        if (P.g.visible) L.auf(stufe(e, 0.25, 0.85));
        s.bild(dt, P.g.visible ? stufe(e, 0.7, 1) : 0);
        if (aktiv) {
          B.schritt(dt, null);
          pt += dt;
          if (ph === 'a' && pt > 1.3) {
            setzePh('b');
            A.fluss.puls(5);
          } else if (ph === 'b' && eigen && A.selbst(VERFALL)) vorfuehrung();
          else if (ph === 'b' && !eigen && pt > 3.4 && A.selbst(6)) los();
          else if (ph === 'f' && pt > (eigen ? 9 : 3.2) && A.selbst(5)) vorfuehrung();
          else if (ph === 'x' && pt > 2.8) waehle(teil, ziel);
        }
        da = nach(da, aktiv && (ph === 'b' || ph === 'c') ? stufe(e, 0.7, 1) : 0, 7, dt);
        nr.forEach((x, i) => x.el.classList.toggle('fertig', ph === 'c' && i < schritt));
        const an = da > 0.01, offen = ph !== 'c' || schritt < 3;
        weg.visible = an;
        ring.visible = an && !(ph === 'c' && schritt > 1);
        platz.visible = an && !ort[3] && offen;
        for (const n in geister) geister[n].visible = an && offen && n === teil;
        if (!an) return;
        geister[teil].position.set(ort[0], ort[1], ort[3] && ort[3] + 0.0005);
        geister[teil].material.uniforms.uK.value = da * (0.75 + 0.25 * Math.sin(t * 3));
        weg.U.uK.value = da * (offen ? 0.95 : 0.25);
        weg.U.uZug.value = t * 0.05;
        ring.U.uK.value = da * 0.85;
        platz.U.uK.value = da * 0.8;
      }
    };
  }
};
