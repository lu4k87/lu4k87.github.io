// Raster auf dem runden Labortisch (User 2026-12-28, Raster:A): feine, gleich starke Linien alle 5 cm, gemessen ab der Mitte des Roboters.
// Es liegt in der Farbe der gebackenen Platte, bekommt also Licht und Schatten wie sie. An den Ausschnitten der Schablone endet es mit der Platte.
import { TISCH } from './schablone.js';
/** Abstand und Breite der Linien (m) · Radius der Platte (tools/landing/rundtisch.mjs, R) · so weit vor ihrer Kante endet das Raster */
const ABSTAND = 0.05, BREITE = 0.0014, R = 0.54, RAND = 0.012;
const z = (x) => x.toFixed(4);
/** Legt das Raster auf die Tischplatte der Welt w. Vor dem ersten Zeichnen der Welt aufrufen */
export function raster(w) {
  w.g.traverse(({ material: m }) => {
    if (!m || m.transparent || m.map) return;
    const vorher = m.onBeforeCompile, name = m.customProgramCacheKey();
    m.onBeforeCompile = (s, r) => {
      vorher(s, r);
      /* f = Größe eines Bildpunkts auf dem Tisch: Linien, die schmaler wären, werden blasser statt zu flimmern */
      s.fragmentShader = s.fragmentShader.replace('diffuseColor.rgb*=vA.rgb;', `diffuseColor.rgb*=vA.rgb;
      { vec2 p=vWe.xy, f=max(fwidth(p),vec2(1e-6)), h=max(vec2(${z(BREITE / 2)}),f*.55), d=abs(fract(p/${z(ABSTAND)}-.5)-.5)*${z(ABSTAND)}, k=(1.-smoothstep(h-f*.5,h+f*.5,d))*min(vec2(1.),${z(BREITE)}/(f*.8));
        float r=length(p), e=max(fwidth(r),1e-6), a=max(k.x,k.y)*.62*(1.-smoothstep(${z(R - RAND)}-e,${z(R - RAND)}+e,r));
        if(abs(vWe.z-(${z(TISCH)}))<.0004) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.05,.062,.08),a); }`);
    };
    m.customProgramCacheKey = () => name + '|raster';
  });
}
