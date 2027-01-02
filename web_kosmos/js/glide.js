// Schwenk einer Station in einen ihrer Blicke („Zur Erde“, „Am Himmel“, Nahblick) und zurück.
// Der Ort läuft um die Mitte der Station, der Blick dreht als Ganzes: gleichmäßig auch dann, wenn Start und Ziel fast entgegengesetzt
// schauen oder der Blickpunkt dicht an der Kamera vorbeiginge (bis 02.01.2027 drehte sie dort mit bis zu 330 °/s). Weite Schwenks dauern länger.
import * as THREE from 'three';
import { smoother } from './flightmath.js';

const M = new THREE.Matrix4(), qa = new THREE.Quaternion(), v = new THREE.Vector3();
const facing = (q, pos, target, up) => q.setFromRotationMatrix(M.lookAt(pos, target, up));
const KEEP = 0.35;   // s: Nachlauf des Schwungs, wenn eine laufende Fahrt abgelöst wird
// Schwung einer Fahrt aus zwei Bildern { pos, target } im Abstand dt: Drehung w (rad/s), Zoom z (ln Abstand je s), Schwenk t (Abstände je s).
// Alles im Verhältnis zum Abstand – in Kilometern würde der Schwung aus 20.000 km Entfernung die Kamera vor einem 20-km-Mond wegschleudern
export function momentum(a, b, dt) {
  const r0 = a.pos.clone().sub(a.target), r1 = b.pos.clone().sub(b.target), d = r1.length(), w = new THREE.Vector3().crossVectors(r0, r1), l = w.length();
  w.multiplyScalar(l > 1e-9 * d * d ? r0.angleTo(r1) / l / dt : 0);
  return { w, z: Math.log(d / r0.length()) / dt, t: b.target.clone().sub(a.target).divideScalar(dt * d) };
}
// p = { pos, target } nach t von T Sekunden der neuen Fahrt um den ausklingenden Schwung m ergänzen (am Ziel nichts mehr)
export function carry(p, m, t, T) {
  const s = KEEP * (1 - Math.exp(-t / KEEP)) * (1 - smoother(0, 0.7, t / T));
  if (!m || s < 1e-6) return;
  const r = p.pos.clone().sub(p.target), d = r.length(), a = m.w.length() * s;
  if (a > 1e-9) r.applyAxisAngle(vb.copy(m.w).normalize(), a);
  p.target.addScaledVector(m.t, s * d);
  p.pos.copy(p.target).addScaledVector(r, Math.exp(m.z * s));
}
const PACE = 1.4;   // Dauer je rad: höchste Drehung 1,5 / PACE ≈ 61 °/s
const Y = new THREE.Vector3(0, 1, 0);
const ease = (x) => x * x * (3 - 2 * x);
const arc = new THREE.Quaternion(), part = new THREE.Quaternion(), va = new THREE.Vector3(), vb = new THREE.Vector3();
// Weg um die Mitte: Richtung auf dem Großkreis, Abstand logarithmisch → nie durch den Körper
function around(out, a, b, k) {
  const ra = a.length(), rb = b.length();
  va.copy(a).normalize(); vb.copy(b).normalize();
  arc.setFromUnitVectors(va, vb);
  out.copy(va).applyQuaternion(part.identity().slerp(arc, k)).multiplyScalar(Math.exp(Math.log(ra) + (Math.log(rb) - Math.log(ra)) * k));
}

// view = { mode, t, from } der Station, gl = { pos, target, up } Zielansicht (darf wandern), T = Mindestdauer (s); liefert 'free' im ersten Bild
export function glide(c, view, gl, dt, { still, T = 2.4 }) {
  const o = c.object;
  let free;
  facing(qa, gl.pos, gl.target, gl.up);
  if (!view.from) {
    const q = facing(new THREE.Quaternion(), o.position, c.target, o.up);
    view.from = { pos: o.position.clone(), q, up: o.up.clone(), d: o.position.distanceTo(c.target), push: c.push };   // push = Tempo der abgelösten Fahrt (tour.js)
    c.push = null;
    view.T = still ? 0.5 : Math.max(T, PACE * Math.max(q.angleTo(qa), o.position.angleTo(gl.pos)));
    free = 'free';
  }
  view.t = Math.min(1, view.t + dt / view.T);
  const k = ease(view.t), f = view.from, d = gl.pos.distanceTo(gl.target);
  around(o.position, f.pos, gl.pos, k);
  o.quaternion.slerpQuaternions(f.q, qa, k);
  // Blickpunkt und Oben zum gedrehten Blick, damit die Steuerung nahtlos übernimmt
  c.target.copy(o.position).addScaledVector(v.set(0, 0, -1).applyQuaternion(o.quaternion), Math.exp(Math.log(f.d) + (Math.log(d) - Math.log(f.d)) * k));
  if (f.push && k < 1) {
    carry({ pos: o.position, target: c.target }, f.push, view.t * view.T, view.T);
    facing(o.quaternion, o.position, c.target, v.copy(Y).applyQuaternion(o.quaternion));
  }
  o.up.copy(k < 1 ? v.copy(Y).applyQuaternion(o.quaternion) : gl.up).normalize();
  return free;
}

// Oben der Kamera kehrt nach einem Blick zur Senkrechten zurück; während der Rundgang fliegt (c.led), führt er es selbst
export function upright(c, dt) {
  const up = c.object.up;
  if (!c.led && up.distanceToSquared(Y) > 1e-8) up.lerp(Y, Math.min(1, dt * 1.5)).normalize();
}
