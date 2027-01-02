// Kamerafahrt durch einen gemeinsamen Raum (Rechenkern ohne three.js, Test tests/worldpath.test.js).
//
// Grundsatz (User 01.01.2027: „alle Kamerafahrten zwischen den Kapiteln und die Übergänge sollen realistisch und optisch sauber
// und korrekt sein“): im Sonnensystem zeigen alle Stationen denselben Raum, nur in eigenem Maßstab und Achsenkreuz (Raumstation:
// Flugrichtung und Erdmitte, Mond: gebunden gedreht). Eine Reise durch solche Stationen ist darum EINE Fahrt EINER Kamera:
// Abstand, Blickpunkt und Drehung sind einmal festgelegt, jede Station rechnet sie nur in ihr eigenes Maß um. Planet, Sonne, Licht
// und Sterne stehen so in beiden Bildern an derselben Stelle, auch während der Überblendung. Vorher hatte jede Station ihre eigene
// Kamera: ISS → Hubble zeigte zwei Erden zugleich, beim Anflug sprangen Tag- und Nachtseite, Mars stand plötzlich woanders.
//
// Koordinate s wie in flightpath.js: 0 = Start, n = Ziel, ganzzahlig = Station erreicht. Lauf = zusammenhängende Etappen p … r mit
// gemeinsamem Raum; alle Größen stehen im Maß der obersten Station des Laufs (top), dort kehrt die Fahrt um.
import { add, sub, mul, len, clamp, qMul, qInv, qRot, qSlerp, qAngle, back, smoother, clearFrame } from './flightmath.js';

// fit = Scheitel mindestens so viel × Strecke zwischen Abflug und Ziel (beide im Bild) · hub = Scheitel mindestens so viel × Abstand
// des Blickpunkts von der Mitte der Station (sie bleibt im Bild) · low = Kind liegt „dicht über dem Körper“, wenn näher als low × Radius:
// dort erst steigen, dann drehen, dann sinken · out = Abstand in Körperradien, ab dem gedreht werden darf · hold = Anteil der Etappe,
// in dem die Kamera dafür oben bleibt (wird bei Bedarf länger) · room = Scheitel so viele e-fache über einer durchflogenen Station · soft = Rundung der Knicke im Zoom (Anteil einer Etappe) ·
// keep = Kamera mindestens so viele Körperradien von der Mitte weg · fade = Überblendung zwischen diesen Abständen (e-fache über der
// Heimpose der inneren Station) · see = Zoom zählt nur, soweit man ihn sieht: kleinster Anteil im leeren Raum ·
// seen = Größe im Bild (rad), zwischen der ein Gegenstand von „nur noch ein Punkt“ bis „voll sichtbar“ zählt (enger: die Kamera ruckt an) ·
// turn, pan = Gewicht von Drehung (je rad) und Schwenk gegen den Zoom (je e-fach) im Zeitplan · speed = e-fache je Sekunde · swing = Umkehr des Zooms höchstens (e-fache je s²) ·
// time = kürzeste und längste Fahrt (s), dazu das Anfahren und Abbremsen (CALM in main.js)
export const WORLD = { fit: 1.15, hub: 1.6, low: 2.2, out: 1.25, hold: [0.18, 0.28, 0.38, 0.48], room: 1.25, soft: 0.3, keep: 1.12, fade: [1, 2.3], see: 0.3, seen: [0.0015, 0.06], turn: 7, pan: 1.3, speed: 2.4, swing: 5, time: [2.6, 8.5], steps: 240 };

// Rampe: 0 vor dem Knick, x danach, dazwischen (±d) weich bis zur zweiten Ableitung
const ramp = (x, d) => { if (x <= -d) return 0; if (x >= d) return x; const t = (x / d + 1) / 2, t4 = t * t * t * t; return d * 2 * t4 * (t * t - 3 * t + 2.5); };
const bell = (u) => (u <= 0 || u >= 1 ? 0 : (4 * u * (1 - u)) ** 2);
const ID = [0, 0, 0, 1];

// S[i] = { T, d, q, c, body, ref } wie in planPath (c = Mitte, ref = Abstand der Heimpose), legs[j].world = { k, a, r, c }:
// innen = r · (außen − a) · k + c (a = Ort des Kindes außen, c = seine Mitte innen, r = Drehung der Achsen, k = Maßstab).
// S[r].land(q) = freie Landung: Lage nach der Blickrichtung, aus der die Kamera kommt (Sonnensystem: kein Kreisen am Ziel).
// Grenzt der Lauf an andere Etappen (Sonnensystem ↔ Milchstraße), behält die Kamera dort ihre Lage, und der Zoom läuft mit L je
// Etappe weiter (L = ln Zoom je Etappe außerhalb des Laufs). Setzt S[i].q der freien Stationen
export function planRun(S, legs, p, r, L) {
  const n = legs.length, ln = Math.log;
  let top = p;
  while (top < r && !legs[top].down) top++;
  const K = new Array(n + 1).fill(0);                                  // ln Maßstab: oberste Station → Station i
  for (let i = top - 1; i >= p; i--) K[i] = K[i + 1] + ln(legs[i].world.k);
  for (let i = top + 1; i <= r; i++) K[i] = K[i - 1] + ln(legs[i - 1].world.k);
  const rot = (i) => { let q = ID; for (let j = top - 1; j >= i; j--) q = qMul(legs[j].world.r, q); for (let j = top; j < i; j++) q = qMul(legs[j].world.r, q); return q; };
  const ends = (i) => i === 0 || i === n;
  const node = (i) => (ends(i) ? S[i].T : S[i].c);                     // Blickpunkt an der Station: Start/Ziel ihr Blick, sonst ihre Mitte
  const leg = (j) => { const down = legs[j].down; return { j, m: legs[j].world, o: down ? j : j + 1, c: down ? j + 1 : j, dir: down ? 1 : -1 }; };
  const off = (g) => mul(qRot(qInv(g.m.r), sub(node(g.c), g.m.c)), 1 / g.m.k);   // Blickpunkt des Kindes, von seinem Anker aus, in der äußeren Station
  // Kind dicht über dem Körper (Raumstation); liegt es in seiner Mitte, ist es der Körper selbst (Sonne)
  const low = (g) => { const b = S[g.o].body, h = b ? len(sub(g.m.a, b.c)) / b.r : 0; return h > 0.5 && h < WORLD.low; };
  const turning = top > p && top < r, A = turning ? leg(top - 1) : null, B = turning ? leg(top) : null;

  // ---------- Drehung: von der Lage am Start zur Lage am Ziel, eine Richtung ----------
  // frei vom Körper: steht er auf dem Weg (Blick von unten auf die Raumstation), dreht die Kamera zuerst bzw. zuletzt das kleinste Stück
  const clean = (q, g) => { const w = qMul(rot(g.o), q), f = clearFrame(w, add(g.m.a, off(g)), S[g.o].body); return f === w ? q : qMul(qInv(rot(g.o)), f); };
  // free = ohne dieses Ausweichen: der gerade Weg gilt zuerst, damit die Kamera nicht weg- und wieder zurückdreht (Sonne)
  const qp = S[p].q, qr = S[r].q;
  const turns = (free) => {
    let K0 = p > 0 ? null : qMul(qInv(rot(p)), qp), K1 = K0 && top > p && !free ? clean(K0, leg(p)) : K0;
    S[r].q = r < n ? qMul(rot(r), K1) : S[r].land ? S[r].land(qMul(rot(r), K1 || qr)) : qr;
    const K3 = qMul(qInv(rot(r)), S[r].q), K2 = top < r && !free ? clean(K3, leg(r - 1)) : K3;
    if (p > 0) { K0 = K1 = K2; S[p].q = qMul(rot(p), K2); }
    return [K0, K1, K2, K3];
  };

  const build = ([K0, K1, K2, K3], hold, lift) => {
    const angle = qAngle(K1, K2);
    // ---------- Abstand: ln d im Maß der obersten Station, Streckenzug mit weichen Knicken ----------
    const D = (i) => ln(S[i].d) - K[i];
    const both = (g) => ln(WORLD.fit * len(sub(add(g.m.a, off(g)), node(g.o)))) - K[g.o] + lift;   // so weit weg, dass Kind und Blickpunkt der äußeren Station im Bild sind
    let peak = null, Ltop = D(top);
    // nur durchflogene Station: gleich so weit weg bleiben, dass auch das Kind im Bild ist – nie auf sie zu und wieder zurück
    // (Mond → Sonne an der Erde, Milchstraße → Uranus am Sonnensystem)
    const level = (i) => (i === top && turning ? Ltop : ends(i) ? D(i) : Math.max(D(i), both(leg(i < top || i === r ? i - 1 : i))));
    const above = (i) => level(i) + (ends(i) ? 0.7 : WORLD.room);       // Scheitel so weit über der Station darunter, dass die Überblendung Platz hat
    if (turning) {
      const a = add(A.m.a, off(A)), b = add(B.m.a, off(B)), sep = len(sub(a, b)), mid = mul(add(a, b), 0.5);
      Ltop = Math.max(ln(WORLD.fit * sep), ln(WORLD.hub * len(sub(mid, S[top].c)) + 1e-9), above(top - 1), above(top + 1)) + lift;
      if (S[top].body && (low(A) || low(B))) Ltop = Math.max(Ltop, ln(0.7 * S[top].body.r));
    }
    const knots = [], put = (s, l, flat = false) => knots.push([s, l, flat]);
    for (let i = p; i <= r; i++) put(i, level(i));
    for (let j = p; j < r; j++) {
      const g = leg(j), at = knots.find((k) => k[0] === g.o), Lc = D(g.c), Lp = both(g);
      // Start dicht an einem Planeten, Ziel weit weg (Erde → Mond, Erde → James Webb): erst zurück, bis beide im Bild sind
      if (!(turning && g.o === top) && Lp > at[1] + 0.05 && Lp > Lc + 0.3) { const x = clamp((Lp - at[1]) / (2 * Lp - at[1] - Lc), 0.12, 0.6); put(g.o + g.dir * x, Lp); if (!peak) peak = {}; peak[j] = g.o + g.dir * x; }
      else if (low(g) && angle > 0.25 && g.o === top) put(g.o + g.dir * hold, at[1], true);   // fliegt sie höher hinaus, dreht sie dort: kein Halt unterwegs
    }
    knots.sort((a, b) => a[0] - b[0]);
    const want = knots.map((k) => k[1]);
    let first, corners;
    const lam = (s) => { let v = knots[0][1] + first * (s - knots[0][0]); for (const c of corners) v += c.m * ramp(s - c.s, c.d); return v; };
    const bend = () => {
      const slopes = knots.slice(1).map((k, i) => (k[1] - knots[i][1]) / (k[0] - knots[i][0]));
      first = p > 0 ? -L : slopes[0];
      const all = [first, ...slopes, r < n ? L : slopes[slopes.length - 1]];
      corners = knots.map(([s], i) => {
        const dl = i ? s - knots[i - 1][0] : p > 0 ? 1 : 0, dr = i < knots.length - 1 ? knots[i + 1][0] - s : r < n ? 1 : 0;
        return { s, m: all[i + 1] - all[i], d: Math.min(WORLD.soft, dl, dr) };
      }).filter((c) => c.d > 0 && c.m !== 0);
    };
    bend();
    // die Rundung senkt einen Scheitel ab (bis zwei e-fache) → Knick anheben, bis die Kamera dort so weit weg ist wie geplant; nicht am
    // Rand eines Halts (flat), sonst wölbt sich das ebene Stück dort auf und die Kamera pendelt (ISS → Hubble, 15 % des Abstands)
    for (let t = 0; t < 12; t++) { knots.forEach((k, i) => { if (i && i < knots.length - 1 && !k[2]) k[1] += 0.8 * (want[i] - lam(k[0])); }); bend(); }

    // ---------- Drehung über der Fahrt ----------
    const sAt = (g, l) => { let a = g.o, b = g.c; for (let t = 0; t < 40; t++) { const m = (a + b) / 2; if (lam(m) + K[g.o] > l) a = m; else b = m; } return (a + b) / 2; };
    const highFrom = (g) => (low(g) ? sAt(g, ln(WORLD.out * S[g.o].body.r)) : g.c);
    let a1 = top > p ? highFrom(leg(p)) : p, b1 = top < r ? highFrom(leg(r - 1)) : r;
    if (b1 - a1 < 0.2) { const m = (a1 + b1) / 2; a1 = Math.max(p, m - 0.1); b1 = Math.min(r, m + 0.1); }
    const near = (g) => sAt(g, ln(0.5 * (S[g.o].body ? Math.max(0.02 * S[g.o].body.r, len(sub(g.m.a, S[g.o].body.c)) - S[g.o].body.r) : 1)));
    const a0 = K1 === K0 ? p : near(leg(p)), b2 = K2 === K3 ? r : near(leg(r - 1));
    const qG = (s) => {
      const u = K1 === K0 ? K0 : qSlerp(K0, K1, smoother(p, Math.max(a0, p + 0.05), s)), v = K2 === K3 ? K3 : qSlerp(K2, K3, smoother(Math.min(b2, r - 0.05), r, s));
      return angle < 1e-9 ? u : qSlerp(u, v, smoother(a1, b1, s));
    };

    // ---------- Schwenk: der Blickpunkt gleitet, solange die Kamera weit weg ist (Gewicht = Abstand², van Wijk & Nuij 2003) ----------
    // so steht das Ziel schon in der Mitte, wenn die Kamera darauf zufährt; mit Gewicht = Abstand lag es bis kurz vor Schluss daneben
    const pan = (sa, sb) => {
      const N = WORLD.steps, h = (sb - sa) / N;
      let hi = -Infinity;
      for (let j = 0; j <= N; j++) hi = Math.max(hi, lam(sa + j * h));
      const w = (s) => Math.exp(2 * (lam(s) - hi)) * bell((s - sa) / (sb - sa)), W = [], up = [0], dn = new Array(N + 1).fill(0), part = [];
      for (let j = 0; j <= N; j++) W.push(w(sa + j * h));
      for (let j = 0; j < N; j++) { part.push((W[j] + 4 * w(sa + (j + 0.5) * h) + W[j + 1]) * h / 6); up.push(up[j] + part[j]); }
      for (let j = N - 1; j >= 0; j--) dn[j] = dn[j + 1] + part[j];
      const sum = up[N];
      const herm = (T, sg, s) => {
        const y = clamp((s - sa) / h, 0, N), j = Math.min(N - 1, Math.floor(y)), t = y - j, t2 = t * t, t3 = t2 * t;
        return ((2 * t3 - 3 * t2 + 1) * T[j] + (t3 - 2 * t2 + t) * sg * W[j] * h + (3 * t2 - 2 * t3) * T[j + 1] + (t3 - t2) * sg * W[j + 1] * h) / sum;
      };
      return { done: (s) => herm(up, 1, s), left: (s) => herm(dn, -1, s), rate: (s) => w(s) / sum };
    };
    const over = turning ? pan(top - 1, top + 1) : null, pans = legs.map((_, j) => (j < p || j >= r || (turning && (j === top - 1 || j === top)) ? null : pan(j, j + 1)));
    // Blickpunkt auf Etappe j, vom Anker des Kindes aus (so bleibt er auch am Ende der Fahrt auf den Meter genau)
    const rel = (j, s) => {
      const g = leg(j), w = pans[j];
      if (!w) { const h = j === top - 1 ? B : A, far = sub(add(h.m.a, off(h)), g.m.a), go = over.done(s), stay = over.left(s); return j === top - 1 ? add(mul(far, go), mul(off(g), stay)) : add(mul(far, stay), mul(off(g), go)); }
      const out = g.dir > 0 ? w.left(s) : w.done(s), inn = g.dir > 0 ? w.done(s) : w.left(s);   // Anteil äußerer · innerer Blickpunkt
      return add(mul(sub(node(g.o), g.m.a), out), mul(off(g), inn));
    };
    const F = (i, s) => {
      if (s < p || s > r) return S[i].c;
      const j = clamp(s < i ? i - 1 : i, p, r - 1), g = leg(s === i && i === r ? r - 1 : j), v = rel(g.j, s);
      return i === g.o ? add(g.m.a, v) : add(g.m.c, mul(qRot(g.m.r, v), g.m.k));
    };
    const tr = {};
    for (let i = p; i <= r; i++) tr[i] = { world: true, F: (s) => F(i, s), q: (s) => qMul(rot(i), qG(clamp(s, p, r))), l: (s) => lam(s) + K[i] };

    // ---------- Kamera nie im Körper: kleinster Abstand in Radien, soweit Start und Ziel es nicht selbst vorgeben ----------
    let worst = Infinity;
    for (let j = p; j < r; j++) {
      const g = leg(j), b = S[g.o].body;
      if (!b) continue;
      const own = Math.max(1.0005, 1 + 0.85 * (len(sub(g.m.a, b.c)) / b.r - 1)), need = Math.min(WORLD.keep, own);
      for (let t = 0; t <= 80; t++) {
        const s = j + t / 80;
        worst = Math.min(worst, len(sub(add(tr[g.o].F(s), mul(back(tr[g.o].q(s)), Math.exp(tr[g.o].l(s)))), b.c)) / b.r / need);
      }
    }

    // ---------- Bildbewegung (e-fache je Etappe): Zoom nur, soweit man ihn sieht; dazu Drehung und Schwenk ----------
    const flow = (s) => {
      const j = clamp(Math.floor(s), p, r - 1), g = leg(j), e = 1e-3, a = Math.max(p, s - e), b = Math.min(r, s + e), d = Math.exp(lam(s) + K[g.o]);
      // sichtbar wächst nur, was groß genug im Bild steht: das Kind, sonst der Körper der äußeren Station, soweit sich der Abstand zu
      // ihm im gleichen Takt ändert. Im leeren Raum dazwischen stehen nur Sterne still
      const body = S[g.o].body, size = (S[g.c].body ? S[g.c].body.r : 0.2 * S[g.c].ref) / g.m.k, vis = (x) => smoother(ln(WORLD.seen[0]), ln(WORLD.seen[1]), ln(x));
      let see = Math.max(WORLD.see, vis(size / d));
      if (body) { const o = len(sub(add(tr[g.o].F(s), mul(back(tr[g.o].q(s)), d)), body.c)); see = Math.max(see, Math.min(1, 1.2 * d / Math.max(1e-9, o - body.r)) * vis(body.r / o)); }
      else see = 1;
      const v = a < b ? len(sub(rel(j, b), rel(j, a))) / (b - a) / d : 0;
      // am Scheitel ausschweben: der Zoom kehrt nie schneller um als mit swing (Mond ↔ Sonne kippte in fünf Bildern), auch im leeren Raum:
      // dort ziehen die Sterne (Ganymed ↔ James Webb)
      const h = 0.01, bow = Math.abs(lam(s + h) - 2 * lam(s) + lam(s - h)) / (h * h);
      return Math.max(Math.hypot((lam(b) - lam(a)) / (b - a) * see, WORLD.pan * v, WORLD.turn * qAngle(qG(a), qG(b)) / (b - a)), WORLD.speed * Math.sqrt(bow / WORLD.swing));
    };
    // ---------- Überblendung nach dem Abstand zur inneren Station, 1 = nur innere ----------
    const fades = legs.map((_, j) => {
      if (j < p || j >= r) return null;
      const g = leg(j), x = (s) => lam(s) + K[g.c] - ln(S[g.c].ref), xo = x(g.o), xc = x(g.c), pk = peak && peak[j] !== undefined ? peak[j] : null, most = pk !== null ? x(pk) : xo;
      let e0 = Math.max(WORLD.fade[0], xc + 0.1), e1 = Math.max(WORLD.fade[1], e0 + 1);
      if (e1 > most - 0.1) { e1 = most - 0.1; e0 = Math.min(e0, Math.max(xc + 0.02, e1 - 1)); }
      return (s) => (pk !== null && g.dir * (s - pk) < 0 ? 0 : 1 - smoother(e0, Math.max(e1, e0 + 0.05), x(s)));
    });
    return { tr, flow, fades, worst, top, lam, angle };
  };

  const near = [];
  for (let j = p; j < r; j++) near.push(low(leg(j)));
  const holds = near.some(Boolean) ? WORLD.hold : [WORLD.hold[0]];
  const straight = turns(true);
  for (const h of holds) { const c = build(straight, h, 0); if (c.worst >= 1) return c; }
  const evade = turns(false);
  let best = null;
  for (const lift of [0, 0.35, 0.7, 1.1, 1.6]) for (const h of holds) {
    const c = build(evade, h, lift);
    if (c.worst >= 1) return c;
    if (!best || c.worst > best.worst) best = c;
  }
  return best;
}
