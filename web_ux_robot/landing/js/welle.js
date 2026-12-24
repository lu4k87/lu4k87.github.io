// Lichtwelle über Bühne und Boden: läuft beim Kapitelwechsel vom Arm nach außen und macht dabei ein feines Punktraster sichtbar
import * as THREE from 'three';
import { farbe, uni } from './buehne.js';
import { RUHIG } from './hilfe.js';
const N = 8, DAUER = 4;
export class Welle {
  constructor(A) {
    this.A = A;
    this.n = 0;
    this.bis = -1;
    this.U = {
      uW: { value: Array.from({ length: N }, () => new THREE.Vector4(0, 0, -99, 0)) }, // x, y, Beginn, Stärke
      uF: { value: farbe('akzent') },
      uB: { value: farbe('text') },
      uZeit: uni.uZeit,
      uHell: uni.uHell,
      uWeg: uni.uWeg,
      uDa: uni.uDa
    };
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: this.U,
      vertexShader: 'varying vec2 p; void main(){ p=(modelMatrix*vec4(position,1.)).xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 p; uniform vec4 uW[${N}]; uniform vec3 uF,uB; uniform float uZeit,uHell,uWeg,uDa;
      float raster(vec2 q,float s,float g){ vec2 f=(fract(q/s)-.5)*s; float w=length(fwidth(q))*.7; return (1.-smoothstep(g-w,g+w,length(f)))*(1.-smoothstep(.18,.5,w/s)); } /* Punkte feiner als das Bildraster ausblenden, sonst flimmern sie */
      void main(){ float r=length(p); if(r<uWeg||r>uDa) discard; float flut=0.,kante=0.;
        for(int i=0;i<${N};i++){ float t=uZeit-uW[i].z; if(uW[i].w<=0.||t<0.||t>${DAUER}.) continue; float d=t*.75-length(p-uW[i].xy),a=uW[i].w*(1.-smoothstep(1.2,3.2,t)); flut+=a*(d>0.?exp(-d*9.):exp(d*70.)); kante+=a*exp(-pow(d*90.,2.)); }
        float fein=raster(p,.0125,.0012),k=flut*(.9*fein+.05)+kante*.55;
        vec3 c=mix(uF,uB,clamp(kante*.35+fein*.25,0.,1.))*k*mix(1.7,.35,uHell);
        gl_FragColor=vec4(c*(1.-smoothstep(1.075,1.1,r)*step(r,1.2)),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`
    });
    this.oben = new THREE.Mesh(new THREE.CircleGeometry(1.1, 96), m);
    this.oben.position.z = 0.0025;
    this.unten = new THREE.Mesh(new THREE.RingGeometry(1.1, 3.6, 96, 1), m);
    this.unten.position.z = -0.0485;
    for (const o of [this.oben, this.unten]) {
      o.renderOrder = 3;
      A.B.S.add(o);
    }
  }
  /** Welle ab (x, y); spaet = Sekunden später */
  los(x, y, kraft = 1, spaet = 0) {
    if (RUHIG) return;
    this.U.uW.value[this.n = (this.n + 1) % N].set(x, y, this.A.zeit + spaet, kraft);
    this.bis = this.A.zeit + spaet + DAUER;
  }
  wechsel() {
    this.los(0, 0);
    this.los(0, 0, 0.45, 0.26);
  }
  bild() {
    const { B, zeit } = this.A, an = zeit < this.bis && !B.mitWelt && B.buehne.visible;
    this.oben.visible = an;
    this.unten.visible = an && B.flur.visible;
  }
}
