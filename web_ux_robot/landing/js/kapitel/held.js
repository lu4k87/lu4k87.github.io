// Einstieg: Gespräch am Tisch. Der Besucher sieht der Person über die Schulter und wählt ein Teil; der blaue Arm (Digital Twin) fährt den Weg vor,
// der weiße fährt erst nach dem „Ja“ und reicht das Teil. Ohne Besucher spielt die Person das Gespräch selbst, ein Teil nach dem anderen.
// Was KI und Roboter gerade tun, steht als Untertitel unten im Bild (Bildtext), nicht am Arm.
// Was der Roboter erkannt hat, zeigt nur das Kamerafenster (sicht.js, auf breiten Bildschirmen); auf dem Tisch liegen allein die Teile.
// Ton: Wer selbst wählt, hört Bitte, Antwort der KI und „Ja“; die Vorführung bleibt still.
import * as THREE from 'three';
import { ik } from '../arm.js';
import { farbe } from '../buehne.js';
import { Faden, kreis } from '../faden.js';
import { ebene } from '../fenster.js';
import { istEn, klemm, nach, sanft, T } from '../hilfe.js';
import { ton } from '../ton.js';
import { person, PLATZ } from '../figur/person.js';
import { Bildtext, LABOR, tonTaste, V } from './helfer.js';
import { anStrecke, geist, strecke } from './grund.js';
import { kamerabild } from './sicht.js';
import { Lauf, warte, welten } from './szenen.js';
import { HEIMAT, Tisch, UEB, warteBis } from './tisch.js';

const REIHE = ['blau', 'rot', 'gruen'], FRAGT = 0, PLANT = 1, WARTET = 2, FAEHRT = 3;
const BITTE = {
  blau: ['„Gib mir bitte den blauen Würfel.“', '“Please hand me the blue cube.”'],
  rot: ['„Gib mir bitte das rote Rechteck.“', '“Please hand me the red rectangle.”'],
  gruen: ['„Gib mir bitte den grünen Zylinder.“', '“Please hand me the green cylinder.”']
};
/** Aufnahmen (m/ton/de_*, en_*): Bitte je Teil und „Ja“ spricht die Person, den Vorschlag die KI mit eigener, tieferer Stimme (Vorlage: tools/hci_voice_refs/roboter.flac) */
const KLANG = { blau: 'gib_blau', rot: 'gib_rot', gruen: 'gib_gruen', ja: 'ja_los', ki: 'ki_vorschlag' };
/** So lange fährt der blaue Arm vor · so lange wartet der Arm auf das „Ja“ eines Besuchers, der ein Teil gewählt hat (s) */
const VORFAHRT = 3, GEDULD = 60;

export const held = {
  raum: LABOR,
  ohneKlein: true,
  dauer: 28,
  kamera: [
    { c: [1.52, 1.02, 0.98], t: [0.06, 0.14, 0.22], f: 38, b: 0.008 },
    { c: [1.46, 1.12, 1.02], t: [0.06, 0.14, 0.22], f: 38, b: 0.008 }
  ],
  async bau(A, k) {
    await welten(A).bereit('raum');
    const { F, teile, griffe } = A, P = await person(A), am = new Tisch(A, k, P), g = new THREE.Group(), blau = farbe('twin');
    A.B.S.add(g);
    const G = await geist(A, blau), bahn = new Faden(122, { farbe: blau, breite: 3.4, schweif: 0.1, grundk: 0.42 }),
      ringe = [3, 1.4].map((breite) => new Faden(64, { farbe: blau, breite }));
    g.add(G, bahn, ...ringe.map((r) => ebene(r, 3, true))); // Ringe um das gewählte Teil: nur im Kamerafenster
    const zeilen = [...k.el.querySelectorAll('.gespraech > li')], wahl = [...k.el.querySelectorAll('[data-tu^="teil_"]')], jaTaste = k.el.querySelector('[data-tu="ja"]');

    let phase = -1, seit = 0, teil = null, wunsch = null, ja = false, gast = false, inHand = null, nr = 0, q = null, gk = 0, W = null;
    const v = new V(), p = new V();
    ton.lade(A.basis, ['klick', ...Object.values(KLANG).flatMap((n) => ['de_' + n, 'en_' + n])]);
    tonTaste(k);
    const tipp = () => {
      ton.still();
      if (ton.wecke()) ton.spiel('klick', { laut: 0.8 });
    }, sprich = (n) => (gast ? ton.spiel((istEn() ? 'en_' : 'de_') + KLANG[n], { nach: 0.22, sprache: true, laut: 1.3 }) : 0);
    const KB = kamerabild(A, k, HEIMAT);
    A.B.S.add(KB.g);
    const zeig = () => {
      zeilen.forEach((z, i) => {
        z.classList.toggle('da', i <= phase);
        z.classList.toggle('jetzt', i === phase);
        if (i === phase) z.setAttribute('aria-current', 'step');
        else z.removeAttribute('aria-current');
      });
      for (const b of wahl) b.setAttribute('aria-pressed', String(b.dataset.tu === 'teil_' + (wunsch || teil)));
      jaTaste.disabled = phase !== PLANT && phase !== WARTET;
    }, stand = (n) => {
      phase = n;
      seit = A.zeit;
      zeig();
    }, waehle = (n) => {
      if (n === inHand || (n === teil && phase >= PLANT)) return;
      wunsch = n;
      gast = true;
      tipp();
      zeig();
    }, stimmeZu = () => {
      if (ja || (phase !== PLANT && phase !== WARTET)) return;
      ja = gast = true;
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
      if (inHand) {
        await warteBis(A, () => wunsch, 5, da);
        if (!da()) return;
        const n = inHand;
        inHand = null;
        await am.zurueck(teile[n], HEIMAT[n], da);
        if (!da()) return;
      }
      teil = null;
      ja = false;
      stand(FRAGT);
      F.fahre([{ p: new V(0.27, 0.02, 0.27), w: 0, tempo: 0.4 }]);
      P.schau(() => A.arm.spitze);
      await warteBis(A, () => wunsch, 2.6, da);
      if (!da()) return;
      const selbst = !wunsch;
      gast = !selbst;
      teil = wunsch || REIHE[nr++ % 3];
      wunsch = null;
      zeig();
      await warte(A, am.sage(T(...BITTE[teil]), sprich(teil)) + 0.3, da);
      if (!da()) return;
      const gemeint = teile[teil]; // teil ist beim nächsten Wunsch schon leer, der Blick bleibt noch darauf
      plane(gemeint);
      P.schau(() => gemeint.m.position);
      stand(PLANT);
      sprich('ki');
      await warteBis(A, () => ja || wunsch, VORFAHRT + 0.4, da);
      if (!da()) return;
      stand(WARTET);
      /* Wer selbst gewählt hat, entscheidet auch selbst: Der Arm wartet. Sonst stimmt die Person zu */
      await warteBis(A, () => ja || wunsch, selbst ? 1.8 : GEDULD, da);
      if (!da() || wunsch || (!ja && gast)) return;
      await warte(A, am.sage(T('„Ja, fahr los.“', '“Yes, go ahead.”'), sprich('ja')) + 0.3, da);
      if (!da()) return;
      stand(FAEHRT);
      A.fluss.puls();
      if (await am.gib(teile[teil], da)) inHand = teil;
    }, lauf = new Lauf(A, gespraech);

    const text = new Bildtext(A, k, [['chat', '<b>KI</b> schlägt den Weg vor', '<b>AI</b> suggests the path'], ['arm', '<b>Roboter</b> fährt den bestätigten Weg', '<b>Robot</b> runs the confirmed path']], KB.fenster);
    /* Titel „UX Robot“ an derselben Stelle, einmal je Besuch: Dauer und Ausblenden in einstieg.css, bis dahin wartet der Untertitel */
    const titel = document.createElement('span');
    titel.className = 'titel';
    titel.translate = false;
    titel.textContent = 'UX\u00a0Robot';
    titel.addEventListener('animationend', () => {
      titel.remove();
      A.schmutz = true; // auch das Standbild (reduzierte Bewegung) zeigt danach den Untertitel
    });
    text.el.append(titel);

    /* Kamerafenster: durchgehend alles, was erkannt ist; zum Greifen fallen die Wände des gewählten Teils weg */
    const alles = (n) => ({ rahmen: 1, wand: +(phase < FAEHRT || n !== teil), punkt: 1 }), nichts = () => ({});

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
    }, offen = (n) => n === teil && (phase === PLANT || phase === WARTET);
    let zeiger = null;
    return {
      gruppe: P.g,
      fuehrt: true,
      teile: HEIMAT,
      haelt: () => gast && phase >= PLANT, // Der Besucher ist mitten im Gespräch: Die Kamera wartet
      wort: () => (offen(zeiger) ? T('Klick: Ja, fahr los', 'Click: yes, go ahead') : T('Klick: geben lassen', 'Click: have it handed over')),
      ueber: (e) => !!(zeiger = unter(e)),
      klick(e) {
        const n = unter(e);
        if (n) offen(n) ? stimmeZu() : waehle(n);
      },
      tu: { ...Object.fromEntries(REIHE.map((n) => ['teil_' + n, () => waehle(n)])), ja: stimmeZu },
      an() {
        teil = wunsch = inHand = null;
        ja = gast = false;
        nr = 0;
        stand(-1);
        P.geh(PLATZ.x, PLATZ.y, 0);
        lauf.start();
      },
      aus() {
        lauf.halt();
        ton.still();
        titel.remove();
        inHand = null;
        am.heim();
        P.ruhe();
        stand(-1);
      },
      bild({ aktiv, e, dt }) {
        const d = dt || 0.016;
        am.bild(d, aktiv);
        KB.g.visible = e > 0.5;
        KB.bild(d, aktiv && phase >= 0 ? alles : nichts);
        const vor = aktiv && W && (phase === PLANT || phase === WARTET);
        gk = nach(gk, vor ? 1 : 0, 8, d);
        text.zeig(aktiv && titel.isConnected ? 2 : vor ? 0 : aktiv && phase === FAEHRT && !inHand ? 1 : -1);
        text.bild();
        g.visible = gk > 0.01 && e > 0.004;
        if (!g.visible) return;
        /* einmal vorfahren, dann am Ziel warten */
        const s = sanft(klemm((A.zeit - seit - 0.3) / (VORFAHRT - 0.3))), x = phase === PLANT ? s : 1;
        q = ik(anStrecke(W, x, p), q || F.q, 0);
        G.stelle(q);
        G.stoff.uniforms.uK.value = bahn.U.uK.value = gk * e;
        bahn.U.uKopf.value = x * bahn.laenge;
        const t = teile[teil];
        if (!t) return;
        v.set(t.p.x, t.p.y, 0);
        ringe.forEach((r, i) => {
          r.setze(kreis(0.05 + 0.013 * i, 0.004, 64, 0, Math.PI * 2, v));
          r.U.uK.value = gk * e;
        });
      }
    };
  },
};
