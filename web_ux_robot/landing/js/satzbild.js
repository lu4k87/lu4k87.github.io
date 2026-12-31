// Laptop im Kapitel VLA-M: Oberfläche mit dem Fenster VLA-M zu jedem Satz. Die Fenster sind echte Aufnahmen, je Satz eine Bildtafel (m/ui/vla/<teil>_<ziel>.webp, links und rechts mit Strecke: gruen_links28),
// und werden über die Aufnahme der ganzen Oberfläche gelegt; geladen wird nur, was der Besucher wählt
import * as THREE from 'three';
/** Aufnahme der ganzen Oberfläche je Lage: Fenster in der Mitte (a, b) · am Rand, der Arm fährt (c) · am Rand, fertig oder abgebrochen (f, x) */
const GRUND = { a: 'a', b: 'a', c: 'c', f: 'f', x: 'f' }, PX = [1820, 1200],
  /** Fenster in der Oberfläche [x, y, b, h] in px */
  MITTE = [135, 114, 1550, 1066], RAND = [90, 104, 650, 1011], EINGABE = [1112, 935, 570, 164],
  /** Platz in der Bildtafel [x, y]: oben die fünf Fenster am Rand, darunter das wartende und die Eingabezeile */
  TAFEL = { c1: [0, 0], c2: [650, 0], c3: [1300, 0], f: [1950, 0], x: [2600, 0], b: [0, 1011], a: [1550, 1011] }, ECKE = 14;
export class Satzbild {
  static schirm = {
    bilder: { a: 'vla_1a', c: 'vla_1c', f: 'vla_1f' },
    blicke: Object.fromEntries(['rand0', 'rand1'].map((n) => [n, [91, 99, 1020, 776]])),
    kamera: 'ui'
  };
  constructor(A, s) {
    Object.assign(this, { s, i: 0, nr: 0, tafeln: new Map(), url: A.basis + (A.handy ? 'ui/klein/vla/' : 'ui/vla/'), f: s.bilder.a.image.width / PX[0] });
    this.B = Object.fromEntries(['mitte', 'rand'].flatMap((n) => [0, 1].map((i) => {
      const c = Object.assign(document.createElement('canvas'), { width: PX[0] * this.f, height: PX[1] * this.f }), t = new THREE.CanvasTexture(c);
      Object.assign(t, { colorSpace: THREE.SRGBColorSpace, anisotropy: 16, premultiplyAlpha: true, minFilter: THREE.LinearMipmapLinearFilter });
      s.bilder[n + i] = t;
      return [n + i, { t, x: c.getContext('2d', { willReadFrequently: true }) }];
    })));
  }
  tafel(name) {
    if (!this.tafeln.has(name)) {
      const b = new Image();
      b.src = this.url + name + '.webp';
      this.tafeln.set(name, b.decode().then(() => b, () => {
        this.tafeln.delete(name); // Netzaussetzer: beim nächsten Bild noch einmal versuchen
        return null;
      }));
    }
    return this.tafeln.get(name);
  }
  /** ph a getippt · b Plan wartet · c1 bis c3 Schritt läuft · f fertig · x abgebrochen */
  async zeige(teil, ziel, ph, hart) {
    const nr = ++this.nr, tafel = await this.tafel(`${teil}_${ziel}`);
    if (nr !== this.nr || !tafel) return;
    const { s, f } = this, rand = !'ab'.includes(ph), n = (rand ? 'rand' : 'mitte') + (this.i ^= 1), { t, x } = this.B[n], [u, v, b, h] = ph === 'a' ? EINGABE : rand ? RAND : MITTE, [p, q] = TAFEL[ph];
    x.setTransform(f, 0, 0, f, 0, 0);
    x.clearRect(0, 0, ...PX);
    x.drawImage(s.bilder[GRUND[ph[0]]].image, 0, 0, ...PX);
    x.save();
    x.beginPath();
    x.roundRect(u, v, b, h, ph === 'a' ? 0 : ECKE);
    x.clip();
    x.drawImage(tafel, p * f, q * f, b * f, h * f, u, v, b, h);
    x.restore();
    t.needsUpdate = true;
    s.setze(n, hart);
  }
}
