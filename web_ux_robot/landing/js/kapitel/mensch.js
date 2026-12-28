// Mensch im Digital Twin: Annäherung mit der HCI-Figur; danach der Guide
import * as THREE from 'three';
import { farbe } from '../buehne.js';
import { Faden, kreis } from '../faden.js';
import { klemm, stufe, nach, misch, istEn } from '../hilfe.js';
import { V, schein, LABOR } from './helfer.js';
import { Tisch, HEIMAT } from './tisch.js';
import { Ablauf } from '../ablauf.js';
import { welten, warte, Lauf } from './szenen.js';
import { person, BODEN, PLATZ } from '../figur/person.js';
/** Radius des runden Tischs um den Roboter (gebacken in raum.bin, tools/landing/rundtisch.mjs) */
const TISCH = 0.54, ZONE = { stopp: 0.45, langsam: 0.78 };
const ZUG = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18M3 12h18M9.5 5.5 12 3l2.5 2.5M9.5 18.5 12 21l2.5-2.5M5.5 9.5 3 12l2.5 2.5M18.5 9.5 21 12l-2.5 2.5"/></svg>';
/** Zustand der Ablauf-Tasten im Text */
const tasten = (k, wahl) => {
  for (const b of k.el.querySelectorAll('[data-tu]'))
    b.setAttribute('aria-pressed', String(b.dataset.tu === wahl || b.dataset.n === String(wahl)));
};

// ── 3D-Figur ──
const zahl = (x, n) => x.toFixed(n).replace('.', istEn() ? '.' : ',');
/** „Kommt jemand näher, bremst der Arm“: Der Zeiger ist die Person (User 2026-12-28, Vorschau Figur:A), ohne Zutun geht sie von selbst hin und her. Nur die Annäherung (User 2026-12-27): Übergabe zeigt „Wie?“, Blick und Sprache haben eigene Kapitel */
export const figur = {
  raum: LABOR,
  ohneKlein: true,
  zeile: true,
  dauer: 24,
  kamera: [
    { c: [0.40, -2.50, 1.20], t: [0.42, 0.30, 0.13], f: 40, b: 0.003 },
    { c: [0.54, -2.50, 1.24], t: [0.42, 0.30, 0.13], f: 40, b: 0.003 }
  ],
  async bau(A, k) {
    await welten(A).bereit('raum');
    const P = await person(A), F = A.F, am = new Tisch(A, k, P), $ = (s) => k.el.querySelector(s), farben = [new THREE.Color('#e5383b'), new THREE.Color('#f0a92c'), farbe('akzent')];
    const L = new Ablauf(A, { orte: [HEIMAT.blau, [0.33, 0.10, 0.6]], tempo: 0.34, pause: 0.35 }), REIN = new V(0.225, 0.30, 0.125);
    /* np = Stelle der Person, die dem Arm am nächsten ist · zuletzt = wann der Besucher sie zuletzt geführt hat */
    let an = false, tempo = 1, zone = 2, dist = 1.4, zk = 0, zuletzt = -9, zeigt = -9, start = [0, 0], tast = [0, 0], gross = 1, gr = 1;
    const np = new V(), v = new V(), griff = new V(), frei = () => A.zeit - zuletzt > 4;
    const annaehern = async (da) => {
      if (P.zug || !frei()) return warte(A, 0.3, da);
      P.schau(null);
      if (!await P.geh(0.98, 1.04, -0.4) || !da()) return;
      P.schau(() => A.arm.spitze);
      await warte(A, 2.4, da);
      if (!da() || P.zug || !await P.geh(PLATZ.x, PLATZ.y, 0) || !da()) return;
      await warte(A, 1.8, da);
      if (!da() || P.zug) return;
      P.beugeSoll = 0.26;
      P.arm('Right', 'rein', REIN);
      await warte(A, 3.8, da);
      if (P.zug) return;
      P.arm('Right', null);
      P.beugeSoll = 0;
      await warte(A, 1.9, da);
    }, lauf = new Lauf(A, annaehern);
    /** Person an diese Stelle führen; der Körper bleibt vor der runden Tischkante und im Bild */
    const geh = (x, y) => {
      if (P.weg) P.stelle(P.k.x, P.k.y, P.k.yaw);
      x = klemm(x, -0.75, 1.6);
      y = klemm(y, Math.max(0.62, Math.sqrt(Math.max(0, (TISCH + 0.16) ** 2 - x * x))), 1.65);
      P.zug = { x, y, yaw: 0.55 * Math.atan2(-x, y) }; // halb zum Arm gedreht
      P.arm('Right', null);
      P.beugeSoll = 0;
      P.schau(() => A.arm.spitze);
      zuletzt = A.zeit;
    };

    // ---------- Zonen auf Boden und Tisch ----------
    const ringU = { uS: { value: farben[0] }, uL: { value: farben[1] }, uAn: { value: 2 }, uAuf: { value: 0 } }, ringe = [[BODEN + 0.006, false], [-0.0005, true]].map(([z, tisch]) => {
      const m = schein(
        new THREE.CircleGeometry(1.12, 128),
        `float r=length(p.xy), w=fwidth(r)*1.2; ${tisch ? `if(r>${TISCH.toFixed(3)}) discard;` : ''} int i=r<.45?0:r<.78?1:2; float a0=i==0?0.:i==1?.45:.78,a1=i==0?.45:i==1?.78:1.1,t=clamp((r-a0)/(a1-a0),0.,1.); float hit=i==uAn?1.:0.; c=i==0?uS:i==1?uL:uF; a=(.05+.20*hit+(.16+.30*hit)*pow(t,3.))*step(r,1.1)+smoothstep(w*1.4,0.,abs(r-a1))*(.55+.45*hit); a*=smoothstep(uAuf*1.25,uAuf*1.25-.12,r);`,
        { kopf: 'uniform vec3 uS,uL; uniform int uAn; uniform float uAuf;', u: ringU, ordnung: tisch ? 3 : 2 }
      );
      m.position.z = z;
      m.visible = false;
      A.B.S.add(m);
      return m;
    });

    // ---------- Linien: Abstand, Tempo als Bogen um den Sockel, Leuchtspur des Greifers, Ziel am Boden ----------
    const W0 = -2.5, W1 = 1.7, lot = new Faden(2, { farbe: new THREE.Color(), breite: 3, strich: 0.03 }), bogen = new Faden(90, { farbe: new THREE.Color(), breite: 7 }), grund = new Faden(90, { farbe: farbe('akzent'), breite: 1.6, grundk: 0.35 }),
      spur = new Faden(60, { farbe: new THREE.Color(), breite: 5, weich: 0.02, grundk: 0.9 }), fuss = new Faden(64, { farbe: farbe('akzent'), breite: 3 }), linien = [lot, bogen, grund, spur, fuss], weg = [], ziel = new V();
    A.B.S.add(...linien);
    for (const f of linien) f.visible = false;
    grund.setze(kreis(0.30, 0.004, 90, W0, W1));

    // ---------- Schilder: Abstand an der Person, Tempo über dem Arm ----------
    const wert = (text, ort, seite, rang) => {
      const s = A.schilder.neu({ kap: k, text: [''], still: true, art: 'stark weit', rang, seite, ort, da: () => zk }), t = s.el.lastElementChild;
      return () => {
        const neu = text();
        if (t.textContent !== neu) t.textContent = neu;
        if (s.el.dataset.zone !== String(zone)) s.el.dataset.zone = zone;
      };
    }, o1 = new V(), o2 = new V(-0.02, -0.02, 0.60), schilder = [
      wert(() => `${zahl(dist, 2)}\u00a0m`, () => o1.set(P.k.x + 0.2, P.k.y - 0.05, 0.55), 'r', 2),
      wert(() => `${Math.round(tempo * 100)}\u00a0%`, () => o2, 'o', 3)
    ];

    // ---------- Text links: Zonen und Karte zeigen dasselbe wie die Szene ----------
    const zeilen = [...k.el.querySelectorAll('.zonenliste li')], svg = $('.zonen'), pers = $('.zonen .pers'), strich = $('.zonen .lot');
    const karte = () => {
      const w = A.regie.pose?.w ?? -1, c = Math.cos(w), s = Math.sin(w), g = 190 / 1.1 * Math.min(1, 1.06 / Math.max(0.01, Math.hypot(np.x, np.y))), // gedreht wie das Bild daneben
        x = ((-np.x * s + np.y * c) * g).toFixed(1), y = ((np.x * c + np.y * s) * g).toFixed(1);
      pers.setAttribute('transform', `translate(${x} ${y})`);
      strich.setAttribute('x2', x);
      strich.setAttribute('y2', y);
      if (svg.dataset.zone === String(zone)) return;
      svg.dataset.zone = zone;
      for (const li of zeilen) li.classList.toggle('an', li.dataset.zone === svg.dataset.zone);
    };

    // ---------- Bedienung: Zeiger auf dem Boden, Griff an der Person, Pfeiltasten ----------
    const hin = (e) => {
      const p = A.griffe.aufEbene(e, BODEN, v);
      if (!p || Math.hypot(p.x, p.y) > 2.4) return false;
      geh(p.x, p.y);
      ziel.set(P.zug.x, P.zug.y, 0);
      zeigt = A.zeit;
      return true;
    };
    A.griffe.neu({
      kap: k,
      name: ['Person verschieben', 'Move the person'],
      art: 'ring hell',
      mass: 60,
      zeichen: ZUG,
      ort: () => griff.set(P.k.x + 0.27, P.k.y - 0.05, 0.235),
      an: () => !P.teil && P.sichtbar(),
      beginn: (e) => {
        const p = A.griffe.aufEbene(e, 0.20, v);
        start = p ? [p.x - P.k.x, p.y - P.k.y] : [0, 0];
        geh(P.k.x, P.k.y);
      },
      zieh: (dx, dy, e) => {
        const p = A.griffe.aufEbene(e, 0.20, v);
        if (p) geh(p.x - start[0], p.y - start[1]);
      },
      taste: (x, y) => { tast = [x, y]; }
    });
    return {
      fuehrt: true,
      gruppe: P.g,
      teile: HEIMAT,
      ueber: hin,
      klick: hin,
      tu: {
        gross(b) {
          gross = b.dataset.n / 172;
          for (const x of k.el.querySelectorAll('[data-tu=gross]')) x.setAttribute('aria-pressed', String(x === b));
        }
      },
      an() {
        an = true;
        zuletzt = -9;
        P.ruhe();
        P.schau(() => A.arm.spitze);
        lauf.start();
        L.an();
      },
      aus() {
        an = false;
        lauf.halt();
        am.heim();
        P.zug = null;
        P.ruhe();
        F.faktor = 1;
        weg.length = 0;
        /* dieselbe Figur steht auch in anderen Kapiteln: dort wieder in ihrer Größe */
        P.g.scale.setScalar(1);
        P.g.position.set(0, 0, 0);
      },
      bild({ aktiv, dt, t }) {
        const dz = dt < 1 ? dt : 0;
        if (tast[0] || tast[1]) geh(P.k.x + tast[0] * 0.25, P.k.y + tast[1] * 0.25);
        else if (P.zug && frei() && !k.el.querySelector('.griff.zieht')) P.zug = null;
        if (aktiv) { // Körpergröße: wächst von den Füßen aus
          gr = nach(gr, gross, 5, dz);
          P.g.scale.setScalar(gr);
          P.g.position.set((1 - gr) * P.k.x, (1 - gr) * P.k.y, (1 - gr) * BODEN);
        }
        const da = aktiv && an && P.sichtbar();
        zk = nach(zk, da ? 1 : 0, 6, dt || 0.016);
        ringU.uAuf.value = zk;
        for (const r of ringe) r.visible = zk > 0.02;
        if (da && dz) {
          P.abstand(np);
          np.set(misch(P.k.x, np.x, gr), misch(P.k.y, np.y, gr), 0);
          dist = Math.hypot(np.x, np.y);
          zone = dist < ZONE.stopp + (zone === 0 ? 0.02 : 0)
            ? 0
            : dist < ZONE.langsam + (zone === 1 ? 0.02 : 0) ? 1 : 2;
          tempo = nach(tempo, [0, 0.3, 1][zone], 9, dt);
          F.faktor = tempo < 0.01 ? 0 : tempo;
          L.schritt(dt, null);
          ringU.uAn.value = zone;
          /* Leuchtspur = Weg der letzten 0,7 s: je schneller der Arm, desto länger */
          weg.push([t, F.p.clone()]);
          while (weg.length > 2 && t - weg[0][0] > 0.7) weg.shift();
        }
        lot.visible = bogen.visible = grund.visible = zk > 0.05;
        spur.visible = lot.visible && weg.length > 2;
        if (lot.visible) {
          const r = Math.max(0.01, Math.hypot(np.x, np.y));
          lot.setze([new V(np.x / r * 0.07, np.y / r * 0.07, 0.012), new V(np.x, np.y, 0.012)]);
          bogen.setze(kreis(0.30, 0.004, 90, W0, misch(W0, W1, Math.max(0.004, tempo))));
          for (const f of [lot, bogen, spur]) f.U.uF.value.copy(farben[zone]);
          for (const f of [lot, bogen, grund]) f.U.uK.value = zk;
          for (const s of schilder) s();
          karte();
        }
        if (spur.visible) {
          const n = weg.length - 1;
          spur.setze(Array.from({ length: 60 }, (_, i) => weg[Math.round(i / 59 * n)][1]));
          spur.U.uK.value = zk * stufe(spur.laenge, 0.01, 0.05);
        }
        const f = zk * (1 - stufe(A.zeit - zeigt, 1.2, 2));
        fuss.visible = f > 0.02;
        if (fuss.visible) {
          fuss.setze(kreis(0.13 + 0.01 * Math.sin(t * 5), BODEN + 0.012, 64, 0, Math.PI * 2, ziel));
          fuss.U.uK.value = f;
        }
        am.bild(dt || 0.016, aktiv);
      }
    };
  }
};

// ── Guide (guide.js) ──
/** fein gestrichelte Linie vom Zeigefinger zum Ziel */
export class Strahl {
  constructor(A) {
    this.A = A;
    this.f = new Faden(2, { farbe: farbe('akzent'), breite: 2.4, strich: 0.022 });
    A.B.S.add(this.f);
    this.k = 0;
    this.a = new V();
    this.b = new V();
    this.f.visible = false;
  }
  bild(dt, P, seite, ziel, an) {
    const x = P.a[seite], da = an && x.art === 'zeig' && x.soll && x.w > 0.9;
    this.k = nach(this.k, da ? 1 : 0, da ? 4 : 12, dt);
    this.f.visible = this.k > 0.02;
    if (!this.f.visible) return;
    if (da) {
      const H = P.fig.pos(seite + 'Hand', this.a);
      this.b.copy(ziel).sub(H);
      const l = this.b.length();
      this.b.divideScalar(l);
      this.a.addScaledVector(this.b, 0.19);
      this.b.copy(ziel).addScaledVector(this.b, -0.012);
      this.pa = this.a.clone();
      this.pb = this.b.clone();
    }
    if (!this.pa) return;
    this.f.setze([this.pa, this.pb.clone().sub(this.pa).multiplyScalar(this.k).add(this.pa)]);
    this.f.U.uK.value = this.k * 0.95;
  }
}
