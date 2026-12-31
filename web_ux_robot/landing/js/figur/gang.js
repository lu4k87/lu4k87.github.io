// Gang der Person: Körper lenken, Schritte setzen, Hindernisse umgehen. Reine Rechnung ohne three.js; Fuß- und Körperkurven kommen aus der Bewegungsaufnahme (bewegung.js).
// - Sie dreht sich erst in Laufrichtung und geht dann vorwärts; nur die letzten Zentimeter sind ein Seitschritt
// - Ein Fuß am Boden steht fest: Der Ballen rührt sich nicht, bis er sich löst; das Ziel jedes Schritts liegt dort, wo der Körper in der Mitte der nächsten Standzeit ist
// Rahmen: z oben, Blick bei yaw 0 = -y, links = +x. Fuß: { x, y, yaw, dz (Knöchel über seiner Ruhehöhe), pitch (+ = Zehen runter), zeh }
const klemm = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), SEITEN = ['Left', 'Right'];
export const winkel = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const SCHRITT = 1.282, TEMPO = 0.94; // Doppelschritt (m) und Tempo (m/s) der Aufnahme
const AUFSATZ = 0.42, MITTE = 0.66, VOR = 0.12; // Anteil des Umlaufs: Ballen liegt wieder · Körper über dem Fuß · Ferse hebt sich vor dem ersten Schritt
const FERN = 0.42, NAH = 0.24, EIGEN = 0.10; // ab hier dreht sie sich in Laufrichtung · bis hier · Mindestabstand der Füße quer (m)

/** Standplatz eines Fußes zur Körperlage */
export function stand(off, s, k) {
  const [x, y] = off[s], c = Math.cos(k.yaw), n = Math.sin(k.yaw);
  return { x: k.x + x * c - y * n, y: k.y + x * n + y * c, yaw: k.yaw };
}

/** Abstand der Strecke a-b zu einem Hindernis: Kreis { x, y, r } oder Rechteck { x0, x1, y0, y1 } */
function luft(a, b, h) {
  let d = 9;
  const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.03));
  for (let i = 0; i <= n; i++) {
    const x = a[0] + (b[0] - a[0]) * i / n, y = a[1] + (b[1] - a[1]) * i / n;
    d = Math.min(d, h.r ? Math.hypot(x - h.x, y - h.y) - h.r : Math.hypot(Math.max(h.x0 - x, 0, x - h.x1), Math.max(h.y0 - y, 0, y - h.y1)));
  }
  return d;
}
/** kürzester Weg von a nach b um die Hindernisse; ergibt die Wegpunkte nach a. Steht sie näher an einem als „rand“, gilt dort ihr eigener Abstand */
export function umweg(a, b, hind, rand = 0.27) {
  const frei = hind.map((h) => Math.max(0, Math.min(rand, luft(a, a, h), luft(b, b, h)) - 0.01)), geht = (p, q) => hind.every((h, i) => luft(p, q, h) >= frei[i]);
  if (geht(a, b)) return [b];
  const P = [a, b], r = rand + 0.02;
  for (const h of hind) {
    if (h.r) for (let i = 0; i < 16; i++) P.push([h.x + (h.r + r) * 1.03 * Math.cos(i * Math.PI / 8), h.y + (h.r + r) * 1.03 * Math.sin(i * Math.PI / 8)]);
    else for (const x of [h.x0 - r, h.x1 + r]) for (const y of [h.y0 - r, h.y1 + r]) P.push([x, y]);
  }
  const L = P.map((_, i) => (i ? Infinity : 0)), vor = [], offen = new Set(P.keys());
  while (offen.size) {
    const i = [...offen].reduce((m, j) => (L[j] < L[m] ? j : m));
    if (i === 1 || L[i] === Infinity) break;
    offen.delete(i);
    for (const j of offen) {
      const l = L[i] + Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]);
      if (l < L[j] && geht(P[i], P[j])) {
        L[j] = l;
        vor[j] = i;
      }
    }
  }
  const weg = [];
  for (let i = 1; i; i = vor[i]) {
    if (i === undefined) return [b];
    weg.unshift(P[i]);
  }
  return weg;
}

/** Körper z = { x, y, yaw, vx, vy, dreh, i, fern } um dt zum Ziel Z = { weg: [[x, y] …], yaw, tempo, grenze } bewegen */
export function lenke(z, Z, dt) {
  let [x, y] = Z.weg[z.i];
  while (z.i < Z.weg.length - 1 && Math.hypot(x - z.x, y - z.y) < 0.24) [x, y] = Z.weg[++z.i];
  const dx = x - z.x, dy = y - z.y, l = Math.hypot(dx, dy);
  let rest = l;
  for (let i = z.i; i < Z.weg.length - 1; i++) rest += Math.hypot(Z.weg[i + 1][0] - Z.weg[i][0], Z.weg[i + 1][1] - Z.weg[i][1]);
  z.fern = rest > (z.fern ? NAH : FERN);
  let fehl, sx = 0, sy = 0;
  if (z.fern) {
    fehl = winkel(z.yaw, Math.atan2(dx, -dy));
    const v = Math.min(Z.tempo, Math.sqrt(1.5 * rest)) * Math.max(0, Math.cos(fehl)) ** 2, w = z.yaw + klemm(fehl, -0.5, 0.5);
    sx = Math.sin(w) * v;
    sy = -Math.cos(w) * v;
  } else {
    fehl = winkel(z.yaw, Z.yaw);
    const v = Math.min(0.42, l * 2.6);
    if (l > 1e-5) {
      sx = dx / l * v;
      sy = dy / l * v;
    }
  }
  const flink = 1.9 + 0.7 * klemm(Math.hypot(z.vx, z.vy) / 0.6); // im Stand dreht sie nur so schnell, wie die Füße nachkommen
  z.dreh += (klemm(fehl * 3.6, -flink, flink) - z.dreh) * (1 - Math.exp(-dt * 7));
  z.yaw += z.dreh * dt;
  const ax = sx - z.vx, ay = sy - z.vy, a = Math.hypot(ax, ay), k = a > 1e-6 ? Math.min(1 - Math.exp(-dt * 7), 1.5 * dt / a) : 0; // weich, höchstens 1,5 m/s²
  z.vx += ax * k;
  z.vy += ay * k;
  z.x += z.vx * dt;
  z.y += z.vy * dt;
  Z.grenze?.(z);
  return Math.hypot(Z.weg.at(-1)[0] - z.x, Z.weg.at(-1)[1] - z.y) < 0.004 && Math.abs(winkel(z.yaw, Z.yaw)) < 0.015 && Math.hypot(z.vx, z.vy) < 0.02;
}

export class Gang {
  /** off = Standplätze { Left: [x, y], Right }, ballen = [hinten, hoch] vom Ballen zum Knöchel (m), kurve(u) = [Weg 0…1, Ballenhöhe, Neigung] */
  constructor(off, ballen, kurve) {
    Object.assign(this, { off, ballen, kurve });
    this.setze({ x: 0, y: 0, yaw: 0 });
  }
  /** ohne Schritt an diese Stelle */
  setze(k) {
    this.z = { ...k, vx: 0, vy: 0, dreh: 0, i: 0, fern: false };
    this.ziel = null;
    this.phase = 0;
    this.g = this.schwung = 0; // 0 = steht, 1 = geht · Anteil des Gangs am Oberkörper
    this.aktiv = false;
    this.f = Object.fromEntries(SEITEN.map((s) => {
      const p = stand(this.off, s, k);
      return [s, { von: p, nach: p, amp: 0, oben: false }];
    }));
  }
  /** losgehen; Z wie bei lenke() */
  los(Z) {
    this.ziel = Z;
    this.z.i = 0;
  }
  tempo() { return Math.hypot(this.z.vx, this.z.vy); }
  /** Körperlage in t Sekunden */
  voraus(t) {
    const z = { ...this.z };
    if (this.ziel) for (let r = t; r > 1e-4; r -= 0.06) lenke(z, this.ziel, Math.min(0.06, r));
    return z;
  }
  /** Zielplatz eines Fußes: unter dem Körper in t Sekunden, nie über Kreuz mit dem anderen */
  platz(s, t) {
    const k = this.voraus(t), eng = 1 - 0.4 * klemm(Math.hypot(k.vx, k.vy) / 0.8), [ox, oy] = this.off[s], p = stand({ [s]: [ox * eng, oy] }, s, k), // im Gehen laufen die Füße enger als im Stand
      q = this.f[s === 'Left' ? 'Right' : 'Left'].nach, c = Math.cos(k.yaw), n = Math.sin(k.yaw), v = s === 'Left' ? 1 : -1,
      quer = ((p.x - q.x) * c + (p.y - q.y) * n) * v, fehlt = EIGEN - quer;
    if (fehlt > 0) {
      p.x += c * v * fehlt;
      p.y += n * v * fehlt;
    }
    return p;
  }
  static weit(a, b) { return Math.hypot(a.x - b.x, a.y - b.y) + Math.abs(winkel(a.yaw, b.yaw)) * 0.16; }
  tick(dt) {
    const { z, f } = this;
    let da = true;
    if (this.ziel && dt) da = lenke(z, this.ziel, dt);
    const v = this.tempo(), T = klemm(SCHRITT * Math.sqrt(Math.max(v, 0.1) / TEMPO) / Math.max(v, 0.1), 0.95, 1.25) - 0.4 * klemm(Math.abs(z.dreh) / 1.5) * klemm(1 - v / 0.5); // Drehen auf der Stelle: kleine, schnelle Schritte
    const fehlt = Math.max(...SEITEN.map((s) => Gang.weit(f[s].nach, stand(this.off, s, this.voraus(0.35)))));
    if (!this.aktiv && fehlt > (da ? 0.014 : 0.04)) {
      this.aktiv = true;
      const k = this.voraus(0.4), quer = (k.x - z.x) * Math.cos(z.yaw) + (k.y - z.y) * Math.sin(z.yaw) + winkel(z.yaw, k.yaw) * 0.3;
      let erst = quer > 0 ? 'Left' : 'Right';
      if (Math.abs(quer) < 0.02) erst = Gang.weit(f.Left.nach, stand(this.off, 'Left', k)) > Gang.weit(f.Right.nach, stand(this.off, 'Right', k)) ? 'Left' : 'Right';
      this.phase = (erst === 'Left' ? 1 : 0.5) - VOR;
    }
    const alt = this.phase;
    if (this.aktiv) this.phase = (this.phase + dt / T) % 1;
    const aus = {};
    let schwebt = false;
    for (const s of SEITEN) {
      const q = f[s], u = (this.phase + (s === 'Right' ? 0.5 : 0)) % 1, u0 = (alt + (s === 'Right' ? 0.5 : 0)) % 1;
      if (this.aktiv && u < u0) { // löst sich
        q.von = q.nach;
        q.oben = Gang.weit(q.von, this.platz(s, (MITTE - u) * T)) > 0.012;
      }
      let p = q.nach, soll = 0;
      if (q.oben) {
        if (u < AUFSATZ) {
          if (u < AUFSATZ - 0.06) q.nach = this.platz(s, (MITTE - u) * T); // kurz vor dem Aufsetzen steht das Ziel fest
          const w = this.kurve(u)[0];
          p = { x: q.von.x + (q.nach.x - q.von.x) * w, y: q.von.y + (q.nach.y - q.von.y) * w, yaw: q.von.yaw + winkel(q.von.yaw, q.nach.yaw) * w };
          soll = Gang.weit(q.von, q.nach);
          schwebt = true;
        } else q.oben = false;
      }
      if (!q.oben && this.aktiv) soll = u < MITTE ? Gang.weit(q.von, q.nach) : Gang.weit(q.nach, this.platz(s, (1 + MITTE - u) * T));
      q.amp += ((soll > 0.012 ? klemm(soll / SCHRITT) ** 0.6 : 0) - q.amp) * (1 - Math.exp(-dt * 14));
      const [, hoch, neig] = this.kurve(u), t = neig * q.amp, h = hoch * q.amp, [b, d] = this.ballen, hin = b * Math.cos(t) - d * Math.sin(t) - b;
      aus[s] = { x: p.x - Math.sin(p.yaw) * hin, y: p.y + Math.cos(p.yaw) * hin, yaw: p.yaw, dz: h + b * Math.sin(t) + d * Math.cos(t) - d, pitch: t, zeh: Math.max(0, t) * klemm(1 - h / 0.08) };
    }
    if (this.aktiv && !schwebt && fehlt < 0.014 && v < 0.05) this.aktiv = false;
    this.g += ((this.aktiv ? 1 : 0) - this.g) * (1 - Math.exp(-dt * 6));
    this.schwung += (klemm(v / 0.8) ** 0.8 - this.schwung) * (1 - Math.exp(-dt * 6));
    this.fuesse = aus;
    return da && !this.aktiv; // angekommen und beide Füße stehen
  }
}
