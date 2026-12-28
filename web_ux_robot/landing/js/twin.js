// Digital Twin auf den Bildschirmen: derselbe Arm, dieselben Teile, live aus einer zweiten Kamera im virtuellen Labor (Ebene 1)
import * as THREE from 'three';
import { rad } from './hilfe.js';
/** ZED Mini im Kapitel Blicksteuerung: vorn auf dem Tisch, so flach, dass zu sehen ist, wann der Sauger aufsitzt (User 2026-12-28, Vorschau Blick:A „etwas flacher“). Dieselbe Lage gilt für das Bild und das Stativ */
export const ZED = { ort: [0.6, 0.03, 0.17], neig: 15 };
const KAM = {
  ui: { c: [1.02, -0.66, 0.60], t: [0.09, 0.02, 0.2], f: 36 },
  zed: { c: ZED.ort, t: [ZED.ort[0] - Math.cos(ZED.neig * rad), ZED.ort[1], ZED.ort[2] - Math.sin(ZED.neig * rad)], f: 60 },
  seite: { c: [0.75, -1.05, 0.55], t: [0.1, 0, 0.2], f: 34 }
};
export class Twin {
  constructor(A) {
    this.A = A;
    this.wunsch = new Map();
    this.bilder = new Map();
    this.raum = new THREE.Group();
    A.B.S.add(this.raum);
    for (const l of [A.B.sonne, A.B.gegen]) l.layers.enable(1);
    this.nimm(A.arm);
    for (const t of Object.values(A.teile)) this.nimm(t.m);
    this.grund = new THREE.Color('#0a1220');
    this.boden();
  }
  /** Objekt zusätzlich im Twin zeigen · nur = ausschließlich dort */
  nimm(o, nur) {
    o.traverse((x) => { nur ? x.layers.set(1) : x.layers.enable(1); });
    return o;
  }
  boden() {
    const m = new THREE.MeshStandardMaterial({ color: '#1a2536', roughness: 0.7 });
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;').replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvQ=position.xy;'
      );
      s.fragmentShader = s.fragmentShader.replace(
        '#include <common>',
        '#include <common>\nvarying vec2 vQ; float ras(float s,float b){ vec2 g=abs(fract(vQ/s-.5)-.5)*s,w=fwidth(vQ); vec2 k=1.-smoothstep(vec2(b),vec2(b)+w*1.2,g); return max(k.x,k.y)*clamp(s*.12/max(w.x,w.y),0.,1.); }'
      ).replace(
        '#include <color_fragment>',
        '#include <color_fragment>\n { float r=length(vQ); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.42,.72),(ras(.05,.0004)*.35+ras(.25,.0008)*.75)*exp(-r*1.1)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.0035,.0065,.013),smoothstep(.5,2.2,r)); }'
      );
    };
    const b = this.platte = new THREE.Mesh(new THREE.CircleGeometry(4, 48), m);
    b.receiveShadow = true;
    b.position.z = -0.001;
    this.raum.add(this.nimm(b, true));
  }
  kamera(n) { return KAM[n]; }
  /** Bild für diesen Durchgang anfordern; liefert die Textur */
  bild(name, form = 1.6) {
    const id = name + form.toFixed(2); // schmales und breites 3D-Fenster derselben Kamera
    let b = this.bilder.get(id);
    if (!b) {
      const h = this.A.handy ? 660 : 900, // so hoch wie das 3D-Fenster, wenn der Bildschirm vergrößert wird
        rt = new THREE.WebGLRenderTarget(
          Math.round(h * form),
          h,
          { type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }
        ),
        K = new THREE.PerspectiveCamera(36, form, 0.06, 12),
        k = KAM[name];
      K.up.set(0, 0, 1);
      K.layers.set(1);
      K.fov = k.f;
      K.position.set(...k.c);
      K.lookAt(...k.t);
      K.updateProjectionMatrix();
      K.updateMatrixWorld();
      b = { rt, K };
      this.bilder.set(id, b);
    }
    this.wunsch.set(id, b);
    return b.rt.texture;
  }
  rendere() {
    if (!this.wunsch.size) return;
    const { R, S } = this.A.B, f = new THREE.Color(), a = R.getClearAlpha();
    R.getClearColor(f);
    this.raum.visible = true;
    for (const b of this.wunsch.values()) {
      R.setClearColor(this.grund, 1);
      R.setRenderTarget(b.rt);
      R.clear();
      R.render(S, b.K);
    }
    R.setClearColor(f, a);
    this.raum.visible = false;
    this.wunsch.clear();
  }
}
