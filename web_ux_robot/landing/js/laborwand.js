// Leerer weißer Laborraum mit dem Logo des UX Lab im Lichtkreis (User 2026-12-30, Labor:C, Wand:C): Boden, Wand und Decke sind eine Haut, hinten statt der Ecke eine weite Rundung.
// Ihr Licht wird je Bildpunkt gerechnet. Logo und Kreis hängen an einer Stelle der Wand und gehen ein Stück mit der Kamera mit, stehen aber immer gerade zum Betrachter: Der Kreis ist rund, nichts wird schief.
import * as THREE from 'three';
import { klemm, nach, rad, RUHIG } from './hilfe.js';
import { WANDFORMAT as FORMAT, ladeLogo } from './lablogo.js';
import { weltStoff } from './welt.js';
/** Raum · Radius der Ecken, WEIT = die sichtbare hinten · Kehlen am Boden und an der Decke (m) */
const X0 = -2.3, X1 = 3.4, Y0 = -3.4, Y1 = 2.5, BODEN = -0.754, DECKE = 2.2, ECKE = 0.6, WEIT = 3, KEHLE = 0.3, OBEN = 0.16;
/** Halbmesser des Kreises, gemessen an der Breite des Logos · so viel vom Weg der Kamera geht beides mit */
const KREIS = 0.79, MIT = 0.5;
/** Platz je Kapitel im freien Bild neben dem Text: Mitte (Anteil der Breite, der Höhe) und Halbmesser des Kreises (Anteil der Höhe). Was nicht passt, rückt ins Bild; null = ohne Logo (im Fenster der UX | Control Interface läge es angeschnitten hinter den Tasten) */
const PLATZ = {
  deckblatt: [0.2, 0.27, 0.21], teil_start: [0.76, 0.3, 0.257], warum: [0.93, 0.24, 0.175], umgebung: [0.19, 0.25, 0.158], held: [0.18, 0.26, 0.2], figur: [0.22, 0.2, 0.175],
  guide: [0.1, 0.2, 0.14], sz_standard: [0.3, 0.27, 0.21], sz_labor: [0.53, 0.2, 0.146], evaluierung: [0.14, 0.25, 0.2], rcu: null, sonst: [0.75, 0.28, 0.21]
};
/** In den Fenstern der Gesamtübersicht (eigene Kameras): Weg auf der Wand, Höhe, Breite (m) */
const FEST = [2.6, 0.75, 0.67];
/** So weit (m) bleibt das Logo höchstens zurück, wenn das Kapitel selbst schwenkt */
const NACH = 0.3;
/** Abstand zum Rand des Bildes (px) */
const RAND = 64;

/** Umriss der Wand, von links nach rechts gesehen: [x, y, Normale x, y, Weg s] */
const UMRISS = [];
{
  const neu = (x, y, nx, ny) => {
    const l = UMRISS.at(-1);
    UMRISS.push([x, y, nx, ny, l ? l[4] + Math.hypot(x - l[0], y - l[1]) : 0]);
  };
  neu(X0, Y0 + ECKE, 1, 0);
  for (const [x, y, w, r] of [[X0, Y1, 180, WEIT], [X1, Y1, 90, ECKE], [X1, Y0, 0, ECKE], [X0, Y0, -90, ECKE]]) {
    const n = r === WEIT ? 48 : 12, mx = x + (x < 0 ? r : -r), my = y + (y < 0 ? r : -r);
    for (let i = 0; i <= n; i++) {
      const a = (w - i / n * 90) * rad;
      neu(mx + Math.cos(a) * r, my + Math.sin(a) * r, -Math.cos(a), -Math.sin(a));
    }
  }
}
function haut() {
  const p = [], n = [], l = [], I = [], N = UMRISS.length, bogen = Array.from({ length: 13 }, (_, i) => i / 12 * Math.PI / 2);
  const flach = (q, z, oben) => { for (const [x, y, , , s] of UMRISS) { p.push(x * q, y * q, z); n.push(0, 0, oben); l.push(s, z); } };
  /* innen = Abstand von der Wand · w, nz = Anteil der Normalen quer und hoch */
  const ring = (innen, z, w, nz) => { for (const [x, y, nx, ny, s] of UMRISS) { p.push(x + nx * innen, y + ny * innen, z); n.push(nx * w, ny * w, nz); l.push(s, z); } };
  flach(0, BODEN, 1);
  flach(0.5, BODEN, 1);
  for (const a of bogen) ring(KEHLE * (1 - Math.sin(a)), BODEN + KEHLE * (1 - Math.cos(a)), Math.sin(a), Math.cos(a));
  for (const a of bogen) ring(OBEN * (1 - Math.cos(a)), DECKE - OBEN * (1 - Math.sin(a)), Math.cos(a), -Math.sin(a));
  flach(0.5, DECKE, -1);
  flach(0, DECKE, -1);
  for (let a = 0; a + N < p.length / 3; a += N) for (let i = a; i < a + N - 1; i++) I.push(i, i + 1, i + N, i + 1, i + N + 1, i + N);
  const g = new THREE.BufferGeometry(), v = p.length / 3, voll = (w) => new THREE.BufferAttribute(new Uint8Array(v * w.length).map((_, i) => w[i % w.length]), w.length, true);
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('weg', new THREE.Float32BufferAttribute(l, 2));
  g.setAttribute('wa', voll([235, 236, 238, 225])); // Farbe, Rauheit
  g.setAttribute('wb', voll([0, 0, 0, 0])); // gebackenes Licht: ersetzt raumlicht()
  g.setAttribute('wm', voll([0]));
  g.setIndex(I);
  g.computeBoundingBox();
  return g;
}

// ── Bilder des Logos ──
const BR = 1400, LUFT = 400, HO = Math.round(BR / FORMAT), W = BR + 2 * LUFT, H = HO + 2 * LUFT;
let bilder = null;
/** farbe = Logo im hellen Modus · form = rot: Umriss, grün: weicher Schatten, blau: weiter Schein · gehirn = Weg des Lichts. Bis die Datei da ist, bleibt die Wand leer */
function logobilder(A) {
  if (bilder) return bilder;
  const neu = () => {
    const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
    return [c, c.getContext('2d', { willReadFrequently: true })];
  }, [c1, x1] = neu(), [c2, x2] = neu(), tex = (c) => Object.assign(new THREE.CanvasTexture(c), { anisotropy: 16 });
  x2.fillRect(0, 0, W, H);
  bilder = { farbe: { value: Object.assign(tex(c1), { colorSpace: THREE.SRGBColorSpace }) }, form: { value: tex(c2) } };
  bilder.gehirn = { value: new THREE.TextureLoader().load(new URL('../m/lab/gehirn.webp', import.meta.url).href, () => (A.schmutz = true)) };
  ladeLogo('wand').then((b) => {
    x1.drawImage(b, LUFT, LUFT, BR, HO);
    x2.globalCompositeOperation = 'lighter';
    const [c, x] = neu();
    for (const [f, weich] of [['#f00', 0], ['#0f0', 22], ['#00f', 90]]) {
      x.globalCompositeOperation = 'source-over';
      x.clearRect(0, 0, W, H);
      x.filter = weich ? `blur(${weich}px)` : 'none';
      x.drawImage(b, LUFT, LUFT, BR, HO);
      x.filter = 'none';
      x.globalCompositeOperation = 'source-in';
      x.fillStyle = f;
      x.fillRect(0, 0, W, H);
      x2.drawImage(c, 0, 0);
    }
    for (const t of [bilder.farbe, bilder.form]) t.value.needsUpdate = true;
    A.schmutz = true;
  }).catch((e) => console.warn('Logo des UX Lab fehlt', e));
  return bilder;
}

// ── Licht und Bild auf der Haut ──
const f4 = (v) => v.toFixed(4);
/* Maße der Platte und des Fußes wie in tools/landing/rundtisch.mjs */
const KOPF = `
  varying vec2 vWeg; varying vec3 vNw; varying vec4 vBild; uniform sampler2D uLogoF,uLogoM,uGehirn; uniform vec4 uLogo,uBild; uniform vec3 uAkz; uniform float uLauf; vec3 gLeucht=vec3(0.);
  const vec3 SO=vec3(.4076,-.4619,.7880);
  /* Anteil des Himmels, den die Tischplatte über einem Punkt des Bodens verdeckt · ihr weicher Schatten im Hauptlicht */
  float deckt(vec3 p){ float a=max(.001,length(p.xy)),h=max(.01,-.034-p.z),H=h/a,B=.54/a,Z=1.+H*H+B*B; return min(1.,.5*(1.-(1.+H*H-B*B)/sqrt(max(1e-9,Z*Z-4.*B*B)))); }
  float platte(vec3 p){ float h=max(0.,-.034-p.z),w=.012+.075*h; return smoothstep(.54-w,.54+w,length(p.xy+SO.xy/SO.z*h)); }
  vec3 raumlicht(vec3 p,vec3 n){
    vec2 d=(vWeg-uLogo.xy)/(uLogo.z*vec2(1.3,.95));
    float wand=mix(.62,.80,smoothstep(-.75,1.2,p.z))*mix(1.,.86,smoothstep(1.3,2.2,p.z))*mix(.48,1.,uHell)+exp(-dot(d,d))*uLogo.w*mix(.15,.24,uHell);
    float boden=.92*(1.-.93*deckt(p))*(1.-.45*(1.-smoothstep(.367,.43,length(p.xy))))*mix(1.,.72,smoothstep(1.,3.,length(p.xy)));
    /* Decke: zwei schmale Lichtbänder, auch als Spiegelbild auf dem Roboter */
    vec2 q=abs(vec2(p.x-.4,abs(p.y+.3)-.95))-vec2(1.35,.035); float decke=mix(.62,3.6,1.-smoothstep(0.,.02,max(q.x,q.y)));
    return mix(mix(wand,boden,smoothstep(.2,.9,n.z)),decke,smoothstep(.2,.9,-n.z))*vec3(1.,1.,1.01);
  }
  float raumsonne(vec3 p,vec3 n){ return max(0.,dot(n,SO))*mix(.42,platte(p)*.9,smoothstep(.2,.9,n.z)); }
  /* Abstand von der Mitte (m) → Stelle im Bild des Logos, Ableitungen von außen */
  vec2 bildort(vec2 v){ return v*vec2(${f4(BR / W)},${f4(HO / H * FORMAT)})/uLogo.z+.5; }
  /* Licht im Gehirn (User 2026-12-31, Hirn:C dezent) an der Stelle v (m ab Mitte): x = auf der Linie, y = Schein daneben, z = Linie des Gehirns.
     Der Punkt läuft vom Netz über die Leitungen in Zahnrad und Schaltkreis, im Takt des Punkts auf dem Kreis: Steht der links, beginnt er im Netz.
     m/lab/gehirn.webp: rot = Weg ab der Mitte des Netzes, grün = Schein, blau = Linie */
  vec3 gehirn(vec2 v){ vec3 g=texture2D(uGehirn,v/uLogo.z*vec2(1.0725,1.4431)+vec2(.5,.143)).rgb; float k=fract(uLauf/6.2832+.25-g.r*.94), l=1.15*exp(-k*5.)+exp((k-1.)*60.); return vec3(g.b*l,g.g*l,g.b); }
  vec3 form(vec2 q,vec2 dx,vec2 dy){ return any(lessThan(q,vec2(0.)))||any(greaterThan(q,vec2(1.)))?vec3(0.):textureGrad(uLogoM,q,dx,dy).rgb; }
`;
const FARBE = `diffuseColor.rgb*=vA.rgb;
  { vec3 n=normalize(vNw); float wand=smoothstep(.75,.98,length(n.xy))*uLogo.w;
    diffuseColor.rgb*=1.+(rausch(vWe*38.)*.5+rausch(vWe*9.)*.5-.5)*.035;
    diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.20,.215,.23),vec3(.62,.64,.66),uHell),smoothstep(.15,.85,n.z));
    /* Kreis auf der Wand; der Lichtpunkt läuft in 15 s einmal herum */
    vec2 v=(vBild.xy/vBild.w-uBild.xy)*uBild.zw; float R=uLogo.z*${KREIS}, r=length(v), e=max(fwidth(r),1e-5), k=mod(uLauf-atan(v.x,v.y),6.2832), lauf=exp(-k*1.15)+exp(-(6.2832-k)*9.);
    float strich=(1.-smoothstep(.0009,.0009+e*1.2,abs(r-R)))*wand, nah=exp(-abs(r-R)*30.)*wand, fern=exp(-abs(r-R)*7.)*wand;
    diffuseColor.rgb*=1.-wand*(1.-smoothstep(R-.004,R+.004,r))*mix(.12,.035,uHell);
    diffuseColor.rgb=mix(diffuseColor.rgb,uAkz,uHell*strich*(.3+.3*lauf));
    gLeucht+=(1.-uHell)*mix(vec3(.93,.985,1.),uAkz,.5*lauf)*(strich*(.32+.4*lauf)+nah*(.03+.07*lauf)+fern*(.02+.02*lauf));
    /* Logo mit weichem Schatten und Schein */
    vec2 q=bildort(v), dx=dFdx(q), dy=dFdy(q); vec3 m=form(q,dx,dy), w=form(q+vec2(-.008,.026),dx,dy); vec4 f=textureGrad(uLogoF,clamp(q,0.,1.),dx,dy);
    vec2 rd=min(q,1.-q); float saum=m.b*smoothstep(0.,.1,rd.x)*smoothstep(0.,.16,rd.y);
    diffuseColor.rgb*=1.-w.g*(1.-m.r)*wand*mix(.42,.30,uHell);
    /* Das Gehirn ruht etwas dunkler, damit das Licht darin zu sehen ist; auf der hellen Wand färbt es die Linien */
    vec3 g=gehirn(v); float ruht=g.z*(1.-min(1.,g.x));
    diffuseColor.rgb=mix(diffuseColor.rgb,uAkz,uHell*wand*(1.-m.r)*min(1.,g.y*.55));
    diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.97-.25*ruht),mix(f.rgb,uAkz,min(1.,g.x*.8)),uHell),m.r*wand);
    gLeucht+=(1.-uHell)*wand*(mix(vec3(.93,.985,1.),uAkz,.62)*mix(g.y,g.x,m.r)*.62+vec3(1.)*m.r*(.5-.25*ruht)+vec3(.93,.985,1.)*saum*(1.-m.r)*.13);
  }`;

/** Umfang der Wand (m) */
const UM = UMRISS.at(-1)[4];
const A_ = new THREE.Vector3(), D_ = new THREE.Vector3();
/** Wo der Blick durch den Bildpunkt (-1…1) die Wand trifft: { s, z, weit } oder null */
export function wandort(cam, x, y) {
  A_.setFromMatrixPosition(cam.matrixWorld);
  D_.set(x, y, 0.5).unproject(cam).sub(A_).normalize();
  for (let i = 1; i < UMRISS.length; i++) {
    const a = UMRISS[i - 1], b = UMRISS[i], ex = b[0] - a[0], ey = b[1] - a[1], q = D_.x * ey - D_.y * ex;
    if (Math.abs(q) < 1e-9) continue;
    const t = ((a[0] - A_.x) * ey - (a[1] - A_.y) * ex) / q, e = ((a[0] - A_.x) * D_.y - (a[1] - A_.y) * D_.x) / q;
    if (t > 0 && e >= 0 && e <= 1) return { s: a[4] + e * (b[4] - a[4]), z: A_.z + t * D_.z, weit: t };
  }
  return null;
}
/** Stellt Haut und Logo in die Welt w. Vor dem ersten Zeichnen der Welt aufrufen */
export function laborwand(w) {
  const { A } = w, m = weltStoff(w, 'fest', { seite: 2 }), vorher = m.onBeforeCompile, name = m.customProgramCacheKey(), b = logobilder(A), logo = new THREE.Vector4(...FEST, 0), bild = new THREE.Vector4(), lauf = { value: 0 };
  m.onBeforeCompile = (s, r) => {
    vorher(s, r);
    Object.assign(s.uniforms, { uLogoF: b.farbe, uLogoM: b.form, uGehirn: b.gehirn, uLogo: { value: logo }, uBild: { value: bild }, uAkz: w.u.uGlut, uLauf: lauf });
    s.vertexShader = s.vertexShader.replace('void main() {', 'attribute vec2 weg; varying vec2 vWeg; varying vec3 vNw; varying vec4 vBild;\nvoid main() { vWeg=weg; vNw=normal;').replace('#include <project_vertex>', '#include <project_vertex>\n vBild=gl_Position;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', KOPF + 'void main() {').replace('diffuseColor.rgb*=vA.rgb;', FARBE)
      .replace('vec3 L=vB.rgb*vB.rgb*uRmax;', 'vec3 L=raumlicht(vWe,normalize(vNw));').replace('float key=vB.a*vB.a*1.2', 'float key=raumsonne(vWe,normalize(vNw))')
      .replace('sch=getShadowMask();', 'sch=mix(1.,getShadowMask(),platte(vWe));').replace('outgoingLight*=uFern;', 'outgoingLight+=gLeucht; outgoingLight*=uFern;');
  };
  m.customProgramCacheKey = () => name + '|laborwand';
  const o = new THREE.Mesh(haut(), m), steht = { id: null, da: 0, s: 0, z: 0, b: 1, ds: 0, dz: 0, zeit: 0, vs: 0, vb: 1, seit: 0 };
  o.name = 'laborwand';
  Object.assign(o.userData, { logo, bild, KREIS, FORMAT });
  o.receiveShadow = true;
  o.frustumCulled = false;
  /** Mitte und Breite im Bild: der Platz des Kapitels, so verschoben, dass der ganze Kreis hineinpasst; von … bis: Grenzen dafür auf der Wand. Bildpunkte → -1…1 */
  const ziel = (cam) => {
    const R = A.regie, F = R.frei, H = R.Hv, platz = PLATZ[R.kap[A.akt]?.id];
    if (platz === null) return null;
    const [x, y, g] = platz || PLATZ.sonst, r = g * F.h, hoch = r + RAND, my = klemm(F.y + F.h * y, hoch, H - hoch),
      an = (cx, cy = my) => wandort(cam, cx / innerWidth * 2 - 1, 1 - cy / H * 2), rein = (cx) => klemm(cx, F.x + hoch, Math.max(F.x + hoch, F.x + F.w - hoch)), mx = rein(F.x + F.w * x), o = an(mx), n = an(mx - 4);
    if (!o || !n) return null;
    /* Breite in Metern: gemessen an der Tiefe im Bild, nicht am Abstand zum Auge */
    const b = r / KREIS / H * 2 * o.weit * D_.dot(cam.getWorldDirection(A_)) * Math.tan(cam.fov * rad / 2), links = Math.sign(n.s - o.s);
    /* Weg vom Platz bis zum Rand, auch über die Naht der Wand hinweg, an der die Zählung neu beginnt */
    const bis = (cx, q) => { const e = (an(cx) || o).s; return (e - o.s) * q < -1e-4 ? e + q * UM : e; }, enden = [bis(rein(0), links), bis(rein(1e5), -links)];
    return { ...o, b, von: Math.min(...enden), bis: Math.max(...enden) };
  };
  /* Neues Kapitel: ausblenden, warten, bis die Kamera steht, am neuen Platz einblenden. Danach geht beides ein Stück mit der Kamera mit;
     schwenkt das Kapitel selbst, bleibt der ganze Kreis im freien Teil des Bilds (nur wer selbst dreht, darf ihn hinausschieben) */
  const setze = (cam) => {
    const R = A.regie, S = steht, dt = klemm(A.zeit - S.zeit, 0, 0.1), id = R.kap[A.akt]?.id, p = ziel(cam);
    S.zeit = A.zeit;
    lauf.value = RUHIG ? 0.9 : A.zeit * 0.42;
    const weg = S.id !== id || !p || Math.abs(p.s - S.s - S.ds) > 2.6;
    S.da = klemm(S.da + (weg ? -3 : 1.1) * dt);
    /* Kamera ruhig? Während des Flugs stimmen weder Platz noch Größe; länger als 4 s wird nicht gewartet */
    const still = p && Math.abs(p.s - S.vs) + Math.abs(p.b - S.vb) * 2 < 0.35 * dt;
    if (p) S.vs = p.s, S.vb = p.b;
    S.seit = weg ? S.seit + dt : 0;
    if (weg && !S.da && p && !R.start && (still || S.seit > 4)) Object.assign(S, { id, s: p.s, z: p.z, b: p.b, ds: 0, dz: 0 });
    if (!weg) {
      const eigen = Math.abs(R.dSoll) + Math.abs(R.zSoll) + Math.abs(R.dreh) + R.versatz.length() < 0.01, d = p.s - S.s;
      const mit = eigen ? klemm(RUHIG ? d : d - klemm(d * (1 - MIT), -NACH, NACH), p.von - S.s, p.bis - S.s) : RUHIG ? S.ds : klemm(d * MIT, -1.2, 1.2);
      S.ds = nach(S.ds, mit, eigen ? 6 : 2.2, dt);
      if (eigen) S.b = nach(S.b, p.b, 1.2, dt);
    }
    if (!weg && !RUHIG) {
      const h = p.z - S.z;
      S.dz = nach(S.dz, R.nSoll || R.zSoll || R.versatz.length() > 0.01 ? klemm(h * MIT, -0.25, 0.25) : h - klemm(h * (1 - MIT), -0.05, 0.05), 2.2, dt);
    }
    logo.set(S.s + S.ds, S.z + S.dz, S.b, S.da * S.da * (3 - 2 * S.da));
  };
  /** Mitte im Bild (-1…1) und Meter je Bildeinheit. Im großen Bild bleibt die Fläche des Kreises scharf (nach.js), sonst verschwimmt das Logo mit dem Hintergrund */
  const stelle = (cam) => {
    const s = (logo.x % UM + UM) % UM, i = Math.max(1, UMRISS.findIndex((u) => u[4] >= s)), a = UMRISS[i - 1], c = UMRISS[i], e = (s - a[4]) / Math.max(1e-6, c[4] - a[4]), P = cam.projectionMatrix.elements;
    const tief = -A_.set(a[0] + (c[0] - a[0]) * e, a[1] + (c[1] - a[1]) * e, logo.y).applyMatrix4(cam.matrixWorldInverse).z;
    A_.applyMatrix4(cam.projectionMatrix);
    bild.set(A_.x, A_.y, tief / P[0], tief / P[5]);
    if (cam === A.B.K) A.B.nach.scharf(A_, logo.z * KREIS / bild.z, logo.z * KREIS / bild.w, tief > 0 ? logo.w : 0);
  };
  o.onBeforeRender = (_, __, cam) => {
    if (cam === A.B.K && A.regie?.frei) setze(cam);
    else logo.set(...FEST, 1);
    stelle(cam);
    m.uniformsNeedUpdate = true;
  };
  w.g.add(o);
}
