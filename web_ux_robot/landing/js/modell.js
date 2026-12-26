// Lädt die kompakten Gerätedateien (json + bin) und baut daraus ein three.js-Objekt mit benannten Teilen
import * as THREE from 'three';
import { machStoff, bauTiefe } from './stoffe.js';
import { nochmal } from './hilfe.js';
import { laptopTasten, laptopSchrift } from './tastatur.js';
/** Bildschirm im Laptop-Deckel (Teil „glas“): Größe und Lage; das Gehäuse ist 312 × 221 mm groß und zu 12 mm flach */
export const LAPTOP = { mass: [0.3, 0.1978], ort: [0, -0.0021, 0.107] };
const speicher = new Map(), wartet = new Map(), arbeiter = [];
let nr = 0;
export const auftrag = (url) => nochmal(() => auftragEinmal(url));
function auftragEinmal(url) {
  if (arbeiter.length < 3) {
    const w = new Worker(new URL('./arbeiter.js', import.meta.url), { type: 'module' });
    w.onmessage = ({ data }) => {
      const [ja, nein] = wartet.get(data.id);
      wartet.delete(data.id);
      data.fehler ? nein(new Error(data.fehler)) : ja(data.K);
    };
    /* Skript des Arbeiters nicht geladen oder abgestürzt: seine Aufträge melden sich sonst nie */
    w.onerror = () => {
      const i = arbeiter.indexOf(w);
      if (i >= 0) arbeiter.splice(i, 1);
      for (const [id, x] of wartet) if (x[2] === w) {
        wartet.delete(id);
        x[1](new Error('Arbeiter ausgefallen'));
      }
      w.terminate();
    };
    arbeiter.push(w);
  }
  const w = arbeiter[nr % arbeiter.length], id = ++nr;
  return new Promise((ja, nein) => {
    wartet.set(id, [ja, nein, w]);
    w.postMessage({ id, url });
  });
}
/** Datei <pfad>.bin entpacken (im Hintergrund), Geometrien je Teil bauen; gleiche Datei nur einmal */
export function roh(pfad) {
  if (!speicher.has(pfad)) speicher.set(pfad, auftrag(new URL(pfad + '.bin', document.baseURI).href).then((K) => {
    for (const t of K.teile) {
      t.geo = t.name === 'tasten' && /laptop/.test(pfad) ? laptopTasten() : geometrie(t);
      delete t.feld;
    }
    return K;
  }));
  return speicher.get(pfad);
}
function geometrie({ feld: f }) {
  const g = new THREE.BufferGeometry(), A = (a, n, norm) => new THREE.BufferAttribute(a, n, norm);
  g.setAttribute('position', A(f.p, 3));
  g.setAttribute('normal', A(f.no, 3, true));
  g.setAttribute('ao', A(f.ao, 1, true));
  g.setIndex(A(f.I, 1));
  if (f.s) {
    g.setAttribute('skinIndex', A(f.s, 4));
    g.setAttribute('skinWeight', A(f.w, 4, true));
  }
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}
/** opt.stoffe = {teil: {…}} überschreibt Werkstoffe je Teil · opt.bau = gemeinsame Aufbau-Uniforms */
export async function ladeModell(pfad, opt = {}) {
  const K = await roh(pfad), J = K.teile, g = new THREE.Group(), stoffe = new Map();
  g.teile = {};
  g.kopf = K;
  for (const t of J) {
    const x = {
      ...(t.name === 'glas' && /(laptop|monitor|panel)$/.test(pfad) ? { matt: 1 } : {}),
      ...(t.name === 'fuss' && /(monitor|panel)(_k)?$/.test(pfad)
        ? { c: [0.24, 0.245, 0.25], r: 0.44 }
        : {}), /* Standfuß dunkler: spiegelt sonst heller als der Bildschirm */
      ...opt.stoffe?.[t.name]
    },
      k = (x.stoff || t.stoff) + JSON.stringify(x);
    if (!stoffe.has(k)) stoffe.set(k, machStoff(x.stoff || t.stoff, { ...x, bau: opt.bau }));
    const m = new THREE.Mesh(t.geo, stoffe.get(k));
    m.name = t.name;
    m.castShadow = !m.material.transparent;
    m.receiveShadow = true;
    if (opt.bau) m.customDepthMaterial = bauTiefe(opt.bau);
    if (t.ort) m.position.set(...t.ort);
    m.userData.ort = m.position.clone();
    g.add(m);
    g.teile[t.name] = m;
  }
  if (/laptop$/.test(pfad)) g.teile.tasten.add(laptopSchrift(opt.bau)); /* die kleine Fassung auf dem Ring bleibt ohne: dort unlesbar */
  return g;
}
