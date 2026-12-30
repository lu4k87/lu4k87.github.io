/* Wendelschrank (User 2026-12-30, Karten:C): die Karten liegen flach in Fächern, die an einer Säule wie eine Wendeltreppe schwenken.
   Das gewünschte Fach dreht vor, der Roboter greift die Karte waagerecht am Steg, zieht sie heraus und zeigt sie vor.
   Maße im Roboterrahmen (Meter): x rechts, y nach hinten, z oben. Die Front schaut zum Betrachter. */
import * as THREE from './three/three.module.min.js';
import {Rig,ik as ikP} from './rig.js?v=bbe09642';
const PI=Math.PI,rad=PI/180,clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t,ss=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
const SHZ=.2435,A2=.2002,A3=Math.hypot(.087,.22761),DEL=Math.atan2(-.22761,.087),WR=.1461;

/* ---------- Kinematik: Greifer in jede Richtung ----------
   th, r, z = Ort · tilt = Neigung aus der Senkrechten · th + aim = Himmelsrichtung, in die er sich neigt · phi = Breitseite der Karte */
const probe=new Rig([],{}),mR=new THREE.Matrix4(),mT=new THREE.Matrix4(),v3=new THREE.Vector3(),qp=[],nahe=(a,b)=>a+Math.round((b-a)/(2*PI))*2*PI;
const F4i=new THREE.Matrix4().makeRotationX(-PI/2);
export function ikA(th,r,z,phi,tilt,q,aim=0){
  const az=th+aim;probe.set(ikP(az,.3,.3,phi-PI/2,tilt,qp),0);probe.root.updateMatrixWorld(true);mT.extractRotation(probe.tcp.matrixWorld);
  v3.set(0,0,1).applyMatrix4(mT);const wx=Math.cos(th)*r-WR*v3.x,wy=Math.sin(th)*r-WR*v3.y,wz=z-WR*v3.z;
  let R=Math.hypot(wx,wy),H=wz-SHZ;const D0=Math.hypot(R,H),D=clamp(D0,.12,(A2+A3)*.9985);R*=D/D0;H*=D/D0;
  const up=Math.atan2(H,R)+Math.acos(clamp((A2*A2+D*D-A3*A3)/(2*A2*D),-1,1)),psi=Math.atan2(H-A2*Math.sin(up),R-A2*Math.cos(up)),b=psi-DEL,alt=[Number.isFinite(q[3])?q[3]:PI,Number.isFinite(q[5])?q[5]:0];
  q[0]=R<.02?th:nahe(Math.atan2(wy,wx),th);q[1]=PI/2-up;q[2]=b+q[1];
  probe.set([q[0],q[1],q[2],0,0,0],0);probe.root.updateMatrixWorld(true);mR.extractRotation(probe.j[2].matrixWorld).invert().multiply(mT).premultiply(F4i);const e=mR.elements;
  q[4]=-Math.acos(clamp(e[10],-1,1));q[3]=nahe(Math.atan2(e[9],e[8]),alt[0]);q[5]=nahe(Math.atan2(e[6],-e[2]),alt[1]);return q}

/* ---------- Maße ---------- */
const PW=.3,PH=.1875,MITTE=.0928;            // Greifpunkt → Kartenmitte
export const ZUG=.205;
const YT=.205,PX=.292,SEIT=.074,OBEN=.46,HAENG={y:-.045,z:.338};
export const SAEULE=[PX-.178,YT+MITTE];
const ort=i=>[PX,.085+(13-i)*.0258],ruhe=i=>lerp(64,205,i/13)*rad;   // Winkel der Fächer in Ruhe, oben rechts hinten → unten links

export function schrank(namen){
  const n=namen.length;
  /* Haltung aus Ort und Neigung: der Greifer neigt sich nach hinten, die Karte bleibt beim Betrachter */
  const pose=(x,y,z,tilt,g)=>{const th=Math.atan2(y,x);return{th,r:Math.hypot(x,y),z,phi:PI,tilt,g,aim:PI/2-th}};
  /* Sobald die Karte aus dem Fach ist, weicht sie um SEIT nach außen aus: links davon sitzt der Oberarm */
  const platz=(i,vor=0,hoch=0,g=.0089)=>pose(PX+SEIT*ss(.42,1,vor/ZUG),YT-vor,ort(i)[1]+hoch,PI/2,g);
  return{n,platz,ort,off:new Float32Array(n),hov:new Float32Array(n),
    frei:(i,z,g)=>pose(PX+SEIT,YT-ZUG-.005,z,PI/2,g),haeng:(i,g)=>pose(PX+SEIT,HAENG.y,HAENG.z,0,g),
    zeige:p=>({...p,phi:PI+p.phi,tilt:-.05,aim:PI/2-p.th})}}

/* ---------- Bau ---------- */
const kasten=(w,d,h,r=.002)=>{const s=new THREE.Shape(),x=w/2,y=d/2;s.moveTo(-x+r,-y);s.lineTo(x-r,-y);s.absarc(x-r,-y+r,r,-PI/2,0);s.lineTo(x,y-r);s.absarc(x-r,y-r,r,0,PI/2);s.lineTo(-x+r,y);s.absarc(-x+r,y-r,r,PI/2,PI);s.lineTo(-x,-y+r);s.absarc(-x+r,-y+r,r,PI,PI*1.5);
  const b=Math.min(.0008,h*.3,r*.5),g=new THREE.ExtrudeGeometry(s,{depth:h-2*b,bevelEnabled:true,bevelSize:b,bevelThickness:b,bevelOffset:-b,bevelSegments:2,curveSegments:10});g.translate(0,0,b);return g};
/* Namen: alle untereinander in einem Bild */
function tafel(namen,L,B,schrift){const PX_=8,w=Math.round(L*1000*PX_),h=Math.round(B*1000*PX_),c=document.createElement('canvas');c.width=w;c.height=h*namen.length;const t=new THREE.CanvasTexture(c);t.anisotropy=8;t.minFilter=THREE.LinearMipmapLinearFilter;
  const male=()=>{const x=c.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,c.width,c.height);x.fillStyle='#fff';x.textBaseline='middle';const F='"Hanken",system-ui,sans-serif';
    let g=schrift*PX_;for(const s of namen){x.font=`650 ${g}px ${F}`;const b=x.measureText(s).width;if(b>w*.985)g*=w*.985/b}
    x.font=`650 ${g}px ${F}`;namen.forEach((s,i)=>x.fillText(s,2,h*(i+.5)+g*.04));t.needsUpdate=true};
  document.fonts.load('650 20px "Hanken"').catch(()=>{}).then(male);
  const f=i=>{const g=new THREE.PlaneGeometry(L,B),u=g.attributes.uv;for(let k=0;k<4;k++)u.setY(k,1-(i+1-u.getY(k))/namen.length);return g};f.tex=t;return f}

/* W = Gruppen (echt, gespiegelt), Mk = Stoffe dazu. Liefert je Karte die beweglichen Gruppen */
const schwenke=(p,a)=>{const [sx,sy]=SAEULE,c=Math.cos(a),s=Math.sin(a);p.position.set(sx-c*sx+s*sy,sy-s*sx-c*sy,0);p.rotation.z=a};
export function baue(S,W,Mk,namen){
  const n=S.n,LED=[],SCHR=[],treff=[],fach=[[],[]],lang=.122,streifen=tafel(namen,lang,.0165,12.4),[sx,sy]=SAEULE;
  W.forEach((w,k)=>{const M=Mk[k],echt=!k,wurzel=new THREE.Group();w.add(wurzel);
    const add=(p,g,m,x=0,y=0,z=0)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=echt;if(!echt)o.renderOrder=-5;p.add(o);return o};
    const schild=(p,g,m,x,y,z)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.rotation.set(PI/2,PI,0);o.renderOrder=3;p.add(o);return o};
    const rund=(p,g,m,z)=>add(p,g.rotateX(PI/2),m,sx,sy,z);
    rund(wurzel,new THREE.CylinderGeometry(.095,.102,.062,72),M.korpus,-.02);rund(wurzel,new THREE.CylinderGeometry(.0125,.0125,OBEN+.012,36),M.frame,(OBEN+.012)/2);rund(wurzel,new THREE.CylinderGeometry(.0185,.0185,.008,36),M.korpus,OBEN+.014);
    for(let i=0;i<n;i++){const g=new THREE.Group(),[x,z]=ort(i);wurzel.add(g);fach[k].push(g);
      add(g,kasten(.312,.2,.0028,.008),M.frame,x,YT+MITTE+.002,z-.0074);add(g,kasten(.306,.0035,.0175,.0014),M.streif,x+.002,YT+PH+.006,z-.0092);rund(g,new THREE.CylinderGeometry(.0185,.0185,.0135,36),M.korpus,z-.0015);
      if(!echt)continue;const m=M.schrift.clone();m.alphaMap=streifen.tex;SCHR.push(schild(g,streifen(i),m,x+.143-lang/2,YT+PH+.0081,z));LED.push(schild(g,new THREE.PlaneGeometry(.1,.0026),M.led.clone(),x-.09,YT+PH+.0081,z));
      // Trefferfläche für den Zeiger: bleibt am Ruheplatz, sonst schwenkt das Fach unter dem Zeiger weg und geht gleich wieder zu
      const ruh=new THREE.Group(),o=new THREE.Mesh(new THREE.BoxGeometry(.312,.2,.022),M.frame);o.position.set(x,YT+MITTE+.002,z-.002);o.visible=false;o.userData.slot=i;ruh.add(o);wurzel.add(ruh);schwenke(ruh,ruhe(i));treff.push(o)}});
  S.fach=fach;S.treff=treff;S.hell=new Float32Array(n);
  /* Stellung aller Fächer aus der Öffnung 0–1 je Karte: Drehung um die Säule */
  S.stelle=(slots,o)=>{for(let k=0;k<2;k++)for(let i=0;i<n;i++)for(const p of[fach[k][i],slots[k][i].parent])schwenke(p,ruhe(i)*(1-o[i]))};
  /* Schrift und Licht: der gewünschte Platz leuchtet, alle anderen bleiben ruhig */
  const aus=new THREE.Color('#8a959d');
  S.licht=(dt,akt,held,farbe)=>{const k=1-Math.exp(-dt*8);for(let i=0;i<n;i++){const h=S.hell[i]=lerp(S.hell[i],i===akt||i===held?1:0,k),m=LED[i].material;m.color.copy(farbe).lerp(aus,1-h);m.opacity=lerp(.4,1,h);SCHR[i].material.color.setRGB(lerp(.86,1,h),lerp(.89,1,h),lerp(.92,1,h))}}}
