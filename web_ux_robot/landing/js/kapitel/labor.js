// Labor: Der Besucher sieht das geprüfte Glas groß, urteilt zuerst, dann prüft das Lichttor und der Arm sortiert
import * as THREE from 'three';
import { tiefe } from '../welt.js';
import { farbe } from '../buehne.js';
import { nach, rad, T, beiSprache } from '../hilfe.js';
import { V, schein, LABOR } from './helfer.js';
import { finRay } from './finray.js';
import { welten, Stueck, Lauf, warte } from './szenen.js';
import { TT, beide } from './zwei.js';
import { schritte, legeKarte } from './schrittlicht.js';
import { wandDazu } from './trenne.js';
const toWorld = (deg, x = 0, y = 0) => {
  const c = Math.cos(deg * rad), s = Math.sin(deg * rad);
  return [(0.30 + x) * c - y * s, (0.30 + x) * s + y * c];
};
const RACK = { in: [52, 4, 5], ok: [-42, 4, 5], defect: [-84, 2, 5] }, PL = (n, i) => {
  const [deg, cols, rows] = RACK[n], r = Math.floor(i / cols), c = i % cols;
  const [x, y] = toWorld(deg, (r - (rows - 1) / 2) * 0.022, (c - (cols - 1) / 2) * 0.022);
  return new V(x, y, 0.010);
};
/** Glasboden bei leerer Fahrt und mit Glas: 15 mm über den Holmen des Scanners (Oberkante 158 mm), wie travel_bottom() in vla_bridge/tube.py */
const LEER = 0.115, UEBER = 0.173;
export const sz_labor = {
  raum: LABOR,
  ohneKlein: true,
  kamera: [
    { c: [1.16, 0.06, 0.60], t: [0.13, -0.32, 0.15], f: 42, b: 0.004, hub: 0.03, v: [0, -0.05] },
    { c: [1.12, 0.18, 0.56], t: [0.13, -0.32, 0.15], f: 42, b: 0.004, v: [0, -0.05] }
  ],
  async bau(A, k) {
    const [zimmer, w] = await welten(A).bereit('raum', 'labor'), W = w.teile.werkzeug, GL = w.teile.glas;
    zimmer.wand ||= wandDazu(zimmer.teile.fest, 3.4, 1.0, 1.5); // dem Raum fehlt die Vorderwand: Links im Bild sah man ins Weiße
    W.position.set(0, 0, 0);
    W.quaternion.identity();
    const an = new THREE.Group();
    an.visible = false;
    A.arm.flansch.add(an);
    // Vom Werkzeug der Szene bleibt das Gehäuse, statt der starren Backen greifen Fin-Ray-Finger
    const gehaeuse = W.children.reduce((a, m) => (m.geometry.attributes.position.count > a.geometry.attributes.position.count ? m : a)), greifer = finRay();
    W.remove(...W.children.filter((m) => m !== gehaeuse));
    an.add(W, greifer.g);
    GL.visible = false;
    // zwanzig Gläser mit Füllung; defekte haben einen Riss
    const koerper = GL.children.filter((m) => m.userData.kopf?.typ === 'Physical'),
      riss = GL.children.find((m) => m.userData.kopf?.typ === 'Basic'),
      DEF = new Set([3, 6, 9, 14, 17]),
      liq = new THREE.CylinderGeometry(0.0066, 0.0066, 1, 24).rotateX(Math.PI / 2).translate(0, 0, 0.5),
      farb = ['#2aa198', '#d08a1d', '#8a5bd0', '#2f7fd0'].map(
        (c) => new THREE.MeshPhysicalMaterial({
          color: c,
          roughness: 0.08,
          transparent: true,
          opacity: 0.72,
          clearcoat: 1
        })
      );
    const ROT = new THREE.Color('#ff4a3d');
    const G = Array.from({ length: 20 }, (_, i) => {
      const g = new THREE.Group();
      g.name = 'glas';
      for (const m of koerper) {
        const x = new THREE.Mesh(m.geometry, m.material);
        x.renderOrder = 5;
        g.add(x, tiefe(m.geometry, m.material.side));
      }
      if (DEF.has(i)) {
        const x = new THREE.Mesh(riss.geometry, riss.material);
        x.renderOrder = 7;
        g.add(x);
      }
      const f = new THREE.Mesh(liq, farb[i % 4]);
      f.position.z = 0.005;
      f.scale.z = 0.050;
      f.renderOrder = 4;
      f.castShadow = true;
      g.add(f);
      w.g.add(g);
      const s = new Stueck(g, greifer.rand + 0.039); // Glasboden unter der Greiferspitze des Arms: Glas 100 mm, Spitze 61 mm unter dem Flansch
      s.nr = i;
      s.def = DEF.has(i);
      return s;
    });
    let n = 0, ok = 0, de = 0, scan = 0, urteil = 0;
    const grund = (vor) => {
      ok = de = 0;
      G.forEach((s, i) => {
        if (i < vor) s.setze(PL(s.def ? 'defect' : 'ok', s.def ? de++ : ok++), 0);
        else s.setze(PL('in', 19 - i), 0);
      });
      n = vor;
    };
    grund(5);
    const SC = new V(...toWorld(2), 0.032);
    const F = A.F;
    F.unten = null;
    let zu = 0, frage = 0, meinung = null;
    /* Das Glas im Lichttor noch einmal groß: 8-fach, der Besucher dreht es mit der Maus; im Fenster der Gesamtübersicht (ohne Text) entfällt es */
    const GR = k.el ? new THREE.Group() : null, lage = { w: 0.5, soll: 0.5, k: 0, s: null };
    let grossRiss = null, grossSaft = null, grossRing = null, hof = null, platte = null, linie = null, marke = null;
    if (GR) {
      const glas = new THREE.Group();
      for (const m of koerper) {
        const x = new THREE.Mesh(m.geometry, m.material);
        x.renderOrder = 5;
        glas.add(x, tiefe(m.geometry, m.material.side));
      }
      grossRiss = new THREE.Mesh(riss.geometry, riss.material.clone());
      grossRiss.renderOrder = 7;
      grossSaft = new THREE.Mesh(liq, new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.9, roughness: 0.35 }));
      grossSaft.position.z = 0.005;
      grossSaft.scale.z = 0.05;
      grossSaft.renderOrder = 4;
      glas.add(grossRiss, grossSaft);
      GR.add(glas);
      Object.assign(GR.userData, { glas, deckt: true }); // deckt: Das Logo an der Wand weicht aus (logoplatz.js)
      grossRing = new THREE.Mesh(new THREE.TorusGeometry(0.0098, 0.00035, 10, 80), new THREE.MeshBasicMaterial({ color: farbe('akzent'), transparent: true, opacity: 0.95 }));
      hof = new THREE.Mesh(new THREE.CircleGeometry(0.0098, 60), new THREE.MeshBasicMaterial({ color: farbe('akzent'), transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }));
      grossRing.renderOrder = hof.renderOrder = 8;
      GR.add(grossRing, hof);
      /* Leuchtplatte hinter dem Glas: Gegenlicht wie im Lichttor, davor läuft die Prüflinie */
      const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
      c.width = 512;
      c.height = 1400;
      const v = g.createLinearGradient(0, 0, 512, 0);
      v.addColorStop(0, '#c9dbe2');
      v.addColorStop(0.5, '#ffffff');
      v.addColorStop(1, '#c9dbe2');
      g.fillStyle = v;
      g.beginPath();
      g.roundRect(4, 4, 504, 1392, 46);
      g.fill();
      g.lineWidth = 8;
      g.strokeStyle = '#16202c';
      g.stroke();
      const lt = new THREE.CanvasTexture(c);
      lt.colorSpace = THREE.SRGBColorSpace;
      platte = new THREE.Mesh(new THREE.PlaneGeometry(0.042, 0.1148).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ map: lt, transparent: true, toneMapped: false }));
      platte.position.set(0, 0.014, 0.05);
      platte.renderOrder = 3;
      linie = new THREE.Mesh(new THREE.PlaneGeometry(0.042, 0.0007).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: farbe('akzent'), toneMapped: false }));
      linie.position.y = -0.0104;
      linie.renderOrder = 9;
      marke = new THREE.Mesh(new THREE.RingGeometry(0.0066, 0.0072, 60).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: ROT, toneMapped: false, side: THREE.DoubleSide, depthTest: false }));
      marke.renderOrder = 10;
      GR.add(platte, linie, marke);
      w.g.add(GR);
    }
    const PLATZ = 0.20, bv = new V(), bk = new V(), gx = new V(), gy = new V(), gz = new V(), gmx = new THREE.Matrix4(), PB = [new V(), new V()];
    let pb = 0;
    /** Punkt 1 m vor der Kamera an der Bildstelle (−1…1) */
    const blick = (K, x, y) => {
      const p = PB[pb = 1 - pb];
      K.getWorldPosition(bk);
      bv.set(x, y, 0.5).unproject(K).sub(bk);
      K.getWorldDirection(gz);
      return p.copy(bk).addScaledVector(bv, 1 / bv.dot(gz));
    };
    riss.geometry.computeBoundingBox();
    const rissOrt = riss.geometry.boundingBox.getCenter(new V());
    const grossZeigt = (s) => {
      if (!GR) return;
      lage.s = s;
      if (!s) return;
      grossRiss.visible = s.def;
      grossSaft.material.color.copy(farb[s.nr % 4].color).multiplyScalar(0.55);
      grossSaft.material.emissive.copy(farb[s.nr % 4].color).multiplyScalar(0.55); // Gegenlicht scheint durch
      lage.w = lage.soll = 0.6 + (s.nr * 1.7) % 6.28; // der Riss sitzt nicht immer vorn
    };
    const setz = (s, z) => {
      F.loese();
      s.setze(z, s.w);
    };
    const lauf = new Lauf(A, async (da) => {
      if (n >= 20) {
        await warte(A, 2.2, da);
        if (da()) grund(0);
        return;
      }
      const s = G[n],
        a = s.p.clone(),
        z = PL(s.def ? 'defect' : 'ok', s.def ? de : ok),
        // schräg zum Raster: so passen die Finger zwischen die Nachbargläser; von den beiden Schrägen die, bei der man beide Finger sieht
        w0 = (RACK.in[0] + 45) * rad,
        w1 = (RACK[s.def ? 'defect' : 'ok'][0] + 135) * rad,
        wt = 92 * rad,
        P = (p, boden) => new V(p.x, p.y, boden + s.h);
      scan = 0;
      urteil = 0;
      F.unten = 0.1;
      grossZeigt(s);
      const gut = await F.fahre([
        ...(F.p.z < LEER + s.h - 0.005 ? [{ p: F.p.clone().setZ(LEER + s.h), tempo: 0.26 }] : []), // abgebrochen im Rack oder im Tor: erst senkrecht heraus
        { p: P(a, LEER), w: w0, tempo: 0.42 },
        { p: P(a, a.z), w: w0, tempo: 0.22, tu: () => F.greife(s), warte: 0.4 },
        { p: P(a, UEBER), w: w0, tempo: 0.26 },
        { p: P(SC, UEBER), w: wt, tempo: 0.36 },
        {
          p: P(SC, SC.z),
          w: wt,
          tempo: 0.16,
          tu: () => {
            if (GR) frage = 0.001;
            else scan = 0.001;
          },
          warte: GR ? 9.4 : 1.3
        }, {
          p: P(SC, UEBER),
          w: wt,
          tempo: 0.24,
          tu: () => { scan = 0; }
        }, { p: P(z, UEBER), w: w1, tempo: 0.38 }, {
          p: P(z, z.z),
          w: w1,
          tempo: 0.18,
          tu: () => setz(s, z),
          warte: 0.35
        }, { p: P(z, LEER), w: w1, tempo: 0.3 }]);
      if (gut && da()) {
        n++;
        s.def ? de++ : ok++;
        urteil = 0;
        grossZeigt(null);
      } else {
        frage = 0;
        grossZeigt(null);
        setz(s, PL('in', 19 - s.nr));
      }
    });
    // Prüfebene im Lichttor, vom Glasboden bis unter die Finger
    const eb = schein(
      new THREE.PlaneGeometry(0.11, 0.057).rotateX(Math.PI / 2),
      `float y=u.y; float s=abs(y-uP); a=(smoothstep(.035,.0,s)*.95+exp(-max(uP-y,0.)*9.)*step(y,uP)*.28)*smoothstep(.5,.42,abs(u.x-.5));`,
      { farbe: farbe('akzent'), kopf: 'uniform float uP;', u: { uP: { value: 0 } }, ordnung: 8 }
    );
    eb.position.set(SC.x, SC.y, 0.0605);
    eb.rotation.z = 92 * rad;
    w.g.add(eb);
    eb.visible = false;
    const pv = new V(),
      sch = A.schilder.neu({
        kap: k,
        text: [''],
        still: true,
        art: 'stark',
        seite: 'o',
        ort: () => GR.localToWorld(pv.set(0, 0, 0.1095)),
        da: () => urteil
      }),
      ss = sch.el.lastElementChild;
    ss.removeAttribute('data-en');
    for (const [t, deg] of [[['Eingang', 'Inbox'], 52], [['In Ordnung', 'Good'], -42], [['Defekt', 'Defective'], -84]]) {
      const [x, y] = toWorld(deg, 0.10);
      A.schilder.neu({ kap: k, text: t, still: true, seite: 'u', ort: () => pv2.set(x, y, 0.0), da: () => k.te });
    }
    const pv2 = new V();
    /** Stelle im Lauf der Prüflinie, an der ein Riss sichtbar wird (Höhe des Risses im Glas) */
    const grenze = (s) => (s?.def ? rissOrt.z / 0.1 : 0.94);
    /* Bedienung */
    let du = 0, tor = 0, schreibe = () => {}, lege = null;
    const werte = (s) => {
      tor++;
      if (meinung != null && meinung === s.def) du++;
      schreibe();
    };
    if (k.el) {
      const karte = document.createElement('div');
      karte.className = 'szkarte pruefkarte';
      karte.innerHTML = `<p class="t">${TT('Ist das Glas in Ordnung?', 'Is this tube good?')}</p><p>${TT('Dreh es und such den Riss. Danach prüft das Lichttor.', 'Turn it and look for the crack. Then the light gate checks it.')}</p><div class="pruefwahl"><button type="button" data-u="0">${TT('In Ordnung', 'Good')}</button><button type="button" data-u="1">${TT('Defekt', 'Defective')}</button></div><p class="stand" role="status"></p>`;
      beide(karte);
      lege = legeKarte(A, k, karte);
      const st = karte.querySelector('.stand');
      schreibe = () => {
        for (const b of karte.querySelectorAll('button')) {
          b.disabled = !(frage > 0 && meinung == null);
          b.toggleAttribute('data-ziel', meinung != null && +b.dataset.u === +meinung);
        }
        st.textContent = tor ? T(`Du: ${du} von ${tor} richtig`, `You: ${du} of ${tor} correct`) : T('Noch kein Glas beurteilt', 'No tube judged yet');
      };
      karte.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b || b.disabled) return;
        A.beruehrt();
        meinung = b.dataset.u === '1';
        if (A.F.plan) A.F.plan.warte = Math.min(A.F.plan.warte ?? 9, 9);
        frage = 9;
        schreibe();
      });
      beiSprache(() => schreibe());
    }
    if (GR) {
      const gm = new V(), g = A.griffe.neu({
        kap: k,
        name: ['Glas drehen', 'Turn the tube'],
        art: 'leer feld grossglas',
        mass: 150,
        an: () => lage.k > 0.6,
        ort: () => {
          const o = A.griffe.px(GR.localToWorld(gm.set(-0.021, 0, 0.107))), u = A.griffe.px(GR.localToWorld(gm.set(0.021, 0, -0.007)));
          g.b.style.setProperty('--hoch', Math.abs(o.y - u.y).toFixed(0) + 'px');
          g.b.style.setProperty('--mass', Math.abs(o.x - u.x).toFixed(0) + 'px');
          return GR.localToWorld(gm.set(0, 0, 0.05));
        },
        beginn: () => { lage.w0 = lage.soll; },
        zieh: (dx) => { lage.soll = lage.w0 + dx * 0.012; },
        taste: (x) => { lage.soll += x * 0.35; }
      });
    }
    const zeige = schritte(k);
    return {
      fuehrt: true,
      stand: () => ({ frage, meinung, du, tor, urteil: !!urteil }),
      an: () => {
        grund(5);
        zu = 0;
        an.visible = true;
        A.arm.glied.sauger.visible = false;
        F.unten = 0.1;
        lauf.start();
      },
      aus: () => {
        lauf.halt();
        an.visible = false;
        A.arm.glied.sauger.visible = true;
        F.unten = null;
        F.loese();
      },
      bild({ dt }) {
        zu = nach(zu, F.teil ? 1 : 0, 14, dt);
        greifer.stelle(zu);
        lege?.();
        for (const s of G) s.bild();
        zeige(scan > 0 || frage > 0 ? 1 : F.teil && urteil ? 2 : 0);
        if (frage > 0) {
          const alt = frage;
          frage = Math.min(99, frage + dt);
          if (alt <= 0.002) {
            meinung = null;
            schreibe();
          }
          if (frage > 6.6 && !scan) {
            scan = 0.001; // geurteilt oder Zeit um: Jetzt prüft das Lichttor
            frage = 0;
            schreibe();
          }
        }
        if (GR) {
          const d = dt || 0.016;
          lage.k = nach(lage.k, lage.s ? 1 : 0, 6, d);
          lage.w = nach(lage.w, lage.soll, 10, d);
          const gl = GR.userData.glas, zeigt = scan > 0 && scan < 1;
          GR.visible = lage.k > 0.02;
          /* fest im Bild: aufrecht, links neben dem Tisch */
          const K = A.B.K, x = -1 + 2 * PLATZ, o = blick(K, x, 0.72), u = blick(K, x, -0.24), hoch = o.distanceTo(u);
          GR.position.copy(u);
          GR.scale.setScalar(hoch / 0.1);
          GR.up.set(0, 0, 1);
          gx.setFromMatrixColumn(K.matrixWorld, 0);
          gz.setFromMatrixColumn(K.matrixWorld, 1);
          gy.crossVectors(gz, gx);
          /* am Bildrand schaut man schräg: Platte, Linie und Marke so versetzen, dass sie hinter bzw. vor dem Glas liegen */
          bv.addVectors(o, u).multiplyScalar(0.5).sub(bk);
          const sx = bv.dot(gx) / bv.dot(gy), sz = bv.dot(gz) / bv.dot(gy);
          platte.position.set(platte.position.y * sx, platte.position.y, 0.05 + platte.position.y * sz);
          linie.position.x = linie.position.y * sx;
          marke.userData.s = [sx, sz];
          GR.quaternion.setFromRotationMatrix(gmx.makeBasis(gx, gy, gz));
          gl.rotation.z = lage.w;
          for (const m of [platte, linie, marke]) m.material.opacity = lage.k;
          linie.visible = zeigt;
          linie.position.z = 0.1 * scan + linie.position.y * sz;
          grossRing.visible = hof.visible = zeigt;
          grossRing.position.z = hof.position.z = 0.1 * scan;
          const rot = lage.s?.def && scan > grenze(lage.s);
          marke.visible = !!rot;
          marke.position.set(rissOrt.x * Math.cos(lage.w) - rissOrt.y * Math.sin(lage.w) - 0.0106 * marke.userData.s[0], -0.0106, rissOrt.z - 0.0106 * marke.userData.s[1]);
          marke.scale.setScalar(1 + 0.12 * Math.sin(A.zeit * 6));
          for (const m of [grossRing, linie]) m.material.color.copy(rot ? ROT : farbe('akzent'));
          grossRiss.material.opacity = urteil ? 1 : 0.5;
          if (rot && grossRiss.material.color) grossRiss.material.color.copy(ROT);
          else grossRiss.material.color?.copy(riss.material.color);
        }
        if (scan > 0) {
          scan = Math.min(1, scan + dt / (GR ? 2.1 : 1.0));
          eb.visible = scan < 1;
          eb.material.uniforms.uP.value = scan;
          if (scan > (grenze(G[n]) || 0.75) && !urteil) {
            urteil = 1;
            const s = G[n];
            ss.textContent = s.def ? T('Defekt', 'Defective') : T('In Ordnung', 'Good');
            werte(s);
            sch.el.classList.toggle('schlecht', s.def);
          }
        } else {
          eb.visible = false;
        }
      }
    };
  },
};
