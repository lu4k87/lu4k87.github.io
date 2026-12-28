// „Warum?“ (User 2026-12-28, Warum:A): sechs Regler gegen einen Satz. Der Besucher bringt den Greifer Gelenk für Gelenk zum blauen Würfel, daneben holt ihn ein Satz.
// Bis er einen Regler anfasst, fährt der Arm seine Runde aus grund.js. Regler und Taste stehen im HTML (tools/landing/kapitel.py, warum)
import * as THREE from 'three';
import { Ablauf } from '../ablauf.js';
import { fk } from '../arm.js';
import { klemm, rad, T, beiSprache } from '../hilfe.js';
import { gelenke } from './grund.js';
import { LABOR, V } from './helfer.js';
import { warte, welten } from './szenen.js';

/** Platz des Würfels · so schnell folgt ein Gelenk seinem Regler (rad/s) · so nah gilt als geschafft (m) · nach so langer Ruhe fährt der Arm wieder allein (s) */
const WO = [0.22, -0.22, 0.2], SCHNELL = 1.9, DA = 0.02, RUHE = 16;
const TOUR = 0, HAND = 1, SATZ = 2;
const grad = (r) => (Math.round(r / rad) || 0).toString().replace('-', '−') + '°';

export const warum = {
  ...gelenke,
  raum: LABOR,
  ohnePerson: true,
  kamera: gelenke.kamera.map((c) => ({ ...c, v: [0, -0.045], f: c.f * 1.17 })), // etwas höher: Der Würfel liegt vorn auf dem Tisch
  async bau(A, k) {
    await welten(A).bereit('raum');
    const f = await gelenke.bau(A, k), { F } = A, L = new Ablauf(A, { tempo: 0.3 }), M = Array.from({ length: 7 }, () => new THREE.Matrix4()), oben = new V(),
      P = k.el.querySelector('.probier'), R = [...P.querySelectorAll('input')], O = [...P.querySelectorAll('output')], stand = P.querySelector('.p-stand');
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
    const wechsel = (m) => {
      modus = m;
      F.eigen = m === HAND ? vonHand : null;
      if (m !== TOUR) return;
      zuege = 0;
      f.an();
    };
    R.forEach((r, i) => {
      r.addEventListener('input', () => {
        if (modus === SATZ || A.regie.kap[A.akt] !== k) return;
        if (modus === TOUR) {
          soll = [...F.q];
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
          wechsel(SATZ);
          L.nutzer = true;
          if (!(F.teil === t || await L.hole(t, 0.34)) || !da()) return;
          await warte(A, 2.4, da);
          if (da() && await L.lege(WO, 0.34) && da()) wechsel(TOUR);
        }
      },
      haelt: () => modus !== TOUR || f.haelt(),
      an() {
        L.an();
        wechsel(TOUR);
      },
      aus() {
        nr++;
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
        const t = A.teile.blau, d = A.arm.spitze.distanceTo(oben.copy(t.p).setZ(t.p.z + t.h));
        if (modus === TOUR) sag(T('Zieh einen Regler, dann bist du dran.', 'Move a slider and it is your turn.'));
        else if (modus === SATZ) sag(T('<b>Ein Satz.</b> Die sechs Winkel rechnet UX&nbsp;Robot.', '<b>One sentence.</b> UX&nbsp;Robot works out the six angles.'));
        else if (d < DA) sag(T(`<b>Geschafft nach ${zuege} Zügen.</b> Mit UX&nbsp;Robot genügt ein Satz.`, `<b>Done after ${zuege} moves.</b> With UX&nbsp;Robot one sentence is enough.`));
        else sag(T(`Noch <b>${Math.round(d * 100)}&nbsp;cm</b> entfernt · ${zuege} ${zuege === 1 ? 'Zug' : 'Züge'}`, `<b>${Math.round(d * 100)}&nbsp;cm</b> to go · ${zuege} ${zuege === 1 ? 'move' : 'moves'}`));
        if (modus === HAND && A.zeit - seit > RUHE) wechsel(TOUR);
      }
    };
  }
};
