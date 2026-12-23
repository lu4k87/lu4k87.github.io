/* Einstieg, 3D-Bühne: Körper ans Ziel ziehen, der Ghost plant, der Mensch gibt frei */
import {$, $$, ico, horcher, knopf} from './teile.js';
import {Buehne, HEIM, ruhig, clamp, lerp} from './buehne.js';
import {ghostBody} from './geist.js';
import {t} from './sprache.js';
/* Körper heißen im Code deutsch (buehne.js); sichtbar: „den Würfel“ / “the cube” */
const AKK = {
  Zylinder: ['den Zylinder', 'the cylinder'],
  Würfel: ['den Würfel', 'the cube'],
  Quader: ['den Quader', 'the cuboid'],
};
export const akk = o => t(...AKK[o.userData?.name || o]);
export const gross = s => s[0].toUpperCase() + s.slice(1);
const VORSTELLUNG = new URL('../../present_presentation.html', import.meta.url).href;

/* Auftrag: planen → Ghost fährt vor → warten auf Freigabe → Arm fährt. Gemeinsam für Einstieg, Steuerwege und Absichern */
export function auftrag(b, melde) {
  let st = 'ruhe',
    lauf = 0,
    plan = null,
    uhr = 0;
  const kopie = new Map();
  for (const o of b.koerper) {
    const g = ghostBody(o);
    b.S.add(g.group);
    kopie.set(o, g);
  }
  const T = {
    get st() {
      return st;
    },
    get plan() {
      return plan;
    },
    get frist() {
      return uhr;
    },
    frei: o =>
      !b.koerper.some(
        x =>
          x !== o &&
          Math.hypot(x.position.x - o.position.x, x.position.z - o.position.z) < 0.03 &&
          x.position.y > o.position.y + 0.01,
      ),
    setze(s, i) {
      st = s;
      melde(s, i || plan);
    },
    plane(o, ziel, info = {}) {
      // ziel aus b.platz()
      T.verwirf(true);
      const G = {traegt: false, da: false};
      const bahn = b.planPP(b.arm.lage, o, ziel, {
        nimm: () => {
          b.nimm(o);
        },
        lass: () => {
          b.lass();
          G.da = true;
          b.linie(null);
          plan && (plan.marke = 0);
        },
      });
      const vor = b.planPP(b.arm.lage, o, ziel, {
        nimm: () => {
          G.traegt = true;
          G.ph = b.ghost.P[3];
        },
        lass: () => {
          G.traegt = false;
          G.da = true;
        },
      });
      plan = {o, ziel, bahn, vor, G, marke: 1, ...info};
      b.linie(bahn, 0.8, bahn.tN, bahn.tL);
      uhr = 15;
      T.setze('plan');
      T.vorfuehren();
      return plan;
    },
    fahrt(bahn, info = {}) {
      T.verwirf(true);
      plan = {bahn, vor: bahn, G: {}, marke: 0, ...info};
      b.linie(bahn, 0.8);
      uhr = 15;
      T.setze('plan');
      T.vorfuehren();
      return plan;
    },
    async vorfuehren() {
      const n = ++lauf,
        p = plan;
      if (ruhig.matches) {
        b.ghost.sprung(p.ziel ? b.ort(p.ziel.x, p.ziel.z, p.ziel.y + p.o.userData.h - 0.0195, 0, 0.006) : {...HEIM});
        b.gaZ = 0.9;
        return;
      }
      while (n === lauf && st === 'plan') {
        p.G.traegt = p.G.da = false;
        b.ghost.sprung(b.arm.lage);
        b.gaZ = 1;
        const ok = await b.ghost.fahr(p.vor, 1.45);
        if (!ok || n !== lauf) return;
        await new Promise(r => setTimeout(r, 700));
        if (n !== lauf) return;
        b.gaZ = 0;
        await new Promise(r => setTimeout(r, 420));
      }
    },
    async execute() {
      if (st !== 'plan') return;
      lauf++;
      const p = plan;
      p.G.traegt = p.G.da = false;
      b.gaZ = 0;
      T.setze('fahrt');
      const ok = await b.arm.fahr(p.bahn, 1.12);
      if (ok && st === 'fahrt') {
        b.linie(null);
        plan = null;
        T.setze('fertig', p);
      }
    },
    verwirf(still) {
      lauf++;
      b.ghost.frei();
      b.gaZ = 0;
      b.linie(null);
      plan = null;
      if (!still) T.setze('verworfen');
    },
    stopp() {
      if (st !== 'fahrt') return;
      b.arm.halt();
      T.setze('stopp');
    },
    async quittiere() {
      if (st !== 'stopp') return;
      lauf++;
      b.arm.frei();
      b.arm.weiter();
      b.linie(null);
      const o = b.last;
      plan = null;
      T.setze('fahrt', {quittiert: true});
      const B = o
        ? b.planAb(b.arm.lage, o, b.platz(o, o.position.x, o.position.z), {lass: () => b.lass()})
        : b.planZu(b.arm.lage, HEIM, 0.06);
      if (await b.arm.fahr(B)) T.setze('fertig', {quittiert: true});
    },
    frame(dt) {
      let an = false;
      if (st === 'plan' && b.vis && !ruhig.matches) {
        uhr -= dt;
        if (uhr <= 0) T.verwirf();
        an = true;
      }
      for (const o of b.koerper) {
        const g = kopie.get(o),
          m = o.userData.gb,
          d = plan?.o === o && (st === 'plan' || st === 'fahrt') ? plan : null;
        let a = 0,
          z = 0;
        if (d && d.marke && d.ziel) {
          z = 0.55;
          m.group.position.set(d.ziel.x, d.ziel.y, d.ziel.z);
          m.group.rotation.y =
            o.rotation.y + (Math.atan2(-d.ziel.z, d.ziel.x) - Math.atan2(-o.position.z, o.position.x)) * (o.userData.sym ? 1 : 0);
        }
        if (o.userData.zieh) {
          z = 0.9;
        }
        if (d && st === 'plan' && d.G.traegt) {
          a = b.ga;
          const q = b.ghost;
          g.group.position.set(q.tcp.x, q.tcp.y - (o.userData.h - 0.0195), q.tcp.z);
          g.group.rotation.y = o.rotation.y + q.P[3] - d.G.ph;
        } else if (d && st === 'plan' && d.G.da) z = lerp(0.55, 1, b.ga);
        const e = 1 - Math.exp(-dt * 10);
        for (const [x, t] of [
          [g, a],
          [m, z],
        ]) {
          const v = x.u.uA.value,
            n = v + (t - v) * e;
          x.u.uA.value = n;
          x.group.visible = n > 0.01;
          if (Math.abs(n - v) > 1e-3) an = true;
        }
        g.u.uPx.value = m.u.uPx.value;
      }
      return an;
    },
  };
  /* Körper mit Maus oder Finger ans Ziel ziehen: Der Ghost folgt */
  T.ziehen = (H, host, beiStart) => {
    let z = null;
    const hin = e => {
      const p = b.ebene(e, z.userData.h / 2);
      if (!p) return;
      const q = (z.userData.ziel = b.platz(z, p.x, p.z)),
        m = z.userData.gb;
      m.group.position.set(q.x, q.y, q.z);
      const o = b.ort(q.x, q.z, q.y + z.userData.h + 0.035, 0, 0.006);
      o.phi = b.phi(z, o.th);
      b.ghost.ziel = {p: [o.th, o.r, o.z, o.phi], w: 11};
    };
    H.an(host, 'pointermove', e => {
      if (z) hin(e);
      else if (e.pointerType === 'mouse')
        host.style.cursor = st !== 'fahrt' && st !== 'stopp' && (o => o && T.frei(o))(b.greifbar(e)) ? 'grab' : '';
    });
    H.an(host, 'pointerdown', e => {
      if (e.button || e.target.closest('a,button,input') || st === 'fahrt' || st === 'stopp' || !b.ok) return;
      const o = b.greifbar(e, e.pointerType === 'mouse' ? 46 : 64);
      if (!o || !T.frei(o)) return;
      e.preventDefault();
      host.setPointerCapture(e.pointerId);
      T.verwirf(true);
      z = o;
      o.userData.zieh = true;
      b.ghost.sprung(b.arm.lage);
      b.gaZ = 1;
      host.style.cursor = 'grabbing';
      beiStart?.(o);
      T.setze('ziehen', {o});
      hin(e);
    });
    const los = () => {
      if (!z) return;
      const o = z,
        q = o.userData.ziel;
      z = null;
      o.userData.zieh = false;
      host.style.cursor = '';
      if (q && Math.hypot(q.x - o.position.x, q.z - o.position.z) > 0.03)
        T.plane(o, q, {
          wer: t('Dein Ziel', 'Your target'),
          was: q.auf ? stapeln(o, q.auf) : t(`${gross(akk(o))} umstellen`, `Move ${akk(o)}`),
        });
      else {
        T.verwirf();
      }
    };
    H.an(host, 'pointerup', los);
    H.an(host, 'pointercancel', los);
    H.an(
      host,
      'touchmove',
      e => {
        if (z) e.preventDefault();
      },
      {passive: false},
    );
  };
  return T;
}

const stapeln = (o, auf) => t(`${gross(akk(o))} auf ${akk(auf)} stellen`, `Place ${akk(o)} on ${akk(auf)}`);
export default function einstieg(z) {
  const H = horcher();
  z.innerHTML = `<div class="b3d voll masken sc"><div class="wrap sc-t"><h1>${t('Der Mensch führt.', 'The human leads.')}<br>${t('Die KI assistiert.', 'The AI assists.')}</h1><p class="lead">${t('Robotik-Plattform für den xArm Lite 6, gebaut auf ROS 2 Jazzy für Lehre und Forschung. Zehn Steuerwege bewegen denselben Arm, bedient wird im Browser.', 'Robotics platform for the xArm Lite 6, built on ROS 2 Jazzy for teaching and research. Ten control modes move the same arm, all operated in the browser.')}</p><div class="knoepfe"><a class="knopf" href="#steuer">${t('Selbst steuern', 'Try the controls')}</a><a class="knopf leise" href="${VORSTELLUNG}" target="_blank" rel="noopener">${t('Projektvorstellung', 'Project presentation')}</a></div></div>
  <div class="sc-u"><div class="wrap sc-z" aria-live="polite"><i class="frist" aria-hidden="true"></i><div class="sc-w"><p class="wer klein"></p><p class="was"></p></div><div class="knoepfe sc-k"></div><ol class="sc-s klein" aria-label="${t('Ablauf', 'Sequence')}"><li>${t('Ziel', 'Target')}</li><li>${t('Vorschau', 'Preview')}</li><li>${t('Freigabe', 'Approval')}</li><li>${t('Fahrt', 'Motion')}</li></ol></div></div></div>`;
  const host = $('.b3d', z),
    wer = $('.wer', z),
    was = $('.was', z),
    kn = $('.sc-k', z),
    fr = $('.frist', z),
    li = $$('.sc-s li', z);
  let T,
    nr = 0,
    naechst = 0;
  const zeig = (st, p) => {
    const an = {ruhe: 0, verworfen: 0, ziehen: 0, plan: 2, fahrt: 3, stopp: 3, fertig: 4}[st];
    li.forEach((l, i) => {
      l.className = i < an ? 'war' : i === an ? 'ist' : '';
    });
    host.dataset.st = st;
    const text = {
      plan: [p?.wer, p?.was],
      fahrt: p?.quittiert
        ? [
            t('Quittiert', 'Reset done'),
            t('Der Arm legt ab und fährt in die Home-Pose', 'The arm sets the object down and moves to the home pose'),
          ]
        : [t('Freigegeben', 'Approved'), p?.was],
      stopp: ['E-STOP', t('Der Arm steht. Quittiert wird am Roboter-PC.', 'The arm has stopped. Reset it on the robot PC.')],
      fertig: [t('Fertig', 'Done'), t('Zieh einen Körper an ein neues Ziel', 'Drag an object to a new target')],
      verworfen: [t('Plan verworfen', 'Plan discarded'), t('Ohne Freigabe bewegt sich nichts', 'Nothing moves without approval')],
      ziehen: [
        t('Dein Ziel', 'Your target'),
        p?.o ? t(`${gross(akk(p.o))} ans Ziel ziehen`, `Drag ${akk(p.o)} to its target`) : '',
      ],
      ruhe: ['', ''],
    }[st];
    wer.textContent = text[0] || '';
    was.textContent = text[1] || '';
    kn.replaceChildren(
      ...(st === 'plan'
        ? [knopf('exec', 'Execute', () => T.execute()), knopf('leise', t('Verwerfen', 'Discard'), () => T.verwirf())]
        : st === 'fahrt'
          ? [knopf('stopp', ico('stopp') + 'E-STOP', () => T.stopp())]
          : st === 'stopp'
            ? [knopf('', t('Quittieren', 'Reset'), () => T.quittiere())]
            : []),
    );
    naechst = st === 'fertig' ? 5 : st === 'verworfen' ? 2.6 : st === 'ruhe' ? 0.9 : 0;
    bild();
  };
  const vorschlag = () => {
    const k = b.koerper,
      [zy, wu, qu] = k,
      oben = k.find(o => o.position.y > 0.01);
    let o, q, was;
    if (oben) {
      o = oben;
      q = b.platz(
        o,
        ...[
          [-0.21, 0.2],
          [0.05, 0.29],
          [-0.02, 0.3],
        ][nr % 3],
      );
      was = t(`${gross(akk(o))} zurück auf den Tisch stellen`, `Put ${akk(o)} back on the table`);
    } else {
      const [a, c] = [
        [wu, zy],
        [zy, qu],
        [wu, qu],
      ][nr % 3];
      o = a;
      q = b.platz(o, c.position.x, c.position.z);
      was = stapeln(a, c);
      nr++;
    }
    T.plane(o, q, {wer: t('Vorschlag der KI', 'AI suggestion'), was});
  };
  const bild = sofort => {
    if (!b.w) return;
    const s = clamp(-host.getBoundingClientRect().top / (host.clientHeight || 1)),
      f = host.dataset.st === 'fahrt' || host.dataset.st === 'stopp';
    if (b.w < 900) {
      const o = host.getBoundingClientRect().top;
      b.feld(
        {tx: 0, ty: 0.2, az: -10, el: 14 + s * 12},
        [$('.sc-t', z).getBoundingClientRect().bottom - o + 14, $('.sc-u', z).getBoundingClientRect().top - o - 6],
        {b: 0.55, o: 0.36, u: 0.43},
        3.4,
        sofort,
      );
      return;
    }
    b.kamera(
      {
        tx: 0,
        ty: lerp(0.215, 0.12, s),
        W: lerp(f ? 2.2 : 2.3, 1.7, s),
        H: lerp(f ? 1.08 : 1.13, 0.9, s),
        az: lerp(f ? -4 : -11, 16, s),
        el: lerp(f ? 11.5 : 9.5, 46, s),
        sx: lerp(0.71, 0.62, s),
        sy: lerp(0.44, 0.5, s),
      },
      3.4,
      sofort,
    );
  };
  const b = new Buehne(host, {
    wand: true,
    kam: {tx: 0, ty: 0.215, W: 2.9, H: 1.4, az: -24, el: 13, sx: 0.71, sy: 0.44},
    start() {
      T = auftrag(b, zeig);
      T.ziehen(H, host);
      T.setze('ruhe');
      bild();
    },
    mass() {
      bild(true);
    },
    frame(_, dt) {
      let an = T.frame(dt);
      if (naechst > 0) {
        naechst -= dt;
        if (naechst <= 0) vorschlag();
        an = true;
      }
      fr.style.transform = `scaleX(${T.st === 'plan' ? clamp(T.frist / 15) : 0})`;
      return an;
    },
  });
  H.an(window, 'scroll', () => bild(), {passive: true});
  return () => {
    H.weg();
    b.weg();
  };
}
