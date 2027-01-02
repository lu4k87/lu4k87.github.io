// Schluss: Der Arm schweißt Name und E-Mail in die Tischplatte. Zuerst immer die Angaben aus dem Kontakt; ändert der Besucher sie links, schreibt er neu.
import * as THREE from 'three';
import { farbe, uni } from '../buehne.js';
import { RUHIG, T, beiSprache, klemm, misch, nach } from '../hilfe.js';
import { gravur } from '../lablogo.js';
import { breite, schreibbar, zeile } from '../schrift.js';
import { V, lage, schein } from './helfer.js';
import { Funken, GLUT } from './funken.js';

/** Zwei gerade Zeilen vor dem Arm, von der Kamera aus waagerecht (User 2026-12-26), haarfein geschrieben (User 2026-12-28): groß der Name, darunter die Adresse. Längerer Text wird kleiner, damit der Arm ihn erreicht · r = halbe Strichstärke, tempo = m/s der Spitze */
const ZEILEN = [
  { hoehe: 0.054, streck: 1.3, y: 0.210, luft: 0.26, r: 0.00095, tempo: 0.52 },
  { hoehe: 0.0263, streck: 1.35, y: 0.290, luft: 0.23, r: 0.00068, tempo: 0.56 }
], BREIT = 0.635;
const NUT = 0.36, FELD = { b: 0.68, h: 0.17, y: 0.2205 }; /* Nut ragt je Seite so weit über das Licht (Anteil der halben Strichstärke) · Bild mit den Nuten: Breite, Höhe, Mitte (m) */
/** Logo des UX Lab, graviert mittig unter Name und Adresse (User 2026-12-30): Mitte und Breite (m) */
const LOGO = { y: 0.396, b: 0.30 };
const HUB = 0.012, ECKE = 0.009; /* Spitze zwischen zwei Zügen anheben (m) · Zeit je rad Richtungswechsel (s) */
const aufTisch = (p, z) => new V(...lage(p.x, p.y), z);
/** Züge mit Anteil am ganzen Strich (0…1); Punkte (i, .) sind etwas kräftiger */
const zuege = (texte) => {
  const Z = ZEILEN.flatMap((z, nr) => zeile(texte[nr], { ...z, hoehe: Math.min(z.hoehe, BREIT / breite(texte[nr], z.luft)) }).map((P) => ({ nr, r: z.r * (P.length < 3 ? 1.3 : 1), P: P.map(([x, y]) => new V(x, y, 0)) })));
  let l = 0;
  for (const z of Z) z.s = z.P.map((p, i) => (l += i ? p.distanceTo(z.P[i - 1]) : 0.002));
  for (const z of Z) z.s = z.s.map((s) => s / l);
  return Z;
};
/** Alle Züge als ein Körper: Streifen, breiter als der Strich, uv = [Anteil am ganzen Strich, quer −1…1]; die Form schneidet das Bild der Nuten aus */
const schriftflaeche = (Z, z) => {
  const P = [], uv = [], I = [], K = 6, t = new V();
  for (const { P: Q, r: duenn, s } of Z) {
    const r = duenn * 2, n = Q.length - 1, quer = (i, laengs, q) => {
      t.copy(Q[Math.min(n, i + 1)]).sub(Q[Math.max(0, i - 1)]).normalize();
      for (const k of [-1, 1]) {
        P.push(aufTisch(new V(Q[i].x + (t.x * laengs - t.y * q * k) * r, Q[i].y + (t.y * laengs + t.x * q * k) * r, 0), z));
        uv.push(s[i], k * q);
      }
    }, von = P.length;
    for (let i = 0; i < K; i++) quer(0, -Math.cos(i / K * Math.PI / 2), Math.sin(i / K * Math.PI / 2));
    for (let i = 0; i <= n; i++) quer(i, 0, 1);
    for (let i = 1; i <= K; i++) quer(n, Math.sin(i / K * Math.PI / 2), Math.cos(i / K * Math.PI / 2));
    for (let i = von; i < P.length - 2; i += 2) I.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
  }
  const g = new THREE.BufferGeometry().setFromPoints(P);
  g.setAttribute('normal', new THREE.Float32BufferAttribute(P.flatMap(() => [0, 0, 1]), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(I);
  return g;
};
/** Nuten als ein Bild (rot = mit Kante, grün = Vertiefung, blau = Licht darin): Züge, die sich treffen, verschmelzen ohne Naht, und Linien schmaler als ein Bildpunkt reißen nicht auf */
const nutbild = () => {
  const c = document.createElement('canvas'), n = c.width = 4096, h = c.height = 1024, x = c.getContext('2d', { willReadFrequently: true }), m = n / FELD.b, t = new THREE.CanvasTexture(c);
  x.lineCap = x.lineJoin = 'round';
  t.anisotropy = 8;
  t.male = (Z) => {
    x.globalCompositeOperation = 'source-over';
    x.fillRect(0, 0, n, h);
    x.globalCompositeOperation = 'lighter';
    for (const [f, rand] of [['#f00', NUT * 2], ['#0f0', NUT], ['#00f', 0]]) {
      x.strokeStyle = f;
      ZEILEN.forEach(({ r }, nr) => {
        x.beginPath();
        for (const { P } of Z.filter((z) => z.nr === nr)) P.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](n / 2 + p.x * m, h / 2 + (p.y - FELD.y) * m));
        x.lineWidth = r * (1 + rand) * 2 * m;
        x.stroke();
      });
    }
    t.needsUpdate = true;
  };
  return t;
};
/** Wann entsteht die Nut? Je Bildpunkt der Anteil des nächstgelegenen Strichs: Sie erscheint erst, wenn der Arm dort geschweißt hat (User 2027-01-02) */
const wannbild = () => {
  const n = 1360, h = 340, m = n / FELD.b, R = 5, D = new Float32Array(n * h), nah = new Float32Array(n * h), t = new THREE.DataTexture(D, n, h, THREE.RedFormat, THREE.FloatType);
  t.male = (Z) => {
    D.fill(2); // hier schweißt niemand
    nah.fill(R * R);
    const stempel = (x, y, s) => {
      for (let j = Math.max(0, Math.ceil(y - R)); j <= Math.min(h - 1, y + R); j++) for (let i = Math.max(0, Math.ceil(x - R)); i <= Math.min(n - 1, x + R); i++) {
        const q = (i - x) ** 2 + (j - y) ** 2, k = j * n + i;
        if (q < nah[k]) [nah[k], D[k]] = [q, s];
      }
    };
    for (const { P, s } of Z) P.forEach((p, i) => {
      const v = P[i - 1] ?? p, teile = Math.ceil(p.distanceTo(v) * m) || 1;
      for (let k = 1; k <= teile; k++) stempel(n / 2 + misch(v.x, p.x, k / teile) * m - 0.5, h / 2 - (misch(v.y, p.y, k / teile) - FELD.y) * m - 0.5, misch(s[i - 1] ?? s[i], s[i], k / teile));
    });
    t.needsUpdate = true;
  };
  return t;
};
/** Weg der Spitze samt Uhrzeit: Züge auf dem Tisch, dazwischen kurz angehoben, an Ecken langsamer */
const spitzenweg = (Z) => {
  const W = [], a = new V(), b = new V();
  let t = 0;
  const dazu = (p, s, nr, z = 0) => {
    const q = aufTisch(p, 0.004 + z), l = W.at(-1), v = W.at(-2);
    if (l) {
      a.subVectors(q, l.p);
      t += a.length() / ZEILEN[nr].tempo;
      if (v && a.lengthSq() && b.subVectors(l.p, v.p).lengthSq()) t += a.angleTo(b) * ECKE;
    }
    W.push({ p: q, s, t });
  };
  Z.forEach((z, i) => {
    const l = Z[i - 1];
    if (l) for (const k of [0.15, 0.35, 0.5, 0.65, 0.85]) dazu(l.P.at(-1).clone().lerp(z.P[0], k), l.s.at(-1), z.nr, Math.sin(Math.PI * k) * HUB * (l.nr === z.nr ? 1 : 4));
    z.P.forEach((p, k) => dazu(p, z.s[k], z.nr));
  });
  return W;
};
/** Licht in der Nut: Form aus dem Bild; h = Hitze der frischen Naht, sie kühlt über Orange auf den Akzent ab */
const LICHT = (() => {
  const [a, b] = [lage(1, 0), lage(0, 1)].map((q) => `vec2(${q.map((x) => x.toFixed(6))})`);
  return `if(u.x>uBis) discard; float h=uHeiss*exp(-(uBis-u.x)*8.);
  a=texture2D(tNut,vec2(dot(p.xy,${a})/${FELD.b}+.5,.5-(dot(p.xy,${b})-${FELD.y})/${FELD.h})).b;
  c=mix(mix(uF*1.05+vec3(.26),uF*.95,uHell),glut(h)*mix(1.+7.*h*h,1.05+2.4*h*h,uHell),smoothstep(.015,.22,h));`;
})();
/** Schein auf dem Metall: addiert sich im Dunkeln, färbt im Hellen */
const lichtschein = (r, ort) => {
  const m = schein(new THREE.CircleGeometry(r, 64), `float g=max(0.,1.-length(p.xy)/${r.toFixed(3)}); a=g*g*g*.34;`, { k: 0, ordnung: 2 });
  m.onBeforeRender = () => {
    m.material.blending = uni.uHell.value > 0.5 ? THREE.NormalBlending : THREE.AdditiveBlending;
  };
  m.position.copy(ort);
  return m;
};
/** Nach dem letzten Tastendruck: nach NEU Sekunden ist der alte Text weg und der neue geladen, nach LOS Sekunden setzt der Arm an */
const NEU = 0.25, LOS = 1.1;
const SEITE = new V(0.24, 0.32, 0.10);
const MELDUNG = {
  bereit: ['Name oder E-Mail ändern: Der Roboter schreibt neu. Nichts davon wird gesendet.', 'Change the name or email: the robot writes it anew. Nothing of it is sent.'],
  schreibt: ['Der Roboter schreibt gerade.', 'The robot is writing.'],
  bild: ['Bild gespeichert.', 'Picture saved.']
};
export const ende = {
  ohneKlein: true,
  quer: 1.66,
  schmal: 1.25,
  ring: -0.6,
  kamera: [
    { c: [0.98, -1.02, 0.98], t: [0.10, -0.075, 0.105], f: 31, b: 0.003, hub: 0.04 },
    { c: [1.00, -1.08, 1.10], t: [0.10, -0.075, 0.085], f: 31, b: 0.003 } /* hier bleibt die Kamera stehen: die Schrift muss groß bleiben */
  ],
  async bau(A, k) {
    await A.ladeKleinLauf;
    const g = new THREE.Group(),
      F = A.F,
      traege = F.traege,
      hoch = (p) => p.clone().setZ(0.054),
      form = k.el.querySelector('.schreiben'),
      felder = [...form.querySelectorAll('input')],
      meldung = k.el.querySelector('.schreibstand'),
      bild = nutbild(),
      wann = wannbild(),
      logo = await gravur(),
      // dunkle Nut mit feiner Kante: das Logo steht von Anfang an da, Name und Adresse erst, wo der Arm geschweißt hat
      tNut = { value: bild },
      nute = (b, h, tNut, { kopf = '', erst = '', u = {} } = {}) => schein(
        new THREE.PlaneGeometry(b, h),
        `vec2 m=texture2D(tNut,u).rg; float kante=max(0.,m.r-m.g),tief=mix(.86,.42,uHell);
        a=m.g*tief+kante*.62; c=mix(vec3(.0012,.0033,.0039),uKante,kante*.62/max(a,1e-3));${erst}`,
        { k: 0, u: { tNut, uKante: { value: farbe('gravur') }, ...u }, kopf: `uniform sampler2D tNut; uniform vec3 uKante;${kopf}` }
      ),
      U = { uBis: { value: 0 }, uHeiss: { value: 0 }, tNut },
      nut = nute(FELD.b, FELD.h, tNut, { kopf: 'uniform sampler2D tWann; uniform float uBis;', erst: 'if(texture2D(tWann,u).r>uBis) discard;', u: { tWann: { value: wann }, uBis: U.uBis } }),
      logoB = LOGO.b * (1 + 2 * logo.rand),
      zeichen = nute(logoB, logoB / logo.format, { value: logo.bild }),
      // Licht darin
      licht = schein(
        new THREE.BufferGeometry(),
        LICHT,
        { k: 0, u: U, kopf: `uniform float uBis,uHeiss; uniform sampler2D tNut; ${GLUT}`, ordnung: 4 }
      ),
      hof = [lichtschein(0.32, aufTisch(new V(0, 0.18, 0), 0.0014)), lichtschein(0.42, aufTisch(new V(0, 0.27, 0), 0.0013))],
      funken = new Funken(A.B.schweiss),
      staerke = (m) => m.material.uniforms.uK;
    nut.name = 'nut';
    licht.name = 'schrift';
    licht.frustumCulled = false; // die Form wechselt mit dem Text
    nut.position.copy(aufTisch(new V(0, FELD.y, 0), 0.0018));
    zeichen.name = 'lablogo';
    zeichen.position.copy(aufTisch(new V(0, LOGO.y, 0), 0.0018));
    zeichen.rotation.z = nut.rotation.z = Math.atan2(lage(1, 0)[1], lage(1, 0)[0]);
    g.add(nut, zeichen, licht, ...hof, funken.gruppe);
    A.B.S.add(g);
    let da = 0, sicht = 0, lebt = 0, st = 0, warte = 0, l = 0, puls = 1, i = 0, weg, name = 1, steht = null, neu = 0, eigen = false;
    /** leeres Feld = Angabe aus dem Kontakt */
    const texte = () => felder.map((f, nr) => {
      const t = schreibbar(nr ? f.value.replace(/\s/g, '') : f.value).trim();
      return t || f.defaultValue;
    });
    const lade = () => {
      const t = texte();
      if (t.join('\n') === steht) return;
      steht = t.join('\n');
      const Z = zuege(t);
      weg = spitzenweg(Z);
      name = Z.findLast((z) => !z.nr).s.at(-1);
      bild.male(Z);
      wann.male(Z);
      licht.geometry.dispose();
      licht.geometry = schriftflaeche(Z, 0.0022);
    };
    lade();
    let sagt = 'bereit';
    const zeige = () => { if (meldung.textContent !== T(...MELDUNG[sagt])) meldung.textContent = T(...MELDUNG[sagt]); }, melde = (m) => {
      sagt = m;
      zeige();
    };
    beiSprache(zeige);
    /** Text geändert: Arm hält an, die alte Schrift erlischt, danach schreibt er neu */
    const neuerText = (sofort) => {
      lebt++;
      F.abbruch();
      F.traege = traege;
      st = 0;
      da = 0;
      neu = sofort ? 0 : NEU;
      warte = sofort ? 0.15 : LOS;
      eigen = true;
      A.beruehrt();
      A.schmutz = true;
    };
    form.addEventListener('input', () => neuerText());
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      neuerText(true);
    });
    form.addEventListener('keydown', (e) => { if (e.key !== 'Escape' && e.target.matches('input')) e.stopPropagation(); }); // Pfeiltasten und Leertaste gehören dem Feld, nicht der Seite
    const drin = () => form.contains(document.activeElement) && document.activeElement.matches('input');
    const speichere = () => {
      const R = A.B.R.domElement, d = document.createElement('a'), b = document.createElement('canvas');
      A.schmutz = true;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        // nur die Szene rechts neben dem Text, ohne den Verlauf am unteren Rand
        const von = Math.round(R.width * (A.regie.quer ? 0.30 : 0));
        b.width = R.width - von;
        b.height = Math.round(R.height * 0.80);
        b.getContext('2d', { willReadFrequently: true }).drawImage(R, von, 0, b.width, b.height, 0, 0, b.width, b.height);
        b.toBlob((B) => {
          d.href = URL.createObjectURL(B);
          d.download = `ux-robot-${texte()[0].toLowerCase().replace(/ß/g, 'ss').normalize('NFD').replace(/[^a-z0-9 ]/g, '').trim().replace(/ +/g, '-') || 'name'}.png`;
          d.click();
          setTimeout(() => URL.revokeObjectURL(d.href), 4000);
          melde('bild');
        });
      }));
    };
    const schreibe = async () => {
      const nr = ++lebt, D = weg.at(-1).t;
      st = 1;
      if (eigen) melde('schreibt'); // die Vorführung sagt Vorlesehilfen nichts an
      if (!await F.fahre([{ p: hoch(weg[0].p), w: 0, tempo: 0.34 }, { p: weg[0].p, tempo: 0.12, warte: 0.2 }]) || nr !== lebt) return;
      l = i = 0;
      da = 1;
      F.traege = 0.006; /* kleine Buchstaben: die Spitze darf ihrem Weg nicht nachhinken */
      if (!await F.fahre([{
        eben: true,
        bahn: (x, aus) => {
          while (i < weg.length - 2 && weg[i + 1].t < x * D) i++;
          const a = weg[i], b = weg[i + 1], q = klemm((x * D - a.t) / (b.t - a.t));
          l = misch(a.s, b.s, q);
          return aus.lerpVectors(a.p, b.p, q);
        },
        T: D,
        warte: 0.2
      }]) || nr !== lebt) return;
      F.traege = traege;
      if (!await F.fahre([
        { p: hoch(weg.at(-1).p), tempo: 0.2 },
        { p: new V(...lage(0.30, 0.10), 0.15), tempo: 0.3 },
        { p: SEITE, tempo: 0.3 } /* zur Seite gestreckt: Schrift frei, der ganze Arm passt mit aufs gespeicherte Bild */
      ]) || nr !== lebt) return;
      st = 2;
      warte = eigen ? 40 : 10;
      melde('bereit');
    };
    return {
      fuehrt: true,
      gruppe: g,
      teile: {},
      tu: { bild: speichere },
      haelt: () => drin() || (eigen && !A.selbst(20)),
      /** für Prüfwerkzeuge: Anteil des ganzen Strichs, Name steht, Arm wieder in Ruhe, Text im Tisch */
      stand: () => ({ strich: l, name: l >= name, fertig: st === 2 || RUHIG, text: steht }),
      an: () => {
        // jeder Besuch des Kapitels beginnt mit dem Kontakt
        for (const f of felder) f.value = f.defaultValue;
        eigen = false;
        lade();
        st = 0;
        warte = 0.5;
        da = 0;
        l = 0;
        melde('bereit');
        if (RUHIG) F.folge(SEITE, 0);
      },
      aus: () => {
        lebt++;
        F.traege = traege;
        F.abbruch();
        funken.leer();
      },
      bild({ e, dt, aktiv }) {
        const d = dt || 0.016;
        g.visible = e > 0.02;
        if (aktiv && neu >= 0 && (neu -= d) < 0) {
          if (!RUHIG && texte().join('\n') !== steht) l = 0;
          lade();
        }
        if (RUHIG) {
          l = 1;
          da = 1;
        } else if (aktiv) {
          warte -= d;
          if (st === 0 && warte < 0) schreibe();
          if (st === 2 && warte < 0 && !drin()) {
            st = 0;
            warte = 1.2;
            da = 0;
          }
          puls -= d;
          if (puls < 0) {
            puls = 1.9;
            A.fluss.puls();
          }
        }
        const schreibt = st === 1 && l > 0 && l < 0.999,
          q = staerke(licht).value = nach(staerke(licht).value, da * e, da ? 12 : neu > 0 ? 9 : 2.2, d);
        staerke(nut).value = q;
        staerke(zeichen).value = e;
        U.uBis.value = l;
        U.uHeiss.value = nach(U.uHeiss.value, +schreibt, schreibt ? 10 : 0.9, d);
        staerke(hof[0]).value = q * klemm(l / name) * 0.7;
        staerke(hof[1]).value = q * klemm((l - name) / (1 - name)) * 0.6;
        sicht = e;
      },
      /** Bogen, Licht und Naht erst mit der neuen Lage des Arms, sonst liegen sie ein Bild hinter der Spitze */
      nachArm(dt) {
        if (RUHIG) return;
        U.uBis.value = l;
        const z = A.arm.spitze;
        if (funken.schritt(dt, z, st === 1 && l > 0 && l < 0.999 && z.z < 0.0075, sicht)) A.schmutz = true;
      }
    };
  },
};
