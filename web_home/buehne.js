/* Studio: geschwungene Lamellenwand mit Lichtprojektion, runder Labortisch, Kartenrack, Licht */
import * as THREE from './three/three.module.min.js';
import {HINTER} from './geist.js?v=6b056a64';
import {filmU,FILMKOPF,FILMBILD} from './kino.js?v=6b056a64';
/* weiche Schatten: nah scharf, fern weich (Halbschatten wächst mit dem Abstand) */
THREE.ShaderChunk.shadowmap_pars_fragment=THREE.ShaderChunk.shadowmap_pars_fragment.replace('#if defined( SHADOWMAP_TYPE_PCF )',`#if defined( SHADOWMAP_TYPE_PCF )
 float ign=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831853,zb=0.,nb=0.,sm=0.;
 for(int i=0;i<10;i++){float r=sqrt((float(i)+.5)/10.),a=float(i)*2.39996+ign;float d=unpackRGBAToDepth(texture2D(shadowMap,shadowCoord.xy+vec2(cos(a),sin(a))*r*.024));if(d<shadowCoord.z){zb+=d;nb+=1.;}}
 if(nb<.5)return 1.;
 float pw=clamp((shadowCoord.z-zb/nb)*.4,.0011,.032);
 for(int i=0;i<18;i++){float r=sqrt((float(i)+.5)/18.),a=float(i)*2.39996+ign;sm+=texture2DCompare(shadowMap,shadowCoord.xy+vec2(cos(a),sin(a))*r*pw,shadowCoord.z);}
 return mix(1.,sm/18.,shadowIntensity);
#elif defined( SHADOWMAP_TYPE_PCF_OLD )`);
export const FLOOR=-.05,RW=3.6,CZ=1.5,COVE=.55;
export const TOP=.54;
export function backdrop(tex){
  const p=[];for(let i=0;i<=8;i++)p.push(new THREE.Vector2(.001+(RW-COVE)*i/8,FLOOR));for(let i=1;i<=24;i++){const a=i/24*Math.PI/2;p.push(new THREE.Vector2(RW-COVE+Math.sin(a)*COVE,FLOOR+COVE-Math.cos(a)*COVE))}p.push(new THREE.Vector2(RW,4));
  const g=new THREE.LatheGeometry(p,160);g.translate(0,0,CZ);
  const u={uLit:{value:new THREE.Color},uShade:{value:new THREE.Color},uLitB:{value:new THREE.Color},uShadeB:{value:new THREE.Color},uGlowB:{value:new THREE.Color},uW1B:{value:new THREE.Vector3},uW2B:{value:new THREE.Vector3},uFr:{value:-9},uO:{value:new THREE.Vector2(0,.6)},uGlow:{value:new THREE.Color},uW1:{value:new THREE.Vector3(1,0,0)},uW2:{value:new THREE.Vector3},uG1:{value:tex[0]},uG2:{value:tex[1]},uL:{value:new THREE.Vector4(-1,1.2,1.6,1.1)},uG:{value:new THREE.Vector3(.5,.9,2)},uGA:{value:.5},uDark:{value:0},uRes:{value:new THREE.Vector2(1,1)},uT:{value:0},uF:{value:1},uM:{value:new THREE.Vector3(0,.6,0)},uCut:{value:0},uLm:{value:1},uAmF:{value:new THREE.Color},uAmP:{value:new THREE.Vector4(0,1,0,0)}};
  const m=new THREE.ShaderMaterial({uniforms:u,side:THREE.DoubleSide,depthWrite:false,depthTest:false,toneMapped:false,
    vertexShader:'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:`varying vec3 vW;uniform vec3 uM;uniform vec3 uLit,uShade,uGlow,uW1,uW2,uG,uLitB,uShadeB,uGlowB,uW1B,uW2B;uniform float uFr;uniform vec2 uO;uniform vec4 uL;uniform float uGA,uDark,uT,uF,uCut,uLm;uniform vec3 uAmF;uniform vec4 uAmP;uniform vec2 uRes;uniform sampler2D uG1,uG2;
    float hash(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
    void main(){vec2 c=vW.xz-vec2(0.,${CZ});if(uCut>.5&&vW.y>.2&&c.y>2.)discard;float a=atan(c.x,-c.y),u=a*${RW.toFixed(1)},h=vW.y,wall=smoothstep(.0,${COVE.toFixed(2)},h);
      float f=a*46.,p=fract(f),w=fwidth(f),vis=uLm*smoothstep(.02,.62,h)*(1.-smoothstep(.2,.55,w)),n=(p-.5)*2.,cz=sqrt(max(0.,1.-n*n));
      vec2 q=vec2((u-uL.x)/uL.z,(h-uL.y)/uL.w);float L=exp(-dot(q,q));
      vec2 fl=vec2((vW.x-uL.x*.8)/(uL.z*1.5),(vW.z+.1)/2.1);float Lf=exp(-dot(fl,fl))*.86;L=mix(Lf,L,wall);
      float k=clamp((u-uL.x)/.9,-1.,1.)*.86;float lam=(max(0.,n*-k+cz*sqrt(1.-k*k)*.75)-.62);
      float dw=length(vec2((u-uO.x)*.8,h-uO.y)),B=1.-smoothstep(uFr,uFr+1.5,dw),cr=exp(-pow((dw-uFr-.75)/.5,2.))*step(-1.6,uFr);
      vec3 Lt=mix(uLit,uLitB,B),Sh=mix(uShade,uShadeB,B),Gw=mix(uGlow,uGlowB,B),w1=mix(uW1,uW1B,B),w2=mix(uW2,uW2B,B);
      vec3 col=mix(Sh,Lt,min(1.,L+cr*mix(.1,.07,uDark)));
      float aa=clamp(min(p,1.-p)/max(w,.0001),0.,1.);lam*=aa;vec2 mq=vec2((u-uM.x)/.62,(h-uM.y)/.5);float mL=exp(-dot(mq,mq))*uM.z*wall;lam+=mL*n*-clamp((u-uM.x)/.35,-1.,1.)*.55*aa;float gr=pow(1.-cz,3.)*mix(.6,1.,aa);col*=1.+vis*(lam*mix(.165,.42,uDark)-gr*mix(.12,.4,uDark))*mix(.3,1.,smoothstep(-2.,.4,u))*uF;
      vec2 g=vec2(u-uG.x+n*vis*.018,h-uG.y)/uG.z+.5;float G=0.;
      if(g.x>0.&&g.x<1.&&g.y>0.&&g.y<1.)G=dot(texture2D(uG1,g).rgb,w1)+dot(texture2D(uG2,g).rgb,w2);
      G*=1.+mL*1.6;G*=.82+.18*sin(u*1.7+uT*.35)*sin(h*1.3-uT*.27);
      col=mix(col,Gw,clamp(G*(1.+cr*.6)*uGA*(1.-n*k*vis*.45-gr*vis*.5)*wall,0.,1.));
      col=mix(col,Gw,mL*mix(.36,.2,uDark)*(1.-gr*.6));float r=length(vW.xz),ao=smoothstep(${(TOP-.03).toFixed(2)},1.02,r);col*=mix(1.,mix(mix(.6,.38,uDark),1.,pow(ao,.5)),1.-smoothstep(0.,.3,h));
      col*=1.-.07*exp(-pow((h-.1)/.16,2.));
      // Umgebungslicht: das Display taucht die Wand dahinter in die Farbe seines Films (uAmP = Ort, Stärke, Helligkeit)
      vec2 aq=vec2((u-uAmP.x)/.95,(h-uAmP.y)/.62);float am=exp(-dot(aq,aq))*uAmP.z*wall;col*=mix(vec3(1.),uAmF,am*mix(.34,.5,uDark));col+=uAmF*am*uAmP.w*mix(.03,.25,uDark);
      vec2 v=gl_FragCoord.xy/uRes-.5;col*=1.-dot(v,v)*mix(.2,.55,uDark);
      col+=(hash(gl_FragCoord.xy)-.5)/170.;gl_FragColor=vec4(col,1.);}`});
  const o=new THREE.Mesh(g,m);o.renderOrder=-20;o.frustumCulled=false;o.userData.u=u;return o}
export function studioEnv(r){
  const s=new THREE.Scene(),box=(w,h,x,y,z,i,c='#fff')=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:new THREE.Color(c).multiplyScalar(i),side:THREE.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);s.add(m)};
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,vertexShader:'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 p;void main(){float y=p.y;vec3 c=mix(vec3(.2,.215,.235),vec3(.4,.42,.45),smoothstep(-.5,.9,y));c*=mix(1.,.55,smoothstep(.2,1.,p.x)*smoothstep(-.6,.2,y));gl_FragColor=vec4(c,1.);}'})));
  box(9,5,-3,11,3,5.5,'#fffaf2');box(2.2,11,-11,3,5,6);box(1,10,11,3,-4,7,'#eaf3ff');box(1.2,8,6,4,11,1.6);box(16,1,0,2.4,-13,1.5);
  const p=new THREE.PMREMGenerator(r),t=p.fromScene(s,.012).texture;p.dispose();return t}
export function table(st,inkTex,aruco,M){
  const g=new THREE.Group(),R=TOP,v=(x,y)=>new THREE.Vector2(x,y),pr=[v(R-.03,-.05),v(R-.012,-.05),v(R-.012,-.042),v(R+.004,-.0405)];
  for(let i=0;i<=8;i++){const a=i/8*Math.PI/2;pr.push(v(R-.006+Math.cos(a)*.01+.002,-.01+Math.sin(a)*.01))}pr.push(v(R-.008,0));
  const body=new THREE.Mesh(new THREE.LatheGeometry(pr,160),M.table);body.receiveShadow=true;body.renderOrder=-10;g.add(body);
  const disc=new THREE.CircleGeometry(R-.007,128).rotateX(-Math.PI/2);
  const st0=new THREE.Mesh(disc,new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false,stencilWrite:true,stencilRef:1,stencilFunc:THREE.AlwaysStencilFunc,stencilZPass:THREE.ReplaceStencilOp}));st0.renderOrder=-9;g.add(st0);
  const top=new THREE.Mesh(disc,M.top);top.receiveShadow=true;top.renderOrder=1;g.add(top);
  const ink=new THREE.Mesh(new THREE.PlaneGeometry(1.08,1.08).rotateX(-Math.PI/2),M.ink);ink.position.y=.0004;ink.renderOrder=2;g.add(ink);M.ink.alphaMap=inkTex;
  // ArUco-Marker: alle 30° rundum, zwischen den Tafeln, als Aufdruck in der Tischfarbe
  M.mark.alphaMap=aruco;[...Array(12)].map((_,k)=>-12.5+30*k).forEach((a,k)=>{const q=new THREE.PlaneGeometry(.036,.036).rotateX(-Math.PI/2),uv=q.attributes.uv;for(let i=0;i<4;i++)uv.setX(i,(uv.getX(i)+k)/12);const o=new THREE.Mesh(q,M.mark),t=a*Math.PI/180;o.position.set(Math.cos(t)*.372,.0005,-Math.sin(t)*.372);o.rotation.y=t+Math.PI/2;o.renderOrder=2;g.add(o)});
  return g}
/* Kartenrack: zwei geschwungene Schienen */
export function rack(a0,a1,M){const g=new THREE.Group();for(const r of[.235,.435]){const s=new THREE.Shape(),w=.0055;s.absarc(0,0,r+w,a0,a1,false);s.absarc(Math.cos(a1)*r,Math.sin(a1)*r,w,a1,a1+Math.PI,false);s.absarc(0,0,r-w,a1,a0,true);s.absarc(Math.cos(a0)*r,Math.sin(a0)*r,w,a0+Math.PI,a0+2*Math.PI,false);
  const o=new THREE.Mesh(new THREE.ExtrudeGeometry(s,{depth:.014,bevelEnabled:true,bevelSize:.0012,bevelThickness:.0012,bevelSegments:2,curveSegments:80}),M);o.rotation.x=-Math.PI/2;o.position.y=.0012;o.castShadow=o.receiveShadow=true;g.add(o)}return g}
const rbox=(w,h,d,r)=>{const s=new THREE.Shape(),x=w/2-r,y=d/2-r;s.absarc(x,y,r,0,Math.PI/2);s.absarc(-x,y,r,Math.PI/2,Math.PI);s.absarc(-x,-y,r,Math.PI,Math.PI*1.5);s.absarc(x,-y,r,Math.PI*1.5,Math.PI*2);const b=Math.min(.0012,r*.6),g=new THREE.ExtrudeGeometry(s,{depth:h-2*b,bevelEnabled:true,bevelSize:b,bevelThickness:b,bevelOffset:-b,bevelSegments:3,curveSegments:8});g.rotateX(-Math.PI/2);g.translate(0,b,0);return g};
export function props(M){
  const g=new THREE.Group(),add=(geo,m,a,r,y=0,ry=0)=>{const o=new THREE.Mesh(geo,m),t=a*Math.PI/180;o.position.set(Math.cos(t)*r,y,-Math.sin(t)*r);o.rotation.y=ry;o.castShadow=o.receiveShadow=true;g.add(o);return o},pl=(c,o)=>new THREE.MeshPhysicalMaterial({color:c,roughness:.42,clearcoat:.25,clearcoatRoughness:.3,...o});
  const L=(...p)=>new THREE.LatheGeometry(p.map(q=>new THREE.Vector2(q[0],q[1])),64);
  // Körper: 30–35 mm breit, passen direkt zwischen die Greifbacken (Original öffnet 22,4–40,2 mm). w = halbe Griffbreite, sym = Drehung, nach der er wieder gleich liegt
  const body=(geo,c,[x,h,z],w,sym,a,r,ry)=>{const o=add(geo,pl(c,{stencilWrite:true,stencilRef:2,stencilZPass:THREE.ReplaceStencilOp}),a,r,0,ry);o.renderOrder=.5;Object.assign(o.userData,{h,size:[x,h,z],g:w-.0112,sym});return o};
  g.userData.bodies=[body(L([0,0],[.0165,0],[.0175,.001],[.0175,.034],[.0165,.035],[0,.035]),'#1b7b5a',[.035,.035,.035],.0175,0,-158,.262,0),body(rbox(.034,.034,.034,.0016),'#22348f',[.034,.034,.034],.017,Math.PI/2,-117,.3,.95),body(rbox(.062,.03,.031,.0016),'#d2433a',[.062,.03,.031],.0155,Math.PI,-55,.285,-.42)];
  return g}
/* Projekttafel: Alurahmen, Bild beidseitig, Glasglanz, Griffsteg für die Finger */
export const PW=.3,PH=.1875,PT=.008;let G;
/* Bild der Tafel: Standbild, darüber der Film, darauf der Glanzstreif */
function sweep(sh){sh.uniforms.uS=this.userData.uS;Object.assign(sh.uniforms,this.film);sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uS;'+FILMKOPF).replace('#include <map_fragment>','#include <map_fragment>\n'+FILMBILD+'float bS=vMapUv.x+vMapUv.y*.35-uS*1.9+.3;diffuseColor.rgb+=(exp(-bS*bS*46.)*.2+exp(-bS*bS*5.)*.05);')}
export function panel(map,M){
  if(!G){const w=PW,h=PH,r=.0075,sh=(k)=>{const s=new THREE.Shape(),x=w/2-k,y=h/2-k,q=r-k*.7;s.moveTo(-x+q,-y);s.lineTo(x-q,-y);s.absarc(x-q,-y+q,q,-Math.PI/2,0);s.lineTo(x,y-q);s.absarc(x-q,y-q,q,0,Math.PI/2);s.lineTo(-x+q,y);s.absarc(-x+q,y-q,q,Math.PI/2,Math.PI);s.lineTo(-x,-y+q);s.absarc(-x+q,-y+q,q,Math.PI,Math.PI*1.5);return s};
    const f=new THREE.ShapeGeometry(sh(.0022),10),p=f.attributes.position,u=f.attributes.uv;for(let i=0;i<p.count;i++)u.setXY(i,p.getX(i)/w+.5,p.getY(i)/h+.5);
    const b=new THREE.ExtrudeGeometry(sh(.0008),{depth:PT-.0016,bevelEnabled:true,bevelSize:.0008,bevelThickness:.0008,bevelSegments:2,curveSegments:8});b.translate(0,0,-PT/2+.0008);
    const t=new THREE.Shape(),a=.0165,H=.0215;t.moveTo(-a-.0025,-.002);t.quadraticCurveTo(-a,-.002,-a,.0008);t.lineTo(-a,H-.004);t.quadraticCurveTo(-a,H,-a+.004,H);t.lineTo(a-.004,H);t.quadraticCurveTo(a,H,a,H-.004);t.lineTo(a,.0008);t.quadraticCurveTo(a,-.002,a+.0025,-.002);
    const tg=new THREE.ExtrudeGeometry(t,{depth:PT-.0016,bevelEnabled:true,bevelSize:.0006,bevelThickness:.0008,bevelSegments:2,curveSegments:8});tg.translate(0,PH/2,-PT/2+.0008);G={f,b,tg}}
  const g=new THREE.Group(),uS={value:-1},im=new THREE.MeshBasicMaterial({map,toneMapped:false});im.onBeforeCompile=sweep;im.userData.uS=uS;im.film=filmU();const mk=(geo,m,z=0,ry=0)=>{const o=new THREE.Mesh(geo,m);o.position.z=z;o.rotation.y=ry;g.add(o);return o};
  const body=mk(G.b,M.frame);body.castShadow=body.receiveShadow=true;const tab=mk(G.tg,M.tab);tab.castShadow=tab.receiveShadow=true;
  const z=PT/2+.00015,front=mk(G.f,im,z),back=mk(G.f,im,-z,Math.PI);if(M.glass){mk(G.f,M.glass,z+.0002);mk(G.f,M.glass,-z-.0002,Math.PI)}
  g.userData={im,front,back};return g}
/* Feine Zeichen im Raum: geplante Bahn, Zeiger auf der Winkelskala, Lichtring beim Greifen */
export function signs(){
  const g=new THREE.Group(),N=90,col={value:new THREE.Color()},pos=new Float32Array(N*6),pre=new Float32Array(N*6),side=new Float32Array(N*2),k=new Float32Array(N*2),idx=[];
  for(let i=0;i<N;i++){side[i*2]=-1;side[i*2+1]=1;k[i*2]=k[i*2+1]=i/(N-1);if(i<N-1)idx.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2)}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.setAttribute('dir',new THREE.BufferAttribute(pre,3));geo.setAttribute('side',new THREE.BufferAttribute(side,1));geo.setAttribute('k',new THREE.BufferAttribute(k,1));geo.setIndex(idx);
  const u={col,uA:{value:0},uPx:{value:.001}};
  const line=new THREE.Mesh(geo,new THREE.ShaderMaterial({uniforms:u,...HINTER,transparent:true,depthWrite:false,side:THREE.DoubleSide,vertexShader:'attribute vec3 dir;attribute float side,k;varying float vK,vS;uniform float uPx;void main(){vK=k;vS=side;vec4 a=modelViewMatrix*vec4(position,1.);vec3 d=mat3(modelViewMatrix)*dir;vec2 n=normalize(vec2(-d.y,d.x)+1e-6);a.xy+=n*side*uPx*-a.z*2.1;gl_Position=projectionMatrix*a;}',
    fragmentShader:'varying float vK,vS;uniform vec3 col;uniform float uA;void main(){float e=1.-smoothstep(.45,1.,abs(vS)),dash=smoothstep(.35,.5,abs(fract(vK*26.)-.5)*2.);gl_FragColor=vec4(col,uA*e*smoothstep(.02,.12,vK)*(1.-smoothstep(.1,1.,vK))*dash);}'}));line.frustumCulled=false;line.renderOrder=6;g.add(line);
  const flat=()=>new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-3});
  const ptr=new THREE.Group(),s=new THREE.Shape();s.moveTo(.4995,0);s.lineTo(.5165,.0065);s.lineTo(.5165,-.0065);const mP=flat(),tri=new THREE.Mesh(new THREE.ShapeGeometry(s).rotateX(-Math.PI/2),mP);tri.position.y=.0006;tri.renderOrder=4;ptr.add(tri);
  const arcM=new THREE.ShaderMaterial({uniforms:{col,uA:{value:.5}},transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,vertexShader:'varying vec2 v;void main(){v=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 v;uniform vec3 col;uniform float uA;void main(){float a=abs(atan(-v.y,v.x));gl_FragColor=vec4(col,uA*pow(1.-smoothstep(0.,.42,a),1.6));}'});
  const arc=new THREE.Mesh(new THREE.RingGeometry(.4955,.4985,60,1,-.42,.84).rotateX(-Math.PI/2),arcM);arc.position.y=.0006;arc.renderOrder=4;ptr.add(arc);g.add(ptr);
  const rM=new THREE.ShaderMaterial({uniforms:{col,uT:{value:1}},transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,vertexShader:'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 v;uniform vec3 col;uniform float uT;void main(){float r=length(v),q=1.-pow(1.-uT,3.),d=(r-q*.92)*22.,d2=(r-q*.62)*26.;float a=(exp(-d*d)+.5*exp(-d2*d2))*(1.-uT)*(1.-uT);gl_FragColor=vec4(col,a*.75);}'});
  const ring=new THREE.Mesh(new THREE.PlaneGeometry(.36,.36).rotateX(-Math.PI/2),rM);ring.position.y=.0009;ring.renderOrder=5;ring.visible=false;g.add(ring);
  g.userData={N,pos:geo.attributes.position,dir:geo.attributes.dir,u,col,ptr,mP,ring,rT:rM.uniforms.uT,line};return g}
export const wallHit=(o,d)=>{const x=o.x,z=o.z-CZ,a=d.x*d.x+d.z*d.z,b=x*d.x+z*d.z,c=x*x+z*z-RW*RW,q=b*b-a*c;if(q<0||a<1e-6)return null;const t=(-b+Math.sqrt(q))/a;return[Math.atan2(x+d.x*t,-(z+d.z*t))*RW,o.y+d.y*t]};
