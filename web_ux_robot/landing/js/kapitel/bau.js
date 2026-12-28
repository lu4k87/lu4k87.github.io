// Bau: Reihe 5 des Verlegeplans legen, dann mit gehobenem Arm zur Malwand fahren und sprühen: den Schriftzug oder das Wort, das der Besucher tippt
import * as THREE from 'three';
import { farbe } from '../buehne.js';
import { ikFrei, ik } from '../arm.js';
import { rund } from '../teile.js';
import { machStoff } from '../stoffe.js';
import { klemm, stufe, sanft, misch, nach, feder, winkelnah, rad, T } from '../hilfe.js';
import { V } from './helfer.js';
import { STRICHE, HALTE, OFFEN } from './plan_bau.js';
import { welten, Stueck, kontakt } from './szenen.js';
import { wort, saubere, laengen } from './strichschrift.js';
import { TT, beide } from './zwei.js';
import { schritte, legeKarte } from './schrittlicht.js';
/** Kameralage wie in regie.js, damit sie je Bild neu gesetzt werden kann */
const lageVon = ({ c: [x, y, z], t: [a, b, c], f, b: u = 0 }) => ({ r: Math.hypot(x - a, y - b), w: Math.atan2(y - b, x - a), z: z - c, t: [a, b, c], f, b: u, fo: Math.hypot(x - a, y - b, z - c), v: [0, 0], vs: 0, s: 1, q: 1.02 });
/** Farbe des Malplans (painting.py): RAL 5011 Stahlblau */
const BLAU = '#1e3a5f';
/** Stand, ab dem der Roboter zur Trennwand fährt: Dann steht die Kamera schon auf seiner Seite der Wand */
const ZUR_WAND = 0.52;
/** Fahrt der Basis: Reisetempo (m/s), Anfahren und Bremsen (m/s²) */
const REISE = 0.6, ANFAHRT = 0.35;
/** So schnell darf sich das Bild beim Schwenk zwischen Verlegefeld und Trennwand höchstens bewegen (Grad je Sekunde) */
const WANDTEMPO = 11;
export const sz_bau = {
  /* so lang, dass bis ZUR_WAND eine ganze Fliese liegt */
  dauer: 24,
  raum: [-1.6, 5.7, -7.65, 3.65, 5.6],
  blende: true,
  ruhe: 0.2,
  ohneKlein: true,
  dreh: 0.6,
  kamera: [
    { c: [1.42, 0.62, 0.62], t: [0.02, 0.06, 0.10], f: 34, b: 0.012, hub: 0.02 },
    { c: [1.52, 0.80, 0.80], t: [0.04, 0.10, 0.05], f: 38, b: 0.006 },
    { c: [1.08, -1.18, 0.76], t: [0.06, 0.02, 0.10], f: 38, b: 0.004 },
    { c: [0.05, -1.95, 1.05], t: [0.14, 0.05, 0.14], f: 38, b: 0 },
    { c: [-0.76, -1.10, 1.22], t: [0.36, -0.08, 0.16], f: 39, b: 0 },
    { c: [-0.40, 1.58, 0.68], t: [0.29, -0.05, 0.24], f: 38, b: 0 }
  ],
  async bau(A, k) {
    const [w] = await welten(A).bereit('bau'), H = k.raumIn = w.teile.halle, CH = w.teile.chassis;
    w.teile.werkzeug.visible = false;
    for (const g of [CH, w.teile.schlitten]) g.traverse((m) => {
      if (m.isMesh) m.castShadow = true;
    });
    const V3 = (x, y, z) => new V(x, y, z),
      BX = 4.0,
      BY = 1.95,
      L0 = 0.06,
      inHalle = (x, y, z) => V3(y - BY, BX - x, z - L0);
    const schatten = kontakt(0.54, 0.40, -L0 + 0.0125, -0.38);
    CH.add(schatten);
    // Boden: offene Fliesen als Plan, Kleber unter der ganzen Reihe
    const px = 512, pc = document.createElement('canvas');
    pc.width = 2.6 * px;
    pc.height = 2.0 * px;
    {
      const g = pc.getContext('2d', { willReadFrequently: true }), X = (x) => (x - 3.1) * px, Y = (y) => (3.5 - y) * px;
      g.strokeStyle = '#fff';
      g.lineJoin = 'round';
      for (const [x, y, b, t, schnitt] of OFFEN) {
        const l = X(x - b / 2) + 5, o = Y(y + t / 2) + 5, B = b * px - 10, T_ = t * px - 10;
        g.lineWidth = 3;
        g.setLineDash(schnitt ? [12, 9] : []);
        g.strokeRect(l, o, B, T_);
        if (schnitt) {
          g.save();
          g.beginPath();
          g.rect(l, o, B, T_);
          g.clip();
          g.setLineDash([]);
          g.globalAlpha = 0.45;
          g.lineWidth = 2;
          for (let q = -T_; q < B; q += 17) {
            g.beginPath();
            g.moveTo(l + q, o + T_);
            g.lineTo(l + q + T_, o);
            g.stroke();
          }
          g.restore();
        }
      }
    }
    const pt = new THREE.CanvasTexture(pc);
    pt.anisotropy = 8;
    const plan = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 2.0),
      new THREE.MeshBasicMaterial({ map: pt, transparent: true, depthWrite: false, opacity: 0.9 })
    );
    plan.material.color = farbe('akzent');
    plan.rotation.z = -Math.PI / 2;
    plan.position.copy(inHalle(4.4, 2.5, 0.0045));
    plan.renderOrder = 1;
    H.add(plan);
    /* wie die fertigen Fliesen der Halle: 300 mm, Fuge 3 mm, Oberkante 10,1 mm über dem Boden; Nullpunkt der Form ist die Unterkante */
    const DICKE = 0.009, UNTEN = 0.0011,
      geo = rund(0.3, 0.3, DICKE, 0.0025),
      roh = machStoff('weiss', { c: [0.81, 0.775, 0.70], r: 0.22, koern: 0, cc: 0.35, ccr: 0.1 });
    geo.setAttribute('ao', new THREE.BufferAttribute(new Uint8Array(geo.attributes.position.count).fill(255), 1, true));
    const neu = () => {
      const m = new THREE.Mesh(geo, roh);
      m.castShadow = m.receiveShadow = true;
      return m;
    }, trag = new Stueck(neu(), DICKE), gelegt = [], G = new THREE.Group();
    A.B.S.add(G);
    G.add(trag.m);
    const ABL = V3(-0.14, -0.33, 0.181), S0 = 3.942, DX = 0.303, N = 6, YR = 2.038, BY0 = 1.968,
      ZIEL = V3(YR - BY0, S0 - 3.6425, UNTEN - L0), RUH = V3(0.27, 0, 0.27);
    /* nächste Fliese, Ort der Basis (x folgt weich der Vorgabe soll), Höhe der Hubsäule, Pause bis zur nächsten Fliese */
    let i = 1, by = BY0, hub = L0, pause = 0;
    const feld = () => S0 + Math.min(i, N - 1) * DX, basis = { x: feld(), soll: feld() };
    for (let j = 0; j < N; j++) {
      const m = neu();
      m.visible = false;
      H.add(m);
      m.position.copy(inHalle(3.6425 + j * DX, YR, UNTEN));
      gelegt.push(m);
    }
    const bett = new THREE.Mesh(
      new THREE.PlaneGeometry(0.3, (N - 1) * DX),
      machStoff('weiss', { c: [0.34, 0.285, 0.21], r: 0.8, koern: 0 })
    );
    bett.geometry.setAttribute('ao', new THREE.BufferAttribute(new Uint8Array(4).fill(255), 1, true));
    bett.receiveShadow = true;
    bett.position.copy(inHalle(3.6425 + N / 2 * DX, YR, 0.003));
    H.add(bett);
    /** Basis seitlich nach x rücken, weich an und weich aus; true = angekommen */
    const ruecke = (x, d) => {
      basis.soll += klemm(x - basis.soll, -0.3 * d, 0.3 * d);
      feder(basis, 'x', basis.soll, 0.3, d);
      return Math.abs(basis.x - x) < 5e-4;
    };
    const lage = () => {
      H.position.set(BY - by, -(BX - basis.x), L0 - hub);
      CH.position.z = L0 - hub;
    };
    const ueber = (q, z) => q.clone().setZ(q.z + z), auf = ueber(ABL, DICKE), ab = ueber(ZIEL, DICKE), o1 = auf.clone().setZ(0.30), o2 = ab.clone().setZ(0.12);
    /** Bahn vom Tablett vor dem Arm herum bis über das Feld */
    const quer = (k2, z) => {
      const a = misch(Math.atan2(o1.y, o1.x), Math.atan2(o2.y, o2.x), k2),
        r = misch(Math.hypot(o1.x, o1.y), Math.hypot(o2.x, o2.y), k2) - 0.06 * Math.sin(Math.PI * k2);
      z.set(Math.cos(a) * r, Math.sin(a) * r, misch(o1.z, o2.z, k2) + 0.03 * Math.sin(Math.PI * k2));
    };
    /** Eine Fliese vom Tablett ins Feld legen; endet immer in der Ruhelage */
    const lege = () => {
      const F = A.F;
      F.unten = -0.05;
      F.achse = null;
      F.fahre([
        { p: o1, w: 0, tempo: 0.4 },
        { p: auf, tempo: 0.16, tu: () => F.greife(trag), warte: 0.25 },
        { p: o1, tempo: 0.2 },
        { p: o2, w: 0, bahn: quer, T: 3.4 },
        { p: ueber(ab, 0.02), tempo: 0.14 },
        {
          p: ab,
          tempo: 0.03,
          tu: () => {
            F.loese();
            trag.m.visible = false;
            gelegt[i].visible = true;
            i++;
            pause = 1.2;
          },
          warte: 0.5
        },
        { p: o2, tempo: 0.2 },
        { p: RUH, tempo: 0.4 }]);
    };
    /** Noch nichts gegriffen: nach dem laufenden Stück leer zurück in die Ruhelage */
    const leer = () => {
      const P = A.F.plan;
      if (A.F.teil || P.i > 1 || P.liste.length < 4) return;
      P.liste[P.i].tu = null;
      P.liste.splice(P.i + 1, 9, { p: RUH.clone(), tempo: 0.4 });
    };
    /** Neue Fliese auf dem Tablett: hebt sich aus dem Rahmen, während die Basis ein Feld weiterrückt */
    const nachschub = (d) => {
      pause = Math.max(0, pause - d);
      if (i >= N) {
        if (!pause) {
          i = 1;
          pause = 1.2;
        }
        return;
      }
      trag.setze(ABL, 0);
      trag.p.z -= 0.0115 * sanft(klemm(pause / 0.9));
      trag.m.visible = true;
    };
    // Wand: Schriftzug nach Malplan, Pistole statt Sauger
    const wx = 1.80, wb = 2.40, wz = 0.20, wh = 0.62, PM = 2048 / wb, mc = document.createElement('canvas');
    mc.width = 2048;
    mc.height = Math.round(wh * PM);
    const mg = mc.getContext('2d'), mt = new THREE.CanvasTexture(mc);
    mt.colorSpace = THREE.SRGBColorSpace;
    mt.anisotropy = 8;
    const wand = new THREE.Mesh(
      new THREE.PlaneGeometry(wb, wh),
      new THREE.MeshStandardMaterial({ map: mt, transparent: true, depthWrite: false, roughness: 0.5 })
    );
    wand.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V3(0, -1, 0), V3(0, 0, 1), V3(-1, 0, 0)));
    wand.position.copy(inHalle(wx + wb / 2, 6.55, wz + wh / 2));
    wand.position.x -= 0.0035;
    wand.renderOrder = 1;
    H.add(wand);
    let ST = STRICHE.map((x) => [...x]), HA = HALTE, LG = ST.map(laengen);
    const punkt = (n, s, z) => {
      const P = ST[n][1], L = LG[n];
      let j = 1;
      while (j < P.length - 1 && L[j] < s) j++;
      const q = klemm((s - L[j - 1]) / (L[j] - L[j - 1] || 1));
      return z.set(misch(P[j - 1][0], P[j][0], q), misch(P[j - 1][1], P[j][1], q));
    }, laenge = (n) => LG[n][LG[n].length - 1], v2 = new THREE.Vector2(), X = (x) => (x - wx) * PM, Y = (z) => mc.height - (z - wz) * PM;
    /** Sprühstrahl: weicher Tupfer, dicht aneinandergesetzt */
    const RT = 0.031 * PM, tupfer = document.createElement('canvas');
    {
      const g = tupfer.getContext('2d', { willReadFrequently: true }), v = g.createRadialGradient(RT, RT, 0, RT, RT, RT), h = (a) => BLAU + Math.round(a * 255).toString(16).padStart(2, '0');
      tupfer.width = tupfer.height = Math.ceil(RT * 2);
      v.addColorStop(0, h(0.62));
      v.addColorStop(0.66, h(0.5));
      v.addColorStop(0.84, h(0.14));
      v.addColorStop(1, h(0));
      g.fillStyle = v;
      g.fillRect(0, 0, tupfer.width, tupfer.height);
    }
    const spruehe = (n, von, bis) => {
      for (let q = von; q <= bis + 1e-6; q += 0.0035) {
        punkt(n, q, v2);
        mg.drawImage(tupfer, X(v2.x) - RT, Y(v2.y) - RT);
      }
      mt.needsUpdate = true;
    };
    const strich = (n) => {
      mg.beginPath();
      ST[n][1].forEach(([x, z], j) => mg[j ? 'lineTo' : 'moveTo'](X(x), Y(z)));
      mg.stroke();
    };
    /** Wand ganz neu: Plan gestrichelt, Fertiges gesprüht */
    const male = (n, s) => {
      mg.clearRect(0, 0, mc.width, mc.height);
      mg.lineCap = mg.lineJoin = 'round';
      mg.lineWidth = 4;
      mg.setLineDash([15, 12]);
      mg.strokeStyle = '#1d4ed8d9';
      for (let j = n; j < ST.length; j++) strich(j);
      mg.setLineDash([]);
      for (let j = 0; j < n; j++) spruehe(j, 0, laenge(j));
      if (s > 0) spruehe(n, 0, s);
      mt.needsUpdate = true;
    };
    const pist = new THREE.Group(), tn = (r0, r1, h, z, stoff, x = 0) => {
      const g = new THREE.CylinderGeometry(r1, r0, h, 40).rotateX(Math.PI / 2);
      g.setAttribute('ao', new THREE.BufferAttribute(new Uint8Array(g.attributes.position.count).fill(235), 1, true));
      const m = new THREE.Mesh(g, machStoff(stoff));
      m.position.set(x, 0, z);
      m.castShadow = m.receiveShadow = true;
      pist.add(m);
      return m;
    };
    tn(0.031, 0.031, 0.008, 0.004, 'alu');
    tn(0.022, 0.019, 0.034, 0.025, 'mattschwarz');
    tn(0.013, 0.013, 0.008, 0.046, 'messing');
    tn(0.009, 0.004, 0.011, 0.0555, 'messing');
    tn(0.006, 0.006, 0.05, 0.027, 'mattschwarz', 0.030).rotation.y = Math.PI / 2;
    tn(0.0075, 0.0075, 0.028, 0.027, 'messing', 0.062).rotation.y = Math.PI / 2;
    pist.visible = false;
    A.arm.flansch.add(pist);
    const navy = new THREE.Color(BLAU),
      kegel = new THREE.Mesh(
        new THREE.ConeGeometry(0.025, 0.078, 40, 1, true).rotateX(-Math.PI / 2).translate(0, 0, 0.061 + 0.039),
        new THREE.MeshBasicMaterial({
          color: navy,
          transparent: true,
          opacity: 0.30,
          depthWrite: false,
          side: THREE.DoubleSide
        })
      );
    const NP = 420, np = new Float32Array(NP * 3);
    for (let j = 0; j < NP; j++) {
      const t = Math.sqrt(Math.random()), r = 0.026 * t * Math.sqrt(Math.random()), a = Math.random() * 6.2832;
      np.set([Math.cos(a) * r, Math.sin(a) * r, 0.061 + t * 0.078], j * 3);
    }
    const ng = new THREE.BufferGeometry();
    ng.setAttribute('position', new THREE.BufferAttribute(np, 3));
    const nebel = new THREE.Points(
      ng,
      new THREE.PointsMaterial({ color: navy, size: 0.0026, transparent: true, opacity: 0.8, depthWrite: false })
    );
    kegel.visible = nebel.visible = false;
    pist.add(kegel, nebel);
    // Fahrt um das Verlegefeld herum; Hubsäule hebt den Arm unterwegs
    let weg = 0, fort = false, C = null, n = 3, s = 0, art = 'an', warten = 0, alt = -1, rein = 1, kipp = 0, zust = '';
    /* zurückgelegter Weg in m: Vorgabe mit Reisetempo, dahinter eine kurze Feder gegen Knicke */
    const reise = { m: 0, soll: 0, v: 0, lang: 1, hub: L0 };
    const TEMPO = 0.34;
    /** Der Schriftzug stammt vom Besucher */
    let meins = false;
    /** Halt der Basis für den Strich n */
    const halt = () => HA[(ST[n] || [0])[0]] || [basis.x, hub];
    /** Weg vom Feld bei x0 bis an die Wand bei x1 */
    const kurve = (x0, x1) => {
      C = new THREE.CatmullRomCurve3(
        [
          V3(x0, BY0, 0),
          V3(3.3, 1.72, 0),
          V3(2.52, 2.05, 0),
          V3(2.38, 3.3, 0),
          V3(2.42, 4.9, 0),
          V3(2.75, 5.85, 0),
          V3(x1, 6.1, 0)
        ],
        false,
        'centripetal'
      );
      C.arcLengthDivisions = 300;
      C.updateArcLengths();
      reise.lang = C.getLength();
    };
    /** Ein Bild weiterfahren, hin zur Wand oder heim zum Feld; umkehren geht jederzeit, erst nach dem Ausrollen */
    /** Die Kamera schwenkt mit eigenem ruhigem Tempo zur Wand (zurWand.k) und zurück. Auf dem Hinweg ist die Sicht dabei immer frei; auf dem Rückweg (zurückgespult)
     *  stünde die Trennwand im Bild, schwenkte sie zu früh: Erst fährt die Basis daran vorbei, und sie wartet, wenn die Kamera noch nicht an der Wand war */
    const zurWand = { k: 0, v: 0, heim: false }, blickziel = () => (!fort ? 0 : zurWand.heim ? stufe(weg, 0.15, 0.6) : stufe(weg, 0.2, 0.9)), wartet = () => (zurWand.heim ? klemm(1.1 - 4 * (blickziel() - zurWand.k), 0.06, 1) : 1);
    const fahre = (hin, d) => {
      zurWand.heim = !hin;
      const R = reise, ende = hin ? R.lang : 0, rest = ende - R.soll, v = Math.sign(rest) * Math.min(REISE * (d ? wartet() : 1), Math.sqrt(2 * ANFAHRT * Math.abs(rest)));
      R.v += klemm(v - R.v, -ANFAHRT * d, ANFAHRT * d);
      if (Math.abs(rest) < 5e-4 && Math.abs(R.v) < 0.03) {
        R.soll = ende;
        R.v = 0;
      } else R.soll = klemm(R.soll + R.v * d, 0, R.lang);
      feder(R, 'm', R.soll, 0.35, d);
      if (R.soll === ende && Math.abs(R.m - ende) < 5e-4) {
        R.m = ende;
        R.mV = 0;
      }
      weg = klemm(R.m / R.lang);
      C.getPointAt(weg, o);
      Object.assign(basis, { x: o.x, xV: 0, soll: o.x });
      by = o.y;
      hub = misch(L0, R.hub, stufe(weg, 0.25, 0.8));
    };
    const ziel = V3(0.27, 0, 0.27),
      p = V3(0.27, 0, 0.27),
      a = V3(0, 0, -1),
      o = V3(0, 0, 0),
      zu = V3(0, 0, 0),
      VOR = V3(1, 0, 0),
      AB = V3(0, 0, -1),
      sch = V3(0, 0, 0),
      zug = V3(0, 0, 0),
      wo = (m, t) => {
        punkt(m, t, v2);
        return zu.set(6.55 - 6.1 - 0.08, basis.x - v2.x, v2.y - hub);
      };
    const eigen = (dt, q) => {
      const d = Math.min(dt, 0.05) * (meins && weg === 1 ? 1.5 : 1); // ein getipptes Wort zügig, sonst wartet der Besucher zu lange
      /* Handgelenk nur kippen, wenn der Arm gerade nach vorn steht: sonst klappt es um */
      if (Math.abs(p.y) < 0.004) kipp += klemm(stufe(weg, 0.3, 0.6) - kipp, -d, d);
      a.lerpVectors(AB, VOR, kipp).normalize();
      let spritz = false;
      if (weg < 1) ziel.copy(RUH);
      else {
        const [st] = ST[n] || [0], [hx, hl] = halt();
        if (art === 'halt') {
          ziel.copy(RUH);
          if (!ST[n]) art = 'lauer';
          const frei = p.distanceTo(RUH) < 0.05, da = frei && ruecke(hx, d); // erst der Arm, dann die Basis
          if (frei) hub += klemm(hl - hub, -0.09 * d, 0.09 * d);
          if (da && kipp === 1 && Math.abs(hl - hub) < 1e-3) art = 'an';
        }
        else if (art === 'an') {
          ziel.copy(wo(n, s));
          if (p.distanceTo(ziel) < 0.012) {
            sch.x += d;
            if (sch.x > 0.25) {
              art = 'spritz';
              sch.x = 0;
            }
          }
        }
        else if (art === 'spritz') {
          spritz = true;
          const s0 = s;
          s = Math.min(laenge(n), s + TEMPO * d);
          spruehe(n, s0, s);
          ziel.copy(wo(n, s));
          if (s >= laenge(n)) {
            n++;
            s = 0;
            alt = -1;
            if (n >= ST.length) {
              art = meins ? 'lauer' : 'pause'; // das eigene Wort bleibt stehen
              warten = 5;
            } else art = ST[n][0] !== st ? 'halt' : 'an';
          }
        }
        else if (art === 'lauer') ziel.copy(RUH); // wartet auf den Besucher
        else {
          ziel.copy(RUH);
          warten -= d;
          rein = klemm(warten / 0.8);
          wand.material.opacity = rein;
          if (warten <= 0) {
            n = 0;
            s = 0;
            male(0, 0);
            wand.material.opacity = 1;
            art = 'halt';
          }
        }
      }
      zug.subVectors(ziel, p).multiplyScalar(1 - Math.exp(-d / (art === 'spritz' ? 0.045 : 0.20)));
      p.add(art === 'spritz' ? zug : zug.clampLength(0, 0.4 * d));
      kegel.visible = nebel.visible = spritz && p.distanceTo(ziel) < 0.02;
      nebel.rotation.z += d * 7;
      const f = ikFrei(p, a, q, 16);
      if (weg > 0.3) return f;
      /* Arm wieder nach unten: weich in die Gelenklage, mit der das Legen weitergeht */
      const r = ik(p, f, 0), g = 1 - Math.exp(-d / 0.3);
      return f.map((x, j) => misch(x, r[j], g));
    };
    const zs = A.schilder.neu({
      kap: k,
      text: [''],
      still: true,
      art: 'stark',
      seite: 'o',
      ort: () => o.set(-0.16, 0, 0.985 + L0 - hub),
      da: () => (zust ? 1 : 0)
    }).el.lastElementChild;
    zs.removeAttribute('data-en');
    /** Werkzeugwechsel unterwegs: der Sauger zieht sich in den Flansch zurück, dann kommt die Pistole heraus */
    const werkzeug = (w) => {
      const S = A.arm.glied.sauger, a = 1 - stufe(w, 0.36, 0.42), b = stufe(w, 0.42, 0.48);
      S.visible = a > 0.01;
      for (const m of S.children) m.scale.setScalar(Math.max(a, 0.01));
      pist.visible = b > 0.01;
      pist.scale.setScalar(Math.max(b, 0.01));
    };
    let um = k.poses[0].w;
    const K0 = k.poses.map((P) => ({ ...P, w: (um = winkelnah(P.w, um)) })), WK = { x: 1.66, y: 4.24, z: 1.08, tx: 2.96, tz: 0.50, f: 41 };
    /** Aufbruch zur Wand: der Arm ist frei und in der Ruhelage */
    const malen = () => {
      fort = true;
      if (n >= ST.length && !meins) n = 0;
      wand.material.opacity = 1;
      const [hx, hl] = halt();
      kurve(basis.x, hx);
      Object.assign(reise, { m: 0, mV: 0, soll: 0, v: 0, hub: hl });
      art = ST[n] ? 'halt' : 'lauer';
      kipp = 0;
      A.F.q = ik(p.copy(A.F.p), A.F.q, 0);
      A.F.eigen = eigen;
      male(n, s);
    };
    /** Aufbruch zum Feld: von der Stelle, an der die Basis an der Wand gerade steht */
    const heim = () => {
      kurve(feld(), basis.x);
      Object.assign(reise, { m: reise.lang, mV: 0, soll: reise.lang, v: 0, hub });
      art = art === 'pause' || art === 'lauer' ? art : 'halt';
    };
    male(0, 0);
    const zeige = schritte(k);
    const beginn = () => {
      wand.material.opacity = rein = 1;
      warten = 0;
      meins = true;
    };
    /** Solange der Roboter an der Trennwand ist, bleibt die Kamera auf seiner Seite. Hinge der Schwenk am Weg der Basis, addierte er sich je nach Abfahrt zur Fahrt der Erzählung */
    const vorher = {};
    const blicke = (d) => {
      const ziel = blickziel();
      if (!d) Object.assign(zurWand, { k: ziel, v: 0 });
      if (!zurWand.k && !ziel) return void (k.poses = K0);
      const W = lageVon({ c: [WK.y - by, basis.x - WK.x, WK.z - hub], t: [6.55 - by, basis.x - WK.tx, WK.tz - hub], f: WK.f });
      W.w = winkelnah(W.w, um); // immer auf demselben Weg herum: Der jeweils kürzere kippte mitten im Schwenk auf die andere Seite
      if (d) {
        const P = A.regie.poseVon({ poses: K0 }, k.u), ort = (L) => [L.t[0] + Math.cos(L.w) * L.r, L.t[1] + Math.sin(L.w) * L.r], [px, py] = ort(P), [wx, wy] = ort(W), nah = misch(P.r, W.r, zurWand.k), // so weit ist die Kamera gerade weg: Beim Schwenk rückt sie heran, das Bild dreht sich dann schneller
          winkel = Math.max(0.3, Math.abs(P.w - W.w), Math.hypot(wx - px, wy - py) / nah), eigen = d && vorher.p ? Math.hypot(px - vorher.p[0], py - vorher.p[1]) / nah / d / rad : 0, // so schnell bewegt die Erzählung das Bild gerade selbst
          fahrt = Math.min(zurWand.k, 1 - zurWand.k) * Math.abs(reise.v) / nah / rad, // mitten im Schwenk zieht auch die Basis am Bild
          vm = Math.max(0.4, WANDTEMPO - eigen - fahrt) * rad / winkel;
        vorher.p = [px, py];
        zurWand.v = nach(zurWand.v, klemm((ziel - zurWand.k) * 1.5, -vm, vm), 2.5, d);
        zurWand.k = klemm(zurWand.k + zurWand.v * d);
        if ((ziel === 0 || ziel === 1) && Math.abs(ziel - zurWand.k) < 1e-3 && Math.abs(zurWand.v) < 1e-2) Object.assign(zurWand, { k: ziel, v: 0 });
      }
      const m = zurWand.k, M = [0.6, 0.8, 1].map((q) => A.regie.poseVon({ poses: K0 }, q));
      k.poses = K0.map((_, j) => {
        const P = j < 3 ? A.regie.poseVon({ poses: K0 }, misch(j / 5, 0.6, m)) : M[j - 3];
        return { ...A.regie.poseVon({ poses: [P, W] }, m), w: misch(P.w, W.w, m) };
      });
    };
    const pult = k.el ? wandpult() : null; // im Fenster der Gesamtübersicht gibt es nichts zu tippen
    function wandpult() {
      const el = document.createElement('form'), wo = V3(0, 0, 0);
      el.className = 'wandpult';
      el.innerHTML = `<label for="wandwort">${TT('Dein Wort an der Wand', 'Your word on the wall')}</label><span><input id="wandwort" type="text" maxlength="10" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go" placeholder="UX LAB"><button type="submit">${TT('Sprühen', 'Spray')}</button></span>`;
      beide(el);
      const lege = legeKarte(A, k, el);
      for (const t of ['pointerdown', 'keydown', 'keyup', 'click', 'dblclick']) el.addEventListener(t, (e) => {
        A.beruehrt();
        e.stopPropagation();
      });
      {
        const F = el.querySelector('input');
        let zuletzt = 0;
        const los = () => {
          clearTimeout(zuletzt);
          if (ST.length && art === 'lauer') art = 'halt';
        };
        F.addEventListener('input', () => {
          beginn();
          const t = saubere(F.value), W = wort(t);
          [ST, HA] = [W.S, W.H];
          LG = ST.map(laengen);
          n = s = 0;
          art = 'lauer';
          male(0, 0);
          clearTimeout(zuletzt);
          if (ST.length) zuletzt = setTimeout(los, 2600); // fertig getippt: Der Roboter fängt von selbst an
        });
        el.addEventListener('submit', (e) => {
          e.preventDefault();
          if (!F.value.trim()) {
            F.value = 'UX LAB';
            F.dispatchEvent(new Event('input'));
          }
          los();
        });
      }
      return (da) => {
        lege();
        el.classList.toggle('da', da);
        if (!da || !A.regie.quer) return;
        const q = A.griffe.px(wo.copy(inHalle(3.0, 6.55, 0.93)).applyMatrix4(H.matrixWorld));
        el.style.transform = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px) translate(-50%,-100%)`;
      };
    }
    // wird beim Streichen je Bild neu gemalt, das kann nur die Grafikkarte schnell genug: nach einem Verlust des Grafikspeichers neu malen
    mc.addEventListener('contextrestored', () => male(n, s));
    return {
      fuehrt: true,
      haelt: () => meins && !A.selbst(6),
      stand: () => ({ art, striche: ST.length, fertig: n, wort: meins }),
      an: () => {
        fort = false;
        weg = 0;
        i = 1;
        pause = 0;
        Object.assign(basis, { x: feld(), xV: 0, soll: feld() });
        by = BY0;
        hub = L0;
        if (!meins) {
          n = 0;
          s = 0;
        }
        trag.setze(ABL, 0);
        if (k.u > ZUR_WAND) {
          trag.m.visible = false;
          malen();
          reise.m = reise.soll = reise.lang;
          fahre(true, 0);
          blicke(0);
        }
      },
      aus: () => {
        A.F.abbruch();
        A.F.eigen = null;
        werkzeug(0);
        kegel.visible = nebel.visible = false;
        fort = false;
        Object.assign(zurWand, { k: 0, v: 0, heim: false });
        k.poses = K0;
        if (A.F.teil) A.F.loese();
      },
      bild({ u, e, dt, aktiv }) {
        if (aktiv && dt) {
          const d = Math.min(dt, 0.05), soll = u > ZUR_WAND;
          if (fort) {
            if (!soll && weg === 1) heim();
            if (weg < 1 || !soll) fahre(soll, d);
            if (!soll && weg === 0) {
              fort = false;
              A.F.eigen = null;
              A.F.p.copy(RUH);
              A.F.ziel.copy(RUH);
              A.F.w = A.F.zw = 0;
              pause = 1.2;
            }
          } else if (A.F.plan) {
            if (soll) leer();
          } else if (soll) malen();
          else {
            /* Arm in Ruhe: Basis rückt vor das nächste Feld, dann erst die nächste Fliese */
            nachschub(d);
            if (ruecke(feld(), d) && !pause) lege();
          }
          blicke(Math.min(dt, 0.05));
        }
        if (aktiv) werkzeug(weg);
        zust = aktiv && weg > 0.02 && weg < 0.985 ? T('Basis fährt, Roboterarm gesperrt', 'Base moving, robot arm locked') : '';
        if (zust && zs.textContent !== zust) zs.textContent = zust;
        zeige(weg > 0.5 ? 2 : A.F.plan ? 1 : 0);
        gelegt.forEach((m, j) => {
          m.visible = j < i;
        });
        pult?.(aktiv && fort && weg > 0.96);
        lage();
        trag.bild();
        G.visible = e > 0.35;
      }
    };
  },
};

