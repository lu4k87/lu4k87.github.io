// Vom Ladebildschirm zum Deckblatt (User 2026-12-30, Vorschau „Übergang von der Ladeseite zum Deckblatt“, Start:B, „etwas langsamer und flüssig“): Der Druck auf die Taste schickt eine Welle durch den Boden.
// Säule für Säule leuchtet am Rand auf, zieht sich zusammen und gibt das Labor frei. Der Arm steht dabei still in der Mitte: Film und Bühne zeigen ihn in derselben Haltung aus derselben Kamera (js/filmlage.js), so ist nie ein zweiter zu sehen.
// Erst danach fährt die Kamera in die Ansicht des Deckblatts. Schmal, ohne Film oder mit weniger Bewegung blendet der Ladebildschirm einfach aus (css/laden.css)
import * as THREE from 'three';
import { RUHIG, klemm, misch, sanft } from './hilfe.js';
import { ik } from './arm.js';
import { AB, SCHRITT, BRENNWEITE, HOEHE, VERSATZ, TASTE, LAGEN } from './filmlage.js';
const V = THREE.Vector3, W = document.documentElement;
/** Sekunden ab dem Loslassen der Taste: Welle ist durch, so lange bleibt der Arm stehen · die drei Teile erscheinen auf dem Tisch · Kamerafahrt · Kameras und Kabel bauen sich am Greifer an · Beginn der Schrift */
const WELLE = 2.15, TEILE = 0.55, FLUG = [1.7, 4.1], HALTER = [2.4, 3.8], SCHRIFT = 2.1;
const zwischen = (t, [a, b]) => sanft(klemm((t - a) / (b - a)));
const BILD = `uniform sampler2D uFilm, uArm; uniform mat4 uZurueck; uniform vec3 uAuge, uLicht; uniform vec2 uGross, uTaste; uniform vec4 uRahmen; uniform float uT; in vec2 vP; out vec4 aus;
const float ABSTAND = .082; // wie in tools/landing/saeulenfeld.js
float zufall(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float s3(float x){ x=clamp(x,0.,1.); return x*x*x*(x*(x*6.-15.)+10.); }
/* Säule an dieser Stelle: Mitte und Lage darin (0 = Rand, 1 = Mitte) */
vec3 saeule(vec2 p){
  float hz=ABSTAND*.866, j0=floor(p.y/hz), d=1e9; vec2 m=vec2(0.);
  for(float k=0.;k<2.;k++){ float j=j0+k, v=mod(j,2.)*.5; vec2 c=vec2((floor(p.x/ABSTAND-v+.5)+v)*ABSTAND,j*hz); float e=dot(p-c,p-c); if(e<d){ d=e; m=c; } }
  vec2 q=abs(p-m); return vec3(m,1.-max(q.x,q.x*.5+q.y*.866)/(ABSTAND*.5));
}
void main(){
  vec2 px=vec2(vP.x,1.-vP.y)*uGross, uv=(px-uRahmen.xy)/uRahmen.zw; vec3 f=texture(uFilm,vec2(uv.x,1.-uv.y)).rgb;
  vec4 a=uZurueck*vec4(vP*2.-1.,.5,1.); vec3 s=normalize(a.xyz/a.w-uAuge); float l=min(s.z<-.012?(-.02-uAuge.z)/s.z:60.,60.);
  vec2 p=uAuge.xy+s.xy*l; vec3 z=saeule(p);
  float d=length(z.xy-uTaste), t=(uT-1.4*(1.-exp(-d/1.15))-.07*zufall(floor(z.xy*97.+.5)))/.68, w=1.-s3(t), breit=fwidth(z.z)*.7+.004, rand=(z.z-(1.-w))/.12,
    film=t<=0.?1.:t>=1.?0.:smoothstep(-breit,breit,z.z-(1.-w)), glut=exp(-rand*rand)*smoothstep(0.,.25,t)*(1.-smoothstep(.5,1.,t)), vor=exp(-pow((t+.05)/.24,2.))*(1.-smoothstep(0.,.3,z.z))*.45, nah=1.-smoothstep(2.2,5.5,l);
  /* weit hinten sind die Säulen kleiner als ein Bildpunkt: dort nur weich blenden */
  film=mix(1.-smoothstep(0.,1.,t),film,nah);
  /* Der Arm wechselt unbemerkt in die Bühne und bleibt vor der Welle */
  aus=vec4(mix(f,uLicht,clamp((glut*.75+vor)*nah,0.,1.)),max(film,glut*nah*.6)*(1.-texture(uArm,vP).r*smoothstep(.02,.35,uT)));
}`;
export class Uebergang {
  constructor(A, film) {
    this.A = A;
    this.film = film;
    this.t = -1; // Sekunden seit dem Loslassen der Taste, vorher -1
    this.an = false; // Welle läuft oder ist vorbereitet; sonst blendet der Ladebildschirm einfach aus
    this.halter = 1; // so weit stehen Kameras und Kabel am Greifer
  }
  /** Der Arm steht schon da und baut sich nicht erst auf */
  get steht() { return this.an || this.war; }
  /** Netze des Arms ohne Kameras und Kabel: Sie halten die Welle hinter ihm */
  merke(arm) { arm.traverse((o) => o.isMesh && o.layers.enable(9)); }
  /** Alles geladen: einige Bilder unsichtbar zeichnen. Ohne das stand der Übergang beim ersten Bild der Bühne bis zu 0,2 s still */
  async waerme(schritt) {
    if (RUHIG || !this.A.regie.quer) return;
    await this.A.B.probebild(() => this.A.laeuft);
    for (let i = 0; i < 6 && !this.A.laeuft; i++) {
      await new Promise((r) => setTimeout(r, 50));
      if (!this.A.laeuft) schritt(1e-3);
    }
  }
  /** Klick, der Arm drückt: Die Schrift geht, kurz vor dem Loslassen läuft die Bühne hinter dem Film schon mit */
  vorlauf(schritt) {
    if (!this.A.regie.quer || !this.A.alles) return;
    this.an = true;
    W.classList.add('welle');
    let vor = 0;
    this.schritt = schritt;
    const bild = (ms) => {
      if (this.A.laeuft) return;
      if (this.film.imStueck?.[1] > 0.9) schritt(vor ? Math.min((ms - vor) / 1000, 0.05) : 1e-3);
      vor = ms;
      requestAnimationFrame(bild);
    };
    requestAnimationFrame(bild);
  }
  /** Der Arm lässt die Taste los → ms, nach denen die Schrift des Deckblatts beginnt (undefined = wie ohne Welle) */
  beginne() {
    if (!this.an) return;
    if (!(this.film.imStueck?.[1] > AB - 0.1) || this.film.druck.readyState < 2) { // Film hängt oder zweiter Klick
      this.schluss();
      return;
    }
    this.t = 0;
    try {
      this.schritt(1e-3); // der Film liegt als Bild in der Bühne, bevor der Ladebildschirm weicht
    } catch { // ein Fehler beim Zeichnen darf den Start nicht aufhalten, das nächste Bild meldet ihn erneut
      this.schluss();
      return;
    }
    this.ab = 0;
    W.classList.add('frei');
    return SCHRIFT * 1000;
  }
  schluss() {
    this.war = this.t > 0;
    this.an = false;
    this.halter = 1;
    W.classList.remove('welle', 'frei');
    if (!this.wand) return;
    this.maske.dispose();
    this.u.uFilm.value.dispose();
    this.wand.children[0].material.dispose();
    this.wand = null;
  }
  /** Kamera und Gelenke im gezeigten Bild des Films; danach bleibt die letzte Lage */
  lage() {
    if (this.t < 1.5 || !this.jetzt) {
      const [platz, s] = this.film.imStueck || [], L = LAGEN[platz];
      if (!L) return null;
      const x = klemm((s - AB) / SCHRITT, 0, L.length - 1.001), i = Math.floor(x);
      this.jetzt = L[i].map((a, n) => misch(a, L[i + 1][n], x - i));
    }
    return this.jetzt;
  }
  /** vor der Führung des Arms: Er steht wie im Film, danach fährt er aus dieser Haltung von selbst weiter */
  arm(dt) {
    const { A } = this, { F } = A;
    if (!this.an) return;
    if (this.t < TEILE) for (const t of Object.values(A.teile)) t.da = -dt * 2.2; // sonst stünden sie in der Taste
    if (this.t > WELLE || A.akt || F.eigen || !this.lage()) return;
    F.eigen = () => {
      if (this.an && this.t < WELLE && !A.akt) return this.lage().slice(7);
      F.eigen = null;
      /* Drehung des Greifers übernehmen, sonst drehte er sich im nächsten Bild zurück */
      const a = ik(F.p, F.q, 0)[5], w = (F.q[5] - a) / ((ik(F.p, F.q, 0.1)[5] - a) / 0.1);
      F.w = F.zw = Math.atan2(Math.sin(w), Math.cos(w));
      return null;
    };
  }
  /** nach der Regie: von der Kamera des Films zur Ansicht, die sie gerade will */
  kamera() {
    if (!this.an) return;
    if (this.t >= 0) this.t = (performance.now() - (this.ab ||= performance.now())) / 1000; // echte Uhr ab dem ersten Bild: bleibt auch bei wenigen Bildern im Takt der Schrift
    if (this.t > FLUG[1]) return this.schluss();
    const L = this.lage(), K = this.A.B.K, o = this.film.druck.getBoundingClientRect();
    if (!L) return;
    this.halter = this.t < 0 ? 0 : zwischen(this.t, HALTER);
    const k = this.t < 0 ? 0 : zwischen(this.t, FLUG), E = K.projectionMatrix.elements, p = K.position, h = o.width * HOEHE, w = Math.atan2(L[1], L[0]), weit = Math.atan2(p.y, p.x) - w,
      wk = w + Math.atan2(Math.sin(weit), Math.cos(weit)) * k, r = misch(Math.hypot(L[0], L[1]), Math.hypot(p.x, p.y), k);
    this.rahmen = [o.left, o.top, o.width, o.height];
    p.set(Math.cos(wk) * r, Math.sin(wk) * r, misch(L[2], p.z, k));
    K.quaternion.copy((this.q ||= new THREE.Quaternion()).set(L[3], L[4], L[5], L[6]).slerp(K.quaternion, k));
    /* derselbe Ausschnitt wie der Film im Fenster: Brennweite im Verhältnis, Bildmitte gerade */
    for (const [i, soll] of [[0, BRENNWEITE * h / innerWidth], [5, BRENNWEITE * h / innerHeight]]) E[i] = soll * (E[i] / soll) ** k;
    E[8] = misch(1 - 2 * (o.left + o.width / 2) / innerWidth, E[8], k);
    E[9] = misch(2 * (o.top + h * (0.5 - VERSATZ)) / innerHeight - 1, E[9], k);
    K.projectionMatrixInverse.copy(K.projectionMatrix).invert();
    K.updateMatrixWorld();
  }
  baue() {
    const n = (value) => ({ value }), film = new THREE.VideoTexture(this.film.druck), li = new THREE.Color(getComputedStyle(W).getPropertyValue('--akzent').trim()).convertLinearToSRGB();
    film.colorSpace = THREE.NoColorSpace; // Farben unverändert durchreichen
    this.maske = new THREE.WebGLRenderTarget(4, 4, { samples: 4 });
    this.weiss ||= new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    this.blick ||= Object.assign(new THREE.PerspectiveCamera(), { matrixAutoUpdate: false, matrixWorldAutoUpdate: false });
    this.blick.layers.set(9);
    this.u = { uFilm: n(film), uArm: n(this.maske.texture), uZurueck: n(new THREE.Matrix4()), uAuge: n(new V()), uLicht: n(new V(li.r, li.g, li.b)), uGross: n(new THREE.Vector2()), uTaste: n(new THREE.Vector2(...TASTE)), uRahmen: n(new THREE.Vector4()), uT: n(0) };
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)), m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, uniforms: this.u, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fragmentShader: BILD,
      vertexShader: 'out vec2 vP; void main(){ vP=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }'
    }));
    m.frustumCulled = false;
    m.layers.set(9); // this.blick sieht nur diese Ebene
    this.wand = new THREE.Scene();
    this.wand.add(m);
  }
  /** nach der Bühne: Der Film liegt als Bild über ihr, die Welle nimmt ihn weg. Nichts davon ist zu sehen, solange der Ladebildschirm steht: Dann wärmt es nur vor, auch wenn der Film noch lädt */
  male() {
    if (this.A.laeuft ? !this.an || this.t > WELLE + 0.1 : RUHIG || !this.A.regie.quer) return;
    const da = this.film.druck.readyState > 1;
    if (this.A.laeuft && !da) return;
    if (!this.wand) this.baue();
    if (da) this.u.uFilm.value.needsUpdate = true; // nicht auf die Meldung des Browsers warten: Unter Last kam sie zu spät, das erste Bild der Welle war schwarz
    const { u, blick, maske } = this, { R, K, S } = this.A.B, au = R.shadowMap.autoUpdate, ac = R.autoClear, alpha = R.getClearAlpha(), g = R.getDrawingBufferSize(new THREE.Vector2()), grund = S.background;
    if (maske.width !== g.x || maske.height !== g.y) maske.setSize(g.x, g.y);
    blick.matrixWorld.copy(K.matrixWorld);
    blick.matrixWorldInverse.copy(K.matrixWorldInverse);
    blick.projectionMatrix.copy(K.projectionMatrix);
    blick.projectionMatrixInverse.copy(K.projectionMatrixInverse);
    R.shadowMap.autoUpdate = false;
    S.background = null;
    S.overrideMaterial = this.weiss;
    R.setClearColor(0, 0);
    R.setRenderTarget(maske);
    R.clear();
    R.render(S, blick);
    S.overrideMaterial = null;
    S.background = grund;
    R.setClearAlpha(alpha);
    u.uZurueck.value.multiplyMatrices(K.matrixWorld, K.projectionMatrixInverse);
    u.uAuge.value.copy(K.position);
    u.uGross.value.set(innerWidth, innerHeight);
    if (this.rahmen) u.uRahmen.value.set(...this.rahmen);
    u.uT.value = Math.max(0, this.t);
    R.autoClear = false;
    R.setRenderTarget(null);
    R.render(this.wand, blick);
    R.autoClear = ac;
    R.shadowMap.autoUpdate = au;
  }
}
