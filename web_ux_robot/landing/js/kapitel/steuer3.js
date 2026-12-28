// Steuerungskomponenten 6 bis 8: Sprache · Eye-Tracking an echten Objekten · Gaze-UI am Bildschirm
import * as THREE from 'three';
import { Auftritt } from '../auftritt.js';
import { Ablauf } from '../ablauf.js';
import { SITZ, START } from '../schablone.js';
import { Schirm, zahlenfeld } from '../schirm.js';
import { Faden, kreis } from '../faden.js';
import { farbe, uni } from '../buehne.js';
import { V, sicht, sichtfeld, schein, Worte, Bildtext, fragen, GREIFEN, Marke, Blick, Spurbild, NAMEN, tonTaste } from './helfer.js';
import { klemm, nach, stufe, misch, rad, RUHIG, T, istEn } from '../hilfe.js';
import { ton } from '../ton.js';
import { bauU } from '../teile.js';
import { ZED } from '../twin.js';
import { stativ } from '../stativ.js';

/** Datei des Befehls (de_…, en_…) · Ansage der Oberfläche danach */
/** Befehl der Person und Ansage des Roboters: Aufnahmen in der Sprache der Seite (m/ton/de_*, en_*) */
export const KLANG = { s_start: ['start', 'antwort_start'], s_scan: ['scan', 'antwort_scan'], s_zu: ['zu'], s_schnell: ['schnell'], s_aus: ['aus'] };
export const SAGT = {
  s_start: ['„Fahre zur Startposition“', '“Go to the start position”', 'fährt zum Start', 'moves to the start'],
  s_scan: ['„Szene scannen“', '“Scan the scene”', 'schaut sich um', 'looks around'],
  s_zu: ['„Greifer schließen“', '“Close the gripper”', 'greift zu', 'grips'],
  s_schnell: ['„Schneller“', '“Faster”', 'fährt schneller', 'moves faster'],
  s_aus: ['„Not-Aus“', '“Emergency stop”', 'hält sofort', 'stops at once']
};
export const sprache = {
  schmal: 1.05,
  kamera: [
    { c: [1.34, -0.46, 0.40], t: [0.752, -0.525, 0.115], f: 26, b: 0.012, fo: 0.66 },
    { c: [1.58, -0.40, 0.48], t: [0.50, -0.34, 0.212], f: 37, b: 0.003, fo: 1.05 },
    { c: [1.62, -0.32, 0.50], t: [0.48, -0.33, 0.215], f: 36.5, b: 0.003, fo: 1.05 }
  ],
  ring: 2,
  schablone: true,
  haeltStopp: false,
  async bau(A, k) {
    const P = new Auftritt(A, 2),
      F = A.F,
      B = new Ablauf(A, { frei: true }),
      m = await P.lade('mikro', { dreh: [0, 0, 112 * rad], ort: [0, 0, 0.004] }),
      Tm = m.teile;
    P.spanne();
    const S = A.B.S, kopf = new V(), ak = farbe('akzent');
    // Pegelring: 72 Balken um den Fuß, zugleich die fünf Sekunden Aufnahme
    const N = 72, mb = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
    mb.color = ak;
    const bg = new THREE.BoxGeometry(0.0026, 0.0026, 1);
    bg.translate(0, 0, 0.5);
    const bal = new THREE.InstancedMesh(bg, mb, N), M = new THREE.Matrix4();
    bal.position.z = 0.004;
    bal.userData.ohneBau = true;
    bal.renderOrder = 3;
    bal.frustumCulled = false;
    P.innen.add(bal);
    const pegel = new Float32Array(N);
    const wel = [2.6, 1.3, 1.3].map((b) => {
      const f = new Faden(110, { farbe: ak, breite: b });
      S.add(f);
      return f;
    }), ringe = [0, 1, 2, 3].map(() => {
      const f = new Faden(64, { farbe: ak, breite: 1.8 });
      S.add(f);
      return f;
    }), feld = sichtfeld(0.012, 0.17, 0.3);
    S.add(feld);
    const strich = new Faden(2, { farbe: ak, breite: 3 });
    S.add(strich);
    const mitte = new V(),
      a = new V(),
      b = new V(),
      quer = new V(),
      satz = new Worte(A, k, { ort: () => mitte, seite: 'o' }),
      bef = new Worte(A, k, { ort: () => (A.regie.quer ? a : mitte), seite: 'r', schmal: 'u' }),
      marken = ['blau', 'rot', 'gruen'].map((n) => new Marke(A, k, n, { farbe: 'vis' }));
    bef.S.el.classList.add('fest');
    let L = null, env = 0, reihe = 0, warte = 0.8, scan = 0, gefunden = {}, kegel = 0;
    const aus = k.el.querySelector('[data-tu="s_aus"] span'), knopf = {};
    k.el.querySelectorAll('[data-tu]').forEach((x) => {
      knopf[x.dataset.tu] = x;
    });
    let ausAlt = null;
    // Ton: beim Klick auf einen Befehl zu hören, abschaltbar; im Selbstlauf bleibt es still
    ton.lade(A.basis, ['klick', 'fahrt', ...Object.values(KLANG).flat().flatMap((n) => ['de_' + n, 'en_' + n])]);
    tonTaste(k);
    let faehrt = 0;
    const start = (n, hoerbar) => {
      if (F.stopp && n !== 's_aus') {
        n = 'gesperrt';
      }
      if (n === 's_aus' && F.stopp) {
        A.stopp(false);
        return;
      }
      if (n === 'gesperrt') return;
      const t = T(SAGT[n][0], SAGT[n][1]), w = t.split(' ').length;
      if (hoerbar) ton.still();
      const laut = hoerbar && ton.wecke() && (ton.spiel('klick', { laut: 0.8 }), ton.spiel((istEn() ? 'en_' : 'de_') + KLANG[n][0], { nach: 0.22, sprache: true, laut: 1.3 }));
      /* mit Ton laufen Wörter, Pegel und Befehl im Takt der Stimme */
      L = { n, eigen: !!hoerbar, t: 0, w, D: laut ? 0.24 + laut : 0.34 + w * 0.26, je: laut ? laut * 0.86 / w : 0.26, laut: !!laut, en: istEn() };
      satz.setze(t);
      satz.bis(0);
      bef.setze(T(SAGT[n][2], SAGT[n][3]));
      bef.bis(0);
    };
    /** Teil aus der Hand löst sich auf und steckt wieder in seinem Ausschnitt */
    const zurueck = () => {
      const x = F.teil;
      if (!x) return;
      F.loese();
      x.nach(...SITZ[A.schablone.name.get(x)]);
    };
    const tue = {
      s_start: () => {
        F.faktor = 1;
        return B.heim();
      },
      /* alle Teile sitzen in ihren Ausschnitten: Der Greifer holt eines heraus */
      s_zu: (eigen) => (F.teil ? null : B.hole().then((ok) => ok && eigen && A.auftrag.gut(k))),
      s_schnell: () => {
        F.faktor = 1.9;
        return F.fahre([
          { p: new V(0.30, -0.13, 0.17), w: 0.2, tempo: 0.34 },
          { p: new V(0.25, 0.19, 0.20), w: 0.9, tempo: 0.34 },
          { p: new V(0.27, 0, 0.26), w: 0, tempo: 0.34 }
        ]).then(() => {
          F.faktor = 1;
        });
      },
      s_aus: () => A.stopp(true),
      s_scan: () => {
        scan = 1;
        gefunden = {};
        return F.fahre([
          { p: new V(0.25, -0.20, 0.335), w: 0, tempo: 0.34 },
          { p: new V(0.27, 0.0, 0.345), w: 0, tempo: 0.13 },
          { p: new V(0.22, 0.24, 0.335), w: 0, tempo: 0.13, warte: 0.2 }
        ]).then(() => {
          scan = 0;
        });
      }
    };
    return {
      gruppe: P.g,
      fuehrt: true,
      teile: SITZ,
      an: () => {
        B.an();
        reihe = 0;
        warte = 0.5;
        L = null;
      },
      aus: () => {
        L = null;
        scan = 0;
        F.faktor = 1;
        ton.still();
        faehrt = 0;
      },
      tu: Object.fromEntries(Object.keys(SAGT).map((n) => [n, () => start(n, true)])),
      bild({ e, aktiv, dt, t }) {
        P.zeige(stufe(e, 0.1, 0.8));
        const da = stufe(e, 0.7, 1);
        if (!P.g.visible) {
          for (const f of [...wel, ...ringe, strich, feld]) f.visible = false;
          satz.k = bef.k = 0;
          marken.forEach((x) => x.bild(dt, 0));
          return;
        }
        if (aktiv) {
          B.schritt(dt, null);
          if (!L && !F.plan && !F.stopp && A.selbst(4)) {
            warte -= dt;
            if (warte < 0) {
              start(['s_start', 's_scan', 's_zu', 's_schnell'][reihe++ % 4]);
              warte = 1.1;
              if (reihe % 4 === 0) zurueck();
            }
          }
          if (!L && reihe % 4 === 1 && A.selbst(4) && !F.plan) zurueck();
        }
        const st = F.stopp;
        if (st + '' + istEn() !== ausAlt) {
          ausAlt = st + '' + istEn();
          aus.textContent = st ? T('E-STOP lösen', 'Release E-STOP') : T(SAGT.s_aus[0], SAGT.s_aus[1]);
        }
        let spricht = 0;
        if (L) {
          L.t += dt;
          const q = L.t - 0.22;
          spricht = q > 0 && L.t < L.D ? 1 : 0;
          satz.bis(Math.floor((q - 0.05) / L.je) + 1);
          satz.k = nach(satz.k, 1, 14, dt);
          if (L.t > L.D + 0.1 && !L.ab) {
            L.ab = true;
            bef.bis(9);
            A.fluss.puls();
            if (L.n === 's_aus') tue.s_aus();
          }
          bef.k = nach(bef.k, L.ab ? 1 : 0, 16, dt);
          if (L.ab && !L.los && L.t > L.D + 0.5) {
            L.los = true;
            if (L.n !== 's_aus') tue[L.n]?.(L.eigen);
            if (L.laut) {
              if (KLANG[L.n][1]) ton.spiel((L.en ? 'en_' : 'de_') + KLANG[L.n][1], { laut: 0.8 });
              faehrt = 1;
            }
          }
          if (L.t > L.D + 2.6 && !F.plan && !F.stopp) L = null;
        } else {
          satz.k = nach(satz.k, 0, 7, dt);
          bef.k = nach(bef.k, 0, 7, dt);
        }
        // Fahrgeräusch der Oberfläche, solange der Arm den hörbaren Befehl ausführt
        if (faehrt) {
          const l = aktiv && !!F.plan && !F.stopp;
          if (l && faehrt === 1 && ton.spiel('fahrt', { schleife: true, laut: 0.7 })) faehrt = 2;
          else if (!l && faehrt === 2) {
            ton.still('fahrt');
            faehrt = 0;
          }
        }
        for (const n in knopf) knopf[n].classList.toggle('gedrueckt', !!L && L.n === n && L.t < L.D + 0.8);
        const silbe = L?.laut ? ton.pegel() : spricht ? 0.35 + 0.65 * Math.abs(Math.sin(t * 12.1) * Math.sin(t * 5.3 + 0.7)) : 0;
        env = nach(env, silbe, spricht ? 26 : 9, dt);
        const an = L && L.t < L.D + 0.1 ? 1 : 0;
        // Balken
        for (let i = 0; i < N; i++) {
          const h = Math.min(i, N - i) / (N / 2),
            f = Math.abs(Math.sin(i * 2.17 + t * 9.3) * Math.sin(i * 0.61 - t * 6.1)) * (1 - 0.55 * h),
            z = env * f;
          pegel[i] = nach(pegel[i], z, z > pegel[i] ? 34 : 10, dt);
          const fort = L ? klemm(L.t / 5) : 0,
            w = -i / N * 6.2832 + 1.2,
            r = 0.070,
            H = (0.0018 + (i / N < fort && L ? 0.004 : 0) + pegel[i] * 0.058) * da;
          M.makeRotationZ(w);
          M.scale(a.set(1, 1, Math.max(H, 1e-4)));
          M.setPosition(Math.cos(w) * r, Math.sin(w) * r, 0);
          bal.setMatrixAt(i, M);
        }
        bal.instanceMatrix.needsUpdate = true;
        mb.opacity = da * 0.95;
        Tm.ring2.material.emissiveIntensity = 0.5 + 2.4 * an;
        Tm.taste.material.emissiveIntensity = 0.4 + 3 * an;
        // Schallringe vor dem Korb + laufende Welle zum Arm
        Tm.korb.localToWorld(kopf.set(0, -0.012, 0.162));
        m.updateWorldMatrix(true, false);
        m.localToWorld(kopf.set(0, -0.048, 0.160));
        const K = A.B.K;
        quer.set(1, 0, 0).applyQuaternion(K.quaternion);
        b.set(0, 1, 0).applyQuaternion(K.quaternion);
        ringe.forEach((f, i) => {
          const p = (t * 0.9 + i / 4) % 1, s = env * (1 - p) * da;
          f.visible = s > 0.02;
          if (!f.visible) return;
          const r = 0.034 + p * 0.11, Q = [];
          for (let j = 0; j < 64; j++) {
            const w = j / 63 * 6.2832;
            Q.push(new V().copy(kopf).addScaledVector(quer, Math.cos(w) * r).addScaledVector(b, Math.sin(w) * r));
          }
          f.setze(Q);
          f.U.uK.value = s * 0.9;
        });
        const z0 = kopf, z1 = a.copy(A.arm.spitze);
        z1.z += 0.055;
        mitte.lerpVectors(z0, z1, 0.40);
        mitte.z += 0.085;
        const wk = nach(this.wk || 0, L ? 1 : 0, 8, dt);
        this.wk = wk;
        wel.forEach((f, i) => {
          f.visible = wk * da > 0.02;
          if (!f.visible) return;
          const Q = [], lauf = L ? klemm(L.t * 1.6) : 1;
          for (let j = 0; j < 110; j++) {
            const s = j / 109 * lauf,
              h = Math.sin(Math.PI * Math.min(1, s * 1.02)) ** 0.8,
              y = env * 0.034 * h * (Math.sin(
                s * (58 + i * 23) - t * (17 + i * 6)
              ) * 0.6 + Math.sin(s * (23 + i * 11) - t * 11 + i) * 0.4);
            Q.push(new V().lerpVectors(z0, z1, s).addScaledVector(b, y + Math.sin(Math.PI * s) * 0.055));
          }
          f.setze(Q);
          f.U.uK.value = wk * da * (i ? 0.38 : 0.95) * (i ? env * 1.4 : 1);
        });
        a.copy(A.arm.spitze);
        a.z += 0.075;
        a.x += 0.02;
        // Scan: Kegel unter dem Greifer, gefundene Teile
        kegel = nach(kegel, scan, 8, dt);
        feld.visible = strich.visible = kegel > 0.02;
        if (feld.visible) {
          const s = A.arm.spitze, h = Math.max(0.05, s.z);
          feld.position.set(s.x, s.y, h / 2 + 0.001);
          feld.scale.set(h / 0.335, h / 0.335, h / 0.3);
          feld.rotation.z = Math.PI / 4 * 0;
          feld.material.uniforms.uK.value = kegel;
          const w = 0.12 * h / 0.335, y = Math.sin(t * 5) * w;
          strich.setze([new V(s.x - w, s.y + y, 0.003), new V(s.x + w, s.y + y, 0.003)]);
          strich.U.uK.value = kegel;
          if (scan)
            for (const n in A.teile)
              if (Math.hypot(A.teile[n].p.x - s.x, A.teile[n].p.y - s.y) < 0.10) gefunden[n] ||= t;
        }
        marken.forEach((x) => x.bild(dt, gefunden[x.n] && t - gefunden[x.n] < 6 && A.teile[x.n] !== F.teil ? da : 0));
      }
    };
  },
};

/** gesprochene Rückfrage je Objekt in der Sprache der Seite, Wort für Wort wie im Text: „Soll ich den blauen Würfel greifen?“ (m/ton/de_*, en_*) */
const FRAGE = { blau: 'frage_blau', rot: 'frage_rot', gruen: 'frage_gruen' };
export const blick = {
  zeiger: true,
  schmal: 1.1,
  rand: 0.03,
  kamera: [
    { c: [1.36, -0.12, 0.42], t: [0.70, -0.42, 0.215], f: 24, b: 0.008, fo: 0.72, s: 1.4 },
    { c: [1.58, -0.24, 0.54], t: [0.47, -0.24, 0.223], f: 36.5, b: 0.002, fo: 1.20 },
    { c: [1.58, -0.12, 0.54], t: [0.44, -0.21, 0.232], f: 35.5, b: 0.002, fo: 1.20 },
    { c: [1.55, 0, 0.53], t: [0.42, -0.18, 0.240], f: 34.5, b: 0.002, fo: 1.15 }
  ],
  ring: 5,
  schablone: true,
  async bau(A, k) {
    const P = new Auftritt(A, 5), F = A.F, B = new Ablauf(A, { frei: true }), O = new THREE.Group();
    P.innen.add(O);
    await P.lade('tobii', { in: O });
    O.position.set(-0.135, 0.195, 0.285);
    O.rotation.z = 140 * rad;
    P.spanne();
    const bl = new Blick(A, O),
      sp = new Spurbild(A),
      G = new V(0.3, 0, 0),
      Z = new V(0.3, 0, 0),
      h = new V(),
      marken = Object.fromEntries(
        ['blau', 'rot', 'gruen'].map((n) => [n, new Marke(A, k, n, { still: () => fr === n })])
      ),
      frage = k.el.querySelector('[data-frage]'),
      wort = k.el.querySelector('[data-objekt]');
    frage.setAttribute('aria-live', 'polite');
    // Ton: Der Roboter fragt, sobald der Blick des Besuchers lange genug auf einem Objekt ruht; im Selbstlauf bleibt es still
    ton.lade(A.basis, ['klick', ...Object.values(FRAGE).flatMap((n) => ['de_' + n, 'en_' + n])]);
    tonTaste(k);
    let ziel = null, zeit = 0, fr = null, frT = 0, lenk = -9, plan = 0, planT = 0, wunsch = null, nk = null;
    const schau = [[0.36, -0.05], 'gruen', [0.22, 0.05], 'rot', 'blau'];
    let eigen = false;
    const stell = (n, e) => {
      if (n !== fr || !n) for (const x in FRAGE) for (const l of ['de_', 'en_']) ton.still(l + FRAGE[x]);
      if (n && e && !eigen) ton.spiel((istEn() ? 'en_' : 'de_') + FRAGE[n], { sprache: true, laut: 1.3 });
      fr = n;
      frT = 0;
      eigen = !!(n && e);
      frage.hidden = !n;
      frage.classList.toggle('eigen', eigen);
      k.frage = frage;
      k.hol = eigen ? frage : null;
      if (n) wort.textContent = T(...GREIFEN[n]);
    }, ja = async (taste) => {
      const n = fr, S = A.schablone;
      if (!n || F.teil) return;
      stell(null);
      zeit = 0;
      S.vor = !taste;
      /* vom Start in den Ausschnitt, ein eingesetztes Teil wieder zurück */
      const wohin = S.sitzt(n) ? START[n] : SITZ[n];
      if (await B.hole(A.teile[n])) await B.lege(wohin);
      S.vor = true;
      wunsch = null;
      planT = S.fehlt().length ? 0.6 : 3;
    };
    const tipp = () => ton.wecke() && ton.spiel('klick', { laut: 0.8 });
    const nein = () => {
      stell(null);
      zeit = -0.8;
      wunsch = null;
      planT = 0.4;
    };
    for (const n of ['blau', 'rot', 'gruen']) A.griffe.neu({
      kap: k,
      name: [`${NAMEN[n][0]} ansehen`, `Look at ${NAMEN[n][1]}`],
      art: 'leer',
      mass: 64,
      ort: () => {
        const t = A.teile[n];
        return h.set(t.p.x, t.p.y, t.p.z + t.h * 0.6);
      },
      an: () => A.teile[n].da > 0.8 && A.teile[n] !== F.teil,
      klick: () => {
        tipp();
        wunsch = n;
        lenk = A.zeit;
        if (fr && fr !== n) stell(null);
      }
    });
    /* Breit steht die Frage mit Ja und Nein neben dem Bild; am Handy liegt sie weiter unten, dort zeigt sie der Untertitel (User 2026-12-27: kein Schild über dem Teil) */
    const TEILE = Object.keys(NAMEN), text = new Bildtext(A, k, fragen(TEILE));
    const s2 = A.schilder.neu({
      kap: k,
      text: ['zwei Augenkameras je Auge', 'two eye cameras per eye'],
      ort: () => O.localToWorld(h.set(0.0372, 0.005, -0.0134)),
      seite: 'r',
      still: true,
      da: () => 1 - stufe(k.u, 0.2, 0.35)
    });
    void s2;
    return {
      gruppe: P.g,
      fuehrt: true,
      teile: START,
      an: () => {
        B.an();
        stell(null);
        zeit = 0;
        plan = 0;
        planT = 0.2;
        wunsch = null;
      },
      aus: () => {
        stell(null);
      },
      tu: {
        ja: (b) => (tipp(), ja(b)),
        nein: () => (tipp(), nein()),
        ...Object.fromEntries(['blau', 'rot', 'gruen'].map((n) => ['o_' + n, () => {
          if (A.teile[n] === F.teil) return;
          tipp();
          wunsch = n;
          lenk = A.zeit;
          if (fr && fr !== n) stell(null);
        }]))
      },
      bild({ e, aktiv, dt, t }) {
        text.zeig(aktiv && !A.regie.quer ? TEILE.indexOf(fr) : -1);
        text.bild();
        P.zeige(stufe(e, 0.1, 0.8));
        const da = stufe(e, 0.6, 1);
        if (!P.g.visible) {
          bl.bild(G, 0, t);
          sp.bild(G, 0, dt);
          for (const n in marken) marken[n].bild(dt, 0);
          return;
        }
        if (aktiv) {
          B.schritt(dt, null);
          const mm = A.maus, hand = mm.da && !mm.auf && A.zeit - (mm.t ?? -9) < 3 && mm.ex > A.regie.frei.x;
          if (hand) lenk = A.zeit;
          ziel = null;
          if (hand || wunsch) {
            if (!wunsch) A.griffe.aufEbene({ clientX: mm.ex, clientY: mm.ey }, 0.01, Z) && Z.clampLength(0, 0.56);
            let d = 58;
            for (const n in A.teile) {
              const q = A.teile[n];
              if (q.da < 0.6 || q === F.teil) continue;
              const p = A.griffe.px(h.set(q.p.x, q.p.y, q.p.z + q.h * 0.6)),
                l = wunsch ? (wunsch === n ? 0 : 99) : Math.hypot(p.x - mm.ex, p.y - mm.ey);
              if (l < d) {
                d = l;
                ziel = n;
              }
            }
            if (fr && !eigen && ziel)
              stell(ziel === fr ? fr : null, true); /* Besucher übernimmt die Frage der Vorführung */
          }
          else if (F.teil || F.plan) {
            Z.copy(A.arm.spitze);
            Z.z = Math.max(0.01, Z.z - 0.03);
          } else if (!fr) {
            planT -= dt;
            if (planT < 0) {
              const S = A.schablone, offen = S.fehlt().length;
              if (!offen) S.zurueck(START);
              let s;
              do s = schau[plan++ % schau.length]; while (offen && S.sitzt(s)); // eingesetzte Teile sind erledigt
              nk = typeof s === 'string' ? s : null;
              if (!nk) Z.set(s[0], s[1], 0.005);
              planT = nk ? (plan % schau.length === 0 || plan % 3 === 1 ? 2.6 : 0.65) : 0.5;
            }
            if (nk) ziel = nk;
          } else ziel = fr;
          if (ziel) {
            const q = A.teile[ziel];
            Z.set(q.p.x, q.p.y, q.p.z + q.h * 0.72);
          }
          const el = document.activeElement;
          void el;
          const kann = ziel && !fr && !F.plan && !F.teil;
          if (kann && ziel === this.zv) zeit = Math.min(2, zeit + dt);
          else if (!kann || ziel !== this.zv) zeit = zeit < 0 ? Math.min(0, zeit + dt) : Math.max(0, zeit - dt * 5);
          this.zv = ziel;
          if (kann && zeit >= 2) {
            stell(ziel, hand || wunsch);
            zeit = 0;
            A.fluss.puls(5);
          }
          if (fr) {
            frT += dt;
            if (!eigen && A.zeit - lenk > 3.5 && A.selbst(4) && frT > 2.2)
              ja(); /* selbst ausgelöst: nur ein Ja des Besuchers zählt */
            else if (frT > 10) nein();
          }
        }
        const sprung = G.distanceTo(Z);
        G.lerp(Z, RUHIG ? 1 : 1 - Math.exp(-dt * (sprung > 0.05 ? 20 : 12)));
        const zit = RUHIG ? 0 : 0.0009;
        h.set(G.x + Math.sin(t * 31) * zit, G.y + Math.sin(t * 27 + 1) * zit, G.z);
        O.position.z = 0.285 + (RUHIG ? 0 : Math.sin(t * 0.9) * 0.002);
        const dx = G.x - 0.614, dy = G.y + 0.40;
        O.rotation.z = nach(O.rotation.z, Math.atan2(dy, dx) + Math.PI / 2, 3, dt || 1);
        O.rotation.x = nach(O.rotation.x, 0.16, 3, dt || 1);
        O.updateWorldMatrix(true, true);
        bl.bild(h.clone(), da, t);
        sp.bild(h.set(G.x, G.y, Math.max(0.003, G.z)), da * 0.8, dt);
        for (const n in marken)
          marken[n].bild(
            dt,
            aktiv && (ziel === n || fr === n) && A.teile[n] !== F.teil ? da : 0,
            fr === n ? 1 : ziel === n ? zeit / 2 : 0
          );
        void stufe;
      }
    };
  },
};

const RF = {
  fl: [319, 132, 1, 1, 0],
  fwd: [694, 132, 1, 0, 0],
  fr: [1069, 132, 1, -1, 0],
  rot_l: [319, 290.8, 0, 0, 0, 1],
  up: [1069, 290.8, 0, 0, 1],
  left: [319, 449.5, 0, 1, 0],
  right: [1069, 449.5, 0, -1, 0],
  rot_r: [319, 608.3, 0, 0, 0, -1],
  down: [1069, 608.3, 0, 0, -1],
  bl: [319, 767, -1, 1, 0],
  back: [694, 767, -1, 0, 0],
  br: [1069, 767, -1, -1, 0],
  stop: [1406, 10, 0, 0, 0, 0, 180, 52],
  home: [1299, 479, 0, 0, 0, 0, 274, 108],
  grip: [1299, 361, 0, 0, 0, 0, 274, 108]
};
const FN = {
  fl: ['Vor links', 'Forward left'],
  fwd: ['Vor, X+', 'Forward, X+'],
  fr: ['Vor rechts', 'Forward right'],
  rot_l: ['Drehen, Rz+', 'Rotate, Rz+'],
  up: ['Hoch, Z+', 'Up, Z+'],
  left: ['Links, Y+', 'Left, Y+'],
  right: ['Rechts, Y−', 'Right, Y−'],
  rot_r: ['Drehen, Rz−', 'Rotate, Rz−'],
  down: ['Runter, Z−', 'Down, Z−'],
  bl: ['Zurück links', 'Back left'],
  back: ['Zurück, X−', 'Back, X−'],
  br: ['Zurück rechts', 'Back right'],
  stop: ['STOPP', 'STOP'],
  home: ['Startposition', 'Move to the start position'],
  grip: ['Greifer an / aus', 'Gripper on / off']
};
/** Brille – Bildschirm in m (0,66-fach verkleinert wie der Monitor: rund 55 cm am Schreibtisch) */
const ABSTAND = 0.36;
export const gazeui = {
  zeiger: true,
  schmal: 1.12,
  kamera: [
    { c: [1.60, -0.64, 0.42], t: [0.80, -0.47, 0.175], f: 25, b: 0.008 },
    { c: [1.66, -0.60, 0.48], t: [0.58, -0.37, 0.225], f: 34.5, b: 0.002 },
    { c: [1.70, -0.53, 0.50], t: [0.56, -0.36, 0.225], f: 33, b: 0.002 }
  ],
  ring: 6,
  schablone: true,
  async bau(A, k) {
    const P = new Auftritt(A, 6),
      F = A.F,
      B = new Ablauf(A, { frei: true, start: { blau: START.blau } }),
      mo = await P.lade('monitor', { mass: 0.66 }),
      O = new THREE.Group();
    /* schräg zur Kamera: So steht die Brille genau auf der Achse vor der Bildmitte und verdeckt den Bildschirm trotzdem nicht */
    mo.rotation.z = 114 * rad;
    mo.position.z = 0.004;
    const s = await Schirm.lade(
      A,
      {
        mass: [0.597, 0.336],
        px: [1600, 900],
        bilder: { a: 'gaze' },
        an: { datei: 'gaze_an', feld: [0, 0, 1600, 900] },
        an2: 'gaze_aktiv',
        blick: [308, 121, 964, 765],
        kamera: 'zed'
      }
    );
    s.m.position.set(0, -0.0034, 0.3315);
    mo.add(s.m);
    for (const n in RF) {
      const r = RF[n];
      s.taste(n, [r[0], r[1], r[6] || 192, r[7] || 108]);
    }
    s.zahl(
      [210, 460, 71, 19],
      zahlenfeld(() => Math.round(F.p.z * 1000) + ' mm', { gross: 11.5, aus: 'right', grund: '#0a121e' })
    );
    // vier Marker außen an den Bildschirmecken
    const tm = await new THREE.TextureLoader().loadAsync(A.basis + 'ui/marker.webp');
    tm.colorSpace = THREE.SRGBColorSpace;
    [[-1, 1], [1, 1], [1, -1], [-1, -1]].forEach(([x, z], i) => {
      const g = new THREE.PlaneGeometry(0.038, 0.038);
      g.rotateX(Math.PI / 2);
      const uv = g.attributes.uv;
      for (let j = 0; j < 4; j++) uv.setX(j, (uv.getX(j) + i) / 4);
      const q = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tm, roughness: 0.8 }));
      q.position.set(x * 0.3135, -0.0052, 0.3315 + z * 0.1835);
      q.userData.ohneBau = true;
      mo.add(q);
    });
    const m = await P.lade('tobii', { in: O });
    O.scale.setScalar(0.72);
    /* mittig vor dem Bildschirm, Gläser zu ihm: Beide Modelle zeigen nach −y */
    mo.updateMatrix();
    O.position.set(0, -ABSTAND / mo.scale.x, 0.3315).applyMatrix4(mo.matrix);
    O.rotation.z = mo.rotation.z + Math.PI;
    P.innen.add(O);
    P.spanne();
    /* die Kamera, die das Bild im Fenster liefert */
    const bau = bauU(-0.005, ZED.ort[2] + 0.06, farbe('akzent')), kam = await stativ(A, ZED, bau);
    kam.visible = false;
    A.B.dinge.add(kam);
    P.bau.uVon.value = 0;
    const bl = new Blick(A, O),
      sp = new Spurbild(A, 5),
      ring = new Faden(48, { farbe: new THREE.Color('#ffffff'), breite: 1.8 }),
      bogen = new Faden(48, { farbe: farbe('safe'), breite: 4 });
    A.B.S.add(ring, bogen);
    const g = [790, 500], z = [790, 500], G = new V(), ex = new V(), ez = new V(), h = new V(), v = new V();
    let feld = null, zeit = 0, lenk = -9, taste = null, i = 0, planT = 0.3, plan = null, war = null, still = 0;
    const S = A.schablone;
    /** Vorführung: Welches Feld bringt die Spitze zur nächsten Station? Erst anheben, dann quer, zuletzt senken. Ein Feld gilt, bis seine Achse stimmt */
    const naechstesFeld = () => {
      const q = A.auftrag.ziel();
      if (!q) return null;
      const x = q.x - F.ziel.x, y = q.y - F.ziel.y, w = Math.hypot(x, y), rest = { fwd: x, back: -x, left: y, right: -y, up: w > 0.03 ? 0.11 - F.ziel.z : -1 };
      if (plan && rest[plan] > 0.006) return plan;
      return rest.up > 0.015 ? 'up' : w < 0.014 ? 'down' : ['fwd', 'back', 'left', 'right'].sort((a, b) => rest[b] - rest[a])[0];
    };
    const unter = (x, y) => {
      for (const n in RF) {
        const r = RF[n];
        if (x >= r[0] && y >= r[1] && x <= r[0] + (r[6] || 192) && y <= r[1] + (r[7] || 108)) return n;
      }
      return null;
    }, mitte = (n) => [RF[n][0] + (RF[n][6] || 192) / 2, RF[n][1] + (RF[n][7] || 108) / 2];
    s.knoepfe(k, Object.keys(RF).map((n) => ({
      n,
      name: FN[n],
      rect: [RF[n][0], RF[n][1], RF[n][6] || 192, RF[n][7] || 108],
      halt: (an) => {
        taste = an ? n : null;
        lenk = A.zeit;
      }
    })), true);
    return {
      gruppe: P.g,
      fuehrt: true,
      teile: B.satz,
      halt: (id, an) => {
        taste = an ? { 'x+': 'fwd', 'x-': 'back', 'y+': 'left', 'y-': 'right', 'z+': 'up', 'z-': 'down' }[id] : null;
        lenk = A.zeit;
      },
      an: () => {
        B.an();
        zeit = 0;
        i = 0;
        plan = null;
        planT = 0.4;
      },
      aus: () => {
        taste = null;
      },
      bild({ e, aktiv, dt, t }) {
        P.zeige(stufe(e, 0.1, 0.8));
        bau.uBau.value = stufe(e, 0.1, 0.8);
        kam.visible = P.g.visible;
        if (!P.g.visible) {
          bl.bild(G, 0, t);
          sp.bild(G, 0, dt);
          ring.visible = bogen.visible = false;
          return;
        }
        s.bild(dt, stufe(e, 0.62, 1));
        const da = stufe(e, 0.75, 1);
        let ein = null, dw = 0;
        if (aktiv) {
          const mm = A.maus;
          let tr = null;
          if (mm.da && !mm.auf && A.zeit - (mm.t ?? -9) < 4) tr = s.treffer(mm.ex, mm.ey);
          if (tr) lenk = A.zeit;
          if (taste) [z[0], z[1]] = mitte(taste);
          else if (tr) [z[0], z[1]] = tr;
          else if (A.zeit - lenk > (B.half ? B.geduld() : 2)) {
            B.half = false;
            S.vor = true;
            planT -= dt;
            const n = naechstesFeld();
            if (plan && n !== plan) {
              /* Ziel erreicht: Der Blick wandert zurück ins Bild, der Arm hält */
              plan = null;
              planT = S.fehlt().length ? 0.55 : 2.8;
              z[0] = 700 + (++i * 53) % 190;
              z[1] = 420 + (i * 37) % 130;
            } else if (planT < 0 && !plan) {
              if (n) {
                const q = mitte(plan = n);
                z[0] = q[0] + 12;
                z[1] = q[1] - 6;
              } else {
                if (!S.fehlt().length) S.zurueck(B.start);
                planT = 1;
              }
            }
          } else if (lenk > 0) {
            plan = null;
            z[0] = 790;
            z[1] = 500;
          } /* Blick verlässt das Feld: sofort Halt */
          const d = Math.hypot(z[0] - g[0], z[1] - g[1]), f = 1 - Math.exp(-dt * (d > 60 ? 22 : 12));
          g[0] += (z[0] - g[0]) * f;
          g[1] += (z[1] - g[1]) * f;
          const n = unter(g[0], g[1]);
          if (n !== feld) {
            feld = n;
            zeit = 0;
          } else if (n) zeit += dt;
          const bed = n === 'stop' ? 0.6 : 1.4, an = n && zeit >= bed;
          if (an && war !== n) {
            war = n;
            if (n === 'home') B.heim();
            if (n === 'grip') B.greifer();
            if (n === 'stop') {
              F.abbruch();
              still = 1;
            }
          }
          if (!an) war = null;
          for (const q in RF) s.druck(q, q === n ? 1 : 0, an ? 1 : 0);
          if (an) {
            const r = RF[n];
            if (r[2] || r[3] || r[4]) {
              ein = v.set(r[2], r[3], r[4]).normalize().multiplyScalar(0.075);
              const w = F.ziel;
              if (Math.hypot(w.x + ein.x * 0.1, w.y + ein.y * 0.1) > 0.40 || (r[2] < 0 && w.x < 0.17))
                ein = null;
            }
            dw = (r[5] || 0) * 0.5;
          }
          B.schritt(dt, ein, dw, !(A.zeit - lenk < 2));
          still = Math.max(0, still - dt);
        }
        O.updateWorldMatrix(true, true);
        s.punkt(g[0], g[1], G);
        ex.set(1, 0, 0).transformDirection(s.m.matrixWorld);
        ez.set(0, 0, 1).transformDirection(s.m.matrixWorld);
        h.copy(G);
        const dl = h.clone();
        O.worldToLocal(dl);
        bl.bild(G.clone(), da, t);
        sp.bild(G, da * 0.7, dt, [ex, ez]);
        const b0 = feld === 'stop' ? 0.6 : 1.4, q = klemm(zeit / b0), K = (r, a, b) => {
          const Q = [];
          for (let j = 0; j < 48; j++) {
            const w = a + (b - a) * j / 47;
            Q.push(new V().copy(G).addScaledVector(ex, Math.sin(w) * r).addScaledVector(ez, Math.cos(w) * r));
          }
          return Q;
        };
        ring.visible = da > 0.02;
        ring.setze(K(0.0082, 0, 6.2832));
        ring.U.uK.value = da * 0.9;
        bogen.visible = da > 0.02 && feld && q > 0.01;
        if (bogen.visible) {
          bogen.setze(K(0.0118, 0, 6.2832 * q));
          bogen.U.uK.value = da;
          bogen.U.uF.value = farbe(q >= 1 ? 'vis' : 'safe');
        }
        void sicht;
        void misch;
        void kreis;
        void uni;
        void schein;
      }
    };
  },
};
