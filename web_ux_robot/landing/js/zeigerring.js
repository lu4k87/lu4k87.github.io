// Ring um den Mauszeiger: sagt an Teilen, was der Klick bewirkt, auf der freien Bühne nur ein Punkt (User 2026-12-27), und rastet an Bedienpunkten ein; an Tasten wird er zum Greifer, dessen Backen sich schließen
import { T, RUHIG } from './hilfe.js';
const TASTEN = ['.griff.da', '.taste', '.blatt', '.rundgang', '.leiste a', '.marke', 'main a', 'main button'].map((s) => s + ':not(:disabled)').join(),
  FREI = '.text, .kopf, .leiste, .werte, .zoomleiste', // hier geht auf der Bühne nichts: nur ein kleiner Punkt
  BILD = {
    klick: 'M9 11.5V5.2a1.7 1.7 0 0 1 3.4 0V10m0 0V8.8a1.6 1.6 0 0 1 3.2 0V11m0-.6a1.6 1.6 0 0 1 3.2 0v3.9c0 3.7-2.3 6.2-5.8 6.2-2.6 0-4-1-5.3-3l-2.5-4a1.6 1.6 0 0 1 2.6-1.8L9 13',
    zieh: 'M12 3v18M3 12h18M12 3l-2.5 2.5M12 3l2.5 2.5M12 21l-2.5-2.5M12 21l2.5-2.5M3 12l2.5-2.5M3 12l2.5 2.5M21 12l-2.5-2.5M21 12l-2.5 2.5'
  };
/** liefert die Funktion je Bild; bei reduzierter Bewegung gibt es keinen Ring */
export function zeigerring(A) {
  if (RUHIG) return () => {};
  const W = document.documentElement, m = A.maus, e = document.createElement('div'), Z = { x: 0, y: 0, b: 46, h: 46, r: 23 };
  e.className = 'zeigerring';
  e.setAttribute('aria-hidden', 'true');
  e.innerHTML = `<i></i><svg viewBox="0 0 24 24">${Object.entries(BILD).map(([n, d]) => `<path class="${n}" d="${d}"/>`).join('')}</svg><b></b>`;
  document.body.append(e);
  const wort = e.lastElementChild;
  let drin = false, breite = 0, hoch = 32, alt = null, offen = 0;
  addEventListener('pointermove', (x) => { drin = x.pointerType !== 'touch'; }, { passive: true });
  W.addEventListener('pointerleave', () => { drin = false; });
  addEventListener('pointerdown', () => e.classList.add('unten'), { passive: true });
  for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, () => e.classList.remove('unten'), { passive: true });
  /** was unter dem Zeiger liegt: [Art, Wort, Durchmesser] oder die Taste selbst */
  const lies = () => {
    const x = document.elementFromPoint(m.ex, m.ey), k = A.regie.kap[A.akt];
    if (W.classList.contains('dreht')) return ['', '', 14];
    if (x?.closest('.g-fenster')) return ['klick', T('Klick: öffnen', 'Click: open'), 74]; // Fenster der Gesamtübersicht: zu groß zum Fassen
    if (x?.closest('.grossglas')) return ['', '', 14]; // kleiner Ring, sonst verdeckt der Rahmen das Glas
    const taste = x?.closest(TASTEN);
    if (taste) return taste;
    if (!x || x.closest(FREI)) return ['', '', 14];
    const klick = W.classList.contains('zeigt') && (W.classList.contains('nah') ? T('Klick: zurück', 'Click: back') : k.o?.wort ? k.o.wort() : T('Klick: öffnen', 'Click: open'));
    return klick ? ['klick', klick, 74] : ['', '', 14];
  };
  return (dt) => {
    e.classList.toggle('da', drin && !W.classList.contains('ruht'));
    A.wort = null;
    if (!drin) {
      alt = null;
      return;
    }
    const was = lies(), taste = was instanceof Element ? was : null, greift = !!taste && !taste.matches('.griff');
    /* Backen: am neuen Knopf 16 px offen, schließen weich, fassen beim Klick 4 px nach innen */
    if (taste !== alt) offen = 16;
    alt = taste;
    offen += ((e.classList.contains('unten') ? -4 : 0) - offen) * (1 - Math.exp(-dt * 13));
    e.style.setProperty('--offen', offen.toFixed(1) + 'px');
    e.classList.toggle('greift', greift);
    let [art, text, d] = taste ? ['klick', '', 0] : was, ziel = { x: m.ex, y: m.ey, b: d, h: d, r: d / 2 };
    if (taste) {
      const r = (taste.closest('.kreuz') ? taste.querySelector('.ico') : taste).getBoundingClientRect(), griff = taste.matches('.griff'); // Fahrfeld: Sein Rechteck ragt über die Form hinaus
      ziel = { x: r.x + r.width / 2, y: r.y + r.height / 2, b: r.width + 12, h: r.height + 12, r: griff && !taste.matches('.feld, .lupe') ? r.width / 2 + 6 : 9 };
      if (griff) [art, text] = [taste.matches('.station, .naechste, .greif') ? 'klick' : 'zieh', taste.matches('.naechste, .stumm') ? '' : taste.getAttribute('aria-label')]; // naechste trägt ihr Schild schon, stumm: Das Wort stünde vor dem, was der Griff zeigt
    }
    const s = 1 - Math.exp(-dt * (taste ? 20 : 26));
    for (const n in Z) Z[n] += (ziel[n] - Z[n]) * s;
    e.style.transform = `translate(${Z.x.toFixed(1)}px,${Z.y.toFixed(1)}px)`;
    for (const n of ['b', 'h', 'r']) e.style.setProperty('--' + n, Z[n].toFixed(1) + 'px');
    if (e.dataset.art !== art) e.dataset.art = art;
    e.classList.toggle('haftet', !!taste);
    if (wort.textContent !== text) {
      wort.textContent = text;
      breite = wort.offsetWidth;
      hoch = Math.max(30, wort.offsetHeight);
    }
    const links = Z.x + Z.b / 2 + 30 + breite > innerWidth;
    e.classList.toggle('links', links);
    if (text && art) {
      const x = Z.x + (taste ? Z.b / 2 - 18 : 18), y = Z.y + (taste ? Z.h / 2 - 18 : 18), l = taste ? Z.x - Z.b / 2 - 8 : Z.x - 28;
      A.wort = links ? [l - breite, y - 2, x + 30, y + hoch + 3] : [x, y - 2, x + 36 + breite, y + hoch + 3];
    }
  };
}
