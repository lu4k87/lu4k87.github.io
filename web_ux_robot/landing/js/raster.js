// Raster auf dem runden Labortisch (User 2026-12-28, Raster:A): feine, gleich starke Linien alle 5 cm, gemessen ab der Mitte des Roboters.
// Dazu die Achsen des Roboters (User 2026-12-29, Achse:C): X gedämpft rot, Y gedämpft grün, alle 10 cm ein Teilstrich und eine Zahl mit Vorzeichen.
// Alles liegt in der Farbe der gebackenen Platte, bekommt also Licht und Schatten wie sie. An den Ausschnitten der Schablone endet es mit der Platte.
import * as THREE from 'three';
import { TISCH } from './schablone.js';
/** Abstand und Breite der Linien (m) · Radius der Platte (tools/landing/rundtisch.mjs, R) · so weit vor ihrer Kante endet das Raster */
const ABSTAND = 0.05, BREITE = 0.0014, R = 0.54, RAND = 0.012;
/** Achsen: Abstand der Zahlen, Breite der Linie, halbe Länge der Teilstriche (m) */
const SCHRITT = 0.1, ACHSE = 0.0024, STRICH = 0.007;
/** Schrift: Größe der Zahlen und der Buchstaben X, Y · Mitte der Zahlen neben X bzw. unter Y · Platz des Buchstabens auf der Achse (m) */
const ZAHL = 0.0145, NAME = 0.02, NEBEN = 0.0235, UNTER = 0.0125, ENDE = 0.475;
/** Bild der Schrift: zwei Streifen längs der Achsen, oben X (nach vorn), unten Y (im Bild nach rechts) · halbe Breite eines Streifens (m) */
const LANG = 6144, HOCH = 768, HALB = 0.05;
const z = (x) => x.toFixed(4), z6 = (x) => x.toFixed(6);

function zeichne(x) {
  const sx = LANG / (2 * R), sy = HOCH / 2 / (2 * HALB);
  /* vorn, rechts = Mitte der Schrift auf dem Tisch. Lesbar von vorn: rechts im Text = +y, oben = -x */
  const schreib = (text, vorn, rechts, laengsX, h = ZAHL) => {
    if (laengsX) x.setTransform(sx, 0, 0, sy, (vorn + R) * sx, (HALB - rechts) * sy);
    else x.setTransform(sx, 0, 0, sy, (rechts + R) * sx, HOCH / 2 + (vorn + HALB) * sy);
    if (laengsX) x.rotate(-Math.PI / 2);
    x.scale(1e-3, 1e-3); // Schriftgröße in mm
    x.font = `600 ${h * 1e3}px "Hanken Grotesk", sans-serif`;
    x.fillText(text, 0, h * 360);
  };
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.fillStyle = '#000';
  x.fillRect(0, 0, LANG, HOCH);
  x.fillStyle = '#fff';
  x.textAlign = 'center';
  for (let cm = -50; cm <= 50; cm += SCHRITT * 100) {
    if (!cm) continue;
    const text = `${cm < 0 ? '−' : ''}${Math.abs(cm)} cm`;
    schreib(text, cm / 100 - 0.0105, NEBEN, true);
    schreib(text, UNTER, cm / 100, false);
  }
  schreib('X', ENDE, -0.0125, true, NAME);
  schreib('Y', -0.0145, ENDE, false, NAME);
}
let bild = null;
/** Ein Bild für alle Welten (Kapitel und Fenster der Gesamtübersicht) */
function schrift() {
  if (bild) return bild;
  const c = Object.assign(document.createElement('canvas'), { width: LANG, height: HOCH }), x = c.getContext('2d', { willReadFrequently: true });
  const T = new THREE.CanvasTexture(c);
  Object.assign(T, { format: THREE.RedFormat, flipY: false, anisotropy: 16 });
  zeichne(x);
  document.fonts.load('600 40px "Hanken Grotesk"').catch(() => {}).then(() => {
    zeichne(x);
    T.needsUpdate = true;
  });
  return (bild = { value: T });
}
/** Legt Raster und Achsen auf die Tischplatte der Welt w. Vor dem ersten Zeichnen der Welt aufrufen */
export function raster(w) {
  w.g.traverse(({ material: m }) => {
    if (!m || m.transparent || m.map) return;
    const vorher = m.onBeforeCompile, name = m.customProgramCacheKey();
    m.onBeforeCompile = (s, r) => {
      vorher(s, r);
      s.uniforms.uSchrift = schrift();
      /* f = Größe eines Bildpunkts auf dem Tisch: Linien, die schmaler wären, werden blasser statt zu flimmern */
      s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform sampler2D uSchrift;
      vec2 strichR(vec2 d,vec2 f,float b){ vec2 h=max(vec2(b*.5),f*.55); return (1.-smoothstep(h-f*.5,h+f*.5,d))*min(vec2(1.),b/(f*.8)); }
      vec2 naheR(vec2 p,float a){ return abs(fract(p/a-.5)-.5)*a; }
      void main() {`).replace('diffuseColor.rgb*=vA.rgb;', `diffuseColor.rgb*=vA.rgb;
      { vec2 p=vWe.xy, dx=dFdx(p), dy=dFdy(p), f=max(fwidth(p),vec2(1e-6)), q=abs(p);
        float r=length(p), e=max(fwidth(r),1e-6), rand=1.-smoothstep(${z(R - RAND)}-e,${z(R - RAND)}+e,r);
        if(abs(vWe.z-(${z(TISCH)}))<.0004) {
          const vec3 dunkel=vec3(.05,.062,.08);
          /* Raster; unter den Zahlen der Y-Achse macht es eine Lücke */
          vec2 k=strichR(naheR(p,${z(ABSTAND)}),f,${z(BREITE)}), n=naheR(p,${z(SCHRITT)});
          float frei=step(${z(ZAHL / 2 + 0.0005)},abs(p.x-${z(UNTER)}))+step(.0245,n.y)+step(q.y,.05);
          diffuseColor.rgb=mix(diffuseColor.rgb,dunkel,max(k.x,k.y)*.62*min(1.,frei)*rand);
          /* Achsen mit Teilstrichen: x-Teil = X-Achse, y-Teil = Y-Achse */
          vec2 a=max(strichR(q.yx,f.yx,${z(ACHSE)}),strichR(n,f,${z(ACHSE)})*(1.-smoothstep(${z(STRICH)}-f.yx,${z(STRICH)}+f.yx,q.yx)));
          diffuseColor.rgb=mix(diffuseColor.rgb,a.x>=a.y?vec3(.26,.05,.05):vec3(.035,.15,.075),max(a.x,a.y)*.8*rand);
          /* Schrift: Ableitungen von außen, in der Verzweigung wären sie nicht bestimmt */
          const vec2 mx=vec2(${z6(1 / (2 * R))},${z6(-0.25 / HALB)}), my=vec2(${z6(1 / (2 * R))},${z6(0.25 / HALB)});
          float t=max(textureGrad(uSchrift,p*mx+vec2(.5,.25),dx*mx,dy*mx).r*step(q.y,${z(HALB - 0.001)}),textureGrad(uSchrift,p.yx*my+vec2(.5,.75),dx.yx*my,dy.yx*my).r*step(q.x,${z(HALB - 0.001)}));
          diffuseColor.rgb=mix(diffuseColor.rgb,dunkel,t*.88);
        } }`);
    };
    m.customProgramCacheKey = () => name + '|raster';
  });
}
