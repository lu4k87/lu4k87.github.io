/* Aufbau: zwölf Geräte, sieben Schichten als aufklappbarer Stapel über dem Arm */
import {$, $$, ico, horcher, esc} from './teile.js';
import {Buehne, vek, ruhig, clamp, lerp, ss, rad, THREE, tint, werk, los} from './buehne.js';
import {t} from './sprache.js';
const S = '<svg aria-hidden="true" class="ger" viewBox="0 0 160 90">',
  EIG = {
    pi:
      S +
      '<rect class="f" x="34" y="13" width="84" height="64" rx="5"/><path d="M44 21h52v7H44z"/><path class="t" d="M48 24.500h1M54 24.500h1M60 24.500h1M66 24.500h1M72 24.500h1M78 24.500h1M84 24.500h1M90 24.500h1"/><rect x="58" y="37" width="21" height="21" rx="2"/><path d="M106 20h20v14h-20zM106 38h20v14h-20zM106 57h20v13h-20z"/><path class="t" d="M44 77v3h11v-3M62 77v3h13v-3"/><circle cx="40" cy="70" r="2.300"/><circle cx="98" cy="70" r="2.300"/></svg>',
    cam:
      S +
      '<path d="M96 12h36a3 3 0 0 1 3 3v38a3 3 0 0 1-3 3h-26"/><path class="t" d="M112 56v24M122 56v24"/><rect class="f" x="34" y="16" width="62" height="50" rx="4"/><rect x="53" y="28" width="26" height="26" rx="3"/><circle cx="66" cy="41" r="9"/><circle cx="66" cy="41" r="3.600"/><path d="M50 66v16h32V66"/><path class="t" d="M56 66v16M62 66v16M68 66v16M74 66v16"/><circle cx="41" cy="23" r="2.200"/><circle cx="89" cy="23" r="2.200"/><circle cx="41" cy="59" r="2.200"/><circle cx="89" cy="59" r="2.200"/></svg>',
    arm: '<span class="ger armz" aria-hidden="true"></span>',
  };
const bild = g => EIG[g.i] || g.svg,
  foto = g => (g.img ? `<img src="${g.img}" alt="${esc(g.n)}" loading="lazy">` : bild(g));
/* je Schicht: Geräte (g), Bedien-Apps (a), Software (s, Schlüssel aus D.SW) */
const PASST = [
  {g: ['pad', 'quest', 'leap', 'touch', 'mic', 'tobii']},
  {a: 1, s: ['oberflaeche']},
  {g: ['pc'], s: ['basis', 'werkzeuge']},
  {s: ['ki']},
  {g: ['zed', 'pi', 'cam'], s: ['wahrnehmung']},
  {s: ['bewegung']},
  {g: ['arm', 'sauger']},
];
const schicht = i => PASST.findIndex(p => p.g?.includes(i));
const platte = (w, d, h, r) => {
  const s = new THREE.Shape(),
    x = w / 2 - r,
    y = d / 2 - r;
  s.absarc(x, y, r, 0, Math.PI / 2);
  s.absarc(-x, y, r, Math.PI / 2, Math.PI);
  s.absarc(-x, -y, r, Math.PI, Math.PI * 1.5);
  s.absarc(x, -y, r, Math.PI * 1.5, Math.PI * 2);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: h,
    bevelEnabled: true,
    bevelSize: 0.0016,
    bevelThickness: 0.0016,
    bevelSegments: 3,
    curveSegments: 14,
  });
  g.rotateX(-Math.PI / 2);
  return g;
};
const svgBild = async svg => {
  const im = new Image();
  im.src =
    'data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(
      svg
        .replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" ')
        .replace(
          /(<svg[^>]*>)/,
          '$1<style>*{fill:none;stroke:#fff;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round}</style>',
        ),
    );
  await im.decode();
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 288;
  c.getContext('2d').drawImage(im, 0, 0, 512, 288);
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  return tex;
};
export default function aufbau(z, {D}) {
  const H = horcher();
  let sel = 0,
    ger = '',
    offen = 0,
    zielO = 0,
    puls = null,
    warOffen = false;
  const PL = [],
    glut = Array(7).fill(0);
  z.innerHTML = `<div class="b3d voll uc"><svg class="uc-f" aria-hidden="true">${D.SCH.map(() => '<path/>').join('')}</svg><div class="wrap uc-g"><div class="uc-l"><h2>${t('Sieben Schichten<br>zwischen Hand<br>und Roboter', 'Seven layers<br>between hand<br>and robot')}</h2><ol class="uc-s">${D.SCH.map((s, i) => `<li><button type="button" data-s="${i}">${s.n}</button></li>`).join('')}</ol><label class="uc-r"><span>${t('Auseinanderziehen', 'Pull apart')}</span><input type="range" min="0" max="100" value="0"></label><button type="button" class="knopf uc-k">${t('Befehl durchschicken', 'Send a command through')}</button></div><article class="uc-d" aria-live="polite"></article></div></div>`;
  const host = $('.b3d', z),
    kn = $$('.uc-s button', z),
    pf = $$('.uc-f path', z),
    dt_ = $('.uc-d', z),
    reg = $('input', z),
    kb = $('.uc-k', z);
  const detail = () => {
    kn.forEach((x, i) => x.setAttribute('aria-pressed', i === sel));
    const s = D.SCH[sel],
      p = PASST[sel],
      g = D.GER.find(x => x.i === ger);
    if (g) {
      dt_.innerHTML = `<button type="button" class="zur">${ico('pfeil')}${s.n}</button><div class="gb">${foto(g)}</div><h3>${g.n}</h3><p>${g.d}</p><p class="an_"><b>${t('Anschluss', 'Connection')}</b>${g.an}</p>`;
      $('.zur', dt_).onclick = () => {
        ger = '';
        detail();
      };
      return;
    }
    dt_.innerHTML = `<h3>${s.n}</h3><p>${s.d}</p>${
      p.g
        ? `<ul class="gl">${p.g
            .map(i => {
              const x = D.GER.find(y => y.i === i);
              return `<li><button type="button" data-g="${i}">${bild(x)}<span>${x.n}</span></button></li>`;
            })
            .join('')}</ul>`
        : ''
    }${p.a ? `<ul class="al">${D.APPS.map(a => `<li><img src="${a.img}" alt="" width="96" height="60"><span><b>${a.n}</b>${a.p}</span></li>`).join('')}</ul>` : ''}${(p.s || []).map(i => `<p class="sl"><b>${i === 'werkzeuge' ? t('Werkzeuge', 'Tools') : 'Software'}</b>${D.SW[i].map(esc).join(', ')}</p>`).join('')}`;
  };
  const waehle = (i, g = '') => {
    sel = i;
    ger = g;
    detail();
    b.dirty = true;
    los();
  };
  H.an(dt_, 'click', e => {
    const x = e.target.closest('[data-g]');
    if (x) {
      ger = x.dataset.g;
      detail();
      $('.zur', dt_).focus({preventScroll: true});
    }
  });
  H.an($('.uc-s', z), 'click', e => {
    const x = e.target.closest('button');
    if (x) waehle(+x.dataset.s);
  });
  H.an(reg, 'input', () => {
    zielO = reg.value / 100;
    warOffen = true;
    los();
    b.dirty = true;
  });
  H.an(window, 'waehle', e => {
    const i = schicht(e.detail);
    if (i >= 0) waehle(i, e.detail);
  });
  let zieh = null;
  H.an(host, 'pointerdown', e => {
    if (e.target.closest('.uc-l,.uc-d') || e.pointerType !== 'mouse') {
      zieh = e.target.closest('.uc-l,.uc-d') ? null : {tipp: true, x: e.clientX, y: e.clientY};
      return;
    }
    zieh = {y: e.clientY, x: e.clientX, o: zielO};
    host.setPointerCapture(e.pointerId);
  });
  H.an(host, 'pointermove', e => {
    if (zieh && !zieh.tipp && Math.abs(e.clientY - zieh.y) > 5) {
      zieh.weit = true;
      warOffen = true;
      zielO = clamp(zieh.o + (zieh.y - e.clientY) / 320);
      reg.value = zielO * 100;
      b.dirty = true;
    } else if (!zieh && b.ok && e.pointerType === 'mouse' && !e.target.closest('.uc-l,.uc-d'))
      host.style.cursor = trifft(e) >= 0 ? 'pointer' : '';
  });
  H.an(host, 'pointerup', e => {
    const q = zieh;
    zieh = null;
    if (!q || q.weit || Math.hypot(e.clientX - q.x, e.clientY - q.y) > 8) return;
    const i = trifft(e);
    if (i >= 0) waehle(i);
  });
  const trifft = e => {
    b.strahl(e);
    const h = b.ray.intersectObjects([...PL.map(p => p.m), ...b.arm.rig.root.children, b.tisch], true)[0];
    if (!h) return -1;
    const i = PL.findIndex(p => p.m === h.object);
    return i >= 0 ? i : 6;
  };
  const Y = i => 0.5 + (5 - i) * lerp(0.0165, 0.152, offen);
  const kam = sofort => {
    if (!b.w) return;
    const s = b.w < 1000,
      o = ss(0, 1, zielO),
      r = host.getBoundingClientRect(),
      l = $('.uc-l', z).getBoundingClientRect().right - r.left,
      e = dt_.getBoundingClientRect().left - r.left;
    if (s) {
      b.feld(
        {tx: 0, ty: lerp(0.3, 0.6, o), az: -17, el: lerp(13, 25, o)},
        [$('.uc-l', z).getBoundingClientRect().bottom - r.top + 12, dt_.getBoundingClientRect().top - r.top - 12],
        {b: 0.54, o: lerp(0.5, 0.72, o), u: lerp(0.44, 0.8, o)},
        3,
        sofort,
      );
      return;
    }
    b.kamera(
      {
        tx: 0,
        ty: lerp(0.3, 0.6, o),
        H: lerp(1.12, 1.8, o),
        W: (1.16 * b.w) / (e - l - 40),
        sx: (l + e) / 2 / b.w + 0.012,
        sy: lerp(0.49, 0.468, o),
        az: -17,
        el: lerp(13, 25, o),
      },
      3,
      sofort,
    );
  };
  H.an(kb, 'click', () => {
    if (puls) return;
    zielO = Math.max(zielO, 0.8);
    reg.value = zielO * 100;
    warOffen = true;
    puls = {t: 0, i: -1};
    kb.disabled = true;
    los();
    b.dirty = true;
  });
  let kugel,
    strang,
    inks = [],
    hell = [];
  const b = new Buehne(host, {
    wand: true,
    koerper: false,
    ghost: false,
    parallaxe: 0.8,
    kam: {tx: 0, ty: 0.3, W: 1.16, H: 1.06, az: -17, el: 13, sx: 0.5, sy: 0.5},
    async start(b) {
      const K = werk(),
        form = platte(0.62, 0.3, 0.0095, 0.026),
        ink = (t, w, h) => {
          const m = K.M.ink.clone();
          m.alphaMap = t;
          m.side = THREE.DoubleSide;
          m.polygonOffset = false;
          inks.push(m);
          return new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
        },
        stab = (a, c, r, m) => {
          const d = c.clone().sub(a),
            o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 10), m);
          o.position.copy(a).addScaledVector(d, 0.5);
          o.quaternion.setFromUnitVectors(vek(0, 1, 0), d.normalize());
          return o;
        };
      b.arm.sprung({th: -72 * rad, r: 0.27, z: 0.13, phi: -72 * rad + 0.6});
      for (let i = 0; i < 6; i++) {
        const g = new THREE.Group(),
          mt = K.M.white.clone();
        mt.transparent = true;
        mt.emissive = new THREE.Color('#1fc4ea');
        mt.emissiveIntensity = 0;
        const m = new THREE.Mesh(form, mt),
          auf = new THREE.Group();
        m.renderOrder = 6 - i;
        auf.position.y = 0.0115;
        g.add(m, auf);
        b.S.add(g);
        PL.push({g, m, mt, auf, z: 0, steh: []});
      }
      const steh = (p, w, h, x, zz, vorn) => {
        const q = new THREE.Group(),
          k = new THREE.Mesh(platte(w + 0.006, h + 0.006, 0.0016, 0.005).rotateX(Math.PI / 2), K.M.white);
        k.position.set(0, h / 2 + 0.003, 0);
        vorn.position.set(0, h / 2 + 0.003, 0.0042);
        q.add(k, vorn);
        q.position.set(x, 0, zz);
        p.auf.add(q);
        p.steh.push(q);
      };
      const GI = PASST[0].g,
        tx = await Promise.all(GI.map(i => svgBild(D.GER.find(g => g.i === i).svg))),
        lad = new THREE.TextureLoader(),
        bi = await Promise.all(D.APPS.map(a => lad.loadAsync(a.img)));
      GI.forEach((_, i) => steh(PL[0], 0.088, 0.0495, (i - 2.5) * 0.098, i % 2 ? 0.03 : -0.03, ink(tx[i], 0.084, 0.0473)));
      bi.forEach((t, i) => {
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 8;
        const m = new THREE.MeshBasicMaterial({map: t, toneMapped: false});
        hell.push(m);
        steh(
          PL[1],
          0.132,
          0.0825,
          (i - 1.5) * 0.147,
          i % 2 ? 0.02 : -0.02,
          new THREE.Mesh(new THREE.PlaneGeometry(0.129, 0.0806), m),
        );
      });
      {
        const p = PL[2].auf,
          Q = [
            [-0.23, 0.05],
            [-0.13, -0.07],
            [0.02, 0.07],
            [0.13, -0.06],
            [0.24, 0.03],
          ],
          mi = vek(0, 0.006, 0),
          kn_ = (x, zz, r, m) => {
            const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.012, 32), m);
            o.position.set(x, 0.006, zz);
            p.add(o);
          };
        kn_(0, 0, 0.026, K.M.grey);
        for (const [x, zz] of Q) {
          kn_(x, zz, 0.015, K.M.metal);
          p.add(stab(vek(x, 0.005, zz), mi, 0.0022, K.M.metal));
        }
      }
      {
        const p = PL[3].auf,
          not = new THREE.Group(),
          rot = new THREE.MeshPhysicalMaterial({color: '#c32a20', roughness: 0.35, clearcoat: 0.5}),
          so = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.036, 0.012, 48), K.M.grey),
          hals = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.02, 32), K.M.metal),
          pilz = new THREE.Mesh(
            new THREE.LatheGeometry(
              [
                [0.019, 0.02],
                [0.027, 0.022],
                [0.029, 0.029],
                [0.027, 0.036],
                [0.018, 0.041],
                [0, 0.0425],
              ].map(q => new THREE.Vector2(...q)),
              48,
            ),
            rot,
          );
        so.position.y = 0.006;
        hals.position.y = 0.018;
        not.add(so, hals, pilz);
        not.position.set(0.2, 0, 0.01);
        p.add(not);
        const sl = new THREE.Group(),
          ko = new THREE.Mesh(platte(0.05, 0.018, 0.036, 0.005), K.M.metal),
          bu = new THREE.Mesh(new THREE.TorusGeometry(0.015, 0.0036, 12, 32, Math.PI), K.M.grey);
        bu.position.y = 0.04;
        const b1 = stab(vek(-0.015, 0.03, 0), vek(-0.015, 0.041, 0), 0.0036, K.M.grey),
          b2 = stab(vek(0.015, 0.03, 0), vek(0.015, 0.041, 0), 0.0036, K.M.grey);
        sl.add(ko, bu, b1, b2);
        sl.position.set(-0.21, 0, 0);
        p.add(sl);
        const W = [
            [-0.12, 0],
            [-0.055, 0],
            [-0.04, 0.013],
            [-0.026, -0.004],
            [-0.012, 0.052],
            [0.004, -0.004],
            [0.018, 0.018],
            [0.032, 0],
            [0.12, 0],
          ].map(q => vek(q[0], 0.012 + q[1], 0.01)),
          puls_ = new THREE.CurvePath();
        for (let i = 0; i < W.length - 1; i++) puls_.add(new THREE.LineCurve3(W[i], W[i + 1]));
        p.add(new THREE.Mesh(new THREE.TubeGeometry(puls_, 160, 0.0024, 8), K.M.rubber));
      }
      {
        const p = PL[4].auf,
          v = new THREE.BoxGeometry(0.0165, 0.0165, 0.0165),
          n = [],
          h = (x, y) =>
            Math.max(
              0,
              Math.round(
                2.6 * Math.exp(-((x + 5) ** 2 + (y - 1) ** 2) / 9) +
                  1.5 * Math.exp(-((x - 1) ** 2 + (y + 2) ** 2) / 5) +
                  0.35 * Math.sin(x * 1.7 + y),
              ),
            );
        for (let x = -13; x <= 5; x++)
          for (let y = -6; y <= 6; y++) for (let k = 0; k < h(x, y); k++) n.push([x * 0.0178, k * 0.0178 + 0.0084, y * 0.0178]);
        const im = new THREE.InstancedMesh(v, K.M.metal, n.length),
          M4 = new THREE.Matrix4();
        n.forEach((q, i) => im.setMatrixAt(i, M4.makeTranslation(...q)));
        im.frustumCulled = false;
        p.add(im);
        const w = new THREE.Mesh(
          new THREE.BoxGeometry(0.036, 0.036, 0.036),
          new THREE.MeshPhysicalMaterial({color: '#22348f', roughness: 0.42}),
        );
        w.position.set(0.2, 0.0185, 0.01);
        w.rotation.y = 0.5;
        p.add(w);
        const k = new THREE.LineSegments(
          new THREE.EdgesGeometry(new THREE.BoxGeometry(0.066, 0.052, 0.066)),
          new THREE.LineBasicMaterial({color: '#0a93bd', toneMapped: false}),
        );
        k.position.set(0.2, 0.0265, 0.01);
        p.add(k);
      }
      {
        const p = PL[5].auf,
          B = new THREE.CatmullRomCurve3([
            vek(-0.25, 0.012, 0.03),
            vek(-0.17, 0.06, -0.02),
            vek(-0.02, 0.075, -0.03),
            vek(0.12, 0.05, 0.02),
            vek(0.23, 0.014, 0.03),
          ]),
          m = new THREE.MeshBasicMaterial({color: '#0ea5cf', toneMapped: false});
        p.add(new THREE.Mesh(new THREE.TubeGeometry(B, 120, 0.0026, 8), m));
        for (let i = 0; i <= 8; i++) {
          const q = B.getPoint(i / 8),
            o = new THREE.Mesh(new THREE.SphereGeometry(i % 8 ? 0.0055 : 0.009, 20, 14), i === 0 ? K.M.rubber : m);
          o.position.copy(q);
          p.add(o);
          if (i % 8) p.add(stab(vek(q.x, 0, q.z), q, 0.0007, m));
        }
      }
      strang = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0012, 0.0012, 1, 8).translate(0, 0.5, 0),
        new THREE.MeshBasicMaterial({color: '#0ea5cf', transparent: true, toneMapped: false}),
      );
      kugel = new THREE.Mesh(
        new THREE.SphereGeometry(0.0115, 24, 18),
        new THREE.MeshBasicMaterial({color: '#19b9e3', toneMapped: false}),
      );
      strang.visible = kugel.visible = false;
      b.S.add(strang, kugel);
      b.neu = true;
      host.dataset.bereit = 1;
      b.dirty = true;
      los();
    },
    mass() {
      kam(true);
    },
    frame(b, dt) {
      if (!kugel) return false;
      let an = b.neu;
      b.neu = false;
      const o0 = offen,
        e = ruhig.matches ? 1 : 1 - Math.exp(-dt * 3.4);
      offen += (zielO - offen) * e;
      if (Math.abs(offen - o0) > 1e-4) {
        an = true;
        kam();
      }
      const nacht = tint.uAdd.value > 0,
        auf = ss(0.3, 0.95, offen);
      PL.forEach((p, i) => {
        const zs = (i === sel ? 0.12 : 0) * auf,
          z0 = p.z,
          g0 = glut[i];
        p.z += (zs - p.z) * (ruhig.matches ? 1 : 1 - Math.exp(-dt * 7));
        glut[i] *= Math.exp(-dt * 2.6);
        if (Math.abs(p.z - z0) > 1e-5 || g0 > 0.01) an = true;
        p.g.position.set(0, Y(i), p.z);
        p.mt.emissiveIntensity = glut[i] * 0.75;
        const op = i === sel || !auf ? 1 : lerp(1, 0.8, auf),
          a0 = p.mt.opacity;
        p.mt.opacity += (op - a0) * 0.2;
        if (Math.abs(a0 - op) > 0.004) an = true;
        const a = ss(0.25 + i * 0.05, 0.75 + i * 0.05, offen);
        if (p.steh.length)
          for (const q of p.steh) {
            q.rotation.x = (-(1 - a) * Math.PI) / 2;
            q.visible = a > 0.02;
          }
        else {
          p.auf.scale.setScalar(Math.max(0.001, a));
          p.auf.visible = a > 0.02;
        }
      });
      for (const m of inks) m.color.set('#10191e');
      for (const m of hell) m.color.setScalar(nacht ? 0.86 : 1);
      if (puls) {
        an = true;
        puls.t += dt;
        const T = puls.t,
          ab = clamp(T / 3.1),
          wieder = clamp((T - 5) / 1.9),
          pos = T < 5 ? ab * 6.35 : 6.35 * (1 - wieder),
          i = Math.min(6, Math.floor(pos + 0.02)),
          y = pos <= 5 ? Y(pos) : lerp(Y(5), 0.05, clamp(pos - 5)),
          oben = Y(0) + 0.085;
        kugel.visible = strang.visible = T < 3.15 || T > 5;
        kugel.position.set(0, pos <= 0 ? Y(0) + 0.04 : y + 0.02, 0.19);
        kugel.material.color.set(T > 5 ? (nacht ? '#ffffff' : '#0e171c') : '#19b9e3');
        strang.material.color.copy(kugel.material.color);
        strang.position.set(0, T > 5 ? 0.05 : y, 0.19);
        strang.scale.y = Math.max(0.001, T > 5 ? y - 0.05 : oben - y);
        strang.material.opacity = 0.7;
        if (i !== puls.i) {
          puls.i = i;
          if (i < 6) glut[i] = T < 5 ? 1 : 0.35;
          kn.forEach((x, k) => x.classList.toggle('puls', k === i));
        }
        if (T > 3.1 && !puls.fuhr) {
          puls.fuhr = true;
          const v = b.arm.lage,
            th = v.th < -90 * rad ? -62 * rad : -118 * rad;
          b.arm.fahr(b.planZu(v, {...v, th, phi: th + 0.6, r: 0.3, z: 0.1}, 0.05), 1.15);
        }
        if (T > 7.1) {
          puls = null;
          kugel.visible = strang.visible = false;
          kn.forEach(x => x.classList.remove('puls'));
          kb.disabled = false;
        }
      }
      if (b.w >= 1000) {
        const r = host.getBoundingClientRect();
        pf.forEach((p, i) => {
          const k = kn[i].getBoundingClientRect(),
            x0 = k.right - r.left + 6,
            y0 = k.top - r.top + k.height / 2,
            q = i < 6 ? b.px(vek(-0.312, Y(i) + 0.005, PL[i].z + 0.1)) : b.px(vek(-0.516, -0.004, -0.157));
          p.setAttribute(
            'd',
            `M${x0.toFixed(1)} ${y0.toFixed(1)}H${(x0 + 16).toFixed(1)}L${Math.max(x0 + 18, q[0] - 22).toFixed(1)} ${q[1].toFixed(1)}H${q[0].toFixed(1)}`,
          );
          p.classList.toggle('ist', i === sel);
        });
      }
      return an;
    },
  });
  const io = new IntersectionObserver(
    x => {
      if (x[0].isIntersecting && !warOffen) {
        warOffen = true;
        H.spaeter(() => {
          zielO = 1;
          reg.value = 100;
          b.dirty = true;
          los();
        }, 500);
      }
    },
    {threshold: 0.5},
  );
  io.observe(host);
  H.auch(() => io.disconnect());
  detail();
  host._api = {
    b,
    get offen() {
      return offen;
    },
    get sel() {
      return sel;
    },
  };
  return () => {
    H.weg();
    b.weg();
  };
}
