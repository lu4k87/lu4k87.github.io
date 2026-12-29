// Schweißen an der Spitze des Arms (User 2026-12-28, „Ruhige Glut“): heller Lichtbogen, wenige Funken mit Schwerkraft und Aufprall, Licht auf Tisch und Arm
import * as THREE from 'three';
import { uni } from '../buehne.js';
import { bild } from '../faden.js';
import { misch, nach } from '../hilfe.js';
const V = THREE.Vector3, zuf = (a, b) => a + (b - a) * Math.random(), rad = Math.PI / 180;
/* Funken je Sekunde · Tempo (m/s) · Winkel über dem Tisch · Leben (s) · halbe Dicke (m) · Belichtung (s, Länge des Strichs) · Anteil großer Tropfen */
const JE_SEKUNDE = 34, TEMPO = [0.3, 1.0], STEIL = [15 * rad, 60 * rad], LEBEN = [0.3, 0.7], DICK = 0.0009, STRICH = 0.024, TROPFEN = 0.08;
const N = 96, TISCH = 0.0032, RAND = 1.1, G = 9.81; /* Vorrat an Funken · Höhe und Halbmesser der Tischplatte (m) · Schwerkraft (m/s²) */
/** Farbe eines glühenden Körpers: h = 1 weißglühend … 0 erloschen */
export const GLUT = 'vec3 glut(float h){ return mix(mix(vec3(.55,.03,.004),vec3(1.,.24,.025),smoothstep(.0,.35,h)),mix(vec3(1.,.60,.17),vec3(1.,.93,.74),smoothstep(.62,1.,h)),smoothstep(.28,.68,h)); }';
/* vormultipliziert: addiert Licht, deckt im hellen Bild zusätzlich ab (sonst verschwinden Funken vor hellem Metall) */
const netz = (geo, ordnung, stoff) => {
  const o = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    premultipliedAlpha: true,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    ...stoff
  }));
  o.frustumCulled = false;
  o.renderOrder = ordnung;
  o.userData.ohneBau = true;
  return o;
};
const X = new V(), Z = new V();
export class Funken {
  /** licht = Punktlicht der Bühne (buehne.js) */
  constructor(licht) {
    this.licht = licht;
    this.p = Array.from({ length: N }, () => ({ rest: 0, p: new V(), v: new V() }));
    this.frei = this.offen = this.da = 0; // da 0…1: Lichtbogen brennt
    this.alt = new V();
    const g = new THREE.InstancedBufferGeometry(), feld = (n) => {
      const b = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(n, b);
      return b;
    };
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.instanceCount = 0;
    this.vorn = feld('vorn'); // Ort jetzt, Dicke
    this.hinten = feld('hinten'); // Ort vor der Belichtungszeit, Hitze
    /* dünner als ein Bildpunkt → gleich breit, dafür schwächer; Tropfen rund, Funke als Strich */
    this.striche = netz(g, 12, {
      uniforms: { uHell: uni.uHell, uBild: bild.uBild },
      vertexShader: `attribute vec4 vorn,hinten; uniform vec2 uBild; varying vec2 vU; varying float vH,vK,vL;
        void main(){ mat4 M=projectionMatrix*viewMatrix; vec4 a=M*vec4(vorn.xyz,1.),b=M*vec4(hinten.xyz,1.);
          vec2 m=uBild*.5,d=(a.xy/a.w-b.xy/b.w)*m; float l=length(d); vec2 t=l>.01?d/l:vec2(1.,0.),q=vec2(-t.y,t.x);
          float w=vorn.w*projectionMatrix[1][1]*m.y/a.w,s=max(w,1.3); vK=min(1.,w/s*1.3); vL=l/s; vH=hinten.w; vU=position.xy;
          vec4 c=position.x>0.?a:b; c.xy+=(t*position.x+q*position.y)*s/m*c.w; gl_Position=c; }`,
      fragmentShader: `varying vec2 vU; varying float vH,vK,vL; uniform float uHell; ${GLUT}
        void main(){ float x=(vU.x+1.)*.5; float a=mix(1.-smoothstep(.45,1.,length(vU)),(1.-smoothstep(.35,1.,abs(vU.y)))*smoothstep(0.,.9,x)*(1.-smoothstep(.9,1.,x)*.5),smoothstep(.6,2.5,vL))*vK*smoothstep(0.,.10,vH);
          float h=vH*mix(.72,1.,x); vec3 c=glut(h)*mix(1.6+13.*h*h,1.25+4.6*h*h,uHell); gl_FragColor=vec4(c*a,a*mix(.25,.96,uHell)); }`
    });
    /* Lichtbogen: kleiner blendender Kern mit Hof, zur Kamera gerückt, damit der Tisch den Hof nicht abschneidet */
    this.uBogen = { value: 0 };
    this.bogen = netz(new THREE.PlaneGeometry(2, 2), 13, {
      uniforms: { uHell: uni.uHell, uS: this.uBogen },
      vertexShader: 'varying vec2 vU; void main(){ vU=position.xy; vec4 v=modelViewMatrix*vec4(0.,0.,0.,1.); v.xyz*=1.-.097/length(v.xyz); v.xy+=position.xy*.097; gl_Position=projectionMatrix*v; }',
      fragmentShader: `varying vec2 vU; uniform float uHell,uS;
        void main(){ float r=length(vU); if(r>1.) discard; float kern=exp(-r*r*170.),hof=exp(-r*r*22.),weit=pow(1.-r,3.);
          vec3 c=vec3(1.,.98,.95)*kern*12.+vec3(.62,.80,1.)*hof*2.1+vec3(.36,.58,1.)*weit*.30; float a=clamp(kern*1.4+hof*.75+weit*.10,0.,1.)*uS;
          gl_FragColor=vec4(c*uS,a*mix(.15,.9,uHell)); }`
    });
    /* Schein auf dem Tisch: fällt mit dem Abstand wie echtes Licht */
    this.uSchein = { value: 0 };
    this.schein = netz(new THREE.CircleGeometry(0.42, 64), 2, {
      uniforms: { uHell: uni.uHell, uS: this.uSchein },
      vertexShader: 'varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 vP; uniform float uHell,uS; void main(){ float r=length(vP),h=.028,i=h*h*h/pow(h*h+r*r,1.5)*smoothstep(.42,.1,r);
        gl_FragColor=vec4(mix(vec3(.50,.72,1.),vec3(.80,.90,1.),i)*i*uS*mix(1.15,.85,uHell),i*uS*.25*uHell); }`
    });
    this.gruppe = new THREE.Group().add(this.schein, this.striche, this.bogen);
    this.gruppe.name = 'funken';
    this.leer();
  }
  leer() {
    for (const q of this.p) q.rest = 0;
    this.da = this.offen = this.licht.intensity = 0;
    this.gruppe.visible = false;
  }
  neu(ort) {
    const q = this.p[this.frei], w = zuf(0, Math.PI * 2), e = zuf(...STEIL);
    this.frei = (this.frei + 1) % N;
    q.tropfen = Math.random() < TROPFEN;
    q.p.copy(ort);
    q.v.set(Math.cos(w) * Math.cos(e), Math.sin(w) * Math.cos(e), Math.sin(e)).multiplyScalar(misch(TEMPO[1], TEMPO[0], Math.random() ** (q.tropfen ? 0.6 : 1.6)));
    q.rest = q.T = zuf(...LEBEN) * (q.tropfen ? 1.5 : 1);
    q.b = DICK * (q.tropfen ? zuf(1.7, 2.6) : zuf(0.6, 1.15));
    q.flug = 0; // Zeit seit Start oder Aufprall: länger darf der Strich nicht sein
  }
  /** brennt = die Spitze liegt auf und schreibt, k = Sichtbarkeit; liefert, ob noch etwas leuchtet */
  schritt(dt, spitze, brennt, k) {
    const d = Math.min(dt, 0.05);
    this.da = nach(this.da, +brennt, brennt ? 30 : 22, d);
    if (brennt) {
      this.offen += JE_SEKUNDE * d * zuf(0.65, 1.35);
      for (; this.offen >= 1; this.offen--) this.neu(Z.lerpVectors(this.alt, spitze, this.alt.distanceTo(spitze) < 0.08 ? Math.random() : 1).setZ(TISCH + 0.001));
    }
    this.alt.copy(spitze);
    let n = 0;
    for (const q of this.p) {
      if (q.rest <= 0 || (q.rest -= d) <= 0) continue;
      q.flug += d;
      q.v.multiplyScalar(Math.exp(-d * (q.tropfen ? 0.5 : 1.5)));
      q.v.z -= G * d;
      q.p.addScaledVector(q.v, d);
      if (q.p.z < TISCH && Math.hypot(q.p.x, q.p.y) < RAND) {
        q.p.z = TISCH;
        q.flug = 0;
        if (q.v.z < -0.12) { // prallt ab und verliert dabei Wärme
          q.v.set(q.v.x * 0.72 + zuf(-0.12, 0.12), q.v.y * 0.72 + zuf(-0.12, 0.12), -q.v.z * zuf(0.22, 0.46));
          q.rest *= q.tropfen ? 0.92 : 0.8;
        } else q.v.setZ(0).multiplyScalar(Math.exp(-d * 5)); // rollt aus und erkaltet
      }
      X.copy(q.p).addScaledVector(q.v, -Math.min(STRICH, q.flug));
      this.vorn.setXYZW(n, q.p.x, q.p.y, q.p.z, q.b);
      this.hinten.setXYZW(n, X.x, X.y, Math.max(TISCH * 0.8, X.z), (q.rest / q.T) ** 0.6 * k);
      n++;
    }
    this.vorn.needsUpdate = this.hinten.needsUpdate = true;
    this.striche.geometry.instanceCount = n;
    this.striche.visible = n > 0;
    /* flackert nur um wenige Prozent: keine Blitze (WCAG 2.3.1) */
    const hell = this.da * k * 1.2 * zuf(0.99, 1);
    this.uBogen.value = hell * zuf(0.97, 1);
    this.uSchein.value = hell * 0.9;
    this.licht.intensity = hell * misch(0.10, 0.16, uni.uHell.value);
    this.bogen.position.copy(spitze).setZ(Math.max(0.004, spitze.z));
    this.schein.position.set(spitze.x, spitze.y, 0.0016);
    this.licht.position.set(spitze.x, spitze.y, 0.022);
    this.bogen.visible = this.schein.visible = this.da > 0.01;
    return this.gruppe.visible = n > 0 || this.da > 0.01;
  }
}
