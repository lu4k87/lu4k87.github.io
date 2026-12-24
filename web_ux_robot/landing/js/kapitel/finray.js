// Fin-Ray-Greifer der Labor-Szene (Backen B des Projekts, 3d Prints (CAD)/tube_gripper_jaws): je Backe ein Schuh auf der
// Fingerplatte und ein weicher Finger aus TPU mit Rippen. Achsen wie am Flansch: z zeigt aus dem Greifer, y ist die Schließrichtung
import * as THREE from 'three';
import { rund } from '../teile.js';
import { machStoff } from '../stoffe.js';
const mm = 0.001,
  RAND = 0.111, // Glasrand unter dem Flansch: so enden die Finger 2 mm über dem Rack
  WEG = 2.5 * mm, // Öffnung je Backe; mehr stößt im 22-mm-Raster an die Nachbargläser
  // Seitenriss [y, z] in mm, schmaler als im CAD (dort 27 statt 24), ebenfalls wegen der Nachbargläser
  FUSS = 86, SPITZE = 153, INNEN = 8.1, rueck = (z) => 24 - 0.2 * (z - FUSS);

/** Vieleck mit gerundeten Ecken */
function eckig(form, punkte, r) {
  const n = punkte.length, P = punkte.map(([y, z]) => new THREE.Vector2(y, z)), zu = (a, b, l) => a.clone().add(b.clone().sub(a).setLength(l));
  P.forEach((p, i) => {
    const a = zu(p, P[(i + n - 1) % n], r), b = zu(p, P[(i + 1) % n], r);
    i ? form.lineTo(a.x, a.y) : form.moveTo(a.x, a.y);
    form.quadraticCurveTo(p.x, p.y, b.x, b.y);
  });
  form.closePath();
  return form;
}
function finger() {
  const s = eckig(new THREE.Shape(), [[INNEN, FUSS], [rueck(FUSS), FUSS], [rueck(SPITZE), SPITZE], [INNEN, SPITZE]], 0.9),
    von = FUSS + 5, zelle = 8.6, rippe = 1.4; // sechs Zellen; vorn 2 mm, hinten 1,7 mm Wand
  for (let i = 0; i < 6; i++) {
    const a = von + i * (zelle + rippe), b = a + zelle;
    s.holes.push(eckig(new THREE.Path(), [[INNEN + 2, a], [INNEN + 2, b], [rueck(b) - 1.7, b], [rueck(a) - 1.7, a]], 0.7));
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: 11.2, bevelThickness: 0.4, bevelSize: 0.4, bevelOffset: -0.4, bevelSegments: 2, curveSegments: 5 });
  // Riss [y, z] und Dicke in die Achsen des Flansches: Dicke wird x
  return g.translate(0, 0, -5.6).applyMatrix4(new THREE.Matrix4().set(0, 0, mm, 0, mm, 0, 0, 0, 0, mm, 0, 0, 0, 0, 0, 1));
}
/** Greifer: g hängt am Flansch, stelle(0) offen, stelle(1) am Glas */
export function finRay() {
  const g = new THREE.Group(),
    tpu = machStoff('gummi', { c: [0.0044, 0.275, 0.451], r: 0.5, muster: 0 }),
    petg = machStoff('mattschwarz'),
    alu = machStoff('alu'),
    fin = finger(),
    schuh = rund(16 * mm, 12 * mm, 29 * mm, 1.6 * mm),
    schraube = new THREE.CylinderGeometry(2.7 * mm, 2.7 * mm, 2 * mm, 24);
  const backen = [1, -1].map((s) => {
    const b = new THREE.Group(), dreh = new THREE.Group();
    dreh.rotation.z = s > 0 ? 0 : Math.PI;
    const teil = (geo, stoff, y = 0, z = 0) => {
      if (!geo.attributes.ao) geo.setAttribute('ao', new THREE.BufferAttribute(new Uint8Array(geo.attributes.position.count).fill(255), 1, true));
      const m = new THREE.Mesh(geo, stoff);
      m.position.set(0, y * mm, z * mm);
      m.castShadow = m.receiveShadow = true;
      b.add(m);
    };
    teil(fin, tpu);
    b.children[0].name = 'finger';
    teil(schuh, petg, 21, 58);
    for (const z of [66, 80]) teil(schraube, alu, 27.6, z);
    dreh.add(b);
    g.add(dreh);
    return b;
  });
  return {
    g,
    rand: RAND,
    stelle(zu) {
      for (const b of backen) b.position.y = WEG * (1 - zu);
    }
  };
}
