// Objekterkennung (User 2026-12-30, Ablauf:A + Punkt:B + Bild:B): Die Liste nennt, was YOLO findet; Zeile, roter Greifpunkt und Rahmen im Kamerabild gehören zusammen, eine Taste greift das gewählte Objekt
import { T, beiSprache } from '../hilfe.js';

/** Sicherheit je Objekt, gemessen am Farbbild dieser Szene (Arm in Ruhe): models/my_yolo_model.pt mit 3 Klassen, models/yolov8l.pt mit 80; ab 35 % wie im echten Betrieb. Das Standardmodell hält den grünen Zylinder für eine Tasse */
export const YOLO = { eigen: { blau: 0.96, gruen: 0.97, rot: 0.99 }, standard: { tasse: 0.95, gruen: 0.88 } };
export const REIHE = ['blau', 'gruen', 'rot'];
export const prozent = (x) => `${Math.round(x * 100)} %`;
const GREIFE = { blau: ['Blauen Würfel greifen', 'Grasp the blue cube'], gruen: ['Grünen Zylinder greifen', 'Grasp the green cylinder'], rot: ['Rotes Rechteck greifen', 'Grasp the red rectangle'] };

/** Stand der Aufgabe. ziel: wird gegriffen · wunsch: gerade angeklickt, gilt, sobald der Arm zurück am Start ist · zeig: Maus oder Tastatur ist darauf */
export class Stand {
  constructor() {
    this.ziel = 'blau';
    this.wunsch = this.zeig = null;
    this.gewaehlt = this.faehrt = this.fertig = false;
    this.hoerer = [];
  }
  neu() { for (const f of this.hoerer) f(); }
  setze(o) {
    if (Object.entries(o).every(([n, w]) => this[n] === w)) return;
    Object.assign(this, o);
    this.neu();
  }
}
/** Zeigen auf Zeile oder Greifpunkt hebt beide und den Rahmen im Kamerabild hervor */
const horch = (b, S, n) => {
  for (const [art, w] of [['pointerenter', n], ['pointerleave', null], ['focus', n], ['blur', null]]) b.addEventListener(art, () => S.setze({ zeig: w }));
};

/** Liste und Taste links (HTML: kapitel.py); tu: waehle(n), greife() */
export function liste(A, k, S, tu) {
  const zeilen = [...k.el.querySelectorAll('.fund[data-teil]')], los = k.el.querySelector('.greifen'), wort = los.querySelector('span');
  const tasten = zeilen.map((li) => {
    const b = document.createElement('button'), n = li.dataset.teil;
    b.type = 'button';
    b.className = 'schritt';
    b.dataset.auditIgnore = ''; /* liegt absichtlich deckungsgleich über der Zeile */
    b.addEventListener('click', () => tu.waehle(n));
    horch(b, S, n);
    li.append(b);
    return { b, li, n };
  });
  los.addEventListener('click', () => !S.faehrt && !S.fertig && tu.greife());
  const zeig = () => {
    const ziel = S.wunsch || S.ziel;
    for (const { b, li, n } of tasten) {
      b.setAttribute('aria-pressed', String(n === ziel));
      b.setAttribute('aria-label', T(`${li.querySelector('b').textContent} auswählen`, `Select ${li.querySelector('b').textContent}`));
      li.classList.toggle('ziel', n === ziel);
      li.classList.toggle('zeig', n === S.zeig);
    }
    wort.textContent = S.fertig ? T('Gegriffen', 'Grasped') : S.faehrt ? T('Der Roboter greift …', 'The robot is grasping …') : T(...GREIFE[ziel]);
    los.setAttribute('aria-disabled', String(S.faehrt || S.fertig));
    A.schmutz = true;
  };
  S.hoerer.push(zeig);
  beiSprache(zeig);
}

/** Roter Greifpunkt als Taste: Der Punkt bleibt im 3D-Bild, eine Welle läuft reihum von Objekt zu Objekt, bis der Besucher wählt */
export function greifpunkte(A, k, S, tu, ort, da) {
  REIHE.forEach((n, i) => {
    const { b } = A.griffe.neu({ kap: k, art: 'leer knopf greif', name: GREIFE[n], ort: () => ort(n), an: () => da(n), klick: () => tu.waehle(n) });
    b.style.setProperty('--i', i);
    b.insertAdjacentHTML('beforeend', '<i aria-hidden="true"></i><i aria-hidden="true"></i>');
    horch(b, S, n);
    S.hoerer.push(() => {
      b.classList.toggle('ziel', S.gewaehlt && (S.wunsch || S.ziel) === n);
      b.classList.toggle('zeig', S.zeig === n);
      b.classList.toggle('ruhig', S.gewaehlt);
    });
  });
}
