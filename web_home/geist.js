/* Ghost-Ebene nach dem Vorbild des Digital Twin: Echtes bleibt neutral, Virtuelles ist transparentes Hellblau.
   Vergangenheit = Schweif am Greifer · Zukunft = Vorschau-Arm und Ziel-Körper */
import * as THREE from './three/three.module.min.js';
import {Rig} from './rig.js?v=bcb32391';
const hex=c=>new THREE.Color().setStyle(c,THREE.LinearSRGBColorSpace); // Farben direkt im Anzeige-Farbraum
/* Grundton gemessen an den Ghost-Boxen im Digital Twin (#22d3ee); Kante im Hellen kräftiger, im Dunkeln heller */
const FILL=[hex('#1fc4ea'),hex('#22d3ee')],EDGE=[hex('#0aa3cf'),hex('#a5f3ff')];
export const tint={uC:{value:FILL[0].clone()},uE:{value:EDGE[0].clone()},uAdd:{value:0}};
export function tone(night){tint.uC.value.copy(FILL[0]).lerp(FILL[1],night);tint.uE.value.copy(EDGE[0]).lerp(EDGE[1],night);tint.uAdd.value=night*.5}
const mat=o=>new THREE.ShaderMaterial({transparent:true,depthWrite:false,premultipliedAlpha:true,...o});

/* Schweif: echte Spur der letzten Sekunden als durchscheinende Röhre im Raum, dazu ein schwacher Schein auf dem Tisch */
/* Schablone der gehaltenen Karte und der Körper: Schweif, Bahnlinie und Lande-Ghost laufen dahinter, Echtes bleibt frei */
export const HINTER={stencilWrite:true,stencilRef:2,stencilFunc:THREE.NotEqualStencilFunc};
export const kartenmaske=(w,h,d)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false,stencilWrite:true,stencilRef:2,stencilZPass:THREE.ReplaceStencilOp}));m.renderOrder=.5;m.visible=false;return m};
export function trail(rMax){
  const K=170,SUB=2,N=K*SUB,LIFE=2.3,WIDE=.021,g=new THREE.Group(),pos=new Float32Array(N*6),dir=new Float32Array(N*6),inf=new Float32Array(N*8),idx=[],H=new Float32Array(K*4),C=new Float32Array((K+3)*4),X=new Float32Array(N*4),LN=new Float32Array(N);
  for(let i=0;i<N-1;i++)idx.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2);
  const geo=new THREE.BufferGeometry(),at=(n,a,k)=>{const b=new THREE.BufferAttribute(a,k);b.usage=THREE.DynamicDrawUsage;geo.setAttribute(n,b);return b},aP=at('position',pos,3),aD=at('dir',dir,3),aI=at('info',inf,4);geo.setIndex(idx);
  const u={...tint,uA:{value:1},uPx:{value:.001}};
  // info: Seite, Alter 0–1, Platz in der Kurve 0–1, Abstand zu Kopf und Ende 0–1
  const mk=(ge,o,m)=>{const x=new THREE.Mesh(ge,mat({uniforms:u,...HINTER,...m}));x.frustumCulled=false;x.renderOrder=o;g.add(x)};
  mk(geo,3,{side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3,
   vertexShader:`attribute vec3 dir;attribute vec4 info;varying vec4 vI;varying vec3 vP;
   void main(){vI=info;vP=position;vI.z=smoothstep(.35,.85,length(dir.xz)/max(length(dir),1e-6));float w=.052*mix(1.,.28,pow(info.y,.9))*info.z*mix(.2,1.,info.w);
   vec3 n=normalize(vec3(-dir.z,0.,dir.x)+1e-7);gl_Position=projectionMatrix*modelViewMatrix*vec4(position.x+n.x*info.x*w,.0011,position.z+n.z*info.x*w,1.);}`,
   fragmentShader:`varying vec4 vI;varying vec3 vP;uniform vec3 uC;uniform float uA,uAdd;
   void main(){if(length(vP.xz)>${rMax.toFixed(3)})discard;float h=1.-vI.x*vI.x,a=uA*pow(1.-vI.y,1.2)*smoothstep(0.,1.,vI.w)*h*h*vI.z*exp(-max(vP.y,0.)/.17)*mix(.26,.4,uAdd*2.);gl_FragColor=vec4(uC*a,a*(1.-uAdd));}`});
  /* Röhre: je Abschnitt ein Exemplar, das Ring i und i+1 aus demselben Puffer liest (Ort, Querachse, Richtung, Alter/Breite/Ende).
     Helligkeit nach dem Querschnitt: weicher Rand, feine Kante, heller Kern */
  const RI=new Float32Array(N*12),ib=new THREE.InstancedInterleavedBuffer(RI,12),tube=new THREE.InstancedBufferGeometry(),SG=14,tv=[],ti=[];ib.setUsage(THREE.DynamicDrawUsage);
  for(let e=0;e<2;e++)for(let k=0;k<=SG;k++)tv.push(Math.cos(k/SG*2*Math.PI),Math.sin(k/SG*2*Math.PI),e);for(let k=0;k<SG;k++)ti.push(k,k+SG+1,k+1,k+1,k+SG+1,k+SG+2);
  tube.setAttribute('position',new THREE.Float32BufferAttribute(tv,3));tube.setIndex(ti);['c0','n0','t0','i0','c1','n1','t1','i1'].forEach((a,k)=>tube.setAttribute(a,new THREE.InterleavedBufferAttribute(ib,3,k*3)));tube.instanceCount=0;
  mk(tube,7,{vertexShader:`attribute vec3 c0,n0,t0,i0,c1,n1,t1,i1;varying vec3 vN,vT,vV,vI;uniform float uPx;
   void main(){float e=position.z;vec3 t=mix(t0,t1,e),n=mix(n0,n1,e);vI=mix(i0,i1,e);vec4 m=modelViewMatrix*vec4(mix(c0,c1,e),1.),a=projectionMatrix*m;
   vN=mat3(modelViewMatrix)*(n*position.x+cross(t,n)*position.y);vT=mat3(modelViewMatrix)*t;m.xyz+=vN*max(${WIDE.toFixed(4)}*mix(1.,.28,pow(vI.x,.9))*vI.y*mix(.2,1.,vI.z),uPx*-m.z*1.1);vV=-m.xyz;gl_Position=projectionMatrix*m;gl_Position.z=a.z/a.w*gl_Position.w;}`,
   fragmentShader:`varying vec3 vN,vT,vV,vI;uniform vec3 uC,uE;uniform float uA,uAdd;
   void main(){vec3 N=normalize(vN),V=normalize(vV),T=normalize(vT),P=V-T*dot(V,T);float l=length(P),k=smoothstep(.03,.16,l),c=mix(max(dot(N,V),0.),clamp(dot(N,P)/max(l,1e-4),0.,1.),k),h=c*c,s=sqrt(1.-h);
   float rim=smoothstep(.55,.82,s)*(1.-smoothstep(.82,.98,s))*k,core=exp((h-1.)*70.)*k,a=uA*pow(1.-vI.x,1.2)*smoothstep(0.,1.,vI.z)*(pow(h,.9)*.36+rim*.13+core*.17);
   gl_FragColor=vec4(mix(uC,uE,clamp(core*.6+rim*.5,0.,1.))*a,a*(1.-uAdd));}`});
  let n=0,now=0,len=0,ax=0,ay=1,az=0;
  g.userData={u,get len(){return len},LIFE,clear(){n=0},
   update(x,y,z,dt){now+=dt;
    if(n){const d=Math.hypot(x-H[0],y-H[1],z-H[2]);if(d>.16)n=0;else if(d>.0012&&now-H[3]>.0125){H.copyWithin(4,0,Math.min(n,K-1)*4);n=Math.min(n+1,K);H[0]=x;H[1]=y;H[2]=z;H[3]=now}}
    if(!n){H[0]=x;H[1]=y;H[2]=z;H[3]=now;n=1}
    while(n>1&&now-H[(n-1)*4+3]>LIFE)n--;
    // Stützpunkte: Greifer jetzt + gemerkte Orte, dazwischen weich interpoliert (Catmull-Rom)
    const m=n+1;C[4]=x;C[5]=y;C[6]=z;C[7]=now;C.set(H.subarray(0,n*4),8);for(let q=0;q<4;q++){C[q]=C[4+q];C[(m+1)*4+q]=C[m*4+q]}
    const M=(m-1)*SUB+1;for(let i=0;i<M;i++){const k=Math.min(m-2,Math.floor(i/SUB)),t=i/SUB-k,o=k*4;for(let q=0;q<4;q++){const a=C[o+q],b=C[o+4+q],c=C[o+8+q],d=C[o+12+q];X[i*4+q]=q===3?b+(c-b)*t:.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t)}}
    let qx=ax,qy=ay,qz=az,tx=0,ty=0,tz=1;len=LN[0]=0;for(let i=1;i<M;i++){const a=i*4-4,c=i*4;len+=Math.hypot(X[a]-X[c],X[a+1]-X[c+1],X[a+2]-X[c+2]);LN[i]=len}
    for(let i=0;i<N;i++){const k=Math.min(i,M-1),a=Math.max(0,k-3)*4,b=Math.min(M-1,k+3)*4,c=k*4,ex=X[a]-X[c],ey=X[a+1]-X[c+1],ez=X[a+2]-X[c+2],fx=X[c]-X[b],fy=X[c+1]-X[b+1],fz=X[c+2]-X[b+2],e=Math.hypot(ex,ey,ez),f=Math.hypot(fx,fy,fz);
     // in engen Kehren schmaler: nie breiter als der Kurvenradius
     let w=1;if(e*f>1e-9){const ph=Math.acos(Math.min(1,Math.max(-1,(ex*fx+ey*fy+ez*fz)/(e*f))));w=Math.min(1,(e+f)*.5/Math.max(ph,.001)/WIDE*.8)}
     const age=i<M?Math.min(1,Math.max(0,(now-X[c+3])/LIFE)):1,en=i<M?Math.min(1,LN[k]/.035,(len-LN[k])/.18):0;
     for(const s of[0,1]){const o=i*6+s*3,q=i*8+s*4;pos[o]=X[c];pos[o+1]=X[c+1];pos[o+2]=X[c+2];dir[o]=ex+fx;dir[o+1]=ey+fy;dir[o+2]=ez+fz;inf[q]=s?1:-1;inf[q+1]=age;inf[q+2]=w;inf[q+3]=en}
     // Querachse mit der Bahn mitführen, damit sich die Röhre nicht verdreht
     if(i<M){const dx=ex+fx,dy=ey+fy,dz=ez+fz,dl=Math.hypot(dx,dy,dz);if(dl>1e-7){tx=dx/dl;ty=dy/dl;tz=dz/dl}let d=qx*tx+qy*ty+qz*tz;qx-=tx*d;qy-=ty*d;qz-=tz*d;let ql=Math.hypot(qx,qy,qz);if(ql<.05){const y=Math.abs(ty)<.8;d=y?ty:tx;qx=(y?0:1)-tx*d;qy=(y?1:0)-ty*d;qz=-tz*d;ql=Math.hypot(qx,qy,qz)}qx/=ql;qy/=ql;qz/=ql;if(!i){ax=qx;ay=qy;az=qz}
      const o=i*12;RI[o]=X[c];RI[o+1]=X[c+1];RI[o+2]=X[c+2];RI[o+3]=qx;RI[o+4]=qy;RI[o+5]=qz;RI[o+6]=tx;RI[o+7]=ty;RI[o+8]=tz;RI[o+9]=age;RI[o+10]=w;RI[o+11]=en}}
    tube.instanceCount=M-1;ib.needsUpdate=true;aP.needsUpdate=aD.needsUpdate=aI.needsUpdate=true;return len>.002}};
  return g}

/* Vorschau-Arm: derselbe Roboter als Umriss aus Licht. Erst nur die Tiefe, dann die Farbe – so überlagern sich keine Flächen */
export function ghostRig(parts){
  const u={...tint,uA:{value:0}},o={uniforms:u,vertexShader:'varying vec3 vN,vV;void main(){vec4 m=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-m.xyz;gl_Position=projectionMatrix*m;}',
    fragmentShader:'varying vec3 vN,vV;uniform vec3 uC,uE;uniform float uA,uAdd;void main(){float f=1.-abs(dot(normalize(vN),normalize(vV))),r=pow(f,2.2),a=uA*(mix(.2,.13,uAdd*2.)+mix(.6,.5,uAdd*2.)*r);gl_FragColor=vec4(mix(uC,uE,r)*a,a*(1.-uAdd));}'};
  const face=mat(o),deep=mat({...o,colorWrite:false,depthWrite:true}),rig=new Rig(parts.filter(p=>p.link!=='link_base'),{white:face,metal:face,grey:face,rubber:face}),ms=[];
  rig.root.traverse(m=>m.isMesh&&ms.push(m));for(const m of ms){m.castShadow=m.receiveShadow=false;m.renderOrder=12;const d=new THREE.Mesh(m.geometry,deep);d.renderOrder=11;m.parent.add(d)}
  rig.root.visible=false;return{rig,u}}

/* Ziel-Körper: durchscheinende Fläche mit feinen hellen Kanten, wie die Ghost-Boxen im Digital Twin */
export function ghostBody(b,o){
  const [x,h,z]=b.userData.size,round=!b.userData.sym,u={...tint,uA:{value:0},uPx:{value:.001},uH:{value:new THREE.Vector3(x/2,h/2,z/2)}},geo=round?new THREE.CylinderGeometry(x/2,x/2,h,72):new THREE.BoxGeometry(x,h,z);
  const m=new THREE.Mesh(geo,mat({uniforms:u,...o,side:THREE.DoubleSide,vertexShader:'varying vec3 vP;varying float vZ;void main(){vP=position;vec4 m=modelViewMatrix*vec4(position,1.);vZ=-m.z;gl_Position=projectionMatrix*m;}',
    fragmentShader:`varying vec3 vP;varying float vZ;uniform vec3 uC,uE,uH;uniform float uA,uAdd,uPx;void main(){
     ${round?'float e=max(uH.x-length(vP.xz),uH.y-abs(vP.y));':'vec3 d=uH-abs(vP);float e=max(min(d.x,d.y),min(max(d.x,d.y),d.z));'}
     float p=uPx*vZ,k=1.-smoothstep(p*.7,p*1.7,e),a=uA*(gl_FrontFacing?.2+k*.7:.07+k*.32);gl_FragColor=vec4(mix(uC,uE,k)*a,a*(1.-uAdd));}`}));
  m.position.y=h/2;m.renderOrder=9;const group=new THREE.Group();group.add(m);group.visible=false;return{group,u,on:false}}

/* Licht unter einem hüpfenden Körper: weicher Schein in seiner Grundform, beim Landen löst sich daraus eine feine Welle */
export function landelicht(b){
  const [x,,z]=b.userData.size,u={...tint,uA:{value:0},uW:{value:1},uH:{value:new THREE.Vector3(x/2,z/2,b.userData.sym?0:1)}};
  const m=new THREE.Mesh(new THREE.PlaneGeometry(.26,.26).rotateX(-Math.PI/2),mat({uniforms:u,polygonOffset:true,polygonOffsetFactor:-3,vertexShader:'varying vec2 v;void main(){v=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 v;uniform vec3 uC,uE,uH;uniform float uA,uW,uAdd;void main(){vec2 q=abs(v)-uH.xy;float d=uH.z>.5?length(v)-uH.x:length(max(q,0.))+min(max(q.x,q.y),0.);
     float g=exp(-pow(max(d,0.)/(.005+.017*uA),2.))*uA*mix(.5,.42,uAdd*2.),k=exp(-pow(d/.0012,2.))*uA*mix(.55,.38,uAdd*2.),p=1.-pow(1.-uW,2.6),f=pow(1.-uW,1.5);
     float r=(exp(-pow((d-p*.066)/(.0015+.0045*p),2.))*.72+exp(-pow((d-p*.036)/(.0015+.004*p),2.))*.3+exp(-pow(max(d-p*.05,0.)/.012,2.))*step(0.,d)*.1)*f;
     float a=min(1.,g+k+r);gl_FragColor=vec4(mix(uC,uE,clamp(k+r*.7,0.,1.))*a,a*(1.-uAdd));}`}));
  m.position.y=.0012;m.renderOrder=3;m.visible=false;return{m,u}}

/* Lot unter dem Greifer: zeigt beim Führen von Hand, über welcher Stelle des Tischs er steht */
export function plumb(){
  const u={...tint,uA:{value:0},uL:{value:.1}},group=new THREE.Group(),v='varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
  const line=new THREE.Mesh(new THREE.PlaneGeometry(.0013,1),mat({uniforms:u,side:THREE.DoubleSide,vertexShader:v,fragmentShader:'varying vec2 v;uniform vec3 uE;uniform float uA,uAdd,uL;void main(){float a=uA*.75*smoothstep(.35,.5,abs(fract(v.y*uL/.011)-.5)*2.)*smoothstep(0.,.12,v.y);gl_FragColor=vec4(uE*a,a*(1.-uAdd));}'}));
  const foot=new THREE.Mesh(new THREE.PlaneGeometry(.05,.05).rotateX(-Math.PI/2),mat({uniforms:u,polygonOffset:true,polygonOffsetFactor:-3,vertexShader:v,fragmentShader:'varying vec2 v;uniform vec3 uC,uE;uniform float uA,uAdd;void main(){float r=length(v*2.-1.),k=1.-smoothstep(.02,.06,abs(r-.62)),d=1.-smoothstep(.07,.11,r),g=(1.-smoothstep(.0,.62,r))*.28,a=uA*max(max(k*.8,d*.9),g);gl_FragColor=vec4(mix(uC,uE,max(k,d))*a,a*(1.-uAdd));}'}));
  foot.position.y=.0013;foot.renderOrder=5;line.renderOrder=6;group.add(line,foot);group.visible=false;
  return{group,u,set(p,cam){group.position.set(p.x,0,p.z);line.scale.y=p.y;line.position.y=p.y/2;line.rotation.y=Math.atan2(cam.position.x-p.x,cam.position.z-p.z);u.uL.value=p.y}}}
