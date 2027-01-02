// Höhe je Kinobalken als Anteil des Bildes (main.js → post.js uBars); ohne DOM, Test tests/bars.test.js
export const OPEN_BARS = 0.085; // Auftakt und Kranfahrt (User 28.10.2026, vorher 0,11)
const WIDE = 2.2; // ab hier gilt das Fenster als 21:9 (16:9-Fenster mit Browserleisten liegen darunter)

// fmt = Regler „Format der Kinobalken“ (Bildformat 1,85–2,76:1). Ein 21:9-Fenster ist selbst schon so breit wie das
// Kinoformat → die Rechnung ergibt 0, der Knopf wirkte nicht; dort deshalb mindestens so hoch wie im Auftakt (User 02.01.2027)
export function barHeight(w, h, fmt) {
  const ratio = w / h;
  return Math.max(ratio >= WIDE ? OPEN_BARS : 0, (1 - ratio / fmt) / 2);
}
