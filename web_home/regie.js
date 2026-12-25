/* Regie des Zwillings: Farbe, Platz und Bewegung je Motiv. Die Punkte liegen fest in motive.js, hier bewegen sich nur ihre Knochen.
   z.t Zeit · z.a Akt 0–1 (beim Scrollen durch das Projekt) · z.seit Zeit seit Aufbau · z.m Maus im Motiv {x,y,z,w} · z.k Sekunden seit Klick */
import * as THREE from './three/three.module.min.js';
import {Rig,ik} from './rig.js?v=d9c1e940';
import {KARTON,BAND,PAL,BAHN,HIER,BU,STATION,WEG,STUFE,ORT,BETRIEB,KERZEN,KX,STELEN,BUCHUNG,ZELLE,TOR} from './motive.js?v=d9c1e940';
const PI=Math.PI,rad=PI/180,clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t,ss=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)},nah=(d,r)=>Math.exp(-d*d/(2*r*r));
const E=new THREE.Euler(),Q=new THREE.Quaternion(),V=new THREE.Vector3(),W=new THREE.Vector3(),M0=new THREE.Matrix4();
export const NB=64;
/* Knochen: Lage je Bauteil, dazu Deckkraft a, Leuchten g und Punktgröße k */
export class Knochen{
  constructor(){this.m=[...Array(NB)].map(()=>new THREE.Matrix4());this.g=new Float32Array(NB*3);this.leer()}
  leer(){for(let i=0;i<NB;i++){this.m[i].identity();this.g[i*3]=1;this.g[i*3+1]=0;this.g[i*3+2]=1}this.eltern=null}
  wert(i,a=1,g=0,k=1){this.g[i*3]=a;this.g[i*3+1]=g;this.g[i*3+2]=k}
  setze(i,x=0,y=0,z=0,s=1,o={}){E.set(o.rx||0,o.ry||0,o.rz||0,'YXZ');this.m[i].compose(V.set(x,y,z),Q.setFromEuler(E),W.set(s*(o.sx??1),s*(o.sy??1),s*(o.sz??1)));if(this.eltern)this.m[i].premultiply(this.eltern);this.wert(i,o.a,o.g,o.k)}
  aus(i,m,a,g,k){this.m[i].copy(m);this.wert(i,a,g,k)}}
/* Größenordnungen: Ebene l steht bei Z = l in voller Größe. innen = 1: Reise nach innen, sonst nach außen */
const ebene=(Z,l,innen,R=11)=>{const d=Z-l;return{d,s:Math.pow(R,innen?d:-d),a:ss(-.9,-.4,d)*(1-ss(.42,.9,d))}};
/* Akt ohne Scrollen (Kachel berührt): Büro und Karte richten sich auf, die Reisen gehen hin und zurück */
export const pendel=(b,t)=>{if(b==='buero'||b==='karte')return .06+.5*ss(.5,3,t);const p=t%19;return p<9?ss(-.6,9,p):p<11.5?1:1-ss(11.5,18.6,p)};

/* ---------- Farben: Grundton, Akzent (Farbton, Sättigung) ---------- */
export const FARBE={zelle:[[.52,.7],[.085,.75]],blick:[[.47,.6],[.74,.5]],welle:[[.47,.6],[.74,.5]],haken:[[.42,.6],[.47,.6]],kosmos:[[.64,.62],[.09,.75]],kohle:[[.065,.72],[.025,.7]],buero:[[.83,.5],[.55,.75]],accredo:[[.6,.68],[.53,.7]],karte:[[.47,.6],[.1,.8]],kreislauf:[[.42,.58],[.72,.5]],kalender:[[.6,.62],[.04,.7]],stele:[[.61,.62],[.54,.7]],hirn:[[.5,.62],[.72,.55]],kurse:[[.43,.6],[.975,.62]],radial:[[.49,.6],[.76,.5]],ablauf:[[.62,.68],[.42,.6]]};
/* ---------- Projekte: Bilder (Datensätze) in Reihenfolge der Projektliste ---------- */
export const MOTIV=['zelle','lsc','kosmos','kohle','buero','accredo','karte','kreislauf','kalender','stele','hirn','kurse','radial','ablauf'];
/* Wandton der Projekte, die der Roboter außerhalb der Rundfahrt holt */
export const TON={lsc:.74,accredo:.6,kreislauf:.4,kalender:.05,stele:.55,hirn:.5,kurse:.44,radial:.78,ablauf:.63};
export const FOLGE={lsc:['blick','welle','haken']};
export const TAKT=3.7;
/* liegende Motive: Maus trifft die Ebene y = 0, sonst z = 0 */
export const LIEGT={buero:1,karte:1,kosmos:0,zelle:0};

/* ---------- Platz im Bild: fx, fy (0–1), tief = Meter hinter dem Roboter, s = Größe in Bildhöhen, rx/ry = Neigung ---------- */
/* t = Projekt vor der Karte (links oben und hinter dem Roboter), s = Startansicht (rechts hinter dem Roboter), h = Hochkant */
export const PLATZ={
  zelle:{t:{fx:.305,fy:.375,tief:1.15,s:.7,welt:1},s:{fx:.8,fy:.35,tief:.95,s:.58,welt:1},h:{fx:.5,fy:.42,tief:1.2,s:.85,welt:1}},
  blick:{s:{fx:.785,fy:.205,tief:.95,s:.265}},welle:{s:{fx:.785,fy:.2,tief:.95,s:.265}},haken:{s:{fx:.785,fy:.27,tief:.95,s:.255}},
  kosmos:{t:{fx:.36,fy:.29,tief:1.35,s:.72},s:{fx:.785,fy:.28,tief:1,s:.37},h:{fx:.5,fy:.26,tief:1.35,s:.4}},
  kohle:{t:{fx:.38,fy:.3,tief:1.35,s:.66},s:{fx:.79,fy:.33,tief:1,s:.36},h:{fx:.5,fy:.25,tief:1.35,s:.36}},
  buero:{t:{fx:.36,fy:.25,tief:1.3,s:.62},s:{fx:.785,fy:.27,tief:1,s:.325},h:{fx:.5,fy:.24,tief:1.3,s:.34}},
  karte:{t:{fx:.4,fy:.3,tief:1.35,s:.62},s:{fx:.785,fy:.28,tief:1,s:.27},h:{fx:.5,fy:.26,tief:1.35,s:.3}},
  accredo:{s:{fx:.772,fy:.25,tief:.95,s:.235}},kreislauf:{s:{fx:.785,fy:.31,tief:.95,s:.35}},kalender:{s:{fx:.785,fy:.25,tief:.95,s:.33}},stele:{s:{fx:.785,fy:.27,tief:.95,s:.3}},
  hirn:{s:{fx:.785,fy:.27,tief:.95,s:.36}},kurse:{s:{fx:.785,fy:.225,tief:.95,s:.255}},radial:{s:{fx:.785,fy:.3,tief:.95,s:.27}},ablauf:{s:{fx:.785,fy:.235,tief:.95,s:.24},e:{fx:.235,fy:.27,tief:.85,s:.285},h:{fx:.47,fy:.16,tief:.9,s:.125}}};
/* Ablauf am Seitenende: eine Runde dauert RUNDE Sekunden, das Licht steht zur Zeit torZeit(i) in Tor i, danach laufen Fäden zu allen Tafeln */
export const RUNDE=9.5,ANLAUF=1.1,torZeit=i=>(1.6+TOR(i))/3.1/1.12;
/* Neigung und Eigenbewegung je Motiv: [rx, ry] in rad */
export const NEIGE={zelle:()=>[0,0],blick:z=>[-z.m.y*.12*z.m.w,z.m.x*.18*z.m.w],welle:z=>[.06,-.32+Math.sin(z.t*.3)*.08],haken:z=>[0,-.3+Math.sin(z.t*.5)*.18],
  kosmos:z=>{const g=ss(.28,.42,z.a)*(1-ss(.64,.84,z.a)),so=ss(.09,.2,z.a)*(1-ss(.3,.42,z.a));return[g*56*rad+so*34*rad+.16,0]},
  kohle:z=>[lerp(.3,.05,ss(.12,.4,z.a)),lerp(-.55,0,ss(.12,.4,z.a))+Math.sin(z.t*.2)*.07],
  buero:z=>[lerp(78,44,ss(.06,.4,z.a))*rad,lerp(0,-.42,ss(.06,.5,z.a))+Math.sin(z.t*.13)*.08],
  karte:z=>[lerp(74,43,ss(.04,.36,z.a))*rad,lerp(.0,.24,ss(.1,.9,z.a))+Math.sin(z.t*.11)*.07],
  accredo:z=>[.2,-.42+Math.sin(z.t*.25)*.07],kreislauf:z=>[-.12+Math.sin(z.t*.3)*.1,z.t*.24],kalender:z=>[.05,-.34+Math.sin(z.t*.3)*.08],stele:z=>[.04,-.2+Math.sin(z.t*.24)*.1],
  hirn:z=>[.14,z.t*.2],kurse:z=>[.1,-.36+Math.sin(z.t*.26)*.07],radial:z=>[-z.m.y*.2*z.m.w,-.16+z.m.x*.24*z.m.w],ablauf:z=>[.14,-.52+Math.sin(z.t*.22)*.08]};

/* ---------- Roboter des Motivs „UX Robot“: eigener Rechen-Arm ohne Netze ---------- */
const zellRig=new Rig([],{}),zellW=new THREE.Group();zellW.rotation.x=-PI/2;zellW.add(zellRig.root);const glieder=r=>[r.root,...r.j,r.tcp.parent,r.f1,r.f2],q6=[];
const zyl=(x,z)=>[Math.atan2(-z,x),Math.hypot(x,z)];
export const griffpunkt=new THREE.Vector3();

/* ---------- Bewegung ---------- */
export const TICK={
  zwilling(B,z){const w=z.welt;glieder(w.rig).forEach((o,i)=>B.aus(1+i,o.matrixWorld));if(w.held>=0)B.aus(11,w.panels[w.held].matrixWorld,1,.25);else B.aus(11,M0.copy(w.rig.tcp.matrixWorld).scale(W.set(.001,.001,.001)),0);
    w.bodies.forEach((o,i)=>B.aus(12+i,o.matrixWorld,o===w.greift?1:.4,o===w.greift?.8:0));w.panels.forEach((o,i)=>B.aus(15+i,o.matrixWorld,i===w.held?0:i===w.aim?1:.5,i===w.aim?.7:0,i===w.aim?1.3:1));
    B.aus(29,w.rig.tcp.matrixWorld,1,.4);B.setze(30,0,.0,0,1,{ry:w.P[0],a:.9});w.rig.j.forEach((o,i)=>B.aus(31+i,o.matrixWorld,.9,clamp(Math.abs(w.vq[i])*.9)))},

  zelle(B,z){const T=5.2,n=8,L=n*T+3.2,t=z.t%L,c=Math.min(n-1,Math.floor(t/T)),aus=ss(n*T+.3,L-.7,t),u=t<n*T?t/T-c:1,[w,h]=KARTON,px=BAND.x1-.05,py=BAND.y,pz=BAND.z;
    const platz=i=>[PAL.x+((i%4)%2-.5)*(w+.006),PAL.y+Math.floor(i/4)*(h+.002),PAL.z+(Math.floor((i%4)/2)-.5)*.044];
    const ab=(a,b)=>ss(a,b,u),hoch=.17,[tx,ty,tz]=platz(c),k=ab(.33,.55)*(1-ab(.84,1)),gx=lerp(px,tx,k),gz=lerp(pz,tz,k)+Math.sin(k*PI)*.05;
    const unten=u<.3?lerp(py+hoch,py+h*.55,ab(.02,.15))+hoch*0+ab(.21,.33)*(hoch-h*.55):lerp(ty+hoch,ty+h*.55,ab(.56,.68))+ab(.75,.85)*(hoch-h*.55),gy=u<.33?unten:u<.55?lerp(py+hoch,ty+hoch,k)+Math.sin(k*PI)*.03:u<.84?unten:lerp(py+hoch,ty+hoch,k)+Math.sin(k*PI)*.03;
    const[th,r]=zyl(gx,gz),zu=ab(.15,.2)*(1-ab(.69,.74));zellRig.set(ik(th,r,gy,0,0,q6),lerp(.0145,.0068,zu));zellW.updateMatrixWorld(true);glieder(zellRig).forEach((o,i)=>B.aus(1+i,o.matrixWorld));griffpunkt.setFromMatrixPosition(zellRig.tcp.matrixWorld);
    B.setze(11,0,0,0,1,{a:.55+.25*Math.sin(z.t*.6),ry:z.t*.03});
    // Kartons rücken auf dem Band nach; jeder behält seinen Knochen, bis er auf der Palette steht
    const vor=ab(.36,.66);for(let b=c;b<c+4;b++){const i=12+b%4,s=b-c,erg=s===0&&u>.2;let x=px-s*.13+(s?vor*.13:0);const neu=ss(BAND.x0+.02,BAND.x0+.1,x);B.setze(i,erg?gx:x,erg?gy-h*.55:py,erg?gz:pz,1,{a:erg?0:neu*(1-ss(n*T-.2,n*T+.6,t)*0),g:s===0?ab(.0,.14)*.5:0});if(s===0&&u>.8){B.setze(i,px-3*.13-.13,py,pz,1,{a:0})}}
    for(let i=0;i<n;i++){const[x,y,zz]=platz(i),da=i<c||t>=n*T,trag=i===c&&u>.2&&t<n*T,fest=i===c&&u>.72;const ax=aus*.5;if(da||fest)B.setze(16+i,x+ax,y,zz,1,{a:1-ss(.3,.95,aus),g:fest&&!da?1-ab(.72,1):0});else if(trag)B.setze(16+i,gx,gy-h*.55,gz,1,{g:.35});else B.setze(16+i,px,py,pz,1,{a:0})}
    // Kamera sieht den nächsten Karton, erkennt ihn und plant den Weg
    const such=t<n*T?Math.max(1-ab(.13,.19),ab(.88,1)*.999):0,kh=Math.max(.02,gy+.055-py-h);B.setze(24,gx,gy+.055,gz,1,{sx:lerp(.05,.12,clamp(kh/.2)),sz:lerp(.05,.12,clamp(kh/.2)),sy:kh,a:such,g:.3});
    const nx=u>.86?px:px,rast=u>.86?ab(.88,1):1;B.setze(25,nx,py,pz,lerp(1.7,1,rast),{a:t<n*T?(u>.86?rast:1-ab(.24,.34)):0,g:.5});B.setze(26,0,0,0,1,{a:t<n*T?ab(.16,.32)*(1-ab(.6,.76)):0,g:.2})},

  blick(B,z){const m=z.m,zw=z.t%5.2,li=zw>4.94?Math.sin((zw-4.94)/.26*PI):0,sx=clamp(m.x*.6*m.w+Math.sin(z.t*.7)*.12*(1-m.w),-.62,.62),sy=clamp(m.y*.7*m.w+Math.sin(z.t*.43)*.05*(1-m.w),-.5,.5);
    B.setze(0,0,0,0,1,{sy:1-li*.86});B.setze(1,sx*.62,sy*.24,.02,1,{sy:1-li*.86,ry:sx*.55,rx:-sy*.4,g:li?0:.12});B.setze(2,0,-li*.32,0,1,{sy:1-li*.3,a:.9});B.setze(3,clamp(m.x*1.25,-1.35,1.35),clamp(m.y*1.1,-.72,.72),.35,1+.12*Math.sin(z.t*3),{a:m.w*.9,rz:z.t*.4,g:.3})},
  welle(B,z){const m=z.m;for(let i=0;i<48;i++){const x=lerp(-1.25,1.25,i/47),f=z.t*2.1-Math.abs(x)*2.6,sil=.5+.5*Math.sin(f*.9)*Math.sin(f*.37+1.3),h=clamp(.06+sil*(.42+.5*Math.abs(Math.sin(x*7.3+z.t*3.1)*Math.sin(x*3.1-z.t*1.7)))*(1-.55*Math.abs(x)/1.25)+m.w*.5*nah(x-m.x,.16),.04,1.12);B.setze(1+i,0,0,0,1,{sy:h,g:h*.35+m.w*.4*nah(x-m.x,.13)})}},
  haken(B,z){const e=ss(.35,1.15,z.seit),p=nah(z.seit-1.25,.22);B.setze(1,0,0,0,lerp(.82,1,e)+p*.05,{rz:-z.t*.25,g:p*.8});B.setze(2,0,0,.04,lerp(.5,1,e)+p*.06,{a:e,g:.15+p*.9});B.setze(3,0,0,-.02,1,{rz:z.t*.06,a:.85})},

  /* Von der Erde bis zum kosmischen Netz: jede Ebene schrumpft auf den Ort, an dem sie in der nächsten liegt */
  kosmos(B,z){const Z=ss(.09,.22,z.a)+1.3*ss(.24,.42,z.a)+.7*ss(.6,.86,z.a),m=z.m,um=i=>z.t*.34/Math.pow(BAHN[i]/.31,1.5)+i*2.1,erd=.9+z.t*.02,gal=z.t*.045;
    const H=[null,[Math.cos(erd)*BAHN[2],0,-Math.sin(erd)*BAHN[2]],[HIER[0]*Math.cos(gal)+HIER[2]*Math.sin(gal),HIER[1],HIER[2]*Math.cos(gal)-HIER[0]*Math.sin(gal)],[.12,.05,-.1]],e=[0,1,2,3].map(l=>ebene(Z,l,0)),g=e.map(q=>ss(-1,0,q.d));
    const T=e.map((q,l)=>q.d<0&&l?H[l].map(v=>v*(g[l]-q.s)):l<3?H[l+1].map(v=>v*g[l+1]):[0,0,0]),setz=(i,l,x,y,w,o)=>B.setze(i,T[l][0]+x*e[l].s,T[l][1]+y*e[l].s,T[l][2]+w*e[l].s,e[l].s*(o.gr||1),{...o,a:e[l].a*(o.a??1)});
    const mo=z.t*.3+.6;setz(1,0,0,0,0,{ry:z.t*.16+m.x*.7*m.w,rx:.12,rz:-.41,g:.05});setz(17,0,0,0,0,{a:.8});setz(2,0,Math.cos(mo)*1.05,0,-Math.sin(mo)*1.05,{ry:mo});setz(3,0,0,0,0,{a:.8});
    setz(4,1,0,0,0,{g:.15+.1*Math.sin(z.t*1.3)});setz(13,1,0,0,0,{ry:z.t*.05,a:.8});BAHN.forEach((r,i)=>{const w=i===2?erd:um(i);setz(5+i,1,Math.cos(w)*r,0,-Math.sin(w)*r,{g:.3,rx:i===5?.45:0})});
    setz(14,2,0,0,0,{ry:gal,g:.06});setz(15,2,...H[2],{gr:1+.18*Math.sin(z.t*2.2),a:ss(-.25,0,e[2].d),g:.6});setz(16,3,0,0,0,{ry:Math.sin(z.t*.05)*.3,g:.45,k:1.5})},

  kohle(B,z){const Z=ss(.1,.36,z.a)+ss(.56,.72,z.a)+ss(.76,.93,z.a),e=[0,1,2,3].map(l=>ebene(Z,l,1,9)),m=z.m,atm=1+.012*Math.sin(z.t*.7);
    B.setze(1,0,0,0,e[0].s,{rx:Math.sin(z.t*.3)*.06,a:e[0].a});B.setze(2,0,0,0,e[0].s,{a:e[0].a});
    B.setze(3,0,0,Math.sin(z.t*.4)*.02,e[1].s*atm,{a:e[1].a,g:.05});B.setze(4,0,0,0,e[2].s*atm,{rz:Math.sin(z.t*.17)*.05,a:e[2].a,g:.08});
    for(let l=0;l<3;l++)B.setze(5+l,Math.sin(z.t*.31+l*2)*.03+m.x*.05*(l-1)*m.w,Math.sin(z.t*.27+l)*.02+m.y*.05*(l-1)*m.w,Math.sin(z.t*.5+l*1.6)*.03,e[3].s,{rx:Math.sin(z.t*.4+l)*.05,a:e[3].a,g:.1+.1*Math.sin(z.t*2+l*2)})},

  buero(B,z){const m=z.m,auf=ss(.05,.38,z.a),stg=id=>STATION.findIndex(s=>s[0]===id),weg=['tresen','skills','bench','qa','post'].map(stg),P=weg.map(i=>[STATION[i][1]*BU,STATION[i][2]*BU]);
    B.setze(1,0,0,0,1,{sy:lerp(.05,1,auf)});B.setze(20,0,0,0,1,{a:1,g:.2});
    // Auftrag läuft durch die fünf Phasen: Beauftragen, Planen, Bauen, Prüfen, Abliefern
    const TP=2.9,ph=(z.t/TP)%6,i=Math.min(4,Math.floor(ph)),f=ph-i,a=P[i],b=P[Math.min(4,i+1)],k=i<4?ss(.45,1,f):0,rand=z=>Math.abs(z)>.4?.316:0,ax=[a[0],a[1]>0?.316:a[1]<-.4?-.316:0],bx=[b[0],b[1]>0?.316:b[1]<-.4?-.316:0];
    B.setze(35,lerp(a[0],b[0],k),.1+Math.sin(k*PI)*.12,lerp(a[1],b[1],k),1.15+.12*Math.sin(z.t*3),{ry:z.t*.6,a:ph<5?ss(0,.2,ph)*(1-ss(4.75,5,ph)):0,g:.5});
    STATION.forEach(([,x,zz],q)=>{const d=Math.hypot(x*BU-m.x,zz*BU-m.z),n=m.w*nah(d,.17),an=weg.indexOf(q)===i&&ph<5?ss(0,.25,f)*(1-ss(.55,1,f)):0;B.setze(2+q,0,(n*.05)*auf,0,1,{sy:lerp(.04,1,ss(.05+q*.008,.3+q*.008,z.a))*(1+n*.5+an*.12),g:n*.7+an*.75})});
    // Agenten auf dem Rundweg, einige an der Werkbank
    const U=2*(18.8+8.6),ort=s=>{s=(s%U+U)%U;if(s<18.8)return[-9+s,-4.3];s-=18.8;if(s<8.6)return[9.8,-4.3+s];s-=8.6;if(s<18.8)return[9.8-s,4.3];return[-9,4.3-(s-18.8)]};
    for(let g=0;g<14;g++){let x,y;if(g<9){const v=(g%2?1:-1)*(.55+.12*(g%3)),p=ort(g*U/9+z.t*v+Math.sin(z.t*.3+g*2)*.8),r=(g%2?.35:-.35);x=p[0]+(Math.abs(p[1])<4.2?r:0);y=p[1]+(Math.abs(p[1])>4.2?r:0)}else{const w=(g-9)*3.1;x=.5+((g-9)-2)*3.2+Math.sin(z.t*.2+w)*.5;y=(g%2?1:-1)*(2.05+.15*Math.sin(z.t*.35+w))}
      const d=Math.hypot(x*BU-m.x,y*BU-m.z),n=m.w*nah(d,.14);B.setze(21+g,x*BU,n*.03+.004*Math.abs(Math.sin(z.t*4+g)),y*BU,(1+n*.35)*lerp(.3,1,auf),{g:.12+n*.8,ry:z.t+g})}},

  accredo(B,z){const m=z.m,v=z.t*.5;for(let i=0;i<6;i++){const[x]=STUFE(i),n=m.w*nah(x-m.x,.17),w=nah(((v*.5+.0)%7.2)-i*1.0-.3,.35);B.setze(1+i,0,n*.05,0,1,{g:n*.6+w*.5});if(i<5){const[gx,gy]=STUFE(i);B.setze(7+i,0,n*.03,0,1,{g:nah(((v*.5)%7.2)-i-.85,.2)*.9+n*.4})}}
    // Dokumente steigen Stufe um Stufe, bleiben je Phase kurz stehen
    for(let i=0;i<14;i++){const p=((v*.5+i*.514)%7.2),st=Math.floor(p),f=ss(.55,1,p-st),q=Math.min(6,st+f),x=-1.2+q*.44,y=-.52+Math.min(5,q)*.15,s=1-ss(5.55,6.15,p),r=(i%3-1)*.17;B.setze(12+i,x+(i%2-.5)*.05,y+.155+Math.sin(f*PI)*.09,r*(1-ss(5,6,p)),s,{ry:.35+Math.sin(z.t*.6+i)*.12,rz:Math.sin(z.t*.5+i*2)*.03,a:ss(0,.3,p)*s,g:Math.sin(f*PI)*.45})}
    const pu=nah(((v*.5*14/7.2*1)%1)-.5,.16);B.setze(26,1.42,.42,0,1+.03*pu,{ry:Math.sin(z.t*.4)*.25,rz:0,g:.15+pu*.4});B.setze(27)},

  karte(B,z){const m=z.m;B.setze(1,0,0,0,1,{a:ss(0,.12,z.a)});BETRIEB.forEach(([,la,lo],i)=>{const[x,y]=ORT(la,lo),e=ss(.16+i*.012,.3+i*.012,z.a),n=m.w*nah(Math.hypot(x-m.x,y-m.z),.16);B.setze(2+i,x-x*1,n*.045+Math.sin(z.t*1.1+i*1.7)*.004-(1-e)*.0,0,1,{sy:Math.max(.02,e)*(1+n*.18),a:e,g:n*.9+.1})});
    for(let k=0;k<4;k++){const e=ss(.2+k*.04,.38+k*.04,z.a);B.setze(14+k,0,0,0,1,{sy:lerp(.12,1,e),a:e,g:.1+.1*Math.sin(z.t*.9+k*1.6)})}},

  kreislauf(B,z){const m=z.m;B.setze(1,0,0,0,1,{rz:-z.t*.08,g:.05+m.w*.12});[[.98,PI/2],[1.02,PI/2+PI*2/3],[1.02,PI/2-PI*2/3]].forEach(([r,a],i)=>{const w=a-z.t*.0,x=Math.cos(w)*r*.98,y=Math.sin(w)*r*.98;B.setze(2+i,x,y,0,1.15+.05*Math.sin(z.t*1.4+i*2),{ry:-z.t*.24,g:.25+.35*nah((z.t*.25+i/3)%1-.5,.16)})})},

  kalender(B,z){const m=z.m,[w,h]=ZELLE,X=-3.5*w,Y=.46;B.setze(1);BUCHUNG.forEach(([sp,ze,n],i)=>{const e=ss(.25+i*.11,.95+i*.11,z.seit),x=X+(sp+n/2)*w,y=Y-(ze+.62)*h,na=m.w*nah(Math.hypot(clamp(m.x,x-n*w/2,x+n*w/2)-x,(m.y-y)*1.0)+0*(m.x-x),.12)*(Math.abs(m.x-x)<n*w/2+.05?1:0);B.setze(2+i,x-(1-e)*.35,y,.03+na*.12+(1-e)*.5,1+na*.05,{a:e,g:na*.6})});
    const ta=Math.floor(z.t/6)%5,f=ss(0,.8,z.t%6),tg=lerp((ta+4)%5,ta,ta?f:1);B.setze(15,X+(tg+.5)*w,Y-2.5*h,.02,1,{a:.75,g:.1});B.setze(14,0,lerp(.4,-.6,(z.t*.045)%1),0,1,{g:.35})},

  stele(B,z){const m=z.m;STELEN.forEach(([x,y,zz,s],k)=>{const n=m.w*nah(m.x-x,.3);B.setze(1+k,0,0,0,1,{g:n*.4});const T=4.2,t=z.t+k*1.5,ph=t%(3*T);for(let i=0;i<3;i++){let d=(ph-i*T)/T;if(d<-1)d+=3;if(d>2)d-=3;const u=d<0?ss(-.16,0,d)-1:d<1?0-ss(.84,1,d)*-0:1,ein=d<0?ss(-.16,0,d):1-ss(.84,1,d);const lage_=d<0?-(1-ein)*.5:(1-ein)*.5;B.setze(4+k*3+i,x,y+.06*s+lage_*s*.9,zz+.034*s,s,{a:d>-.16&&d<1?ein:0,g:n*.25+.05,sy:lerp(.82,1,ein)})}});
    for(let i=0;i<3;i++){const p=(z.t*.55-i*.22)%1.4;B.setze(13+i,0,.72,.12,1,{a:ss(0,.12,p)*(1-ss(.5,1.1,p)),g:.5})}},

  hirn(B,z){const m=z.m,at=1+.012*Math.sin(z.t*1.2);B.setze(1,0,0,0,at,{g:.04+.06*Math.sin(z.t*1.7)});
    const bahn=[[.22,.1],[-.5,.45],[.72,-.35]];for(let i=0;i<3;i++)B.setze(10+i,0,0,0,1,{rz:bahn[i][0],rx:bahn[i][1],a:.8});
    for(let i=0;i<8;i++){const b=i%3,r=1+b*.13,w=z.t*(.26-b*.05)*(b===1?-1:1)+i*2.4;V.set(Math.cos(w)*r,0,-Math.sin(w)*r).applyEuler(E.set(bahn[b][1],0,bahn[b][0],'YXZ'));const x=V.x,y=V.y,zz=V.z,wart=i===2?.5+.5*Math.sin(z.t*2.4):0;B.setze(2+i,x,y,zz,1.25,{ry:-z.gier,rx:-z.nick,g:.2+wart*.8})}},

  kurse(B,z){const m=z.m;B.setze(1);KERZEN.forEach(([o,c],i)=>{const x=KX(i),e=ss(i*.045,.5+i*.045,z.seit),n=m.w*nah(x-m.x,.075);let sy=e;if(i===25)sy=e*(1+.3*Math.sin(z.t*1.9)*Math.sin(z.t*.7));B.setze(2+i,0,(1-e)*-.25,n*.14,1,{a:e,g:n*.9+(i===25?.35+.3*Math.sin(z.t*3):0)})});
    B.setze(28,0,0,0,1,{a:ss(1,1.8,z.seit),g:.1});B.setze(29,0,0,0,1,{a:ss(1.3,2.1,z.seit)*(.75+.2*Math.sin(z.t*.9))});const i=clamp(Math.round((m.x+1.22)/2.44*25),0,25);B.setze(30,KX(i),0,0,1,{a:m.w*.85,g:.2})},

  radial(B,z){const m=z.m,auto=Math.floor(z.t/2.4)%8,q=Math.hypot(m.x,m.y),mw=((PI/2-Math.atan2(m.y,m.x))/(PI/4)+16.5)%8,wahl=m.w>.4&&q>.12?Math.floor(mw):auto,e0=ss(.1,.9,z.seit);
    this.v??=new Float32Array(8);for(let i=0;i<8;i++){this.v[i]=lerp(this.v[i],i===wahl?1:0,1-Math.exp(-z.dt*7));const v=this.v[i],a=PI/2-i*PI/4,e=ss(.05*i,.5+.05*i,z.seit);B.setze(2+i,Math.cos(a)*v*.045,Math.sin(a)*v*.045,v*.12,lerp(.55,1,e),{a:e*(.72+.28*v),g:v*.6});B.setze(10+i,0,0,v*.09,lerp(.76,1,v),{a:v,g:.15})}
    B.setze(1,0,0,0,lerp(.5,1,e0),{a:e0,rz:0});const w=PI/2-wahl*PI/4;this.p??=[0,0];const zx=m.w>.4?clamp(m.x,-.9,.9):Math.cos(w)*.42,zy=m.w>.4?clamp(m.y,-.9,.9):Math.sin(w)*.42;this.p[0]=lerp(this.p[0],zx,1-Math.exp(-z.dt*6));this.p[1]=lerp(this.p[1],zy,1-Math.exp(-z.dt*6));B.setze(18,this.p[0],this.p[1],.16,1.15,{a:1,g:.3})},

  ablauf(B,z){const m=z.m,p=((z.o==='e'?Math.max(0,z.seit-ANLAUF):z.t)%RUNDE)/RUNDE;for(let i=0;i<5;i++){const x=TOR(i),d=lerp(-1.6,1.5,p*1.12),n=m.w*nah(m.x-x,.16);B.setze(1+i,x,0,0,1+n*.08,{g:nah(d-x,.12)*.95+n*.5,ry:0})}B.setze(39);
    // ein Satz geht hinein, hinter „Bauen“ wird daraus Code, hinter „Prüfen“ ist er bestätigt
    for(let i=0;i<32;i++){const r=Math.floor(i/4),sp=i%4,erste=i===14,start=erste?0:.3+r*.012+sp*.02,x=lerp(-1.6,1.5,p*1.12)-(erste?0:sp*.1+r*.012),da=erste?ss(-1.6,-1.4,x):ss(TOR(1)+.2,TOR(2)+.12,x),y=erste?lerp(0,.02,ss(-.4,0,x)):lerp(0,(3.5-r)*.062,ss(TOR(1)+.1,TOR(2)+.2,x)),zz=erste?0:lerp(0,(sp-1.5)*.13,ss(TOR(1)+.1,TOR(2)+.2,x)),weg=ss(TOR(4)-.28,TOR(4)+.02,x);B.setze(6+i,x,lerp(y,0,weg),lerp(zz,0,weg),lerp(1,.3,weg),{a:da*(1-weg),g:ss(TOR(3)-.04,TOR(3)+.1,x)*.7})}
    const ax=lerp(-1.6,1.5,p*1.12),e=ss(TOR(4)+.02,TOR(4)+.3,ax)*(1-ss(.965,1,p));B.setze(38,TOR(4)+.02+ss(TOR(4)+.1,1.5,ax)*.34,.0,0,lerp(.4,1.15,e),{ry:.5+z.t*.3,a:e,g:.35})}};
