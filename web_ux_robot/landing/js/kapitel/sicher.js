// Sicherheit und Wahrnehmung: sieben Prüfungen mit E-STOP, danach der Weg vom Kamerabild zum Griff
import * as THREE from 'three';
import { RUHE } from '../auftritt.js';
import { farbe, uni, MASS } from '../buehne.js';
import { Faden, kreis } from '../faden.js';
import { ladeModell } from '../modell.js';
import { machStoff } from '../stoffe.js';
import { bauU, walze } from '../teile.js';
import { RUHIG, klemm, anteil, misch, nach, rad, sanft, stufe } from '../hilfe.js';
import { V, hand, schein, schritte, NAMEN } from './helfer.js';
import { geist, anStrecke } from './grund.js';

export const mitAo = (g) => {
  g.setAttribute('ao', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(1), 1));
  return g;
};
export const netz = (geo, stoff, bau, o = {}) => {
  const m = new THREE.Mesh(mitAo(geo), machStoff(stoff, { ...o, bau }));
  m.castShadow = m.receiveShadow = true;
  return m;
};
const bogenlinie = (x, y, r, a, b, n = 22) => Array.from({ length: n + 1 }, (_, i) => {
  const w = (a + (b - a) * i / n) * rad;
  return [x + Math.cos(w) * r, y + Math.sin(w) * r];
}), eck = (n, r, w0 = 0) => Array.from({ length: n + 1 }, (_, i) => {
  const w = (w0 + i * 360 / n) * rad;
  return [Math.cos(w) * r, Math.sin(w) * r];
});
/** Zeichen aus Leuchtlinien (Raster ±10), zeichnet sich mit k 0…1 selbst */
export class Zeichen {
  constructor(linien, o = {}) {
    const m = (o.mass || 0.05) / 20;
    this.g = new THREE.Group();
    this.L = linien.map((l) => {
      const f = new Faden(l.length, { farbe: o.farbe || farbe('akzent'), breite: o.breite || 2.6 });
      f.setze(l.map(([x, y]) => new V(x * m, 0, y * m)));
      this.g.add(f);
      return f;
    });
    this.k = -1;
  }
  bild(k, hell, kam) {
    this.g.visible = k > 0.01;
    if (!this.g.visible) return;
    for (const f of this.L) {
      f.U.uBis.value = f.laenge * k + 1e-4;
      f.U.uK.value = hell;
    }
    const p = this.g.position;
    this.g.rotation.z = Math.atan2(kam.y - p.y, kam.x - p.x) + Math.PI / 2;
  }
}
const S7 = [
  [
    [[-6, -8], [6, -8], [6, 1], [-6, 1], [-6, -8]],
    [[-3.8, 1], ...bogenlinie(0, 4, 3.8, 180, 0), [3.8, 1]],
    [[0, -2.2], [0, -5]]
  ],
  [bogenlinie(0, -4, 9, 180, 0), [[0, -4], [5, 2.4]], [[-9, -4], [-6.4, -4]], [[6.4, -4], [9, -4]], [[0, 5], [0, 2.6]]],
  [[[-9, -8], [2, -8], [2, 3], [-9, 3], [-9, -8]], [[-2, -3], [9, -3], [9, 8], [-2, 8], [-2, -3]]],
  [Array.from({ length: 28 }, (_, i) => {
    const x = -9 + i * 17 / 27;
    return [x, 6.5 * Math.tanh((x + 0.5) * 0.42)];
  }), [[4.4, 9], [8.6, 6.5], [4.4, 4]], bogenlinie(-9, -6.5, 1.6, 0, 360, 14)],
  [eck(6, 9, 90), [[0, 0], [0, -9]], [[0, 0], [7.8, 4.5]], [[0, 0], [-7.8, 4.5]]],
  [bogenlinie(0, 0, 9, 0, 360, 44), [[-4.2, 0], [-1.1, -3.4], [4.8, 3.6]]],
  [eck(8, 9.4, 22.5), bogenlinie(0, 0, 4, 0, 360, 30)],
];
const W7 = Math.PI * 2 / 7,
  R7 = (MASS.prA + MASS.prB) / 2,
  RF = MASS.prB + 0.008,
  T0 = Math.floor(((RUHE + Math.PI * 2) % (Math.PI * 2)) / W7) * W7,
  MITTE = (n) => T0 + (n + 0.5) * W7;
const pol = (r, w, z = 0.007) => new V(Math.cos(w) * r, Math.sin(w) * r, z);
/** Weg eines Befehls: Gerät → Fuge → durch alle Tore → Arm; liefert Punkte, Längen und die Stelle jedes Tores */
function befehlsweg(platz, ringW) {
  let a = platz * Math.PI * 2 / MASS.plaetze + ringW;
  const t0 = T0 + 0.012;
  while (a - t0 > Math.PI) a -= Math.PI * 2;
  while (a - t0 < -Math.PI) a += Math.PI * 2;
  const P = [];
  for (let i = 0; i <= 5; i++) P.push(pol(misch(0.825, RF, i / 5), a));
  const n = Math.max(2, Math.ceil(Math.abs(a - t0) / 0.05));
  for (let i = 1; i <= n; i++) P.push(pol(RF, misch(a, t0, i / n)));
  for (let i = 1; i <= 170; i++) {
    const k = i / 170;
    P.push(pol(misch(RF, R7, stufe(k, 0, 0.03)), t0 + k * (7 * W7 - 0.06)));
  }
  const e = t0 + 7 * W7 - 0.06;
  for (let i = 1; i <= 24; i++) P.push(pol(misch(R7, 0.085, i / 24), e));
  const L = [0];
  for (let i = 1; i < P.length; i++) L.push(L[i - 1] + P[i].distanceTo(P[i - 1]));
  const tor = Array.from({ length: 7 }, (_, j) => {
    const w = MITTE(j) - t0;
    return L[5 + n + Math.round(w / (7 * W7 - 0.06) * 170)];
  });
  return { P, L, tor, ganz: L[L.length - 1] };
}
const bei = (B, s, aus) => {
  const L = B.L;
  let i = 1;
  while (i < L.length - 1 && L[i] < s) i++;
  return aus.lerpVectors(B.P[i - 1], B.P[i], klemm((s - L[i - 1]) / Math.max(1e-6, L[i] - L[i - 1])));
};

const NOT = new V(Math.cos(RUHE) * 0.912, Math.sin(RUHE) * 0.912, 0),
  ZIELE = [[0.30, -0.14, 0.17, 0.2], [0.23, 0.20, 0.21, 0.9], [0.33, 0.06, 0.15, 0.3], [0.19, -0.23, 0.25, -0.5]].map(
    ([x, y, z, w]) => ({ p: new V(x, y, z), w })
  );
/** [Platz des Geräts, Tor, an dem der Befehl hängen bleibt] */
const BEFEHLE = [[0, -1], [1, 2], [10, -1], [8, -1], [2, 0], [9, -1]];
export const kette = {
  kamera: [
    { c: [1.10, -1.42, 1.26], t: [-0.02, 0, 0.05], f: 40, b: 0.001, v: [0, -0.09] }, // E-STOP und vordere Geräte bleiben über der Überschrift
    { c: [1.42, -1.10, 1.06], t: [0.02, -0.03, 0.06], f: 39, b: 0.001, v: [0, -0.09] },
    { c: [1.52, -1.06, 0.56], t: [0.36, -0.24, 0.185], f: 35, b: 0.003, fo: 0.86 }
  ],
  ring: 10.5,
  haeltStopp: true,
  async bau(A, k) {
    const F = A.F, S = A.B.S, ak = farbe('akzent'), rot = farbe('rot'), g = new THREE.Group(), O = new THREE.Group();
    A.B.dinge.add(O);
    S.add(g);
    const li = [...k.el.querySelectorAll('.kette li')], bE = k.el.querySelector('[data-tu=entriegeln]');
    // E-STOP-Taster
    const bau = bauU(-0.005, 0.13, ak),
      [N, H, G] = await Promise.all([ladeModell(A.basis + 'geraete/notaus', { bau }), hand(A), geist(A, rot)]);
    N.scale.setScalar(1.3);
    N.position.copy(NOT);
    N.rotation.z = -58 * rad;
    O.add(N);
    O.add(G);
    G.visible = false;
    S.add(H);
    H.pose('flach');
    H.rotation.set(-10 * rad, -8 * rad, 84 * rad, 'ZYX');
    H.scale.setScalar(1.12);
    const pilz = N.teile.pilz, pfeile = N.teile.pfeile, oben = NOT.clone().setZ(0.078 * 1.3);
    // sieben Tore
    const tore = Array.from({ length: 7 }, (_, n) => {
      const geo = new THREE.CylinderGeometry(R7, R7, 0.085, 44, 1, true, T0 + n * W7 + 0.022 + Math.PI / 2, W7 - 0.044);
      geo.rotateX(Math.PI / 2);
      geo.translate(0, 0, 0.0435);
      const U = { uAn: { value: 0 }, uRot: { value: 0 }, uR: { value: rot } };
      const m = schein(
        geo,
        `float h=u.y,r=smoothstep(.012,.003,min(u.x,1.-u.x)),un=exp(-h*16.),ob=smoothstep(.035,.0,1.-h),q=smoothstep(.10,.0,abs(fract(h*1.-uZeit*.55)-.5)-.0); float sp=smoothstep(.46,.5,abs(fract(u.x*36.)-.5)); c=mix(uF,uR,uRot); a=(.045+.16*pow(1.-h,2.2)+.55*un+.34*r*(1.-.5*h)+.30*ob+uAn*(.22+.38*pow(1.-h,1.4)+.40*ob+.16*q)+.05*sp*(1.-h))*(.75+.6*uAn);`,
        { u: U, kopf: 'uniform float uAn,uRot; uniform vec3 uR;', ordnung: 3 }
      );
      g.add(m);
      const z = new Zeichen(S7[n], { mass: 0.066 });
      z.g.position.copy(pol(R7, MITTE(n), 0.135));
      g.add(z.g);
      const s = A.schilder.neu({
        kap: k,
        text: [String(n + 1)],
        art: 'zahl',
        still: true,
        seite: 'o',
        ort: () => pol(R7 + 0.002, MITTE(n), 0.036 * tore[n].auf),
        da: () => tore[n].auf * (1 - (n === 6 ? 0 : 0.85) * stufe(k.u, 0.6, 0.8))
      });
      return { m, U, z, s, k: 0, rot: 0, auf: 0, soll: 0, lief: false };
    });
    const linie = new Faden(260, { farbe: ak, breite: 4.2, schweif: 0.20, grundk: 0.0 }),
      spur = new Faden(260, { farbe: ak, breite: 1.4, grundk: 0.30 }),
      kugel = new THREE.Mesh(
        new THREE.SphereGeometry(0.0095, 24, 16),
        new THREE.MeshBasicMaterial({ transparent: true })
      ),
      stoss = new Faden(64, { farbe: rot, breite: 3 }),
      kf = new THREE.Color();
    g.add(linie, spur, kugel, stoss);
    const drahtP = [];
    for (let i = 0; i <= 26; i++) {
      const x = i / 26;
      drahtP.push(
        pol(misch(0.86, RF - 0.03, stufe(x, 0, 0.35)), misch(RUHE, MITTE(6) - Math.PI * 2, stufe(x, 0.15, 1)), 0.005)
      );
    }
    const draht = new Faden(27, { farbe: rot, breite: 2.2, schweif: 0.1, grundk: 0.7 });
    draht.setze(drahtP);
    g.add(draht);
    let i = -1,
      L = null,
      pause = 0.5,
      ziel = 0,
      gsoll = 0,
      gk = 0,
      druck = 0,
      dSoll = 0,
      hk = 0,
      dreh = 0,
      drehSoll = 0,
      st = 1.4,
      nutzer = false,
      an = 0,
      halten = 0;
    bE.setAttribute('aria-disabled', 'true');
    const h = new V(), h2 = new V();
    let gq = null;
    const meld = A.schilder.neu({
      kap: k,
      text: ['Kollision erkannt:<br> Befehl verworfen', 'Collision detected:<br> command discarded'],
      still: true,
      rang: 1,
      seite: 'o',
      ort: () => pol(R7, MITTE(2), 0.18),
      da: () => (L?.bis === 2 ? L.tot : 0)
    }),
      meld2 = A.schilder.neu({
        kap: k,
        text: ['Ein anderes Gerät steuert:<br> abgelehnt', 'Another device is in control:<br> rejected'],
        still: true,
        rang: 1,
        seite: 'o',
        ort: () => pol(R7, MITTE(0), 0.18),
        da: () => (L?.bis === 0 ? L.tot : 0)
      }),
      ok = A.schilder.neu({
        kap: k,
        text: ['Alle Prüfungen bestanden', 'All checks passed'],
        still: true,
        rang: 1,
        seite: 'r',
        ort: () => h2.copy(A.arm.spitze).setX(A.arm.spitze.x + 0.02),
        da: () => (F.stopp ? 0 : an)
      });
    void meld;
    void meld2;
    void ok;
    const stoppe = () => {
      if (F.stopp) return;
      dSoll = 1;
    }, loese = () => {
      if (!F.stopp) return;
      drehSoll = 1;
    }, neu = () => {
      i = (i + 1) % BEFEHLE.length;
      const [pl, bis] = BEFEHLE[i], B = befehlsweg(pl, A.ringW);
      linie.setze(B.P);
      spur.setze(B.P);
      L = { B, s: 0, bis, tot: 0, t: 0, pl, fertig: false };
      tore.forEach((t) => {
        t.soll = 0;
        t.rs = 0;
        t.war = false;
      });
      linie.U.uF.value = ak;
    };
    A.griffe.neu({
      kap: k,
      name: ['E-STOP drücken oder entriegeln', 'Press or release the E-STOP'],
      art: 'leer',
      mass: 96,
      ort: () => h.copy(oben),
      klick: () => {
        nutzer = true;
        F.stopp ? loese() : stoppe();
      },
      an: () => bau.uBau.value > 0.9
    });
    const zeige = () => {
      li.forEach((l, n) => {
        const t = tore[n];
        l.classList.toggle('an', t.k > 0.55 && !t.rs);
        l.classList.toggle('war', !!t.war && !t.rs);
        l.classList.toggle('rot', !!t.rs || F.stopp && n === 6);
      });
    };
    return {
      gruppe: g,
      fuehrt: true,
      teile: { rot: [0.30, 0.035, 0.5], gruen: [0.10, 0.31, 0] },
      an: () => {
        L = null;
        pause = 0.4;
        i = -1;
        ziel = 0;
        st = 1.4;
        nutzer = false;
        dSoll = druck = 0;
      },
      aus: () => {
        A.fluss.fest.fill(0);
        dSoll = 0;
        if (F.stopp) A.stopp(false);
        bE.setAttribute('aria-disabled', 'true');
        li.forEach((l) => l.classList.remove('an', 'war', 'rot'));
      },
      tu: {
        estop: () => {
          nutzer = true;
          stoppe();
        },
        entriegeln: () => {
          nutzer = true;
          loese();
        }
      },
      bild({ u, e, aktiv, dt, t }) {
        const da = stufe(e, 0.25, 0.9);
        bau.uBau.value = stufe(e, 0.1, 0.8);
        g.visible = O.visible = e > 0.002;
        if (!g.visible) {
          H.zeige(0);
          for (const f of A.B.plaetze) f.userData.hell = 0;
          return;
        }
        const kam = A.regie.auge || h;
        // Ablauf der Befehle
        if (aktiv && !F.stopp) {
          if (!L) {
            pause -= dt;
            if (pause <= 0) neu();
          }
        }
        if (L) {
          L.t += dt;
          const B = L.B, halt = L.bis >= 0 ? B.tor[L.bis] - 0.05 : B.ganz;
          if (!F.stopp && !L.fertig) {
            L.s = Math.min(halt, L.s + dt * misch(0.9, 1.55, stufe(L.s, 0.1, 0.5)));
            for (let n = 0; n < 7; n++) if (L.s >= B.tor[n] - 0.12 && !(L.bis >= 0 && n > L.bis)) {
              tore[n].soll = L.s < B.tor[n] + 0.36 || (L.bis === n) ? 1 : 0;
              if (L.s > B.tor[n] + 0.1) tore[n].war = true;
            }
            if (L.s >= halt) {
              L.fertig = true;
              L.ende = 0;
              if (L.bis >= 0) {
                tore[L.bis].rs = 1;
                linie.U.uF.value = rot;
                if (L.bis === 2) gsoll = 1;
              } else {
                const z = ZIELE[ziel++ % ZIELE.length];
                an = 1;
                F.fahre([{ p: z.p, w: z.w, tempo: 0.27 }]);
              }
            }
          }
          if (L.fertig) {
            L.ende += dt;
            if (L.bis >= 0) L.tot = stufe(L.ende, 0, 0.2) * (1 - stufe(L.ende, 2.0, 2.4));
            if (L.ende > (L.bis >= 0 ? 2.5 : 1.5) && (L.bis >= 0 || !F.plan)) {
              L = null;
              pause = 0.35;
              gsoll = 0;
              tore.forEach((x) => {
                x.soll = x.rs = 0;
                x.war = false;
              });
            }
          }
        }
        an = nach(an, 0, 0.9, dt);
        if (F.stopp && L) {
          L = null;
          pause = 1;
          gsoll = 0;
          tore.forEach((x) => {
            x.soll = x.rs = 0;
            x.war = false;
          });
        }
        const zug = L && !L.fertig ? 1 : 0, aus = L?.fertig ? 1 - stufe(L.ende, 0, 0.5) : zug;
        linie.visible = spur.visible = !!L;
        if (L) {
          linie.U.uKopf.value = L.s;
          linie.U.uBis.value = L.s + 0.02;
          linie.U.uK.value = da * aus;
          spur.U.uBis.value = L.s;
          spur.U.uK.value = da * (L.fertig ? 1 - stufe(L.ende, 0.6, 1.4) : 1);
          bei(L.B, L.s, kugel.position).setZ(0.014);
          kf.copy(L.fertig && L.bis >= 0 ? rot : ak).multiplyScalar(misch(2.2, 1, A.hell));
          kugel.material.color.copy(kf);
          kugel.scale.setScalar(L.fertig ? Math.max(0.01, 1 - stufe(L.ende, 0, 0.35)) : 1);
        }
        kugel.visible = !!L && da > 0.2;
        const q = L?.fertig && L.bis >= 0 ? klemm(L.ende / 0.6) : 1;
        stoss.visible = q < 1;
        if (stoss.visible) {
          stoss.setze(kreis(0.012 + 0.11 * Math.sqrt(q), 0.012, 64, 0, Math.PI * 2, kugel.position.clone().setZ(0)));
          stoss.U.uK.value = (1 - q) * da;
        }
        const nah = stufe(u, 0.52, 0.72);
        // Tore
        for (let n = 0; n < 7; n++) {
          const x = tore[n];
          x.auf = sanft(anteil(e, 0.30 + n * 0.055, 0.62 + n * 0.055));
          x.k = nach(x.k, x.soll || (F.stopp && n === 6 ? 1 : 0), x.soll ? 20 : 3.2, dt);
          x.rot = nach(x.rot, x.rs ? 1 : 0, 14, dt);
          x.m.visible = x.auf > 0.01;
          x.m.scale.z = Math.max(0.001, x.auf);
          x.U.uAn.value = Math.max(x.k, x.war ? 0.22 : 0);
          x.U.uRot.value = x.rot;
          x.m.material.uniforms.uK.value = da * (1 - 0.45 * nah);
          x.z.g.position.z = 0.10 + 0.035 * x.auf;
          x.z.bild(x.auf, da * (0.62 + 0.75 * x.k) * (1 - (n === 6 ? 0 : 0.6) * nah), kam);
          for (const f of x.z.L) f.U.uF.value = x.rot > 0.5 ? rot : ak;
          x.s.el.classList.toggle('fertig', x.war || x.k > 0.5);
          A.fluss.fest[n] = aktiv ? Math.max(x.k * 0.8, x.war ? 0.35 : 0) : 0;
        }
        if (aktiv) zeige();
        // Gerät, von dem der Befehl kommt
        A.B.plaetze.forEach((p, n) => {
          const l = p.userData, s = L && L.pl === n && !L.fertig ? 1 : 0;
          l.hell = nach(l.hell || 0, s, 8, dt);
          l.l.material.uniforms.uK.value = 0.12 + l.hell * 1.1 * da;
        });
        // geplante Pose im Hindernis
        gk = nach(gk, gsoll * da, 10, dt);
        G.visible = gk > 0.02;
        if (G.visible) {
          G.stoff.uniforms.uK.value = gk * 1.15;
          G.stelle(gq = A.ik(h.set(0.30, 0.035, 0.021), gq || F.q, 0.5));
        }
        // E-STOP: Hand, Pilz, Rückstellung
        if (aktiv && !nutzer && nah > 0.9) {
          st -= dt;
          if (st < 0) {
            if (F.stopp) {
              loese();
              st = 4.2;
            } else {
              stoppe();
              st = 3.4;
            }
          }
        } else if (aktiv && nutzer && A.selbst(9)) {
          nutzer = false;
          st = 0.2;
          if (!F.stopp) st = 3;
        }
        druck = nach(druck, dSoll, dSoll ? 26 : 9, dt);
        if (dSoll && druck > 0.86 && !F.stopp && aktiv) {
          A.stopp(true);
          dreh = drehSoll = 0;
          bE.setAttribute('aria-disabled', 'false');
        }
        if (dSoll && F.stopp && (halten += dt) > 0.9) {
          dSoll = 0;
          halten = 0;
        }
        if (drehSoll) {
          dreh = Math.min(1, dreh + dt / 0.55);
          if (dreh >= 1) {
            A.stopp(false);
            drehSoll = 0;
            bE.setAttribute('aria-disabled', 'true');
          }
        } else if (!F.stopp) dreh = nach(dreh, 0, 6, dt);
        const tief = F.stopp ? 1 : druck;
        pilz.position.z = pilz.userData.ort.z - 6.2e-3 * tief;
        pfeile.position.z = pfeile.userData.ort.z - 6.2e-3 * tief;
        pilz.rotation.z = pfeile.rotation.z = -dreh * 52 * rad;
        draht.U.uK.value = da * (0.35 + 0.75 * A.alarm);
        draht.U.uKopf.value = F.stopp ? (t * 1.1 % 1.6) * draht.laenge : -1;
        hk = nach(hk, nah * (F.stopp && !dSoll && !drehSoll ? 0.0 : 1) * da, 6, dt);
        H.zeige(hk);
        if (hk > 0.01) {
          h.set(0.0, 0.068, 0.006).multiplyScalar(1.12).applyEuler(H.rotation);
          H.position.copy(oben).sub(h);
          H.position.z += 0.004 + 0.075 * (1 - druck) - 0.0062 * 1.3 * druck + (RUHIG
            ? 0
            : Math.sin(t * 1.3) * 0.004 * (1 - druck));
          H.updateWorldMatrix(true, true);
        }
      }
    };
  },
};

// ── Vom Kamerabild zum Griff ──
const ZED = { p: new V(0.473, 0, 0.368), neig: 57.5 * rad, bh: Math.tan(45 * rad), bv: Math.tan(30 * rad) };
/** Punktwolke aus einer echten Tiefenmessung der Szene: kleines Bild aus Sicht der ZED Mini, daraus Punkte im Raum */
class Wolke {
  constructor(A, nx = 232, ny = 134) {
    this.A = A;
    const K = this.K = new THREE.PerspectiveCamera(60, ZED.bh / ZED.bv, 0.08, 1.5);
    K.up.set(0, 0, 1);
    K.position.copy(ZED.p);
    K.lookAt(ZED.p.x - Math.cos(ZED.neig), 0, ZED.p.z - Math.sin(ZED.neig));
    K.updateMatrixWorld();
    this.rt = new THREE.WebGLRenderTarget(nx, ny, { type: THREE.HalfFloatType });
    this.rt.depthTexture = new THREE.DepthTexture(nx, ny, THREE.UnsignedIntType);
    const n = nx * ny, p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      p[i * 3] = (i % nx + 0.5) / nx;
      p[i * 3 + 1] = (Math.floor(i / nx) + 0.5) / ny;
      p[i * 3 + 2] = Math.random();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.U = {
      tF: { value: this.rt.texture },
      tT: { value: this.rt.depthTexture },
      uInv: { value: new THREE.Matrix4().multiplyMatrices(K.matrixWorld, K.projectionMatrixInverse) },
      uFront: { value: 0 },
      uK: { value: 1 },
      uPx: { value: 1 },
      uObj: { value: 0 },
      uF: { value: farbe('akzent') },
      uZeit: uni.uZeit,
      uHell: uni.uHell
    };
    this.m = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: this.U,
      vertexShader: `uniform sampler2D tF,tT; uniform mat4 uInv; uniform float uFront,uPx,uObj,uZeit,uHell; uniform vec3 uF; varying vec4 vC; void main(){ float z=textureLod(tT,position.xy,0.).r; vec4 w=uInv*vec4(position.xy*2.-1.,z*2.-1.,1.); w/=w.w; float r=length(w.xy),q=1.-position.y,d=uFront-q; float an=step(z,.9999)*step(r,.585)*step(0.,d); float ob=smoothstep(.004,.010,w.z); float ra=fract(position.z*57.3+floor(uZeit*9.+position.z*3.)*.618); w.xyz+=normalize(${`vec3(${ZED.p.x},0.,${ZED.p.z})`}-w.xyz)*(.0012+ra*.0016); vec3 c=textureLod(tF,position.xy,0.).rgb; float kante=exp(-d*26.); vec3 f=mix(mix(uF*.55,c*1.5+uF*.12,ob),uF*1.9,kante); vC=vec4(f,an*mix(mix(.55,.95,ob),.35*(1.-ob)*(1.-uObj)+.95*ob,uObj)*(.75+.25*ra)); vec4 m=viewMatrix*vec4(w.xyz,1.); vC.a*=smoothstep(.06,.24,-m.z); gl_Position=vC.a<.01?vec4(2.,2.,2.,1.):projectionMatrix*m; gl_PointSize=min(uPx*mix(.0026,.0031,ob)*(1.+kante*.9)/-m.z,uPx*.018); }`,
      fragmentShader: `varying vec4 vC; uniform float uK; void main(){ float d=length(gl_PointCoord-.5); float a=smoothstep(.5,.32,d)*vC.a*uK; if(a<.01) discard; gl_FragColor=vec4(vC.rgb,a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
    }));
    this.m.frustumCulled = false;
    this.m.renderOrder = 5;
    A.B.S.add(this.m);
  }
  bild(front, k, obj) {
    const { A, U } = this, B = A.B, R = B.R;
    this.m.visible = k > 0.01 && front > 0.001;
    if (!this.m.visible) return;
    U.uFront.value = front;
    U.uK.value = k;
    U.uObj.value = obj;
    U.uPx.value = B.h * A.dpr / 2 / Math.tan(B.K.fov * rad / 2);
    const weg = B.S.children.filter((o) => o.visible && !o.isLight && o !== B.dinge && o !== B.buehne);
    for (const o of weg) o.visible = false;
    const s = R.shadowMap.autoUpdate;
    R.shadowMap.autoUpdate = false;
    R.setRenderTarget(this.rt);
    R.clear();
    R.render(B.S, this.K);
    R.shadowMap.autoUpdate = s;
    for (const o of weg) o.visible = true;
    R.setRenderTarget(null);
  }
}
/** Maße der drei Teile (m) */
export const MASSE = { blau: [0.04, 0.04, 0.04], rot: [0.04, 0.08, 0.04], gruen: [0.045, 0.045, 0.05] };
/** Kasten um ein Teil: Ecken (erkannt) → Kollisionskörper (oben offen) */
export function kasten(x, y, z, f = 'twin') {
  const U = { uEck: { value: 1 }, uFuell: { value: 0 }, uB: { value: farbe(f) }, uM: { value: new V(x, y, z) } };
  const m = schein(
    new THREE.BoxGeometry(x, y, z),
    `vec2 w=fwidth(u),e=min(u,1.-u),d=e/max(w,1e-5); float lx=1.-smoothstep(1.1,2.3,d.x),ly=1.-smoothstep(1.1,2.3,d.y); float lang=max(lx,ly),eck=max(lx*smoothstep(.34,.28,e.y),ly*smoothstep(.34,.28,e.x)); if(uFuell>.5&&p.z>uM.z*.5-.010) discard; float str=smoothstep(.42,.5,abs(fract((p.z+p.x+p.y)*70.)-.5)); c=mix(uF,uB,uFuell); a=max(eck*uEck,lang*uFuell)*.95+uFuell*(.16+.10*str);`,
    { u: U, kopf: 'uniform float uEck,uFuell; uniform vec3 uB,uM;', ordnung: 6 }
  );
  m.userData.U = U;
  return m;
}
/** roter Greifpunkt oben auf dem Teil, wie im Digital Twin */
export const greifpunkt = () => new THREE.Mesh(
  new THREE.SphereGeometry(0.0052, 24, 16),
  new THREE.MeshStandardMaterial({ color: '#ff2a22', emissive: '#c4120c', emissiveIntensity: 0.55, roughness: 0.35 })
);
const TASSE = { x: 0.325, y: 0.035, r: 0.040, h: 0.095 }, START = new V(0.13, 0.27, 0.20), SW = 0.9, UEBER = 0.070;
const SCHRITTE = 7, sch = (u, i, a = 0.0, b = 0.45) => stufe(u * SCHRITTE - i, a, b);
export const sehen = {
  ohneKlein: true,
  kamera: [
    { c: [0.92, -0.56, 0.46], t: [0.42, -0.02, 0.265], f: 27, b: 0.006 },
    { c: [0.62, -0.96, 0.54], t: [0.26, 0, 0.16], f: 35, b: 0.001 },
    { c: [0.98, -0.80, 0.62], t: [0.25, 0, 0.06], f: 29, b: 0.002 },
    { c: [1.05, -0.62, 0.52], t: [0.26, 0.01, 0.055], f: 26, b: 0.003 },
    { c: [0.98, -0.80, 0.50], t: [0.22, 0.03, 0.13], f: 31, b: 0.002 },
    { c: [0.98, -0.82, 0.46], t: [0.23, 0.01, 0.12], f: 30, b: 0.002 },
    { c: [0.96, -0.82, 0.38], t: [0.23, -0.04, 0.17], f: 35, b: 0.004 },
    { c: [0.98, -0.88, 0.44], t: [0.20, -0.02, 0.205], f: 36.5, b: 0.003 }
  ],
  ring: 10.5,
  dauer: 24,
  zoom: [1, 2.3],
  nah: (c) => c.set(PLATZ.blau[0], PLATZ.blau[1], 0.05),
  async bau(A, k) {
    const F = A.F, S = A.B.S, ak = farbe('akzent'), bl = farbe('twin'), O = new THREE.Group(), g = new THREE.Group();
    A.B.dinge.add(O);
    S.add(g);
    const li = [...k.el.querySelectorAll('.kette li')];
    schritte(A, li);
    const bau = bauU(-0.005, 0.42, ak), tb = bauU(-0.002, 0.10, ak);
    const [Z, G] = await Promise.all([
      ladeModell(A.basis + 'geraete/zedm', { bau, stoffe: { led: { stoff: 'led', ei: 2.4 } } }),
      geist(A, bl)
    ]);
    Z.position.copy(ZED.p);
    Z.rotation.set(0, -ZED.neig, -Math.PI / 2, 'XYZ');
    O.add(Z);
    g.add(G);
    G.visible = false;
    // Stativ
    const rohr = new THREE.CatmullRomCurve3(
      [
        [0.497, 0, 0.353],
        [0.527, 0, 0.332],
        [0.552, 0, 0.292],
        [0.556, 0, 0.22],
        [0.556, 0, 0.10],
        [0.556, 0, 0.004]
      ].map(
        (p) => new V(...p)
      )
    );
    O.add(netz(new THREE.TubeGeometry(rohr, 60, 0.0055, 20), 'alu_dunkel', bau));
    const fuss = netz(walze(0.052, 0.009, 0.003, 96), 'mattschwarz', bau);
    fuss.position.set(0.556, 0, 0);
    const muffe = netz(walze(0.010, 0.022, 0.002, 48), 'alu', bau);
    muffe.position.set(0.556, 0, 0.008);
    O.add(fuss, muffe);
    // unbekanntes Objekt: Tasse
    const T = TASSE,
      pr = [
        [0, 0.004],
        [0.030, 0.004],
        [0.0325, 0.0],
        [0.0365, 0.0025],
        [0.0385, 0.012],
        [0.0395, 0.05],
        [0.0395, 0.0925],
        [0.0385, 0.095],
        [0.0372, 0.0942],
        [0.0362, 0.090],
        [0.0360, 0.020],
        [0.031, 0.010],
        [0, 0.009]
      ].map(
        ([a, b]) => new THREE.Vector2(a, b)
      ),
      tg = new THREE.LatheGeometry(pr, 96);
    tg.rotateX(Math.PI / 2);
    const tasse = new THREE.Group(),
      tm = netz(tg, 'weiss_glanz', tb),
      he = netz(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3(
            [[0.0375, 0, 0.076], [0.056, 0, 0.080], [0.067, 0, 0.060], [0.062, 0, 0.036], [0.038, 0, 0.024]].map(
              (p) => new V(...p)
            )
          ),
          48,
          0.0046,
          16
        ),
        'weiss_glanz',
        tb
      );
    tm.material.side = THREE.DoubleSide;
    tasse.add(tm, he);
    tasse.position.set(T.x, T.y, 0);
    tasse.rotation.z = 0.7;
    O.add(tasse);
    // Sichtfeld der Kamera bis zur Tischplatte
    const c = Math.cos(ZED.neig), s = Math.sin(ZED.neig), auf = ([sx, sy]) => {
      const d = new V(-c - s * ZED.bv * sy, ZED.bh * sx, -s + c * ZED.bv * sy), t = ZED.p.z / -d.z;
      return ZED.p.clone().addScaledVector(d, t);
    }, E = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(auf), spitze = ZED.p.clone().add(
      new V(-c, 0, -s).multiplyScalar(0.012)
    ), pg = new THREE.BufferGeometry(), pp = [], uu = [];
    for (let i = 0; i < 4; i++) {
      const a = E[i], b = E[(i + 1) % 4];
      pp.push(...spitze.toArray(), ...a.toArray(), ...b.toArray());
      uu.push(0.5, 1, 0, 0, 1, 0);
    }
    pg.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3));
    pg.setAttribute('uv', new THREE.Float32BufferAttribute(uu, 2));
    pg.computeVertexNormals();
    const kegel = schein(
      pg,
      'float h=1.-u.y,q=u.x; float kante=smoothstep(.0,1.,1.-min(abs((q-.5)/max(h*.5,1e-3)+1.),abs((q-.5)/max(h*.5,1e-3)-1.))*28.*h); float ring=smoothstep(.05,.0,abs(fract(h*5.-uZeit*.5)-.5)); a=(.030+.055*ring+.34*kante)*smoothstep(1.02,.55,h*.9)*smoothstep(.02,.16,h);',
      { ordnung: 4 }
    );
    g.add(kegel);
    const rand = new Faden(5, { farbe: ak, breite: 1.8, strich: 0.02 });
    rand.setze([...E, E[0]].map((p) => p.clone().setZ(0.002)));
    const front = new Faden(2, { farbe: ak, breite: 3 });
    g.add(rand, front);
    const wolke = new Wolke(A), dinge = ['blau', 'rot', 'gruen'].map((n) => {
      const t = A.teile[n],
        [x, y, z] = MASSE[n],
        m = kasten(x + 0.006, y + 0.006, z + 0.006),
        ku = greifpunkt();
      g.add(m, ku);
      const o = { n, t, m, ku, h: z, k: 0 };
      const mm = (v) => String(Math.round(v * 1000)).replace('-', '−'), P0 = PLATZ[n];
      o.s = A.schilder.neu({
        kap: k,
        text: NAMEN[n].map((name) => `<b>${name}</b><br> <span class="mono">x ${mm(P0[0])} · y ${mm(P0[1])} mm</span>`),
        still: true,
        seite: 'o',
        ort: () => new V(t.p.x, t.p.y, t.p.z + z + 0.012),
        da: () => o.name || 0
      });
      return o;
    });
    // Voxel der OctoMap (30 mm) um die Tasse
    const VX = [], VM = 0.03;
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) for (let l = 0; l < 4; l++) {
      const gx = Math.round(T.x / VM) + i,
        gy = Math.round(T.y / VM) + j,
        x = gx * VM,
        y = gy * VM,
        d = Math.hypot(x - T.x, y - T.y),
        hx = T.x + Math.cos(0.7) * 0.055,
        hy = T.y + Math.sin(0.7) * 0.055;
      if (l * VM < T.h && (d < T.r + 0.010 || (Math.hypot(x - hx, y - hy) < 0.017 && l < 3)))
        VX.push(new V(x, y, (l + 0.5) * VM));
    }
    const vg = new THREE.InstancedBufferGeometry(), wb = new THREE.BoxGeometry(VM * 0.94, VM * 0.94, VM * 0.94);
    for (const n of ['position', 'normal', 'uv']) vg.setAttribute(n, wb.attributes[n]);
    vg.setIndex(wb.index);
    vg.setAttribute('ort', new THREE.InstancedBufferAttribute(new Float32Array(VX.flatMap((p) => p.toArray())), 3));
    vg.setAttribute(
      'nr',
      new THREE.InstancedBufferAttribute(
        new Float32Array(VX.map((p) => klemm(p.z / 0.12 * 0.6 + Math.random() * 0.4))),
        1
      )
    );
    vg.instanceCount = VX.length;
    const vU = { uF: { value: bl }, uAuf: { value: 0 }, uK: { value: 1 }, uHell: uni.uHell },
      vox = new THREE.Mesh(vg, new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: vU,
        vertexShader: 'attribute vec3 ort; attribute float nr; uniform float uAuf; varying vec2 vU; varying vec3 vN,vV; varying float vA,vH; void main(){ float k=clamp(uAuf*2.2-nr*1.2,0.,1.); k=k*k*(3.-2.*k); vA=k; vU=uv; vH=ort.z; vec4 m=modelViewMatrix*vec4(position*k+ort+vec3(0.,0.,(1.-k)*.03),1.); vN=normalMatrix*normal; vV=-m.xyz; gl_Position=projectionMatrix*m; }',
        fragmentShader: `uniform vec3 uF; uniform float uK,uHell; varying vec2 vU; varying vec3 vN,vV; varying float vA,vH; void main(){ vec2 w=fwidth(vU),d=min(vU,1.-vU)/max(w,1e-5); float l=1.-smoothstep(1.,2.2,min(d.x,d.y)); float f=.5+.5*abs(normalize(vN).z); float a=(.17*f+l*.8)*vA*uK; if(a<.004) discard; gl_FragColor=vec4(mix(uF,vec3(.75,.93,1.),clamp(vH/.12,0.,1.)*.45)*mix(1.25,.9,uHell),a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`
      }));
    vox.frustumCulled = false;
    vox.renderOrder = 6;
    g.add(vox);
    const boden = schein(
      new THREE.PlaneGeometry(1.16, 1.16),
      'float r=length(p.xy); vec2 q=abs(fract(p.xy/.06-.5)-.5)*.06,w=fwidth(p.xy); float l=max(1.-smoothstep(.0002,.0002+w.x*1.4,q.x),1.-smoothstep(.0002,.0002+w.y*1.4,q.y)); float f=uW*.62; a=(.05+.34*l+.9*smoothstep(.03,.0,abs(r-f)))*step(r,f)*smoothstep(.58,.42,r); c=uB;',
      { u: { uW: { value: 0 }, uB: { value: bl } }, kopf: 'uniform float uW; uniform vec3 uB;', ordnung: 2 }
    );
    boden.position.z = 0.0012;
    g.add(boden);
    // Bahn: Start → 70 mm über der Greifkugel → 2 mm darüber
    const b0 = PLATZ.blau,
      KU = new V(b0[0], b0[1], 0.04),
      vorp = KU.clone().setZ(0.04 + UEBER),
      P = new THREE.CatmullRomCurve3(
        [START, new V(0.235, 0.205, 0.235), new V(0.330, 0.045, 0.232), new V(0.332, -0.062, 0.180), vorp],
        false,
        'centripetal'
      ).getSpacedPoints(
        60
      ),
      griff = KU.clone().setZ(0.0412),
      bahn = new Faden(61, { farbe: bl, breite: 3.6, schweif: 0.09, grundk: 0.62 }),
      lot = new Faden(2, { farbe: bl, breite: 2, strich: 0.010 }),
      vr = new Faden(48, { farbe: bl, breite: 2.4 }),
      haken = new Zeichen([[[-5, 0], [-1.4, -4], [6, 4.4]]], { mass: 0.055, breite: 5 }),
      uhr = new Faden(72, { farbe: ak, breite: 4 }),
      uhr0 = new Faden(72, { farbe: ak, breite: 1.4, grundk: 0.5 });
    bahn.setze(P);
    lot.setze([vorp, KU]);
    vr.setze(kreis(0.020, 0, 48, 0, Math.PI * 2, vorp));
    g.add(bahn, lot, vr, haken.g, uhr, uhr0);
    const UO = vorp.clone();
    for (const f of haken.L) f.U.uF.value = ak;
    let sk = 0, gq = null, bt = 0;
    const h = new V(),
      h2 = new V(),
      st = () => k.u * SCHRITTE,
      zwischen = (a, b) => () => stufe(st(), a, a + 0.22) * (1 - stufe(st(), b - 0.2, b));
    const sag = (de, en, ort, a, b, seite = 'r', art) => A.schilder.neu({
      kap: k,
      text: [de, en],
      still: true,
      seite,
      ort,
      da: zwischen(a, b),
      art
    });
    sag(
      'ZED Mini: 0,47&nbsp;m vor dem Arm,<br> 57,5° geneigt',
      'ZED Mini: tilted 57.5°,<br> 0.47&nbsp;m in front of the arm',
      () => h.set(0.44, 0.0, 0.405),
      0.0,
      1.05,
      'o'
    );
    sag(
      'Kollisionskörper: oben offen,<br> der Greifer kommt von oben',
      'Collision body: open at the top,<br> the gripper comes from above',
      () => h.set(b0[0] + 0.026, b0[1] - 0.012, 0.004),
      2.35,
      3.3,
      'r'
    );
    sag(
      'ohne Klasse:<br> Voxel mit 30&nbsp;mm Kante',
      'no class:<br> voxels with 30&nbsp;mm edges',
      () => h.set(T.x, T.y, 0.135),
      2.35,
      3.3,
      'o'
    );
    sag('70&nbsp;mm über der Greifkugel', '70&nbsp;mm above the grasp point', () => h.copy(vorp), 3.35, 4.2, 'l');
    sag(
      'Bahn ausführen?<br> Der Plan verfällt nach 15&nbsp;s.',
      'Run this path?<br> The plan expires after 15&nbsp;s.',
      () => h.copy(UO).setZ(UO.z + 0.010),
      4.1,
      4.75,
      'o'
    );
    sag('Bestätigt', 'Confirmed', () => h.copy(UO).setZ(UO.z + 0.085), 4.72, 5.25, 'o', 'stark');
    sag(
      'Sauger an,<br> 2&nbsp;mm über der Greifkugel',
      'Suction on,<br> 2&nbsp;mm above the grasp point',
      () => h.set(b0[0] + 0.030, b0[1] - 0.012, 0.004),
      5.5,
      6.15,
      'r'
    );
    sag(
      'Greifprüfung bestanden',
      'Grasp check passed',
      () => h.copy(A.arm.spitze).setZ(A.arm.spitze.z + 0.02),
      6.3,
      9,
      'l',
      'stark'
    );
    A.griffe.neu({
      kap: k,
      name: ['Bahn bestätigen', 'Confirm the path'],
      art: 'leer',
      mass: 64,
      ort: () => h2.copy(UO),
      an: () => st() > 4.1 && st() < 5,
      klick: () => {
        A.regie.spule(0.985);
      }
    });
    const TEILE = Object.fromEntries(Object.entries(PLATZ));
    const kq = (s) => (s < 0.62
      ? anStrecke(P, sanft(s / 0.62), h)
      : s < 0.80
        ? h.lerpVectors(vorp, griff, sanft((s - 0.62) / 0.18))
        : h.lerpVectors(griff, vorp, sanft(anteil(s, 0.84, 1))).setZ(
          misch(griff.z, vorp.z + 0.035, sanft(anteil(s, 0.84, 1)))
        ));
    return {
      gruppe: g,
      fuehrt: true,
      teile: TEILE,
      an: () => {
        sk = klemm(st() - 5) >= 1 ? 1 : 0;
        if (sk) sk = 0;
      },
      aus: () => li.forEach((l) => l.classList.remove('an', 'war')),
      bild({ u, e, aktiv, dt, t }) {
        const da = stufe(e, 0.3, 0.95), x = u * SCHRITTE;
        bau.uBau.value = stufe(e, 0.1, 0.8);
        tb.uBau.value = stufe(e, 0.35, 0.85);
        g.visible = O.visible = e > 0.002;
        if (!g.visible) {
          wolke.m.visible = false;
          return;
        }
        if (aktiv) li.forEach((l, i) => {
          const an = Math.min(6, Math.floor(x + 0.02)) === i;
          l.classList.toggle('an', an);
          l.classList.toggle('war', i < x - 0.98);
        });
        // 1 Erfassen: Tiefenbild läuft als Front über den Tisch
        const fr = RUHIG ? 1.1 : 1.12 * stufe(x, 0.12, 1.25),
          kegelK = da * stufe(x, 0.05, 0.75) * (1 - 0.82 * sch(u, 2, 0, 0.6)) * (1 - stufe(x, 3.6, 4));
        kegel.material.uniforms.uK.value = kegelK;
        kegel.visible = kegelK > 0.01;
        rand.U.uK.value = kegelK * 0.8;
        wolke.bild(fr, da * (1 - 0.55 * sch(u, 3, 0, 0.5)) * (1 - 0.5 * sch(u, 5, 0, 0.4)), sch(u, 2, 0, 0.6));
        const fa = klemm(1 - fr, 0, 1), dz = -s + c * ZED.bv * (fa * 2 - 1), fz = (y) => {
          const d = new V(-c - s * ZED.bv * (fa * 2 - 1), ZED.bh * y, dz), q = ZED.p.z / -d.z;
          return ZED.p.clone().addScaledVector(d, q).setZ(0.003);
        };
        front.visible = fr > 0.01 && fr < 1.0;
        if (front.visible) {
          front.setze([fz(-1), fz(1)]);
          front.U.uK.value = da * 0.9;
        }
        // 2 Erkennen, 3 Kollisionswelt
        dinge.forEach((o, i) => {
          const an = sch(u, 1, 0.12 + i * 0.14, 0.34 + i * 0.14) * da,
            ko = sch(u, 2, 0.05 + i * 0.05, 0.4 + i * 0.05),
            frei = o.n === 'blau' ? 1 - stufe(x, 5.35, 5.6) : 1;
          o.name = sch(u, 1, 0.25 + i * 0.14, 0.45 + i * 0.14) * (1 - sch(u, 2, 0.0, 0.25));
          const U = o.m.userData.U;
          o.m.visible = an > 0.01 && frei > 0.01;
          o.m.position.set(o.t.p.x, o.t.p.y, o.t.p.z + o.h / 2);
          if (o.n === 'blau' && F.teil) o.m.visible = false;
          o.m.rotation.z = o.t.w;
          o.m.scale.setScalar(1 + 0.45 * (1 - an));
          o.m.material.uniforms.uK.value = an * frei * misch(1, 0.72, stufe(x, 3.4, 4));
          U.uEck.value = 1 - ko;
          U.uFuell.value = ko;
          o.ku.visible = an > 0.5;
          o.ku.position.set(o.t.p.x, o.t.p.y, o.t.p.z + o.h + 0.001);
          if (o.n === 'blau' && x > 5.62) o.ku.visible = !F.teil && o.ku.visible;
          o.ku.scale.setScalar(0.001 + stufe(an, 0.5, 1) * (o.n === 'blau' && x > 2.9 ? 1.25 : 1));
        });
        const vk = sch(u, 2, 0.12, 0.7);
        vU.uAuf.value = vk;
        vU.uK.value = da * misch(1, 0.6, stufe(x, 3.4, 4)) * (1 - 0.55 * stufe(x, 5, 5.5));
        vox.visible = vk > 0.01;
        boden.material.uniforms.uW.value = sanft(anteil(x, 2.0, 2.75));
        boden.material.uniforms.uK.value = da * (1 - 0.65 * stufe(x, 3.2, 3.8)) * (1 - stufe(x, 5, 5.6));
        boden.visible = x > 2.01;
        // 4 Planen, 5 Bestätigen
        const pk = stufe(x, 3.05, 3.75), ja = stufe(x, 4.66, 4.86), los = stufe(x, 5.9, 6.3);
        bahn.visible = pk > 0.01 && los < 0.99;
        bahn.U.uBis.value = pk * bahn.laenge;
        bahn.U.uK.value = da * (1 - los);
        bahn.U.uF.value = lot.U.uF.value = vr.U.uF.value = ja > 0.5 ? ak : bl;
        lot.visible = vr.visible = pk > 0.95 && los < 0.5;
        bahn.U.uKopf.value = ja > 0.5 ? -1 : (t * 0.42 % 1.3) * bahn.laenge;
        const gg = pk * (1 - stufe(x, 4.9, 5.1)) * da;
        G.visible = gg > 0.02 && pk > 0.3;
        if (G.visible) {
          G.stoff.uniforms.uK.value = gg * 0.85;
          const q = x < 4 ? sanft(klemm(anteil(x, 3.15, 3.85))) : sanft(klemm((t * 0.36) % 1.35));
          G.stelle(gq = A.ik(anStrecke(P, q, h), gq || F.q, misch(SW, 0.25, q)));
        }
        const fk = stufe(x, 4.05, 4.25) * (1 - stufe(x, 5.0, 5.2)) * da;
        bt = x > 4.05 && x < 4.66 ? bt + dt : 0;
        uhr.visible = uhr0.visible = fk > 0.01;
        const kr = (b) => {
          const K = A.B.K,
            rx = h2.setFromMatrixColumn(K.matrixWorld, 0).clone(),
            ry = new V().setFromMatrixColumn(K.matrixWorld, 1);
          void rx;
          void ry;
          return kreis(0.036, 0, 72, -0.6, -0.6 + b, UO);
        };
        if (uhr.visible) {
          uhr0.setze(kr(6.2832));
          uhr0.U.uK.value = fk * 0.6;
          uhr.setze(kr(6.2832 * (ja > 0.02 ? 1 : 1 - (bt % 15) / 15) + 1e-3));
          uhr.U.uK.value = fk;
        }
        haken.g.position.copy(UO).setZ(UO.z + 0.045);
        haken.bild(ja, fk, A.regie.auge || UO);
        // 6 Greifen, 7 Prüfen: der Arm folgt dem Scrollen, aber höchstens mit Arbeitstempo
        const soll = anteil(x, 5.05, 6.05);
        sk += klemm(soll - sk, -dt * 0.75, dt * 0.55);
        if (aktiv) {
          const p = kq(sk), w = sk < 0.62 ? misch(SW, b0[2], sanft(sk / 0.62)) : b0[2];
          F.folge(p, w);
          const B = A.teile.blau;
          if (sk > 0.815 && !F.teil && B.da > 0.9 && F.p.distanceTo(griff) < 0.004) F.greife(B);
          if (sk < 0.80 && F.teil) {
            F.loese();
            B.nach(...b0);
          }
        }
        haken.g.visible = haken.g.visible && fk > 0.02;
      }
    };
  },
};
const PLATZ = { blau: [0.300, -0.125, 0.25, 0], rot: [0.345, 0.190, 0.35, 0], gruen: [0.175, -0.205, 0, 0] };
