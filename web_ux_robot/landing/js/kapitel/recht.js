// Remote Control: ein Schloss auf der Scheibe zwischen Laptop und Arbeitsplatz (User 2026-12-30, Vorschau Schloss:A).
// Es dreht sich zu dem, der steuert; von dort läuft eine Lichtlinie über das Schloss zum Roboter. Zu und grün = einer hat die Steuerung, offen = Übergabe, offen und rot = Verbindung weg.
import * as THREE from 'three';
import { Faden } from '../faden.js';
import { walze } from '../teile.js';
import { farbe, uni } from '../buehne.js';
import { V, schloss } from './helfer.js';
import { klemm, nach, stufe, misch, RUHIG } from '../hilfe.js';

/** Plätze auf dem Ring · Höhe des Lichts über der Scheibe · Abstand des Schlosses von der Mitte und Lage zwischen den Plätzen (0 = Laptop, 1 = Arbeitsplatz) · Größe */
const LAPTOP = 9, PLATZ = 0, BODEN = 0.0042, MITTE = 0.70, ANTEIL = 0.53, MASS = 2.25, SOCKEL = 0.074;
/** Halbmesser (m): Lichtring am Sockel · Ende der Linie am Laptop · Lichtring um den Arbeitsplatz · Fuß des Roboters */
const RAND = SOCKEL * 1.13, AM_LAPTOP = 0.175, AM_PLATZ = 0.139, FUSS = 0.135;
const N = 48, FORM = 'varying vec2 q; void main(){ q=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';

/** weicher Lichtring auf dem Boden, Halbmesser r · fuellung = Licht auf der Fläche · kasten = halbe Breite und Tiefe: Rechteck mit runden Ecken statt Kreis.
 *  uWinkel/uWeite: nur ein Ausschnitt in diese Richtung (über π = ganz) */
function lichtring(r, f, fuellung = 0, kasten = null) {
  const g = kasten ? Math.max(...kasten) + 0.09 : r * 1.55, U = {
    uF: { value: f }, uK: { value: 0 }, uR: { value: r }, uWinkel: { value: 0 }, uWeite: { value: 4 }, uFuellung: { value: fuellung },
    uKasten: { value: new THREE.Vector3(...(kasten || [0, 0]), 0.022) }, uHell: uni.uHell
  }, m = new THREE.Mesh(new THREE.PlaneGeometry(g * 2, g * 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: U, vertexShader: FORM,
    fragmentShader: `varying vec2 q; uniform vec3 uF,uKasten; uniform float uK,uR,uWinkel,uWeite,uFuellung,uHell;
    void main(){ float d=length(q)/uR; if(uKasten.x>0.){ vec2 e=abs(q)-uKasten.xy+uKasten.z; d=1.+(length(max(e,0.))+min(max(e.x,e.y),0.)-uKasten.z)/uR; }
      float w=fwidth(d),x=d-1.,linie=1.-smoothstep(.008,.008+w*1.5,abs(x)-.004),hof=x>0.?exp(-x*9.)*(1.-smoothstep(.35,.53,x)):exp(x*16.),a=linie*.85+hof*.40+uFuellung*(1.-smoothstep(.9,1.,d));
      if(uWeite<3.2){ float t=atan(q.y,q.x)-uWinkel; t=abs(atan(sin(t),cos(t))); a*=1.-smoothstep(uWeite-.28,uWeite+.10,t); }
      gl_FragColor=vec4(uF*mix(1.25,.95,uHell),clamp(a*uK,0.,1.));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  }));
  m.renderOrder = 5;
  m.userData.ohneBau = true;
  m.U = U;
  return m;
}

/** gerade Lichtlinie im Boden: ruhige Rille, darüber Licht mit Schein */
class Weg {
  constructor(g, f) {
    this.rille = new Faden(N, { farbe: farbe('gravur'), breite: 2, ordnung: 4 });
    this.licht = new Faden(N, { farbe: f, schweif: 0.10, ordnung: 6 });
    this.schein = new Faden(N, { farbe: f, schein: true, weich: 0.05, ordnung: 5 });
    g.add(this.rille, this.schein, this.licht);
  }
  /** von a nach b, an beiden Enden um ra und rb kürzer */
  setze(a, b, ra, rb) {
    const l = Math.hypot(b.x - a.x, b.y - a.y), P = Array.from({ length: N }, (_, i) => new V().lerpVectors(a, b, misch(ra / l, 1 - rb / l, i / (N - 1))).setZ(BODEN));
    for (const x of [this.rille, this.licht, this.schein]) x.setze(P);
  }
  /** an 0…1 · bis = beleuchteter Anteil ab a · kopf = laufendes Licht 0…1, −1 = keins */
  zeige(da, an, hell, bis = 1, kopf = -1) {
    const fein = klemm(innerWidth / 1700, 0.6, 1.5), { rille, licht, schein } = this;
    rille.U.uK.value = da * 0.5;
    licht.U.uBreite.value = (2.6 + hell) * fein;
    schein.U.uBreite.value = 26 * fein;
    licht.U.uK.value = da * an * 0.9;
    schein.U.uK.value = da * an * misch(0.30, 0.40, hell);
    licht.U.uBis.value = schein.U.uBis.value = bis * licht.laenge + 1e-4;
    licht.U.uKopf.value = kopf < 0 || kopf > 1.4 ? -1 : kopf * licht.laenge;
  }
}

/** Umriss des Laptops von oben, ohne Deckel, in seinem eigenen Maß */
function umriss(m) {
  const B = new THREE.Box3(), e = new THREE.Box3(), M = new THREE.Matrix4();
  m.updateWorldMatrix(true, true);
  const inv = m.matrixWorld.clone().invert();
  for (const [n, teil] of Object.entries(m.teile)) {
    if (n === 'deckel' || n === 'glas') continue;
    teil.traverse((o) => {
      if (!o.isMesh || !o.geometry) return;
      o.geometry.computeBoundingBox();
      B.union(e.copy(o.geometry.boundingBox).applyMatrix4(M.multiplyMatrices(inv, o.matrixWorld)));
    });
  }
  return B;
}

/** laptop = Modell des Laptops */
export function steuerrecht(A, laptop) {
  const g = new THREE.Group(), ak = farbe('akzent'), rot = farbe('rot'), f = ak.clone(), q = schloss(), oL = new V(), oW = new V(), C = new V(), O = new V(),
    sockel = new THREE.Mesh(walze(SOCKEL, 0.007, 0.002, 128), new THREE.MeshPhysicalMaterial({ color: '#59646a', metalness: 0.85, roughness: 0.40, clearcoat: 0.3 })),
    B = umriss(laptop), M = B.getCenter(new V()), G = B.getSize(new V()),
    zeiger = lichtring(RAND, f), hofL = lichtring(0.16, f, 0.05, [G.x / 2 + 0.016, G.y / 2 + 0.016]), hofW = lichtring(AM_PLATZ, ak, 0.06),
    wege = { laptop: new Weg(g, f), platz: new Weg(g, ak), roboter: new Weg(g, f) };
  sockel.receiveShadow = true;
  sockel.userData.ohneBau = true;
  hofL.position.set(M.x, M.y, 0.0015);
  laptop.add(hofL);
  g.add(q, sockel, zeiger, hofW);
  g.visible = false;
  A.B.S.add(g);
  let w = 0, lauf = 0; // w: 0 = Arbeitsplatz steuert, 1 = Laptop, dazwischen dreht sich das Schloss
  const richt = (o) => Math.atan2(o.y - C.y, o.x - C.x), davor = (v, d) => v.copy(C).multiplyScalar(1 + (RAND + d) / MITTE).setZ(0.004);
  return {
    g, schloss: q, zeiger, wege, hof: { laptop: hofL, platz: hofW },
    /** Orte der Schilder vor dem Sockel */
    software: (v) => davor(v, 0.030),
    satz: (v) => davor(v, 0.105),
    aus() {
      g.visible = false;
      hofL.U.uK.value = 0;
    },
    /** da = sichtbar 0…1 · frage = Sekunden seit der Anfrage oder −1 · riss = Sekunden seit dem Abbruch oder −1 · wer: 0 = Arbeitsplatz, 1 = Laptop · v = Tempo des Arms */
    bild({ da, dt, t, frage, riss, wer, v }) {
      g.visible = da > 0.01;
      if (!g.visible) return this.aus();
      const d = dt || 1, ab = riss >= 0, fragt = frage >= 0, rotK = ab ? klemm(1.6 - riss) : 0, { hell } = A;
      w = RUHIG || !dt ? wer : nach(w, ab ? 1 - stufe(riss, 1.2, 2.2) : wer, 3.2, d);
      lauf += dt || 0;
      A.B.plaetze[LAPTOP].getWorldPosition(oL);
      A.B.plaetze[PLATZ].getWorldPosition(oW);
      const m = misch(Math.atan2(oL.y, oL.x), Math.atan2(oW.y, oW.x), ANTEIL), offen = ab ? klemm(1.4 - riss) : klemm(1.1 - Math.abs(2 * w - 1) * 1.1);
      C.set(Math.cos(m) * MITTE, Math.sin(m) * MITTE, BODEN);
      f.copy(ak).lerp(rot, rotK);
      /* höchstens gut 30° zur Seite: Das Schlüsselloch bleibt für den Betrachter sichtbar */
      const K = A.B.K.position, vorn = Math.atan2(K.y - C.y, K.x - C.x), zu = (o) => klemm(richt(o) - vorn, -0.6, 0.6);
      q.position.copy(C).setZ(BODEN + 0.007);
      q.scale.setScalar(MASS * Math.max(0.001, da));
      q.rotation.z = vorn + Math.PI / 2 + misch(zu(oW), zu(oL), w) + (fragt && !RUHIG ? Math.sin(frage * 22) * 0.07 * Math.max(0, Math.sin(frage * 3)) : 0);
      q.auf(offen, d, f);
      sockel.position.copy(C).setZ(0.002);
      sockel.scale.setScalar(Math.max(0.001, da));
      zeiger.position.copy(C);
      zeiger.U.uWinkel.value = misch(richt(oW), richt(oL), w);
      zeiger.U.uWeite.value = 0.95;
      zeiger.U.uK.value = da * 1.15;
      const anL = ab ? klemm(1.4 - riss) : w, anW = 1 - w, atmen = RUHIG ? 0.8 : 0.72 + 0.10 * Math.sin(t * 1.6), puls = RUHIG ? 0.8 : 0.5 + 0.4 * Math.sin(frage * 6.5 - 1), kopf = v > 0.006 && !RUHIG ? lauf * 0.8 % 2 : -1;
      hofW.position.copy(oW).setZ(BODEN);
      hofW.U.uK.value = da * 0.62 * anW * atmen;
      hofL.U.uK.value = da * 0.62 * Math.max(anL * atmen, fragt ? puls * 0.6 : 0);
      /* Anfrage: Das Licht läuft vom Laptop bis zum Schloss und kommt dort nicht weiter */
      wege.laptop.setze(oL, C, AM_LAPTOP, RAND);
      wege.laptop.zeige(da, fragt ? 0.55 + 0.45 * puls : anL, hell, fragt ? stufe(frage, 0, 0.8) : 1, kopf);
      wege.platz.setze(oW, C, AM_PLATZ, RAND);
      wege.platz.zeige(da, anW, hell, 1, kopf);
      wege.roboter.setze(C, O, RAND, FUSS);
      wege.roboter.zeige(da, ab ? 0 : 1 - offen * 0.8, hell, 1, kopf < 0.5 ? -1 : kopf - 0.5);
    }
  };
}
