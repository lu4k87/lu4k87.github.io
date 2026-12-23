/* Ghost-Ebene nach dem Vorbild des Digital Twin: Echtes bleibt neutral, Virtuelles ist transparentes Hellblau.
   Zukunft = Vorschau-Arm und Ziel-Körper */
import * as THREE from '../three/three.module.min.js';
import {Rig} from './rig.js';
const hex = c => new THREE.Color().setStyle(c, THREE.LinearSRGBColorSpace); // Farben direkt im Anzeige-Farbraum
/* Grundton gemessen an den Ghost-Boxen im Digital Twin (#22d3ee); Kante im Hellen kräftiger, im Dunkeln heller */
const FILL = [hex('#1fc4ea'), hex('#22d3ee')],
  EDGE = [hex('#0aa3cf'), hex('#a5f3ff')];
export const tint = {uC: {value: FILL[0].clone()}, uE: {value: EDGE[0].clone()}, uAdd: {value: 0}};
export function tone(night) {
  tint.uC.value.copy(FILL[0]).lerp(FILL[1], night);
  tint.uE.value.copy(EDGE[0]).lerp(EDGE[1], night);
  tint.uAdd.value = night * 0.5;
}
const mat = o => new THREE.ShaderMaterial({transparent: true, depthWrite: false, premultipliedAlpha: true, ...o});

/* Schablone der Körper: Bahnlinie und Ziel-Ghost laufen dahinter, Echtes bleibt frei */
export const HINTER = {stencilWrite: true, stencilRef: 2, stencilFunc: THREE.NotEqualStencilFunc};

/* Vorschau-Arm: derselbe Roboter als Umriss aus Licht. Erst nur die Tiefe, dann die Farbe – so überlagern sich keine Flächen */
export function ghostRig(parts) {
  const u = {...tint, uA: {value: 0}},
    o = {
      uniforms: u,
      vertexShader:
        'varying vec3 vN,vV;void main(){vec4 m=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-m.xyz;gl_Position=projectionMatrix*m;}',
      fragmentShader:
        'varying vec3 vN,vV;uniform vec3 uC,uE;uniform float uA,uAdd;void main(){float f=1.-abs(dot(normalize(vN),normalize(vV))),r=pow(f,2.2),a=uA*(mix(.2,.13,uAdd*2.)+mix(.6,.5,uAdd*2.)*r);gl_FragColor=vec4(mix(uC,uE,r)*a,a*(1.-uAdd));}',
    };
  const face = mat(o),
    deep = mat({...o, colorWrite: false, depthWrite: true}),
    rig = new Rig(
      parts.filter(p => p.link !== 'link_base'),
      {white: face, metal: face, grey: face, rubber: face},
    ),
    ms = [];
  rig.root.traverse(m => m.isMesh && ms.push(m));
  for (const m of ms) {
    m.castShadow = m.receiveShadow = false;
    m.renderOrder = 12;
    const d = new THREE.Mesh(m.geometry, deep);
    d.renderOrder = 11;
    m.parent.add(d);
  }
  rig.root.visible = false;
  return {rig, u};
}

/* Ziel-Körper: durchscheinende Fläche mit feinen hellen Kanten, wie die Ghost-Boxen im Digital Twin */
export function ghostBody(b, o) {
  const [x, h, z] = b.userData.size,
    round = !b.userData.sym,
    u = {...tint, uA: {value: 0}, uPx: {value: 0.001}, uH: {value: new THREE.Vector3(x / 2, h / 2, z / 2)}},
    geo = round ? new THREE.CylinderGeometry(x / 2, x / 2, h, 72) : new THREE.BoxGeometry(x, h, z);
  const m = new THREE.Mesh(
    geo,
    mat({
      uniforms: u,
      ...o,
      side: THREE.DoubleSide,
      vertexShader:
        'varying vec3 vP;varying float vZ;void main(){vP=position;vec4 m=modelViewMatrix*vec4(position,1.);vZ=-m.z;gl_Position=projectionMatrix*m;}',
      fragmentShader: `varying vec3 vP;varying float vZ;uniform vec3 uC,uE,uH;uniform float uA,uAdd,uPx;void main(){
     ${round ? 'float e=max(uH.x-length(vP.xz),uH.y-abs(vP.y));' : 'vec3 d=uH-abs(vP);float e=max(min(d.x,d.y),min(max(d.x,d.y),d.z));'}
     float p=uPx*vZ,k=1.-smoothstep(p*.7,p*1.7,e),a=uA*(gl_FrontFacing?.2+k*.7:.07+k*.32);gl_FragColor=vec4(mix(uC,uE,k)*a,a*(1.-uAdd));}`,
    }),
  );
  m.position.y = h / 2;
  m.renderOrder = 9;
  const group = new THREE.Group();
  group.add(m);
  group.visible = false;
  return {group, u, on: false};
}

/* Lot unter dem Greifer: zeigt beim Führen von Hand, über welcher Stelle des Tischs er steht */
export function plumb() {
  const u = {...tint, uA: {value: 0}, uL: {value: 0.1}},
    group = new THREE.Group(),
    v = 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
  const line = new THREE.Mesh(
    new THREE.PlaneGeometry(0.0013, 1),
    mat({
      uniforms: u,
      side: THREE.DoubleSide,
      vertexShader: v,
      fragmentShader:
        'varying vec2 v;uniform vec3 uE;uniform float uA,uAdd,uL;void main(){float a=uA*.75*smoothstep(.35,.5,abs(fract(v.y*uL/.011)-.5)*2.)*smoothstep(0.,.12,v.y);gl_FragColor=vec4(uE*a,a*(1.-uAdd));}',
    }),
  );
  const foot = new THREE.Mesh(
    new THREE.PlaneGeometry(0.05, 0.05).rotateX(-Math.PI / 2),
    mat({
      uniforms: u,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      vertexShader: v,
      fragmentShader:
        'varying vec2 v;uniform vec3 uC,uE;uniform float uA,uAdd;void main(){float r=length(v*2.-1.),k=1.-smoothstep(.02,.06,abs(r-.62)),d=1.-smoothstep(.07,.11,r),g=(1.-smoothstep(.0,.62,r))*.28,a=uA*max(max(k*.8,d*.9),g);gl_FragColor=vec4(mix(uC,uE,max(k,d))*a,a*(1.-uAdd));}',
    }),
  );
  foot.position.y = 0.0013;
  foot.renderOrder = 5;
  line.renderOrder = 6;
  group.add(line, foot);
  group.visible = false;
  return {
    group,
    u,
    set(p, cam) {
      group.position.set(p.x, 0, p.z);
      line.scale.y = p.y;
      line.position.y = p.y / 2;
      line.rotation.y = Math.atan2(cam.position.x - p.x, cam.position.z - p.z);
      u.uL.value = p.y;
    },
  };
}
