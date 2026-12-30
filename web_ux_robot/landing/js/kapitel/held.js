// „Wie?“: ein Auftrag von der Bitte bis zur Hand, mit einem Nein in der Mitte (User 2026-12-27, Loop:A + Loop:B). Die Person bittet um ein Teil,
// die KI schlägt den falschen Weg vor (blauer Arm, Digital Twin), die Person korrigiert, die KI plant neu, und erst nach dem „Ja“ fährt der weiße Arm.
// Hat sie das Teil, hebt sie es vor das Gesicht, sieht es 3 s an und gibt es mit einem Satz zurück; die KI antwortet, der Arm legt es ab (User 2026-12-30).
// Die Zeile unter dem Bild zeigt, wer dran ist: Beim Nein springt sie zurück zur KI. Links steht das Gespräch auf eigener Fläche (Zeile:A + Chat:A, 2026-12-28).
// Der Besucher kann selbst Nein oder Ja sagen oder ein Teil anklicken; dann wartet der Arm auf ihn. Ohne ihn läuft das Gespräch von selbst.
// Ton: Jeder Satz wird gesprochen, vom ersten an (User 2026-12-28); der Knopf auf dem Ladebild hat den Ton freigegeben, der Schalter oben rechts stellt ihn ab.
import * as THREE from 'three';
import { ik } from '../arm.js';
import { farbe } from '../buehne.js';
import { Faden } from '../faden.js';
import { istEn, klemm, nach, sanft, T, beiSprache } from '../hilfe.js';
import { ton } from '../ton.js';
import { person, PLATZ } from '../figur/person.js';
import { LABOR, tonTaste, V } from './helfer.js';
import { anStrecke, geist, strecke } from './grund.js';
import { schritte } from './schrittlicht.js';
import { Lauf, warte, welten } from './szenen.js';
import { HEIMAT, Tisch, UEB, WARTET, warteBis } from './tisch.js';

const REIHE = ['blau', 'rot', 'gruen'], BITTET = 0, PLANT = 1, ENTSCHEIDET = 2, FAEHRT = 3;
/** Sätze: Name der Aufnahme (m/ton/de_*, en_*), deutsch, englisch. Person und KI haben eigene Stimmen */
const SATZ = {
  bitte_teil: ['„Gib mir bitte ein Teil.“', '“Please hand me a part.”'],
  gib_blau: ['„Gib mir bitte den blauen Würfel.“', '“Please hand me the blue cube.”'],
  gib_rot: ['„Gib mir bitte das rote Rechteck.“', '“Please hand me the red rectangle.”'],
  gib_gruen: ['„Gib mir bitte den grünen Zylinder.“', '“Please hand me the green cylinder.”'],
  nein_blau: ['„Nein, den blauen Würfel.“', '“No, the blue cube.”'],
  nein_rot: ['„Nein, das rote Rechteck.“', '“No, the red rectangle.”'],
  nein_gruen: ['„Nein, den grünen Zylinder.“', '“No, the green cylinder.”'],
  ja_los: ['„Ja, fahr los.“', '“Yes, go ahead.”'],
  ki_blau: ['„Ich hole den blauen Würfel.“', '“I will fetch the blue cube.”'],
  ki_rot: ['„Ich hole das rote Rechteck.“', '“I will fetch the red rectangle.”'],
  ki_gruen: ['„Ich hole den grünen Zylinder.“', '“I will fetch the green cylinder.”'],
  ki_neu: ['„Dann so. Passt das?“', '“Like this then. Is that right?”'],
  zurueck: ['„Danke, nimm es bitte zurück.“', '“Thanks, please take it back.”'],
  ki_zurueck: ['„Gern, ich lege es wieder ab.“', '“Sure, I will put it back.”']
};
/** So lange fährt der blaue Arm vor · Bedenkzeit der Person · so lange wartet der Arm auf einen Besucher (s) · Zeilen des Gesprächs, die stehen bleiben */
const VORFAHRT = 3, BEDENKT = 1.2, GEDULD = 60, ZEILEN = 3;

export const held = {
  raum: LABOR,
  ohneKlein: true,
  dicht: 0.95, // das Wandschild schimmert sonst hinter der Überschrift durch
  dauer: 46, // bis das Teil wieder auf dem Tisch liegt
  kamera: [
    /* Mensch und Roboter stehen sich gegenüber, beide ganz im Bild (User 2026-12-28, Wie:A) */
    { c: [2.36, 0.12, 0.74], t: [0.07, 0.30, 0.35], f: 34, b: 0.004 },
    { c: [2.34, 0.02, 0.76], t: [0.07, 0.30, 0.35], f: 34, b: 0.004 }
  ],
  async bau(A, k) {
    await welten(A).bereit('raum');
    const { F, teile, griffe } = A, P = await person(A), am = new Tisch(A, k, P), g = new THREE.Group(), blau = farbe('twin');
    A.B.S.add(g);
    const G = await geist(A, blau), bahn = new Faden(122, { farbe: blau, breite: 3.4, schweif: 0.1, grundk: 0.42 });
    g.add(G, bahn);
    am.stumm = true; // was gesagt wird, steht im Gespräch, nicht noch einmal am Kopf
    const leiste = k.el.querySelector('.staffel'), spur = k.el.querySelector('.spur'), licht = schritte(k), dialog = k.el.querySelector('.dialog'), nein = k.el.querySelector('[data-tu="nein"]'), ja = k.el.querySelector('[data-tu="ja"]');

    let phase = -1, seit = 0, teil = null, wunsch = null, antwort = null, gast = false, inHand = null, nr = 0, q = null, gk = 0, W = null, runde = 0, abgelehnt = false, zurueck = false, sieht = false;
    let zeilen = []; // [m = Person, k = KI, n = Nein, Satz]
    const v = new V(), p = new V(), naechstes = (n) => REIHE[(REIHE.indexOf(n) + 1) % REIHE.length];
    ton.lade(A.basis, ['klick', ...Object.keys(SATZ).flatMap((n) => ['de_' + n, 'en_' + n])]);
    tonTaste(k);
    const tipp = () => {
      ton.still();
      if (ton.wecke()) ton.spiel('klick', { laut: 0.8 });
    }, zeig = () => {
      leiste.dataset.phase = phase;
      leiste.dataset.runde = spur.dataset.runde = runde;
      for (const x of [leiste, spur]) x.toggleAttribute('data-zurueck', zurueck);
      [...leiste.children].forEach((z, i) => {
        z.classList.toggle('jetzt', i === phase);
        if (i === phase) z.setAttribute('aria-current', 'step');
        else z.removeAttribute('aria-current');
      });
      licht(phase);
      nein.disabled = ja.disabled = phase !== PLANT && phase !== ENTSCHEIDET || abgelehnt || antwort === 'ja';
    }, stand = (n) => {
      phase = n;
      seit = A.zeit;
      zeig();
    }, schreib = () => {
      dialog.replaceChildren(...zeilen.slice(-ZEILEN).map(([wer, n]) => {
        const l = document.createElement('li'), b = document.createElement('b'), s = document.createElement('span');
        l.className = wer;
        b.textContent = wer === 'k' ? T('KI', 'AI') : T('Mensch', 'Human');
        s.textContent = T(...SATZ[n]);
        l.append(b, s);
        return l;
      }));
    };
    beiSprache(() => { if (zeilen.length) schreib(); });
    /** Satz ins Gespräch schreiben und sprechen. Liefert die Dauer */
    const sag = (wer, n) => {
      zeilen.push([wer, n]);
      schreib();
      const laut = ton.spiel((istEn() ? 'en_' : 'de_') + n, { nach: 0.22, sprache: true, laut: 1.3 });
      return wer === 'k' ? laut : am.sage(T(...SATZ[n]), laut) + 0.3;
    };
    const waehle = (n) => {
      if (n === inHand || (n === teil && phase >= PLANT)) return;
      wunsch = n;
      gast = true;
      tipp();
    }, entscheide = (x) => {
      if (nein.disabled) return;
      antwort = x;
      gast = true;
      tipp();
    };
    /** Weg, den die KI vorschlägt: zum Teil und von dort zur Hand */
    const plane = (t) => {
      const auf = v.set(t.p.x, t.p.y, t.h + 0.012);
      W = [...strecke(F.p, auf, []), ...strecke(auf, UEB, [])];
      bahn.setze(W);
    };
    const gespraech = async (da) => {
      if (P.weg || teile.blau.da < 0.95) return warte(A, 0.15, da);
      teil = antwort = null;
      abgelehnt = false;
      runde = 0;
      zeilen = [];
      stand(BITTET);
      F.fahre([{ p: WARTET, w: 0, tempo: 0.4 }]);
      P.schau(() => A.arm.spitze);
      await warteBis(A, () => wunsch, 0.8, da);
      if (!da()) return;
      gast = !!wunsch;
      let n = wunsch || REIHE[nr++ % REIHE.length];
      const bitte = wunsch ? 'gib_' + n : 'bitte_teil';
      wunsch = null;
      await warte(A, sag('m', bitte), da);
      if (!da()) return;
      for (;;) {
        teil = n;
        antwort = null;
        abgelehnt = false;
        const gemeint = teile[n]; // teil ist beim nächsten Auftrag schon leer, der Blick bleibt noch darauf
        plane(gemeint);
        P.schau(() => gemeint.m.position);
        stand(PLANT);
        sag('k', runde ? 'ki_neu' : 'ki_' + n);
        const klar = () => antwort || wunsch;
        await warteBis(A, klar, VORFAHRT + 0.4, da);
        if (!da()) return;
        stand(ENTSCHEIDET);
        await warteBis(A, klar, gast ? GEDULD : BEDENKT, da);
        if (!da()) return;
        if (!klar()) {
          if (gast) return; // der Besucher ist gegangen: neuer Auftrag, wieder von selbst
          antwort = runde ? 'ja' : 'nein';
        }
        if (wunsch || antwort === 'nein') {
          n = wunsch || naechstes(teil);
          wunsch = null;
          abgelehnt = true;
          zeig();
          await warte(A, sag('n', 'nein_' + n), da);
          if (!da()) return;
          runde++;
          continue;
        }
        zeig();
        await warte(A, sag('m', 'ja_los'), da);
        if (!da()) return;
        break;
      }
      stand(FAEHRT);
      A.fluss.puls();
      if (!await am.gib(teile[teil], da)) return;
      inHand = teil;
      sieht = true;
      await am.betrachte(() => wunsch, da); // wer schon das nächste Teil will, muss nicht warten
      if (!da()) return;
      sieht = false;
      zurueck = true;
      stand(BITTET);
      P.schau(() => A.arm.spitze);
      const spricht = warte(A, sag('m', 'zurueck'), da);
      if (!await am.senke(da)) return;
      await spricht;
      if (!da()) return;
      stand(FAEHRT);
      sag('k', 'ki_zurueck');
      A.fluss.puls();
      await am.zurueck(teile[inHand], HEIMAT[inHand], da);
      if (!da()) return;
      inHand = null;
      zurueck = false;
    }, lauf = new Lauf(A, gespraech);

    /** Teil unter dem Zeiger */
    const unter = (e) => {
      let best = null, d = 90;
      for (const n of REIHE) {
        const t = teile[n];
        if (F.teil === t || t.da < 0.5 || n === inHand) continue;
        const o = griffe.px(v.copy(t.m.position).setZ(t.m.position.z + t.h / 2)), x = Math.hypot(o.x - e.clientX, o.y - e.clientY);
        if (x < d) [best, d] = [n, x];
      }
      return best;
    }, offen = (n) => n === teil && !ja.disabled;
    let zeiger = null;
    return {
      gruppe: P.g,
      fuehrt: true,
      teile: HEIMAT,
      haelt: () => gast && (phase >= PLANT || !!inHand), // Der Besucher ist mitten im Gespräch: Die Kamera wartet
      szene: () => (sieht ? 4 : phase), // Idle-Kamera (idle.js): je Schritt eine eigene Einstellung, die letzte für das Ansehen
      wort: () => (offen(zeiger) ? T('Klick: Ja, fahr los', 'Click: yes, go ahead') : T('Klick: dieses Teil', 'Click: this part')),
      ueber: (e) => !!(zeiger = unter(e)),
      klick(e) {
        const n = unter(e);
        if (n) offen(n) ? entscheide('ja') : waehle(n);
      },
      tu: { nein: () => entscheide('nein'), ja: () => entscheide('ja') },
      an() {
        teil = wunsch = antwort = inHand = null;
        gast = abgelehnt = zurueck = sieht = false;
        nr = runde = 0;
        stand(-1);
        P.geh(PLATZ.x, PLATZ.y, 0);
        lauf.start();
      },
      aus() {
        lauf.halt();
        ton.still();
        inHand = null;
        zurueck = sieht = false;
        am.heim();
        P.ruhe();
        stand(-1);
      },
      bild({ aktiv, e, dt }) {
        const d = dt || 0.016, vor = aktiv && W && !abgelehnt && (phase === PLANT || phase === ENTSCHEIDET);
        am.bild(d, aktiv);
        gk = nach(gk, vor ? 1 : 0, 8, d);
        g.visible = gk > 0.01 && e > 0.004;
        if (!g.visible) return;
        /* einmal vorfahren, dann am Ziel warten */
        const s = sanft(klemm((A.zeit - seit - 0.3) / (VORFAHRT - 0.3))), x = phase === PLANT ? s : 1;
        q = ik(anStrecke(W, x, p), q || F.q, 0);
        G.stelle(q);
        G.stoff.uniforms.uK.value = bahn.U.uK.value = gk * e;
        bahn.U.uKopf.value = x * bahn.laenge;
      }
    };
  },
};
