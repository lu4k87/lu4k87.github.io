// Oberfläche der Malwand: Gipskarton mit Fugen und Schrauben, darauf je Feld Spachtelmasse, Schliff und Farbe, dazu Klebeband und Schrift.
// Alles rechnet die Grafikkarte aus dem Stand der Arbeit; es liegt keine zweite Fläche vor der Wand
import * as THREE from 'three';
import { KLINGENBREITE, TELLER, FARBE } from './bauwerkzeug.js';
import { BAHNEN, SPUREN, RAND, UEBER } from './wandjob.js';
const z = (x) => Number(x).toFixed(5), v3 = (c) => `vec3(${c.map(z).join(',')})`;
/** Abstand der Plattenfugen und Lage der ersten Fuge (Karte x, m) */
const PLATTE = 1.25, FUGE = 2.395;
/** Farben (linear) */
const C = {
  karton: [0.565, 0.53, 0.465], streifen: [0.70, 0.675, 0.62], schraube: [0.20, 0.205, 0.21],
  nass: [0.50, 0.485, 0.455], trocken: [0.83, 0.82, 0.795], glatt: [0.88, 0.875, 0.86], band: [0.016, 0.155, 0.46]
};
const KOPF = (F) => `
  #define FELDER ${F.n}
  uniform vec4 uBand, uFeld[FELDER], uSchriftK; uniform float uNass[FELDER], uSchriftO; uniform sampler2D uSchrift; varying vec3 vWo;
  float wH=0., wR=.92, wPx=.001, wKante=1.;
  float stufeW(float r,float d){ return 1.-smoothstep(r-wPx,r+wPx,d); }
  float tupfW(float b,float d){ float x=d/b; return exp(-x*x); }
  /* Klinge zieht nach unten: y = Höhe im Feld 0…1 */
  float masseW(float x,float y,float P,out float grat){ float m=0.; grat=0.; for(int j=0;j<${BAHNEN};j++){ float f=clamp(P-float(j),0.,1.); if(f<=0.) break;
      float c=uBand.z*.5+(float(j)-1.)*(uBand.z-${z(KLINGENBREITE)})*.5, da=step(1.-f,y), d=abs(x-c);
      m=max(m,stufeW(${z(KLINGENBREITE / 2)},d)*da); grat=mix(grat,0.,stufeW(${z(KLINGENBREITE / 2 - 0.002)},d)*da);
      grat=max(grat,(tupfW(.0011,x-c+${z(KLINGENBREITE / 2 - 0.0012)})*step(.5,float(j))+tupfW(.0011,x-c-${z(KLINGENBREITE / 2 - 0.0012)})*(j==${BAHNEN - 1}?0.:1.))*da); } return m; }
  /* Teller läuft in Schlangenlinien: x, h in m im Feld */
  float schliffW(float x,float h,float P){ float m=0.; for(int k=0;k<${SPUREN};k++){ float f=clamp(P-float(k),0.,1.); if(f<=0.) break; float g=mod(float(k),2.), o=uBand.w-${z(RAND)}, u=${z(RAND)}, a=mix(o,u,g), e=mix(a,mix(u,o,g),f),
      c=${z(TELLER)}+float(k)*(uBand.z-${z(2 * TELLER)})/${z(SPUREN - 1)}; m=max(m,stufeW(${z(TELLER - 0.001)},length(vec2(x-c,h-clamp(h,min(a,e),max(a,e)))))); } return m; }
  /* Fächerstrahl: weiche Ränder, die Bahnen überdecken sich; gilt auch ein Stück über das Feld hinaus */
  float farbeW(float x,float h,float P,float korn){ float offen=1.; for(int j=0;j<${F.bahnen};j++){ float f=clamp(P-float(j),0.,1.); if(f<=0.) break; float c=uBand.w*(1.-(float(j)+.5)/${z(F.bahnen)}), b=uBand.z+${z(2 * UEBER)}, w=mod(float(j),2.)<.5?x+${z(UEBER)}:uBand.z+${z(UEBER)}-x,
      a=(1.-smoothstep(.096,.126,abs(h-c)))*(1.-smoothstep(f*b-.004,f*b+.019,w))*smoothstep(-.019,.004,w); a=clamp(a+(korn-.5)*a*(1.-a)*2.4,0.,1.); offen*=1.-a; } return 1.-offen; }
`;
const FARBTEIL = `
  float wDiff=1.; if(abs(vWo.x-4.599)<.003){ vec2 p=vec2(4.-vWo.y,vWo.z+.06); vec2 px=dFdx(p), py=dFdy(p); wPx=max(1e-5,.6*max(length(px),length(py))); float fein=1.-smoothstep(.0007,.0028,wPx);
    float faser=rausch(vec3(p*vec2(420.,1500.),3.)), wolke=rausch(vec3(p*vec2(5.,3.),1.)), korn=rausch(vec3(p*820.,7.));
    vec3 c=${v3(C.karton)}*(1.+.07*(wolke-.5)+.10*(faser-.5)*fein);
    /* Fugen: Bewehrungsstreifen über dem Spalt, Platten zur Kante hin flacher; Schrauben an den Ständern */
    float xf=abs(mod(p.x-${z(FUGE)}+${z(PLATTE / 2)},${z(PLATTE)})-${z(PLATTE / 2)}), st=stufeW(.026,xf); wH-=.9*(1.-smoothstep(.014,.06,xf)); wH+=.22*st;
    c=mix(c,${v3(C.streifen)}*(1.+.06*(rausch(vec3(p*vec2(1500.,300.),5.))-.5)*fein),st*.92); float spalt=stufeW(.0011,xf); c*=1.-.42*spalt; wH-=.8*spalt;
    vec2 s=vec2(min(abs(xf-.0375),abs(xf-${z(PLATTE / 2)})),mod(p.y+.055,.25)-.125); float r=length(s), kopf=stufeW(.0043,r), mulde=stufeW(.0085,r); c=mix(c,c*.72,mulde*smoothstep(.0085,.0045,r)); c=mix(c,${v3(C.schraube)},kopf); wH-=1.1*(1.-smoothstep(.003,.009,r)); wR=mix(wR,.42,kopf);
    float kreuz=max(stufeW(.0024,abs(s.x))*stufeW(.0005,abs(s.y)),stufeW(.0024,abs(s.y))*stufeW(.0005,abs(s.x)))*fein; c*=1.-.75*kreuz;
    /* Farbband */
    vec2 q=(p-uBand.xy)/uBand.zw; float nf=float(FELDER), h=p.y-uBand.y; int i=int(clamp(floor(q.x),0.,nf-1.)); float x=p.x-uBand.x-float(i)*uBand.z;
    vec2 au=max(max(uBand.xy-p,p-uBand.xy-uBand.zw*vec2(nf,1.)),0.); float aus=max(au.x,au.y), drin=step(aus,0.), nass=0., dicht=0., m=0., sl=0.;
    float rand=min(min(p.x-uBand.x,uBand.x+nf*uBand.z-p.x),min(h,uBand.w-h)); wKante=smoothstep(wPx,3.*wPx+1e-5,min(abs(rand),abs(rand+.034)));
    if(aus<.034){
      if(drin>.5){ vec4 F=uFeld[i]; float grat; m=masseW(x,q.y,F.x,grat);
        if(m>0.){ sl=schliffW(x,h,F.y); float tr=smoothstep(0.,1.,F.w+(wolke-.5)*.5*F.w*(1.-F.w)*4.); vec3 cm=mix(${v3(C.nass)},${v3(C.trocken)},tr)*(1.+.05*(rausch(vec3(p*vec2(9.,34.),4.))-.5)); float zug=rausch(vec3(p.x*7.,p.y*230.,2.)), poren=smoothstep(.80,.88,rausch(vec3(p*310.,9.)))*fein;
          float kreis=rausch(vec3(length(fract(p*vec2(11.,10.)+.3*wolke)-.5)*95.,floor(p*vec2(11.,10.)))); cm=mix(cm,${v3(C.glatt)}*(1.+.022*(kreis-.5)*fein),sl); cm*=1.-.16*poren*(1.-sl);
          float hm=.75+(grat*.42+(zug-.5)*.13+(rausch(vec3(p*24.,6.))-.5)*.42-.3*poren)*(1.-.94*sl); wH=mix(wH,hm,m); c=mix(c,cm,m); wR=mix(wR,mix(mix(.24,.84,tr),.95,sl),m); }
      } else { float b=max(au.x,au.y); vec2 kr=vec2(p.x*160.,p.y*900.); if(au.x>au.y) kr=kr.yx*vec2(5.6,.18); c=${v3(C.band)}*(1.+.16*(rausch(vec3(kr,8.))-.5)*fein); c*=1.-.35*tupfW(.0011,b-.0325); wH=.14; wR=.6; }
      for(int k=-1;k<=1;k++){ int n=i+k; if(n<0||n>=FELDER) continue; float a=farbeW(p.x-uBand.x-float(n)*uBand.z,h,uFeld[n].z,korn); if(k!=0) a*=1.-max(sl,uFeld[n].z>8.5?m:0.); /* Masse und Schliff nehmen den alten Nebel vom Nachbarn mit */ nass=max(nass,a*uNass[n]); dicht=1.-(1.-dicht)*(1.-a); }
      vec3 ca=${v3(FARBE.flaeche)}*(1.+.03*(wolke-.5)); c=mix(c,ca*mix(1.,.86,nass),dicht*(drin>.5?1.:.93)); float haut=(rausch(vec3(p*330.,11.))-.5)*.05+(rausch(vec3(p*vec2(38.,30.),12.))-.5)*.10; wH=mix(wH,.9+haut,dicht*drin); wR=mix(wR,mix(.60,.20,nass),dicht); c*=1.-.32*stufeW(.0006,abs(rand)); /* Schattenfuge an der Klebekante */
    }
    /* Schrift: rot = gesprühte Farbe, grün = Linien des Malplans */
    vec2 su=(p-uSchriftK.xy)/uSchriftK.zw; if(su.x>0.&&su.x<1.&&su.y>0.&&su.y<1.){ vec2 t=texture2D(uSchrift,su).rg*uSchriftO; c=mix(c,vec3(.90,.92,.95),t.g*.85); float a=clamp(t.r+(korn-.5)*t.r*(1.-t.r)*1.6,0.,1.); c=mix(c,${v3(FARBE.schrift)},a); wR=mix(wR,.46,a); }
    /* Relief: Licht von schräg oben */
    float D=px.x*py.y-px.y*py.x; vec2 gr=abs(D)>1e-14?vec2(dFdx(wH)*py.y-dFdy(wH)*px.y,dFdy(wH)*px.x-dFdx(wH)*py.x)/D*.001:vec2(0.); wDiff=1.-clamp(dot(gr,vec2(-.35,.85)),-.34,.34)*(1.-smoothstep(.0012,.0045,wPx))*wKante;
    diffuseColor.rgb=c*wDiff; }
`;
const NORMALE = `
  if(abs(vWo.x-4.599)<.003){ vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition), R1=cross(sy,normal), R2=cross(normal,sx); float det=dot(sx,R1); vec3 g=sign(det)*(dFdx(wH)*R1+dFdy(wH)*R2)*.001*(1.-smoothstep(.0012,.0045,wPx))*wKante; normal=normalize(abs(det)*normal-g); }
`;
/** Stoff der Malwand m erweitern; F = Farbband. Gibt { setze(felder), schrift(textur, ort, deckung) } zurück */
export function malwand(m, F) {
  let U = m.userData.malwand;
  if (!U) {
    U = m.userData.malwand = {
      uBand: { value: new THREE.Vector4() }, uFeld: { value: Array.from({ length: F.n }, () => new THREE.Vector4()) }, uNass: { value: new Float32Array(F.n) },
      uSchrift: { value: null }, uSchriftK: { value: new THREE.Vector4(-9, -9, 1, 1) }, uSchriftO: { value: 1 }
    };
    const M = m.material, alt = M.onBeforeCompile, key = M.customProgramCacheKey() + '|malwand';
    M.onBeforeCompile = (s, R) => {
      alt(s, R);
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vWo;').replace('#include <project_vertex>', '#include <project_vertex>\n vWo=position;');
      s.fragmentShader = s.fragmentShader.replace('void main() {', KOPF(F) + '\nvoid main() {').replace('diffuseColor.rgb*=vA.rgb;', 'diffuseColor.rgb*=vA.rgb;' + FARBTEIL)
        .replace('float roughnessFactor=max(vA.a,.12);', 'float roughnessFactor=abs(vWo.x-4.599)<.003?wR:max(vA.a,.12);').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + NORMALE);
    };
    M.customProgramCacheKey = () => key;
    M.needsUpdate = true;
  }
  return {
    setze(felder) {
      U.uBand.value.set(F.x0, F.z0, F.b, F.h);
      felder.forEach((f, i) => {
        U.uFeld.value[i].set(f.masse, f.schliff, f.farbe, f.trocken);
        U.uNass.value[i] = f.nass;
      });
    },
    schrift(t, [x, z0, b, h], deckung) {
      U.uSchrift.value = t;
      U.uSchriftK.value.set(x, z0, b, h);
      U.uSchriftO.value = deckung;
    }
  };
}
