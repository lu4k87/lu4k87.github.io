// Unverändert aus UX Robot übernommen (Stand 584f8182), nur Importpfade angepasst
// ── Realistische Figur des HCI-Modus (twin/hci_mode.js) ──────────────────
// Frau in Alltagskleidung aus Microsoft Rocketbox (Female_Adult_01, Lizenz MIT,
// models/hci_figure/), geladen als GLB ueber den GLTFLoader von three.js.
// Vorschau 2026-12-18, Figur:A.
//
// Aufbau: Das Skelett aus hci_human.js fuehrt (alle Posen, IK, Messpunkte fuer
// Abstand und Zonen bleiben dort), diese Datei haengt die Figur daran:
//   1. Ruhepose der Figur an die des Fuehr-Skeletts angleichen (Arme haengen,
//      Handflaechen zum Koerper, Finger gestreckt)
//   2. Fuehr-Skelett mit den Gelenkpunkten der Figur bauen -> gleiche Glied-Laengen,
//      die Hand der Figur sitzt genau dort, wo der Ablauf sie hinrechnet
//   3. je Bild: Welt-Lage jedes Fuehr-Knochens auf den Knochen der Figur uebertragen
// Feinere Kleidung, Arme und Zopf setzt twin/hci_look.js als Aufsatz darauf (User 2026-12-23: Gesicht bleibt).
// Nur Anzeige. Die Figur wird einmal geladen und beim Ausschalten nur ausgehaengt.
import * as THREE from 'three';
import { GLTFLoader } from '../../lib/addons/loaders/GLTFLoader.js';
import { createHciHuman } from './hci_human.js';
import { createLook } from './hci_look.js';
import { buildTint } from './hci_touch.js';

export const HCI_FIGURE_URL = new URL('../../m/figur/female_adult_01.glb', import.meta.url).href;
const HCI_LOOK_BASE = new URL('../../m/figur/hd/', import.meta.url).href;
const HEIGHT = 1.72;                               // m, Scheitel inkl. Haar
const SIDES = [['Left', 'L', 1], ['Right', 'R', -1]];
const FINGERS = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'];   // Rocketbox: Finger0 … Finger4
const DOWN = new THREE.Vector3(0, 0, -1);
// Gesichtsformen der Datei (tools/make_hci_figure.py KEEP) unter kurzen Namen
export const HCI_VISEMES = ['sil', 'PP', 'FF', 'TH', 'DD', 'kk', 'CH', 'SS', 'nn', 'RR', 'aa', 'E', 'I', 'O', 'U'];
const MORPH = {
  sil: 'AA_VI_00_Sil',
  PP: 'AA_VI_01_PP',
  FF: 'AA_VI_02_FF',
  TH: 'AA_VI_03_TH',
  DD: 'AA_VI_04_DD',
  kk: 'AA_VI_05_KK',
  CH: 'AA_VI_06_CH',
  SS: 'AA_VI_07_SS',
  nn: 'AA_VI_08_nn',
  RR: 'AA_VI_09_RR',
  aa: 'AA_VI_10_aa',
  E: 'AA_VI_11_E',
  I: 'AA_VI_12_I',
  O: 'AA_VI_13_O',
  U: 'AA_VI_14_U',
  smileL: 'AK_44_MouthSmileLeft',
  smileR: 'AK_45_MouthSmileRight',
  cheekL: 'AK_07_CheekSquintLeft',
  cheekR: 'AK_08_CheekSquintRight',
  blinkL: 'AK_09_EyeBlinkLeft',
  blinkR: 'AK_10_EyeBlinkRight',
  browInnerUp: 'AK_03_BrowInnerUp',
  browUpL: 'AK_04_BrowOuterUpLeft',
  browUpR: 'AK_05_BrowOuterUpRight',
  browDownL: 'AK_01_BrowDownLeft',
  browDownR: 'AK_02_BrowDownRight',
  jawOpen: 'AK_25_JawOpen',
};

// Knochen des Fuehr-Skeletts -> Knochen der Figur (Name ohne "Bip01" und Leerzeichen)
const BONE_MAP = { Hips: 'Pelvis', Spine1: 'Spine1', Spine2: 'Spine2', Neck: 'Neck', Head: 'Head' };
for (const [side, s] of SIDES) {
  Object.assign(BONE_MAP, {
    [`${side}Shoulder`]: `${s}Clavicle`,
    [`${side}Arm`]: `${s}UpperArm`,
    [`${side}ForeArm`]: `${s}Forearm`,
    [`${side}Hand`]: `${s}Hand`,
    [`${side}UpLeg`]: `${s}Thigh`,
    [`${side}Leg`]: `${s}Calf`,
    [`${side}Foot`]: `${s}Foot`,
    [`${side}ToeBase`]: `${s}Toe0`,
  });
  FINGERS.forEach((f, i) => ['', '1', '2'].forEach((seg, j) => {
    BONE_MAP[`${side}Hand${f}${j + 1}`] = `${s}Finger${i}${seg}`;
  }));
}
const boneKey = (name) => name.replace(/[ _]/g, '').replace(/^Bip01/, '');

const SELF_LIGHT = 0.3;   // Anteil Eigen-Aufhellung (gemessen 0.2-0.35 natuerlich, 0.5 flach)
const BLINK_S = 0.17, EYE_MAX_RAD = 0.42;           // Lidschlag-Dauer; groesster Augen-Winkel
const FWD = new THREE.Vector3(0, -1, 0);

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const wp = (o, out = V()) => o.getWorldPosition(out);
const _m = new THREE.Matrix4(),
  _s = new THREE.Vector3(),
  _p = new THREE.Vector3(),
  _f = new THREE.Vector3(),
  _t = new THREE.Vector3();
const _pq = new THREE.Quaternion(), _r = new THREE.Quaternion(), _one = new THREE.Quaternion();

// Knochen um die Welt-Drehung r weiterdrehen (nur beim Angleichen der Ruhepose)
function turnWorld(bone, r) {
  const pw = bone.parent.getWorldQuaternion(Q()), bw = bone.getWorldQuaternion(Q());
  bone.quaternion.copy(pw.invert().multiply(r).multiply(bw));
  bone.updateWorldMatrix(false, true);
}
function aim(bone, child, dir) {
  turnWorld(bone, Q().setFromUnitVectors(wp(child).sub(wp(bone)).normalize(), dir));
}

// Arme, Haende, Finger in die Ruhepose des Fuehr-Skeletts bringen (Figur-Rahmen = Welt)
function alignRest(B) {
  for (const [, s, k] of SIDES) {
    aim(B[`${s}UpperArm`], B[`${s}Forearm`], DOWN);
    aim(B[`${s}Forearm`], B[`${s}Hand`], DOWN);
    const hand = B[`${s}Hand`];
    const frame = () => {   // f = Finger-Richtung, n = Handflaeche
      const f = wp(B[`${s}Finger21`]).sub(wp(hand)).normalize();
      const across = wp(B[`${s}Finger41`]).sub(wp(B[`${s}Finger11`])).normalize();   // Zeige- -> kleiner Finger
      return { f, n: V().crossVectors(f, across).normalize().multiplyScalar(-k) };
    };
    turnWorld(hand, Q().setFromUnitVectors(frame().f, DOWN));
    const { f, n } = frame();
    const want = V().set(-k, 0, 0);                        // Handflaeche zum Koerper
    const cur = n.addScaledVector(f, -n.dot(f)).normalize();
    turnWorld(hand, Q().setFromAxisAngle(f, Math.atan2(V().crossVectors(cur, want).dot(f), cur.dot(want))));
    for (let i = 1; i <= 4; i++) {                         // Finger strecken (Daumen bleibt natuerlich)
      aim(B[`${s}Finger${i}`], B[`${s}Finger${i}1`], DOWN);
      aim(B[`${s}Finger${i}1`], B[`${s}Finger${i}2`], DOWN);
    }
  }
}

function setupMaterials(meshes) {
  for (const mesh of meshes) {
    mesh.frustumCulled = false;                            // Huellkugel gilt nur fuer die Ruhepose
    mesh.castShadow = true;
    mesh.receiveShadow = false;
    for (const mat of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      mat.metalness = 0;
      // Eigen-Aufhellung aus der Farbtextur: das Hauptlicht der Szene kommt hart von der Seite
      // (fuer den Roboter abgestimmt) -> ohne sie liegt das halbe Gesicht im Dunkeln, Haut wirkt fahl
      mat.emissive.set(0xffffff);
      mat.emissiveMap = mat.map;
      mat.emissiveIntensity = SELF_LIGHT;
      if (/opacity/i.test(mat.name)) {                     // Haar, Wimpern, Brauen: Deckkraft aus der Textur
        mat.transparent = false;
        mat.alphaTest = 0.45;
        mat.alphaToCoverage = true;
        mat.side = THREE.DoubleSide;
        mat.depthWrite = true;
      }
    }
  }
}

function build(gltf) {
  const B = {}, meshes = [], order = [];
  gltf.scene.traverse((o) => {                             // Reihenfolge: Eltern vor Kindern
    if (o.isBone) {
      B[boneKey(o.name)] = o;
      order.push(o);
    }
    if (o.isMesh) meshes.push(o);
  });
  const missing = Object.values(BONE_MAP).filter(n => !B[n]);
  if (missing.length || !meshes.length)
    throw new Error(`HCI figure: file does not match (bones missing: ${missing.join(', ') || 'none'}, meshes: ${meshes.length})`);
  setupMaterials(meshes);

  // glTF (y oben, Blick +z) -> Figur-Rahmen (z oben, Blick -y); Groesse, Fuesse auf den Boden
  const up = new THREE.Group();
  up.name = 'hci_figure_model';
  up.rotation.x = Math.PI / 2;
  up.add(gltf.scene);
  const box = new THREE.Box3();
  const measure = () => {
    up.updateMatrixWorld(true);
    box.makeEmpty();
    for (const m of meshes) {
      m.computeBoundingBox();
      box.union(m.boundingBox.clone().applyMatrix4(m.matrixWorld));
    }
  };
  measure();
  up.scale.setScalar(HEIGHT / (box.max.z - box.min.z));
  measure();
  const feet = wp(B.LFoot).add(wp(B.RFoot)).multiplyScalar(0.5);
  up.position.set(-feet.x, -feet.y, -box.min.z);
  up.updateMatrixWorld(true);

  alignRest(B);
  up.updateMatrixWorld(true);

  // Gelenkpunkte der Figur fuer das Fuehr-Skelett; Fingerspitzen = letztes Glied verlaengert
  const joints = {};
  for (const [name, fig] of Object.entries(BONE_MAP)) joints[name] = wp(B[fig]);
  for (const [side] of SIDES) {
    for (const f of FINGERS) {
      const a = joints[`${side}Hand${f}2`], b = joints[`${side}Hand${f}3`];
      joints[`${side}Hand${f}Tip`] = b.clone().addScaledVector(V().subVectors(b, a), 0.8);
    }
  }
  const lead = createHciHuman({ height: HEIGHT, joints, skin: false });
  lead.group.add(up);
  lead.group.updateMatrixWorld(true);

  // Kette: je Knochen der Figur der Fuehr-Knochen + feste Lage dazu (Ruhepose)
  const leadOf = {};
  for (const [name, fig] of Object.entries(BONE_MAP)) leadOf[fig] = lead.bones[name];
  const chain = order.map((g) => {
    const d = leadOf[boneKey(g.name)] || null;
    return { g, d, off: d ? new THREE.Matrix4().copy(d.matrixWorld).invert().multiply(g.matrixWorld) : null };
  });

  // Gesichtsformen: kurzer Name -> [Netz, Index]
  const morphs = {};
  for (const [short, long] of Object.entries(MORPH)) {
    morphs[short] = meshes.filter(m => m.morphTargetDictionary && long in m.morphTargetDictionary).map(
      m => [m, m.morphTargetDictionary[long]]
    );
  }
  // Gesicht: Grundausdruck leichtes Laecheln; viseme/visemeW = Lippenform des Sprechens (Ziel),
  // lips = alle Formen aus einer Aufnahme { AA_VI_…: 0..1 } (hci_voice.js, schon geglaettet) oder null
  const face = { smile: 0.5, blink: 0, brow: 0, viseme: null, visemeW: 0, lips: null };
  const lips = Object.fromEntries(HCI_VISEMES.map(n => [n, 0]));   // aktuelle, geglaettete Lippenformen
  const eyes = ['LEye', 'REye'].filter(n => B[n]).map(n => ({ g: B[n], rest: B[n].quaternion.clone() }));
  let faceT = 0, blinkAt = 1.8, blinkN = 0, gazeW = 0, shown = { smile: -1, brow: -1 };
  const gazeAt = new THREE.Vector3();
  const tints = {};
  let outfit = null, skins = meshes;                         // Aufsatz (hci_look.js); Netze fuer die rote Haut

  const api = {
    ...lead,
    kind: 'figure',
    morphNames: Object.keys(morphs).filter(n => morphs[n].length),
    face,
    // Gesichtsform setzen (0..1); unbekannter Name = nichts
    morph(name, w) {
      for (const [mesh, i] of morphs[name] || []) mesh.morphTargetInfluences[i] = w;
    },
    // Pose des Fuehr-Skeletts auf die Figur uebertragen (je Bild nach dem Posieren)
    update() {
      lead.group.updateMatrixWorld(true);
      for (const { g, d, off } of chain) {
        const pw = g.parent.matrixWorld;
        if (d) {
          g.matrixWorld.multiplyMatrices(d.matrixWorld, off);
          _m.copy(pw).invert().multiply(g.matrixWorld).decompose(g.position, g.quaternion, _s);
        } else g.matrixWorld.multiplyMatrices(pw, g.matrix);
      }
      // Augen: Rest des Blickwinkels, den Kopf und Hals nicht drehen (begrenzt)
      for (const eye of eyes) {
        eye.g.quaternion.copy(eye.rest);
        if (gazeW <= 0) continue;
        eye.g.parent.matrixWorld.decompose(_p, _pq, _s);
        _f.copy(FWD).applyQuaternion(lead.bones.Head.getWorldQuaternion(_r));
        _t.copy(gazeAt).sub(_p.setFromMatrixPosition(eye.g.matrixWorld)).normalize();
        _r.setFromUnitVectors(_f, _t);
        const angle = 2 * Math.acos(Math.min(1, Math.abs(_r.w)));
        const share = Math.min(gazeW, angle > EYE_MAX_RAD ? EYE_MAX_RAD / angle : 1);
        if (share < 1) _r.slerpQuaternions(_one.identity(), _r, share);
        eye.g.quaternion.copy(_one.copy(_pq).invert()).multiply(_r).multiply(_pq).multiply(eye.rest);
      }
      api.morph('smileL', face.smile);
      api.morph('smileR', face.smile);
      api.morph('cheekL', face.smile * 0.5);
      api.morph('cheekR', face.smile * 0.5);
      api.morph('blinkL', face.blink);
      api.morph('blinkR', face.blink);
      api.morph('browInnerUp', face.brow);
      api.morph('browUpL', face.brow * 0.6);
      api.morph('browUpR', face.brow * 0.6);
      for (const n of HCI_VISEMES) api.morph(n, lips[n]);
      shown.smile = face.smile;
      shown.brow = face.brow;
    },
    // Augen auf einen Punkt richten (Rahmen des Eltern-Objekts der Figur), w = Anteil; null = geradeaus
    gaze(target, w = 1) {
      gazeW = target ? w : 0;
      if (target) {
        gazeAt.copy(target);
        if (lead.group.parent) lead.group.parent.localToWorld(gazeAt);
      }
    },
    // Gesicht um dt weiterbewegen: Lippen gleiten zur Zielform, Lidschlag alle paar Sekunden.
    // true = es hat sich etwas geaendert (update() + neues Bild noetig)
    animate(dt) {
      faceT += dt;
      let changed = face.smile !== shown.smile || face.brow !== shown.brow;
      for (const n of HCI_VISEMES) {
        const d = (face.lips ? face.lips[MORPH[n]] || 0 : n === face.viseme ? face.visemeW : 0) - lips[n];
        if (Math.abs(d) < 1e-3) continue;
        lips[n] += face.lips ? d : d * Math.min(1, dt * 20);
        changed = true;
      }
      let blink = 0;
      if (faceT >= blinkAt) {
        const x = (faceT - blinkAt) / BLINK_S;
        if (x >= 1) blinkAt = faceT + 2.6 + 2.9 * (((++blinkN) * 0.618) % 1);   // unregelmaessig, aber wiederholbar
        else blink = x < 0.35 ? x / 0.35 : (1 - x) / 0.65;
      }
      if (blink !== face.blink) {
        face.blink = blink;
        changed = true;
      }
      if (outfit && outfit.tick(dt)) changed = true;           // Zopf schwingt nach
      return changed;
    },
    // Koerperteil rot faerben ('RightHand', 'LeftArm' …, null = keins); Netze je Teil beim ersten Mal gebaut
    tint(part) {
      if (part && !tints[part]) {
        const re = new RegExp(`^${part[0]}(${part.endsWith('Hand') ? 'Hand|Finger' : 'UpperArm|Forearm'})`);
        tints[part] = buildTint(skins, name => re.test(boneKey(name)));
      }
      for (const k in tints) for (const m of tints[k]) m.visible = k === part;
    },
    // Aufsatz anziehen: passt er nicht zur Datei, wirft apply(), bevor sich etwas Sichtbares aendert
    dress(l) {
      skins = l.apply(gltf.scene);
      outfit = l;
      api.outfit = l;
      for (const k in tints) {
        for (const m of tints[k]) {
          m.removeFromParent();
          m.geometry.dispose();
          m.material.dispose();
        }
        delete tints[k];
      }
    },
    outfit: null,
    // Ich-Sicht (Kamera "Her view"): Kopf samt Haar und Augen auf ~0 schrumpfen, damit er nicht vor der
    // Kamera haengt; Rumpf, Arme und Haende bleiben im Bild. Wirkt beim naechsten render(), aus = sofort heil
    firstPerson(on) {
      B.Head.scale.setScalar(on ? 1e-3 : 1);
      if (!on) B.Head.updateMatrixWorld(true);
    },
    // Groesster Abstand Figur-Gelenk <-> Fuehr-Gelenk (m), fuer den Test
    followError() {
      lead.group.updateMatrixWorld(true);
      let max = 0;
      for (const { g, d } of chain) if (d) max = Math.max(max, wp(g).distanceTo(wp(d)));
      return max;
    },
    // nur aushaengen: Netz und Texturen bleiben fuer das naechste Einschalten
    dispose() { if (lead.group.parent) lead.group.parent.remove(lead.group); },
  };
  lead.reset();
  api.update();
  return api;
}

let figure = null, loading = null;
export function getHciFigure() { return figure; }
// Laedt die Figur einmal; scheitert das Laden (Datei fehlt), bleibt das Mannequin aus hci_human.js.
// Mit renderer kommt der Aufsatz dazu; ohne ihn oder wenn er fehlt, steht die Figur in ihrer eigenen Kleidung da
export function loadHciFigure(url = HCI_FIGURE_URL, renderer = null) {
  if (!loading) {
    const loader = new GLTFLoader();
    const dress = renderer ? createLook(renderer, { base: HCI_LOOK_BASE, gltf: loader }) : Promise.resolve(null);
    dress.catch(() => { /* unten gemeldet */ });
    loading = loader.loadAsync(url).then(async (gltf) => {
      const fig = build(gltf);
      try {
        const look = await dress;
        if (look) {
          fig.dress(look);
          const inHeadset = () => look.show(
            !renderer.xr.isPresenting
          );   // Bildrate in der Brille nicht gemessen -> dort die einfache Kleidung
          renderer.xr.addEventListener('sessionstart', inHeadset);
          renderer.xr.addEventListener('sessionend', inHeadset);
          inHeadset();
        }
      } catch (e) { console.warn('[HCI] finer clothes of the figure not loaded', e); }
      figure = fig;
      return figure;
    });
    loading.catch(() => { loading = null; });
  }
  return loading;
}
