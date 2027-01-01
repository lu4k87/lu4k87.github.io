// Kinematik: ein Arm, zwei Rechenrichtungen (User 2026-12-31, Kin:B). Was jemand anfasst, bestimmt die Rechnung:
// Punkt am Ring = ein Gelenk (vorwärts) · Kreis am Greifer = ein Ort (invers) · Pfeilspitze = eine Achse (kartesisch). Boden und zwei Wände zeigen X, Y und Z einzeln.
import * as THREE from 'three';
import { fk, ik, TCP } from '../arm.js';
import { farbe, uni } from '../buehne.js';
import { Faden } from '../faden.js';
import { klemm, nach, rad, sanft, winkelnah } from '../hilfe.js';
import { zeigerAmArm } from './grund.js';
const V = THREE.Vector3, U2 = Math.PI * 2, NAME = ['X', 'Y', 'Z'], VOR = 0, INVERS = 1, GERADE = 2;
/** Grenzen des xArm Lite 6 (rad, xarm_description/urdf/lite6). J3 endet hier vor der Streckung: Dahinter klappt der Ellbogen um, und beim Wechsel ins nächste Kapitel spränge der Arm */
const GRENZE = [[-U2, U2], [-2.618, 2.618], [-0.061, 2.6], [-U2, U2], [-2.164, 2.164], [-U2, U2]];
const FM = Array.from({ length: 7 }, () => new THREE.Matrix4()), ORT = FM.map(() => new V()), s1 = new THREE.Line3(), s2 = new THREE.Line3(), FUSS = [new V(0, 0, 0), new V(0, 0, 0.23)];
const abstand = (a, b, c, d) => Math.sqrt(s1.set(a, b).distanceSqToLine3(s2.set(c, d)));
/** Wie viel Platz bleibt in der Stellung q (m)? Unter 0 stößt der Arm an sich selbst oder an den Tisch, oder er greift über den Sockel nach hinten */
export const platz = (q) => {
  fk(q, FM).forEach((m, i) => ORT[i].setFromMatrixPosition(m));
  const E = FM[5].elements, spitze = ORT[6].set(E[12] + E[8] * TCP, E[13] + E[9] * TCP, E[14] + E[10] * TCP), [, schulter, ellbogen, , hand] = ORT;
  return Math.min(
    spitze.z - 0.012,
    hand.z - 0.05,
    spitze.x * Math.cos(q[0]) + spitze.y * Math.sin(q[0]) - 0.06,
    abstand(hand, spitze, ...FUSS) - 0.105,
    abstand(hand, spitze, schulter, ellbogen) - 0.09
  );
};
/** Drehung des Greifers um seine Achse, wie Fuehrung und ikLage (arm.js) sie zählen: So übernimmt das nächste Kapitel den Arm ohne Sprung */
const drehung = (M) => {
  const E = M[5].elements, w = Math.atan2(-E[4], E[5]);
  return Math.cos(w) * E[0] + Math.sin(w) * E[1] < 0 ? w + Math.PI : w;
};
const zahl = (x) => String(Math.round(x) || 0).replace('-', '−'), grad = (r) => zahl(r / rad) + '°';
const setze = (el, t) => { if (el.textContent !== t) el.textContent = t; };
const umArm = (w, h, r) => ({
  c: [0.105 + Math.cos(w * rad) * Math.cos(h * rad) * r, Math.sin(w * rad) * Math.cos(h * rad) * r, 0.25 + Math.sin(h * rad) * r],
  t: [0.12, 0.03, 0.24], f: 29, b: 0.004, v: [0, -0.03]
});
/** Gelenke laufen weich zur Stellung z, jedes höchstens v rad/s */
const naehere = (q, z, dt, v) => q.map((x, i) => x + klemm((z[i] - x) * (1 - Math.exp(-9 * dt)), -v * dt, v * dt));

/** Spur: die letzten 200 Punkte im Abstand von mindestens 3 mm */
class Spur {
  constructor(g, o) {
    this.P = [];
    this.f = new Faden(200, o);
    g.add(this.f);
  }
  dazu(p) {
    if (!this.P.length || this.P.at(-1).distanceTo(p) > 0.003) this.P.push(p.clone());
    if (this.P.length > 200) this.P.shift();
  }
  bild(k) {
    this.f.visible = this.P.length > 2 && k > 0.01;
    if (this.f.visible) this.f.setze(this.P).U.uK.value = k;
  }
}

/** Ring um jedes Gelenk: voller Kreis, darauf der Bogen von 0° bis zum Winkel; an seinem Ende sitzt der Griff */
const RADIUS = [0.078, 0.082, 0.072, 0.062, 0.066, 0.05], MITTE = [-0.055, 0, 0, -0.1675, 0, 0.02]; // MITTE: Lage des Gelenks auf seiner Drehachse wie im Kapitel davor (grund.js)
class Ring {
  constructor(g, i) {
    this.i = i;
    this.o = new V();
    this.x = new V();
    this.y = new V();
    this.z = new V();
    this.griff = new V();
    this.P = Array.from({ length: 72 }, () => new V());
    this.B = Array.from({ length: 40 }, () => new V());
    this.k = 0.35;
    this.kreis = new Faden(72, { farbe: farbe('text'), breite: 1.1, scharf: true });
    this.bogen = new Faden(40, { farbe: farbe('akzent'), breite: 4, scharf: true });
    g.add(this.kreis, this.bogen);
  }
  /** Ebene des Rings in der Welt: x zeigt auf 0°, z ist die Drehachse */
  lege(M, q) {
    const E = M[this.i].elements, c = Math.cos(-q), s = Math.sin(-q);
    this.z.set(E[8], E[9], E[10]);
    this.o.set(E[12], E[13], E[14]).addScaledVector(this.z, MITTE[this.i]);
    this.x.set(E[0] * c + E[4] * s, E[1] * c + E[5] * s, E[2] * c + E[6] * s);
    this.y.crossVectors(this.z, this.x);
  }
  punkt(a, aus) { return aus.copy(this.o).addScaledVector(this.x, Math.cos(a) * RADIUS[this.i]).addScaledVector(this.y, Math.sin(a) * RADIUS[this.i]); }
  bild(M, q, e, stark, dt) {
    this.k = nach(this.k, stark ? 1 : 0.35, 8, dt);
    this.lege(M, q);
    this.P.forEach((p, j) => this.punkt(j / 71 * U2, p));
    this.B.forEach((p, j) => this.punkt(q * j / 39, p));
    this.kreis.setze(this.P).U.uK.value = e * (0.18 + 0.4 * this.k);
    this.bogen.setze(this.B).U.uK.value = e * (0.25 + 0.75 * this.k);
    this.punkt(q, this.griff);
  }
}

/** Messraum: Rückwand x, Seitenwand y, Boden; Breite entlang X, Tiefe entlang Y, Höhe (m) */
const RAUM = { x: -0.24, y: 0.46, b: 0.72, t: 0.92, h: 0.54 }, WAND = [RAUM.x, RAUM.y, 0.005];
const gitter = (b, h) => new THREE.Mesh(new THREE.PlaneGeometry(b, h), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
  uniforms: { uF: { value: farbe('text') }, uK: { value: 0 }, uM: { value: new THREE.Vector2(b, h) }, uHell: uni.uHell },
  vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec2 u; uniform vec3 uF; uniform vec2 uM; uniform float uK,uHell;
  float L(vec2 p,float s,float w){ vec2 q=p/s,f=abs(fract(q-.5)-.5)/fwidth(q); return 1.-smoothstep(w-.5,w+.5,min(f.x,f.y)); }
  void main(){ vec2 p=u*uM; float a=max(L(p,.1,.9)*.34,L(p,.02,.5)*.1); vec2 r=min(u,1.-u)*uM; a=max(a+.035,1.-smoothstep(0.,.0025,min(r.x,r.y))); gl_FragColor=vec4(uF,a*uK*(.62+.38*uHell));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }`
}));

/** Vorführung: jede Art neun Sekunden. GRUND = Stellung, aus der die Gelenke schwingen; MITTEL = Ort, von dem die Achsfahrten ausgehen */
const LANG = 9, GRUND = [0, 0.2, 1.35, 0, 1.15, 0], MITTEL = new V(0.29, 0, 0.2), SCHWUNG = [0.8, 0.35, 0.45], HUB = [0.09, 0.18, 0.11], PFEIL = [0.1, -0.1, -0.09];

export const kinematik = {
  ohneKlein: true,
  ring: -0.6,
  ruhe: 0,
  kamera: [umArm(-50, 20, 1.56), umArm(-42, 24, 1.6), umArm(-36, 19, 1.56)],
  dauer: 40,
  async bau(A, k) {
    const g = new THREE.Group(), { F } = A, { el } = k;
    A.B.S.add(g);
    const boden = gitter(RAUM.b, RAUM.t), hinten = gitter(RAUM.t, RAUM.h), seite = gitter(RAUM.b, RAUM.h);
    boden.position.set(RAUM.x + RAUM.b / 2, RAUM.y - RAUM.t / 2, 0.004);
    hinten.rotation.set(Math.PI / 2, Math.PI / 2, 0);
    hinten.position.set(RAUM.x, RAUM.y - RAUM.t / 2, RAUM.h / 2);
    seite.rotation.x = Math.PI / 2;
    seite.position.set(RAUM.x + RAUM.b / 2, RAUM.y, RAUM.h / 2);
    g.add(boden, hinten, seite);

    /* je Achse: Lot von der Greiferspitze zur Wand, Punkt und Spur dort, Pfeil an der Spitze. X fängt die Rückwand auf, Y die Seitenwand, Z der Boden */
    const ringe = Array.from({ length: 6 }, (_, i) => new Ring(g, i)), bahn = new Spur(g, { farbe: farbe('akzent'), breite: 3.4 }),
      achsen = NAME.map((n, i) => {
        const f = farbe('achse' + n), punkt = new THREE.Mesh(new THREE.SphereGeometry(0.008, 20, 16), new THREE.MeshBasicMaterial()), ort = new V();
        punkt.material.color = f; // lebt: folgt Hell und Dunkel
        const D = {
          punkt, spitze: new V(), k: 1,
          lot: new Faden(2, { farbe: f, breite: 1.6, strich: 0.012, matt: true, scharf: true }),
          pfeil: new Faden(2, { farbe: f, breite: 3.4, scharf: true }),
          spur: new Spur(g, { farbe: f, breite: 2, matt: true }),
          schild: A.schilder.neu({
            kap: k, text: [`<b class="ax-${n.toLowerCase()} zahl"></b>`], art: 'kurz wert', still: true, seite: ['o', 'o', 'u'][i],
            ort: () => ort.lerpVectors(A.arm.spitze, punkt.position, 0.62),
            da: () => +(A.regie.quer || A.schilder.passt(D.schild)) // Handy: Ragt das Schild aus dem Bild, läge es sonst auf dem Text
          })
        };
        g.add(punkt, D.lot, D.pfeil);
        return D;
      });
    const winkelSchild = A.schilder.neu({ kap: k, text: ['<b class="zahl"></b>'], art: 'kurz wert', still: true, seite: 'r', ort: () => ringe[gelenk].griff, da: () => +(art === VOR) });
    for (const s of [winkelSchild, ...achsen.map((D) => D.schild)]) s.t.removeAttribute('data-en');

    /* art = was gerade gerechnet wird · griff = was die Hand hält · frisch = Greifer steht am Ziel, ab hier zeichnet die Spur · nah = der Arm steht in der Haltung der inversen Kinematik */
    let art = VOR, griff = null, frisch = true, nah = false, gelenk = 0, achse = 0, uhr = 0, seit = -99, bis = -99, soll = [...GRUND], versatz = 0;
    const ziel = MITTEL.clone(), ort = MITTEL.clone(), start = new V(), tv = new V(), halb = new V(), tasten = [0, 0], ebene = new THREE.Plane();
    const leere = () => [bahn, ...achsen.map((D) => D.spur)].forEach((s) => { s.P.length = 0; });
    const waehle = (n) => {
      if (art === n) return;
      art = n;
      frisch = false;
      leere();
      if (n === VOR) soll = [...F.q];
      else ziel.copy(A.arm.spitze);
    };
    const fasse = (n) => {
      waehle(n);
      seit = A.zeit;
      bis = -99;
    };
    const erreichbar = (p) => F.klemme(tv.copy(p)).distanceToSquared(p) < 1e-10;
    /** Ziel auf der Achse verschieben: Am Rand des Arbeitsraums endet die Linie, sie biegt nicht ab */
    const schiebe = (i, w) => {
      const a = start.getComponent(i);
      if (!erreichbar(ziel.copy(start).setComponent(i, w))) {
        let ok = 0, zu = 1;
        for (let n = 0; n < 12; n++) {
          const m = (ok + zu) / 2;
          if (erreichbar(ziel.setComponent(i, a + (w - a) * m))) ok = m;
          else zu = m;
        }
        ziel.setComponent(i, a + (w - a) * ok);
      }
    };
    const px = (p) => { const s = A.griffe.px(p); return [s.x, s.y]; };
    /** Winkel, den der Zeiger am Ring i zeigt. Sieht man auf den Ring, gilt der Schnitt mit seiner Ebene; von der Seite zählt der Weg entlang der Tangente im Bild */
    const amRing = (i) => {
      const R = ringe[i], q = A.arm.q[i], S = A.griffe.strahl, mx = A.maus.ex, my = A.maus.ey;
      R.lege(A.arm.M, q);
      S.setFromCamera({ x: mx / innerWidth * 2 - 1, y: 1 - my / A.regie.Hv * 2 }, A.B.K);
      if (Math.abs(S.ray.direction.dot(R.z)) > 0.3 && S.ray.intersectPlane(ebene.setFromNormalAndCoplanarPoint(R.z, R.o), tv)) {
        tv.sub(R.o);
        return tv.length() < RADIUS[i] * 0.3 ? q : winkelnah(Math.atan2(tv.dot(R.y), tv.dot(R.x)), q);
      }
      const a = px(R.punkt(q, tv)), b = px(R.punkt(q + 0.02, tv)), tx = (b[0] - a[0]) / 0.02, ty = (b[1] - a[1]) / 0.02;
      return q + klemm(((mx - a[0]) * tx + (my - a[1]) * ty) / Math.max(tx * tx + ty * ty, 900), -0.35, 0.35);
    };
    ringe.forEach((R, i) => A.griffe.neu({
      kap: k, name: [`Gelenk ${i + 1} drehen`, `Turn joint ${i + 1}`], art: 'punkt', mass: 34, ort: () => R.griff,
      beginn: () => {
        fasse(VOR);
        soll = [...F.q];
        gelenk = i;
        versatz = null;
        griff = 'halten';
        leere();
      },
      zieh: () => {
        seit = A.zeit;
        griff = 'ring';
      },
      ende: () => { griff = null; },
      taste: (a, b) => {
        fasse(VOR);
        gelenk = i;
        tasten[0] = a + b;
      }
    }));
    A.griffe.neu({
      kap: k, name: ['Greiferspitze an ein Ziel ziehen', 'Drag the gripper tip to a target'], mass: 58, ort: () => A.arm.spitze,
      beginn: () => {
        fasse(INVERS);
        start.copy(A.arm.spitze);
        ziel.copy(start);
        griff = 'halten';
      },
      zieh: () => {
        seit = A.zeit;
        griff = 'ort';
      },
      ende: () => { griff = null; },
      taste: (a, b) => {
        fasse(INVERS);
        tasten[0] = a;
        tasten[1] = b;
      }
    });
    achsen.forEach((D, i) => A.griffe.neu({
      kap: k, name: [`Entlang ${NAME[i]} schieben`, `Slide along ${NAME[i]}`], art: 'punkt kin-' + 'xyz'[i], mass: 38, ort: () => D.spitze,
      beginn: () => {
        fasse(GERADE);
        achse = i;
        F.klemme(start.copy(A.arm.spitze));
        ziel.copy(start);
        griff = 'halten';
        leere();
      },
      zieh: (dx, dy) => {
        seit = A.zeit;
        const w = start.getComponent(i), a = px(start), b = px(tv.copy(start).setComponent(i, w + 0.05)), tx = (b[0] - a[0]) / 0.05, ty = (b[1] - a[1]) / 0.05;
        schiebe(i, w + klemm((dx * tx + dy * ty) / Math.max(tx * tx + ty * ty, 1e4), -0.6, 0.6));
      },
      ende: () => { griff = null; },
      taste: (a, b) => {
        fasse(GERADE);
        achse = i;
        if (!tasten[0]) F.klemme(start.copy(ziel));
        tasten[0] = a + b;
      }
    }));

    const fuehrevor = (d) => {
      uhr += d;
      const s = uhr % LANG, n = Math.floor(s / 3);
      waehle(Math.floor(uhr / LANG) % 3);
      if (art === VOR) {
        gelenk = n;
        soll = [...GRUND];
        soll[n] += Math.sin(s % 3 / 3 * U2) * SCHWUNG[n];
      } else if (art === INVERS) ziel.set(0.29 + 0.07 * Math.sin(s * 0.9), 0.2 * Math.sin(s * 0.7), 0.22 + 0.1 * Math.sin(s * 1.4));
      else {
        achse = n;
        ziel.copy(MITTEL).setComponent(n, MITTEL.getComponent(n) + Math.sin(sanft(s % 3 / 3) * U2) * HUB[n]);
      }
    };
    const vorwaerts = (d, q) => {
      nah = false;
      ort.copy(A.arm.spitze);
      if (griff === 'ring') {
        const w = amRing(gelenk);
        versatz ??= q[gelenk] - w; // gegriffen wird selten genau die Mitte des Punkts
        soll[gelenk] = w + versatz;
      } else if (tasten[0]) soll[gelenk] += tasten[0] * d * 0.7;
      soll[gelenk] = klemm(soll[gelenk], ...GRENZE[gelenk]);
      const n = naehere(q, soll, d, griff ? 3 : 2), p = platz(n);
      if (p >= 0 || p >= platz(q)) return n; // Steht er schon zu eng, geht es nur zurück ins Freie
      soll = [...q];
      return q;
    };
    const fuehre = (dt, q) => {
      if (F.stopp) return null;
      const d = Math.min(dt, 0.05), allein = !griff && (A.zeit < bis || (A.zeit - seit > LANG && A.selbst(3)));
      F.zw = nah ? 0 : drehung(A.arm.M);
      if (allein) fuehrevor(d);
      else if (tasten[0] || tasten[1]) seit = A.zeit;
      if (art === VOR) return vorwaerts(d, q);
      if (griff === 'ort') { // in jedem Bild neu: Die Kamera rollt noch aus, die Spitze bleibt trotzdem unter dem Zeiger
        const p = zeigerAmArm(A, start, tv);
        if (p) ziel.copy(p);
      } else if (!allein && art === INVERS) {
        ziel.addScaledVector(tv.setFromMatrixColumn(A.B.K.matrixWorld, 0).setZ(0).normalize(), tasten[0] * d * 0.14);
        ziel.z += tasten[1] * d * 0.14;
      } else if (!allein && tasten[0]) schiebe(achse, ziel.getComponent(achse) + tasten[0] * d * 0.12);
      F.klemme(ziel);
      if (!nah) ort.copy(A.arm.spitze);
      ort.lerp(ziel, 1 - Math.exp(-(allein ? art === GERADE ? 11 : 4 : 14) * d));
      const z = ik(ort, q, 0), n = naehere(q, z, d, 2.4);
      nah ||= z.every((x, i) => Math.abs(x - q[i]) < 0.05);
      if (!frisch && ort.distanceTo(ziel) < 0.012) {
        frisch = true;
        leere();
      }
      return nah ? z : n;
    };

    const winkel = [...el.querySelectorAll('[data-w]')], werte = [...el.querySelectorAll('[data-xyz]')], wahl = [...el.querySelectorAll('[data-tu="art"]')];
    let letzt = 0;
    return {
      gruppe: g,
      fuehrt: true,
      teile: {},
      haelt: () => !!griff || A.regie.zieht || A.zeit - seit < 6 || !A.selbst(3),
      tu: {
        /* Taste: Diese Art läuft einmal, auch bei „weniger Bewegung“ und in der Pause */
        art: (b) => {
          uhr = b.dataset.n * LANG;
          seit = -99;
          bis = A.zeit + LANG - 0.1;
        }
      },
      an() {
        uhr = 0;
        seit = bis = -99;
        griff = null;
        tasten.fill(0);
        F.entwirre();
        soll = [...F.q];
        ziel.copy(A.arm.spitze);
        nah = false;
        leere();
        F.eigen = fuehre;
      },
      aus() {
        griff = null;
        tasten.fill(0);
      },
      bild({ e, t, dt }) {
        g.visible = e > 0.01;
        if (!g.visible) return;
        const s = A.arm.spitze, { q, M } = A.arm, malt = art === VOR || frisch, d = dt || 0.016;
        for (const m of [boden, hinten, seite]) m.material.uniforms.uK.value = e;
        ringe.forEach((R, i) => R.bild(M, q[i], e, art === VOR && i === gelenk, d));
        if (malt) bahn.dazu(s);
        bahn.bild(e);
        achsen.forEach((D, i) => {
          const p = D.punkt.position.copy(s).setComponent(i, WAND[i]);
          D.lot.setze([p, s]).U.uK.value = e * 0.8;
          if (malt) D.spur.dazu(p);
          D.spur.bild(e * 0.8);
          D.spitze.copy(s).setComponent(i, s.getComponent(i) + PFEIL[i]);
          D.k = nach(D.k, art === GERADE && i !== achse ? 0.35 : 1, 8, d);
          D.pfeil.setze([s, D.spitze]).U.uK.value = e * D.k;
        });
        if (el.dataset.art !== String(art)) {
          el.dataset.art = art;
          wahl.forEach((b, i) => b.setAttribute('aria-pressed', String(i === art)));
        }
        if (t - letzt < 0.07 && t >= letzt) return; // Zahlen links und im Bild zählen im selben Takt
        letzt = t;
        winkel.forEach((x, i) => {
          setze(x, grad(q[i]));
          x.parentElement.classList.toggle('an', art === VOR && i === gelenk);
        });
        werte.forEach((x, i) => {
          const w = zahl(s.getComponent(i) * 1000) + '\u00a0mm'; // die Einheit steht an jedem Wert (User 2026-12-31)
          setze(x, w);
          setze(achsen[i].schild.t.firstElementChild, `${NAME[i]} ${w}`);
          x.parentElement.classList.toggle('an', art === GERADE && i === achse);
        });
        setze(winkelSchild.t.firstElementChild, `J${gelenk + 1} ${grad(q[gelenk])}`);
        /* Kommt eine Pfeilspitze dem Winkel neben seinem Griff zu nah, rückt er unter den Griff */
        const px = (p) => tv.copy(p).project(A.B.K).multiply(halb.set(innerWidth / 2, innerHeight / 2, 0)).clone(), am = px(ringe[gelenk].griff), eng = winkelSchild.seite === 'u' ? 1.5 : 1;
        winkelSchild.seite = achsen.some((D) => {
          const d = px(D.spitze).sub(am);
          return d.x > 0 && d.x < 150 * eng && Math.abs(d.y) < 34 * eng;
        }) ? 'u' : 'r';
      }
    };
  }
};
