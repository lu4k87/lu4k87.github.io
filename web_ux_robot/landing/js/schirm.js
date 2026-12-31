// Bildschirm mit echter Oberfläche: Aufnahme mit durchsichtigem 3D-Fenster (dahinter der Twin live), gedrückte Tasten, laufende Zahlen
import * as THREE from 'three';
import { klemm, misch, nach, stufe, KNOPF } from './hilfe.js';
import { hochladen } from './haeppchen.js';
const V = THREE.Vector3,
  lader = new THREE.TextureLoader(),
  speicher = new Map(),
  leer = new THREE.DataTexture(new Uint8Array([8, 10, 14, 255]), 1, 1);
leer.colorSpace = THREE.SRGBColorSpace;
leer.needsUpdate = true;
const strahl = new THREE.Raycaster(), h2 = new THREE.Vector2(), h3 = new V();
/** Fensterbild laden; Smartphones nehmen die halbe Auflösung (ui/klein), das spart drei Viertel des Grafikspeichers */
export const textur = (A, url) => {
  if (A.handy) url = url.replace(A.basis + 'ui/', A.basis + 'ui/klein/');
  if (!speicher.has(url)) speicher.set(url, lader.loadAsync(url).then(async (t) => {
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 16;
    t.generateMipmaps = true;
    t.premultiplyAlpha = true; // unter durchsichtigen Stellen liegt Grau bis Weiß: Ungewichtet verkleinert ergab das einen hellen Rand am 3D-Fenster
    t.minFilter = THREE.LinearMipmapLinearFilter;
    await hochladen(A.B.R, t);
    return t;
  }));
  return speicher.get(url);
};
const FELDER = 20, ZAHLEN = 6;
export class Schirm {
  /** o: mass [b,h] in m · px [b,h] der Oberfläche · bilder {name: Datei} · start · an {datei, feld:[x,y,b,h]} · blick [x,y,b,h] + kamera (Twin-Kamera) · Die Tiefenunschärfe beginnt immer erst hinter dem Bildschirm (stelleScharf) */
  static async lade(A, o) {
    const s = new Schirm(A, o), N = Object.keys(o.bilder);
    const t = await Promise.all(N.map((n) => textur(A, A.basis + 'ui/' + o.bilder[n] + '.webp')));
    N.forEach((n, i) => {
      s.bilder[n] = t[i];
    });
    if (o.an) s.U.tAn.value = await textur(A, A.basis + 'ui/' + o.an.datei + '.webp');
    if (o.an2) s.U.tAn2.value = await textur(A, A.basis + 'ui/' + o.an2 + '.webp');
    s.setze(o.start || N[0], true);
    return s;
  }
  constructor(A, o) {
    this.A = A;
    this.o = o;
    this.bilder = {};
    const [B, H] = this.px = o.px,
      uv = this.uv = ([x, y, b, h]) => new THREE.Vector4(x / B, 1 - (y + h) / H, b / B, h / H);
    this.U = {
      tA: { value: leer },
      tB: { value: leer },
      tAn: { value: leer },
      tAn2: { value: leer },
      uFg: { value: new Float32Array(FELDER) },
      tTwin: { value: leer },
      tZahl: { value: leer },
      uMisch: { value: 0 },
      uAnFeld: { value: o.an ? uv(o.an.feld) : new THREE.Vector4(0, 0, 1, 1) },
      uBlick: { value: o.blick ? uv(o.blick) : new THREE.Vector4(0, 0, 0, 0) },
      uFeld: { value: Array.from({ length: FELDER }, () => new THREE.Vector4()) },
      uFk: { value: new Float32Array(FELDER) },
      uZr: { value: Array.from({ length: ZAHLEN }, () => new THREE.Vector4()) },
      uZt: { value: Array.from({ length: ZAHLEN }, () => new THREE.Vector4()) },
      uAn: { value: 0 },
      uForm: { value: B / H },
      uKraft: { value: 1 },
      uDunkel: { value: 0 }
    };
    const m = new THREE.MeshPhysicalMaterial({
      color: 0x020304,
      roughness: 0.13,
      metalness: 0,
      specularIntensity: 0.9
    });
    m.emissive.set(0xffffff);
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.U);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vS;').replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvS=uv;'
      );
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec2 vS; uniform sampler2D tA,tB,tAn,tAn2,tTwin,tZahl; uniform float uFg[${FELDER}]; uniform float uMisch,uAn,uKraft,uDunkel,uForm,uFk[${FELDER}]; uniform vec4 uAnFeld,uBlick,uFeld[${FELDER}],uZr[${ZAHLEN}],uZt[${ZAHLEN}];
        /* Oberfläche in vier Teilproben je Bildpunkt aus der nächstfeineren Stufe: Kleine Schrift bleibt lesbar und flimmert nicht.
           Abzug der unscharfen Umgebung: verkleinert wirkt die Schrift knackig statt weich, ab Originalgröße ändert sich nichts */
        vec4 ui(sampler2D t,vec2 p,vec2 a,vec2 b){ vec4 c=.25*(textureGrad(t,p+a+3.*b,a*4.,b*4.)+textureGrad(t,p-a-3.*b,a*4.,b*4.)+textureGrad(t,p+3.*a-b,a*4.,b*4.)+textureGrad(t,p-3.*a+b,a*4.,b*4.)); return clamp(c+(c-textureGrad(t,p,a*15.,b*15.))*.75,0.,1.); }
        /* Oberfläche über dem 3D-Fenster; die Deckung steckt schon in der Farbe (premultiplyAlpha, vor der sRGB-Umrechnung: daher der Exponent) */
        vec3 ueber(vec3 t,vec4 u){ return t*(1.-u.a)+u.rgb*pow(max(u.a,.4),-1.2); }
        float drin(vec4 r,vec2 p){ vec2 q=(p-r.xy)/max(r.zw,vec2(1e-6)); vec2 w=fwidth(p)/max(r.zw,vec2(1e-6))*.5; vec2 a=smoothstep(-w,w,q)*(1.-smoothstep(1.-w,1.+w,q)); return a.x*a.y*step(1e-5,r.z); }
        float sekt(vec4 r,vec2 p,float form){ vec2 q=(p-r.xy)*vec2(form,1.); float l=length(q),w=fwidth(l); float a=(1.-smoothstep(-r.z-w,-r.z+w,l)); vec2 e=r.w<.5?vec2(1.,0.):r.w<1.5?vec2(0.,1.):r.w<2.5?vec2(-1.,0.):vec2(0.,-1.); return a*step(.7071*l,dot(q,e)); }`)
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectSpecular/=1.+reflectedLight.indirectSpecular/.018; reflectedLight.directSpecular/=1.+reflectedLight.directSpecular/.08;') // entspiegelt: ein Schimmer, kein heller Streifen
        .replace('#include <emissivemap_fragment>', `{ vec2 da=dFdx(vS)*.125,db=dFdy(vS)*.125; vec4 u=ui(tA,vS,da,db); if(uMisch>0.) u=mix(u,ui(tB,vS,da,db),uMisch); vec3 tw=vec3(.004,.008,.016); if(uBlick.z>0.){ vec2 q=(vS-uBlick.xy)/uBlick.zw; tw=min(texture2D(tTwin,clamp(q,0.,1.)).rgb*1.12,vec3(1.)); } vec3 c=ueber(tw,u);
          float f=0.,g2=0.; for(int i=0;i<${FELDER};i++){ if(uFk[i]<=0.) continue; float d=(uFeld[i].z<0.?sekt(uFeld[i],vS,uForm):drin(uFeld[i],vS))*uFk[i]; if(d>f){ f=d; g2=uFg[i]; } } if(f>0.) { vec2 q=(vS-uAnFeld.xy)/uAnFeld.zw; vec2 qa=da/uAnFeld.zw,qb=db/uAnFeld.zw; vec4 an=mix(ui(tAn,q,qa,qb),ui(tAn2,q,qa,qb),g2); c=mix(c,ueber(tw,an),f); }
          for(int i=0;i<${ZAHLEN};i++){ float d=drin(uZr[i],vS); if(d>0.){ vec4 z=texture2D(tZahl,uZt[i].xy+(vS-uZr[i].xy)/uZr[i].zw*uZt[i].zw); c=mix(c,z.rgb,d*z.a); } }
          float an=smoothstep(0.,.35,uAn*1.35-abs(vS.y-.5)*.9)*smoothstep(0.,.12,uAn); totalEmissiveRadiance=c*uKraft*an*(1.-uDunkel); }`);
    };
    m.customProgramCacheKey = () => 'schirm';
    const g = new THREE.PlaneGeometry(o.mass[0], o.mass[1]);
    g.rotateX(Math.PI / 2);
    this.m = new THREE.Mesh(g, m);
    this.m.userData.ohneBau = true;
    this.m.receiveShadow = false;
    this.k = 0;
    this.nun = null;
    this.fk = new Float32Array(FELDER);
    this.tasten = new Map();
    this.zahlen = [];
    this.zt = 0;
  }
  setze(n, hart) {
    if (n === this.nun) return;
    const t = this.bilder[n];
    if (!t) return;
    this.nun = n;
    if (hart) {
      this.U.tA.value = this.U.tB.value = t;
      this.U.uMisch.value = 0;
      this.misch = false;
      return;
    }
    if (this.U.uMisch.value > 0.5) this.U.tA.value = this.U.tB.value;
    this.U.tB.value = t;
    this.U.uMisch.value = 0;
    this.misch = true;
    if (this.o.blicke) {
      const b = this.o.blicke[n];
      this.U.uBlick.value = b ? this.uv(b) : new THREE.Vector4();
    }
  }
  /** Taste (Rechteck in px) gedrückt: k 0…1 */
  taste(n, rect, sektor) {
    const i = this.tasten.size, U = this.U.uFeld.value[i];
    this.tasten.set(n, { i, k: 0, soll: 0, rect });
    sektor
      ? U.set(sektor[0] / this.px[0], 1 - sektor[1] / this.px[1], -sektor[2] / this.px[1], sektor[3])
      : U.copy(this.uv(rect));
    return this;
  }
  druck(n, k, zwei = 0) {
    const t = this.tasten.get(n);
    if (t) {
      t.soll = k;
      this.U.uFg.value[t.i] = zwei;
    }
  }
  /** laufende Beschriftung: rect in px, zeichne(ctx, b, h) liefert false, wenn sich nichts geändert hat */
  zahl(rect, zeichne) {
    if (!this.lw) {
      const c = this.lw = document.createElement('canvas');
      c.width = 1024;
      c.height = 512;
      this.cx = c.getContext('2d', { willReadFrequently: true });
      const t = this.U.tZahl.value = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      this.zy = 0;
    }
    const f = 2, b = Math.ceil(rect[2] * f), h = Math.ceil(rect[3] * f), y = this.zy;
    this.zy += h + 6;
    const i = this.zahlen.length;
    this.zahlen.push({ zeichne, y, b, h, f });
    this.U.uZr.value[i].copy(this.uv(rect));
    this.U.uZt.value[i].set(0, 1 - (y + h) / 512, b / 1024, h / 512);
  }
  zeichneZahlen() {
    let neu = false;
    for (const z of this.zahlen) {
      this.cx.save();
      this.cx.translate(0, z.y);
      this.cx.beginPath();
      this.cx.rect(0, 0, z.b, z.h);
      this.cx.clip();
      this.cx.scale(z.f, z.f);
      if (z.zeichne(this.cx, z.b / z.f, z.h / z.f) !== false) neu = true;
      this.cx.restore();
    }
    if (neu) this.U.tZahl.value.needsUpdate = true;
  }
  /** je Bild: an = Einschaltgrad 0…1 */
  bild(dt, an) {
    const U = this.U;
    this.m.visible = an > 0.004;
    if (!this.m.visible) return;
    U.uAn.value = an;
    U.uKraft.value = 1.02;
    this.stelleScharf(an);
    if (this.misch) {
      U.uMisch.value = Math.min(1, U.uMisch.value + dt * 4.5);
      if (U.uMisch.value >= 1) {
        U.tA.value = U.tB.value;
        U.uMisch.value = 0;
        this.misch = false;
      }
    }
    for (const t of this.tasten.values()) {
      t.k = nach(t.k, t.soll, t.soll > t.k ? 40 : 14, dt);
      U.uFk.value[t.i] = t.k < 0.004 ? 0 : t.k;
    }
    if (U.uBlick.value.z > 0) {
      const w = U.uBlick.value;
      U.tTwin.value = this.A.twin.bild(this.o.kamera || 'ui', w.z * this.px[0] / (w.w * this.px[1]));
    }
    this.zt -= dt;
    if (this.zahlen.length && this.zt < 0) {
      this.zt = 0.07;
      this.zeichneZahlen();
    }
  }
  /** Schärfepunkt bis hinter die fernste Ecke schieben: Ein fester Abstand passt nicht mehr, sobald der Nutzer zoomt oder dreht */
  stelleScharf(an) {
    const { K, nach: N } = this.A.B, [b, h] = this.px;
    let tief = 0;
    for (const x of [0, b]) for (const y of [0, h]) tief = Math.max(tief, -this.punkt(x, y, h3).applyMatrix4(K.matrixWorldInverse).z);
    N.fokus = Math.max(N.fokus, misch(N.fokus, tief + 0.02, an));
  }
  /** Weltpunkt eines Oberflächen-Pixels */
  punkt(x, y, aus = new V()) {
    const [b, h] = this.o.mass;
    return this.m.localToWorld(aus.set((x / this.px[0] - 0.5) * b, -0.0008, (0.5 - y / this.px[1]) * h));
  }
  /** Bildschirmpunkt (clientX/Y) → Oberflächen-Pixel oder null */
  treffer(ex, ey) {
    const R = this.A.regie;
    h2.set(ex / innerWidth * 2 - 1, 1 - ey / R.Hv * 2);
    strahl.setFromCamera(h2, this.A.B.K);
    const t = strahl.intersectObject(this.m, false)[0];
    return t ? [t.uv.x * this.px[0], (1 - t.uv.y) * this.px[1]] : null;
  }
  /** Klick auf den Bildschirm: Kamera fährt gerade davor, noch ein Klick (oder Escape) zurück – wie bei den Live-Fenstern (fenster.js).
   *  mass = Bildschirm samt Rahmen in m. Liefert klick/ueber für das Kapitel; der Knopf an der Ecke gilt auch für Tastatur und Vorleser */
  lupe(k, mass) {
    const R = this.A.regie, W = document.documentElement, da = () => this.m.visible && this.U.uAn.value > 0.6, p = new V(),
      ziel = { m: this.m, mass, um: (an) => {
        G.b.setAttribute('aria-expanded', an);
        W.classList.toggle('nah', an);
      } },
      um = () => {
        R.vorFlaeche(R.nah === ziel ? null : ziel);
        this.A.schmutz = true;
      },
      G = this.A.griffe.neu({
        kap: k,
        name: ['Bildschirm vergrößern', 'Enlarge screen'],
        art: 'knopf lupe',
        zeichen: KNOPF,
        mass: 40,
        klick: um,
        an: da,
        ort: () => this.m.localToWorld(p.set(mass[0] / 2, 0, mass[1] / 2))
      });
    G.b.setAttribute('aria-expanded', 'false');
    G.b.dataset.auditIgnore = ''; /* liegt auf der festen Bühne, der Text läuft schmal darunter durch */
    return { klick: (e) => { if (da() && this.treffer(e.clientX, e.clientY)) um(); }, ueber: (e) => da() && !!this.treffer(e.clientX, e.clientY) };
  }
  /** Tasten des Bildschirms als echte Knöpfe über dem 3D-Bild (Maus, Finger, Tastatur) */
  knoepfe(k, liste, doppelt = false) {
    return liste.map(({ n, name, rect, halt, klick, an }) => {
      const p = new V(), c = [rect[0] + rect[2] / 2, rect[1] + rect[3] / 2];
      const G = this.A.griffe.neu({
        kap: k,
        name,
        art: 'leer feld',
        mass: 44,
        doppelt,
        halt,
        klick,
        an: () => this.m.visible && this.U.uAn.value > 0.6 && (!an || an()),
        ort: () => {
          this.punkt(c[0], c[1], p);
          const a = this.A.griffe.px(this.punkt(rect[0], c[1], h3)),
            b = this.A.griffe.px(this.punkt(rect[0] + rect[2], c[1], h3)),
            g = klemm(Math.hypot(a.x - b.x, a.y - b.y), 24, 160);
          if (Math.abs(g - (G.g || 0)) > 1.5) {
            const o = this.A.griffe.px(this.punkt(c[0], rect[1], h3)),
              u = this.A.griffe.px(this.punkt(c[0], rect[1] + rect[3], h3));
            G.g = g;
            G.b.style.setProperty('--mass', g.toFixed(0) + 'px');
            G.b.style.setProperty('--hoch', klemm(Math.hypot(o.x - u.x, o.y - u.y), 24, 160).toFixed(0) + 'px');
          }
          return p;
        }
      });
      G.n = n;
      return G;
    });
  }
}
// Schrift der echten Oberfläche: die Seite selbst nutzt sie nicht, also hier laden; danach jede Zahl einmal neu zeichnen
let schriftDa = false;
document.fonts?.load('500 14px "JetBrains Mono"').then(() => { schriftDa = true; }, () => null);
/** Zahl wie in der Oberfläche: rechtsbündig oder mittig, Festbreite */
export const zahlenfeld = (hole, o = {}) => {
  let alt = '', mit = false;
  return (c, b, h) => {
    const t = hole();
    if (t === alt && mit === schriftDa) return false;
    alt = t;
    mit = schriftDa;
    c.clearRect(0, 0, b, h);
    if (o.grund) {
      c.fillStyle = o.grund;
      c.fillRect(0, 0, b, h);
    }
    c.font = `${o.fett || 500} ${o.gross || 14}px "JetBrains Mono"`;
    c.fillStyle = o.farbe || '#e8f1fb';
    c.textAlign = o.aus || 'left';
    c.textBaseline = 'middle';
    c.fillText(t, o.aus === 'right' ? b : o.aus === 'center' ? b / 2 : 0, h / 2 + 0.5);
  };
};
