// Der Befehl der Steuerungskomponente, die gerade dran ist, läuft gerade über die Bühne zum Sockel: weiche Lichtbahn auf dem Boden, darüber ein dünner Lichtschweif.
// Die übrigen Komponenten zeigen nichts (User 2026-12-27: Elf Leitungen, Ringe und Gravur wirkten unruhig und durcheinander).
import * as THREE from 'three';
import { farbe, uni } from '../buehne.js';
import { Faden } from '../faden.js';
import { RUHIG, nach } from '../hilfe.js';
import { V } from './helfer.js';
/** Rand des Sockels und Ort des Schilds „UX Robot Software“ (m) */
const INNEN = 0.135, KERN = 0.155;
/** Bei einem Gerät steht das Schild auf seiner Lichtbahn. Halbmesser (m), Seite, Winkel neben der Bahn: Kapitel, in denen dort Gerät, Teile oder Greifer im Weg wären */
const SCHILD = { touch: [0.50, 'r'], gazeui: [0.62, 'u'], vr: [0.20, 'l'], mr: [0.64, 'u'], geste: [0.45, 'u', 0.35] };
/** Lichtschweif: Bahnlängen je Sekunde · Bahnlängen bis zum nächsten (danach ist der Schweif ausgelaufen) */
const TEMPO = 0.45, PAUSE = 2;

/** breite, weiche Lichtbahn vom Sockel (innen) bis zum Gerät (aussen), ohne Kanten */
function lichtbahn(innen, aussen, f) {
  const l = aussen - innen, U = { uF: { value: f }, uK: { value: 0 }, uHell: uni.uHell }, m = new THREE.Mesh(
    new THREE.PlaneGeometry(l, 0.34).translate(innen + l / 2, 0, 0),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: U,
      vertexShader: 'varying vec2 q; void main(){ q=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 q; uniform vec3 uF; uniform float uK,uHell; void main(){ float x=abs(q.y-.5)*2.,b=mix(.30,.46,smoothstep(0.,1.,q.x)); float a=exp(-pow(x/b,2.)*1.5)*(1.-smoothstep(.82,1.,x))*smoothstep(0.,.10,q.x)*(1.-smoothstep(.93,1.,q.x)); gl_FragColor=vec4(uF*mix(1.15,.95,uHell),a*uK*mix(.28,.40,uHell));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`
    })
  );
  m.position.z = 0.0022;
  m.renderOrder = 4;
  m.U = U;
  return m;
}

export function leitungen(A) {
  if (A.leitungen) return A.leitungen;
  const g = new THREE.Group(), ak = farbe('akzent'), v = new V();
  g.visible = false;
  A.B.ring.add(g);
  const L = A.B.plaetze.map(({ position: { x, y } }) => {
    const r = Math.hypot(x, y) - 0.085, bahn = lichtbahn(INNEN, r, ak), schweif = new Faden(2, { farbe: ak, breite: 2.2, schweif: 0.17, grundk: 0, weich: 0.08 }), l = new THREE.Group();
    schweif.setze([new V(r, 0, 0.004), new V(INNEN, 0, 0.004)]);
    l.rotation.z = Math.atan2(y, x);
    l.add(bahn, schweif);
    g.add(l);
    return { l, bahn, schweif, k: 0, t: 0 };
  });
  let da = 0;
  return (A.leitungen = {
    /** an = 0 oder 1 · dran = Plätze, die gerade einen Befehl schicken */
    bild(dt, an, dran) {
      da = nach(da, an, 5, dt);
      g.visible = da > 0.01;
      if (!g.visible) return;
      L.forEach((l, i) => {
        const jetzt = dran.includes(i);
        l.k = nach(l.k, +jetzt, jetzt ? 5 : 3, dt);
        l.l.visible = da * l.k > 0.01;
        l.t = l.l.visible ? l.t + dt * TEMPO : 0; // jeder Einsatz beginnt am Gerät
        l.bahn.U.uK.value = l.schweif.U.uK.value = da * l.k;
        l.schweif.U.uKopf.value = RUHIG ? -1 : l.t % PAUSE * l.schweif.laenge;
      });
    },
    weg() {
      da = 0;
      g.visible = false;
    },
    /** Schild „UX Robot Software“: am Sockel auf der Seite der Kamera, bei Gerät nr auf dessen Lichtbahn */
    schild(k, nr, fest) {
      A.schilder.neu({
        kap: k,
        text: ['<b>UX Robot Software</b>'],
        still: true,
        art: 'stark',
        rang: 4,
        seite: (nr != null && SCHILD[k.id]?.[1]) || 'u',
        ort: () => {
          if (fest) return fest(v);
          if (nr != null) {
            A.B.plaetze[nr].getWorldPosition(v);
            const [r = 0.47, , neben = 0] = SCHILD[k.id] || [], w = Math.atan2(v.y, v.x) + neben;
            return v.set(Math.cos(w) * r, Math.sin(w) * r, 0.004);
          }
          const c = A.B.K.position, a = Math.atan2(c.y, c.x);
          return v.set(Math.cos(a) * KERN, Math.sin(a) * KERN, 0.03);
        }
      });
    }
  });
}
/** Kapitel anschließen; nr = Platz der Komponente (0 … 10), ohne = Übersicht: Dort leuchtet die Bahn des Geräts, das gerade dran ist.
 *  Wechselt im Kapitel, wer steuert (Remote Control), liefert es dran() = Plätze, die gerade steuern, und softwareOrt() = fester Ort für das Schild */
export const angeschlossen = (kapitel, nr) => ({
  ...kapitel,
  async bau(A, k) {
    const f = await kapitel.bau(A, k), L = leitungen(A), { bild, aus } = f, links = nr == null ? [...document.querySelectorAll('#uebersicht .wahl a')] : null;
    L.schild(k, nr, f.softwareOrt);
    f.bild = (x) => {
      bild.call(f, x);
      if (!x.aktiv) return;
      const i = links ? links.findIndex((a) => a.matches('.stark, .an')) : nr;
      L.bild(x.dt, x.e > 0.35 ? 1 : 0, f.dran ? f.dran() : i < 0 ? [] : [i]);
    };
    f.aus = (n) => {
      aus?.call(f, n);
      if (!n?.leitung) L.weg();
    };
    return f;
  },
  leitung: true
});
