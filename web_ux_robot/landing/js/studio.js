// Lichtkarte aus Leuchtflächen (für Spiegelungen + Grundlicht); z zeigt nach oben
import * as THREE from 'three';
export function lichtkarte(R, look = {}) {
  const S = new THREE.Scene(),
    L = { decke: 5, streif: 16, kante: 9, grund: 0.055, boden: 0.03, ...look },
    f = (c, i) => new THREE.MeshBasicMaterial({
      color: new THREE.Color().setRGB(...c).multiplyScalar(i),
      side: THREE.DoubleSide
    });
  const kugel = new THREE.Mesh(
    new THREE.SphereGeometry(20, 48, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: { a: { value: L.grund }, b: { value: L.boden }, ton: { value: L.ton || 0 } },
      vertexShader: 'varying vec3 p; void main(){ p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec3 p; uniform float a,b,ton; void main(){ vec3 o=mix(mix(vec3(.72,.86,1.),vec3(1.),.5),vec3(1.,.995,.985),ton); gl_FragColor=vec4(mix(vec3(b),o*a,smoothstep(-.25,.7,p.z)),1.); }'
    })
  );
  S.add(kugel);
  const pl = (w, h, x, y, z, c, i, ziel = [0, 0, 0]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), f(c, i));
    m.position.set(x, y, z);
    m.up.set(0, 0, 1);
    m.lookAt(...ziel);
    S.add(m);
  };
  pl(5.5, 3.6, 1.0, -0.6, 7, [1, 0.985, 0.96], L.decke);
  pl(0.7, 6.5, 5.5, -5.5, 2.6, [1, 0.97, 0.93], L.streif);
  pl(0.55, 6, -6.2, -3.2, 2.4, L.ton ? [1, 1, 1] : [0.72, 0.9, 1], L.kante);
  pl(0.5, 6, -3.6, 6.4, 2.2, L.ton ? [1, 1, 1] : [0.62, 0.95, 0.95], L.kante * 0.8);
  pl(2.2, 1.0, 7.5, 1.6, 1.2, [1, 1, 1], L.decke * 0.5);
  const pm = new THREE.PMREMGenerator(R), t = pm.fromScene(S, 0.012, 0.1, 60).texture;
  pm.dispose();
  return t;
}
