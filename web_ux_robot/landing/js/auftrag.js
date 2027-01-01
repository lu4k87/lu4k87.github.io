// Auftrag je Steuerungskomponente: kleine Aufgabe zum Mitmachen. Karte im Text (tools/landing/kapitel.py), auf der Bühne der Weg der Greiferspitze
// zur nächsten Station; das Zeitband bleibt ohne Punkte (User 2026-12-28). Es zählt nur, was der Besucher selbst auslöst, nie die Vorführung.
import * as THREE from 'three';
import { Feier } from './feier.js';
import { farbe } from './buehne.js';
import { Faden } from './faden.js';
import { RUHIG, T, beiSprache, klemm, nach } from './hilfe.js';
import { FORM, TIEF } from './schablone.js';
const V = THREE.Vector3, NAME = { blau: ['Würfel', 'Cube'], rot: ['Rechteck', 'Rectangle'], gruen: ['Zylinder', 'Cylinder'] };
/** Drei Teile einsetzen: Dieser Auftrag zählt erst, wenn alle drei sitzen */
const DREI = ['ui', 'pad', 'touch'];
/** Geschaffte Aufträge früherer Besuche (User 2026-12-28): bleiben im Browser des Besuchers, sonst nirgends */
const MERK = 'project_docs_auftraege', gemerkt = () => { try { return (localStorage.getItem(MERK) || '').split(','); } catch { return []; } };
export class Auftrag {
  constructor(A, kap) {
    this.A = A;
    this.fertig = new Set();
    this.feier = new Feier(A);
    for (const k of kap) {
      const el = k.el.querySelector('.auftrag');
      if (el) k.auftrag = { el, stand: el.querySelector('.stand'), sag: el.querySelector('[role=status]'), formen: [...el.querySelectorAll('[data-form]')] };
    }
    this.kap = kap.filter((k) => k.auftrag && k.i); // das Deckblatt ist zum Ausprobieren da und zählt nicht mit
    /* erst über die Station, dann senkrecht hinunter: so führt man den Greifer auch */
    this.weg = new Faden(4, { farbe: farbe('akzent'), breite: 2.4, strich: 0.016, tief: false, scharf: true, ordnung: 7 });
    this.weg.visible = false;
    this.P = [new V(), new V(), new V()];
    this.deckt = 0;
    A.B.S.add(this.weg);
    A.schablone.hoerer.push((n) => {
      const k = A.regie.kap[A.akt], f = FORM[n];
      A.welle.los(f.x, f.y, 0.5);
      if ((DREI.includes(k.id) || k.o?.alle) && A.schablone.fehlt().length) return; // erst mit dem letzten Teil geschafft
      if (!A.schablone.vor || k.o?.mit?.()) this.gut(k, f);
    });
    beiSprache(() => { this.neu = true; });
    for (const id of gemerkt()) this.hake(this.kap.find((k) => k.id === id));
  }
  hake(k) {
    if (!k) return;
    this.fertig.add(k.id);
    k.auftrag.el.classList.add('fertig');
    this.neu = true;
  }
  /** Auftrag dieses Kapitels geschafft; das Licht im Ring startet bei x, y (sonst am Greifer) */
  gut(k, { x, y } = this.A.F.p) {
    if (!k.auftrag || this.fertig.has(k.id)) return;
    this.hake(k);
    this.feier.licht(x, y, this.kap.indexOf(k));
    k.auftrag.sag.textContent = T('Auftrag geschafft', 'Task done');
    try { localStorage.setItem(MERK, this.kap.filter((q) => this.fertig.has(q.id)).map((q) => q.id).join()); } catch { /* ohne Speicher gilt es für diesen Besuch */ }
  }
  /** Teil in der Hand oder nächstes fehlendes Teil, dazu der Punkt, an den die Spitze soll */
  ziel() {
    const { F, schablone: S } = this.A, t = F.teil;
    if (t) {
      const n = S.name.get(t), f = FORM[n];
      return { n, x: f.x, y: f.y, z: t.h - TIEF };
    }
    const q = S.naechstes(F.p, false);
    return q && { n: S.name.get(q), x: q.p.x, y: q.p.y, z: q.p.z + q.h };
  }
  bild(dt) {
    this.feier.bild(dt);
    const { A } = this, { F, schablone: S, regie: R } = A, k = R.kap[A.akt], K = k.auftrag, Z = K && S.offen && !S.vor ? this.ziel() : null, [a, b, c] = this.P;
    let weit = 0;
    if (Z) {
      a.copy(F.p);
      b.set(Z.x, Z.y, Math.max(F.p.z, Z.z));
      c.set(Z.x, Z.y, Z.z);
      weit = a.distanceTo(c);
      this.weg.setze(this.P);
      /* neue Station: Der Balken beginnt von vorn */
      const wer = Z.n + !!F.teil;
      if (this.wer !== wer) {
        this.wer = wer;
        this.ab = Math.max(weit, 0.05);
      }
    } else this.wer = null;
    this.deckt = nach(this.deckt, Z && weit > 0.03 && !R.start ? k.te : 0, 8, dt);
    this.weg.visible = this.deckt > 0.01;
    this.weg.U.uK.value = this.deckt * 0.9;
    if (!K || k.te < 0.02) return;
    /* Zahlen höchstens zehnmal je Sekunde: sonst flimmern sie */
    if (!this.neu && k === this.war && A.zeit - (this.zuletzt || 0) < 0.1 && A.zeit >= this.zuletzt) return;
    this.neu = false;
    this.war = k;
    this.zuletzt = A.zeit;
    const ist = this.fertig.has(k.id), n = this.kap.filter((x) => this.fertig.has(x.id)).length, x = S.falsch, name = (t) => T(...NAME[t]),
      text = x ? (x.frei ? T(`Hier passt nur: ${name(x.n)}`, `Only fits here: ${name(x.n)}`) : T('Hier liegt schon ein Teil', 'There is already a part here'))
        : Z ? T(`${name(Z.n)}: noch ${Math.round(weit * 1000)} mm`, `${name(Z.n)}: ${Math.round(weit * 1000)} mm to go`)
          : ist ? (k.i ? T(`Geschafft, ${n} von ${this.kap.length}`, `Done, ${n} of ${this.kap.length}`) : T('Geschafft', 'Done')) : (k.o?.vorfuehrung?.() ?? (S.offen && S.vor)) && !RUHIG && !A.pause ? T('Vorführung läuft', 'Demo running') : T('noch offen', 'still open');
    if (K.text !== text) {
      K.text = text;
      /* Teil und Restweg getrennt: am Deckblatt stehen sie links und rechts über dem Balken */
      const [wer, rest] = Z && !x ? text.split(/(?<=:)/) : [text];
      K.stand.replaceChildren(...[wer, rest].filter(Boolean).map((s) => Object.assign(document.createElement('span'), { textContent: s })));
    }
    K.el.classList.toggle('falsch', !!x);
    K.el.style.setProperty('--k', (Z ? klemm(1 - weit / this.ab) : +ist).toFixed(3));
    for (const f of K.formen) {
      f.classList.toggle('da', S.sitzt(f.dataset.form));
      f.classList.toggle('dran', Z?.n === f.dataset.form);
    }
  }
}
