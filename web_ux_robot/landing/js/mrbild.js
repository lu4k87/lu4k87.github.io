// Einblendungen der MR-Brille: Zeichenbausteine und Ebenen aus der echten Oberfläche (twin/mr_draw.js, mr_layers.js), hier vor dem Arm der Seite.
// Linien sind Flächen mit echter Breite in Metern, Etiketten halten ihre Lesegröße.
import * as THREE from 'three';
import { klemm, misch } from './hilfe.js';
const FONT = '"Plus Jakarta Sans", system-ui, sans-serif', MONO = '"JetBrains Mono", ui-monospace, monospace', FA_FONT = '"UX Zeichen"',
  ZEICHEN = { 'fa-crosshairs': '\uf05b', 'fa-circle-dot': '\uf192', 'fa-arrows-down-to-line': '\ue4b8', 'fa-wind': '\uf72e', 'fa-hand': '\uf256' },
  glyphFor = (n) => ZEICHEN[n] || '', letterSpacing = (c, px) => { if ('letterSpacing' in c) c.letterSpacing = px + 'px'; },
  roundRect = (c, x, y, w, h, r) => {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
  },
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
  x: 0xf87171, y: 0x4ade80, case: 0x060b18,
});
// Ton -> Linienfarbe. n = normal (weiss), Farbe nur für Abweichung.
const TONE_INK = Object.freeze({ n: INK.line, info: INK.info, ok: INK.ok, warn: INK.warn, err: INK.stop });
const TXT = { n: '#f8fafc', info: '#7dd3fc', ok: '#6ee7b7', warn: '#fcd34d', err: '#fca5a5' };
const EDGE = {
  n: 'rgba(226,232,240,0.45)', info: 'rgba(56,189,248,0.95)', ok: 'rgba(52,211,153,0.95)',
  warn: 'rgba(251,191,36,0.98)', err: 'rgba(239,68,68,0.98)',
};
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
const PAD = 16;
const F_KEY = `600 15px ${MONO}`, F_VAL = `800 40px ${FONT}`, F_UNIT = `700 22px ${FONT}`, F_SUB = `600 18px ${FONT}`;
const F_CHIP = `700 20px ${FONT}`;
const labels = [];
const mctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });

function tw(font, text, spacing = 0) {
  mctx.font = font; letterSpacing(mctx, spacing);
  return mctx.measureText(text).width;
}
function txt(c, text, x, y, font, color, spacing = 0, outline = false, align = 'left') {
  c.font = font; letterSpacing(c, spacing); c.textAlign = align; c.textBaseline = 'alphabetic';
  if (outline) {
    c.lineJoin = 'round'; c.lineWidth = Math.max(4, parseInt(font.split(' ')[1], 10) * 0.2);
    c.strokeStyle = 'rgba(6,11,24,0.94)'; c.strokeText(text, x, y);
  }
  c.fillStyle = color; c.fillText(text, x, y);
}
// Tafel: Rand rundum gleich, bei Abweichung (dev) in der Farbe des Tons
function plate(c, x, w, h, tone, dev) {
  roundRect(c, x + 2, 2, w - 4, h - 4, 10);
  c.fillStyle = 'rgba(8,14,28,0.84)'; c.fill();
  c.lineWidth = dev ? 3 : 1.5; c.strokeStyle = dev ? EDGE[tone] : EDGE.n; c.stroke();
}

// measure() -> [Breite, Hoehe] in px; draw(ctx, w, h, data, label)
function makeLabel(measure, draw) {
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d', { willReadFrequently: true });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const sprite = new THREE.Sprite(maske(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false })));
  sprite.renderOrder = ORDER.label;
  sprite.frustumCulled = false;      // versetzte Etiketten (place dx) liegen neben ihrem Ankerpunkt
  const L = { sprite, w: 1, h: 1, ax: 0.5, ay: 0, dx: 0, size: 1, data: null, free: false };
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

// Kennzahl: Schlüssel (+ Icon) / grosser Wert + Einheit / Zusatzzeile.
// samples = breiteste Inhalte [{ key, icon, value, unit, sub }] -> feste Tafelgröße.
// set({ key, icon, value, unit, sub, tone, dev })
function kvLabel(samples) {
  const hasSub = samples.some((s) => s.sub);
  const width = (s) => Math.max(tw(F_KEY, s.key, 1.5) + (s.icon ? 26 : 0),
    tw(F_VAL, s.value) + (s.unit ? 8 + tw(F_UNIT, s.unit) : 0), s.sub ? tw(F_SUB, s.sub) : 0);
  return makeLabel(
    () => [widest(samples, width) + PAD * 2, PAD + 16 + 42 + (hasSub ? 26 : 0) + PAD - 2],
    (c, w, h, d) => {
      const tone = d.tone || 'n', icon = d.icon ? glyphFor(d.icon) : '';
      plate(c, 0, w, h, tone, !!d.dev);
      let x = PAD;
      if (icon) { txt(c, icon, x, PAD + 14, `900 15px ${FA_FONT}`, TXT[tone]); x += 26; }
      c.font = F_KEY;
      txt(c, fitText(c, d.key, w - PAD - x), x, PAD + 13, F_KEY, TXT.n, 1.5);
      txt(c, d.value, PAD, PAD + 52, F_VAL, TXT[tone]);
      if (d.unit) txt(c, d.unit, PAD + tw(F_VAL, d.value) + 8, PAD + 52, F_UNIT, TXT[tone]);
      c.font = F_SUB;
      if (d.sub) txt(c, fitText(c, d.sub, w - PAD * 2), PAD, PAD + 76, F_SUB, TXT.n);
    });
}

// Freier Text mit dunkler Kontur, ohne Tafel. samples [{ text, sub }]; set({ text, sub, tone })
function bareLabel(samples, { size = 30, weight = 800 } = {}) {
  const font = `${weight} ${size}px ${FONT}`, subSize = Math.max(17, Math.round(size * 0.6)), subFont = `600 ${subSize}px ${FONT}`;
  const hasSub = samples.some((s) => s.sub);
  return makeLabel(
    () => [widest(samples, (s) => Math.max(tw(font, s.text), s.sub ? tw(subFont, s.sub) : 0)) + 20,
      size * 1.3 + (hasSub ? subSize * 1.45 : 0) + 8],
    (c, w, h, d) => {
      if (!d.text) return;
      c.font = font;
      txt(c, fitText(c, d.text, w - 12), w / 2, size * 1.05 + 2, font, TXT[d.tone || 'n'], 0, true, 'center');
      c.font = subFont;
      if (d.sub) txt(c, fitText(c, d.sub, w - 12), w / 2, size * 1.05 + 2 + subSize * 1.4, subFont, TXT.n, 0, true, 'center');
    });
}

// Kleine Marke: Icon + Text; die Tafel ist so breit wie der Text und liegt auf der
// Seite des Ankers. samples [{ icon, text }]; set({ icon, text, tone, dev })
function chipLabel(samples) {
  const width = (s) => tw(F_CHIP, s.text) + (s.icon ? 30 : 0) + 28;
  return makeLabel(
    () => [widest(samples, width), 42],
    (c, w, h, d, L) => {
      if (!d.text) return;
      const tone = d.tone || 'n', icon = d.icon ? glyphFor(d.icon) : '';
      const cw = Math.min(w, Math.ceil(width(d)));
      const x0 = L.ax > 0.75 ? w - cw : L.ax < 0.25 ? 0 : (w - cw) / 2;
      plate(c, x0, cw, h, tone, !!d.dev);
      let x = x0 + 14;
      if (icon) { txt(c, icon, x, 28, `900 17px ${FA_FONT}`, TXT[tone]); x += 30; }
      c.font = F_CHIP;
      txt(c, fitText(c, d.text, x0 + cw - 14 - x), x, 28, F_CHIP, TXT[tone]);
    });
}

// Webfonts laden, dann alle Etiketten neu vermessen und zeichnen (vorher misst
// der Canvas mit der Ersatzschrift -> falsche Breiten).
function whenLabelFonts(done) {
  if (!document.fonts?.load) return;
  Promise.all([F_KEY, F_VAL, F_UNIT, F_SUB, F_CHIP, `900 15px ${FA_FONT}`].map((f) => document.fonts.load(f).catch(() => null)))
    .then(() => { for (const L of labels) L.layout(); done(); });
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
  if (L.free || depth < 0.05 || nRects >= MAX_RECTS) { L.sprite.center.set(cx, L.ay); return; }
  const w = L.sprite.scale.x * e[0] / depth, h = L.sprite.scale.y * e[5] / depth;
  let x0 = tmpView.x * e[0] / depth - cx * w;
  const x1 = x0 + w;
  let y0 = tmpView.y * e[5] / depth - L.ay * h, lift = 0;
  for (let pass = 0; pass < 4 && !L.auf; pass++) {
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
  // rahmen = Platz im Brillenglas [x0, y0, x1, y1] im Bild (-1…1): Die Karte bleibt ganz darin, der Rand schneidet sie nie an; darueber = Marke, die über ihr noch Platz braucht
  let seit = 0;
  if (L.rahmen) {
    // auf = Karte, über der diese Marke fest sitzt: Beide weichen zusammen aus, sonst springt die Marke auf die andere Seite
    if (L.auf) { x0 = L.auf.bei[0]; y0 = L.auf.bei[1]; lift = y0 - (tmpView.y * e[5] / depth - L.ay * h); seit = x0 - (tmpView.x * e[0] / depth - cx * w); }
    const [a, b, c, d] = L.rahmen, oben = d + e[9] - (L.darueber ? h * L.darueber.h / L.h + GAP_NDC * 1.5 : 0),
      nx = Math.max(a + e[8], Math.min(x0, c + e[8] - w)), ny = Math.max(b + e[9], Math.min(y0, oben - h));
    seit += nx - x0; lift += ny - y0;
    x0 = nx; y0 = ny;
    L.bei = [x0, y0 + h + GAP_NDC * 1.4];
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
  constructor(basis) {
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
    // Arbeitsfläche: Eckwinkel der Tischplatte, Achsen X/Y, Güte der Ausrichtung
    const ecken = [], leg = 0.09, { x0, x1, y } = TISCH;
    for (const [x, sx] of [[x0, 1], [x1, -1]]) for (const [w, sy] of [[-y, 1], [y, -1]]) ecken.push(x, w, x + sx * leg, w, x, w, x, w + sy * leg);
    put(segLines(8, INK.line, { opacity: 0.95 }).set(ecken, 0.005));
    const pfeil = (a, b, farbe) => {
      const w = Math.atan2(b, a), h = (s) => [a, b, a - Math.cos(w + s * 0.5) * 0.022, b - Math.sin(w + s * 0.5) * 0.022];
      return segLines(3, farbe).set([0, 0, a, b, ...h(1), ...h(-1)], 0.004);
    };
    put(pfeil(0.16, 0, INK.x));
    put(pfeil(0, 0.16, INK.y));
    for (const [text, a, b] of [['X', 0.2, 0], ['Y', 0, 0.2]]) etikett(bareLabel([{ text }], { size: 22 }).place(0.5, 0.5).set({ text }), a, b, 0.014).free = true;
    const gut = { icon: 'fa-crosshairs', text: 'Aligned ±4 mm' };
    v.aus = etikett(chipLabel([gut]).set(gut), 0.47, -0.33, 0.014);
    // Reichweite auf dem Tisch
    put(band(AUSSEN - 0.08, AUSSEN, 0, 0.5, INK.info));
    put(arcLine(INK.line, { opacity: 0.92 }).set(AUSSEN, 0.004));
    put(dashRing(INNEN, 0.003, 36, 0.5, INK.line, { opacity: 0.8 }));
    v.dreh = new THREE.Group();
    v.dreh.position.z = SURF_Z;
    v.dreh.add(segLines(1, INK.line, { opacity: 0.6 }).set([INNEN, 0, AUSSEN, 0], 0.0022).obj);
    v.marke = arcLine(INK.info, { seg: 16 }).set(AUSSEN + 0.014, 0.012, -0.22, 0.22);
    v.dreh.add(v.marke.obj);
    g.add(v.dreh);
    v.punkt = put(dot(0.009, INK.line));
    v.reich = etikett(kvLabel([{ key: 'REACH USED', icon: 'fa-circle-dot', value: '100', unit: '%', sub: '440 mm left' }]));
    // Greiferspitze: Lot, Ringe, Abstand zur Grenze, Greifer
    v.lot = rod(0.0013, INK.line, { opacity: 0.95 });
    v.grenz = rod(0.0022, INK.warn);
    v.fuss = new THREE.Group();
    v.fi = arcLine(INK.line, { seg: 32 }).set(0.012, 0.004);
    v.fa = arcLine(INK.line, { opacity: 0.85, seg: 64 });
    v.fs = segLines(4, INK.line, { opacity: 0.9 });
    v.fuss.add(v.fi.obj, v.fa.obj, v.fs.obj);
    v.gr = arcLine(INK.info, { seg: 32 }).set(0.02, 0.003);
    v.z = kvLabel([{ key: 'TO Z LIMIT', icon: 'fa-arrows-down-to-line', value: '-888', unit: 'mm', sub: 'Nozzle Z -888 mm' }]).place(0, 0, 0.05);
    v.griff = chipLabel([{ icon: 'fa-wind', text: 'Suction off' }]).place(0, 0, 0.05);
    g.add(v.lot.obj, v.grenz.obj, v.fuss, v.gr.obj, v.z.sprite, v.griff.sprite);
    // Statusring um die Basis
    v.hb = put(band(INNEN, INNEN + 0.09, 0.75, 0, INK.line));
    v.hr = put(arcLine(INK.line, { opacity: 0.95, cased: false, seg: 64 }).set(INNEN, 0.003));
    const halt = { text: 'E-STOP', sub: 'Reset at the PC', tone: 'err' };
    v.stopp = etikett(bareLabel([halt], { size: 44 }).place(0.5, 1).set(halt), INNEN + 0.06, 0, 0.03);
    v.stopp.sprite.visible = false;
    // Abstandslinie
    put(dashRing(PROX, 0.005, 72, 0.55, INK.line, { opacity: 0.85 }));
    const frei = { text: 'Keep-out while moving', sub: '0.69 m around the base · hint only' };
    v.frei = etikett(bareLabel([frei], { size: 24 }).set(frei), 0, 0, 0.02);
    // Gelenkgrenzen: nur Gelenke kurz vor ihrer Grenze
    v.gel = GRENZEN.map(([lo, hi], i) => {
      const h = new THREE.Group(), b = arcLine(INK.line, { opacity: 0.9, seg: 64, top: true }).set(0.078, 0.004, lo, Math.min(hi, lo + TAU)), zone = (a, e) => {
        const z = new THREE.Group();
        z.add(band(0.048, 0.108, 0.5, 0, INK.warn, { a0: a, a1: e, top: true }).obj, arcLine(INK.warn, { seg: 12, top: true }).set(0.078, 0.0088, a, e).obj);
        return z;
      }, u = zone(lo, lo + NAH_GELENK), o = zone(hi - NAH_GELENK, hi), n = segLines(1, INK.warn, { top: true }).set([0.062, 0, 0.094, 0], 0.005).obj,
        l = bareLabel([{ text: 'J6 · 15° left', sub: 'close to the joint limit' }], { size: 36 }).place(0, 0.5, 0.105);
      h.add(b.obj, u, o, n, l.sprite);
      h.visible = false;
      h.matrixAutoUpdate = false;
      g.add(h);
      return { h, u, o, n, l, lo, hi, name: 'J' + (i + 1), alt: -1 };
    });
    this.alt = {};
    this.M = new THREE.Matrix4();
    const f = new FontFace('UX Zeichen', `url(${basis}ui/zeichen.woff2)`);
    f.load().then((x) => document.fonts.add(x)).catch(() => null).then(() => whenLabelFonts(() => { }));
  }
  /** p Greiferspitze (m) · M, q Gelenklagen und -winkel · lage 'idle' | 'moving' | 'estop' · gegriffen · glas 1 = Blick durch die Gläser, 0 = Brille am Auge · w Winkel der Kamera um die Basis */
  bild({ p, M, q, lage, gegriffen, hell, glas = 0, w: kw = 0 }) {
    const { v, alt } = this, az = Math.atan2(p.y, p.x), frei = REICH - Math.hypot(p.x, p.y, p.z - SCHULTER), pct = Math.round(klemm(1 - frei / REICH) * 100), knapp = frei < 0.03;
    setCasing(hell > 0.5);
    v.dreh.rotation.z = az;
    v.punkt.obj.position.set(p.x, p.y, SURF_Z + 0.0004);
    // durch die Gläser gesehen steht die Karte neben der Basis im linken Glas, sonst außen am Reichweiten-Ring; Marken am Rand des Tischs gehören in die volle Ansicht
    const wr = az - 0.55, rr = AUSSEN + 0.06, cw = Math.cos(kw), sw = Math.sin(kw);
    v.reich.sprite.position.set(misch(Math.cos(wr) * rr, sw * 0.24 + cw * 0.12, glas), misch(Math.sin(wr) * rr, -cw * 0.24 + sw * 0.12, glas), misch(0.022, 0.1, glas));
    v.aus.sprite.visible = v.frei.sprite.visible = glas < 0.5;
    const l = Math.max(0, Math.round(frei * 1000)), kr = pct + '|' + l;
    if (kr !== alt.r) {
      alt.r = kr;
      v.marke.mat.color.setHex(knapp ? INK.warn : INK.info);
      v.punkt.mat.color.setHex(knapp ? INK.warn : INK.line);
      v.reich.set({ key: 'REACH USED', icon: 'fa-circle-dot', value: `${pct}`, unit: '%', sub: `${l} mm left`, tone: knapp ? 'warn' : 'n', dev: knapp });
    }
    v.lot.span(p.x, p.y, SURF_Z, p.x, p.y, p.z);
    v.grenz.span(p.x, p.y, SURF_Z, p.x, p.y, Z_GRENZE);
    v.gr.obj.position.set(p.x, p.y, Z_GRENZE);
    v.fuss.position.set(p.x, p.y, SURF_Z + 0.001);
    const r = 0.024 + Math.max(0, p.z) * 0.3;
    if (Math.abs(r - (alt.f || 0)) > 0.0005) {
      alt.f = r;
      v.fa.set(r, 0.003);
      const S = [];
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + Math.PI / 4, c = Math.cos(a), s = Math.sin(a);
        S.push(c * (r + 0.006), s * (r + 0.006), c * (r + 0.022), s * (r + 0.022));
      }
      v.fs.set(S, 0.003);
    }
    v.z.sprite.position.set(p.x, p.y, Math.max(0.045, p.z * 0.5));
    v.griff.sprite.position.set(p.x, p.y, p.z + 0.01);
    const z = Math.round(p.z * 1000), tief = p.z < Z_GRENZE + 0.02;
    if (z !== alt.z) {
      alt.z = z;
      for (const x of [v.fi, v.fa, v.fs]) x.mat.color.setHex(tief ? INK.warn : INK.line);
      v.gr.mat.color.setHex(tief ? INK.warn : INK.info);
      v.z.set({ key: 'TO Z LIMIT', icon: 'fa-arrows-down-to-line', value: `${z - 10}`, unit: 'mm', sub: `Nozzle Z ${z} mm`, tone: tief ? 'warn' : 'n', dev: tief });
    }
    if (gegriffen !== alt.g) {
      alt.g = gegriffen;
      v.griff.set({ icon: 'fa-wind', text: gegriffen ? 'Suction on' : 'Suction off', tone: gegriffen ? 'info' : 'n', dev: gegriffen });
    }
    if (lage !== alt.l) {
      alt.l = lage;
      const f = TONE_INK[lage === 'estop' ? 'err' : lage === 'moving' ? 'ok' : 'n'];
      v.hb.mat.color.setHex(f);
      v.hb.mat.opacity = lage === 'idle' ? 0.55 : 1;
      v.hr.mat.color.setHex(f);
      v.stopp.sprite.visible = lage === 'estop';
    }
    v.gel.forEach((x, i) => {
      const w = q[i], a = w - x.lo, b = x.hi - w, rest = Math.min(a, b), nah = rest < NAH_GELENK;
      x.h.visible = nah;
      if (!nah) return;
      x.h.matrix.copy(M[i]).multiply(this.M.makeRotationZ(-w));
      x.n.rotation.z = w;
      x.u.visible = a < b;
      x.o.visible = a >= b;
      const gr = Math.max(0, Math.round(rest * 180 / Math.PI));
      if (gr !== x.alt) {
        x.alt = gr;
        x.l.set({ text: `${x.name} · ${gr}° left`, sub: 'close to the joint limit', tone: 'warn' });
      }
    });
  }
  /** Ort der Beschriftungen, die zum Betrachter zeigen (w = Winkel der Kamera um die Basis) */
  stelle(w) {
    this.v.frei.sprite.position.set(Math.cos(w - 0.1) * (PROX - 0.05), Math.sin(w - 0.1) * (PROX - 0.05), 0.02);
  }
  /** Platz der Karten in den Gläsern [x0, y0, x1, y1] im Bild (-1…1) */
  rahmen(links, rechts) {
    const { reich, z, griff } = this.v;
    reich.rahmen = links;
    z.rahmen = griff.rahmen = rechts;
    z.darueber = griff;
    griff.auf = z;
    for (const L of [reich, z, griff]) L.sprite.name = 'karte';
  }
  /** Faktor für groesse(), bei dem die Abstandskarte in der Entfernung d (m) genau b (m) breit ist */
  faktor(b, d) { return b / (this.v.z.w / PX_PER_M * this.v.z.size * Math.min(GROW_MAX, Math.max(1, d / NEAR_M))); }
  /** Etiketten auf Lesegröße halten und entzerren */
  groesse(K, faktor = 1) { scaleLabels(K, faktor); }
}
