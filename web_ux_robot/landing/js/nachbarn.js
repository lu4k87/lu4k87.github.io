// Kleine Geräte, die hinter Titel, Wegzeile oder Statusanzeige stünden, treten zurück: Schrift und Gerät stören sich nicht, und es wird weniger gezeichnet
import * as THREE from 'three';
const V = THREE.Vector3;
/** Luft um die Schrift (px) · so viel mehr Abstand braucht ein Gerät, bevor es wiederkommt (px) */
const LUFT = 14, WIEDER = 26;
export function nachbarn(A) {
  const v = new V(), box = new THREE.Box3(), flaechen = [];
  let kap = null, nr = 0;
  /** Ecken des Geräts in den Koordinaten seines Platzes; einmal gemessen */
  const ecken = (o, platz) => {
    o.g.updateWorldMatrix(true, true); // der Ring dreht sich beim Kapitelwechsel: Platz und Gerät müssen aus demselben Bild stammen
    box.setFromObject(o.g, true);
    return Array.from({ length: 8 }, (_, i) => platz.worldToLocal(new V(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z)));
  };
  const lies = (k) => {
    flaechen.length = 0;
    for (const e of [...k.el.querySelectorAll('.untertitel > p'), document.querySelector('.werte')]) {
      const r = e?.getBoundingClientRect();
      if (r?.width) flaechen.push([r.left, r.top, r.right, r.bottom]);
    }
  };
  return () => {
    const R = A.regie, k = R.kap[A.akt], aus = !R.quer || k.kleinAb || !k.o;
    if (k !== kap || ++nr % 20 === 0) {
      kap = k;
      if (!aus) lies(k);
    }
    A.klein.forEach((o, i) => {
      if (!o.g) return;
      if (aus) {
        o.weicht = false;
        return;
      }
      const P = A.B.plaetze[i];
      if (!o.ecken) {
        if (!o.g.visible) return;
        o.ecken = ecken(o, P);
      }
      let a = 1e9, b = 1e9, c = -1e9, d = -1e9;
      for (const e of o.ecken) {
        const p = A.griffe.px(P.localToWorld(v.copy(e)));
        a = Math.min(a, p.x), b = Math.min(b, p.y), c = Math.max(c, p.x), d = Math.max(d, p.y);
      }
      const m = LUFT + (o.weicht ? WIEDER : 0);
      o.weicht = flaechen.some((f) => a < f[2] + m && c > f[0] - m && b < f[3] + m && d > f[1] - m);
    });
  };
}
