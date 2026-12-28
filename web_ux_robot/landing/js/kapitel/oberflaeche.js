// Einmal durch die ganze Oberfläche: UX | Control Interface als großes Fenster vor der Szene. Eine simulierte Maus geht die wichtigsten Stationen durch, der Arm fährt mit; der Besucher klickt jede andere an oder bedient selbst.
// Aufgezeichnet wird mit den Skripten in __treasury__allprojects/dev_ws/vorschauen/2026-12-28-startseite-neues-kapitel-mit-der-ganzen-ux-control-interface/aufnahme (Repo ai_dev_workflow_global).
import { Ablauf } from '../ablauf.js';
import { Fenster } from '../rcu.js';
import { RUHIG, T, beiSprache, klemm, misch, rad, sanft, stufe } from '../hilfe.js';
import { Achspfeil, LABOR, V } from './helfer.js';
import { AUFBAU, EINZELN, FAHRT, RUNDGANG, STATION, TASTEN, VON_SELBST, zeigt } from './rcu_weg.js';
import { tauchen } from './rcu_tauchen.js';
import { welten } from './szenen.js';

/** Grundstellung des Arms und Plätze der Teile wie in der echten Oberfläche (m) */
const START = new V(0.2016, 0, 0.2634), BLAU = [0.300, 0.085, 0.35], ROT = [0.305, -0.080, 1.45], GRUEN = [0.350, 0.025, 0], PUNKT = [0.120, -0.250, 0.35], OBEN = [ROT[0], ROT[1], ROT[2], 0.04];
/** Fernbetrieb und Vision beginnen nach dem Assistenten: Der Würfel liegt auf dem Quader, der Arm bringt ihn zurück */
const TEILE = (n) => ({ blau: n === 10 || (n === 11 && !RUHIG) ? OBEN : BLAU, rot: ROT, gruen: GRUEN });
/** Unter dieser Breite (px) ist die ganze Oberfläche nicht mehr lesbar: Das Fenster füllt dann seinen Platz, das Bild folgt der Maus */
const ENG = 600;
const JOG = 0.055, SAETZE = ['Setz den Würfel auf den Quader', 'Put the cube on the block'], ENDE = RUNDGANG.ende;
/* Die Regie bremst am Ende eines Kapitels ab (regie.js, ablauf): Anteil v des Kapitels ↔ Sekunden des Rundgangs, damit er bis zuletzt im gleichen Tempo läuft */
const X0 = 0.88 / 9, C0 = 0.12 / 9, LANG = 1 - X0 + Math.log((X0 + C0) / C0) / 9, DAUER = ENDE / LANG;
const zeitBei = (v) => DAUER * (v <= 1 - X0 ? v : 1 - X0 + Math.log((X0 + C0) / (Math.max(0, 1 - v) + C0)) / 9);
const anteilBei = (t) => (t / DAUER <= 1 - X0 ? t / DAUER : 1 - ((X0 + C0) * Math.exp(-9 * (t / DAUER - 1 + X0)) - C0));

export const rcu = {
  raum: LABOR,
  ohneKlein: true,
  ohneDreh: true,
  ohnePerson: true, // sie stünde genau im Blick der Oberfläche
  dauer: DAUER,
  kamera: [{ c: [-0.72, -1.02, 0.4635], t: [0, 0, 0.2435], f: 42, b: 0, hub: 0 }],
  async bau(A, k) {
    await welten(A).bereit('raum');
    const F = new Fenster(A), arm = A.F, L = new Ablauf(A, { frei: true, tempo: 0.26 }), pfeil = new Achspfeil(A), z = new V(), still = new V(), R = A.regie, G = F.leiste, tasten = [...k.el.querySelectorAll('[data-tu="station"]')];
    await F.lade();
    F.el.classList.toggle('rcu-still', RUHIG);
    /* lauf = RUNDGANG (Zeit aus dem Kapitel) oder eine einzelne Station (eigene uhr, das Kapitel wartet) · hand = der Besucher bedient · n = Station
       Schmal scrollt der Text unter dem Bild durch: Dort läuft auch der Rundgang nach der uhr */
    let lauf = RUNDGANG, uhr = 0, ab = 0, breit = R.quer, hand = false, halt = false, t = -1, n = -1, faehrt = null, maus = [1240, 640], von = maus, ev = null, taste = null, jog = null, satz = '';
    const einzeln = () => lauf !== RUNDGANG, frei = () => hand && !einzeln(), name = (i) => tasten[i].querySelector('b').textContent;

    /* ---------- Arm ---------- */
    const fahre = (liste) => arm.fahre(liste);
    const FAHRTEN = {
      heim: () => fahre([{ p: START, w: 0, tempo: 0.25 }]),
      ueber: () => { const p = L.auf(A.teile.blau); return fahre([{ p: p.clone().setZ(0.15), w: BLAU[2], tempo: 0.28 }, { p, tempo: 0.16 }]); },
      nimm: () => { arm.greife(A.teile.blau); return null; },
      punkt: () => fahre([{ p: arm.p.clone().setZ(0.186), tempo: 0.28 }, { p: new V(PUNKT[0], PUNKT[1], 0.186), w: 0, tempo: 0.28 }]),
      stell: () => (arm.teil ? L.lege(BLAU) : null),
      hole: () => L.hole(A.teile.blau, 0.3),
      auf: () => L.lege(OBEN, 0.3),
      zurueck: async () => A.teile.blau.p.z > 0.01 && (await L.hole(A.teile.blau, 0.4)) && L.lege(BLAU, 0.4),
      kreise: () => fahre([[0.30, -0.12, 0.24], [0.33, 0.10, 0.20], [0.24, 0.14, 0.30], [0.30, -0.12, 0.24], [0.33, 0.10, 0.20]].map((p) => ({ p: new V(...p), w: 0, tempo: 0.2 })))
    };
    const starte = (was) => {
      const f = faehrt = FAHRTEN[was]() || null;
      f?.then(() => { if (faehrt === f) faehrt = null; });
    };
    const stopp = (an) => { if (arm.stopp !== an) A.stopp(an); };
    /** Nach einem Sprung: Teile und Arm so, wie die Station beginnt */
    const stelle = (i) => {
      faehrt = null;
      arm.abbruch();
      A.ordne(TEILE(i));
      stopp(false);
      starte('heim');
    };

    /* ---------- Zeit ---------- */
    const vonU = () => { const a = k.u0 || 0, b = 1 - 0.004 / (k.xb - k.xa); return klemm((k.u - a) / (b - a)); };
    /** Rundgang zur Sekunde s */
    const springe = (s) => {
      const g = misch(R.anf(k.i), R.end(k.i), klemm(anteilBei(s)));
      if (R.quer) R.weiter = { i: k.i, von: g, nach: g, ziel: g, t: 1, dauer: 1.4, spiel: 0 };
      uhr = s;
      A.schmutz = true;
    };
    /** Station i einzeln ab Sekunde s abspielen */
    const spiele = (i, s = 0) => {
      lauf = EINZELN[i];
      uhr = t = RUHIG ? zeigt(lauf) : s;
      if (RUHIG) t = -1;
      ab = vonU();
      satz = '';
      F.el.classList.remove('selbst');
    };
    /** Zur Station i: Sie läuft im Rundgang oder einzeln, danach geht der Rundgang bei der nächsten weiter */
    const geh = (i) => {
      const j = VON_SELBST.indexOf(i);
      hand = halt = false;
      stelle(i);
      if (j < 0 || RUHIG) spiele(i);
      else rund(j);
      zeigLeiste();
    };
    const rund = (j) => {
      lauf = RUNDGANG;
      F.el.classList.remove('selbst');
      springe(RUNDGANG.S[j]);
      t = RUNDGANG.S[j] - 0.001; // kurz davor: Sonst fiele aus, was der Arm gleich zu Beginn tut
    };
    const nimm = () => {
      if (hand || F.eng) return;
      hand = true;
      halt = false;
      lauf = RUNDGANG;
      F.el.classList.add('selbst');
      F.hol(null);
      F.N.leiste(false);
      F.N.druecke(null);
      F.N.schwebe(null);
      zeigLeiste();
    };
    const zeigLeiste = () => {
      G.spiel.setAttribute('aria-pressed', String(halt || hand));
      G.spiel.querySelector('span').textContent = hand ? T('Rundgang fortsetzen', 'Resume the tour') : halt ? T('Weiter', 'Resume') : T('Anhalten', 'Pause');
      G.selbst.querySelector('span').textContent = T('Selbst bedienen', 'Operate it yourself');
      G.selbst.setAttribute('aria-pressed', String(hand));
    };
    const zeigStation = (i) => {
      if (i === n) return;
      n = i;
      tasten.forEach((b, j) => b.setAttribute('aria-pressed', String(j === i)));
    };
    G.spiel.addEventListener('click', () => {
      A.beruehrt();
      if (hand) geh(Math.max(0, n));
      else if (!einzeln() && t >= ENDE - 0.05) geh(VON_SELBST[0]);
      else halt = !halt;
      zeigLeiste();
    });
    G.selbst.addEventListener('click', () => { A.beruehrt(); hand ? geh(Math.max(0, n)) : nimm(); });
    G.weg.append(...VON_SELBST.map((i, j) => {
      const s = document.createElement('button');
      s.type = 'button';
      s.style.flexGrow = ((RUNDGANG.S[j + 1] ?? ENDE) - RUNDGANG.S[j]).toFixed(2);
      s.addEventListener('click', () => tasten[i].click());
      beiSprache(() => { s.title = name(i); s.setAttribute('aria-label', name(i)); });
      return s;
    }));

    /* ---------- Besucher bedient ---------- */
    const passt = (el, sel) => {
      const i = sel.lastIndexOf('|'), [s, w] = i > 0 ? [sel.slice(0, i), sel.slice(i + 1)] : [sel], q = el.closest(s);
      return q && (!w || new RegExp('^\\s*(?:' + w.replaceAll('/', '|') + ')', 'i').test(q.textContent)) ? q : null;
    };
    const setze = (zu) => {
      F.N.setze(zu);
      stopp(zu === 'notaus');
      if (STATION[zu] != null) zeigStation(STATION[zu]);
      else if (zu.startsWith('teach')) zeigStation(8);
      else if (zu.startsWith('assist')) zeigStation(9);
    };
    const taster = (el) => Object.keys(FAHRT).find((s) => el.closest(s));
    /** Tasten, die ein Stück der Vorführung auslösen: Der Arm fährt, danach bedient wieder der Besucher */
    const STUECK = [['#btn-vla-send, #vla-input', 9, (e) => e.art === 'tippe'], ['#btn-vla-execute', 9, (e) => e.was === 'assist_lauf1'], ['.settings-pill|Abspielen/Play', 8, (e) => e.was === 'teach_lauf0']];
    let drin = false, klappt = 0; // Maus über der Bereichsleiste
    const bei = {
      runter(el) {
        nimm();
        A.beruehrt();
        const f = taster(el);
        if (!f || arm.stopp || einzeln()) return;
        taste = new V(...FAHRT[f]);
        arm.abbruch();
        F.N.druecke(f);
        zeigStation(6);
        satz = T('Der Roboter fährt, solange du die Taste hältst.', 'The robot moves for as long as you hold the button.');
      },
      hoch() {
        taste = null;
        F.N.druecke(null);
      },
      klick(el) {
        if (einzeln() || taster(el)) return;
        const s = STUECK.find(([sel]) => passt(el, sel));
        if (s) {
          if (s[1] === 8) stelle(8);
          return spiele(s[1], EINZELN[s[1]].P.find(s[2]).t + 0.01);
        }
        const e = TASTEN.find(([sel]) => passt(el, sel));
        if (e) {
          satz = '';
          return setze(F.N.stand === e[1] ? 'basis' : e[1]);
        }
        if (!el.closest('button, a, input, select, [role=button]')) return;
        F.N.zeigAktive();
        satz = T('Diese Taste zeigt hier nur ihren Platz. Die leuchtenden gehen.', 'This button only shows its place here. The glowing ones work.');
      },
      ueber(el) {
        const an = !!el?.closest('#area-rail');
        if (an === drin) return;
        drin = an;
        clearTimeout(klappt);
        klappt = setTimeout(() => frei() && F.N.leiste(an), an ? 120 : 1500); // Zeiten der echten Oberfläche (areas.js)
      }
    };
    F.neu = (N) => {
      N.bei = bei;
      N.aktiv([...TASTEN.map(([s]) => s), ...Object.keys(FAHRT), ...STUECK.map(([s]) => s)]);
    };
    F.neu(F.N);

    /* ---------- je Bild ---------- */
    const rahmen = (f = R.frei) => {
      const kopf = 34, rand = R.quer ? 6 : 0, { unten } = F, oben = Math.max(f.y, (R.kopf || 0) + (R.quer ? 8 : 0)), hoch = f.y + f.h - oben - rand, w = Math.min(f.w - 12, (hoch - kopf - unten) * 16 / 9), h = w * 9 / 16;
      if (w < ENG) return { x: Math.round(f.x + rand), y: Math.round(oben + kopf), w: Math.round(f.w - 2 * rand), h: Math.round(hoch - kopf - unten), eng: true };
      return { x: Math.round(f.x + (f.w - w) / 2), y: Math.round(oben + kopf + (hoch - kopf - unten - h) / 2), w: Math.round(w), h: Math.round(h) };
    };
    const zeige = (jetzt, dt) => {
      const { P, S, wer } = lauf, N = F.N, weit = jetzt - t, i = wer[Math.max(0, S.findLastIndex((s) => s <= jetzt))], sprung = weit < 0 || weit > 0.4;
      if (sprung && jetzt > 0.2) stelle(i);
      const warte = !sprung && faehrt && P.find((e) => e.art === 'bis' && e.t > t && e.t <= jetzt);
      if (warte) jetzt = warte.t - 0.001; // bei wenigen Bildern je Sekunde ginge ein Bild sonst über die Wartestelle hinweg, und die nächste Fahrt begänne zu früh
      jog = null;
      let zu = 'basis', leiste = false, bild = null, m = null, auf = null, druck = false, tippt = null;
      for (const e of P) {
        if (e.t > jetzt) break;
        if (!sprung && e.t > t) {
          if (e.art === 'arm') starte(e.was);
          else if (e.art === 'klick' && e.n === 17) stopp(e.was === 'notaus');
        }
        if (e.art === 'zustand') zu = e.was;
        else if (e.art === 'klick') {
          druck = jetzt < e.t + 0.16;
          if (jetzt >= e.t + 0.1) zu = e.was;
        } else if (e.art === 'halt') {
          druck = jetzt < e.b;
          zu = druck ? e.was : 'basis';
          if (druck) jog = e.v;
          if (druck && dt && !sprung) arm.folge(z.copy(arm.ziel).addScaledVector(new V(...e.v), JOG * dt), 0);
        } else if (e.art === 'leiste') leiste = e.was;
        else if (e.art === 'bild') bild = e;
        else if (e.art === 'maus') { m = e; auf = jetzt >= e.b - 0.08 ? e.was : null; }
        else if (e.art === 'tippe') tippt = e;
      }
      if (N.stand !== zu) N.setze(zu);
      if (!!N.auf !== leiste) N.leiste(leiste);
      if (F.eng && bild?.v === 'szene') F.hol(N.l, true);
      else F.hol(F.eng && Array.isArray(bild?.v) ? bild.v : bild?.was, !bild || bild.v === 'ganz');
      if (tippt && zu === 'assist') N.schreibe(T(...SAETZE).slice(0, Math.ceil(T(...SAETZE).length * klemm((jetzt - tippt.t) / tippt.d))));
      if (m) {
        if (ev !== m) {
          von = maus;
          ev = m;
        }
        N.hole(m.was);
        const q = m.was[0] === '@' ? F.punkt(A.teile.rot.p.x, A.teile.rot.p.y, 0.035) : N.ort(m.was);
        if (q) {
          F.hin(...q);
          const x = klemm((jetzt - m.t) / m.d), s = sanft(x), dx = q[0] - von[0], dy = q[1] - von[1], bogen = Math.sin(Math.PI * s) * Math.min(46, Math.hypot(dx, dy) * 0.08), l = Math.hypot(dx, dy) || 1;
          maus = [von[0] + dx * s - dy / l * bogen, von[1] + dy * s + dx / l * bogen];
        }
      }
      if (auf !== N.ueberW) {
        N.ueberW = auf;
        N.schwebe(auf?.[0] === '@' ? null : auf);
      }
      if (druck !== F.druck) {
        F.druck = druck;
        N.druecke(druck && auf?.[0] !== '@' ? auf : null);
        F.maus.classList.toggle('unten', druck);
        if (druck) F.tipp();
      }
      zeigStation(i);
      t = jetzt;
    };
    /** Die Maus wartet, bis der Arm angekommen ist */
    const wartet = () => !!faehrt && lauf.P.some((e) => e.art === 'bis' && e.t <= t + 0.02 && e.t > t - 0.2);
    /** Nach eigener Uhr; wer das Kapitel in der breiten Ansicht selbst weiterbewegt, ist wieder im Rundgang */
    const laufUhr = (d) => {
      if (!RUHIG && !halt && !A.pause && !wartet()) uhr = Math.min(uhr + d, lauf.ende);
      if (uhr < 0.6) ab = vonU(); // die Seite rollt nach dem Klick noch aus
      if (R.quer && !hand && !RUHIG && Math.abs(vonU() - ab) > 0.02) lauf = RUNDGANG;
      else if (uhr < lauf.ende || !einzeln()) return zeige(uhr, d);
      else if (hand) {
        lauf = RUNDGANG;
        F.el.classList.add('selbst');
      } else rund(VON_SELBST.findIndex((i) => i > n));
    };
    const flug = tauchen(A, k, F, () => R.kap[k.i - 1]?.o?.schirm?.m, rahmen);
    zeigLeiste();
    beiSprache(zeigLeiste);
    return {
      fuehrt: true,
      teile: TEILE(0),
      fenster: F,
      rundgang: { S: RUNDGANG.S, ende: ENDE, geh, springe, bei, get t() { return einzeln() ? uhr : t; }, get n() { return n; }, get art() { return hand ? 'hand' : einzeln() ? 'einzeln' : 'rund'; } },
      haelt: () => hand || einzeln() || halt || wartet(),
      tu: { station: (b) => geh(+b.dataset.n) },
      an: () => {
        t = -1;
        uhr = 0;
        L.an();
        starte('heim');
        if (RUHIG) spiele(VON_SELBST[0]);
        if (flug.an) springe(AUFBAU - 0.3); // die Oberfläche steht schon da
      },
      aus: () => {
        hand = halt = false;
        lauf = RUNDGANG;
        faehrt = taste = null;
        F.el.classList.remove('selbst');
        zeigLeiste();
      },
      bild({ e, dt, aktiv }) {
        const auf = flug.an ? flug.auf : stufe(e, 0.45, 0.95), N = F.N, d = Math.min(dt, 0.05);
        F.zeig(auf);
        if (frei()) jog = taste?.toArray();
        pfeil.bild(dt, jog ? z.set(...jog) : still, !!jog && aktiv);
        if (auf <= 0 || !N) return;
        F.lage(rahmen());
        if (breit !== R.quer) {
          breit = R.quer;
          if (!einzeln()) breit ? springe(t) : (uhr = Math.max(0, t));
        }
        if (aktiv) {
          if (hand && F.eng) geh(Math.max(0, n));
          if (frei()) {
            if (taste && dt) arm.folge(z.copy(arm.ziel).addScaledVector(taste, JOG * 1.3 * d), 0);
          } else if (einzeln() || !breit) laufUhr(d);
          else zeige(zeitBei(vonU()), dt);
        }
        const baut = einzeln() || hand || flug.an ? 1 : klemm(t / (AUFBAU - 0.4));
        N.aufbau(auf * baut);
        N.werte(arm.p.x * 1e3, arm.p.y * 1e3, arm.p.z * 1e3, arm.q.map((q) => q / rad));
        N.teile([A.teile.blau, A.teile.rot, A.teile.gruen].map(({ p }) => [p.x * 1e3, p.y * 1e3, 30 + p.z * 1e3]), arm.p.toArray().map((v) => v * 1e3)); // 30 mm = Greifhöhe
        F.maus.style.setProperty('--zeiger', frei() ? 0 : einzeln() ? 1 : klemm((t - AUFBAU + 0.6) / 0.4));
        F.zeige(...maus);
        F.schritt(d, RUHIG);
        F.kamera(A.B.K, flug.an ? 1 : sanft(klemm(e)));
        const i = Math.max(0, n), wort = `<b>${name(i)}</b> ${hand && satz || T(tasten[i].dataset.satz, tasten[i].dataset.satzEn)}`;
        if (G.wort !== wort) G.text.innerHTML = G.wort = wort;
        VON_SELBST.forEach((q, j) => {
          const s = G.weg.children[j], w = (einzeln() || hand ? +(q <= n) : klemm((t - RUNDGANG.S[j]) / ((RUNDGANG.S[j + 1] ?? ENDE) - RUNDGANG.S[j]))).toFixed(3);
          if (s.w !== w) s.style.setProperty('--w', s.w = w);
        });
      }
    };
  }
};
