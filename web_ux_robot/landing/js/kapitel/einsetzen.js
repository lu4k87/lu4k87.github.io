// Fenster „Standard“ der Gesamtübersicht: Der Arm setzt Würfel, Quader und Zylinder nacheinander in die Schablone im runden Tisch, danach von vorn.
// Alles hängt an schritt(dt): ohne Zeit steht die Szene still, mitten in der Bewegung, und läuft später genau dort weiter.
import * as THREE from 'three';
import { farbe } from '../buehne.js';
import { HEIM, Fuehrung } from '../fuehrung.js';
import { nach } from '../hilfe.js';
import { SITZ, START, FORM, ausschnitt, lochRand } from '../schablone.js';
import { baueTeile } from '../teile.js';
import { V } from './helfer.js';

/** Oberseite des runden Tischs (tools/landing/rundtisch.mjs, OBEN) · Reisehöhe der Greiferspitze (m) */
const TISCH = -0.004, REISE = 0.15;
/** Tempo (m/s) quer, beim Senken und beim Heben · Pause mit gefüllter Schablone (s) */
const QUER = 0.62, SENKEN = 0.30, HEBEN = 0.42, SCHAU = 1.6;

export class Einsetzen {
  constructor(A, arm) {
    const g = this.g = new THREE.Group(), loch = new THREE.Group(), stoff = (c, r, m) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }),
      boden = stoff('#3a4048', 0.6, 0.2), wand = stoff('#8d949c', 0.38, 0.85);
    this.arm = arm;
    this.F = new Fuehrung(arm);
    this.t = 0;
    this.teile = baueTeile(farbe('akzent'));
    this.S = Object.entries(FORM).map(([n, f]) => {
      const s = ausschnitt(f, boden, wand, A.B.sonne.position, 0.006), t = this.teile[n], [x, y, w] = START[n];
      loch.add(...s.alle);
      t.p.set(x, y, TISCH);
      t.w = w;
      t.da = t.soll = 1;
      g.add(t.m);
      return { n, ...s, k: 0 };
    });
    loch.position.z = TISCH;
    g.add(loch);
    this.schritt(0);
  }
  /** Löcher in die gebackene Tischplatte der Welt w: nur ihre Oberseite, die Unterseite bleibt zu */
  static oeffne(w) {
    w.g.traverse(({ material: m }) => {
      if (!m || m.transparent || m.map) return;
      const vorher = m.onBeforeCompile, name = m.customProgramCacheKey();
      m.onBeforeCompile = (s, R) => {
        vorher(s, R);
        s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `if(abs(vWe.z-(${TISCH}))<.002){ float d=${lochRand('vWe.xy')}; diffuseColor.a*=clamp(d/max(fwidth(d),1e-6)+.5,0.,1.); if(diffuseColor.a<=0.) discard; }\n #include <color_fragment>`);
      };
      m.alphaToCoverage = true; // glatte Kante wie bei einem echten Netz
      m.customProgramCacheKey = () => name + '|schablone';
    });
  }
  sitzt(n) { return this.teile[n] !== this.F.teil && this.teile[n].p.z < TISCH - 0.001; }
  /** Eine Runde als eine Strecke: je Teil hin, senken, greifen, heben, zur Schablone, einsetzen, heben; am Ende zurück in die Ruhelage */
  runde() {
    const { F, teile } = this, L = [];
    for (const n in FORM) {
      const t = teile[n], [x, y, w] = START[n], [sx, sy, sw, sz] = SITZ[n], von = new V(x, y, TISCH + t.h + 0.001), auf = new V(sx, sy, TISCH + sz + t.h);
      L.push(
        { p: von.clone().setZ(REISE), w, tempo: QUER },
        { p: von, tempo: SENKEN, tu: () => F.greife(t), warte: 0.12 },
        { p: von.clone().setZ(REISE), tempo: HEBEN },
        { p: auf.clone().setZ(REISE), w: sw, tempo: QUER },
        {
          p: auf, tempo: SENKEN, warte: 0.12,
          tu: () => {
            F.loese();
            t.p.set(sx, sy, TISCH + sz);
            t.w = sw;
          }
        },
        { p: auf.clone().setZ(REISE), tempo: HEBEN }
      );
    }
    F.fahre([...L, { p: HEIM, w: 0, tempo: QUER, warte: SCHAU, tu: () => { this.voll = true; } }]);
  }
  schritt(dt) {
    const { F, arm, teile } = this, T = Object.values(teile);
    arm.stelle(F.q); // Der Arm ist in allen Fenstern derselbe
    if (dt && !F.plan) {
      /* Schablone voll: Die Teile lösen sich auf und stehen wieder am Start */
      if (this.voll) for (const n in FORM) teile[n].nach(...START[n].slice(0, 3), TISCH);
      this.voll = false;
      if (T.every((t) => t.da > 0.999 && !t.wohin)) this.runde();
    }
    if (dt) F.schritt(dt);
    this.t += dt;
    for (const t of T) t.schritt(dt, null);
    /* Kontur wie in den Kapiteln der Geräte: ruhig = frei, hell und pulsierend = hier geht es hin, leise = besetzt */
    for (const s of this.S) {
      const k = this.sitzt(s.n) ? 0.1 : F.teil === teile[s.n] ? 0.95 + 0.35 * Math.sin(this.t * 4) : 0.7;
      s.rand.material.uniforms.uK.value = s.k = dt ? nach(s.k, k, 9, dt) : s.k || k;
    }
  }
}
