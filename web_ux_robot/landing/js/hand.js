// Durchscheinende Hand mit Skelett: eine rechte Hand, links = gespiegelt
import * as THREE from 'three';
import { roh } from './modell.js';
import { tiefe } from './stoffe.js';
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
  // Leuchtgelenke + Knochenlinien
  const pkt = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.0021, 10, 8),
    new THREE.MeshBasicMaterial({ color: '#eafffb', transparent: true, depthTest: false }),
    20
  ),
    lin = new THREE.LineSegments(
      new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(20 * 6), 3)),
      new THREE.LineBasicMaterial({ color: '#9ffbef', transparent: true, opacity: 0.55, depthTest: false })
    );
  pkt.renderOrder = 7;
  lin.renderOrder = 6;
  pkt.frustumCulled = lin.frustumCulled = false;
  inn.add(pkt, lin);
  g.add(inn);
  const M = new THREE.Matrix4(), I = new THREE.Matrix4(), v = new THREE.Vector3(), e = new THREE.Vector3();
  g.winkel = w;
  g.knochen = kn;
  g.spitze = spitze;
  g.stoff = m;
  g.posen = P;
  g.gelenke = pkt;
  g.linien = lin;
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
  const alle = [...kn.slice(1), ...Object.values(spitze)], el = alle.map((b) => b.parent); // Linien Eltern -> Gelenk
  g.gelenkeNeu = () => {
    inn.updateMatrixWorld(true);
    I.copy(inn.matrixWorld).invert();
    const p = lin.geometry.attributes.position;
    alle.forEach((b, i) => {
      v.setFromMatrixPosition(b.matrixWorld).applyMatrix4(I);
      if (i < 20) {
        M.makeTranslation(v.x, v.y, v.z);
        pkt.setMatrixAt(i, M);
      }
      e.setFromMatrixPosition(el[i].matrixWorld).applyMatrix4(I);
      p.setXYZ(i * 2, e.x, e.y, e.z);
      p.setXYZ(i * 2 + 1, v.x, v.y, v.z);
    });
    p.needsUpdate = true;
    pkt.instanceMatrix.needsUpdate = true;
  };
  g.stelle(w);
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
