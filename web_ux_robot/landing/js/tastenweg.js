// Taste „Starten“ im Ladebildschirm: Weg von Greifer und Taste, Lage des Knopfs der Seite darauf. Der Film (tools/landing/ladefilm.html) und die Seite (js/ladefilm.js) rechnen beide damit
import { klemm, sanft, misch } from './hilfe.js';
/** Höhe (m) über der ruhenden Taste zur Sekunde s im Leerlauf, d Sekunden nach dem Beginn des Drückens: [Greiferspitze, Oberseite der Taste]. Film (tools/landing/ladefilm.html) und Schrift der Taste rechnen beide damit.
    Wartend kommt sie dem Greifer alle 4 s etwas entgegen (User 2026-12-29: „ganz dezent“); gedrückt folgt sie ihm. Er fährt in einem Zug durch die Berührung, ohne davor zu bremsen. an = 0 … 1: so weit atmet der Arm schon */
export const tastenweg = (s, d, [runde, luft, tiefe, aus, senk, halt, heb], an = 1) => {
  const y = s / runde * Math.PI * 2, p = (s / runde * 3 % 1 + 1) % 1, hub = 0.0045 * Math.sin(Math.PI * klemm((p - 0.05) / 0.4)) ** 2 - 0.0015 * Math.sin(Math.PI * klemm((p - 0.42) / 0.24)) ** 2,
    hin = sanft(klemm((d - aus) / senk)), weg = sanft(klemm((d - aus - senk - halt) / heb)),
    oben = luft * (1 + 0.07 * an * Math.sin(2 * y) + 0.13 * Math.sin(Math.PI * klemm(d / (aus + senk * 0.5))) ** 2), spitze = misch(misch(oben, -tiefe, hin), luft * 1.1, weg);
  return [spitze, Math.min(hub * (1 - sanft(klemm(d / 0.4))), spitze)];
};
/** Rechteck b × h → Viereck q (Ecken oben links, oben rechts, unten rechts, unten links) als matrix3d: So liegt der Knopf der Seite in derselben Schräge wie die Oberseite der Taste */
export const aufs = (b, h, [ax, ay, bx, by, cx, cy, dx, dy]) => {
  const ux = bx - cx, uy = by - cy, vx = dx - cx, vy = dy - cy, sx = ax - bx + cx - dx, sy = ay - by + cy - dy, n = ux * vy - vx * uy, g = (sx * vy - vx * sy) / n, k = (ux * sy - sx * uy) / n;
  return `matrix3d(${[(bx - ax + g * bx) / b, (by - ay + g * by) / b, 0, g / b, (dx - ax + k * dx) / h, (dy - ay + k * dy) / h, 0, k / h, 0, 0, 1, 0, ax, ay, 0, 1].map((x) => +x.toFixed(8)).join()})`;
};
