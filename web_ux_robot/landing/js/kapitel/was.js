// „Was?“ (User 2026-12-28, Was:B): Jede der vier Zahlen ist eine Taste und zeigt im Raum, was sie zählt: zehn Geräte, drei KI-Modelle, sieben Prüfungen, ein Roboterarm.
// Ohne Besucher geht es von selbst weiter. Die Namen der Prüfungen und Modelle stehen an der Liste (tools/landing/kapitel.py, was)
import * as THREE from 'three';
import { farbe, MASS } from '../buehne.js';
import { Faden } from '../faden.js';
import { klemm, misch, nach, RUHIG, sanft } from '../hilfe.js';
import { uebersicht } from './grund.js';
import { schein, V } from './helfer.js';
import { angeschlossen } from './leitungen.js';

const SICHT = [
  { c: [1.75, -1.95, 1.62], t: [0, 0, 0.04], f: 34.5 },
  { c: [1.22, -1.36, 0.62], t: [0, 0, 0.36], f: 34 },
  { c: [1.25, -1.62, 1.18], t: [0, 0, 0.08], f: 34 },
  { c: [1.02, -0.92, 0.46], t: [0.03, 0, 0.23], f: 29 }
];
/** So lange steht eine Zahl, bis die nächste drankommt · Dauer der Fahrt dazwischen (s) */
const STEHT = 6.5, FAHRT = 1.5, TAU = Math.PI * 2;
const GERAETE = 0, KI = 1, PRUEFT = 2, ARM = 3;
const basis = angeschlossen(uebersicht);

export const was = {
  ...basis,
  kamera: [SICHT[0]],
  async bau(A, k) {
    const f = await basis.bau(A, k), g = new THREE.Group(), v = new V(), ai = farbe('ai'), ak = farbe('akzent'), liste = k.el.querySelector('.w-zahlen'), namen = JSON.parse(liste.dataset.namen);
    A.B.S.add(g);
    /* erst mit 3D bewirkt ein Klick etwas: Tasten entstehen hier, im HTML stehen nur die Zahlen */
    const tasten = [...liste.children].map((l, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'zahlknopf';
      b.dataset.tu = 'zahl';
      b.dataset.n = i;
      b.setAttribute('aria-pressed', 'false');
      b.append(...l.childNodes);
      l.append(b);
      return b;
    });
    const da = [1, 0, 0, 0]; // wie weit ist welche Zahl zu sehen
    const schild = (o) => A.schilder.neu({ kap: k, still: true, art: 'stark', rang: 5, seite: 'o', ...o });
    /* gehören zur Übersicht: treten zurück, solange eine andere Zahl dran ist */
    for (const s of A.schilder.liste.filter((x) => x.kap === k)) {
      const alt = s.da;
      s.da = () => (alt?.() ?? 1) * da[GERAETE];
    }
    /** KI-Modelle: Glaskugeln nebeneinander über dem Arm */
    const kugeln = namen.ki.map((text) => {
      const m = schein(new THREE.SphereGeometry(0.05, 48, 32), 'float f=pow(1.-abs(dot(n,v)),1.8); a=(.22+.75*f)*uK;', { farbe: ai, ordnung: 4 }), l = new Faden(2, { farbe: ai, breite: 1.8, strich: 0.014 });
      g.add(m, l);
      schild({ text, ort: () => v.copy(m.position).setZ(m.position.z + 0.055), da: () => da[KI] });
      return { m, l };
    });
    /** Prüfungen: gläserne Wände auf dem Prüfring */
    const R = (MASS.prA + MASS.prB) / 2, W = TAU / namen.pruefungen.length, waende = namen.pruefungen.map((text, i) => {
      const geo = new THREE.CylinderGeometry(R, R, 0.13, 40, 1, true, i * W + 0.03 + Math.PI / 2, W - 0.06).rotateX(Math.PI / 2).translate(0, 0, 0.065),
        m = schein(geo, 'a=(.26+.60*smoothstep(.92,1.,u.y)+.34*exp(-u.y*9.)+.5*smoothstep(.02,.0,min(u.x,1.-u.x)))*uK;', { farbe: ak, ordnung: 3 }),
        w = (i + 0.5) * W, ort = new V(Math.cos(w) * R, Math.sin(w) * R, 0.145), x = { m, k: 0 };
      g.add(m);
      schild({ text: text.map((n) => `<b class="nr">${i + 1}</b><span class="nam">${n}</span>`), ort: () => v.copy(ort), da: () => x.k });
      return x;
    });
    schild({ text: namen.arm, seite: 'r', ort: () => v.set(0.02, 0, 0.13), da: () => da[ARM] });
    let n = GERAETE, seit = -99, weg = 1, von = SICHT[0], jetzt = SICHT[0];
    const geh = (i) => {
      if (i === n) return;
      n = i;
      von = jetzt;
      weg = 0;
    };
    return {
      ...f,
      tu: {
        ...f.tu,
        zahl(b) {
          seit = A.zeit;
          geh(+b.dataset.n);
        }
      },
      an() {
        f.an?.();
        n = GERAETE;
        seit = A.zeit;
        weg = 1;
        jetzt = SICHT[0];
      },
      bild(x) {
        f.bild(x);
        g.visible = x.e > 0.01;
        if (!x.aktiv) return;
        const { dt, t, e } = x;
        if (A.zeit - seit > STEHT && A.selbst(5)) {
          seit = A.zeit;
          geh((n + 1) % 4);
        }
        weg = Math.min(1, weg + (dt || 1) / FAHRT);
        const s = RUHIG ? 1 : sanft(weg), Z = SICHT[n];
        jetzt = { c: Z.c.map((y, i) => misch(von.c[i], y, s)), t: Z.t.map((y, i) => misch(von.t[i], y, s)), f: misch(von.f, Z.f, s) };
        A.regie.stell(k.id, [jetzt]);
        tasten.forEach((b, i) => b.setAttribute('aria-pressed', String(i === n)));
        for (let i = 0; i < 4; i++) da[i] = nach(da[i], +(i === n), 6, dt || 1);
        const w = Math.atan2(A.B.K.position.y, A.B.K.position.x);
        kugeln.forEach(({ m, l }, i) => {
          const q = (i - 1) * 0.24; // quer zum Blick
          m.position.set(-Math.sin(w) * q, Math.cos(w) * q, 0.60 + 0.010 * Math.sin(t * 1.1 + i * 2));
          m.material.uniforms.uK.value = da[KI] * e;
          m.visible = l.visible = da[KI] > 0.01;
          l.setze([m.position, v.setFromMatrixPosition(A.arm.M[2])]).U.uK.value = da[KI] * e * 0.7;
        });
        waende.forEach((o, i) => {
          o.k = nach(o.k, n === PRUEFT && weg > 0.35 + i * 0.09 ? 1 : 0, 8, dt || 1);
          o.m.visible = o.k > 0.01;
          o.m.material.uniforms.uK.value = o.k * e;
          o.m.scale.z = 0.05 + 0.95 * klemm(o.k);
        });
        /* zehn Geräte: eine Welle läuft durch alle */
        if (da[GERAETE] > 0.01) A.klein.forEach(({ g: G }, i) => {
          if (G) G.position.z += 0.05 * Math.max(0, Math.sin(t * 1.9 - i * 0.57)) ** 6 * da[GERAETE];
        });
      }
    };
  }
};
