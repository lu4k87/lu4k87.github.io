// Mensch im Digital Twin: Übergabe, Blick (Eye-Tracking-Brille), Sprache und Annäherung mit der HCI-Figur; danach der Guide
import * as THREE from 'three';
import { farbe, uni } from '../buehne.js';
import { Faden, kreis } from '../faden.js';
import { klemm, stufe, nach, misch, T, istEn, RUHIG } from '../hilfe.js';
import { V, schein, Bildtext, fragen, Marke, Spurbild, Worte, NAMEN, LABOR, tonTaste } from './helfer.js';
import { Tisch, HEIMAT, UEB, VOR, ablage, oben, ueber, warteBis } from './tisch.js';
import { Ablauf } from '../ablauf.js';
import { welten, warte, Lauf } from './szenen.js';
import { netz } from './sicher.js';
import { SAGT, KLANG } from './steuer3.js';
import { ton } from '../ton.js';
import { Schirm, textur } from '../schirm.js';
import { ladeModell, LAPTOP } from '../modell.js';
import { bauU, rund, walze } from '../teile.js';
import { person, BODEN, PLATZ } from '../figur/person.js';
/** Radius des runden Tischs um den Roboter (gebacken in raum.bin, tools/landing/rundtisch.mjs) */
const TISCH = 0.54, ZONE = { stopp: 0.45, langsam: 0.78, frei: 1.10 };
const ZUG = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18M3 12h18M9.5 5.5 12 3l2.5 2.5M9.5 18.5 12 21l2.5-2.5M5.5 9.5 3 12l2.5 2.5M18.5 9.5 21 12l-2.5 2.5"/></svg>';
/** Zustand der Ablauf-Tasten im Text */
const tasten = (k, wahl) => {
  for (const b of k.el.querySelectorAll('[data-tu]'))
    b.setAttribute('aria-pressed', String(b.dataset.tu === wahl || b.dataset.n === String(wahl)));
};

// ── 3D-Figur ──
export const BLICK = 1;
const SPRACHE = 2, NAH = 3;
/** So lange muss der Blick auf einem Teil ruhen, bis die Frage kommt (s, wie gaze_grasp_routine) · Aufnahme je Tastendruck (s) */
export const RUHT = 2;
const AUFNAHME = 5;
/** Phasen der Blickauswahl: ansehen, Blick ruht, die KI fragt, nach dem Ja greift der Arm, gegriffen */
export const ANSEHEN = 0, HAELT = 1, FRAGT = 2, GREIFT = 3, FERTIG = 4;
export const sekunden = (x) => x.toFixed(1).replace('.', istEn() ? '.' : ',') + ' s';
const schreib = (s, text) => { if (s.t.textContent !== text) s.t.textContent = text; };
const MIKRO = [0.40, 0.18, 0.004], BEFEHLE = ['s_scan', 's_zu', 's_start'];
export const figur = {
  raum: LABOR,
  ohneKlein: true,
  zeile: true,
  kamera: [
    { c: [1.42, -1.62, 0.78], t: [0.20, 0.26, 0.34], f: 42, b: 0.013, hub: 0.0 },
    { c: [1.06, -1.28, 0.72], t: [0.27, 0.24, 0.40], f: 42, b: 0.006 },
    { c: [1.10, -1.30, 0.66], t: [0.31, 0.26, 0.40], f: 42, b: 0.006 },
    { c: [1.95, -1.75, 1.25], t: [0.48, 0.36, 0.0], f: 50, b: 0 }
  ],
  /** folge: diese Abläufe laufen im Kapitel nacheinander (Übergabe, Blick, Sprache, Annäherung) · saetze: Untertitel für die Zeit, in der niemand fragt (blick.satz) */
  async bau(A, k, folge = [0, BLICK, SPRACHE, NAH], saetze = []) {
    await welten(A).bereit('raum');
    const P = await person(A), F = A.F, am = new Tisch(A, k, P), hand = am.hand, sage = (...x) => am.sage(...x), mk = new Marke(A, k, 'blau', { ohneName: true });
    let modus = -1, wahl = null, wahlU = 0, teilWahl = null, gemeint = null, an = false, ende = 0;
    const heim = () => am.heim();
    const WEG = new V(0.24, -0.16, 0.30);
    /** Übergabe und Rückgabe */
    const uebergabe = async (da) => {
      const t = A.teile.blau;
      if (t.da < 0.95 || t.wohin) return warte(A, 0.15, da);
      if (P.weg) return warte(A, 0.2, da);
      const auf = oben(t), o = auf.clone().setZ(0.24), u = ablage(t), uo = ueber(UEB);
      P.schau(t.p.clone());
      if (!await F.fahre([
        { p: o, w: t.w, tempo: 0.34 },
        { p: auf, tempo: 0.17, tu: () => F.greife(t), warte: 0.2 },
        { p: o, tempo: 0.26 }
      ]) ||
        !da())
        return;
      P.schau(UEB);
      await warte(A, 0.6, da);
      if (!da()) return;
      P.beugeSoll = VOR;
      P.empfange('blau', hand);
      if (!await F.fahre([{ p: uo, w: 0, tempo: 0.25 }]) || !da()) return;
      await warteBis(A, () => P.handDa(), 2.5, da);
      if (!da() || !await F.fahre([{
        p: u,
        tempo: 0.07,
        tu: () => {
          F.loese();
          P.nimm(t);
        },
        warte: 0.35
      }, { p: uo, tempo: 0.16 }]) || !da()) return;
      F.fahre([{ p: WEG, w: 0, tempo: 0.26 }]);
      P.auf = false;
      am.nah = 1;
      P.beugeSoll = 0.05;
      P.schau(() => t.m.position);
      await warte(A, 3.2, da);
      if (!da()) return;
      am.nah = 0;
      P.auf = true;
      P.beugeSoll = VOR;
      P.schau(() => A.arm.spitze);
      await warte(A, 1.3, da);
      if (!da()) return;
      const zu = () => new V(t.m.position.x, t.m.position.y, t.m.position.z + t.h + 0.001);
      if (!await F.fahre([{ p: ueber(zu()), w: 0, tempo: 0.27 }]) || !da() || !await F.fahre([{
        p: zu(),
        tempo: 0.07,
        tu: () => {
          P.gib();
          F.greife(t);
        },
        warte: 0.3
      }, { p: uo, tempo: 0.16 }]) || !da()) return;
      const [x, y, w] = HEIMAT.blau, z = new V(x, y, t.h + 0.002);
      P.schau(z);
      P.ruhe();
      if (!await F.fahre([{ p: z.clone().setZ(0.24), w, tempo: 0.28 }, {
        p: z,
        tempo: 0.15,
        tu: () => {
          t.p.set(x, y, 0);
          F.loese();
          t.p.z = 0;
        },
        warte: 0.18
      }, { p: z.clone().setZ(0.22), tempo: 0.24 }]) || !da()) return;
      await warte(A, 1.0, da);
    };
    // Blick: Wer ein Teil 2 s ansieht, wird gefragt; erst das gesprochene Ja lässt den Arm greifen
    const brille = await P.holeBrille(),
      strahl = [-1, 1].map(() => {
        const f = new Faden(2, { farbe: farbe('akzent'), breite: 2.6, schweif: 0.09, grundk: 0.85, scharf: true });
        A.B.S.add(f);
        return f;
      }),
      spur = new Spurbild(A, 5),
      auge = new V(),
      von = new V(),
      dauer = A.schilder.neu({
        kap: k,
        text: [''],
        still: true,
        rang: 2,
        art: 'stark dauer',
        seite: 'l',
        schmal: 'o',
        ort: () => {
          const t = A.teile[gemeint || 'blau'];
          return A.regie.quer ? np2.set(t.p.x + 0.03, t.p.y - 0.085, t.p.z) : np2.set(t.p.x, t.p.y, t.p.z + t.h + 0.02);
        },
        da: () => dauerK
      });
    dauer.t.removeAttribute('data-en');
    let zn = 0, ruht = 0, gefragt = false, blickK = 0, dauerK = 0;
    /** Ablauf für das Brillenfenster (blickbild.js) · zeiten: Dauer je Schritt (s) · ring: großer Zählring am Teil statt des Fensters */
    const blick = { phase: ANSEHEN, teil: null, ort: new V(0.27, 0, 0), ruht: 0, seit: 0, gefragt: false, zeiten: [], ring: false, satz: -1 }, weiter = (p) => {
      if (p === ANSEHEN) blick.zeiten = [];
      else blick.zeiten[p - 1] = A.zeit - blick.seit;
      blick.phase = p;
      blick.seit = A.zeit;
    };
    /* Die Frage steht als Untertitel unten im Bild: am Arm lag sie über Arm und Person (User 2026-12-27) */
    const REIHE = ['rot', 'gruen', 'blau'], text = new Bildtext(A, k, [...saetze, ...fragen(REIHE)]);
    const zuTeil = (n) => {
      const t = A.teile[n];
      return new V(t.p.x, t.p.y, t.p.z + t.h * 0.7);
    }, schauen = async (da) => {
      const wunsch = teilWahl, n = wunsch || REIHE[zn++ % 3], t = A.teile[n];
      teilWahl = null;
      weiter(ANSEHEN);
      if (t.da < 0.95 || t.wohin || P.weg || brille.k < 0.98) {
        if (wunsch) teilWahl = wunsch;
        else zn--;
        return warte(A, 0.15, da);
      }
      F.fahre([{ p: WEG, w: 0, tempo: 0.34 }]);
      if (!wunsch) { // erst umsehen: Ein kurzer Blick löst nichts aus
        P.schau(zuTeil(REIHE[zn % 3]));
        await warte(A, 0.9, da);
        if (!da()) return;
      }
      P.schau(zuTeil(n));
      await warte(A, 0.35, da);
      if (!da()) return;
      gemeint = n;
      await warteBis(A, () => ruht >= RUHT, RUHT + 1, da);
      if (!da()) return;
      gefragt = true;
      weiter(FRAGT);
      A.fluss.puls(5);
      await warte(A, 1.5, da);
      if (!da()) return;
      weiter(GREIFT);
      await warte(A, sage(T('„Ja“', '“Yes”')) + 0.5, da);
      if (!da()) return;
      gefragt = false;
      const auf = oben(t), o = auf.clone().setZ(0.22), x = t.p.x, y = t.p.y, w = t.w;
      if (!await F.fahre([{ p: o, w, tempo: 0.34 }, { p: auf, tempo: 0.17, tu: () => F.greife(t), warte: 0.2 }]) ||
        !da())
        return;
      weiter(FERTIG);
      gemeint = null;
      P.schau(() => A.arm.spitze);
      if (!await F.fahre([{ p: o, tempo: 0.2, warte: 0.9 }, {
        p: auf,
        tempo: 0.14,
        tu: () => {
          t.p.set(x, y, 0);
          F.loese();
          t.p.z = 0;
        },
        warte: 0.18
      }, { p: o, tempo: 0.24 }]) || !da()) return;
      await warte(A, 0.7, da);
    };
    // Sprache: Tischmikrofon hört fünf Sekunden zu; dieselben Befehle und Aufnahmen wie im Kapitel „Sprache“
    const mBau = bauU(0, 0.12, farbe('akzent')), mik = await ladeModell(A.basis + 'geraete/mikro', { bau: mBau });
    mik.position.set(...MIKRO);
    mik.rotation.z = 160 * Math.PI / 180;
    mik.visible = false;
    A.B.S.add(mik);
    {
      const x = new THREE.Box3().setFromObject(mik);
      mBau.uVon.value = x.min.z - 0.004;
      mBau.uBis.value = x.max.z + 0.004;
    }
    const mitte = new V(MIKRO[0], MIKRO[1], 0.002),
      kopfM = new V(MIKRO[0], MIKRO[1], mBau.uBis.value - 0.01),
      hoerRing = new Faden(72, { farbe: farbe('akzent'), breite: 1.6 }),
      hoerZeit = new Faden(72, { farbe: farbe('akzent'), breite: 4 }),
      befehl = new Worte(A, k, { ort: () => np2.set(MIKRO[0] + 0.05, MIKRO[1], 0.05), seite: 'r', schmal: 'u' }),
      funde = REIHE.map((n) => new Marke(A, k, n, { farbe: 'vis' }));
    befehl.S.el.classList.add('fest');
    A.B.S.add(hoerRing, hoerZeit);
    ton.lade(A.basis, ['klick', ...BEFEHLE.flatMap((n) => [KLANG[n][1], 'de_' + KLANG[n][0], 'en_' + KLANG[n][0]]).filter(Boolean)]);
    tonTaste(k);
    let si = 0, hoert = 0, hoerT = 0, hoerK = 0, mikK = 0, befehlAn = 0, hoerbar = 0, sucht = false, gefunden = {};
    const TUN = {
      s_scan: async () => {
        gefunden = {};
        sucht = true;
        await F.fahre([
          { p: new V(0.25, -0.20, 0.335), w: 0, tempo: 0.34 },
          { p: new V(0.27, 0.0, 0.345), w: 0, tempo: 0.14 },
          { p: new V(0.22, 0.20, 0.335), w: 0, tempo: 0.14, warte: 0.2 }
        ]);
        sucht = false;
      },
      s_zu: async () => {
        const t = A.teile.blau, auf = oben(t), o = auf.clone().setZ(0.22);
        await F.fahre([
          { p: o, w: t.w, tempo: 0.3 },
          { p: auf, tempo: 0.17, tu: () => F.greife(t), warte: 0.2 },
          { p: o, tempo: 0.2 }
        ]);
      },
      s_start: () => F.fahre([{ p: new V(0.27, 0, 0.26), w: 0, tempo: 0.3 }])
    }, sprechen = async (da) => {
      if (P.weg || mikK < 0.98 || A.teile.blau.da < 0.95 || A.teile.blau.wohin) return warte(A, 0.15, da);
      const n = BEFEHLE[si++ % BEFEHLE.length];
      P.schau(kopfM);
      hoerT = 0;
      hoert = 1;
      const an = hoerbar > 0 && ton.wecke() && ton.spiel('klick', { laut: 0.8 });
      await warte(A, 0.7, da);
      if (!da()) return;
      P.schau(() => A.arm.spitze); // zum Arm sprechen: Gesicht und Lippen bleiben sichtbar
      const laut = an ? ton.spiel((istEn() ? 'en_' : 'de_') + KLANG[n][0], { nach: 0.22, sprache: true, laut: 1.3 }) : 0;
      if (hoerbar) hoerbar--;
      await warte(A, sage(T(SAGT[n][0], SAGT[n][1]), laut) + 0.15, da);
      if (!da()) return;
      hoert = 0;
      befehl.setze(T(SAGT[n][2], SAGT[n][3]));
      befehl.bis(9);
      befehlAn = 1;
      A.fluss.puls();
      await warte(A, 0.5, da);
      if (!da()) return;
      if (laut && KLANG[n][1]) ton.spiel(KLANG[n][1], { laut: 0.8 });
      await TUN[n]();
      if (!da()) return;
      await warte(A, 0.9, da);
      befehlAn = 0;
      if (!da() || si % BEFEHLE.length) return;
      const t = F.teil;
      if (t) {
        F.loese();
        t.nach(...HEIMAT.blau);
      }
      gefunden = {};
      await warte(A, 1.2, da);
    };
    /** Annäherung: Tempo folgt dem Abstand */
    const L = new Ablauf(A, { orte: [HEIMAT.blau, [0.33, 0.10, 0.6]], tempo: 0.34, pause: 0.35 }),
      REIN = new V(0.225, 0.30, 0.125);
    let tempo = 1, zone = 2, dist = 0.72, zk = 0;
    const annaehern = async (da) => {
      if (P.zug || A.zeit - losgelassen < 3) return warte(A, 0.3, da);
      P.schau(null);
      if (!await P.geh(0.98, 1.04, -0.4) || !da()) return;
      P.schau(() => A.arm.spitze);
      await warte(A, 2.4, da);
      if (!da() || P.zug || !await P.geh(PLATZ.x, PLATZ.y, 0) || !da()) return;
      await warte(A, 1.8, da);
      if (!da() || P.zug) return;
      P.beugeSoll = 0.26;
      P.arm('Right', 'rein', REIN);
      await warte(A, 3.8, da);
      P.arm('Right', null);
      P.beugeSoll = 0;
      await warte(A, 1.9, da);
    };
    const ring = (z, tisch) => {
      const m = schein(
        new THREE.CircleGeometry(1.12, 128),
        `float r=length(p.xy), w=fwidth(r)*1.2; ${tisch ? `if(r>${TISCH.toFixed(3)}) discard;` : ''} int i=r<.45?0:r<.78?1:2; float a0=i==0?0.:i==1?.45:.78,a1=i==0?.45:i==1?.78:1.1,t=clamp((r-a0)/(a1-a0),0.,1.); float hit=i==uAn?1.:0.; c=i==0?uS:i==1?uL:uF; a=(.05+.14*hit+(.16+.26*hit)*pow(t,3.))*step(r,1.1)+smoothstep(w*1.4,0.,abs(r-a1))*(.55+.45*hit); a*=smoothstep(uAuf*1.25,uAuf*1.25-.12,r);`,
        { kopf: 'uniform vec3 uS,uL; uniform int uAn; uniform float uAuf;', u: ringU, ordnung: tisch ? 3 : 2 }
      );
      m.position.z = z;
      A.B.S.add(m);
      m.visible = false;
      return m;
    }, ringU = {
      uS: { value: new THREE.Color('#e5383b') },
      uL: { value: new THREE.Color('#f0a92c') },
      uAn: { value: 2 },
      uAuf: { value: 0 }
    }, ringe = [ring(BODEN + 0.006, false), ring(-0.0005, true)];
    const lot = new Faden(2, { farbe: farbe('akzent').clone(), breite: 3, strich: 0.03 });
    A.B.S.add(lot);
    lot.visible = false;
    const np = new V(), l0 = new V(0, 0, 0.09), l1 = new V();
    const sch = A.schilder.neu({
      kap: k,
      text: [''],
      still: true,
      art: 'stark',
      seite: 'r',
      ort: () => np2.set(P.k.x + 0.2, P.k.y - 0.05, 0.36),
      da: () => zk
    }),
      st = sch.el.lastElementChild;
    st.removeAttribute('data-en');
    const np2 = new V();
    let alt = '', losgelassen = -9;
    const zugP = new V(), zv = new V();
    A.griffe.neu({
      kap: k,
      name: ['Person verschieben', 'Move the person'],
      art: 'ring',
      mass: 52,
      zeichen: ZUG,
      ort: () => zugP.set(P.k.x + 0.27, P.k.y - 0.05, 0.235),
      an: () => modus === NAH && !P.teil && P.sichtbar(),
      beginn: (e) => {
        const p = A.griffe.aufEbene(e, 0.20, zv);
        start = p ? [p.x - P.k.x, p.y - P.k.y] : [0, 0];
        if (P.weg) P.stelle(P.k.x, P.k.y, P.k.yaw);
        P.zug = { x: P.k.x, y: P.k.y };
        P.arm('Right', null);
        P.beugeSoll = 0;
        P.schau(() => A.arm.spitze);
      },
      zieh: (dx, dy, e) => {
        const p = A.griffe.aufEbene(e, 0.20, zv);
        if (p) P.zug = grenze(p.x - start[0], p.y - start[1]);
      },
      ende: () => {
        losgelassen = A.zeit;
        const z = P.zug;
        setTimeout(() => {
          if (P.zug === z) P.zug = null;
        }, 700);
      },
      taste: (x, y) => {
        tast = [x, y];
      }
    });
    let start = [0, 0], tast = [0, 0];
    const grenze = (x, y) => {
      x = klemm(x, -0.55, 1.7);
      y = klemm(y, Math.max(0.62, Math.sqrt(Math.max(0, (TISCH + 0.16) ** 2 - x * x))), 1.7); // der Körper bleibt vor der runden Kante
      return { x, y };
    };
    for (const n of REIHE) A.griffe.neu({
      kap: k,
      name: [
        `${{ blau: 'Den blauen Würfel', rot: 'Das rote Rechteck', gruen: 'Den grünen Zylinder' }[n]} ansehen`,
        `Look at the ${NAMEN[n][1].toLowerCase()}`
      ],
      art: 'leer',
      mass: 52,
      ort: () => {
        const t = A.teile[n];
        return np2.set(t.p.x, t.p.y, t.p.z + t.h / 2);
      },
      an: () => modus === BLICK && A.teile[n].da > 0.9 && A.F.teil !== A.teile[n],
      klick: () => {
        wahl = BLICK;
        wahlU = k.u;
        starte(BLICK);
        teilWahl = n;
      }
    });
    const ABL = [uebergabe, schauen, sprechen, annaehern], NAME = ['f_hand', 'f_blick', 'f_sprache', 'f_nah'];
    let lauf = null;
    const leer = () => {
      gemeint = teilWahl = am.rede = null;
      gefragt = sucht = false;
      gefunden = {};
      ruht = si = hoert = befehlAn = 0;
      weiter(ANSEHEN);
    }, starte = (m) => {
      lauf?.halt();
      heim();
      P.ruhe();
      leer();
      modus = m;
      brille.soll = m === BLICK ? 1 : 0;
      if (folge.length > 1) tasten(k, NAME[m]);
      if (m !== NAH) {
        P.zug = null;
        P.geh(PLATZ.x, PLATZ.y, 0);
      }
      P.schau(() => A.arm.spitze);
      lauf = new Lauf(A, ABL[m]);
      lauf.start();
      if (m === NAH) L.an();
    };
    const tu = Object.fromEntries(NAME.map((n, i) => [n, () => {
      wahl = i;
      wahlDa = !A.regie.quer;
      wahlU = wahlDa ? k.u : (i + 0.5) / NAME.length;
      if (!wahlDa) A.regie.spule(wahlU, true); // jede Taste bringt ihre eigene Kamera mit
      ton.still();
      hoerbar = i === SPRACHE && ton.wecke() ? BEFEHLE.length : 0;
      starte(i);
    }]));
    let wahlDa = true;
    const blickBild = (dt, aktiv) => {
      const x = P.blick.parts.eyes, an = modus === BLICK && aktiv && P.sichtbar() && brille.k > 0.98;
      blickK = nach(blickK, an ? x.w : 0, an ? 7 : 14, dt);
      const da = blickK > 0.02;
      if (da) auge.copy(x.pos);
      strahl.forEach((f, i) => {
        f.visible = da;
        if (!da) return;
        brille.glas(i ? 1 : -1, von);
        f.setze([von.clone(), auge.clone()]);
        f.U.uK.value = blickK * 0.8;
        f.U.uKopf.value = RUHIG ? -1 : (A.zeit * 0.9 % 1.25) * f.laenge;
      });
      if (!an) spur.leer();
      spur.bild(auge, blickK * 0.7, dt);
      const ziel = gemeint && !F.teil;
      if (ziel && !gefragt && ruht < RUHT && auge.distanceTo(zuTeil(gemeint)) < 0.03) {
        if (!ruht) weiter(HAELT);
        ruht = Math.min(RUHT, ruht + dt);
      } else if (!gemeint) ruht = 0;
      if (gemeint && mk.n !== gemeint) mk.n = gemeint;
      const gross = blick.ring && ziel && !gefragt;
      mk.b.U.uBreite.value = blick.ring ? 9 : 4.4;
      mk.bild(dt, ziel && aktiv ? 1 : 0, ruht / RUHT, blick.ring ? A.teile[mk.n].r + 0.036 : 0);
      dauerK = nach(dauerK, gross && aktiv && ruht > 0 ? 1 : 0, 12, dt);
      if (dauerK > 0.02) schreib(dauer, `${sekunden(ruht)} ${T('von', 'of')} ${RUHT} s`);
      text.zeig(!aktiv ? -1 : gefragt ? saetze.length + REIHE.indexOf(gemeint) : blick.satz);
      text.bild();
      /* Beim Umsehen gehört der Blick noch zu keinem Teil */
      blick.teil = blick.phase === ANSEHEN ? null : gemeint || blick.teil;
      blick.ruht = ruht;
      blick.gefragt = gefragt;
      if (da) blick.ort.copy(auge);
    }, spracheBild = (dt, aktiv, e) => {
      const an = modus === SPRACHE && aktiv;
      mikK = nach(mikK, an ? 1 : 0, an ? 3 : 6, dt);
      if (an && mikK > 0.995) mikK = 1;
      mik.visible = mikK > 0.01;
      mBau.uBau.value = Math.min(mikK, e);
      hoerK = nach(hoerK, an && hoert ? 1 : 0, 10, dt);
      if (hoert) hoerT = Math.min(AUFNAHME, hoerT + dt);
      hoerRing.visible = hoerZeit.visible = hoerK > 0.02;
      if (hoerK > 0.02) {
        const laut = P.rede && P.rede.t > 0 ? (P.rede.pegel ? ton.pegel() : 0.4 + 0.4 * Math.abs(Math.sin(A.zeit * 11))) : 0,
          r = 0.062 + 0.012 * laut;
        hoerRing.setze(kreis(r, 0, 72, 0, Math.PI * 2, mitte));
        hoerZeit.setze(kreis(r, 0, 72, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.004, hoerT / AUFNAHME), mitte));
        hoerRing.U.uK.value = hoerK * 0.6;
        hoerZeit.U.uK.value = hoerK;
      }
      befehl.k = nach(befehl.k, an && befehlAn ? 1 : 0, 12, dt);
      if (sucht)
        for (const n of REIHE)
          if (Math.hypot(A.teile[n].p.x - A.arm.spitze.x, A.teile[n].p.y - A.arm.spitze.y) < 0.12) gefunden[n] = true;
      for (const m of funde) m.bild(dt, an && gefunden[m.n] && A.teile[m.n] !== F.teil ? 1 : 0);
    };
    return {
      fuehrt: true,
      gruppe: P.g,
      teile: HEIMAT,
      blick,
      brille,
      text,
      tu,
      an() {
        an = true;
        modus = -1;
        wahl = null;
      },
      aus() {
        an = false;
        lauf?.halt();
        lauf = null;
        leer();
        brille.soll = hoerbar = 0;
        ton.still();
        heim();
        P.zug = null;
        P.ruhe();
        modus = -1;
      },
      bild({ u, e, te, aktiv, dt }) {
        const soll = folge[Math.min(folge.length - 1, Math.floor(u * folge.length))];
        if (Math.abs(u - wahlU) < 0.03) wahlDa = true;
        else if (wahl != null && wahlDa && Math.abs(u - wahlU) > 0.125) wahl = null;
        if (aktiv && an && dt && dt < 1 && e > 0.7) {
          const m = wahl ?? soll;
          if (m !== modus) starte(m);
        }
        if (tast[0] || tast[1]) {
          P.zug = grenze(P.k.x + tast[0] * 0.25, P.k.y + tast[1] * 0.25);
          losgelassen = A.zeit;
        } else if (P.zug && A.zeit - losgelassen > 0.7 && losgelassen > 0 && !k.el.querySelector('.griff.zieht'))
          P.zug = null;
        const in2 = modus === NAH && aktiv && P.sichtbar();
        zk = nach(zk, in2 ? 1 : 0, 6, dt || 0.016);
        ringU.uAuf.value = zk;
        for (const r of ringe) r.visible = zk > 0.02;
        if (in2 && dt && dt < 1) {
          dist = P.abstand(np);
          zone = dist < ZONE.stopp + (zone === 0 ? 0.02 : 0)
            ? 0
            : dist < ZONE.langsam + (zone === 1 ? 0.02 : 0) ? 1 : 2;
          tempo = nach(tempo, [0, 0.3, 1][zone], 9, dt);
          F.faktor = tempo < 0.01 ? 0 : tempo;
          L.schritt(dt, null);
          ringU.uAn.value = zone;
        } else if (modus !== NAH && aktiv) F.faktor = 1;
        lot.visible = zk > 0.05;
        if (lot.visible) {
          l1.set(np.x, np.y, 0.012);
          const r = Math.max(0.01, Math.hypot(np.x, np.y));
          l0.set(np.x / r * 0.07, np.y / r * 0.07, 0.012);
          lot.setze([l0.clone(), l1.clone()]);
          lot.U.uK.value = zk;
          lot.U.uF.value.copy([ringU.uS.value, ringU.uL.value, uni.uAkzent?.value || farbe('akzent')][zone]);
        }
        const t = `${dist.toFixed(2).replace('.', istEn() ? '.' : ',')} m · ${[T('Stopp', 'stop'), T('langsam, 30 %', 'slow, 30 %'), T('frei, 100 %', 'free, 100 %')][zone]}`;
        if (zk > 0.02 && t !== alt) {
          alt = t;
          st.textContent = t;
          sch.el.dataset.zone = zone;
        }
        const d = dt || 0.016;
        blickBild(d, aktiv);
        spracheBild(d, aktiv, stufe(e, 0.3, 0.9));
        am.bild(d, aktiv);
        void te;
        void ende;
        void stufe;
        void RUHIG;
      }
    };
  },
};

// ── Guide ──
/** Gruppen der echten Liste: Lage in der Aufnahme (px), Zeigehand, Beispiel daraus */
const THEMEN = [
  { y: [438, 822], hand: 'Left', n: ['Tour: all functions', '16 Schritte, 3 min', '16 steps, 3 min'] },
  { y: [820, 1878], hand: 'Right', n: ['Control the robot', '11 Schritte, 5 min', '11 steps, 5 min'] },
  { y: [1876, 2582], hand: 'Right', n: ['Pick & Place', '5 Schritte, 3 min', '5 steps, 3 min'] },
  { y: [2580, 3220], hand: 'Right', n: ['Change the tool', '5 Schritte, 4 min', '5 steps, 4 min'] },
  { y: [3218, 3892], hand: 'Right', n: ['Gamepad teleoperation', '6 Schritte, 3 min', '6 steps, 3 min'] },
  { y: [3890, 4080], hand: 'Right', n: ['Record a demo', '4 Schritte, 5 min', '4 steps, 5 min'] },
];
const LISTE = { b: 720, h: 4090, kopf: 126 }, GPLATZ = { x: 0.80, y: 0.68, yaw: 0.06 }, NEBEN = { x: 0.86, y: -0.20, r: 0.28 }, PAD = [0.72, -0.31];
/** Info-Stele mit der echten Guide-Liste: Kopf steht, Liste rollt, gewählte Gruppe leuchtet */
class Stele {
  constructor(A, ort, dreh) {
    this.A = A;
    this.g = new THREE.Group();
    this.g.position.set(...ort);
    this.g.rotation.z = dreh;
    this.bau = bauU(BODEN - 0.02, 1.02, farbe('akzent'));
    const B = 0.52, H = 1.76, b = 0.468, h = 1.12;
    this.mass = [b, h];
    this.sicht = LISTE.b * h / b;
    const k = netz(rund(B, 0.034, H, 0.012), 'mattschwarz', this.bau),
      r = netz(rund(B + 0.006, 0.022, H - 0.01, 0.010), 'alu', this.bau),
      f = netz(rund(0.56, 0.34, 0.012, 0.012), 'alu_dunkel', this.bau);
    r.position.set(0, 0.012, 0.006);
    f.position.z = 0;
    k.position.z = 0.010;
    r.position.z = 0.016;
    this.g.add(k, r, f);
    this.U = {
      t: { value: null },
      uAb: { value: 0 },
      uGr: { value: new THREE.Vector2(0, 0) },
      uGk: { value: 0 },
      uAn: { value: 0 },
      uF: { value: farbe('akzent') },
      uH: { value: LISTE.h },
      uS: { value: this.sicht },
      uKopf: { value: LISTE.kopf }
    };
    const m = new THREE.MeshPhysicalMaterial({ color: 0x020304, roughness: 0.14, specularIntensity: 0.8 });
    m.emissive.set(0xffffff);
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.U);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vS;').replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvS=uv;'
      );
      s.fragmentShader = s.fragmentShader.replace(
        '#include <common>',
        '#include <common>\nvarying vec2 vS; uniform sampler2D t; uniform float uAb,uGk,uAn,uH,uS,uKopf; uniform vec2 uGr; uniform vec3 uF;'
      ).replace(
        '#include <emissivemap_fragment>',
        `{ float y=(1.-vS.y)*uS, x=vS.x*720.; float ly=y<uKopf?y:y+uAb; vec2 q=vec2(vS.x,1.-ly/uH); vec3 c=textureGrad(t,q,dFdx(vec2(vS.x,-(1.-vS.y)*uS/uH)),dFdy(vec2(vS.x,-(1.-vS.y)*uS/uH))).rgb;
          float fw=fwidth(y); float in_=y>uKopf?smoothstep(uGr.x-fw,uGr.x+fw,ly)*(1.-smoothstep(uGr.y-fw,uGr.y+fw,ly)):0.; c*=mix(1.,y>uKopf?mix(.42,1.12,in_):1.,uGk);
          vec2 m=vec2((uGr.x+uGr.y)*.5,(uGr.y-uGr.x)*.5-2.); vec2 d=abs(vec2(x-360.,ly-m.x))-vec2(346.,m.y)+18.; float l=length(max(d,0.))+min(max(d.x,d.y),0.)-18.; c+=uF*uGk*step(uKopf,y)*(smoothstep(2.6,1.0,abs(l))+.35*smoothstep(22.,0.,abs(l))*step(l,0.));
          c*=smoothstep(0.,14.,y-uKopf)+step(y,uKopf); float an=smoothstep(0.,.3,uAn*1.3-(1.-vS.y)); totalEmissiveRadiance=c*an*1.02; }`);
    };
    m.customProgramCacheKey = () => 'stele';
    const p = new THREE.PlaneGeometry(b, h);
    p.rotateX(Math.PI / 2);
    this.s = new THREE.Mesh(p, m);
    this.s.position.set(0, -0.0186, H - 0.028 - h / 2);
    this.s.userData.ohneBau = true;
    this.g.add(this.s);
    this.ab = 0;
    this.th = -1;
    this.gk = 0;
    this.k = 0;
  }
  async lade() {
    this.U.t.value = await textur(this.A, this.A.basis + 'ui/guide_lang.webp');
    return this;
  }
  zeige(th) { this.th = th; }
  /** Weltpunkt der gewählten Gruppe */
  punkt(aus) {
    const [b, h] = this.mass,
      t = THEMEN[Math.max(0, this.th)],
      y = klemm(((t.y[0] + Math.min(t.y[1], t.y[0] + 500)) / 2 - this.abZiel()) / this.sicht, 0.12, 0.92);
    return this.s.localToWorld(aus.set(-b * 0.2, -0.004, (0.5 - y) * h));
  }
  abZiel() { return this.th < 0 ? 0 : klemm(THEMEN[this.th].y[0] - LISTE.kopf - 30, 0, LISTE.h - this.sicht); }
  bild(dt, e) {
    this.bau.uBau.value = stufe(e, 0.05, 0.75);
    this.g.visible = e > 0.03;
    const an = stufe(e, 0.55, 1);
    this.s.visible = an > 0.01;
    this.U.uAn.value = an;
    this.ab = nach(this.ab, this.abZiel(), 3.6, dt);
    this.U.uAb.value = this.ab;
    this.gk = nach(this.gk, this.th >= 0 && an > 0.9 ? 1 : 0, 5, dt);
    this.U.uGk.value = this.gk;
    if (this.th >= 0) {
      const [a, b] = THEMEN[this.th].y, u = this.U.uGr.value;
      u.x = nach(u.x, a, 7, dt);
      u.y = nach(u.y, b, 7, dt);
    }
  }
}
/** fein gestrichelte Linie vom Zeigefinger zum Ziel */
class Strahl {
  constructor(A) {
    this.A = A;
    this.f = new Faden(2, { farbe: farbe('akzent'), breite: 2.4, strich: 0.022 });
    A.B.S.add(this.f);
    this.k = 0;
    this.a = new V();
    this.b = new V();
    this.f.visible = false;
  }
  bild(dt, P, seite, ziel, an) {
    const x = P.a[seite], da = an && x.art === 'zeig' && x.soll && x.w > 0.9;
    this.k = nach(this.k, da ? 1 : 0, da ? 4 : 12, dt);
    this.f.visible = this.k > 0.02;
    if (!this.f.visible) return;
    if (da) {
      const H = P.fig.pos(seite + 'Hand', this.a);
      this.b.copy(ziel).sub(H);
      const l = this.b.length();
      this.b.divideScalar(l);
      this.a.addScaledVector(this.b, 0.19);
      this.b.copy(ziel).addScaledVector(this.b, -0.012);
      this.pa = this.a.clone();
      this.pb = this.b.clone();
    }
    if (!this.pa) return;
    this.f.setze([this.pa, this.pb.clone().sub(this.pa).multiplyScalar(this.k).add(this.pa)]);
    this.f.U.uK.value = this.k * 0.95;
  }
}
export const guide = {
  raum: LABOR,
  ohneKlein: true,
  kamera: [
    { c: [0.60, -1.98, 0.74], t: [0.72, 0.18, 0.23], f: 45, b: 0.008, hub: 0.0 },
    { c: [0.76, -1.90, 0.66], t: [0.73, 0.18, 0.25], f: 43, b: 0.008 }
  ],
  async bau(A, k) {
    await welten(A).bereit('raum');
    const P = await person(A), F = A.F, S = A.B.S, sz = new THREE.Group();
    S.add(sz);
    const st = await new Stele(A, [1.42, 0.50, BODEN], -17 * Math.PI / 180).lade();
    sz.add(st.g);
    const geraet = async (name, ort, dreh) => {
      const b = bauU(0, 0.3, farbe('akzent')), m = await ladeModell(A.basis + 'geraete/' + name, { bau: b });
      m.rotation.z = dreh;
      m.position.set(...ort);
      m.updateMatrixWorld(true);
      const x = new THREE.Box3().setFromObject(m);
      m.position.z -= x.min.z - ort[2];
      sz.add(m);
      m.updateMatrixWorld(true);
      x.setFromObject(m);
      b.uVon.value = x.min.z - 0.004;
      b.uBis.value = x.max.z + 0.004;
      return { m, b };
    };
    // Laptop und Gamepad stehen neben dem Arm auf einem kleinen runden Tisch im Stil des großen
    const neben = { g: new THREE.Group(), b: bauU(BODEN, 0, farbe('akzent')) };
    for (const [r, h, z, stoff] of [[0.19, 0.016, BODEN + 0.001, 'alu_dunkel'], [0.042, 0.704, BODEN + 0.016, 'alu'], [NEBEN.r, 0.03, -0.034, 'weiss']]) {
      const m = netz(walze(r, h, 0.0025, 96), stoff, neben.b, stoff === 'weiss' ? { c: [0.52, 0.565, 0.62] } : {}); // Platte so kühl wie die gebackene des großen Tischs
      m.position.z = z;
      neben.g.add(m);
    }
    neben.g.position.set(NEBEN.x, NEBEN.y, 0);
    sz.add(neben.g);
    const lap = await geraet('laptop', [0.83, -0.13, -0.004], 0.08),
      pad = await geraet('pad', [...PAD, -0.004], 0.35),
      T = lap.m.teile,
      scr = await Schirm.lade(
        A,
        {
          mass: LAPTOP.mass,
          px: [1456, 960],
          bilder: { a: 'guide_a', b: 'guide_b' },
          blick: [460.5, 99, 651, 776],
          kamera: 'ui'
        }
      );
    scr.m.position.set(...LAPTOP.ort);
    T.glas.add(scr.m);
    lap.b.uBis.value = 0.24;
    const auf = (x) => {
      T.deckel.rotation.x = T.glas.rotation.x = misch(88, -17, x) * Math.PI / 180;
    };
    auf(0);
    lap.m.traverse((o) => {
      if (o.isMesh) o.castShadow = true;
    });
    let th = -1, bis = 0, an = false, lauf = null, e0 = 0;
    const zp = new V(),
      z2 = new V(),
      ziel = () => (th === 0
        ? st.punkt(zp)
        : th === 1
          ? zp.copy(A.arm.spitze).setZ(A.arm.spitze.z + 0.16)
          : th === 2
            ? zp.set(A.teile.blau.p.x, A.teile.blau.p.y, A.teile.blau.p.z + 0.03)
            : th === 3
              ? zp.copy(A.arm.spitze).setZ(A.arm.spitze.z + 0.035)
              : th === 4 ? zp.set(PAD[0], PAD[1] + 0.02, 0.045) : zp.set(0.83, -0.10, 0.20)),
      str = new Strahl(A);
    const nimm = async (t, [x, y, w], da) => {
      if (t.da < 0.95 || t.wohin) return warte(A, 0.2, da);
      const a = oben(t);
      if (!await F.fahre([
        { p: a.clone().setZ(0.22), w: t.w, tempo: 0.26 },
        { p: a, tempo: 0.15, tu: () => F.greife(t), warte: 0.2 },
        { p: a.clone().setZ(0.22), tempo: 0.2 }
      ]) ||
        !da())
        return;
      const z = new V(x, y, t.h + 0.002);
      await F.fahre([{ p: z.clone().setZ(0.22), w, tempo: 0.26 }, {
        p: z,
        tempo: 0.14,
        tu: () => {
          t.p.set(x, y, 0);
          F.loese();
          t.p.z = 0;
        },
        warte: 0.2
      }, { p: z.clone().setZ(0.22), tempo: 0.22 }]);
    };
    const ORTE = [[0.30, -0.13, 0.2], [0.31, 0.12, 0.9]];
    let oi = 0;
    const spiel = async (da) => {
      if (th === 1) {
        for (const p of [[0.30, -0.12, 0.25], [0.30, 0.13, 0.25], [0.30, 0.13, 0.36], [0.30, -0.12, 0.36]])
          if (!await F.fahre([{ p: new V(...p), w: 0, tempo: 0.13 }]) || !da()) return;
        return;
      }
      if (th === 3) {
        if (!await F.fahre([
          { p: new V(0.33, 0.02, 0.30), w: 1.2, tempo: 0.2, warte: 0.5 },
          { p: new V(0.33, 0.02, 0.30), w: -0.6, tempo: 0.2, warte: 0.5 }
        ]) ||
          !da())
          return;
        return;
      }
      if (th === 2 || th === 5) {
        oi = 1 - oi;
        await nimm(A.teile.blau, ORTE[oi], da);
        return warte(A, 0.5, da);
      }
      await F.fahre([{ p: new V(0.29, 0.0, 0.27), w: 0, tempo: 0.2 }]);
      await warte(A, 0.6, da);
    };
    const waehle = (n, hand) => {
      if (n === th) {
        if (hand) bis = A.zeit + 14;
        return;
      }
      th = n;
      bis = A.zeit + (hand ? 14 : 5.4);
      tasten(k, n);
      st.zeige(n);
      const t = THEMEN[n];
      P.ruhe();
      P.arm(t.hand, 'zeig', ziel);
      P.beugeSoll = n === 2 || n === 4 ? 0.12 : 0.03;
      seit = A.zeit;
      scr.setze(n === 0 ? 'a' : 'b');
      lauf?.halt();
      if (F.teil) {
        const f = F.teil;
        F.loese();
        void f;
      }
      A.ordne({ blau: ORTE[oi], rot: [0.40, 0.06, 1.1], gruen: [0.21, 0.19, 0] });
      lauf = new Lauf(A, spiel);
      lauf.start();
    };
    let seit = 0;
    const WO = [
      null,
      ['o', () => z2.set(0.07, -0.06, 0.455)],
      ['r', () => z2.set(zp.x + 0.03, zp.y, zp.z)],
      ['r', () => z2.copy(A.arm.spitze).setZ(A.arm.spitze.z + 0.01)],
      ['l', () => z2.set(PAD[0] - 0.07, PAD[1] - 0.02, 0.03)],
      ['o', () => z2.set(0.83, -0.10, 0.25)]
    ];
    for (const [i, t] of THEMEN.entries())
      if (WO[i])
        A.schilder.neu({
          kap: k,
          text: [1, 2].map((q) => `${t.n[0]}<span class="mitte"> ·</span><br> ${t.n[q]}`),
          art: 'stark',
          still: true,
          seite: WO[i][0],
          ort: () => (i === th ? WO[i][1]() : z2),
          da: () => (i === th && an && A.zeit - seit > 1.1 ? 1 : 0)
        });
    return {
      fuehrt: true,
      gruppe: sz,
      teile: { blau: ORTE[0], rot: [0.40, 0.06, 1.1], gruen: [0.21, 0.19, 0] },
      tu: { thema: (b) => waehle(+b.dataset.n, true) },
      an() {
        an = true;
        th = -1;
        P.zug = null;
        P.geh(GPLATZ.x, GPLATZ.y, GPLATZ.yaw);
        P.schau(() => A.regie.auge);
      },
      aus() {
        an = false;
        lauf?.halt();
        lauf = null;
        if (F.teil) F.loese();
        P.ruhe();
        P.schau(null);
        th = -1;
        st.zeige(-1);
      },
      bild({ e, dt, aktiv }) {
        const d = dt || 0.016;
        sz.visible = e > 0.02;
        st.bild(d, e);
        const b = stufe(e, 0.25, 0.85);
        neben.b.uBau.value = stufe(e, 0.1, 0.6);
        neben.g.visible = neben.b.uBau.value > 0.01;
        lap.b.uBau.value = pad.b.uBau.value = b;
        lap.m.visible = pad.m.visible = b > 0.01;
        e0 = stufe(e, 0.6, 1);
        auf(e0);
        scr.bild(d, stufe(e0, 0.5, 1));
        if (!aktiv || !an) {
          str.bild(d, P, 'Right', zp, false);
          return;
        }
        if (dt && dt < 1 && e > 0.85 && !P.weg) {
          if (th < 0) waehle(0);
          else if (A.zeit > bis) waehle((th + 1) % 6);
        }
        if (th >= 0) {
          P.schau(A.zeit - seit < 1.9 ? ziel : () => A.regie.auge);
          str.bild(d, P, THEMEN[th].hand, ziel(), th > 0);
        }
      }
    };
  },
};
