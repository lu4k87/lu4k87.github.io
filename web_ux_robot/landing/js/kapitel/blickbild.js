// Live-Fenster „Blick durch die Tobii-Brille“: Bild der Szenenkamera mit erkannten Teilen, Blickpunkt, Wartezeit und Rückfrage wie in gaze_grasp_routine,
// darunter der Ablauf in vier Schritten; in der Auswertung steht unter jedem Schritt seine gemessene Dauer
import { MathUtils } from 'three';
import { fenster } from '../fenster.js';
import { istEn, klemm, T } from '../hilfe.js';
import { NAMEN, V } from './helfer.js';
import { ANSEHEN, FERTIG, FRAGT, GREIFT, HAELT, RUHT, sekunden } from './mensch.js';
import { MASSE } from './sicher.js';

const SCHRITTE = [['Ansehen', 'Look'], [`${RUHT} Sekunden halten`, `Hold for ${RUHT} seconds`], ['Roboter fragt', 'Robot asks'], ['Ja: Arm greift', 'Yes: arm grasps']];
/** So lange wartet das Programm auf die Antwort (s, confirm_timeout) · Mitte der drei Teile, dorthin schaut die Kamera der Brille */
const ANTWORT = 10, MITTE = new V(0.262, 0, 0.03), WINKEL = 28; // Bildwinkel (Grad) zwischen Kasten oben und Schrittleiste unten
const STAND = {
  [ANSEHEN]: () => T('Blick wandert, nichts passiert', 'Gaze wanders, nothing happens'),
  [HAELT]: (n) => T('Blick ruht auf: ', 'Gaze rests on: ') + n,
  [FRAGT]: (n) => T(`${n} greifen?`, `Grasp ${n}?`),
  [GREIFT]: (n, ja) => (ja ? T('Bestätigt: ', 'Confirmed: ') : T('Arm greift: ', 'Arm grasps: ')) + n,
  [FERTIG]: (n) => T('Gegriffen: ', 'Grasped: ') + n
};

/** blick: Stand der Blickauswahl (mensch.js) · gemessen(): Dauer je Schritt zeigen */
export function brillenfenster(A, k, { blick, brille }, gemessen) {
  const ui = document.createElement('div'), w = new V(), q = new V(), a = new V(), ziel = MITTE.clone(), teile = {};
  ui.className = 'fenster-ui brillenbild';
  ui.innerHTML = Object.entries(NAMEN).map(([, [de, en]]) => `<span class="teil"><em data-en="${en}">${de}</em></span>`).join('') +
    `<span class="blickpunkt"><svg viewBox="-28 -28 56 56"><circle r="25"/><circle class="fort" r="25" pathLength="100"/></svg></span>
    <div class="stand"><p><span></span><span class="antwort"><b data-en="Yes">Ja</b><b data-en="No">Nein</b></span><output></output></p><div class="balken"><i></i></div></div>
    <ol class="schritte">${SCHRITTE.map(([de, en], i) => `<li><b>${i + 1}</b><span data-en="${en}">${de}</span><i></i></li>`).join('')}</ol>`;
  Object.keys(NAMEN).forEach((n, i) => { teile[n] = ui.children[i]; });
  const [punkt, fort, stand, balken, ...rest] = ['.blickpunkt', '.fort', '.stand', '.balken i'].map((s) => ui.querySelector(s)).concat([...ui.querySelectorAll('.stand p > :not(.antwort)')]),
    [satz, rechts] = rest, schritte = [...ui.querySelectorAll('.schritte li')];
  let alt = '', mass = '', R = 0, oben = 0, unten = 0;
  /** Texte und Schritte nur schreiben, wenn sich etwas ändert */
  const schreibe = () => {
    const { phase, teil, ruht, gefragt, zeiten } = blick, jetzt = A.zeit - blick.seit, mess = gemessen(),
      uhr = schritte.map((_, i) => (mess && i <= phase ? sekunden(i < phase ? zeiten[i] || 0 : jetzt) : '')),
      neben = phase === HAELT ? `${sekunden(ruht)} ${T('von', 'of')} ${RUHT} s` : phase === FRAGT ? T('noch ', '') + Math.max(1, Math.ceil(ANTWORT - jetzt)) + T(' s', ' s left') : '',
      neu = [phase, teil, gefragt, neben, uhr, istEn()].join('|');
    if (neu === alt) return;
    alt = neu;
    ui.dataset.phase = phase;
    ui.classList.toggle('ja', phase === GREIFT && gefragt);
    satz.innerHTML = STAND[phase](teil ? `<b>${T(...NAMEN[teil])}</b>` : '', gefragt);
    rechts.textContent = neben;
    schritte.forEach((s, i) => {
      s.classList.toggle('war', i < phase);
      s.classList.toggle('jetzt', i === phase);
      s.lastElementChild.textContent = uhr[i];
    });
  };
  /** Kasten und Schrittleiste verdecken Teile des Bildes: Die Kamera zielt auf den freien Streifen dazwischen */
  const frei = (K, b, h) => {
    const neu = [b, h, gemessen()].join();
    if (neu !== mass) {
      mass = neu;
      R = klemm(b * 0.055, 24, 60);
      ui.style.setProperty('--ring', R.toFixed(1) + 'px');
      oben = stand.offsetTop + stand.offsetHeight;
      unten = schritte[0].parentElement.offsetHeight;
    }
    const f = Math.max(0.4, 1 - (oben + unten) / h);
    K.fov = 2 * MathUtils.RAD2DEG * Math.atan(Math.tan(WINKEL / 2 * MathUtils.DEG2RAD) / f);
    K.setViewOffset(b, h, 0, (unten - oben) / 2, b, h);
  };
  /** Rahmen, Namen und Blickpunkt an ihre Stelle im Kamerabild setzen */
  const setze = (K, b, h) => {
    const px = (p) => (w.copy(p).project(K), [(w.x + 1) / 2 * b, (1 - w.y) / 2 * h]);
    const [x, y] = px(blick.ort);
    for (const n in teile) {
      const t = A.teile[n], m = t.m.position, [tx, ty] = MASSE[n], c = Math.cos(t.w), s = Math.sin(t.w), an = n === blick.teil;
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const i of [-tx / 2, tx / 2]) for (const j of [-ty / 2, ty / 2]) for (const z of [0, t.h]) {
        const [u, v] = px(q.set(m.x + i * c - j * s, m.y + i * s + j * c, m.z + z));
        x0 = Math.min(x0, u);
        x1 = Math.max(x1, u);
        y0 = Math.min(y0, v);
        y1 = Math.max(y1, v);
      }
      const S = teile[n].style;
      S.transform = `translate(${x0.toFixed(1)}px,${y0.toFixed(1)}px)`;
      S.width = (x1 - x0).toFixed(1) + 'px';
      S.height = (y1 - y0).toFixed(1) + 'px';
      S.opacity = t.da > 0.8 ? 1 : 0;
      teile[n].classList.toggle('an', an);
      /* Der Name steht links neben dem Teil (darüber träfe er den nächsten Namen) und lässt dem Zählring Platz */
      teile[n].firstElementChild.style.marginRight = (an && blick.phase < GREIFT ? Math.max(0, R - x + x0) : 0).toFixed(1) + 'px';
    }
    punkt.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    const f = blick.phase === ANSEHEN ? 0 : blick.phase === HAELT ? klemm(blick.ruht / RUHT) : 1;
    fort.style.strokeDasharray = `${(f * 100).toFixed(1)} 100`;
    balken.style.width = (f * 100).toFixed(1) + '%';
  };
  const f = fenster(A).neu({
    kap: k,
    ui,
    titel: ['Blick durch die Tobii-Brille', 'View through the Tobii glasses'],
    name: ['Live-Bild der Kamera in der Brille: drei erkannte Teile, der Blickpunkt und die zwei Sekunden bis zur Rückfrage', 'Live image of the camera in the glasses: three detected parts, the gaze point and the two seconds before the question'],
    form: 1.42,
    inhalt: 1.34,
    links: 0.045,
    passt: (F, quer) => quer && F.w > 860,
    kamera: (K, dt) => {
      brille.glas(-1, a);
      brille.glas(1, K.position).add(a).multiplyScalar(0.5);
      ziel.lerp(a.copy(MITTE).lerp(blick.ort, 0.14), 1 - Math.exp(-dt * 5)); // der Kopf folgt dem Blick nur wenig
      K.lookAt(ziel);
      K.updateMatrixWorld();
      schreibe();
      frei(K, f.px.w, f.px.h);
      setze(K, f.px.w, f.px.h);
    }
  });
  return f;
}
