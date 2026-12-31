// Szenen: echte Geometrie des Projekts mit gebackenem Licht. Jeder Eckpunkt trägt Farbe, Rauheit, Metall, Licht und den Anteil des Hauptlichts.
import * as THREE from 'three';
import { uni, farbe, HIMMEL } from './buehne.js';
import { RAUSCH, machStoff } from './stoffe.js';
import { auftrag } from './modell.js';
import { hochladen, atem } from './haeppchen.js';
const A8 = (a, n) => new THREE.BufferAttribute(a, n, true), TL = new THREE.TextureLoader();
/** Sichtbarer Teil einer Szene: Kugel mit unruhigem Rand */
const WELLE = `{ float r=length(vWe-uMitte)+(rausch(vWe*7.)-.5)*.16+(rausch(vWe*31.)-.5)*.05; if(r>uRadius||r<uInnen) discard; float b=.02+min(uRadius,4.)*.035, c=.02+min(uInnen,4.)*.035; gGlut=max(smoothstep(b,0.,uRadius-r),smoothstep(c,0.,r-uInnen)*step(.001,uInnen)); }`;
/** art 'fest' = gebacken · 'teil' = beweglich (Umgebung + Sonne) */
export function weltStoff(w, art, o = {}) {
  const m = new THREE.MeshStandardMaterial({
    map: o.map || null,
    alphaTest: o.at || 0,
    side: o.seite === 2 ? THREE.DoubleSide : THREE.FrontSide,
    roughness: o.r_ ?? 1,
    metalness: o.m_ ?? 0
  }),
    fest = art === 'fest';
  if (o.e) {
    m.emissive.setRGB(...o.e);
    if (m.map) m.emissiveMap = m.map;
  }
  m.userData.glut = { value: 1 };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uni, w.u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 wa; varying vec4 vA; varying vec3 vWe; ${fest ? 'attribute vec4 wb; attribute float wm; varying vec4 vB; varying float vM;' : ''}`).replace('#include <project_vertex>', `#include <project_vertex>
      vWe=(modelMatrix*vec4(transformed,1.)).xyz; vA=vec4(wa.rgb*wa.rgb,wa.a); ${fest ? 'vB=wb; vM=wm;' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vA; varying vec3 vWe; uniform float uRadius,uInnen,uRmax,uRest,uWeit0,uWeit1,uZeit,uFern; uniform vec3 uMitte,uGlut,uAuge; float gGlut=0.; ${fest ? 'varying vec4 vB; varying float vM;' : ''}
      ${RAUSCH} ${HIMMEL}`).replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>')
      .replace('#include <clipping_planes_fragment>', WELLE).replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb*=vA.rgb;')
      .replace('#include <opaque_fragment>', `outgoingLight*=uFern; outgoingLight+=uGlut*gGlut*gGlut*6.*mix(1.,.45,uHell); { float d=length(vWe.xy-uMitte.xy); float f=smoothstep(uWeit0,uWeit1,d); if(f>0.){ vec3 dr=normalize(vWe-uAuge); outgoingLight=mix(outgoingLight,himmel(vec3(dr.xy,abs(dr.z)*.15)),f); } }\n #include <opaque_fragment>`);
    if (fest)
      s.fragmentShader = s.fragmentShader.replace(
        '#include <roughnessmap_fragment>',
        'float roughnessFactor=max(vA.a,.12);'
      ).replace(
        '#include <metalnessmap_fragment>',
        'float metalnessFactor=vM;'
      )
        .replace('#include <aomap_fragment>', `{ vec3 L=vB.rgb*vB.rgb*uRmax; float mx=max(L.r,max(L.g,L.b)); L*=mix(uRest,1.,smoothstep(1.15,1.7,mx)); float key=vB.a*vB.a*1.2, sch=1.;
      #ifdef USE_SHADOWMAP
        sch=getShadowMask();
      #endif
      #if NUM_DIR_LIGHTS > 0
        vec3 so=directionalLights[0].color;
      #else
        vec3 so=vec3(0.);
      #endif
        vec3 alb=diffuseColor.rgb*(1.-metalnessFactor); reflectedLight.directDiffuse=alb*so*key*sch*.3183; float nah=1.-smoothstep(.85,1.2,length(vWe.xy)); reflectedLight.indirectDiffuse=alb*L*mix(1.,mix(1.,sch,.22),nah);
        float occ=clamp(dot(L,vec3(.33))/max(uRest*.42,.01),0.,1.); reflectedLight.indirectSpecular*=occ*mix(1.,.72,step(.5,1.-metalnessFactor)*0.+roughnessFactor*.6); reflectedLight.directSpecular*=clamp(key*1.4,0.,1.); }`);
    else s.fragmentShader = s.fragmentShader.replace(
      '#include <aomap_fragment>',
      'reflectedLight.indirectDiffuse*=vA.a; reflectedLight.indirectSpecular*=vA.a;'
    );
  };
  m.customProgramCacheKey = () => ['welt', art, !!o.map, !!o.e, o.at || 0, m.side].join('|');
  return m;
}
/** schreibt die Tiefe von Glas erst nach allen Farben: die Unschärfe hält sich damit an das Glas statt an den Hintergrund */
const TIEF = [THREE.FrontSide, THREE.DoubleSide].map(
  (side) => new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: true, transparent: true, side })
);
export const tiefe = (g, seite) => {
  const m = new THREE.Mesh(g, TIEF[seite === THREE.DoubleSide ? 1 : 0]);
  m.renderOrder = 95;
  m.userData.keinSpiegel = true;
  return m;
};
/** Glas, Folien, Schilder mit Alpha */
function durchStoff(w, o) {
  const m = new THREE.MeshPhysicalMaterial({
    map: o.map || null,
    transparent: true,
    depthWrite: false,
    opacity: o.o,
    roughness: Math.max(o.r_, 0.04),
    metalness: o.m_,
    side: o.seite === 2 ? THREE.DoubleSide : THREE.FrontSide,
    blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending,
    clearcoat: o.typ === 'Physical' ? 1 : 0,
    clearcoatRoughness: 0.03
  });
  if (o.typ === 'Basic') {
    m.emissive.setRGB(1, 1, 1);
    m.emissiveMap = m.map;
    m.emissiveIntensity = 0.75;
    m.color.setRGB(0, 0, 0);
  } else if (o.e) {
    m.emissive.setRGB(...o.e);
    if (m.map) m.emissiveMap = m.map;
  }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uni, w.u);
    s.vertexShader = s.vertexShader.replace(
      '#include <common>',
      '#include <common>\n attribute vec4 wa; varying vec4 vA; varying vec3 vWe;'
    ).replace(
      '#include <project_vertex>',
      '#include <project_vertex>\n vWe=(modelMatrix*vec4(transformed,1.)).xyz; vA=vec4(wa.rgb*wa.rgb,wa.a);'
    );
    s.fragmentShader = s.fragmentShader.replace(
      '#include <common>',
      `#include <common>\n varying vec4 vA; varying vec3 vWe; uniform float uRadius,uInnen; uniform vec3 uMitte; float gGlut=0.; ${RAUSCH}`
    ).replace(
      '#include <clipping_planes_fragment>',
      WELLE
    ).replace(
      '#include <color_fragment>',
      `#include <color_fragment>\n ${o.typ === 'Basic' ? '' : 'diffuseColor.rgb*=vA.rgb;'}`
    ).replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>\n ${o.typ === 'Basic' ? 'totalEmissiveRadiance*=vA.rgb;' : ''}`
    );
  };
  m.customProgramCacheKey = () => ['weltglas', o.typ, !!o.map, !!o.add, !!o.e, m.side].join('|');
  return m;
}
/** dunkle Hülle hinter offenen Raumseiten; wächst mit der Szene */
export function huelle(w, farbe3, r = 9) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 40, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { ...w.u, uRadius: (w.uHuelle = { value: 0 }), uC: { value: new THREE.Color(...farbe3) } },
    vertexShader: 'varying vec3 vWe; void main(){ vWe=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vWe,1.); }',
    fragmentShader: `varying vec3 vWe; uniform float uRadius,uInnen; uniform vec3 uMitte,uC; float gGlut=0.; ${RAUSCH} void main(){ ${WELLE} float h=vWe.z/9.; gl_FragColor=vec4(uC*(1.-.45*clamp(h,0.,1.)),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }`
  }));
  m.frustumCulled = false;
  m.renderOrder = -3;
  return m;
}
/** Netze und Bilder je Szene, einmal geladen: Halle und Fenster der Gesamtübersicht teilen sie */
const DATEN = new Map();
async function hole(A, name) {
  const K = await auftrag(new URL(A.basis + 'szenen/' + name + '.bin', document.baseURI).href), bilder = {}, falz = {};
  for (const t of K.teile) if (t.map != null && t.wrap) falz[t.map] = t.wrap;
  await Promise.all(Object.entries(K.bilder).map(async ([i, b]) => {
    const t = await TL.loadAsync(A.basis + `szenen/${name}_t${i}.webp`);
    t.colorSpace = THREE.SRGBColorSpace;
    t.flipY = !!b.flip;
    t.anisotropy = 8;
    if (falz[i]) [t.wrapS, t.wrapT] = falz[i];
    bilder[i] = t;
    await hochladen(A.B.R, t);
  }));
  for (const t of K.teile) {
    const f = t.feld, g = t.netz = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(f.p, 3));
    g.setAttribute('normal', A8(f.no, 4));
    g.setAttribute('wa', A8(f.a, 4));
    if (f.b) {
      g.setAttribute('wb', A8(f.b, 4));
      g.setAttribute('wm', A8(f.me, 1));
    }
    if (f.uv) g.setAttribute('uv', new THREE.BufferAttribute(f.uv, 2));
    g.setIndex(new THREE.BufferAttribute(f.I, 1));
    g.computeBoundingSphere();
    delete t.feld;
  }
  return { K, bilder };
}
const daten = (A, name) => {
  if (!DATEN.has(name)) DATEN.set(name, hole(A, name).catch((e) => { DATEN.delete(name); throw e; })); // nächster Versuch lädt neu
  return DATEN.get(name);
};
const MITTEN = new WeakMap(), ORT = new THREE.Vector3();
/** Mitte eines Netzes in der Welt. Eigener Speicher: Ein zu früh gerechnetes g.boundingSphere ließe three.js Netze ausblenden, die sich erst später füllen */
const mitte = ({ geometry: g, matrixWorld }) => {
  if (!MITTEN.has(g)) MITTEN.set(g, (g.boundingBox || new THREE.Box3().setFromBufferAttribute(g.attributes.position)).getCenter(new THREE.Vector3()));
  return ORT.copy(MITTEN.get(g)).applyMatrix4(matrixWorld);
};
export class Welt {
  constructor(A, name, o = {}) {
    this.A = A;
    this.name = name;
    this.o = o;
    this.g = new THREE.Group();
    this.g.visible = false;
    this.teile = {};
    this.haelften = {};
    this.weg = new Set(); // was mitWelle() gerade verdeckt
    this.u = {
      uRadius: { value: 0 },
      uInnen: { value: 0 },
      uMitte: { value: new THREE.Vector3(...(o.mitte || [0, 0, 0.2])) },
      uGlut: { value: farbe('akzent') },
      uRmax: { value: 4 },
      uRest: { value: 1 },
      uFern: { value: 1 }, // unter 1: Die Halle tritt zurück, während eine dunkle Szene hereinwächst
      uWeit0: { value: o.weit?.[0] ?? 1e3 },
      uWeit1: { value: o.weit?.[1] ?? 2e3 },
      uAuge: A.B.bu.uAuge
    };
    Object.assign(
      this,
      { umHell: 1, umDunkel: 0.64, sonneHell: 2.4, sonneDunkel: 1.92, restHell: 1, restDunkel: 0.54 },
      o.licht
    );
  }
  async lade() {
    const { K, bilder } = await daten(this.A, this.name);
    this.kopf = K;
    this.u.uRmax.value = K.rmax;
    for (const t of K.teile) {
      const g = t.netz;
      const map = t.map != null ? bilder[t.map] : null;
      const o = { ...t, map },
        m = new THREE.Mesh(g, t.art === 'durch' ? durchStoff(this, o) : weltStoff(this, t.art, o));
      m.receiveShadow = t.art !== 'durch';
      m.castShadow = t.art === 'teil';
      m.renderOrder = t.art === 'durch' ? 2 + (t.ro || 0) * 0.1 : 0;
      m.userData.kopf = t;
      let z = this.teile[t.g];
      if (!z) {
        z = this.teile[t.g] = new THREE.Group();
        z.name = t.g;
        this.g.add(z);
        if (K.wurzel[t.g]) {
          z.matrix.fromArray(K.wurzel[t.g]);
          z.matrix.decompose(z.position, z.quaternion, z.scale);
        }
      }
      z.add(m);
      if (t.art === 'durch' && t.typ !== 'Basic' && !t.add) z.add(m.userData.tief = tiefe(g, m.material.side));
    }
    if (this.o.huelle) this.g.add(huelle(this, this.o.huelle));
    this.o.fertig?.(this);
    return this;
  }
  /** Nachgebaute Teile und alle Schatten kennen die Welle nicht. Solange sie läuft, gibt es sie nur, wo sie schon und noch steht (r = außen, i = innen):
   *  Sonst ständen Rollentisch, Glas und Werkzeug schon oder noch in der Nachbarhalle. Ohne Welle (1e3, 0) ist alles da */
  mitWelle(r, i) {
    const vorher = this.weg, laeuft = r < 1e3 || i > 0;
    if (!laeuft && !vorher.size) return;
    const kennt = (m) => { // Stoffe von hier und die Schablone
      const s = [].concat(m.material)[0];
      return !!(m.userData.kopf || s.userData.glut || Object.values(s.uniforms || {}).includes(this.u.uInnen));
    }, schalte = (m, an) => {
      if (kennt(m)) m.castShadow = an;
      else m.layers[an ? 'enable' : 'disable'](0); // nur das Hauptbild: Die Fenster zeigen die Halle ohne Welle
    };
    this.weg = new Set();
    if (laeuft) this.g.traverse((m) => {
      if (!m.geometry?.attributes.position || !(vorher.has(m) || (kennt(m) ? m.castShadow : m.layers.isEnabled(0)))) return;
      const d = mitte(m).distanceTo(this.u.uMitte.value);
      if (d < i || d >= r) this.weg.add(m);
    });
    for (const m of vorher) if (!this.weg.has(m)) schalte(m, true); // auch ein Werkzeug, das der Arm inzwischen genommen hat
    for (const m of this.weg) if (!vorher.has(m)) schalte(m, false);
  }
  /** Lichtkarte aus der Szene selbst, gesehen von der Arbeitsfläche */
  backeKarte(ort = this.o.auge || [0.35, 0, 0.35]) {
    const R = this.A.B.R,
      P = new THREE.PMREMGenerator(R),
      S = new THREE.Scene(),
      vater = this.g.parent,
      v = this.g.visible,
      r = this.u.uRadius.value,
      i = this.u.uInnen.value;
    this.u.uRadius.value = 1e3;
    this.u.uInnen.value = 0;
    this.mitWelle(1e3, 0);
    this.u.uRest.value = 1;
    S.add(this.g);
    this.g.visible = true;
    S.environment = this.A.B.karten.hell;
    S.environmentIntensity = 0.4;
    S.background = new THREE.Color(...(this.o.himmel || [0.5, 0.53, 0.56]));
    const l = new THREE.DirectionalLight(0xfff8ef, this.sonneHell);
    l.position.set(1.5, -1.7, 2.9);
    S.add(l);
    const weg = [];
    this.g.traverse((o) => {
      if (o.userData.keinSpiegel && o.visible) {
        o.visible = false;
        weg.push(o);
      }
    });
    const t = P.fromScene(S, 0.012, 0.05, 30, { size: 256, position: new THREE.Vector3(...ort) });
    this.karte = t.texture;
    for (const o of weg) o.visible = true;
    vater ? vater.add(this.g) : this.g.removeFromParent();
    this.g.visible = v;
    this.u.uRadius.value = r;
    this.u.uInnen.value = i;
    if (v) this.mitWelle(r, i);
    P.dispose();
    return this.karte;
  }
  /** Programme für das Kartenlicht erst im Hintergrund übersetzen, dann backen */
  async karteVoraus() {
    const B = this.A.B,
      R = B.R,
      S = new THREE.Scene(),
      l = new THREE.DirectionalLight(0xfff8ef, 1),
      z = R.getRenderTarget();
    S.add(l);
    S.environment = B.karten.hell;
    R.setRenderTarget(B.nach.szene);
    const p = R.compileAsync(this.g, B.K, S);
    R.setRenderTarget(z);
    await p;
    if (this.karte) return;
    await atem(R);
    this.backeKarte();
    await atem(R);
  }
  licht() {
    const h = this.A.hell;
    this.u.uRest.value = this.restDunkel + (this.restHell - this.restDunkel) * h;
  }
}
