// Werkzeuge für die Wand: Spachtel, Schleifkopf und zwei Sprühpistolen (Fläche und Schrift, je Farbe eine), dazu der Werkzeugständer neben der Wand.
// Jedes Werkzeug sitzt in einer Aufnahme, die der Vakuumgreifer von oben greift: Der Sauger hält es fest, vier Führungen neben Kameras und Kabel nehmen die Seitenkräfte auf.
// Maße in mm in den Achsen des Flansches: z vom Flansch weg, x zur Kamera (an der Wand oben), y zum Kabel; der Saugnapf endet bei 61,1
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { machStoff } from '../stoffe.js';
import { rund } from '../teile.js';
import { rad } from '../hilfe.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), M4 = () => new THREE.Matrix4();
/** An der Wand steht der Flansch um diesen Winkel schräg nach oben: So klappt das Handgelenk nie um, die Köpfe sind entsprechend abgewinkelt */
export const SCHRAEG = 25 * rad;
/** Wandnormale (zur Wand hin) und Wand-oben in den Achsen des Flansches */
export const N = V(-Math.sin(SCHRAEG), 0, Math.cos(SCHRAEG)), O = V(Math.cos(SCHRAEG), 0, Math.sin(SCHRAEG));
/** Ende des Saugnapfs, Knick der abgewinkelten Köpfe */
const NAPF = 61.1, KNICK = V(0, 0, 88);
const am = (n, o = 0, y = 0) => KNICK.clone().addScaledVector(N, n).addScaledVector(O, o).add(V(0, y, 0));

// ── Formen ──
/** Drehkörper um a → b; profil = [Weg, Radius], scharfe Kanten bleiben scharf */
function dreh(a, b, profil, n = 56) {
  const g = new THREE.LatheGeometry(profil.map(([s, r]) => new THREE.Vector2(Math.max(r, 0), s)), n), d = b.clone().sub(a).normalize();
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d)).translate(a.x, a.y, a.z);
  return g;
}
/** volle Walze mit kleiner Fase */
const walze = (s0, s1, r, f = 0.8) => [[s0, 0], [s0, r - f], [s0 + f, r], [s1 - f, r], [s1, r - f], [s1, 0]];
/** Quader mit runden Kanten, Mitte bei m; Achsen ax, ay, az = Kantenrichtungen */
function quader(m, [x, y, z], r = 1.5, ax = V(1, 0, 0), ay = V(0, 1, 0)) {
  const g = rund(x, y, z, Math.min(r, x / 2.01, y / 2.01, z / 1.5), 2);
  return g.translate(0, 0, -z / 2).applyMatrix4(M4().makeBasis(ax, ay, V(0, 0, 0).crossVectors(ax, ay)).setPosition(m));
}
/** kleiner Klotz ohne Fase: Borsten, Rippen, Schaufeln */
const klotz = (m, [x, y, z], ax, ay) => new THREE.BoxGeometry(x, y, z).applyMatrix4(M4().makeBasis(ax, ay, V(0, 0, 0).crossVectors(ax, ay)).setPosition(m));
const kugel = (r) => new THREE.SphereGeometry(r, 36, 22).translate(KNICK.x, KNICK.y, KNICK.z);
/** Vieleck in der xz-Ebene, entlang y von y0 bis y1 gezogen */
function strang(punkte, y0, y1, f = 0.4) {
  const s = new THREE.Shape(punkte.map(([x, z]) => new THREE.Vector2(x, z))),
    g = new THREE.ExtrudeGeometry(s, { depth: Math.abs(y1 - y0) - 2 * f, bevelEnabled: f > 0, bevelThickness: f, bevelSize: f, bevelOffset: -f, bevelSegments: 1, curveSegments: 10 });
  return g.translate(0, 0, f).applyMatrix4(M4().makeBasis(V(1, 0, 0), V(0, 0, 1), V(0, -1, 0)).setPosition(0, Math.max(y0, y1), 0));
}
/** Teile eines Stoffs zu einem Netz in Metern */
function netz(teile, stoff, ao = 232) {
  const g = mergeGeometries(teile.map((x) => {
    const y = toCreasedNormals(x.index ? x.toNonIndexed() : x, 34 * rad);
    for (const n of Object.keys(y.attributes)) if (n !== 'position' && n !== 'normal') y.deleteAttribute(n);
    return y;
  }));
  g.scale(0.001, 0.001, 0.001);
  g.setAttribute('ao', new THREE.BufferAttribute(new Uint8Array(g.attributes.position.count).fill(ao), 1, true));
  g.computeBoundingSphere();
  const m = new THREE.Mesh(g, typeof stoff === 'string' ? machStoff(stoff) : stoff);
  m.castShadow = m.receiveShadow = true;
  return m;
}
/** gefrästes Aluminium: matter als an den Geräten, sonst spiegelt es an kleinen Teilen wie Glas */
const matt = () => machStoff('alu', { c: [0.44, 0.45, 0.465], r: 0.54 });
const gruppe = (name, L) => {
  const g = new THREE.Group();
  g.name = name;
  for (const [teile, stoff, ao] of L) if (teile.length) g.add(netz(teile, stoff, ao));
  return g;
};

// ── Aufnahme ──
/** Winkel der vier Führungen um die Achse: neben Kameras (0° und 180°) und Kabel (90°); sie enden unter der Schlaufe des Kabels, die sonst am Nachbarn im Ständer hinge */
const FUEHRUNG = [45, 130, 225, 310], INNEN = 37.8;
function aufnahme() {
  const schale = [dreh(V(0, 0, 0), V(0, 0, 1), [[61.25, 0], [61.25, 36.6], [60, 38.4], [55.2, 38.8], [54.2, 39.8], [54.2, 42.2], [55, 43], [65.4, 43], [66.8, 41.6], [66.8, 0]], 72)],
    ring = [dreh(V(0, 0, 0), V(0, 0, 1), [[57.6, 42.4], [57.6, 43.7], [62.4, 43.7], [62.4, 42.4]], 72)];
  for (const w of FUEHRUNG) {
    const r = V(Math.cos(w * rad), Math.sin(w * rad), 0), a = V(0, 0, 1),
      s = new THREE.Shape([[INNEN, 60], [INNEN, 43], [INNEN + 1.8, 37.4], [INNEN + 3.4, 37], [INNEN + 4.4, 38.4], [INNEN + 4.4, 60]].map(([x, y]) => new THREE.Vector2(x, y))),
      g = new THREE.ExtrudeGeometry(s, { depth: 10.4, bevelEnabled: true, bevelThickness: 0.8, bevelSize: 0.8, bevelOffset: -0.8, bevelSegments: 2 });
    schale.push(g.translate(0, 0, -5.2).applyMatrix4(M4().makeBasis(r, a, V(0, 0, 0).crossVectors(r, a))));
  }
  return { schale, ring };
}

// ── Spachtel ──
/** Winkel der Klinge zur Wand; die Klinge zieht nach unten, der Halter läuft voraus */
const KLINGE = 50 * rad, KL = (() => { // Richtung zur Schneide und Dicke in den Achsen des Flansches
  const e = N.clone().multiplyScalar(Math.sin(KLINGE)).addScaledVector(O, Math.cos(KLINGE)), t = V(e.z, 0, -e.x);
  return { e, t, d: 0.7, von: V(0, 0, 88), lang: 46 };
})();
/** Breite der Klinge (m) */
export const KLINGENBREITE = 0.2;
function spachtel() {
  const { schale, ring } = aufnahme(), { e, t, d, von, lang } = KL, B = KLINGENBREITE * 1000, an = (s, q = 0, y = 0) => von.clone().addScaledVector(e, s).addScaledVector(t, q).add(V(0, y, 0)), y1 = V(0, 1, 0),
    K = V(-27.5, 0, 88), zu = V(0.6607, 0, 0.7506), quer = V(zu.z, 0, -zu.x), duese = (s, q) => { const p = K.clone().addScaledVector(zu, s).addScaledVector(quer, q); return [p.x, p.z]; };
  const alu = [quader(V(0, 0, 82), [22, 232, 16], 3.5), quader(an(8, -d / 2 - 2.6), [4.4, B + 4, 17], 1.2, t, y1), quader(an(8, d / 2 + 2.6), [4.4, B + 4, 17], 1.2, t, y1)],
    schrauben = [], dunkel = [...schale, dreh(V(0, 0, 0), V(0, 0, 1), [[66, 0], [66, 17], [69, 13], [75, 13], [75, 0]])];
  for (const y of [-84, -28, 28, 84]) schrauben.push(dreh(an(7, d / 2 + 4.7, y), an(7, d / 2 + 5.7, y), [[0, 3.1], [1.6, 3.1], [2.2, 2.4], [2.2, 0]], 24));
  for (const y of [-62, 62]) dunkel.push(quader(V(-13.6, y, 85), [9, 12, 8], 1.2));
  dunkel.push(strang([duese(12, -5), duese(29, -2.4), duese(39, -2.2), duese(39, 2.2), duese(29, 2.4), duese(12, 5)], -91, 91));
  for (const s of [-1, 1]) dunkel.push(dreh(K.clone().setY(s * 88), K.clone().setY(s * 96), [[0, 0], [0, 15.9], [6, 15.9], [7, 15], [7, 0]], 48));
  const klinge = quader(an((4 + lang) / 2), [d, B, lang - 4], 0.2, t, y1);
  return {
    g: gruppe('spachtel', [[dunkel, 'druck_dunkel'], [ring, 'druck_gelb'], [alu, matt()], [[klinge], machStoff('stahl', { r: 0.22, koern: 0.25 })], [schrauben, 'stahl'], [[dreh(K.clone().setY(-89), K.clone().setY(89), walze(0, 178, 15, 0.5), 48)], 'weiss']]),
    spitze: an(lang, -d / 2) // vordere Ecke der Schneide
  };
}
/** Wulst aus Spachtelmasse im Keil zwischen Klinge und Wand, folgt der Klinge. Gibt { m, stark(k) } zurück; k = 0 (nichts) … 1 (voll) */
export function wulst(stoff) {
  const F = [[0.12, 0.6], [0.12, 15], [1.2, 17.6], [3.6, 18.6], [6.4, 17.4], [8.8, 14.2], [9.6, 10.6], [9.2, 8.3], [5, 4.4]], S = 60, B = KLINGENBREITE * 1000 - 5, m = F.length, I = [],
    P = new Float32Array((S + 1) * m * 3), sp = KL.von.clone().addScaledVector(KL.e, KL.lang).addScaledVector(KL.t, -KL.d / 2);
  for (let j = 0; j < S; j++) for (let i = 0; i < m; i++) {
    const a = j * m + i, b = j * m + (i + 1) % m;
    I.push(a, b, a + m, b, b + m, a + m);
  }
  for (let i = 1; i < m - 1; i++) I.push(0, i, i + 1, S * m, S * m + i + 1, S * m + i);
  const g = new THREE.BufferGeometry(), p = new THREE.BufferAttribute(P, 3), stark = (kr) => {
    for (let j = 0; j <= S; j++) {
      const rand = Math.min(1, (1 - Math.abs(j / S - 0.5) * 2) * 12), k = Math.max(kr, 0.02) * (0.86 + 0.09 * Math.sin(j * 0.71) + 0.05 * Math.sin(j * 1.93 + 1)) * (0.35 + 0.65 * Math.sqrt(rand));
      F.forEach(([a, b], i) => {
        const x = a < 0.2 ? a : a * k, y = b * k, q = (j * m + i) * 3;
        P[q] = (sp.x - N.x * x - O.x * y) / 1000;
        P[q + 1] = (j / S - 0.5) * B / 1000;
        P[q + 2] = (sp.z - N.z * x - O.z * y) / 1000;
      });
    }
    p.needsUpdate = true;
    g.computeVertexNormals();
  };
  g.setAttribute('position', p);
  g.setAttribute('ao', new THREE.BufferAttribute(new Uint8Array((S + 1) * m).fill(215), 1, true));
  g.setIndex(I);
  stark(1);
  g.computeBoundingSphere();
  const M = new THREE.Mesh(g, stoff);
  M.receiveShadow = true;
  M.name = 'wulst';
  return { m: M, stark };
}

// ── Schleifkopf ──
const SCHLEIF = 44;
/** Halbmesser des Schleiftellers (m) */
export const TELLER = 0.0465;
function schleifer() {
  const { schale, ring } = aufnahme(), a0 = am(0), a1 = am(1), dunkel = [...schale], alu = [], buerste = [];
  dunkel.push(dreh(V(0, 0, 0), V(0, 0, 1), [[66, 0], [66, 23], [67, 24], [82, 24], [84, 22.6], [84, 0]], 64));
  for (let i = 0; i < 16; i++) { // Kühlrippen am Motor
    const w = i / 16 * 2 * Math.PI;
    dunkel.push(klotz(V(Math.cos(w) * 24, Math.sin(w) * 24, 74.6), [2.4, 3, 11], V(Math.cos(w), Math.sin(w), 0), V(-Math.sin(w), Math.cos(w), 0)));
  }
  alu.push(kugel(20.5), dreh(a0, a1, [[4, 0], [4, 16], [15, 16], [16.4, 14.6], [16.4, 0]]));
  // Haube mit Rand, offen zur Wand
  dunkel.push(dreh(a0, a1, [[27, 9.5], [27, 22], [28.4, 38], [31.4, 48.6], [34, 53], [36, 54.6], [38.6, 54.6], [38.6, 50.4], [36.4, 50.4], [33.6, 48.8], [30.6, 37], [29.4, 22], [29.4, 9.5], [27, 9.5]], 96));
  for (const w of [30, 150, 270]) { // drei Stege halten die Haube am Getriebe
    const c = Math.cos(w * rad), s = Math.sin(w * rad), y = V(0, 0, 0).addScaledVector(O, c).add(V(0, s, 0)), u = am(10).addScaledVector(y, 15.5), o = am(28.4).addScaledVector(y, 26.5), d = o.clone().sub(u), q = V(0, 0, 0).crossVectors(N, y);
    alu.push(quader(u.clone().add(o).multiplyScalar(0.5), [4, 7, d.length()], 1.2, V(0, 0, 0).crossVectors(q, d.clone().normalize()), q));
  }
  for (let i = 0; i < 120; i++) { // Bürstenkranz: Er schließt zur Wand ab
    const w = i / 120 * 2 * Math.PI, r = i % 2 ? 51.6 : 53.4, q = V(0, 0, 0).addScaledVector(O, Math.cos(w)).add(V(0, Math.sin(w), 0));
    buerste.push(klotz(am((38 + SCHLEIF - 0.15) / 2).addScaledVector(q, r), [1.5, 2.2, SCHLEIF - 0.15 - 38], q, V(0, 0, 0).crossVectors(N, q)));
  }
  // Staubbehälter über der Haube
  const D = am(-1, 45), staub = [dreh(D.clone().setY(-31), D.clone().setY(31), walze(0, 62, 16.6, 1.4), 48)], stutzen = [dreh(am(31.6, 37), am(30.6, 37), [[0, 0], [0, 10], [3, 8.6], [18, 8.6], [18, 0]], 36)];
  for (const s of [-1, 1]) dunkel.push(dreh(D.clone().setY(s * 30.4), D.clone().setY(s * 38), [[0, 0], [0, 17.8], [5.4, 17.8], [6.8, 16.4], [6.8, 0]], 48));
  // Teller, Papier und Lüfterrad drehen sich
  const papier = [dreh(a0, a1, [[41.6, 0], [41.6, 46], [42, 46.5], [SCHLEIF, 46.5], [SCHLEIF, 0]], 72)], teller = [dreh(a0, a1, [[34.4, 0], [34.4, 41], [35.6, 44.6], [41.5, 46], [41.5, 0]], 72)], rad_ = [dreh(a0, a1, [[16.6, 0], [16.6, 6], [18.6, 6], [18.6, 9], [24.6, 9], [24.6, 6], [34.6, 6], [34.6, 0]], 32)];
  for (let i = 0; i < 9; i++) {
    const w = i / 9 * 2 * Math.PI, q = V(0, 0, 0).addScaledVector(O, Math.cos(w)).add(V(0, Math.sin(w), 0)), t = V(0, 0, 0).crossVectors(N, q), k = t.clone().multiplyScalar(0.5).addScaledVector(N, 0.866);
    rad_.push(klotz(am(21.6).addScaledVector(q, 14.4), [12.4, 1.2, 5.6], q, V(0, 0, 0).crossVectors(k, q)));
  }
  const dreht = new THREE.Group(), innen = gruppe('teller', [[papier, machStoff('grau', { c: [0.30, 0.135, 0.06], r: 0.95, koern: 1 })], [teller, 'schaum'], [rad_, matt()]]), mitte = am(0).multiplyScalar(0.001);
  innen.position.copy(mitte).negate();
  dreht.position.copy(mitte);
  dreht.add(innen);
  const g = gruppe('schleifer', [[dunkel, 'druck_dunkel'], [ring, 'druck_gelb'], [alu, matt()], [buerste, 'dunkelgrau', 200], [staub, machStoff('weiss', { c: [0.62, 0.63, 0.64], r: 0.3 })], [stutzen, 'dunkelgrau']]);
  g.add(dreht);
  const achse = N.clone();
  return { g, spitze: am(SCHLEIF), dreh: (w) => dreht.quaternion.setFromAxisAngle(achse, w) };
}

// ── Sprühpistolen ──
/** Farben des Malplans (painting.py), linear: Fläche RAL 5014 Taubenblau, Schrift RAL 5011 Stahlblau */
export const FARBE = { flaeche: [0.198, 0.275, 0.381], schrift: [0.013, 0.042, 0.114] };
const DUESE = 35;
function pistole(name, farbe, flach) {
  const { schale, ring } = aufnahme(), a0 = am(0), a1 = am(1), b1 = am(0, 1), dunkel = [...schale], alu = [], messing = [], becher = [];
  alu.push(quader(V(0, 0, 76), [32, 28, 20], 3), kugel(17.4), dreh(a0, a1, [[4, 0], [4, 14], [16, 14], [16, 0]]), dreh(a0, b1, [[8, 0], [8, 11], [22, 11], [22, 0]]));
  dunkel.push(dreh(a0, a1, [[15, 0], [15, 16.2], [16, 17], [24.6, 17], [25.6, 16], [25.6, 0]], 48), dreh(a0, b1, [[19, 0], [19, 14.6], [20, 15.4], [26, 15.4], [27, 14.6], [27, 0]], 48));
  for (let i = 0; i < 22; i++) { // Rändel der Überwurfmutter
    const w = i / 22 * 2 * Math.PI, q = V(0, 0, 0).addScaledVector(O, Math.cos(w)).add(V(0, Math.sin(w), 0));
    dunkel.push(klotz(am(20.3).addScaledVector(q, 17), [1.2, 2.2, 7.4], q, V(0, 0, 0).crossVectors(N, q)));
  }
  messing.push(dreh(a0, a1, [[25, 0], [25, 11.4], [27, 11.4], [31.6, 4], [DUESE, 3], [DUESE, 0]], 40));
  if (flach) for (const s of [-1, 1]) alu.push(quader(am(28.6, 0, s * 13), [6.4, 4.4, 8.4], 0.9, O, V(0, 1, 0))); // zwei Lufthörner drücken den Strahl zum Fächer
  // Fließbecher: steht an der Wand senkrecht über der Düse; das Band zeigt die Farbe darin
  becher.push(dreh(a0, b1, [[26, 0], [26, 13], [28, 14], [35, 23.4], [37, 24], [80, 24], [80, 0]], 64));
  dunkel.push(dreh(a0, b1, [[79, 0], [79, 25.2], [80, 26], [86.4, 26], [87.6, 24.8], [87.6, 7], [91, 6.4], [92, 5.4], [92, 0]], 64));
  return {
    g: gruppe(name, [[dunkel, 'druck_dunkel'], [ring, 'druck_gelb'], [alu, matt()], [messing, 'messing'], [becher, 'weiss'], [[dreh(a0, b1, [[41, 23.6], [41, 24.35], [70, 24.35], [70, 23.6]], 64)], machStoff('druck', { c: farbe, r: 0.4 })]]),
    spitze: am(DUESE)
  };
}

// ── Werkzeugständer ──
/** Platz der vier Werkzeuge im Ständer (m, link_base): eine Reihe quer vor dem Arm. Weiter als 35° nach links darf er nicht schwenken, sonst stößt der Oberarm an die Hubsäule */
export const PLATZ = { x: 0.33, z: 0.215, y: { spachtel: 0.20, schleifer: 0.019, pistole: -0.081, schrift: -0.181 } };
/** Oberseite der Platte unter der Flansch-Ebene eines abgestellten Werkzeugs (mm) */
const BORD = 156;
/** Lage eines abgestellten Werkzeugs: Flansch-Achsen in link_base */
export const platz = (name) => M4().makeBasis(V(1, 0, 0), V(0, -1, 0), V(0, 0, -1)).setPosition(PLATZ.x, PLATZ.y[name], PLATZ.z + NAPF / 1000);
/** Ständer; boden = Höhe des Bodens unter link_base (mm) */
function staender(boden) {
  const dick = 9, oben = PLATZ.z * 1000 + NAPF - BORD, unten = boden + 2, rohr = [], halter = [], L = 582, M = 50, X = PLATZ.x * 1000 + 6,
    dunkel = [quader(V(X, M, oben - dick / 2), [168, L, dick], 2.4)];
  for (const y of [M - 205, M + 205]) { // zwei Rohre tragen die Platte, jedes auf einem breiten Fuß
    const a = V(X, y, unten + 9), h = oben - dick - unten - 9;
    rohr.push(dreh(a, a.clone().setZ(a.z + 1), [[2, 13], [h - 2, 13]], 40));
    dunkel.push(quader(V(X, y, unten + 4.5), [196, 64, 9], 2.4), dreh(a, a.clone().setZ(a.z + 1), [[-1, 0], [-1, 22], [6, 22], [8, 20], [8, 13.05]], 40), dreh(a, a.clone().setZ(a.z + 1), [[h - 8, 13.05], [h - 8, 20], [h - 6, 22], [h + 1, 22], [h + 1, 0]], 40));
  }
  const setz = (name, g) => {
    const M = platz(name), e = M.elements;
    return g.applyMatrix4(M.setPosition(e[12] * 1000, e[13] * 1000, e[14] * 1000));
  };
  // Spachtel: zwei Gabeln halten die Schiene neben der Klinge
  for (const s of [-1, 1]) halter.push(setz('spachtel', strang([[-17, 78], [-11.4, 78], [-11.4, 90.2], [11.4, 90.2], [11.4, 78], [17, 78], [17, BORD + 0.6], [-17, BORD + 0.6]], s * 105, s * 116)));
  // Schleifkopf: schräges Kissen unter dem Teller
  {
    const T = am(SCHLEIF), n = 56, r = 40, P = [], I = [], hoch = (x) => T.z + 0.35 - (x - T.x) * N.x / N.z;
    for (const u of [0, 1]) for (let i = 0; i < n; i++) {
      const w = i / n * 2 * Math.PI, x = T.x + r * O.x * Math.cos(w), y = r * Math.sin(w);
      P.push(x, y, u ? BORD + 0.6 : hoch(x));
    }
    P.push(T.x, 0, hoch(T.x), T.x, 0, BORD + 0.6);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      I.push(i, i + n, j, j, i + n, j + n, i, j, 2 * n, i + n, 2 * n + 1, j + n);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setIndex(I);
    halter.push(setz('schleifer', g));
  }
  // Pistolen: Köcher um die Überwurfmutter, auf einem Fuß
  const F = am(44);
  for (const p of ['pistole', 'schrift']) halter.push(setz(p, dreh(am(0), am(1), [[16.6, 18.9], [16.6, 22.4], [47, 22.4], [48, 21.4], [48, 0], [45.6, 0], [45.6, 16.5], [25.8, 16.5], [25.8, 18.9], [16.6, 18.9]], 56)), setz(p, dreh(V(F.x, 0, F.z), V(F.x, 0, F.z + 1), [[0, 0], [0, 13], [BORD + 0.6 - F.z - 4, 13], [BORD + 0.6 - F.z, 17], [BORD + 0.6 - F.z, 0]], 40)));
  return gruppe('staender', [[dunkel, 'dunkelgrau'], [rohr, matt()], [halter, 'druck_dunkel']]);
}
/** Ständer mit den vier Werkzeugen; Nullpunkt = Sockel des Arms (link_base), wenn der Roboter hier greift; hub = Höhe der Hubsäule dabei */
export function bauWerkzeuge(hub = 0.19) {
  const g = new THREE.Group(), W = { spachtel: spachtel(), schleifer: schleifer(), pistole: pistole('pistole', FARBE.flaeche, true), schrift: pistole('schrift', FARBE.schrift, false) };
  g.add(staender(-hub * 1000));
  for (const [n, w] of Object.entries(W)) {
    w.name = n;
    w.spitze.multiplyScalar(0.001);
    w.g.matrixAutoUpdate = false;
    w.platz = platz(n);
    w.g.matrix.copy(w.platz);
    g.add(w.g);
  }
  return { g, W };
}
