// Einblendungen der MR-Brille: Zeichenbausteine und Ebenen aus der echten Oberfläche (twin/mr_draw.js, mr_layers.js), hier vor dem Arm der Seite.
// Linien sind Flächen mit echter Breite in Metern, Etiketten halten ihre Lesegröße.
import * as THREE from 'three';
import { T, beiSprache, klemm } from './hilfe.js';
/** Wörter der Einblendungen, deutsch und englisch */
const WORT = {
  aus: ['ausgerichtet', 'aligned'],
  reich: ['der Reichweite', 'of reach used'],
  z: ['über der Z-Grenze', 'above Z limit'],
  an: ['Sauger an', 'Suction on'],
  ab: ['Sauger aus', 'Suction off'],
  frei: ['Beim Fahren Abstand halten', 'Keep-out while moving'],
  hin: ['0,69 m um den Sockel, nur ein Hinweis', '0.69 m around the base · hint only'],
  pc: ['Am PC zurücksetzen', 'Reset at the PC'],
  gel: ['nah an der Gelenkgrenze', 'close to the joint limit']
}, wort = (n) => T(...WORT[n]), beide = (n, f) => WORT[n].map(f);
const FONT = '"Plus Jakarta Sans", system-ui, sans-serif',
  fitText = (c, t, w) => {
    if (c.measureText(t).width <= w) return t;
    while (t.length > 1 && c.measureText(t + '…').width > w) t = t.slice(0, -1);
    return t + '…';
  };
/** jedes Material läuft durch diese Funktion (Maske der Brillengläser) */
let maske = (m) => m;
export const setzeMaske = (f) => { maske = f; };
const INK = Object.freeze({
  line: 0xf8fafc, info: 0x38bdf8, ok: 0x34d399, warn: 0xfbbf24, stop: 0xef4444,
  case: 0x060b18,
});
// Ton -> Linienfarbe. n = normal (weiss), Farbe nur für Abweichung.
const TONE_INK = Object.freeze({ n: INK.line, info: INK.info, ok: INK.ok, warn: INK.warn, err: INK.stop });
const TXT = { n: '#f8fafc', info: '#7dd3fc', ok: '#6ee7b7', warn: '#fcd34d', err: '#fca5a5' };
const TAU = Math.PI * 2;
const CASE_W = 0.006;          // Kontur: 3 mm je Seite
const CASE_OP = 0.78;
// Unter den Etiketten des Twins (bis 999) und dem TCP-Gizmo (1500), xr_ui.js XR_ORDER
const ORDER = { band: 979, cas: 980, ink: 981, dot: 982, label: 995 };

function flatMat(color, opacity = 1) {
  return maske(new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide }));
}
let caseMat = null;
// top = ohne Tiefentest: liegt immer vor dem Arm
let caseMatTop = null;
export const beginne = () => {
  caseMat = flatMat(INK.case, CASE_OP);
  caseMatTop = flatMat(INK.case, CASE_OP);
  caseMatTop.depthTest = false;
};
const onTop = (mat) => { mat.depthTest = false; return mat; };
const caseMeshes = [];
let casing = true;

// Dunkle Kontur an/aus (aus in der durchsichtigen Brille)
function setCasing(on) {
  casing = !!on;
  for (const m of caseMeshes) m.visible = casing;
}

// ── Flache Formen in der XY-Ebene (Lage/Drehung über obj) ───────────────────
function quadGeo(n) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 18), 3));
  return g;
}
// Viereck a-b-c-d als zwei Dreiecke ab Index k; z bleibt 0
function quad(p, k, ax, ay, bx, by, cx, cy, dx, dy) {
  p[k] = ax; p[k + 1] = ay; p[k + 3] = bx; p[k + 4] = by; p[k + 6] = cx; p[k + 7] = cy;
  p[k + 9] = ax; p[k + 10] = ay; p[k + 12] = cx; p[k + 13] = cy; p[k + 15] = dx; p[k + 16] = dy;
  return k + 18;
}
function writeArc(mesh, k, r, w, a0, a1, seg) {
  const p = mesh.geometry.attributes.position.array;
  const ri = Math.max(0, r - w / 2), ro = r + w / 2;
  let c0 = Math.cos(a0), s0 = Math.sin(a0);
  for (let i = 1; i <= seg; i++) {
    const a = a0 + (a1 - a0) * (i / seg), c1 = Math.cos(a), s1 = Math.sin(a);
    k = quad(p, k, c0 * ri, s0 * ri, c0 * ro, s0 * ro, c1 * ro, s1 * ro, c1 * ri, s1 * ri);
    c0 = c1; s0 = s1;
  }
  return k;
}
// Strecke mit Breite w; ext verlängert beide Enden (Kontur)
function writeSeg(mesh, k, x0, y0, x1, y1, w, ext) {
  const p = mesh.geometry.attributes.position.array;
  const len = Math.hypot(x1 - x0, y1 - y0) || 1;
  const ux = (x1 - x0) / len, uy = (y1 - y0) / len, nx = -uy * w / 2, ny = ux * w / 2;
  const ax = x0 - ux * ext, ay = y0 - uy * ext, bx = x1 + ux * ext, by = y1 + uy * ext;
  return quad(p, k, ax + nx, ay + ny, ax - nx, ay - ny, bx - nx, by - ny, bx + nx, by + ny);
}
const touch = (mesh) => { mesh.geometry.attributes.position.needsUpdate = true; };

function flatMesh(nQuads, mat, order) {
  const m = new THREE.Mesh(quadGeo(nQuads), mat);
  m.renderOrder = order;
  m.frustumCulled = false;      // Punkte ändern sich im Puffer, die Hüllkugel nicht
  return m;
}
function asCase(mesh) {
  mesh.visible = casing;
  caseMeshes.push(mesh);
  return mesh;
}
// Linie + Kontur als ein Objekt: { obj, mat (Farbe der Linie), ink, cas }
function pair(nQuads, color, opacity, cased, top) {
  const obj = new THREE.Group();
  const cas = cased ? asCase(flatMesh(nQuads, top ? caseMatTop : caseMat, ORDER.cas)) : null;
  const ink = flatMesh(nQuads, top ? onTop(flatMat(color, opacity)) : flatMat(color, opacity), ORDER.ink);
  if (cas) obj.add(cas);
  obj.add(ink);
  return { obj, mat: ink.material, ink, cas };
}

// Kreisbogen um den Ursprung: set(Radius, Breite, von, bis) - auch je Bild
function arcLine(color, { opacity = 1, cased = true, seg = 96, top = false } = {}) {
  const s = pair(seg, color, opacity, cased, top);
  s.set = (r, w, a0 = 0, a1 = TAU) => {
    writeArc(s.ink, 0, r, w, a0, a1, seg); touch(s.ink);
    if (s.cas) { writeArc(s.cas, 0, r, w + CASE_W, a0, a1, seg); touch(s.cas); }
    return s;
  };
  return s;
}

// Gestrichelter Vollkreis: n Striche, duty = Anteil Strich je Teilung
function dashRing(r, w, n, duty, color, { opacity = 1, cased = true } = {}) {
  const s = pair(n, color, opacity, cased, false);
  const step = TAU / n;
  for (let i = 0, k = 0, kc = 0; i < n; i++) {
    k = writeArc(s.ink, k, r, w, i * step, (i + duty) * step, 1);
    if (s.cas) kc = writeArc(s.cas, kc, r, w + CASE_W, i * step, (i + duty) * step, 1);
  }
  return s;
}

// n Strecken: set([x0, y0, x1, y1, …], Breite) - auch je Bild (Array wird nur gelesen)
function segLines(n, color, { opacity = 1, cased = true, top = false } = {}) {
  const s = pair(n, color, opacity, cased, top);
  s.set = (segs, w) => {
    for (let i = 0, k = 0, kc = 0; i < n; i++) {
      const j = i * 4;
      k = writeSeg(s.ink, k, segs[j], segs[j + 1], segs[j + 2], segs[j + 3], w, 0);
      if (s.cas) kc = writeSeg(s.cas, kc, segs[j], segs[j + 1], segs[j + 2], segs[j + 3], w + CASE_W, CASE_W / 2);
    }
    touch(s.ink);
    if (s.cas) touch(s.cas);
    return s;
  };
  return s;
}

// Verlaufsband (Ringausschnitt): Deckkraft innen aIn -> außen aOut, Farbe über mat.color
function band(rIn, rOut, aIn, aOut, color, { a0 = 0, a1 = TAU, top = false } = {}) {
  const geo = new THREE.RingGeometry(rIn, rOut, Math.max(8, Math.ceil(120 * (a1 - a0) / TAU)), 6, a0, a1 - a0);
  const p = geo.attributes.position, cs = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) {
    const f = (Math.hypot(p.getX(i), p.getY(i)) - rIn) / (rOut - rIn);
    cs[i * 4] = 1; cs[i * 4 + 1] = 1; cs[i * 4 + 2] = 1; cs[i * 4 + 3] = aIn + (aOut - aIn) * f;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cs, 4));
  const mat = maske(new THREE.MeshBasicMaterial({ color, vertexColors: true, transparent: true, depthWrite: false, depthTest: !top, side: THREE.DoubleSide }));
  const obj = new THREE.Mesh(geo, mat);
  obj.renderOrder = ORDER.band;
  return { obj, mat };
}

// Punkt mit Kontur
function dot(r, color) {
  const obj = new THREE.Group();
  const cas = asCase(new THREE.Mesh(new THREE.CircleGeometry(r + CASE_W / 2, 24), caseMat));
  cas.renderOrder = ORDER.ink;
  const ink = new THREE.Mesh(new THREE.CircleGeometry(r, 24), flatMat(color));
  ink.renderOrder = ORDER.dot;
  obj.add(cas, ink);
  return { obj, mat: ink.material };
}

// Stab im Raum (Lot, Blickrichtung): span(von, nach) setzt Lage, Richtung, Länge
const Z_AXIS = new THREE.Vector3(0, 0, 1);
const tmpDir = new THREE.Vector3();
function rod(radius, color, { opacity = 1, cased = true } = {}) {
  const obj = new THREE.Group();
  const tube = (r, mat, order) => {
    const geo = new THREE.CylinderGeometry(r, r, 1, 10, 1, true);
    geo.rotateX(Math.PI / 2); geo.translate(0, 0, 0.5);       // Achse +Z, von 0 bis 1
    const m = new THREE.Mesh(geo, mat);
    m.renderOrder = order; m.frustumCulled = false;
    obj.add(m);
    return m;
  };
  if (cased) asCase(tube(radius + 0.0018, caseMat, ORDER.cas));
  const ink = tube(radius, flatMat(color, opacity), ORDER.ink);
  const s = { obj, mat: ink.material };
  s.span = (ax, ay, az, bx, by, bz) => {
    tmpDir.set(bx - ax, by - ay, bz - az);
    const len = tmpDir.length();
    obj.visible = len > 1e-4;
    if (!obj.visible) return;
    obj.position.set(ax, ay, az);
    obj.scale.set(1, 1, len);
    obj.quaternion.setFromUnitVectors(Z_AXIS, tmpDir.divideScalar(len));
  };
  return s;
}

// ── Etiketten (Canvas-Sprites, doppelt aufgelöst) ───────────────────────────
const PX_PER_M = 1500;      // 15 px Schrift = 1 cm in der Welt bei Faktor 1
const RES = 2;
const NEAR_M = 0.85;        // bis hier Mindestgröße, danach wächst das Etikett mit dem Abstand
const GROW_MAX = 3.2;
/** Wert, Einheit, Wort darunter */
const F_WERT = `500 24px ${FONT}`, F_EINHEIT = `400 15px ${FONT}`, F_WORT = `400 14px ${FONT}`;
const labels = [];
const mctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });

function tw(font, text) {
  mctx.font = font;
  return mctx.measureText(text).width;
}
/** Warnung: Schrift mit fester dunkler Kontur, vor jedem Hintergrund zu sehen */
function txt(c, text, x, y, font, color) {
  c.font = font; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  c.lineJoin = 'round'; c.lineWidth = Math.max(3, parseInt(font.split(' ')[1], 10) * 0.2);
  c.strokeStyle = 'rgba(6,11,24,0.94)'; c.strokeText(text, x, y);
  c.fillStyle = color; c.fillText(text, x, y);
}
let hellesBild = false;
const WEIT = 4000; // so weit links liegt die Schrift, die nur ihren Schein ins Bild wirft
const TXT_HELL = { n: '#0f1b24', info: '#0369a1', ok: '#047857', warn: '#92400e', err: '#b91c1c' }, tinte = (ton = 'n') => (hellesBild ? TXT_HELL : TXT)[ton];
/** Dunkle Schrift auf hellem Bild wirkt dünner und verliert ihre Querstriche: dort zwei Stufen kräftiger */
const kraeftig = (font) => font.replace(/^\d+/, (w) => +w + 200), schrift = (font) => (hellesBild ? kraeftig(font) : font);
/** Anzeige ohne Kasten: Nur ein weicher Schein trennt die Schrift vom Bild, dunkel auf hell oder umgekehrt. zeilen = [Text, x, y, Schrift, Ton]; erst alle Scheine, dann alle Texte, sonst überstrahlt eine Zeile die andere */
function sanft(c, zeilen, seite = 'left') {
  c.textAlign = seite; c.textBaseline = 'alphabetic';
  const male = (dx) => {
    for (const [text, x, y, font, ton] of zeilen) {
      c.font = schrift(font); c.fillStyle = tinte(ton);
      c.fillText(text, x - dx, y);
    }
  };
  c.save();
  c.shadowColor = hellesBild ? 'rgba(236,242,242,0.85)' : 'rgba(4,12,16,0.9)'; c.shadowBlur = 9 * RES;
  c.shadowOffsetX = WEIT * RES;
  for (let i = 0; i < 3; i++) male(WEIT); // nur der Schein: Mehrfach gezeichnet würden die Buchstaben selbst fetter
  c.restore();
  male(0);
}

// measure() -> [Breite, Hoehe] in px; draw(ctx, w, h, data, label)
function makeLabel(measure, draw) {
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d', { willReadFrequently: true });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const sprite = new THREE.Sprite(maske(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false })));
  sprite.renderOrder = ORDER.label;
  sprite.frustumCulled = false;      // versetzte Etiketten (place dx) liegen neben ihrem Ankerpunkt
  const L = { sprite, w: 1, h: 1, ax: 0.5, ay: 0, dx: 0, size: 1, data: null };
  // Anker im Etikett (0..1) + Versatz nach rechts im Bild in m (wächst mit dem Etikett)
  L.place = (ax, ay, dx = 0) => {
    L.ax = ax; L.ay = ay; L.dx = dx;
    sprite.center.set(ax - dx * PX_PER_M / L.w, ay);
    return L;
  };
  L.set = (data) => {
    L.data = data;
    ctx.setTransform(RES, 0, 0, RES, 0, 0);
    ctx.clearRect(0, 0, L.w, L.h);
    draw(ctx, L.w, L.h, data, L);
    tex.needsUpdate = true;
    return L;
  };
  L.layout = () => {
    const m = measure();
    L.w = Math.ceil(m[0]); L.h = Math.ceil(m[1]);
    canvas.width = L.w * RES; canvas.height = L.h * RES;
    tex.dispose();                   // neue Größe -> Textur neu anlegen
    sprite.scale.set(L.w / PX_PER_M, L.h / PX_PER_M, 1);
    L.place(L.ax, L.ay, L.dx);
    if (L.data) L.set(L.data);
  };
  L.layout();
  labels.push(L);
  return L;
}
const widest = (samples, fn) => samples.reduce((m, s) => Math.max(m, fn(s)), 0);

// Kennzahl ohne Kasten: Wert + Einheit, darunter ein Wort, beim Greifer darunter sein Zustand mit Punkt.
// samples = breiteste Inhalte -> feste Größe; set({ value, unit, wort, zustand, an, tone, dev })
function wertLabel(samples) {
  const zwei = samples.some((s) => s.zustand),
    [fw, fe, fo] = [F_WERT, F_EINHEIT, F_WORT].map(kraeftig), // Platz für die breitere Fassung
    breit = (s) => Math.max(tw(fw, s.value) + 5 + tw(fe, s.unit), tw(fo, s.wort), s.zustand ? 14 + tw(fo, s.zustand) : 0);
  return makeLabel(() => [widest(samples, breit) + 28, zwei ? 82 : 61], (c, w, h, d) => {
    const zeilen = [[d.value, 14, 31, F_WERT, d.tone], [d.unit, 19 + tw(schrift(F_WERT), d.value), 31, F_EINHEIT, d.tone], [d.wort, 14, 50, F_WORT, d.tone]];
    if (d.zustand) zeilen.push([d.zustand, 28, 70, F_WORT]);
    sanft(c, zeilen);
    if (!d.zustand) return;
    c.beginPath();
    c.arc(17.5, 65, 3.5, 0, TAU);
    c.lineWidth = 1.2;
    c.fillStyle = c.strokeStyle = tinte(d.an ? 'info' : 'n');
    d.an ? c.fill() : c.stroke();
  });
}

// Freier Text in der Mitte: Warnung (tone) mit fester Kontur, Hinweis leise. samples [{ text, sub }]; set({ text, sub, tone })
function bareLabel(samples, { size = 24, weight = 700 } = {}) {
  const font = `${weight} ${size}px ${FONT}`, subSize = Math.max(14, Math.round(size * 0.6)), subFont = `500 ${subSize}px ${FONT}`;
  const hasSub = samples.some((s) => s.sub);
  return makeLabel(
    () => [widest(samples, (s) => Math.max(tw(kraeftig(font), s.text), s.sub ? tw(kraeftig(subFont), s.sub) : 0)) + 20,
      size * 1.3 + (hasSub ? subSize * 1.45 : 0) + 8],
    (c, w, h, d) => {
      if (!d.text) return;
      const zeile = (t, y, f, ton) => {
        c.font = d.tone ? f : schrift(f);
        t = fitText(c, t, w - 12);
        d.tone ? txt(c, t, w / 2, y, f, TXT[ton]) : sanft(c, [[t, w / 2, y, f]], 'center');
      };
      zeile(d.text, size * 1.05 + 2, font, d.tone);
      if (d.sub) zeile(d.sub, size * 1.05 + 2 + subSize * 1.4, subFont, 'n');
    });
}

// Webfonts laden, dann alle Etiketten neu vermessen und zeichnen (vorher misst
// der Canvas mit der Ersatzschrift -> falsche Breiten).
function whenLabelFonts() {
  if (!document.fonts?.load) return;
  Promise.all([F_WERT, F_EINHEIT, F_WORT].flatMap((f) => [f, kraeftig(f)]).map((f) => document.fonts.load(f).catch(() => null)))
    .then(() => { for (const L of labels) L.layout(); });
}

// Je Bild: Etiketten auf Lesegröße halten und entzerren. boost = Faktor der Ansicht
// (Brille größer). Entzerren: Etiketten, die sich im Bild überdecken wuerden, rücken
// nach oben - zuerst bekommen Abweichungen (dev) ihren Platz, dann der Rest in der
// Reihenfolge des Aufbaus. free = kleine Marke (X, Y), die niemanden verdrängt.
const GAP_NDC = 0.012;
const MAX_RECTS = 48;
const rects = new Float32Array(MAX_RECTS * 4);
let nRects = 0;
const tmpLabel = new THREE.Vector3(), tmpCam = new THREE.Vector3(), tmpView = new THREE.Vector3();
const viewMat = new THREE.Matrix4();
function shown(o) {
  for (let p = o; p; p = p.parent) if (!p.visible) return false;
  return true;
}
function settle(L, camera) {
  const cx = L.ax - L.dx * PX_PER_M / L.w;
  tmpView.copy(tmpLabel).applyMatrix4(viewMat);
  const depth = -tmpView.z, e = camera.projectionMatrix.elements;
  if (depth < 0.05 || nRects >= MAX_RECTS) { L.sprite.center.set(cx, L.ay); return; }
  const w = L.sprite.scale.x * e[0] / depth, h = L.sprite.scale.y * e[5] / depth;
  let x0 = tmpView.x * e[0] / depth - cx * w;
  const x1 = x0 + w;
  let y0 = tmpView.y * e[5] / depth - L.ay * h, lift = 0;
  for (let pass = 0; pass < 4; pass++) {
    let moved = false;
    for (let i = 0; i < nRects; i++) {
      const k = i * 4;
      if (x0 < rects[k + 2] + GAP_NDC && x1 > rects[k] - GAP_NDC && y0 < rects[k + 3] + GAP_NDC && y0 + h > rects[k + 1] - GAP_NDC) {
        const up = rects[k + 3] + GAP_NDC - y0;
        y0 += up; lift += up; moved = true;
      }
    }
    if (!moved) break;
  }
  // rahmen = Platz im Brillenglas [x0, y0, x1, y1] im Bild (-1…1): Die Anzeige bleibt ganz darin, der Rand schneidet sie nie an
  let seit = 0;
  if (L.rahmen) {
    const [a, b, c, d] = L.rahmen, nx = Math.max(a + e[8], Math.min(x0, c + e[8] - w)), ny = Math.max(b + e[9], Math.min(y0, d + e[9] - h));
    seit = nx - x0; lift += ny - y0;
    x0 = nx; y0 = ny;
  }
  L.sprite.center.set(cx - seit / w, L.ay - lift / h);
  const k = nRects++ * 4;
  rects[k] = x0; rects[k + 1] = y0; rects[k + 2] = x0 + w; rects[k + 3] = y0 + h;
}
function scaleLabels(camera, boost = 1) {
  tmpCam.setFromMatrixPosition(camera.matrixWorld);
  viewMat.copy(camera.matrixWorld).invert();
  nRects = 0;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < labels.length; i++) {
      const L = labels[i];
      if ((pass === 0) !== !!(L.rahmen || (L.data && L.data.dev)) || !shown(L.sprite)) continue;
      const dist = L.sprite.getWorldPosition(tmpLabel).distanceTo(tmpCam);
      const k = boost * L.size * Math.min(GROW_MAX, Math.max(1, dist / NEAR_M));
      L.sprite.scale.set(L.w / PX_PER_M * k, L.h / PX_PER_M * k, 1);
      settle(L, camera);
    }
  }
}

// ── Ebenen (twin/mr_layers.js): Tisch, Reichweite, Greiferspitze, Statusring, Gelenkgrenzen, Abstandslinie ──
const TISCH = { x0: -0.082, x1: 1.118, y: 0.40 }, SURF_Z = 0.002, REICH = 0.44, SCHULTER = 0.2435, INNEN = 0.1,
  AUSSEN = Math.sqrt(REICH ** 2 - (SCHULTER - SURF_Z) ** 2), PROX = REICH + 0.25, Z_GRENZE = 0.010, NAH_GELENK = 15 * Math.PI / 180,
  /** Gelenkgrenzen des Arms in rad */
  GRENZEN = [[-6.283, 6.283], [-2.618, 2.618], [-0.061, 5.236], [-6.283, 6.283], [-2.164, 2.164], [-6.283, 6.283]];
export class MrBild {
  constructor() {
    const g = this.g = new THREE.Group(), v = this.v = {}, put = (p, x = 0, y = 0, z = SURF_Z) => {
      p.obj.position.set(x, y, z);
      g.add(p.obj);
      return p;
    }, etikett = (l, x = 0, y = 0, z = 0) => {
      l.sprite.position.set(x, y, z);
      g.add(l.sprite);
      return l;
    };
    beginne();
    // Arbeitsfläche: Eckwinkel der Tischplatte, Güte der Ausrichtung
    const ecken = [], leg = 0.09, { x0, x1, y } = TISCH;
    for (const [x, sx] of [[x0, 1], [x1, -1]]) for (const [w, sy] of [[-y, 1], [y, -1]]) ecken.push(x, w, x + sx * leg, w, x, w, x, w + sy * leg);
    put(segLines(8, INK.line, { opacity: 0.35 }).set(ecken, 0.0015));
    v.aus = etikett(wertLabel(beide('aus', (w) => ({ value: '±4', unit: 'mm', wort: w }))), 0.47, -0.33, 0.014);
    // Reichweite auf dem Tisch
    put(band(AUSSEN - 0.03, AUSSEN, 0, 0.13, INK.info));
    put(arcLine(INK.line, { opacity: 0.4 }).set(AUSSEN, 0.0013));
    v.dreh = new THREE.Group();
    v.dreh.position.z = SURF_Z;
    v.dreh.add(segLines(1, INK.line, { opacity: 0.22 }).set([INNEN, 0, AUSSEN, 0], 0.001).obj);
    v.marke = arcLine(INK.info, { seg: 16, opacity: 0.6 }).set(AUSSEN + 0.007, 0.0024, -0.13, 0.13);
    v.dreh.add(v.marke.obj);
    g.add(v.dreh);
    v.punkt = put(dot(0.003, INK.line));
    v.reich = etikett(wertLabel(beide('reich', (w) => ({ value: '100', unit: '%', wort: w }))));
    // Greiferspitze: Lot, Ringe, Abstand zur Grenze, Greifer
    v.lot = rod(0.0005, INK.line, { opacity: 0.5 });
    v.grenz = rod(0.0009, INK.warn, { opacity: 0.8 });
    v.fuss = new THREE.Group();
    v.fi = arcLine(INK.line, { seg: 32, opacity: 0.55 }).set(0.008, 0.0013);
    v.fa = arcLine(INK.line, { opacity: 0.32, seg: 64 });
    v.fuss.add(v.fi.obj, v.fa.obj);
    v.gr = arcLine(INK.info, { seg: 32, opacity: 0.5 }).set(0.014, 0.0011);
    v.z = wertLabel(beide('z', (w, i) => ({ value: '-888', unit: 'mm', wort: w, zustand: WORT.ab[i] }))).place(0, 0, 0.05);
    g.add(v.lot.obj, v.grenz.obj, v.fuss, v.gr.obj, v.z.sprite);
    // Statusring um die Basis
    v.hb = put(band(INNEN, INNEN + 0.035, 0.2, 0, INK.line));
    v.hr = put(arcLine(INK.line, { opacity: 0.5, cased: false, seg: 64 }).set(INNEN, 0.0013));
    const halt = { text: 'E-STOP', sub: wort('pc'), tone: 'err' };
    v.stopp = etikett(bareLabel(beide('pc', (w) => ({ text: 'E-STOP', sub: w })), { size: 30 }).place(0.5, 1).set(halt), INNEN + 0.06, 0, 0.03);
    v.stopp.sprite.visible = false;
    // Abstandslinie
    put(dashRing(PROX, 0.0026, 72, 0.5, INK.line, { opacity: 0.55 }));
    const frei = { text: wort('frei'), sub: wort('hin') };
    v.frei = etikett(bareLabel(beide('frei', (w, i) => ({ text: w, sub: WORT.hin[i] })), { size: 17, weight: 500 }).set(frei), 0, 0, 0.02);
    // Gelenkgrenzen: nur Gelenke kurz vor ihrer Grenze
    v.gel = GRENZEN.map(([lo, hi], i) => {
      const h = new THREE.Group(), b = arcLine(INK.line, { opacity: 0.6, seg: 64, top: true }).set(0.078, 0.0022, lo, Math.min(hi, lo + TAU)), zone = (a, e) => {
        const z = new THREE.Group();
        z.add(band(0.048, 0.108, 0.5, 0, INK.warn, { a0: a, a1: e, top: true }).obj, arcLine(INK.warn, { seg: 12, top: true }).set(0.078, 0.005, a, e).obj);
        return z;
      }, u = zone(lo, lo + NAH_GELENK), o = zone(hi - NAH_GELENK, hi), n = segLines(1, INK.warn, { top: true }).set([0.065, 0, 0.091, 0], 0.003).obj,
        l = bareLabel(beide('gel', (w) => ({ text: 'J6 · noch 15°', sub: w })), { size: 24 }).place(0, 0.5, 0.105);
      h.add(b.obj, u, o, n, l.sprite);
      h.visible = false;
      h.matrixAutoUpdate = false;
      g.add(h);
      return { h, u, o, n, l, lo, hi, name: 'J' + (i + 1), alt: -1 };
    });
    this.alt = {};
    this.M = new THREE.Matrix4();
    beiSprache(() => { this.alt = {}; for (const x of v.gel) x.alt = -1; });
    whenLabelFonts();
  }
  /** p Greiferspitze (m) · M, q Gelenklagen und -winkel · lage 'idle' | 'moving' | 'estop' · gegriffen */
  bild({ p, M, q, lage, gegriffen, hell }) {
    const { v, alt } = this, az = Math.atan2(p.y, p.x), frei = REICH - Math.hypot(p.x, p.y, p.z - SCHULTER), pct = Math.round(klemm(1 - frei / REICH) * 100), knapp = frei < 0.03;
    setCasing(false);
    if (hellesBild !== hell > 0.5 || !alt.a) {
      hellesBild = hell > 0.5;
      alt.r = alt.z = null;
      alt.a = v.aus.set({ value: '±4', unit: 'mm', wort: wort('aus') });
      v.frei.set({ text: wort('frei'), sub: wort('hin') });
      v.stopp.set({ text: 'E-STOP', sub: wort('pc'), tone: 'err' });
    }
    v.dreh.rotation.z = az;
    v.punkt.obj.position.set(p.x, p.y, SURF_Z + 0.0004);
    // Karte außen am Reichweiten-Ring, neben dem Greifer
    const wr = az - 0.55, rr = AUSSEN + 0.06;
    v.reich.sprite.position.set(Math.cos(wr) * rr, Math.sin(wr) * rr, 0.022);
    const l = Math.max(0, Math.round(frei * 1000)), kr = pct + '|' + l;
    if (kr !== alt.r) {
      alt.r = kr;
      v.marke.mat.color.setHex(knapp ? INK.warn : INK.info);
      v.punkt.mat.color.setHex(knapp ? INK.warn : INK.line);
      v.reich.set({ value: `${pct}`, unit: '%', wort: wort('reich'), tone: knapp ? 'warn' : 'n', dev: knapp });
    }
    v.lot.span(p.x, p.y, SURF_Z, p.x, p.y, p.z);
    v.grenz.span(p.x, p.y, SURF_Z, p.x, p.y, Z_GRENZE);
    v.gr.obj.position.set(p.x, p.y, Z_GRENZE);
    v.fuss.position.set(p.x, p.y, SURF_Z + 0.001);
    const r = Math.min(0.036, 0.024 + Math.max(0, p.z) * 0.3);
    if (Math.abs(r - (alt.f || 0)) > 0.0005) {
      alt.f = r;
      v.fa.set(r, 0.001);
    }
    v.z.sprite.position.set(p.x, p.y, Math.max(0.045, p.z * 0.5));
    const z = Math.round(p.z * 1000), tief = p.z < Z_GRENZE + 0.02;
    if (z !== alt.z || gegriffen !== alt.g) {
      alt.z = z;
      alt.g = gegriffen;
      for (const x of [v.fi, v.fa]) x.mat.color.setHex(tief ? INK.warn : INK.line);
      v.gr.mat.color.setHex(tief ? INK.warn : INK.info);
      v.z.set({ value: `${z - 10}`, unit: 'mm', wort: wort('z'), zustand: wort(gegriffen ? 'an' : 'ab'), an: gegriffen, tone: tief ? 'warn' : 'n', dev: tief });
    }
    if (lage !== alt.l) {
      alt.l = lage;
      const f = TONE_INK[lage === 'estop' ? 'err' : lage === 'moving' ? 'ok' : 'n'];
      v.hb.mat.color.setHex(f);
      v.hb.mat.opacity = { estop: 1, moving: 0.8 }[lage] || 0.55;
      v.hr.mat.color.setHex(f);
      v.stopp.sprite.visible = lage === 'estop';
    }
    const rest = v.gel.map((x, i) => Math.min(q[i] - x.lo, x.hi - q[i])), knappste = rest.indexOf(Math.min(...rest));
    v.gel.forEach((x, i) => {
      const w = q[i], a = w - x.lo, b = x.hi - w, nah = rest[i] < NAH_GELENK;
      x.h.visible = nah;
      if (!nah) return;
      x.l.sprite.visible = i === knappste; // zwei Warnungen zugleich passen nicht ins Glas
      x.h.matrix.copy(M[i]).multiply(this.M.makeRotationZ(-w));
      x.n.rotation.z = w;
      x.u.visible = a < b;
      x.o.visible = a >= b;
      const gr = Math.max(0, Math.round(rest[i] * 180 / Math.PI));
      if (gr !== x.alt) {
        x.alt = gr;
        x.l.set({ text: T(`${x.name} · noch ${gr}°`, `${x.name} · ${gr}° left`), sub: wort('gel'), tone: 'warn' });
      }
    });
  }
  /** Ort der Beschriftungen, die zum Betrachter zeigen (w = Winkel der Kamera um die Basis) */
  stelle(w) {
    this.v.frei.sprite.position.set(Math.cos(w - 0.1) * (PROX - 0.05), Math.sin(w - 0.1) * (PROX - 0.05), 0.02);
  }
  /** Platz der Anzeigen im Glas [x0, y0, x1, y1] im Bild (-1…1): Reichweite links, Greifer rechts */
  rahmen(links, rechts) {
    const { reich, z } = this.v;
    reich.rahmen = links;
    z.rahmen = rechts;
    for (const { l } of this.v.gel) l.rahmen = rechts;
    for (const L of [reich, z]) L.sprite.name = (L.sprite.visible = !!L.rahmen) ? 'karte' : ''; // „karte“ = steht gerade in einem Glas
  }
  /** Faktor für groesse(), bei dem ein Schrift-px in der Entfernung d (m) genau m Meter groß ist */
  faktor(m, d) { return m * PX_PER_M / Math.min(GROW_MAX, Math.max(1, d / NEAR_M)); }
  /** Etiketten auf Lesegröße halten und entzerren */
  groesse(K, faktor = 1) { scaleLabels(K, faktor); }
}
