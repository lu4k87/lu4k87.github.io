// Befehlsfluss: Lichtpuls läuft vom Gerät zum Arm; die sieben Prüfungen leuchten, wo ein Kapitel sie erklärt
import * as THREE from 'three';
import { farbe, uni, MASS } from './buehne.js';
import { RUHE } from './auftritt.js';
import { klemm } from './hilfe.js';
const DAUER = 1.15;
function bahn(a, b, breite) {
  const g = new THREE.PlaneGeometry(b - a, breite);
  g.translate((a + b) / 2, 0, 0);
  const U = {
    uF: { value: farbe('akzent') },
    uA: { value: a },
    uB: { value: b },
    uP: { value: [-1, -1, -1] },
    uHell: uni.uHell
  };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: U,
    vertexShader: 'varying vec3 p; void main(){ p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 p; uniform vec3 uF; uniform float uA,uB,uP[3],uHell; void main(){ float l=(uB-p.x)/(uB-uA); float k=0.; for(int i=0;i<3;i++){ if(uP[i]<0.) continue; float d=uP[i]*1.35-l; k+=(d>0.?exp(-d*7.):exp(d*60.))*1.9*step(uP[i],.999); } gl_FragColor=vec4(uF*mix(1.6*max(k,.5),1.,uHell),clamp(k,0.,1.));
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
    /* Fugen des Drehrings: ruhige, feine Linien ohne laufendes Licht */
    for (const [f, k] of [[B.fuge1, 0.012], [B.fuge2, 0.07]]) {
      const u = f.material.uniforms;
      u.uK.value = 1;
      u.uBreit.value = 0;
      u.uGrundk.value = k;
    }
    this.pulse = [];
    this.warten = 0;
    this.dauer = 0;
    this.stufe = new Float32Array(7);
    this.fest = new Float32Array(7);
    this.sperre = -1;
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
  bild(dt) {
    this.warten -= dt;
    if (this.dauer > 0.05 && this.warten <= 0) {
      this.puls();
      this.warten = 0.55;
    }
    this.dauer = 0;
    for (const p of this.pulse) p.t += dt / DAUER;
    this.pulse = this.pulse.filter((p) => p.t < (p.bis >= 0 ? 1.6 : 1.25));
    const B = this.A.B, a = this.aussen.userData.U.uP.value, i = this.innen.userData.U.uP.value;
    for (let k = 0; k < 3; k++) {
      const p = this.pulse[k];
      a[k] = p ? klemm(p.t / 0.18, 0, 1) : -1;
      i[k] = p && p.t > 0.72 && p.bis < 0 ? klemm((p.t - 0.72) / 0.28, 0, 1) : -1;
    }
    this.aussen.visible = this.innen.visible = !this.A.regie?.kap[this.A.akt]?.leitung; // dort zeigt die Lichtbahn den Weg (kapitel/leitungen.js)
    // sieben Prüfungen, beginnend am aktiven Platz; der Ring leuchtet nur, wo ein Kapitel sie erklärt (fest), sonst blitzte er bei jedem Befehl (User 2026-12-27)
    const start = Math.floor((((this.w % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2 / 7));
    for (let n = 0; n < 7; n++) {
      this.stufe[n] += (this.fest[n] - this.stufe[n]) * Math.min(1, dt * 22);
      const s = B.pruef[(start + n) % 7].userData;
      s.l.material.uniforms.uK.value = this.stufe[n] * 1.1;
      s.l.material.uniforms.uGrundk.value = 1;
      s.m.userData.u.uPuls.value = this.stufe[n] * 0.035;
      s.n = n;
    }
  }
}
