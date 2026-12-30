// „Warum?“ (User 2026-12-29, Spalten:C + Raum:B): Ohne | Mit UX Robot. Links bringt der Besucher den Greifer Gelenk für Gelenk zum blauen Würfel, rechts mit
// Richtungstasten im Raum (X, Y, Z) oder mit einem Satz. Bis er etwas anfasst, fährt der Arm seine Runde aus grund.js. Regler und Tasten stehen im HTML (tools/landing/kapitel.py, probier)
import * as THREE from 'three';
import { Ablauf } from '../ablauf.js';
import { fk, ikLage } from '../arm.js';
import { farbe } from '../buehne.js';
import { Faden } from '../faden.js';
import { klemm, nach, rad, T, beiSprache, istEn } from '../hilfe.js';
import { ton } from '../ton.js';
import { gelenke } from './grund.js';
import { LABOR, V } from './helfer.js';
import { warte, welten } from './szenen.js';

/** Platz des Würfels · so schnell folgt ein Gelenk seinem Regler (rad/s) · so nah gilt als geschafft (m) · nach so langer Ruhe fährt der Arm wieder allein (s) */
const WO = [0.22, -0.22, 0.2], SCHNELL = 1.9, DA = 0.02, RUHE = 16;
/** Tempo der Richtungstasten (m/s) */
const TEMPO = 0.13;
const TOUR = 0, HAND = 1, SATZ = 2, RAUM = 3;
const grad = (r) => (Math.round(r / rad) || 0).toString().replace('-', '−') + '°';

export const warum = {
  ...gelenke,
  raum: LABOR,
  ohnePerson: true,
  achsen: [{ 1: ['vor', 'forward'], [-1]: ['zurück', 'back'] }, { 1: ['seitlich', 'sideways'], [-1]: ['seitlich', 'sideways'] }, { 1: ['hoch', 'up'], [-1]: ['runter', 'down'] }],
  kamera: gelenke.kamera.map((c) => ({ ...c, v: [0, -0.045], f: c.f * 1.17 })), // etwas höher: Der Würfel liegt vorn auf dem Tisch
  async bau(A, k) {
    await welten(A).bereit('raum');
    const f = await gelenke.bau(A, k), { F } = A, L = new Ablauf(A, { tempo: 0.3 }), M = Array.from({ length: 7 }, () => new THREE.Matrix4()), oben = new V(),
      P = k.el.querySelector('.probier'), R = [...P.querySelectorAll('input')], O = [...P.querySelectorAll('output')], stand = P.querySelector('.p-stand');
    ton.lade(A.basis, ['klick', 'de_hol_blau', 'en_hol_blau']);
    let modus = TOUR, soll = [], seit = 0, zuege = 0, text = '', nr = 0;
    beiSprache(() => { text = ''; });
    const sag = (t) => { if (t !== text) stand.innerHTML = text = t; };
    /** Gelenke folgen den Reglern; vor dem Tisch bleibt der Arm stehen */
    const vonHand = (dt, q) => {
      const n = q.map((x, i) => x + klemm(soll[i] - x, -SCHNELL * dt, SCHNELL * dt));
      fk(n, M);
      const E = M[5].elements;
      if (E[14] + E[10] * 0.061 < 0.012 || M.slice(2, 6).some((m) => m.elements[14] < 0.05)) {
        soll = [...q];
        return q;
      }
      return n;
    };
    /** Weg zum Würfel, fein gestrichelt in drei Farben: erst X, dann Y, dann Z, je mit der Strecke in Millimetern (User 2026-12-29).
     *  Immer vorn und trotzdem in der Tiefe eingetragen, sonst verschwimmt er mit dem Raum dahinter (wie Achsenkreuz in helfer.js) */
    const ecken = [new V(), new V(), new V(), new V()], weg = ['X', 'Y', 'Z'].map((n, i) => {
      const linie = new Faden(2, { farbe: farbe('achse' + n), breite: 1.4, strich: 0.014, matt: true, scharf: true }), mitte = new V(), S = { k: 0, mm: -1 };
      linie.material.depthFunc = THREE.AlwaysDepth;
      f.gruppe.add(linie);
      const G = A.schilder.neu({ kap: k, text: [`<b class="ax-${n.toLowerCase()} zahl"></b>`], art: 'kurz', still: true, seite: ['u', 'o', 'l'][i], ort: () => mitte, da: () => S.k });
      G.t.removeAttribute('data-en');
      return Object.assign(S, { n, linie, mitte, b: G.t.firstElementChild });
    });
    const spitze = new THREE.Mesh(new THREE.ConeGeometry(0.0045, 0.014, 24), new THREE.MeshBasicMaterial({ transparent: true, depthFunc: THREE.AlwaysDepth }));
    spitze.material.color = farbe('achseZ'); // lebt: folgt Hell und Dunkel
    spitze.renderOrder = 7;
    spitze.rotation.x = -Math.PI / 2; // zeigt nach unten auf den Würfel
    f.gruppe.add(spitze);
    let wegK = 0, lotK = 1;
    const zeigeWeg = (e, dt, t) => {
      wegK = nach(wegK, modus === SATZ || F.teil ? 0 : 1, 7, dt || 0.016);
      const [a, b, c, d] = ecken;
      a.copy(A.arm.spitze);
      d.copy(t.p).setZ(t.p.z + t.h);
      b.set(d.x, a.y, a.z);
      c.set(d.x, d.y, a.z);
      weg.forEach((W, i) => {
        const l = ecken[i].distanceTo(ecken[i + 1]), mm = Math.round(l * 1000);
        W.linie.setze([ecken[i + 1], ecken[i]]); // vom Würfel her: Die Striche stehen still, wenn der Greifer fährt
        W.linie.U.uK.value = e * wegK;
        W.linie.visible = l > 0.004 && wegK > 0.02;
        W.mitte.lerpVectors(ecken[i], ecken[i + 1], 0.5);
        W.k = l > 0.03 ? wegK : 0; // darunter läge die Zahl auf dem Greifer
        if (mm !== W.mm) W.b.textContent = `${W.n} ${W.mm = mm}\u00a0mm`;
      });
      spitze.position.copy(d);
      spitze.position.z += 0.007;
      spitze.material.opacity = e * wegK;
      spitze.visible = a.z - d.z > 0.03 && wegK > 0.02;
      lotK = nach(lotK, modus === TOUR ? 1 : 0, 9, dt || 0.016); // die gestrichelte Runde gilt nur, solange der Arm sie fährt
      f.lot.U.uK.value *= lotK;
    };
    /* Greifer im Raum: gehaltene Tasten schieben das Ziel entlang X, Y, Z; der Sauger richtet sich dabei senkrecht */
    const gehalten = new Map(), ziel = new V(), ort = new V(), achse = new V(), quer = new V();
    let neig = [0, 0], dreh = 0;
    const imRaum = (dt, q) => {
      if (F.stopp) return null;
      const d = Math.min(dt, 0.05);
      for (const [i, vz] of gehalten.values()) ziel.setComponent(i, ziel.getComponent(i) + vz * TEMPO * d);
      if (gehalten.size) seit = A.zeit;
      const t = A.teile.blau, r = Math.hypot(ziel.x - t.p.x, ziel.y - t.p.y);
      ziel.z = Math.max(ziel.z, r < 0.035 ? t.p.z + t.h : 0.012); // auf dem Würfel und vor dem Tisch ist Schluss
      ort.lerp(F.klemme(ziel), 1 - Math.exp(-d / 0.05));
      neig = neig.map((x) => nach(x, 0, 5, d));
      F.zw = dreh = nach(dreh, 0, 5, d);
      return ikLage(ort, achse.set(...neig, -1).normalize(), q, dreh);
    };
    const wechsel = (m) => {
      modus = m;
      if (m !== RAUM) gehalten.clear();
      F.eigen = m === HAND ? vonHand : m === RAUM ? imRaum : null;
      if (m !== TOUR) return;
      zuege = 0;
      f.xyz.richte(0, 1);
      f.xyz.richte(2, -1); // zum Tisch hin
      f.an();
    };
    R.forEach((r, i) => {
      r.addEventListener('input', () => {
        if (modus === SATZ || A.regie.kap[A.akt] !== k) return;
        if (modus !== HAND) {
          soll = [...F.q];
          if (modus === TOUR) zuege = 0;
          wechsel(HAND);
        }
        soll[i] = r.value * rad;
        seit = A.zeit;
        A.beruehrt();
      });
      r.addEventListener('change', () => { if (modus === HAND) zuege++; });
    });
    return {
      ...f,
      teile: { blau: WO },
      tu: {
        async satz() {
          if (A.regie.kap[A.akt] !== k) return;
          const ich = ++nr, da = () => ich === nr, t = A.teile.blau;
          ton.still();
          if (ton.wecke()) {
            ton.spiel('klick', { laut: 0.8 });
            ton.spiel((istEn() ? 'en_' : 'de_') + 'hol_blau', { nach: 0.22, sprache: true, laut: 1.3 });
          }
          wechsel(SATZ);
          L.nutzer = true;
          if (!(F.teil === t || await L.hole(t, 0.34)) || !da()) return;
          await warte(A, 2.4, da);
          if (da() && await L.lege(WO, 0.34) && da()) wechsel(TOUR);
        }
      },
      /** Richtungstaste (x+ … z-): „links“ und „rechts“ gelten im Bild, egal wo die Kamera steht */
      halt: (n, an) => {
        if (!an) return gehalten.delete(n);
        if (modus === SATZ || A.regie.kap[A.akt] !== k) return;
        const i = 'xyz'.indexOf(n[0]), rechts = Math.sign(quer.setFromMatrixColumn(A.B.K.matrixWorld, 0).y) || 1, vz = i === 1 ? (n[1] === '-' ? rechts : -rechts) : n[1] === '+' ? 1 : -1;
        if (modus !== RAUM) {
          const a = A.arm.achse;
          if (modus === TOUR) zuege = 0;
          ziel.copy(F.p);
          ort.copy(F.p);
          neig = [-a.x / a.z, -a.y / a.z];
          dreh = F.w;
          wechsel(RAUM);
        }
        gehalten.set(n, [i, vz]);
        f.xyz.richte(i, vz);
        seit = A.zeit;
        zuege++;
      },
      haelt: () => modus !== TOUR || f.haelt(),
      an() {
        L.an();
        wechsel(TOUR);
      },
      aus() {
        nr++;
        ton.still();
        gehalten.clear();
        modus = TOUR;
        F.eigen = null;
      },
      bild(x) {
        f.bild(x);
        if (!x.aktiv) return;
        for (let i = 0; i < 6; i++) {
          if (modus !== HAND || document.activeElement !== R[i]) R[i].value = F.q[i] / rad;
          const t = grad(F.q[i]);
          if (O[i].textContent !== t) O[i].textContent = t;
        }
        const t = A.teile.blau;
        zeigeWeg(x.e, x.dt, t);
        const d = A.arm.spitze.distanceTo(oben.copy(t.p).setZ(t.p.z + t.h));
        if (modus === TOUR) sag(T('Zieh einen Regler oder halte eine Taste.', 'Move a slider or hold a key.'));
        else if (modus === SATZ) sag(T('<b>Ein Satz.</b> Die sechs Winkel rechnet UX&nbsp;Robot.', '<b>One sentence.</b> UX&nbsp;Robot works out the six angles.'));
        else if (d < DA && modus === RAUM) sag(T(`<b>Geschafft nach ${zuege} ${zuege === 1 ? 'Zug' : 'Zügen'}.</b> Drei Richtungen statt sechs Winkel.`, `<b>Done after ${zuege} ${zuege === 1 ? 'move' : 'moves'}.</b> Three directions instead of six angles.`));
        else if (d < DA) sag(T(`<b>Geschafft nach ${zuege} Zügen.</b> Mit UX&nbsp;Robot sind es drei Richtungen.`, `<b>Done after ${zuege} moves.</b> With UX&nbsp;Robot it is three directions.`));
        else sag(T(`Noch <b>${Math.round(d * 100)}&nbsp;cm</b> entfernt · ${zuege} ${zuege === 1 ? 'Zug' : 'Züge'}`, `<b>${Math.round(d * 100)}&nbsp;cm</b> to go · ${zuege} ${zuege === 1 ? 'move' : 'moves'}`));
        if ((modus === HAND || modus === RAUM) && A.zeit - seit > RUHE) wechsel(TOUR);
      }
    };
  }
};
