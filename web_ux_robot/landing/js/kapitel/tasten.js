// Tastatur im UX | Control Interface: feste Tasten setzen das Ziel im Digital Twin, Enter fährt die geprüfte Bahn. Eine Hand drückt sie nur, solange die Tastatur dran ist
import { V, hand, Finger, Zielkreuz } from './helfer.js';
import { geist } from './grund.js';
import { Faden } from '../faden.js';
import { farbe } from '../buehne.js';
import { klemm, misch, nach, sanft, stufe, rad, RUHIG } from '../hilfe.js';

const NAME = {
  t: ['T: Ziel verschieben', 'T: move target'],
  r: ['R: Ziel drehen', 'R: rotate target'],
  g: ['G: Ziel ein- und ausblenden', 'G: show or hide target'],
  enter: ['Enter: Bahn ausführen', 'Enter: run path'],
  entf: ['Entf: Bahn verwerfen', 'Delete: discard path'],
  esc: ['Esc: Ziel zurücksetzen', 'Esc: reset target'],
  leer: ['Leertaste: E-STOP', 'Space bar: E-STOP']
};
const ZIELE = [[0.31, -0.13, 0.17], [0.23, 0.19, 0.20], [0.33, 0.05, 0.13], [0.20, -0.21, 0.26]];
/** Vorführung ohne Besucher: diese Tasten nacheinander, dann ist wieder die Maus dran */
const FOLGE = ['t', 'enter', 'r', 'enter'];
const LINIE = 40;
/** tb = Tastatur (tastatur.js). Liefert dran (Tastatur statt Maus), zeige() startet die Vorführung, ende() gibt an die Maus zurück */
export async function tasten(A, k, P, tb) {
  const F = A.F, blau = farbe('twin'), [G, H] = await Promise.all([geist(A, blau), hand(A)]);
  A.B.dinge.add(G);
  G.stoff.uniforms.uK.value = 0; // erst ausgeblendet: Das erste Bild nach dem Laden (Zeitschritt 0) schaltet ihn sonst sichtbar, auch in Kapiteln davor und danach
  const ZK = new Zielkreuz(A), bahn = new Faden(LINIE, { farbe: blau, breite: 3, schweif: 0.09, grundk: 0.45 });
  A.B.S.add(bahn);
  const fi = new Finger(A, H, tb, { dreh: [-34 * rad, -6 * rad, 26 * rad], normal: new V(0, 0, 1), weg: 0.016 }),
    ziel = new V(0.27, 0, 0.26), start = new V(), z = new V(), h = new V(), q = new V(),
    weg = Array.from({ length: LINIE }, () => new V());
  let modus = 't', sicht = 1, achse = 0, wart = false, dreh = 0, nr = 0, faehrt = false, letzt = 't', kx = 0, dr = 0, gq = null, hk = 0, zeigt = -1, st = 0, rest = 0;
  const lauf = { dran: false };
  const zurueck = () => {
    wart = false;
    ziel.copy(F.p);
    dreh = F.w;
  };
  const tu = {
    t() {
      modus = 't';
      sicht = 1;
      if (faehrt) return;
      start.copy(F.p);
      do ziel.set(...ZIELE[nr++ % ZIELE.length]);
      while (ziel.distanceTo(start) < 0.09); /* steht der Arm schon dort, gilt das nächste Ziel */
      achse = nr % 3;
      wart = true;
    },
    r() {
      modus = 'r';
      sicht = 1;
      achse = 2;
      if (faehrt) return;
      start.copy(F.p);
      ziel.copy(F.p);
      dreh = F.w + (Math.abs(F.w) > 0.8 ? -F.w : 1.35);
      wart = true;
    },
    g() { sicht = 1 - sicht; },
    async enter() {
      if (!wart || faehrt || F.stopp) return;
      faehrt = true;
      A.fluss.puls();
      const ok = await F.fahre([{ warte: 0.25 }, { p: ziel, w: modus === 'r' ? dreh : F.zw, tempo: 0.26 }]);
      faehrt = false;
      if (ok) wart = false;
    },
    entf: zurueck,
    esc: zurueck,
    leer() {
      A.stopp(!F.stopp);
      faehrt = false;
    }
  };
  const nimm = () => {
    if (lauf.dran) return;
    lauf.dran = true;
    F.abbruch(); /* die Maus hält an, wo sie gerade ist */
    zurueck();
  };
  const drueck = (n) => {
    nimm();
    letzt = n;
    tb.taste[n].t = 0.24;
    kx = 1;
    rest = 7;
    tu[n]();
  };
  const taste = (n) => {
    A.beruehrt();
    zeigt = -1;
    drueck(n);
  };
  for (const n in NAME)
    A.griffe.neu({
      kap: k,
      name: NAME[n],
      art: 'leer',
      mass: n === 'leer' ? 60 : 44,
      doppelt: true, /* dieselben Tasten stehen als Knöpfe im Text */
      ort: () => tb.taste[n].m.getWorldPosition(h),
      an: () => P.k > 0.9,
      klick: () => taste(n)
    });
  addEventListener('keydown', (e) => {
    if (A.regie?.kap[A.regie.akt] !== k || k.te < 0.5 || e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.target.closest?.('button,a,input,dialog')) return;
    const n = { t: 't', r: 'r', g: 'g', enter: 'enter', delete: 'entf', escape: 'esc' }[e.key.toLowerCase()];
    if (!n || (n === 'esc' && A.regie.nah)) return; /* vor dem vergrößerten Bildschirm führt Esc zurück */
    e.preventDefault();
    taste(n);
  });
  const schild = A.schilder.neu({
    kap: k,
    text: ['<span></span>', '<span></span>'],
    still: true,
    seite: 'o',
    ort: () => {
      tb.taste[letzt].m.getWorldPosition(h);
      h.z += 0.03;
      return h;
    },
    da: () => kx
  });
  schild.el.lastElementChild.removeAttribute('data-en');
  let alt = '';
  return Object.assign(lauf, {
    tu: Object.fromEntries(Object.keys(NAME).map((n) => ['t_' + n, () => taste(n)])),
    zeige() {
      zeigt = 0;
      st = 0.5;
      nimm();
    },
    ende() {
      if (!lauf.dran) return;
      lauf.dran = faehrt = wart = false;
      zeigt = -1;
    },
    bild({ e, aktiv, dt, t }) {
      const da = stufe(e, 0.65, 1);
      for (const m of tb.schrift) m.opacity = stufe(e, 0.55, 0.95);
      if (aktiv && lauf.dran) {
        if (zeigt >= 0) {
          st -= dt;
          if (!A.selbst(1)) zeigt = -1;
          else if (st < 0 && !faehrt) {
            if (zeigt < FOLGE.length) {
              drueck(FOLGE[zeigt]);
              st = FOLGE[zeigt++] === 'enter' ? 1 : 1.7;
            } else lauf.ende();
          }
        } else if (!faehrt && !F.stopp && !A.pause) {
          rest -= dt;
          if (rest < 0) lauf.ende();
        }
        if (F.stopp && A.selbst(6)) A.stopp(false);
      }
      hk = nach(hk, aktiv && lauf.dran ? 1 : 0, 7, dt);
      H.zeige(hk * da);
      for (const n in tb.taste) {
        const x = tb.taste[n];
        x.t = (x.t ?? -9) - dt;
        x.k = nach(x.k, x.t > 0 ? 1 : 0, x.t > 0 ? 40 : 16, dt);
        x.m.position.z = -x.k * 0.0034;
        x.s?.color.set('#7ff5e2').multiplyScalar(1 + x.k * 1.6);
      }
      const L = tb.taste[letzt];
      kx = nach(kx, L.t > -1 && lauf.dran ? 1 : 0, 8, dt);
      z.set(L.x, L.y - 0.001, tb.oben - L.k * 0.0034);
      dr = nach(dr, L.t > 0 ? 1 : 0, 24, dt);
      if (H.visible) fi.bild(z, dr, dt || 1, RUHIG ? 0 : t);
      const tx = NAME[letzt][document.documentElement.lang === 'en' ? 1 : 0];
      if (tx !== alt) schild.el.lastElementChild.textContent = alt = tx;
      const los = wart || faehrt, w = modus === 'r' && los ? dreh : F.w, vor = lauf.dran && wart && sicht ? (faehrt ? 0.35 : 1) : 0;
      ZK.bild(h.copy(los ? ziel : F.p), w, aktiv ? sicht * da * hk : 0, modus === 'r', dt, wart && !faehrt ? achse : -1);
      const uK = G.stoff.uniforms.uK;
      uK.value = nach(uK.value, vor * da * 0.9, 9, dt);
      G.visible = uK.value > 0.01;
      const l = t * 0.55 % 1.35;
      if (G.visible) {
        const kk = faehrt ? 1 : sanft(klemm(l));
        G.stelle(gq = A.ik(q.lerpVectors(faehrt ? ziel : start, ziel, kk), gq || F.q, misch(F.w, w, kk)));
      }
      bahn.visible = vor > 0 && da > 0.1 && modus === 't';
      if (bahn.visible) {
        weg.forEach((p, i) => p.lerpVectors(start, ziel, i / (LINIE - 1)));
        bahn.setze(weg);
        bahn.U.uK.value = da * vor;
        bahn.U.uKopf.value = l * bahn.laenge;
      }
    }
  });
}
