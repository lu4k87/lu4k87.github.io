// Einstieg: Der blaue Arm (Digital Twin) fährt einen Vorschlag vor, der weiße wartet, bis der Besucher ihn bestätigt
import * as THREE from 'three';
import { ik } from '../arm.js';
import { farbe } from '../buehne.js';
import { Faden, kreis } from '../faden.js';
import { klemm, stufe, sanft, nach, T } from '../hilfe.js';
import { geist, strecke, anStrecke } from './grund.js';
const V = THREE.Vector3;
const NAMEN = { blau: ['Blauer Würfel', 'Blue cube'], rot: ['Rotes Rechteck', 'Red rectangle'], gruen: ['Grüner Zylinder', 'Green cylinder'] };
/** Ablageplätze: Zu jeder Verteilung der drei Teile bleibt mindestens einer mit Abstand frei */
const PLAETZE = [[0.27, -0.17], [0.33, 0.05], [0.17, 0.25], [0.36, -0.1], [0.27, 0.2], [0.14, -0.3]];

export const held = {
  kamera: [
    { c: [1.02, -1.12, 0.60], t: [0.02, 0.01, 0.235], f: 27, b: 0.006, vs: -0.13 },
    { c: [1.16, -0.86, 0.34], t: [0.04, 0, 0.24], f: 27, b: 0.006, vs: -0.13 }
  ],
  ring: -0.6,
  async bau(A, k) {
    const { F, teile, griffe } = A, g = new THREE.Group(), blau = farbe('twin');
    A.B.dinge.add(g);
    const G = await geist(A, blau), bahn = new Faden(61, { farbe: blau, breite: 3.4, schweif: 0.1, grundk: 0.42 }),
      ringe = [3, 1.4].map((breite) => new Faden(64, { farbe: blau, breite }));
    g.add(G, bahn, ...ringe);

    /* Schild am Ziel: Name, Abstand, von wem der Vorschlag kommt */
    const ruf = document.createElement('div'), tafel = document.createElement('div'), kopf = document.createElement('b'), zeile = document.createElement('span');
    ruf.className = 'ruf';
    ruf.setAttribute('aria-hidden', 'true');
    ruf.dataset.auditIgnore = ''; // liegt gewollt über der 3D-Bühne
    tafel.append(kopf, zeile);
    ruf.append(tafel);
    k.el.querySelector('.griffe').append(ruf);
    const schreibe = (e, t) => { if (e.textContent !== t) e.textContent = t; };
    const punkte = [...k.el.querySelectorAll('.vorschlag > li')],
      stand = (n) => punkte.forEach((x, i) => {
        x.classList.toggle('an', i === n);
        x.classList.toggle('fertig', i < n);
      });

    const ziel = new V(...PLAETZE[0], 0.052), alt = new V(9, 9, 9), p = new V(), v = new V();
    let teil = 'blau', P = strecke(F.p, ziel, []), t0 = 0, faehrt = false, q = null, reihe = 1, wart = 4.2, ruht = 0, selbst = false, finger = false;
    const aufTeil = (n) => {
      const t = teile[teil = n];
      ziel.set(t.p.x, t.p.y, t.h + 0.012);
    };
    /** Ziel unter dem Zeiger: das nächste Teil, sonst der Punkt auf der Fläche */
    const zeigeAuf = (e) => {
      let best = null, d = 110;
      for (const [n, t] of Object.entries(teile)) {
        if (F.teil === t || t.da < 0.5) continue;
        const o = griffe.px(v.copy(t.m.position).setZ(t.m.position.z + t.h / 2)), x = Math.hypot(o.x - e.clientX, o.y - e.clientY);
        if (x < d) [best, d] = [n, x];
      }
      if (best) return aufTeil(best);
      const o = griffe.aufEbene(e, 0.004, v);
      if (!o) return;
      teil = null;
      F.klemme(ziel.set(o.x, o.y, 0.2));
      ziel.z = 0.07;
    };
    const freierPlatz = (t) => PLAETZE.find(([x, y]) => Object.values(teile).every((s) => Math.hypot(s.p.x - x, s.p.y - y) > (s === t ? 0.14 : 0.1)));
    /** in einem Bogen auf dem Weg w hinfahren, je m rund 3 s */
    const hin = (x, y, z) => {
      const w = strecke(F.p, v.set(x, y, z), []);
      return { bahn: (s, aus) => anStrecke(w, s, aus), T: Math.max(0.9, 3.1 * F.p.distanceTo(v)) };
    };
    /** Vorschlag ausführen: Teil holen und woanders ablegen oder zum freien Punkt fahren */
    async function los() {
      if (faehrt) return;
      faehrt = true;
      stand(2);
      A.fluss.puls();
      const t = teile[teil];
      if (!t) await F.fahre([{ ...hin(ziel.x, ziel.y, ziel.z), warte: 0.4 }]);
      else {
        const [x, y] = freierPlatz(t), { h } = t;
        let ok = await F.fahre([
          hin(t.p.x, t.p.y, h + 0.05),
          { p: new V(t.p.x, t.p.y, h + 0.001), tempo: 0.16, warte: 0.18, tu: () => { F.greife(t); A.welle.los(t.p.x, t.p.y, 0.7); } },
          { p: new V(t.p.x, t.p.y, h + 0.13), tempo: 0.42 }
        ]);
        if (ok) ok = await F.fahre([
          hin(x, y, h + 0.11),
          { p: new V(x, y, h + 0.001), tempo: 0.2, warte: 0.12, tu: () => { F.loese(); t.p.set(x, y, 0); A.welle.los(x, y, 0.9); } },
          { p: new V(x, y, h + 0.12), tempo: 0.42 }
        ]);
        if (!ok && F.teil === t && A.akt === k.i) F.loese();
      }
      faehrt = selbst = false;
      wart = 0;
    }
    return {
      teile: { blau: [...PLAETZE[0], 0.5], rot: [...PLAETZE[1], 1.2], gruen: [...PLAETZE[2], 0] },
      fuehrt: true,
      wort: () => (faehrt ? '' : T('Klick: ausführen', 'Click: carry out')),
      ueber: () => !faehrt,
      klick(e) {
        finger = e.pointerType === 'touch';
        if (finger && !faehrt) {
          /* Finger zeigen nicht vorab: Der erste Tipp wählt das Ziel, der zweite bestätigt */
          const war = teil;
          p.copy(ziel);
          zeigeAuf(e);
          if (!selbst || teil !== war || p.distanceTo(ziel) > 0.05) {
            selbst = true;
            wart = 9;
            return;
          }
        }
        los();
      },
      tu: { bestaetigen: los },
      an() {
        /* die Teile liegen wieder am Anfangsplatz (ordne in app.js) */
        [teil, reihe, wart, selbst] = ['blau', 1, 4.2, false];
        ziel.set(...PLAETZE[0], 0.052);
      },
      aus() { ruf.classList.remove('da'); },
      bild({ aktiv, t, dt, e }) {
        g.visible = e > 0.004;
        if (!g.visible) return void ruf.classList.remove('da');
        const m = A.maus, R = A.regie, steht = A.RUHIG || A.pause,
          da = m.da && !m.auf && t - (m.t ?? -99) < 5 && !steht && (!R.quer || m.ex > R.frei.x - 24);
        if (aktiv && !faehrt) {
          if (da) {
            zeigeAuf({ clientX: m.ex, clientY: m.ey });
            selbst = true;
            finger = false;
            wart = 0;
          } else if ((wart -= dt) < 0) {
            wart = 4.2;
            selbst = false;
            t0 = t;
            aufTeil(['blau', 'rot', 'gruen'][reihe++ % 3]);
          }
          const weit = alt.distanceTo(ziel);
          if (weit > 0.012) {
            if (weit > 0.08) t0 = t;
            alt.copy(ziel);
            ruht = 0;
          } else ruht += dt;
          bahn.setze(P = strecke(F.p, ziel, []));
          F.folge(v.set(0.25 + 0.012 * Math.sin(t * 0.6), 0.02 * Math.sin(t * 0.43), 0.27 + 0.01 * Math.sin(t * 0.8)), 0);
          stand(da && ruht < 0.15 ? 0 : 1);
        }
        /* der blaue Arm fährt den Vorschlag immer wieder vor; ruht die Seite, steht er am Ziel */
        const l = steht ? 2.2 : (t - t0) % 3, s = sanft(klemm((l - 0.1) / 1.7)), blass = G.stoff.uniforms.uK;
        q = ik(anStrecke(P, s, p), q || F.q, 0);
        G.stelle(q);
        blass.value = nach(blass.value, faehrt || !aktiv ? 0 : e * stufe(l, 0, 0.25) * (1 - stufe(l, 2.6, 2.95)), 12, dt);
        G.visible = blass.value > 0.01;
        bahn.U.uK.value = e * (faehrt ? 0.25 : 1);
        bahn.U.uKopf.value = s * bahn.laenge;
        const r = teil ? 0.05 : 0.028;
        v.set(ziel.x, ziel.y, 0);
        ringe[0].setze(kreis(r * (steht ? 1 : 1 + 0.06 * Math.sin(t * 3)), 0.004, 64, 0, Math.PI * 2, v));
        ringe[1].setze(kreis(r + 0.013, 0.004, 64, 0, Math.PI * 2, v));
        for (const x of ringe) x.U.uK.value = e;
        const an = aktiv && !faehrt;
        ruf.classList.toggle('da', an);
        if (!an) return;
        const mm = Math.round(F.p.distanceTo(ziel) * 100) * 10; // auf 1 cm: Der Arm atmet leicht, die Zahl soll ruhig stehen
        schreibe(kopf, teil ? T(...NAMEN[teil]) : T('Freier Punkt', 'Free point'));
        /* mit der Maus nennt der Zeigerring den Klick */
        const dazu = !selbst ? T('Vorschlag der KI', 'Suggested by the AI') : finger ? T('Tippen: ausführen', 'Tap: carry out') : '';
        schreibe(zeile, T(`${mm}\u00a0mm entfernt`, `${mm}\u00a0mm away`) + (dazu && ' · ' + dazu));
        const o = griffe.px(p.set(ziel.x, ziel.y, teil ? teile[teil].h + 0.03 : 0.02));
        ruf.style.transform = `translate(${o.x.toFixed(1)}px,${o.y.toFixed(1)}px)`;
        tafel.style.transform = `translateX(${Math.min(0, R.frei.x + R.frei.w - 8 - o.x - tafel.offsetWidth).toFixed(0)}px)`;
      }
    };
  },
};
