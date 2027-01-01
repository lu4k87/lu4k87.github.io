// Regie: Stand je Kapitel, weiche Kamerafahrt, Drehen, Verschieben und Zoomen durch den Nutzer.
// Breit führt die Zeit durch ein Kapitel (fahre), das Mausrad wechselt das Kapitel (app.js, rolle.js). Schmal führt das Scrollen, weil der Text unter der Bühne läuft.
// Rechenmaß g = Weg in Bildschirmhöhen; die Seite scrollt breit unsichtbar mit, damit Text, Sprungmarken und Tastaturfokus stimmen.
import * as THREE from 'three';
import { klemm, anteil, sanft, stufe, misch, nach, feder, kette, rad, winkelnah, RUHIG } from './hilfe.js';
import { entzerren, luftWeg } from './luft.js';
import { BREIT } from './klappe.js';
import { Idle } from './idle.js';
const V = THREE.Vector3;
/** Kameralage: c Ort · t Ziel · f Bildwinkel° · b Unschärfe · fo Schärfeabstand (sonst bis Ziel) · v Versatz im Bild (Anteil der freien Fläche) · vs zusätzlicher Versatz quer, nur wenn der Text unter der Bühne läuft · s weiter aufziehen, wenn der Text unter der Bühne läuft (Kapitel: schmal) · q bis zu diesem Seitenverhältnis der Bühne neben dem Text bleibt die ganze Breite im Bild (Kapitel: quer) */
const lage = (o) => {
  const [x, y, z] = o.c, [a, b, c] = o.t;
  return {
    r: Math.hypot(x - a, y - b),
    w: Math.atan2(y - b, x - a),
    z: z - c,
    t: [a, b, c],
    f: o.f || 28,
    b: o.b || 0,
    fo: o.fo || Math.hypot(x - a, y - b, z - c),
    v: o.v || [0, 0],
    vs: o.vs || 0,
    s: o.s || 1,
    q: o.q || 1.02,
    hub: o.hub,
    ring: o.ring
  };
};
/** Abstand Kamera – Ziel einer Lage */
const weite = (P) => Math.hypot(P.r, P.z);
/** Zoom: Stufe je Raste des Mausrads · so nah bzw. fern an der nächsten bzw. weitesten Lage des Kapitels (Kapitel: zoom) */
export const RASTE = 0.15, ZOOM = [0.6, 2.3], WEIT = 4.8;
/** Verschieben: höchstens dieser Anteil des größten Abstands im Kapitel · so tief darf die Kamera dabei sinken (m über der Tischfläche) */
const SCHUB = 0.35, TIEF = 0.06;
const mischLage = (A, B, k) => {
  const wb = winkelnah(B.w, A.w), m = (a, b) => misch(a, b, k);
  return {
    r: m(A.r, B.r),
    w: m(A.w, wb),
    z: m(A.z, B.z),
    t: A.t.map((x, i) => m(x, B.t[i])),
    f: m(A.f, B.f),
    b: m(A.b, B.b),
    fo: m(A.fo, B.fo),
    v: [m(A.v[0], B.v[0]), m(A.v[1], B.v[1])],
    vs: m(A.vs, B.vs),
    s: m(A.s, B.s),
    q: m(A.q, B.q)
  };
};
/** Lage auf einer glatten Kurve durch alle Lagen (x = 0 … Anzahl − 1): läuft durch die mittleren Lagen hindurch, ohne dort anzuhalten oder überzuschwingen */
const kurve = (P, x) => {
  const i = Math.min(P.length - 2, Math.floor(x)), k = x - i, A = P[i], B = P[i + 1], L = P[i - 1], N = P[i + 2];
  const steig = (p, q) => (p * q > 0 ? 2 * p * q / (p + q) : 0);
  const h = (a, b, l, n) => {
    const d = b - a, ma = l == null ? d : steig(a - l, d), mb = n == null ? d : steig(d, n - b);
    return a + d * k * k * (3 - 2 * k) + ma * k * (k - 1) * (k - 1) + mb * k * k * (k - 1);
  };
  const m = (f) => h(f(A), f(B), L && f(L), N && f(N)), wb = winkelnah(B.w, A.w);
  return {
    r: m((o) => o.r),
    w: h(A.w, wb, L && winkelnah(L.w, A.w), N && winkelnah(N.w, wb)),
    z: m((o) => o.z),
    t: [0, 1, 2].map((j) => m((o) => o.t[j])),
    f: m((o) => o.f),
    b: m((o) => o.b),
    fo: m((o) => o.fo),
    v: [0, 1].map((j) => m((o) => o.v[j])),
    vs: m((o) => o.vs),
    s: m((o) => o.s),
    q: m((o) => o.q)
  };
};
/** Lage P, die mit dem Tempo V (je s) noch s Sekunden weiterläuft */
const auslauf = (P, V, s) => ({
  ...P,
  r: P.r + V.r * s,
  w: P.w + V.w * s,
  z: P.z + V.z * s,
  t: P.t.map((x, j) => x + V.t[j] * s),
  f: P.f + V.f * s,
  fo: P.fo + V.fo * s,
  v: P.v.map((x, j) => x + V.v[j] * s)
});
/** Endfilter über die ganze Lage: nimmt jedem Knick im Weg die Härte (Ende einer Kurve, Wechsel von Fahrt zu Zoom) */
const schleife = (Z, P, zeit, dt) => {
  const f = (n, z) => feder(Z, n, z, zeit, dt);
  return {
    ...P,
    r: f('r', P.r),
    w: f('w', winkelnah(P.w, Z.w)),
    z: f('z', P.z),
    t: P.t.map((x, j) => f('t' + j, x)),
    f: f('f', P.f),
    fo: f('fo', P.fo),
    v: P.v.map((x, j) => f('v' + j, x))
  };
};
/** Standort der Kamera einer Lage (m, Welt) */
const standort = (P) => [P.t[0] + Math.cos(P.w) * P.r, P.t[1] + Math.sin(P.w) * P.r, P.t[2] + P.z];
/** Winkel eines Schwenks von A nach B: Standort um den Arm (Tischmitte) und Blickrichtung. Der Blick dreht mit dem Standort, nie andersherum */
const bogen = (A, B) => {
  const p = standort(A), q = standort(B), wp = Math.atan2(p[1], p[0]), um = winkelnah(Math.atan2(q[1], q[0]), wp) - wp;
  return { p, q, wp, um, rp: Math.hypot(p[0], p[1]), rq: Math.hypot(q[0], q[1]), dw: winkelnah(B.w - A.w, um), hA: Math.atan2(A.z, A.r), hB: Math.atan2(B.z, B.r) };
};
/** Schwenk von A nach B: Die Kamera läuft auf einem Kreis um den Arm, Abstand, Höhe und Blickrichtung ändern sich gleichmäßig. So dreht sich das Bild ruhig, und die Fahrt schneidet nie quer über den Tisch */
const schwenk = (A, B, k) => {
  const G = bogen(A, B), o = G.wp + G.um * k, d = misch(G.rp, G.rq, k), w = A.w + G.dw * k, h = misch(G.hA, G.hB, k), L = misch(weite(A), weite(B), k), r = L * Math.cos(h), z = L * Math.sin(h);
  /* Luft holen: Unterwegs tritt die Kamera etwas zurück (weiter Schwenk: 12 %), so kommt das nächste Gerät schon früh ins Bild */
  const s = Math.sin(Math.PI * k) ** 2, luft = 1 + 0.12 * s * klemm(Math.hypot(G.um, G.dw) / 1.2);
  return { ...mischLage(A, B, k), r: r * luft, w, z: z * luft, t: [Math.cos(o) * d - Math.cos(w) * r, Math.sin(o) * d - Math.sin(w) * r, misch(G.p[2], G.q[2], k) + s * 0.06 - z] };
};
/** Weg zwischen zwei Lagen in Grad: Drehung des Blicks oder Bahn um das Motiv, was im Bild stärker auffällt */
const bildweg = (A, B) => {
  const p = standort(A), q = standort(B), a = [0, 1, 2].map((i) => A.t[i] - p[i]), b = [0, 1, 2].map((i) => B.t[i] - q[i]);
  const cos = (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (Math.hypot(...a) * Math.hypot(...b));
  return Math.max(Math.acos(klemm(cos, -1, 1)), Math.hypot(...p.map((x, i) => q[i] - x)) / Math.min(weite(A), weite(B))) / rad;
};
/** In der Mitte einer Fahrt zwischen zwei Kapiteln dreht sich das Bild höchstens so schnell (Grad je Sekunde; 1,875 = Spitze von sanft) */
const WECHSELTEMPO = 25, wegdauer = (grad) => 1.875 * grad / WECHSELTEMPO;
/** Dauer eines Schwenks (s); die Kamera fährt dabei höchstens 0,8 m/s */
const schwenkdauer = (A, B) => {
  const G = bogen(A, B);
  return klemm(Math.max(wegdauer(Math.hypot(G.dw, G.hB - G.hA) / rad), wegdauer(bildweg(A, B)), 1.875 * Math.hypot(G.rq - G.rp, G.um * Math.max(G.rp, G.rq), G.q[2] - G.p[2]) / 0.8), 2.6, 6);
};
/** Kapitel mit eigenem Raum (Halle, Labor): Dort gilt der Bogen um den Blickpunkt, ein Kreis um den Arm führte durch Wände */
const imSaal = (k) => !!k.raum || ['saal', 'szene'].includes(k.el.dataset.form);
/** Deckblatt und Titelblätter: Text ohne eigene Fläche, nichts zum Einklappen */
export const istTitel = (k) => k.el.dataset.form === 'titel';
/** Anfangszustand des Endfilters: Lage P mit Tempo V */
const ansatz = (P, V) => {
  const Z = { r: P.r, w: P.w, z: P.z, f: P.f, fo: P.fo };
  P.t.forEach((x, j) => { Z['t' + j] = x; });
  P.v.forEach((x, j) => { Z['v' + j] = x; });
  if (V) {
    for (const n of ['r', 'w', 'z', 'f', 'fo']) Z[n + 'V'] = V[n];
    V.t.forEach((x, j) => { Z['t' + j + 'V'] = x; });
    V.v.forEach((x, j) => { Z['v' + j + 'V'] = x; });
  }
  return Z;
};
/** So schnell darf sich das Bild innerhalb eines Kapitels höchstens drehen (Grad je Sekunde) */
const RUHETEMPO = 9;
/** Inhalt eingeklappt: So viele Pixel bleiben links für den Pfeil (klappe.js) */
const GRIFF = 56;
/** Ankunft nach einem Schnitt: Die Kamera beginnt so viel weiter weg und rollt in dieser Zeit (s) in die Ansicht des Kapitels */
const ANKUNFT = [0.1, 2.8];
/** Fuß des Arms auf halber Höhe (m): Von hier aus geht das Kameraziel 'arm' ein Stück mit dem Greifer mit */
const FUSS = [0.03, 0, 0.2];
/** Oberste Stellen des Arms: Schulter, Ellbogen und Handgelenk (arm.js), dort reicht er so weit über das Gelenk hinaus (m, gemessen 0,08 … 0,13) */
const HOCH = ['l2', 'l3', 'l5'], DICK = 0.1;
/** Fahrt: zügig los, lang ausrollen */
const fahrt = (t) => sanft(Math.pow(t, 0.82));
export class Regie {
  constructor(A, kap) {
    this.A = A;
    this.kap = kap;
    this.g = 0;
    this.aktiv = -1;
    this.mx = this.my = 0;
    this.dreh = this.neig = this.dSoll = this.nSoll = this.schwung = 0;
    this.idle = new Idle();
    this.hand = -9; // Zeit, zu der der Besucher zuletzt die Ansicht verändert hat
    this.sicht = 0; // seine Ansicht im letzten Bild (ansicht()): anfangs unverändert
    this.tiefer = 0; // so weit rückt das Bild für den Arm nach unten (armFrei)
    this.dFolge = this.nFolge = this.zugK = 0; // Zwischenstufe der Drehung und 0…1 = Hand an der Kamera: beides nimmt Anfassen und Loslassen den Ruck
    this.vSoll = new V(); // vom Nutzer verschoben: Kamera samt Blickpunkt (m, Welt); versatz folgt vSoll
    this.versatz = new V();
    this.zu = false; // Inhalt eingeklappt (klappe.js)
    this.eilig = 0; // so lange rückt das Bild schneller nach (s)
    this.lage = null;
    this.zZeit = 0.26;
    this.zoomAuf(0); // zoom, zSoll: Verhältnis zum Abstand der Kapitelansicht, logarithmisch: < 0 näher, > 0 weiter weg
    this.weiter = null;
    this.nahK = 0; // 0 = Ansicht des Kapitels, 1 = gerade vor der Fläche aus vorFlaeche()
    for (const k of kap) k.poses = (k.kamera || []).map((o) => lage({ s: k.schmal, q: k.quer, ...o }));
    this.messen();
    this.g = this.soll();
  }
  /** Maße in Bildschirmhöhen; breit = haftender Text neben der Bühne, schmal = Text läuft unter der festen Bühne durch */
  messen() {
    const neu = luftWeg(this);
    const w = this.weiter, alt = this.kap[0].L ? this.kap.map((k) => k.s) : null, stand = w && this.kap[0].L ? klemm((w.ziel - this.anf(w.i)) / (this.end(w.i) - this.anf(w.i))) : 0;
    const E = this.kap.map((k) => k.el),
      quer = this.quer = getComputedStyle(E[0]).getPropertyValue('--lage').trim() !== 'hoch',
      n = E.length,
      bu = document.querySelector('.buehne'),
      kopf = document.querySelector('.kopf').offsetHeight,
      b = innerWidth;
    this.Hv = bu.offsetHeight;
    document.documentElement.classList.toggle('fuehrt', quer && document.documentElement.classList.contains('live'));
    this.H = quer ? this.Hv : innerHeight;
    const H = this.H, vor = quer ? 0 : this.Hv + H * 0.2;
    this.anfang = E[0].offsetTop - (quer ? 0 : this.Hv);
    this.kap.forEach((k, i) => {
      k.s = i ? (E[i].offsetTop - vor - this.anfang) / H : 0;
    });
    this.ende = quer
      ? this.kap[n - 1].s + E[n - 1].offsetHeight / H - 1
      : Math.max(this.kap[n - 1].s + 0.3, (document.documentElement.scrollHeight - innerHeight - this.anfang) / H);
    this.kap.forEach((k, i) => {
      k.L = (i < n - 1 ? this.kap[i + 1].s : this.ende) - k.s;
      k.xa = i ? 0.17 : 0;
      k.xb = i < n - 1 ? Math.max(k.xa + 0.05, k.L - (quer ? 0.36 : 0.16)) : Math.max(k.L, 0.3);
      k.u0 = quer && i ? klemm((Math.max(k.xa, 0.2) - k.xa) / (k.xb - k.xa), 0, 0.5) : 0; // bis hier läuft noch die Anfahrt (anf): Die Kamera bleibt so lange in der ersten Lage
      k.weiten = null;
    });
    this.weg = quer ? [0.34, 0.17] : [0.26, 0.1];
    this.her = quer ? 0.26 : 0.17;
    this.ringVor = quer ? 0.3 : 0.18; /* schmal: Gerät bleibt, solange seine Tasten im Bild sind */
    const hd = document.querySelector('.werte'), hr = quer && hd ? hd.getBoundingClientRect() : null;
    this.hud = hr?.width ? { x: hr.left, y: hr.top, w: hr.width } : null;
    const zl = document.querySelector('.zoomleiste output'), zr = quer && zl ? zl.getBoundingClientRect() : null;
    this.zoomFeld = zr?.width ? [zr.left, zr.top, b, zr.bottom] : null; // Wert der Zoomleiste: Schilder weichen ihm aus
    const t1 = this.kap.find((k) => !istTitel(k)).el.querySelector('.text'), textrand = t1.parentElement.getBoundingClientRect().left + t1.offsetLeft + t1.offsetWidth, // ohne die Verschiebung beim Einklappen
      leiste = document.querySelector('.leiste'),
      band = this.band = quer && leiste.offsetWidth > b / 2 ? leiste.offsetHeight : 0, // Zeitband unten; in flachen Fenstern stehen rechts nur zwei Tasten
      lb = band ? 20 : leiste.offsetWidth ? 52 : 0;
    const luft = Math.max(20, b * 0.022), li = textrand + luft; // Abstand Text – Gerät
    this.kopf = kopf;
    /* platz: Fläche neben bzw. über dem Text · frei: was das Kapitel davon übrig lässt, darin steht das Geschehen (rahmen) */
    this.platz = quer
      ? { x: li, y: kopf * 0.4, w: b - li - lb, h: H - kopf * 0.4 - band }
      : { x: 0, y: kopf * 0.8, w: b, h: this.Hv - kopf * 0.8 };
    for (const k of this.kap) {
      const l = band && k.el.querySelector('.wegband'), szene = k.el.dataset.form === 'szene';
      k.unter = l && szene ? l.offsetHeight : 0;
      k.fuss = l && !szene ? this.Hv - band - l.offsetTop + 8 : 0; /* Überschrift bzw. Weg des Befehls */
    }
    /* gleiche Maße (z. B. nur andere Bildfeinheit): eine laufende Fahrt nicht abschneiden */
    if (w && !alt?.every((s, i) => Math.abs(s - this.kap[i].s) < 1e-4)) Object.assign(w, { ziel: this.anf(w.i) + (this.end(w.i) - this.anf(w.i)) * stand, t: 1 });
    this.enger();
    if (quer && neu) entzerren(this);
    /* Bildunterschrift der übrigen Kapitel, mittig in der freien Fläche: je Zeile [halbe Breite, oben, unten]. Rückt die Idle-Kamera heran, weichen Schilder ihr aus (griff.js) */
    const wort = document.createRange();
    for (const k of this.kap) {
      const l = k.fuss && k.el.querySelector('.wegband');
      k.zeilen = l ? [...l.querySelectorAll('.untertitel > p, .wegkette')].map((e) => {
        wort.selectNodeContents(e);
        return [wort.getBoundingClientRect().width / 2 + 12, l.offsetTop + e.offsetTop - 4, l.offsetTop + e.offsetTop + e.offsetHeight + 4];
      }).filter(([h]) => h > 12) : [];
    }
    /* Felder des Textbands und der Überschrift der Szenen (links, oben, rechts, unten): Dort steht kein Schild der Szene (griff.js) */
    for (const k of this.kap) {
      k.felder = band && k.el.dataset.form === 'szene' ? [...k.text.querySelectorAll('.b-szene > *')].map((e) => {
        const r = e.getBoundingClientRect(), y = k.unten - k.hoch + r.top - k.text.getBoundingClientRect().top;
        return [r.left, y, r.right, y + r.height];
      }) : null;
      if (!k.unter) continue;
      const h = k.el.querySelector('.spur').offsetWidth / 2, y = k.el.querySelector('.wegband').offsetTop;
      k.felder.push([innerWidth / 2 - h, y, innerWidth / 2 + h, y + k.unter]);
    }
    /* andere Maße: sofort umstellen; gleiche Maße (nur andere Bildfeinheit): der Übergang läuft weiter */
    const masse = Object.values(this.platz).join();
    if (this.masse !== masse) this.frei = { ...this.platzVon(this.kap[this.weiter?.i ?? this.akt ?? 0]) };
    this.masse = masse;
  }
  /** Passt der Text eines Kapitels nicht in die Höhe des Fensters, rückt er in zwei Stufen zusammen (.eng, .eng2) */
  enger() {
    const G = this.kap.filter((k) => k.fuss || k.el.matches('.eng, #held, #umgebung'));
    for (const k of G) k.el.classList.remove('eng', 'eng2');
    this.spalten();
    for (const s of ['eng', 'eng2']) {
      const Z = G.filter((k) => k.ueber > 0);
      if (!Z.length) return;
      for (const k of Z) k.el.classList.add(s);
      this.spalten();
    }
  }
  /** Freie Bildfläche eines Kapitels: unten steht die Überschrift, bei Szenen Titel und Schritte über die ganze Breite */
  platzVon(k) {
    if (this.quer && istTitel(k)) { // die Schrift ist breiter als die Textspalte
      const x = Math.max(this.platz.x, innerWidth * 0.4);
      return { ...this.platz, x, w: this.platz.x + this.platz.w - x };
    }
    const zu = this.quer && this.zu, P = zu ? { ...this.platz, x: GRIFF, w: this.platz.x + this.platz.w - GRIFF } : this.platz;
    if (this.band && k.el.dataset.form === 'szene') return { x: 24, y: P.y, w: innerWidth - 48, h: this.Hv - this.band - P.y - (k.unter ? k.hoch + k.unter + 20 : zu ? 58 : k.hoch * 0.62) };
    const u = (k.fuss || 0) + this.zeile(k);
    return u ? { ...P, h: P.h - u } : P;
  }
  /** Platz unter dem Bild für den Untertitel (helfer.js, Bildtext), damit er kein Teil auf dem Tisch verdeckt (Kapitel: zeile) */
  zeile(k) {
    return k.zeile ? (this.quer && this.band ? 84 : 46) : 0;
  }
  /** Inhalt ein- oder ausgeklappt (klappe.js): Das 3D-Bild rückt im selben Takt nach */
  klappe(zu) {
    this.zu = zu;
    this.eilig = 0.7;
  }
  /** Die freie Fläche geht weich in die des nächsten Kapitels über */
  rahmen(dt) {
    const Z = this.platzVon(this.kap[this.weiter?.i ?? this.akt]), k = RUHIG || this.A.pause || (!this.start && this.neuerSchnitt) ? 1 : 1 - Math.exp(-dt * (this.eilig > 0 ? 7 : 2.6));
    this.eilig -= dt;
    this.neuerSchnitt = false;
    this.hart = k === 1; // auch die Schärfe springt nur bei einem Schnitt
    for (const n in Z) this.frei[n] += (Z[n] - this.frei[n]) * k;
  }
  /** Breit: Wie weit ragt ein Text über das Fenster hinaus? */
  spalten() {
    const taste = BREIT.matches ? 3 * parseFloat(getComputedStyle(document.documentElement).fontSize) : 0; // Platz für „Mehr anzeigen“, --mehr in band.css
    for (const k of this.kap) {
      const t = k.text ||= k.el.querySelector('.text'), h = t.parentElement;
      k.ueber = 0;
      k.hoch = t.offsetHeight;
      k.kante = t.offsetTop; // Oberkante im Fenster: Daran richtet sich der Pfeil aus (klappe.js)
      if (this.quer) {
        const c = getComputedStyle(h);
        k.oben = parseFloat(c.paddingTop);
        k.unten = this.Hv - parseFloat(c.paddingBottom);
        const u = Math.ceil(k.hoch - k.unten + k.oben);
        k.taste = u > 12 ? taste : 0; // für wenige Pixel lohnt sich keine Taste, da reicht das Mausrad
        k.ueber = u > 2 ? u + k.taste : 0;
        k.unten -= k.taste;
        k.mitte = t.offsetLeft + t.offsetWidth / 2;
      }
      h.classList.toggle('lang', k.ueber > 0);
      h.classList.toggle('mit-mehr', k.ueber > 0 && k.taste > 0);
    }
  }
  /** Breit: So viele Pixel hängt der Text eines Kapitels noch unter (oder schon über) dem Fenster, weil die Seite unsichtbar mitscrollt. app.js gleicht das aus:
   *  Er steht fest an seinem Platz, auch wenn die Kamera noch unterwegs ist (js/nacheinander.js) */
  daneben(k) {
    const y = (this.sollY ?? scrollY) - this.anfang, a = k.s * this.H, b = a + k.L * this.H;
    return y < a ? a - y : y > b ? b - y : 0;
  }
  /** Ein zu hoher Text lässt sich mit Rad oder Finger verschieben (k.schub); k.hol = Element, das im Bild bleibt (Tastaturfokus, eigene Rückfrage) */
  pan(k, dt) {
    if (!k.ueber) return 0;
    const p = k.schub = klemm(k.schub || 0, 0, k.ueber), h = k.hol;
    let z = 0;
    if (h?.isConnected && h.offsetParent) {
      const r = h.getBoundingClientRect(), y = k.oben + r.top - k.text.getBoundingClientRect().top;
      z = klemm(Math.min(Math.max(p, y + r.height + 12 - k.unten), y - 12 - k.oben), 0, k.ueber) - p;
    }
    const sofort = RUHIG || this.A.pause;
    k.zug = sofort || (h && h !== k.frage) ? z : nach(k.zug || 0, z, 10, dt);
    if (sofort || k.lauf == null) k.lauf = p;
    else feder(k, 'lauf', p, 0.18, dt);
    return klemm(k.lauf + k.zug, 0, k.ueber);
  }
  /** Kameralagen eines Kapitels ersetzen (Prüfwerkzeug) */
  stell(id, L) { this.kap.find((k) => k.id === id).poses = L.map(lage); }
  /** Wo die Regie hinwill: breit der eigene Ablauf, schmal die Scrollhöhe */
  soll() { return this.quer && this.weiter ? this.weiter.ziel : klemm((scrollY - this.anfang) / this.H, 0, this.ende); }
  /** Anfang (u = 0) und Ende (u = 1) des ruhigen Teils von Kapitel i */
  anf(i) { return this.kap[i].s + (i ? Math.max(this.kap[i].xa, 0.2) : 0); }
  end(i) { return this.kap[i].s + this.kap[i].xb - 0.004; }
  /** Breit: So weit läuft Kapitel i von selbst; dahinter geht es nur auf Klick weiter (Kapitel: bis, Anteil 0…1) */
  schluss(i) { return misch(this.anf(i), this.end(i), this.kap[i].bis ?? 1); }
  /** Breit: zu Kapitel i fahren und es abspielen. weich = sichtbare Fahrt (Nachbarn), sonst Schnitt */
  fahre(i, weich = true) {
    const g = this.weiter?.ziel ?? this.g, steht = RUHIG || this.A.pause, zurueck = weich && (i < this.akt || g > this.end(i)), /* auch beim Umkehren mitten in der Fahrt */
      d = Math.sign(i - (this.weiter?.i ?? this.akt)), n = this.kap[i];
    if (d) n.schub = 0; // ein zu hoher Text beginnt oben
    if (d && !(n.te > 0.01)) n.lauf = 0;
    this.start = steht || !weich ? null : this.abflug(this.poseVon(n, zurueck && !n.bis ? 1 : 0), !imSaal(n) && !imSaal(this.kap[this.akt]));
    this.nahWeg();
    this.zoomAuf(0);
    this.zoomU = null;
    this.gerade(true);
    if (steht || !weich) this.sprung();
    this.ankunft = steht || weich ? null : { t: 0 };
    if (steht) {
      const k = this.kap[i], z = k.s + (i ? misch(this.anf(i) - k.s, k.xb, k.ruhe ?? 0.5) : 0);
      this.weiter = { i, ziel: z, fertig: true };
      this.start = null;
      return;
    }
    if (d) this.A.welle.wechsel();
    const neu = !weich && i === this.akt && n.o?.vonVorn; // dasselbe Kapitel noch einmal: gleich am Anfang, ohne die Halle davor
    if (neu) n.o.vonVorn();
    const nach = zurueck ? this.schluss(i) : this.anf(i);
    if (!weich) this.g = nach - (i && !neu ? 0.16 : 0);
    const von = weich ? g : this.g;
    this.weiter = { i, von, nach, ziel: von, t: 0, dauer: this.start ? this.start.dauer * 0.8 : 1.4, spiel: 0, d };
  }
  /** Läuft gerade eine Kapitelfahrt? 1 = vorwärts, -1 = rückwärts, 0 = steht (das letzte Ausrollen zählt schon als Stehen) */
  unterwegs() { return this.weiter && !this.weiter.fertig && this.weiter.t < 0.85 ? this.weiter.d || 0 : 0; }
  /** Losfahren, wo die Kamera gerade steht, samt Drehung des Nutzers und dem Tempo, das sie noch hat; die Dauer richtet sich nach dem Weg bis Z. rund: Schwenk um den Arm */
  abflug(Z, rund) {
    const Q = this.pose;
    if (!Q) return null;
    const h = Math.atan2(Q.z, Q.r), L = weite(Q), n = this.neig, hh = n ? klemm(h + n, Math.min(h, 0.06), Math.max(h, 1.35)) : h;
    const P = { ...Q, w: Q.w + this.dreh, r: L * Math.cos(hh), z: L * Math.sin(hh), t: [...Q.t], v: [...Q.v] };
    const V = this.tempo ? { ...this.tempo, w: this.tempo.w + (this.drehV || 0) } : null;
    this.filter = ansatz(P, V);
    this.idle.weg();
    if (!Z) return { P, V, t: 0, rund, dauer: rund ? schwenkdauer(P, Q) : klemm(1.6 + 0.6 * Math.abs(this.dreh), 1.6, 3.4) }; // weit gedreht: länger, sonst reißt der Rückweg
    if (rund) return { P, V, t: 0, rund, dauer: schwenkdauer(P, Z) };
    const dw = Math.abs(winkelnah(Z.w, P.w) - P.w), weg = Math.hypot(Z.r - P.r, Z.z - P.z, ...Z.t.map((x, j) => x - P.t[j]));
    return { P, V, t: 0, dauer: klemm(wegdauer(bildweg(P, Z)), 2.4, 6), hub: (Z.hub ?? 0.1) * klemm((weg + dw) / 0.6) }; // kein Bogen, wenn die Kamera schon dort steht
  }
  /** Nachlauf des Endfilters (s): am Finger knapp, sonst lang */
  filterzeit() { return this.zZeit < 0.2 || !this.quer ? 0.1 : 0.2; }
  /** Nach einem Schnitt: nichts von der alten Bewegung mitnehmen */
  sprung() {
    this.alt = this.tempo = this.schub = this.filter = null;
    this.tiefer = this.tiefer_ = this.tieferV = this.tiefer_V = 0;
    this.idle.weg();
    this.gV = 0;
    this.neuerSchnitt = true;
  }
  /** Im laufenden Kapitel zum Stand u vor- oder zurückspulen; danach läuft es weiter oder bleibt dort stehen (halt) */
  spule(u, halt = false) {
    const i = this.akt, von = this.soll();
    if (this.quer) this.weiter = { i, von, nach: misch(this.anf(i), this.end(i), u), ziel: von, t: 0, dauer: 1.4, spiel: 0, halt };
    else scrollTo({ top: this.ruhe(i, u), behavior: RUHIG ? 'instant' : 'smooth' });
  }
  /** Prüfwerkzeuge: Kapitel i beim Stand u anhalten */
  halte(i, u) { this.stelle(this.anf(i) + (this.end(i) - this.anf(i)) * u, i); }
  /** Prüfwerkzeuge: beliebige Stelle g der Erzählung anhalten */
  stelle(g, i = Math.max(0, this.kap.findLastIndex((k) => g - k.s >= -0.03))) {
    this.weiter = { i, ziel: g, fertig: true };
    this.g = g;
    this.nahWeg();
    this.zoomAuf(0);
    this.zoomU = this.start = this.ankunft = null;
    this.sprung();
  }
  ablauf(dt) {
    const w = this.weiter;
    if (!w || w.fertig) return;
    if (w.t < 1) {
      w.t = Math.min(1, w.t + dt / w.dauer);
      w.ziel = misch(w.von, w.nach, fahrt(w.t));
      return;
    }
    if (w.halt) {
      w.fertig = true;
      return;
    }
    const a = this.anf(w.i), b = this.schluss(w.i), k = this.kap[w.i], s = k.dauer ?? klemm((b - a) * 11, 6, 16);
    if (w.ziel >= b - 1e-4) {
      w.fertig = true;
      return;
    }
    if (this.A.pause) return;
    if (k.o?.haelt?.()) { // der Nutzer greift gerade ein: Die Kamera wartet und läuft danach weich wieder an
      w.spiel = 0;
      return;
    }
    w.spiel = Math.min(1, w.spiel + dt / 1.4); // weich anlaufen, schon während die Kamera ausrollt
    const schritt = (b - a) / s * klemm((b - w.ziel) / (b - a) * 9 + 0.12);
    w.ziel = Math.min(b, w.ziel + schritt * dt * w.spiel * this.zuegel(k, (w.ziel - k.s - k.xa) / (k.xb - k.xa), schritt / (k.xb - k.xa)));
  }
  /** Weite Wege langsamer erzählen: Anteil 0…1 des Tempos du (u je Sekunde), mit dem das Bild an der Stelle u ruhig bleibt */
  zuegel(k, u, du) {
    if (k.poses.length < 2) return 1;
    const g = this.weiten(k).weg(u) * du;
    return g > RUHETEMPO ? RUHETEMPO / g : 1;
  }
  /** Zoom ohne Fahrt setzen */
  zoomAuf(z) {
    this.zoom = this.zSoll = this.zFolge = z;
    this.zoomV = 0;
  }
  /** Mausrad mit Umschalttaste, Tasten, zwei Finger: d > 0 = weiter weg; eng = dicht am Finger bleiben */
  zoome(d, eng = false) {
    this.zZeit = eng ? 0.1 : 0.26;
    const k = this.kap[this.akt];
    this.zoomU ??= k.u;
    const [a, b] = this.grenzen(k);
    this.zSoll = klemm(this.zSoll + d, a, b);
  }
  /** Gerade vor eine Fläche fahren, bis sie die freie Bühne füllt (Klick auf einen Bildschirm); null = zurück zur Ansicht des Kapitels.
   *  o: m Mesh, dessen Vorderseite nach −y zeigt · mass [b, h] in m, samt Rahmen · um(an) meldet den Wechsel */
  vorFlaeche(o) {
    if (o === this.nah) return;
    this.nah?.um?.(false);
    this.nah = o;
    if (o) {
      this.nahZiel = o;
      this.zoomAuf(0);
      this.zoomU = null;
      this.gerade();
    }
    o?.um?.(true);
  }
  /** Sofort weg von der Fläche: die neue Fahrt beginnt schon an der jetzigen Kameralage */
  nahWeg() {
    this.vorFlaeche(null);
    this.nahK = this.nahKV = 0;
  }
  /** Kameralage P auf dem Weg vor die Fläche */
  mitFlaeche(P, dt) {
    const an = +!!this.nah;
    if (RUHIG) this.nahK = an;
    else feder(this, 'nahK', an, 0.34, dt);
    if (Math.abs(an - this.nahK) < 5e-4 && Math.abs(this.nahKV || 0) < 5e-3) this.nahK = an;
    if (!this.nahK) return P;
    const { m, mass } = this.nahZiel, g = m.matrixWorld.getMaxScaleOnAxis(), b = mass[0] * g, h = mass[1] * g, F = this.frei, c = this.nahP ||= new V(), n = this.nahQ ||= new V();
    m.getWorldPosition(c);
    n.set(0, -1, 0).transformDirection(m.matrixWorld);
    /* Platz: unter der Kopfzeile und dem Knopf (.lupe), über der Werteanzeige */
    const o = Math.max(F.y, this.kopf) + 56, u = (this.hud ? this.hud.y : F.y + F.h) - 14, r = F.w - (this.quer ? 36 : 16),
      hoch = Math.max(h * F.h / (u - o), b * F.h / r), f = 24,
      eng = Math.max(1, (this.quer ? 1.02 : 0.98) / (F.w / F.h)), d = hoch / (2 * Math.tan(f * rad / 2) * eng) * Math.exp(this.zoom);
    return mischLage(P, {
      r: d * Math.hypot(n.x, n.y),
      w: Math.atan2(n.y, n.x),
      z: d * n.z,
      t: [c.x, c.y, c.z],
      f,
      b: 0,
      fo: d,
      v: [0, ((o + u) / 2 - F.y) / F.h - 0.5],
      vs: 0,
      s: 1,
      q: 1.02
    }, klemm(this.nahK));
  }
  /** Ansicht des Kapitels wiederherstellen */
  heim() {
    this.start = this.abflug(null, !imSaal(this.kap[this.akt]));
    this.nahWeg();
    this.zoomAuf(0);
    this.zoomU = null;
    this.gerade(true);
  }
  /** Drehung (auf dem kürzesten Weg) und Versatz des Nutzers zurücknehmen */
  gerade(sofort) {
    const U = Math.PI * 2;
    const n = Math.round(this.dreh / U) * U;
    this.dreh -= n;
    this.dFolge -= n;
    this.dSoll = this.nSoll = this.schwung = 0;
    this.vSoll.set(0, 0, 0);
    if (!sofort) return;
    this.dreh = this.neig = this.drehV = this.neigV = this.dFolge = this.nFolge = 0;
    Object.assign(this.versatz, { x: 0, y: 0, z: 0, xV: 0, yV: 0, zV: 0 });
  }
  /** Rechte Maustaste: Kamera um dx, dy Pixel verschieben; was so weit weg ist wie der Blickpunkt, bleibt unter dem Zeiger */
  schiebe(dx, dy) {
    if (!this.pose) return;
    const K = this.A.B.K, m = 2 * weite(this.pose) * Math.tan(K.fov * rad / 2) / this.Hv, q = this.vq ||= new V();
    this.vSoll.addScaledVector(q.setFromMatrixColumn(K.matrixWorld, 0), -dx * m)
      .addScaledVector(q.setFromMatrixColumn(K.matrixWorld, 1), dy * m);
  }
  /** Versatz O kürzen: Das Gerät bleibt in Reichweite, die Kamera über dem Boden und in den Wänden der Szene (k.raum wie in imRaum) */
  halteNah(P, O) {
    const k = this.kap[this.akt], b = k.o && k.raum, q = this.vq ||= new V(), p = this.vp ||= new V();
    O.clampLength(0, this.weiten(k).fern * SCHUB);
    this.ort(P, this.dreh, this.neig, q);
    p.copy(q).add(O);
    if (b && k.raumIn) [p, q].forEach((x) => k.raumIn.worldToLocal(x));
    if (b) {
      p.x = klemm(p.x, Math.min(b[0], q.x), Math.max(b[1], q.x));
      p.y = klemm(p.y, Math.min(b[2], q.y), Math.max(b[3], q.y));
      p.z = Math.min(p.z, Math.max(b[4], q.z));
    }
    p.z = Math.max(p.z, Math.min(TIEF, q.z));
    if (b && k.raumIn) [p, q].forEach((x) => k.raumIn.localToWorld(x));
    O.subVectors(p, q);
  }
  /** Lage P samt Versatz des Nutzers */
  verschoben(P, dt) {
    const S = this.vSoll, O = this.versatz;
    if (!S.lengthSq() && O.lengthSq() < 1e-8) return P;
    this.halteNah(P, S);
    if (RUHIG) O.copy(S);
    else for (const a of ['x', 'y', 'z']) feder(O, a, S[a], misch(0.32, 0.11, this.zugK), dt);
    this.halteNah(P, O);
    return { ...P, t: [P.t[0] + O.x, P.t[1] + O.y, P.t[2] + O.z] };
  }
  /** Erlaubter Zoom [nah, fern] als Logarithmus zum Abstand der Ansicht, bei der das Zoomen begann; was die Idle-Kamera schon näher steht, zählt mit */
  grenzen(k) {
    const W = this.weiten(k), [a, b] = k.zoom || ZOOM, d = W.bei(this.zoomU ?? k.u) * Math.exp(this.idle.ln);
    const fern = Math.max(W.fern * 1.5, Math.min(W.fern * b, WEIT)); /* über WEIT hinaus würde die Bühne winzig */
    return [Math.min(0, Math.log(W.nah * a / d)), Math.min(Math.max(0, Math.log(fern / d)), k.wand ?? 9)];
  }
  /** Abstände entlang der Kameralagen; steigend = Zoomen läuft zuerst auf dem Weg vom Gerät zur Übersicht */
  weiten(k) {
    if (k.weiten && k.weiten.poses === k.poses) return k.weiten;
    const T = Array.from({ length: 25 }, (_, i) => weite(this.poseVon(k, i / 24)));
    const steigt = T[24] / T[0] > 1.2 && T.every((x, i) => !i || x >= T[i - 1] - 1e-4);
    const bei = (u) => {
      const x = klemm(u) * 24, i = Math.min(23, Math.floor(x));
      return misch(T[i], T[i + 1], x - i);
    };
    /* Bildweg in Grad je u; das Maximum der Nachbarn, danach geglättet: Das Tempo sinkt schon vor der schnellen Stelle, ohne Knick */
    const N = 48, L = Array.from({ length: N + 1 }, (_, i) => this.poseVon(k, i / N)), roh = Array.from({ length: N }, (_, i) => bildweg(L[i], L[i + 1]) * N);
    let G = roh.map((_, i) => Math.max(...roh.slice(Math.max(0, i - 2), i + 3)));
    for (let n = 0; n < 3; n++) G = G.map((x, i) => ((G[i - 1] ?? x) + 2 * x + (G[i + 1] ?? x)) / 4);
    const weg = (u) => {
      const x = klemm(klemm(u) * N - 0.5, 0, N - 1), i = Math.min(N - 2, Math.floor(x));
      return misch(G[i], G[i + 1], x - i);
    };
    return k.weiten = { poses: k.poses, T, steigt, bei, weg, nah: Math.min(...T), fern: Math.max(...T) };
  }
  /** Kameralage von Kapitel k beim Stand u, mit dem Zoom des Nutzers */
  gezoomt(k, u, zoom = this.zoom) {
    if ((this.zoomU == null && !zoom) || !k.poses.length) return this.poseVon(k, u);
    const W = this.weiten(k), v = k === this.kap[this.akt] ? this.zoomU ?? u : u, d = W.bei(v) * Math.exp(zoom);
    let P, f;
    if (W.steigt) {
      let a = 0, b = 1;
      if (d <= W.T[0]) b = 0;
      else if (d >= W.T[24]) a = 1;
      else for (let i = 0; i < 14; i++) {
        const m = (a + b) / 2;
        if (W.bei(m) < d) a = m;
        else b = m;
      }
      P = this.poseVon(k, d >= W.T[24] ? 1 : (a + b) / 2);
      f = d / weite(P);
    } else {
      P = this.poseVon(k, v);
      f = Math.exp(zoom);
    }
    return this.zumGeraet(k, { ...P, r: P.r * f, z: P.z * f, fo: P.fo * f, b: P.b / Math.max(1, f * f) }, d / (W.nah * (k.zoom || ZOOM)[0]));
  }
  /** Mitte des vorgestellten Geräts in der Welt; false, wenn das Kapitel keins zeigt */
  mitteVon(k, aus) {
    const lo = this.nahLo ||= new V(), hi = this.nahHi ||= new V(), q = this.nahQ ||= new V();
    lo.setScalar(1e9);
    hi.setScalar(-1e9);
    for (const { kind, E } of k.vorn?.punkte || []) if (kind.visible) for (const p of E) {
      q.copy(p).applyMatrix4(kind.matrixWorld);
      lo.min(q);
      hi.max(q);
    }
    if (lo.x > hi.x) return false;
    aus.addVectors(lo, hi).multiplyScalar(0.5);
    return true;
  }
  /** Ganz nah (naehe 1 = Anschlag) führt der Zoom auf das vorgestellte Gerät zu (Kapitel-Feld nah(ziel) nennt einen anderen Punkt) */
  zumGeraet(k, P, naehe) {
    const s = sanft(anteil(-Math.log(naehe), -0.75, 0));
    if (s <= 0 || (!k.vorn?.punkte && !k.nah)) return P;
    const c = this.nahP ||= new V();
    if (k.nah) k.nah(c);
    else if (!this.mitteVon(k, c)) return P;
    return { ...P, t: P.t.map((x, i) => misch(x, c.getComponent(i), s)), fo: misch(P.fo, Math.hypot(P.r, P.z), s) };
  }
  /** Scrollhöhe, an der Kapitel i ruhig steht */
  ruhe(i, u = 0.12) {
    const k = this.kap[i];
    return this.anfang + (k.s + (i ? misch(Math.max(k.xa, 0.22), k.xb - 0.08, u) : 0)) * this.H;
  }
  poseVon(k, u) {
    const P = typeof k.o?.kamera === 'function' ? null : k.poses;
    if (!P.length) return null;
    if (P.length === 1) return P[0];
    const x = klemm((u - (k.u0 || 0)) / (1 - (k.u0 || 0))) * (P.length - 1);
    return kurve(P, x);
  }
  /** Drehung durch den Nutzer: auf der Bühne ganz herum (dreh: 'rund', mit Nachlauf), in Räumen mit Wänden höchstens ±dreh.
   *  Das nächste Kapitel beginnt wieder mit seiner eigenen Ansicht (gerade). */
  wenden(dt, weg) {
    const j = this.kap[this.akt], D = j?.dreh ?? (j?.raum ? 0.9 : 'rund'), rund = D === 'rund', U = Math.PI * 2;
    if (rund) {
      if (!this.zieht && this.schwung) {
        this.dSoll += this.schwung * dt;
        this.schwung *= Math.exp(-2.4 * dt);
        if (Math.abs(this.schwung) < 0.004) this.schwung = 0;
      }
      this.nSoll = klemm(this.nSoll, -0.62, 0.5);
      this.frei360 = true;
      return;
    }
    if (this.frei360) {
      const n = Math.round(this.dSoll / U) * U;
      this.dSoll -= n;
      this.dreh -= n;
      this.dFolge -= n;
      this.schwung = 0;
      this.frei360 = false;
    }
    if (!this.zieht) {
      const f = Math.exp(-Math.min(1, weg) * 5);
      this.dSoll *= f;
      this.nSoll *= f;
    }
    const eng = (x, m) => (Math.abs(x) <= m
      ? x
      : this.zieht ? klemm(x, -m, m) : Math.sign(x) * Math.max(m, Math.abs(x) * Math.exp(-3 * dt)));
    this.dSoll = eng(this.dSoll, D);
    this.nSoll = eng(this.nSoll, D * 0.4);
  }
  schritt(dt) {
    this.ablauf(dt);
    const alt = this.g, z = this.soll();
    if (RUHIG || (this.quer && this.weiter) || Math.abs(z - this.g) > 3) {
      if (Math.abs(z - this.g) > 3) this.sprung();
      this.g = z;
      this.gV = 0;
    } else feder(this, 'g', z, 0.2, dt);
    if (Math.abs(z - this.g) < 0.0004 && Math.abs(this.gV) < 0.004) this.g = z;
    const g = this.g;
    let akt = 0;
    this.wenden(dt, Math.abs(g - alt));
    this.kap.forEach((k, i) => {
      const x = g - k.s, letzt = i === this.kap.length - 1, w = this.quer && k.bis && this.weiter, vorher = k.u;
      k.x = x;
      k.u = anteil(x, k.xa, k.xb);
      /* Kapitel, das von selbst stehen bleibt: Der Rest zieht beim Kommen (d) und Gehen nicht im Schnelldurchlauf vorbei */
      if (w && w.i !== i) k.u = vorher ?? 0;
      else if (w?.d) k.u = Math.min(k.u, k.bis);
      if (x >= -0.03) akt = i;
      k.te = (i ? stufe(x, 0.03, 0.2) : 1) * (letzt ? 1 : 1 - stufe(x, k.L - this.weg[0], k.L - this.weg[1]));
      k.e = (i ? stufe(x, -this.her, 0.16) : 1) * (letzt ? 1 : 1 - stufe(x, k.L - this.her, k.L + 0.16));
      if (RUHIG) {
        k.u = k.ruhe ?? 0.5;
        k.te = i === akt && x >= -0.03 && (letzt || x < k.L - 0.03) ? 1 : 0;
        k.e = k.te;
      }
    });
    if (akt !== this.akt && !this.quer) {
      this.gerade();
      this.vorFlaeche(null);
    }
    this.akt = akt;
    this.mitlaufen();
  }
  /** Breit: Seite unsichtbar mitscrollen. Scrollt etwas anderes (Suche im Text, Zurück-Taste), folgt die Regie dorthin */
  mitlaufen() {
    if (!this.quer) {
      this.weiter = null;
      return;
    }
    if (!this.weiter) this.halte(this.akt, this.kap[this.akt].u || 0);
    else if (this.sollY != null && Math.abs(scrollY - this.sollY) > 4 && !this.A.anhalten) {
      const g = klemm((scrollY - this.anfang) / this.H, 0, this.ende);
      let i = 0;
      this.kap.forEach((k, j) => { if (g - k.s >= -0.03) i = j; });
      if (i !== this.weiter.i) this.fahre(i, false);
    }
    const y = this.anfang + this.g * this.H;
    if (Math.abs(scrollY - y) > 0.6) scrollTo({ top: y, behavior: 'instant' });
    this.sollY = scrollY;
  }
  /** Um wie viele Pixel das Bild nach rechts muss, damit kein Gerät in die Textspalte ragt (Kapitel-Feld rand = Zusatz als Anteil der freien Breite) */
  abstand(cam, W) {
    const F = this.frei, p = this.hp ||= new V(), O = this.versatz, bei = (q) => (q.project(cam).x * 0.5 + 0.5) * W;
    /* Verschiebt der Nutzer das Bild, zählt der Platz ohne seinen Versatz; sonst rückte es ihm entgegen */
    const weg = O.lengthSq() ? bei(p.copy(this.blick).sub(O)) - bei(p.copy(this.blick)) : 0;
    this.links = klemm(weg / (W * 0.2)); // 1 = Gerät hinter den Text geschoben
    let s = 0;
    for (const k of this.kap) {
      const a = k.vorn;
      if (!a?.punkte || k.te < 0.01) continue;
      let l = Infinity;
      for (const { kind, E } of a.punkte)
        if (kind.visible)
          for (const q of E) l = Math.min(l, bei(p.copy(q).applyMatrix4(kind.matrixWorld)));
      s = Math.max(s, k.te * klemm(F.x + (k.rand || 0) * F.w - l + weg, 0, W * 0.12));
    }
    return s;
  }
  /** Standort der Kamera: Pose P, vom Nutzer um d gedreht und um n geneigt */
  ort(P, d, n, p) {
    const w = P.w - this.mx * 0.045 + d,
      zz = P.z + this.my * 0.045 * P.r,
      L = Math.hypot(P.r, zz),
      h = Math.atan2(zz, P.r),
      hh = n ? klemm(h + n, Math.min(h, 0.06), Math.max(h, 1.35)) : h,
      rr = L * Math.cos(hh);
    return p.set(P.t[0] + Math.cos(w) * rr, P.t[1] + Math.sin(w) * rr, P.t[2] + L * Math.sin(hh));
  }
  /** Halb herum: Drehpunkt rückt zur Tischmitte und die Kamera weiter weg, sonst liefe sie auf der Rückseite durch den Arm */
  herum(P) {
    const s = this.frei360 ? Math.sin(this.dreh / 2) ** 2 : 0, ab = Math.hypot(P.t[0], P.t[1]);
    if (s < 1e-4 || ab < 0.35) return P;
    const f = 1 + s * 0.9 * ab / Math.max(0.4, P.r);
    return { ...P, t: [P.t[0] * (1 - 0.5 * s), P.t[1] * (1 - 0.5 * s), P.t[2]], r: P.r * f, z: P.z * f, fo: P.fo * f };
  }
  /** Steht die Kamera in den Wänden der Szene? k.raum = [x0, x1, y0, y1, z1] in den Koordinaten von k.raumIn (bewegte Halle) oder der Welt; luft = Abstand davor (m); bei = Standort, der auf jeden Fall gilt */
  drinnen(P, d, n, luft = 0, bei) {
    const k = this.kap[this.akt], b = k.raum, q = this.ort(P, d, n, this.rq ||= new V()), e = 0.01;
    if (k.raumIn) k.raumIn.worldToLocal(q);
    if (b.ecke) { // hinten links ist die Wand rund (laborwand.js)
      const w = (p) => Math.hypot(Math.min(0, p.x - b[0] - b.ecke), Math.max(0, p.y - b[3] + b.ecke));
      if (w(q) > Math.max(b.ecke - luft, bei ? w(bei) + e : 0)) return false;
    }
    const u = (i, v) => (bei ? Math.min(b[i] + luft, v - e) : b[i] + luft), o = (i, v) => (bei ? Math.max(b[i] - luft, v + e) : b[i] - luft);
    return q.x > u(0, bei?.x) && q.x < o(1, bei?.x) && q.y > u(2, bei?.y) && q.y < o(3, bei?.y) && q.z < o(4, bei?.z);
  }
  /** Größter Anteil 0…1, bei dem f noch gilt */
  bis(f) {
    if (f(1)) return 1;
    let a = 0, z = 1;
    for (let i = 0; i < 20; i++) {
      const m = (a + z) / 2;
      if (f(m)) a = m;
      else z = m;
    }
    return a;
  }
  /** Drehung an den Wänden begrenzen. Begrenzt wird das Ziel: Die Kamera rollt vor der Wand aus, statt anzustoßen; ist = auch die Drehung selbst (nur noch Absicherung) */
  imRaum(P, ist) {
    const k = this.kap[this.akt];
    if (!Array.isArray(k?.raum) || !k.o) return;
    const frei = this.ort(P, 0, 0, this.rb ||= new V()), teil = (D, N, luft) => {
      const n = this.bis((x) => this.drinnen(P, 0, N * x, luft, frei));
      return [this.bis((x) => this.drinnen(P, D * x, N * n, luft, frei)), n];
    };
    if (k.raumIn) k.raumIn.worldToLocal(frei);
    if (!ist) {
      if (Math.abs(this.dSoll) + Math.abs(this.nSoll) < 1e-3) return;
      const [d, n] = teil(this.dSoll, this.nSoll, 0.04);
      this.dSoll *= d;
      this.nSoll *= n;
    } else if (Math.abs(this.dreh) + Math.abs(this.neig) > 1e-3) {
      const [d, n] = teil(this.dreh, this.neig, 0);
      this.dreh *= d;
      this.neig *= n;
    }
  }
  /** Rausfahren endet vor den Wänden: Begrenzt wird das Ziel des Zooms, gerechnet an der ungefilterten Ansicht. An der gefilterten schaukelte sich die Kamera an der Wand auf */
  zoomImRaum() {
    const k = this.kap[this.akt];
    if (k) k.wand = null;
    if (!Array.isArray(k?.raum) || !k.o || this.start || this.zSoll <= 0.01) return;
    const a = this.bis((x) => this.drinnen(this.gezoomt(k, k.u, this.zSoll * x), this.dreh, this.neig, 0.04));
    if (a < 1) k.wand = this.zSoll = this.zSoll * a;
  }
  /** Absicherung für die Zeit, in der die Kamera ihrem Ziel noch nachläuft */
  vorWand(P) {
    const k = this.kap[this.akt];
    if (!Array.isArray(k?.raum) || !k.o || this.zoom <= 0.01) return P;
    const M = (f) => ({ ...P, r: P.r * f, z: P.z * f, fo: P.fo * f }), klein = Math.exp(-this.zoom), f = this.bis((x) => this.drinnen(M(misch(klein, 1, x)), this.dreh, this.neig));
    return f < 1 ? M(misch(klein, 1, f)) : P;
  }
  /** Schärfe: liegt auf dem Gerät des Kapitels. Bewegt der Besucher den Arm, bekommt der sie mit; in Ruhe bleibt er erkennbar */
  schaerfe(P, dt, cam) {
    const { A } = this, N = A.B.nach, k = this.kap[this.weiter?.i ?? this.akt], S = this.sch ||= { arm: 0, fern: 0 }, m = this.sm ||= new V(), n = this.sn ||= new V(), r = this.sr ||= new V(),
      geraet = P.b > 0 && !!A.F && !imSaal(k) && this.mitteVon(k, m), faehrt = geraet && A.F.v > 0.02 && A.zeit - A.letzte < 3 && !this.start ? 1 : 0, sofort = this.hart || S.f == null;
    let f = P.fo, tief = 0, arm = 0;
    if (sofort) Object.assign(S, { arm: faehrt, armV: 0, fern: 0, fernV: 0 });
    feder(S, 'arm', faehrt, faehrt ? 0.45 : 0.9, dt);
    feder(S, 'fern', +!!this.start, 0.35, dt);
    if (geraet) {
      cam.getWorldDirection(r);
      tief = n.subVectors(m, cam.position).dot(r);
      arm = n.subVectors(A.arm.spitze, cam.position).dot(r);
      /* Entfernung, in der beide gleich scharf sind: 2·a·b / (a + b) */
      f = misch(misch(tief, 2 * tief * arm / (tief + arm), S.arm), P.fo, this.idle.los);
    }
    if (sofort) Object.assign(S, { f, fV: 0 });
    N.fokus = feder(S, 'f', f, 0.3, dt);
    /* in Ruhe ist der Arm höchstens 30 % weich, beim Fahren ganz scharf; unterwegs ist die Blende fast zu: Nichts verschwimmt, während das Bild sich dreht */
    let b = geraet ? misch(Math.min(P.b, 0.0012 * arm / Math.max(0.05, Math.abs(arm - S.f))) * misch(1, 0.12, klemm(S.arm)), P.b, this.idle.los) : P.b;
    b *= misch(1, geraet ? 0.45 : 0.12, klemm(S.fern));
    if (sofort) Object.assign(S, { b, bV: 0 });
    N.blende = Math.max(0, feder(S, 'b', b, 0.25, dt));
  }
  /** Nach einem Schnitt: aus etwas größerem Abstand in die Ansicht rollen, die Bewegung läuft schon beim Aufblenden */
  ankommen(P, dt) {
    const S = this.ankunft;
    if (!S) return P;
    S.t += dt / ANKUNFT[1];
    if (S.t >= 1 || this.weiter?.fertig) {
      this.ankunft = null;
      return P;
    }
    const f = 1 + ANKUNFT[0] * (1 - S.t) ** 3;
    return { ...P, r: P.r * f, z: P.z * f, fo: P.fo * f };
  }
  /** Worauf die Idle-Kamera schaut (idle.js): Ort in m oder null. Ein Kapitel kann ihn selbst nennen: geschehen(v) = dort geschieht gerade etwas, sonst null · probt() = { arm, F } eines zweiten Arms, solange der sich bewegt */
  punkt(name) {
    const { A } = this, k = this.kap[this.akt], v = this.im ||= new V();
    if (name === 'geraet') return this.mitteVon(k, v) ? v.toArray() : null;
    if (name === 'geschehen' && (k.o?.geschehen || k.nah)?.(v)) return v.toArray();
    /* Greifer: halb die Spitze, halb der nächste Halt seiner Fahrt, so ist die Kamera schon dort, wenn er ankommt. Etwas unter der Spitze, damit die Teile auf dem Tisch mit im Bild sind */
    const { arm: { spitze: s }, F: { plan: F } } = k.o?.probt?.() || A, n = F?.liste.slice(F.i, F.i + 2).findLast((q) => q.p)?.p || s;
    const g = [(s.x + n.x) / 2, (s.y + n.y) / 2, 0.05 + 0.42 * (s.z + n.z)];
    return name === 'arm' ? FUSS.map((y, i) => misch(y, g[i], 0.4)) : g; // arm: geht mit dem Greifer mit, aber nur ein Stück, so bleibt der ganze Arm im Bild
  }
  /** Ansicht des Besuchers als eine Zahl: Ändert sie sich zwischen zwei Bildern, hat er gedreht, geneigt, gezoomt oder verschoben */
  ansicht() { return this.dSoll + 3 * this.nSoll + 7 * this.zSoll + 11 * this.vSoll.x + 13 * this.vSoll.y + 17 * this.vSoll.z; }
  /** Was der Besucher gedreht und verschoben hat, nimmt die Idle-Kamera langsam zurück: auf dem kürzesten Weg, höchstens 9° je Sekunde */
  zurueck(dt) {
    const U = 2 * Math.PI, S = this.vSoll;
    if (!this.rueck) {
      if (Math.abs(this.dSoll) + Math.abs(this.nSoll) + S.length() < 1e-3) return;
      const n = Math.round(this.dSoll / U) * U;
      this.dSoll -= n;
      this.dreh -= n;
      this.dFolge -= n;
      this.rueck = { x: 1, d: this.dSoll, n: this.nSoll, v: S.clone(), zeit: Math.max(4.2, Math.abs(this.dSoll) / rad / 10) };
    }
    const R = this.rueck, x = kette(R, 'x', 0, R.zeit, dt), y = x < 1e-3 ? 0 : x;
    this.dSoll = R.d * y;
    this.nSoll = R.n * y;
    S.copy(R.v).multiplyScalar(y);
    if (!y) this.rueck = null;
  }
  /** Erzählt das Kapitel aus einer einzigen Lage (höchstens 3° und 3 % Unterschied)? Dann filmt die Idle-Kamera von Anfang an nach Drehbuch, sonst stünde das Bild bis zu einer Minute still */
  steht(k) {
    const [P, ...R] = k.poses;
    return k.fest ??= R.every((Q) => Math.abs(winkelnah(Q.w, P.w) - P.w) < 3 * rad && Math.abs(weite(Q) / weite(P) - 1) < 0.03 && Math.hypot(...Q.t.map((x, i) => x - P.t[i])) < 0.03);
  }
  /** Idle-Kamera (idle.js), sobald die Kamera im Kapitel angekommen ist: Fährt das Kapitel seine Kamera beim Erzählen selbst, atmet sie nur leicht darum herum, danach läuft das Drehbuch.
   *  Bedient der Besucher etwas, verändert er die Ansicht oder zeigt er auf einen Griff, bleibt sie weich stehen, wo sie ist, und filmt danach weiter (User 2027-01-01: beim Bedienen ruhig) */
  schwebe(P, dt) {
    const { A, idle } = this, k = this.kap[this.akt], m = A.maus, ruht = A.zeit - m.t, an = this.quer && !!this.weiter && (!k.schwenkt || this.weiter.fertig) && this.weiter.t !== 0 && !this.start && !this.ankunft && !RUHIG && !A.anhalten;
    if (this.zieht || this.ansicht() !== this.sicht) {
      this.hand = A.zeit;
      this.rueck = null;
    }
    const halt = A.zeit - this.hand < 3 || Math.abs(this.zoom) > 0.02 || this.nah || A.pause || m.unten || (m.da && ruht < (m.griff ? 8 : k.zeiger ? 6.2 : 0)) || A.zeit - A.letzte < 3 || k.o?.haelt?.(),
      art = !an ? 'heim' : halt ? 'halt' : 'frei';
    if (art === 'frei') this.zurueck(dt * idle.m);
    this.art = art;
    return idle.lage(P, { art, k, schluss: this.steht(k) || Math.abs(k.u - (k.bis ?? 1)) < 0.03, punkt: (name) => this.punkt(name) }, dt);
  }
  /** Der ganze Arm bleibt im Bild (User 2026-12-25): Reckt er sich höher als beim Ausmessen des Drehbuchs, rückt das Bild der Idle-Kamera weich nach unten. cam = letztes Bild → Anteil der freien Höhe */
  armFrei(cam, dt) {
    const p = this.ap ||= new V(), o = this.ao ||= new V(), { glied } = this.A.arm;
    let ziel = this.art === 'halt' ? this.tiefer : 0;
    if (this.art === 'frei' && this.idle.auf > 0.01) {
      o.setFromMatrixColumn(cam.matrixWorld, 1).multiplyScalar(DICK);
      const y = Math.max(...HOCH.map((n) => p.setFromMatrixPosition(glied[n].matrixWorld).add(o).project(cam).y));
      ziel = klemm(this.tiefer + (this.kopf - (0.5 - y / 2) * this.Hv) / this.frei.h, 0, 0.12);
    }
    return kette(this, 'tiefer', ziel, ziel > this.tiefer ? 1.6 : this.art === 'heim' ? 3 : 20, dt); // langsam zurück: Der Arm kommt gleich wieder dorthin, sonst pumpte das Bild
  }
  kamera(dt) {
    this.A.B.nach.fahrt = this.start && !RUHIG ? Math.sin(Math.PI * klemm(this.start.t)) ** 2 * klemm(this.start.dauer / 4) : 0; // Rand dunkelt unterwegs leicht ab, der Blick bleibt in der Mitte
    const K = this.kap, g = this.g, B = this.A.B, cam = B.K;
    this.rahmen(dt);
    let P = null;
    for (let i = 0; i < K.length; i++) {
      const k = K[i], a = k.s + k.xa, b = k.s + k.xb;
      if (g <= b || i === K.length - 1) {
        if (g >= a || i === 0 || RUHIG || this.ankunft) P = this.gezoomt(k, RUHIG ? k.ruhe ?? 0.5 : klemm((g - a) / Math.max(0.01, b - a)));
        else {
          const v = K[i - 1], vb = v.s + v.xb, t = (g - vb) / (a - vb), h = k.poses[0]?.hub ?? 0.1;
          P = mischLage(this.poseVon(v, 1), this.poseVon(k, 0), sanft(t));
          const s = Math.sin(Math.PI * t) ** 2;
          P.r *= 1 + s * h;
          P.z += s * h * 0.5;
        }
        break;
      }
    }
    if (!P) return;
    /* Kapitelwechsel: eine einzige weiche Fahrt von dort, wo die Kamera gerade steht, bis zur Ansicht des neuen Kapitels */
    if (this.start) {
      const S = this.start, w = this.quer && this.weiter;
      S.t += dt / S.dauer;
      if (S.t >= 1) this.start = null;
      else {
        if (w) P = this.gezoomt(K[w.i], K[w.i].u) || P;
        const s = S.t * S.dauer, bogen = Math.sin(Math.PI * fahrt(S.t)) ** 2 * (S.hub || 0);
        /* Der Endfilter hinkt nach: Sein Ziel eilt um genau so viel voraus, dass die Kamera ihr Tempo ohne Ruck behält */
        const n = Math.exp(-3 * s), T = this.filterzeit();
        P = (S.rund ? schwenk : mischLage)(S.V ? auslauf(S.P, S.V, (1 - n) / 3 + T * n * (1 - 0.75 * T)) : S.P, P, fahrt(S.t));
        P.r *= 1 + bogen;
        P.z += bogen * 0.5;
      }
    }
    P = this.schwebe(this.ankommen(P, dt), dt);
    if (RUHIG || !this.filter) this.filter = ansatz(P);
    else P = schleife(this.filter, P, this.filterzeit(), dt);
    const m = this.A.maus, ruhig = RUHIG ? 0 : 1;
    feder(this, 'mx', m.x * ruhig, 0.75, dt);
    feder(this, 'my', m.y * ruhig, 0.75, dt);
    this.imRaum(P);
    this.zugK = nach(this.zugK, +!!this.zieht, 7, dt);
    const zeit = misch(0.34, 0.17, this.zugK);
    this.dFolge = nach(this.dFolge, this.dSoll, 24, dt); // ungleichmäßige Mausereignisse verschleifen
    this.nFolge = nach(this.nFolge, this.nSoll, 24, dt);
    feder(this, 'dreh', this.dFolge, zeit, dt);
    feder(this, 'neig', this.nFolge, zeit, dt);
    this.zoomImRaum();
    if (RUHIG) this.zoom = this.zSoll;
    else {
      this.zFolge = nach(this.zFolge, this.zSoll, this.zZeit < 0.2 ? 50 : 16, dt); // Rasten des Mausrads verschleifen
      feder(this, 'zoom', this.zFolge, this.zZeit, dt);
    }
    if (Math.abs(this.zSoll - this.zoom) < 1e-4 && Math.abs(this.zoomV) < 1e-3) this.zoom = this.zSoll;
    P = this.mitFlaeche(this.vorWand(this.herum(P)), dt);
    this.imRaum(P, true);
    P = this.verschoben(P, dt);
    this.ort(P, this.dreh, this.neig, cam.position);
    this.auge = cam.position;
    this.blick ||= new V();
    this.blick.set(...P.t);
    cam.lookAt(this.blick);
    const F = this.frei,
      W = innerWidth,
      H = this.Hv,
      hr = F.h,
      form = F.w / F.h,
      eng = Math.max(1, (this.quer ? P.q : 0.98) / form) * (this.quer ? 1 : P.s),
      tf = Math.tan(P.f * rad / 2) * (H / hr) * eng;
    cam.fov = klemm(2 * Math.atan(tf) / rad, 5, 100);
    const mx = F.x + F.w * (0.5 + P.v[0] + (this.quer ? 0 : P.vs)), my = F.y + F.h * (0.5 + P.v[1] + this.armFrei(cam, dt));
    cam.setViewOffset(W, H, W / 2 - mx, H / 2 - my, W, H);
    cam.updateMatrixWorld();
    const sch = this.quer ? this.abstand(cam, W) * sanft(1 - klemm(this.idle.los * 3)) : 0; // schwenkt die Idle-Kamera vom Gerät weg, darf es hinter den Text laufen
    if (this.schub == null || RUHIG) this.schub = sch;
    else feder(this, 'schub', sch, 0.4, dt);
    if (this.schub > 0.01) cam.setViewOffset(W, H, W / 2 - mx - this.schub, H / 2 - my, W, H);
    this.schaerfe(P, dt, cam);
    /* Tempo der Kamera merken: ein Kapitelwechsel mitten in der Bewegung nimmt es mit */
    const Q = this.alt, d = 1 / dt;
    this.tempo = Q && dt > 0 ? {
      r: (P.r - Q.r) * d,
      w: (winkelnah(P.w, Q.w) - Q.w) * d,
      z: (P.z - Q.z) * d,
      t: P.t.map((x, j) => (x - Q.t[j]) * d),
      f: (P.f - Q.f) * d,
      fo: (P.fo - Q.fo) * d,
      v: P.v.map((x, j) => (x - Q.v[j]) * d)
    } : null;
    const T = this.tempo;
    this.rollt = !!T && Math.abs(T.r) + Math.abs(T.w) + Math.abs(T.z) + Math.abs(T.t[0]) + Math.abs(T.t[1]) + Math.abs(T.t[2]) > 4e-3; // „Bewegung anhalten“ zeichnet so lange weiter
    this.alt = this.pose = P;
    this.sicht = this.ansicht();
  }
}
