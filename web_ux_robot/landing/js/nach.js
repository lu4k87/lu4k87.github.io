// Nachbearbeitung: Mehrfachabtastung → Tiefenunschärfe (nur hinter dem Schärfepunkt) → Glühen → Tonwert, Vignette, Korn
import * as THREE from 'three';
const VS = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }';
const S = (uniforms, fragmentShader, x = {}) => new THREE.ShaderMaterial({
  uniforms,
  vertexShader: VS,
  fragmentShader,
  depthTest: false,
  depthWrite: false,
  toneMapped: false,
  ...x
});
export class Nach {
  constructor(R) {
    this.R = R;
    const T = (o = {}) => new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
    this.szene = T({ samples: 4, depthBuffer: true });
    this.szene.depthTexture = new THREE.DepthTexture(8, 8, THREE.UnsignedIntType);
    this.halb = T();
    this.weich = T();
    this.glatt = T();
    this.kette = Array.from({ length: 6 }, () => T());
    this.auf = Array.from({ length: 5 }, () => T());
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.sz = new THREE.Scene().add(this.quad);
    this.ok = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    /** Ellipse im Bild (Mitte, Halbmesser 0…1), die trotz Tiefenunschärfe scharf bleibt, und wie stark */
    const klar = { klar: { value: new THREE.Vector4(0, 0, 1, 1) }, klarA: { value: 0 } };
    this.klar = klar;
    this.klarNeu = 0;
    this.mHalb = S(
      {
        ...klar,
        t: { value: null },
        d: { value: null },
        nf: { value: new THREE.Vector2() },
        fokus: { value: 1 },
        blende: { value: 0 },
        maxc: { value: 0.012 },
        px: { value: new THREE.Vector2() }
      },
      `varying vec2 u; uniform sampler2D t,d; uniform vec2 nf,px; uniform float fokus,blende,maxc; uniform vec4 klar; uniform float klarA; float weichheit(vec2 a){ return 1.-klarA*(1.-smoothstep(1.04,1.3,length((a-klar.xy)/klar.zw))); }
      float tiefe(vec2 a){ float z=texture2D(d,a).r; return nf.x*nf.y/(nf.y-z*(nf.y-nf.x)); }
      void main(){ vec3 c=vec3(0.); float w=0.; for(int i=0;i<4;i++){ vec2 a=u+px*(vec2(i&1,i>>1)-.5); vec3 s=min(texture2D(t,a).rgb,vec3(14.)); float g=1./(1.+max(s.r,max(s.g,s.b))*.35); c+=s*g; w+=g; } float z=tiefe(u); float k=clamp(weichheit(u)*blende*(z-fokus)/max(z,.01),0.,maxc); gl_FragColor=vec4(c/w,k); }`);
    this.mDof = S(
      { t: { value: null }, seite: { value: 1 }, maxc: { value: 0.012 } },
      `varying vec2 u; uniform sampler2D t; uniform float seite,maxc;
      void main(){ vec4 m=texture2D(t,u); vec3 c=m.rgb; float w=1.; ivec2 g=ivec2(gl_FragCoord.xy)&3; float a0=float(((g.x+4*g.y)*7)&15)*.392699;
        for(int i=0;i<44;i++){ float r=sqrt((float(i)+.5)/44.)*maxc; float a=float(i)*2.39996+a0; vec2 o=vec2(cos(a)/seite,sin(a))*r; vec4 s=texture2D(t,u+o); float k=s.a; if(k>m.a) k=clamp(k,0.,m.a*2.); float g=smoothstep(r-maxc*.07,r+maxc*.07,k); c+=mix(c/w,s.rgb,g); w+=1.; } gl_FragColor=vec4(c/w,m.a); }`);
    /* Drehung der Abtastung wiederholt sich alle 4 Bildpunkte; dieses Fenster mittelt genau darüber: kein Korn, das bei Bewegung krabbelt */
    this.mGlatt = S(
      { t: { value: null }, px: { value: new THREE.Vector2() } },
      `varying vec2 u; uniform sampler2D t; uniform vec2 px;
      void main(){ vec4 m=texture2D(t,u); vec3 c=vec3(0.); float w=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec4 s=texture2D(t,u+px*vec2(x,y)*1.3333); float g=(x==0?1.:1.5)*(y==0?1.:1.5)*(clamp(s.a/max(m.a,1e-5),0.,1.)+1e-3); c+=s.rgb*g; w+=g; } gl_FragColor=vec4(c/w,m.a); }`);
    this.mAb = S(
      { t: { value: null }, px: { value: new THREE.Vector2() }, schwelle: { value: 0 } },
      `varying vec2 u; uniform sampler2D t; uniform vec2 px; uniform float schwelle;
      vec3 h(float x,float y){ vec3 c=min(texture2D(t,u+px*vec2(x,y)).rgb,vec3(12.)); if(schwelle>0.){ float l=max(c.r,max(c.g,c.b)); c*=max(l-schwelle,0.)/max(l,1e-4); } return c; }
      void main(){ vec3 a=h(-1.,-1.)+h(1.,-1.)+h(-1.,1.)+h(1.,1.); vec3 b=h(-2.,-2.)+h(2.,-2.)+h(-2.,2.)+h(2.,2.); vec3 c=h(0.,-2.)+h(-2.,0.)+h(2.,0.)+h(0.,2.); gl_FragColor=vec4(a*.125+b*.03125+c*.0625+h(0.,0.)*.125,1.); }`);
    this.mAuf = S(
      { t: { value: null }, k: { value: null }, px: { value: new THREE.Vector2() }, r: { value: 1 } },
      `varying vec2 u; uniform sampler2D t,k; uniform vec2 px; uniform float r;
      void main(){ vec3 c=vec3(0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ float w=float((2-abs(x))*(2-abs(y)))/16.; c+=texture2D(t,u+px*vec2(x,y)*r).rgb*w; } gl_FragColor=vec4(c+texture2D(k,u).rgb,1.); }`);
    this.mEnde = S(
      {
        ...klar,
        t: { value: null },
        w: { value: null },
        b: { value: null },
        d: { value: null },
        nf: { value: new THREE.Vector2() },
        fokus: { value: 1 },
        blende: { value: 0 },
        maxc: { value: 0.012 },
        glueh: { value: 0.1 },
        vig: { value: 0.3 },
        korn: { value: 0.02 },
        zeit: { value: 0 },
        rot: { value: 0 },
        blass: { value: 0 },
        abd: { value: new THREE.Color() }
      },
      `varying vec2 u; uniform sampler2D t,w,b,d; uniform vec2 nf; uniform float fokus,blende,maxc,glueh,vig,korn,zeit,rot,blass; uniform vec3 abd; uniform vec4 klar; uniform float klarA; float weichheit(vec2 a){ return 1.-klarA*(1.-smoothstep(1.04,1.3,length((a-klar.xy)/klar.zw))); }
      float tiefe(vec2 a){ float z=texture2D(d,a).r; return nf.x*nf.y/(nf.y-z*(nf.y-nf.x)); }
      float scharf(vec2 a){ float z=tiefe(a); return smoothstep(.0006,.0026,clamp(weichheit(a)*blende*(z-fokus)/max(z,.01),0.,maxc)); } /* über Nachbarn gemittelt: Kanten zwischen scharf und unscharf bleiben glatt */
      void main(){ vec3 c=texture2D(t,u).rgb; vec4 q=texture2D(w,u); if(blende>0.){ vec2 p=.75/vec2(textureSize(t,0)); float m=scharf(u)*.2; for(int i=0;i<4;i++) m+=scharf(u+p*(vec2(i&1,i>>1)*2.-1.))*.2; c=mix(c,q.rgb,m); } c+=texture2D(b,u).rgb*glueh;
        vec2 e=u-.5; float v=1.-vig*smoothstep(.12,.62,dot(e,e)*1.6); c*=v; c=mix(c,vec3(c.r*.9+.10*rot,c.g*.55,c.b*.55),rot*smoothstep(.10,.42,dot(e,e))); c=mix(c,abd,blass); gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        float n=fract(sin(dot(gl_FragCoord.xy+fract(zeit)*61.7,vec2(12.9898,78.233)))*43758.5453)-.5; gl_FragColor.rgb+=n*korn; }`, {
      toneMapped: true
    });
    this.blende = 0;
    this.fokus = 1;
    this.glueh = 0.1;
    this.vig = 0.32;
    this.fahrt = 0; // 0…1: Kamera wechselt gerade das Kapitel (regie.js)
    this.korn = 0.016;
    this.rot = 0;
    this.dof = true;
    this.schwelle = 1.0;
  }
  /** Fläche um m (Bildeinheiten -1…1, Halbmesser a, b) in diesem Bild scharf halten; jedes Bild neu, sonst gälte sie auch in Kapiteln ohne Laborwand */
  scharf(m, a, b, stark) {
    this.klar.klar.value.set(m.x / 2 + 0.5, m.y / 2 + 0.5, Math.max(1e-4, a / 2), Math.max(1e-4, b / 2));
    this.klarNeu = stark;
  }
  masse(w, h) {
    this.w = w;
    this.h = h;
    this.szene.setSize(w, h);
    this.halb.setSize(w >> 1, h >> 1);
    this.weich.setSize(w >> 1, h >> 1);
    this.glatt.setSize(w >> 1, h >> 1);
    this.kette.forEach((k, i) => k.setSize(Math.max(2, w >> (i + 2)), Math.max(2, h >> (i + 2))));
    this.auf.forEach((k, i) => k.setSize(Math.max(2, w >> (i + 2)), Math.max(2, h >> (i + 2))));
  }
  lauf(m, ziel) {
    this.quad.material = m;
    this.R.setRenderTarget(ziel);
    this.R.render(this.sz, this.ok);
  }
  fertig(kam, zeit) {
    const { R, w, h } = this, unscharf = this.dof && this.blende > 1e-4;
    R.shadowMap.autoUpdate = false;
    const H = this.mHalb.uniforms, E = this.mEnde.uniforms;
    this.klar.klarA.value = this.klarNeu;
    this.klarNeu = 0;
    for (const q of [H, E]) {
      q.d.value = this.szene.depthTexture;
      q.nf.value.set(kam.near, kam.far);
      q.fokus.value = this.fokus;
      q.blende.value = unscharf ? this.blende : 0;
    }
    H.t.value = this.szene.texture;
    H.px.value.set(1 / w, 1 / h);
    this.lauf(this.mHalb, this.halb);
    if (unscharf) {
      const D = this.mDof.uniforms;
      D.t.value = this.halb.texture;
      D.seite.value = w / h;
      this.lauf(this.mDof, this.weich);
      this.mGlatt.uniforms.t.value = this.weich.texture;
      this.mGlatt.uniforms.px.value.set(1 / this.weich.width, 1 / this.weich.height);
      this.lauf(this.mGlatt, this.glatt);
    }
    let q = this.halb;
    const A = this.mAb.uniforms;
    this.kette.forEach((k, i) => {
      A.t.value = q.texture;
      A.px.value.set(1 / q.width, 1 / q.height);
      A.schwelle.value = i ? 0 : this.schwelle;
      this.lauf(this.mAb, k);
      q = k;
    });
    const U = this.mAuf.uniforms;
    for (let i = 4; i >= 0; i--) {
      U.t.value = q.texture;
      U.k.value = this.kette[i].texture;
      U.px.value.set(1 / q.width, 1 / q.height);
      this.lauf(this.mAuf, this.auf[i]);
      q = this.auf[i];
    }
    E.t.value = this.szene.texture;
    E.w.value = unscharf ? this.glatt.texture : this.halb.texture;
    E.b.value = this.auf[0].texture;
    E.glueh.value = this.glueh;
    E.vig.value = this.vig + 0.14 * this.fahrt;
    E.korn.value = this.korn;
    E.zeit.value = zeit;
    E.rot.value = this.rot;
    this.lauf(this.mEnde, null);
    R.shadowMap.autoUpdate = true;
  }
}
