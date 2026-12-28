// Steuerungskomponenten 3 bis 5: Virtual Reality · Mixed Reality · Gestensteuerung
import { Brille } from '../brille.js';
import * as THREE from 'three';
import { Auftritt, PLATZ } from '../auftritt.js';
import { Ablauf } from '../ablauf.js';
import { START } from '../schablone.js';
import { Faden, kreis } from '../faden.js';
import { anGeraet, ladePosen } from '../hand.js';
import { farbe, uni, PAL } from '../buehne.js';
import { V, hand, schein } from './helfer.js';
import { klemm, nach, stufe, misch, rad, RUHIG, beiSprache, T as Tx } from '../hilfe.js';
import { vrFenster, gestenFenster } from '../einblick.js';
import { MrBild, setzeMaske } from '../mrbild.js';
import { tiefe } from '../stoffe.js';
import { ladeTouch, RUHEND } from '../touch.js';

const MITTE = new V(0.28, 0.0, 0.12), NAH = { blau: [0.325, -0.065, 0.2, 0] }; /* in Reichweite der Hand am Teller */
/** Zeiger in der Nähe (User 2026-12-28, Vorschau Griff:B): Das Gerät kommt zur Maus und bleibt darunter, der Arm hält dafür an. k = 0 … 1 */
class Naehe {
  constructor(A) {
    this.A = A;
    this.k = 0;
    this.v = new V();
    this.ziel = new V();
    this.eben = new THREE.Plane();
    this.strahl = new THREE.Raycaster();
    this.r = new V();
  }
  /** p = Ort des Geräts ohne Versatz · halt = gerade gezogen · liefert den Versatz (m) */
  bild(p, halt, dt) {
    const { A } = this, m = A.maus, R = A.regie, da = m.da && !m.auf && m.ex > R.frei.x && m.ey < R.Hv - 90 && A.zeit - (m.t ?? -9) < 4, q = A.griffe.px(p), weit = Math.hypot(m.ex - q.x, m.ey - q.y);
    const nah = da && !halt && weit < R.frei.h * 0.36;
    this.k = nach(this.k, nah || halt ? 1 : 0, nah ? 12 : 4, dt);
    A.F.faktor = halt ? 1 : 1 - this.k;
    if (nah || halt) A.beruehrt();
    if (halt) return this.v;
    this.ziel.set(0, 0, 0);
    if (nah) {
      this.eben.setFromNormalAndCoplanarPoint(A.B.K.getWorldDirection(this.r).negate(), p);
      this.strahl.setFromCamera({ x: m.ex / innerWidth * 2 - 1, y: 1 - m.ey / R.Hv * 2 }, A.B.K);
      if (this.strahl.ray.intersectPlane(this.eben, this.ziel)) this.ziel.sub(p).clampLength(0, 0.2);
    }
    return this.v.lerp(this.ziel, 1 - Math.exp(-dt * (nah ? 16 : 4)));
  }
}
/** Zug am Bildschirm → Weg im Raum: rechts/links quer zur Kamera, hoch/runter = Höhe; m je px in der Tiefe des Geräts */
class Zug {
  constructor(A) {
    this.A = A;
    this.an = false;
    this.start = new V();
    this.r = new V();
    this.p = new V();
  }
  beginn(ort) {
    const m = this.A.maus, w = this.A.regie.pose.w + Math.PI;
    this.an = true;
    this.x = m.ex;
    this.y = m.ey;
    this.start.copy(this.A.F.p);
    this.r.set(Math.sin(w), -Math.cos(w), 0);
    this.k = this.A.B.K.position.distanceTo(ort) * 2 * Math.tan(this.A.B.K.fov * rad / 2) / this.A.regie.Hv;
  }
  ende() { this.an = false; }
  ziel(f = 1) {
    const m = this.A.maus;
    return this.p.copy(this.start).addScaledVector(this.r, (m.ex - this.x) * this.k * f).setZ(
      this.start.z - (m.ey - this.y) * this.k * f
    );
  }
}
/** Spur der letzten Punkte */
class Spur {
  constructor(A, n = 48, o = {}) {
    this.f = new Faden(n, { farbe: farbe('akzent'), breite: 2.4, ...o });
    this.n = n;
    this.P = [];
    A.B.S.add(this.f);
  }
  bild(p, k, an) {
    if (!this.P.length || an) {
      this.P.push(p.clone());
      if (this.P.length > this.n) this.P.shift();
    } else if (this.P.length > 1) this.P.shift();
    this.f.visible = k > 0.01 && this.P.length > 3;
    if (!this.f.visible) return;
    this.f.setze(this.P);
    this.f.U.uK.value = k;
    this.f.U.uGrundk.value = 0.42;
    this.f.U.uKopf.value = this.f.laenge;
    this.f.U.uSchweif.value = 0.09;
  }
  leer() {
    this.P.length = 0;
  }
}

/** Funktionen neben der Grifftaste, die der Selbstlauf nach jedem Umsetzen reihum zeigt (ohne E-STOP: den löst nur der Mensch aus) */
const REIHE = ['fliegen', 'tafel', 'gehen', 'hud'], SAGT = {
  griff: ['Grifftaste:<br> Arm folgt der Hand', 'Grip button:<br> arm follows the hand'],
  abzug: ['Abzug:<br> Greifer auf und zu', 'Trigger:<br> gripper open and close'],
  fliegen: ['Stick rechts:<br> um den Roboter fliegen', 'Right stick:<br> fly around the robot'],
  gehen: ['Stick links:<br> im Raum gehen', 'Left stick:<br> walk through the room'],
  tafel: ['X: Handpanel', 'X: hand panel'],
  hud: ['Y: Anzeigen aus und an', 'Y: displays off and on'],
  stopp: ['Beide Griffe und<br> beide Abzüge: E-STOP', 'Both grips and<br> both triggers: E-STOP']
};
const HOCH = new V(0, 0, 1);
/** Drehung des Modells, in der die Brille zum Greifer schaut (Fensterkamera = Brille) */
const ZUM_ARM = 237 * rad;
/** Weiteste Vorführung der Sticks: Flug um den Roboter (rad, vom Text aus nach links: so bleibt der Arm frei), Schritte (m) */
const FLUG = -0.3, GEH = 0.2;
const nahVR = new V(0.77, -0.53, 0.2), nahGeste = new V(0.755, -0.525, 0.17);
export const vr = {
  schmal: 1.28,
  nah: (c) => c.copy(nahVR),
  kamera: [
    { c: [1.33, -0.42, 0.52], t: [0.755, -0.53, 0.30], f: 27, b: 0.014, fo: 0.60, v: [-0.08, 0] },
    { c: [1.66, -0.34, 0.62], t: [0.58, -0.38, 0.25], f: 32, b: 0.005, fo: 0.95, v: [-0.05, 0] },
    { c: [1.72, -0.26, 0.64], t: [0.44, -0.29, 0.20], f: 34, b: 0.003, fo: 1.0 }
  ],
  ring: 2,
  schablone: true,
  async bau(A, k) {
    const P = new Auftritt(A, 2),
      F = A.F,
      B = new Ablauf(A, { start: NAH, quer: true, hoch: 0.17 }),
      O = await ladePosen(A.basis),
      Q = new THREE.Group(),
      C = new THREE.Group(),
      CL = new THREE.Group();
    P.innen.add(Q, C, CL);
    const naehe = new Naehe(A), ruhe = new V();
    const [q, c, cl, H, HL] = await Promise.all([
      P.lade('quest', { in: Q }),
      ladeTouch(A.basis, { bau: P.bau }),
      ladeTouch(A.basis, { bau: P.bau, links: true }),
      hand(A),
      hand(A, { links: true })
    ]);
    C.add(c, H);
    CL.add(cl, HL);
    anGeraet(H, O, 'touch', false);
    anGeraet(HL, O, 'touch', true);
    const wH = Array.from(H.winkel), wL = Array.from(HL.winkel), w = new Float32Array(21);
    q.position.set(0, -0.06, 0);
    Q.position.set(0, 0, 0.33);
    C.position.set(0.10, 0, 0.2);
    CL.position.set(-0.10, 0, 0.2);
    P.spanne();
    P.bau.uBis.value = 0.62; /* über dem Scheitel des Kopfbands, sonst schneidet der Aufbau es oben ab */
    P.bau.uVon.value = 0.05;
    const T = c.teile,
      sp = [new Spur(A), new Spur(A)],
      z = new Zug(A),
      vers = new V(),
      wp = new V(),
      tv = new V(),
      lose = new V();
    let halt = false, kupp = 0, tast = null, zuTast = 0, tut = null, nummer = null, nr = 0, trug = false, stoppt = 0, tippA = 0, tippB = 0, flugT = 0, sagtR = null, sagtL = null;
    const Z = { l: { ...RUHEND }, r: { ...RUHEND }, geh: 0, flug: 0, hud: 1, tafel: 0 }, soll = { hud: true, tafel: false };
    const kopplung = new Faden(2, { farbe: farbe('akzent'), breite: 1.2, strich: 0.016, grundk: 0.8 });
    A.B.S.add(kopplung);
    let blickt = 0;
    const weg = new V();
    const fe = await vrFenster(A, k, { brille: q, platz: P.g, dreh: () => blickt, hand: () => weg.copy(F.p).sub(MITTE), Z });
    const start = () => {
      if (F.stopp) return;
      halt = true;
      z.beginn(wp);
      B.nutzer = true;
      F.abbruch();
    }, stop = () => {
      halt = false;
      z.ende();
    };
    A.griffe.neu({
      kap: k,
      name: ['Controller bewegen', 'Move the controller'],
      mass: 92,
      ort: () => T.platte.getWorldPosition(wp),
      an: () => P.k > 0.9 && k.u > 0.3,
      beginn: start,
      zieh: () => { },
      ende: stop,
      taste: (x, y) => {
        tast = (x || y) && !F.stopp ? [x, y] : null;
      }
    });
    // je Hand ein Schild: nennt die Taste, die gerade arbeitet
    const schild = (g, seite, was) => A.schilder.neu({
      kap: k,
      text: SAGT.griff,
      ort: () => g.localToWorld(seite === 'u' ? tv.set(0, -0.045, -0.085) : tv.set(0.02, -0.03, -0.03)),
      seite,
      still: true,
      da: () => (fe.gross || !was() ? 0 : stufe(k.u, 0.35, 0.5) * stufe(P.k, 0.8, 1))
    });
    const sR = schild(c, 'r', () => sagtR), sL = schild(cl, 'u', () => sagtL);
    const sage = (S, n) => {
      const t = n && Tx(...SAGT[n]);
      if (t && S.sagt !== t) S.t.innerHTML = S.sagt = t;
    };
    for (const S of [sR, sL]) S.t.removeAttribute('data-en');
    const knopf = (n) => k.el.querySelector(`[data-tu="${n}"]`), stoppText = () => {
      knopf('vr_stopp').firstElementChild.textContent = F.stopp ? Tx('E-STOP lösen', 'Release E-STOP') : Tx('Alle vier Tasten: E-STOP', 'All four buttons: E-STOP');
    };
    let stoppAlt = false;
    knopf('vr_stopp').firstElementChild.removeAttribute('data-en');
    beiSprache(stoppText);
    /** Taste X oder Y tippen: Handpanel bzw. Anzeigen umschalten */
    const schalte = (n, an = !soll[n]) => {
      soll[n] = an;
      n === 'tafel' ? tippA = 1 : tippB = 1;
      knopf(n).setAttribute('aria-pressed', String(n === 'tafel' ? an : !an));
    };
    const grund = () => {
      if (!soll.hud) schalte('hud', true);
      if (soll.tafel) schalte('tafel', false);
      tut = nummer = null;
      B.frei = false;
    };
    /** Selbstlauf: eine Funktion vorführen, solange der Arm wartet */
    const vorfuehren = (dt) => {
      const traegt = !!F.teil;
      if (trug && !traegt && !F.stopp && A.selbst(3.2)) nummer = { n: REIHE[nr++ % REIHE.length], t: -0.9 };
      trug = traegt;
      if (!nummer) return;
      if (F.plan) return; /* erst fährt der Arm hoch */
      B.frei = true;
      const vor = nummer.t, um = nummer.n === 'hud' || nummer.n === 'tafel';
      nummer.t += dt;
      const bei = (x) => vor < x && nummer.t >= x;
      if (um && bei(0)) schalte(nummer.n);
      if (um && bei(2.4)) schalte(nummer.n);
      if (nummer.t > (um ? 3.2 : nummer.n === 'gehen' ? 3.4 : 5.6)) {
        nummer = null;
        B.frei = false;
      }
    };
    return {
      gruppe: P.g,
      fuehrt: true,
      teile: B.satz,
      an: () => {
        B.an();
      },
      aus: () => {
        stop();
        tast = null;
        grund();
        sp.forEach((x) => x.leer());
      },
      halt: (id, an) => {
        if (id === 'griff') return an ? start() : stop();
        /* gehen und fliegen nur mit gelöster Grifftaste, wie in der Brille */
        if (an) {
          F.abbruch();
          B.nutzer = true;
        }
        tut = an ? id : null;
      },
      tu: {
        abzug() {
          if (!F.stopp) B.greifer();
        },
        tafel: () => schalte('tafel'),
        hud: () => schalte('hud'),
        vr_stopp() {
          F.abbruch();
          stop();
          A.stopp(!F.stopp);
          stoppt = F.stopp ? 1.6 : 0;
        }
      },
      bild({ e, u, aktiv, dt, t }) {
        P.zeige(stufe(e, 0.1, 0.8));
        const da = stufe(u, 0.08, 0.34) * stufe(e, 0.5, 0.95);
        H.zeige(da * stufe(e, 0.6, 1));
        HL.zeige(da * stufe(e, 0.6, 1));
        if (!P.g.visible) {
          sp.forEach((x) => x.bild(wp, 0, false));
          kopplung.visible = false;
          return;
        }
        if (aktiv) {
          let ein = null;
          if (halt) {
            A.beruehrt();
            B.folge(tv.copy(z.ziel()), F.zw, dt, null, z.r);
          } else if (tast) {
            const a = A.regie.pose.w + Math.PI;
            ein = tv.set(Math.sin(a) * tast[0], -Math.cos(a) * tast[0], tast[1]).multiplyScalar(0.12);
          }
          if (nummer && (!A.selbst(3.2) || F.stopp)) {
            const n = nummer.n;
            if (n in soll && soll[n] !== (n === 'hud')) schalte(n);
            nummer = null;
            B.frei = false;
          }
          vorfuehren(dt);
          B.schritt(dt, ein);
        }
        if (stoppAlt !== F.stopp) {
          stoppAlt = F.stopp;
          stoppText();
        }
        const bewegt = aktiv && !F.stopp && !tut && !nummer && (halt || B.v.length() > 0.01 || !!F.teil && !!F.plan);
        kupp = nach(kupp, bewegt ? 1 : 0, 16, dt);
        zuTast = nach(zuTast, F.teil ? 1 : 0, 16, dt);
        // Sticks: links geht nach vorn (losgelassen zurück an den Platz), rechts kreist um den Roboter
        const macht = tut || (nummer?.t > 0 ? nummer.n : null), geht = macht === 'gehen' && !(nummer && nummer.t > 1.7), kreist = macht === 'fliegen',
          gv = klemm(((geht ? GEH : 0) - Z.geh) * 9, -1, 1);
        Z.geh += gv * 0.2 * dt;
        flugT = kreist ? flugT + dt : 0;
        // nur zur Wandtafel hin: gegenüber ist der Raum offen, und die Brille stünde auf der Bühne vor dem Arm
        const fv = klemm(((kreist ? FLUG * (1 - Math.cos(flugT * 1.12)) : 0) - Z.flug) * 6, -1, 1);
        Z.flug += fv * 1.05 * dt;
        Z.hud = nach(Z.hud, soll.hud ? 1 : 0, 12, dt);
        Z.tafel = nach(Z.tafel, soll.tafel ? 1 : 0, 12, dt);
        tippA = Math.max(0, tippA - dt * 2.2);
        tippB = Math.max(0, tippB - dt * 2.2);
        stoppt = Math.max(0, stoppt - dt);
        const not = nach(Z.r.stopp, stoppt > 0 ? 1 : 0, 14, dt);
        Object.assign(Z.l, { griff: not, abzug: not, a: Math.min(1, tippA * 1.6), b: Math.min(1, tippB * 1.6), y: nach(Z.l.y, Math.abs(gv) > 0.06 ? gv : 0, 14, dt), stopp: not });
        Object.assign(Z.r, { griff: Math.max(kupp, not), abzug: Math.max(zuTast, not), x: nach(Z.r.x, Math.abs(fv) > 0.06 ? fv : 0, 14, dt), stopp: not });
        cl.stelle(Z.l);
        c.stelle(Z.r);
        const rechts = stoppt > 0 ? 'stopp' : Math.abs(Z.r.x) > 0.1 ? 'fliegen' : B.greift > 0 ? 'abzug' : kupp > 0.4 ? 'griff' : null,
          links = Math.abs(Z.l.y) > 0.1 ? 'gehen' : tippA > 0 || soll.tafel ? 'tafel' : tippB > 0 || !soll.hud ? 'hud' : null;
        sage(sR, sagtR = rechts);
        sage(sL, sagtL = F.stopp ? null : links);
        // Brille: zeigt sich, dreht sich dann zum Arm und steht wie ein Kopf mittig zwischen den beiden Controllern, darüber; dreht und neigt sich genau wie der Blick im Fenster
        const dreh = blickt = stufe(u, 0.10, 0.42), schw = RUHIG ? 0 : Math.sin(t * 0.8) * 0.004, kopf = fe.kopf(t, dt);
        Q.position.set(misch(0.02, 0.062, dreh), misch(-0.01, 0.138, dreh), misch(0.315, 0.45, dreh) + schw);
        Q.rotation.set(-kopf.n, 0, ZUM_ARM + kopf.w, 'ZYX');
        // gehen und fliegen: Brille und Hände zusammen, um die Achse des Roboters wie im Fenster
        const um = Z.flug, vor = Z.geh;
        P.innen.rotation.z = um;
        P.innen.position.copy(P.g.worldToLocal(P.g.getWorldPosition(tv).applyAxisAngle(HOCH, um)));
        P.innen.position.x += Math.sin(ZUM_ARM + um) * vor;
        P.innen.position.y -= Math.cos(ZUM_ARM + um) * vor;
        // Controller: genau der Weg der Greiferspitze (1 : 1); gelöst treibt die Hand allein
        lose.set(Math.sin(t * 0.9) * 0.012, Math.sin(t * 0.67 + 1) * 0.018, Math.sin(t * 1.1) * 0.009).multiplyScalar(
          RUHIG ? 0 : 1 - kupp
        );
        C.position.set(0.10, 0.235, 0.285).add(tv.copy(F.p).sub(MITTE).multiplyScalar(1)).add(lose.multiplyScalar(1 - naehe.k));
        C.position.z = Math.max(0.19, C.position.z - 0.05);
        C.position.x += (1 - da) * 0.25;
        C.rotation.set(24 * rad, -8 * rad, 42 * rad, 'ZYX');
        /* erst jetzt steht der Ruheplatz fest: von dort kommt der Controller zum Zeiger */
        if (aktiv) C.position.add(P.innen.worldToLocal(tv.copy(naehe.bild(T.platte.getWorldPosition(ruhe), halt, dt)).add(P.innen.getWorldPosition(wp))));
        else naehe.v.set(0, 0, 0);
        C.visible = da > 0.01;
        // linke Hand: ruht neben der rechten
        CL.position.set(-0.05 - (1 - da) * 0.25, 0.01, 0.235 + (RUHIG ? 0 : Math.sin(t * 0.8 + 2) * 0.004));
        CL.rotation.copy(C.rotation);
        CL.visible = C.visible;
        w.set(wL);
        w[3] += Math.max(Z.l.a, Z.l.b, Math.abs(Z.l.y)) * 6;
        w[6] += Z.l.abzug * 8;
        w[7] += Z.l.abzug * 9;
        w[10] += Z.l.griff * 5;
        w[11] += Z.l.griff * 6;
        HL.stelle(w);
        w.set(wH);
        w[3] += Math.abs(Z.r.x) * 6;
        w[6] += Z.r.abzug * 8;
        w[7] += Z.r.abzug * 9;
        w[10] += Z.r.griff * 5;
        w[11] += Z.r.griff * 6;
        H.stelle(w);
        T.platte.getWorldPosition(wp);
        nahVR.copy(wp);
        sp[0].bild(wp, da * 0.9, bewegt);
        sp[1].bild(A.arm.spitze, da * 0.9, bewegt);
        kopplung.visible = kupp * da > 0.02;
        if (kopplung.visible) {
          kopplung.setze([wp.clone(), A.arm.spitze.clone()]);
          kopplung.U.uK.value = kupp * da * 0.38;
          kopplung.U.uZug.value = -t * 0.12;
        }
        void vers;
      }
    };
  },
};

// ── Mixed Reality: Einblendungen nur dort, wo das Glas davor liegt ──
/** Gläser der Magic Leap 2 in mm ab Brillenmitte: zwei Kreise, Mitte ±x, Halbmesser r, Tiefe y (gemessen am Modell m/geraete/ml2.bin) */
const LINSE = { x: 33, r: 22.9, y: 3 },
  /** Brille von innen in mm: über beide Gläser · Höhe der Front */
  GLASWEITE = 2 * (LINSE.x + LINSE.r), FRONTHOCH = 54;
/** Shader: Abstand vom Rand des näheren Glases in mm an der Stelle q (mm ab Brillenmitte), innen positiv */
const RAND = `float zumRand(vec2 q){ return ${LINSE.r}-length(vec2(abs(q.x)-${LINSE.x}.,q.y)); }`;
const maske = {
  uGlas: { value: new THREE.Matrix3() },
  uText: { value: new THREE.Vector2(-2, -1) },
  uK: { value: 0 }
};
/* Einblendungen laufen zum Glasrand hin weich aus, statt hart abgeschnitten zu enden */
const GLAS = `uniform mat3 uGlas; uniform vec2 uText; ${RAND}
float glas(){ vec3 q=uGlas*vec3(gl_FragCoord.xy,1.); return smoothstep(.4,5.5,zumRand(q.xy/q.z))*smoothstep(uText.x,uText.y,gl_FragCoord.x); }`;
function maskiere(m) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, maske);
    s.fragmentShader = s.fragmentShader.replace('void main() {', `${GLAS} uniform float uK; void main() { float mk=glas()*uK; if(mk<.004) discard;`).replace(
      '#include <opaque_fragment>',
      '#include <opaque_fragment>\n gl_FragColor.a*=mk;'
    );
  };
  m.customProgramCacheKey = () => 'mrglas';
  return m;
}

/** nur die Front des Geräts: Bügel und Kopfband liefen neben dem Auge vorbei quer über den Text */
const AUS = ['buegel', 'fuge', 'kopfband'];
/** Rahmen von innen: Kanten fangen etwas Licht, sonst wäre er im Dunkeln eine schwarze Fläche. Aufgesetzt (uSteg.x = 1) scheint die Mitte mit der Deckung uSteg.y durch, weil jedes Auge am Nasensteg vorbeischaut; vor der Textspalte läuft er aus */
function vonInnen(M, uSteg) {
  const vor = M.onBeforeCompile, name = M.customProgramCacheKey();
  M.transparent = true;
  M.onBeforeCompile = (s, r) => {
    vor(s, r);
    Object.assign(s.uniforms, { uGlas: maske.uGlas, uText: maske.uText, uSteg });
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform mat3 uGlas; uniform vec2 uText; uniform vec2 uSteg;\nvoid main() {').replace('#include <tonemapping_fragment>',
      `{ vec3 q=uGlas*vec3(gl_FragCoord.xy,1.), n=normalize(vNormal); float oben=max(0.,n.y);
        gl_FragColor.rgb+=vec3(.62,.74,.76)*(.012+.05*oben*oben+.07*pow(1.-abs(n.z),2.)*(.4+.6*oben));
        gl_FragColor.a*=smoothstep(uText.x,uText.y+1.25*(uText.y-uText.x),gl_FragCoord.x)*mix(1.,mix(uSteg.y,1.,smoothstep(12.,30.,abs(q.x/q.z))),uSteg.x); }
      #include <tonemapping_fragment>`);
  };
  M.customProgramCacheKey = () => name + '|innen';
}

export const mr = {
  dicht: 0.95,
  schmal: 1.1,
  /* von vorn über den Tisch: Basis links, Greifer rechts im Glas, das Glas ganz im Bild */
  kamera: [
    { c: [0.48, -1.88, 0.80], t: [0.125, 0, 0.18], f: 25, b: 0, fo: 2.10 },
    { c: [0.66, -1.80, 0.74], t: [0.125, 0, 0.18], f: 24.5, b: 0, fo: 2.10 }
  ],
  ring: 3,
  schablone: true,
  ruhe: 0.28,
  async bau(A, k) {
    const P = new Auftritt(A, 3), F = A.F, B = new Ablauf(A, { start: { blau: START.blau } }), G = new THREE.Group(), O = new THREE.Group();
    A.B.S.add(G);
    A.B.dinge.add(O);
    const m = await P.lade('ml2', { in: O });
    P.bau.uForm.value.set(0, 0.014);
    /* echte Brille von innen; ein Tiefen-Durchgang hält im durchscheinenden Steg die inneren Schichten zurück */
    const geraet = Object.values(m.teile), uSteg = { value: new THREE.Vector2(0, 0.2) }, uDicht = { value: 0 };
    for (const M of new Set(geraet.map((t) => t.material))) vonInnen(M, uSteg);
    for (const t of geraet) {
      t.visible = !AUS.includes(t.name);
      t.renderOrder = 3;
      if (t.name === 'glas') continue;
      const v = new THREE.Mesh(t.geometry, tiefe(uDicht));
      v.renderOrder = 2;
      v.userData.ohneBau = true;
      t.add(v);
    }
    /* klares Glas: Klarlack und Umgebungsspiegelung lagen als weiße Schlieren über den Einblendungen */
    Object.assign(m.teile.glas.material, { clearcoat: 0, envMapIntensity: 0.1, specularIntensity: 0.15, opacity: 0.07, depthWrite: false });
    m.teile.glas.material.color.setRGB(0.05, 0.09, 0.1);
    // Einblendungen der echten Oberfläche; sichtbar nur, wo ein Glas davor liegt
    setzeMaske(maskiere);
    const E = new MrBild(), QU = { p: null, M: A.arm.M, q: A.arm.q }, H = new Brille(A, k);
    G.add(E.g);
    const schau = new V(), ort = new V(), re = new V(), ob = new V(), nv = new V(), p2 = new V(), o = new V(), x = new V(), y = new V(),
      bild = new THREE.Matrix4(), c4 = [0, 0, 0].map(() => new THREE.Vector4());
    /** Bildpunkt → Ort auf dem Glas in mm (Ebene durch die Glasmitte) */
    const linse = () => {
      const b = A.B.b * A.B.d / 2, h = A.B.h * A.B.d / 2;
      m.localToWorld(o.set(0, LINSE.y, 0).multiplyScalar(1e-3));
      m.localToWorld(x.set(1, LINSE.y, 0).multiplyScalar(1e-3)).sub(o);
      m.localToWorld(y.set(0, LINSE.y, 1).multiplyScalar(1e-3)).sub(o);
      c4[0].set(x.x, x.y, x.z, 0).applyMatrix4(bild);
      c4[1].set(y.x, y.y, y.z, 0).applyMatrix4(bild);
      c4[2].set(o.x, o.y, o.z, 1).applyMatrix4(bild);
      const Z = (f) => c4.map(f);
      maske.uGlas.value.set(...Z((q) => (q.x + q.w) * b), ...Z((q) => (q.y + q.w) * h), ...Z((q) => q.w)).invert();
    };
    /** Rechteck im linken (0) bzw. rechten (1) Glas, halb so breit und hoch wie b und h (mm), im Bild (-1…1); seine Ecken liegen noch im runden Glas */
    const platz = (i, b, h) => {
      const [p, q, r, s] = [[-b, -h], [b, -h], [b, h], [-b, h]].map(([u, v]) => {
        m.localToWorld(o.set((i ? -1 : 1) * (LINSE.x - u), LINSE.y, v).multiplyScalar(1e-3)).project(A.B.K);
        return [o.x, o.y];
      });
      return [Math.max(Math.min(p[0], q[0]), Math.min(r[0], s[0])), Math.max(p[1], q[1]), Math.min(Math.max(p[0], q[0]), Math.max(r[0], s[0])), Math.min(r[1], s[1])];
    };
    /** Glas g, in dem der Ort p liegt oder an dessen Rand er steht, und Abstand w von dessen Mitte; sonst null */
    const glasUm = (p, glaeser) => {
      x.copy(p).project(A.B.K);
      const [g, w] = glaeser.map((g) => [g, Math.max(Math.abs(x.x - (g[0] + g[2]) / 2) / (g[2] - g[0]), Math.abs(x.y - (g[1] + g[3]) / 2) / (g[3] - g[1]))]).sort((a, b) => a[1] - b[1])[0];
      return w < 1.15 ? { g, w } : null;
    };
    return {
      gruppe: G,
      fuehrt: true,
      teile: B.satz,
      an: () => {
        B.an();
        H.an();
      },
      mit: () => H.mitgemacht,
      bild({ e, aktiv, dt }) {
        P.zeige(stufe(e, 0.1, 0.8));
        const an = e > 0.004;
        G.visible = O.visible = an;
        if (!an) return;
        if (aktiv) B.schritt(dt, null);
        const K = A.B.K, R = A.regie, d = A.B.d || 1;
        /* Einblendung läuft vor der Textspalte aus */
        if (R.quer) maske.uText.value.set(R.frei.x - 24, R.frei.x + 24).multiplyScalar(d);
        else maske.uText.value.set(-2, -1);
        // Brille zwischen Auge und Arm, dort, wohin der Besucher sie führt
        schau.set(...R.pose.t);
        ort.copy(K.position);
        nv.copy(schau).sub(ort).normalize();
        H.strahl(nv, dt);
        re.set(nv.y, -nv.x, 0).normalize();
        ob.crossVectors(re, nv);
        const auf = stufe(e, 0.15, 1),
          /* so nah, dass ein Glas Arm und Teil zugleich fasst und daneben Platz bleibt, sie zu führen; ein Glas ist nie schmaler als eine Karte samt Ecken (252 bzw. 146 px) */
          ganz = Math.min(R.frei.w * (R.quer ? 0.92 : 0.94) / GLASWEITE, R.frei.h * 0.68 / FRONTHOCH),
          jeMm = Math.min(ganz, Math.max(ganz * 0.72, (R.quer ? 252 : 146) / (2 * LINSE.r))),
          passt = K.projectionMatrix.elements[5] * A.B.h / 2 / (jeMm * 1000);
        O.position.copy(p2.copy(ort).addScaledVector(nv, passt).addScaledVector(ob, -(1 - auf) * 0.12));
        H.mitte.copy(O.position);
        O.rotation.set(0, 0, Math.atan2(nv.y, nv.x) + Math.PI / 2);
        O.rotateX(-Math.asin(klemm(nv.z, -1, 1)));
        /* Aufbauwelle von der Front (0) bis hinter die Fassung (0,56) */
        const ax = P.bau.uAchse.value.set(0, 1, 0).applyQuaternion(O.quaternion), dp = ax.dot(p2);
        P.bau.uVon.value = dp - 0.05;
        P.bau.uBis.value = dp + 0.135;
        P.bau.uBau.value = stufe(e, 0.1, 0.8) * 0.56;
        uDicht.value = P.bau.uBau.value > 0.555 ? 1 : 0;
        uSteg.value.set(1, misch(0.2, 0.45, A.hell)); /* hell steht der dunkle Steg sonst als Nebel im Bild */
        O.updateWorldMatrix(true, true);
        bild.multiplyMatrices(K.projectionMatrix, K.matrixWorldInverse);
        linse();
        /* Anzeige rückt ganz ins Glas, sobald ihr Ort darin liegt; sonst ist sie nicht zu sehen */
        const glaeser = [platz(0, 18, 12), platz(1, 18, 12)], orte = [E.v.reich, E.v.z].map((L) => glasUm(L.sprite.position, glaeser)), eins = orte[0] && orte[0].g === orte[1]?.g, beide = eins && 2 * LINSE.r * jeMm > 300, g = beide && platz(glaeser.indexOf(orte[0].g), 14, 17), mitte = beide && (g[1] + g[3]) / 2;
        /* beide im selben Glas: Höhe oben, Reichweite unten, nie übereinander; im kleinen Glas nur die, die seiner Mitte näher ist */
        const [a, b] = orte.map((q, i) => (q && !(eins && !beide && (i ? q.w >= orte[0].w : q.w > orte[1].w)) ? q.g : null));
        E.rahmen(beide ? [g[0], g[1], g[2], mitte] : a, beide ? [g[0], mitte, g[2], g[3]] : b);
        const f = R.frei;
        E.v.frei.rahmen = [f.x / innerWidth * 2 - 0.98, 1.1 - (f.y + f.h) / R.Hv * 2, (f.x + f.w) / innerWidth * 2 - 1.02, 0.98 - f.y / R.Hv * 2]; // bleibt über der Überschrift
        maske.uK.value = stufe(e, 0.6, 1);
        QU.p = A.arm.spitze;
        QU.lage = F.stopp ? 'estop' : F.v > 0.01 || F.plan ? 'moving' : 'idle';
        QU.gegriffen = !!F.teil;
        QU.hell = A.hell;
        E.bild(QU);
        E.stelle(R.pose.w);
        /* Schrift 13 px, hochkant kleiner: Dort ist das Glas schmal */
        const d2 = ort.distanceTo(schau), jePx = 2 * d2 / (K.projectionMatrix.elements[5] * A.B.h);
        E.groesse(K, E.faktor(jePx * (R.quer ? 1 : klemm(2 * LINSE.r * jeMm / 262, 0.58, 0.72)), d2));
      }
    };
  },
};

/** Erfassungsfeld der Leap Motion 2: zarter Lichtkegel ohne helle Kanten, Zone in Handhöhe – die Hand bleibt der Blickfang */
function leuchtkegel(oben, unten, h) {
  const G = new THREE.Group(), u = { uH: { value: 0.5 }, uZu: { value: 0 } }, kopf = 'uniform float uH,uZu;', hoehe = h.toFixed(3),
    pyramide = (o, n) => {
      const g = new THREE.CylinderGeometry(o, n, h, 4, 24, true, Math.PI / 4);
      return g.rotateX(Math.PI / 2);
    };
  G.add(
    schein(
      pyramide(oben, unten),
      `float h=p.z/${hoehe}+.5; float kante=abs(fract(u.x*4.+.5)-.5)/max(fwidth(u.x*4.),1e-5);
      float k=.10*smoothstep(12.,0.,kante); float lauf=fract(h*4.-uZeit*.35); float l=smoothstep(.10,0.,abs(lauf-.5));
      float zone=exp(-pow((h-uH)/.055,2.));
      a=(.006+.012*(1.-h)+.012*l+.13*k+(.012+.025*uZu)*zone)*smoothstep(1.02,.62,h); a*=mix(1.,1.5,uHell); c=mix(uF,vec3(1.),(.35*k+.25*zone)*(1.-uHell));`,
      { u, kopf }
    ),
    /* Kern: Licht direkt über dem Gerät */
    schein(pyramide(oben * 0.62, unten * 0.7), `float h=p.z/${hoehe}+.5; a=.05*pow(1.-h,2.4)*mix(1.,1.4,uHell);`, { u, kopf })
  );
  return {
    G,
    /** k Deckung · z Handhöhe über der Mitte des Kegels (m) · zu Kneifen 0–1 */
    bild(k, z, zu) {
      u.uH.value = klemm(z / h + 0.5, 0.12, 0.94);
      u.uZu.value = zu;
      for (const o of G.children) o.material.uniforms.uK.value = k;
    }
  };
}

export const geste = {
  schmal: 1.22,
  nah: (c) => c.copy(nahGeste),
  rand: 0.05,
  kamera: [
    { c: [1.40, -0.42, 0.42], t: [0.68, -0.48, 0.15], f: 27, b: 0.008, fo: 0.70 },
    { c: [1.60, -0.56, 0.52], t: [0.48, -0.35, 0.19], f: 33, b: 0.003, fo: 1.00, v: [-0.07, 0] },
    { c: [1.62, -0.62, 0.54], t: [0.46, -0.33, 0.19], f: 32.5, b: 0.003, fo: 1.00, v: [-0.07, 0] }
  ],
  ring: 4,
  schablone: true,
  ohneDreh: true,
  async bau(A, k) {
    const P = new Auftritt(A, 4),
      F = A.F,
      B = new Ablauf(A, { start: NAH, quer: true }),
      O = await ladePosen(A.basis),
      [m, H] = await Promise.all([P.lade('leap', { mass: 1.35, ort: [0, 0, 0.004], dreh: [0, 0, 55 * rad] }), hand(A)]);
    const naehe = new Naehe(A), ruhe = new V();
    void O;
    P.innen.add(H);
    P.spanne();
    P.bau.uBis.value = 0.05;
    const z = new Zug(A),
      tv = new V(),
      wp = new V(),
      ring = new Faden(40, { farbe: farbe('akzent'), breite: 2.6 });
    A.B.S.add(ring);
    let halt = false, zu = 0, tast = null, fe = null;
    const wA = O.offen.w, wB = O.kneifen.w, w = new Float32Array(21), frei = new V();
    const feld = leuchtkegel(0.245, 0.022, 0.27);
    feld.G.position.z = 0.155;
    feld.G.rotation.z = 55 * rad;
    P.innen.add(feld.G);
    const start = () => {
      halt = true;
      z.beginn(wp);
      B.nutzer = true;
      F.abbruch();
    }, stop = () => {
      halt = false;
      z.ende();
    };
    A.griffe.neu({
      kap: k,
      name: ['Hand führen, gedrückt halten kneift', 'Move the hand, hold to pinch'],
      mass: 96,
      ort: () => H.spitze.z.getWorldPosition(wp),
      an: () => P.k > 0.9,
      beginn: start,
      zieh: () => { },
      ende: stop,
      taste: (x, y) => {
        tast = x || y ? [x, y] : null;
      }
    });
    const s = A.schilder.neu({
      kap: k,
      text: ['Kneifen verbindet', 'Pinching connects'],
      ort: () => tv.copy(wp).setZ(wp.z - 0.018),
      seite: 'u',
      still: true,
      da: () => (fe?.gross ? 0 : stufe(zu, 0.6, 1))
    });
    void s;
    void m;
    fe = await gestenFenster(A, k, { H, kneif: () => zu, an: () => zu > 0.6 });
    return {
      gruppe: P.g,
      fuehrt: true,
      teile: B.satz,
      an: () => B.an(),
      aus: () => {
        stop();
        tast = null;
      },
      halt: (id, an) => {
        an ? start() : stop();
      },
      bild({ e, aktiv, dt, t }) {
        P.zeige(stufe(e, 0.1, 0.8));
        const da = stufe(e, 0.55, 1);
        H.zeige(da);
        feld.bild(da, H.position.z - 0.155, zu);
        if (!P.g.visible) {
          ring.visible = false;
          return;
        }
        if (aktiv) {
          let ein = null;
          if (halt) {
            A.beruehrt();
            B.folge(tv.copy(z.ziel()), F.zw, dt, null, z.r);
          } else if (tast) {
            const a = A.regie.pose.w + Math.PI;
            ein = tv.set(Math.sin(a) * tast[0], -Math.cos(a) * tast[0], tast[1]).multiplyScalar(0.12);
          }
          B.schritt(dt, ein);
        }
        const an = aktiv && (halt || tast || F.plan && (B.v.length() > 0.004 || F.teil));
        zu = nach(zu, an ? 1 : 0, 13, dt);
        const zk = zu * zu * (3 - 2 * zu);
        for (let i = 0; i < 21; i++) w[i] = wA[i] + (wB[i] - wA[i]) * zk;
        if (!RUHIG) for (let f = 1; f < 4; f++) w[6 + 4 * f] += Math.sin(t * 1.1 + f) * 2.2;
        H.stelle(w);
        frei.set(Math.sin(t * 0.8) * 0.014, Math.sin(t * 0.6 + 1) * 0.02, Math.sin(t) * 0.01).multiplyScalar(
          RUHIG ? 0 : 1 - zu
        );
        H.position.set(0.0, 0.0, 0.205).add(tv.copy(F.p).sub(MITTE)).add(frei.multiplyScalar(1 - naehe.k));
        H.position.z = klemm(H.position.z - 0.02, 0.12, 0.34);
        H.rotation.set(-6 * rad, 6 * rad, 55 * rad, 'ZYX');
        H.updateWorldMatrix(true, true);
        if (aktiv) {
          H.position.add(P.innen.worldToLocal(tv.copy(naehe.bild(H.spitze.z.getWorldPosition(ruhe), halt, dt)).add(P.innen.getWorldPosition(frei))));
          H.updateWorldMatrix(true, true);
        } else naehe.v.set(0, 0, 0);
        H.spitze.z.getWorldPosition(wp);
        nahGeste.copy(wp).setZ(wp.z * 0.7);
        ring.visible = da * zu > 0.02;
        if (ring.visible) {
          const K = A.B.K, r = 0.016 + 0.012 * (1 - zu), P2 = [];
          tv.set(1, 0, 0).applyQuaternion(K.quaternion);
          frei.set(0, 1, 0).applyQuaternion(K.quaternion);
          for (let i = 0; i < 40; i++) {
            const a = i / 39 * 6.2832;
            P2.push(new V().copy(wp).addScaledVector(tv, Math.cos(a) * r).addScaledVector(frei, Math.sin(a) * r));
          }
          ring.setze(P2);
          ring.U.uK.value = da * zu;
        }
      }
    };
  },
};
void PLATZ;
