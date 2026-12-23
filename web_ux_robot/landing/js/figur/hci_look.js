// Unverändert aus UX Robot übernommen (Stand 584f8182), nur Importpfade angepasst
// Finer clothes, arms and ponytail for the HCI figure. The head is not touched: face, eyes, mouth, expression
// and gaze stay those of today's model, moved by the same code as before.
//
//   const look = await createLook(renderer, { base: 'm/figur/hd/', gltf: new GLTFLoader() });
//   look.apply(gltf.scene);     // last step after loading today's model female_adult_01.glb
//   look.tick(dt);              // every frame before rendering: the ponytail swings; true while it moves
//   look.show(false);           // back to today's figure, e.g. in VR glasses; show(true) switches on again
//
// Works on the shader chunks of three.js r186. If a later version changes them, skin and clothes keep plain
// physical materials (console warning) instead of breaking the scene.
import * as THREE from 'three';

// file name -> [colour texture, repeating]
const TEXTURES = {
  body_color: [1, 0],
  body_normal: [0, 0],
  body_orm: [0, 0],
  pony_color: [1, 0],
  pony_normal: [0, 0],
  strands: [0, 0],
  pore: [0, 1],
  weave: [0, 1],
  denim: [0, 1],
  cloth: [0, 1],
};
export const FILES = ['body.glb', ...Object.keys(TEXTURES).map((n) => `${n}.webp`)];
const NO_SHADOW = new Set(['hair', 'button']);
const HAIR = new Set(['pony', 'hair', 'band']);
// what stays of today's meshes, decided per connected piece (rest pose, metres)
const STAYS = {
  body: (b) => b.min.y > 1.2 && b.max.y < 1.42 && b.max.x < 0.07 && b.min.x > -0.07 &&
    b.min.z > 0, // skin in the neckline
  head: (b) => b.min.z > -0.2, // only the ponytail reaches further back
  opacity: (b) => b.min.z > -0.2, // eyelashes stay
};
const PONYTAIL_TIP = new THREE.Vector3(0, 1.42, -0.20);
const SWING = { spring: 130, damping: 9, max: 0.07 };

// ------------------------------------------------------------------ shader: light on skin and hair
const LIGHTING = /* glsl */`
float gShadow = 1.0, gSkin = 0.0, gHair = 0.0, gAO = 1.0, gHr = 0.5;
vec3 gGeoN = vec3(0., 0., 1.), gFl = vec3(0., 1., 0.), gHc = vec3(1.);
uniform vec3 uWrap;
float hSpec(vec3 T, vec3 H, float e) {
  float d = dot(T, H), s = sqrt(max(1. - d * d, 0.));
  return s > 0. ? pow(s, e) * smoothstep(-1., 0., d) : 0.;
}
void RE_Direct_Hci(const in IncidentLight dl, const in vec3 gp, const in vec3 N, const in vec3 V, const in vec3 Nc, const in PhysicalMaterial m, inout ReflectedLight r) {
  float sh = gShadow; gShadow = 1.0; vec3 L = dl.direction;
#if defined(HCI_SKIN) || defined(HCI_HAIR)
  float g = dot(gGeoN, L), n = dot(N, L);
  // red light travels further below the skin: softer normals and a wider falloff for red than for blue
  vec3 w = uWrap * gSkin, nl = mix(vec3(n), vec3(mix(g, n, .30), mix(g, n, .65), n), gSkin);
  vec3 dif = clamp((nl + w) / (1. + w), 0., 1.); dif *= mix(vec3(1.), dif, .35 * w / uWrap.x);
  float term = smoothstep(.16, -.04, g);
  vec3 sc = mix(vec3(sh), pow(vec3(max(sh, 1e-3)), vec3(.50, .86, 1.)), gSkin); sc = mix(sc, vec3(1.), term * gSkin);
  vec3 H = normalize(L + V), F = F_Schlick(m.specularColor, m.specularF90, clamp(dot(V, H), 0., 1.));
  #ifdef HCI_SKIN
  if (gSkin > .01) {
    r.directDiffuse += gSkin * dl.color * dif * sc * BRDF_Lambert(m.diffuseContribution) * (1. - F);
    PhysicalMaterial m2 = m; vec3 s1 = BRDF_GGX(L, V, N, m); m2.roughness = max(m.roughness * .58, .08); vec3 s2 = BRDF_GGX(L, V, N, m2);
    r.directSpecular += gSkin * clamp(n, 0., 1.) * dl.color * sh * mix(s1, s2, .28) * mix(.55, 1., gAO);
  }
  #endif
  if (gHair > .01) { // two highlights along the strand (Kajiya-Kay)
    vec3 T = normalize(gFl), T1 = normalize(T + N * (-.10 + (gHr - .5) * .34)), T2 = normalize(T + N * (.16 + (gHr - .5) * .42));
    float tl = dot(T, L), kk = sqrt(max(1. - tl * tl, 0.)), lam = clamp(n * .82 + .18, 0., 1.), dh = mix(lam, kk * clamp(n * .55 + .45, 0., 1.), .45);
    r.directDiffuse += gHair * dl.color * sh * dh * gHc * RECIPROCAL_PI * mix(.62, 1., gAO);
    float vis = clamp(n * 1.6 + .25, 0., 1.) * mix(.35, 1., gAO);
    vec3 s = sqrt(gHc) * .060 * hSpec(T1, H, 110.) + pow(gHc, vec3(.8)) * .17 * hSpec(T2, H, 24.) * (.25 + gHr * 1.1);
    r.directSpecular += gHair * dl.color * sh * s * vis;
    float bt = pow(clamp(dot(-L, V), 0., 1.), 6.) * clamp(1. - abs(dot(N, V)), 0., 1.);
    r.directDiffuse += gHair * dl.color * sh * gHc * bt * .35;
  }
#else
  IncidentLight d2 = dl; d2.color *= sh;
  RE_Direct_Physical(d2, gp, N, V, Nc, m, r);
#endif
}
#undef RE_Direct
#define RE_Direct RE_Direct_Hci
`;
// keep the shadow value apart from the light colour: skin needs it for the soft red edge of shadows
const LIGHTS = THREE.ShaderChunk.lights_fragment_begin.replace(
  /directLight\.color \*= (\( directLight\.visible && receiveShadow \) \? getShadow\( directionalShadowMap[^;]+);/, 'gShadow = $1;');
export const SHADERS_FIT = LIGHTS.includes('gShadow') && 'lights_physical_pars_fragment' in THREE.ShaderChunk;


const occlusion = (tint) => /* glsl */`{
  vec3 a3 = pow(vec3(max(gAO, .001)), ${tint}); float dv = saturate(dot(geometryNormal, geometryViewDir));
  reflectedLight.indirectDiffuse *= a3; reflectedLight.directDiffuse *= mix(vec3(1.), a3, .35);
  reflectedLight.indirectSpecular *= computeSpecularOcclusion(dv, gAO, material.roughness);
  #ifdef USE_CLEARCOAT
  clearcoatSpecularIndirect *= gAO;
  #endif
  #ifdef USE_SHEEN
  sheenSpecularIndirect *= gAO;
  #endif
}`;
const SKIN_AO = occlusion('vec3(.72, .95, 1.05)'), HAIR_AO = occlusion('vec3(.9, 1., 1.1)');
// direction of the strands, moved along with the bones
const FLOW_VARS = 'attribute vec4 _flow; varying vec3 vFl;';
const FLOW_OUT = /* glsl */`{ vec3 f = _flow.xyz;
#ifdef USE_SKINNING
f = (skinMatrix * vec4(f, 0.)).xyz;
#endif
vFl = normalMatrix * f; }`;
const detail = (
  map,
  repeat,
  strength
) => /* glsl */`{ vec3 dn = texture2D(${map}, vMapUv * ${repeat}).xyz * 2. - 1.; normal = normalize(normal + (tbn[0] * dn.x + tbn[1] * dn.y) * ${strength}); }`;
const HAIR_LIGHT = 'gGeoN = normalize(vNormal); gHair = 1.; gSkin = 0.; gFl = vFl; gHc = diffuseColor.rgb;';

// ------------------------------------------------------------------ public
export async function createLook(renderer, { base = 'm/figur/hd/', gltf, textures = new THREE.TextureLoader() } = {}) {
  if (!SHADERS_FIT)
    console.warn(`hci_look: shader chunks of three.js r${THREE.REVISION} do not fit, using plain materials`);
  const names = Object.keys(TEXTURES);
  const [model, ...loaded] = await Promise.all([
    gltf.loadAsync(`${base}body.glb`),
    ...names.map((n) => textures.loadAsync(`${base}${n}.webp`))
  ]);
  const tex = Object.fromEntries(names.map((n, i) => [n, prepare(loaded[i], ...TEXTURES[n])]));
  const env = studio(renderer),
    sway = { value: new THREE.Vector3() },
    materials = makeMaterials(tex, env, { uSway: sway, uWrap: { value: new THREE.Vector3(0.36, 0.15, 0.08) } });
  // a lost WebGL context empties the reflection map: draw it again
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    const fresh = studio(renderer);
    for (const m of Object.values(materials)) m.envMap = fresh;
  });
  let figure = null; // { old: { body, head, opacity }, added, head, inverse }
  let shown = true;

  function apply(root) {
    const old = {}, source = [];
    root.traverse((o) => {
      const part = o.isSkinnedMesh && /(body|head|opacity)$/.exec(o.material.name)?.[1];
      if (part) old[part] = o;
    });
    if (!old.body || !old.head || !old.opacity)
      throw new Error('hci_look: model female_adult_01 expected (materials …body, …head, …opacity)');
    model.scene.traverse((o) => { if (o.isSkinnedMesh) source.push(o); });
    const bones = new Map(old.body.skeleton.bones.map((b) => [b.name, b])), rig = source[0].skeleton;
    const skeleton = new THREE.Skeleton(rig.bones.map((b) => bones.get(b.name)), rig.boneInverses);
    if (skeleton.bones.includes(undefined)) throw new Error('hci_look: the skeleton does not fit');
    for (const [part, m] of Object.entries(old)) split(m, STAYS[part]); // throws before anything visible has changed
    const added = source.map(({ geometry, material: { name } }) => {
      const m = new THREE.SkinnedMesh(geometry, materials[name]);
      m.bind(skeleton, new THREE.Matrix4());
      m.name = `hci_${name}`;
      m.userData.part = name;
      m.castShadow = old.body.castShadow && !NO_SHADOW.has(name);
      m.receiveShadow = old.body.receiveShadow;
      m.layers.mask = old.body.layers.mask;
      m.frustumCulled = false; // arms reach further than in the rest pose
      m.raycast = () => { }; // clicks and hover keep testing today's full meshes
      old.body.parent.add(m);
      return m;
    });
    const head = old.head.skeleton.bones.findIndex((b) => /head$/i.test(b.name));
    figure = { old, added, head: old.head.skeleton.bones[head], inverse: old.head.skeleton.boneInverses[head] };
    swing.x = null;
    show(shown);
    return added;
  }

  /** true: finer clothes, arms and ponytail; false: today's figure. */
  function show(on) {
    shown = on;
    if (!figure) return;
    const { old, added } = figure;
    for (const m of Object.values(old)) m.geometry = m.userData.hciGeometry[on ? 'rest' : 'full'];
    for (const m of added) m.visible = on && (old.head.visible || !HAIR.has(m.userData.part));
  }

  const swing = { x: null, v: new THREE.Vector3() },
    headM = new THREE.Matrix4(),
    rot = new THREE.Matrix3(),
    tip = new THREE.Vector3(),
    d = new THREE.Vector3();
  function tick(dt = 0) {
    if (!figure || !shown) return false;
    const { old, added, head, inverse } = figure;
    for (const m of added) if (HAIR.has(m.userData.part)) m.visible = old.head.visible; // "Her view" hides the head
    head.updateWorldMatrix(true, false);
    headM.multiplyMatrices(head.matrixWorld, inverse);
    // the tip of the ponytail hangs on a damped spring behind the head
    tip.copy(PONYTAIL_TIP).applyMatrix4(headM);
    if (!swing.x || dt <= 0) {
      swing.x = tip.clone();
      swing.v.set(0, 0, 0);
      sway.value.set(0, 0, 0);
      return false;
    }
    for (let rest = Math.min(dt, 0.05), h; rest > 1e-4; rest -= h) {
      h = Math.min(rest, 0.008);
      swing.v.addScaledVector(
        d.copy(tip).sub(swing.x).multiplyScalar(SWING.spring).addScaledVector(swing.v, -SWING.damping),
        h
      );
      swing.x.addScaledVector(swing.v, h);
    }
    d.copy(swing.x).sub(tip);
    const moves = d.length() > 5e-4 || swing.v.length() > 5e-3; // at rest the viewport stops rendering
    if (d.length() > SWING.max) {
      d.setLength(SWING.max);
      swing.x.copy(tip).add(d);
    }
    const e = rot.setFromMatrix4(headM).transpose().elements;
    sway.value.copy(d.applyMatrix3(rot)).divideScalar(Math.sqrt(Math.max(e[0] ** 2 + e[1] ** 2 + e[2] ** 2, 0.01)));
    return moves;
  }

  function dispose() {
    show(false);
    for (const m of figure?.added ?? []) m.removeFromParent();
    for (const x of [...Object.values(materials), ...Object.values(tex), env]) x.dispose();
    figure = null;
  }
  return { apply, show, tick, dispose, materials };
}

// ------------------------------------------------------------------ parts
function prepare(t, color, repeat) {
  t.flipY = false;
  t.anisotropy = 8;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Second index with only those connected pieces that stay. Vertices, expressions and clicks remain those of the full mesh. */
function split(mesh, stays) {
  const full = mesh.geometry, { position: p, uv } = full.attributes, tri = full.index.array;
  const ids = new Map(), root = [], find = (i) => {
    while (root[i] !== i) i = root[i] = root[root[i]];
    return i;
  };
  const corner = Array.from({ length: p.count }, (_, i) => {
    const k = [p.getX(i), p.getY(i), p.getZ(i), uv.getX(i), uv.getY(i)].map((v) => Math.round(v * 1e4)).join();
    if (!ids.has(k)) {
      ids.set(k, root.length);
      root.push(root.length);
    }
    return ids.get(k);
  });
  for (let i = 0; i < tri.length; i += 3) for (const j of [1, 2]) root[find(corner[tri[i + j]])] = find(corner[tri[i]]);
  const boxes = new Map(), at = new THREE.Vector3();
  corner.forEach((c, i) => {
    const r = find(c);
    if (!boxes.has(r)) boxes.set(r, new THREE.Box3());
    boxes.get(r).expandByPoint(at.fromBufferAttribute(p, i));
  });
  const index = [...tri].filter((_, i) => stays(boxes.get(find(corner[tri[i - (i % 3)]]))));
  if (!index.length || index.length === tri.length)
    throw new Error(`hci_look: ${mesh.material.name} has unexpected pieces`);
  const rest = new THREE.BufferGeometry();
  Object.assign(
    rest,
    {
      attributes: full.attributes,
      morphAttributes: full.morphAttributes,
      morphTargetsRelative: full.morphTargetsRelative
    }
  );
  rest.setIndex(index);
  mesh.userData.hciGeometry = { full, rest };
  mesh.raycast = function raycast(ray, hits) {
    const shown = this.geometry;
    this.geometry = full;
    try { THREE.SkinnedMesh.prototype.raycast.call(this, ray, hits); } finally { this.geometry = shown; }
  };
}

/** Soft boxes around the figure, only seen as reflections in skin, fabric and buttons. */
function studio(renderer) {
  const scene = new THREE.Scene(),
    dome = new THREE.SphereGeometry(10, 48, 24),
    pos = dome.attributes.position,
    color = new Float32Array(pos.count * 3);
  const low = [0.17, 0.165, 0.17], high = [0.62, 0.65, 0.70];
  for (let i = 0; i < pos.count; i++) {
    const t = THREE.MathUtils.smoothstep(pos.getY(i) / 10, -0.35, 0.8);
    for (let c = 0; c < 3; c++) color[i * 3 + c] = low[c] + (high[c] - low[c]) * t;
  }
  dome.setAttribute('color', new THREE.BufferAttribute(color, 3));
  scene.add(new THREE.Mesh(dome, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const boxes = [
    [3.4, 2.6, 6.0, 4.2, 4.6, 4.6],
    [1.7, 2.3, 11, 3.1, 2.5, 6.4],
    [2.0, 4.2, 2.6, -6, 1.8, 3.6],
    [1.4, 5, 3.2, -3.5, 3.0, -6.5],
    [5, 1.2, 2.2, 0, 7.5, -1.5],
    [9, 5, 1.25, 0, -4.6, 5]]; // the last one is the bright table top in front of her: it lights her from below
  for (const [w, h, light, x, y, z] of boxes) {
    const box = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(light, light, light * 0.98), side: THREE.DoubleSide })
    );
    box.position.set(x, y, z);
    box.lookAt(0, 0, 0);
    scene.add(box);
  }
  const pmrem = new THREE.PMREMGenerator(renderer), target = pmrem.fromScene(scene, 0.012, 0.1, 40);
  pmrem.dispose();
  scene.traverse((o) => {
    o.geometry?.dispose();
    o.material?.dispose();
  });
  return target.texture;
}

function makeMaterials(tex, env, uniforms) {
  const physical = (o) => new THREE.MeshPhysicalMaterial({ envMap: env, envMapIntensity: 0.56, metalness: 0, ...o });
  const uses = (o) => Object.fromEntries(Object.entries(o).map(([k, t]) => [k, { value: t }]));
  const rgb = (...c) => new THREE.Color(...c), v2 = (k) => new THREE.Vector2(k, k);

  /** Material + shader parts; every part is added behind the chunk of the same meaning. */
  function patched(
    key,
    options,
    {
      define = '',
      vars = '',
      move = '',
      after = '',
      pars = '',
      color = '',
      rough = '',
      normal = '',
      light = '',
      ao = '',
      maps = {}
    }
  ) {
    const m = physical(options);
    if (!SHADERS_FIT) return m;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uniforms, uses(maps));
      const add = (code, chunk, extra) => code.replace(`#include <${chunk}>`, `#include <${chunk}>\n${extra}`);
      s.vertexShader = add(add(add(s.vertexShader, 'common', vars), 'begin_vertex', move), 'fog_vertex', after).replace(
        '#include <common>',
        `${define}\n#include <common>`
      );
      let f = add(s.fragmentShader, 'common', pars).replace('#include <common>', `${define}\n#include <common>`);
      f = add(f, 'lights_physical_pars_fragment', LIGHTING).replace(
        '#include <lights_fragment_begin>',
        `${light}\n${LIGHTS}`
      );
      f = add(
        add(add(add(f, 'map_fragment', color), 'roughnessmap_fragment', rough), 'normal_fragment_maps', normal),
        'aomap_fragment',
        ao
      );
      s.fragmentShader = f;
    };
    m.customProgramCacheKey = () => `hci_${key}`;
    return m;
  }

  const M = {};
  M.pony = patched('pony', { map: tex.pony_color, normalMap: tex.pony_normal, roughness: 0.55 }, {
    define: '#define HCI_HAIR',
    vars: FLOW_VARS + 'uniform vec3 uSway;',
    after: FLOW_OUT,
    move: '{ float sw = pow(clamp((1.654 - position.y) / .256, 0., 1.1), 1.5); transformed += uSway * sw / 1.15; }',
    pars: 'varying vec3 vFl;',
    color: 'diffuseColor.rgb *= vec3(.56, .58, .52);', // dark gaps between the strands
    light: HAIR_LIGHT + 'gAO = .8; gHr = clamp(dot(gHc, vec3(.3, .6, .1)) * 2.4, 0., 1.);',
    ao: HAIR_AO + 'reflectedLight.indirectSpecular *= .5;',
  });
  M.hair = patched('hair', {
    map: tex.strands,
    vertexColors: true,
    alphaTest: 0.33,
    alphaToCoverage: true,
    side: THREE.DoubleSide,
    roughness: 0.5,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.ZeroFactor,
    blendSrcAlpha: THREE.OneFactor,
    blendDstAlpha: THREE.OneFactor,
  }, {
    define: '#define HCI_HAIR',
    vars: FLOW_VARS + 'uniform vec3 uSway;',
    move: 'transformed += uSway * _flow.w;',
    after: FLOW_OUT,
    pars: 'varying vec3 vFl;',
    color: /* glsl */`{ vec4 s = texture2D(map, vMapUv); vec2 dx = dFdx(vMapUv * 1024.), dy = dFdy(vMapUv * 1024.); float lod = max(.5 * log2(max(dot(dx, dx), dot(dy, dy))), 0.);
      diffuseColor.rgb = vec3(.97, 1.03, .99) * (.30 + s.r * 1.40) * mix(.70, 1.06, s.g); diffuseColor.a = clamp(s.a * (1. + min(lod, 3.) * .30), 0., 1.); gHr = s.r; gAO = mix(.55, 1., s.g); }`,
    rough: 'diffuseColor.rgb *= vColor.rgb; diffuseColor.rgb = min(diffuseColor.rgb, vec3(.62, .50, .36));',
    normal: 'normal = normalize(vNormal);',
    light: HAIR_LIGHT,
    ao: HAIR_AO + 'reflectedLight.indirectSpecular *= .55;',
  });
  M.skin = patched('skin', { map: tex.body_color, normalMap: tex.body_normal, ior: 1.42, roughness: 1 }, {
    define: '#define HCI_SKIN',
    maps: { tOrm: tex.body_orm, tPore: tex.pore },
    pars: 'uniform sampler2D tOrm, tPore; float gCav; vec3 gOrm;',
    color: 'vec3 orm = texture2D(tOrm, vMapUv).rgb; gCav = texture2D(tPore, vMapUv * 88.).a; gOrm = orm; diffuseColor.rgb *= vec3(.85, .89, .91) * mix(.92, 1.03, gCav);',
    rough: 'roughnessFactor = orm.g;',
    normal: detail('tPore', '88.', '.36'),
    light: 'gGeoN = normalize(vNormal); gSkin = 1.; gAO = gOrm.r;',
    ao: SKIN_AO,
  });
  M.shirt = patched(
    'shirt',
    {
      map: tex.body_color,
      normalMap: tex.body_normal,
      normalScale: v2(1.05),
      roughness: 1,
      sheen: 0.28,
      sheenRoughness: 0.45,
      sheenColor: new THREE.Color(0xffc7cc)
    },
    {
      define: '#define HCI_CLOTH',
      maps: { tOrm: tex.body_orm, tWeave: tex.weave, tCloth: tex.cloth },
      pars: 'uniform sampler2D tOrm, tWeave, tCloth; vec3 gOrm;',
      color: /* glsl */`vec3 orm = texture2D(tOrm, vMapUv).rgb; gOrm = orm;
      vec4 we = texture2D(tWeave, vMapUv * 122.); vec4 cl = texture2D(tCloth, vMapUv * 9.); diffuseColor.rgb *= mix(.80, 1.10, we.a) * mix(.955, 1.045, cl.a);`,
      rough: 'roughnessFactor = clamp(orm.g - .06, .05, 1.);',
      normal: detail('tWeave', '122.', '.55') + detail('tCloth', '6.', '.16'),
      light: 'gAO = max(gOrm.r, .42);',
      ao: occlusion('vec3(.9, 1., 1.)'),
    });
  M.jeans = patched(
    'jeans',
    {
      map: tex.body_color,
      normalMap: tex.body_normal,
      normalScale: v2(1.2),
      roughness: 1,
      sheen: 0.25,
      sheenRoughness: 0.6,
      sheenColor: rgb(0.75, 0.85, 1)
    },
    {
      define: '#define HCI_CLOTH',
      maps: { tOrm: tex.body_orm, tWeave: tex.denim, tCloth: tex.cloth },
      pars: 'uniform sampler2D tOrm, tWeave, tCloth; vec3 gOrm;',
      color: /* glsl */`vec3 orm = texture2D(tOrm, vMapUv).rgb; gOrm = orm; vec4 we = texture2D(tWeave, vMapUv * 121.); vec4 cl = texture2D(tCloth, vMapUv * 7.);
      diffuseColor.rgb *= mix(.66, 1.62, we.a) * mix(.90, 1.10, cl.a);`,
      rough: 'roughnessFactor = .9;',
      normal: detail('tWeave', '121.', '.6') + detail('tCloth', '5.', '.12'),
      light: 'gAO = gOrm.r;',
      ao: occlusion('vec3(1.)'),
    });
  M.shoe = patched(
    'shoe',
    { map: tex.body_color, normalMap: tex.body_normal, roughness: 1, clearcoat: 0.25, clearcoatRoughness: 0.4 },
    {
      define: '#define HCI_CLOTH',
      maps: { tOrm: tex.body_orm, tPore: tex.pore },
      pars: 'uniform sampler2D tOrm, tPore; vec3 gOrm;',
      color: 'vec3 orm = texture2D(tOrm, vMapUv).rgb; gOrm = orm;',
      rough: 'roughnessFactor = .42;',
      normal: detail('tPore', '95.', '.5'),
      light: 'gAO = max(gOrm.r, .35);',
      ao: occlusion('vec3(1.)'),
    });
  M.button = patched('button', { color: 0xe9c9c9, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.1 }, {
    define: '#define HCI_CLOTH\n#define USE_UV',
    color: /* glsl */`{ vec2 p = abs(vUv - .5); float h = length(p - .085); float hole = 1. - smoothstep(.040, .052, h); float thr = (1. - smoothstep(.02, .032, abs(p.x - .085))) * step(p.y, .085);
      diffuseColor.rgb *= mix(1., .30, hole); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .22, .28), thr * .9); }`,
  });
  M.band = patched('band', { color: 0x0c0d10, roughness: 0.85, sheen: 0.12, sheenRoughness: 0.45 }, {
    define: '#define HCI_CLOTH\n#define USE_UV',
    color: 'diffuseColor.rgb *= .85 + .3 * sin((vUv.x * 90. + vUv.y * 5.) * 6.2832);', // spun thread
  });
  for (const [name, m] of Object.entries(M)) m.name = name;
  return M;
}
