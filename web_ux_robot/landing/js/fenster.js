// Live-Fenster: zweites Bild derselben Szene (Blick in die Brille, Oberfläche am PC), eingeblendet in einen Rahmen auf der Bühne.
// Ebene 1 = Arm und Teile (wie twin.js) · 3 = nur im Fenster · 4 = Oberfläche im Fenster, unverfälscht in Bildschirmauflösung darüber
import * as THREE from 'three';
import { welten } from './kapitel/szenen.js';
import { klemm, misch, feder, stufe, sprachlich, RUHIG, KNOPF } from './hilfe.js';

const LUFT = 24;
/** alle Kinder zusätzlich (nur = ausschließlich) auf eine Ebene legen */
export const ebene = (o, n, nur) => {
  o.traverse((x) => (nur ? x.layers.set(n) : x.layers.enable(n)));
  return o;
};
/** Verwaltung: hängt sich vor und hinter das Hauptbild, app.js bleibt unverändert */
export const fenster = (A) => (A.fenster ||= new Fenster(A));
class Fenster {
  constructor(A) {
    this.A = A;
    this.liste = [];
    this.zeit = 0;
    if (!document.querySelector('link[href*="css/fenster.css"]')) {
      const l = document.createElement('link');
      l.rel = 'stylesheet';
      l.href = A.basis.replace(/m\/$/, '') + 'css/fenster.css';
      document.head.append(l);
    }
    this.sz = new THREE.Scene();
    this.ok = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: { t: { value: null }, uK: { value: 0 }, uMass: { value: new THREE.Vector2() }, uRund: { value: 6 } },
      vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `varying vec2 u; uniform sampler2D t; uniform float uK,uRund; uniform vec2 uMass;
      void main(){ gl_FragColor=vec4(texture2D(t,u).rgb,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        vec2 p=u*uMass, q=vec2(abs(p.x-uMass.x*.5)-uMass.x*.5+uRund,uRund-p.y); float d=length(max(q,0.))-uRund; gl_FragColor.a=uK*(1.-smoothstep(-.5,.5,d)); }`,
      transparent: true,
      depthTest: false,
      depthWrite: false
    }));
    this.quad.frustumCulled = false;
    this.sz.add(this.quad);
    this.grund = new THREE.Color('#0a1220');
    const z = A.B.zeichne.bind(A.B);
    A.B.zeichne = (t) => {
      const dt = klemm(t - this.zeit, 0, 0.1);
      this.zeit = t;
      this.vorher(dt);
      z(t);
      this.nachher();
    };
    addEventListener('keydown', (e) => {
      const f = e.key === 'Escape' && this.liste.find((x) => x.gross);
      if (f) f.stell(false);
    });
  }
  /** kap · titel [de,en] · name [de,en] für Vorleser · form Breite/Höhe · inhalt Seitenverhältnis der Szene daneben · links Anteil der Fläche, um den die Szene neben dem Fenster nach links rückt · kamera(K,dt,t) · vor/nachher um das Fensterbild · ui Element über dem Bild · da() Sichtbarkeit 0…1 · takt = Sekunden je Bild (0 = jedes) · nebel px, die eine Szene unter dem Fenster vom hellen Verlauf über dem Satz frei bleibt · passt(Fläche, quer) falsch: kein Fenster, die Szene behält ihren Platz · reihe = die Fenster darunter stehen nebeneinander · unter = Fenster, unter dem dieses steht (ein Stapel, das oberste teilt den Platz auf) · zusatz [de,en] was das Bild zeigt, hinter dem Titel */
  neu(o) {
    const F = this, f = { gross: false, g: 0, k: 0, r: {}, form: 1.55, inhalt: 1.4, links: 0, nebel: 0, takt: 0, davor: [], stapel: [], ...o };
    f.unter?.stapel.push(f);
    const el = f.el = document.createElement('figure');
    el.className = 'fenster';
    el.hidden = true;
    el.innerHTML = `<figcaption><span class="fenster-name"><b data-en="${f.titel[1]}">${f.titel[0]}</b>${f.zusatz ? `<i data-en="${f.zusatz[1]}">${f.zusatz[0]}</i>` : ''}</span><button type="button" class="fenster-knopf" aria-expanded="false" aria-label="Fenster vergrößern" data-en-aria="Enlarge window">${KNOPF}</button></figcaption><div class="fenster-bild" role="img" aria-label="${f.name[0]}" data-en-aria="${f.name[1]}"></div>`;
    f.bild = el.lastElementChild;
    if (f.ui) f.bild.append(f.ui);
    for (const x of el.querySelectorAll('[data-en],[data-en-aria]')) sprachlich(x);
    const kn = el.querySelector('button');
    f.stell = (an) => {
      f.gross = an;
      el.classList.toggle('gross', an);
      kn.setAttribute('aria-expanded', an);
      F.A.schmutz = true;
      F.A.wach = Math.max(F.A.wach || 0, 1.5);
    };
    let x0 = 0, y0 = 0;
    kn.addEventListener('click', () => f.stell(!f.gross));
    f.bild.addEventListener('pointerdown', (e) => {
      x0 = e.clientX;
      y0 = e.clientY;
    });
    f.bild.addEventListener('click', (e) => {
      if (Math.hypot(e.clientX - x0, e.clientY - y0) < 6) f.stell(!f.gross);
    });
    f.kap.el.querySelector('.griffe').append(el);
    f.K = new THREE.PerspectiveCamera(f.fov || 50, f.form, 0.03, 14);
    f.K.up.set(0, 0, 1);
    f.K.layers.set(1);
    f.K.layers.enable(3);
    f.KU = new THREE.PerspectiveCamera(f.fov || 50, f.form, 0.03, 14);
    f.KU.layers.set(4);
    this.liste.push(f);
    if (f.unter) f.unter.key = ''; // Platz neu aufteilen
    this.platz(f.unter || f);
    if (!this.raum) this.raum = welten(this.A).bereit('raum').then(([w]) => {
      this.w = w;
      ebene(w.g, 3);
      return w.karte ? null : w.karteVoraus();
    }).then(() => this.vorwaermen(this.w.g)).then(() => {
      this.licht = true;
      this.A.schmutz = true;
    });
    return f;
  }
  /** Bilder und Formen des Labors einzeln auf die Grafikkarte legen, bevor das Fenster zum ersten Mal aufgeht (sonst stockt genau dieses Bild) */
  async vorwaermen(g) {
    const { B } = this.A, R = B.R, bilder = new Set(), dinge = [], pause = () => new Promise((r) => setTimeout(r, 12)),
      eilig = () => this.liste.some((f) => f.kap.e > 0.1); /* Kapitel schon offen: sofort zeigen statt vorladen */
    g.traverse((o) => {
      if (!o.isMesh) return;
      dinge.push(o);
      for (const m of [o.material].flat()) for (const w of Object.values(m)) if (w?.isTexture && w.image) bilder.add(w);
    });
    for (const t of bilder) {
      if (eilig()) return;
      R.initTexture(t);
      await pause();
    }
    /* Formen: je Bild ein paar Teile in ein winziges Zwischenbild zeichnen */
    const rt = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, samples: 4 }), K = new THREE.PerspectiveCamera(170, 1, 0.01, 100), sicht = g.visible;
    K.layers.set(7);
    for (let i = 0; i < dinge.length && !eilig(); i += 12) {
      const L = dinge.slice(i, i + 12), wie = L.map((o) => [o.frustumCulled, o.layers.mask]), da = this.lichtAn(), au = R.shadowMap.autoUpdate;
      for (const o of L) {
        o.frustumCulled = false;
        o.layers.set(7);
      }
      for (const l of B.S.children) if (l.isLight) l.layers.enable(7);
      R.setRenderTarget(rt);
      R.render(B.S, K);
      for (const l of B.S.children) if (l.isLight) l.layers.disable(7);
      L.forEach((o, j) => { [o.frustumCulled, o.layers.mask] = wie[j]; });
      da();
      R.shadowMap.autoUpdate = au;
      await pause();
    }
    g.visible = sicht;
    rt.dispose();
  }
  /** Fläche aufteilen: Fenster rechts daneben oder darüber, je nachdem wo die Szene größer bleibt; Kameralagen des Kapitels rücken in den Rest */
  platz(f) {
    if (f.unter) return; // das oberste Fenster des Stapels teilt den Platz auf
    const R = this.A.regie, F = R.platzVon(f.kap), key = [F.x, F.y, F.w, F.h, R.quer].map(Math.round).join();
    if (f.key === key) return;
    f.key = key;
    f.weg = !!f.passt && !f.passt(F, R.quer);
    if (f.weg) {
      for (const x of f.stapel) x.weg = true;
      f.kap.posesUr?.forEach((u, i) => Object.assign(f.kap.poses[i], { f: u.f, v: [...u.v], vs: u.vs }));
      f.kap.film = null;
      return;
    }
    const klein = innerWidth < 700, L = klein ? 10 : LUFT, kopf = klein ? 30 : 40, oben = Math.max(F.y, R.kopf || 0) + L * 0.6,
      unten = R.quer ? Math.min(R.hud ? R.hud.y - 12 : 1e9, F.y + F.h - (f.kap.fuss ? 6 : R.hud ? 0 : L)) : F.y + F.h - 8, rechts = F.x + F.w - L, hoch = (b) => b / f.form + kopf,
      gut = (b, h) => Math.min(b / f.inhalt, h), n = f.stapel.length, luecke = klein ? 6 : L * 0.5;
    let b1 = klemm(F.w * 0.41, 0, 1040);
    const zwei = n && (f.reihe || ((unten - oben - luecke * n) / (n + 1) - kopf) * f.form < 200); // niedriges Fenster: gleich große Bilder wären zu klein, die unteren stehen nebeneinander
    b1 = Math.min(b1, !n ? (unten - oben - kopf) * f.form : zwei ? (unten - oben - kopf * 2 - luecke + luecke * (n - 1) / n / f.form) * f.form * n / (n + 1) : ((unten - oben - luecke * n) / (n + 1) - kopf) * f.form);
    const re = { x: rechts - b1, y: oben, w: b1, h: hoch(b1) },
      rRest = { x: F.x, y: F.y, w: re.x - F.x - L * 0.5, h: F.h };
    /* über der Szene: rechts neben dem ersten Fenster stehen die übrigen übereinander, zusammen so hoch wie das erste */
    const hb = F.h * (R.quer ? 0.43 : klein ? 0.46 : 0.42), breit = F.w - L * 2, voll = Math.min((hb - kopf) * f.form, breit),
      neb = (b) => ((hoch(b) - luecke * (n - 1)) / n - kopf) * f.form, b2 = n ? Math.min(voll, (breit - luecke + (kopf * (n - 1) + luecke * (n - 1)) / n * f.form) / (1 + 1 / n)) : voll, bn = n ? neb(b2) : 0,
      ob = { x: rechts - b2 - (n ? bn + luecke : 0), y: oben, w: b2, h: hoch(b2) }, yy = oben + ob.h + L * 0.5,
      oRest = { x: F.x, y: yy, w: F.w, h: (R.quer ? unten + 4 - f.nebel : F.y + F.h) - yy };
    const neben = gut(rRest.w, rRest.h) >= gut(oRest.w, oRest.h) * 0.98, rest = neben ? rRest : oRest;
    f.klein = neben ? re : ob;
    f.lage = neben ? 'neben' : 'oben';
    const gb = Math.min(F.w - L * 1.5, (unten - oben - kopf) * f.form), gh = hoch(gb);
    f.weit = { x: F.x + (F.w - gb) / 2 + (R.quer ? 0 : 0), y: oben + Math.max(0, (unten - oben - gh) / 2), w: gb, h: gh };
    f.stapel.forEach((x, i) => {
      const bz = (b1 - luecke * (n - 1)) / n;
      x.weit = f.weit;
      x.klein = !neben ? { x: rechts - bn, y: oben + i * (hoch(bn) + luecke), w: bn, h: hoch(bn) }
        : zwei ? { x: re.x + i * (bz + luecke), y: re.y + re.h + luecke, w: bz, h: hoch(bz) }
          : { ...re, y: re.y + (i + 1) * (re.h + luecke) };
    });
    // Kameralagen: gleiche Szene, in der Restfläche mittig und ganz im Bild
    const k = f.kap, U = k.posesUr ||= k.poses.map((p) => ({ f: p.f, v: p.v, vs: p.vs, s: p.s })), soll = R.quer ? 1.02 : 0.98;
    const eng = (w, h, s) => Math.max(1, soll / (w / h)) * (R.quer ? 1 : s);
    const r2 = Math.PI / 180;
    k.poses.forEach((p, i) => {
      const u = U[i], s = u.s || 1, tf = Math.tan(u.f * r2 / 2) * Math.max(1, f.inhalt / (rest.w / rest.h)) * (F.h / rest.h) / eng(F.w, F.h, s);
      p.f = 2 * Math.atan(tf) / r2;
      p.v = [(rest.x + rest.w / 2 - F.x) / F.w - 0.5 + u.v[0] * rest.w / F.w - (neben ? f.links : 0), (rest.y + rest.h / 2 - F.y) / F.h - 0.5 + u.v[1] * rest.h / F.h];
      p.vs = 0;
    });
    /* Die Idle-Kamera (idle.js) filmt immer links neben dem Fenster, dort hat sie die ganze Höhe, und holt einen Teil der Verkleinerung wieder zurück */
    k.film = { nah: Math.sqrt(Math.tan(U.at(-1).f * r2 / 2) / Math.tan(k.poses.at(-1).f * r2 / 2)), v: neben ? null : [(f.klein.x - F.x) / F.w / 2 - 0.5, 0] };
  }
  vorher(dt) {
    const A = this.A, B = A.B, R = B.R;
    let gerettet = null;
    for (const f of this.liste) {
      this.platz(f);
      const k = f.kap, da = !f.weg && f.klein && this.licht && this.w.karte && k.o ? stufe(k.e, 0.55, 0.98) * (f.da ? f.da() : 1) : 0;
      const oben = f.unter || f, reihe = [oben, ...oben.stapel];
      f.k = da;
      f.zeigt = da > 0.01;
      f.zurueck = reihe.some((x) => x !== f && (x.gross || x.g > 0.02)); // ein anderes Fenster des Stapels ist groß: dieses wartet unsichtbar
      if (f.el.hidden === f.zeigt) f.el.hidden = !f.zeigt;
      if (!f.zeigt) {
        k.glas = null;
        if (f.gross) f.stell(false);
        f.g = 0;
        continue;
      }
      if (RUHIG) f.g = +f.gross;
      else feder(f, 'g', +f.gross, 0.24, dt || 0.016);
      if (Math.abs(f.g - f.gross) < 0.002 && Math.abs(f.gV || 0) < 0.02) f.g = +f.gross;
      const a = f.klein, b = f.weit, r = f.r;
      for (const n of ['x', 'y', 'w', 'h']) r[n] = Math.round(misch(a[n], b[n], f.g));
      if (!f.unter) { // Schilder weichen dem Fenster und seinem Stapel aus (griff.js)
        const S = [r, ...f.stapel.map((x) => x.klein)];
        k.glas = [Math.min(...S.map((q) => q.x)), Math.min(...S.map((q) => q.y)), Math.max(...S.map((q) => q.x + q.w)), Math.max(...S.map((q) => q.y + q.h))];
      }
      const s = f.el.style, st = `translate(${r.x}px,${r.y + (RUHIG ? 0 : Math.round((1 - da) * 14))}px)`;
      if (f.st !== st) s.transform = f.st = st;
      if (f.bw !== r.w || f.bh !== r.h) {
        f.bw = r.w;
        f.bh = r.h;
        s.width = r.w + 'px';
        s.height = r.h + 'px';
      }
      s.opacity = da.toFixed(3);
      s.visibility = f.zurueck ? 'hidden' : '';
      if (f.zurueck) continue;
      gerettet ||= this.lichtAn();
      this.bild(f, dt, r);
    }
    if (gerettet) gerettet();
  }
  /** Laborlicht für die Fensterbilder; liefert die Rücknahme */
  lichtAn() {
    const { B } = this.A, w = this.w, S = B.S, u = w.u, cc = new THREE.Color(), ca = B.R.getClearAlpha(), spot = B.spot || {};
    B.R.getClearColor(cc);
    const alt = [S.environment, S.environmentIntensity, B.sonne.intensity, B.gegen.intensity, spot.intensity, u.uRadius.value, u.uInnen.value, w.g.visible, B.R.shadowMap.autoUpdate, this.A.twin.raum.visible],
      h = B.hell;
    S.environment = w.karte;
    S.environmentIntensity = misch(w.umDunkel, w.umHell, h);
    B.sonne.intensity = misch(w.sonneDunkel, w.sonneHell, h);
    B.gegen.intensity = spot.intensity = 0;
    u.uRadius.value = 1e3;
    u.uInnen.value = 0;
    w.g.visible = true;
    this.A.twin.raum.visible = false;
    w.licht();
    B.R.shadowMap.autoUpdate = false;
    B.R.setClearColor(this.grund, 1);
    return () => {
      [S.environment, S.environmentIntensity, B.sonne.intensity, B.gegen.intensity, spot.intensity, u.uRadius.value, u.uInnen.value, w.g.visible, B.R.shadowMap.autoUpdate, this.A.twin.raum.visible] = alt;
      B.R.setClearColor(cc, ca);
      B.R.setRenderTarget(null);
    };
  }
  bild(f, dt, r) {
    const { B } = this.A, R = B.R, ko = f.el.firstElementChild.offsetHeight, d = B.d || 1, h = r.h - ko, w = r.w;
    f.px = { x: r.x + 1, y: r.y + ko, w: w - 2, h: h - 1 };
    // Größe des Zwischenbilds erst ändern, wenn das Vergrößern steht
    const fein = B.guete > 2 ? 1 : 0.7, W = Math.min(2200, Math.round(f.px.w * d * fein)), H = Math.round(W * f.px.h / f.px.w);
    if (!f.rt) f.rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
    else if ((f.g === 0 || f.g === 1) && Math.abs(f.rt.width - W) > 2) f.rt.setSize(W, H);
    /* langsame Rechner: jedes zweite Bild, dann aber Blick, Anzeigen und Szene gemeinsam: Anzeigen auf neuem Blick über altem Bild zitterten */
    f.n = (f.n || 0) + 1;
    f.offen = (f.offen || 0) + dt;
    if (f.fertig && (((B.guete < 3 || this.A.feinheit < 1) && f.n % 2) || f.offen < f.takt - 0.004)) return;
    dt = f.offen;
    f.offen = 0;
    f.K.aspect = f.px.w / f.px.h;
    f.kamera(f.K, dt, this.zeit);
    f.K.updateProjectionMatrix();
    f.K.updateMatrixWorld();
    f.vor?.(dt);
    R.setRenderTarget(f.rt);
    R.clear();
    R.render(B.S, f.K);
    f.nach?.();
    f.fertig = true;
  }
  /** nach dem Hauptbild: Fensterbild + Oberfläche an die Stelle des Rahmens zeichnen */
  nachher() {
    const { B, regie } = this.A, R = B.R;
    for (const f of this.liste) {
      if (!f.zeigt || !f.fertig || f.zurueck) continue;
      const p = f.px, y = regie.Hv - p.y - p.h - (RUHIG ? 0 : Math.round((1 - f.k) * 14)), ac = R.autoClear, m = this.quad.material.uniforms;
      R.autoClear = false;
      R.setRenderTarget(null);
      R.setViewport(p.x, y, p.w, p.h);
      R.setScissor(p.x, y, p.w, p.h);
      R.setScissorTest(true);
      m.t.value = f.rt.texture;
      m.uK.value = f.k;
      m.uMass.value.set(p.w, p.h);
      R.render(this.sz, this.ok);
      if (f.flaechen) {
        f.KU.position.copy(f.K.position);
        f.KU.quaternion.copy(f.K.quaternion);
        f.KU.fov = f.K.fov;
        f.KU.aspect = f.K.aspect;
        f.KU.updateProjectionMatrix();
        f.flaechen.visible = true;
        const au = R.shadowMap.autoUpdate;
        R.shadowMap.autoUpdate = false;
        R.render(f.sz, f.KU);
        R.shadowMap.autoUpdate = au;
      }
      R.setScissorTest(false);
      R.setViewport(0, 0, B.b, B.h);
      R.setScissor(0, 0, B.b, B.h);
      R.autoClear = ac;
    }
  }
}
