// Kamerabahn einer ganzen Reise (alle Etappen auf einmal) – Rechenkern ohne three.js, Test tests/flightpath.test.js.
//
// Grundsatz (User 22.12.2026: „keine sinnlosen Drehungen, keine unsauberen Fahrten oder Übergänge“): jede Station hat genau
// eine Bahn über alle Etappen, in denen ihr Bild zu sehen ist – wie eine Karten-Kamera (van Wijk & Nuij 2003):
//   Blickpunkt F gleitet vom Start zum Ziel · Abstand d zoomt logarithmisch · Blickrichtung bleibt, wie sie ist.
// Gedreht wird nur aus zwei Gründen: ein Körper steht im Weg (clearFrame) oder die sanfte Bahnkurve ARC, die über die ganze
// Reise in EINE Richtung läuft. Früher drehte jede Etappe den Blick auf den nächsten Anker, bei hinten liegendem Anker bis
// 170° in 1,8 s und zurück (Median 98° je Flug, Spitze 844 °/s, tests/flightsim.py).
//
// Koordinate s: 0 = Start, n = Ziel, ganzzahlig = Station erreicht. Station i ist auf [i − 1, i + 1] zu sehen.
// Die Bahnen sind je Station über die Zwischenhalte hinweg glatt, darum braucht es weder Halt noch Übergabe an der Station.

// GLIDE = Anteil einer Etappe, in dem der Blickpunkt zwischen Übersicht und Anker gleitet (danach steht der Anker in der Mitte,
// dort öffnet sich das Bild der nächsten Station) · FIT = Abstand oben mindestens FIT × Weg des Blickpunkts (Start und Ziel
// zugleich im Bild) · ARC = Bahnkurve je Etappe (rad) · CLEAR = freier Rand um einen Körper (× Radius) ·
// TURN = Anteil einer Etappe, über den sich der Blick dreht (sonst; Flug zum gleichen Körper) ·
// AIM = höchste Drehung, um den Mutterplaneten eines Mondes in beiden Bildern zu decken (rad; Flug zum/vom Planeten, Wende) ·
// PACE = Grenzen der Zeitdichte nach der Bildbewegung · GAIN = höchstens so viel länger wird die Fahrt dadurch ·
// HUB = am Scheitel einer Wende steht die Mitte der Station höchstens so weit neben dem Blickpunkt (Anteil des Abstands) ·
// CREST = Zeitdichte mindestens am Scheitel einer Wende · SOFT = Glättung der Zeitdichte (Anteil einer Etappe) ·
// WIDE = Landung hinaus im gleichen Raum so viel weiter weg als die Übersicht (die Nachbarn stehen dort seitlich)
export const PATH = { glide: 0.55, fit: 1, arc: 0.2, turn: [0.75, 0.58], clear: 1.35, aim: [1.3, 0.8], pace: [0.55, 5], gain: 1.9, wide: 1.7, hub: 0.12, crest: 1.3, soft: 0.07, steps: 160 };

// ---------- Vektoren [x, y, z], Quaternionen [x, y, z, w] ----------
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.sqrt(dot(a, a));
const unit = (a) => mul(a, 1 / (len(a) || 1));
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export const qMul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const qAxis = (n, ang) => { const s = Math.sin(ang / 2); return [n[0] * s, n[1] * s, n[2] * s, Math.cos(ang / 2)]; };
export const qRot = (q, v) => { const t = mul(cross(q, v), 2); return add(add(v, mul(t, q[3])), cross(q, t)); };
const qDot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
export const qAngle = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(qDot(a, b))));
export function qSlerp(a, b, t) {
  let c = qDot(a, b);
  const e = c < 0 ? b.map((x) => -x) : b;
  c = Math.abs(c);
  let ka = 1 - t, kb = t;
  if (c < 1 - 1e-9) { const o = Math.acos(c), s = Math.sin(o); ka = Math.sin((1 - t) * o) / s; kb = Math.sin(t * o) / s; }
  const q = [0, 1, 2, 3].map((i) => a[i] * ka + e[i] * kb), l = Math.hypot(...q);
  return q.map((x) => x / l);
}
// Lage einer Kamera, die in Richtung −v blickt (v = vom Blickpunkt zur Kamera), Bild oben nahe up (three.js: Blick = −z)
export function qLook(v, up = [0, 1, 0]) {
  const z = unit(v);
  let x = cross(up, z);
  if (len(x) < 1e-6) x = cross(Math.abs(z[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], z);
  x = unit(x);
  const y = cross(z, x), tr = x[0] + y[1] + z[2];
  let q;
  if (tr > 0) { const s = Math.sqrt(tr + 1) * 2; q = [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4]; }
  else if (x[0] > y[1] && x[0] > z[2]) { const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2; q = [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s]; }
  else if (y[1] > z[2]) { const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2; q = [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s]; }
  else { const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2; q = [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s]; }
  return q;
}
const back = (q) => qRot(q, [0, 0, 1]);   // vom Blickpunkt zur Kamera

// Übergang ohne Ruck: Tempo und Beschleunigung an beiden Enden null
export const smoother = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * t * (t * (6 * t - 15) + 10); };

// ---------- Freie Sicht: kleinste Drehung, mit der die Gerade vom Anker A in Richtung v am Körper vorbeiführt ----------
// Sichtbar ist der Anker, wenn v weiter als der Winkelradius des Körpers (von A aus, mit Rand CLEAR) an der Körpermitte
// vorbeizeigt; liegt A dicht über der Oberfläche (ISS), genügt der halbe Himmel über dem Horizont. up = Ausweichachse, wenn A
// genau hinter dem Körper liegt
export function clearFrame(q, A, body) {
  if (!body) return q;
  const u = sub(body.c, A), rho = len(u);
  if (rho < 1e-9 * body.r) return q;
  const v = back(q), un = mul(u, 1 / rho), k = (PATH.clear * body.r) / rho;
  const need = k >= 1 ? Math.PI / 2 + 0.15 : Math.asin(k), have = Math.acos(clamp(dot(v, un), -1, 1));
  if (have >= need) return q;
  let n = cross(un, v);
  if (len(n) < 1e-4) n = qRot(q, [0, 1, 0]);
  return qMul(qAxis(unit(n), need - have), q);
}

// Mutterplanet eines Mondes: Lage q der äußeren Kamera um den kleinsten Winkel so drehen, dass die Richtung out (Mond → Planet
// außen) im Bild dort steht, wo in (Mond → Planet innen) bei der Lage qi steht – sonst sieht man ihn beim Überblenden doppelt.
// Weiter als max gedreht wird nicht (null)
export function aimFrame(q, out, qi, inn, max = PATH.aim[0]) {
  const from = qRot(q, qRot([-qi[0], -qi[1], -qi[2], qi[3]], unit(inn))), to = unit(out), ang = Math.acos(clamp(dot(from, to), -1, 1));
  if (ang > max) return null;
  const n = cross(from, to);
  return len(n) < 1e-9 ? q : qMul(qAxis(unit(n), ang), q);
}

// ---------- Bahnen ----------
// Seite einer Bahn (Koordinate s): Blickpunkt F(s, Q) (Q = Lage der Kamera), ln Abstand l(s), Lage q(s). Die Bahn einer Station
// blendet im Fenster [a, b] von ihrer linken Seite (s kleiner) auf die rechte über: Lage und Abstand weich, der Blickpunkt im
// Verhältnis zur Höhe (gleiches Bildtempo). Liegen beide Blickpunkte weit auseinander, hebt sich der Abstand in der Mitte, bis
// beide im Bild sind. body = Körper, in den die Kamera nicht geraten darf · hub = Ort, der am Scheitel im Bild sein soll
const bell = (u) => (u <= 0 || u >= 1 ? 0 : Math.pow(4 * u * (1 - u), 3));   // 0 an den Rändern (Tempo, Beschleunigung 0), 1 in der Mitte
function blend(P, R, a, b, turnA, turnB, body, hub = null) {
  const S = 96, mid = (a + b) / 2, id = [0, 0, 0, 1];
  const q = (s) => qSlerp(P.q(s), R.q(s), smoother(turnA, turnB, s));
  const sep = len(sub(R.F(mid, id), P.F(mid, id)));
  let lift = 0, table;
  const l = (s) => { const w = smoother(a, b, s); return (1 - w) * P.l(s) + w * R.l(s) + lift * bell((s - a) / (b - a)); };
  if (sep > 0) lift = Math.max(0, Math.log(PATH.fit * sep) - l(mid));
  // Blickpunkt am Scheitel so weit zur Mitte der Station ziehen, dass sie im Bild steht (Io → Europa: Jupiter)
  let pull = [0, 0, 0];
  if (hub) {
    const to = sub(hub, mix(P.F(mid, q(mid)), R.F(mid, q(mid)), 0.5)), far = len(to), near = PATH.hub * Math.exp(l(mid));
    if (far > near) pull = mul(to, 1 - near / far);
  }
  const build = () => {
    const l0 = l(mid);
    table = [0];
    for (let j = 1; j <= S; j++) { const u = (j - 0.5) / S; table.push(table[j - 1] + Math.exp(l(a + u * (b - a)) - l0) * bell(u)); }
  };
  const g = (s) => { const y = clamp((s - a) / (b - a), 0, 1) * S, j = Math.min(S - 1, Math.floor(y)); return (table[j] + (table[j + 1] - table[j]) * (y - j)) / table[S]; };
  const F = (s, Q) => (s <= a ? P.F(s, Q) : s >= b ? R.F(s, Q) : add(mix(P.F(s, Q), R.F(s, Q), g(s)), mul(pull, bell((s - a) / (b - a)))));
  build();
  // Kamera nie im Körper: Bahn anheben, bis sie frei ist (steht der User schon tiefer, gilt sein Abstand)
  const inside = (p) => len(sub(p, body.c)) <= body.r;
  if (body && !inside(P.F(mid, id)) !== !inside(R.F(mid, id))) {
    const away = (s) => { const Q = q(s); return len(sub(add(F(s, Q), mul(back(Q), Math.exp(l(s)))), body.c)) / body.r; };
    const own = Math.min(away(a), away(b));
    for (let t = 0; t < 24; t++) {
      let low = Infinity;
      for (let j = 0; j <= 32; j++) low = Math.min(low, away(a + (j / 32) * (b - a)));
      if (low >= Math.min(1.12, own * 0.98)) break;
      lift += 0.12;
      build();
    }
  }
  return { F, q, l };
}

// ---------- Reise planen ----------
// stations[i] = { T, d, q, body }: Übersicht der Station (Blickpunkt, Abstand, Lage); für i = 0 die jetzige Kamera, für i = n die
//   Landung. body = { c, r } | null: undurchsichtiger Körper in der Mitte.
// legs[i] (von i nach i + 1) = { down, A, … }: A = Ort des Kindes in der äußeren Station, dazu höchstens eines von
//   match  = Radius des Kindes außen ÷ innen: beide Stationen zeigen denselben Körper – die äußere Kamera hält ihn genau so groß
//            und an derselben Stelle wie die innere, die Bilder blenden ohne Sprung über
//   same   = { k, a }: beide Stationen zeigen denselben Raum (innen = (außen − a) · k) → beide Kameras deckungsgleich;
//            free = Landung in Fahrtrichtung statt in der Übersicht (kein Kreisen am Ziel), flat(q) = Lage auf den erlaubten
//            Winkel über der Scheibe gebracht, side = Lage an einer Wende
// opt = { zoom, arc }: Zoom je Etappe, Bahnkurve je Etappe (0 = aus)
// → { n, at(i, s) = { pos, F, q, d }, end = { pos, F, q }, turn = Index der Wende | −1 }
export function planPath(stations, legs, opt) {
  const n = legs.length, L = Math.log(opt.zoom), k = PATH.glide, ln = Math.log, tr = new Array(n + 1);
  const S = stations.map((s) => ({ ...s, c: s.body ? s.body.c : s.T }));
  const turnAt = legs.findIndex((l, i) => i > 0 && l.down && !legs[i - 1].down);
  const isDown = (i) => i >= 0 && i < n && legs[i].down, isUp = (i) => i >= 0 && i < n && !legs[i].down;
  // Lage q der äußeren Station i, in der sich der Mutterplanet des Mondes c (Etappe j) in beiden Bildern deckt, sonst null
  const onHost = (q, i, c, j) => {
    const l = legs[j], b = S[c].body;
    return l.match && b && b.host ? aimFrame(q, sub(S[i].c, l.A), S[c].q, sub(b.host, b.c), PATH.aim[n > 1 ? 1 : 0]) : null;
  };
  // Lage der äußeren Station i zum Kind c auf Etappe j: Mutterplanet deckt sich, Kind frei zu sehen
  const aim = (q, i, c, j) => clearFrame(onHost(q, i, c, j) || q, legs[j].A, S[i].body);
  // Wende an der Station i: eine Lage für beide Anker, wenn sie frei ist – sonst dreht die Kuppe um den Körper → [an, ab]
  const crest = (i) => {
    const qR = aim(legs[i].same && legs[i].side ? tr[i + 1].q(i + 1) : aim(S[i].q, i, i - 1, i - 1), i, i + 1, i);
    return [aim(qR, i, i - 1, i - 1), qR];
  };
  // Bahnkurve in eine Richtung: zur Seite, zu der der Blickpunkt auf der ersten Etappe gleitet
  let arc = opt.arc || 0;
  {
    const l = legs[0], o = S[l.down ? 0 : 1], pan = dot(sub(l.A, o.T), qRot(o.q, [1, 0, 0])) * (l.down ? 1 : -1);
    if (Math.abs(pan) > 1e-3 * o.d) arc *= -Math.sign(pan);
    // nie zwei Drehungen gegeneinander: dreht sich der Blick ohnehin (Wende, Körper im Weg), wird sie kleiner; deckt sich der
    // Mutterplanet, entfällt sie
    const i = n === 1 ? (l.down ? 0 : 1) : turnAt, near = n === 1 ? [[1 - i, 0]] : [[i - 1, i - 1], [i + 1, i]];
    if (n === 1 || (i > 0 && !legs[i].same)) {
      const held = near.some(([c, j]) => onHost(S[i].q, i, c, j)), pair = n === 1 ? [o.q, aim(o.q, i, 1 - i, 0)] : crest(i);
      arc *= held ? 0 : 1 - smoother(0.05, 0.35, qAngle(...pair));
    }
  }
  const Q = (i, s) => (arc ? qMul(qAxis([0, 1, 0], arc * (s - i)), tr[i].q(s)) : tr[i].q(s));   // an der eigenen Station ohne Drehung
  const at = (i, s) => { const q = Q(i, s), F = tr[i].F(s, q), d = Math.exp(tr[i].l(s)); return { pos: add(F, mul(back(q), d)), F, q, d }; };

  // gleicher Raum: die innere Station übernimmt die Lage der äußeren (höchstens flat über der Scheibe), auch über Halte hinweg
  for (let i = 0; i < n; i++) if (isDown(i) && legs[i].same && legs[i].free) S[i + 1].q = legs[i].flat(i === turnAt ? legs[i].side : S[i].q);
  // eine Etappe allein: Zoom nur so stark wie nötig (sonst liefe die Kamera erst zurück, dann hinein)
  const rate = legs.map((l, i) => {
    if (n > 1 || !(l.match || l.same)) return L;
    const o = S[l.down ? 0 : 1], c = S[l.down ? 1 : 0], from = len(sub(add(o.T, mul(back(o.q), o.d)), l.A)), f = l.match || 1 / l.same.k;
    if (l.same && l.down && l.free) c.d = Math.min(c.d, from / f / 2);   // Landung mindestens doppelt so nah wie der Abflug
    return clamp(ln(from / (c.d * f)), ln(2), L);
  });

  // Weg von der Station i auf Etappe j (links i − 1, rechts i). Läuft über die Station hinaus gerade weiter statt umzukehren:
  // so blendet eine Wende den Zoom weich um, und ein Durchflug zoomt gleichmäßig weiter, ohne an der Station zu stocken
  const off = (i, j, s) => (j < i ? i - s : s - i);
  // Seite als innere Station (Etappe j): Körper in der Mitte, Abstand wächst mit ZOOM je Etappe
  const innerSide = (i, j) => ({ F: () => S[i].c, q: () => S[i].q, l: (s) => ln(S[i].d) + rate[j] * off(i, j, s) });
  // Ruhelage: zu ihr hin steht der Blick der Station; als innere Station läuft der Zoom gleichmäßig bis zur Landung
  const rest = (i, j, inner) => ({ F: () => S[i].T, q: () => S[i].q, l: inner ? innerSide(i, j).l : () => ln(S[i].d) });
  // Seite als äußere Station zum Kind c auf Etappe j
  const outerSide = (i, c, j, q, alone) => {
    const l = legs[j], st = S[i];
    if (l.same) return { F: (s) => add(mul(tr[c].F(s, tr[c].q(s)), 1 / l.same.k), l.same.a), q: (s) => tr[c].q(s), l: (s) => tr[c].l(s) - ln(l.same.k) };
    if (l.match) {
      const inv = (r) => [-r[0], -r[1], -r[2], r[3]];
      return { F: (s, r) => { const w = Q(c, s); return add(l.A, qRot(r, qRot(inv(w), mul(sub(tr[c].F(s, w), S[c].c), l.match)))); }, q: () => q, l: (s) => tr[c].l(s) + ln(l.match) };
    }
    const sep = len(sub(l.A, st.T)), l0 = alone && sep > 0 ? Math.max(ln(st.d), ln(PATH.fit * sep) + L * k / 2) : ln(st.d);
    return { F: () => l.A, q: () => q, l: (s) => l0 - rate[j] * off(i, j, s) };
  };

  // Gleicher Körper: fertig gedreht, bevor das innere Bild erscheint (MATCH.fade in main.js), sonst wandern beide gegeneinander
  const turnTo = (j) => (legs[j].match ? PATH.turn[1] : PATH.turn[0]);

  const plan = (i) => {
    const st = S[i], left = i > 0, right = i < n, inL = isDown(i - 1), inR = isUp(i);   // innere Station auf der linken/rechten Etappe
    const outL = left && !inL, outR = right && !inR;
    let qL = st.q, qR = st.q;
    if (outL && outR) [qL, qR] = crest(i);
    else if (outL) qL = aim(st.q, i, i - 1, i - 1);
    else if (outR) qR = aim(st.q, i, i + 1, i);
    // durchflogene Station: keine feste Lage nötig → gleich so, dass das nächste Ziel frei liegt
    if (left && right && !(outL && outR)) st.q = outL ? qL : qR;
    if (outL && legs[i - 1].same && legs[i - 1].free && right) st.q = tr[i - 1].q(i - 1);
    const P = !left ? rest(i, 0, inR) : inL ? innerSide(i, i - 1) : outerSide(i, i - 1, i - 1, qL, !outR);
    const R = !right ? rest(i, n - 1, inL) : inR ? innerSide(i, i) : outerSide(i, i + 1, i, qR, !outL);
    // im gleichen Raum hinaus bis ans Ziel: gleiche Blickrichtung wie bisher, nur der Blickpunkt gleitet zur Mitte der Station
    if (outL && !right && legs[i - 1].same && legs[i - 1].free) { st.q = tr[i - 1].q(i); st.d = Math.max(st.d * PATH.wide, 2 * S[i - 1].d / legs[i - 1].same.k); }
    tr[i] = blend(P, R, left ? i - k : i, right ? i + k : i, left ? i - turnTo(i - 1) : i, right ? i + turnTo(i) : i, st.body,
      outL && outR && !legs[i - 1].same && !legs[i].same ? S[i].c : null);
  };
  const top = turnAt > 0 ? turnAt : isDown(0) ? 0 : n;
  for (let i = 0; i < top; i++) plan(i);
  for (let i = n; i > top; i--) plan(i);
  plan(top);
  const e = at(n, n);
  return { n, at, end: { pos: e.pos, F: e.F, q: e.q }, turn: turnAt };
}

// ---------- Tempo nach der Bildbewegung ----------
// Bildbewegung einer Bahn je Etappe: Zoom (ln d), Schwenk (Weg des Blickpunkts je Abstand) und Drehung, 1 = reiner Zoom um ZOOM
export function flowAt(path, i, s, L, h = 1e-3) {
  const lo = Math.max(i - 1, 0), hi = Math.min(i + 1, path.n), a = Math.max(lo, s - h), b = Math.min(hi, s + h);
  const A = path.at(i, a), B = path.at(i, b), ds = b - a;
  return Math.hypot(Math.log(B.d / A.d), 1.4 * len(sub(B.F, A.F)) / Math.sqrt(A.d * B.d), 1.6 * qAngle(A.q, B.q)) / ds / L;
}
// Anteil der inneren Station am Bild (Iris in post.js), p = Nähe zur inneren Station
const share = (p) => 1 - (1 - Math.min(1, Math.pow(0.07 * Math.pow(22, p), 2)) * smoother(0, 0.22, p)) * (1 - smoother(0.58, 1, p));
// Zeitplan der Fahrt: weights = Gewicht je Etappe (dazwischen linear), dazu die Bildbewegung der gerade sichtbaren Bilder –
// langsamer, wo viel durchs Bild zieht, schneller, wo wenig
// → { cum: Zeit je Stützstelle (0 … 1), gain: so viel länger wird die Fahrt }
export function schedule(path, legs, weights, zoom) {
  const n = legs.length, N = PATH.steps * n, L = Math.log(zoom), raw = [];
  const w = (s) => { const x = clamp(s - 0.5, 0, n - 1), i = Math.min(Math.max(n - 2, 0), Math.floor(x)); return n === 1 ? weights[0] : mix([weights[i], 0, 0], [weights[i + 1], 0, 0], x - i)[0]; };
  let plain = 0;
  for (let k = 1; k <= N; k++) {
    const s = (k - 0.5) * n / N, i = Math.min(n - 1, Math.floor(s)), p = legs[i].down ? s - i : 1 - (s - i), c = share(p);
    const inner = legs[i].down ? i + 1 : i, outer = legs[i].down ? i : i + 1;
    const f = (1 - c) * flowAt(path, outer, s, L) + c * flowAt(path, inner, s, L);
    const r = w(s);
    plain += r;
    // Scheitel einer Wende: dort bewegt sich kaum etwas – ausschweben statt darüber hinwegzueilen
    const top = path.turn > 0 ? 1 - smoother(0.1, 0.6, Math.abs(s - path.turn)) : 0;
    raw.push(r * clamp(f, PATH.pace[0] + (PATH.crest - PATH.pace[0]) * top, PATH.pace[1]));
  }
  // Zeitdichte glätten (zweimal gleitendes Mittel): das Tempo ändert sich nie schlagartig
  const soft = (a) => { const h = Math.round(PATH.soft * PATH.steps); return a.map((_, i) => { let t = 0; for (let j = -h; j <= h; j++) t += a[clamp(i + j, 0, N - 1)]; return t / (2 * h + 1); }); };
  const cum = [0];
  for (const x of soft(soft(raw))) cum.push(cum[cum.length - 1] + x);
  return { cum: cum.map((c) => c / cum[N]), gain: clamp(cum[N] / plain, 1, PATH.gain) };
}
// Lage s ∈ [0, 1] (Anteil der Reise) zum Zeitanteil q – monotone, glatte Umkehrung (kubisch mit den Steigungen der Tabelle)
export function unwarp(cum, q) {
  const N = cum.length - 1;
  if (q <= 0) return 0;
  if (q >= 1) return 1;
  let a = 0, b = N;
  while (b - a > 1) { const m = (a + b) >> 1; if (cum[m] <= q) a = m; else b = m; }
  // Steigung ds/dq an den Stützstellen (Mittel der Nachbarn), damit das Tempo zwischen zwei Stützstellen nicht springt
  const slope = (j) => (Math.min(N, j + 1) - Math.max(0, j - 1)) / (cum[Math.min(N, j + 1)] - cum[Math.max(0, j - 1)]);
  const h = cum[b] - cum[a], u = (q - cum[a]) / h, m0 = Math.min(3 / h, slope(a)) * h, m1 = Math.min(3 / h, slope(b)) * h, u2 = u * u, u3 = u2 * u;
  return (a + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) + (u3 - u2) * m1) / N;
}
