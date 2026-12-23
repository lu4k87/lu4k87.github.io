/* Zehn Steuerwege: jeden Weg am selben Arm selbst ausprobieren (Pult je Weg: PULT) */
import {$, $$, el, ico, horcher, knopf, halten} from './teile.js';
import {Buehne, HEIM, vek, ruhig, clamp, lerp, rad, THREE} from './buehne.js';
import {auftrag, akk, gross} from './start.js';
import {t, zitat} from './sprache.js';
const VT = 0.115; // Verfahrtempo in m/s bei 60 %
export default function steuern(z, {D}) {
  const H = horcher();
  z.innerHTML = `<div class="b3d voll wc"><div class="wrap wc-g"><div class="wc-l"><h2>${t('Zehn Wege, ein Roboter', 'Ten ways, one robot')}</h2><div class="wc-w" role="radiogroup" aria-label="${t('Steuerweg', 'Control mode')}">${D.WEGE.map(w => `<button type="button" role="radio" data-w="${w.i}">${ico(w.i)}<span>${w.n}</span></button>`).join('')}</div></div>
  <div class="wc-r"><div class="wc-o"><div class="wc-n"><h3></h3><p></p></div><button type="button" class="knopf stopp wc-e">${ico('stopp')}E-STOP</button></div><div class="wc-m" aria-live="polite"></div><div class="wc-p"></div></div></div></div>`;
  const host = $('.b3d', z),
    n = $('.wc-n h3', z),
    nx = $('.wc-n p', z),
    pult = $('.wc-p', z),
    mel = $('.wc-m', z),
    est = $('.wc-e', z);
  let T,
    weg = null,
    P = null,
    b,
    mt = 0,
    demo = 0,
    benutzt = false,
    gst = false;
  const sag = (text, k = '', s = 2.6) => {
    mel.textContent = text;
    mel.dataset.k = k;
    mt = s;
  };
  const api = {
    H: null,
    D,
    sag,
    get b() {
      return b;
    },
    get T() {
      return T;
    },
    fahr: v => {
      if (!gst) {
        b.arm.v = v;
        b.laZ = v.some(Boolean) ? 0.9 : b.laZ;
      }
    },
    tempo: 1,
    greif: () => {
      if (gst || T.st === 'fahrt') return;
      const r = b.greifen();
      sag(
        r === 'hält'
          ? t(`${gross(akk(b.last))} gegriffen`, `Gripped ${akk(b.last)}`)
          : r === 'auf'
            ? t('Greifer offen', 'Gripper open')
            : t('Greifer geschlossen', 'Gripper closed'),
      );
    },
    heim: () => api.zu(HEIM, t('Home-Pose', 'Home pose')),
    scan: () =>
      api.zu(
        {th: -12 * rad, r: 0.3, z: 0.4, phi: -12 * rad + 0.6, g: b.arm.P[4]},
        t('Scan-Pose X 300, Z 400 mm', 'Scan pose X 300, Z 400 mm'),
      ),
    zu: async (p, was) => {
      if (gst || b.arm.b) return;
      b.arm.v = [0, 0, 0, 0];
      b.arm.ziel = null;
      sag(was, '', 9);
      T.setze('fahrt', {was});
      const L = b.arm.lage;
      if (await b.arm.fahr(b.planZu(L, {...p, g: L.g}, 0.03))) {
        if (T.st === 'fahrt') T.setze('ruhe');
        sag(t(`${was} erreicht`, `${was} reached`));
      }
    },
    los: () => {
      benutzt = true;
      demo = 0;
    },
  };
  const zeig = (st, p) => {
    host.dataset.st = st;
    P?.st?.(st, p);
    if (st === 'fertig') {
      sag(t('Fertig', 'Done'));
      H.spaeter(() => T.st === 'fertig' && T.setze('ruhe'), 900);
    }
    if (st === 'verworfen') {
      sag(t('Plan verworfen', 'Plan discarded'));
      T.setze('ruhe');
    }
  };
  const stopp = () => {
    if (gst || !T) return;
    gst = true;
    api.los();
    if (T.st === 'fahrt') T.stopp();
    else {
      if (T.st === 'plan') T.verwirf(true);
      b.arm.halt();
    }
    b.arm.v = [0, 0, 0, 0];
    b.arm.ziel = null;
    host.classList.add('steht');
    mel.innerHTML = `<span>${t('E-STOP: Der Arm steht', 'E-STOP: the arm has stopped')}</span><button type="button" class="knopf">${t('Quittieren', 'Reset')}</button>`;
    mel.dataset.k = 'stopp';
    mt = 0;
    $('button', mel).onclick = quit;
    $('button', mel).focus({preventScroll: true});
  };
  const quit = () => {
    gst = false;
    host.classList.remove('steht');
    mel.textContent = '';
    mel.dataset.k = '';
    if (T.st === 'stopp') T.quittiere();
    else {
      b.arm.weiter();
      T.setze('ruhe');
    }
    P?.st?.('ruhe');
  };
  api.stopp = stopp;
  host._api = api;
  H.an(est, 'click', stopp);
  const rahmen = sofort => {
    if (!b?.w) return;
    const o = host.getBoundingClientRect(),
      p = pult.getBoundingClientRect(),
      l = $('.wc-r', z).getBoundingClientRect(),
      bl = weg?.i === 'blick',
      kl = b.w < 900;
    let u = (p.top || o.bottom) - o.top - 6,
      h = $('.wc-o', z).getBoundingClientRect().bottom - o.top + (kl ? 0 : -34);
    if (bl && kl) {
      $('.blickf', z)?.style.setProperty('top', h + 8 + 'px');
      h += 124;
    } else if (bl) {
      const f = $('.blickf', z);
      if (f) f.style.bottom = o.bottom - p.top + 18 + 'px';
      h += 96;
      u -= 88;
    }
    if (kl) {
      b.feld({ty: 0.2}, [h, u], {b: 0.56, o: 0.42, u: 0.43}, 3.6, sofort);
      return;
    }
    const f = Math.max(180, u - h),
      H = (0.86 * b.h) / f,
      W = ((kl ? 1.12 : 1.22) * b.w) / l.width;
    b.kamera(
      {W, H, ty: 0.2, sx: clamp((l.left - o.left + l.width * 0.5) / b.w, 0.3, 0.7), sy: clamp((h + f * 0.49) / b.h, 0.2, 0.8)},
      3.6,
      sofort,
    );
  };
  const pro = new ResizeObserver(() => rahmen());
  pro.observe(pult);
  H.auch(() => pro.disconnect());
  const waehle = (i, erst) => {
    const w = D.WEGE.find(x => x.i === i);
    if (!w || w === weg) return;
    weg = w;
    if (!erst) api.los();
    P?.weg?.();
    P?.H.weg();
    if (T) {
      if (T.st === 'plan' || T.st === 'ziehen') T.verwirf(true);
      if (T.st !== 'fahrt') T.setze('ruhe');
      b.arm.v = [0, 0, 0, 0];
      b.arm.ziel = null;
      b.laZ = 0;
      b.gaZ = 0;
    }
    n.textContent = w.n;
    nx.textContent = w.s;
    $$('.wc-w button', z).forEach(k => {
      const a = k.dataset.w === i;
      k.setAttribute('aria-checked', a);
      k.tabIndex = a ? 0 : -1;
    });
    host.dataset.w = i;
    if (!gst) {
      mel.textContent = '';
      mel.dataset.k = '';
      mt = 0;
    }
    pult.replaceChildren();
    pult.className = 'wc-p p-' + i;
    $('.wc-x', host)?.remove();
    const h = horcher();
    P = {H: h, ...(PULT[i](pult, {...Object.getOwnPropertyDescriptors(api), H: h}, api, w, host, h) || {})};
    rahmen(erst);
  };
  H.an($('.wc-w', z), 'click', e => {
    const k = e.target.closest('button');
    if (k) waehle(k.dataset.w);
  });
  H.an($('.wc-w', z), 'keydown', e => {
    const d = {ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1}[e.key];
    if (!d) return;
    e.preventDefault();
    const i = D.WEGE.indexOf(weg),
      k = (i + d + 10) % 10;
    waehle(D.WEGE[k].i);
    $$('.wc-w button', z)[k].focus();
  });
  H.an(window, 'waehle', e => waehle(e.detail));
  H.an(host, 'pointerdown', () => api.los());
  H.an(document, 'visibilitychange', () => {
    if (document.hidden && b.arm) b.arm.v = [0, 0, 0, 0];
  });
  b = new Buehne(host, {
    lot: true,
    wand: true,
    kam: {tx: 0, ty: 0.2, W: 1.9, H: 1, az: -12, el: 14, sx: 0.64, sy: 0.48},
    start() {
      T = auftrag(b, zeig);
      T.setze('ruhe');
      waehle(D.WEGE.some(w => w.i === location.hash.slice(8)) ? location.hash.slice(8) : 'pad', true);
      demo = ruhig.matches ? 0 : 1;
    },
    mass() {
      rahmen(true);
    },
    frame(_, dt) {
      let an = T.frame(dt);
      const A = b.arm;
      if (mt > 0) {
        mt -= dt;
        if (mt <= 0 && !gst) {
          mel.textContent = '';
          mel.dataset.k = '';
        }
      }
      if (demo && !benutzt && weg.i === 'pad' && P.demo) {
        demo += dt;
        const s = demo - 1.6;
        if (s > 0 && s < 8.4) {
          const k = Math.min(1, s * 1.4, (8.4 - s) * 1.4);
          P.demo(Math.sin(s * 0.75) * 0.8 * k, -Math.cos(s * 0.75 + 0.4) * 0.55 * k);
          an = true;
        } else if (s >= 8.4) {
          P.demo(0, 0);
          demo = 0;
        }
      }
      if (!gst && A.gebremst && (A.v.some(Boolean) || A.ziel) && mt < 1)
        sag(
          A.gebremst === 'boden'
            ? t('Hindernis voraus: Der Arm bremst', 'Obstacle ahead: the arm slows down')
            : t('440 mm Reichweite: Hier ist Schluss', '440 mm reach: this is the limit'),
          'warte',
          1.2,
        );
      A.gebremst = '';
      if (!A.b && T.st !== 'plan')
        for (const o of b.koerper)
          if (o !== b.last && !o.userData.zieh) {
            const nah = !b.last && b.laZ > 0.3 && Math.hypot(o.position.x - A.tcp.x, o.position.z - A.tcp.z) < 0.024,
              u = o.userData.gb;
            if (nah) {
              u.group.position.copy(o.position);
              u.group.rotation.y = o.rotation.y;
              u.u.uA.value = lerp(u.u.uA.value, 0.85, 1 - Math.exp(-dt * 12));
              u.group.visible = true;
              an = true;
            }
          }
      if (P?.frame?.(dt)) an = true;
      return an;
    },
  });
  return () => {
    H.weg();
    P?.weg?.();
    P?.H.weg();
    b.weg();
  };
}

const hin = (w, x = '') => `<div class="p-h"><p>${w.tu}</p><p>${w.sch}</p>${x}</div>`;
const jog = [
  ['X+', 1, 0, 0],
  ['X-', -1, 0, 0],
  ['Y+', 0, 0, -1],
  ['Y-', 0, 0, 1],
  ['Z+', 0, 1, 0],
  ['Z-', 0, -1, 0],
];
const jogfeld = () =>
  `<div class="p-j">${jog.map(j => `<button type="button" class="taste" data-j="${j[0]}" aria-label="${j[0].replace('+', ' plus').replace('-', ' minus')}">${j[0].replace('-', '−')}</button>`).join('')}</div>`;
const jogan = (p, a, h, f = 1, schritt) =>
  $$('[data-j]', p).forEach(k => {
    const j = jog.find(x => x[0] === k.dataset.j);
    halten(
      h,
      k,
      () => {
        const s = schritt?.() || 0;
        a.b.laZ = 0.9;
        if (s) {
          a.b.arm.schieb((j[1] * s) / 1000, (j[2] * s) / 1000, (j[3] * s) / 1000);
          a.b.arm.neu = true;
          a.sag(`${j[0].replace('-', '−')}: ${s} mm`);
        } else a.fahr([j[1] * VT * f, j[2] * VT * f, j[3] * VT * f, 0]);
      },
      () => a.fahr([0, 0, 0, 0]),
    );
  });
const planknoepfe = (p, a, st) => {
  $('.p-x', p)?.replaceChildren(
    ...(st === 'plan'
      ? [knopf('exec', 'Execute', () => a.T.execute()), knopf('leise', t('Verwerfen', 'Discard'), () => a.T.verwirf())]
      : []),
  );
};
const PULT = {
  pad(p, _, a, w, host, h) {
    p.innerHTML = `${hin(w, `<p class="p-g" hidden>${t('Gamepad erkannt: Es steuert hier mit.', 'Gamepad detected: it controls this arm too.')}</p>`)}<div class="p-s"><div class="stick" data-s="l" tabindex="0" role="application" aria-label="${t('Linker Stick: Pfeiltasten fahren vor, zurück und zur Seite', 'Left stick: arrow keys move forward, back and sideways')}"><i></i></div><div class="stick" data-s="r" tabindex="0" role="application" aria-label="${t('Rechter Stick: Pfeiltasten heben, senken und drehen', 'Right stick: arrow keys raise, lower and rotate')}"><i></i></div><div class="p-t"><button type="button" class="taste" data-g>A&nbsp;${t('Greifer', 'Gripper')}</button><button type="button" class="taste" data-y>Y&nbsp;Home</button></div></div>`;
    const S = {l: [0, 0], r: [0, 0]};
    let alt = [];
    const los = () => a.fahr([S.l[0] * VT * 1.15, -S.r[1] * VT, S.l[1] * VT * 1.15, -S.r[0] * 1.2]);
    const stell = (k, x, y, still) => {
      const m = Math.hypot(x, y);
      if (m > 1) {
        x /= m;
        y /= m;
      }
      S[k] = [x, y];
      const i = $(`[data-s=${k}] i`, p);
      i.style.transform = `translate(${x * 34}px,${y * 34}px)`;
      if (!still) los();
    };
    $$('.stick', p).forEach(s => {
      const k = s.dataset.s;
      let d = false;
      const mv = e => {
        const r = s.getBoundingClientRect();
        stell(k, (e.clientX - r.left - r.width / 2) / 44, (e.clientY - r.top - r.height / 2) / 44);
      };
      h.an(s, 'pointerdown', e => {
        e.preventDefault();
        d = true;
        s.setPointerCapture(e.pointerId);
        s.classList.add('an');
        a.los();
        mv(e);
      });
      h.an(s, 'pointermove', e => d && mv(e));
      const ab = () => {
        d = false;
        s.classList.remove('an');
        stell(k, 0, 0);
      };
      h.an(s, 'pointerup', ab);
      h.an(s, 'pointercancel', ab);
      const T = new Set(),
        tk = () =>
          stell(
            k,
            (T.has('ArrowRight') ? 1 : 0) - (T.has('ArrowLeft') ? 1 : 0),
            (T.has('ArrowDown') ? 1 : 0) - (T.has('ArrowUp') ? 1 : 0),
          );
      h.an(s, 'keydown', e => {
        if (/^Arrow/.test(e.key)) {
          e.preventDefault();
          a.los();
          T.add(e.key);
          tk();
        }
      });
      h.an(s, 'keyup', e => {
        T.delete(e.key);
        tk();
      });
      h.an(s, 'blur', () => {
        T.clear();
        tk();
      });
    });
    h.an($('[data-g]', p), 'click', a.greif);
    h.an($('[data-y]', p), 'click', a.heim);
    let echt = false;
    return {
      demo: (x, y) => stell('l', x, y),
      frame() {
        const g = navigator.getGamepads?.()[0];
        if (!g) return false;
        const d = v => (Math.abs(v) < 0.12 ? 0 : v),
          q = [d(g.axes[0]), d(g.axes[1]), d(g.axes[2]), d(g.axes[3])],
          hub = (g.buttons[7]?.value || 0) - (g.buttons[6]?.value || 0),
          on = q.some(Boolean) || Math.abs(hub) > 0.05;
        $('.p-g', p).hidden = false;
        if (on || echt) {
          if (on) a.los();
          echt = on;
          stell('l', q[0], q[1], true);
          stell('r', (g.buttons[5]?.pressed ? 1 : 0) - (g.buttons[4]?.pressed ? 1 : 0) || q[2], hub ? -hub : q[3], true);
          los();
        }
        const n = [0, 3, 1].map(i => g.buttons[i]?.pressed);
        if (n[0] && !alt[0]) a.greif();
        if (n[1] && !alt[1]) a.heim();
        alt = n;
        if (a.b.arm.gebremst === 'boden')
          g.vibrationActuator
            ?.playEffect?.('dual-rumble', {duration: 120, strongMagnitude: 0.5, weakMagnitude: 0.5})
            .catch(() => {});
        return on;
      },
    };
  },
  vr(p, _, a, w, host, h) {
    p.innerHTML = `${hin(w)}<div class="p-s"><p class="p-f">${t('Maustaste ist der Grip: Halte sie auf dem Roboter und zieh. Mit Umschalt geht es in die Tiefe.', 'The mouse button is the grip: hold it on the robot and drag. Hold Shift to move in depth.')}</p><div class="p-t"><button type="button" class="taste" data-g>Trigger&nbsp;${t('Greifer', 'Gripper')}</button></div></div>`;
    h.an($('[data-g]', p), 'click', a.greif);
    let d = null;
    const r = el('<div class="wc-x griff" hidden data-audit-ignore><i></i><span>Grip</span></div>');
    host.append(r);
    const V = e => {
      const b = a.b,
        s = b.strahl(e),
        tcp = b.arm.tcp,
        tief = e.shiftKey,
        q = new THREE.Vector3();
      const n = tief ? vek(0, 1, 0) : vek(b.cam.position.x - tcp.x, 0, b.cam.position.z - tcp.z).normalize();
      return s.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(n, d ? d.p : tcp), q);
    };
    const ab = () => {
      if (!d) return;
      d = null;
      r.hidden = true;
      a.b.arm.ziel = null;
      a.b.arm.zv.fill(0);
      a.b.laZ = 0;
      a.sag(t('Grip los: Der Arm steht', 'Grip released: the arm stops'));
    };
    h.an(host, 'pointerdown', e => {
      if (e.button || e.target.closest('button,a,.wc-p,.wc-l') || a.b.arm.gehalten || a.b.arm.b) return;
      e.preventDefault();
      host.setPointerCapture(e.pointerId);
      const A = a.b.arm;
      d = {p: A.tcp.clone()};
      const q = V(e);
      if (!q) return;
      d.o = A.tcp.clone().sub(q);
      r.hidden = false;
      a.b.laZ = 0.9;
      bew(e);
    });
    const bew = e => {
      const B = host.getBoundingClientRect();
      r.style.transform = `translate(${e.clientX - B.left}px,${e.clientY - B.top}px)`;
      if (!d) return;
      const q = V(e);
      if (!q) return;
      q.add(d.o);
      const A = a.b.arm,
        bo = Math.max(0.02, A.boden()),
        y = Math.max(bo, q.y);
      if (q.y < bo - 0.01) A.gebremst = 'boden';
      const o = a.b.ort(q.x, q.z, clamp(y, 0.02, 0.42), A.P[3], 0);
      if (o.r > 0.385 || o.r < 0.175) A.gebremst = 'reichweite';
      A.ziel = {p: [clamp(o.th, -176 * rad, -4 * rad), clamp(o.r, 0.175, 0.385), o.z, A.P[3]], w: 15};
    };
    h.an(host, 'pointermove', e => d && bew(e));
    h.an(host, 'pointerup', ab);
    h.an(host, 'pointercancel', ab);
    return {
      weg() {
        r.remove();
        ab();
      },
    };
  },
  blick(p, _, a, w, host, h) {
    p.innerHTML = `${hin(w)}<div class="p-s"><p class="p-f">${matchMedia('(hover:none)').matches ? t('Dein Finger ist hier der Blick: Liegt er rund 1 s auf einem Feld, fährt der Arm, bis du loslässt.', 'Your finger is the gaze here: rest it on a field for about 1 s and the arm moves until you let go.') : t('Dein Mauszeiger ist hier der Blick: Ruht er rund 1 s auf einem Feld, fährt der Arm, bis du wegschaust.', 'Your mouse pointer is the gaze here: rest it on a field for about 1 s and the arm moves until you look away.')}</p></div>`;
    const F = [
      ['', 'Home', 'heim'],
      ['', t('Drehen links', 'Rotate left'), [0, 0, 0, 1]],
      ['', t('Vor', 'Forward'), [0, 0, -1, 0]],
      ['', t('Drehen rechts', 'Rotate right'), [0, 0, 0, -1]],
      ['', t('Greifer', 'Gripper'), 'greif'],
      ['li', t('Links', 'Left'), [-1, 0, 0, 0]],
      ['re', t('Rechts', 'Right'), [1, 0, 0, 0]],
      ['h', t('Hoch', 'Up'), [0, 1, 0, 0]],
      ['z', t('Zurück', 'Back'), [0, 0, 1, 0]],
      ['r', t('Runter', 'Down'), [0, -1, 0, 0]],
    ];
    const x = el(
      `<div class="wc-x blickf" data-audit-ignore>${F.map((f, i) => `<button type="button" class="${f[0]}" data-i="${i}">${f[1]}</button>`).join('')}<i class="fix" hidden></i></div>`,
    );
    host.append(x);
    const r = $('.fix', x);
    let ziel = null,
      dauer = 0,
      an = false;
    const ab = () => {
      if (an) a.fahr([0, 0, 0, 0]);
      ziel = null;
      dauer = 0;
      an = false;
      $$('.an', x).forEach(k => k.classList.remove('an'));
      r.style.setProperty('--f', 0);
    };
    const los = k => {
      const f = F[+k.dataset.i][2];
      an = true;
      k.classList.add('an');
      a.los();
      if (typeof f === 'string') a[f]();
      else a.fahr([f[0] * VT * 0.8, f[1] * VT * 0.6, f[2] * VT * 0.8, f[3] * 0.8]);
    };
    h.an(host, 'pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      const B = x.getBoundingClientRect();
      r.hidden = false;
      r.style.transform = `translate(${e.clientX - B.left}px,${e.clientY - B.top}px)`;
      const k = e.target.closest('.blickf button');
      if (k !== ziel) {
        ab();
        ziel = k;
      }
    });
    h.an(host, 'pointerleave', () => {
      ab();
      r.hidden = true;
    });
    $$('button', x).forEach(k => {
      h.an(k, 'pointerdown', e => {
        if (e.pointerType !== 'mouse') {
          ziel = k;
        }
      });
      h.an(k, 'pointerup', e => e.pointerType !== 'mouse' && ab());
      h.an(k, 'keydown', e => {
        if (e.key === 'Enter' && !an) {
          ziel = k;
          los(k);
        }
      });
      h.an(k, 'keyup', ab);
      h.an(k, 'blur', ab);
    });
    return {
      frame(dt) {
        if (!ziel || an) return false;
        dauer += dt;
        r.style.setProperty('--f', clamp(dauer));
        if (dauer >= 1) los(ziel);
        return true;
      },
      weg() {
        x.remove();
      },
    };
  },
  sprache(p, _, a, w, host, h) {
    const B = [
      [t('Fahre zur Startposition', 'Move to start position'), 'heim', 1],
      [t('Szene scannen', 'Scan scene'), 'scan', 1],
      [t('Greifer schließen', 'Close gripper'), 'greif', 0],
      [t('Schneller', 'Faster'), 'schnell', 0],
      [t('Not-Aus', 'E-STOP'), 'stopp', 0],
    ];
    const bereit = t('Wähl einen Befehl, als hättest du ihn gesagt.', 'Pick a command as if you had said it.');
    let zahl = 60;
    p.innerHTML = `${hin(w)}<div class="p-s sp"><div class="p-c" role="group" aria-label="${t('Befehle zum Ausprobieren', 'Commands to try')}">${B.map((b, i) => `<button type="button" class="taste" data-i="${i}">${zitat(b[0])}</button>`).join('')}</div><div class="p-q"><svg class="welle" viewBox="0 0 160 40" aria-hidden="true"><path/></svg><p class="p-e">${bereit}</p><div class="p-x knoepfe"></div></div></div>`;
    const e = $('.p-e', p),
      k = $('.p-x', p),
      wp = $('.welle path', p);
    let hoert = 0,
      offen = null;
    const aus = i => {
      offen = null;
      k.replaceChildren();
      a[B[i][1]]?.();
      if (B[i][1] === 'schnell') {
        zahl = Math.min(120, zahl + 20);
        e.textContent = t(`Tempo ${zahl} %`, `Speed ${zahl} %`);
      }
    };
    h.an($('.p-c', p), 'click', x => {
      const q = x.target.closest('[data-i]');
      if (!q) return;
      const i = +q.dataset.i;
      k.replaceChildren();
      hoert = 0.9;
      e.textContent = t('Hört zu …', 'Listening …');
      offen = i;
      h.spaeter(() => {
        if (offen !== i) return;
        e.textContent = `${t('Erkannt', 'Recognised')}: ${zitat(B[i][0])}`;
        if (B[i][2]) {
          k.replaceChildren(
            knopf('exec', t('Bestätigen', 'Confirm'), () => {
              e.textContent = B[i][0];
              aus(i);
            }),
          );
        } else aus(i);
      }, 950);
    });
    return {
      frame(dt) {
        if (hoert <= 0) return false;
        hoert -= dt;
        const g = clamp(hoert * 4) * clamp((0.9 - hoert) * 6),
          s = performance.now() / 60;
        let d = '';
        for (let i = 0; i < 32; i++) {
          const y = 2 + 15 * g * Math.abs(Math.sin(i * 1.7 + s) * Math.sin(i * 0.35 + s * 0.4)) * Math.sin((Math.PI * i) / 31);
          d += `M${2.5 + i * 5} ${20 - y}V${20 + y}`;
        }
        wp.setAttribute('d', d);
        return true;
      },
      st(s) {
        if (s === 'ruhe' && !offen) e.textContent = bereit;
      },
    };
  },
  tasten(p, _, a, w, host, h) {
    p.innerHTML = `${hin(w)}<div class="p-s"><p class="p-f">${t('Der Arm fährt gerade. Halt ihn mit der Leertaste an.', 'The arm is moving. Stop it with the space bar.')}</p><button type="button" class="taste leer">${t('Leertaste', 'Space bar')}</button></div>`;
    let i = 0,
      an = true;
    const L = $('.leer', p),
      P4 = [
        {th: -150 * rad, r: 0.3, z: 0.2},
        {th: -60 * rad, r: 0.33, z: 0.16},
        {th: -96 * rad, r: 0.24, z: 0.3},
      ];
    const weiter = async () => {
      while (an) {
        if (a.b.arm.gehalten || a.T.st === 'stopp') return;
        const v = a.b.arm.lage,
          q = P4[i++ % 3],
          ok = await a.b.arm.fahr(a.b.planZu(v, {...v, ...q, phi: q.th + 0.6}, 0.05), 0.8);
        if (!ok) return;
      }
    };
    const kd = e => {
      if (
        e.code !== 'Space' ||
        /INPUT|TEXTAREA/.test(document.activeElement.tagName) ||
        document.activeElement.closest?.('.wc-m')
      )
        return;
      const r = host.getBoundingClientRect();
      if (r.top > innerHeight * 0.5 || r.bottom < innerHeight * 0.5) return;
      e.preventDefault();
      L.classList.add('an');
      h.spaeter(() => L.classList.remove('an'), 160);
      a.stopp();
    };
    h.an(document, 'keydown', kd);
    h.an(L, 'click', a.stopp);
    if (!ruhig.matches) h.spaeter(weiter, 500);
    return {
      st(s) {
        if (s === 'ruhe') h.spaeter(() => an && !a.b.arm.b && weiter(), 900);
      },
      weg() {
        an = false;
        if (a.b.arm.b && a.T.st !== 'fahrt') a.b.arm.frei();
      },
    };
  },
  touch(p, _, a, w, host, h) {
    p.innerHTML = `${hin(w)}<div class="p-s"><button type="button" class="knopf halt"><i></i><span>${t('Halten zum Entsperren', 'Hold to unlock')}</span></button><div class="p-r" inert>${jogfeld()}<div class="p-t"><button type="button" class="taste" data-g>${t('Greifer', 'Gripper')}</button><button type="button" class="taste" data-y>Home</button></div></div></div>`;
    const k = $('.halt', p),
      r = $('.p-r', p);
    let voll = 0,
      d = false,
      frei = false;
    halten(
      h,
      k,
      () => {
        d = true;
        a.los();
      },
      () => {
        d = false;
      },
    );
    jogan(p, a, h, 0.9);
    h.an($('[data-g]', p), 'click', a.greif);
    h.an($('[data-y]', p), 'click', a.heim);
    return {
      frame(dt) {
        const v = voll;
        voll = clamp(voll + (d && !frei ? dt / 0.9 : -dt * 3));
        if (frei) return false;
        k.firstChild.style.transform = `scaleX(${voll})`;
        if (voll >= 1) {
          frei = true;
          r.inert = false;
          k.disabled = true;
          k.lastChild.textContent = t('Entsperrt', 'Unlocked');
          a.sag(t('Freigegeben: Halten fährt, loslassen stoppt', 'Approved: hold to move, release to stop'));
        }
        return v !== voll;
      },
    };
  },
  ui(p, _, a, w, host, h) {
    p.innerHTML = `${hin(w)}<div class="p-s">${jogfeld()}<div class="p-sp"><div class="seg" role="radiogroup" aria-label="${t('Schrittweite', 'Step size')}">${[t('Halten', 'Hold'), '1 mm', '5 mm', '10 mm'].map((x, i) => `<button type="button" role="radio" aria-checked="${!i}" data-m="${[0, 1, 5, 10][i]}">${x}</button>`).join('')}</div><div class="p-t"><button type="button" class="taste" data-g>${t('Greifer', 'Gripper')}</button><button type="button" class="taste" data-y>Home</button><button type="button" class="taste" data-c>Scan</button></div></div></div>`;
    let m = 0;
    h.an($('.seg', p), 'click', e => {
      const k = e.target.closest('[data-m]');
      if (!k) return;
      m = +k.dataset.m;
      $$('.seg button', p).forEach(x => x.setAttribute('aria-checked', x === k));
    });
    jogan(p, a, h, 1, () => m);
    h.an($('[data-g]', p), 'click', a.greif);
    h.an($('[data-y]', p), 'click', a.heim);
    h.an($('[data-c]', p), 'click', a.scan);
  },
  gizmo(p, _, a, w, host, h) {
    p.innerHTML = `${hin(w)}<div class="p-s"><p class="p-f">${t('Zieh am Ring oder an einer Achse. Der Ghost zeigt das Ziel, der Arm wartet.', 'Drag the ring or an axis. The ghost shows the target, the arm waits.')}</p><div class="p-x knoepfe"></div></div>`;
    const x = el(
      `<div class="wc-x giz" data-audit-ignore><svg aria-hidden="true"><path/></svg><button type="button" data-a="f" aria-label="${t('Ziel frei ziehen', 'Drag the target freely')}"></button><button type="button" data-a="x">X</button><button type="button" data-a="y">Y</button><button type="button" data-a="z">Z</button></div>`,
    );
    host.append(x);
    const K = Object.fromEntries($$('button', x).map(k => [k.dataset.a, k])),
      linie = $('path', x),
      R = {x: vek(1, 0, 0), y: vek(0, 0, -1), z: vek(0, 1, 0)};
    let zi = null,
      d = null,
      sich = true;
    const b = a.b,
      G = () => zi || b.arm.tcp;
    const setz = q => {
      let o = b.ort(q.x, q.z, clamp(q.y, 0.035, 0.42), b.arm.P[3], b.arm.P[4]);
      o.th = clamp(o.th, -174 * rad, -6 * rad);
      o.r = clamp(o.r, 0.185, 0.38);
      zi = vek(Math.cos(o.th) * o.r, o.z, -Math.sin(o.th) * o.r);
      b.ghost.ziel = {p: [o.th, o.r, o.z, o.phi], w: 14};
      d && (d.pose = o);
    };
    const zieh = e => {
      const s = b.strahl(e),
        q = new THREE.Vector3();
      if (d.a === 'f') {
        const n = vek(b.cam.position.x - d.v.x, 0, b.cam.position.z - d.v.z).normalize();
        if (!s.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(n, d.v), q)) return;
      } else {
        const r = R[d.a],
          w0 = s.origin.clone().sub(d.v),
          B1 = s.direction.dot(r),
          D1 = s.direction.dot(w0),
          E1 = r.dot(w0),
          N = 1 - B1 * B1;
        if (N < 1e-4) return;
        q.copy(d.v).addScaledVector(r, (E1 - B1 * D1) / N);
      }
      if (!d.o) d.o = d.v.clone().sub(q);
      setz(q.add(d.o));
    };
    $$('button', x).forEach(k => {
      h.an(k, 'pointerdown', e => {
        if (b.arm.gehalten || a.T.st === 'fahrt') return;
        e.preventDefault();
        k.setPointerCapture(e.pointerId);
        if (a.T.st === 'plan') a.T.verwirf(true);
        a.T.setze('ziehen');
        d = {a: k.dataset.a, v: G().clone()};
        if (!zi) b.ghost.sprung(b.arm.lage);
        b.gaZ = 1;
        zieh(e);
      });
      h.an(k, 'pointermove', e => d && zieh(e));
      const ab = () => {
        if (!d) return;
        const q = d.pose;
        d = null;
        if (!q) return;
        const v = b.arm.lage;
        a.T.fahrt(b.planZu(v, {...q, g: v.g}, 0.02), {was: t('TCP zum Ziel', 'TCP to target')});
      };
      h.an(k, 'pointerup', ab);
      h.an(k, 'pointercancel', ab);
    });
    return {
      st(s) {
        planknoepfe(p, a, s);
        sich = s !== 'fahrt' && s !== 'stopp';
        x.classList.toggle('weg', !sich);
        if (s === 'fertig' || s === 'ruhe') {
          zi = null;
          b.dirty = true;
        }
      },
      frame() {
        const c = G(),
          q = b.px(c);
        K.f.style.transform = `translate(${q[0]}px,${q[1]}px)`;
        let l = '';
        for (const r of 'xyz') {
          const e = b.px(c.clone().addScaledVector(R[r], 0.115));
          K[r].style.transform = `translate(${e[0]}px,${e[1]}px)`;
          l += `M${q[0]} ${q[1]}L${e[0]} ${e[1]}`;
        }
        linie.setAttribute('d', l);
        return false;
      },
      weg() {
        x.remove();
      },
    };
  },
  chat(p, _, a, w, host, h) {
    const V = [
      t('Stapel den Würfel auf den Zylinder', 'Stack the cube on the cylinder'),
      t('Leg den Quader neben den Würfel', 'Put the cuboid next to the cube'),
      t('Fahre zur Startposition', 'Move to start position'),
    ];
    p.innerHTML = `${hin(w)}<div class="p-s sp"><div class="p-c">${V.map(v => `<button type="button" class="taste">${v}</button>`).join('')}</div><form class="p-ch"><label class="sr" for="wc-chat">${t('Aufgabe', 'Task')}</label><input id="wc-chat" autocomplete="off" placeholder="${t('Aufgabe eintippen, z. B. „Stell den Würfel auf den Quader“', 'Type a task, e.g. “Put the cube on the cuboid”')}"><button class="knopf">${t('Senden', 'Send')}</button></form><div class="p-q"><p class="p-e" aria-live="polite"></p><div class="p-x knoepfe"></div></div></div>`;
    const f = $('form', p),
      i = $('input', p),
      e = $('.p-e', p);
    h.an($('.p-c', p), 'click', x => {
      const k = x.target.closest('button');
      if (k) {
        i.value = k.textContent;
        f.requestSubmit();
      }
    });
    /* beide Sprachen, egal welche gerade angezeigt wird */
    const N = {
      würfel: 'Würfel',
      wuerfel: 'Würfel',
      cube: 'Würfel',
      zylinder: 'Zylinder',
      cylinder: 'Zylinder',
      quader: 'Quader',
      klotz: 'Quader',
      cuboid: 'Quader',
      block: 'Quader',
    };
    h.an(f, 'submit', x => {
      x.preventDefault();
      a.los();
      const satz = i.value.toLowerCase();
      if (!satz.trim() || a.T.st === 'fahrt' || a.b.arm.gehalten) return;
      const l = [...satz.matchAll(new RegExp(Object.keys(N).join('|'), 'g'))].map(m => N[m[0]]),
        b = a.b,
        k = q => b.koerper.find(o => o.userData.name === q);
      if (/start|home|heim/.test(satz) && !l.length) {
        a.T.fahrt(b.planZu(b.arm.lage, HEIM, 0.03));
        e.innerHTML = `<b>Planned actions</b> 1. ${t('Home-Pose anfahren', 'Move to the home pose')}`;
      } else if (l.length) {
        const o = k(l[0]),
          q = l[1] && k(l[1]);
        if (!a.T.frei(o)) {
          e.textContent = t(
            `Auf dem ${l[0]} liegt noch etwas. Räum es zuerst weg.`,
            `Something is still on ${akk(l[0])}. Clear it first.`,
          );
          return;
        }
        const auf_ = q && q !== o && /\b(auf|on|onto)\b/.test(satz) && !/tisch|table/.test(satz),
          z = auf_
            ? a.T.frei(q)
              ? b.platz(o, q.position.x, q.position.z)
              : null
            : q && q !== o
              ? b.platz(o, q.position.x + (q.position.x > 0.05 ? -0.075 : 0.075), q.position.z + 0.01)
              : b.platz(o, o.position.x > 0.08 ? -0.05 : 0.15, 0.27);
        if (!z) {
          e.textContent = t(`Der ${l[1]} ist belegt.`, `${gross(akk(l[1]))} is occupied.`);
          return;
        }
        a.T.plane(o, z);
        e.innerHTML = `<b>Planned actions</b> 1. ${t(`${l[0]} aufnehmen`, `Pick ${akk(l[0])}`)} 2. ${auf_ ? t(`Auf ${akk(l[1])} stellen`, `Place it on ${akk(l[1])}`) : t('Auf dem Tisch ablegen', 'Place it on the table')}`;
      } else
        e.textContent = t(
          'Dieser Nachbau kennt Würfel, Zylinder und Quader. Der echte Agent plant mit Ollama, Claude oder Gemini.',
          'This replica knows the cube, the cylinder and the cuboid. The real agent plans with Ollama, Claude or Gemini.',
        );
      i.value = '';
    });
    return {
      st(s) {
        planknoepfe(p, a, s);
        if (s === 'fahrt') {
          $('.p-x', p).replaceChildren(knopf('leise', 'Abort', () => a.stopp()));
        }
        if (s === 'ruhe') e.textContent = '';
      },
    };
  },
  remote(p, _, a, w, host, h) {
    p.innerHTML = `${hin(w)}<div class="p-s"><button type="button" class="knopf" data-r>${t('Steuerung anfragen', 'Request control')}</button><div class="p-d" hidden role="group" aria-label="${t('Anfrage am Roboter-PC', 'Request on the robot PC')}"><p><b>${t('Roboter-PC', 'Robot PC')}</b><br>${t('Ein Laptop möchte steuern.', 'A laptop wants to take control.')}</p><button type="button" class="knopf exec" data-a>Allow</button><button type="button" class="knopf leise" data-n>Deny</button></div><div class="p-r" inert>${jogfeld()}<div class="p-t"><button type="button" class="taste" data-g>${t('Greifer', 'Gripper')}</button><button type="button" class="taste" data-l>${t('Abgeben', 'Hand back')}</button></div></div></div>`;
    const r = $('[data-r]', p),
      d = $('.p-d', p),
      f = $('.p-r', p),
      st = (q, an, fr) => {
        r.hidden = q || fr;
        d.hidden = !an;
        f.inert = !fr;
      };
    h.an(r, 'click', () => {
      st(true, true, false);
      a.sag(t('Wartet auf Freigabe am Roboter-PC', 'Waiting for approval on the robot PC'), 'warte', 6);
    });
    h.an($('[data-a]', p), 'click', () => {
      st(true, false, true);
      a.sag(t('Freigegeben, höchstens 50 % Tempo', 'Approved, at most 50 % speed'));
    });
    h.an($('[data-n]', p), 'click', () => {
      st(false, false, false);
      a.sag(t('Abgelehnt: Du siehst weiter zu', 'Denied: you keep watching'));
    });
    h.an($('[data-l]', p), 'click', () => {
      a.fahr([0, 0, 0, 0]);
      st(false, false, false);
      a.sag(t('Steuerung abgegeben', 'Control handed back'));
    });
    h.an($('[data-g]', p), 'click', a.greif);
    jogan(p, a, h, 0.6);
  },
};
