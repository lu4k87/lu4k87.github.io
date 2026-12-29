// Lichtkegel von oben: folgt der Greiferspitze und dem vorderen Gerät, das übrige Licht tritt zurück
import * as THREE from 'three';
import { uni } from './buehne.js';
import { PLATZ } from './auftritt.js';
import { nach } from './hilfe.js';
const V = THREE.Vector3;
export function kegel(A) {
  const { B } = A, fokus = new V(0.2, 0, 0.04), ziel = new V(), L = new V(), q = new V(),
    U = { uK: { value: 0 }, uZeit: uni.uZeit, uHell: uni.uHell },
    schein = (vertexShader, frag) => new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: U,
      vertexShader,
      fragmentShader: `uniform float uK,uZeit,uHell; ${frag}
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`
    });
  /* ohne eigenen Schatten: Die Sonne wirft ihn, eine zweite Schattenkarte kostet zu viel */
  const spot = B.spot = new THREE.SpotLight(0xf4fbff, 0, 0, 0.27, 0.75, 0);
  for (const l of [1, 6]) spot.layers.enable(l); // Digital Twin und Vorwärmen: gleiche Zahl von Lichtern, sonst baut three.js alle Programme neu
  const strahl = new THREE.Mesh(
    new THREE.ConeGeometry(1, 1, 72, 24, true).translate(0, -0.5, 0).rotateX(Math.PI / 2),
    schein(
      'varying vec3 n,s,w; varying float h; void main(){ h=-position.z; vec4 q=modelViewMatrix*vec4(position,1.); s=-q.xyz; n=normalMatrix*normal; w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*q; }',
      'varying vec3 n,s,w; varying float h; void main(){ float r=pow(abs(dot(normalize(n),normalize(s))),2.6),d=.75+.25*sin(w.x*9.+uZeit*.35+sin(w.z*7.-uZeit*.22)*1.6); float a=r*d*smoothstep(1.,.35,abs(h))*smoothstep(0.,.16,abs(h))*uK*.5*(1.-uHell*.85); gl_FragColor=vec4(vec3(.72,.95,.98)*a,1.);'
    )
  );
  strahl.renderOrder = 9;
  strahl.frustumCulled = false;
  /* Lichtfleck: Die spiegelnde Scheibe zeigt gestreutes Licht sonst kaum */
  const fleck = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), schein(
    'varying vec2 u; void main(){ u=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    'varying vec2 u; void main(){ float d=length(u),a=(1.-smoothstep(.45,1.,d))*.17+exp(-d*d*5.)*.12; gl_FragColor=vec4(vec3(.74,.92,.95)*a*uK*(1.-uHell*.85),1.);'
  ));
  fleck.renderOrder = 3;
  B.S.add(spot, spot.target, strahl, fleck);
  let k = 0;
  return (dt) => {
    const n = A.regie.kap[A.akt];
    k = nach(k, (B.mitWelt && !B.raus) || !B.buehne.visible ? 0 : 1, B.raus && k < 0.9 ? 6 : 3.2, dt); // raus: schon angehen, während sich die Halle auflöst
    const stark = k * (1 - 0.7 * B.hell); // im hellen Licht nur angedeutet, sonst würde die Bühne grau
    if (Math.abs(stark - B.kegel) > 1e-5) {
      B.kegel = stark;
      if (!B.mitWelt) B.setzeHell(B.hell);
    }
    strahl.visible = fleck.visible = k > 0.01;
    ziel.copy(A.F.p);
    if (n.vorn && !n.ohneKlein) ziel.lerp(PLATZ, 0.62); // zwischen Greiferspitze und Gerät
    ziel.z = 0.04;
    fokus.lerp(ziel, 1 - Math.exp(-dt * 2.4));
    L.set(fokus.x * 0.4 - 0.3, fokus.y * 0.4 + 0.5, 2.5);
    spot.position.copy(L);
    spot.target.position.copy(fokus);
    spot.angle = nach(spot.angle, n.vorn ? 0.36 : 0.27, 2, dt);
    spot.intensity = (5.6 + B.hell) * stark; // 8.6 brannte die weißen Schultern des Arms aus (User 2026-12-26)
    U.uK.value = k * (0.85 + 0.15 * B.hell);
    const lang = L.distanceTo(fokus), r = Math.tan(spot.angle) * lang;
    strahl.position.copy(L);
    strahl.lookAt(q.copy(L).multiplyScalar(2).sub(fokus)); // öffnet sich entlang −z
    strahl.scale.set(r, r, lang);
    fleck.position.set(fokus.x, fokus.y, 0.003);
    fleck.scale.set(r, r, 1);
  };
}
