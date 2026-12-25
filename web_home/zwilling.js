/* Der Zwilling: eine Punktwolke mit echter Trägheit. Im Ruhezustand spiegelt sie den Roboter live, hebt er eine Karte,
   strömt ihr Inhalt daraus und baut sich im Raum als Motiv des Projekts auf (motive.js), beim Zurückstellen fließt er wieder hinein.
   Jeder Punkt ist ein Texel: Ort und Tempo rechnet die Grafikkarte, Ziele kommen aus zwei Datensätzen A → B. */
import * as THREE from './three/three.module.min.js';
import {tint} from './geist.js?v=d9c1e940';
import {RW,CZ,FLOOR,PW,PH,TOP} from './buehne.js?v=d9c1e940';
import {Knochen,TICK,NEIGE,PLATZ,FARBE,MOTIV,FOLGE,TAKT,LIEGT,NB,RUNDE,ANLAUF,torZeit,pendel} from './regie.js?v=d9c1e940';
const PI=Math.PI,rad=PI/180,clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t,ss=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
const BR=384;

/* Text und Kacheln bleiben ruhig: im Kasten uMk (Mitte, halbe Größe, im Bild 0–1 von oben links) und unter der Kopfzeile (uKo = 0, außer im freien Mittelstück uKb) tritt der Hintergrund zurück */
const RUHE=`uniform vec4 uMk;uniform vec2 uLeise;uniform float uMm,uKo,uKb;float ruhe(vec2 q){float l=1.-uLeise.y*(1.-smoothstep(uLeise.x*.95,uLeise.x*1.75,q.y));q.y=1.-q.y;vec2 e=max(abs(q-uMk.xy)-uMk.zw,0.);return l*mix(uMm,1.,smoothstep(0.,.17,min(length(e*vec2(1.,.75)),max(q.y-.05,0.)+uKo+max(uKb-abs(q.x-.5),0.))));}`;
const KOPF=`precision highp float;precision highp int;precision highp sampler2D;
 #define BR ${BR}
 uniform sampler2D tA1,tA2,tB1,tB2,tK;uniform vec4 uRolle;
 vec4 zufall(int i){uvec4 v=uvec4(i,i*7+13,i*31+7,i*101+3);v=v*1664525u+1013904223u;v.x+=v.y*v.w;v.y+=v.z*v.x;v.z+=v.x*v.y;v.w+=v.y*v.z;v^=v>>16u;v.x+=v.y*v.w;v.y+=v.z*v.x;v.z+=v.x*v.y;v.w+=v.y*v.z;return vec4(v)*(1./4294967295.);}
 ivec2 texel(int i){return ivec2(i%BR,i/BR);}
 vec4 satzA(int i){ivec2 q=texel(i);return(i%3==0?uRolle.y:uRolle.x)<.5?texelFetch(tA1,q,0):texelFetch(tA2,q,0);}
 vec4 satzB(int i){ivec2 q=texel(i);return(i%3==0?uRolle.w:uRolle.z)<.5?texelFetch(tB1,q,0):texelFetch(tB2,q,0);}
 int teil(float w){return int(w+.5)>>16;}
 vec3 ort(vec4 q,int z){int b=teil(q.w)*4;return texelFetch(tK,ivec2(b,z),0).xyz*q.x+texelFetch(tK,ivec2(b+1,z),0).xyz*q.y+texelFetch(tK,ivec2(b+2,z),0).xyz*q.z+texelFetch(tK,ivec2(b+3,z),0).xyz;}`;
/* Ziel eines Punkts: Weg von A nach B, je nach uKa durch die Karte (uC) hindurch. Punkte mit kleiner Nummer gehen zuerst */
const ZIEL=`uniform float uMp,uKa,uT,uMl,uZahl;uniform vec3 uC,uCx,uCy,uRo,uRd;
 vec3 ziel(int i,vec4 h,float sw,out float u){vec3 A=ort(satzA(i),0),B=ort(satzB(i),1);float d=(float(i)/uZahl*.75+h.x*.25)*1.15;u=clamp(uMp*2.15-d,0.,1.);if(uMp<=0.)u=0.;if(uMp>=1.)u=1.;
  float e=u*u*(3.-2.*u),s=sin(PI*e);vec3 m=(A+B)*.5,c=uC+uCx*(h.y-.5)+uCy*(h.z-.5),q=mix(m,c*2.-m,uKa),p=mix(mix(A,q,e),mix(q,B,e),e);
  vec3 v=B-A;p+=s*min(1.,length(v))*(vec3(.14,.2,.16)*sin(h.yzw*17.+p.yzx*2.6+uT*.4)+cross(normalize(v+1e-5),vec3(0.,1.,0.))*.12)*(1.-uKa*.6);
  p+=sin(uT*(.35+h.yzw*.5)+h.zwy*6.283)*(.0005+.006*pow(h.x,14.))*sw;
  vec3 l=p-uRo;float t=dot(l,uRd);vec3 w=l-uRd*t;float md=length(w);p+=w/max(md,.03)*exp(-md*md/.03)*uMl*.012;return p;}`.replace(/PI/g,'3.14159265');
/* Schritt: jeder Punkt hängt an einer gedämpften Feder an seinem Ziel, manche straff, wenige träge (Schweif). Maus zieht mit, Klick stößt an */
const SCHRITT=`${KOPF}${ZIEL}
 uniform sampler2D tP,tV;uniform float uDt,uNeu;uniform vec3 uMv;uniform vec4 uS;uniform float uSa;layout(location=0)out vec4 oP;layout(location=1)out vec4 oV;
 void main(){ivec2 q=ivec2(gl_FragCoord.xy);int i=q.y*BR+q.x;vec4 h=zufall(i);float u;vec3 T=ziel(i,h,1.,u),P,V;
  if(uNeu>1.5){oP=vec4(T,u);oV=vec4(0.);return;}
  if(uNeu>.5){float a=h.x*6.283,r=sqrt(h.y)*1.7;P=vec3(cos(a)*r,-.03+h.z*h.z*.5,sin(a)*r-.6);V=vec3(0.);}else{P=texelFetch(tP,q,0).xyz;V=texelFetch(tV,q,0).xyz;}
  float w=mix(78.,9.,h.w*h.w*h.w*h.w);w/=1.+min(1.6,distance(P,T))*5.;if(u>0.&&u<1.)w=mix(w,13.,.75);
  vec3 l=P-uRo;l-=uRd*dot(l,uRd);float mh=exp(-dot(l,l)/.03)*uMl;V+=uMv*mh*(8.+18.*h.x)*uDt;
  vec3 s=P-uS.xyz;float sd=length(s),we=exp(-pow((sd-uS.w)/.11,2.))*uSa;V+=(s/max(sd,.05)+vec3(0.,.35,0.))*we*uDt*26.;
  vec3 d=P-T,c=V+w*d;float e=exp(-w*uDt);P=T+(d+c*uDt)*e;V=(V-w*c*uDt)*e;oP=vec4(P,u);oV=vec4(V,length(P-T));}`;
/* Aussehen eines Punkts aus einem Datensatz: Farbe, Größe, Deckkraft, Leuchten */
const BILD=`uniform sampler2D iA1,iA2,iB1,iB2,tP,tV;uniform mat4 projectionMatrix,viewMatrix;uniform vec3 cameraPosition;uniform vec3 uTa,uXa,uEa,uTb,uXb,uEb;uniform float uPx,uFok,uBl,uA,uTief;uniform vec4 uS;uniform float uSa,uTempo;uniform mat4 uVor;uniform vec2 uSi;
 vec4 infA(int i){ivec2 q=texel(i);return(i%3==0?uRolle.y:uRolle.x)<.5?texelFetch(iA1,q,0):texelFetch(iA2,q,0);}
 vec4 infB(int i){ivec2 q=texel(i);return(i%3==0?uRolle.w:uRolle.z)<.5?texelFetch(iB1,q,0):texelFetch(iB2,q,0);}
 float bild(float w,vec4 g,int z,vec3 p,vec3 T,vec3 X,vec3 E,out vec3 c,out float s,out float f){int k=int(w+.5),b=(k>>16)*4,o=k&65535;vec4 a=texelFetch(tK,ivec2(b,z),0),l=texelFetch(tK,ivec2(b+1,z),0),m=texelFetch(tK,ivec2(b+2,z),0);
  float t=clamp((g.z*255.-127.5)/127.,-1.,1.),r=g.w*255.;bool fest=r>127.5;float al=(fest?r-128.:r)/127.;c=t<0.?mix(T,X,-t):mix(T,E,t);
  if(o>0){vec2 e=vec2(float((o-1)%256),float((o-1)/256))/127.-1.;vec3 n=vec3(e,1.-abs(e.x)-abs(e.y));if(n.z<0.)n.xy=(1.-abs(n.yx))*vec2(n.x<0.?-1.:1.,n.y<0.?-1.:1.);
   float d=dot(normalize(a.xyz*n.x+l.xyz*n.y+m.xyz*n.z),normalize(cameraPosition-p));if(fest)al*=smoothstep(-.02,.22,d)*mix(1.15,.8,d);else{float q=1.-abs(d);al*=.2+1.1*q*q;}}
  s=g.x*4.*m.w;f=g.y*255.<.5?-1.:(g.y*255.-1.)/254.;al*=a.w*(1.+l.w*1.2);c=mix(c,E,clamp(l.w*.55,0.,.8));return al;}`;
/* spiegel = 1: dasselbe Bild als Spiegelung in der Tischplatte. Der Punkt sitzt dort, wo der Blick auf sein Spiegelbild die Platte trifft */
const PUNKTV=spiegel=>`${KOPF}${BILD}${RUHE}
 uniform int uStufe;uniform float uT,uMl,uGl;uniform vec3 uRo,uRd;out vec4 vC;out vec4 vS;
 void main(){int i=gl_VertexID*uStufe;ivec2 q=texel(i);vec4 P=texelFetch(tP,q,0),V=texelFetch(tV,q,0),h=zufall(i);vec3 p=P.xyz,ca,cb;float sa,sb,fa,fb,k=smoothstep(.25,.75,P.w);
  float aa=bild(satzA(i).w,infA(i),0,p,uTa,uXa,uEa,ca,sa,fa),ab=bild(satzB(i).w,infB(i),1,p,uTb,uXb,uEb,cb,sb,fb),al=mix(aa,ab,k),s=mix(sa,sb,k),f=k>.5?fb:fa;vec3 c=mix(ca,cb,k),E=mix(uEa,uEb,k);
  ${spiegel?`if(p.y<.012){gl_Position=vec4(2.,2.,2.,1.);return;}vec3 q0=vec3(p.x,-p.y,p.z),hs=mix(cameraPosition,q0,cameraPosition.y/(cameraPosition.y+p.y)),bl=normalize(hs-cameraPosition);
  float glanz=uGl*(1.-smoothstep(${(TOP-.05).toFixed(2)},${(TOP-.012).toFixed(3)},length(hs.xz)))*pow(1.+bl.y,3.)*exp(-p.y*.8);if(glanz<.004){gl_Position=vec4(2.,2.,2.,1.);return;}p=q0;V.y=-V.y;`:''}
  vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;float D=max(-m.z,.05);${spiegel?'vec4 mt=projectionMatrix*viewMatrix*vec4(hs.x,.0012,hs.z,1.);':''}
  vec3 l=p-uRo;l-=uRd*dot(l,uRd);float mh=exp(-dot(l,l)/.03)*uMl,sd=length(p-uS.xyz),we=exp(-pow((sd-uS.w)/.1,2.))*uSa,lauf=f<0.?0.:exp(-pow((fract(f-uT*uTempo)-.5)*10.,2.));
  float sz=(.0018+.0019*h.y*h.y)*s*uPx/D${spiegel?'*1.5':''},un=abs(1./D-1./uFok)*uPx*.0028*uBl${spiegel?'+(.0042-p.y*.0085)*uPx/D':''},gr=sqrt(sz*sz+un*un);
  al*=(.5+.5*h.z)*(1.+we*4.+mh*1.1+lauf*2.);c=mix(c,E,clamp(we*.7+lauf*.7+mh*.45,0.,1.));
  al*=min(1.,sz*sz/(gr*gr)*1.25)*mix(.04,1.,smoothstep(uTief,uTief+.45,D));if(gr<1.5){al*=gr*gr/2.25;gr=1.5;}gr*=1.+lauf*.45;gr=min(gr,60.);${spiegel?'al*=glanz;':''}
  // schnelle Punkte ziehen einen kurzen Lichtfaden: eigene Bewegung und die der Kamera seit dem letzten Bild
  vec4 m0=uVor*vec4(p-V.xyz*uSi.x,1.);vec2 sv=(m.xy/D-m0.xy/max(-m0.z,.05))*uPx*uSi.y;float L=min(length(sv),46.);if(L<1.)L=0.;gl_PointSize=gr+L;vS=vec4(L>0.?normalize(sv):vec2(1.,0.),L/(gr+L),gr/(gr+L));al*=gr/(gr+L*.6);
  vC=vec4(c,clamp(al*uA*ruhe(gl_Position.xy/gl_Position.w*.5+.5),0.,.95));if(vC.a<.004)gl_Position=vec4(2.,2.,2.,1.);${spiegel?'else gl_Position=mt;':''}}`;
const PUNKTF=`precision highp float;in vec4 vC;in vec4 vS;uniform float uAdd;out vec4 o;
 void main(){vec2 p=(gl_PointCoord-.5)*vec2(2.,-2.);float t=clamp(dot(p,vS.xy),-vS.z,vS.z),d=length(p-vS.xy*t)/vS.w,a=vC.a*(1.-smoothstep(.55,1.,d))*(vS.z>0.?mix(.25,1.,t/vS.z*.5+.5):1.);if(a<.004)discard;o=vec4(vC.rgb*a,a*(1.-uAdd));}`;
/* Feine Linien: liegen exakt am Ziel und erscheinen, sobald die Punkte ihres Zugs angekommen sind */
const LINIEV=`${KOPF}${BILD}${RUHE}${ZIEL}
 uniform float uSeite;out vec4 vC;
 void main(){int i=gl_VertexID;ivec2 q=texel(i);vec4 P=texelFetch(tP,q,0);float dist=texelFetch(tV,q,0).w,u;vec3 p=ziel(i,zufall(i),0.,u),c,E=uSeite<.5?uEa:uEb;float s,f,al=uSeite<.5?bild(satzA(i).w,infA(i),0,p,uTa,uXa,uEa,c,s,f):bild(satzB(i).w,infB(i),1,p,uTb,uXb,uEb,c,s,f);
  vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;float D=max(-m.z,.05);vec3 l=p-uRo;l-=uRd*dot(l,uRd);float mh=exp(-dot(l,l)/.045)*uMl,sd=length(p-uS.xyz),we=exp(-pow((sd-uS.w)/.1,2.))*uSa,lauf=f<0.?0.:exp(-pow((fract(f-uT*uTempo)-.5)*8.,2.)),un=abs(1./D-1./uFok)*uPx*.0028*uBl;
  al*=min(1.3,.35+.45*s)*.62*(uSeite<.5?1.-smoothstep(0.,.12,P.w):smoothstep(.88,1.,P.w))*(1.-smoothstep(.04,.24,dist))*(1.+mh*1.4+we*3.4+lauf*1.3)/(1.+un*.5)*mix(.0,1.,smoothstep(uTief,uTief+.45,D));c=mix(c,E,clamp(lauf*.7+mh*.5+we*.6,0.,1.));
  vC=vec4(c,clamp(al*uA*ruhe(gl_Position.xy/gl_Position.w*.5+.5),0.,.95));}`;
const LINIEF=`precision highp float;in vec4 vC;uniform float uAdd;out vec4 o;void main(){if(vC.a<.004)discard;o=vec4(vC.rgb*vC.a,vC.a*(1.-uAdd));}`;
/* Staub im Raum: Raster auf dem Boden, feiner Dunst, wenige große unscharfe Punkte im Vordergrund */
const STAUBV=`precision highp float;in vec4 a,z;uniform mat4 projectionMatrix,viewMatrix;uniform float uT,uPx,uFok,uBl,uA,uMl,uSa,uZug,uZd;uniform mat4 uVor;uniform vec2 uSi;uniform vec3 uRo,uRd,uTa,uTb,uEa;uniform float uMp;uniform vec4 uS;out vec4 vC;out vec4 vS;${RUHE}
 void main(){vec3 p=a.xyz;p+=sin(uT*(.2+z.yzw*.3)+z.zwy*6.283)*(a.w<0.?.0:.03);if(a.w>1.5)p.y=mod(p.y+uT*.012*(.5+z.x)-uZug*(.4+z.y),1.5)-.15;vec3 l=p-uRo;l-=uRd*dot(l,uRd);float md=length(l),mh=exp(-md*md/.06)*uMl;p+=l/max(md,.03)*mh*.05;float we=exp(-pow((length(p-uS.xyz)-uS.w)/.13,2.))*uSa;p.y+=we*.03;
  vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;float D=max(-m.z,.05),sz=(.002+.0022*z.y*z.y)*abs(a.w)*uPx/D,un=abs(1./D-1./uFok)*uPx*.003*mix(1.,uBl,.6),gr=sqrt(sz*sz+un*un),al=(.4+.6*z.z)*(1.+we*5.+mh*1.5)*min(1.,sz*sz/(gr*gr)*1.4+(a.w>1.5?.055:0.))*smoothstep(.28,.6,D);if(gr<1.5){al*=gr*gr/2.25;gr=1.5;}gr=min(gr,90.);
  vec3 p0=p;if(a.w>1.5)p0.y+=uZd*(.4+z.y);vec4 m0=uVor*vec4(p0,1.);vec2 sv=(m.xy/D-m0.xy/max(-m0.z,.05))*uPx*uSi.y;float L=min(length(sv)*1.15,110.);if(L<1.)L=0.;al*=gr/(gr+L*.55);
  gl_PointSize=gr+L;vS=vec4(L>0.?normalize(sv):vec2(1.,0.),L/(gr+L),gr/(gr+L));vC=vec4(mix(mix(uTa,uTb,uMp),uEa,.25),clamp(al*uA*ruhe(gl_Position.xy/gl_Position.w*.5+.5),0.,.9));}`;

export function zwilling({scene,U,teile,rig,panels,bodies,view,schmal}){
  const NZ=schmal?192:256,N=BR*NZ;
  /* ---------- Datensätze aus dem Worker ---------- */
  const satz={},wartet=new Set();let werk=null;
  const nimm=({name,pos,inf,seg})=>{const t=(a,typ)=>{const x=new THREE.DataTexture(a,BR,NZ,THREE.RGBAFormat,typ);x.needsUpdate=true;return x};satz[name]={p:t(pos,THREE.FloatType),i:t(inf,THREE.UnsignedByteType),l:seg.map(s=>{const g=new THREE.BufferGeometry();g.setIndex(new THREE.BufferAttribute(s,1));return g})};wartet.delete(name);if(!wartet.size&&werk){werk.terminate();werk=null}wecker?.()};
  const hol=name=>{if(satz[name]||wartet.has(name))return;wartet.add(name);if(werk)werk.postMessage({name,N});else import('./motive.js?v=d9c1e940').then(m=>{m.modellteile(teile);nimm({name,...m.baue(name,N)})})};
  let wecker=null;try{werk=new Worker(new URL('./motive.js?v=d9c1e940',import.meta.url),{type:'module'});werk.onmessage=e=>nimm(e.data);werk.onerror=()=>{werk=null;const l=[...wartet];wartet.clear();l.forEach(hol)};werk.postMessage({teile})}catch(e){werk=null}
  const SAETZE={kosmos:['kosmos1','kosmos2'],kohle:['kohle1','kohle2']},saetze=b=>SAETZE[b]||[b],da=b=>saetze(b).every(s=>satz[s]);
  for(const b of['zwilling','zelle','kosmos','kohle','buero','karte','blick','welle','haken','accredo','kreislauf','kalender','stele','hirn','kurse','radial','ablauf'])saetze(b).forEach(hol);

  /* ---------- Grafik ---------- */
  const leer=new THREE.DataTexture(new Float32Array(4),1,1,THREE.RGBAFormat,THREE.FloatType);leer.needsUpdate=true;
  const kd=new Float32Array(NB*16*2),tK=new THREE.DataTexture(kd,NB*4,2,THREE.RGBAFormat,THREE.FloatType),v=x=>({value:x}),V3=()=>v(new THREE.Vector3()),F3=()=>v(new THREE.Color());
  const u={tA1:v(leer),tA2:v(leer),tB1:v(leer),tB2:v(leer),iA1:v(leer),iA2:v(leer),iB1:v(leer),iB2:v(leer),tK:v(tK),tP:v(null),tV:v(null),uRolle:v(new THREE.Vector4()),uMp:v(1),uKa:v(0),uT:v(0),uMl:v(0),uZahl:v(N),uC:V3(),uCx:V3(),uCy:V3(),uRo:V3(),uRd:v(new THREE.Vector3(0,0,-1)),
    uDt:v(0),uNeu:v(1),uMv:V3(),uS:v(new THREE.Vector4(0,0,0,9)),uSa:v(0),uTa:F3(),uXa:F3(),uEa:F3(),uTb:F3(),uXb:F3(),uEb:F3(),uPx:v(1000),uFok:v(2.6),uBl:v(1),uVor:v(new THREE.Matrix4),uSi:v(new THREE.Vector2(.016,0)),uZd:v(0),uTief:v(2),uA:v(1),uTempo:v(.16),uStufe:v(1),uMk:v(new THREE.Vector4(1,0,.4,.2)),uMm:v(.2),uKo:v(1),uKb:v(0),uLeise:v(new THREE.Vector2),uAdd:tint.uAdd,uZug:v(0),uRes:U.uRes};
  const ziel=()=>new THREE.WebGLRenderTarget(BR,NZ,{count:2,type:THREE.FloatType,format:THREE.RGBAFormat,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,depthBuffer:false,generateMipmaps:false});let R=[ziel(),ziel()];
  const roh=o=>new THREE.RawShaderMaterial({glslVersion:THREE.GLSL3,uniforms:u,...o}),durch={transparent:true,depthWrite:false,premultipliedAlpha:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor};
  const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),roh({vertexShader:'in vec3 position;void main(){gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:SCHRITT,depthTest:false,depthWrite:false})),qs=new THREE.Scene(),qc=new THREE.Camera();quad.frustumCulled=false;qs.add(quad);
  const gruppe=new THREE.Group();scene.add(gruppe);const mal=(o,r)=>{o.frustumCulled=false;o.renderOrder=r;gruppe.add(o);return o};
  const pg=new THREE.BufferGeometry();pg.setDrawRange(0,N);const punkte=mal(new THREE.Points(pg,roh({vertexShader:PUNKTV(0),fragmentShader:PUNKTF,...durch})),-4);
  const gg=new THREE.BufferGeometry();gg.setDrawRange(0,Math.floor(N/4));const glanz=mal(new THREE.Points(gg,roh({uniforms:{...u,uStufe:v(4),uGl:v(0)},vertexShader:PUNKTV(1),fragmentShader:PUNKTF,...durch})),2.5);
  const nix=new THREE.BufferGeometry();nix.setIndex([0,0]);const linien=[0,0,1,1].map(s=>mal(new THREE.LineSegments(nix,roh({uniforms:{...u,uSeite:v(s)},vertexShader:LINIEV,fragmentShader:LINIEF,...durch})),-4.2));
  {let s=5;const r=()=>{s=(s*16807)%2147483647;return s/2147483647},P=[];for(let x=-3.4;x<3.4;x+=.085)for(let z=-2;z<4.4;z+=.085){const q=Math.hypot(x,z);if(q>.78&&Math.hypot(x,z-CZ)<RW-.5)P.push(x,FLOOR+.004,z,-.62)}for(let i=0;i<1300;i++){const a=r()*2*PI,q=Math.sqrt(r())*3.1;P.push(Math.sin(a)*q,.05+r()*2.1,CZ+Math.cos(a)*q,.5+r()*.5)}for(let i=0;i<70;i++)P.push((r()-.5)*4.2,r()*1.7,-.75-r()*.9,1.6+r()*2.2);
   const g=new THREE.BufferGeometry(),n=P.length/4;g.setAttribute('a',new THREE.Float32BufferAttribute(P,4));g.setAttribute('z',new THREE.Float32BufferAttribute(Array.from({length:n*4},r),4));g.setDrawRange(0,n);mal(new THREE.Points(g,roh({vertexShader:STAUBV,fragmentShader:PUNKTF,...durch})),-4.4)}

  const scheinM=[0,1].map(k=>mal(new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.RawShaderMaterial({glslVersion:THREE.GLSL3,...durch,uniforms:{...u,uK:v(0),uG:v(new THREE.Vector4),uT1:k?u.uTb:u.uTa},
    vertexShader:'in vec3 position;uniform mat4 projectionMatrix,viewMatrix;uniform vec4 uG;out vec2 q;void main(){q=position.xy;vec4 m=viewMatrix*vec4(uG.xyz,1.);m.xy+=q*uG.w;gl_Position=projectionMatrix*m;}',
    fragmentShader:`precision highp float;in vec2 q;uniform vec3 uT1;uniform float uK,uAdd;uniform vec2 uRes;out vec4 o;${RUHE}float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}void main(){float r=length(q),a=pow(max(0.,1.-r),1.9)*uK*ruhe(gl_FragCoord.xy/uRes)+(h(gl_FragCoord.xy)-.5)/255.;if(r>1.)discard;o=vec4(uT1*max(a,0.),max(a,0.)*(1.-uAdd));}`})),-4.8));
  const lampe=new THREE.PointLight('#fff',0,0,1.4);scene.add(lampe);const lF=new THREE.Color;
  /* ---------- Zustand ---------- */
  const K=[new Knochen,new Knochen],F=[new THREE.Matrix4,new THREE.Matrix4],Fi=new THREE.Matrix4,MM=new THREE.Matrix4,m4=new THREE.Matrix4,qa=new THREE.Quaternion,qb=new THREE.Quaternion,eu=new THREE.Euler,pa=new THREE.Vector3,pb=new THREE.Vector3,pc=new THREE.Vector3,P0=new THREE.Vector3,sk=new THREE.Vector3;
  const fig=[{b:'zwilling',o:'t',t:0,flach:1},{b:'zwilling',o:'t',t:0}];let mp=0,neu=2,dauer=2.3,auf=0,zeit=0,test=null,welle=9,wo=new THREE.Vector3,sichten=[],gier=0,nick=0,ka=0,qp=[0,0,0,0,0,0],vq=[0,0,0,0,0,0],rA=new THREE.Vector3,rOk=false,hoverT=0,hoverI=-1,liegend=9,zug=0,letzte=-1,tiefM=3.5,fokus=0,akt=.5;const vorM=new THREE.Matrix4,vorP=new THREE.Vector3(9,9,9);
  const TF=2*Math.tan(13*rad);
  /* Ort aus dem Bildausschnitt einer Kamera: fx, fy im Bild, tief = Meter hinter dem Roboter; k = Größe in Bildhöhen */
  const stelle=(w,l,aus,rx=0,ry=0)=>{const a=w.az*rad,e=w.el*rad,D=w.d+l.tief,ce=Math.cos(e),se=Math.sin(e),ca=Math.cos(a),sa=Math.sin(a),T=w.tf||TF,x=(l.fx-w.sx)*D*T*w.asp,y=(w.sy-l.fy)*D*T,h=l.s*D*T;
    pa.set(w.x-sa*ce*l.tief+ca*x-sa*se*y,w.y-se*l.tief+ce*y,w.z-ca*ce*l.tief-sa*x-ca*se*y);if(l.welt)qa.identity();else qa.setFromEuler(eu.set(0,a,0,'YXZ'));qa.multiply(qb.setFromEuler(eu.set(rx,ry,0,'XYZ')));return aus.compose(pa,qa,sk.set(h,h,h))};
  const ton=(c,hs,night)=>{const[h,s]=hs;return c.setHSL(h,lerp(s,Math.min(1,s*1.05),night),lerp(.36,.7,night),THREE.LinearSRGBColorSpace)};
  const farbe=(k,b,night)=>{const T=k?u.uTb.value:u.uTa.value,X=k?u.uXb.value:u.uXa.value,L=k?u.uEb.value:u.uEa.value,f=FARBE[b];if(!f){T.copy(tint.uC.value);X.copy(tint.uC.value);L.copy(tint.uE.value);return}ton(T,f[0],night);ton(X,f[1],night);L.setHSL(f[0][0],lerp(f[0][1],.75,night),lerp(.27,.88,night),THREE.LinearSRGBColorSpace)};
  const seite=(k,b)=>{const s=saetze(b).map(n=>satz[n]),[a,c]=k?['tB','iB']:['tA','iA'];u[a+1].value=s[0].p;u[c+1].value=s[0].i;u[a+2].value=(s[1]||s[0]).p;u[c+2].value=(s[1]||s[0]).i};
  /* Rollen: welche der beiden Texturen je Klasse gilt (Motive mit vier Größenordnungen) */
  const rolle=(b,a)=>b==='kosmos'?[a>.25?1:0,a>.5?1:0]:b==='kohle'?[a>.7?1:0,a>.45?1:0]:[0,0];

  /* Wer bei Kosmos oder Biochar stehen bleibt, reist von selbst weiter: erst tiefer hinein, dann zurück bis zum Anfang */
  let rT=0,rA_=0,tAlt=0;const reise=(b,x)=>{const d=x.t-tAlt;tAlt=x.t;if(Math.abs(x.vs)>.12||x.calm||b!=='kosmos'&&b!=='kohle'){rT=0;rA_=lerp(rA_,0,1-Math.exp(-x.dt*2.6));return rA_}rT+=Math.min(.05,Math.max(0,d));const p=(rT-3)%34,to=rT<3?0:p<8?.45*ss(0,8,p):p<11?.45:p<25?lerp(.45,-.46,ss(11,25,p)):p<28?-.46:lerp(-.46,0,ss(28,34,p));return rA_=lerp(rA_,to,1-Math.exp(-x.dt*3))};

  /* Was soll zu sehen sein? Beim Scrollen führt s, sonst die Zeit */
  const bild=i=>FOLGE[MOTIV[i]]?.[0]||MOTIV[i]; // Projekt mit mehreren Motiven: am Halt das erste
  function wunsch(x){if(test)return test;const n=x.aim;
    if(x.tauch){const{i,j,e}=x.tauch;return{b:bild(i),o:'t',j,k:1-ss(0,.72,e),a:akt,karte:i}}
    if(x.ende>.5)return{b:'ablauf',o:'e',k:null,karte:-1,zug:.5};
    if(x.start>.5||x.play){hoverT=n>=0&&n===hoverI?hoverT+x.dt:0;hoverI=n}
    if(x.play){const p=x.play,i=x.IDX[p.j],t=p.t,E=p.dur;if(p.from>=0&&p.from!==p.j&&t<1.3)return{b:bild(x.IDX[p.from]),o:'t',j:p.from,k:1-ss(.05,1.15,t),a:.5+.35*ss(0,1.2,t),karte:x.held};if(p.from===p.j&&t<E-2.2)return{b:bild(i),o:'t',j:p.j,k:1,a:.5,karte:x.held};if(t>E-2.3)return{b:bild(i),o:'t',j:p.j,k:ss(E-2.25,E-.75,t),a:.5*ss(E-2.1,E+.3,t),karte:x.held};return{b:'zwilling',o:'t',k:null}}
    if(x.start>.5&&n>=0&&hoverT>.1){const f=FOLGE[MOTIV[n]],t=hoverT-.1;letzte=n;return{b:f?f[Math.floor(t/TAKT)%f.length]:MOTIV[n],o:'s',k:null,a:pendel(MOTIV[n],t),karte:n,zug:.8}}
    for(let h=0;h<x.dw.length;h++){const j=x.BEL[h],[a,e]=x.dw[h],k=ss(a-1.5,a+.1,x.s)*(1-ss(e+.15,e+1.75,x.s));if(k>.001)return{b:bild(x.IDX[j]),o:'t',j,k,a:clamp((x.s-a+.35)/(e-a+.9)+reise(bild(x.IDX[j]),x)*ss(a+.2,a+1,x.s)*(1-ss(e-1,e-.2,x.s))),karte:x.IDX[j]}}
    return{b:'zwilling',o:x.start>.5?'s':'t',k:null,karte:x.start>.5?letzte:-1,zug:.6}}

  /* Knochen, Lage und Rollen einer Seite für dieses Bild */
  function stelleSeite(k,x){const f=fig[k],b=f.b,B=K[k],hoch=x.narrow;let l,w,rx=0,ry=0;B.leer();
    // Seitenende: ohne Zeiger läuft die Runde von selbst, über einem Schritt fährt das Licht zu dessen Tor (nach dem letzten Tor erst die Runde zu Ende)
    if(b==='ablauf'&&f.o==='e'){const ph=(f.t-ANLAUF)%RUNDE;f.tv=lerp(f.tv??1,x.tor<0?1:clamp((torZeit(x.tor)*RUNDE+(ph>torZeit(4)*RUNDE+.1?RUNDE:0)-ph)*3,-6,9),1-Math.exp(-x.dt*12));f.t+=f.tv*x.dt}else f.t+=x.dt*.6; // Figuren leben ruhiger als die Punkte fliegen (User 2026-12-25)
   
    const z={o:f.o,t:x.t,dt:x.dt,a:f.a??.5,seit:f.t,m:{x:0,y:0,z:0,w:0},gier,nick,welt:{rig,panels,bodies,held:x.held,aim:x.aim,greift:x.greift,P:x.P,vq}};
    if(b==='zwilling'){// steht hinter dem Roboter, von jeder Kamera aus gesehen; am Start rechts, unterwegs links im freien Bild
      const q=ss(.15,.95,1-x.start)*(1-x.ende);w=x.sicht;l={fx:hoch?.5:lerp(.8,.27,q),fy:hoch?.62:lerp(.86,.97,q),tief:1.05,s:hoch?.9:lerp(1.36,1.62,q),welt:1}}
    else{const p=PLATZ[b];l=hoch?p.h||p.s:p[f.o]||p.s;w=f.o==='e'||f.o==='s'&&!hoch?x.sicht:sichten[(f.j??0)+1]||x.sicht;[rx,ry]=NEIGE[b]({...z,m:f.m||z.m});rx+=x.orb[1]*.006-x.py*.05;ry+=x.orb[0]*.011+x.px*.07}
    gier=w.az*rad;nick=0;stelle(w,l,F[k],rx,ry);if(f.flach)F[k].multiply(m4.makeScale(1.3,.02,1.3));z.gier=ry;z.nick=rx;
    // Maus im Motiv: beim Zeigen auf eine Kachel zählt der Ort in der Kachel, sonst der Strahl durch das Bild
    if(b!=='zwilling'){const m=z.m;if(f.o==='s'&&x.kach){m.x=x.kach.x*1.15;m.y=x.kach.y*.75;m.z=-x.kach.y*.62;m.w=1}else if(x.ml[2]>.01){Fi.copy(F[k]).invert();pa.copy(x.ray.origin).applyMatrix4(Fi);pb.copy(x.ray.direction).transformDirection(Fi);const h=LIEGT[b]?-pa.y/pb.y:-pa.z/pb.z;if(h>0&&h<99){m.x=pa.x+pb.x*h;m.y=pa.y+pb.y*h;m.z=pa.z+pb.z*h;m.w=x.ml[2]*ss(2.4,1.3,Math.hypot(m.x,m.y,m.z))}}f.m=m}
    TICK[b](B,z);const o=k*NB*16;for(let i=0;i<NB;i++){const e=MM.multiplyMatrices(F[k],B.m[i]).elements,q=o+i*16;for(let c=0;c<4;c++){kd[q+c*4]=e[c*4];kd[q+c*4+1]=e[c*4+1];kd[q+c*4+2]=e[c*4+2];kd[q+c*4+3]=c<3?B.g[i*3+c]:0}}
    const r=rolle(b,f.a??.5),W=u.uRolle.value;if(k){W.z=r[0];W.w=r[1]}else{W.x=r[0];W.y=r[1]}
    const s=saetze(b).map(n=>satz[n]);if(s.length<2){linien[k*2].geometry=s[0].l[0];linien[k*2+1].geometry=nix}else for(const c of[0,1])linien[k*2+c].geometry=s[r[c]].l[c]}

  return{punkte,gruppe,u,fig,satz,get mp(){return mp},get bereit(){return Object.keys(satz).length},
    /* Weltpunkt eines Motivs (Koordinaten des Motivs), null solange es nicht steht */
    ort(b,p){const k=fig[1].b===b?1:-1;return k<0||mp<.6?null:p.applyMatrix4(F[k])},get zeitImBild(){return fig[1].t},get fokus(){return fokus},
    wecken(f){wecker=f},zeige(b,o='t',j=0,a=.5,k=null){test=b?{b,o,j,a,k,karte:-1}:null},
    // Fenster oder Kamerabahn neu: Blicke nachziehen
    mass(n){sichten=[...Array(n+1)].map((_,m)=>view(m))},
    welle(p){welle=0;wo.copy(p)},stoss(s){welle=0;wo.copy(s.origin).addScaledVector(s.direction,tiefM)},
    update(x){const{dt,t,night,calm}=x;if(!satz.zwilling){gruppe.visible=false;return true}gruppe.visible=true;zeit+=dt;let an=false;
      if(u.tA1.value===leer){seite(0,'zwilling');seite(1,'zwilling')}
      {const j=rig.j;for(let i=0;i<6;i++){const q=j[i].rotation.z;vq[i]=lerp(vq[i],(q-qp[i])/Math.max(x.echt,.004),1-Math.exp(-dt*6));qp[i]=q}}
      /* Wechsel */
      let w=wunsch(x);if(!da(w.b))w={b:'zwilling',o:w.o,k:null};const gl=(f,g)=>f.b===g.b&&(f.b==='zwilling'||f.o===g.o&&f.j===g.j),setz=(k,g)=>{fig[k]={b:g.b,o:g.o,j:g.j,a:g.a,t:0};seite(k,g.b)};
      if(w.k!==null&&w.k!==undefined){if(fig[0].b!=='zwilling'||!gl(fig[1],w)){if(gl(fig[0],w))fig[0].b==='zwilling';setz(0,{b:'zwilling',o:'t'});setz(1,w)}mp=w.k;ka=lerp(ka,.9,1-Math.exp(-dt*8))}
      else{if(!gl(fig[1],w)){const d=mp>.5?1:0;if(!d&&gl(fig[0],w)){fig.reverse();seite(0,fig[0].b);seite(1,fig[1].b);mp=1-mp}else{if(d){fig[0]=fig[1];seite(0,fig[0].b)}setz(1,w);mp=0;dauer=1.35;ka=w.zug||(w.karte>=0?.35:0)}}mp=calm?1:Math.min(1,mp+dt/dauer);if(mp>=1)dauer=1.35}
      fig[1].a=w.a;if(w.a!==undefined&&!x.tauch)akt=w.a;if(w.k!==null&&w.k!==undefined)fig[1].o=w.o;if(mp<1)an=true;u.uMp.value=mp;u.uKa.value=ka;
      // Quelle: die Karte, die gerade gehoben ist
      if(w.karte>=0){const o=panels[w.karte].matrixWorld;P0.setFromMatrixPosition(o);pa.subVectors(P0,x.cam.position).normalize().multiplyScalar(.03);u.uC.value.copy(P0).add(pa);u.uCx.value.setFromMatrixColumn(o,0).multiplyScalar(PW*.94);u.uCy.value.setFromMatrixColumn(o,1).multiplyScalar(PH*.94)}
      for(const k of[0,1]){stelleSeite(k,x);farbe(k,fig[k].b,night);const e=F[k].elements,h=Math.hypot(e[0],e[1],e[2]),q=scheinM[k].material.uniforms,zw=fig[k].b==='zwilling',an_=k?ss(.3,1,mp):1-ss(0,.7,mp);q.uG.value.set(e[12],e[13]+(zw?h*.22:0),e[14],h*(zw?.62:1.35));q.uK.value=an_*lerp(.1,.17,night)*(zw?.8:1)}tK.needsUpdate=true;
      // das Motiv strahlt den Roboter von hinten an
      {const k=ss(.2,.8,mp),a=F[0].elements,b=F[1].elements;lampe.position.set(lerp(a[12],b[12],k)*.7,lerp(a[13]+(fig[0].b==='zwilling'?.5:0),b[13]+(fig[1].b==='zwilling'?.5:0),k)+.35,lerp(a[14],b[14],k)*.8);lF.copy(u.uTa.value).lerp(u.uTb.value,k);const m=Math.max(lF.r,lF.g,lF.b,.05);lampe.color.setRGB(lF.r/m*.6+.4,lF.g/m*.6+.4,lF.b/m*.6+.4).convertSRGBToLinear();lampe.intensity=lerp(.14,.4,night)*lerp(fig[0].b==='zwilling'?.55:1,fig[1].b==='zwilling'?.55:1,k)}
      /* Maske: Kante rechts neben Text bzw. Kacheln, hochkant oben/unten; ohne Text überall voll */
      u.uLeise.value.set(...x.leise); // hinter der Projektleiste ist es ruhig
      {const{narrow,start,karte,cb,W}=x,k0=ss(.2,.8,start),r=(cb.l+cb.w*lerp(.265,.565,k0))/W;u.uKo.value=1-Math.max(k0,x.kopf);u.uKb.value=k0>.01?0:.5-(W-cb.w)/2/W-330/W;if(narrow){const b=Math.max(0,x.unten)*.5;u.uMk.value.set(.5,lerp(.82,b,k0),.6,lerp(.24,b,k0))}else u.uMk.value.set(r/2-.1,lerp(.72,.34,k0),r/2+.1,lerp(.4,.44,k0));u.uMm.value=1-Math.max(start*.88,karte*.8)}
      auf=calm?1:Math.min(1,auf+dt/.9);u.uA.value=ss(0,1,auf);u.uT.value=t;u.uPx.value=U.uRes.value.y/(x.tf||TF);tiefM=x.d+1.15;
      // Schärfe: in der Fahrt offen, bei der Ankunft zieht sie weich auf das Motiv; wer am Tisch etwas anfasst, dem folgt der Blick
      {const f=calm?0:Math.max(x.fahrt*.85,x.nah*.6);fokus=lerp(fokus,f,1-Math.exp(-dt*(f>fokus?4.5:2.1)));u.uFok.value=x.d+lerp(1.15,.12,fokus);u.uBl.value=1+fokus*1.9}
      // Lichtspuren: Blick des letzten Bildes, bei Sprüngen aus
      {const c=x.cam,sprung=vorP.distanceTo(c.position)>.45||calm;if(sprung)vorM.copy(c.matrixWorldInverse);u.uVor.value.copy(vorM);u.uSi.value.set(dt,sprung?0:.00575/Math.max(x.echt,.006));vorM.copy(c.matrixWorldInverse);vorP.copy(c.position)}
      glanz.material.uniforms.uGl.value=calm?.5:lerp(.34,.95,night)*(1-ss(.5,.95,x.tauch?.e||0));glanz.visible=u.uStufe.value<2;
      u.uTief.value=x.d-.12;u.uMl.value=calm?0:x.ml[2];
      // Tempo der Maus in der Tiefe des Motivs
      u.uRo.value.copy(x.ray.origin);u.uRd.value.copy(x.ray.direction);pc.copy(x.ray.origin).addScaledVector(x.ray.direction,tiefM);if(rOk&&dt>0)u.uMv.value.lerp(pa.subVectors(pc,rA).divideScalar(x.echt).clampLength(0,6),1-Math.exp(-dt*18));rA.copy(pc);rOk=true;
      if(welle<1.7){an=true;welle+=dt;u.uS.value.set(wo.x,wo.y,wo.z,.04+welle*1.75);u.uSa.value=calm?0:Math.pow(1-clamp(welle/1.7),1.6)}else u.uSa.value=0;
      u.uZd.value=x.vs*dt*.05;zug+=u.uZd.value;u.uZug.value=zug;u.uDt.value+=dt;
      if(an||Math.abs(x.vs)>.01||x.play)liegend=0;else liegend+=dt;return an||liegend<1.2},
    /* ein Rechenschritt auf der Grafikkarte, direkt vor dem Zeichnen */
    schritt(r,calm){if(!satz.zwilling)return;u.uNeu.value=calm?2:neu;neu=0;u.uDt.value=Math.min(.05,u.uDt.value);u.tP.value=R[0].textures[0];u.tV.value=R[0].textures[1];r.setRenderTarget(R[1]);r.render(qs,qc);r.setRenderTarget(null);R.reverse();u.tP.value=R[0].textures[0];u.tV.value=R[0].textures[1];u.uDt.value=0},
    stufe(n){const s=n>1?2:1;u.uStufe.value=s;pg.setDrawRange(0,Math.floor(N/s))}}}
