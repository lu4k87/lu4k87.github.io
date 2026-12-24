// Steuerungskomponenten 3 bis 5: Virtual Reality · Mixed Reality · Gestensteuerung
import * as THREE from 'three';
import { Auftritt, PLATZ } from '../auftritt.js';
import { Ablauf } from '../ablauf.js';
import { Faden, kreis } from '../faden.js';
import { anGeraet, handStoff, ladePosen } from '../hand.js';
import { farbe, uni, PAL } from '../buehne.js';
import { V, hand, schein } from './helfer.js';
import { klemm, nach, stufe, misch, rad, RUHIG, T as Tx } from '../hilfe.js';
import { vrFenster, gestenFenster } from '../einblick.js';
import { MrBild, setzeMaske } from '../mrbild.js';

const MITTE = new V(0.28, 0.0, 0.12), NAH = [[0.325, -0.065, 0.2], [0.245, 0.07, 0.9]];
/** Zug am Bildschirm → Weg im Raum: rechts/links quer zur Kamera, hoch/runter = Höhe; m je px in der Tiefe des Geräts */
class Zug {
  constructor(A) {
    this.A = A;
    this.an = false;
    this.start = new V();
    this.r = new V();
    this.p = new V();
  }
  beginn() {
    const m = this.A.maus, w = this.A.regie.pose.w + Math.PI;
    this.an = true;
    this.x = m.ex;
    this.y = m.ey;
    this.start.copy(this.A.F.p);
    this.r.set(Math.sin(w), -Math.cos(w), 0);
    this.k = 1.55 * 2 * Math.tan(this.A.B.K.fov * rad / 2) / this.A.regie.Hv * 0.72;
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
  async bau(A, k) {
    const P = new Auftritt(A, 2),
      F = A.F,
      B = new Ablauf(A, { orte: NAH, hoch: 0.17 }),
      O = await ladePosen(A.basis),
      Q = new THREE.Group(),
      C = new THREE.Group();
    P.innen.add(Q, C);
    const [q, c, H] = await Promise.all([
      P.lade('quest', { in: Q }),
      P.lade(
        'touch',
        {
          in: C,
          stoffe: {
            seite: { stoff: 'dunkelgrau', e: [0.10, 0.85, 0.74], ei: 0 },
            abzug: { stoff: 'mattschwarz', e: [0.10, 0.85, 0.74], ei: 0 }
          }
        }
      ),
      hand(A)
    ]);
    C.add(H);
    anGeraet(H, O, 'touch', false);
    const wH = Array.from(H.winkel), w = new Float32Array(21);
    q.position.set(0, -0.06, 0);
    Q.position.set(0, 0, 0.33);
    C.position.set(0.10, 0, 0.2);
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
    let halt = false, kupp = 0, tast = null, zuTast = 0;
    const kopplung = new Faden(2, { farbe: farbe('akzent'), breite: 1.2, strich: 0.016, grundk: 0.8 });
    A.B.S.add(kopplung);
    let blickt = 0;
    const weg = new V();
    const fe = await vrFenster(A, k, { dreh: () => blickt, hand: () => weg.copy(F.p).sub(MITTE), griffAn: () => kupp > 0.5 });
    const start = () => {
      halt = true;
      z.beginn();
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
        tast = x || y ? [x, y] : null;
      }
    });
    const s = A.schilder.neu({
      kap: k,
      text: ['Grifftaste gehalten:<br> Hand und Arm gekuppelt', 'Grip held:<br> hand and arm are coupled'],
      ort: () => c.localToWorld(tv.set(0.02, -0.03, -0.03)),
      seite: 'r',
      still: true,
      da: () => (fe.gross ? 0 : stufe(k.u, 0.35, 0.5) * kupp)
    });
    return {
      gruppe: P.g,
      fuehrt: true,
      teile: B.teile,
      an: () => {
        B.an();
      },
      aus: () => {
        stop();
        tast = null;
        sp.forEach((x) => x.leer());
      },
      halt: (id, an) => {
        an ? start() : stop();
      },
      bild({ e, u, aktiv, dt, t }) {
        P.zeige(stufe(e, 0.1, 0.8));
        const da = stufe(u, 0.08, 0.34) * stufe(e, 0.5, 0.95);
        H.zeige(da * stufe(e, 0.6, 1));
        if (!P.g.visible) {
          sp.forEach((x) => x.bild(wp, 0, false));
          kopplung.visible = false;
          return;
        }
        if (aktiv) {
          let ein = null;
          if (halt) {
            A.beruehrt();
            F.folge(F.klemme(tv.copy(z.ziel())), F.zw);
          } else if (tast) {
            const a = A.regie.pose.w + Math.PI;
            ein = tv.set(Math.sin(a) * tast[0], -Math.cos(a) * tast[0], tast[1]).multiplyScalar(0.12);
          }
          B.schritt(dt, ein);
        }
        const bewegt = aktiv && (halt || B.v.length() > 0.01 || !!F.teil && !!F.plan);
        kupp = nach(kupp, bewegt ? 1 : 0, 16, dt);
        zuTast = nach(zuTast, F.teil ? 1 : 0, 16, dt);
        // Brille: zeigt sich, dreht sich dann zum Arm und rückt nach hinten links
        const dreh = blickt = stufe(u, 0.10, 0.42), schw = RUHIG ? 0 : Math.sin(t * 0.8) * 0.004;
        Q.position.set(misch(0.02, -0.10, dreh), misch(-0.01, -0.06, dreh), misch(0.315, 0.425, dreh) + schw);
        Q.rotation.set(misch(6, 10, dreh) * rad, 0, misch(82, 214, dreh) * rad, 'ZYX');
        // Controller: genau der Weg der Greiferspitze (1 : 1); gelöst treibt die Hand allein
        lose.set(Math.sin(t * 0.9) * 0.012, Math.sin(t * 0.67 + 1) * 0.018, Math.sin(t * 1.1) * 0.009).multiplyScalar(
          RUHIG ? 0 : 1 - kupp
        );
        C.position.set(0.02, 0.13, 0.285).add(tv.copy(F.p).sub(MITTE).multiplyScalar(1)).add(lose);
        C.position.z = Math.max(0.19, C.position.z - 0.05);
        C.position.x += (1 - da) * 0.25;
        C.rotation.set(24 * rad, -8 * rad, 42 * rad, 'ZYX');
        C.visible = da > 0.01;
        T.seite.material.emissiveIntensity = kupp * 0.55;
        T.abzug.material.emissiveIntensity = zuTast * 0.5;
        T.abzug.rotation.x = zuTast * 0.12;
        w.set(wH);
        w[6] += zuTast * 8;
        w[7] += zuTast * 9;
        w[10] += kupp * 5;
        w[11] += kupp * 6;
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
        void s;
      }
    };
  },
};

// ── Mixed Reality: Einblendungen nur dort, wo das Brillenglas davor liegt ──
const maske = {
  uL: { value: [new THREE.Vector4(), new THREE.Vector4()] },
  uZ: { value: [new THREE.Vector2(), new THREE.Vector2()] },
  uAlles: { value: 0 },
  uText: { value: new THREE.Vector2(-2, -1) },
  uK: { value: 0 }
};
const GLAS = `uniform vec4 uL[2]; uniform vec2 uZ[2]; uniform vec2 uText; uniform float uAlles; float glas(){ float k=uAlles; for(int i=0;i<2;i++){ vec2 d=gl_FragCoord.xy-uZ[i]; vec2 q=vec2(dot(uL[i].xy,d),dot(uL[i].zw,d)); float r=pow(pow(abs(q.x),3.2)+pow(abs(q.y),3.2),1./3.2); k=max(k,1.-smoothstep(.97,1.0,r)); } return k*smoothstep(uText.x,uText.y,gl_FragCoord.x); }`;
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

export const mr = {
  dicht: 0.95,
  schmal: 1.1,
  kamera: [
    { c: [1.24, -0.98, 0.66], t: [0.10, -0.02, 0.21], f: 27, b: 0.0, fo: 0.5, v: [-0.11, -0.05] },
    { c: [1.34, -0.82, 0.62], t: [0.10, -0.02, 0.21], f: 27, b: 0.0, fo: 0.5, v: [-0.11, -0.05] }
  ],
  ring: 3,
  ruhe: 0.28,
  async bau(A, k) {
    const P = new Auftritt(A, 3), F = A.F, B = new Ablauf(A), G = new THREE.Group(), O = new THREE.Group();
    A.B.S.add(G);
    A.B.dinge.add(O);
    const m = await P.lade('ml2', { in: O, stoffe: { rahmen: { stoff: 'dunkelgrau', koern: 0.1 } } });
    P.bau.uForm.value.set(0, 0.014); /* stehender Schnitt durch die Bügel: gerade, dünne Kante */
    for (const n of ['rechner', 'rechner_ring']) m.teile[n].visible = false;
    /* klare Gläser: Klarlack und Umgebungsspiegelung lagen als weiße Schlieren über den Einblendungen */
    m.traverse((o) => {
      if (o.name !== 'glas') return;
      Object.assign(o.material, { clearcoat: 0, envMapIntensity: 0.12, specularIntensity: 0.2, opacity: 0.26 });
      o.material.needsUpdate = true;
    });
    let regler = +k.el.querySelector('[data-regler]').value / 100; /* die Brille ist entweder davor oder am Auge: dazwischen läuft das Aufsetzen als Bewegung ab, nie als Standbild */
    const weg = (r) => (r < 0.74 ? r / 0.74 * 0.67 : misch(0.96, 1, (r - 0.74) / 0.26));
    let zeigt = weg(regler);
    // Einblendungen der echten Oberfläche; sichtbar nur, wo ein Glas davor liegt
    setzeMaske(maskiere);
    const E = new MrBild(A.basis), QU = { p: null, M: A.arm.M, q: A.arm.q };
    G.add(E.g);
    const schau = new V(),
      ort = new V(),
      re = new V(),
      ob = new V(),
      nv = new V(),
      p2 = new V(),
      q1 = new V(),
      o = new V(),
      x = new V(),
      y = new V();
    const linse = (i) => {
      const c = i ? 1 : -1;
      o.set(c * 0.0345, -0.002, -0.004);
      m.localToWorld(o);
      x.set(c * 0.0345 + 0.0248, -0.002, -0.004);
      m.localToWorld(x);
      y.set(c * 0.0345, -0.002, 0.0165);
      m.localToWorld(y);
      const d = A.dpr || 1,
        a = A.griffe.px(o),
        b = A.griffe.px(x),
        e = A.griffe.px(y),
        H = A.regie.Hv,
        X = [(b.x - a.x) * d, -(b.y - a.y) * d],
        Y = [(e.x - a.x) * d, -(e.y - a.y) * d],
        det = X[0] * Y[1] - X[1] * Y[0] || 1e-6;
      maske.uZ.value[i].set(a.x * d, (H - a.y) * d);
      maske.uL.value[i].set(Y[1] / det, -Y[0] / det, -X[1] / det, X[0] / det);
    };
    return {
      gruppe: G,
      fuehrt: true,
      teile: { ...B.teile, rot: [0.36, 0.05, 0.5], gruen: [0.19, 0.31, 0] },
      an: () => B.an(),
      regler: (v) => {
        regler = v;
      },
      bild({ e, u, aktiv, dt, t }) {
        P.zeige(stufe(e, 0.1, 0.8));
        const an = e > 0.004;
        G.visible = O.visible = an;
        if (!an) return;
        if (aktiv) B.schritt(dt, null);
        zeigt = nach(zeigt, weg(regler), 6, dt || 1); /* Einblendung läuft vor der Textspalte aus */
        if (A.regie.quer) maske.uText.value.set(A.regie.frei.x - 24, A.regie.frei.x + 72).multiplyScalar(A.dpr || 1);
        else maske.uText.value.set(-2, -1);
        // Brille zwischen Auge und Arm; Regler rechts = Brille am Auge
        const K = A.B.K, R = A.regie;
        K.updateMatrixWorld();
        schau.set(...R.pose.t);
        ort.copy(K.position);
        nv.copy(schau).sub(ort).normalize();
        re.set(nv.y, -nv.x, 0).normalize();
        ob.crossVectors(re, nv);
        /* schmale freie Fläche: Brille weiter rechts und etwas kleiner, der Bügel bleibt neben dem Text */
        const breit = R.quer ? stufe(R.frei.w / R.frei.h, 0.85, 1.7) : 1;
        if (R.quer) for (const p of k.poses) p.v[0] = misch(0.05, -0.11, breit);
        const auf = stufe(e, 0.15, 1),
          n = stufe(zeigt, 0.55, 1),
          vor = stufe(zeigt, 0, 0.5),
          ab1 = misch(misch(0.34, misch(0.172, 0.152, breit), vor), 0.085, n);
        /* ein Glas liegt genau vor dem Greifer, das andere daneben */
        q1.set(0.21, -0.085, 0.09).sub(ort).normalize();
        p2.copy(ort).addScaledVector(q1.lerp(nv, n).normalize(), ab1).addScaledVector(
          ob,
          0.004 - (1 - auf) * 0.12 + (1 - vor) * 0.012 + (RUHIG ? 0 : Math.sin(t * 0.8) * 0.0007)
        ).addScaledVector(re, 0.0325 + (1 - vor) * 0.03);
        O.position.copy(p2);
        m.teile.wellenleiter.material.emissiveIntensity = misch(0.45, 0.12, n);
        O.rotation.set(0, 0, Math.atan2(nv.y, nv.x) + Math.PI / 2);
        O.rotateX(
          -Math.asin(klemm(nv.z, -1, 1)) + (1 - stufe(zeigt, 0, 0.4)) * 0.22
        ); /* Schnittebene fest an der Brille: Bügel enden immer an derselben Stelle, der Rahmen bleibt ganz */
        const ax = P.bau.uAchse.value.set(0, 1, 0).applyQuaternion(O.quaternion), dp = ax.dot(p2);
        P.bau.uForm.value.y = misch(0.014, 0.0025, Math.max(stufe(e, 0.75, 1), stufe(zeigt, 0.58, 0.84)));
        P.bau.uVon.value = dp - 0.05;
        P.bau.uBis.value = dp + 0.135;
        P.bau.uBau.value = stufe(e, 0.1, 0.8) * 0.474 * (1 - stufe(
          zeigt,
          0.69,
          0.84
        )); /* nah am Auge löst sich der Rahmen auf, bevor er unter den Text rückt */
        O.updateWorldMatrix(true, true);
        linse(0);
        linse(1);
        const voll = maske.uAlles.value = stufe(zeigt, 0.78, 0.95);
        maske.uK.value = stufe(e, 0.6, 1) * stufe(zeigt, 0.02, 0.2);
        QU.p = A.arm.spitze;
        QU.lage = F.stopp ? 'estop' : F.v > 0.01 || F.plan ? 'moving' : 'idle';
        QU.gegriffen = !!F.teil;
        QU.hell = A.hell * voll;
        QU.glas = 1 - n;
        E.bild(QU);
        E.stelle(R.pose.w);
        E.groesse(K, (R.quer ? 1 : 1.5) * misch(R.quer ? 0.62 : 0.44, 0.9, n));
        void u;
      }
    };
  },
};

/** Erfassungsfeld der Leap Motion 2: zarter Lichtkegel mit feinen Kanten, aufsteigenden Schnittebenen und Zone in Handhöhe – die Hand bleibt der Blickfang */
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
      float k=smoothstep(2.4,.8,kante)+.10*smoothstep(12.,0.,kante); float lauf=fract(h*4.-uZeit*.35); float l=smoothstep(.10,0.,abs(lauf-.5));
      float zone=exp(-pow((h-uH)/.055,2.)); float rand=smoothstep(.985,.995,h);
      a=(.006+.012*(1.-h)+.012*l+.13*k+(.012+.025*uZu)*zone)*smoothstep(1.02,.62,h)+.08*rand; a*=mix(1.,1.5,uHell); c=mix(uF,vec3(1.),(.35*k+.25*zone)*(1.-uHell));`,
      { u, kopf }
    ),
    /* Kern: Licht direkt über dem Gerät */
    schein(pyramide(oben * 0.62, unten * 0.7), `float h=p.z/${hoehe}+.5; a=.05*pow(1.-h,2.4)*mix(1.,1.4,uHell);`, { u, kopf })
  );
  /* Schnittebene in Handhöhe */
  const e = schein(
    new THREE.PlaneGeometry(1, 1),
    `vec2 q=abs(u-.5)*2.; float r=max(q.x,q.y); float w=fwidth(r); a=.004+.11*smoothstep(1.-3.*w,1.-w,r)+.015*smoothstep(.6,1.,r); a*=mix(1.,1.5,uHell);`,
    { u, kopf }
  );
  G.add(e);
  const teile = [...G.children];
  return {
    G,
    /** k Deckung · z Handhöhe über der Mitte des Kegels (m) · zu Kneifen 0–1 */
    bild(k, z, zu) {
      const q = klemm(z / h + 0.5, 0.12, 0.94);
      u.uH.value = q;
      u.uZu.value = zu;
      e.position.z = (q - 0.5) * h;
      e.scale.setScalar(misch(unten, oben, q) * Math.SQRT2);
      for (const o of teile) o.material.uniforms.uK.value = k;
    }
  };
}

export const geste = {
  schmal: 1.22,
  nah: (c) => c.copy(nahGeste),
  rand: 0.05,
  kamera: [
    { c: [1.46, -0.40, 0.48], t: [0.62, -0.44, 0.165], f: 30, b: 0.008, fo: 0.7 },
    { c: [1.70, -0.32, 0.60], t: [0.44, -0.33, 0.18], f: 34, b: 0.003, fo: 1.0 }
  ],
  ring: 4,
  ohneDreh: true,
  async bau(A, k) {
    const P = new Auftritt(A, 4),
      F = A.F,
      B = new Ablauf(A, { orte: NAH }),
      O = await ladePosen(A.basis),
      haut = handStoff({ grund: 0.5, farbe: '#97efdd', rand: '#d8fff6' }), /* hell und dicht: Die Hand steht im leuchtenden Erfassungsraum */
      [m, H] = await Promise.all([P.lade('leap', { mass: 1.35, ort: [0, 0, 0.004], dreh: [0, 0, 55 * rad] }), hand(A, { stoff: haut })]);
    void O;
    P.innen.add(H);
    P.spanne();
    P.bau.uBis.value = 0.05;
    const z = new Zug(A),
      sp = [new Spur(A), new Spur(A)],
      tv = new V(),
      wp = new V(),
      kopplung = new Faden(2, { farbe: farbe('akzent'), breite: 1.2, strich: 0.016 }),
      ring = new Faden(40, { farbe: farbe('akzent'), breite: 2.6 });
    A.B.S.add(kopplung, ring);
    let halt = false, zu = 0, tast = null, fe = null;
    const wA = O.offen.w, wB = O.kneifen.w, w = new Float32Array(21), frei = new V();
    const feld = leuchtkegel(0.245, 0.022, 0.27);
    feld.G.position.z = 0.155;
    feld.G.rotation.z = 55 * rad;
    P.innen.add(feld.G);
    const start = () => {
      halt = true;
      z.beginn();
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
      text: ['Kneifen kuppelt', 'Pinch couples'],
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
      teile: B.teile,
      an: () => B.an(),
      aus: () => {
        stop();
        tast = null;
        sp.forEach((x) => x.leer());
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
          sp.forEach((x) => x.bild(wp, 0, false));
          kopplung.visible = ring.visible = false;
          return;
        }
        if (aktiv) {
          let ein = null;
          if (halt) {
            A.beruehrt();
            F.folge(F.klemme(tv.copy(z.ziel())), F.zw);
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
        H.position.set(0.0, 0.0, 0.205).add(tv.copy(F.p).sub(MITTE)).add(frei);
        H.position.z = klemm(H.position.z - 0.02, 0.12, 0.34);
        H.rotation.set(-6 * rad, 6 * rad, 55 * rad, 'ZYX');
        H.updateWorldMatrix(true, true);
        H.spitze.z.getWorldPosition(wp);
        nahGeste.copy(wp).setZ(wp.z * 0.7);
        sp[0].bild(wp, da * 0.9, an);
        sp[1].bild(A.arm.spitze, da * 0.9, an);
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
        kopplung.visible = da * zu > 0.02;
        if (kopplung.visible) {
          kopplung.setze([wp.clone(), A.arm.spitze.clone()]);
          kopplung.U.uK.value = zu * da * 0.35;
          kopplung.U.uZug.value = -t * 0.12;
        }
      }
    };
  },
};
void PLATZ;
