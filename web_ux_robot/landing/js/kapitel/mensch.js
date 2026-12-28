// Mensch im Digital Twin: Annäherung mit der HCI-Figur; danach der Guide
import * as THREE from 'three';
import { farbe } from '../buehne.js';
import { Faden, kreis } from '../faden.js';
import { klemm, stufe, nach, misch, istEn } from '../hilfe.js';
import { V, schein, LABOR } from './helfer.js';
import { Tisch, HEIMAT, oben } from './tisch.js';
import { Ablauf } from '../ablauf.js';
import { welten, warte, Lauf } from './szenen.js';
import { netz } from './sicher.js';
import { Schirm, textur } from '../schirm.js';
import { ladeModell, LAPTOP } from '../modell.js';
import { bauU, rund, walze } from '../teile.js';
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

// ── Guide ──
/** Gruppen der echten Liste: Lage in der Aufnahme (px), Zeigehand, Beispiel daraus */
const THEMEN = [
  { y: [438, 822], hand: 'Left', n: ['Tour: all functions', '16 Schritte, 3 min', '16 steps, 3 min'] },
  { y: [820, 1878], hand: 'Right', n: ['Control the robot', '11 Schritte, 5 min', '11 steps, 5 min'] },
  { y: [1876, 2582], hand: 'Right', n: ['Pick & Place', '5 Schritte, 3 min', '5 steps, 3 min'] },
  { y: [2580, 3220], hand: 'Right', n: ['Change the tool', '5 Schritte, 4 min', '5 steps, 4 min'] },
  { y: [3218, 3892], hand: 'Right', n: ['Gamepad teleoperation', '6 Schritte, 3 min', '6 steps, 3 min'] },
  { y: [3890, 4080], hand: 'Right', n: ['Record a demo', '4 Schritte, 5 min', '4 steps, 5 min'] },
];
const LISTE = { b: 720, h: 4090, kopf: 126 }, GPLATZ = { x: 0.80, y: 0.68, yaw: 0.06 }, NEBEN = { x: 0.86, y: -0.20, r: 0.28 }, PAD = [0.72, -0.31];
/** Info-Stele mit der echten Guide-Liste: Kopf steht, Liste rollt, gewählte Gruppe leuchtet */
class Stele {
  constructor(A, ort, dreh) {
    this.A = A;
    this.g = new THREE.Group();
    this.g.position.set(...ort);
    this.g.rotation.z = dreh;
    this.bau = bauU(BODEN - 0.02, 1.02, farbe('akzent'));
    const B = 0.52, H = 1.76, b = 0.468, h = 1.12;
    this.mass = [b, h];
    this.sicht = LISTE.b * h / b;
    const k = netz(rund(B, 0.034, H, 0.012), 'mattschwarz', this.bau),
      r = netz(rund(B + 0.006, 0.022, H - 0.01, 0.010), 'alu', this.bau),
      f = netz(rund(0.56, 0.34, 0.012, 0.012), 'alu_dunkel', this.bau);
    r.position.set(0, 0.012, 0.006);
    f.position.z = 0;
    k.position.z = 0.010;
    r.position.z = 0.016;
    this.g.add(k, r, f);
    this.U = {
      t: { value: null },
      uAb: { value: 0 },
      uGr: { value: new THREE.Vector2(0, 0) },
      uGk: { value: 0 },
      uAn: { value: 0 },
      uF: { value: farbe('akzent') },
      uH: { value: LISTE.h },
      uS: { value: this.sicht },
      uKopf: { value: LISTE.kopf }
    };
    const m = new THREE.MeshPhysicalMaterial({ color: 0x020304, roughness: 0.14, specularIntensity: 0.8 });
    m.emissive.set(0xffffff);
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.U);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vS;').replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvS=uv;'
      );
      s.fragmentShader = s.fragmentShader.replace(
        '#include <common>',
        '#include <common>\nvarying vec2 vS; uniform sampler2D t; uniform float uAb,uGk,uAn,uH,uS,uKopf; uniform vec2 uGr; uniform vec3 uF;'
      ).replace(
        '#include <emissivemap_fragment>',
        `{ float y=(1.-vS.y)*uS, x=vS.x*720.; float ly=y<uKopf?y:y+uAb; vec2 q=vec2(vS.x,1.-ly/uH); vec3 c=textureGrad(t,q,dFdx(vec2(vS.x,-(1.-vS.y)*uS/uH)),dFdy(vec2(vS.x,-(1.-vS.y)*uS/uH))).rgb;
          float fw=fwidth(y); float in_=y>uKopf?smoothstep(uGr.x-fw,uGr.x+fw,ly)*(1.-smoothstep(uGr.y-fw,uGr.y+fw,ly)):0.; c*=mix(1.,y>uKopf?mix(.42,1.12,in_):1.,uGk);
          vec2 m=vec2((uGr.x+uGr.y)*.5,(uGr.y-uGr.x)*.5-2.); vec2 d=abs(vec2(x-360.,ly-m.x))-vec2(346.,m.y)+18.; float l=length(max(d,0.))+min(max(d.x,d.y),0.)-18.; c+=uF*uGk*step(uKopf,y)*(smoothstep(2.6,1.0,abs(l))+.35*smoothstep(22.,0.,abs(l))*step(l,0.));
          c*=smoothstep(0.,14.,y-uKopf)+step(y,uKopf); float an=smoothstep(0.,.3,uAn*1.3-(1.-vS.y)); totalEmissiveRadiance=c*an*1.02; }`);
    };
    m.customProgramCacheKey = () => 'stele';
    const p = new THREE.PlaneGeometry(b, h);
    p.rotateX(Math.PI / 2);
    this.s = new THREE.Mesh(p, m);
    this.s.position.set(0, -0.0186, H - 0.028 - h / 2);
    this.s.userData.ohneBau = true;
    this.g.add(this.s);
    this.ab = 0;
    this.th = -1;
    this.gk = 0;
    this.k = 0;
  }
  async lade() {
    this.U.t.value = await textur(this.A, this.A.basis + 'ui/guide_lang.webp');
    return this;
  }
  zeige(th) { this.th = th; }
  /** Weltpunkt der gewählten Gruppe */
  punkt(aus) {
    const [b, h] = this.mass,
      t = THEMEN[Math.max(0, this.th)],
      y = klemm(((t.y[0] + Math.min(t.y[1], t.y[0] + 500)) / 2 - this.abZiel()) / this.sicht, 0.12, 0.92);
    return this.s.localToWorld(aus.set(-b * 0.2, -0.004, (0.5 - y) * h));
  }
  abZiel() { return this.th < 0 ? 0 : klemm(THEMEN[this.th].y[0] - LISTE.kopf - 30, 0, LISTE.h - this.sicht); }
  bild(dt, e) {
    this.bau.uBau.value = stufe(e, 0.05, 0.75);
    this.g.visible = e > 0.03;
    const an = stufe(e, 0.55, 1);
    this.s.visible = an > 0.01;
    this.U.uAn.value = an;
    this.ab = nach(this.ab, this.abZiel(), 3.6, dt);
    this.U.uAb.value = this.ab;
    this.gk = nach(this.gk, this.th >= 0 && an > 0.9 ? 1 : 0, 5, dt);
    this.U.uGk.value = this.gk;
    if (this.th >= 0) {
      const [a, b] = THEMEN[this.th].y, u = this.U.uGr.value;
      u.x = nach(u.x, a, 7, dt);
      u.y = nach(u.y, b, 7, dt);
    }
  }
}
/** fein gestrichelte Linie vom Zeigefinger zum Ziel */
class Strahl {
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
export const guide = {
  raum: LABOR,
  ohneKlein: true,
  kamera: [
    { c: [0.60, -1.98, 0.74], t: [0.72, 0.18, 0.23], f: 45, b: 0.008, hub: 0.0 },
    { c: [0.76, -1.90, 0.66], t: [0.73, 0.18, 0.25], f: 43, b: 0.008 }
  ],
  async bau(A, k) {
    await welten(A).bereit('raum');
    const P = await person(A), F = A.F, S = A.B.S, sz = new THREE.Group();
    S.add(sz);
    const st = await new Stele(A, [1.42, 0.50, BODEN], -17 * Math.PI / 180).lade();
    sz.add(st.g);
    const geraet = async (name, ort, dreh) => {
      const b = bauU(0, 0.3, farbe('akzent')), m = await ladeModell(A.basis + 'geraete/' + name, { bau: b });
      m.rotation.z = dreh;
      m.position.set(...ort);
      m.updateMatrixWorld(true);
      const x = new THREE.Box3().setFromObject(m);
      m.position.z -= x.min.z - ort[2];
      sz.add(m);
      m.updateMatrixWorld(true);
      x.setFromObject(m);
      b.uVon.value = x.min.z - 0.004;
      b.uBis.value = x.max.z + 0.004;
      return { m, b };
    };
    // Laptop und Gamepad stehen neben dem Arm auf einem kleinen runden Tisch im Stil des großen
    const neben = { g: new THREE.Group(), b: bauU(BODEN, 0, farbe('akzent')) };
    for (const [r, h, z, stoff] of [[0.19, 0.016, BODEN + 0.001, 'alu_dunkel'], [0.042, 0.704, BODEN + 0.016, 'alu'], [NEBEN.r, 0.03, -0.034, 'weiss']]) {
      const m = netz(walze(r, h, 0.0025, 96), stoff, neben.b, stoff === 'weiss' ? { c: [0.52, 0.565, 0.62] } : {}); // Platte so kühl wie die gebackene des großen Tischs
      m.position.z = z;
      neben.g.add(m);
    }
    neben.g.position.set(NEBEN.x, NEBEN.y, 0);
    sz.add(neben.g);
    const lap = await geraet('laptop', [0.83, -0.13, -0.004], 0.08),
      pad = await geraet('pad', [...PAD, -0.004], 0.35),
      T = lap.m.teile,
      scr = await Schirm.lade(
        A,
        {
          mass: LAPTOP.mass,
          px: [1456, 960],
          bilder: { a: 'guide_a', b: 'guide_b' },
          blick: [460.5, 99, 651, 776],
          kamera: 'ui'
        }
      );
    scr.m.position.set(...LAPTOP.ort);
    T.glas.add(scr.m);
    lap.b.uBis.value = 0.24;
    const auf = (x) => {
      T.deckel.rotation.x = T.glas.rotation.x = misch(88, -17, x) * Math.PI / 180;
    };
    auf(0);
    lap.m.traverse((o) => {
      if (o.isMesh) o.castShadow = true;
    });
    let th = -1, bis = 0, an = false, lauf = null, e0 = 0;
    const zp = new V(),
      z2 = new V(),
      ziel = () => (th === 0
        ? st.punkt(zp)
        : th === 1
          ? zp.copy(A.arm.spitze).setZ(A.arm.spitze.z + 0.16)
          : th === 2
            ? zp.set(A.teile.blau.p.x, A.teile.blau.p.y, A.teile.blau.p.z + 0.03)
            : th === 3
              ? zp.copy(A.arm.spitze).setZ(A.arm.spitze.z + 0.035)
              : th === 4 ? zp.set(PAD[0], PAD[1] + 0.02, 0.045) : zp.set(0.83, -0.10, 0.20)),
      str = new Strahl(A);
    const nimm = async (t, [x, y, w], da) => {
      if (t.da < 0.95 || t.wohin) return warte(A, 0.2, da);
      const a = oben(t);
      if (!await F.fahre([
        { p: a.clone().setZ(0.22), w: t.w, tempo: 0.26 },
        { p: a, tempo: 0.15, tu: () => F.greife(t), warte: 0.2 },
        { p: a.clone().setZ(0.22), tempo: 0.2 }
      ]) ||
        !da())
        return;
      const z = new V(x, y, t.h + 0.002);
      await F.fahre([{ p: z.clone().setZ(0.22), w, tempo: 0.26 }, {
        p: z,
        tempo: 0.14,
        tu: () => {
          t.p.set(x, y, 0);
          F.loese();
          t.p.z = 0;
        },
        warte: 0.2
      }, { p: z.clone().setZ(0.22), tempo: 0.22 }]);
    };
    const ORTE = [[0.30, -0.13, 0.2], [0.31, 0.12, 0.9]];
    let oi = 0;
    const spiel = async (da) => {
      if (th === 1) {
        for (const p of [[0.30, -0.12, 0.25], [0.30, 0.13, 0.25], [0.30, 0.13, 0.36], [0.30, -0.12, 0.36]])
          if (!await F.fahre([{ p: new V(...p), w: 0, tempo: 0.13 }]) || !da()) return;
        return;
      }
      if (th === 3) {
        if (!await F.fahre([
          { p: new V(0.33, 0.02, 0.30), w: 1.2, tempo: 0.2, warte: 0.5 },
          { p: new V(0.33, 0.02, 0.30), w: -0.6, tempo: 0.2, warte: 0.5 }
        ]) ||
          !da())
          return;
        return;
      }
      if (th === 2 || th === 5) {
        oi = 1 - oi;
        await nimm(A.teile.blau, ORTE[oi], da);
        return warte(A, 0.5, da);
      }
      await F.fahre([{ p: new V(0.29, 0.0, 0.27), w: 0, tempo: 0.2 }]);
      await warte(A, 0.6, da);
    };
    const waehle = (n, hand) => {
      if (n === th) {
        if (hand) bis = A.zeit + 14;
        return;
      }
      th = n;
      bis = A.zeit + (hand ? 14 : 5.4);
      tasten(k, n);
      st.zeige(n);
      const t = THEMEN[n];
      P.ruhe();
      P.arm(t.hand, 'zeig', ziel);
      P.beugeSoll = n === 2 || n === 4 ? 0.12 : 0.03;
      seit = A.zeit;
      scr.setze(n === 0 ? 'a' : 'b');
      lauf?.halt();
      if (F.teil) {
        const f = F.teil;
        F.loese();
        void f;
      }
      A.ordne({ blau: ORTE[oi], rot: [0.40, 0.06, 1.1], gruen: [0.21, 0.19, 0] });
      lauf = new Lauf(A, spiel);
      lauf.start();
    };
    let seit = 0;
    const WO = [
      null,
      ['o', () => z2.set(0.07, -0.06, 0.455)],
      ['r', () => z2.set(zp.x + 0.03, zp.y, zp.z)],
      ['r', () => z2.copy(A.arm.spitze).setZ(A.arm.spitze.z + 0.01)],
      ['l', () => z2.set(PAD[0] - 0.07, PAD[1] - 0.02, 0.03)],
      ['o', () => z2.set(0.83, -0.10, 0.25)]
    ];
    for (const [i, t] of THEMEN.entries())
      if (WO[i])
        A.schilder.neu({
          kap: k,
          text: [1, 2].map((q) => `${t.n[0]}<span class="mitte"> ·</span><br> ${t.n[q]}`),
          art: 'stark',
          still: true,
          seite: WO[i][0],
          ort: () => (i === th ? WO[i][1]() : z2),
          da: () => (i === th && an && A.zeit - seit > 1.1 ? 1 : 0)
        });
    return {
      fuehrt: true,
      gruppe: sz,
      teile: { blau: ORTE[0], rot: [0.40, 0.06, 1.1], gruen: [0.21, 0.19, 0] },
      tu: { thema: (b) => waehle(+b.dataset.n, true) },
      an() {
        an = true;
        th = -1;
        P.zug = null;
        P.geh(GPLATZ.x, GPLATZ.y, GPLATZ.yaw);
        P.schau(() => A.regie.auge);
      },
      aus() {
        an = false;
        lauf?.halt();
        lauf = null;
        if (F.teil) F.loese();
        P.ruhe();
        P.schau(null);
        th = -1;
        st.zeige(-1);
      },
      bild({ e, dt, aktiv }) {
        const d = dt || 0.016;
        sz.visible = e > 0.02;
        st.bild(d, e);
        const b = stufe(e, 0.25, 0.85);
        neben.b.uBau.value = stufe(e, 0.1, 0.6);
        neben.g.visible = neben.b.uBau.value > 0.01;
        lap.b.uBau.value = pad.b.uBau.value = b;
        lap.m.visible = pad.m.visible = b > 0.01;
        e0 = stufe(e, 0.6, 1);
        auf(e0);
        scr.bild(d, stufe(e0, 0.5, 1));
        if (!aktiv || !an) {
          str.bild(d, P, 'Right', zp, false);
          return;
        }
        if (dt && dt < 1 && e > 0.85 && !P.weg) {
          if (th < 0) waehle(0);
          else if (A.zeit > bis) waehle((th + 1) % 6);
        }
        if (th >= 0) {
          P.schau(A.zeit - seit < 1.9 ? ziel : () => A.regie.auge);
          str.bild(d, P, THEMEN[th].hand, ziel(), th > 0);
        }
      }
    };
  },
};
