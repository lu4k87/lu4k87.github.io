// Leuchtlinie mit fester Breite in Bildpunkten (kantenglatt, mit laufendem Licht und Strichmuster)
import * as THREE from 'three';
import { uni } from './buehne.js';
const V = THREE.Vector3;
export const bild = { uBild: { value: new THREE.Vector2(1, 1) } };
export class Faden extends THREE.Mesh {
  /** Striche kürzer als wenige Bildpunkte gehen in eine ruhige Linie über (sonst flimmern sie).
   *  o: farbe (THREE.Color, darf leben) · breite px · strich Meter (0 = durchgezogen) · punkt = Strichpunktlinie wie für Achsen in einer Zeichnung · weich Meter, über die beide Enden auslaufen · schein = nach außen auslaufender Lichtschein statt klarer Kante · tief = verdeckt von Körpern · scharf = zählt für die Tiefenunschärfe, sonst verschwimmt die Linie mit dem Hintergrund */
  constructor(n, o = {}) {
    const g = new THREE.BufferGeometry(),
      A = (k) => new THREE.BufferAttribute(new Float32Array(n * 2 * k), k).setUsage(THREE.DynamicDrawUsage),
      I = [];
    for (let i = 0; i < n - 1; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setAttribute('position', A(3));
    g.setAttribute('vor', A(3));
    g.setAttribute('nachher', A(3));
    const s = A(1), l = A(1);
    for (let i = 0; i < n; i++) {
      s.array[i * 2] = -1;
      s.array[i * 2 + 1] = 1;
    }
    g.setAttribute('seite', s);
    g.setAttribute('lauf', l);
    g.setIndex(I);
    const U = {
      uF: { value: o.farbe || new THREE.Color('#2ee6c8') },
      uBreite: { value: o.breite || 2.4 },
      uK: { value: 1 },
      uVon: { value: 0 },
      uBis: { value: 1e3 },
      uKopf: { value: -1 },
      uSchweif: { value: o.schweif || 0.12 },
      uGrundk: { value: o.grundk ?? 1 },
      uStrich: { value: o.strich || 0 },
      uZug: { value: 0 },
      uPunkt: { value: +!!o.punkt },
      uWeich: { value: o.weich || 0 },
      uSchein: { value: +!!o.schein },
      uMatt: { value: +!!o.matt }, // ohne Leuchten im dunklen Licht
      uLang: { value: 0 },
      uZiel: { value: 1 }
    };
    super(g, new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: !!o.scharf,
      depthTest: o.tief !== false,
      side: THREE.DoubleSide,
      uniforms: { ...U, ...bild, uHell: uni.uHell },
      vertexShader: `attribute vec3 vor,nachher; attribute float seite,lauf; uniform vec2 uBild; uniform float uBreite; varying float vS,vL,vB;
      void main(){ mat4 M=projectionMatrix*modelViewMatrix; vec4 p=M*vec4(position,1.),a=M*vec4(vor,1.),b=M*vec4(nachher,1.); vec2 A=a.xy/max(a.w,.01)*uBild,B=b.xy/max(b.w,.01)*uBild; vec2 d=B-A; float l=length(d); d=l>1e-4?d/l:vec2(1.,0.); float w=uBreite+1.5; p.xy+=vec2(-d.y,d.x)*seite*w/uBild*p.w; gl_Position=p; vS=seite*w*.5; vL=lauf; vB=uBreite*.5; }`,
      fragmentShader: `uniform vec3 uF; uniform float uK,uVon,uBis,uKopf,uSchweif,uGrundk,uStrich,uZug,uPunkt,uWeich,uSchein,uMatt,uLang,uHell; varying float vS,vL,vB; void main(){ if(vL<uVon||vL>uBis) discard; float q=vS/vB,a=uSchein>.5?exp(-q*q*4.)*(1.-smoothstep(.8,1.,abs(q))):1.-smoothstep(vB-.5,vB+.7,abs(vS)); if(uStrich>0.){ float x=(vL-uZug)/uStrich,m=fract(x),e=fwidth(x),st=uPunkt>.5?smoothstep(.0,.04,m)*(1.-smoothstep(.66,.70,m))+smoothstep(.80,.83,m)*(1.-smoothstep(.87,.90,m)):smoothstep(0.,max(.08,e),m)*(1.-smoothstep(.59-max(.04,e*.5),.59+max(.04,e*.5),m)); a*=mix(st,uPunkt>.5?.74:.55,smoothstep(.2,.5,e)); } if(uWeich>0.) a*=smoothstep(0.,uWeich,vL)*smoothstep(0.,uWeich,uLang-vL); float k=uGrundk; if(uKopf>-.5){ float d=uKopf-vL; k+=(d>0.?exp(-d/uSchweif):exp(d/.006))*1.8; } a*=uK*min(1.,k); if(a<.003) discard; gl_FragColor=vec4(uF*mix(mix(1.35*max(1.,k),.85,uMatt),.95,uHell),a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`
    }));
    this.U = U;
    this.n = n;
    this.frustumCulled = false;
    this.renderOrder = o.ordnung ?? 6;
    this.laenge = 0;
  }
  setze(P) {
    const g = this.geometry.attributes, m = Math.min(P.length, this.n);
    let l = 0;
    for (let i = 0; i < this.n; i++) {
      const k = Math.min(i, m - 1), p = P[k], a = P[Math.max(0, k - 1)], b = P[Math.min(m - 1, k + 1)];
      if (i && i < m) l += p.distanceTo(P[k - 1]);
      for (let s = 0; s < 2; s++) {
        const j = i * 2 + s;
        g.position.setXYZ(j, p.x, p.y, p.z);
        g.vor.setXYZ(j, a.x, a.y, a.z);
        g.nachher.setXYZ(j, b.x, b.y, b.z);
        g.lauf.array[j] = l;
      }
    }
    for (const n of ['position', 'vor', 'nachher', 'lauf']) g[n].needsUpdate = true;
    this.laenge = this.U.uLang.value = l;
    return this;
  }
}
/** Kreis um die z-Achse als Punktliste */
export const kreis = (r, z = 0, n = 96, a = 0, b = Math.PI * 2, m = new V()) => Array.from({ length: n }, (_, i) => {
  const w = a + (b - a) * i / (n - 1);
  return new V(m.x + Math.cos(w) * r, m.y + Math.sin(w) * r, m.z + z);
});
