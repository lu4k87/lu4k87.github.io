// Gesamtübersicht (User-Wahl 2026-12-27, Szenen:A): sieben raumhohe Fenster nebeneinander, jedes mit eigener Kamera in der echten Szene.
// Zeigen oder Tab öffnet ein Fenster und nur dieses bewegt sich, alle anderen stehen still (User 2026-12-27); ein Klick führt in die Szene.
// Der Reihe nach laufen sie nur im Rundgang und schmal: Dort füllt immer eine Szene die Bühne, und auf dem Handy gibt es keinen Zeiger.
import * as THREE from 'three';
import { ik, ladeArm } from '../arm.js';
import { RUHIG, klemm, misch, nach, rad, stufe, weich } from '../hilfe.js';
import { Welt } from '../welt.js';
import { Einsetzen } from './einsetzen.js';
import { V } from './helfer.js';
import { feldVorab } from './raeumen.js';
import { OPT, leeresGlas, welten } from './szenen.js';

/** Je Fenster: Welten · Kamera (Ort c, Ziel t, Bildwinkel f senkrecht), enger geführt als im Kapitel der Szene · weg = Greiferspitze pendelt zwischen zwei Punkten, an denen dort die Arbeit liegt (m); ohne weg setzt der Arm die drei Teile in die Schablone (einsetzen.js) */
const SZENE = [
  { welt: ['raum'], c: [1.28, -1.62, 1.30], t: [0.16, 0, 0.12], f: 45 },
  { welt: ['logistik'], c: [-0.30, -1.95, 1.20], t: [0.15, -0.04, 0.12], f: 45, weg: [[0.30, 0.04, 0.27], [0.16, -0.30, 0.22]] },
  { welt: ['amr'], c: [1.30, -1.95, 0.78], t: [0.12, 0, 0.04], f: 46, weg: [[0.36, -0.10, 0.17], [0.34, 0.14, 0.17]] },
  { welt: ['bau'], c: [0.72, -1.95, 0.92], t: [0.12, 0.03, 0.16], f: 46, weg: [[0.30, -0.12, 0.06], [0.30, 0.14, 0.06]] },
  { welt: ['bar'], c: [0.96, -1.44, 0.59], t: [0.15, 0.02, 0.29], f: 50, weg: [[0.34, -0.02, 0.26], [0.30, 0.17, 0.30]] },
  { welt: ['raum', 'labor'], c: [1.05, -1.65, 1.02], t: [0.13, -0.02, 0.12], f: 44, weg: [[0.17, -0.24, 0.13], [0.30, 0.10, 0.13]] },
  { feld: true } // eigene Landschaft (feld.js), Kamera am Rover
];
const N = SZENE.length, FELD = N - 1;
/** Breite eines offenen Fensters und der übrigen (geschlossen: alle 1) · Fuge (px) · Schwenk (rad) und Hub (m) der Kamera zum Zeiger */
const OFFEN = 2.7, SCHMAL = 0.86, FUGE = 5, SCHWENK = 0.13, HUB = 0.10;
/** Rundgang und schmal: Ruhe, bis sich das erste Fenster öffnet, dann der Takt (s) */
const RUHE = 3, TAKT = 3.2;
/** Ausschnitt der Aufnahme, der im Feld-Fenster läuft: Der Rover prüft mit der Sonde (s) */
const PROBE = [80, 96];
const luft = new THREE.Color(), grund = new THREE.Color(), Z = new V(0, 0, 1), h1 = new V(), h2 = new V(), h4 = new THREE.Matrix4();

/** Greiferspitze: hebt ab, setzt am anderen Ende auf, wartet kurz */
const spitze = (i, t, o) => {
  const [a, b] = SZENE[i].weg, x = t * 0.19 % 1, hin = x < 0.5, k = weich(klemm(((hin ? x : x - 0.5) * 2 - 0.22) / 0.5)), p = hin ? a : b, q = hin ? b : a;
  return o.set(misch(p[0], q[0], k), misch(p[1], q[1], k), misch(p[2], q[2], k) + 0.13 * Math.sin(Math.PI * k));
};

/** Eine Halle ist viel größer als ihr Fenster: Nur die Dreiecke, die seine Kamera sehen kann, bleiben. Die Eckpunkte teilt sie mit der großen Szene; was Schatten wirft, bleibt ganz.
 *  LUFT (rad) = Schwenk und Hub der Kamera, BREIT = Breite : Höhe des offenen Fensters, ENG = so viel weiter öffnet sich der Bildwinkel in sehr schmalen Fenstern */
const LUFT = 0.17, BREIT = 1.7, ENG = 1.25;
function schneide(m, { c, t, f }) {
  const { index: { array: I }, attributes: at } = m.geometry, n = at.position.count, x = new Float32Array(n), y = new Float32Array(n), z = new Float32Array(n), bleibt = [],
    ty = Math.tan(Math.atan(Math.tan(f * rad / 2) * ENG) + LUFT + 0.07), tx = Math.tan(Math.atan(Math.tan(f * rad / 2) * BREIT) + LUFT); // 0,07: Das Bild sitzt über der Mitte (hoch in male)
  h4.lookAt(h1.set(...c), h2.set(...t), Z).setPosition(...c).invert().multiply(m.matrixWorld);
  for (let i = 0; i < n; i++) {
    h1.fromBufferAttribute(at.position, i).applyMatrix4(h4);
    x[i] = h1.x;
    y[i] = h1.y;
    z[i] = 0.4 - h1.z; // Tiefe; 0,4 m Luft, weil die Kamera zur Seite schwenkt
  }
  const weg = (v, s, k, p, q, r) => s * v[p] > k * z[p] && s * v[q] > k * z[q] && s * v[r] > k * z[r];
  for (let i = 0; i < I.length; i += 3) {
    const p = I[i], q = I[i + 1], r = I[i + 2];
    if ((z[p] < 1.1 && z[q] < 1.1 && z[r] < 1.1) || // hinter der Kamera oder bis 0,7 m davor: die Lampe der Bar hing beim Schwenken vor der Linse
      weg(x, 1, tx, p, q, r) || weg(x, -1, tx, p, q, r) || weg(y, 1, ty, p, q, r) || weg(y, -1, ty, p, q, r)) continue;
    bleibt.push(p, q, r);
  }
  if (!bleibt.length) return m.removeFromParent();
  if (bleibt.length === I.length) return;
  const g = new THREE.BufferGeometry();
  for (const k in at) g.setAttribute(k, at[k]);
  g.setIndex(new THREE.BufferAttribute(new I.constructor(bleibt), 1));
  g.boundingSphere = m.geometry.boundingSphere;
  m.geometry = g;
}

/** Fenster schmaler als 0,30 × Höhe: so viel mehr muss die Kamera zeigen, damit der Arm hineinpasst */
const eng = (b, h) => klemm(0.30 * h / b, 1, ENG);

const LEER = new THREE.Scene(), NULL = new THREE.Vector2();
/** Zeichnet die Fenster in das Bild der Bühne (buehne.js, davor) */
class Fenster {
  constructor(A) {
    Object.assign(this, { A, da: 0, nr: 0, breite: Array(N).fill(1), offen: Array(N).fill(0), q: SZENE.map(() => [0, 0, 0, 0, 0, 0]), uhr: Array(N).fill(0), maus: SZENE.map(() => new THREE.Vector2()), lage: [], feldK: 0, feldDt: 0 });
    this.K = new THREE.PerspectiveCamera(45, 1, 0.05, 60);
    this.K.up.copy(Z);
    /* Feld: fertiges Bild der Landschaft; bis sie geladen ist und auf kleinen Geräten steht dort ein Standbild */
    this.blatt = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: { t: { value: null }, s: { value: null }, a: { value: new THREE.Vector2(1, 1) }, b: { value: new THREE.Vector2(1, 1) }, k: { value: 0 }, licht: { value: 0 } },
      vertexShader: 'varying vec2 u; void main(){ u=uv-.5; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: 'varying vec2 u; uniform sampler2D t,s; uniform vec2 a,b; uniform float k,licht; void main(){ gl_FragColor=vec4(mix(texture2D(s,u*b+.5).rgb*licht,texture2D(t,u*a+.5).rgb,k),1.); }',
      depthTest: false, depthWrite: false, toneMapped: false
    }));
    this.blatt.frustumCulled = false;
    this.fs = new THREE.Scene().add(this.blatt);
    this.fk = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  async lade() {
    const { A } = this, B = A.B;
    this.welten = await Promise.all(SZENE.map(async (S, i) => {
      if (S.feld) return null;
      const L = await Promise.all(S.welt.map((n) => new Welt(A, n, OPT[n]).lade()));
      for (const w of L) {
        w.u.uRadius.value = 1e3;
        if (S.welt.length === 1 && w.teile.labor) w.teile.labor.visible = false;
        leeresGlas(w);
        w.g.updateMatrixWorld(true);
        const M = [];
        w.g.traverse((m) => { if (m.isMesh && m.geometry.index && !m.castShadow) M.push(m); });
        for (const m of M) schneide(m, S);
        B.S.add(w.g);
      }
      return L;
    }).map((p, i) => p.catch((e) => console.warn('Fenster', i, e)))); // Datei nicht ladbar: Das Fenster bleibt leer, die übrigen stehen
    this.arm = await ladeArm(A.basis);
    this.einsatz = new Einsetzen(A, this.arm);
    this.arm.visible = this.einsatz.g.visible = false;
    B.S.add(this.arm, this.einsatz.g);
    for (const w of this.welten[0] || []) Einsetzen.oeffne(w);
    await welten(A).bereit(...new Set(this.welten.flatMap((L) => (L ? [L[0].name] : [])))); // ihre Lichtkarten gelten auch hier
  }
  /** Standbild des Felds passend zum Licht der Seite */
  standbild() {
    const n = this.A.hell > 0.5 ? 'hell' : 'dunkel', U = this.blatt.material.uniforms;
    if (this.standN === n) return;
    this.standN = n;
    new THREE.TextureLoader().load(`${this.A.basis}feld/fenster_${n}.webp`, (t) => {
      if (this.standN !== n) return t.dispose();
      U.s.value?.dispose();
      U.s.value = t;
      U.licht.value = 1;
      this.A.schmutz = true;
    });
  }
  /** Breite und Lage der Fenster (CSS-px); auf = offenes Fenster oder -1, einzeln = nur dieses ist zu sehen, zeiger = wohin seine Kamera schwenkt.
   *  Nur das offene Fenster lebt: Seine Uhr läuft an, wenn es aufgeht, und aus, wenn es zugeht; danach steht das Bild */
  stelle(dt, da, auf, einzeln, zeiger) {
    Object.assign(this, { da, dt });
    const gleich = RUHIG || this.A.pause || dt > 1;
    for (let i = 0; i < N; i++) {
      const z = einzeln ? +(i === auf) : i === auf ? OFFEN : auf >= 0 ? SCHMAL : 1, k = +(i === auf);
      this.breite[i] = gleich ? z : nach(this.breite[i], z, 5.5, dt);
      if (Math.abs(this.breite[i] - z) < 1e-3) this.breite[i] = z;
      this.offen[i] = gleich ? k : nach(this.offen[i], k, 5, dt);
      if (Math.abs(this.offen[i] - k) < 1e-3) this.offen[i] = k;
      const lauf = gleich ? 0 : dt * this.offen[i], m = this.maus[i];
      this.uhr[i] += lauf;
      if (i === 0 && lauf) this.einsatz.schritt(lauf);
      if (i === FELD) this.feldDt += lauf;
      m.lerp(k ? zeiger : NULL, gleich ? 1 : 1 - Math.exp(-dt * 4));
      if (!k && m.lengthSq() < 1e-6) m.set(0, 0);
    }
    const summe = this.breite.reduce((a, b) => a + b);
    let x = 0, rest = summe;
    const spalt = this.breite.map((b) => FUGE * klemm(4 * Math.min(b, rest -= b))), frei = this.A.B.b - spalt.reduce((a, b) => a + b); // Fugen nur zwischen sichtbaren Fenstern
    this.lage = this.breite.map((b, i) => {
      const r = { x, b: frei * b / summe };
      x += r.b + spalt[i];
      return r;
    });
  }
  /** Die Fenster gehen versetzt auf, von der Mitte nach oben und unten: Anteil der Höhe */
  hoehe(i) { return stufe(this.da, i * 0.06, 0.58 + i * 0.06); }
  get deckt() { return this.da >= 0.995; }
  /** Text steht unten (breit): Bild um diesen Teil der Höhe nach oben rücken */
  get hoch() { return this.A.regie.quer ? 0.095 : 0; }
  male() {
    const { A, arm, K } = this, { R, S, bu, sonne, nach: P, b: W, h: H, hell } = A.B, rt = P.szene, d = rt.width / W;
    const lichter = S.children.filter((o) => o.isLight).map((l) => [l, l.intensity]), sicht = S.children.filter((o) => !o.isLight && o.visible), merk = [S.environment, S.environmentIntensity], deckung = R.getClearAlpha();
    R.getClearColor(grund);
    for (const [l] of lichter) l.intensity = 0;
    for (const o of sicht) o.visible = false;
    if (this.deckt) { // Fugen im Ton der Seite; erst render() überträgt sie ins fertige Bild, clear() allein ließe dort alte Reste stehen
      R.setRenderTarget(rt);
      R.setClearColor(luft.setScalar(0.8 * hell), 1);
      R.clear();
      R.render(LEER, this.fk);
    }
    rt.scissorTest = true;
    this.welten.forEach((L, i) => {
      const { x, b } = this.lage[i], auf = this.hoehe(i);
      if (b < 1 || auf <= 0) return;
      const px = Math.round(x * d), pb = Math.max(1, Math.round((x + b) * d) - px), hoch = Math.round(H * auf * d);
      rt.viewport.set(px, 0, pb, rt.height);
      rt.scissor.set(px, (rt.height - hoch) >> 1, pb, hoch);
      R.setClearColor(luft.setRGB(...(L?.[0].o.himmel || [0, 0, 0])).multiplyScalar(hell), 1); // über den Wänden: Luft der Halle, im dunklen Licht schwarz
      R.setRenderTarget(rt);
      R.clear();
      if (!L) return;
      /* Die Kamera folgt dem Zeiger leicht um ihr Ziel, geht beim Öffnen näher heran; in sehr schmalen Fenstern zeigt sie mehr, damit der Arm ganz hineinpasst */
      const { c, t, f } = SZENE[i], w = L[0], hebe = misch(1, 1.12, this.offen[i]);
      h1.set(c[0] - t[0], c[1] - t[1], c[2] - t[2]).applyAxisAngle(Z, -SCHWENK * this.maus[i].x).multiplyScalar(1 - 0.12 * this.offen[i]);
      K.position.set(...t).add(h1);
      K.position.z += HUB * this.maus[i].y;
      K.lookAt(...t);
      K.fov = 2 * Math.atan(Math.tan(f * rad / 2) * eng(b, H)) / rad;
      K.aspect = b / H;
      K.setViewOffset(b, H, 0, H * this.hoch, b, H); // rechnet die Projektion neu
      bu.uAuge.value.copy(K.position);
      S.environment = A.welten.liste.get(w.name).karte;
      S.environmentIntensity = misch(w.umDunkel, w.umHell, hell) * hebe;
      sonne.intensity = misch(w.sonneDunkel, w.sonneHell, hell) * hebe;
      for (const y of L) {
        y.g.visible = true;
        y.licht();
      }
      arm.visible = true;
      this.einsatz.g.visible = !i;
      arm.stelle(i ? this.q[i] = ik(spitze(i, this.uhr[i], h1), this.q[i], 0) : this.einsatz.F.q);
      R.render(S, K);
      for (const y of L) y.g.visible = false;
    });
    arm.visible = this.einsatz.g.visible = rt.scissorTest = false;
    rt.viewport.set(0, 0, rt.width, rt.height);
    [S.environment, S.environmentIntensity] = merk;
    R.setClearColor(grund, deckung);
    for (const [l, k] of lichter) l.intensity = k;
    for (const o of sicht) o.visible = true;
    this.merk = [P.vig, P.dof]; // Rand und Unschärfe gelten für ein Bild, nicht für sieben
    P.vig *= 1 - this.da;
    P.dof = false;
  }
  /** Nach der Nachbearbeitung: Das Feld kommt fertig gerechnet dazu */
  danach() {
    const { A } = this, { R, b: W, h: H, nach: P } = A.B, { x, b } = this.lage[FELD], hoch = H * this.hoehe(FELD), F = A.feld, U = this.blatt.material.uniforms;
    [P.vig, P.dof] = this.merk;
    if (b < 1 || hoch < 1) return;
    this.standbild();
    const still = RUHIG || A.pause;
    this.feldLief ||= this.feldDt > 0; // bis das Fenster zum ersten Mal aufgeht, steht dort das Standbild
    const live = F?.fertig && this.mitFeld && this.feldLief;
    if (live) {
      this.landschaft(F);
      U.t.value = F.bildziel.texture;
    }
    /* Die Aufnahme läuft in einer Schleife: Am Ende blendet kurz das Standbild darüber, statt dass der Rover springt */
    this.feldK = still ? +!!live : klemm(this.feldK + (live && F.t < PROBE[1] - 1 ? 1 : -1) * this.dt / 0.8);
    U.k.value = this.feldK;
    const passe = (v, q) => (q < 1 ? v.set(q, 1) : v.set(1, 1 / q)), s = U.s.value?.image; // füllt das Fenster, ohne zu verzerren
    if (s) passe(U.b.value, b / H / (s.width / s.height));
    if (U.t.value) passe(U.a.value, b / H / (F.b / F.h));
    const auto = R.autoClear;
    R.autoClear = false;
    R.setRenderTarget(null);
    R.setViewport(x, 0, b, H);
    R.setScissor(x, (H - hoch) / 2, b, hoch);
    R.setScissorTest(true);
    R.render(this.fs, this.fk);
    R.setScissorTest(false);
    R.setViewport(0, 0, W, H);
    R.setScissor(0, 0, W, H);
    R.autoClear = auto;
  }
  /** Gelände und Rover in der Größe des offenen Fensters. So teuer wie die sechs Hallen zusammen, aber langsam bewegt: nur jedes dritte Bild neu, geöffnet jedes zweite, unter Last halb so oft; steht das Fenster still, gar nicht */
  landschaft(F) {
    const { A } = this, maus = this.maus[FELD], P = A.B.nach, stand = [Math.round(this.lage[FELD].b), A.B.h, A.hell, maus.x, maus.y].join(),
      neu = F.groesse(Math.round(P.w * OFFEN / (OFFEN + SCHMAL * (N - 1))), P.h);
    if (!neu && !this.feldDt && stand === this.feldStand) return;
    if (!neu && this.nr++ % ((this.offen[FELD] > 0.3 ? 2 : 3) * (A.B.guete > 1 ? 1 : 2))) return;
    const dt = Math.min(this.feldDt, 0.2), C = F.camera, r = F.rover.state;
    this.feldDt = 0;
    this.feldStand = stand;
    if (F.t < PROBE[0] || F.t >= PROBE[1]) F.springe(PROBE[0]);
    else F.spiele(dt, 0.8, PROBE[1]);
    F.schritt(dt);
    const w = r.yaw - 0.62 - SCHWENK * maus.x, weit = (4.9 - 0.5 * this.offen[FELD]) * eng(this.lage[FELD].b, A.B.h), boden = F.field.height(r.x, r.y), p = C.position.set(r.x + Math.cos(w) * weit, r.y + Math.sin(w) * weit, 0);
    p.z = Math.max(F.field.height(p.x, p.y) + 0.5, boden + 1.75 + 0.25 * maus.y);
    h4.lookAt(p, h1.set(r.x + 0.1, r.y, boden + 0.55), Z);
    C.quaternion.setFromRotationMatrix(h4);
    C.matrix.compose(p, C.quaternion, C.scale);
    C.matrixWorldNeedsUpdate = true;
    C.updateMatrixWorld(true);
    C.fov = 42;
    C.aspect = F.b / F.h;
    C.setViewOffset(F.b, F.h, 0, F.h * this.hoch, F.b, F.h);
    F.rechne(h1.set(r.x, r.y, boden), 12);
  }
}

export const gesamt = {
  ohneKlein: true,
  ohneDreh: true,
  ring: -0.6,
  dauer: RUHE + N * TAKT, // im Rundgang: jedes Fenster einmal
  kamera: [{ c: [1.98, -2.36, 1.86], t: [0, 0, 0.06], f: 33, b: 0 }],
  async bau(A, k) {
    const B = A.B, F = new Fenster(A), nav = k.el.querySelector('.g-fenster'), L = [...nav.children], bilder = [...k.el.querySelectorAll('.g-orte a')], maus = new THREE.Vector2();
    await F.lade();
    const stark = !matchMedia('(pointer: coarse)').matches;
    let ueber = -1, zeig = -1, uhr = RUHE, auf = -1, unten = 0, holt = false, ab = [0, 0];
    const zeige = (e) => {
      const i = L.indexOf(e?.target.closest('a'));
      if (i !== ueber) A.schmutz = true; // ohne Bewegung: ein neues Bild
      ueber = i;
    };
    nav.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      maus.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2);
      zeige(e);
    }, { passive: true });
    nav.addEventListener('pointerleave', () => zeige());
    /* Ziehen ist kein Klick: Wer die Szene anfassen will, soll nicht im nächsten Kapitel landen */
    nav.addEventListener('pointerdown', (e) => { ab = [e.clientX, e.clientY]; });
    nav.addEventListener('click', (e) => {
      if (!e.detail || Math.hypot(e.clientX - ab[0], e.clientY - ab[1]) < 9) return; // detail 0 = Eingabetaste
      e.preventDefault();
      e.stopPropagation(); // sonst springt app.js
    });
    nav.addEventListener('focusin', (e) => e.target.matches(':focus-visible') && zeige(e));
    nav.addEventListener('focusout', () => zeige());
    return {
      fuehrt: true,
      fenster: F,
      aus() {
        nav.classList.remove('da');
        ueber = zeig = -1;
        uhr = RUHE;
      },
      bild({ e, dt, t, aktiv }) {
        const da = stufe(e, 0.22, 0.92), quer = A.regie.quer, d = Math.min(dt || 0.016, 0.05);
        B.davor = da > 0.001 ? F : null;
        nav.classList.toggle('da', aktiv && da > 0.9);
        if (!B.davor) return;
        /* Das Gelände (15 MB) erst holen, wenn der Besucher hier ist und das Gerät es flüssig zeigen kann */
        F.mitFeld = quer && stark && (A.feinheit ?? 1) === 1;
        if (aktiv && F.mitFeld && !holt) {
          holt = true;
          feldVorab(A).then(() => { A.schmutz = true; }, () => {}); // nicht ladbar: Das Standbild bleibt
        }
        const hand = ueber >= 0 && !A.band.spielt, still = RUHIG || A.pause;
        if (hand || still) {
          uhr = RUHE;
          zeig = -1;
        } else if (quer && !A.band.spielt) zeig = -1; // breit ohne Zeiger: alle gleich breit, nichts bewegt sich
        else if (aktiv && ((uhr -= d) < 0 || (zeig < 0 && !quer))) {
          uhr = TAKT;
          zeig = (zeig + 1) % N;
        }
        const i = hand ? ueber : quer ? zeig : Math.max(0, zeig); // schmal steht immer eine Szene da
        if (i !== auf) {
          auf = i;
          for (const M of [L, bilder]) M.forEach((x, j) => x.classList.toggle('an', j === i));
        }
        if (!hand) maus.set(0.5 * Math.sin(t * 0.21), 0.3 * Math.sin(t * 0.17 + 1));
        F.stelle(still ? 9 : d, da, i, !quer, maus);
        F.lage.forEach(({ x, b }, j) => {
          const s = L[j].style, l = `${x.toFixed(1)}px`, w = `${b.toFixed(1)}px`;
          if (s.left !== l) s.left = l;
          if (s.width !== w) s.width = w;
          s.visibility = b < 40 ? 'hidden' : '';
        });
        const u = quer ? Math.round(A.regie.Hv - k.kante + 28) : 16; // Namen über der Überschrift
        if (u !== unten) nav.style.setProperty('--unten', `${unten = u}px`);
      }
    };
  }
};
