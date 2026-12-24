// Durchscheinende Hand: eine rechte Hand, links = gespiegelt
import * as THREE from 'three';
import { roh } from './modell.js';
import { machStoff, tiefe } from './stoffe.js';
const rad = Math.PI / 180,
  X = new THREE.Vector3(1, 0, 0),
  Y = new THREE.Vector3(0, 1, 0),
  Z = new THREE.Vector3(0, 0, 1),
  q1 = new THREE.Quaternion(),
  q2 = new THREE.Quaternion();
let posen;
export const ladePosen = (basis) => (posen ||= fetch(basis + 'posen.json').then((r) => r.json()));
export function handStoff(o = {}) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthFunc: THREE.LessEqualDepth,
    uniforms: {
      uFarbe: { value: new THREE.Color(o.farbe || '#9fe9de') },
      uRand: { value: new THREE.Color(o.rand || '#2ee6c8') },
      uDeck: { value: 1 },
      uGrund: { value: o.grund ?? 0.11 },
      uKraft: { value: 1 },
      uHell: { value: 0 }
    },
    vertexShader: `
#include <common>

#include <skinning_pars_vertex>
varying vec3 vN,vV; varying float vA,vY; attribute float ao;
      void main(){ vA=ao; vY=position.y;
#include <beginnormal_vertex>

#include <skinbase_vertex>

#include <skinnormal_vertex>
vec3 transformed=position;
#include <skinning_vertex>
vec4 mv=modelViewMatrix*vec4(transformed,1.); vV=-mv.xyz; vN=normalMatrix*objectNormal; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying vec3 vN,vV; varying float vA,vY; uniform vec3 uFarbe,uRand; uniform float uDeck,uGrund,uKraft,uHell;
      void main(){ vec3 n=normalize(vN),v=normalize(vV); float f=1.-abs(dot(n,v)); float r=pow(f,2.4); float ob=.5+.5*n.y; float arm=smoothstep(-.088,-.008,vY); vec3 c=mix(uFarbe*(.34+.66*ob)*mix(1.,vA,.7),uRand*1.35,r); float a=(uGrund+.70*r+.08*ob)*arm*uDeck; c=mix(c*uKraft,c*.42,uHell); a=mix(a,min(1.,a*1.5+.22*arm*uDeck),uHell); gl_FragColor=vec4(c,a);
#include <tonemapping_fragment>

#include <colorspace_fragment>
}`
  });
}
export async function ladeHand(basis, { links = false, stoff } = {}) {
  const K = await roh(basis + 'geraete/hand'),
    P = await ladePosen(basis),
    g = new THREE.Group(),
    kn = K.knochen.map((k) => {
      const b = new THREE.Bone();
      b.name = k.n;
      return b;
    });
  K.knochen.forEach((k, i) => {
    if (k.e >= 0) {
      kn[k.e].add(kn[i]);
      const e = K.knochen[k.e].p;
      kn[i].position.set(k.p[0] - e[0], k.p[1] - e[1], k.p[2] - e[2]);
    }
  });
  const spitze = {};
  for (const f in K.spitzen) {
    const b = new THREE.Object3D(),
      k = kn.find((x) => x.name === f + '2'),
      e = K.knochen[kn.indexOf(k)].p,
      s = K.spitzen[f];
    b.position.set(s[0] - e[0], s[1] - e[1], s[2] - e[2]);
    k.add(b);
    spitze[f] = b;
  }
  const geo = K.teile[0].geo, m = stoff || handStoff(), vor = tiefe(m.uniforms?.uDeck), inn = new THREE.Group();
  inn.scale.x = links ? -1 : 1;
  inn.add(kn[0]);
  inn.updateMatrixWorld(true);
  const sk = new THREE.Skeleton(kn), tief = new THREE.SkinnedMesh(geo, vor), haut = new THREE.SkinnedMesh(geo, m);
  inn.add(tief, haut);
  inn.updateMatrixWorld(true);
  const inv = K.knochen.map((k) => new THREE.Matrix4().makeTranslation(-k.p[0], -k.p[1], -k.p[2]));
  sk.boneInverses = inv;
  for (const s of [tief, haut]) {
    s.bind(sk, new THREE.Matrix4());
    s.frustumCulled = false;
  }
  tief.renderOrder = 4;
  haut.renderOrder = 5;
  const AD = new THREE.Vector3(...K.achse), w = Float32Array.from(P.offen.w);
  g.add(inn);
  g.winkel = w;
  g.knochen = kn;
  g.spitze = spitze;
  g.stoff = m;
  g.haut = haut;
  g.posen = P;
  g.stelle = (x) => {
    w.set(x);
    kn[1].quaternion.setFromAxisAngle(Z, x[2] * rad).multiply(q1.setFromAxisAngle(Y, x[1] * rad)).multiply(
      q2.setFromAxisAngle(X, x[0] * rad)
    );
    kn[2].quaternion.setFromAxisAngle(AD, -x[3] * rad);
    kn[3].quaternion.setFromAxisAngle(AD, -x[4] * rad);
    for (let f = 0; f < 4; f++) {
      const o = 5 + 4 * f, k = 4 + 3 * f;
      kn[k].quaternion.setFromAxisAngle(Z, x[o] * rad).multiply(q1.setFromAxisAngle(X, -x[o + 1] * rad));
      kn[k + 1].quaternion.setFromAxisAngle(X, -x[o + 2] * rad);
      kn[k + 2].quaternion.setFromAxisAngle(X, -x[o + 3] * rad);
    }
  };
  g.pose = (a, b, t) => {
    const A = P[a].w, B = P[b || a].w, u = t || 0;
    g.stelle(A.map((x, i) => x + (B[i] - x) * u));
  };
  g.stelle(w);
  return g;
}
/** Feste Hand im Licht der Szene: undurchsichtig, weich gerundet, mit Schatten; am Handgelenk schließt eine Manschette den Arm sauber ab */
export async function festeHand(basis, akzent) {
  const g = await ladeHand(basis, { stoff: machStoff('weiss', { c: [0.60, 0.74, 0.70], r: 0.5, sp: 0.6, koern: 0 }) }), m = g.stoff, P = g.haut.geometry.attributes.position;
  m.transparent = true; /* blendet ein und aus; der Tiefen-Durchgang davor hält das Innere verdeckt */
  g.haut.castShadow = g.haut.receiveShadow = true;
  /* Querschnitt des Unterarms am offenen Ende des Netzes */
  const box = new THREE.Box3(), p = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) if (P.getY(i) < -0.085) box.expandByPoint(p.fromBufferAttribute(P, i));
  const mitte = box.getCenter(new THREE.Vector3()), halb = box.getSize(new THREE.Vector3()).multiplyScalar(0.5);
  /* Profil der Manschette von der Öffnung außen herum zum geschlossenen, flachen Ende: [Weite, y] in Unterarm-Radien und Metern */
  const profil = [[0.98, -0.070], [1.10, -0.066], [1.17, -0.068], [1.20, -0.073], [1.21, -0.080], [1.23, -0.126], [1.225, -0.131], [1.20, -0.135], [1.15, -0.1375], [1.08, -0.1385], [0.6, -0.139], [0.001, -0.139]];
  const netz = (geo, stoff) => {
    geo.setAttribute('ao', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count).fill(1), 1));
    geo.scale(halb.x, 1, halb.z);
    geo.translate(mitte.x, 0, mitte.z);
    const o = new THREE.Mesh(geo, stoff);
    o.castShadow = o.receiveShadow = true;
    o.renderOrder = 6;
    g.haut.parent.add(o);
    return o;
  };
  const aermel = netz(new THREE.LatheGeometry(profil.map(([x, y]) => new THREE.Vector2(x, y)).reverse(), 64), machStoff('dunkelgrau', { r: 0.7, koern: 0 })),
    band = netz(new THREE.LatheGeometry([[1.215, -0.100], [1.245, -0.099], [1.245, -0.093], [1.21, -0.092]].map(([x, y]) => new THREE.Vector2(x, y)), 64), new THREE.MeshBasicMaterial({ color: akzent }));
  for (const o of [aermel, band]) o.material.transparent = true;
  g.zeige = (k) => {
    g.visible = k > 0.01;
    for (const o of [g.haut, aermel, band]) {
      o.material.opacity = k;
      o.castShadow = k > 0.5;
    }
  };
  g.traverse((o) => { o.userData.ohneBau = true; });
  g.zeige(0);
  return g;
}
/** Hand in Griffhaltung an ein Gerät setzen (Koordinaten des Geräts); links = gespiegelt an x */
/** links: eigene Haltung <name>l, falls das Gerät nicht symmetrisch ist */
export function anGeraet(h, P, name, links) {
  if (links && P[name + 'l']) name += 'l';
  const o = P[name];
  h.pose(name);
  h.position.set(o.p[0] * (links ? -1 : 1), o.p[1], o.p[2]);
  h.quaternion.set(...o.q);
  if (links) {
    h.quaternion.y *= -1;
    h.quaternion.z *= -1;
  }
}
