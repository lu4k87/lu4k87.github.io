/* Absichern: sechs Stufen zwischen Befehl und Bewegung. Befehl selbst auslösen und stören, das Tempo wird am Modell gemessen */
import {$, $$, ico, horcher, knopf, halten as haltetaste} from './teile.js';
import {Buehne, vek, rad} from './buehne.js';
import {auftrag} from './start.js';
import {t} from './sprache.js';
/* Vorgabe je Ablauf: Zielpose anfahren oder Zylinder greifen und ablegen */
const plane = (b, T, f, nr) => {
  if (f === 'plan') {
    const A = [
        {th: -52 * rad, r: 0.33, z: 0.14},
        {th: -140 * rad, r: 0.3, z: 0.17},
      ][nr % 2],
      v = b.arm.lage;
    return T.fahrt(b.planZu(v, {...v, ...A, phi: A.th + 0.6}, 0.07));
  }
  const o = b.koerper[0],
    links = o.position.x < 0;
  return T.plane(o, b.platz(o, links ? 0.04 : -0.21, links ? 0.33 : 0.16));
};
/* Handfahrt: Richtung wechselt an der Reichweite */
const hand = b => {
  let r = 1;
  return {
    an(v = 0.11) {
      b.arm.v = [v * r, 0, 0, 0];
    },
    aus() {
      b.arm.v = [0, 0, 0, 0];
    },
    pruef() {
      if (b.arm.gebremst === 'reichweite' && b.arm.v[0]) {
        r = b.arm.tcp.x > 0 ? -1 : 1;
        b.arm.v[0] = Math.abs(b.arm.v[0]) * r;
      }
    },
  };
};

export default function absichern(z, {D}) {
  const H = horcher();
  let f = 'direkt',
    twin = true,
    st = -1,
    T,
    h,
    nr = 0,
    haelt = false,
    getrennt = 0,
    gst = '',
    brems = 0,
    abort = false,
    jetzt = 0,
    pl = null,
    v = 0,
    alt = vek(),
    uhren = [];
  const spur = [],
    marken = [];
  z.innerHTML = `<div class="wrap abschnitt fb"><div class="kopfzeile"><h2>${t('Was zwischen Befehl und Bewegung passiert', 'What happens between command and motion')}</h2><p class="lead">${t('Schick einen Befehl los, gib ihn frei oder stör ihn. Der Arm hält sich an die Zeitgrenzen des Projekts, das Tempo wird an diesem Modell gemessen.', 'Send a command, approve it or disturb it. The arm follows the time limits of the project; the speed is measured on this model.')}</p></div>
  <div class="fb-w" role="radiogroup" aria-label="${t('Ablauf', 'Sequence')}">${D.ABL.map(a => `<button type="button" role="radio" data-f="${a.i}"><b>${a.n}</b><span>${a.w}</span></button>`).join('')}</div>
  <ol class="fb-k">${D.STUFEN.map((s, i) => `<li data-k="${i}"><i></i><h3>${s}</h3><p class="klein"></p></li>`).join('')}</ol>
  <div class="fb-g"><div class="fb-l"><div class="fb-b"><div class="knoepfe fb-t"></div><div class="knoepfe fb-x"></div></div><div class="kurve"><canvas aria-hidden="true"></canvas></div><p class="sr" aria-live="polite"></p></div><div class="b3d fb-r"><div class="seg" role="radiogroup" aria-label="${t('Betriebsart', 'Operating mode')}"><button type="button" role="radio" data-t="1">Robot&nbsp;|&#8288;&nbsp;Digital&nbsp;Twin</button><button type="button" role="radio" data-t="0">Robot&nbsp;|&#8288;&nbsp;Hardware</button></div></div></div></div>`;
  const host = $('.b3d', z),
    li = $$('.fb-k>li', z),
    tast = $('.fb-t', z),
    stoer = $('.fb-x', z),
    sr = $('.sr', z),
    cv = $('canvas', z),
    x2 = cv.getContext('2d'),
    rail = $('.fb-k', z);
  const marke = (text, k = '') => {
    marken.push({t: jetzt, x: text, k});
    if (marken.length > 14) marken.shift();
    sr.textContent = text;
    b.dirty = true;
  };
  const stufe = n => {
    st = n;
    li.forEach((l, i) => {
      l.classList.toggle('war', i < n);
      l.classList.toggle('ist', i === n);
    });
    rail.style.setProperty('--p', n < 0 ? 0 : ((li[n].offsetLeft + 9) / rail.clientWidth).toFixed(4));
  };
  const spaeter = (fn, ms) => uhren.push(H.spaeter(fn, ms)),
    halt = () => {
      uhren.forEach(clearTimeout);
      uhren = [];
    };
  const seg = () => {
    $$('.fb-w button', z).forEach(x => x.setAttribute('aria-checked', x.dataset.f === f));
    $$('.seg button', z).forEach(x => x.setAttribute('aria-checked', (x.dataset.t === '1') === twin));
    const a = D.ABL.find(x => x.i === f);
    li.forEach((l, i) => {
      $('p', l).textContent = a.s[i];
    });
  };
  let hl = null;
  const knoepfe = () => {
    if (haelt || !T) return;
    hl?.();
    hl = null;
    const L = [],
      X = [],
      fahrt = T.st === 'fahrt';
    if (gst || T.st === 'stopp')
      L.push(knopf('', gst === 'abort' ? t('Ablegen und heimfahren', 'Set down and move home') : t('Quittieren', 'Reset'), quit));
    else if (f === 'direkt') {
      const x = knopf('exec', t('Taste halten: Arm fährt', 'Hold the button: arm moves'));
      hl = haltetaste(H, x, druecken, () => loslassen());
      L.push(x);
    } else if (T.st === 'plan')
      L.push(
        knopf('exec', 'Execute', () => T.execute()),
        knopf('leise', t('Verwerfen', 'Discard'), () => T.verwirf()),
      );
    else if (!fahrt)
      L.push(
        knopf(
          '',
          f === 'plan' ? t('Ziel setzen', 'Set target') : t('„Greife grünen Zylinder“', '“Pick the green cylinder”'),
          senden,
        ),
      );
    if (f === 'direkt')
      X.push(
        knopf('leise', t('Verbindung trennen', 'Cut the connection'), trennen),
        knopf('leise', t('Hindernis voraus', 'Obstacle ahead'), hindernis),
      );
    else if (fahrt)
      X.push(
        knopf(
          'leise',
          f === 'plan' ? 'STOP' : 'Abort',
          f === 'plan'
            ? halten
            : () => {
                abort = true;
                marke(t('Abort: nach diesem Schritt', 'Abort: after this step'));
              },
        ),
      );
    X.push(knopf('stopp', ico('stopp') + 'E-STOP', stopp));
    tast.replaceChildren(...L);
    stoer.replaceChildren(...X);
    if (gst || T.st === 'stopp') stoer.replaceChildren();
  };
  /* direkt */
  const druecken = () => {
    halt();
    haelt = true;
    getrennt = 0;
    brems = 0;
    stufe(0);
    marke(t('Taste gedrückt', 'Button pressed'));
    spaeter(() => stufe(1), 130);
    spaeter(() => stufe(2), 270);
    spaeter(() => {
      if (haelt) {
        stufe(3);
        h.an(twin ? 0.13 : (0.13 * 50) / 60);
      }
    }, 410);
  };
  const loslassen = () => {
    if (!haelt && !getrennt) return;
    haelt = false;
    h.aus();
    halt();
    marke(t('Losgelassen', 'Released'));
    stufe(4);
    spaeter(() => stufe(5), 700);
    spaeter(() => stufe(-1), 3200);
    getrennt = 0;
    brems = 0;
    H.spaeter(knoepfe, 0);
  };
  const auto = (ms, fn) => {
    if (haelt) return fn();
    druecken();
    spaeter(fn, ms);
  }; // Störung ohne gehaltene Taste: Arm fährt kurz selbst an
  const trennen = () =>
    auto(1500, () => {
      if (getrennt) return;
      getrennt = twin ? 1 : 0.4;
      marke(t('Verbindung weg', 'Connection lost'), 'warte');
    });
  const hindernis = () =>
    auto(1500, () => {
      if (brems) return;
      brems = 0.25;
      marke(t('Hindernis: 0,25 s Vorausschau', 'Obstacle: 0.25 s look-ahead'), 'warte');
    });
  /* geplant und KI */
  const senden = () => {
    if (T.st === 'fahrt' || T.st === 'stopp') return;
    halt();
    abort = false;
    stufe(0);
    marke(f === 'plan' ? t('Ziel gesetzt', 'Target set') : t('Aufgabe gesendet', 'Task sent'));
    tast.replaceChildren();
    spaeter(() => stufe(1), 600);
    spaeter(() => {
      plane(b, T, f, nr++);
    }, 1300);
  };
  const halten = () => {
    b.arm.frei();
    b.linie(null);
    marke('STOP');
    T.setze('ruhe');
    stufe(4);
    spaeter(() => stufe(5), 800);
    spaeter(() => stufe(-1), 3200);
  };
  const stopp = () => {
    if (gst || T.st === 'stopp') return;
    halt();
    marke('E-STOP', 'stopp');
    stufe(4);
    if (T.st === 'fahrt') T.stopp();
    else {
      haelt = false;
      getrennt = brems = 0;
      h.aus();
      if (T.st === 'plan') T.verwirf(true);
      b.arm.halt();
      gst = 'stopp';
    }
    pl = null;
    knoepfe();
  };
  const quit = () => {
    marke(gst === 'abort' ? t('Ablegen', 'Set down') : t('Quittiert', 'Reset done'));
    if (gst === 'stopp') {
      gst = '';
      b.arm.weiter();
      T.setze('ruhe');
      stufe(5);
      spaeter(() => stufe(-1), 2000);
    } else {
      gst = '';
      T.quittiere();
    }
    knoepfe();
  };
  const zeig = (s, p) => {
    host.dataset.st = s;
    if (s === 'plan') {
      stufe(2);
      pl = {b: p.bahn, t: null};
      marke(t('Wartet auf Execute', 'Waiting for Execute'), 'warte');
    }
    if (s === 'fahrt') {
      if (!p?.quittiert) {
        stufe(3);
        marke('Execute');
        pl = {b: p.bahn, t: jetzt};
      }
    }
    if (s === 'verworfen') {
      pl = null;
      marke(T.frist <= 0 ? t('15 s ohne Execute: verworfen', '15 s without Execute: discarded') : t('Verworfen', 'Discarded'));
      stufe(4);
      spaeter(() => stufe(-1), 2400);
    }
    if (s === 'fertig') {
      marke(
        p?.quittiert
          ? t('Home-Pose', 'Home pose')
          : f === 'plan'
            ? t('Ziel erreicht', 'Target reached')
            : t('Abgelegt', 'Set down'),
      );
      stufe(5);
      spaeter(() => stufe(-1), 3000);
    }
    knoepfe();
  };
  H.an($('.fb-w', z), 'click', e => {
    const x = e.target.closest('button');
    if (x) waehle(x.dataset.f);
  });
  H.an($('.seg', z), 'click', e => {
    const x = e.target.closest('button');
    if (x && !haelt) {
      twin = x.dataset.t === '1';
      seg();
      marke(twin ? 'Robot | Digital Twin' : t('Robot | Hardware: höchstens 50 %', 'Robot | Hardware: at most 50 %'));
    }
  });
  H.an(window, 'waehle', e => waehle(e.detail));
  const waehle = i => {
    if (!D.ABL.some(a => a.i === i) || T.st === 'fahrt' || T.st === 'stopp' || gst || haelt) return;
    f = i;
    halt();
    T.verwirf(true);
    T.setze('ruhe');
    stufe(-1);
    seg();
    knoepfe();
  };
  /* Kurve: gemessen schwarz, geplant hellblau, Ereignisse als Marken */
  let F = {};
  const farb = () => {
    const c = getComputedStyle(document.documentElement),
      g = n => c.getPropertyValue(n).trim();
    F = {fg: g('--fg'), pl: g('--plan'), li: g('--linie'), wa: g('--warte'), st: g('--stopp'), bg: g('--bg')};
  };
  farb();
  const mo = new MutationObserver(farb);
  mo.observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme']});
  H.auch(() => mo.disconnect());
  let cw = 0,
    ch = 0;
  const groesse = () => {
      const d = Math.min(2, devicePixelRatio || 1);
      if (cw !== cv.clientWidth) for (const m of marken) delete m.r;
      cw = cv.clientWidth;
      ch = cv.clientHeight;
      cv.width = cw * d;
      cv.height = ch * d;
      x2.setTransform(d, 0, 0, d, 0, 0);
      b.dirty = true;
    },
    ro = new ResizeObserver(groesse);
  ro.observe(cv);
  H.an(window, 'dichte', groesse);
  H.auch(() => ro.disconnect());
  const male = () => {
    if (!cw) return;
    const x = x2,
      VOR = cw < 520 ? 4.4 : 8.5,
      NACH = f === 'direkt' ? 2.1 : 6.5,
      px = cw / (VOR + NACH),
      X = s => (s - jetzt + VOR) * px,
      y0 = ch - 26,
      top = 92,
      MAX = 420,
      Y = w => y0 - Math.min(1, w / MAX) * (y0 - top);
    x.clearRect(0, 0, cw, ch);
    x.font = '600 15px "Plus Jakarta Sans"';
    x.textBaseline = 'alphabetic';
    x.strokeStyle = F.li;
    x.lineWidth = 1;
    for (const w of [0, 200, 400]) {
      x.beginPath();
      x.moveTo(0, Y(w) + 0.5);
      x.lineTo(cw, Y(w) + 0.5);
      x.stroke();
      x.fillStyle = F.fg;
      x.textAlign = 'right';
      x.fillText(w ? `${w}\u00a0mm/s` : '0', cw, Y(w) - 6);
    }
    x.textAlign = 'left';
    if (pl) {
      const t0 = pl.t ?? jetzt,
        B = pl.b,
        P = [],
        q = [];
      let a = null;
      x.beginPath();
      for (let i = 0; i <= 150; i++) {
        const s = (B.T * i) / 150;
        B.lies(s, P);
        const n = [Math.cos(P[0]) * P[1], P[2], Math.sin(P[0]) * P[1]];
        if (a) {
          const w = (Math.hypot(n[0] - a[0], n[1] - a[1], n[2] - a[2]) / (B.T / 150)) * 1120,
            xx = X(t0 + s / 1.12 + 0.1);
          q.length ? x.lineTo(xx, Y(w)) : x.moveTo(xx, Y(w));
          q.push(xx);
        }
        a = n;
      }
      x.strokeStyle = F.pl;
      x.lineWidth = 2.5;
      x.setLineDash([7, 6]);
      x.stroke();
      x.setLineDash([]);
      {
        const g0 = X(t0) + 12;
        if (g0 > 0) {
          x.fillStyle = F.pl;
          x.fillText(t('geplant', 'planned'), g0, y0 + 19);
        }
      }
    }
    if (spur.length > 1) {
      x.beginPath();
      let n = 0;
      for (const [s, w] of spur) {
        const a = X(s);
        if (a < -4) continue;
        n++ ? x.lineTo(a, Y(w)) : x.moveTo(a, Y(w));
      }
      x.strokeStyle = F.fg;
      x.lineWidth = 3;
      x.lineJoin = 'round';
      x.stroke();
    }
    /* Marken: erst die Linien, dann die Namen; spätere Namen stehen tiefer und bleiben am rechten Rand stehen, bis Platz ist */
    const da = marken
      .map(m => ({m, a: X(m.t), w: x.measureText(m.x).width, f: m.k === 'stopp' ? F.st : m.k === 'warte' ? F.wa : F.fg}))
      .filter(q => q.a > 0);
    for (const q of da) q.l = Math.min(q.a + 7, cw - q.w - 2);
    for (const q of da)
      if (q.m.r === undefined) {
        let r = 0;
        for (const p of da) if (p.m.r >= r && p.l + p.w > q.a - 6) r = p.m.r + 1;
        while (r < 3 && da.some(p => p !== q && p.m.r === r && p.l + p.w > q.l - 10)) r++;
        q.m.r = Math.min(3, r);
      }
    x.lineWidth = 1.5;
    for (const q of da) {
      x.strokeStyle = q.f;
      x.globalAlpha = 0.55 * Math.min(1, q.a / 30);
      x.beginPath();
      x.moveTo(q.a, 19 + q.m.r * 21);
      x.lineTo(q.a, y0);
      x.stroke();
    }
    x.lineJoin = 'round';
    for (const q of da) {
      const y = 15 + q.m.r * 21;
      x.globalAlpha = Math.min(1, q.a / 30);
      x.strokeStyle = F.bg;
      x.lineWidth = 7;
      x.strokeText(q.m.x, q.l, y);
      x.fillStyle = q.f;
      x.fillText(q.m.x, q.l, y);
    }
    x.globalAlpha = 1;
    x.fillStyle = F.fg;
    x.beginPath();
    x.arc(X(jetzt), Y(v), 6, 0, 7);
    x.fill();
    if (T?.st === 'plan') {
      x.fillStyle = F.wa;
      x.textAlign = 'right';
      const s = Math.max(0, Math.ceil(T.frist));
      x.fillText(t(`noch ${s} s`, `${s} s left`), X(jetzt) + 4, y0 + 19);
      x.textAlign = 'left';
    }
  };
  const b = new Buehne(host, {
    kam: {tx: 0, ty: 0.19, W: 1.3, H: 0.98, az: -14, el: 15, sx: 0.5, sy: 0.56},
    start() {
      T = auftrag(b, zeig);
      h = hand(b);
      alt.copy(b.arm.tcp);
      seg();
      stufe(-1);
      T.setze('ruhe');
    },
    mass(b) {
      b.kamera({W: 1.22, H: 0.99}, 4, true);
    },
    frame(_, dt) {
      T.frame(dt);
      h.pruef();
      jetzt += dt;
      const w = (alt.distanceTo(b.arm.tcp) / Math.max(dt, 0.004)) * 1000;
      alt.copy(b.arm.tcp);
      v += (w - v) * (1 - Math.exp(-dt * 26));
      if (v < 0.5) v = 0;
      spur.push([jetzt, v]);
      while (spur.length && spur[0][0] < jetzt - 10) spur.shift();
      if (getrennt > 0) {
        getrennt -= dt;
        if (getrennt <= 0) {
          getrennt = 1e-6;
          haelt = false;
          h.aus();
          marke(
            twin
              ? t('Watchdog stoppt nach 1,0 s', 'Watchdog stops after 1.0 s')
              : t('Watchdog stoppt nach 0,4 s', 'Watchdog stops after 0.4 s'),
            'stopp',
          );
          stufe(4);
          getrennt = 0;
          spaeter(() => stufe(5), 900);
          spaeter(() => stufe(-1), 3600);
          H.spaeter(knoepfe, 0);
        }
      }
      if (brems > 0) {
        brems -= dt;
        b.arm.v = b.arm.v.map(q => q * Math.exp(-dt * 16));
        if (brems <= 0) {
          brems = 0;
          haelt = false;
          h.aus();
          marke(t('Steht vor dem Hindernis', 'Stopped before the obstacle'));
          stufe(4);
          spaeter(() => stufe(5), 900);
          spaeter(() => stufe(-1), 3600);
          H.spaeter(knoepfe, 0);
        }
      }
      if (abort && T.st === 'fahrt' && b.last && b.arm.bt > T.plan?.bahn.tN + 0.75) {
        abort = false;
        b.arm.halt();
        gst = 'abort';
        T.stopp();
        gst = 'abort';
        marke(t('Abort: Schritt beendet, Arm steht', 'Abort: step finished, arm stopped'));
        stufe(4);
        pl = null;
        knoepfe();
      }
      male();
      return v > 0 || (marken.length && marken.at(-1).t > jetzt - 12) || T.st === 'plan';
    },
  });
  host._api = {
    get T() {
      return T;
    },
    b,
    marken,
    get v() {
      return v;
    },
    get st() {
      return st;
    },
  };
  return () => {
    H.weg();
    b.weg();
  };
}
