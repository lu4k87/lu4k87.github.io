/* Funktionen: Karte auf dem Labortisch, der Arm fährt über die gewählte Funktion */
import {$, $$, ico, horcher, esc} from './teile.js';
import {Buehne, vek, ruhig, clamp, rad, THREE, tint, werk, los} from './buehne.js';
import {t} from './sprache.js';
import {finde} from './suche.js';
const MODI = {s: ['Simulieren', 'Simulate'], p: ['Prüfen', 'Check'], r: ['Real', 'Real']};
const modi = f =>
  f.p
    ? `<p class="modi"><span>${t('In Arbeit, noch nicht freigegeben', 'In progress, not released yet')}</span></p>`
    : f.s
      ? `<p class="modi" aria-label="${t('Betriebsarten', 'Operating modes')}">${[...f.s].map(m => `<span>${ico('haken')}${t(...MODI[m])}</span>`).join('')}</p>`
      : `<p class="modi"><span>${t('Unabhängig von der Betriebsart', 'Independent of the operating mode')}</span></p>`;

export default function funktionen(z, {D}) {
  const H = horcher(),
    N = D.FN.length,
    B9 = D.BER.map(b => ({...b, f: D.FN.filter(f => f.a === b.i)}));
  z.innerHTML = `<div class="b3d voll ac"><div class="wrap ac-g"><div class="ac-l"><h2>${N}&nbsp;${t('Funktionen', 'functions')}<br>${t('auf einem Tisch', 'on one table')}</h2><label class="feld">${ico('suche')}<span class="sr">${t('Funktion suchen', 'Search functions')}</span><input type="search" placeholder="${t('Funktion suchen', 'Search functions')}" autocomplete="off" spellcheck="false"></label><div class="ac-b" role="group" aria-label="${t('Bereiche', 'Areas')}">${B9.map(b => `<button type="button" data-b="${b.i}" aria-pressed="false">${b.n}<span class="zahl">${b.f.length}</span></button>`).join('')}</div></div><article class="ac-d" aria-live="polite"></article></div><span class="pin" aria-hidden="true"></span></div>`;
  const host = $('.b3d', z),
    dt_ = $('.ac-d', z),
    pin = $('.pin', z),
    inp = $('input', z);
  /* Lage: neun Sektoren vor dem Arm, Reihen von außen nach innen */
  const RR = [0.383, 0.349, 0.315, 0.281, 0.247, 0.213, 0.183],
    TW = {ctl: 0.431, safe: 0.452, twin: 0.395, vis: 0.262, ai: 0.3, mon: 0.36, eval: 0.3, data: 0.2, infra: 0.315},
    sum = Object.values(TW).reduce((a, b) => a + b, 0),
    k0 = (172 * rad) / sum;
  let a0 = 176 * rad;
  const P = [];
  for (const b of B9) {
    const w = TW[b.i] * k0;
    b.a1 = a0;
    b.a0 = a0 - w;
    b.m = a0 - w / 2;
    a0 -= w;
    let rest = b.f.length,
      i = 0;
    for (const r of RR) {
      if (!rest) break;
      const kap = Math.max(1, Math.floor((w * r - 0.012) / 0.0365)),
        n = Math.min(rest, kap),
        d = Math.min(0.05, (w * r - 0.012) / kap) / r;
      for (let j = 0; j < n; j++) {
        const th = b.m + ((n - 1) * d) / 2 - j * d;
        P.push({f: b.f[i++], b, r, th, x: Math.cos(th) * r, z: Math.sin(th) * r, h: 0, hz: 0, c: 0, cz: 0});
      }
      rest -= n;
    }
  }
  let sel = P[0],
    hov = null,
    treffer = null,
    bk = null,
    mesh,
    ringe,
    karte;
  const zeigDetail = () => {
    const f = sel.f,
      i = sel.b.f.indexOf(f);
    dt_.innerHTML = `<div class="bl"><p>${sel.b.n}, <span class="zahl">${i + 1} ${t('von', 'of')} ${sel.b.f.length}</span></p><button type="button" class="taste z" aria-label="${t('Vorige Funktion', 'Previous function')}">${ico('pfeil')}</button><button type="button" class="taste v" aria-label="${t('Nächste Funktion', 'Next function')}">${ico('pfeil')}</button></div><h3>${esc(f.t)}</h3><p>${esc(f.d)}</p>${modi(f)}`;
    $('.z', dt_).onclick = () => schritt(-1);
    $('.v', dt_).onclick = () => schritt(1);
    $$('.ac-b button', z).forEach(x => x.setAttribute('aria-pressed', x.dataset.b === sel.b.i));
  };
  const schritt = d => {
    const L = P.indexOf(sel);
    waehle(P[(L + d + N) % N], true);
    $(d > 0 ? '.v' : '.z', dt_).focus({preventScroll: true});
  };
  const ziele = () => {
    for (const p of P) {
      const an = p === sel,
        tr = treffer?.has(p.f.i);
      p.hz = an ? 0.012 : p === hov ? 0.009 : tr ? 0.007 : 0;
      p.cz = an ? 1 : tr ? 0.75 : 0;
    }
    b.dirty = true;
    los();
  };
  const waehle = async (p, dreh) => {
    sel = p;
    zeigDetail();
    ziele();
    if (!b.arm) return;
    if (dreh) blick();
    const v = b.arm.lage,
      th = -p.th;
    b.laZ = 0;
    const q = {...v, th, r: p.r, z: 0.098, phi: th + 0.6};
    if (Math.hypot(v.th - q.th, v.r - q.r) < 1e-3) {
      b.laZ = 1;
      return;
    }
    if (await b.arm.fahr(b.planZu(v, q, 0.035), 1.3)) b.laZ = 1;
  };
  const blick = sofort => {
    if (!b.w) return;
    const s = b.w < 1000,
      d = 90 - sel.b.m / rad,
      w = clamp(d * 0.32 + (d < 0 ? -17 : 17), -38, 38),
      r = host.getBoundingClientRect(),
      l = $('.ac-l', z).getBoundingClientRect().right - r.left + 26,
      e = dt_.getBoundingClientRect().left - r.left - 26;
    if (s) {
      b.feld(
        {az: w, tx: 0, tz: 0, ty: 0.05, el: 48},
        [$('.ac-b', z).getBoundingClientRect().bottom - r.top + 10, dt_.getBoundingClientRect().top - r.top - 12],
        {b: 0.55, o: 0.37, u: 0.46},
        2.6,
        sofort,
      );
      return;
    }
    b.kamera(
      {az: w, tx: 0, tz: 0, ty: 0.05, ...{W: (1.2 * b.w) / (e - l), H: 1.12, sx: (l + e) / 2 / b.w, sy: 0.485, el: 45}},
      2.6,
      sofort,
    );
  };
  const treffe = e => {
    const r = host.getBoundingClientRect(),
      x = e.clientX - r.left,
      y = e.clientY - r.top;
    let g = null,
      m = e.pointerType === 'mouse' ? 20 : 34;
    for (const p of P) {
      const q = b.px(vek(p.x, 0.006 + p.h, p.z)),
        d = Math.hypot(q[0] - x, q[1] - y);
      if (d < m) {
        m = d;
        g = p;
      }
    }
    return g;
  };
  H.an(host, 'pointermove', e => {
    if (!b.ok || e.pointerType !== 'mouse') return;
    const g = e.target.closest('.ac-l,.ac-d') ? null : treffe(e);
    if (g !== hov) {
      hov = g;
      host.style.cursor = g ? 'pointer' : '';
      pin.classList.toggle('an', !!g && g !== sel);
      if (g) pin.textContent = g.f.t;
      ziele();
    }
  });
  H.an(host, 'pointerleave', () => {
    hov = null;
    pin.classList.remove('an');
    ziele();
  });
  let start = null;
  H.an(host, 'pointerdown', e => {
    start = e.target.closest('.ac-l,.ac-d') ? null : [e.clientX, e.clientY];
  });
  H.an(host, 'pointerup', e => {
    if (!start || Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 8) return;
    const g = treffe(e);
    if (g) {
      waehle(g);
      pin.classList.remove('an');
    }
  });
  H.an($('.ac-b', z), 'click', e => {
    const x = e.target.closest('button');
    if (x)
      waehle(
        P.find(p => p.b.i === x.dataset.b),
        true,
      );
  });
  H.an(inp, 'input', () => {
    const q = inp.value.trim();
    if (!q) {
      treffer = null;
      ziele();
      return;
    }
    const L = finde(q, 40, 'funktion');
    treffer = new Set(L.map(x => x.auf));
    inp.parentElement.dataset.n = L.length;
    ziele();
    if (L[0]) {
      clearTimeout(bk);
      bk = H.spaeter(
        () =>
          waehle(
            P.find(p => p.f.i === L[0].auf),
            true,
          ),
        280,
      );
    }
  });
  H.an(window, 'waehle', e => {
    const p = P.find(p => p.f.i === e.detail) || P.find(p => p.b.i === e.detail);
    if (p) waehle(p, true);
  });
  /* Aufdruck: Sektorgrenzen, Bereichsnamen am Rand */
  const druck = () => {
    const G = 2048,
      c = document.createElement('canvas');
    c.width = c.height = G;
    const x = c.getContext('2d'),
      k = G / 1.08;
    x.translate(G / 2, G / 2);
    x.strokeStyle = x.fillStyle = '#fff';
    x.lineCap = 'round';
    const ln = (a, r0, r1, w) => {
      x.lineWidth = w;
      x.beginPath();
      x.moveTo(Math.cos(a) * r0 * k, Math.sin(a) * r0 * k);
      x.lineTo(Math.cos(a) * r1 * k, Math.sin(a) * r1 * k);
      x.stroke();
    };
    x.globalAlpha = 0.75;
    for (const b of B9) ln(b.a1, 0.15, 0.49, 2.4);
    ln(B9.at(-1).a0, 0.15, 0.49, 2.4);
    x.lineWidth = 2.4;
    for (const r of [0.415, 0.49]) {
      x.beginPath();
      x.arc(0, 0, r * k, B9.at(-1).a0, B9[0].a1);
      x.stroke();
    }
    x.globalAlpha = 1;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    for (const b of B9) {
      const text = b.n.replace(/\u00a0/g, ' ').replace(/\u2060/g, '');
      let gr = 46;
      const breit = () => {
        x.font = `700 ${gr}px "Plus Jakarta Sans"`;
        return [...text].map((_, i) => x.measureText(text.slice(0, i + 1)).width);
      };
      let W = breit();
      while (W.at(-1) > (b.a1 - b.a0) * 0.452 * k - 34 && gr > 24) {
        gr -= 1;
        W = breit();
      }
      const g = W.at(-1),
        R = 0.4525 * k;
      [...text].forEach((ch, i) => {
        const m = (W[i] + (W[i - 1] || 0)) / 2 - g / 2,
          a = b.m - m / R;
        x.save();
        x.rotate(a - Math.PI / 2);
        x.translate(0, R);
        x.fillText(ch, 0, 0);
        x.restore();
      });
    }
    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 8;
    return tex;
  };
  const M4 = new THREE.Matrix4(),
    CO = new THREE.Color(),
    kap = () => {
      const v = (x, y) => new THREE.Vector2(x, y),
        g = new THREE.LatheGeometry([v(0.0092, 0), v(0.0092, 0.0068), v(0.0086, 0.0081), v(0.0072, 0.0088), v(0, 0.0088)], 28);
      return g;
    };
  const b = new Buehne(host, {
    wand: true,
    blanko: true,
    koerper: false,
    ghost: false,
    lot: true,
    parallaxe: 0.5,
    kam: {tx: 0, ty: 0.05, tz: 0, W: 2.3, H: 1.12, az: -30, el: 45, sx: 0.49, sy: 0.485},
    async start(b) {
      const K = werk();
      await document.fonts.load('700 40px "Plus Jakarta Sans"');
      karte = new THREE.Mesh(new THREE.PlaneGeometry(1.08, 1.08).rotateX(-Math.PI / 2), K.M.ink.clone());
      karte.material.alphaMap = druck();
      karte.position.y = 0.0006;
      karte.renderOrder = 2;
      b.S.add(karte);
      const F = P.filter(p => !p.f.p),
        R = P.filter(p => p.f.p),
        mw = K.M.rubber.clone();
      mw.color.set('#fff');
      mw.roughness = 0.62;
      mesh = new THREE.InstancedMesh(kap(), mw, F.length);
      mesh.castShadow = mesh.receiveShadow = true;
      F.forEach((p, i) => {
        p.i = i;
        mesh.setColorAt(i, CO.set('#fff'));
      });
      mesh.frustumCulled = false;
      b.S.add(mesh);
      ringe = new THREE.InstancedMesh(new THREE.TorusGeometry(0.0078, 0.0014, 10, 32).rotateX(Math.PI / 2), mw, R.length);
      ringe.castShadow = true;
      R.forEach((p, i) => {
        p.i = i;
        p.ring = true;
        ringe.setColorAt(i, CO.set('#fff'));
      });
      ringe.frustumCulled = false;
      b.S.add(ringe);
      b.neu = true;
      zeigDetail();
      ziele();
      b.arm.sprung({th: -sel.th, r: sel.r, z: 0.098, phi: -sel.th + 0.6});
      b.laZ = 1;
      b.la0 = 1;
    },
    mass() {
      blick(true);
    },
    frame(b, dt) {
      if (!mesh) return false;
      if (karte.material.color) {
        const i = werk().M.ink;
        karte.material.color.copy(i.color);
        karte.material.opacity = 1;
      }
      let an = b.neu;
      b.neu = false;
      const e = ruhig.matches ? 1 : 1 - Math.exp(-dt * 14),
        nacht = tint.uAdd.value > 0;
      for (const p of P) {
        const d = p.hz - p.h,
          c = p.cz - p.c;
        if (Math.abs(d) > 1e-5 || Math.abs(c) > 0.003 || an) {
          p.h += d * e;
          p.c += c * e;
          an = true;
          const m = p.ring ? ringe : mesh;
          M4.makeTranslation(p.x, (p.ring ? 0.0015 : 0) + p.h, p.z);
          m.setMatrixAt(p.i, M4);
          m.setColorAt(p.i, CO.set(nacht ? '#8d9aa2' : '#46535b').lerp(new THREE.Color(nacht ? '#35dcf5' : '#0ea5cf'), p.c));
          m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
        }
      }
      if (an) b.erst = true;
      if (hov) {
        const q = b.px(vek(hov.x, 0.03, hov.z));
        pin.style.transform = `translate(${Math.round(q[0])}px,${Math.round(q[1] - 14)}px) translate(-50%,-100%)`;
      }
      return an;
    },
  });
  zeigDetail();
  host._api = {
    b,
    P,
    get sel() {
      return sel.f.i;
    },
  };
  return () => {
    H.weg();
    b.weg();
  };
}
