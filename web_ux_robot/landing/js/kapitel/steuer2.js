// Steuerungskomponenten 3 bis 5: Virtual Reality · Mixed Reality · Gestensteuerung
import * as THREE from 'three';
import { Auftritt, PLATZ } from '../auftritt.js';
import { Ablauf } from '../ablauf.js';
import { Faden, kreis } from '../faden.js';
import { anGeraet, ladePosen } from '../hand.js';
import { farbe, uni, PAL } from '../buehne.js';
import { V, hand, sichtfeld } from './helfer.js';
import { klemm, nach, stufe, misch, rad, RUHIG, T as Tx } from '../hilfe.js';

const MITTE = new V(0.28, 0.0, 0.12), NAH = [[0.31, -0.10, 0.2], [0.27, 0.13, 0.9]];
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

export const vr = {
  schmal: 1.28,
  kamera: [
    { c: [1.33, -0.42, 0.52], t: [0.755, -0.53, 0.30], f: 27, b: 0.014, fo: 0.60 },
    { c: [1.66, -0.34, 0.62], t: [0.58, -0.38, 0.25], f: 32, b: 0.005, fo: 0.95 },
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
    P.bau.uBis.value = 0.46;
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
      da: () => stufe(k.u, 0.35, 0.5) * kupp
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
        const dreh = stufe(u, 0.10, 0.42), schw = RUHIG ? 0 : Math.sin(t * 0.8) * 0.004;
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
        H.gelenkeNeu();
        T.platte.getWorldPosition(wp);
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
  uText: { value: new THREE.Vector2(-2, -1) }
};
function maskiere(m) {
  Object.assign(m.uniforms, maske);
  m.fragmentShader = m.fragmentShader.replace(
    'void main(){',
    `uniform vec4 uL[2]; uniform vec2 uZ[2]; uniform vec2 uText; uniform float uAlles; float glas(){ float k=uAlles; for(int i=0;i<2;i++){ vec2 d=gl_FragCoord.xy-uZ[i]; vec2 q=vec2(dot(uL[i].xy,d),dot(uL[i].zw,d)); float r=pow(pow(abs(q.x),3.2)+pow(abs(q.y),3.2),1./3.2); k=max(k,1.-smoothstep(.97,1.0,r)); } return k*smoothstep(uText.x,uText.y,gl_FragCoord.x); } void main(){ float mk=glas(); if(mk<.004) discard; `
  ).replace(
    '#include <tonemapping_fragment>',
    'gl_FragColor.a*=mk;\n#include <tonemapping_fragment>'
  );
  return m;
}
const flaeche = (g, f, frag, u = {}) => {
  const o = new THREE.Mesh(g, maskiere(new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uF: { value: f }, uK: { value: 1 }, uZeit: uni.uZeit, uHell: uni.uHell, ...u },
    vertexShader: 'varying vec3 p,n,v; void main(){ p=position; n=normalMatrix*normal; vec4 q=modelViewMatrix*vec4(position,1.); v=-q.xyz; gl_Position=projectionMatrix*q; }',
    fragmentShader: `varying vec3 p,n,v; uniform vec3 uF; uniform float uK,uZeit,uHell; void main(){ ${frag} gl_FragColor=vec4(uF*mix(1.25,.95,uHell),clamp(a*uK,0.,1.));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }`
  })));
  o.renderOrder = 5;
  return o;
};

export const mr = {
  schmal: 1.1,
  kamera: [
    { c: [1.24, -0.98, 0.66], t: [0.10, -0.02, 0.21], f: 27, b: 0.0, fo: 0.5 },
    { c: [1.34, -0.82, 0.62], t: [0.10, -0.02, 0.21], f: 27, b: 0.0, fo: 0.5 }
  ],
  ring: 3,
  ruhe: 0.28,
  async bau(A, k) {
    const P = new Auftritt(A, 3), F = A.F, B = new Ablauf(A), G = new THREE.Group(), O = new THREE.Group();
    A.B.S.add(G);
    A.B.dinge.add(O);
    const m = await P.lade('ml2', { in: O });
    P.bau.uForm.value.set(0, 0.014); /* stehender Schnitt durch die Bügel: gerade, dünne Kante */
    for (const n of ['rechner', 'rechner_ring']) m.teile[n].visible = false;
    let regler = +k.el.querySelector('[data-regler]').value / 100; /* die Brille ist entweder davor oder am Auge: dazwischen läuft das Aufsetzen als Bewegung ab, nie als Standbild */
    const weg = (r) => (r < 0.74 ? r / 0.74 * 0.67 : misch(0.96, 1, (r - 0.74) / 0.26));
    let zeigt = weg(regler); /* Einblendung leuchtet hinter dem getönten Glas auch bei hellem Licht; erst am Auge gelten die dunklen Töne */
    const ak = new THREE.Color(),
      ok = new THREE.Color(),
      warn = new THREE.Color(),
      TOENE = [[ak, 'akzent'], [ok, 'vis'], [warn, 'safe']],
      F1 = (n, o) => {
        const f = new Faden(n, o);
        maskiere(f.material);
        G.add(f);
        return f;
      };
    // Ebenen: Arbeitsfläche, Reichweite, Greiferlinie, Statusring, Gelenkgrenzen, Abstand
    const arbeit = flaeche(
      new THREE.RingGeometry(0.15, 0.415, 96, 1, -2.7, 5.4),
      ak,
      'float r=length(p.xy),w=atan(p.y,p.x); vec2 g=abs(fract(p.xy/.05+.5)-.5)*.05; vec2 fw=fwidth(p.xy); vec2 l=1.-smoothstep(vec2(.0),fw*1.4,g); float a=.05+max(l.x,l.y)*.20+smoothstep(.006,.0,abs(r-.415))*.0;'
    );
    arbeit.position.z = 0.0015;
    G.add(arbeit);
    const kuppel = flaeche(
      new THREE.SphereGeometry(0.44, 72, 36, 0, Math.PI * 2, 0, Math.PI * 0.62),
      ak,
      'float f=pow(1.-abs(dot(normalize(n),normalize(v))),3.); float lo=atan(p.z,p.x)*12./3.14159,la=p.y/.44; float a=f*.42; vec2 q=vec2(lo,asin(clamp(la,-1.,1.))*12./3.14159); vec2 g=abs(fract(q+.5)-.5),fw=fwidth(q); vec2 l=1.-smoothstep(vec2(0.),fw*1.3,g); a+=max(l.x*step(fw.x,.3),l.y)*.16;'
    );
    kuppel.rotation.x = Math.PI / 2;
    kuppel.position.z = 0.2433;
    G.add(kuppel);
    const rand = [F1(120, { farbe: ak, breite: 2.2 }), F1(80, { farbe: ak, breite: 2.2 })];
    rand[0].setze(kreis(0.415, 0.0018, 120, -2.7, 2.7));
    rand[1].setze(kreis(0.15, 0.0018, 80, -2.7, 2.7));
    const lot = F1(2, { farbe: ak, breite: 2.6, strich: 0.01 }),
      fuss = F1(48, { farbe: ak, breite: 2.2 }),
      ab = F1(2, { farbe: warn, breite: 2.2 }),
      stat = F1(96, { farbe: ok, breite: 5 }),
      stat2 = F1(96, { farbe: ok, breite: 1.4 }),
      grenz = [1, 2, 4].map(
        (g) => ({ g, a: F1(48, { farbe: ak, breite: 1.4 }), b: F1(2, { farbe: ak, breite: 3.4 }) })
      );
    stat2.setze(kreis(0.118, 0.002, 96));
    const schau = new V(),
      ort = new V(),
      re = new V(),
      ob = new V(),
      nv = new V(),
      p2 = new V(),
      q1 = new V(),
      s1 = new V(),
      s2 = new V(),
      s3 = new V(),
      s4 = new V(),
      o = new V(),
      x = new V(),
      y = new V(),
      zz = new V();
    let mm1 = 0, mm2 = 0, tz = 0;
    const im = (w) => {
      const p = A.griffe.px(w), d = A.dpr || 1, X = p.x * d, Y = (A.regie.Hv - p.y) * d;
      let r = maske.uAlles.value;
      for (let i = 0; i < 2; i++) {
        const dx = X - maske.uZ.value[i].x,
          dy = Y - maske.uZ.value[i].y,
          l = maske.uL.value[i],
          a = Math.abs(l.x * dx + l.y * dy),
          b = Math.abs(l.z * dx + l.w * dy);
        if (Math.pow(a, 3.2) + Math.pow(b, 3.2) < 1) r = 1;
      }
      return r * stufe(k.e, 0.9, 1) * stufe(zeigt, 0.02, 0.2);
    };
    const L = [
      ['Greiferlinie', 'Gripper line', s1, 'l'],
      ['Abstand', 'Distance', s2, 'r'],
      ['Reichweite', 'Reach', s3, 'l'],
      ['Bereit', 'Ready', s4, 'l']
    ].map(
      ([d, e, p, seite]) => A.schilder.neu({
        kap: k,
        text: [`<span>${d}</span> <b class="zahl"></b>`, `<span>${e}</span> <b class="zahl"></b>`],
        ort: () => p,
        seite,
        still: true,
        da: () => im(p) * (p === s2 && !ab.visible ? 0 : 1)
      })
    );
    const linse = (i) => {
      const c = i ? 1 : -1;
      o.set(c * 0.0325, -0.002, -0.004);
      m.localToWorld(o);
      x.set(c * 0.0325 + 0.0262, -0.002, -0.004);
      m.localToWorld(x);
      y.set(c * 0.0325, -0.002, 0.0165);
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
        const auf = stufe(e, 0.15, 1),
          n = stufe(zeigt, 0.55, 1),
          ab1 = misch(misch(0.62, 0.36, stufe(zeigt, 0, 0.6)), 0.085, n),
          tief = misch(misch(-0.10, -0.002, stufe(zeigt, 0.02, 0.45)), -0.004, n) - (1 - auf) * 0.12;
        p2.copy(ort).addScaledVector(nv, ab1).addScaledVector(
          ob,
          tief + (RUHIG ? 0 : Math.sin(t * 0.8) * 0.0012)
        ).addScaledVector(
          re,
          (1 - stufe(zeigt, 0, 0.4)) * 0.05 + n * 0.0325
        );
        O.position.copy(p2);
        m.teile.wellenleiter.material.emissiveIntensity = misch(1.1, 0.12, n);
        O.rotation.set(0, 0, Math.atan2(nv.y, nv.x) + Math.PI / 2);
        O.rotateX(
          -Math.asin(klemm(nv.z, -1, 1)) + (1 - stufe(zeigt, 0, 0.4)) * 0.22
        ); /* Schnittebene fest an der Brille: Bügel enden immer an derselben Stelle, der Rahmen bleibt ganz */
        const ax = P.bau.uAchse.value.set(0, 1, 0).applyQuaternion(O.quaternion), dp = ax.dot(p2);
        P.bau.uForm.value.y = misch(0.014, 0.003, stufe(zeigt, 0.58, 0.84));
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
        const voll = stufe(zeigt, 0.78, 0.95);
        maske.uAlles.value = voll;
        for (const [c, n] of TOENE) c.copy(PAL.dunkel[n]).lerp(PAL.hell[n], A.hell * voll);
        const kk = stufe(e, 0.6, 1) * stufe(zeigt, 0.02, 0.2);
        for (const f of [arbeit.material, kuppel.material]) f.uniforms.uK.value = kk;
        const S = A.arm.spitze, b = F.teil ? F.teil.h : 0, h = Math.max(0, S.z - b);
        lot.setze([new V(S.x, S.y, S.z - b), new V(S.x, S.y, 0.002)]);
        fuss.setze(kreis(0.018, 0.002, 48, 0, Math.PI * 2, o.set(S.x, S.y, 0)));
        let nah = null, d = 9;
        for (const q of Object.values(A.teile)) if (q !== F.teil && q.da > 0.9) {
          const l = Math.hypot(S.x - q.p.x, S.y - q.p.y);
          if (l < d) {
            d = l;
            nah = q;
          }
        }
        if (nah) {
          q1.set(nah.p.x, nah.p.y, nah.p.z + nah.h);
          ab.setze([S.clone(), q1.clone()]);
          mm2 = S.distanceTo(q1);
          s2.copy(S).lerp(q1, 0.5);
        }
        ab.visible = !!nah && mm2 > 0.02;
        const pul = 0.5 + 0.5 * Math.sin(t * 2.2);
        stat.setze(kreis(0.112, 0.002, 96, t * 0.5, t * 0.5 + (F.v > 0.01 ? 2.2 : 6.283)));
        stat.U.uK.value = kk * (0.7 + 0.3 * pul);
        for (const f of [lot, fuss, ab, stat2, ...rand]) f.U.uK.value = kk;
        for (const { g, a, b: c } of grenz) {
          const E = A.arm.M[g].elements, w = A.arm.q[g], cs = Math.cos(-w), sn = Math.sin(-w), r = 0.074;
          o.set(E[12], E[13], E[14]);
          zz.set(E[8], E[9], E[10]);
          x.set(E[0] * cs + E[4] * sn, E[1] * cs + E[5] * sn, E[2] * cs + E[6] * sn);
          y.crossVectors(zz, x);
          const Q = [];
          for (let j = 0; j < 48; j++) {
            const v = misch(-2.1, 2.1, j / 47);
            Q.push(new V().copy(o).addScaledVector(x, Math.cos(v) * r).addScaledVector(y, Math.sin(v) * r));
          }
          a.setze(Q);
          const pt = (rr) => new V().copy(o).addScaledVector(x, Math.cos(w) * rr).addScaledVector(y, Math.sin(w) * rr);
          c.setze([pt(r * 0.86), pt(r * 1.14)]);
          a.U.uK.value = kk * 0.7;
          c.U.uK.value = kk;
        }
        s1.set(S.x, S.y, Math.max(0.02, (S.z - b) * 0.5));
        s3.set(0, -0.415, 0.003).applyAxisAngle(new V(0, 0, 1), R.pose.w + 1.0);
        s4.set(Math.cos(R.pose.w + 1.2) * 0.115, Math.sin(R.pose.w + 1.2) * 0.115, 0.004);
        tz -= dt;
        if (tz < 0) {
          tz = 0.1;
          mm1 = h;
          const z = (i, w) => {
            const el = L[i].el.querySelector('b');
            if (el && el.textContent !== w) el.textContent = w;
          };
          z(0, Math.round(mm1 * 1000) + '\u202fmm');
          z(1, Math.round(mm2 * 1000) + '\u202fmm');
          z(2, '440\u202fmm');
          const z4 = L[3].el.querySelector('span span');
          if (z4) {
            const w = F.v > 0.01 ? Tx('Fährt', 'Moving') : Tx('Bereit', 'Ready');
            if (z4.textContent !== w) z4.textContent = w;
          }
        }
        void u;
      }
    };
  },
};

export const geste = {
  schmal: 1.22,
  rand: 0.05,
  kamera: [
    { c: [1.30, -0.42, 0.42], t: [0.755, -0.525, 0.15], f: 28, b: 0.012, fo: 0.58 },
    { c: [1.70, -0.32, 0.60], t: [0.44, -0.33, 0.18], f: 34, b: 0.003, fo: 1.0 }
  ],
  ring: 4,
  ohneDreh: true,
  async bau(A, k) {
    const P = new Auftritt(A, 4),
      F = A.F,
      B = new Ablauf(A, { orte: NAH }),
      O = await ladePosen(A.basis),
      [m, H] = await Promise.all([P.lade('leap', { mass: 1.35, ort: [0, 0, 0.004], dreh: [0, 0, 55 * rad] }), hand(A)]);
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
    let halt = false, zu = 0, tast = null;
    const wA = O.offen.w, wB = O.kneifen.w, w = new Float32Array(21), frei = new V();
    const feld = sichtfeld(0.235, 0.022, 0.27);
    feld.position.z = 0.155;
    feld.rotation.z = 55 * rad;
    P.innen.add(feld);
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
      da: () => stufe(zu, 0.6, 1)
    });
    void s;
    void m;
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
        feld.material.uniforms.uK.value = da;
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
        H.gelenkeNeu();
        H.spitze.z.getWorldPosition(wp);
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
