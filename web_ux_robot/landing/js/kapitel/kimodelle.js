// „3 KI-Modelle zur Wahl“ (User 2026-12-30, KI:A): Das gewählte Modell steht groß neben dem Arm, die beiden anderen klein dahinter; ein Klick holt sie nach vorn.
// Von der gewählten Kugel läuft ein Licht zum Sockel des Roboters. Namen und Sätze: tools/landing/texte.py (was, ki)
import * as THREE from 'three';
import { farbe } from '../buehne.js';
import { Faden } from '../faden.js';
import { RUHIG, klemm, nach } from '../hilfe.js';
import { schein, V } from './helfer.js';

/** Sekunden, bis von selbst das nächste Modell nach vorn kommt; alle drei passen in die Zeit einer Zahl (was.js, STEHT) */
const JE = 3.6;
const RADIUS = 0.05, PUNKTE = 48;
/** Hier trifft das Licht auf die Seite des Sockels: rechts, nach vorn, hoch (m) aus Sicht des Betrachters */
const SOCKEL = [-0.052, 0.045, 0.035];
/** Plätze aus Sicht des Betrachters: rechts, nach vorn, hoch (m), Größe. Der erste gehört dem gewählten Modell */
const PLATZ = [[-0.53, 0.16, 0.53, 1.95], [-0.70, -0.1, 0.735, 0.9], [-0.33, -0.1, 0.735, 0.9]];

/** Zeichen der Seite (Symbol z-…) als weißes Bild mit Deckung; der Rechner ist eine Strichzeichnung, die Marken sind Flächen */
function zeichenbild(A, name) {
  const s = document.getElementById('z-' + name), c = Object.assign(document.createElement('canvas'), { width: 256, height: 256 }), t = new THREE.CanvasTexture(c), b = new Image(),
    stil = name === 'rechner' ? 'fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"' : 'fill="#fff"';
  b.onload = () => {
    c.getContext('2d', { willReadFrequently: true }).drawImage(b, 8, 8, 240, 240);
    t.needsUpdate = A.schmutz = true;
  };
  b.src = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="${s.getAttribute('viewBox')}" ${stil}>${s.innerHTML}</svg>`);
  t.anisotropy = 8;
  return t;
}

/** Glaskugel mit Zeichen: Rückwand, leuchtender Kern (nur gewählt), Zeichen, Vorderseite mit Lichtfenster und Gegenschein */
class Kugel {
  constructor(A, zeichen, geo) {
    this.g = new THREE.Group();
    this.ort = this.g.position;
    this.uAn = { value: 0 };
    const neutral = farbe('text'), u = { uAn: this.uAn, uAi: { value: farbe('ai') } }, kopf = 'uniform float uAn; uniform vec3 uAi;', r = RADIUS,
      teil = (form, frag, ordnung, o = {}) => schein(form, frag, { farbe: neutral, ordnung, ...o, u: { ...u, ...o.u }, kopf: kopf + (o.kopf || '') });
    this.kern = teil(new THREE.PlaneGeometry(2 * r, 2 * r), 'float d=length(u-.5)*2.; c=uAi; a=uAn*.62*exp(-d*d*3.2)*smoothstep(1.,.8,d);', 5);
    this.bild = teil(new THREE.PlaneGeometry(1.02 * r, 1.02 * r), 'a=texture2D(uZeichen,u).a;', 6, { u: { uZeichen: { value: zeichenbild(A, zeichen) } }, kopf: 'uniform sampler2D uZeichen;' });
    this.teile = [
      teil(geo, 'float f=pow(1.-abs(dot(n,v)),2.2); c=mix(uF,uAi,.35+.65*uAn); a=(.05+.22*f+.10*uAn)*mix(1.,1.5,uHell);', 4, { seite: THREE.BackSide }),
      this.kern,
      this.bild,
      teil(geo, `float f=pow(1.-abs(dot(n,v)),3.), k=length(n.xy);
      vec2 q=vec2(n.x+.42,n.y-.50), s=vec2(q.x*.82+q.y*.57,-q.x*.57+q.y*.82);
      float l=smoothstep(.23,.13,abs(s.x))*smoothstep(.12,.05,abs(s.y))*.62, g=smoothstep(.70,.86,k)*smoothstep(.985,.92,k)*smoothstep(.55,1.,dot(normalize(n.xy+1e-4),vec2(.68,-.73)))*.45;
      c=mix(mix(uF,uAi,.30+.70*uAn),vec3(1.),clamp(l*1.6+g,0.,1.)); a=(.62*f+l+g)*mix(1.,1.45,uHell);`, 7, { seite: THREE.FrontSide })
    ];
    this.g.add(...this.teile);
  }
  bild3d(kamera, k) {
    for (const m of this.teile) m.material.uniforms.uK.value = k;
    this.kern.quaternion.copy(kamera.quaternion);
    this.bild.quaternion.copy(kamera.quaternion);
  }
}

/** modelle: je [Zeichen, Name, [Satz deutsch, englisch]] · da(): wie weit die Zahl gerade zu sehen ist · geklickt(): Besucher hat ein Modell gewählt */
export class KiModelle {
  constructor(A, k, g, modelle, da, geklickt) {
    this.A = A;
    this.da = da;
    this.wahl = 0;
    this.seit = 0;
    this.hand = this.war = false;
    this.g = new THREE.Group();
    g.add(this.g);
    this.linie = new Faden(PUNKTE, { farbe: farbe('ai'), breite: 2.2, schweif: 0.1, grundk: 0.42 });
    this.P = Array.from({ length: PUNKTE }, () => new V());
    this.zug = new V();
    this.sockel = new V();
    this.g.add(this.linie);
    const geo = new THREE.SphereGeometry(RADIUS, 64, 40), v = new V();
    this.K = modelle.map(([zeichen, name, satz], i) => {
      const q = new Kugel(A, zeichen, geo);
      this.g.add(q.g);
      q.griff = A.griffe.neu({
        kap: k,
        art: 'knopf leer',
        name: [`${name} wählen`, `Choose ${name}`],
        ort: () => q.ort,
        an: () => da() > 0.5,
        klick: () => {
          this.hand = true;
          this.waehle(i);
          geklickt();
        }
      });
      q.schild = A.schilder.neu({
        kap: k,
        still: true,
        art: 'ki',
        rang: 5,
        text: satz.map((s) => `<b>${name}</b><span class="ki-satz">${s}</span>`),
        ort: () => v.copy(q.ort).setZ(q.ort.z + (i === this.wahl ? -1 : 1) * (RADIUS * q.lage[3] + 0.004)),
        da
      });
      return q;
    });
  }
  waehle(i) {
    this.wahl = i;
    this.seit = this.A.zeit;
  }
  bild(dt, t, e) {
    const { A, K } = this, d = this.da(), k = d * e, B = A.B.K, R = A.regie;
    if (d < 0.05) {
      this.hand = this.war = false;
      this.wahl = 0;
    } else if (!this.war) {
      this.war = true;
      this.seit = A.zeit;
    }
    this.g.visible = k > 0.01;
    if (!this.g.visible) return;
    if (!this.hand && A.zeit - this.seit > JE && A.selbst(5)) this.waehle((this.wahl + 1) % K.length);
    const w = Math.atan2(B.position.y, B.position.x), c = Math.cos(w), s = Math.sin(w),
      eng = klemm(R.frei.w / R.Hv / 1.4, 0.62, 1), // schmale Fläche neben dem Text: näher am Arm
      jePixel = R.Hv / (2 * Math.tan(B.fov * Math.PI / 360));
    K.forEach((q, i) => {
      const P = PLATZ[(i - this.wahl + K.length) % K.length], an = +(i === this.wahl);
      q.lage = q.lage && !RUHIG ? q.lage.map((x, j) => nach(x, P[j], 4.5, dt || 1)) : [...P];
      const [x, vor, z, gross] = q.lage;
      q.ort.set(c * vor - s * x * eng, s * vor + c * x * eng, z + (RUHIG ? 0 : 0.006 * Math.sin(t * 1.1 + i * 2)));
      q.g.scale.setScalar(gross);
      q.uAn.value = nach(q.uAn.value, an, 6, dt || 1);
      q.bild3d(B, k);
      const px = Math.max(44, Math.round(2.1 * RADIUS * gross * jePixel / B.position.distanceTo(q.ort)));
      if (px !== q.px) q.griff.b.style.setProperty('--mass', (q.px = px) + 'px');
      if (an !== q.an) {
        q.an = an;
        q.schild.el.classList.toggle('an', !!an);
        q.schild.seite = an ? 'u' : 'o';
        q.griff.b.setAttribute('aria-pressed', String(!!an));
      }
    });
    this.licht(K[this.wahl], c, s, eng, k);
  }
  /** Bogen vom Rand der gewählten Kugel zum Sockel: erst zur Seite, am Schild vorbei, dann hinunter */
  licht(q, c, s, eng, k) {
    const x = -0.2 * eng;
    this.zug.set(-s * x, c * x, q.ort.z);
    this.sockel.set(c * SOCKEL[1] - s * SOCKEL[0], s * SOCKEL[1] + c * SOCKEL[0], SOCKEL[2]);
    const von = klemm(RADIUS * q.lage[3] / (2 * q.ort.distanceTo(this.zug)), 0, 0.6);
    this.P.forEach((p, i) => {
      const n = von + (1 - von) * i / (PUNKTE - 1), m = 1 - n;
      p.set(0, 0, 0).addScaledVector(q.ort, m * m).addScaledVector(this.zug, 2 * m * n).addScaledVector(this.sockel, n * n);
    });
    const { U, laenge } = this.linie.setze(this.P);
    U.uK.value = k * q.uAn.value;
    U.uKopf.value = RUHIG ? -1 : (this.A.zeit - this.seit) / 1.8 % 1 * laenge;
  }
}
