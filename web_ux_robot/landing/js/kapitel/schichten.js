// Architektur als Leitstand (User 2027-01-01, Schicht:D): Sechs Zeilen sind die Schichten, sechs Spalten die Schritte eines Befehls. Ein Zeiger läuft von der Eingabe bis zur Fahrt, Linien zeigen jede Übergabe, die letzte Zeile zeichnet die Gelenke des Arms mit.
// Ein Klick auf „Eingabegeräte“ tauscht das Gerät: Nur diese Zeile ändert sich.
import * as THREE from 'three';
import { Ablauf } from '../ablauf.js';
import { farbe } from '../buehne.js';
import { Faden } from '../faden.js';
import { RUHIG, T as spr, beiSprache, klemm, nach, rad, sanft, stufe } from '../hilfe.js';
import { V, schein } from './helfer.js';
import { AUF, maske, schrift } from './schrift.js';
import { netz } from './sicher.js';
import { Wahl } from './technik1.js';

const N = 6, DAUER = 16, W0 = 40 * rad, PRUEF = [0.6515, 0.0128]; // Zeilen · ein Durchlauf (s) · Drehung zur Kamera · erste Prüfung und Abstand auf der Zeitachse
/* Zeitachse 0…1. Es ist ein Beispiel, keine Messung */
const PHASE = [[0, 'Eingeben', 'Enter'], [0.185, 'Anzeigen', 'Show'], [0.335, 'Planen', 'Plan'], [0.495, 'Freigeben', 'Approve'], [0.645, 'Prüfen', 'Check'], [0.745, 'Fahren', 'Move']];
/* Zeile, von, bis, Text: immer derselbe Ablauf, egal welches Gerät */
const BLOCK = [
  [0, 0.008, 0.177, 'Würfel holen', 'Fetch cube'], [0, 0.503, 0.637, 'Ja, los', 'Yes, go'], [2, 0.193, 0.327, 'Ziel', 'Target'], [2, 0.503, 0.637, 'Vorschau', 'Preview'],
  [3, 0.343, 0.487, 'MoveIt 2', 'MoveIt 2'], [3, 0.753, 0.992, 'ros2_control', 'ros2_control'], [4, 0.753, 0.992, 'Watchdog', 'Watchdog']
];
/* Übergaben: Zeitpunkt, von Zeile, nach Zeile */
const WEG = [[0.185, 1, 2], [0.335, 2, 3], [0.495, 3, 2], [0.645, 0, 4], [0.745, 4, 5]];
const DAZU = [['gibt Ziel und Freigabe', 'sets goal, approves'], null, ['UX | Control Interface', 'UX | Control Interface'], ['Jazzy, MoveIt 2, KI', 'Jazzy, MoveIt 2, AI'], ['sieben Prüfungen', 'seven checks'], ['xArm Lite 6', 'xArm Lite 6']];
const GERAET = [['mikrofon', 'Mikrofon', 'Microphone'], ['gamepad', 'Gamepad', 'Gamepad'], ['handraum', 'Handgeste', 'Hand gesture']], ICON = ['menschen', null, 'fenster', 'ros', 'schild', 'arm'];
/* Anzeige (m): Breite, Höhe, Kopfzeile, Spalte der Namen, Rand. klein = ohne Nebenzeilen, damit die Namen auf kleinen Fenstern lesbar bleiben */
const GROSS = { B: 1.80, H: 0.98, KOPF: 0.085, NAME: 0.405, RAND: 0.035 }, KLEIN = { B: 1.20, H: 0.80, KOPF: 0.02, NAME: 0.50, RAND: 0.03, klein: true };
/* Anordnung: Platz der Anzeige, Ausschnitt (Mitte rechts und hoch, Breite, Höhe) */
const LAGEN = {
  neben: { m: GROSS, ort: [-1.115, 0.20, 0.585], x: -0.80, z: 0.525, b: 2.45, h: 1.18 },
  ueber: { m: GROSS, ort: [-0.60, 0.20, 1.035], x: -0.56, z: 0.77, b: 1.96, h: 1.66 },
  klein: { m: KLEIN, ort: [-0.10, 0.20, 0.97], x: -0.10, z: 0.72, b: 1.28, h: 1.64 } // oben Luft für die Kopfleiste auf dem Handy
};
const ABSTAND = 5.5, ZUSATZ = 0.025; // Kamera zur Anzeige · kleinste Schrift (m)
/** Lage, die in der freien Fläche am größten wird; unter 11 px Schrift die kleine Anzeige */
const lageFuer = (F) => {
  const px = (L) => Math.min(F.w / L.b, F.h / L.h), n = px(LAGEN.neben) >= px(LAGEN.ueber) ? 'neben' : 'ueber';
  return px(LAGEN[n]) * ZUSATZ < 11.2 ? 'klein' : n;
};
/** Kamera gegenüber der Anzeige, lange Brennweite: Zeilen und Spalten bleiben gerade */
const kamera = (L) => [[9, 0], [8, 2]].map(([neig, dreh]) => {
  const w = W0 - Math.PI / 2 + dreh * rad, t = [Math.cos(W0) * L.x, Math.sin(W0) * L.x, L.z], n = Math.cos(neig * rad) * ABSTAND;
  return { c: [t[0] + Math.cos(w) * n, t[1] + Math.sin(w) * n, t[2] + Math.sin(neig * rad) * ABSTAND], t, f: 2 * Math.atan(L.h / 2 / ABSTAND) / rad, q: L.b / L.h, b: 0 };
});
const ecken = (b, h, r) => {
  const s = new THREE.Shape(), x = b / 2 - r, y = h / 2 - r;
  s.moveTo(-x, -y - r);
  [[x, -y, -0.5], [x, y, 0], [-x, y, 0.5], [-x, -y, 1]].forEach(([a, c, w]) => s.absarc(a, c, r, w * Math.PI, (w + 0.5) * Math.PI));
  return s;
};

const KOPF = `uniform sampler2D tM; uniform float uT,uSel,uSelK,uForm,uAlt,uW,uKopf,uZh; uniform vec2 uM,uX; uniform vec3 uTx,uAkz,uWeg[${WEG.length}]; uniform float uPh[${PHASE.length + 1}]; uniform vec4 uBl[${BLOCK.length}]; uniform vec2 uBt[${BLOCK.length}];
float form(float n,float i){ return n<.5?.14+.86*abs(sin(i*1.7)*sin(i*.31+.4))*(.5+.5*abs(sin(i*.12))):n<1.5?.5+.45*sin(i*.17):.10+.88*exp(-pow(mod(i,16.)-8.,2.)/11.); }`;
/* q = Ort von links oben (m), t = Zeitachse, zeile und zy = Zeile und Höhe darin, w = Kantenbreite eines Bildpunkts */
const ANZEIGE = `
  vec2 q=vec2(p.x+uM.x*.5,uM.y*.5-p.z); vec3 m=min(texture2D(tM,vec2(q.x/uM.x,1.-q.y/uM.y)).rgb*1.45,1.);
  float w=fwidth(q.x)*.75,lang=uX.y-uX.x,t=(q.x-uX.x)/lang,zn=(q.y-uKopf)/uZh,zeile=floor(zn),zy=(fract(zn)-.5)*uZh,unten=uKopf+6.*uZh; bool innen=zeile>=0.&&zeile<6.;
  vec3 grund=mix(vec3(.020,.026,.030),vec3(.955,.965,.968),uHell); c=grund; a=mix(.93,.94,uHell);
  for(int i=0;i<${PHASE.length};i++) if(uT>=uPh[i]&&uT<uPh[i+1]&&t>=uPh[i]&&t<uPh[i+1]&&q.y<unten) c=mix(c,uTx,.05);
  if(innen){ float s=abs(zeile-uSel)<.5?uSelK:0.; c=mix(c,uAkz,s*max(mix(.09,.20,uHell),smoothstep(w,-w,q.x-.006))); }
  float l=0.; for(int i=0;i<7;i++) l=max(l,1.-smoothstep(w*.6,w*1.8,abs(q.y-uKopf-float(i)*uZh))); c=mix(c,uTx,l*.20);
  l=0.; for(int i=0;i<${PHASE.length};i++) l=max(l,1.-smoothstep(w*.6,w*1.8,abs(t-uPh[i])*lang)); if(q.y>.02&&q.y<unten) c=mix(c,uTx,l*.13);
  for(int i=0;i<${WEG.length};i++){ vec3 g=uWeg[i]; float x=uX.x+g.x*lang,k=(1.-smoothstep(w,w*2.4,abs(q.x-x)-.0008))*step(min(g.y,g.z),q.y)*step(q.y,max(g.y,g.z)); k=max(k,1.-smoothstep(-w,w,length(q-vec2(x,g.z))-.0065)); c=mix(c,uAkz,k*smoothstep(0.,.02,uT-g.x)); }
  float auf=0.;
  for(int i=0;i<${BLOCK.length};i++){ vec4 b=uBl[i]; vec2 e=abs(q-b.xy)-b.zw+.011; float d=length(max(e,0.))+min(max(e.x,e.y),0.)-.011; if(d<w*2.){ float in_=1.-smoothstep(-w,w,d),war=smoothstep(0.,.008,uT-uBt[i].y),an=smoothstep(0.,.008,uT-uBt[i].x)*(1.-war),k=max(an,war);
    c=mix(c,mix(grund,uTx,.07),in_); c=mix(c,uAkz,in_*(war*mix(.15,.20,uHell)+an)); c=mix(c,mix(uTx,uAkz,k),(1.-smoothstep(w*.5,w*1.7,abs(d+w)))*mix(.34,1.,k)); auf=max(auf,an*in_); } }
  if(zeile==1.&&(t>.006&&t<.180||t>.503&&t<.637)){ float r=lang/258.,n=(t-.008)*lang/r,i=floor(n); if(t>.5) i-=118.; float an=step(t,uT),h=max(.0016,mix(form(uAlt,i),form(uForm,i),uW)*uZh*.36*mix(.16,1.,an));
    c=mix(c,mix(mix(grund,uTx,.35),uAkz,an),(1.-smoothstep(.27,.27+w/r,abs(fract(n)-.5)))*(1.-smoothstep(-w,w,abs(zy)-h))); }
  if(zeile==4.&&t>.645&&t<.745){ float n=(t-${PRUEF[0]})/${PRUEF[1]},i=floor(n); if(i>=0.&&i<7.){ float d=max((abs(fract(n)-.5)-.3)*${PRUEF[1]}*lang,abs(zy)-uZh*.25); c=mix(c,mix(mix(grund,uTx,.16),uAkz,step(${PRUEF[0]}+(i+.5)*${PRUEF[1]},uT)),1.-smoothstep(-w,w,d)); } }
  float o=max(uKopf-.015,.012); if(q.y>o&&q.y<unten) c=mix(c,uTx,(1.-smoothstep(w*.9,w*2.2,abs(t-uT)*lang))*.9); vec2 z=q-vec2(uX.x+uT*lang,o); c=mix(c,uTx,1.-smoothstep(-w,w,max(abs(z.x)*1.25+z.y*.9-.008,-z.y-.007)));
  c=mix(c,uTx,m.r); c=mix(c,uAkz,m.g*(1.-m.r)); c=mix(c,mix(uTx,mix(vec3(.01,.06,.05),vec3(1.),uHell),auf),m.b); a=max(a,max(m.r,max(m.g,m.b))); c/=mix(1.25,.92,uHell);`;

/** Anzeige in einer Größe: Rahmen, Scheibe, drei Gerätenamen zum Tauschen, sechs Gelenklinien */
function anzeige(M, k) {
  const { B, H, KOPF: O, NAME, RAND, klein } = M, P = new THREE.Group(), ZH = (H - O - (klein ? 0.02 : 0.03)) / N, X0 = NAME + 0.02, X1 = B - RAND, X = (t) => X0 + t * (X1 - X0), Z = (s) => O + (s + 0.5) * ZH, ak = farbe('akzent'), tx = farbe('text'),
    dicht = klein ? 1600 : 2000, tName = RAND + (klein ? 0.080 : 0.072), gName = klein ? 0.054 : 0.033, zIcon = klein ? 0.058 : 0.050;
  const aussen = ecken(B + 0.016, H + 0.016, 0.026);
  aussen.holes.push(ecken(B + 0.002, H + 0.002, 0.019));
  const rahmen = netz(new THREE.ExtrudeGeometry(aussen, { depth: 0.016, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0012, bevelSegments: 3, curveSegments: 16 }).translate(0, 0, -0.008).rotateX(Math.PI / 2), 'alu', null);
  rahmen.castShadow = false;
  const U = {
    tM: { value: null }, uT: { value: 0 }, uSel: { value: 0 }, uSelK: { value: 0 }, uForm: { value: 0 }, uAlt: { value: 0 }, uW: { value: 1 }, uTx: { value: tx }, uAkz: { value: ak },
    uM: { value: new THREE.Vector2(B, H) }, uX: { value: new THREE.Vector2(X0, X1) }, uKopf: { value: O }, uZh: { value: ZH }, uPh: { value: [...PHASE.map((p) => p[0]), 1] },
    uBl: { value: BLOCK.map(([s, a, b]) => new THREE.Vector4((X(a) + X(b)) / 2, Z(s), (X(b) - X(a)) / 2, ZH * 0.33)) }, uBt: { value: BLOCK.map(([, a, b]) => new THREE.Vector2(a, b)) }, uWeg: { value: WEG.map(([t, a, b]) => new V(t, Z(a), Z(b))) }
  };
  const scheibe = schein(new THREE.ShapeGeometry(ecken(B, H, 0.018), 12).rotateX(Math.PI / 2), ANZEIGE, { farbe: tx, ordnung: 10, kopf: KOPF, u: U });
  scheibe.material.depthWrite = true; // Ordnung ab 10: nach dem Lichtkegel (kegel.js, 9), sonst legt er sich über die Schrift
  U.uK = scheibe.material.uniforms.uK;
  P.add(rahmen, scheibe);
  const ort = (x, y, t = -0.002) => new V(x - B / 2, t, H / 2 - y);
  const gelenke = Array.from({ length: 6 }, (_, j) => {
    const f = new Faden(96, { farbe: j % 2 ? ak : tx, breite: 2.4, ordnung: 11, matt: true }), Q = Array.from({ length: 96 }, (_, i) => ort(X(0.753 + 0.239 * i / 95), Z(5), -0.003));
    P.add(f);
    return { f, Q };
  });
  const A = { P, U, rahmen, gelenke, ort, Z, ZH, H, NAME, schilder: [] };
  /** Texte in der Sprache der Seite; die Namen stehen nur einmal, in der Liste neben der Szene */
  A.beschrifte = () => {
    const zeilen = [...k.el.querySelectorAll('.schichten button')].map((e) => [e.children[0].textContent, e.children[1].textContent.replaceAll('\u00a0', ' ').replace(/ (und|and) .*/, '')]);
    U.tM.value?.dispose();
    U.tM.value = maske(B, H, dicht, (z) => {
      if (!klein) {
        z.text(spr('Beispielbefehl', 'Sample command'), RAND, 0.056, 0.030, { d: 500, b: NAME - RAND - 0.03 });
        for (const [t, ...n] of PHASE) z.text(spr(...n), X(t) + 0.012, 0.056, 0.027);
      }
      zeilen.forEach(([nr, name], s) => {
        if (ICON[s]) z.zeichen(ICON[s], RAND + 0.024, Z(s), zIcon);
        z.text(name, tName, Z(s) + (klein ? 0.017 : -0.003), gName, { d: 500, b: klein ? NAME - tName - 0.01 : 0.228 });
        if (klein) return;
        if (DAZU[s]) z.text(spr(...DAZU[s]), tName, Z(s) + 0.036, ZUSATZ, { b: 0.30 });
        z.text(nr, NAME - 0.008, Z(s) - 0.005, ZUSATZ, { a: 'right' });
      });
      if (!klein) for (const [s, a, b, ...t] of BLOCK) z.text(spr(...t), (X(a) + X(b)) / 2, Z(s) + 0.0105, 0.030, { d: 500, a: 'center', f: AUF, b: X(b) - X(a) - 0.02 });
    });
    for (const g of A.schilder) {
      P.remove(g);
      g.material.uniforms.tM.value.dispose();
      g.material.dispose();
      g.geometry.dispose();
    }
    A.schilder = GERAET.map(([z, ...n]) => {
      const g = schrift(0.36, ZH * 0.9, dicht, (c) => {
        c.zeichen(z, 0.024, ZH * 0.45, zIcon);
        if (!klein) c.text(spr(...n), tName - RAND, ZH * 0.45 + 0.036, ZUSATZ);
      });
      g.position.copy(ort(RAND + 0.18, Z(1)));
      P.add(g);
      return g;
    });
  };
  return A;
}

export const schichten = {
  ohneKlein: true,
  ring: -0.6,
  dreh: 0.9, // von hinten stünde die Schrift verkehrt herum
  kamera: kamera(LAGEN.neben),
  async bau(A, k) {
    await Promise.all([400, 500].map((g) => document.fonts.load(g + ' 40px "Geist"'))).catch(() => {});
    const T = new THREE.Group(), W = new Wahl(k, N, 9), v = new V(), gebaut = new Map();
    T.rotation.z = W0;
    A.B.S.add(T);
    let L = null, D = null, uhr = 0, form = 0, alt = 0, misch = 1, q = 0, anZeit = 0;
    const leere = () => {
      q = 0;
      D?.gelenke.forEach((g) => { g.q0 = undefined; });
    };
    const stelle = (name) => {
      if (L === name) return;
      L = name;
      const { m, ort } = LAGEN[name];
      if (!gebaut.has(m)) {
        const neu = anzeige(m, k);
        neu.P.rotation.x = -8 * rad;
        T.add(neu.P);
        gebaut.set(m, neu);
        neu.beschrifte();
      }
      D = gebaut.get(m);
      for (const g of gebaut.values()) g.P.visible = g === D;
      D.P.position.set(...ort);
      A.regie?.stell(k.id, kamera(LAGEN[name]));
      leere();
    };
    stelle(A.regie ? lageFuer(A.regie.platzVon(k)) : 'neben');
    beiSprache(() => gebaut.forEach((g) => g.beschrifte()));
    const tausche = () => {
      alt = form;
      form = (form + 1) % GERAET.length;
      misch = 0;
    };
    const waehle = (s) => {
      W.nimm(s);
      if (s === 1) tausche();
    };
    for (let s = 0; s < N; s++) {
      /* Klickfläche = ganzes Namensfeld der Zeile; das Schild entfällt, der Name steht ja darin */
      const g = A.griffe.neu({
        kap: k,
        name: [`Schicht L-0${N - s}`, `Layer L-0${N - s}`],
        art: 'leer still feld knopf greif stumm',
        ort: () => {
          const a = A.griffe.px(D.P.localToWorld(v.copy(D.ort(0.012, D.Z(s) - D.ZH * 0.42)))), b = A.griffe.px(D.P.localToWorld(v.copy(D.ort(D.NAME - 0.002, D.Z(s) + D.ZH * 0.42))));
          g.b.style.setProperty('--mass', Math.abs(b.x - a.x).toFixed(0) + 'px');
          g.b.style.setProperty('--hoch', Math.abs(b.y - a.y).toFixed(0) + 'px');
          return D.P.localToWorld(v.copy(D.ort(D.NAME / 2 + 0.005, D.Z(s)))).clone();
        },
        an: () => k.e > 0.9,
        klick: () => waehle(s)
      });
    }
    const ab = new Ablauf(A, { orte: [[0.30, -0.14, 0.2], [0.24, 0.20, 0.9]], tempo: 0.2 });
    return {
      fuehrt: true,
      gruppe: T,
      teile: { blau: [0.30, -0.14, 0.2], rot: [0.36, 0.05, 0.5], gruen: [0.17, 0.25, 0] },
      tu: { schicht: (b) => waehle(+b.dataset.n) },
      stand: () => ({ lage: L, zeit: uhr / DAUER, geraet: form, wahl: W.i, anzeige: D }),
      an: () => {
        ab.an();
        W.rest = uhr = 0;
        anZeit = A.zeit;
        leere();
      },
      bild({ u, e, dt, aktiv }) {
        T.visible = e > 0.01;
        if (!T.visible) return;
        const d = dt || 0.016, da = sanft(klemm((e - 0.2) / 0.6));
        stelle(lageFuer(A.regie.platzVon(k)));
        W.bild(stufe(u, 0.06, 1), d);
        if (aktiv) uhr += Math.min(d, 0.05);
        if (uhr > DAUER * 1.12) {
          uhr = 0;
          tausche();
          leere();
        }
        const t = RUHIG ? 1 : Math.min(1, uhr / DAUER), { U, gelenke, schilder } = D;
        misch = RUHIG ? 1 : Math.min(1, misch + d / 0.7);
        U.uT.value = t;
        if (Math.abs(U.uSel.value - W.i) > 0.5) {
          U.uSelK.value = nach(U.uSelK.value, 0, 14, d);
          if (U.uSelK.value < 0.05) U.uSel.value = W.i;
        } else U.uSelK.value = nach(U.uSelK.value, 1, 7, d);
        U.uForm.value = form;
        U.uAlt.value = alt;
        U.uW.value = sanft(misch);
        U.uK.value = da;
        D.rahmen.visible = e > 0.3;
        D.P.scale.setScalar(0.96 + 0.04 * da);
        schilder.forEach((s, i) => { s.material.uniforms.uDa.value = da * (i === form ? sanft(misch) : i === alt ? 1 - sanft(misch) : 0); });
        const n = 95, j = Math.floor(klemm((t - 0.753) / 0.239) * n), hoch = D.ZH / 0.144;
        gelenke.forEach((g, i) => {
          for (let m = q; m <= j; m++) g.Q[m].z = D.H / 2 - D.Z(5) + hoch * ((2.5 - i) * 0.0155 + klemm((A.arm.q[i] - (g.q0 ??= A.arm.q[i])) * 0.022, -0.02, 0.02));
          for (let m = j + 1; m <= n; m++) g.Q[m].z = g.Q[j].z;
          g.f.setze(g.Q);
          g.f.U.uBis.value = Math.max(1e-4, g.f.laenge * j / n);
          g.f.U.uK.value = t > 0.753 ? da : 0;
        });
        q = j;
        if (aktiv) ab.schritt(d, null);
        if (aktiv && A.zeit - anZeit > 0.4) A.fluss.fest.fill(W.i === N - 1 ? 0.5 : 0); // unterste Schicht: der Prüfring auf dem Tisch leuchtet
      },
      aus() { A.fluss.fest.fill(0); }
    };
  }
};
