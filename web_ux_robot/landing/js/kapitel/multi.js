// Multimodal: Zwei Komponenten arbeiten an derselben Aufgabe. Links verbindet eine Sehne das Paar auf dem Ring, auf der Bühne leuchten seine beiden Geräte und Leitungen
import { V } from './helfer.js';
import { uebersicht } from './grund.js';
import { DECKUNG, leitungen } from './leitungen.js';
/** Wechsel zum nächsten Paar · so lange bleibt ein selbst gewähltes Paar stehen (s) */
const WECHSEL = 4.6, BLEIBT = 14;
export const multi = {
  ...uebersicht,
  leitung: true,
  dauer: 20,
  async bau(A, k) {
    /* dieselben elf Schilder und Klicks wie in der Übersicht */
    const f = await uebersicht.bau(A, k, [...document.querySelectorAll('#uebersicht .wahl a')]), L = leitungen(A), v = new V(),
      schilder = A.schilder.liste.filter((s) => s.kap === k && s.t.querySelector('.nr')).map((s) => s.el), // ohne „UX Robot Software“
      tasten = [...k.el.querySelectorAll('[data-paar][data-tu]')], paare = tasten.map((b) => b.dataset.paar.split(',').map(Number)),
      je = (s) => [...k.el.querySelectorAll(s)].map((x) => [x, Number(x.dataset.paar ?? x.dataset.platz)]), sehnen = je('.paarrad [data-paar]'), plaetze = je('.paarrad [data-platz]');
    let an = -1, uhr = 0;
    L.schild(k);
    const nimm = (i, bleibt = WECHSEL) => {
      an = i;
      uhr = bleibt;
      tasten.forEach((b, j) => b.setAttribute('aria-pressed', String(j === i)));
      for (const [x, n] of sehnen) x.classList.toggle('an', n === i);
      for (const [x, n] of plaetze) x.classList.toggle('an', paare[i].includes(n));
    };
    nimm(0);
    return {
      ...f,
      tu: Object.fromEntries(tasten.map((b, i) => [b.dataset.tu, () => nimm(i, BLEIBT)])),
      aus(n) {
        f.aus();
        if (!n?.leitung) L.weg();
      },
      bild(x) {
        f.bild({ ...x, aktiv: false });
        if (!x.aktiv) return;
        if ((uhr -= x.dt) < 0) nimm((an + 1) % paare.length);
        A.B.plaetze.forEach((p, j) => {
          const da = paare[an].includes(j);
          p.userData.l.material.uniforms.uK.value = da ? 1.2 : 0.1;
          schilder[j].classList.toggle('stark', da); // nach f.bild: Die Übersicht hebt nur das Schild unter dem Zeiger hervor
        });
        L.bild(x.dt, x.e > 0.3 ? 1 : 0, paare[an], DECKUNG.paar);
        A.F.folge(v.set(0.27 + 0.06 * Math.sin(x.t * 0.7), 0.14 * Math.sin(x.t * 0.5), 0.19 + 0.05 * Math.sin(x.t * 0.9)), 0);
      }
    };
  }
};
