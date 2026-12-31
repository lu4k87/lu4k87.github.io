// Sternbild (User 2026-12-31, Soft:C): Die Software-Bausteine schweben als runde Zeichen um den Arm, jede Gruppe ist eine Figur. Der gewählte dreht sich nach vorn, beim Zeigen leuchtet ein Zeichen leicht auf.
// Das Netz bleibt sehr leise („linien dezenter“, User 2026-12-31).
import * as THREE from 'three';
import { farbe, uni } from '../buehne.js';
import { Faden, kreis } from '../faden.js';
import { klemm, misch, nach, sanft, stufe } from '../hilfe.js';
import { V } from './helfer.js';
import { aufdruck, flaeche, schrift } from './aufdruck.js';

/** Mitte über dem Tisch, Halbachsen (m) · Winkel, um den die Auswahl links neben dem Arm steht */
const MITTE = 0.42, WEIT = 0.92, HOCH = 0.55, NEBEN = 0.62;
/** Deckkraft: alle Verbindungen · Figur einer Gruppe · Figur der gewählten Gruppe */
const NETZ = 0.045, FIGUR = 0.10, FIGUR_AN = 0.30, SCHEIN = 0.42;
/** Auf dunklem Grund wirken dieselben Linien viel heller: Anteil der Stärke dort */
export const LEISE = 0.34;
const DUNKEL = new THREE.Color('#12181a'), WEISS = new THREE.Color('#ffffff'), ZWEI_PI = Math.PI * 2, GOLD = Math.PI * (3 - Math.sqrt(5));

/** n Plätze, gleichmäßig auf einer flachen Kugel ohne Pol und ohne Boden, nach Himmelsrichtung geordnet */
export function plaetze(n) {
  for (let m = n; ; m++) {
    const P = [];
    for (let i = 0; i < m; i++) {
      const z = 1 - 2 * (i + 0.5) / m, r = Math.sqrt(1 - z * z), a = (i * GOLD) % ZWEI_PI;
      if (z < 0.86 && z > -0.62) P.push({ a, p: new V(Math.cos(a) * r * WEIT, Math.sin(a) * r * WEIT, z * HOCH) });
    }
    if (P.length >= n) return P.sort((a, b) => a.a - b.a).slice(0, n).map((x) => x.p);
  }
}
/** Figur einer Gruppe: vom ersten Stern immer zum nächsten freien */
function figur(L) {
  const W = [L[0]], rest = L.slice(1);
  while (rest.length) {
    const p = W.at(-1).p;
    rest.sort((a, b) => a.p.distanceTo(p) - b.p.distanceTo(p));
    W.push(rest.shift());
  }
  return W.map((t) => t.p);
}
/** Tafel hinter einem Namen, so breit wie der Text: Er bleibt auch vor dem weißen Arm lesbar */
function tafel(text, x) {
  const w = Math.min(4.1, x.measureText(text).width / 100 * 0.65 + 0.42) / 2, h = 0.46, r = 0.14, f = new THREE.Shape();
  f.moveTo(-w + r, -h);
  for (const [a, b, q] of [[w - r, -h + r, -1], [w - r, h - r, 0], [-w + r, h - r, 1], [-w + r, -h + r, 2]]) f.absarc(a, b, r, q * Math.PI / 2, (q + 1) * Math.PI / 2, false);
  return new THREE.ShapeGeometry(f, 6);
}
/** weicher runder Schein */
function schein() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d', { willReadFrequently: true }), g = x.createRadialGradient(64, 64, 20, 64, 64, 64);
  [[0, 0.9], [0.35, 0.42], [0.7, 0.10], [1, 0]].forEach(([s, a]) => g.addColorStop(s, `rgb(255 255 255 / ${a})`));
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

/** N = Nachbarn je Baustein → { P, T, waehle(i), platz(i) in P, ort(i) in der Welt, oben(i) Punkt für das Schild, aus(), bild(d, e) } */
export async function sternbild(A, k, N, klick) {
  await schrift();
  const P = new THREE.Group(), ak = farbe('akzent'), tx = farbe('text'), px = A.handy ? 128 : 256, v = new V(), blick = new THREE.Quaternion(), dreh = new THREE.Quaternion();
  let nr = 0, wahl = 0, w = 0, ziel = 0, zeigt = -1;
  const T = [...k.el.querySelectorAll('.stapel > li')].flatMap((l, r) => [...l.querySelectorAll('.marke-t')].map((e) => ({ nr: nr++, r, e, name: e.querySelector('.name').textContent }))),
    rollen = [...k.el.querySelectorAll('.rolle')].map((e) => [e.dataset.de || e.innerHTML, e.dataset.en || e.innerHTML]), orte = plaetze(T.length), rund = new THREE.CircleGeometry(1, 48), quad = new THREE.PlaneGeometry(2, 2), band = new THREE.PlaneGeometry(4.2, 1.05);
  const mess = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  mess.font = '600 100px "Hanken Grotesk"';
  P.position.z = MITTE;
  P.visible = false;
  A.B.S.add(P);
  for (const t of T) {
    const G = t.G = new THREE.Group();
    G.position.copy(t.p = orte[t.nr]);
    t.gross = 0.038 + 0.0022 * Math.min(12, N[t.nr].length); // stark vernetzt = größer
    t.k = t.n = t.deck = 0; // Leuchten der Wahl · Name · Deckkraft
    t.scheibe = flaeche(rund, 5);
    t.zeichen = flaeche(quad, 6, { map: aufdruck({ z: t.e.dataset.z, kreis: true, px }) });
    t.schild = flaeche(band, 7, { map: aufdruck({ text: t.name, px: px / 2, breit: 4 }) });
    t.schild.material.color = tx;
    t.tafel = flaeche(tafel(t.name, mess), 6);
    t.schild.position.y = t.tafel.position.y = -1.6;
    G.add(t.scheibe, t.zeichen, t.tafel, t.schild);
    P.add(G);
  }
  const paare = N.flatMap((L, a) => L.filter((b) => b > a).flatMap((b) => [T[a].p, T[b].p])), alle = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(paare), new THREE.LineBasicMaterial({ transparent: true, depthWrite: false, opacity: 0 }));
  alle.material.color = tx;
  alle.userData.ohneBau = true;
  P.add(alle);
  const figuren = rollen.flatMap((_, r) => {
    const L = T.filter((t) => t.r === r);
    if (L.length < 2) return [];
    const f = new Faden(L.length, { farbe: tx, breite: 1.1 });
    f.setze(figur(L));
    f.r = r;
    f.k = 0;
    P.add(f);
    return [f];
  });
  const boden = new Faden(96, { farbe: ak, breite: 1.2 }), halo = flaeche(quad, 4, { map: schein() });
  boden.setze(kreis(0.62, 0.002 - MITTE, 96));
  halo.material.color = ak;
  halo.k = 0;
  P.add(boden, halo);
  const ort = (i, aus = new V(), hoch = 0) => {
    P.localToWorld(aus.copy(T[i].p));
    aus.z += hoch;
    return aus;
  };
  const griffe = T.map((t) => A.griffe.neu({ kap: k, name: [t.name, t.name], art: 'leer still', mass: 64, doppelt: true, an: () => k.e > 0.95, klick: () => klick(t.nr), ort: () => ort(t.nr, v) }));
  griffe.forEach((g, i) => {
    g.b.addEventListener('pointermove', (e) => { zeigt = griffe.indexOf(A.griffe.naechster(g, e)); });
    g.b.addEventListener('pointerleave', () => { zeigt = -1; });
  });
  /** Namen der Nachbarn von vorn nach hinten; was einen schon gesetzten berührt, bleibt weg. Den Namen unter dem Zeiger zeigt der Zeiger selbst */
  const namen = () => {
    const kam = A.B.K, belegt = [], K = kam.position, L = N[wahl].filter((i) => i !== zeigt);
    for (const i of L) T[i].weit = ort(i, v).distanceTo(K);
    const mass = (i) => { // Höhe eines Zeichens im Bild (px)
      const a = A.griffe.px(ort(i, v)), b = A.griffe.px(ort(i, v, T[i].gross));
      return [a, Math.abs(a.y - b.y) * 1.08];
    }, kasten = (a, r, oben, unten, b) => [a.x - b, a.y + r * oben, a.x + b, a.y + r * unten], [m, r] = mass(wahl);
    belegt.push(kasten(m, r * 1.55, -1.1, 1.1, r * 1.7), [m.x - 70, m.y - r * 1.6 - 50, m.x + 70, m.y - r * 1.6]); // die Wahl und ihr Schild
    for (const t of T) {
      t.nenn = false;
      if (t.nr === wahl || t.deck < 0.5) continue;
      const [a, q] = mass(t.nr); // kein Name läuft über ein gut sichtbares Zeichen
      belegt.push(kasten(a, q, -0.95, 0.95, q * 0.95));
    }
    for (const i of L.sort((a, b) => T[a].weit - T[b].weit)) {
      const [a, q] = mass(i), b = kasten(a, q, 1.15, 2.05, Math.min(2.1, T[i].name.length * 0.20 + 0.15) * q);
      if (belegt.some((c) => b[0] < c[2] && c[0] < b[2] && b[1] < c[3] && c[1] < b[3])) continue;
      belegt.push(b);
      T[i].nenn = true;
    }
  };
  return {
    P, T, rollen, ort, halo, alle,
    platz: (i) => T[i].p.clone(),
    oben: (i, aus) => ort(i, aus, T[i].gross * 1.75),
    waehle(i) { wahl = i; },
    aus() { zeigt = -1; },
    bild(d, e) {
      P.visible = e > 0.01;
      if (!P.visible) return;
      const K = A.B.K, hell = uni.uHell.value, leise = misch(LEISE, 1, hell), p = T[wahl].p;
      ziel = Math.atan2(K.position.y, K.position.x) - NEBEN - Math.atan2(p.y, p.x);
      ziel -= Math.round((ziel - w) / ZWEI_PI) * ZWEI_PI; // kurzer Weg
      w = d > 1 ? ziel : nach(w, ziel, 1.6, d);
      P.rotation.z = w;
      P.updateWorldMatrix(true, false);
      blick.copy(K.quaternion).premultiply(P.getWorldQuaternion(dreh).invert());
      const n = K.position.length(), da = stufe(e, 0.6, 1);
      if (e > 0.8) namen();
      T.forEach((t, i) => {
        const nb = N[wahl].includes(i), z = stufe(e, 0.2 + (i % 9) * 0.05, 0.6 + (i % 9) * 0.05), nah = klemm(0.5 + (n - ort(i, v).distanceTo(K.position)) / 1.3);
        t.k = nach(t.k, i === wahl ? 1 : nb ? 0.4 : 0, 7, d);
        t.n = nach(t.n, t.nenn && e > 0.8 ? 1 : 0, 9, d);
        const voll = klemm(t.k * 1.8 - 0.75), deck = t.deck = z * misch(0.30, 1, Math.max(nah, klemm(t.k * 2.5), i === zeigt ? 1 : 0));
        t.G.quaternion.copy(blick);
        t.G.scale.setScalar(t.gross * (0.4 + 0.6 * sanft(z)) * (1 + 0.55 * voll));
        t.scheibe.material.color.copy(DUNKEL).lerp(WEISS, hell).lerp(ak, voll);
        t.scheibe.material.opacity = deck * 0.94;
        t.zeichen.material.color.copy(tx).lerp(ak, klemm(t.k * 2.5) * (1 - voll)).lerp(hell > 0.5 ? WEISS : DUNKEL, voll);
        t.zeichen.material.opacity = deck;
        t.schild.material.opacity = t.n;
        t.tafel.material.color.copy(DUNKEL).lerp(WEISS, hell);
        t.tafel.material.opacity = t.n * 0.72;
        t.schild.visible = t.tafel.visible = t.n > 0.01;
      });
      halo.k = nach(halo.k, zeigt >= 0 && e > 0.9 ? 1 : 0, 8, d);
      halo.visible = halo.k > 0.01;
      if (zeigt >= 0) {
        halo.position.copy(T[zeigt].p);
        halo.r = T[zeigt].G.scale.x * 1.9;
      }
      if (halo.visible) {
        halo.quaternion.copy(blick);
        halo.scale.setScalar(halo.r);
        halo.material.opacity = halo.k * SCHEIN;
      }
      alle.material.opacity = da * NETZ * leise;
      for (const f of figuren) {
        f.k = nach(f.k, T[wahl].r === f.r ? FIGUR_AN : FIGUR, 5, d);
        f.U.uK.value = da * f.k * leise;
      }
      boden.U.uK.value = da * 0.25 * leise;
    }
  };
}
