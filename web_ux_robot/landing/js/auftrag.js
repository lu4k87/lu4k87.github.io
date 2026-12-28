// Auftrag je Steuerungskomponente: kleine Aufgabe zum Mitmachen. Karte im Text (tools/landing/kapitel.py), auf der Bühne der Weg der Greiferspitze
// zur nächsten Station, im Zeitband ein Punkt je geschafftem Auftrag. Es zählt nur, was der Besucher selbst auslöst, nie die Vorführung.
import * as THREE from 'three';
import { farbe } from './buehne.js';
import { Faden } from './faden.js';
import { T, beiSprache, klemm, nach } from './hilfe.js';
import { FORM, TIEF } from './schablone.js';
const V = THREE.Vector3, NAME = { blau: ['Würfel', 'Cube'], rot: ['Quader', 'Block'], gruen: ['Zylinder', 'Cylinder'] };
export class Auftrag {
  constructor(A, kap) {
    this.A = A;
    this.fertig = new Set();
    for (const k of kap) {
      const el = k.el.querySelector('.auftrag');
      if (el) k.auftrag = { el, stand: el.querySelector('.stand'), sag: el.querySelector('[role=status]'), balken: el.querySelector('.mass > i'), formen: [...el.querySelectorAll('[data-form]')] };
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
      if ((!A.schablone.vor || k.o?.mit?.()) && !(k.o?.alle && A.schablone.fehlt().length)) this.gut(k); // alle: erst mit dem letzten Teil geschafft
    });
    beiSprache(() => { this.neu = true; });
  }
  /** Auftrag dieses Kapitels geschafft */
  gut(k) {
    if (!k.auftrag || this.fertig.has(k.id)) return;
    this.fertig.add(k.id);
    k.auftrag.el.classList.add('fertig');
    this.A.band.marken[k.i].classList.add('gut');
    k.auftrag.sag.textContent = T('Auftrag geschafft', 'Task done');
    this.neu = true;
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
          : ist ? (k.i ? T(`Geschafft, ${n} von ${this.kap.length}`, `Done, ${n} of ${this.kap.length}`) : T('Geschafft', 'Done')) : T('noch offen', 'still open');
    if (K.text !== text) K.stand.textContent = K.text = text;
    K.el.classList.toggle('falsch', !!x);
    K.balken.style.setProperty('--k', (Z ? klemm(1 - weit / this.ab) : +ist).toFixed(3));
    for (const f of K.formen) {
      f.classList.toggle('da', S.sitzt(f.dataset.form));
      f.classList.toggle('dran', Z?.n === f.dataset.form);
    }
  }
}
