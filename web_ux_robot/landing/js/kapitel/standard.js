// 1 Standard: „Testen ohne Aufbau“ zum Zusehen. Erst probt der Digital Twin (blauer Arm) den Griff, danach fährt der echte Arm dieselbe Bahn
import * as THREE from 'three';
import { farbe } from '../buehne.js';
import { Fuehrung } from '../fuehrung.js';
import { nach, T } from '../hilfe.js';
import { V, LABOR } from './helfer.js';
import { geist, geistStoff } from './grund.js';
import { welten, Lauf, warte } from './szenen.js';
import { schritte, armHoehe } from './schrittlicht.js';
const ORTE = [[0.31, -0.15, 0.2], [0.27, 0.19, 0.9]], OBEN = 0.2, TEMPO = 0.26, PARK = new V(0.27, 0, 0.27);
export const sz_standard = {
  raum: LABOR,
  ohneKlein: true,
  kamera: [
    { c: [1.45, -1.80, 0.74], t: [0.32, 0.01, 0.25], f: 37, b: 0.008, hub: 0.0 },
    { c: [1.70, -2.05, 0.80], t: [0.40, 0, 0.22], f: 38, b: 0.006 }, // die Person steht ganz im Bild, auch in breiten Fenstern
    { c: [-0.45, -1.72, 0.78], t: [0.33, 0.09, 0.22], f: 36, b: 0.004 }
  ],
  async bau(A, k) {
    const [G] = await Promise.all([geist(A, farbe('twin')), welten(A).bereit('raum')]), GF = new Fuehrung(G), F = A.F, t = A.teile.blau;
    /* Würfel des Twins: dieselbe Form im Blau des Twins */
    const stoff = geistStoff(farbe('twin')), wuerfel = t.m.clone();
    wuerfel.traverse((o) => {
      if (!o.isMesh) return;
      o.material = stoff;
      o.castShadow = o.receiveShadow = false;
      o.renderOrder = 5;
    });
    const probe = { m: wuerfel, h: t.h, p: new V(), w: 0, los: true };
    A.B.S.add(G, wuerfel);
    G.visible = wuerfel.visible = false;
    let ort = 0, phase = null, sicht = 0, da_ = 0, zeigt = 0, hier = false;
    const zeige = schritte(k), pv = new V(), hoch = armHoehe(A);
    const schild = A.schilder.neu({
      kap: k,
      text: [''],
      still: true,
      art: 'stark',
      seite: 'o',
      ort: () => pv.set(0.09, 0, hoch()), // über dem Arm, damit es ihn nie verdeckt
      da: () => zeigt
    }).el.lastElementChild;
    schild.removeAttribute('data-en');
    const sage = (x) => { if (schild.textContent !== x) schild.textContent = x; };
    const auf = (x, y, z, h) => new V(x, y, z + h + 0.001);
    /** Greifen, hinüber, ablegen, zurück: dieselben Punkte für Twin und Arm */
    const bahn = (f, stueck, von, nach_) => {
      const a = auf(von[0], von[1], 0, t.h), b = auf(nach_[0], nach_[1], 0, t.h), ao = a.clone().setZ(OBEN), bo = b.clone().setZ(OBEN), dw = nach_[2] - von[2];
      return [
        { p: ao, w: von[2], tempo: TEMPO },
        { p: a, tempo: TEMPO * 0.6, tu: () => f.greife(stueck), warte: 0.15 },
        { p: ao, tempo: TEMPO * 0.8 },
        { p: bo, w: von[2] + dw, tempo: TEMPO },
        { p: b, tempo: TEMPO * 0.6, tu: () => { f.loese(); stueck.p.set(nach_[0], nach_[1], 0); stueck.w = nach_[2]; }, warte: 0.15 },
        { p: bo, tempo: TEMPO * 0.9 }, { p: PARK, w: 0, tempo: TEMPO }
      ];
    };
    const gleich = () => {
      GF.abbruch();
      GF.teil = null;
      GF.p.copy(F.p);
      GF.ziel.copy(F.p);
      GF.w = GF.zw = F.w;
      GF.q = F.q.slice();
      G.stelle(GF.q);
    };
    const lauf = new Lauf(A, async (da) => {
      const von = ORTE[ort], hin = ORTE[1 - ort];
      phase = 0;
      await warte(A, 1.5, da);
      if (!da()) return;
      gleich();
      probe.p.set(t.p.x, t.p.y, 0);
      probe.w = t.w;
      phase = 1;
      await warte(A, 0.35, da);
      if (!da() || !(await GF.fahre(bahn(GF, probe, von, hin))) || !da()) return;
      await warte(A, 0.7, da);
      if (!da()) return;
      phase = 2;
      if (!(await F.fahre(bahn(F, t, von, hin))) || !da()) return;
      ort = 1 - ort;
      phase = null;
      await warte(A, 1.4, da);
    });
    return {
      fuehrt: true,
      teile: { blau: ORTE[0], rot: [0.36, 0.05, 0.5], gruen: [0.24, 0.10, 0] },
      probt: () => (phase === 1 ? { arm: G, F: GF } : null), // Idle-Kamera: erst dem Digital Twin nach, dann dem Arm
      an() {
        hier = true;
        ort = 0;
        phase = null;
        gleich();
        lauf.start();
        const P = A.person;
        if (P) {
          P.ruhe();
          P.schau(null);
          P.geh(1.05, 1.55, -0.45).then((gut) => { if (gut && hier) P.schau(() => (phase === 1 ? G.spitze : A.arm.spitze)); }); // erst hinschauen, wenn sie steht: Im Gehen verdreht der Blick zurück Kopf und Rücken
        }
      },
      aus() {
        hier = false;
        lauf.halt();
        GF.abbruch();
        if (F.teil) F.loese();
        G.visible = wuerfel.visible = false;
        sicht = da_ = zeigt = 0;
        A.person?.schau(null);
        zeige(null);
      },
      bild({ aktiv, dt }) {
        const d = Math.min(dt || 0, 0.05), an = aktiv && phase === 1;
        sicht = nach(sicht, an ? 1 : 0, an ? 7 : 4, d);
        da_ = nach(da_, aktiv && (phase === 1 || phase === 2) ? 1 : 0, 6, d);
        zeigt = nach(zeigt, aktiv && (phase === 1 || phase === 2) ? 1 : 0, 8, d);
        G.visible = sicht > 0.01;
        wuerfel.visible = da_ > 0.01 && phase !== null;
        G.stoff.uniforms.uK.value = sicht;
        stoff.uniforms.uK.value = da_ * (phase === 2 ? 0.8 : 1);
        if (an && d) GF.schritt(d);
        if (probe.los) {
          wuerfel.position.copy(probe.p);
          wuerfel.rotation.z = probe.w;
        }
        sage(phase === 2 ? T('Der echte Roboterarm fährt dieselbe Bahn', 'The real robot arm runs the same path') : T('Der Digital Twin probt', 'The digital twin rehearses'));
        zeige(aktiv ? phase : null);
      }
    };
  }
};
