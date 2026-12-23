// Unverändert aus UX Robot übernommen (Stand 584f8182), nur Importpfade angepasst
// ── Menschfigur des HCI-Modus (twin/hci_mode.js) ─────────────────────────
// Skelett aus 50 Knochen (THREE.Skeleton) mit allen Posen: Stehen, Gang,
// Zwei-Knochen-Arm-IK, Kopf-Blick, Finger. Zwei Verwendungen:
//   - skin: true  = neutrales Mannequin mit Blick-Visier (starre Glieder, dunkle
//     Gelenkkugeln), komplett im Code gebaut - Rueckfall, wenn die Figur-Datei fehlt
//   - skin: false = nur das Skelett als Fuehrung fuer die realistische Figur
//     (twin/hci_figure.js), Gelenkpunkte kommen dann ueber `joints` aus der Figur
// Nur Anzeige. Figur-Rahmen: z oben, Blick -y, rechte Seite -x, Ursprung
// zwischen den Fuessen. Ruhepose = alle Knochen ohne Drehung, Arme haengen.
//
// Posen je Bild: reset() -> idle() -> stride() (Oberkoerper im Gang) -> lean() -> legs() (Fuesse fest auf
// ihre Plaetze, hci_walk.js) -> look() -> arm() (Zwei-Knochen-IK) -> hand() -> curl(). Ziele in Koordinaten des
// Eltern-Objekts der Figur (Overlay-Wurzel des Twins).
import * as THREE from 'three';

const BODY = 0xd9dee5, JOINT = 0x3b4656, VISOR = 0x1e293b;
const REF_H = 1.74;          // m, Koerpergroesse der Masse unten
const FOOT_LIFT = 0.065;     // m, Knoechel ueber dem Boden in der Schrittmitte
const STRIDE_M = 0.19;       // m, Fuss vor dem Koerper bei vollem Armschwung
const KNEE_SOFT = 0.025;     // Gehen: Bein bleibt um diesen Anteil kuerzer als gestreckt (Knie nie durchgedrueckt)
// rad, Oberarm seitlich ab: Haende haengen neben der Huefte; 0.075 = Finger in der Jeans der Figur
// (gemessen 2026-12-21: Gehen Standphase 7 mm drin, mit 0.12 Stehen 22 mm, Gehen 39 mm Luft)
const ARM_OUT = 0.12;
const FINGERS = ['Index', 'Middle', 'Ring', 'Pinky', 'Thumb'];
// Fingerglieder [m]: Grund-, Mittel-, Endglied
const FINGER_LEN = {
  Index: [0.04, 0.025, 0.02],
  Middle: [0.044, 0.028, 0.022],
  Ring: [0.04, 0.026, 0.02],
  Pinky: [0.032, 0.02, 0.018],
  Thumb: [0.035, 0.03, 0.024]
};
const FINGER_Y = { Index: -0.03, Middle: -0.01, Ring: 0.01, Pinky: 0.03 };
const THUMB_DIR = new THREE.Vector3(0, -0.5, -0.86).normalize();
const LOOK_CHAIN = [['Spine2', 0.15, 0.3], ['Neck', 0.4, 0.55], ['Head', 1, 0.8]];   // Knochen, Anteil, max. rad
// Kopf gegenueber der Brust (Hals gesamt, rad): ein echter Hals beugt ~45 deg, sonst steckt das Kinn in der Brust
// (Bug 2026-12-21: Blick zur Uebergabe nickte ~80 deg). Den Rest des Blicks machen die Augen (hci_figure.js)
const HEAD_DOWN_MAX = 0.7, HEAD_UP_MAX = 0.8, HEAD_YAW_MAX = 1.3;
const FWD = new THREE.Vector3(0, -1, 0);
const UP = new THREE.Vector3(0, 0, 1);
const X_AXIS = new THREE.Vector3(1, 0, 0);
const Y_AXIS = new THREE.Vector3(0, 1, 0);

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3();
const _e = new THREE.Vector3(), _f = new THREE.Vector3(), _g = new THREE.Vector3(), _h = new THREE.Vector3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion();
const _id = new THREE.Quaternion();
const _m = new THREE.Matrix4();

// Ruhe-Positionen der Gelenke im Figur-Rahmen [m] bei 1,74 m; x > 0 = linke Seite
function skeletonSpec() {
  const s = [
    ['Hips', null, [0, 0, 0.95]], ['Spine1', 'Hips', [0, 0, 1.08]], ['Spine2', 'Spine1', [0, 0, 1.24]],
    ['Neck', 'Spine2', [0, 0, 1.47]], ['Head', 'Neck', [0, 0, 1.55]],
  ];
  for (const [side, k] of [['Left', 1], ['Right', -1]]) {
    s.push([`${side}Shoulder`, 'Spine2', [0.07 * k, 0, 1.42]], [`${side}Arm`, `${side}Shoulder`, [0.2 * k, 0, 1.42]],
      [`${side}ForeArm`, `${side}Arm`, [0.2 * k, 0, 1.14]], [`${side}Hand`, `${side}ForeArm`, [0.2 * k, 0, 0.88]],
      [`${side}UpLeg`, 'Hips', [0.095 * k, 0, 0.92]], [`${side}Leg`, `${side}UpLeg`, [0.095 * k, 0, 0.5]],
      [`${side}Foot`, `${side}Leg`, [0.095 * k, 0, 0.085]], [
      `${side}ToeBase`,
      `${side}Foot`,
      [0.095 * k, -0.14, 0.02]
    ]);
    for (const f of FINGERS) {
      const thumb = f === 'Thumb';
      const dir = thumb ? THUMB_DIR : new THREE.Vector3(0, 0, -1);
      const p = thumb ? new THREE.Vector3(0.2 * k, -0.034, 0.85) : new THREE.Vector3(0.2 * k, FINGER_Y[f], 0.79);
      let parent = `${side}Hand`;
      FINGER_LEN[f].forEach((len, i) => {
        s.push([`${side}Hand${f}${i + 1}`, parent, p.toArray()]);
        parent = `${side}Hand${f}${i + 1}`;
        p.addScaledVector(dir, len);
      });
      s.push([`${side}Hand${f}Tip`, parent, p.toArray()]);
    }
  }
  return s;
}

// joints: optionale Ruhe-Gelenkpunkte je Knochen (Figur-Rahmen, m) statt der Masse aus skeletonSpec()
export function createHciHuman({ height = REF_H, joints = null, skin = true } = {}) {
  const k = height / REF_H;
  const group = new THREE.Group();
  group.name = 'hci_human';
  const bones = {}, rest = {}, restLocal = {};
  const matBody = new THREE.MeshStandardMaterial({ color: BODY, roughness: 0.55, metalness: 0.02 });
  const matJoint = new THREE.MeshStandardMaterial({ color: JOINT, roughness: 0.5, metalness: 0.05 });
  const matVisor = new THREE.MeshStandardMaterial({ color: VISOR, roughness: 0.15, metalness: 0.1 });
  const sphere = new THREE.SphereGeometry(1, 24, 16);
  const owned = [sphere, matBody, matJoint, matVisor];

  for (const [name, parent, pos] of skeletonSpec()) {
    const bone = new THREE.Bone();
    bone.name = name;
    rest[name] = joints && joints[name] ? joints[name].clone() : new THREE.Vector3(...pos).multiplyScalar(k);
    restLocal[name] = parent ? rest[name].clone().sub(rest[parent]) : rest[name].clone();
    bone.position.copy(restLocal[name]);
    (parent ? bones[parent] : group).add(bone);
    bones[name] = bone;
  }
  const skeleton = new THREE.Skeleton(Object.values(bones));

  const add = (bone, mesh) => {
    mesh.castShadow = true;
    bones[bone].add(mesh);
    return mesh;
  };
  // Kugel bzw. Ellipsoid um Punkt p (Figur-Rahmen, unskaliert), Halbachsen r
  function ball(bone, p, r, mat) {
    const m = new THREE.Mesh(sphere, mat);
    const s = typeof r === 'number' ? [r, r, r] : r;
    m.scale.set(s[0] * k, s[1] * k, s[2] * k);
    m.position.set(p[0] * k, p[1] * k, p[2] * k).sub(rest[bone]);
    return add(bone, m);
  }
  // Glied von a nach b (Figur-Rahmen): Kegelstumpf, bei caps runde Enden (Finger)
  function limb(bone, a, b, ra, rb, mat, caps = false) {
    const pa = _a.set(...a).multiplyScalar(k), pb = _b.set(...b).multiplyScalar(k);
    const len = pa.distanceTo(pb);
    const geo = caps
      ? new THREE.CapsuleGeometry(ra * k, len, 4, 10)
      : new THREE.CylinderGeometry(rb * k, ra * k, len, 16);
    owned.push(geo);
    const m = new THREE.Mesh(geo, mat);
    m.position.copy(pa).add(pb).multiplyScalar(0.5).sub(rest[bone]);
    m.quaternion.setFromUnitVectors(Y_AXIS, _c.subVectors(pb, pa).normalize());
    return add(bone, m);
  }
  const P = (n) => rest[n].clone().divideScalar(k).toArray();

  if (skin) {
    // Rumpf + Kopf
    ball('Hips', [0, 0, 0.955], [0.15, 0.105, 0.11], matBody);
    ball('Spine1', [0, 0, 1.1], [0.115, 0.088, 0.12], matJoint);
    ball('Spine2', [0, 0, 1.325], [0.168, 0.104, 0.15], matBody);
    limb('Neck', [0, 0, 1.45], [0, 0, 1.56], 0.045, 0.04, matJoint);
    ball('Head', [0, -0.01, 1.64], [0.088, 0.1, 0.112], matBody);
    const visor = ball('Head', [0, -0.08, 1.655], [0.076, 0.042, 0.031], matVisor);
    visor.castShadow = false;

    for (const [side, sx] of [['Left', 1], ['Right', -1]]) {
      const n = (s) => `${side}${s}`;
      ball(n('Arm'), P(n('Arm')), 0.056, matJoint);
      limb(n('Arm'), P(n('Arm')), P(n('ForeArm')), 0.047, 0.04, matBody);
      ball(n('ForeArm'), P(n('ForeArm')), 0.041, matJoint);
      limb(n('ForeArm'), P(n('ForeArm')), P(n('Hand')), 0.039, 0.03, matBody);
      ball(n('Hand'), P(n('Hand')), 0.029, matJoint);
      ball(n('Hand'), [0.2 * sx, 0, 0.83], [0.016, 0.043, 0.05], matBody);
      for (const f of FINGERS) {
        for (let i = 1; i <= 3; i++) {
          const from = n(`Hand${f}${i}`), to = i < 3 ? n(`Hand${f}${i + 1}`) : n(`Hand${f}Tip`);
          const a = P(from), b = P(to);
          // Kapsel: Laenge = gerader Teil, Enden ragen um den Radius hinaus -> etwas kuerzen
          const r = (f === 'Thumb' ? 0.0098 : 0.0086) - 0.0006 * i;
          const dir = new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
          const cut = Math.min(0.4, r / dir.length());
          const a2 = new THREE.Vector3(...a).addScaledVector(dir, cut).toArray();
          const b2 = new THREE.Vector3(...b).addScaledVector(dir, -cut).toArray();
          limb(from, a2, b2, r, r, matBody, true);
        }
      }
      ball(n('UpLeg'), P(n('UpLeg')), 0.068, matJoint);
      limb(n('UpLeg'), P(n('UpLeg')), P(n('Leg')), 0.072, 0.055, matBody);
      ball(n('Leg'), P(n('Leg')), 0.054, matJoint);
      limb(n('Leg'), P(n('Leg')), P(n('Foot')), 0.05, 0.038, matBody);
      ball(n('Foot'), P(n('Foot')), 0.04, matJoint);
      limb(n('Foot'), [0.095 * sx, 0.035, 0.042], [0.095 * sx, -0.15, 0.042], 0.042, 0.042, matBody, true);
    }
  }

  const legLen = Object.fromEntries(
    ['Left', 'Right'].map(n => [n, [restLocal[`${n}Leg`].length(), restLocal[`${n}Foot`].length()]])
  );
  // Standplatz der Fuesse im Figur-Rahmen [m], unskaliert
  const footOff = Object.fromEntries(['Left', 'Right'].map(n => [n, [rest[`${n}Foot`].x, rest[`${n}Foot`].y]]));

  function wpos(name, out) { return bones[name].getWorldPosition(out); }
  // Position eines Knochens im Rahmen des Eltern-Objekts der Figur
  function pos(name, out) {
    wpos(name, out);
    return group.parent ? group.parent.worldToLocal(out) : out;
  }
  function rotateWorld(bone, q) {
    bone.getWorldQuaternion(_q2);
    _q2.premultiply(q);
    bone.parent.getWorldQuaternion(_q3).invert();
    bone.quaternion.copy(_q3.multiply(_q2));
  }
  function setWorldQuat(bone, qw) {
    bone.parent.getWorldQuaternion(_q3).invert();
    bone.quaternion.copy(_q3.multiply(qw));
  }
  // Kopf in die Grenzen HEAD_* gegenueber Spine2 zurueckdrehen (Ruhelage aller Knochen = Einheits-Drehung)
  function clampHead() {
    bones.Spine2.getWorldQuaternion(_q);
    bones.Head.getWorldQuaternion(_q2);
    const rel = _q.clone().invert().multiply(_q2);
    _a.copy(FWD).applyQuaternion(rel);                                  // Blick im Brust-Rahmen
    const pitch = Math.asin(Math.max(-1, Math.min(1, _a.z)));           // + = nach oben
    const yaw = Math.atan2(_a.x, -_a.y);
    const p = Math.max(-HEAD_DOWN_MAX, Math.min(HEAD_UP_MAX, pitch));
    const y = Math.max(-HEAD_YAW_MAX, Math.min(HEAD_YAW_MAX, yaw));
    if (p === pitch && y === yaw) return;
    _b.set(Math.sin(y) * Math.cos(p), -Math.cos(y) * Math.cos(p), Math.sin(p));
    _a.applyQuaternion(_q);
    _b.applyQuaternion(_q);                     // beide in Welt
    rotateWorld(bones.Head, _q3.setFromUnitVectors(_a, _b).clone());
  }
  // Zwei-Knochen-Kette A -> B -> C: Ende C nach goal, Gelenk B Richtung bend (Welt)
  function bendTo(A, B, C, goal, bend) {
    A.getWorldPosition(_a);
    B.getWorldPosition(_b);
    C.getWorldPosition(_c);
    const l1 = _a.distanceTo(_b), l2 = _b.distanceTo(_c);
    _d.subVectors(goal, _a);
    const dist = Math.min(Math.max(_d.length(), 0.05), l1 + l2 - 1e-3);
    _d.normalize();
    const cosA = (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist);
    const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
    _e.copy(bend).addScaledVector(_d, -bend.dot(_d));
    if (_e.lengthSq() < 1e-8) _e.set(0, 0, -1).addScaledVector(_d, _d.z);
    _e.normalize();
    _f.copy(_a).addScaledVector(_d, l1 * cosA).addScaledVector(_e, l1 * sinA);   // Ellbogen bzw. Knie
    _h.copy(_a).addScaledVector(_d, dist);                                       // Handgelenk bzw. Knoechel
    rotateWorld(A, _q.setFromUnitVectors(_b.sub(_a).normalize(), _f.sub(_a).normalize()));
    B.getWorldPosition(_b);
    C.getWorldPosition(_c);
    rotateWorld(B, _q.setFromUnitVectors(_c.sub(_b).normalize(), _h.sub(_b).normalize()));
  }
  const toWorld = (p, out) => (group.parent ? group.parent.localToWorld(out.copy(p)) : out.copy(p));
  const dirToWorld = (d, out) => (group.parent
    ? out.copy(d).transformDirection(group.parent.matrixWorld)
    : out.copy(d).normalize());

  const api = {
    group,
    bones,
    skeleton,
    height,
    kind: 'mannequin',
    update() { },   // Mannequin: Glieder haengen direkt an den Knochen
    pos,
    place(x, y, z, yaw) {
      group.position.set(x, y, z);
      group.rotation.set(0, 0, yaw);
      group.updateMatrixWorld(true);
    },
    // Blickrichtung der Figur (waagrecht) im Eltern-Rahmen
    forward(out) { return out.set(Math.sin(group.rotation.z), -Math.cos(group.rotation.z), 0); },
    reset() {
      for (const name in bones) {
        bones[name].quaternion.identity();
        bones[name].position.copy(restLocal[name]);
      }
    },
    footOff,
    // Stehen: Arme leicht ab, Unterarme locker vor, Atmen und langsames Verlagern des Gewichts
    idle(time = 0, w = 1) {
      for (const [side, sx] of [['Left', 1], ['Right', -1]]) {
        bones[`${side}Arm`].rotation.set(0.018 * Math.sin(time * 0.8 + sx) * w, -ARM_OUT * sx * w, 0);
        bones[`${side}ForeArm`].rotation.x = -0.2 * w;
        api.curl(side, 0.28 * w);
      }
      const sway = Math.sin(time * 0.62) * w;
      bones.Hips.position.x += 0.009 * sway;
      bones.Hips.position.y += 0.003 * Math.sin(time * 0.43) * w;
      bones.Spine1.rotation.y = -0.012 * sway;
      bones.Spine2.rotation.x = 0.012 * Math.sin(time * 1.7) * w;
    },
    // Oberkoerper im Gang aus der Lage der Fuesse (hci_walk.js): Arme gegenlaeufig, Becken und Brust drehen
    // gegeneinander, Gewicht ueber dem Standbein. g 0 = steht, 1 = geht; nach idle(), vor legs()
    stride(feet, g = 1) {
      if (g <= 0) return;
      const fx = Math.sin(group.rotation.z), fy = -Math.cos(group.rotation.z), k1 = group.scale.x * STRIDE_M * 2;
      const sw = Math.tanh(
        ((feet.Left.x - feet.Right.x) * fx + (feet.Left.y - feet.Right.y) * fy) / k1
      ) * g;   // + = linker Fuss vorn
      for (const [side, sx] of [['Left', 1], ['Right', -1]]) {
        bones[`${side}Arm`].rotation.x += 0.24 * sw * sx;
        bones[`${side}Arm`].rotation.y -= 0.025 * sx * g;   // Huefte schwingt mit: Haende etwas weiter weg
        bones[`${side}ForeArm`].rotation.x -= 0.1 * g - 0.12 * sw * sx;
        api.curl(side, 0.28 + 0.12 * g);
      }
      bones.Hips.rotation.z -= 0.09 * sw;
      bones.Spine2.rotation.z += 0.15 * sw;
      bones.Spine1.rotation.x += 0.04 * g;
      bones.Hips.position.x += 0.016 * (feet.Right.lift - feet.Left.lift) * g;
    },
    // Beine: beide Fuesse fest auf ihre Plaetze ({ Left, Right }, Rahmen des Eltern-Objekts), Becken nur so tief
    // wie noetig; g wie bei stride(), drop = zusaetzlich in die Knie [m]
    legs(feet, g = 0, drop = 0) {
      const k1 = group.scale.x, need = [];
      if (drop) bones.Hips.position.z -= drop;
      for (const side of ['Left', 'Right']) {
        const f = feet[side], hip = pos(`${side}UpLeg`, new THREE.Vector3());
        const L = (legLen[side][0] + legLen[side][1]) * k1 * (1 - KNEE_SOFT * g) - 1e-4;
        const ankle = group.position.z + (rest[`${side}Foot`].z + FOOT_LIFT * f.lift) * k1;
        const flat = Math.min(L * 0.9, Math.hypot(f.x - hip.x, f.y - hip.y));
        need.push(Math.max(0, hip.z - ankle - Math.sqrt(L * L - flat * flat)));
      }
      bones.Hips.position.z -= Math.hypot(
        need[0] ** 2,
        need[1] ** 2
      ) ** 0.5 / k1;   // weiches Maximum: kein Knick beim Fusswechsel
      for (const side of ['Left', 'Right']) {
        const f = feet[side], T = bones[`${side}UpLeg`], S = bones[`${side}Leg`], F = bones[`${side}Foot`];
        T.quaternion.identity();
        S.quaternion.identity();
        const yaw = group.rotation.z + Math.atan2(
          Math.sin(f.yaw - group.rotation.z),
          Math.cos(f.yaw - group.rotation.z)
        );
        const mid = group.rotation.z +
          (yaw - group.rotation.z) / 2;                 // Knie zeigt zwischen Becken und Fuss
        toWorld(_g.set(f.x, f.y, group.position.z + (rest[`${side}Foot`].z + FOOT_LIFT * f.lift) * k1), _g);
        bendTo(T, S, F, _g, dirToWorld(new THREE.Vector3(Math.sin(mid), -Math.cos(mid), 0), new THREE.Vector3()));
        const q = new THREE.Quaternion().setFromAxisAngle(UP, yaw).multiply(
          new THREE.Quaternion().setFromAxisAngle(X_AXIS, f.pitch)
        );
        if (group.parent) q.premultiply(group.parent.getWorldQuaternion(new THREE.Quaternion()));
        setWorldQuat(F, q);
      }
    },
    // Oberkoerper vorbeugen (rad), z. B. beim Greifen ueber den Tisch
    lean(angle) {
      bones.Hips.rotation.x += angle * 0.3;
      bones.Spine1.rotation.x += angle * 0.7;
    },
    // Kopf (und etwas Oberkoerper) zum Ziel drehen; body/bodyW = eigenes Ziel des Oberkoerpers
    // (hci_gaze.js: erst Augen, dann Kopf, dann Oberkoerper)
    look(target, headW = 1, body = target, bodyW = headW) {
      for (const [name, share, maxRad] of LOOK_CHAIN) {
        const w = name === 'Spine2' ? bodyW : headW;
        if (w <= 0) continue;
        toWorld(name === 'Spine2' ? body : target, _g);
        const bone = bones[name];
        bone.getWorldQuaternion(_q);
        _a.copy(FWD).applyQuaternion(_q);
        bone.getWorldPosition(_b);
        _b.subVectors(_g, _b).normalize();
        _q.setFromUnitVectors(_a, _b);
        const angle = 2 * Math.acos(Math.min(1, Math.abs(_q.w)));
        const f = Math.min(share * w, angle > 1e-4 ? maxRad / angle : 1);
        rotateWorld(bone, _id.identity().slerp(_q, f));
      }
      clampHead();
    },
    // Nicken um die Querachse des Kopfes (rad, + = nach unten)
    nod(angle) {
      bones.Head.rotateX(angle);
      clampHead();
    },
    // Kopf gegenueber der Brust (rad, + = oben/links), fuer den Test
    headAngles() {
      bones.Spine2.getWorldQuaternion(_q);
      _a.copy(FWD).applyQuaternion(_q.invert().multiply(bones.Head.getWorldQuaternion(_q2)));
      return { pitch: Math.asin(Math.max(-1, Math.min(1, _a.z))), yaw: Math.atan2(_a.x, -_a.y) };
    },
    // Zwei-Knochen-IK: Handgelenk zum Ziel, Ellbogen Richtung pole; w blendet von der aktuellen Pose
    arm(side, target, w = 1, pole = null) {
      if (w <= 0) return;
      const A = bones[`${side}Arm`], B = bones[`${side}ForeArm`], C = bones[`${side}Hand`];
      A.getWorldPosition(_a);
      B.getWorldPosition(_b);
      C.getWorldPosition(_c);
      toWorld(target, _g);
      _g.lerpVectors(_c, _g, Math.min(1, w));
      // Ellbogen beginnt, wo er gerade ist, und wandert mit w Richtung pole (sonst springt er beim ersten Bild)
      const bend = pole ? dirToWorld(pole, new THREE.Vector3()) : new THREE.Vector3(0, 0, -1);
      // Nie ganz durchstrecken: die letzten 10 % der Armlaenge laufen weich aus, sonst schnappt der Ellbogen am Ende
      const L = _a.distanceTo(_b) + _b.distanceTo(_c), far = _g.distanceTo(_a), knee = far / L - 0.9;
      if (knee > 0) _g.sub(_a).multiplyScalar(1 + w * (L * (0.9 + 0.08 * Math.tanh(knee / 0.08)) / far - 1)).add(_a);
      if (w < 1) {
        _d.subVectors(_g, _a).normalize();
        bend.addScaledVector(_d, -bend.dot(_d)).normalize();
        _e.subVectors(_c, _a).normalize();
        _f.subVectors(_b, _a);
        _f.addScaledVector(_e, -_f.dot(_e));
        _f.addScaledVector(_d, -_f.dot(_d));
        if (_f.lengthSq() > 1e-8) {                        // um die Armachse drehen statt mischen: kein Umklappen bei Gegenrichtung
          _f.normalize();
          const turn = Math.atan2(_h.crossVectors(_f, bend).dot(_d), _f.dot(bend));
          bend.copy(_f).applyAxisAngle(_d, turn * w);
        }
      }
      bendTo(A, B, C, _g, bend);
    },
    // Hand ausrichten: Finger zeigen nach fingerDir, Handflaeche nach palmDir; k blendet
    hand(side, fingerDir, palmDir, k1 = 1) {
      if (k1 <= 0) return;
      const H = bones[`${side}Hand`];
      dirToWorld(fingerDir, _a).negate();                      // lokale +z
      dirToWorld(palmDir, _b);
      if (side === 'Left') _b.negate();                        // lokale +x (rechte Hand: Handflaeche)
      _b.addScaledVector(_a, -_b.dot(_a));
      if (_b.lengthSq() < 1e-8) _b.set(1, 0, 0).addScaledVector(_a, -_a.x);
      _b.normalize();
      _c.crossVectors(_a, _b);
      _q.setFromRotationMatrix(_m.makeBasis(_b, _c, _a));
      H.getWorldQuaternion(_q2);
      setWorldQuat(H, _q2.slerp(_q, Math.min(1, k1)));
    },
    // Finger beugen: 0 = gestreckt, 1 = Faust; keepIndex laesst den Zeigefinger gestreckt
    curl(side, amt, keepIndex = false) {
      const sx = side === 'Left' ? 1 : -1;
      for (const f of FINGERS) {
        const a = keepIndex && f === 'Index' ? 0.04 : amt;
        for (let i = 1; i <= 3; i++) {
          const bone = bones[`${side}Hand${f}${i}`];
          if (f === 'Thumb') {
            if (i === 1) bone.rotation.set(0, 0, -0.55 * a * sx);
            else bone.rotation.set(0, 0.5 * a * sx, 0);
          } else {
            bone.rotation.set(0, (i === 1 ? 1.25 : 1.45) * a * sx, 0);
          }
        }
      }
    },
    // Punkt im Rahmen der Hand (x = Handflaechen-Seite, z = entgegen den Fingern) -> Eltern-Rahmen
    handPoint(side, palm, alongFingers, out) {
      const H = bones[`${side}Hand`];
      H.updateWorldMatrix(true, false);
      out.set(side === 'Left' ? -palm : palm, 0, -alongFingers).applyMatrix4(H.matrixWorld);
      return group.parent ? group.parent.worldToLocal(out) : out;
    },
    dispose() {
      if (group.parent) group.parent.remove(group);
      for (const o of owned) o.dispose();
    },
  };
  return api;
}
