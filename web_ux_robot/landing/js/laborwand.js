// Leerer weißer Laborraum (User 2026-12-30, Labor:C): Boden, Wand und Decke sind eine Haut, hinten statt der Ecke eine weite Rundung. Ihr Licht wird je Bildpunkt gerechnet.
// Das Logo des UX Lab steht seit 2027-01-01 klein unten rechts im Bild (css/seite.css, .ux-lab), nicht mehr an der Wand.
import * as THREE from 'three';
import { rad } from './hilfe.js';
import { weltStoff } from './welt.js';
/** Raum · Radius der Ecken, WEIT = die sichtbare hinten · Kehlen am Boden und an der Decke (m) */
const X0 = -2.3, X1 = 3.4, Y0 = -3.4, Y1 = 2.5, BODEN = -0.754, DECKE = 2.2, ECKE = 0.6, WEIT = 3, KEHLE = 0.3, OBEN = 0.16;

/** Umriss der Wand, von links nach rechts gesehen: [x, y, Normale x, y] */
const UMRISS = [];
{
  const neu = (...u) => UMRISS.push(u);
  neu(X0, Y0 + ECKE, 1, 0);
  for (const [x, y, w, r] of [[X0, Y1, 180, WEIT], [X1, Y1, 90, ECKE], [X1, Y0, 0, ECKE], [X0, Y0, -90, ECKE]]) {
    const n = r === WEIT ? 48 : 12, mx = x + (x < 0 ? r : -r), my = y + (y < 0 ? r : -r);
    for (let i = 0; i <= n; i++) {
      const a = (w - i / n * 90) * rad;
      neu(mx + Math.cos(a) * r, my + Math.sin(a) * r, -Math.cos(a), -Math.sin(a));
    }
  }
}
function haut() {
  const p = [], n = [], I = [], N = UMRISS.length, bogen = Array.from({ length: 13 }, (_, i) => i / 12 * Math.PI / 2);
  const flach = (q, z, oben) => { for (const [x, y] of UMRISS) { p.push(x * q, y * q, z); n.push(0, 0, oben); } };
  /* innen = Abstand von der Wand · w, nz = Anteil der Normalen quer und hoch */
  const ring = (innen, z, w, nz) => { for (const [x, y, nx, ny] of UMRISS) { p.push(x + nx * innen, y + ny * innen, z); n.push(nx * w, ny * w, nz); } };
  flach(0, BODEN, 1);
  flach(0.5, BODEN, 1);
  for (const a of bogen) ring(KEHLE * (1 - Math.sin(a)), BODEN + KEHLE * (1 - Math.cos(a)), Math.sin(a), Math.cos(a));
  for (const a of bogen) ring(OBEN * (1 - Math.cos(a)), DECKE - OBEN * (1 - Math.sin(a)), Math.cos(a), -Math.sin(a));
  flach(0.5, DECKE, -1);
  flach(0, DECKE, -1);
  for (let a = 0; a + N < p.length / 3; a += N) for (let i = a; i < a + N - 1; i++) I.push(i, i + 1, i + N, i + 1, i + N + 1, i + N);
  const g = new THREE.BufferGeometry(), v = p.length / 3, voll = (w) => new THREE.BufferAttribute(new Uint8Array(v * w.length).map((_, i) => w[i % w.length]), w.length, true);
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('wa', voll([235, 236, 238, 225])); // Farbe, Rauheit
  g.setAttribute('wb', voll([0, 0, 0, 0])); // gebackenes Licht: ersetzt raumlicht()
  g.setAttribute('wm', voll([0]));
  g.setIndex(I);
  g.computeBoundingBox();
  return g;
}

// ── Licht auf der Haut ──
/* Maße der Platte und des Fußes wie in tools/landing/rundtisch.mjs */
const KOPF = `
  varying vec3 vNw;
  const vec3 SO=vec3(.4076,-.4619,.7880);
  /* Anteil des Himmels, den die Tischplatte über einem Punkt des Bodens verdeckt · ihr weicher Schatten im Hauptlicht */
  float deckt(vec3 p){ float a=max(.001,length(p.xy)),h=max(.01,-.034-p.z),H=h/a,B=.54/a,Z=1.+H*H+B*B; return min(1.,.5*(1.-(1.+H*H-B*B)/sqrt(max(1e-9,Z*Z-4.*B*B)))); }
  float platte(vec3 p){ float h=max(0.,-.034-p.z),w=.012+.075*h; return smoothstep(.54-w,.54+w,length(p.xy+SO.xy/SO.z*h)); }
  vec3 raumlicht(vec3 p,vec3 n){
    float wand=mix(.62,.80,smoothstep(-.75,1.2,p.z))*mix(1.,.86,smoothstep(1.3,2.2,p.z))*mix(.48,1.,uHell);
    float boden=.92*(1.-.93*deckt(p))*(1.-.45*(1.-smoothstep(.367,.43,length(p.xy))))*mix(1.,.72,smoothstep(1.,3.,length(p.xy)));
    /* Decke: zwei schmale Lichtbänder, auch als Spiegelbild auf dem Roboter */
    vec2 q=abs(vec2(p.x-.4,abs(p.y+.3)-.95))-vec2(1.35,.035); float decke=mix(.62,3.6,1.-smoothstep(0.,.02,max(q.x,q.y)));
    return mix(mix(wand,boden,smoothstep(.2,.9,n.z)),decke,smoothstep(.2,.9,-n.z))*vec3(1.,1.,1.01);
  }
  float raumsonne(vec3 p,vec3 n){ return max(0.,dot(n,SO))*mix(.42,platte(p)*.9,smoothstep(.2,.9,n.z)); }
`;
const FARBE = `diffuseColor.rgb*=vA.rgb;
  { vec3 n=normalize(vNw);
    diffuseColor.rgb*=1.+(rausch(vWe*38.)*.5+rausch(vWe*9.)*.5-.5)*.035;
    diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.20,.215,.23),vec3(.62,.64,.66),uHell),smoothstep(.15,.85,n.z));
  }`;

/** Stellt die Haut in die Welt w. Vor dem ersten Zeichnen der Welt aufrufen */
export function laborwand(w) {
  const m = weltStoff(w, 'fest', { seite: 2 }), vorher = m.onBeforeCompile, name = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    vorher(s, r);
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vNw;\nvoid main() { vNw=normal;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', KOPF + 'void main() {').replace('diffuseColor.rgb*=vA.rgb;', FARBE)
      .replace('vec3 L=vB.rgb*vB.rgb*uRmax;', 'vec3 L=raumlicht(vWe,normalize(vNw));').replace('float key=vB.a*vB.a*1.2', 'float key=raumsonne(vWe,normalize(vNw))')
      .replace('sch=getShadowMask();', 'sch=mix(1.,getShadowMask(),platte(vWe));');
  };
  m.customProgramCacheKey = () => name + '|laborwand';
  const o = new THREE.Mesh(haut(), m);
  o.name = 'laborwand';
  o.receiveShadow = true;
  o.frustumCulled = false;
  w.g.add(o);
}
