// Am Tisch mit der Person: einen Satz sprechen, ein Teil in ihre offene Hand legen, es zurückstellen (Einstieg und „Simulierte Person“)
import { klemm, misch, nach } from '../hilfe.js';
import { V, Worte } from './helfer.js';
import { ton } from '../ton.js';
/** Platz der drei Teile · Punkt, an dem der Greifer übergibt */
export const HEIMAT = { blau: [0.27, -0.13, 0.2], rot: [0.345, 0.045, 1.2], gruen: [0.20, 0.17, 0] };
export const UEB = new V(0.18, 0.335, 0.30);
/** Unterseite des Teils bei der Übergabe */
const AUF = UEB.z - 0.04;
/** Greifer vor und nach der Übergabe: 7,5 cm über der Hand und näher am Roboter, denn senkrecht darüber reicht der Arm nicht hin */
export const ueber = (p) => {
  const r = Math.hypot(p.x, p.y), n = Math.min(r, 0.35) / r;
  return new V(p.x * n, p.y * n, UEB.z + 0.075);
};
/** So weit beugt sich die Person vor, damit die Hand ohne gestreckten Arm unter das Teil reicht (rad) */
export const VOR = 0.26;
export const ablage = (t) => UEB.clone().setZ(AUF + t.h);
export const oben = (t) => new V(t.p.x, t.p.y, t.p.z + t.h + 0.001);
export const warteBis = async (A, f, s, da) => {
  const e = A.zeit + s;
  while (da() && A.zeit < e && !f()) await new Promise((r) => requestAnimationFrame(r));
};
/** Satz neben dem Mund; schmal steht er über dem Kopf, nie vor dem Gesicht */
const MUND = new V(0.13, -0.04, 0.06), UEBER = new V(0, 0, 0.24);

export class Tisch {
  constructor(A, k, P) {
    this.A = A;
    this.P = P;
    this.nah = this.nk = this.satzAn = 0; // nah: Die Hand nimmt das Teil zu sich heran
    this.rede = null;
    const hp = new V(), sprech = new V();
    /** Unterseite des Teils in der offenen Hand: unter dem Greifer, beim Ansehen näher am Körper */
    this.hand = () => hp.set(misch(UEB.x, 0.166, this.nk), misch(UEB.y, 0.355, this.nk), misch(AUF, 0.31, this.nk));
    this.satz = new Worte(A, k, { ort: () => P.fig.pos('Head', sprech).add(A.regie.quer ? MUND : UEBER), seite: 'r', schmal: 'o' });
  }
  /** Sie spricht einen Satz: Wörter und Lippen im selben Takt; laut = Dauer der Aufnahme oder 0. Liefert die Dauer */
  sage(text, laut = 0) {
    const w = text.split(' ').length, D = laut || 0.2 + w * 0.32;
    this.satz.setze(this.stumm ? '' : text); // stumm: Der Satz steht schon im Kapiteltext
    this.satz.bis(0);
    this.P.sprich(text, D, 0.22, laut ? () => ton.pegel() : null);
    this.rede = { t: -0.22, je: D * 0.86 / w, D };
    return D + 0.22;
  }
  /** Teil holen und in die offene Hand legen; true, wenn sie es hat */
  async gib(t, da) {
    const { A, P } = this, F = A.F, u = ablage(t), uo = ueber(UEB), auf = oben(t), o = auf.clone().setZ(0.24);
    if (!await F.fahre([{ p: o, w: t.w, tempo: 0.42 }, { p: auf, tempo: 0.2, tu: () => F.greife(t), warte: 0.12 }, { p: o, tempo: 0.34 }]) || !da()) return false;
    /* erst wenn der Greifer da ist, reicht sie die Hand; sie liegt bereit, während er absenkt (User 2026-12-28: nicht so lange mit offener Hand warten) */
    const reiche = () => {
      P.schau(UEB);
      P.beugeSoll = VOR;
      P.empfange(Object.keys(A.teile).find((n) => A.teile[n] === t), this.hand);
    };
    if (!await F.fahre([{ p: uo, w: 0, tempo: 0.32, tu: reiche }, { p: u, tempo: 0.07, warte: 0.5 }]) || !da()) return false;
    await warteBis(A, () => P.handDa(), Infinity, da); // ohne Hand darunter lässt er nie los
    if (!da() || !await F.fahre([
      { p: u, tempo: 0.05, tu: () => { F.loese(); P.nimm(t); }, warte: 0.4 },
      { p: uo, tempo: 0.14 }
    ]) || !da()) return false;
    P.auf = false; // erst jetzt ist der Greifer weg
    this.nah = 1;
    P.beugeSoll = 0.05;
    P.schau(() => t.m.position);
    return true;
  }
  /** Der Greifer holt das Teil aus der Hand und stellt es an seinen Platz */
  async zurueck(t, [x, y, w], da) {
    const { A, P } = this, F = A.F, uo = ueber(UEB), ab = new V(x, y, t.h + 0.002), hoch = ab.clone().setZ(0.24),
      zu = () => new V(t.m.position.x, t.m.position.y, t.m.position.z + t.h + 0.001);
    P.schau(() => A.arm.spitze);
    /* wie in gib(): Sie öffnet die Hand erst, wenn der Greifer da ist */
    const reiche = () => {
      this.nah = 0;
      P.auf = true;
      P.beugeSoll = VOR;
    };
    if (!await F.fahre([{ p: uo, w: 0, tempo: 0.27, tu: reiche }, { p: ablage(t).setZ(AUF + t.h + 0.004), tempo: 0.08 }]) || !da()) return;
    await warteBis(A, () => this.nk < 0.02 && P.handDa(), Infinity, da);
    if (!da()) return;
    if (!await F.fahre([{ p: zu(), tempo: 0.08, tu: () => { P.gib(); F.greife(t); }, warte: 0.25 }, { p: uo, tempo: 0.2 }]) || !da()) return;
    P.ruhe();
    await F.fahre([{ p: hoch, w, tempo: 0.34 }, { p: ab, tempo: 0.16, tu: () => { t.p.set(x, y, 0); F.loese(); t.p.z = 0; }, warte: 0.15 }, { p: hoch, tempo: 0.3 }]);
  }
  /** alles still, das Teil liegt wieder auf dem Tisch */
  heim(orte = HEIMAT) {
    const { A, P } = this, t = P.gib();
    if (t) t.los = true;
    if (A.F.teil) A.F.loese();
    A.F.faktor = 1;
    A.ordne(orte);
    this.nah = 0;
    this.rede = null;
  }
  bild(dt, aktiv) {
    this.nk = nach(this.nk, this.nah, 3.4, dt);
    this.satz.k = this.satzAn = nach(this.satzAn, this.rede && aktiv && !this.stumm ? 1 : 0, 12, dt);
    const r = this.rede;
    if (!r) return;
    r.t += dt;
    this.satz.bis(klemm(Math.floor(r.t / r.je) + 1, 0, 99));
    if (r.t > r.D + 0.9) this.rede = null;
  }
}
