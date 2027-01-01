// UX | Nexus Launcher: Ring um den Arm mit einem Feld je Komponente. Der Besucher wählt aus und startet, der Bildschirm dahinter zeigt die App im selben Stand
import * as THREE from 'three';
import { farbe, uni } from '../buehne.js';
import { Schirm } from '../schirm.js';
import { bauU, rund } from '../teile.js';
import { klemm, misch, nach, rad, stufe, T } from '../hilfe.js';
import { Ablauf } from '../ablauf.js';
import { V } from './helfer.js';
import { netz } from './sicher.js';
import { GANZ, KOMPONENTEN, LauncherBild } from './nexus_bild.js';

const N = KOMPONENTEN.length, FELD = Math.PI * 2 / N, RI = 0.470, RA = 0.562, RAND = 0.012, BREIT = 0.78, STAND = new V(0.60, 0.62, 0.36), BLICKT = 122 * rad;
/** Teile des Kapitels über seine Zeit: wählen, prüfen, starten, läuft · ein Start von Hand dauert DAUER s */
const PRUEFT = 0.28, STARTET = 0.40, LAEUFT = 0.82, DAUER = 12;
const weiss = new THREE.Color('#fff');
/** Hier wartet der Arm, bis alles läuft: hoch über den Feldern verdeckt er weder Symbole noch Namen */
const HOCH = new V(0.27, 0, 0.42);
/** Blickrichtung der Kamera im Grundriss: Symbole hinten stehen im Bild über ihrem Feld, dort gehört der Name darüber, sonst außen neben den Ring */
const VORN = new V(0.658, -0.753, 0), RECHTS = new V(0.753, 0.658, 0);
const platz = (mi) => {
  const o = new V(Math.cos(mi), Math.sin(mi), 0), vor = o.dot(VORN), rechts = o.dot(RECHTS);
  return vor < -0.22 ? { seite: 'o', ort: o.multiplyScalar(0.516).setZ(0.125) }
    : { seite: rechts > 0.35 ? 'r' : rechts < -0.35 ? 'l' : 'u', ort: o.multiplyScalar(RA + 0.05).setZ(0.012) };
};
const segment = (a, b) => {
  const s = new THREE.Shape();
  s.absarc(0, 0, RA, a, b, false);
  s.absarc(0, 0, RI, b, a, true);
  return new THREE.ExtrudeGeometry(s, { depth: 0.010, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 3, curveSegments: 20 });
};
/** Zeichen der Taste als Textur */
const zeichen = (svg) => {
  const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }), t = document.querySelector(svg.querySelector('use').getAttribute('href'));
  c.width = c.height = 192;
  x.scale(8, 8);
  Object.assign(x, { strokeStyle: '#fff', lineWidth: 1.6, lineCap: 'round', lineJoin: 'round' });
  for (const p of t.querySelectorAll('path')) x.stroke(new Path2D(p.getAttribute('d')));
  const b = new THREE.CanvasTexture(c);
  b.anisotropy = 8;
  return b;
};
/** Flacher Bildschirm auf Standfuß, Vorderseite nach −y */
async function monitor(A, k) {
  const h = BREIT * GANZ[1] / GANZ[0], g = new THREE.Group(), u = bauU(-1, 1, farbe('akzent')), L = await LauncherBild.lade(A),
    s = await Schirm.lade(A, { mass: [BREIT, h], px: GANZ, bilder: {} }),
    rahmen = netz(rund(BREIT + RAND, 0.0066, h + RAND, 0.0032), 'alu_dunkel', u), fuss = netz(rund(0.40, 0.22, 0.008, 0.004), 'alu', u), hals = netz(rund(0.07, 0.014, 0.16, 0.004), 'alu', u);
  u.uBau.value = 1.2;
  s.bilder = L.bilder;
  rahmen.position.z = -(h + RAND) / 2;
  s.m.position.y = -0.0037;
  g.add(rahmen, s.m);
  g.position.copy(STAND);
  fuss.position.set(STAND.x, STAND.y, 0);
  hals.position.set(STAND.x + Math.cos(BLICKT) * 0.008, STAND.y + 0.008, 0.004);
  g.rotation.z = fuss.rotation.z = hals.rotation.z = BLICKT - Math.PI / 2;
  const alle = new THREE.Group();
  alle.add(g, fuss, hals);
  A.B.S.add(alle);
  return { alle, s, L, ...s.lupe(k, [BREIT + RAND, h + RAND]) };
}

export const nexus = {
  ohneKlein: true,
  quer: 1.5,
  schmal: 1.3,
  ring: -0.6,
  dauer: 26,
  kamera: [
    { c: [1.36, -1.62, 1.00], t: [0.22, 0.10, 0.26], f: 39, b: 0.002, hub: 0.03 },
    { c: [1.42, -1.56, 0.97], t: [0.22, 0.10, 0.26], f: 38.5, b: 0.002 }
  ],
  async bau(A, k) {
    const x = await monitor(A, k), B = new Ablauf(A, { orte: [[0.27, -0.15, 0.2], [0.13, -0.28, 0.9]], tempo: 0.3 }), G = new THREE.Group(), v = new V(),
      schrift = farbe('text'), tasten = [...k.el.querySelectorAll('[data-tu="teil"]')], los = k.el.querySelector('[data-tu="start"]'), lage = k.el.querySelector('.nx-lage'), fort = k.el.querySelector('.fort'),
      an = tasten.map((b) => b.getAttribute('aria-checked') === 'true');
    A.B.S.add(G);
    const S = tasten.map((b, i) => {
      const a = -52 * rad + (i - 0.5) * FELD + 0.022, mi = a + FELD / 2 - 0.022,
        m = new THREE.MeshStandardMaterial({ color: '#12211f', roughness: 0.42, metalness: 0.2, emissive: new THREE.Color('#2ee6c8'), emissiveIntensity: 0 }), s = new THREE.Mesh(segment(a, a + FELD - 0.044), m),
        q = new THREE.Mesh(new THREE.PlaneGeometry(0.072, 0.072).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ map: zeichen(b.querySelector('svg')), transparent: true, depthWrite: false }));
      s.castShadow = s.receiveShadow = true;
      s.userData.ohneBau = q.userData.ohneBau = true;
      s.position.z = 0.002;
      q.position.set(Math.cos(mi) * 0.522, Math.sin(mi) * 0.522, 0.070);
      G.add(s, q);
      return { s, m, q, an: 0, lauf: 0, ...platz(mi) };
    });
    let F, akt = -1, stand = 0, hand = null;   // F: gewählte Teile in Startreihenfolge · hand: Besucher hat gewählt oder gestartet, bis er weiterscrollt { u, t }
    const zeig = () => {
      F = KOMPONENTEN.map((c, i) => [c[4], i]).filter(([, i]) => an[i]).sort((a, b) => a[0] - b[0]).map(([, i]) => i);
      tasten.forEach((b, i) => b.setAttribute('aria-checked', an[i]));
      los.disabled = !F.length;
    };
    zeig();
    const name = A.schilder.neu({ kap: k, text: ['', ''], still: true, art: 'stark', seite: 'r', ort: () => v.copy(S[Math.max(0, akt)].ort), da: () => (akt >= 0 ? 1 : 0) });
    const warte = () => { if (!A.F.teil && !A.F.plan) A.F.fahre([...B.hinauf(0.3), { p: HOCH, w: 0, tempo: 0.3 }]); };
    return {
      fuehrt: true,
      teile: { blau: [0.27, -0.15, 0.2], rot: [0.14, 0.20, 0.5], gruen: [0.30, 0.05, 0] },
      klick: x.klick,
      ueber: x.ueber,
      haelt: () => !!A.regie.nah || (!!hand && !A.selbst(20)),
      tu: {
        teil: (b) => { const i = +b.dataset.n; an[i] = !an[i]; hand = { u: stand, t: 0 }; zeig(); },
        start: () => { hand = { u: stand, t: PRUEFT, faehrt: true }; warte(); }
      },
      an: () => { B.an(); warte(); },
      aus: () => {
        hand = null;
        for (const t of Object.values(x.L.bilder)) t.dispose();   // Grafikspeicher frei, three.js lädt bei Bedarf neu
      },
      bild({ u, e, dt, aktiv }) {
        const d = dt || 0.016, auf = stufe(e, 0.25, 0.8);
        stand = u;
        if (hand && Math.abs(u - hand.u) > 0.1) hand = null;
        if (hand?.faehrt) hand.t = Math.min(1, hand.t + d * (1 - PRUEFT) / DAUER);
        const t = F.length ? hand?.t ?? u : 0, n = Math.floor(klemm((t - STARTET) / (LAEUFT - STARTET)) * F.length), fertig = t >= LAEUFT;
        akt = t < STARTET || fertig ? -1 : F[n];
        if (akt >= 0) {
          const text = `${n + 1}  ${tasten[akt].querySelector('b').textContent}`;
          if (name.t.textContent !== text) name.t.textContent = text;
          name.seite = S[akt].seite;
        }
        const wort = akt >= 0 ? T(`${n} von ${F.length} gestartet`, `${n} of ${F.length} started`) : fertig ? T(`${F.length} von ${F.length} laufen`, `${F.length} of ${F.length} running`)
          : t > PRUEFT ? T('Prüfung: alles in Ordnung', 'Check: everything is fine') : T(`${F.length} von ${N} gewählt`, `${F.length} of ${N} selected`);
        if (lage.textContent !== wort) {
          lage.textContent = wort;
          fort.style.setProperty('--n', fertig ? F.length : akt >= 0 ? n : F.length);
          fort.style.setProperty('--m', fertig || akt >= 0 ? F.length : N);
        }
        S.forEach((s, i) => {
          const r = F.indexOf(i), lief = r >= 0 && t >= STARTET && (fertig || r < n), welle = t > PRUEFT && t < STARTET ? Math.max(0, 1 - Math.abs((t - PRUEFT) / (STARTET - PRUEFT) * N - i) / 2) : 0;
          s.an = nach(s.an, an[i] ? 1 : 0, 7, d);
          s.lauf = nach(s.lauf, lief ? 1 : i === akt ? 0.8 : 0, 8, d);
          s.m.emissiveIntensity = auf * (0.03 + s.an * (0.20 + welle * 0.4) + s.lauf * 0.62);
          s.s.scale.z = misch(0.35, 1, s.an) + s.lauf * 1.1;
          /* aus = in der Schriftfarbe: Weiß auf hellem Tisch war kaum zu sehen */
          s.q.material.opacity = auf * misch(misch(0.45, 0.72, uni.uHell.value), 1, s.an);
          s.q.material.color.copy(schrift).lerp(weiss, s.an);
          s.q.position.z = 0.070 + s.lauf * 0.012;
          s.q.rotation.z = Math.atan2(A.B.K.position.y - s.q.position.y, A.B.K.position.x - s.q.position.x) + Math.PI / 2;
        });
        G.visible = x.alle.visible = auf > 0.01;
        if (G.visible) x.s.setze(t < PRUEFT ? x.L.wahl(an, F) : x.L.lauf(an, F, t < STARTET ? null : fertig ? F.length : n));
        x.s.bild(d, auf);
        if (aktiv && fertig && an[0]) B.schritt(d, null);   // ohne die Komponente „Roboter“ steht der Arm
      }
    };
  }
};
