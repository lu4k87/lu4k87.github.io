// Bildschirm des UX | Nexus Launcher zu jeder Auswahl: drei Aufnahmen der App ohne Zahlen (m/ui/nx_*.webp), Zahlen, Ring und Startliste kommen hier dazu
import * as THREE from 'three';
import { textur } from '../schirm.js';
import { klemm, rad } from '../hilfe.js';

export const GANZ = [2000, 1250];
/** Komponenten in der Reihenfolge der Karten: Name · Nodes · Sub-Launches (launcher_config.json) · x der Startnummer · Rang beim Start (Oberflächen zuletzt) · Startdauer in s (Demo) */
export const KOMPONENTEN = [
  ['Roboter', 16, 4, 849.8, 0, 14], ['Web-UIs', 7, 3, 1490.9, 13, 4], ['Monitoring', 0, 1, 874.8, 11, 2], ['UX | Compact Interface', 1, 0, 1622.2, 12, 2],
  ['Sprachbefehle', 4, 1, 910.4, 1, 6], ['VLA-M', 1, 0, 1473.4, 2, 3], ['HCI-Figur', 1, 0, 865.8, 3, 3], ['Räum-Rover', 3, 0, 1524.5, 4, 4],
  ['Vision', 10, 1, 830.5, 5, 9], ['Motion Control', 1, 0, 1546.1, 6, 2], ['VR-Teleop', 4, 0, 873.1, 7, 5], ['Blicksteuerung', 0, 0, 1546.2, 8, 4],
  ['MR-Brille', 0, 0, 861, 9, 3], ['Cocktail Tablet', 0, 0, 1545.4, 10, 2]
];
const N = KOMPONENTEN.length, SANS = '"Plus Jakarta Sans"', MONO = '"JetBrains Mono"', HELL = 'rgb(238,244,243)', MATT = 'rgb(211,223,223)', MINZE = 'rgb(56,232,203)', PERLE = 'rgb(191,229,222)';
/** Karte i in px: zwei Spalten, die letzte Reihe ist höher */
const karte = (i) => [i % 2 ? 1338 : 704, 244 + (i >> 1) * 124.9, 634, i > 11 ? 146 : 124.9];
/** Boden der App (r in m, Winkel in Grad) → px, wie ros2_nexus/js/launch_modal/stage.js */
const H = [0.46928, 0.62655, 0.46323, -0.03071, 0.04543, 0.66049, -0.28701, 0.42454, 1], boden = (r, w) => {
  const x = r * Math.cos(w * rad), y = r * Math.sin(w * rad), t = H[6] * x + H[7] * y + H[8];
  return [-120.2 + (H[0] * x + H[1] * y + H[2]) / t * 991.3, -16.9 + (H[3] * x + H[4] * y + H[5]) / t * 991.3];
};
const LISTE = [727.5, 596.6, 1220, 65.1], REIHEN = 8, LAENGST = Math.max(...KOMPONENTEN.map((k) => k[5])), uhr = (s) => new Date(s * 1000).toISOString().slice(11, 19), dauer = (s) => (s < 10 ? s.toFixed(1) : s) + ' s';

export class LauncherBild {
  static async lade(A) {
    const [an, aus, lauf] = await Promise.all(['an', 'aus', 'lauf'].map((n) => textur(A, `${A.basis}ui/nx_${n}.webp`)));
    await Promise.all([`400 16px ${SANS}`, `800 16px ${SANS}`, `600 16px ${MONO}`].map((f) => document.fonts.load(f, 'Läuft 0/14'))).catch(() => {});
    return new LauncherBild(A, an, aus, lauf);
  }
  constructor(A, an, aus, lauf) {
    this.roh = { an: an.image, aus: aus.image, lauf: lauf.image };
    for (const t of [an, aus, lauf]) t.dispose();   // nur Vorlage zum Zeichnen, nicht auf der Grafikkarte
    this.f = A.handy ? 0.5 : 1;
    this.bilder = Object.fromEntries(['wahl', 'lauf'].map((n) => {
      const c = document.createElement('canvas');
      c.width = GANZ[0] * this.f;
      c.height = GANZ[1] * this.f;
      const t = new THREE.CanvasTexture(c);
      Object.assign(t, { colorSpace: THREE.SRGBColorSpace, anisotropy: 16, premultiplyAlpha: true });
      return [n, t];
    }));
  }
  /** Text auf der Zeile y…y+h wie im Browser; gibt das rechte Ende zurück */
  text(t, x, y, h, schrift, farbe, { ls = 0, rechts = false } = {}) {
    const c = this.c;
    c.font = schrift;
    c.letterSpacing = ls + 'px';
    c.fillStyle = farbe;
    const m = c.measureText(t), a = m.fontBoundingBoxAscent, d = m.fontBoundingBoxDescent;
    if (rechts) x -= m.width;
    c.fillText(t, x, y + (h - a - d) / 2 + a);
    return x + m.width;
  }
  stueck(name, x, y, b, h, zx = x, zy = y) {
    const q = this.roh[name], k = q.width / GANZ[0];
    this.c.drawImage(q, x * k, y * k, b * k, h * k, zx, zy, b, h);
  }
  /** Ansicht neu zeichnen, wenn sich ihr Stand geändert hat */
  neu(name, sig, zeichne) {
    const t = this.bilder[name];
    if (t.userData.stand !== sig) {
      t.userData.stand = sig;
      this.c = t.image.getContext('2d', { willReadFrequently: true });
      this.c.setTransform(this.f, 0, 0, this.f, 0, 0);
      zeichne();
      t.needsUpdate = true;
    }
    return name;
  }
  /** Was in beiden Ansichten steht: Schritt 2 im Kopf, Zahlen in der Fußzeile, Legende unter dem Ring [[Zahl, Wort, leuchtet]] */
  kopf(an, legende) {
    const n = an.filter(Boolean).length, summe = (j) => KOMPONENTEN.reduce((s, k, i) => s + (an[i] ? k[j] : 0), 0), nodes = summe(1), z = (t, x) => this.text(t, x, 1187.5, 22.5, `700 17.5px ${MONO}`, HELL, { ls: -0.16 }), w = (t, x) => this.text(t, x + 3.5, 1187.5, 22.5, `350 16.25px ${SANS}`, MATT, { ls: -0.16 });
    this.text(`${n} von ${N} · ${nodes} Nodes`, 1200, 127.2, 21.9, `400 16.25px ${SANS}`, MATT);
    let x = w(' aktiv', z(`${n}/${N}`, 706.3)) + 13.7;
    x = w(' Nodes', z(String(nodes), x)) + 13.7;
    w(' Sub-Launches', z(String(summe(2)), x));
    const c = this.c, L = legende.filter((l) => l[0]), breit = L.map(([a, b]) => { c.letterSpacing = '-0.16px'; c.font = `800 17.5px ${SANS}`; const m = c.measureText(a).width; c.font = `600 17.5px ${SANS}`; return 33.8 + m + c.measureText(b).width; });
    x = 338.7 - (breit.reduce((a, b) => a + b, 0) + 27.5 * (L.length - 1)) / 2;
    L.forEach(([a, b, an], i) => {
      c.fillStyle = an ? MINZE : 'rgb(27,90,84)';
      c.beginPath();
      c.roundRect(x, 867.5, 17.5, 8.75, 2.5);
      c.fill();
      const r = this.text(String(a), x + 27.5, 860.4, 22.7, `800 17.5px ${SANS}`, '#fff', { ls: -0.16 });
      this.text(b, r + 6.2, 860.4, 22.7, `600 17.5px ${SANS}`, PERLE, { ls: -0.16 });
      x += breit[i] + 27.5;
    });
    return n;
  }
  /** Schritt 2: Karten und Ringfelder der gewählten Komponenten leuchten, daneben ihre Startnummer */
  wahl(an, folge) {
    return this.neu('wahl', folge.join(), () => {
      const c = this.c;
      this.stueck('an', 0, 0, ...GANZ);
      KOMPONENTEN.forEach((k, i) => {
        if (an[i]) return;
        this.stueck('aus', ...karte(i));
        c.save();
        c.beginPath();
        const a = -54 + i * 360 / N, b = a + 360 / N;
        for (const [r, w] of [[0.2, a], [0.6, a], [0.6, (a + b) / 2], [0.6, b], [0.2, b]]) c.lineTo(...boden(r, w));
        c.clip();
        this.stueck('aus', 0, 400, 676, 460);
        c.restore();
      });
      const n = this.kopf(an, [[folge.length, 'ausgewählt', true], [N - folge.length, 'übersprungen', false]]);
      this.text(`${n}/${N}`, 890.3, 190.9, 33.8, `600 26.25px ${SANS}`, HELL, { ls: -0.315 });
      folge.forEach((i, r) => {
        const x = KOMPONENTEN[i][3], y = karte(i)[1] + (i === N - 1 ? 36.3 : 25.5);
        c.fillStyle = 'rgb(18,51,47)';
        c.beginPath();
        c.roundRect(x, y, r > 8 ? 42 : 33, 22.7, 5);
        c.fill();
        this.text('#' + (r + 1), x + 7.5, y, 22.7, `800 15px ${MONO}`, 'rgb(143,243,225)');
      });
    });
  }
  /** Schritt 3: n Komponenten laufen, die nächste startet gerade; n = null vor dem Start. Mehr als acht Zeilen rücken mit dem Start nach oben */
  lauf(an, folge, n) {
    return this.neu('lauf', folge.join() + '|' + n, () => {
      const c = this.c, [x, y0, b, h] = LISTE, F = folge.map((i) => KOMPONENTEN[i]), fertig = n >= F.length, seit = F.slice(0, n ?? 0).reduce((s, k) => s + k[5], 0), ab = klemm((n ?? 0) - REIHEN + 3, 0, Math.max(0, F.length - REIHEN));
      this.stueck('lauf', 0, 0, ...GANZ);
      c.fillStyle = 'rgb(18,25,28)';
      c.fillRect(x - 4, y0 - 4, b + 8, 100);   // dort liegen in der Aufnahme die Zeichen der Zeilen
      this.kopf(an, [[8, 'ok', true]]);
      this.text(`${n ?? 0}/${F.length}`, 797.9, 547.1, 33.8, `600 26.25px ${SANS}`, HELL, { ls: -0.315 });
      this.text(n == null ? 'Zeit beim letzten Start' : fertig ? `läuft seit ${seit} s` : `startet seit ${seit + 1} s`, x + b, 553.5, 21.3, `600 16.25px ${MONO}`, MATT, { rechts: true });
      let zeit = 9 * 3600 + 600 + F.slice(0, ab).reduce((s, k) => s + k[5], 0);
      F.slice(ab, ab + REIHEN).forEach((k, j) => {
        const i = ab + j, y = y0 + j * h, da = n != null && i < n, jetzt = i === n, tiefer = n == null ? 10 : 0, s = n == null || da ? k[5] : jetzt ? k[5] * 0.4 : 0, hoch = y + tiefer;
        this.text(String(i + 1), x, hoch + 8.2, 27.5, `800 21.25px ${SANS}`, HELL);
        this.stueck('lauf', x + (da ? 14 : jetzt ? 15 : k[4]) * 40, y0 + (n == null || da || jetzt ? 0 : 40), 40, 40, 775, hoch + 1.9);
        this.text(k[0], 825, hoch + 10.6, 22.7, `600 17.5px ${SANS}`, HELL);
        if (s) {
          c.fillStyle = MINZE;
          c.beginPath();
          c.roundRect(1090, hoch + 15.7, 745 * s / LAENGST, 12.5, 3);
          c.fill();
        }
        this.text(s ? dauer(s) : '–', x + b, hoch + 11.3, 21.3, `600 16.25px ${MONO}`, HELL, { rechts: true });
        if (n != null) this.text(da || jetzt ? uhr(zeit) : 'noch nicht gestartet', 825, y + 35.7, 20, `500 15px ${MONO}`, MATT);
        zeit += k[5];
        if (j < Math.min(REIHEN, F.length) - 1) {
          c.fillStyle = 'rgb(41,54,58)';
          c.fillRect(x, y + h - 1.25, b, 1.25);
        }
      });
    });
  }
}
