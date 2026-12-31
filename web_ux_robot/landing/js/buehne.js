// Bühne: Innenscheibe (Arbeitsfläche) · Prüfring aus sieben Segmenten · drehbarer Außenring mit zehn Plätzen · Spiegelboden · Licht hell/dunkel
import * as THREE from 'three';
import { haeppchen, atem } from './haeppchen.js';
import { Nach } from './nach.js';
import { lichtkarte } from './studio.js';
export const MASS = {
  innen: 0.6,
  prA: 0.617,
  prB: 0.713,
  auA: 0.73,
  auB: 1.1,
  platz: 0.915,
  boden: -0.05,
  plaetze: 10
};
const C = (h) => new THREE.Color(h), V3 = THREE.Vector3;
/* Schattenrand: three.js streut 5 Proben je Bildpunkt zufällig; das Korn klebt am Bildschirm und krabbelt bei jeder Kamerafahrt über die Flächen.
   Hier 12 feste Proben: weicher Rand ohne Korn */
{
  const n = 'shadowmap_pars_fragment', alt = THREE.ShaderChunk[n],
    neu = alt.replace(/float phi = interleavedGradientNoise\( gl_FragCoord\.xy \) \* PI2;\s*shadow = \([\s\S]*?\) \* 0\.2;/g,
      'shadow = 0.; for ( int i = 0; i < 12; i ++ ) shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, 12, 0. ) * radius, shadowCoord.z ) ); shadow /= 12.;')
      /* Nur die Sonne wirft Schatten, aber three.js und die eigenen Stoffe (getShadowMask) fragen je Bildpunkt beide: einmal rechnen, merken */
      .replace(/(float getShadow\( sampler2DShadow[^{]*\{)/, 'float gSchatten = -1.;\n$1 if ( gSchatten >= 0. ) return gSchatten;')
      .replace('shadow /= 12.;', 'shadow /= 12.; gSchatten = mix( 1.0, shadow, shadowIntensity );');
  if (neu === alt) console.warn('Schattenfilter: three.js geändert, Austausch greift nicht');
  THREE.ShaderChunk[n] = neu;
}
/* Spiegelung zurückgenommen (gilt für jeden Stoff): Glanz unter SPITZE bleibt, Spitzlichter darüber laufen weich aus;
   Metall lebt fast nur vom Glanz und verliert deshalb weniger als Kunststoff und Klarlack */
const SPITZE = 0.28, GLANZ = 0.6, LACK = 0.4, METALL = 0.82;
/** Stärke der Spiegelbilder auf Scheibe und Ringen */
const BODEN = 0.5;
THREE.ShaderChunk.lights_fragment_end += `
#ifdef STANDARD
{ vec3 sp=reflectedLight.directSpecular+reflectedLight.indirectSpecular; float h=max(sp.r,max(sp.g,sp.b)),u=max(0.,h-${SPITZE}),k=(h-u+u/(1.+u/${SPITZE}))/max(h,1e-4)*mix(${GLANZ},${METALL},metalnessFactor);
  reflectedLight.directSpecular*=k; reflectedLight.indirectSpecular*=k; clearcoatSpecularDirect*=${LACK}; clearcoatSpecularIndirect*=${LACK}; }
#endif`;
/* Dunkles Licht seit 2026-12-28 deutlich heller (User, Vorschau Licht:B): Der Ring mit den Geräten war fast schwarz.
   Er spiegelt vor allem die Lichtkarte, deshalb wirken die Farbe des Metalls und deren Grundlicht (umwelt) stärker als die Sonne */
export const PAL = {
  dunkel: {
    grund: C('#0d0f11'),
    schein: C('#20272a'),
    boden: C('#101415'),
    akzent: C('#2ee6c8'),
    text: C('#eef2f3'),
    metall: C('#566064'),
    metall2: C('#434b4f'),
    gravur: C('#9fb4b8'),
    rot: C('#ff4438'),
    twin: C('#60a5fa'),
    safe: C('#f5b942'),
    vis: C('#4ade80'),
    ai: C('#a78bfa'),
    mon: C('#f472b6'),
    /* Achsen X, Y, Z wie --achse-x bis --achse-z in css/tokens.css */
    achseX: C('#ef4444'),
    achseY: C('#10b981'),
    achseZ: C('#38bdf8')
  },
  hell: {
    grund: C('#e4e8e8'),
    schein: C('#ffffff'),
    boden: C('#d9dede'),
    akzent: C('#0a7a6d'),
    text: C('#14181a'),
    metall: C('#8b9294'),
    metall2: C('#747b7d'),
    gravur: C('#20282a'),
    rot: C('#d0251a'),
    twin: C('#1d4ed8'),
    safe: C('#9a5b00'),
    vis: C('#15803d'),
    ai: C('#6d28d9'),
    mon: C('#be185d'),
    achseX: C('#c21f14'),
    achseY: C('#047857'),
    achseZ: C('#0369a1')
  }
};
/** Farben, die mit dem Lichtschalter mitgehen: farbe('akzent') liefert ein THREE.Color, das sich selbst nachführt */
let hellJetzt = 0, alarmJetzt = 0;
const lebend = new Map();
export const farbe = (n) => {
  if (!lebend.has(n)) lebend.set(n, PAL.dunkel[n].clone().lerp(PAL.hell[n], hellJetzt));
  return lebend.get(n);
};
export const uni = {
  uHell: { value: 0 },
  uGrund: { value: farbe('grund') },
  uSchein: { value: farbe('schein') },
  uAkzent: { value: farbe('akzent') },
  uZeit: { value: 0 },
  uScheinRicht: { value: new V3(-0.8, 0.5, 0.05).normalize() },
  uAlarm: { value: 0 },
  uWeg: { value: 0 },
  uDa: { value: 1e3 }
};
/** Bühne gibt den Raum frei: innerhalb uWeg (Szene wächst) und außerhalb uDa (Bühne kehrt zurück) wird nichts gezeichnet */
export const LOCH = (v) => `{ float rw=length(${v}); if(rw<uWeg||rw>uDa) discard; }`;
export const HIMMEL = `uniform vec3 uGrund,uSchein,uScheinRicht; uniform float uHell; vec3 himmel(vec3 d){ float h=clamp(d.z,-1.,1.); float k=pow(max(dot(normalize(d+vec3(0,0,.02)),uScheinRicht),0.),5.); float s=exp(-abs(h-.03)*5.5)*k; return mix(uGrund*(1.-.35*smoothstep(.0,.9,h)*(1.-uHell)),uSchein,s*mix(.95,.8,uHell)); }`;

const mische = () => {
  for (const [n, c] of lebend) {
    c.copy(PAL.dunkel[n]).lerp(PAL.hell[n], hellJetzt);
    if (n === 'akzent') c.lerp(PAL[hellJetzt > 0.5 ? 'hell' : 'dunkel'].rot, alarmJetzt);
  }
};
export const setzeAlarm = (k) => {
  if (Math.abs(k - alarmJetzt) > 0.002 || (k === 0 && alarmJetzt)) {
    alarmJetzt = k;
    uni.uAlarm.value = k;
    mische();
  }
};
const spiegelU = { tSpiegel: { value: null }, uSm: { value: new THREE.Matrix4() }, uSpiegel: { value: 1 } };

function drehkoerper(profil, n = 256) {
  const g = new THREE.LatheGeometry(profil.map(([r, z]) => new THREE.Vector2(r, z)).reverse(), n);
  g.rotateX(Math.PI / 2);
  /* LatheGeometry mittelt die Normalen über die Fase: Ebene Flächen wären schief beleuchtet, je Dreieck anders */
  const p = g.attributes.position, q = g.attributes.normal, j = profil.length;
  const eben = (a, b) => b && Math.abs(a[1] - b[1]) < 1e-6 && Math.abs(a[0] - b[0]) > 0.01, P = profil.slice().reverse();
  for (let i = 0; i < p.count; i++) {
    const k = i % j;
    if (eben(P[k], P[k - 1]) || eben(P[k], P[k + 1])) q.setXYZ(i, 0, 0, Math.sign(q.getZ(i)) || 1);
  }
  return g;
}
function ringprofil(a, b, oben, dicke, f = 0.0022) {
  return [
    [a, oben - dicke],
    [a, oben - f],
    [a + f * 0.3, oben - f * 0.3],
    [a + f, oben],
    [b - f, oben],
    [b - f * 0.3, oben - f * 0.3],
    [b, oben - f],
    [b, oben - dicke]
  ];
}
const nk = (p) => {
  const o = [];
  p.forEach((x, i) => {
    o.push(x);
    if (i && i < p.length - 1) o.push(x);
  });
  return p;
};
/** Gravur in Polarkoordinaten: Teilstriche + Kreise, kantenglatt aus fwidth; uGravur = Strichplan je Fläche */
export function metall(o, muster) {
  const m = new THREE.MeshPhysicalMaterial({
    color: farbe(o.f || 'metall'),
    metalness: 0.92,
    roughness: o.r ?? 0.42,
    anisotropy: 0.65,
    anisotropyRotation: 0
  });
  m.color = farbe(o.f || 'metall');
  m.defines = { ...m.defines, MUSTER: muster };
  m.userData.u = { uDreh: { value: 0 }, uPuls: { value: 0 }, uGlimm: { value: o.glimm || 0 } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uni, spiegelU, m.userData.u, { uGravur: { value: farbe('gravur') } });
    s.vertexShader = s.vertexShader.replace(
      '#include <common>',
      '#include <common>\nvarying vec3 vO; varying vec3 vNo; varying vec3 vWm; varying vec3 vRund;'
    ).replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvRund=normalMatrix*vec3(-position.y,position.x,0.); vO=position; vNo=normal; vWm=(modelMatrix*vec4(position,1.)).xyz;'
    );
    s.fragmentShader = s.fragmentShader.replace(
      '#include <shadowmap_pars_fragment>',
      '#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>'
    ).replace(
      '#include <common>',
      `#include <common>
      varying vec3 vO; varying vec3 vNo; varying vec3 vWm; varying vec3 vRund; uniform sampler2D tSpiegel; uniform mat4 uSm; uniform float uSpiegel; uniform vec3 uGravur,uAkzent; uniform float uDreh,uPuls,uGlimm,uHell,uZeit,uWeg,uDa; float gGl=0.;
      float str(float x,float b,float w){ return 1.-smoothstep(b-w,b+w,abs(x)); }
      float teil(float a,float n,float r,float b,float px){ float t=a*n/6.2831853; float d=abs(fract(t+.5)-.5)/n*6.2831853*r; return 1.-smoothstep(b-px*.6,b+px*.6,d); }
      float zone(float r,float a,float b,float px){ return smoothstep(a-px,a+px,r)*(1.-smoothstep(b-px,b+px,r)); }`)
      .replace('#include <clipping_planes_fragment>', LOCH('vWm'))
      .replace('#include <color_fragment>', `#include <color_fragment>
      { float r=length(vO.xy),a=atan(vO.y,vO.x),px=max(length(fwidth(vO.xy)),1e-5)*.75; float g=0.; if(vNo.z>.9){
      #if MUSTER==1
        g=max(g,teil(a,360.,r,.00035,px)*zone(r,.578,.588,px)*.75); g=max(g,teil(a,72.,r,.0005,px)*zone(r,.571,.588,px)); g=max(g,teil(a,12.,r,.0007,px)*zone(r,.556,.588,px));
      #elif MUSTER==2
        g=max(g,teil(a,240.,r,.0005,px)*zone(r,1.072,1.086,px)*.6); g=max(g,teil(a,48.,r,.0007,px)*zone(r,1.064,1.086,px)); g=max(g,(str(r-.752,.0004,px)+str(r-1.055,.0004,px))*.5);
      #endif
      }
      float dst=1./(1.+px*260.); g=clamp(g,0.,1.); diffuseColor.rgb=mix(diffuseColor.rgb,uGravur*mix(.9,.35,uHell),g*mix(.62,.85,uHell)*mix(.55,1.,dst)); gGl=g; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n { float r=length(vO.xy); float px=length(fwidth(vO.xy)); float b=mix(fract(sin(floor(r*2600.)*78.233)*43758.5453),.5,smoothstep(.00006,.0002,px)); roughnessFactor*=.90+.20*b; roughnessFactor=mix(roughnessFactor,.75,gGl*.6); }')
      /* Schliff läuft im Kreis. three.js schätzt die Richtung sonst je Dreieck aus den Texturkoordinaten: Zacken, die mit der Kamera wandern */
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
      { vec3 ta=vRund-dot(vRund,normal)*normal+vec3(1e-6,0.,0.); material.anisotropyT=normalize(ta); material.anisotropyB=normalize(cross(normal,material.anisotropyT)); }`)
      .replace('#include <opaque_fragment>', `
      { float sch=1.; 
      #ifdef USE_SHADOWMAP
        sch=getShadowMask();
      #endif
        outgoingLight*=mix(1.,sch,mix(.42,.46,uHell));
        if(uSpiegel>0.&&vNo.z>.9){ vec2 rd=normalize(vWm.xy+1e-5); vec4 sp=vec4(0.); float w=0.; vec4 q0=uSm*vec4(vWm.xy,0.,1.),q1=uSm*vec4(vWm.xy+rd*.011,0.,1.); float lod=clamp(log2(length((q1.xy/q1.w-q0.xy/q0.w)*vec2(textureSize(tSpiegel,0)))+.01),1.6,5.); /* Unschärfe so groß wie der Abstand der Abtastungen: glatt ohne Zufallskorn, das bei Bewegung flimmert */ for(int i=0;i<11;i++){ float o=(float(i)-5.)/5.; vec4 q=uSm*vec4(vWm.xy+rd*o*.055,0.,1.); float g=exp(-o*o*2.6); vec4 t=textureLod(tSpiegel,q.xy/q.w,lod); sp+=vec4(min(t.rgb,vec3(3.)),t.a)*g; w+=g; } sp/=w; float f=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.); outgoingLight=outgoingLight*(1.-sp.a*mix(.62,.40,uHell))+sp.rgb*mix(.105+.30*f,.16+.25*f,uHell)*uSpiegel; }
        outgoingLight+=uAkzent*(uGlimm*gGl+uPuls)*mix(1.,.4,uHell); }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'metall2' + muster;
  return m;
}
/** Leuchtfuge: gleiche Fläche, Stärke je Winkel über uKopf (Lichtpuls läuft um) */
export function leuchtband(farbname = 'akzent', x = {}) {
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uF: { value: farbe(farbname) },
      uK: { value: 1 },
      uGrundk: { value: 0.35 },
      uKopf: { value: 0 },
      uBreit: { value: 0.0 },
      uHell: uni.uHell,
      uWeg: uni.uWeg,
      uDa: uni.uDa,
      ...x.uniforms
    },
    vertexShader: 'varying vec3 vO,vWm; void main(){ vO=position; vWm=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 vO,vWm; uniform vec3 uF; uniform float uK,uGrundk,uKopf,uBreit,uHell,uWeg,uDa;
    void main(){ ${LOCH('vWm')} float a=atan(vO.y,vO.x); float d=mod(uKopf-a+6.2831853*2.,6.2831853); float p=uBreit>0.?exp(-d/uBreit):0.; float k=uGrundk+p*(1.-uGrundk)*1.6; gl_FragColor=vec4(uF*mix(uK*k*2.4,1.,uHell),mix(1.,clamp(uK*k*1.3,0.,1.),uHell));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }`
  });
  return m;
}
export function sektor(a, b, w0, w1, oben, dicke, fase = 0.0016) {
  const s = new THREE.Shape(), n = 40;
  for (let i = 0; i <= n; i++) {
    const w = w0 + (w1 - w0) * i / n;
    s[i ? 'lineTo' : 'moveTo'](Math.cos(w) * (b - fase), Math.sin(w) * (b - fase));
  }
  for (let i = n; i >= 0; i--) {
    const w = w0 + (w1 - w0) * i / n;
    s.lineTo(Math.cos(w) * (a + fase), Math.sin(w) * (a + fase));
  }
  const g = new THREE.ExtrudeGeometry(
    s,
    {
      depth: dicke - 2 * fase,
      bevelEnabled: true,
      bevelThickness: fase,
      bevelSize: fase,
      bevelSegments: 3,
      curveSegments: 1
    }
  );
  g.translate(0, 0, oben - dicke + fase);
  return g;
}

export class Buehne {
  constructor(flaeche, guete = 3) {
    const R = this.R = new THREE.WebGLRenderer({
      canvas: flaeche,
      antialias: false,
      powerPreference: 'high-performance',
      failIfMajorPerformanceCaveat: true,
      stencil: false,
      depth: false
    });
    const gl = R.getContext(),
      info = gl.getExtension('WEBGL_debug_renderer_info'),
      name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    if (/swiftshader|llvmpipe|softpipe|basic render/i.test(name)) {
      R.dispose();
      throw new Error('Keine Grafikbeschleunigung: ' + name);
    } // Standbilder statt weniger Bilder je Sekunde
    R.toneMapping = THREE.NeutralToneMapping;
    R.toneMappingExposure = 1.12;
    R.shadowMap.enabled = true;
    R.shadowMap.type = THREE.PCFShadowMap;
    R.info.autoReset = false;
    this.guete = guete;
    this.kegel = 0; // Stärke des Lichtkegels (kegel.js)
    this.dip = 1; // Abdunklung beim Verlassen einer Szene (szenen.js)
    this.S = new THREE.Scene();
    this.dinge = new THREE.Group();
    this.S.add(this.dinge);
    this.spiegelZ = 0;
    this.K = new THREE.PerspectiveCamera(28, 1, 0.08, 40);
    this.K.up.set(0, 0, 1);
    this.nach = new Nach(R);
    this.hell = 0;
    this.licht();
    this.boden();
    this.scheiben();
    this.staub();
    this.umwelt();
    flaeche.addEventListener('webglcontextrestored', () => this.umwelt());
  }
  umwelt() {
    this.karten = {
      dunkel: lichtkarte(this.R, { grund: 0.17, boden: 0.02, decke: 4.2, streif: 15, kante: 9 }),
      hell: lichtkarte(this.R, { grund: 0.82, boden: 0.5, decke: 4.0, streif: 7.5, kante: 3.4, ton: 1 })
    };
    this.S.environment = this.karten[this.hell > 0.5 ? 'hell' : 'dunkel'];
  }
  licht() {
    const k = this.sonne = new THREE.DirectionalLight(0xfff8ef, 2.2);
    k.position.set(1.5, -1.7, 2.9);
    k.castShadow = true;
    k.shadow.mapSize.set(2048, 2048);
    k.shadow.radius = 5;
    k.shadow.normalBias = 0.006;
    k.shadow.bias = -0.0002;
    Object.assign(k.shadow.camera, { left: -1.25, right: 1.25, top: 1.25, bottom: -1.25, near: 0.8, far: 6.5 });
    const g = this.gegen = new THREE.DirectionalLight(0xbfe9ff, 0.9);
    g.position.set(-2.4, 1.6, 1.5);
    /* Lichtbogen im Schlusskapitel (kapitel/funken.js): von Anfang an dabei und dunkel, sonst übersetzt three.js beim ersten Funken alle Stoffe neu; Ebenen wie der Lichtkegel (kegel.js) */
    const s = this.schweiss = new THREE.PointLight(0xbcd6ff, 0, 0.9, 2);
    for (const l of [1, 6]) s.layers.enable(l);
    this.S.add(k, k.target, g, s);
    const dom = new THREE.Mesh(
      new THREE.SphereGeometry(18, 48, 32),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: uni,
        vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
        fragmentShader: `varying vec3 d; ${HIMMEL} void main(){ vec3 q=normalize(d); if(q.z<0.) q.z*=-.15; gl_FragColor=vec4(himmel(q),1.); }` // unter dem Horizont wie der Boden, sonst steht dessen Rand als Strich im Bild
      })
    );
    dom.frustumCulled = false;
    dom.renderOrder = 20; /* Himmel und Boden zuletzt: Verdecktes wird gar nicht erst berechnet, das Bild bleibt gleich */
    this.dom = dom;
    this.S.add(dom);
  }
  boden() {
    this.spiegel = new THREE.WebGLRenderTarget(
      8,
      8,
      { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }
    );
    this.sk = new THREE.PerspectiveCamera();
    this.sm = spiegelU.uSm.value;
    spiegelU.tSpiegel.value = this.spiegel.texture;
    const m = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0 });
    m.color = farbe('boden');
    this.bu = { uAuge: { value: new V3() }, uWeit: { value: 1 } };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uni, this.bu);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace(
        '#include <project_vertex>',
        '#include <project_vertex>\n vW=(modelMatrix*vec4(transformed,1.)).xyz;'
      );
      s.fragmentShader = s.fragmentShader.replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vW; uniform float uWeit,uWeg,uDa; uniform vec3 uAuge,uAkzent;\n${HIMMEL}`
      ).replace(
        '#include <clipping_planes_fragment>',
        LOCH('vW')
      ).replace(
        '#include <opaque_fragment>',
        `
        vec3 d=normalize(vW-uAuge); float r=length(vW.xy); float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5;
        outgoingLight*=mix(1.,smoothstep(1.02,1.42,r),.85); float rs=max(r-1.09,0.); outgoingLight+=uAkzent*(exp(-rs*26.)*.30+exp(-rs*6.)*.045)*mix(1.,.25,uHell)*(1.+n*.12);
        float weg=smoothstep(1.5,4.6,r)*uWeit; outgoingLight=mix(outgoingLight,himmel(vec3(d.xy,abs(d.z)*.15)),weg);
        #include <opaque_fragment>`);
    };
    const b = this.flur = new THREE.Mesh(new THREE.CircleGeometry(17, 96), m);
    b.position.z = MASS.boden;
    b.receiveShadow = true;
    b.renderOrder = 19;
    this.S.add(b);
  }
  /** Feiner Staub im Licht: wenige Punkte, sehr leise, gibt der Luft Tiefe */
  staub() {
    const n = 420, p = new Float32Array(n * 3), z = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.2832, r = 0.15 + Math.sqrt(Math.random()) * 1.9;
      p[i * 3] = Math.cos(a) * r;
      p[i * 3 + 1] = Math.sin(a) * r;
      p[i * 3 + 2] = 0.02 + Math.random() * 1.1;
      z[i] = Math.random();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('zufall', new THREE.BufferAttribute(z, 1));
    this.su = { uGross: { value: 1 }, uDa: { value: 1 } };
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { ...uni, ...this.su },
      vertexShader: `attribute float zufall; uniform float uZeit,uGross; varying float vA; void main(){ vec3 q=position; float t=uZeit*.05+zufall*40.; q.xy+=vec2(sin(t*1.3+zufall*20.),cos(t+zufall*33.))*.07; q.z=mod(q.z+uZeit*.006*(.4+zufall),1.12); vec4 v=modelViewMatrix*vec4(q,1.); gl_Position=projectionMatrix*v; float e=-v.z; gl_PointSize=clamp(uGross*(.0011+.0016*zufall)/e,1.,7.); vA=(.25+.75*zufall)*smoothstep(.25,.6,e)*smoothstep(3.6,1.4,e)*(.6+.4*sin(uZeit*.6+zufall*50.))*smoothstep(0.,.08,q.z)*smoothstep(1.12,.8,q.z); }`,
      fragmentShader: `varying float vA; uniform float uHell,uDa; void main(){ float d=length(gl_PointCoord-.5); float a=smoothstep(.5,.0,d)*vA*(1.-uHell)*uDa*.34; gl_FragColor=vec4(vec3(.78,.95,.95)*a,a); }`
    });
    this.staubkorn = new THREE.Points(g, m);
    this.staubkorn.frustumCulled = false;
    this.staubkorn.renderOrder = 8;
    this.S.add(this.staubkorn);
  }
  scheiben() {
    const g = this.buehne = new THREE.Group(), M = MASS, netz = (geo, m, schatten = false) => {
      const o = new THREE.Mesh(geo, m);
      o.receiveShadow = true;
      o.castShadow = schatten;
      return o;
    };
    this.S.add(g);
    this.mInnen = metall({ f: 'metall', r: 0.44 }, 1);
    g.add(this.innen = netz(drehkoerper([[0, 0], ...ringprofil(0.0001, M.innen, 0, 0.03).slice(4)]), this.mInnen));
    const tief = netz(drehkoerper(ringprofil(0.55, 1.09, -0.012, 0.03)), (() => {
      const m = new THREE.MeshStandardMaterial({ color: '#050606', roughness: 0.8 });
      m.onBeforeCompile = (s) => {
        s.uniforms.uWeg = uni.uWeg;
        s.uniforms.uDa = uni.uDa;
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWm;').replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvWm=(modelMatrix*vec4(position,1.)).xyz;'
        );
        s.fragmentShader = s.fragmentShader.replace(
          '#include <common>',
          '#include <common>\nvarying vec3 vWm; uniform float uWeg,uDa;'
        ).replace(
          '#include <clipping_planes_fragment>',
          LOCH('vWm')
        );
      };
      return m;
    })(), false);
    g.add(tief);
    /* feine Linie mitten in der Fuge (User 2026-12-26: dünner und dezenter); knapp unter der Kante, sonst verdeckt sie bei flachem Blick der Rand der Scheibe */
    const fuge = (a, b) => {
      const o = new THREE.Mesh(new THREE.RingGeometry((a + b) / 2 - 0.0014, (a + b) / 2 + 0.0014, 256, 1), leuchtband());
      o.position.z = -0.0015;
      return o;
    };
    this.fuge1 = fuge(M.innen, M.prA);
    this.fuge2 = fuge(M.prB, M.auA);
    g.add(this.fuge1, this.fuge2);
    this.pruef = [];
    for (let i = 0; i < 7; i++) {
      const w = Math.PI * 2 / 7,
        a = i * w + 0.0045,
        b = (i + 1) * w - 0.0045,
        m = metall({ f: 'metall2', r: 0.36 }, 0),
        s = new THREE.Group(),
        k = netz(sektor(M.prA, M.prB, a, b, 0, 0.024), m);
      s.add(k);
      const l = new THREE.Mesh(
        new THREE.RingGeometry(M.prB - 0.011, M.prB - 0.009, 48, 1, a + 0.03, b - a - 0.06),
        leuchtband()
      );
      l.position.z = 0.0004;
      l.material.uniforms.uK.value = 0.0;
      s.add(l);
      s.userData = { m, l, w: (a + b) / 2 };
      g.add(s);
      this.pruef.push(s);
    }
    const r = this.ring = new THREE.Group();
    g.add(r);
    this.mAussen = metall({ f: 'metall', r: 0.46 }, 2);
    r.add(netz(drehkoerper(ringprofil(M.auA, M.auB, 0, 0.04)), this.mAussen));
    this.plaetze = [];
    const puck = drehkoerper([[0, 0.004], [0.079, 0.004], [0.0815, 0.0028], [0.0825, 0.0005], [0.0825, -0.002]], 96),
      pr = new THREE.RingGeometry(0.0845, 0.0875, 96, 1),
      pm = metall({ f: 'metall2', r: 0.3 }, 0);
    for (let i = 0; i < M.plaetze; i++) {
      const w = i * Math.PI * 2 / M.plaetze, p = new THREE.Group(), teller = new THREE.Group(), kreis = new THREE.Group();
      p.position.set(Math.cos(w) * M.platz, Math.sin(w) * M.platz, 0);
      p.rotation.z = w;
      teller.add(kreis);
      kreis.add(netz(puck, pm));
      const l = new THREE.Mesh(pr, leuchtband());
      l.position.z = 0.0006;
      l.material.uniforms.uK.value = 0.12;
      kreis.add(l);
      p.add(teller);
      p.userData = { l, w, teller, kreis };
      r.add(p);
      this.plaetze.push(p);
    }
    this.kante = new THREE.Mesh(drehkoerper([[M.auB - 0.012, -0.0445], [M.auB - 0.012, -0.0405]]), leuchtband());
    this.kante.material.uniforms.uGrundk.value = 1;
    g.add(this.kante);
  }
  /** 0 = dunkel, 1 = hell; Farben weich, Lichtkarte wechselt im dunkelsten Moment */
  setzeHell(h) {
    this.hell = h;
    uni.uHell.value = h;
    hellJetzt = h;
    mische();
    this.S.environment = this.karten[h > 0.5 ? 'hell' : 'dunkel'];
    const t = Math.abs(h - 0.5) * 2;
    const k = this.kegel; // Lichtkegel (kegel.js): 1 = an, das übrige Licht tritt zurück
    this.umlicht = (h > 0.5 ? 0.92 : 1) * (0.25 + 0.75 * t);
    const { lerp } = THREE.MathUtils;
    this.soll = {
      um: this.umlicht * this.dip * lerp(1.25 - 0.25 * k, 1 - 0.5 * k, h),
      sonne: lerp(2.1, 2.5, h) * (0.3 + 0.7 * t) * (1 - lerp(0.66, 0.86, h) * k),
      gegen: lerp(0.9, 0.3, h) * (1 - 0.6 * k),
      vig: lerp(0.34, 0.06, h) + 0.14 * k,
      glueh: lerp(0.08, 0.02, h),
      schwelle: lerp(0.95, 1.6, h)
    };
    if (!this.ist) this.lichtNach();
    this.nach.korn = THREE.MathUtils.lerp(0.016, 0.008, h);
  }
  /** Lichtstärken weich zum Soll: Beim Wechsel Bühne – Halle – Halle springt sonst die Helligkeit in einem einzigen Bild. Ohne dt sofort */
  lichtNach(dt) {
    const k = dt ? 1 - Math.exp(-9 * dt) : 1, I = this.ist ||= { ...this.soll };
    for (const n in I) I[n] += (this.soll[n] - I[n]) * k;
    this.S.environmentIntensity = I.um;
    this.sonne.intensity = I.sonne;
    this.gegen.intensity = I.gegen;
    this.nach.vig = I.vig;
    this.nach.glueh = I.glueh;
    this.nach.schwelle = I.schwelle;
  }
  /** Licht der aktiven Szene (oder null = Bühne); k 0…1 dämpft den Wechsel der Lichtkarte */
  weltlicht(w, k = 1) {
    const h = this.hell, t = 0.75 + 0.25 * k, { lerp } = THREE.MathUtils;
    if (w) {
      this.S.environment = w.karte;
      this.umlicht = lerp(w.umDunkel, w.umHell, h) * t;
      this.soll = {
        um: this.umlicht,
        sonne: lerp(w.sonneDunkel, w.sonneHell, h) * t,
        gegen: 0,
        vig: lerp(0.34, 0.06, h),
        schwelle: lerp(1.0, 1.35, h),
        glueh: lerp(0.08, 0.04, h)
      };
      this.mitWelt = true;
    } else if (this.mitWelt) {
      this.mitWelt = false;
      this.setzeHell(h);
    }
  }
  masse(b, h, d) {
    if (b === this.b && h === this.h && d === this.d) return;
    this.d = d;
    this.R.setPixelRatio(d);
    this.R.setSize(b, h, false);
    const w = Math.round(b * d), k = Math.round(h * d);
    this.nach.masse(w, k);
    this.spiegel.setSize(w >> 1, k >> 1);
    this.su.uGross.value = k / 2 / Math.tan(14 * Math.PI / 180);
    this.K.aspect = b / h;
    this.b = b;
    this.h = h;
  }
  spiegelbild() {
    const { K, sk, R, S } = this, z = this.spiegelZ;
    sk.near = K.near;
    sk.far = K.far;
    K.updateMatrixWorld();
    sk.projectionMatrix.copy(K.projectionMatrix);
    sk.projectionMatrix.elements[8] *= -1;
    sk.projectionMatrixInverse.copy(sk.projectionMatrix).invert();
    sk.matrixAutoUpdate = false;
    sk.matrixWorldAutoUpdate = false;
    sk.matrixWorld.copy(F1.makeScale(1, 1, -1).setPosition(0, 0, 2 * z)).multiply(K.matrixWorld).multiply(
      F2.makeScale(-1, 1, 1)
    );
    sk.matrixWorldInverse.copy(sk.matrixWorld).invert();
    this.sm.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(sk.projectionMatrix).multiply(
      sk.matrixWorldInverse
    );
    const weg = S.children.filter((o) => o.visible && !o.isLight && o !== this.dinge && !o.userData.spiegeln);
    for (const o of weg) o.visible = false;
    const cc = R.getClearAlpha();
    R.setClearColor(0, 0);
    R.shadowMap.autoUpdate = false;
    R.setRenderTarget(this.spiegel);
    R.clear();
    R.render(S, sk);
    R.shadowMap.autoUpdate = true;
    R.setClearAlpha(cc);
    for (const o of weg) o.visible = true;
  }
  /** Programme, Netze und Texturen neuer Körper vorab auf die Grafikkarte bringen, ohne sie zu zeigen: in Häppchen, damit das Bild weiterläuft (js/haeppchen.js) */
  async waerme(L) {
    const { R, S } = this, dinge = [], W = [], gesehen = new Set();
    if (!L.length) return;
    const uebersetze = (g) => haeppchen(R, () => {
      const z = R.getRenderTarget();
      R.setRenderTarget(this.nach.szene);
      W.push(R.compileAsync(g, this.K, S));
      R.setRenderTarget(z);
    }, 0.3);
    for (const g of L) {
      let licht = false;
      const neu = [];
      g.traverse((o) => {
        licht ||= o.isLight;
        if (o.geometry) neu.push(o);
      });
      dinge.push(...neu);
      if (licht) await uebersetze(g); // eigene Lichter gehören zum Programm: nur als Ganzes richtig
      else for (const o of neu) {
        const art = [[].concat(o.material).map((m) => m?.id), o.type, o.receiveShadow, Object.keys(o.geometry.attributes), Object.keys(o.geometry.morphAttributes)].join('|');
        if (gesehen.has(art)) continue;
        gesehen.add(art);
        await uebersetze(o);
      }
    }
    await Promise.all(W);
    if (!this.wk) {
      this.wk = new THREE.OrthographicCamera(-30, 30, 30, -30, -40, 40);
      this.wk.layers.set(6);
      this.wz = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
      for (const l of [this.sonne, this.gegen]) l.layers.enable(6);
    }
    for (let i = 0; i < dinge.length;) {
      const T = [];
      let punkte = 0;
      while (i < dinge.length && T.length < 24 && (!T.length || punkte < 6e4)) {
        punkte += dinge[i].geometry.attributes.position?.count || 0;
        T.push(dinge[i++]);
      }
      await haeppchen(R, () => this.probe(T, this.wz), Math.min(1, 0.3 + punkte / 1e5));
    }
    await atem(R);
  }
  /** erste Zeichnung in ein winziges Bild; danach ist alles wieder, wie es war */
  probe(T, ziel) {
    const { R, S } = this, M = new Map(), z = R.getRenderTarget(), au = R.shadowMap.autoUpdate;
    for (const o of T) {
      for (let p = o; p && p !== S; p = p.parent) if (!M.has(p)) {
        M.set(p, [p.visible, p.layers.mask, p.frustumCulled]);
        p.visible = true;
      }
      o.layers.enable(6);
      o.frustumCulled = false;
    }
    R.shadowMap.autoUpdate = false;
    R.setRenderTarget(ziel);
    R.render(S, this.wk);
    R.setRenderTarget(z);
    R.shadowMap.autoUpdate = au;
    for (const [o, [v, m, f]] of M) {
      o.visible = v;
      o.layers.mask = m;
      o.frustumCulled = f;
    }
  }
  /** Das erste echte Bild vorbereiten: Der Treiber stellt jedes Programm auf Kantenglättung und Schattenkarte um, sobald es zum ersten Mal damit zeichnet. Alle zusammen hielten den Film im Ladebildschirm 0,8 s an,
      deshalb einzeln, je Stoff ein sichtbarer Körper. halt() = nicht mehr nötig, die Seite läuft schon */
  async probebild(halt) {
    const { R, S } = this, ziel = this.nach.szene.clone(), je = new Map(), soll = R.shadowMap.needsUpdate, z = R.getRenderTarget();
    ziel.setSize(4, 4);
    S.traverseVisible((o) => {
      if (o.geometry && o.material && !je.has(o.material)) je.set(o.material, o);
    });
    R.shadowMap.needsUpdate = true; // legt die Schattenkarte an, noch leer
    R.setRenderTarget(ziel);
    R.render(S, this.wk);
    R.setRenderTarget(z);
    R.shadowMap.needsUpdate = soll;
    for (const o of je.values()) {
      if (halt()) break;
      await haeppchen(R, () => this.probe([o], ziel));
    }
    ziel.dispose();
  }
  zeichne(zeit) {
    const { R, K, S, davor } = this; // davor: Bilder vor der Bühne (kapitel/gesamt.js); decken sie alles, ruht sie
    R.info.reset();
    uni.uZeit.value = zeit;
    if (!davor?.deckt) {
      K.getWorldPosition(this.bu.uAuge.value);
      const sp = this.guete > 1 && this.innen.visible && this.buehne.visible;
      spiegelU.uSpiegel.value = sp ? BODEN : 0;
      if (sp) this.spiegelbild();
      R.setRenderTarget(this.nach.szene);
      R.clear();
      R.render(S, K);
    }
    davor?.male();
    this.nach.fertig(K, zeit);
    davor?.danach();
  }
}
const F1 = new THREE.Matrix4(), F2 = new THREE.Matrix4();
