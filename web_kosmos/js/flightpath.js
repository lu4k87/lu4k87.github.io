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
// zugleich im Bild) · ARC = Bahnkurve je Etappe (rad) ·
// TURN = Anteil einer Etappe, über den sich der Blick dreht (sonst; Flug zum gleichen Körper) ·
// AIM = höchste Drehung, um den Mutterplaneten eines Mondes in beiden Bildern zu decken (rad; Flug zum/vom Planeten, Wende) ·
// PACE = Grenzen der Zeitdichte nach der Bildbewegung · GAIN = höchstens so viel länger wird die Fahrt dadurch ·
// HUB = am Scheitel einer Wende steht die Mitte der Station höchstens so weit neben dem Blickpunkt (Anteil des Abstands) ·
// CREST = Zeitdichte mindestens am Scheitel einer Wende · SOFT = Glättung der Zeitdichte (Anteil einer Etappe) · SLEW = Trägheit des Tempos (s) ·
// CALM = jede Änderung des Tempos verteilt sich auf so viele s davor und danach (calmTime) ·
// WIDE = Landung hinaus im gleichen Raum so viel weiter weg als die Übersicht (die Nachbarn stehen dort seitlich)
import { add, sub, mul, dot, cross, len, unit, mix, clamp, qMul, qAxis, qRot, qAngle, qSlerp, qLook, back, smoother, clearFrame } from './flightmath.js';
import { WORLD, planRun } from './worldpath.js';
export { qMul, qAxis, qRot, qAngle, qSlerp, qLook, smoother, clearFrame };

export const PATH = { glide: 0.55, fit: 1, arc: 0.2, turn: [0.75, 0.58], aim: [1.3, 0.8], pace: [0.55, 5], gain: 1.9, wide: 1.7, hub: 0.12, crest: 1.3, soft: 0.07, slew: 0.4, steps: 160, calm: 0.55 };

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
//            merge = echte Fahrt im gemeinsamen Maßstab (Universum → Kosmisches Netz → Lokale Gruppe): der Zoom je Etappe ist das wahre
//            Verhältnis der beiden Abstände, er läuft gleichmäßig durch, der Blick dreht über die ganze Fahrt zur Landung
//   speed  = Tempo dieser Etappe (e-fache je s): ihre Dauer folgt aus der Bildbewegung, nicht aus dem Gewicht
//   world  = { k, a, r, c }: gemeinsamer Raum mit eigenen Achsen je Station (Sonnensystem) → ein Lauf, geplant in worldpath.js
// opt = { zoom, arc }: Zoom je Etappe, Bahnkurve je Etappe (0 = aus, im gemeinsamen Raum immer aus)
// → { n, at(i, s) = { pos, F, q, d }, end = { pos, F, q }, turn = Index der Wende | −1, run = { a, b, flow(s), fade(j, s) } | null }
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
  // Etappen im gemeinsamen Raum liegen immer am Stück (Zweig des Sonnensystems)
  const ra = legs.findIndex((l) => l.world), rb = ra < 0 ? -1 : ra + legs.filter((l) => l.world).length, inRun = (i) => ra >= 0 && i >= ra && i <= rb;
  const run = ra < 0 ? null : planRun(S, legs, ra, rb, L);
  // Bahnkurve in eine Richtung: zur Seite, zu der der Blickpunkt auf der ersten Etappe gleitet
  let arc = run ? 0 : opt.arc || 0;
  if (arc) {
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

  // echter Maßstab, danach noch weiter hinein: am Ende dieses Stücks gilt der Blick des Starts (so flach, wie die nächste Station ihn braucht),
  // nicht die eigene Ankunft – sonst höbe und senkte sich der Blick auf dem Weg vom Universum zur Erde
  const merged = (j) => j >= 0 && j < n && legs[j].same && legs[j].merge;
  for (let i = 1; i < n; i++) if (isDown(i) && merged(i - 1) && !merged(i) && turnAt < 0) S[i].q = legs[i].flat ? legs[i].flat(S[0].q) : S[0].q;
  // gleicher Raum: die innere Station übernimmt die Lage der äußeren (höchstens flat über der Scheibe), auch über Halte hinweg
  for (let i = 0; i < n; i++) if (isDown(i) && legs[i].same && legs[i].free) S[i + 1].q = legs[i].flat(i === turnAt ? legs[i].side : S[i].q);
  // eine Etappe allein: Zoom nur so stark wie nötig (sonst liefe die Kamera erst zurück, dann hinein)
  const rate = legs.map((l, i) => {
    if (merged(i)) { const o = S[l.down ? i : i + 1], c = S[l.down ? i + 1 : i]; return Math.max(ln(1.5), ln(o.d * l.same.k / c.d)); }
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
  const rest = (i, j, inner) => ({ F: () => S[i].T, q: () => S[i].q, l: inner ? innerSide(i, j).l : merged(j) ? (s) => ln(S[i].d) - rate[j] * off(i, j, s) : () => ln(S[i].d) });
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
  const turnTo = (j) => (merged(j) ? 1 : legs[j].match ? PATH.turn[1] : PATH.turn[0]);

  const plan = (i) => {
    if (inRun(i)) { tr[i] = run.tr[i]; return; }
    // echter Maßstab: durchflogene Station im Blick auf halbem Weg zwischen ihren Nachbarn (eine Drehung, kein Hin und Her)
    if (merged(i - 1) && merged(i)) S[i].q = qSlerp(S[i - 1].q, S[i + 1].q, 0.5);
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
  return { n, at, end: { pos: e.pos, F: e.F, q: e.q }, turn: turnAt, run: run && { a: ra, b: rb, flow: run.flow, fade: (j, s) => run.fades[j](s) } };
}

// ---------- Tempo nach der Bildbewegung ----------
// Bildbewegung einer Bahn je Etappe: Zoom (ln d), Schwenk (Weg des Blickpunkts je Abstand) und Drehung, 1 = reiner Zoom um ZOOM
export function flowAt(path, i, s, L, h = 1e-3) {
  const lo = Math.max(i - 1, 0), hi = Math.min(i + 1, path.n), a = Math.max(lo, s - h), b = Math.min(hi, s + h);
  const A = path.at(i, a), B = path.at(i, b), ds = b - a;
  return Math.hypot(Math.log(B.d / A.d), 1.4 * len(sub(B.F, A.F)) / Math.sqrt(A.d * B.d), 1.6 * qAngle(A.q, B.q)) / ds / L;
}
// Anteil der inneren Station am Bild (Überblendung wie SAME, MATCH, DIVE in main.js, hier eine für alle), p = Nähe zur inneren Station
const share = (p) => smoother(0.48, 0.9, p);
// Zeitplan der Fahrt: weights = Gewicht je Etappe (dazwischen linear), dazu die Bildbewegung der gerade sichtbaren Bilder –
// langsamer, wo viel durchs Bild zieht, schneller, wo wenig. Etappen im gemeinsamen Raum haben ihre Dauer aus der Bildbewegung
// (WORLD.speed, × tempo), Etappen mit eigenem Tempo (speed) ebenso, die übrigen secs(gain) Sekunden
// → { cum: Zeit je Stützstelle (0 … 1), gain: so viel länger werden die übrigen Etappen, T: Dauer (s) }
export function schedule(path, legs, weights, zoom, secs = (gain) => gain, tempo = 1) {
  const n = legs.length, N = PATH.steps * n, L = Math.log(zoom), raw = [], run = path.run, own = [], paced = legs.some((l) => l.speed);
  const w = (s) => { const x = clamp(s - 0.5, 0, n - 1), i = Math.min(Math.max(n - 2, 0), Math.floor(x)); return n === 1 ? weights[0] : mix([weights[i], 0, 0], [weights[i + 1], 0, 0], x - i)[0]; };
  let plain = 0, sum = 0, flow = 0, T2 = 0;
  for (let k = 1; k <= N; k++) {
    const s = (k - 0.5) * n / N, i = Math.min(n - 1, Math.floor(s));
    own.push(legs[i].speed ? 2 : !run || i < run.a || i >= run.b ? 1 : 0);
    if (!own[k - 1]) { const f = run.flow(s) * n / N / WORLD.speed; flow += f; raw.push(f); continue; }
    const p = legs[i].down ? s - i : 1 - (s - i), c = share(p);
    const inner = legs[i].down ? i + 1 : i, outer = legs[i].down ? i : i + 1;
    const f = (1 - c) * flowAt(path, outer, s, L) + c * flowAt(path, inner, s, L);
    // eigenes Tempo: gleiche Bildbewegung je Sekunde; wo sich kaum etwas bewegt, läuft die Fahrt trotzdem weiter (pace)
    if (own[k - 1] === 2) { const t = Math.max(f, PATH.pace[0]) * L * n / N / legs[i].speed * tempo; T2 += t; raw.push(t); continue; }
    const r = w(s);
    plain += r;
    // Scheitel einer Wende: dort bewegt sich kaum etwas – ausschweben statt darüber hinwegzueilen
    const top = path.turn > 0 ? 1 - smoother(0.1, 0.6, Math.abs(s - path.turn)) : 0;
    raw.push(r * clamp(f, PATH.pace[0] + (PATH.crest - PATH.pace[0]) * top, PATH.pace[1]));
    sum += raw[k - 1];
  }
  const gain = plain ? clamp(sum / plain, 1, PATH.gain) : 1, T0 = plain ? secs(gain) : 0, T1 = run ? clamp(flow, ...WORLD.time) * tempo : 0;
  for (let k = 0; k < N; k++) raw[k] *= own[k] === 2 ? 1 : own[k] ? T0 / sum : T1 / flow;
  // Trägheit: das Tempo ändert sich höchstens auf das e-fache je SLEW Sekunden. Ohne sie schoss der Zoom zwischen zwei ruhigen Stücken
  // für fünf Bilder auf das Vierfache (Euclid → Sonne) und sprang an der Grenze zur Milchstraße. Die Dauer der Fahrt bleibt
  let T = T0 + T1 + T2;
  if (run || (paced && plain)) {
    const low = (a, b) => Math.max(a, b * Math.exp(-b / PATH.slew));
    for (let k = 1; k < N; k++) raw[k] = low(raw[k], raw[k - 1]);
    for (let k = N - 2; k >= 0; k--) raw[k] = low(raw[k], raw[k + 1]);
    const t = raw.reduce((a, b) => a + b, 0);
    if (plain || paced) T = t; else for (let k = 0; k < N; k++) raw[k] *= T / t;
  }
  // Zeitdichte glätten (zweimal gleitendes Mittel): das Tempo ändert sich nie schlagartig
  const soft = (a) => { const h = Math.round(PATH.soft * PATH.steps); return a.map((_, i) => { let t = 0; for (let j = -h; j <= h; j++) t += a[clamp(i + j, 0, N - 1)]; return t / (2 * h + 1); }); };
  const cum = [0];
  for (const x of soft(soft(raw))) cum.push(cum[cum.length - 1] + x);
  return { cum: cum.map((c) => c / cum[N]), gain, T };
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
// Ruhiges Tempo: Lage f(t) der Fahrt (t in s, f(0) = 0, f(T) = n) über ± h Sekunden mitteln (Hann-Fenster). Jede Änderung des Tempos –
// Anfahren, Scheitel einer Wende, Grenze zweier Etappen, Auslaufen – verteilt sich so auf 2 h Sekunden, egal woher sie kommt; die Fahrt
// wird um 2 h länger, bleibt streng vorwärts und trifft beide Enden genau (User 02.01.2027: „noch etwas weicher“)
// → { T, at(t) } mit at(0) = 0, at(T) = n
export function calmTime(f, T, n, h = PATH.calm) {
  const HZ = 120, m = Math.max(1, Math.round(h * HZ)), N = Math.max(8, Math.ceil(T * HZ)), dt = T / N, K = [], tab = [];
  let sum = 0;
  for (let j = -m; j <= m; j++) { K.push(1 + Math.cos((Math.PI * j) / (m + 1))); sum += K[j + m]; }
  const v = Array.from({ length: N + 1 }, (_, i) => (i === 0 ? 0 : i === N ? n : f(i * dt)));
  for (let i = 0; i <= N + 2 * m; i++) {
    let a = 0;
    for (let j = -m; j <= m; j++) a += K[j + m] * v[clamp(i - m + j, 0, N)];
    tab.push(a / sum);
  }
  const M = N + 2 * m, slope = (j) => (tab[Math.min(M, j + 1)] - tab[Math.max(0, j - 1)]) / 2;
  tab[0] = 0; tab[M] = n;
  return { T: M * dt, at(t) {
    const y = clamp(t / dt, 0, M), j = Math.min(M - 1, Math.floor(y)), u = y - j, u2 = u * u, u3 = u2 * u;
    return clamp((2 * u3 - 3 * u2 + 1) * tab[j] + (u3 - 2 * u2 + u) * slope(j) + (3 * u2 - 2 * u3) * tab[j + 1] + (u3 - u2) * slope(j + 1), 0, n);
  } };
}
