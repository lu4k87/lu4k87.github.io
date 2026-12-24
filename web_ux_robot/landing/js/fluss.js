// Befehlsfluss: Lichtpuls läuft vom Gerät über die sieben Prüfungen zum Arm
import * as THREE from 'three';
import { farbe, uni, MASS } from './buehne.js';
import { RUHE } from './auftritt.js';
import { klemm, stufe } from './hilfe.js';
const DAUER = 1.15;
function bahn(a, b, breite) {
  const g = new THREE.PlaneGeometry(b - a, breite);
  g.translate((a + b) / 2, 0, 0);
  const U = {
    uF: { value: farbe('akzent') },
    uA: { value: a },
    uB: { value: b },
    uP: { value: [-1, -1, -1] },
    uGr: { value: 0.12 },
    uHell: uni.uHell
  };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: U,
    vertexShader: 'varying vec3 p; void main(){ p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 p; uniform vec3 uF; uniform float uA,uB,uP[3],uGr,uHell; void main(){ float l=(uB-p.x)/(uB-uA); float k=uGr; for(int i=0;i<3;i++){ if(uP[i]<0.) continue; float d=uP[i]*1.35-l; k+=(d>0.?exp(-d*7.):exp(d*60.))*1.9*step(uP[i],.999); } gl_FragColor=vec4(uF*mix(1.6*max(k,.5),1.,uHell),clamp(k,0.,1.));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }`
  }));
  m.position.z = 0.0012;
  m.rotation.z = RUHE;
  m.renderOrder = 2;
  m.userData.U = U;
  return m;
}
export class Fluss {
  constructor(A) {
    this.A = A;
    const M = MASS, B = A.B;
    this.aussen = bahn(M.auA + 0.004, 0.822, 0.0022);
    this.innen = bahn(0.085, M.innen - 0.006, 0.0022);
    B.buehne.add(this.aussen, this.innen);
    this.pulse = [];
    this.warten = 0;
    this.dauer = 0;
    this.stufe = new Float32Array(7);
    this.fest = new Float32Array(7);
    this.sperre = -1;
    this.grund = 0.35;
    this.w = RUHE;
  }
  /** Richtung, aus der die Befehle kommen (Winkel des Platzes); ohne Angabe: der vordere Platz */
  richte(w = RUHE) {
    if (w === this.w) return;
    this.w = w;
    this.aussen.rotation.z = this.innen.rotation.z = w;
  }
  /** ein Befehl; bis = Prüfung, an der er hängen bleibt (-1 = geht durch) */
  puls(bis = -1) { if (this.pulse.length < 3) this.pulse.push({ t: 0, bis }); }
  /** laufende Eingabe: k 0…1 */
  strom(k) { this.dauer = k; }
  bild(dt, t) {
    this.warten -= dt;
    if (this.dauer > 0.05 && this.warten <= 0) {
      this.puls();
      this.warten = 0.55;
    }
    this.dauer = 0;
    for (const p of this.pulse) p.t += dt / DAUER;
    this.pulse = this.pulse.filter((p) => p.t < (p.bis >= 0 ? 1.6 : 1.25));
    const B = this.A.B, a = this.aussen.userData.U.uP.value, i = this.innen.userData.U.uP.value;
    let g1 = 0, g2 = 0;
    for (let k = 0; k < 3; k++) {
      const p = this.pulse[k];
      a[k] = p ? klemm(p.t / 0.18, 0, 1) : -1;
      i[k] = p && p.t > 0.72 && p.bis < 0 ? klemm((p.t - 0.72) / 0.28, 0, 1) : -1;
      if (p) {
        g2 += stufe(p.t, 0.12, 0.2) * (1 - stufe(p.t, 0.3, 0.7));
        if (p.bis < 0) g1 += stufe(p.t, 0.6, 0.72) * (1 - stufe(p.t, 0.8, 1.15));
      }
    }
    // sieben Prüfungen nacheinander, beginnend am aktiven Platz
    const start = Math.floor((((this.w % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2 / 7));
    for (let n = 0; n < 7; n++) {
      let k = 0;
      for (const p of this.pulse) {
        if (p.bis >= 0 && n > p.bis) continue;
        const an = 0.18 + n * 0.075;
        k = Math.max(k, stufe(p.t, an, an + 0.05) * (p.bis === n ? 1 : 1 - stufe(p.t, an + 0.16, an + 0.6)));
      }
      k = Math.max(k, this.fest[n]);
      this.stufe[n] += (k - this.stufe[n]) * Math.min(1, dt * 22);
      const s = B.pruef[(start + n) % 7].userData;
      s.l.material.uniforms.uK.value = 0.04 + this.stufe[n] * 1.1;
      s.l.material.uniforms.uGrundk.value = 1;
      s.m.userData.u.uPuls.value = this.stufe[n] * 0.035;
      s.n = n;
    }
    const f1 = B.fuge1.material.uniforms, f2 = B.fuge2.material.uniforms;
    f1.uK.value = 1;
    f2.uK.value = 1;
    f1.uGrundk.value = this.grund + Math.min(0.65, g1 * 0.6);
    f2.uGrundk.value = this.grund + Math.min(0.65, g2 * 0.6);
    f1.uBreit.value = f2.uBreit.value = 0.7;
    f1.uKopf.value = -t * 0.5;
    f2.uKopf.value = t * 0.42 + 2;
  }
}
