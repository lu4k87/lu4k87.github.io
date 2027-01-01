// Intralogistik: Der Besucher wählt im Hallenplan ein Ziel, die Basis plant den Weg, bringt den Karton hin und die Kamera fährt mit
import * as THREE from 'three';
import { Welt } from '../welt.js';
import { farbe } from '../buehne.js';
import { Faden } from '../faden.js';
import { feder, klemm, misch, nach, sanft, winkelnah, rad, T } from '../hilfe.js';
import { V } from './helfer.js';
import { welten, Stueck, kontakt, HOCH } from './szenen.js';
import { ladewanne, rollentisch, TISCH, AM_TISCH, AUF_BASIS, REISE } from './umschlag.js';
import { karte, weg, abstand, HALLE, SPUREN, QUADER } from './wegplan.js';
import { TT, beide } from './zwei.js';
import { schritte, armHoehe, legeKarte } from './schrittlicht.js';
/** Stationen: Name, Andocklage [x, y, Grad], Seite des Rollentischs (1 = rechts der Basis), Ort des Schilds */
const ST = {
  regal: { n: ['Regal', 'Shelf'], d: [1.5, 4.55, 90], s: 1, o: [1.5, 5.3, 1.95] },
  maschine: { n: ['Maschine', 'Machine'], d: [6.4, 4.1, 90], s: 1, o: [6.4, 4.85, 1.55] },
  palette: { n: ['Palettierzelle', 'Palletizing cell'], d: [6.15, 1.6, 0], s: 1, o: [7.1, 1.6, 1.15] },
  laden: { n: ['Ladestation', 'Charging station'], d: [1.0, 1.2, 180], s: -1, o: [0.32, 1.2, 0.62] }
}, RUNDE = ['palette', 'maschine', 'regal', 'laden'];
const X0 = 3.2, Y0 = 2.3, ZH = -0.2, VOR = 0.72, PARK = new V(0.16, 0, 0.30);
/** Kamera: Standort zur Basis (m) und höchstes Schwenktempo (10 Grad je Sekunde) */
const HINTER = [-1.62, -1.12], SCHWENK = 10 * rad;
const lageVon = ({ c: [x, y, z], t: [a, b, c], f }) => ({ r: Math.hypot(x - a, y - b), w: Math.atan2(y - b, x - a), z: z - c, t: [a, b, c], f, b: 0, fo: Math.hypot(x - a, y - b, z - c), v: [0, 0], vs: 0, s: 1, q: 1.02 });
const dreh = (x, y, w) => [x * Math.cos(w) - y * Math.sin(w), x * Math.sin(w) + y * Math.cos(w)];
export const sz_amr = {
  dauer: 40,
  raum: [-2.95, 4.55, -2.05, 3.45, 2.2],
  ohneKlein: true,
  kamera: [{ c: [-1.5, -1.3, 0.95], t: [0.3, 0, 0.1], f: 38, b: 0 }, { c: [-1.5, -1.3, 0.95], t: [0.3, 0, 0.1], f: 38, b: 0 }],
  async bau(A, k) {
    const [w] = await welten(A).bereit('amr'), H = k.raumIn = w.teile.halle, lager = await new Welt(A, 'logistik').lade();
    lager.u = w.u;
    w.teile.basis.traverse((m) => { if (m.isMesh) m.castShadow = true; });
    w.teile.basis.add(ladewanne(), kontakt(0.60, 0.43, ZH + 0.007, 0.004));
    const inH = (x, y, z = 0, o = new V()) => o.set(x - X0, y - Y0, z + ZH);
    /* Rollentische an allen Stationen */
    const plaetze = {}, tische = [];
    for (const [id, s] of Object.entries(ST)) {
      const [x, y, g] = s.d, W = g * rad, t = rollentisch(), at = (p) => {
        const [a, b] = dreh(p.x, p.y * s.s, W);
        return new V(x - X0 + a, y - Y0 + b, p.z);
      };
      t.position.copy(at(new V(...TISCH)));
      t.rotation.z = W;
      H.add(t);
      tische.push([t.position.x + X0, t.position.y + Y0, g % 180 ? 0.22 : 0.4, g % 180 ? 0.4 : 0.22]);
      plaetze[id] = { w: W, p: AM_TISCH.map(at) };
    }
    const ware = ['M1', 'M2', 'M3'].map((n, j) => {
      const m = lager.teile['karton_' + n];
      w.g.add(m);
      const s = new Stueck(m, HOCH.M);
      s.ort = j === 2 ? 'laden' : 'basis';
      return s;
    });
    /* Weg auf dem Boden: Rest gestrichelt, Zurückgelegtes voll */
    const NP = 161, rest = new Faden(NP, { farbe: farbe('akzent'), breite: 6, grundk: 0.95, strich: 0.16 }), spurF = new Faden(NP, { farbe: farbe('akzent'), breite: 6, grundk: 0.45 });
    for (const f of [rest, spurF]) {
      H.add(f);
      f.renderOrder = 1;
      f.visible = false;
    }
    const K = karte(tische);
    /* Basis: Lage in der Halle, Auftrag und Schritt */
    const B = { x: 1.0, y: 1.2, w: 180 * rad, v: 0, bei: 'laden', ziel: null, phase: 'steht', q: 0, C: null, s: 0, ruhe: 0, kw: 180 * rad, kv: 0, kz: 180 * rad, kn: 1 };
    const pose = () => {
      const [a, b] = dreh(X0 - B.x, Y0 - B.y, -B.w);
      H.rotation.z = -B.w;
      H.position.set(a, b, 0);
      H.updateMatrix();
    };
    const vorDock = (id) => {
      const [x, y, g] = ST[id].d;
      return [x - Math.cos(g * rad) * VOR, y - Math.sin(g * rad) * VOR];
    };
    const lege = (P) => {
      const C = new THREE.CatmullRomCurve3(P.map(([x, y]) => inH(x, y, 0.012)), false, 'centripetal');
      C.arcLengthDivisions = 300;
      B.C = C.getSpacedPoints(NP - 1);
      B.L = C.getLength();
      B.s = 0;
      rest.setze(B.C);
      spurF.setze(B.C);
      rest.visible = spurF.visible = true;
    };
    const o = new V(), o2 = new V(), auf = (s, z) => {
      const x = klemm(s / B.L) * (NP - 1), i = Math.min(NP - 2, Math.floor(x));
      return z.lerpVectors(B.C[i], B.C[i + 1], x - i);
    }, kurs = (s) => {
      auf(Math.max(0, s - 0.08), o);
      auf(Math.min(B.L, s + 0.14), o2);
      return Math.atan2(o2.y - o.y, o2.x - o.x);
    };
    /** Weg von der Stelle p zur Station id; die Halle ist fest, einen Weg gibt es immer */
    const suche = (p, id) => lege(weg(K, p, vorDock(id)));
    const schicke = (id, hand = false) => {
      if (hand) {
        A.beruehrt();
        B.hand = true;
      }
      if (ST[id]) B.naechst = id === (B.ziel || B.bei) ? null : id; // dasselbe Ziel noch einmal: Zu sich selbst gibt es keinen Weg
    };
    const drehT = (von, zu) => {
      B.w0 = von;
      B.w1 = winkelnah(zu, von);
      B.q = 0;
      B.T = Math.max(0.35, Math.abs(B.w1 - B.w0) / 1.5);
    };
    /* Kartons umsetzen */
    const seite = (p, s) => new V(p.x, p.y * s, p.z);
    const setzeUm = (s, laden) => {
      const F = A.F, j = ware.indexOf(s), tisch = seite(AM_TISCH[j], ST[B.bei].s), basis = AUF_BASIS[j], [von, wv, zu, wz] = laden ? [tisch, 0, basis, 90 * rad] : [basis, 90 * rad, tisch, 0],
        a = von.clone().setZ(von.z + s.h + 0.001), b = zu.clone().setZ(zu.z + s.h + 0.001), ort = laden ? 'basis' : B.bei;
      F.fahre([
        { p: a.clone().setZ(REISE), w: wv, tempo: 0.46 },
        { p: a, tempo: 0.26, tu: () => F.greife(s), warte: 0.15 },
        { p: a.clone().setZ(REISE), tempo: 0.34 },
        { p: b.clone().setZ(REISE), w: wz, tempo: 0.4 },
        { p: b, tempo: 0.22, warte: 0.12, tu: () => {
          F.loese();
          s.ort = ort;
        } },
        { p: b.clone().setZ(REISE), tempo: 0.42 }
      ]);
    };
    /** Luft (m) um die Kamera, wenn die Basis bei x, y steht und die Kamera um w geschwenkt und auf den Anteil n herangerückt ist */
    const luft = (x, y, w, n = 1) => {
      const [dx, dy] = dreh(HINTER[0] * n, HINTER[1] * n, w), kx = x + dx, ky = y + dy;
      return Math.min(kx, ky, HALLE.b - kx, HALLE.t - ky, ...QUADER.map((q) => abstand(kx, ky, q)));
    };
    /** Wie eng es an einer Stelle ist: um die Kamera und auf ihrem Blick zum Roboter */
    const enger = (x, y, w) => Math.max(0, 0.7 - Math.min(luft(x, y, w), luft(x, y, w, 0.75) + 0.2, luft(x, y, w, 0.5) + 0.3)) ** 2;
    /** Wohin die Kamera bis zum Ziel schwenkt: möglichst wenig, möglichst hinter die Basis und unterwegs nie zu nah an Wände und Regale */
    const schwenke = () => {
      const W = [B.von, B.zu, ...B.C.filter((_, i) => i % 8 === 0).map((p) => [p.x + X0, p.y + Y0]), ST[B.ziel].d], hinten = winkelnah(ST[B.ziel].d[2] * rad, B.kw), n = W.length - 1;
      const enge = (hin) => {
        let summe = 0, zeit = 0;
        for (let i = 0; i <= n || SCHWENK * zeit < Math.abs(hin - B.kw) + 0.3; i++) { // auch nach der Ankunft schwenkt sie noch zu Ende
          const [x, y] = W[Math.min(i, n)], [a, b] = W[Math.min(i + 1, n)], w = B.kw + klemm(hin - B.kw, -SCHWENK * zeit, SCHWENK * zeit), dt = i === 0 || i === n - 1 ? 2.8 : Math.max(0.12, Math.hypot(a - x, b - y) / 0.75); // Aus- und Einfahren samt Wenden: 2,8 s
          summe += dt * enger(x, y, w);
          zeit += dt;
        }
        return summe + 4 * enger(...W[n], hin); // dort steht sie, solange der Roboter arbeitet
      };
      let gut = Infinity;
      for (let g = -200; g <= 200; g += 10) {
        const hin = B.kw + g * rad, rest = Math.abs(winkelnah(hin, hinten) - hinten), wert = 100 * enge(hin) + 0.5 * Math.abs(g * rad) + 0.35 * rest;
        if (wert < gut) [gut, B.kz] = [wert, hin];
      }
    };
    const fahre = (d) => {
      const F = A.F;
      if (B.phase === 'steht') {
        B.v = 0;
        if (F.plan) return;
        if (B.entlade) {
          const s = ware.find((x) => x.ort === 'basis' && x === B.fracht) || ware.find((x) => x.ort === 'basis');
          B.entlade = false;
          if (s) return setzeUm(s, false);
        }
        if (!B.naechst) {
          F.folge(o.copy(PARK), 0);
          B.ruhe += d;
          if (B.ruhe > (B.hand ? 9 : 1.4)) B.naechst = RUNDE[(RUNDE.indexOf(B.bei) + 1) % RUNDE.length];
          return;
        }
        const s = ware.find((x) => x.ort === B.bei);
        if (s) {
          B.fracht = s;
          return setzeUm(s, true);
        }
        F.folge(o.copy(PARK), 0);
        if (F.p.distanceTo(PARK) > 0.03) return;
        B.ziel = B.naechst;
        B.naechst = null;
        B.ruhe = 0;
        B.phase = 'raus';
        B.q = 0;
        B.von = [B.x, B.y];
        B.zu = vorDock(B.bei);
        suche(B.zu, B.ziel);
        schwenke();
        return;
      }
      F.folge(o.copy(PARK), 0);
      if (B.phase === 'raus' || B.phase === 'rein') {
        B.q = Math.min(1, B.q + d / 1.7);
        const q = sanft(B.q), x = misch(B.von[0], B.zu[0], q), y = misch(B.von[1], B.zu[1], q);
        B.v = Math.hypot(x - B.x, y - B.y) / (d || 1);
        [B.x, B.y] = [x, y];
        if (B.q < 1) return;
        if (B.phase === 'rein') {
          B.phase = 'steht';
          B.bei = B.ziel;
          B.ziel = null;
          B.entlade = true;
          B.v = 0;
          return;
        }
        B.phase = 'dreh';
        suche([B.x, B.y], B.ziel);
        drehT(B.w, kurs(0));
        return;
      }
      if (B.phase === 'dreh' || B.phase === 'dreh2') {
        B.q = Math.min(1, B.q + d / B.T);
        B.w = misch(B.w0, B.w1, sanft(B.q));
        B.v = 0.05;
        if (B.q < 1) return;
        if (B.phase === 'dreh') {
          B.phase = 'fahrt';
          B.v = 0;
        } else {
          B.phase = 'rein';
          B.q = 0;
          B.von = [B.x, B.y];
          B.zu = ST[B.ziel].d.slice(0, 2);
        }
        return;
      }
      const soll = Math.min(0.95, Math.sqrt(2 * 0.7 * Math.max(0, B.L - B.s)) + 0.02);
      B.v += klemm(soll - B.v, -1.4 * d, 0.6 * d);
      B.s = Math.min(B.L, B.s + B.v * d);
      auf(B.s, o);
      B.x = o.x + X0;
      B.y = o.y + Y0;
      B.w = nach(B.w, winkelnah(kurs(B.s), B.w), 9, d);
      if (B.L - B.s < 0.004) {
        B.phase = 'dreh2';
        drehT(B.w, ST[B.ziel].d[2] * rad);
      }
    };
    /* Schild am Roboter */
    const oben = armHoehe(A), zeige = schritte(k), hv = new V(), zs = A.schilder.neu({ kap: k, text: [''], still: true, art: 'stark', seite: 'o', ort: () => hv.set(0, 0, oben()), da: () => 1 }).el.lastElementChild;
    zs.removeAttribute('data-en');
    const sage = (t) => { if (zs.textContent !== t) zs.textContent = t; };
    /* Stationen: anklickbare Schilder in der Szene */
    const knoepfe = {};
    if (!k.el) return { fuehrt: true, bild() {} };
    for (const [id, s] of Object.entries(ST)) {
      const g = knoepfe[id] = A.griffe.neu({
        kap: k,
        name: ['Karton zur Station ' + s.n[0] + ' bringen', 'Take the carton to the ' + s.n[1].toLowerCase()],
        art: 'station',
        mass: 48,
        an: () => {
          if ((B.bei === id && !B.ziel) || (B.ziel === id && Math.hypot(B.x - s.d[0], B.y - s.d[1]) < 1.3)) return false;
          const p = A.griffe.px(inH(...s.o, hv).applyMatrix4(H.matrixWorld));
          return p.vorn && p.x > 90 && p.x < innerWidth - 520 && p.y > 90 && p.y < A.regie.Hv * 0.72;
        },
        ort: () => inH(...s.o, hv).applyMatrix4(H.matrixWorld),
        klick: () => schicke(id, true)
      });
      g.b.innerHTML = `<span data-en="${s.n[1]}">${s.n[0]}</span>`;
      beide(g.b);
    }
    /* Karte am Rand: Halle als Plan, Stationen als Knöpfe */
    let plan = null;
    {
      const el = document.createElement('div'), y = (v) => 6 - v;
      el.className = 'szkarte hallenplan';
      el.innerHTML = `<p class="t">${TT('Wohin soll der Karton?', 'Where should the carton go?')}</p><div class="plan"><svg viewBox="-.15 -.15 8.3 6.3" aria-hidden="true"><rect class="w" x="0" y="0" width="8" height="6" rx=".12"/>${SPUREN.map(([a, b, c, d]) => `<path class="s" d="M${a} ${y(b)}L${c} ${y(d)}"/>`).join('')}<path class="r"/><g class="b"><rect x="-.29" y="-.21" width=".58" height=".42" rx=".09"/><path d="M.02 -.11L.19 0L.02 .11Z"/></g></svg>${Object.entries(ST).map(([id, s]) => {
        const [px, py] = { regal: [1.5, 5.45], maschine: [6.4, 5.45], palette: [6.7, 0.55], laden: [1.24, 0.55] }[id]; // die Taste ist die Station: Mitte über dem Andockpunkt, gleicher Abstand zum Rand
        return `<button type="button" data-id="${id}" style="left:${(px + 0.15) / 8.3 * 100}%;top:${(y(py) + 0.15) / 6.3 * 100}%">${TT(...s.n)}</button>`;
      }).join('')}</div>`;
      beide(el);
      const lege = legeKarte(A, k, el);
      el.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (b) schicke(b.dataset.id, true);
      });
      const r = el.querySelector('.r'), b = el.querySelector('.b'), K_ = [...el.querySelectorAll('button')];
      let alt = null;
      plan = () => {
        lege();
        b.setAttribute('transform', `translate(${B.x.toFixed(3)} ${y(B.y).toFixed(3)}) rotate(${(-B.w / rad).toFixed(1)})`);
        const z = B.ziel || B.naechst || B.bei;
        for (const x of K_) x.toggleAttribute('data-ziel', x.dataset.id === z);
        if (B.C !== alt) {
          alt = B.C;
          r.setAttribute('d', 'M' + B.C.filter((_, i) => i % 4 === 0).map((p) => `${(p.x + X0).toFixed(2)} ${y(p.y + Y0).toFixed(2)}`).join('L'));
        }
        r.style.opacity = B.ziel ? 1 : 0;
      };
    }
    /* Kamera: am Ziel schräg hinter der Basis */
    const kamera = () => {
      const d = B.kw - B.w, D = ([x, y, z]) => [...dreh(x, y, d), z];
      return lageVon({ c: D([HINTER[0] * B.kn, HINTER[1] * B.kn, 1.02 + 0.9 * (1 - B.kn)]), t: D([0.55 * B.kn, -0.18 * B.kn, 0.06]), f: 40 });
    };
    /** Der Nachlauf der Kamera (regie.js) rechnet zum Arm: Wendet die Basis, dreht er um d mit, sonst reißt sie das Bild herum */
    const dreheNachlauf = (d) => {
      const Z = A.regie.filter;
      if (!Z || !d) return;
      Z.w += d;
      for (const [x, y] of [['t0', 't1'], ['t0V', 't1V']]) if (Z[x] != null) [Z[x], Z[y]] = dreh(Z[x], Z[y], d);
    };
    pose();
    return {
      fuehrt: true,
      stand: B,
      schicke,
      haelt: () => B.hand && !A.selbst(25),
      an() {
        A.F.abbruch();
        A.F.p.copy(PARK);
        A.F.ziel.copy(PARK);
        A.F.w = A.F.zw = 0;
      },
      aus() {
        A.F.abbruch();
        A.F.loese();
        B.hand = false; // Wer wiederkommt, bekommt die Erzählung, nicht den alten Auftrag
      },
      bild({ dt, aktiv }) {
        pose();
        ware.forEach((x, j) => {
          if (!x.los) return;
          const t = plaetze[x.ort];
          x.setze(t ? x.p.copy(t.p[j]).applyMatrix4(H.matrix) : AUF_BASIS[j], t ? t.w + H.rotation.z : 90 * rad);
        });
        if (B.C) {
          rest.U.uVon.value = spurF.U.uBis.value = B.phase === 'fahrt' ? B.s : B.phase === 'raus' || B.phase === 'dreh' ? 0 : B.L;
          rest.U.uZug.value = -A.zeit * 0.05;
          rest.visible = spurF.visible = !!B.ziel;
        }
        sage(B.phase !== 'steht' ? T('Basis fährt, Roboterarm gesperrt', 'Base moving, robot arm locked') : T('Basis steht, Roboterarm frei', 'Base at rest, robot arm enabled'));
        zeige(B.phase !== 'steht' ? 0 : A.F.plan ? 2 : 1);
        for (const [id, g] of Object.entries(knoepfe)) g.b.toggleAttribute('data-ziel', id === (B.ziel || B.naechst));
        plan?.();
        /* Erst jetzt weiterfahren: Die Kamera (regie.js) kommt vor den Kapiteln dran, Halle und Kamera zeigen so denselben Stand */
        const d = Math.min(dt || 0, 0.05), w = B.w;
        if (aktiv && d) fahre(d);
        if (aktiv) dreheNachlauf(winkelnah(w, B.w) - B.w);
        /* Die Kamera schwenkt ruhig nach, auch wenn die Basis auf der Stelle wendet */
        B.kv = nach(B.kv, klemm((B.kz - B.kw) * 0.9, -SCHWENK, SCHWENK), 2, d);
        B.kw += B.kv * d;
        /* Wird es hinter ihr eng, rückt sie heran und steigt */
        let n = 1, [x, y] = [B.x, B.y];
        if (B.phase === 'fahrt') {
          auf(B.s + 2 * B.v, o); // 2 s voraus
          [x, y] = [o.x + X0, o.y + Y0];
        }
        while (n > 0.4 && Math.min(luft(B.x, B.y, B.kw, n), luft(x, y, B.kw + 2 * B.kv, n)) < 0.5) n -= 0.02;
        feder(B, 'kn', n, 2, d);
        const P = kamera();
        k.poses = [P, P];
      }
    };
  }
};
