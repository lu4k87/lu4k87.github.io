// Materialien: echte Werte je Werkstoff, dazu Umgebungsschatten je Ecke (ao), Aufbau-Welle und feine Oberflächen
import * as THREE from 'three';
const W = {
  mattschwarz: { c: [0.0165, 0.0172, 0.0185], r: 0.46, sp: 0.5, koern: 0.35 },
  gummi: { c: [0.0145, 0.0150, 0.0160], r: 0.66, sp: 0.46, muster: 4 },
  glanzschwarz: { c: [0.006, 0.0062, 0.0068], r: 0.16, cc: 1, ccr: 0.05 },
  chrom: { c: [0.60, 0.605, 0.62], m: 1, r: 0.17 },
  stahl: { c: [0.30, 0.31, 0.325], m: 1, r: 0.33 },
  alu: { c: [0.66, 0.67, 0.68], m: 1, r: 0.36, koern: 0.4, grenze: 0.55 },
  alu_dunkel: { c: [0.085, 0.09, 0.095], m: 1, r: 0.38, koern: 0.3 },
  weiss: { c: [0.80, 0.80, 0.785], r: 0.42, sp: 0.5, koern: 0.18 },
  weiss_glanz: { c: [0.82, 0.82, 0.81], r: 0.24, cc: 0.6, ccr: 0.12 },
  grau: { c: [0.20, 0.205, 0.21], r: 0.55, koern: 0.3 },
  dunkelgrau: { c: [0.045, 0.047, 0.050], r: 0.52, koern: 0.35 },
  stoff: { c: [0.42, 0.425, 0.43], r: 0.95, sp: 0.2, muster: 2 },
  schaum: { c: [0.028, 0.029, 0.031], r: 0.98, sp: 0.15, muster: 2 },
  glas_dunkel: { c: [0.004, 0.0045, 0.005], r: 0.05, cc: 1, ccr: 0.02 },
  glas: { c: [0.9, 0.95, 0.95], r: 0.04, o: 0.16, cc: 1, ccr: 0.02 },
  glas_getoent: { c: [0.02, 0.026, 0.028], r: 0.06, o: 0.55, cc: 1, ccr: 0.02 },
  linse: { c: [0.008, 0.012, 0.03], r: 0.04, cc: 1, ccr: 0.01, iri: 1 },
  led: { c: [0.02, 0.02, 0.02], r: 0.4, e: [0.75, 0.95, 0.92], ei: 2.2 },
  led_rot: { c: [0.02, 0.0, 0.0], r: 0.4, e: [1, 0.06, 0.03], ei: 2.5 },
  rot: { c: [0.62, 0.018, 0.012], r: 0.3, cc: 0.7, ccr: 0.12 },
  gelb: { c: [0.80, 0.50, 0.02], r: 0.42 },
  kupfer: { c: [0.85, 0.45, 0.27], m: 1, r: 0.28 },
  messing: { c: [0.80, 0.60, 0.28], m: 1, r: 0.25 },
  platine: { c: [0.006, 0.065, 0.030], r: 0.42, cc: 0.35 },
  schale_schwarz: { c: [0.0205, 0.0212, 0.0228], r: 0.50, sp: 0.5, koern: 0.45 },
  satin: { c: [0.345, 0.325, 0.32], m: 1, r: 0.34, koern: 0.25 },
  satin_hell: { c: [0.56, 0.53, 0.52], m: 1, r: 0.36, koern: 0.2 },
  satin_dunkel: { c: [0.150, 0.138, 0.134], m: 1, r: 0.40, koern: 0.5 },
  klarschwarz: { c: [0.0045, 0.0047, 0.0052], r: 0.10, cc: 1, ccr: 0.03 },
  petrol: { c: [0.075, 0.105, 0.118], m: 1, r: 0.36, koern: 0.25 },
  stickgummi: { c: [0.0150, 0.0155, 0.0165], r: 0.62, sp: 0.45, koern: 0.2 },
  druck: { c: [0.25, 0.258, 0.27], r: 0.45, sp: 0.5 },
  druck_gruen: { c: [0.10, 0.46, 0.09], r: 0.35, sp: 0.5 },
  druck_rot: { c: [0.62, 0.035, 0.03], r: 0.35, sp: 0.5 },
  druck_blau: { c: [0.03, 0.16, 0.66], r: 0.35, sp: 0.5 },
  druck_gelb: { c: [0.72, 0.42, 0.02], r: 0.35, sp: 0.5 },
  druck_dunkel: { c: [0.13, 0.135, 0.145], r: 0.5, sp: 0.4 },
  leuchtweiss: { c: [0.35, 0.36, 0.37], r: 0.12, cc: 1, ccr: 0.03, e: [0.80, 0.94, 0.97], ei: 0.85 },
  gewebe: { c: [0.30, 0.305, 0.31], m: 1, r: 0.42, muster: 3 },
};
export const uni = { uZeit: { value: 0 } };
export const RAUSCH = `
float h31(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float rausch(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }`;
// Muster als Höhenbild in Objekt-Millimetern; 1 = Gummi-Rauten, 2 = Gewebe, 3 = Mikrofon-Gitter, sonst feines Korn
const HOEHE = `
float hoehe(vec3 q){ vec3 n=abs(vObN); vec2 a=n.z>n.x&&n.z>n.y?q.xy:(n.x>n.y?q.yz:q.xz);
#if MUSTER==1
 vec2 b=vec2(a.x+a.y,a.x-a.y)*1.05; vec2 g=abs(fract(b)-.5); float k=smoothstep(.30,.12,max(g.x,g.y)); return k*.085;
#elif MUSTER==4
 vec2 b=vec2(a.x*.86+a.y*.50,a.x*.86-a.y*.50); vec2 g=abs(fract(b*.80)-.5); return (.5-max(g.x,g.y))*.34;
#elif MUSTER==2
 vec2 b=a*1.6; float s=sin(b.x*6.283),t=sin(b.y*6.283); return (.5+.5*s*sign(sin(b.y*3.1416)))*.05+(.5+.5*t*sign(sin(b.x*3.1416)))*.05;
#elif MUSTER==3
 float w=atan(q.y,q.x)*22.; vec2 b=vec2(w,q.z*1.25)*.5; vec2 u=vec2(b.x+b.y,b.x-b.y); vec2 g=abs(fract(u)-.5); return smoothstep(.36,.22,max(g.x,g.y))*.35;
#else
 return rausch(q*9.)*uKorn*.02+rausch(q*23.)*uKorn*.012;
#endif
}`;
export function machStoff(name, o = {}) {
  const w = { ...(W[name] || W.grau), ...o },
    m = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color().setRGB(...w.c),
      roughness: w.r,
      metalness: w.m || 0,
      clearcoat: w.cc || 0,
      clearcoatRoughness: w.ccr || 0,
      specularIntensity: w.sp ?? 1
    });
  if (w.o) {
    m.transparent = true;
    m.opacity = w.o;
    m.depthWrite = false;
    m.side = THREE.DoubleSide;
  }
  if (w.e) {
    m.emissive = new THREE.Color().setRGB(...w.e);
    m.emissiveIntensity = w.ei || 1;
  }
  if (w.iri) {
    m.iridescence = 1;
    m.iridescenceIOR = 1.8;
    m.iridescenceThicknessRange = [180, 420];
  }
  m.name = name;
  m.userData.w = w;
  return patch(m, { muster: w.muster || 0, korn: w.koern || 0, ao: true, bau: o.bau, matt: o.matt, grenze: w.grenze });
}
/** Schatten, der mit dem Aufbau eines Geräts wächst und schwindet, statt als ganze Form stehen zu bleiben */
export function bauTiefe(bau) {
  if (tiefen.has(bau)) return tiefen.get(bau);
  const d = new THREE.MeshDepthMaterial();
  tiefen.set(bau, d);
  d.onBeforeCompile = (s) => {
    for (const n of ['uBau', 'uVon', 'uBis', 'uAchse']) s.uniforms[n] = bau[n];
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWe;').replace(
      '#include <project_vertex>',
      '#include <project_vertex>\nvWe=(modelMatrix*vec4(transformed,1.)).xyz;'
    );
    s.fragmentShader = s.fragmentShader.replace(
      '#include <common>',
      '#include <common>\nvarying vec3 vWe; uniform float uBau,uVon,uBis; uniform vec3 uAchse;'
    ).replace(
      '#include <clipping_planes_fragment>',
      '#include <clipping_planes_fragment>\nif(uBau<.999&&(dot(vWe,uAchse)-uVon)/(uBis-uVon)>uBau*1.16-.08) discard;'
    );
  };
  return d;
}
const tiefen = new WeakMap();
/** Tiefen-Durchgang für durchscheinende Teile: verdeckt Inneres und Linien dahinter – aber erst, wenn das Teil selbst deutlich zu sehen ist (deck = Uniform mit seiner Deckung); sonst stanzt ein fast unsichtbares Teil dunkle Umrisse */
export function tiefe(deck = { value: 1 }, ab = null) { // ab = Uniform: unterhalb dieser Höhe (Welt, m) verdeckt das Teil nichts
  const m = new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true });
  m.customProgramCacheKey = () => 'tiefe' + !!ab;
  m.onBeforeCompile = (s) => {
    s.uniforms.uDeckT = deck;
    s.fragmentShader = s.fragmentShader.replace(
      'void main() {',
      `uniform float uDeckT;${ab ? ' uniform float uAb; varying float vHoch;' : ''}\nvoid main() {\n if (uDeckT < .45${ab ? ' || vHoch < uAb' : ''}) discard;`
    );
    if (!ab) return;
    s.uniforms.uAb = ab;
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying float vHoch;\nvoid main() {\n vHoch = (modelMatrix * vec4(position, 1.)).z;');
  };
  return m;
}
/** ao = Attribut „ao“ nutzen · matt = entspiegeltes Displayglas · grenze = Spiegelung läuft weich gegen diese Helligkeit (große ebene Metallflächen überstrahlen sonst grell weiß) · bau = {uBau, uVon, uBis, uAchse}: Teil baut sich entlang der Achse auf; fertig aufgebaut (uBau = 1) wird nichts mehr weggeschnitten, das Teil darf sich dann frei bewegen · welle = {uRadius, uInnen}: Welt wächst als Kugelwelle */
export function patch(m, { muster = 0, korn = 0, ao = false, bau = null, welle = null, matt = false, grenze = 0 } = {}) {
  const fein = muster || korn;
  m.defines = { ...(m.defines || {}), MUSTER: muster };
  if (bau) m.defines.BAU = 1;
  if (welle) m.defines.WELLE = 1;
  if (ao) m.defines.AOV = 1;
  if (matt) m.defines.MATT = 1;
  if (grenze) m.defines.GRENZE = 1;
  if (fein) m.defines.FEIN = 1;
  /* Körnung und Grenze als Werte, nicht als #define: sonst bekommt jeder Werkstoff sein eigenes Programm (js/vorrat.js) */
  const eigen = { uKorn: { value: korn || 0 }, uGrenze: { value: grenze || 0 } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uni, eigen, bau || {}, welle || {});
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      #ifdef AOV\n attribute float ao; varying float vAo;\n #endif
      varying vec3 vOb; varying vec3 vObN; varying vec3 vWe;`).replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef AOV\n vAo=ao;\n #endif
      vOb=position; vObN=normal;`).replace('#include <project_vertex>', `#include <project_vertex>
      vec4 weP=vec4(transformed,1.);
      #ifdef USE_INSTANCING\n weP=instanceMatrix*weP;\n #endif
      vWe=(modelMatrix*weP).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      #ifdef AOV\n varying float vAo;\n #endif
      varying vec3 vOb; varying vec3 vObN; varying vec3 vWe; uniform float uZeit;
      ${RAUSCH}
      #ifdef FEIN\n uniform float uKorn;\n ${HOEHE}\n #endif
      #ifdef GRENZE\n uniform float uGrenze;\n #endif
      #ifdef BAU\n uniform float uBau,uVon,uBis; uniform vec3 uAchse; uniform vec3 uGlut; uniform vec2 uForm;\n #endif
      #ifdef WELLE\n uniform float uRadius,uInnen; uniform vec3 uMitte,uGlut;\n #endif
      float gGlut=0.;`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      #ifdef BAU
      { float t=(dot(vWe,uAchse)-uVon)/(uBis-uVon); t+=(rausch(vWe*90.)-.5)*uForm.x; float k=uBau*1.16-.08; if(uBau<.999&&t>k) discard; gGlut=smoothstep(uForm.y,0.,k-t)*step(uBau,.999); }
      #endif
      #ifdef WELLE
      { float r=length(vWe-uMitte)+(rausch(vWe*9.)-.5)*.10+(rausch(vWe*40.)-.5)*.03; if(r>uRadius||r<uInnen) discard; float b=.018+uRadius*.02; gGlut=max(smoothstep(b,0.,uRadius-r),smoothstep(b,0.,r-uInnen)*step(.001,uInnen)); }
      #endif`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      #ifdef FEIN
      { vec3 q=vOb*1000.; float ht=hoehe(q); vec3 dx=dFdx(vOb*1000.),dy=dFdy(vOb*1000.); float px=max(length(dx),length(dy)); float weg=
      #if MUSTER==4
      smoothstep(.36,.10,px);
      #else
      smoothstep(.55,.16,px);
      #endif
      vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition); vec3 r1=cross(sy,normal),r2=cross(normal,sx); float det=dot(sx,r1); vec2 dh=vec2(dFdx(ht),dFdy(ht))*.001*weg; vec3 gr=sign(det)*(dh.x*r1+dh.y*r2); normal=normalize(abs(det)*normal-gr); }
      #endif`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
      #ifdef AOV
      { float a=vAo; reflectedLight.indirectDiffuse*=a; float so=clamp(pow(saturate(dot(normal,normalize(vViewPosition)))+a,exp2(-16.*material.roughness-1.))-1.+a,0.,1.); reflectedLight.indirectSpecular*=mix(so,1.,.12); reflectedLight.directDiffuse*=mix(1.,a,.45); reflectedLight.directSpecular*=mix(1.,a,.35); }
      #endif`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #ifdef MATT
      reflectedLight.indirectSpecular/=1.+reflectedLight.indirectSpecular/.010; clearcoatSpecularIndirect/=1.+clearcoatSpecularIndirect/.018; clearcoatSpecularDirect/=1.+clearcoatSpecularDirect/.12;
      #endif
      #ifdef GRENZE
      { vec3 sp=reflectedLight.directSpecular+reflectedLight.indirectSpecular; float hell=max(sp.r,max(sp.g,sp.b)),k=1./(1.+max(0.,hell-uGrenze*.5)/(uGrenze*.5)); k=hell>uGrenze*.5?(uGrenze*.5+(hell-uGrenze*.5)*k)/hell:1.; reflectedLight.directSpecular*=k; reflectedLight.indirectSpecular*=k; }
      #endif`)
      .replace('#include <opaque_fragment>', `
      #if defined(BAU)||defined(WELLE)
      outgoingLight+=uGlut*gGlut*gGlut*9.;
      #endif
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => [muster, !!fein, !!ao, !!bau, !!welle, !!matt, !!grenze].join('|');
  return m;
}
