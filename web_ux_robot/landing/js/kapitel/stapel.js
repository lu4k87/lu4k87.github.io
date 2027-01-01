// Software-Stack: Die Bausteine schweben als Sternbild um den Arm. Einer ist gewählt, feine Linien zeigen, womit er direkt arbeitet; von dort geht es zum nächsten.
// Die Bausteine und ihre Nachbarn stehen im HTML (tools/landing/stack.py), das Bild baut sternbild.js.
import { farbe, uni } from '../buehne.js';
import { Faden } from '../faden.js';
import { RUHIG, T as TX, misch, sanft, sprachlich, stufe } from '../hilfe.js';
import { V } from './helfer.js';
import { sternbild } from './sternbild.js';

const KAMERA = [{ c: [1.80, -2.00, 1.00], t: [0, 0, 0.40], f: 34, b: 0.001, hub: 0.05 }, { c: [1.96, -1.84, 0.94], t: [0, 0, 0.40], f: 33.5, b: 0.001 }];
export const stapel = {
  ohneKlein: true, quer: 1.24, ring: -0.6, dreh: 'rund', dauer: 60,
  kamera: KAMERA,
  async bau(A, k) {
    const F = A.F, feld = k.el.querySelector('.sb-feld'), chips = k.el.querySelector('.sb-nachbarn'), pfad = k.el.querySelector('.sb-pfad'), zaehl = k.el.querySelector('.sb-zahl'), fort = k.el.querySelector('.fort'), N = [];
    for (const p of feld.dataset.nachbarn.split(' ')) { const [a, b] = p.split('-').map(Number); (N[a] ||= []).push(b); (N[b] ||= []).push(a); }
    for (const l of N) l.sort((a, b) => a - b);
    const O = await sternbild(A, k, N, (n) => geh(n)), arme = Array.from({ length: Math.max(...N.map((l) => l.length)) }, () => new Faden(2, { farbe: farbe('akzent'), breite: 1.5, schweif: 0.06, grundk: 0.7 }));
    for (const f of arme) { f.visible = false; O.P.add(f); }
    const kopf = new V(), s = A.schilder.neu({ kap: k, text: ['&nbsp;'], still: true, art: 'stark', seite: 'o', ort: () => O.oben(i, kopf), da: () => stufe(k.e, 0.8, 1) });
    s.t.removeAttribute('data-en');
    const FOLGE = [0, 34, 33, 31, 37, 10, 16, 18, 22, 26, 25];
    let i = 0, weg = [0], gesehen = new Set([0]), warte = 3.2, hand = false, da = 0, lauf = 0;
    const text = (e, wort) => e.querySelector('.name').dataset[wort] || e.querySelector('.name').innerHTML, chip = (n) => {
      const e = O.T[n].e;
      return `<li><button type="button" class="taste" data-tu="stein" data-n="${n}" title="">${e.querySelector('.z').outerHTML}<span data-en="${text(e, 'en').replace(/"/g, '&quot;')}">${text(e, 'de')}</span></button></li>`;
    };
    const zeige = () => {
      const t = O.T[i], e = t.e, ver = e.querySelector('.ver'), R = O.rollen[t.r];
      feld.querySelector('.sb-zeichen').innerHTML = e.querySelector('.z').outerHTML;
      const setz = (q, de, en) => { const x = feld.querySelector(q); x.innerHTML = de; x.dataset.en = en; delete x.dataset.de; sprachlich(x); };
      setz('.sb-name', text(e, 'de'), text(e, 'en'));
      setz('.sb-gruppe', `${R[0]}${ver ? ' · ' + (ver.dataset.de || ver.innerHTML) : ''}`, `${R[1]}${ver ? ' · ' + (ver.dataset.en || ver.innerHTML) : ''}`);
      setz('.sb-satz', `${text(e, 'de')} ${e.dataset.wofuer}`, `${text(e, 'en')} ${e.dataset.wofuerEn}`);
      // höchstens neun Tasten, zweispaltig acht: ROS 2 und Python kennen fast alle, die übrigen leuchten im Sternbild. So bleibt der Text immer gleich hoch
      const platz = getComputedStyle(chips).gridTemplateColumns.split(' ').length === 2 ? 8 : 9, mehr = N[i].length > platz ? N[i].length - platz + 1 : 0;
      chips.innerHTML = N[i].slice(0, mehr ? platz - 1 : platz).map(chip).join('') + (mehr ? `<li class="sb-mehr" data-en="and ${mehr} more">und ${mehr} weitere</li>` : '');
      for (const x of chips.querySelectorAll('[data-en]')) sprachlich(x);
      pfad.innerHTML = weg.slice(-6).map((n, j, L) => `<li><button type="button" data-tu="stein" data-n="${n}" ${j === L.length - 1 ? 'aria-current="true"' : ''}><span>${text(O.T[n].e, 'de')}</span></button></li>`).join('');
      while (pfad.clientWidth && pfad.scrollWidth > pfad.clientWidth + 1 && pfad.children.length > 1) pfad.firstChild.remove(); // eine Zeile: Der Anfang des Wegs entfällt zuerst
      zaehl.textContent = TX(`${gesehen.size} von ${O.T.length} Bausteinen gesehen`, `${gesehen.size} of ${O.T.length} building blocks seen`);
      fort.style.setProperty('--n', gesehen.size);
      s.t.textContent = t.name;
      O.waehle(i);
      arme.forEach((f, j) => { const n = N[i][j]; f.da = n != null; if (f.da) f.setze([O.platz(i), O.platz(n)]); });
      da = 0;
      A.schmutz = true;
    };
    const geh = (n, selbst) => {
      if (n === i) return;
      hand = !selbst;
      i = n;
      weg.push(n);
      gesehen.add(n);
      warte = selbst ? 3.4 : 12;
      zeige();
    };
    const ziel = new V(), mitte = new V(...KAMERA[1].t);
    return {
      fuehrt: true, gruppe: O.P, teile: {}, stern: O,
      tu: { stein: (b) => geh(+b.dataset.n) },
      haelt: () => hand && !A.selbst(12),
      geschehen: (aus) => O.ort(i, aus).lerp(mitte, 0.88), // Idle-Kamera: geht ein Stück mit der gewählten Taste; mehr schöbe das Sternbild unter den Text
      an() { warte = 3.4; zeige(); },
      aus() { for (const f of arme) f.visible = false; O.aus(); },
      bild({ e, dt, aktiv, t }) {
        const d = dt || 0.016;
        O.bild(d, e);
        da = Math.min(1, da + d * 1.7);
        arme.forEach((f) => { f.visible = f.da && e > 0.9; f.U.uBis.value = f.laenge * sanft(da); f.U.uK.value = misch(0.22, 0.5, uni.uHell.value); f.U.uKopf.value = RUHIG ? -1 : ((t * 0.55) % 1.3) * f.laenge; });
        if (!aktiv) return;
        O.ort(i, ziel).setZ(0); // der Arm zeigt zum gewählten Baustein
        F.folge(ziel.setLength(0.30).setZ(0.43), 0);
        if (RUHIG || A.pause) return;
        warte -= d;
        if (warte < 0 && A.selbst(6)) {
          // Vorführung: vom Browser bis zum Arm, danach von vorn; steht der Besucher woanders, geht es zum nächsten Nachbarn auf diesem Weg
          lauf = (FOLGE.indexOf(i) + 1) % FOLGE.length;
          if (!lauf) { weg = []; }
          geh(FOLGE[lauf], true);
        }
      }
    };
  }
};
