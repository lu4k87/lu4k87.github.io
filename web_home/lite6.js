import * as THREE from './three/three.module.min.js';
import {Rig,ik as ikR,decode} from './rig.js?v=d9c1e940';
import {trail,HINTER,kartenmaske,ghostRig,ghostBody,landelicht,plumb,tone,tint} from './geist.js?v=d9c1e940';
import {zwilling} from './zwilling.js?v=d9c1e940';
import {backdrop,studioEnv,table,rack,props,panel,signs,wallHit,PW,PH,TOP} from './buehne.js?v=d9c1e940';
import {filme,flug} from './kino.js?v=d9c1e940';
import {faeden} from './finale.js?v=d9c1e940';
import {TOR} from './motive.js?v=d9c1e940';
import {wende} from './wende.js?v=d9c1e940';
import {klang} from './klang.js?v=d9c1e940';
import {schilder} from './schild.js?v=d9c1e940';
import {FARBE,TON,MOTIV} from './regie.js?v=d9c1e940';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],root=document.documentElement;
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t,ss=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)},rad=Math.PI/180;
const calm=matchMedia('(prefers-reduced-motion:reduce)'),FOV=26,WEIT=1.5,FERN=.18; // Öffnungswinkel, in der Fahrt bis WEIT Grad mehr · FERN = Anteil, um den die Kamera beim Scrollen zwischen zwei Halten weiter weg steht
/* Ruhe beim Scrollen (User 2026-12-25): VMAX = Höchsttempo der Fahrt (1 = Echtzeit), ANFAHRT = so schnell nimmt sie Tempo auf (je Sekunde), DIREKT = Tempo der
   direkten Fahrt · SCHWENK = Anteil der Kamerawinkel aus SHOT und VIEW · TAKT Punkte und Wellen, LEBEN alles, was von selbst läuft */
const VMAX=1.6,ANFAHRT=2.2,DIREKT=1.2,SCHWENK={blick:.55,fahrt:.5,hoehe:.55},TAKT=.75,LEBEN=.5;
/* Projekte, Bilder und Leiste kommen aus der Seite. i = Platz im Regal (Kachel mit data-i), j = Karte (.card[data-j]): erst die Halte der Fahrt, dahinter
   die Gäste (.gast), h = Halt beim Scrollen. BEL sagt, welche Karte an welchem Halt steht: ein Gast löst dort die eigene ab, bis man weiterscrollt */
const A=u=>new URL(u,import.meta.url).href,tiles=$$('.tile[data-i]'),PROJ=tiles.map(a=>({i:a.dataset.i,t:a.querySelector('.nm').textContent,u:a.href,b:a.querySelector('img').src}));
const CH=$$('.card[data-j]'),N=CH.filter(c=>!c.matches('.gast')).length,IDX=CH.map(c=>PROJ.findIndex(p=>p.i===c.id)),BEL=[...Array(N).keys()],dot=$('.rail .dot'),hero=$('.hero'),scn=$('.scn');
const railB=PROJ.map((p,i)=>{const b=document.createElement('button'),n=document.createElement('span'),j=IDX.indexOf(i);b.type='button';if(j>=0&&j<N)b.className='stopp';n.textContent=n.dataset.t=p.t;b.append(n);$('.band').append(b);return b});$('.band').style.setProperty('--n',PROJ.length-1);

/* ---------- Posen (Meter, Grad) ---------- */
/* phi = Richtung der Tafel; die Backen fassen den Steg an beiden Enden, stehen also quer dazu */
const ik=(th,r,z,phi,tilt,q)=>ikR(th,r,z,phi-Math.PI/2,tilt,q);
const GO=.0089,GC=.0053,GRIPZ=.1945,LIFT=.236,RR=.335,slotA=i=>(-20+13*i)*rad;
const slot=(i,dz=0,g=GO)=>({th:slotA(i),r:dz>.1?.265:RR,z:GRIPZ+dz,phi:slotA(i),tilt:0,g});
const home=()=>({th:-124*rad,r:.29,z:.165,phi:56*rad,tilt:0,g:.0045});
/* Endblick je Projekt: Kamera steht jedes Mal anders, die Tafel dreht sich ihr zu */
const VIEW=[{a:-11,b:3,e:6,f:9},{a:27,b:14,e:12,f:8},{a:-2,b:-14,e:3.5,f:6},{a:17,b:30,e:14,f:10},{a:6,b:-9,e:5,f:9}].map(v=>({a:v.a*SCHWENK.blick,b:v.b*SCHWENK.blick,e:7+(v.e-7)*SCHWENK.hoehe,f:7+(v.f-7)*SCHWENK.hoehe}));
/* Fahrt je Wechsel: rel = Tafel zurückstellen, get = nächste greifen (Kamerawinkel, Höhe, Bildbreite in m) */
const SHOT=[{get:{az:30,el:13,W:1.5,sx:.62}},{rel:{az:-34,el:8,W:1.45,sx:.6},get:{az:-54,el:19,W:1.6,sx:.56}},{rel:{az:44,el:30,W:1.6,sx:.58},get:{az:66,el:42,W:1.55,sx:.56}},{rel:{az:-26,el:5,W:1.5,sx:.6},get:{az:-42,el:7,W:1.4,sx:.58}},{rel:{az:74,el:12,W:1.55,sx:.58},get:{az:112,el:20,W:1.6,sx:.55}}],OUT={rel:{az:-38,el:27,W:1.8,sx:.55}};
/* Gäste: Endblick reihum aus den drei Blicken, in denen die Körper frei über der Projektleiste stehen, Fahrt aus dem Platz im Regal – die Kamera steht schräg vor der Außenkante der Tafel. Zurückgestellt wird ein Gast aus dem Blick, aus dem er geholt wurde */
for(let j=N;j<CH.length;j++){const i=IDX[j],a=-20+13*i;VIEW.push(VIEW[(j-N)*2%6]);SHOT.push({get:{az:i<9?a+50:a-230,el:[9,17,12][j%3],W:1.55,sx:.57}})}
const schuss=(v,j)=>{const S=j<0?OUT:SHOT[j];return v>=0&&(v>=N||j>=N)?{...S,rel:SHOT[v].get}:S};
const show=(j=0)=>({th:(narrow?-112:-140)*rad,r:.33,z:.326,phi:(narrow?0:VIEW[j].a*.55+VIEW[j].b*.45)*rad,tilt:.05,g:GC});
/* Zwischenpunkt: hoch über dem Rack vorbei, erst danach senken */
const weit=(i,von,bis)=>Math.max(1,(slotA(i)/rad+von)/bis); // Plätze hinter den Halten der Fahrt liegen weiter weg: gleiches Tempo, mehr Zeit
const via=i=>({th:-50*rad,r:.285,z:.424,phi:slotA(i)*.6,tilt:0,g:GC}),swing=(i,T)=>T*(slotA(i)+50*rad)/(slotA(i)+140*rad);
const PK=['th','r','z','phi','tilt','g'],CK=['tx','ty','tz','W','H','az','el','sx','sy'];
let narrow=false;
const cHero=()=>narrow?{tx:0,ty:.2,tz:0,W:1.12,H:.5,az:-8,el:15,sx:.5,sy:.7}:{tx:0,ty:.225,tz:0,W:2.3*clamp(1250/root.clientWidth,1,1.2),H:1.1,az:-10,el:9.5,sx:.795,sy:.555};
const cShow=(j,k)=>{const p=show(j),v=VIEW[j],b={tx:Math.cos(p.th)*p.r,ty:.232,tz:-Math.sin(p.th)*p.r};return narrow?{...b,W:.44,H:.56,az:lerp(v.a,v.b,k)*.45,el:lerp(v.e,v.f,k),sx:.5,sy:.33}:{...b,W:1.1,H:.645,az:lerp(v.a,v.b,k),el:lerp(v.e,v.f,k),sx:.55,sy:.535}};
const cGrip=(i,c)=>{c={...c,az:c.az*SCHWENK.fahrt,el:10+(c.el-10)*SCHWENK.hoehe};const a=slotA(i);return{tx:Math.cos(a)*.17,ty:.25-c.el*.0012,tz:-Math.sin(a)*.17,W:narrow?c.W*.55:c.W,H:narrow?.8:c.W/1.745,az:c.az,el:c.el,sx:narrow?.5:c.sx,sy:narrow?.42:.52}};
const cEnd=()=>narrow?{...cHero(),sy:.32}:{...cHero(),az:17,el:11,W:1.95,H:.98,sx:.625,sy:.47};

/* ---------- Bahn: Stützpunkte → gleichmäßige Fahrt, Ecken weich verschliffen ---------- */
const DT=.02;
class Track{
  constructor(){this.p=[];this.c=[];this.h=[];this.t=0}
  P(t,v){this.p.push([t,PK.map(k=>v[k])]);return this}C(t,v){this.c.push([t,CK.map(k=>v[k])]);return this}H(t,i,v){this.h.push([t,i,v]);return this}
  bake(){const n=Math.ceil(this.T/DT)+1,line=(K,m)=>{if(K.length<2)K=[K[0],[1e9,K[0][1]]];const o=new Float32Array(n*m);let j=0;for(let i=0;i<n;i++){const t=i*DT;while(j<K.length-2&&t>K[j+1][0])j++;const a=K[j],b=K[Math.min(j+1,K.length-1)],f=b[0]>a[0]?clamp((t-a[0])/(b[0]-a[0])):1;for(let q=0;q<m;q++)o[i*m+q]=lerp(a[1][q],b[1][q],f)}return o};
    const soft=(o,m,q,s)=>{const r=Math.ceil(s*3/DT),w=[];let S=0;for(let i=-r;i<=r;i++){const v=Math.exp(-.5*(i*DT/s)**2);w.push(v);S+=v}const src=new Float32Array(n);for(let i=0;i<n;i++)src[i]=o[i*m+q];for(let i=0;i<n;i++){let a=0;for(let k=-r;k<=r;k++)a+=src[clamp(i+k,0,n-1)]*w[k+r];o[i*m+q]=a/S}};
    this.bp=line(this.p,6);if(!this.c.length)this.C(0,cHero());this.bc=line(this.c,9);for(let q=0;q<6;q++)soft(this.bp,6,q,q===5?.05:.15);for(let q=0;q<9;q++)soft(this.bc,9,q,.85);
    // beim Schließen und Öffnen der Backen exakt am Platz, davor und danach weich
    for(const[th,,v]of this.h)if(v)for(let i=Math.max(0,Math.floor((th-.25)/DT));i<=Math.min(n-1,(th+.25)/DT);i++){const w=1-ss(.06,.24,Math.abs(i*DT-th));for(let q=0;q<5;q++)this.bp[i*6+q]=lerp(this.bp[i*6+q],v[PK[q]],w)}
    this.n=n;return this}
  pose(t,P){const x=clamp(t/DT,0,this.n-1.001),i=Math.floor(x),f=x-i;for(let q=0;q<6;q++)P[q]=lerp(this.bp[i*6+q],this.bp[i*6+6+q],f)}
  at(t,P,C){const x=clamp(t/DT,0,this.n-1.001),i=Math.floor(x),f=x-i;for(let q=0;q<6;q++)P[q]=lerp(this.bp[i*6+q],this.bp[i*6+6+q],f);for(let q=0;q<9;q++)C[q]=lerp(this.bc[i*9+q],this.bc[i*9+9+q],f);let h=-1;for(const k of this.h)if(t>=k[0])h=k[1];return h}
}
/* Wechsel: gehaltene Tafel zurückstellen, nächste holen. a/b = Rack-Platz oder −1 (Grundstellung) */
function exchange(T,t,a,b,camEnd,shot,jb=0){
  if(a>=0){{const W=1.5*weit(a,140,198),w=swing(a,W);T.P(t+W-w,via(a));T.P(t+=W,slot(a,LIFT,GC))}T.P(t+=.14,slot(a,LIFT,GC)).P(t+=.75,slot(a,0,GC)).P(t+=.16,slot(a,0,GC)).P(t+=.12,slot(a,0)).H(t-.06,-1,slot(a,0)).P(t+=.14,slot(a,0));T.C(t-1.35,cGrip(a,shot.rel||shot.get));T.P(t+=.34,slot(a,.036))}
  if(b>=0){if(a>=0){T.P(t+=.34+.09*Math.abs(b-a),slot(b,.036));T.C(t,cGrip(b,shot.get))}else{T.P(t+=1.5*weit(b,124,182),slot(b,.075));T.C(t-.2,cGrip(b,shot.get))}
    T.P(t+=.36,slot(b,0)).P(t+=.14,slot(b,0)).P(t+=.13,slot(b,0,GC)).H(t-.02,b,slot(b,0)).P(t+=.18,slot(b,0,GC));T.C(t+.1,cGrip(b,{...shot.get,az:shot.get.az-Math.sign(shot.get.az)*7}));T.P(t+=.75,slot(b,LIFT,GC)).P(t+=.14,slot(b,LIFT,GC));{const W=1.5*weit(b,140,198);T.P(t+swing(b,W),via(b)).P(t+=W,show(jb))}T.C(t-.15,camEnd)}
  else{T.P(t+=.24,slot(a,.075)).P(t+=.8*weit(a,46,104),{...slot(0,.075),th:-46*rad,phi:lerp(slotA(a),56*rad,.57)}).P(t+=.6,home());T.C(t,camEnd)}
  return t}
let main,dw=[];
function plan(){
  main=new Track();dw=[];let t=.5;main.P(0,home()).P(t,home()).C(0,cHero()).C(.15,cHero()).H(0,-1);
  for(let h=0;h<N;h++){const j=BEL[h],v=h?BEL[h-1]:-1;
    // Gast gleich am ersten Halt: erst hoch, dann über die vorderen Tafeln hinweg
    if(!h&&IDX[j])main.P(t+=.6,{...slot(0,.075),th:-46*rad,phi:lerp(slotA(IDX[j]),56*rad,.57)});
    t=exchange(main,t,v<0?-1:IDX[v],IDX[j],cShow(j,0),schuss(v,j),j);const a=t;t+=2.4;main.P(t,show(j)).C(t-.1,cShow(j,1));dw.push([a,t])}
  t=exchange(main,t,IDX[BEL[N-1]],-1,cEnd(),schuss(BEL[N-1],-1));main.T=t+.8;main.P(main.T,home()).C(main.T,cEnd());main.bake()}

/* ---------- Scroll → Zeit ---------- */
let H=1,Wd=1,map=[],stops=[];
const STEP=1.75,HALF=.24,LEAD=.62;
function measure(){Wd=root.clientWidth;H=innerHeight;const top=scn.getBoundingClientRect().top+scrollY,max=root.scrollHeight-H;stops=BEL.map((_,h)=>top+(LEAD+h*STEP)*H);
  map=[[0,0],[Math.max(.62*H,top-.38*H),1.1]];stops.forEach((c,j)=>map.push([c-HALF*H,dw[j][0]],[c+HALF*H,dw[j][1]]));map.push([Math.max(max,map.at(-1)[0]+1),main.T])}
const toT=y=>{let i=0;while(i<map.length-2&&y>map[i+1][0])i++;const a=map[i],b=map[i+1];return lerp(a[1],b[1],clamp((y-a[0])/(b[0]-a[0])))};

/* ---------- Aufbau ---------- */
const canvas=$('#gl');let r;try{r=new THREE.WebGLRenderer({canvas,antialias:true,stencil:true,alpha:false,powerPreference:'high-performance'})}catch(e){canvas.remove()}
if(r)start().catch(e=>{console.error(e);root.classList.remove('gl');canvas.remove()});root.classList.remove('vor'); // ab hier entscheidet .gl, ohne 3D erscheinen die Bilder
async function start(){
 root.classList.add('gl');
 const load=new THREE.TextureLoader(),tx=(u,srgb=true)=>load.loadAsync(u).then(t=>{t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.anisotropy=8;return t});
 // Halte der Fahrt starten mit einem kleinen Bild (_v.jpg), das große kommt gleich nach dem Start: im Regal sieht man keinen Unterschied, der Roboter steht früher
 const GROSS=PROJ.map((_,i)=>CH.slice(0,N)[IDX.indexOf(i)]?.querySelector('.fb').src);
 const [parts,ink,aru,...img]=await Promise.all([fetch(A('set/lite6.z')).then(decode),tx(A('set/tisch.png'),false),tx(A('set/aruco.png'),false),...PROJ.map((p,i)=>GROSS[i]?tx(GROSS[i].replace(/\.jpg$/,'_v.jpg')).catch(()=>tx(GROSS[i])):tx(p.b))]);
 r.toneMapping=THREE.NeutralToneMapping;r.shadowMap.enabled=true;r.shadowMap.type=THREE.PCFShadowMap;r.shadowMap.autoUpdate=false;
 const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(FOV,1,.08,14);scene.environment=studioEnv(r);
 const phy=o=>new THREE.MeshPhysicalMaterial(o);
 const M={white:phy({color:'#eeeeec',roughness:.36,clearcoat:.6,clearcoatRoughness:.1}),metal:phy({color:'#80868b',roughness:.36,metalness:.22,clearcoat:.2,clearcoatRoughness:.3}),grey:phy({color:'#6d7277',roughness:.45,metalness:.3}),rubber:phy({color:'#15171a',roughness:.62}),
  table:phy({roughness:.5,clearcoat:.15,clearcoatRoughness:.4}),top:phy({roughness:.46,clearcoat:.2,clearcoatRoughness:.35,transparent:true,opacity:.9}),ink:new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-1}),
  mark:new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-2}),
  rail:phy({color:'#2b3035',roughness:.38,metalness:.6}),frame:phy({color:'#c9ced2',roughness:.3,metalness:.85}),tab:phy({color:'#d3d8db',roughness:.34,metalness:.75}),
  glass:phy({color:'#000',roughness:.06,metalness:0,envMapIntensity:.55,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false})};
 // Deckglas spiegelt nur den Raum: das Displaylicht steckt im Display und darf darin keinen Glanzpunkt werfen
 M.glass.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <lights_fragment_begin>',THREE.ShaderChunk.lights_fragment_begin.replace('NUM_POINT_LIGHTS > 0','0 > 1'))};
 // Hinter der Projektleiste blendet der Aufdruck des Tisches aus, die Namen stehen auf ruhigem Grund
 const LEISE={value:new THREE.Vector2(0,0)},TISCH={value:new THREE.Color()},leise=(m,wie,von=.95,bis=1.75)=>{m.customProgramCacheKey=()=>wie+von+bis;m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,{uLeise:LEISE,uTisch:TISCH});sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform vec2 uLeise;uniform vec3 uTisch;').replace('#include <opaque_fragment>','#include <opaque_fragment>\nfloat lz=uLeise.y*(1.-smoothstep(uLeise.x*'+von.toFixed(2)+',uLeise.x*'+bis.toFixed(2)+',gl_FragCoord.y));'+wie)}};
 for(const k of['ink','mark'])leise(M[k],'gl_FragColor.a*=1.-lz;');
 const mirM={};for(const k of['white','metal','grey','rubber','frame','tab','rail']){const m=mirM[k]=M[k].clone();m.stencilWrite=true;m.stencilRef=1;m.stencilFunc=THREE.EqualStencilFunc;m.clearcoat=0}
 const wall=backdrop(),U=wall.userData.u;scene.add(wall);
 const W0=new THREE.Group();W0.rotation.x=-Math.PI/2;scene.add(W0);
 const mir=new THREE.Group();mir.scale.y=-1;const W1=new THREE.Group();W1.rotation.x=-Math.PI/2;mir.add(W1);scene.add(mir);
 const rigs=[new Rig(parts,M),new Rig(parts,mirM)];W0.add(rigs[0].root);W1.add(rigs[1].root);const geist=ghostRig(parts);W0.add(geist.rig.root);
 const griff=new THREE.Mesh(new THREE.BoxGeometry(.1,.1,.17));griff.position.z=-.068;griff.visible=false;rigs[0].tcp.add(griff); // Griffbereich für die Maus
 scene.add(table(null,ink,aru,M));const a0=slotA(-.7),a1=slotA(PROJ.length-.3);const things=props(M),bodies=things.userData.bodies.map(b=>(leise(b.material,'gl_FragColor.rgb=mix(gl_FragColor.rgb,uTisch,lz*.86);',.82,1.12),b)),sg=signs(),SG=sg.userData;const spur=trail(TOP-.012),SP=spur.userData;leise(SG.mP,'gl_FragColor.a*=1.-lz;');const ziele=bodies.map(b=>ghostBody(b)),lot=plumb(),nach=bodies.map(b=>ghostBody(b,HINTER)),licht=bodies.map(landelicht);scene.add(rack(a0,a1,M.rail),things,sg,spur,lot.group,...ziele.map(z=>z.group),...nach.map(z=>z.group),...licht.map(l=>l.m));mir.add(rack(a0,a1,mirM.rail));
 const spiegel=bodies.map(o=>{const m=new THREE.Mesh(o.geometry,Object.assign(o.material.clone(),{stencilWrite:true,stencilRef:1,stencilFunc:THREE.EqualStencilFunc,stencilZPass:THREE.KeepStencilOp,clearcoat:0}));m.matrixAutoUpdate=false;mir.add(m);return m});
 const slots=[[],[]],pans=[[],[]];
 PROJ.forEach((p,i)=>[W0,W1].forEach((w,k)=>{const s=new THREE.Group(),q=new THREE.Group();s.rotation.z=slotA(i);q.position.set(RR,0,.008+PH/2);q.rotation.x=Math.PI/2;s.add(q);w.add(s);slots[k].push(q);const o=panel(img[i],k?{frame:mirM.frame,tab:mirM.tab}:M);if(k)o.traverse(m=>{if(m.isMesh){m.castShadow=m.receiveShadow=false;if(m.material.isMeshBasicMaterial){const v=pans[0][i].userData.im;m.material=m.material.clone();m.material.userData=v.userData;Object.assign(m.material,{film:v.film,onBeforeCompile:v.onBeforeCompile,stencilWrite:true,stencilRef:1,stencilFunc:THREE.EqualStencilFunc})}}});q.add(o);pans[k].push(o)}));
 mir.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=false;o.renderOrder=-5}});
 const KINO=filme({ids:PROJ.map(p=>p.i),us:pans[0].map(p=>p.userData.im.film),kacheln:tiles,basis:A,aus:()=>calm.matches}),FADEN=faeden(PROJ.length);scene.add(FADEN.netz);
 const WD=wende({paare:pans,daten:i=>({titel:PROJ[i].t,adresse:'lu4k87.github.io/web_'+PROJ[i].i,hinweis:root.lang==='en'?'Scan with your phone':'Mit dem Handy scannen',svg:tiles[i].querySelector('.q svg')})}),WEISS=new THREE.Color(1,1,1);
 // Lage der Tafel im Greifer: aus der echten Griffpose berechnet
 {const p=slot(0);rigs[0].set(ik(p.th,p.r,p.z,p.phi),GC);W0.updateMatrixWorld(true)}
 const HOLD=rigs[0].tcp.matrixWorld.clone().invert().multiply(slots[0][0].matrixWorld);
 // Name auf der Außenkante jeder Tafel, wie auf einem Buchrücken
 const SCHILD=schilder(PROJ.map(p=>p.t),slotA,RR+PW/2);scene.add(SCHILD.vorn);mir.add(SCHILD.spiegel);
 const maske=kartenmaske(PW+.001,PH+.001,.0096);
 const HP=new THREE.Vector3(),HQ=new THREE.Quaternion(),HS=new THREE.Vector3(),PIV=new THREE.Vector3(0,PH/2+.011,0),QX=new THREE.Vector3(1,0,0),lq=new THREE.Quaternion(),lv=new THREE.Vector3();HOLD.decompose(HP,HQ,HS);
 const key=new THREE.DirectionalLight('#fffaf3',2.6);key.position.set(-.95,1.6,1.45);key.target.position.set(.02,.1,0);key.castShadow=true;key.shadow.mapSize.set(2048,2048);Object.assign(key.shadow.camera,{left:-.72,right:.72,top:.72,bottom:-.72,near:.9,far:3.4});key.shadow.camera.updateProjectionMatrix();key.shadow.bias=-.0012;key.shadow.normalBias=.0016;
 const rim=new THREE.DirectionalLight('#dbe9ff',1.4);rim.position.set(1.4,.9,-1.6);const hemi=new THREE.HemisphereLight('#fff','#888',.35);scene.add(key,key.target,rim,hemi);
 const schein=new THREE.PointLight('#fff',0,.8,2);scene.add(schein);
 const mean=img.map(t=>{const c=document.createElement('canvas');c.width=12;c.height=8;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(t.image,0,0,12,8);const d=x.getImageData(0,0,12,8).data;let r=0,g=0,b=0,w=0;for(let i=0;i<d.length;i+=4){const m=Math.max(d[i],d[i+1],d[i+2]),k=.05+m/255;r+=d[i]*k;g+=d[i+1]*k;b+=d[i+2]*k;w+=k*255}const o=new THREE.Color().setRGB(r/w,g/w,b/w,THREE.SRGBColorSpace),h=Math.max(o.r,o.g,o.b,.02);return{c:o.multiplyScalar(1/h),l:lerp(.45,1,Math.sqrt(h))}});

 /* Blickrichtung je Stimmung: 0 = Start und Ende, danach die Projekte */
 const HG=zwilling({scene,U,rig:rigs[0],panels:pans[0],bodies,schmal:root.clientWidth<700,teile:parts.map(p=>({link:p.link,P:p.geo.attributes.position.array.slice(),I:p.geo.index.array.slice()})),
  view:m=>{const k=m?cShow(m-1,.5):cHero(),Wr=root.clientWidth,asp=Wr/innerHeight;return{az:k.az,el:k.el,x:k.tx,y:k.ty,z:k.tz,sx:(cb.l+cb.w*k.sx)/Wr,sy:k.sy,asp,d:Math.max(k.H,k.W*Math.pow(Wr/cb.w,.55)/asp)/(2*Math.tan(FOV*rad/2))}}});

 /* ---------- Lichtstimmungen ---------- */
 const C=c=>{const x=new THREE.Color().setStyle(c,THREE.LinearSRGBColorSpace);return x};// Wandfarben bleiben im Anzeige-Farbraum
 const MOOD={light:[['#f3f2ee','#87a0b3'],['#e3f0f4','#6b97ae'],['#e4e3f3','#7a7daf'],['#f2e4d8','#ab8a74'],['#efe2ea','#a37e96'],['#ddeeea','#6a9f9d']],dark:[['#3c4852','#12171b'],['#2c4a59','#0d161c'],['#3a3a66','#101120'],['#573c2e','#1a120e'],['#4f3547','#180f15'],['#28504e','#0b1817']]};
 const moods={light:MOOD.light.map(m=>m.map(C)),dark:MOOD.dark.map(m=>m.map(C))};
 // Gäste: Wandton aus der Farbe ihres Motivs, so hell und so gedämpft wie die fünf der Fahrt
 for(const i of IDX.slice(N)){const b=MOTIV[i],h=TON[b]??FARBE[b]?.[0][0]??.55,c=(s,l)=>new THREE.Color().setHSL(h,s,l,THREE.LinearSRGBColorSpace);moods.light.push([c(.4,.915),c(.27,.56)]);moods.dark.push([c(.33,.25),c(.32,.075)])}
 let mA=-1,mB=0,mp=1;const moodC=(v,i,k)=>v.copy(moods.light[i][k]).lerp(moods.dark[i][k],night);let night=root.dataset.theme==='dark'?1:0;
 const TB=[new THREE.Color('#dfe3e4'),new THREE.Color('#2c343a')],IK=[new THREE.Color('#46525b'),new THREE.Color('#aebbc4')];
 const tmp=new THREE.Color(),tmp2=new THREE.Color();
 function paint(){
  const A0=Math.max(0,mA),em=ss(0,1,mp),hm=(A0===0?1-em:0)+(mB===0?em:0);moodC(U.uLit.value,A0,0);moodC(U.uShade.value,A0,1);moodC(U.uLitB.value,mB,0);moodC(U.uShadeB.value,mB,1);U.uFr.value=mp<1?lerp(-1.7,4.4,mp):9;
  const gw=lerp(.75,.38,night);tmp.setRGB(1,1,1);U.uGlow.value.copy(U.uLit.value).lerp(tmp,gw);U.uGlowB.value.copy(U.uLitB.value).lerp(tmp,gw);U.uDark.value=night;
  const e=narrow?.35:1;U.uL.value.set(lerp(-1.5,.7,night)*e,lerp(1.1,.6,night),lerp(2.1,1.5,night),lerp(1.5,.95,night));const home0=lerp(-.05,.37,hm),du=(uc-home0)*.8;U.uL.value.x+=du;
  tmp2.copy(U.uLit.value).lerp(U.uLitB.value,em).convertSRGBToLinear();hemi.color.copy(tmp2);hemi.groundColor.copy(U.uShade.value).lerp(U.uShadeB.value,em).convertSRGBToLinear();hemi.intensity=lerp(.55,.9,night);
  key.intensity=lerp(1.75,1.35,night);rim.intensity=lerp(.9,2.2,night);scene.environmentIntensity=lerp(.6,.36,night);r.toneMappingExposure=lerp(1,1.02,night);
  tmp.copy(TB[0]).lerp(TB[1],night).lerp(tmp2,.12);M.table.color.copy(tmp);M.top.color.copy(tmp);TISCH.value.copy(tmp).multiplyScalar(lerp(.9,.5,night));M.top.opacity=lerp(.93,.87,night);M.top.envMapIntensity=M.table.envMapIntensity=lerp(.85,.3,night);M.top.roughness=lerp(.5,.62,night);M.top.clearcoat=lerp(.15,.05,night);M.ink.color.copy(IK[0]).lerp(IK[1],night);M.ink.opacity=lerp(.8,.7,night);M.mark.color.copy(M.ink.color);M.mark.opacity=lerp(.55,.36,night);tone(night);SG.col.value.copy(tint.uE.value);SG.mP.color.copy(tint.uE.value).convertSRGBToLinear()}

 /* ---------- Zustand ---------- */
 const P=new Float32Array(6),K=new Float32Array(9),P2=new Float32Array(6),K2=new Float32Array(9),q=[],lift=PROJ.map(()=>[0,0]);
 let s=0,vs=0,play=null,held=-1,px=0,py=0,mx=0,my=0,hov=-1,hov3=-1,hovB=false,orb=[0,0],orbV=[0,0],drag=null,life=0,lifeV=calm.matches?0:1,lastIn=performance.now(),running=false,last=0,tier=0,slow=0,cnt=0;
 const fold={th:-95*rad,r:.17,z:.3,phi:30*rad,tilt:0,g:0},hp=PK.map(k=>calm.matches?home()[k]:fold[k]),hvl=[0,0,0,0,0,0];
 // Klang nur, wenn eingeschaltet; ein Fehler darin schaltet ihn ab und hält nie die Szene an
 const kl=(was,...a)=>{if(tonAn)try{KL[was](...a)}catch(e){console.error(e);tonAn=false}};
 const spring=(x,v,to,w,dt)=>{const e=Math.exp(-w*dt),d=x-to,c=v+w*d;return[to+(d+c*dt)*e,(v-w*c*dt)*e]};
 let cb={l:0,w:1},pw=0,uc=0,leisteH=80;
 /* Filmkamera: fov weitet sich in der Fahrt, fahrt = Tempo der Kamera 0–1, vorgezeigt = Tafel steht im Bild */
 let fov=FOV,fahrt=0,tempo=0,vorgezeigt=0,filmAn=false,tauch=null,tour=null,hoehe=0;const kamAlt=new THREE.Vector3(0,-99,0),zielP=new THREE.Vector3(),zielQ=new THREE.Quaternion(),zielM=new THREE.Matrix4(),torP=new THREE.Vector3(),fc=[0,0,0],fC=new THREE.Color(),amb=new THREE.Color(1,1,1);let ambL=0,ambA=0;const tf=()=>2*Math.tan(fov*rad/2);
 function size(){let neu=false,n=root.clientWidth<=1100;n=n&&innerWidth/innerHeight<1.2;if(n!==narrow||!main||Math.abs(pw-innerWidth)>60){narrow=n;pw=innerWidth;plan();neu=true}measure();const W=root.clientWidth,h=innerHeight,cap=[8.2e6,5e6,3.2e6,2e6][tier];r.setPixelRatio(Math.min(devicePixelRatio,2,Math.max(.8,Math.sqrt(cap/(W*h)))));r.setSize(W,h,false);r.getDrawingBufferSize(U.uRes.value);cam.aspect=W/h;const cw=Math.min(1680,W);cb={l:(W-cw)/2,w:cw};leisteH=leiste.offsetHeight;HG.mass(CH.length);HG.stufe(tier);mir.visible=tier<2;wake()}
 const wake=()=>{lastIn=performance.now();if(!running&&!document.hidden){running=true;last=performance.now();requestAnimationFrame(tick)}};
 // Karte j an Halt h stellen, alle übrigen Halte zeigen wieder ihre eigene (h = −1: alle). Nur die Fahrten davor und dahinter ändern sich, die Halte liegen auf der Seite fest
 function belege(h,j){if(BEL.every((b,k)=>b===(k===h?j:k)))return;BEL.forEach((_,k)=>BEL[k]=k===h?j:k);plan();measure()}
 const haltVon=j=>j<0?-1:j<N?j:Math.max(0,BEL.indexOf(j));
 function goto(j,smooth=true){ // direkter Weg: Seite springt, Roboter fährt den kürzesten Wechsel. Ein Gast kommt an den Halt, an dem man gerade steht
  j=clamp(j,0,CH.length-1);drop();const near=dw.findIndex(d=>s>=d[0]-.4&&s<=d[1]+.4),da=!play&&BEL[near]===j,nah=()=>stops.reduce((b,y,h)=>Math.abs(y-scrollY)<Math.abs(stops[b]-scrollY)?h:b,0),h=da?near:j<N?j:BEL.includes(j)?BEL.indexOf(j):play?haltVon(play.j):near>=0?near:nah(),y=stops[h];cancel();if(!da)belege(h,j);
  if(!smooth||calm.matches){scrollTo({top:y,behavior:'instant'});s=toT(y);vs=0;play=null;wake();return}
  if(da){glide(y);return}
  const T=new Track(),cur={};PK.forEach((k,i)=>cur[k]=P[i]);const cc={};CK.forEach((k,i)=>cc[k]=K[i]);const a=held,auf=a<0?{...cur,g:GO}:cur;T.P(0,cur).P(.27,auf).C(0,cc).C(.05,cc).H(0,a);
  let t=.27;
  if(a<0&&cur.z<KZ)T.P(t+=.2+(.265-cur.z)/1.1,{...auf,z:.265,th:Math.min(cur.th,KA)});
  if(a===IDX[j]){T.P(t+=1.1,show(j)).C(t,cShow(j,.5))}else t=exchange(T,t,a,IDX[j],cShow(j,.5),schuss(IDX.indexOf(a),j),j);T.T=t+.5;T.P(T.T,show(j)).C(T.T,cShow(j,.5));T.bake();
  play={T,t:0,j,geist:nx===IDX[j]?nx:-1,dur:T.T,from:zeigt[0],fv:zeigt[1],c0:Float32Array.from(K),d0:rest(T,P),v0:Pv.map(v=>v/DIREKT)};scrollTo({top:y,behavior:'instant'});s=toT(y);vs=0;wake()}
 const Pv=new Float32Array(6),Po=new Float32Array(6);let PoOk=false;
 // Abstand der geglätteten Bahn zur jetzigen Haltung am Start
 const rest=(T,p)=>{const a=new Float32Array(6);T.pose(0,a);return a.map((v,i)=>p[i]-v)};
 let gl=null;const cancel=()=>{gl=null};
 function glide(y,d){const y0=scrollY,D=y-y0;if(Math.abs(D)<2)return;gl={y0,D,t:0,d:d||clamp(1.05+Math.abs(D)/H*3.15,.8,5.5)};wake()}
 let idle=0;addEventListener('scroll',()=>{if(!gl){clearTimeout(idle);idle=setTimeout(settle,170)}wake()},{passive:true});
 let dir=1,yl=scrollY,touch=false;addEventListener('touchstart',()=>{touch=true;cancel();clearTimeout(idle)},{passive:true});addEventListener('touchend',()=>{touch=false;clearTimeout(idle);idle=setTimeout(settle,260)},{passive:true});
 for(const e of['wheel','keydown','pointerdown'])addEventListener(e,()=>{cancel();clearTimeout(idle);if(e==='wheel')idle=setTimeout(settle,190)},{passive:true});
 function settle(){if(touch||calm.matches||play||gl)return;const y=scrollY,hw=HALF*H;if(y<stops[0]-hw){if(y>scn.getBoundingClientRect().top+scrollY-H*.55&&dir>0)glide(stops[0]);return}
  for(let j=0;j<N-1;j++){const a=stops[j]+hw,b=stops[j+1]-hw;if(y>a&&y<b){const f=(y-a)/(b-a);glide(f>(dir>0?.12:.88)?stops[j+1]:stops[j]);return}}}
 let active=-1,cardV=0,heroU=0;
 /* ---------- Körper umsetzen: anklicken → greifen → an freier Stelle ablegen ---------- */
 const tcpW=new THREE.Vector3(),tcpV=new THREE.Vector3();let spurOn=false,task=null,carry=null,pulse=1,lastTask=-9,sweeps=PROJ.map(()=>({on:false,v:1})),heldOld=-1,ml=[0,.6,0],mlv=[0,0,0],over=false;
 const GROB=matchMedia('(pointer:coarse)').matches;let winkT=0;let KL=null,tonAn=false,xs=0;const vj=[0,0,0,0,0,0],qAlt=[];let zuletzt=null,gewendet=false,hovK=null,hovR=-1,stand='',nx=-1,nxG=-1,nxT=0;let kach=null,hovO=null,lead=null,place=null,jobs=[],fall=null,ga=0,lean=0,intro=calm.matches?1:0,lagAt=-2;const gp=PK.map(k=>home()[k]),gv=[0,0,0,0,0,0],gq=[],lag=[0,0,0],lagV=[0,0,0],nrm=new THREE.Vector3();
 const at2=o=>({th:Math.atan2(-o.position.z,o.position.x),r:Math.hypot(o.position.x,o.position.z)});
 // Backen parallel zu einer Körperseite, möglichst ohne das Handgelenk zu verdrehen
 const yaw=o=>o.userData.hop?o.userData.hop.y1:o.rotation.y;
 const gripOf=(o,th)=>{const w=th+.6+Math.PI/2,b=yaw(o)+Math.PI/2,s=o.userData.sym;return s?b+Math.round((w-b)/s)*s:w};
 const ping=()=>{pulse=0;HG.welle(tcpW);SG.ring.position.x=Math.cos(P[0])*P[1];SG.ring.position.z=-Math.sin(P[0])*P[1]};
 // Ablageplatz: in Reichweite, vor den Karten, mit Abstand zu den anderen Körpern (auch zu deren geplanten Plätzen)
 const YA=new THREE.Vector3(0,1,0),TH0=-168*rad,TH1=-42*rad,ABST=.08,yawOf=o=>new THREE.Euler().setFromQuaternion(o.quaternion,'YXZ').y;
 const inReach=(x,z)=>{let th=Math.atan2(-z,x);if(th>75*rad)th-=2*Math.PI;th=clamp(th,TH0,TH1);const q=clamp(Math.hypot(x,z),.185,.345);return[Math.cos(th)*q,-Math.sin(th)*q]};
 const taken=o=>{const l=[];for(const b of bodies){if(b===o)continue;const q=fall&&fall.o===b&&fall.p1||b.position;if(b!==carry)l.push([q.x,q.z]);for(const j of task?[task,...jobs]:jobs)if(j.o===b)l.push([j.x,j.z])}return l};
 function fit(o,x,z){let p=inReach(x,z);const l=taken(o);for(let n=0;n<16;n++){const h=l.find(h=>Math.hypot(p[0]-h[0],p[1]-h[1])<ABST);if(!h)return p;const dx=p[0]-h[0],dz=p[1]-h[1],k=(ABST+.003)/(Math.hypot(dx,dz)||1e-4);p=inReach(h[0]+dx*k,h[1]+dz*k)}
  // zwischen zwei Nachbarn oder am Rand eingeklemmt: der nächste freie Platz in Reichweite
  let b=null,bd=9;for(let th=TH0;th<=TH1;th+=3*rad)for(let q=.185;q<.346;q+=.016){const c=[Math.cos(th)*q,-Math.sin(th)*q],d=Math.hypot(c[0]-x,c[1]-z);if(d<bd&&l.every(h=>Math.hypot(c[0]-h[0],c[1]-h[1])>=ABST)){bd=d;b=c}}return b}
 function spot(o){const l=taken(o);for(let n=0;n<240;n++){const th=(-160+Math.random()*112)*rad,q=.2+Math.random()*.125,x=Math.cos(th)*q,z=-Math.sin(th)*q;if(Math.hypot(x-o.position.x,z-o.position.z)>.15&&l.every(h=>Math.hypot(x-h[0],z-h[1])>.115))return[x,z]}return null}
 // Ghost-Körper löst sich vom echten und gleitet an den Zielplatz
 function mark(o,x,z){const g=ziele[bodies.indexOf(o)];if(!g.on){g.group.position.set(o.position.x,0,o.position.z);g.group.rotation.y=yaw(o);g.on=true}g.to=[x,z,yaw(o)+Math.atan2(-z,x)-at2(o).th]}
 /* Hüpfer: kurz abheben, leicht drehen, weich landen. Der Ghost steht schon am Landeplatz, darunter Licht, beim Aufsetzen eine feine Welle */
 let hopAt=2.2,gruss=false;const HT=.62,tq=new THREE.Quaternion();
 const frei=o=>!(calm.matches||o.userData.hop||o===carry||fall&&fall.o===o||task&&task.o===o&&!task.done||jobs.some(j=>j.o===o))&&(tcpW.y>.125||Math.hypot(tcpW.x-o.position.x,tcpW.z-o.position.z)>.072);
 function hop(o,k=1,warte=0){if(!frei(o))return;const a=Math.random()*2*Math.PI,s=Math.random()<.5?-1:1,y=o.rotation.y;o.userData.hop={t:-warte,k,y0:y,y1:y+s*(24+Math.random()*16)*rad,ax:new THREE.Vector3(Math.cos(a),0,Math.sin(a)),a:.095*k,H:.021*k};wake()}
 function landed(o){const h=o.userData.hop;if(!h)return;o.userData.hop=null;if(o!==carry){o.position.y=0;o.rotation.set(0,h.y1,0)}}
 // Setzt der Roboter etwas ab, hüpfen die anderen leicht mit, sobald die Welle bei ihnen ist
 const welle=o=>{licht[bodies.indexOf(o)].u.uW.value=0;for(const b of bodies)if(b!==o){const d=Math.hypot(b.position.x-o.position.x,b.position.z-o.position.z);hop(b,clamp(1.05-d*1.5,.45,.9),.1+d*1.3)}};
 function hops(dt,hw){
  if(hw>.6&&!calm.matches){if(!gruss&&intro>.66){gruss=true;bodies.forEach((o,i)=>hop(o,.9,i*.15));hopAt=life+4.5}else if(gruss&&life>hopAt&&!drag){hopAt=life+2.8+Math.random()*2.6;const l=bodies.filter(frei);if(l.length)hop(l[Math.floor(Math.random()*l.length)],.75)}}
  let an=false;bodies.forEach((o,i)=>{const h=o.userData.hop,l=licht[i],g=nach[i];let hell=0,geister=0;
   if(h){an=true;h.t+=dt;if(h.t>0){const f=clamp(h.t/HT),b=clamp((h.t-HT)/.15),w=Math.sin(Math.PI*f);o.position.y=h.H*4*(f*(1-f)+.055*b*(1-b));tq.setFromAxisAngle(h.ax,h.a*w);o.quaternion.setFromAxisAngle(YA,lerp(h.y0,h.y1,ss(0,1,f))).premultiply(tq);
     hell=w*h.k;geister=ss(0,.3,f)*(1-ss(.68,.95,f))*.75*h.k;if(f>=1&&!h.l){h.l=true;l.u.uW.value=1-h.k*.98;kl('holz',i,h.k,ortX(o))}g.group.rotation.y=h.y1;if(b>=1)landed(o)}}
   const w=!h&&fall&&fall.o===o&&fall.v?fall:null,ort=w?w.p1:o.position;if(w){const n=clamp(o.position.y/.04);hell=n*.9;geister=n*.75*ss(0,.3,w.t);g.group.rotation.y=w.y}
   l.u.uA.value=hell;if(l.u.uW.value<1){an=true;l.u.uW.value=Math.min(1,l.u.uW.value+dt*TAKT/1.05)}l.m.visible=hell>.004||l.u.uW.value<1;if(l.m.visible){l.m.position.x=ort.x;l.m.position.z=ort.z;l.m.rotation.y=w?w.y:h?lerp(h.y0,h.y1,ss(0,1,clamp(h.t/HT))):o.rotation.y}
   g.u.uA.value=geister;g.group.visible=geister>.004;if(g.group.visible){g.group.position.set(ort.x,0,ort.z);g.u.uPx.value=SG.u.uPx.value}
   if(mir.visible){o.updateWorldMatrix(true,false);spiegel[i].matrix.copy(o.matrixWorld)}});return an}
 const ortX=o=>pvec.setFromMatrixPosition(o.matrixWorld).project(cam).x;
 const hold=(o,x,z,up,g)=>{const a=at2(o),th=Math.atan2(-z,x);return{th,r:Math.hypot(x,z),z:up,phi:gripOf(o,a.th)+th-a.th,tilt:0,g}},above=o=>hold(o,o.position.x,o.position.z,.15,GO);
 function startTask(o,xz,au){if(play||calm.matches||o===carry)return;xz=xz||spot(o);if(!xz)return;if(!au)hop(o);if(o.userData.hop&&o.userData.hop.t<0)o.userData.hop.t=0;if(task&&task.o===o)task=null;jobs=jobs.filter(j=>j.o!==o);jobs.push({o,x:xz[0],z:xz[1],au});mark(o,xz[0],xz[1]);if(!task)next();wake()}
 function next(){const j=jobs.shift();if(!j)return;const{o}=j,a=at2(o),z=o.userData.h-.0195,g=o.userData.g,cur={};PK.forEach((k,i)=>cur[k]=hp[i]);
  const A=(z,g)=>hold(o,o.position.x,o.position.z,z,g),B=(z,g)=>hold(o,j.x,j.z,z,g),b=B(z,g),T=new Track(),far=(x,y)=>.42+Math.abs(x-y)/1.9;
  let t=.24;T.P(0,cur).P(t,cur);if(cur.th>-34*rad){const v={...A(.262,GO),th:-44*rad,r:.28};T.P(t+=far(cur.th,v.th),v);cur.th=v.th}
  T.P(t+=far(cur.th,a.th),A(.15,GO)).P(t+=.5,A(z,GO)).P(t+=.1,A(z,GO)).P(t+=.12,A(z,g)).H(0,0).H(t,1,A(z,g)).P(t+=.16,A(z,g)).P(t+=.45,A(.15,g)).P(t+=far(a.th,b.th),B(.15,g)).P(t+=.5,B(z,g)).P(t+=.1,B(z,g)).P(t+=.12,B(z,GO)).H(t-.06,0,B(z,g)).P(t+=.12,B(z,GO)).P(t+=.45,B(.15,GO));
  const free=t+.05;T.P(t+=.75,home());T.T=t+.4;T.P(T.T,home());T.bake();task={T,t:0,o,x:j.x,z:j.z,au:j.au,h:0,free,goal:PK.map(k=>b[k]),d0:rest(T,hp),v0:hvl.map(v=>v/1.12)}}
 /* Abbruch mitten im Tragen: der Arm hält kurz, die Backen öffnen, der Körper rutscht heraus. Dann gleitet er mit dem Schwung des Greifers
    weiter und setzt weich auf dem nächsten freien Platz auf; der Ghost steht schon dort */
 const FT=.55,FREI=.026;let halt=0,haltV=0,hr=1,hwL=1;
 function drop(){task=null;jobs=[];place=null;for(const g of ziele)g.on=false;if(carry){const o=carry;carry=null;fall={o,l:o.position.clone(),lq:o.quaternion.clone(),d:0,w:0};things.attach(o)}}
 function sink(dt){const f=fall,o=f.o,p=o.position;
  if(!f.v){const t=rigs[0].tcp,y0=p.y;t.updateWorldMatrix(true,false);pvec.copy(f.l).applyMatrix4(t.matrixWorld);f.w+=4.5*dt;f.d+=f.w*dt;p.set(pvec.x,Math.max(0,pvec.y-f.d),pvec.z);t.getWorldQuaternion(o.quaternion).multiply(f.lq);if(pvec.y-p.y<FREI)return;
   const v=tcpV.clone();v.y=0;v.clampLength(0,.7);v.y=Math.min(0,(p.y-y0)/Math.max(dt,.004));f.T=v.y<-.02?clamp(-3*p.y/v.y,.2,FT):FT;v.y=Math.max(v.y,-3*p.y/f.T);const x=p.x+v.x*f.T/3,z=p.z+v.z*f.T/3,n=fit(o,x,z)||inReach(x,z);f.v=v;f.t=0;f.y=yawOf(o);f.p0=p.clone();f.q0=o.quaternion.clone();f.p1=new THREE.Vector3(n[0],0,n[1]);f.q1=new THREE.Quaternion().setFromAxisAngle(YA,f.y);return}
  const u=f.t=Math.min(1,f.t+dt/f.T),k=u*u*(3-2*u);p.lerpVectors(f.p0,f.p1,k).addScaledVector(f.v,u*(1-u)*(1-u)*f.T);if(p.y<0)p.y=0;
  // liegt darunter ein anderer Körper: erst über ihn hinweg, dann hinab
  let b0=0;for(const b of bodies)if(b!==o)b0=Math.max(b0,(b.position.y+b.userData.h+.002)*(1-ss(.054,.073,Math.hypot(p.x-b.position.x,p.z-b.position.z))));if(b0>0){const e=p.y-b0,w=.2*b0;p.y=(p.y+b0+Math.sqrt(e*e+w*w))/2}
  o.quaternion.slerpQuaternions(f.q0,f.q1,k);if(u>=1){o.rotation.set(0,f.y,0);fall=null;kl('holz',bodies.indexOf(o),.8,ortX(o));licht[bodies.indexOf(o)].u.uW.value=.25}}
 const auto=now=>{if(!task&&!jobs.length&&!lead&&!place&&!play&&!drag&&!hovB&&hov<0&&hov3<0&&s<.12&&now-lastIn>3200&&now-lastIn<15000&&life-lastTask>7.5){lastTask=life;startTask(bodies[Math.floor(Math.random()*3)],null,true)}};
 let zeigt=[-1,0]; // sichtbarer Text und seine Deckkraft
 function cards(t){ // Texte laufen mit derselben Zeit wie der Roboter; bei der direkten Fahrt kommt der neue erst zur Ankunft, vorher stünde er über dem Regal
  let best=-1;cardV=0;let zj=-1;CH.forEach((c,j)=>{let v,up;if(play){const inn=ss(play.dur-1.95,play.dur-.95,play.t),out=play.fv*(1-ss(0,.8,play.t));v=j===play.j?(play.from===j?Math.max(out,inn):inn):j===play.from?out:0;up=j===play.j?1:-1}
   else if(BEL.includes(j)){const d=dw[BEL.indexOf(j)],i=ss(d[0]-.95,d[0]-.15,t),o=1-ss(d[1]+.1,d[1]+.8,t);v=i*o;up=t<(d[0]+d[1])/2?1:-1}else v=0;
   if(v>cardV){cardV=v;zj=j}c.style.visibility=v>.01?'visible':'hidden';c.style.setProperty('--v',v.toFixed(3));c.style.setProperty('--u',up);if(v>.5)best=j});zeigt=[zj,cardV];if(play)best=play.j;
  if(t>.02||play)KINO.hol(IDX[play?play.j:0]);
  if(best>=0&&best!==active){const h=haltVon(best),n=h+(h>=haltVon(active)?1:-1);if(n>=0&&n<N)KINO.hol(IDX[BEL[n]]);active=best;railB.forEach((b,i)=>b.toggleAttribute('aria-current',i===IDX[best]));mitte(IDX[best])}
  if(best<0&&!play&&t<dw[0][0]-1)active=-1;
  const weg=tauch?ss(0,.45,kurve(tauch.t)):0;leiste.style.opacity=tauch?1-weg:play?1:(ss(dw[0][0]-2.4,dw[0][0]-1.2,t)*(1-ss(dw[N-1][1]+.3,dw[N-1][1]+1.3,t))).toFixed(2);
  LEISE.value.set(leisteH*r.getPixelRatio(),leiste.style.opacity*.94);
  // Kopfzeile: oben Teil der Seite, an den Halten und am Ende blendet sie mit dem Text ein
  {const fest=!!play||t>dw[0][0]-2.4&&scrollY>H*.5,a=fest?Math.max(narrow?0:cardV,ss(main.T-1.3,main.T-.3,t))*(1-weg):1;bar.classList.toggle('fest',fest);bar.style.opacity=fest?a.toFixed(3):'';bar.style.visibility=a<.02&&!bar.contains(document.activeElement)?'hidden':'';kopf=fest?a:0}
  const ort=j=>railB[IDX[j]].offsetLeft;let x;if(play)x=lerp(play.x0??=dotX,ort(play.j),ss(.2,play.dur-.6,play.t));else{x=ort(BEL[0]);for(let h=0;h<N-1;h++)if(t>dw[h][1])x=lerp(ort(BEL[h]),ort(BEL[h+1]),ss(dw[h][1],dw[h+1][0],t))}
  dotX=x;dot.style.transform=`translateX(${x}px)`}
 // Schmales Fenster: die Leiste ist ein Band zum Wischen, das gezeigte Projekt rückt in die Mitte
 const band=$('.rail'),mitte=i=>{if(band.scrollWidth>band.clientWidth+1){const b=railB[i];band.scrollTo({left:b.offsetLeft+b.offsetWidth/2-band.clientWidth/2,behavior:calm.matches?'instant':'smooth'})}};
  // Freie Fahrt: erst hoch, dann hinüber – nie durch Karten oder Körper hindurch
 const KA=-44*rad,KB=-33*rad,KZ=.252,bodenZ=th=>lerp(.064,KZ,ss(KA,KB,th)),weitTh=z=>z>=KZ?9:lerp(KA,KB,clamp((z-.064)/(KZ-.064)));
 const Q=new Float32Array(6);
 function marks(dt,hw){ // geplante Bahn, Winkelzeiger, Lichtring, Bildglanz, Mauslicht
  SG.ptr.rotation.y=P[0];if(pulse<1){pulse=calm.matches?1:Math.min(1,pulse+dt/1.15);SG.rT.value=pulse}SG.ring.visible=pulse<1;
  const src=play?[play.T,play.t,play.dur]:task?[task.T,task.t,task.T.T]:hw<.5?[main,s,main.T]:null;let a=0;if(src){const[T,t,E]=src,n=SG.N,p=SG.pos.array,d=SG.dir.array;let len=0;for(let i=0;i<n;i++){T.pose(clamp(t+i/(n-1)*2.1,0,E),Q);const x=Math.cos(Q[0])*Q[1],z=-Math.sin(Q[0])*Q[1];for(const k of[0,3]){p[i*6+k]=x;p[i*6+k+1]=Q[2]+.0025;p[i*6+k+2]=z}}
   for(let i=0;i<n;i++){const a=Math.max(0,i-1)*6,b=Math.min(n-1,i+1)*6;for(let k=0;k<3;k++){const v=p[b+k]-p[a+k];d[i*6+k]=d[i*6+3+k]=v;len+=Math.abs(v)}}SG.pos.needsUpdate=SG.dir.needsUpdate=true;a=play||task?1:ss(.02,.35,Math.min(1,len))*(dw.some(w=>s>w[0]-.25&&s<w[1]+.1)?0:1)}
  const A=SG.u.uA;A.value=calm.matches?0:lerp(A.value,a*lerp(.62,.72,night),1-Math.exp(-dt*6));SG.line.visible=A.value>.01;SG.u.uPx.value=tf()/H;
  PROJ.forEach((_,i)=>{const lit=i===held&&P[2]>.27&&Math.abs(P[0]-slotA(i))>1.3||hw>.5&&!task&&(hov===i||hov3===i)||nx===i||FADEN.blitz[i]>.45;if(lit&&!sweeps[i].on){sweeps[i]={on:true,v:0};if(FADEN.blitz[i]>.45)kl('funke',i,ortX(pans[0][i]))}else if(!lit&&sweeps[i].on)sweeps[i]={on:false,v:1};if(sweeps[i].on&&sweeps[i].v<1)sweeps[i].v=Math.min(1,sweeps[i].v+dt*TAKT/1.3);pans[0][i].userData.im.userData.uS.value=sweeps[i].on&&!calm.matches?sweeps[i].v:-1});
  tcpV.copy(tcpW);rigs[0].tcp.getWorldPosition(tcpW);tcpV.subVectors(tcpW,tcpV).divideScalar(Math.max(dt,.004));spurOn=!calm.matches&&SP.update(tcpW.x,tcpW.y,tcpW.z,dt);spur.visible=spurOn;SP.u.uPx.value=SG.u.uPx.value;
  const kq=1-Math.exp(-dt*(place?26:8)),kf=1-Math.exp(-dt*7);ziele.forEach(g=>{const a=g.u.uA;a.value=lerp(a.value,g.on&&hw>.4?1:0,kf);g.group.visible=a.value>.004;if(!g.group.visible||!g.to)return;g.u.uPx.value=SG.u.uPx.value;const p=g.group.position;p.x=lerp(p.x,g.to[0],kq);p.z=lerp(p.z,g.to[1],kq);g.group.rotation.y=lerp(g.group.rotation.y,g.to[2],kq)});
  {const a=lot.u.uA;a.value=lerp(a.value,lead&&!lead.rel?1:0,kf);lot.group.visible=a.value>.01;if(lot.group.visible)lot.set(tcpW,cam)}if(lead&&drag&&drag.grip)tipText(place3());
  nd.set(mx,my);ray.setFromCamera(nd,cam);const w=wallHit(ray.ray.origin,ray.ray.direction),tg=w?[w[0],clamp(w[1],.12,2.4),over&&!calm.matches?1:0]:[ml[0],ml[1],0];for(let i=0;i<3;i++)[ml[i],mlv[i]]=spring(ml[i],mlv[i],tg[i],i===2?4:6.5,dt);U.uM.value.set(...ml)}
 /* Ghost-Arm wie im Digital Twin: steht zuerst am Ziel, der echte Arm folgt und geht in ihm auf */
 function ghost(dt,goal,hw,w){if(goal&&!calm.matches)for(let i=0;i<6;i++)[gp[i],gv[i]]=spring(gp[i],gv[i],goal[i],w,dt);else for(let i=0;i<6;i++){gp[i]=P[i];gv[i]=0}
  const d=Math.hypot(Math.cos(gp[0])*gp[1]-Math.cos(P[0])*P[1],Math.sin(gp[0])*gp[1]-Math.sin(P[0])*P[1],gp[2]-P[2]),to=goal&&!calm.matches?hw*ss(.03,.1,d):0;ga=lerp(ga,to,1-Math.exp(-dt*(to>ga?6:7)));const on=ga>.012;geist.rig.root.visible=on;if(on){geist.rig.set(ik(gp[0],gp[1],gp[2],gp[3],gp[4],gq),gp[5]);geist.u.uA.value=ga}}
 const fig=v=>(v<0?'−':'')+Math.abs(v),place3=()=>`X ${fig(Math.round(Math.cos(P[0])*P[1]*1000))}  Y ${fig(Math.round(Math.sin(P[0])*P[1]*1000))}  Z ${fig(Math.round(P[2]*1000))} mm`;
 const leiste=$('.leiste'),lauf=$('.lauf'),bar=$('.bar');let dotX=0,kopf=0,tor=-1;const ray=new THREE.Raycaster(),nd=new THREE.Vector2(),pvec=new THREE.Vector3();
 let weit=0; // größter Abstand zum Ziel seit dem letzten Stillstand
 function frame(dt){
  if(gl){gl.t+=dt;const f=clamp(gl.t/gl.d),e=.5-Math.cos(f*Math.PI)/2;scrollTo({top:gl.y0+gl.D*e,behavior:'instant'});if(f>=1)gl=null}
  const y=scrollY;if(Math.abs(y-yl)>1)dir=y>yl?1:-1;yl=y;
  let to=tauch?s:toT(y);if(calm.matches){let b=0,bd=1e9;[0,...dw.map(d=>(d[0]+d[1])/2),main.T].forEach(v=>{if(Math.abs(v-to)<bd){bd=Math.abs(v-to);b=v}});s=b;vs=0}else{const s0=s,v0=vs;[s,vs]=spring(s,vs,to,6,dt);
   // Tempolimit: starkes Drehen am Mausrad beschleunigt nichts. Ein Sprung über mehrere Projekte dauert so lange wie der über eines, sonst liefe die Szene ewig nach
   weit=Math.abs(to-s)<.05?0:Math.max(weit,Math.abs(to-s));const x=Math.max(1,weit/9.5),m=VMAX*x;let v=clamp((s-s0)/Math.max(dt,.001),-m,m);if(v*v0>=0&&Math.abs(v)>Math.abs(v0))v=v0+clamp(v-v0,-ANFAHRT*x*dt,ANFAHRT*x*dt);if(Math.abs(v)<Math.abs(vs)||Math.abs(vs)>m){s=s0+v*dt;vs=v}}
  // Weitergescrollt: am nächsten Halt bekommt der Halt des Gastes sein eigenes Projekt zurück. Im Stand ändert das nichts am Bild, nur die Zeiten danach verschieben sich
  if(!play&&BEL.some((b,h)=>b!==h)){const g=BEL.findIndex((b,h)=>b!==h),w=dw.findIndex(d=>s>d[0]+.2&&s<d[1]-.2),ende=s>main.T-.3;if(s<.05||ende||w>=0&&w!==g){const o=()=>ende?main.T:w>=0?dw[w][0]:0,a=o();belege(-1);s+=o()-a;to=tauch?s:toT(y)}}
  const k=calm.matches?1:1-Math.exp(-dt*5);px=lerp(px,mx,k);py=lerp(py,my,k);
  if(play){play.t+=dt*DIREKT;held=play.T.at(play.t,P,K);const f=ss(0,.6,play.t),g=ss(play.dur-.7,play.dur,play.t);main.at(s,P2,K2);for(let i=0;i<6;i++)P[i]=lerp(P[i]+play.d0[i]*(1-f)+play.v0[i]*play.t*Math.exp(-play.t/.13),P2[i],g);for(let i=0;i<9;i++)K[i]=lerp(lerp(play.c0[i],K[i],f),K2[i],g);if(play.t>=play.dur){play=null}}
  else held=main.at(s,P,K);
  // Startbereich: Arm folgt Maus und berührter Kachel
  const hero0=play?0:1-ss(.05,1.1,s),hs=hwNow(),hz=play?0:Math.min(hs,hwAt(to)),aim=hs>.5?(hov>=0?hov:hov3):-1;
  // Lage hat gewechselt (angekommen, abgefahren, gewendet): neu deuten, was unter dem ruhenden Zeiger liegt
  const halt_=amHalt(),st=(hs>.5)+'|'+halt_+'|'+WD.z;if(st!==stand&&!drag){stand=st;if(over&&zuletzt){zuletzt.frei=free({target:document.elementFromPoint(zuletzt.clientX,zuletzt.clientY)||document.body});deuten(zuletzt,performance.now()-zuletzt.t>700)}CH.forEach((c,j)=>c.querySelector('.qr').toggleAttribute('data-an',j===active&&WD.z!==0))}
  // Am Halt: berührte Tafel im Regal oder berührter Name in der Leiste hebt sich, der Geist zeigt, wo der Roboter zugreift
    // Finger haben keinen Mauszeiger-Text: beim ersten Halt dreht sich die Tafel einmal kurz an
  if(halt_&&winkT<1&&GROB&&!gewendet&&(winkT+=dt/.9)>=1)WD.winken();
  {const i=halt_&&!drag?hovR>=0?hovR:hov3:-1,n=i===held?-1:i;if(n!==nx){nx=n;nxT=0}else nxT+=dt;if(nx<0)nxG=-1;else if(nxT>.14)nxG=nx}
  // Greifer noch tief oder Körper noch in den Backen: Arm hält, erst hoch, dann hinüber
  if(!play&&(fall&&!fall.v||!task&&hp[2]<.052&&hwL>.5)){if(halt<1)hr=hwL;halt=1;haltV=0}else if(halt){[halt,haltV]=spring(halt,haltV,0,10,dt);if(halt<.003)halt=0}const hw=hwL=play?0:lerp(hs,hr,halt*Math.max(1-ss(.7,1.7,s),ss(main.T-1.3,main.T-.8,s)));
  const now=performance.now();let goal=null;
  // Maus auf dem Körper hat Vorrang: von sich aus holt der Roboter ihn dann nicht
  if(hovO&&!drag){if(task&&task.au&&!task.h&&task.o===hovO){drop();hop(hovO)}else if(hovO===carry){hovO=null;hovB=false;root.dataset.cur='';tipText('')}}
  if(task?hz<.6||aim>=0&&!task.h&&task.au:hz<.6&&(place||jobs.length))drop();else if(!task&&jobs.length)next();
  if(lead&&(hw<.4||task||!drag&&aim>=0||lead.rel&&now-lead.rel>2400))lead=null;
  if(task){task.t+=dt*1.12;const h=task.T.at(task.t,P2,K2),f=ss(0,.35,task.t);const wl=lerp(hw,1,1-ss(.02,.07,lerp(P[2],P2[2]+task.d0[2]*(1-f),hw)));for(let i=0;i<6;i++){const v=P2[i]+task.d0[i]*(1-f)+task.v0[i]*task.t*Math.exp(-task.t/.12);hvl[i]=(v-hp[i])/Math.max(dt,.004);hp[i]=v;P[i]=lerp(P[i],v,i===2?hw:wl)}task.nh=h;if(!task.done)goal=place?null:task.goal}
  else if(hw>0){const free0=!lead&&!place,h=lead?{...lead.p}:place?above(place.o):aim>=0?slot(aim,.062,GO):home();if(aim<0&&!narrow&&free0){h.th+=px*.2;h.z+=py*.05;h.r+=py*.012;h.phi+=px*.35}
   if(!lead){h.th+=Math.sin(life*.55)*.012;h.z+=Math.sin(life*.8)*.003}
   goal=PK.map(n=>h[n]);const dth=Math.abs(h.th-hp[0]),want=[...goal];if(!lead){want[2]+=ss(.12,.7,dth)*.085;want[1]-=ss(.12,.7,dth)*.03}
   // Beim Laden steht zuerst der Ghost, dann faltet sich der echte Arm hinein
   if(intro<1)intro=Math.min(1,intro+dt/2.8);const iw=ss(.16,.62,intro),wm=lead?9.5:0,tief=lerp(.05,1,ss(.012,.055,hp[2]));want[0]=Math.min(want[0],weitTh(hp[2]));want[2]=Math.max(want[2],bodenZ(hp[0]));
   for(let i=0;i<6;i++){if(calm.matches)hp[i]=want[i];else[hp[i],hvl[i]]=spring(hp[i],hvl[i],i===0||i===3?hp[i]+clamp(want[i]-hp[i],-1.05,1.05):want[i],i===5?14:(wm||(i===0||i===3?5.2:6)*lerp(.02,1,iw))*(i===2?1:tief),dt);P[i]=lerp(P[i],hp[i],hw)}}
  else{intro=1;for(let i=0;i<6;i++){hp[i]=P[i];hvl[i]=0}}
  if(place&&hw>.4)goal=PK.map(k=>place.p[k]);
  if(!goal&&hw<.01&&!calm.matches){const i=play?.geist>=0&&held!==play.geist?play.geist:nxG;if(i>=0){const h=slot(i,play?0:.022,GO);goal=PK.map(k=>h[k]);goal[2]+=ss(.12,.7,Math.abs(goal[0]-gp[0]))*.11}else if(ga>.012)goal=[...P]}
  ghost(dt,goal,hw>.01?hw:.9,lead||place?28:hw>.01?12:9);
  for(let i=0;i<6;i++){Pv[i]=PoOk?(P[i]-Po[i])/Math.max(dt,.004):0;Po[i]=P[i]}PoOk=true;
  {const t=[Math.cos(P[0])*P[1],P[2],-Math.sin(P[0])*P[1]];if(lagAt!==held||calm.matches){for(let i=0;i<3;i++){lag[i]=t[i];lagV[i]=0}lagAt=held}else{const m=Math.min(1,.24/(Math.hypot(t[0]-lag[0],t[1]-lag[1],t[2]-lag[2])||1));for(let i=0;i<3;i++)[lag[i],lagV[i]]=spring(t[i]+(lag[i]-t[i])*m,lagV[i],t[i],8,dt)}
   if(held>=0){nrm.setFromMatrixColumn(pans[0][held].matrixWorld,2);lean=clamp(((t[0]-lag[0])*nrm.x+(t[1]-lag[1])*nrm.y+(t[2]-lag[2])*nrm.z)*.7,-.11,.11)*ss(.26,.32,P[2])}else lean=0;lq.setFromAxisAngle(QX,lean);lv.copy(PIV).applyQuaternion(lq).negate().add(PIV).applyQuaternion(HQ).add(HP)}
  let still=1;PROJ.forEach((_,i)=>{const bz=FADEN.blitz[i],w=hw>.5&&aim===i?.026:nx===i?.022:bz*.013,l=lift[i];if(calm.matches)l[0]=w;else[l[0],l[1]]=spring(l[0],l[1],w,9,dt);if(Math.abs(l[0]-w)>1e-4)still=0;
   for(const n of[0,1]){const o=pans[n][i];if(i===held){if(o.parent!==rigs[n].tcp){rigs[n].tcp.add(o);o.scale.copy(HS)}o.position.copy(lv);o.quaternion.copy(HQ).multiply(lq)}else{if(o.parent!==slots[n][i]){slots[n][i].add(o);o.quaternion.identity();o.position.set(0,0,0)}o.position.y=l[0]}const w2=i===held||hw>.5&&aim===i||nx===i?1:Math.min(1,bz*1.3),c=o.userData.im.color,g=lerp(lerp(.9,.5,night),lerp(1,.94,night),w2),v=calm.matches?g:lerp(c.r,g,1-Math.exp(-dt*6));c.setScalar(v)}});
  const pr0=vorgezeigt=held>=0?ss(.27,.318,P[2])*ss(1.2,2,Math.abs(P[0]-slotA(held))):0,te=tauch?kurve(tauch.t):0,pr=pr0*(1-te),dreht=WD.tick(dt,held,halt_,root.lang),hinten=held>=0?WD.hinten:0; // vorgezeigte Tafel neigt sich zur Maus
  for(const m of WD.mat)m.color.setScalar(lerp(.98,.93,night));
  filmAn=KINO.tick(dt,{halt:!tauch&&hinten<.5&&(pr0>.45||pr0>.05&&KINO.alle[held]?.u.uFa.value>.5&&vs>=0)?held:-1,zeig:hs>.5&&!task&&!drag?(hov>=0?hov:hov3):-1,kachelnFrei:hov>=0&&!document.querySelector('.showqr')});
  // Farbe des Displays: Standbild, mit laufendem Film dessen Farbe im Moment. Sie beleuchtet Roboter, Tisch und Wand
  let hell=0;if(held>=0){const f=KINO.alle[held],k=f?f.u.uFa.value:0;fC.copy(mean[held].c);hell=mean[held].l;if(k>0&&f.farbe(fc)){tmp.setRGB(fc[0],fc[1],fc[2],THREE.SRGBColorSpace);const h=Math.max(tmp.r,tmp.g,tmp.b,.02);fC.lerp(tmp.multiplyScalar(1/h),k);hell=lerp(hell,lerp(.45,1,Math.sqrt(h)),k)}if(hinten>0){fC.lerp(WEISS,hinten);hell=lerp(hell,1,hinten)}}
  {const k=calm.matches?1:1-Math.exp(-dt*4);ambA=lerp(ambA,pr0,k);if(held>=0){tmp.copy(fC).convertLinearToSRGB();amb.lerp(tmp,1-Math.exp(-dt*6));ambL=lerp(ambL,hell,1-Math.exp(-dt*6))}U.uAmF.value.copy(amb);U.uAmP.value.z=ambA;U.uAmP.value.w=ambL}
  {const to=held>=0?pr0*hell*lerp(.01,.042,night):0;schein.intensity=calm.matches?to:lerp(schein.intensity,to,1-Math.exp(-dt*5));if(held>=0){const v=Math.sign(nrm.x*(cam.position.x-tcpW.x)+nrm.z*(cam.position.z-tcpW.z))||1;schein.color.copy(fC);schein.position.set(tcpW.x+nrm.x*v*.1,tcpW.y-.12,tcpW.z+nrm.z*v*.1)}}
  // Glanzlichter auf dem Lack wandern mit der Maus
  scene.environmentRotation.y=px*.34;scene.environmentRotation.x=-py*.12;rim.position.x=1.4+px*.5;
  ik(P[0],P[1],P[2]+Math.sin(life*.7)*.0015*pr,P[3]+px*.13*pr+WD.d*(held>=0?ss(.5,1.1,Math.abs(P[0]-slotA(held))):0),P[4]-py*.07*pr,q);for(const g of rigs)g.set(q,P[5]);
  if(task){if(task.nh!==task.h){task.h=task.nh;W0.updateWorldMatrix(true,true);task.h?kl('greifen',xs):kl('holz',bodies.indexOf(task.o),1,xs);if(task.h){carry=task.o;landed(carry);rigs[0].tcp.attach(carry)}else if(carry){things.attach(carry);const y=yawOf(carry);carry.position.set(task.x,0,task.z);carry.rotation.set(0,y,0);ziele[bodies.indexOf(carry)].on=false;const o=carry;carry=null;task.done=true;welle(o)}ping()}if(task.t>=task.T.T||task.done&&task.t>=task.free&&jobs.length){task=null;lastTask=life}}
  if(fall)sink(dt);
  if(held!==heldOld){if(vs||play){ping();kl(held>=0?'greifen':'ablegen',xs)}heldOld=held;maske.visible=held>=0;if(held>=0)pans[0][held].add(maske)}
  marks(dt,hw);const hu=hops(dt,hw);
  if(!drag){for(const i of[0,1]){orb[i]+=orbV[i]*dt;orbV[i]*=Math.exp(-dt*3.2)}const back=Math.exp(-dt*(Math.abs(vs)>.05||play?3.5:0));orb[0]*=back;orb[1]*=back}orb[0]=clamp(orb[0],-55,55);orb[1]=clamp(orb[1],-9,34);
  let jf=0;if(!play&&!calm.matches)for(let j=0;j<=N;j++){const a=j?dw[j-1][1]:1.1,b=j<N?dw[j][0]:main.T-.4;if(s>a&&s<b)jf=FERN*ss(0,1.2,s-a)*ss(0,1.2,b-s)}
  K[6]=Math.max(3.5,K[6]);
  const asp=cam.aspect,Wr=root.clientWidth,weite=()=>Math.max(K[4],K[3]*Math.pow(Wr/cb.w,.55)/asp)/tf(),az=(K[5]+orb[0]+px*1.6+Math.sin(life*.21)*.5)*rad,el=(K[6]+orb[1]-py*1.1)*rad;
  // FERN nur, soweit hinter der Kamera Platz ist: 3,3 m um die Raummitte, ab 3,35 m öffnet sich die Wand (uCut)
  if(jf){const ce=Math.cos(el),z=K[2]-1.5,b=(K[0]*Math.sin(az)+z*Math.cos(az))*ce,q=b*b-ce*ce*(K[0]*K[0]+z*z-3.3*3.3),f=1+clamp((Math.sqrt(Math.max(0,q))-b)/(ce*ce*weite())-1,0,jf);K[3]*=f;K[4]*=f}
  const d=weite();
  cam.position.set(K[0]+Math.sin(az)*Math.cos(el)*d,K[1]+Math.sin(el)*d,K[2]+Math.cos(az)*Math.cos(el)*d);cam.lookAt(K[0],K[1],K[2]);
  // Tempo der Kamera steuert Objektiv, Schärfe und Lichtspuren. Gemessen am Weg bei festem Objektiv, sonst schaukelt es sich auf; träge, damit es zwischen zwei Mausrad-Rasten nicht pumpt
  {const d0=d*tf()/(2*Math.tan(FOV*rad/2));zielP.set(K[0]+Math.sin(az)*Math.cos(el)*d0,K[1]+Math.sin(el)*d0,K[2]+Math.cos(az)*Math.cos(el)*d0);const v=kamAlt.y<-9||calm.matches?0:kamAlt.distanceTo(zielP)/Math.max(dt,.004)/d0;kamAlt.copy(zielP);const f=tauch?0:ss(.1,.5,v);tempo=lerp(tempo,f,1-Math.exp(-dt*(f>tempo?2.6:.95)));fahrt=lerp(fahrt,tempo,1-Math.exp(-dt*3));fov=calm.matches||tauch?lerp(FOV,fov,Math.exp(-dt*6)):FOV+WEIT*fahrt;cam.fov=fov}
  if(tauch)eintauchen(te,pr0);
  cam.updateMatrixWorld();
  {const c=cam.position,w=wallHit(c,pvec.set(K[0]-c.x,K[1]-c.y,K[2]-c.z).normalize());if(w)uc=w[0]}U.uCut.value=Math.hypot(cam.position.x,cam.position.z-1.5)>3.35?1:0;
  let sy=K[8];if(narrow&&hero0>0){const b=hero.getBoundingClientRect(),pad=parseFloat(getComputedStyle(hero).paddingBottom);heroU=(b.bottom-pad)/H;sy=lerp(sy,(b.bottom-pad*.5)/H,1-ss(.3,1.6,s))}
  let sx=(cb.l+cb.w*K[7])/Wr;if(!narrow&&Wr>cb.w*1.1&&!play){const wide=d*tf()*asp,x=(tiles[4].parentElement.nextElementSibling?tiles[4].getBoundingClientRect().right:0)/Wr+.545/wide+.004;sx=lerp(Math.min(x,.8),sx,ss(.4,2.4,s))}if(te){sx=lerp(sx,.5,te);sy=lerp(sy,.5,te)}cam.setViewOffset(Wr,H,(.5-sx)*Wr,(.5-sy)*H,Wr,H);
  if(ambA>.002){const c=cam.position,o=held>=0?pans[0][held].matrixWorld:null;if(o)pvec.setFromMatrixPosition(o).sub(c).normalize();const w=o&&wallHit(c,pvec);if(w){U.uAmP.value.x=w[0];U.uAmP.value.y=clamp(w[1],.3,1.7)}}
  // Lichtstimmung folgt dem Projekt
  let m=0;if(play)m=play.t>play.dur*.42?play.j+1:Math.max(0,play.from+1);else for(let j=0;j<N;j++)if(s>(j?(dw[j-1][1]+dw[j][0])/2:dw[0][0]-2.4))m=BEL[j]+1;if(!play&&s>dw[N-1][1]+2.2)m=0;
  // Der neue Lichtton breitet sich als weiche Welle von der Karte über die Wand aus
  if(mA<0||calm.matches){mA=mB=m;mp=1}else if(mp<1){mp=Math.min(1,mp+dt/3.8*(m!==mB?2.6:1));if(mp>=1)mA=mB}else if(m!==mB){mB=m;mp=0;kl('akkord',m);const c=cam.position,w=wallHit(c,pvec.set(tcpW.x-c.x,tcpW.y-c.y,tcpW.z-c.z).normalize());if(w)U.uO.value.set(w[0],clamp(w[1],.15,1.4))}
  const nt=root.dataset.theme==='dark'?1:0;night=Math.abs(night-nt)<.003||calm.matches?nt:lerp(night,nt,1-Math.exp(-dt*5));paint();
  cards(s);SCHILD.update({cam,dt,held,akt:nx>=0?nx:aim,night,calm:calm.matches,hoch:i=>slots[0][i].position.z+lift[i][0]});const endeV=ss(main.T-1.3,main.T-.3,s),hgAn=HG.update({echt:dt,tf:tf(),fahrt,nah:hovO||carry||lead||place||drag&&drag.body?1:drag&&drag.wend&&drag.moved?.8:hinten*.8,tauch:tauch&&{i:tauch.i,j:tauch.j,e:te},dt:dt*TAKT,t:life,P,held,mA,mB,mp,night,calm:calm.matches,narrow,start:hero0,leise:[leisteH/H,leiste.style.opacity*.96],karte:cardV,ende:endeV,s,vs,play,dw,BEL,IDX,aim,kach,kopf,tor,greift:carry||hovO,orb,px,py,cam,d,ml,ray:ray.ray,cb,W:Wr,unten:heroU,sicht:{tf:tf(),az:K[5],el:K[6],x:K[0],y:K[1],z:K[2],sx,sy,asp,d}});root.style.setProperty('--pe',ss(main.T-2.6,main.T-.5,s).toFixed(3));moveTip(dt);
  // Motoren: Tempo der Gelenke, Ort des Greifers im Bild
  if(tonAn){xs=pvec.copy(tcpW).project(cam).x;const neu=!qAlt.length;for(let i=0;i<6;i++){vj[i]=neu?0:clamp((q[i]-qAlt[i])/Math.max(dt,.004),-3,3);qAlt[i]=q[i]}kl('arm',vj,xs)}
  const da=endeV>.5&&!calm.matches,von=da?HG.ort('ablauf',torP.set(TOR(4)+.06,0,0)):null,fa=FADEN.tick(dt,da,HG.zeitImBild,von,(i,v)=>v.set(0,PH/2+.02,0).applyMatrix4(pans[0][i].matrixWorld),tf()/H);schritte(da&&von?FADEN.stand(HG.zeitImBild):null);rundfahrt(dt,pr0);
  return hgAn||fa||filmAn||dreht||halt_&&GROB&&winkT<1||nx>=0&&nxT<1.2||tauch||fahrt>.004||gl||play||drag||task||fall||hu||spurOn||lead||ga>.012||intro<1||Math.abs(lean)>.0004||ziele.some(z=>z.on||z.u.uA.value>.004)||lot.u.uA.value>.01||pulse<1||sweeps.some(x=>x.on&&x.v<1)||mlv.some(v=>Math.abs(v)>.003)||Math.abs(s-to)>.0008||Math.abs(vs)>.002||hvl.some(v=>Math.abs(v)>.0006)||mp<1||night!==nt||!still||Math.abs(px-mx)+Math.abs(py-my)>.002||Math.abs(orbV[0])+Math.abs(orbV[1])>.05}
 /* ---------- Eintauchen: die Kamera fliegt in das vorgezeigte Display hinein, dann öffnet sich das Projekt ---------- */
 const kurve=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
 function eintauchen(e,frei){
  if(tauch.r<0||tauch.t>0||Math.abs(WD.d)<.9)tauch.t=clamp(tauch.t+tauch.dt*tauch.r/.95);root.style.setProperty('--tv',ss(0,.45,e).toFixed(3));
  if(held>=0&&frei>.2){const o=pans[0][held],asp=cam.aspect,D=Math.min(PH,PW/asp)/(2*Math.tan(FOV*rad/2))*.985;pvec.setFromMatrixPosition(o.matrixWorld);nrm.setFromMatrixColumn(o.matrixWorld,2);const v=Math.sign(nrm.dot(zielP.subVectors(cam.position,pvec)))||1;
   zielP.copy(pvec).addScaledVector(nrm,v*D);lv.setFromMatrixColumn(o.matrixWorld,1);zielM.lookAt(zielP,pvec,lv);zielQ.setFromRotationMatrix(zielM);cam.position.lerp(zielP,e);cam.quaternion.slerp(zielQ,ss(0,.8,e))}
  if(tauch.r>0&&tauch.t>=1&&!tauch.weg){tauch.weg=true;location.href=tauch.u;const t=tauch;setTimeout(()=>{if(tauch===t&&t.weg)auftauchen()},7000)}
  if(tauch.r<0&&tauch.t<=0){tauch=null;root.style.removeProperty('--tv');root.classList.remove('tief');wake()}}
 const auftauchen=()=>{if(tauch){if(tauch.r>0)kl('flug',false);tauch.r=-1;tauch.weg=false;wake()}};
 /* Projekt öffnen: aus der Hand des Roboters fliegt die Kamera hinein, aus Kachel oder Regal wächst das Bild auf den ganzen Schirm */
 let flieger=null;
 const vorn=i=>{const o=pans[0][i],p=new THREE.Vector3().setFromMatrixPosition(o.matrixWorld),n=new THREE.Vector3().setFromMatrixColumn(o.matrixWorld,2);return Math.sign(n.dot(p.subVectors(cam.position,p)))||1};
 const ecken3=i=>{const v=vorn(i),R=root.clientWidth;return[[-v,1],[v,1],[v,-1],[-v,-1]].map(([a,b])=>{pvec.set(a*PW/2,b*PH/2,0).applyMatrix4(pans[0][i].matrixWorld).project(cam);return[(pvec.x+1)/2*R,(1-pvec.y)/2*H]})};
 const eckenK=i=>{const b=tiles[i].querySelector('.ph').getBoundingClientRect();return[[b.left,b.top],[b.right,b.top],[b.right,b.bottom],[b.left,b.bottom]]};
 function oeffne(i,ecken){if(tauch||flieger)return;tour=null;const u=PROJ[i].u;
  if(calm.matches){location.href=u;return}
  if(i===held&&vorgezeigt>.6&&!play){cancel();WD.zu();kl('flug',true);tauch={i,j:IDX.indexOf(i),t:0,r:1,u,dt:0};root.classList.add('tief');tipText('');root.dataset.cur='';wake();return}
  kl('flug',true);flieger=flug({bild:PROJ[i].b,ecken,radius:ecken===undefined?0:10});root.classList.add('tief');const f=flieger;f.hin(()=>{location.href=u;setTimeout(()=>{if(flieger===f)zurueck()},7000)})}
 const zurueck=()=>{if(flieger){const f=flieger;f.zurueck(()=>{if(flieger===f)flieger=null;root.classList.remove('tief');wake()})}};
 const einfach=e=>!(e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey);
 tiles.forEach((a,i)=>a.addEventListener('click',e=>{if(!einfach(e)||calm.matches||document.querySelector('.showqr'))return;e.preventDefault();oeffne(i,()=>eckenK(i))}));
 CH.forEach((c,j)=>c.querySelector('.btn').addEventListener('click',e=>{if(!einfach(e)||calm.matches||held!==IDX[j]||vorgezeigt<.6||play)return;e.preventDefault();oeffne(IDX[j])}));
 // Zurück aus dem Projekt: denselben Weg wieder heraus. Escape bricht den Flug ab
 addEventListener('pageshow',e=>{if(e.persisted){last=performance.now();auftauchen();zurueck();wake()}});addEventListener('keydown',e=>{if(e.key==='Escape'&&(tauch||flieger)){stop();auftauchen();zurueck()}});
 /* ---------- Rundfahrt: Halt für Halt von selbst, jede Eingabe hält an ---------- */
 const VERWEIL=8.2;
 function rundfahrt(dt,da){const an=!!tour;leiste.classList.toggle('laeuft',an);if(lauf.ariaPressed!==String(an))lauf.ariaPressed=an;if(!an)return;if(!play&&!gl&&!document.querySelector('dialog[open]')&&held===IDX[BEL[tour.j]]&&da>.9)tour.t+=dt;leiste.style.setProperty('--rp',clamp(tour.t/VERWEIL).toFixed(3));
  if(tour.t>=VERWEIL){if(tour.j<N-1){goto(++tour.j);tour.t=0}else{tour=null;glide(root.scrollHeight-H,4.6)}}}
 const starte=()=>{tour={j:0,t:0};lastIn=performance.now();goto(0)},weiter=()=>{tour={j:Math.max(0,haltVon(play?play.j:active)),t:play?0:VERWEIL*.5};lastIn=performance.now();wake()},halte=()=>{if(tour){tour=null;wake()}};
 $('.tour')?.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();calm.matches?goto(0):starte()});for(const e of['wheel','touchstart','pointerdown','keydown'])addEventListener(e,e=>{if(!e.target.closest?.('.tour,.lauf'))halte()},{passive:true,capture:true});
 lauf.addEventListener('click',()=>{if(tour)halte();else if(!calm.matches)weiter()});$('.runter')?.addEventListener('click',e=>{e.preventDefault();goto(0)});
 // Schrittleiste am Seitenende: ein Punkt läuft im Takt des Motivs mit
 const flowL=$('.flow'),flowP=[...flowL.children];let schrittAlt=-2;flowP.forEach((l,i)=>{l.addEventListener('pointerenter',()=>{tor=i;wake()});l.addEventListener('pointerleave',()=>{if(tor===i)tor=-1;wake()})}); // berührter Schritt: das Licht läuft zu seinem Tor und wartet dort
 function schritte(z){flowL.classList.toggle('an',!!z);if(z)flowL.style.setProperty('--pf',z.x.toFixed(4));const n=z?z.schritt:-1;if(n!==schrittAlt){schrittAlt=n;if(n>=0)kl('tor',n);flowP.forEach((l,i)=>l.toggleAttribute('data-an',i===n))}}
 // Unter Last ist der Zeitstempel des Bildes älter als das Aufwecken (gemessen bis 1,7 s): nie rückwärts rechnen, sonst laufen Federn und Kamera auseinander
 function tick(now){const raw=Math.max(0,now-last)/1000,dt=Math.min(.04,raw);last=now;
  const awake=!calm.matches&&(now-lastIn<(filmAn?45000:16000)||tour||tauch);lifeV=lerp(lifeV,awake?1:0,1-Math.exp(-dt*1.5));life+=dt*lifeV*LEBEN;
  auto(now);if(tauch)tauch.dt=dt;const more=frame(dt);HG.schritt(r,calm.matches);r.shadowMap.needsUpdate=true;r.render(scene,cam);
  if(raw<.2){slow+=raw;if(++cnt===50){if(slow/50>.0225&&tier<3){tier++;size()}slow=cnt=0}}
  if((more||lifeV>.02)&&!document.hidden)requestAnimationFrame(tick);else{running=false;slow=cnt=0;KINO.ruhe();kl('arm',[0,0,0,0,0,0],xs)}}

 /* ---------- Bedienung ---------- */
 // Hinweis am Mauszeiger: nur dort, wo sich etwas tun lässt
 var tip=$('.tip'),tp={x:0,y:0,cx:0,cy:0,vx:0,vy:0,on:false},turned=false;
 function tipText(x){const on=!!x;if(on){if(tip.firstChild.textContent!==x)tip.firstChild.textContent=x;if(!tp.on&&!tp.w){tp.cx=tp.x;tp.cy=tp.y}}tp.on=on;tip.classList.toggle('on',on)}
 function moveTip(dt){if(!tp)return;const w=tip.offsetWidth;let x=tp.x,y=tp.y;if(held>=0&&WD.z&&hov3===held){pvec.set(0,-PH/2,0).applyMatrix4(pans[0][held].matrixWorld).project(cam);x=(pvec.x+1)/2*Wd-w/2-18;y=(1-pvec.y)/2*H+2} // an der gewendeten Tafel hängt der Hinweis darunter, der Code bleibt frei
  [tp.cx,tp.vx]=spring(tp.cx,tp.vx,x,16,dt);[tp.cy,tp.vy]=spring(tp.cy,tp.vy,y,16,dt);tip.style.transform=`translate(${Math.min(tp.cx+18,Wd-w-12).toFixed(1)}px,${Math.min(tp.cy+20,H-52).toFixed(1)}px)`}
 // Kacheln kippen leicht zur Maus
 $$('.tile').forEach(a=>{const p=a.querySelector('.ph');a.addEventListener('pointermove',e=>{if(e.pointerType==='touch'||calm.matches)return;const b=a.getBoundingClientRect(),x=(e.clientX-b.left)/b.width-.5,y=(e.clientY-b.top)/b.height-.5;kach={x:x*2,y:-y*2};p.style.setProperty('--ry',(x*9).toFixed(2)+'deg');p.style.setProperty('--rx',(-y*8).toFixed(2)+'deg');p.style.setProperty('--gx',((x+.5)*100).toFixed(0)+'%');p.style.setProperty('--gy',((y+.5)*100).toFixed(0)+'%')});a.addEventListener('pointerleave',()=>{kach=null;p.style.setProperty('--ry','0deg');p.style.setProperty('--rx','0deg')})});
 const free=e=>!e.target.closest?.('a,button,dialog,h1,h2,p,input,.tiles');
 // Halt: die Tafel steht vor dem Betrachter. Dann lässt sie sich wenden, und das Regal dahinter ist wach
 const amHalt=()=>!play&&!tauch&&!flieger&&!calm.matches&&held>=0&&cardV>.6&&held===IDX[active];
 const strahl=e=>{nd.set(e.clientX/Wd*2-1,1-e.clientY/H*2);ray.setFromCamera(nd,cam)};
 // Was liegt unter dem Zeiger: Körper b, Greifer g oder Tafel i. Das Vordere zählt; unterwegs nur die Tafel in der Hand
 const treffer=e=>{strahl(e);const frei=hwNow()>.5,halt=amHalt(),T=frei||halt?pans[0]:held>=0?[pans[0][held]]:[],K=(frei||halt)&&!calm.matches?bodies.filter(b=>!(fall&&fall.o===b)):[],o=ray.intersectObjects([...T.map(p=>p.children[0]),...K],false)[0]?.object,b=o&&bodies.includes(o)?o:null,g=frei&&!b&&!carry&&!narrow&&!calm.matches&&!!ray.intersectObject(griff,false)[0];
  return{frei,halt,b,g,i:o&&!b&&!g?pans[0].findIndex(p=>p.children[0]===o):-1}};
 const hitP=new THREE.Vector3(),ebene=new THREE.Plane(),boden=new THREE.Plane(new THREE.Vector3(0,1,0),-.017);
 function leadTo(){if(!ray.ray.intersectPlane(ebene,hitP))return;hitP.add(drag.off);let th=Math.atan2(-hitP.z,hitP.x);th+=Math.round((lead.p.th-th)/(2*Math.PI))*2*Math.PI;th=clamp(th,-176*rad,150*rad); // über den Karten nur mit Abstand
  const z=clamp(hitP.y,lerp(.064,.265,ss(-44*rad,-33*rad,th)),.46),hz=z+.1461-.2435,q=Math.min(clamp(Math.hypot(hitP.x,hitP.z),.17,.42),Math.sqrt(.432*.432-hz*hz));lead.p={th,r:q,z,phi:56*rad+(th+124*rad)*.4,tilt:0,g:GO}}
 function placeTo(){if(!ray.ray.intersectPlane(boden,hitP))return;const o=drag.body,f=fit(o,hitP.x+drag.off.x,hitP.z+drag.off.z);if(!f||o===carry)return;place={o,x:f[0],z:f[1],p:hold(o,f[0],f[1],o.userData.h-.0195,o.userData.g)};mark(o,f[0],f[1])}
 const hwAt=x=>Math.max(1-ss(.05,1.1,x),ss(main.T-1,main.T-.35,x)),hwNow=()=>play?0:hwAt(s);
 // Zeiger ohne Druck: was darunter liegt, antwortet und sagt, was es kann. ruht = nur die Lage hat gewechselt: dann zählt allein die Tafel in der Hand, das Regal wartet auf die nächste echte Bewegung
 function deuten(l,ruht){const en=root.lang==='en',t=l.frei?treffer(l):{i:-1};if(ruht&&t.i!==held){t.i=-1;t.b=null;t.g=false}const b=t.b&&t.frei?t.b:null,k=t.b&&t.halt?t.b:null,i=t.i,n=PROJ[i]?.t,zone=l.frei&&!k&&!ruht&&l.clientX>cb.l+cb.w*.36;hovB=!!(b||t.g);
  if(b!==hovO){hovO=b;if(b)hop(b)}if(k!==hovK){hovK=k;if(k)hop(k,.8)}hov3=i;root.dataset.cur=hovB?'grab':i>=0?'pointer':zone?'grab':'';
  tipText(b?(en?'Drag to a new spot':'An einen neuen Platz ziehen'):t.g?(en?'Guide the gripper':'Greifer führen'):i<0?(zone&&!turned?(en?'Drag to look around':'Ziehen zum Umsehen'):''):t.halt&&i===held?(WD.z?(en?'Click: turn back':'Klicken: zurückdrehen'):gewendet?(en?`Open ${n}`:`${n} öffnen`):en?'Click: open · Drag: turn':'Klicken: öffnen · Ziehen: wenden'):t.halt?(en?`Fetch ${n}`:`${n} holen`):en?`Open ${n}`:`${n} öffnen`);
  if(zone&&!turned&&!hovB&&i<0&&!tp.once){tp.once=true;setTimeout(()=>{turned=true;if(root.dataset.cur==='grab')tipText('')},4200)}tiles.forEach((t,j)=>t.classList.toggle('on',j===hov3))}
 // Drücken und Ziehen: Körper versetzen, Greifer führen, Tafel wenden, sonst umsehen. Der Finger wendet und sieht sich um, senkrecht scrollt er
 function anfassen(e,finger){const t=treffer(e);
  // Die berührte Tafel hebt sich, die Kamera schwankt: steht der Zeiger noch am selben Punkt, zählt die Tafel, die der Hinweis nennt
  if(!finger&&zuletzt?.clientX===e.clientX&&zuletzt.clientY===e.clientY&&(t.halt||hov3>=0)){t.i=hov3;if(hov3>=0){t.b=null;t.g=false}}
  drag={x:e.clientX,y:e.clientY,lx:e.clientX,ly:e.clientY,a:orb[0],b:orb[1],t:performance.now(),finger,body:!finger&&t.frei?t.b:null,huepf:t.halt?t.b:null,grip:!finger&&t.g,hit:t.i,wend:t.halt&&t.i===held,ray:ray.ray.clone()};orbV=[0,0];if(drag.wend&&!finger)rueckseite();
  if(drag.grip){if(task)drop();cam.getWorldDirection(pvec);ebene.setFromNormalAndCoplanarPoint(pvec,tcpW);drag.off=ray.ray.intersectPlane(ebene,hitP)?tcpW.clone().sub(hitP):new THREE.Vector3();const p={};PK.forEach((k,i)=>p[k]=hp[i]);lead={p:{...p,g:GO},rel:0};root.dataset.cur='grabbing'}
  if(drag.body){lead=null;tipText('');drag.off=ray.ray.intersectPlane(boden,hitP)?drag.body.position.clone().sub(hitP):new THREE.Vector3()}wake()}
 function ziehen(e){const d=drag,dx=e.clientX-d.x,dy=e.clientY-d.y;if(!d.moved&&(d.finger?Math.abs(dx)>8:Math.hypot(dx,dy)>5)){d.moved=true;if(d.wend){if(d.finger)rueckseite();WD.greif()}else if(!d.body&&!d.grip)turned=true;tipText('')}if(!d.finger)root.dataset.cur='grabbing';wake();
  if(d.body||d.grip){if(!d.moved)return;strahl(e);if(d.grip){if(lead)leadTo()}else{placeTo();tipText(root.lang==='en'?'Release: the robot brings it here':'Loslassen: Der Roboter bringt ihn hierher')}}
  else if(d.wend){if(d.moved){gewendet=true;WD.fuehre(dx/breitPx())}}
  else if(d.moved||!d.finger){orb[0]=d.a-dx*.16;orb[1]=d.b+dy*.1;const n=performance.now(),z=Math.max(8,n-d.t)/1000;orbV=[lerp(orbV[0],-(e.clientX-d.lx)*.16/z,.35),lerp(orbV[1],(e.clientY-d.ly)*.1/z,.35)];Object.assign(d,{lx:e.clientX,ly:e.clientY,t:n})}}
 const los=e=>{if(!drag)return;const d=drag,echt=e?.type==='mouseup';drag=null;root.dataset.cur='';if(d.grip&&lead){lead.rel=performance.now();lead.p.g=.0045;tipText('')}if(d.body){if(place){const p=place;place=null;startTask(p.o,[p.x,p.z])}else if(!d.moved&&echt)startTask(d.body);tipText('')}
  if(d.wend&&d.moved)WD.lass();if(echt&&!d.moved&&d.hit>=0)klick(d.hit,e);else if(echt&&!d.moved&&!d.body&&!d.grip&&!calm.matches){if(d.huepf)hop(d.huepf);HG.stoss(d.ray)}if(performance.now()-d.t>90)orbV=[0,0];stand='';wake()};
 // Klick auf eine Tafel: öffnen. Am Halt holt der Roboter jedes andere Projekt aus dem Regal, die gewendete Tafel dreht er zurück
 function klick(i,e){const j=IDX.indexOf(i);if(e.metaKey||e.ctrlKey)open(PROJ[i].u,'_blank','noopener');else if(amHalt()&&i===held&&WD.z)WD.um();else if(amHalt()&&i!==held&&j>=0)goto(j);else oeffne(i,()=>ecken3(i))}
 const breitPx=()=>PW/(cam.position.distanceTo(pvec.setFromMatrixPosition(pans[0][held].matrixWorld))*tf())*H;
 const rueckseite=()=>WD.bereit(held,vorn(held)>0?'back':'front',breitPx(),root.lang);
 addEventListener('pointermove',e=>{if(e.pointerType==='touch'){if(drag?.finger)ziehen(e);return}mx=e.clientX/Wd*2-1;my=1-e.clientY/H*2;over=true;tp.x=e.clientX;tp.y=e.clientY;if(drag&&!e.buttons)los();if(drag)ziehen(e);else deuten(zuletzt={clientX:e.clientX,clientY:e.clientY,frei:free(e),t:performance.now()});wake()},{passive:true});
 addEventListener('mousedown',e=>{if(e.button||!free(e)||e.clientX>Wd)return;e.preventDefault();anfassen(e,false)});addEventListener('mouseup',los);addEventListener('blur',los);
 addEventListener('pointerdown',e=>{if(e.pointerType==='touch'&&e.isPrimary&&free(e)&&!calm.matches)anfassen(e,true)},{passive:true});for(const n of['pointerup','pointercancel'])addEventListener(n,e=>{if(drag?.finger)los(e)},{passive:true});
 // QR-Knopf am Halt: der Roboter dreht die Tafel um. Hochkant und bei reduzierter Bewegung öffnet sich wie bisher das Fenster
 CH.forEach((c,j)=>c.addEventListener('click',e=>{if(!e.target.closest('.qr')||narrow||!amHalt()||held!==IDX[j])return;e.stopPropagation();gewendet=true;rueckseite();WD.um();wake()},true));
 addEventListener('keydown',e=>{if(e.key==='Escape'&&WD.z&&!tauch){WD.zu();wake()}});
 // Ton: erst der Klick erzeugt ihn. Verdeckter Tab und verlassene Seite schweigen
 {const b=$('.tn');b.hidden=calm.matches||!window.AudioContext;let c=null;const wach=()=>{if(c)tonAn&&!document.hidden?c.resume():c.suspend()};
  b.addEventListener('click',()=>{tonAn=!tonAn;b.ariaPressed=tonAn;if(tonAn){if(!c){c=new AudioContext();KL=klang(c)}qAlt.length=0;wach();kl('laut',true);kl('akkord',mB);wake()}else{KL.laut(false);setTimeout(()=>{if(!tonAn)wach()},900)}});
  document.addEventListener('visibilitychange',wach);addEventListener('pagehide',()=>c?.suspend());addEventListener('pageshow',wach)}
 // Handy: leichtes Kippen bewegt den Blick wie sonst die Maus (wo der Browser die Neigung ohne Nachfrage liefert; sonst kommt einfach nichts an). Die Ruhelage wandert langsam nach;
 // geweckt wird die Seite davon nicht (Akku)
 if(GROB){let g0=null;addEventListener('deviceorientation',e=>{if(e.gamma===null||calm.matches)return;const g=[e.gamma,e.beta];g0??=[...g];for(const i of[0,1])g0[i]+=(g[i]-g0[i])*.012;const x=clamp((g[0]-g0[0])/20,-1,1),y=clamp((g0[1]-g[1])/20,-1,1);if(running&&Math.hypot(x-mx,y-my)>.02){mx=x;my=y}})}
 document.addEventListener('pointerleave',()=>{mx=my=0;hov3=-1;hovB=over=false;hovO=hovK=null;tipText('');wake()});
 tiles.forEach((a,i)=>{const on=()=>{hov=i;wake()},off=()=>{if(hov===i)hov=-1;wake()};a.addEventListener('pointerenter',on);a.addEventListener('focus',()=>{if(a.matches(':focus-visible'))on()});a.addEventListener('pointerleave',off);a.addEventListener('blur',off)});
 railB.forEach((b,i)=>{const j=IDX.indexOf(i),an=()=>{hovR=i;wake()},aus=()=>{if(hovR===i)hovR=-1;wake()};if(j<0)return;b.addEventListener('click',()=>goto(j));b.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')an()});b.addEventListener('focus',()=>{if(b.matches(':focus-visible'))an()});b.addEventListener('pointerleave',aus);b.addEventListener('blur',aus)});
 addEventListener('keydown',e=>{if(e.altKey||e.metaKey||e.ctrlKey||document.querySelector('dialog[open]')||(e.key!=='ArrowRight'&&e.key!=='ArrowLeft'))return;const d=e.key==='ArrowRight'?1:-1,at=haltVon(play?play.j:active);if(s<.6&&d<0||at<0&&d<0)return;const n=at+d;if(n<0){glide(0,1.8);return}if(n<N){e.preventDefault();goto(n)}});
 $$('a[href="#top"]').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();glide(0,clamp(1.2+scrollY/H*.22,1.2,3))}));
 addEventListener('resize',size);document.addEventListener('visibilitychange',()=>{if(document.hidden)KINO.ruhe();wake()});new MutationObserver(wake).observe(root,{attributes:true,attributeFilter:['data-theme','lang']});new ResizeObserver(()=>{measure();wake()}).observe(document.body);
 size();s=toT(scrollY);if(s>.6)PK.forEach((k,i)=>hp[i]=home()[k]);const hj=CH.findIndex(c=>'#'+c.id===location.hash);if(hj>=0){goto(hj,false);if(document.readyState!=='complete')addEventListener('load',()=>setTimeout(()=>{if(!play&&!gl&&Math.abs(scrollY-stops[haltVon(hj)])<H*.7)goto(hj,false)},60),{once:true})} // der Browser rollt beim Laden selbst noch zum Anker
 paint();frame(.016);[...img,ink,aru].forEach(t=>r.initTexture(t));{const m=pans.map(p=>p[0].userData.back.material);pans.forEach((p,k)=>p[0].userData.back.material=WD.mat[k]);await SCHILD.bereit;await r.compileAsync(scene,cam);pans.forEach((p,k)=>p[0].userData.back.material=m[k])}r.shadowMap.needsUpdate=true;r.render(scene,cam);
 (async()=>{for(const i of IDX.slice(0,N))try{const t=await tx(GROSS[i]);await t.image.decode();r.initTexture(t);const[a,b]=pans.map(p=>p[i].userData);for(const m of[a.im,...[b.front,b.back].map(o=>o.userData.bild||o.material)])m.map=t;img[i].dispose();wake()}catch{}})();
 root.classList.add('ready');window.__L={BEL,IDX,karten:CH.length,SCHILD,railB,get ton(){return tonAn},get KL(){return KL},WD,amHalt,treffer,get nx(){return nx},HG,KINO,FADEN,oeffne,starte,auftauchen,get tauch(){return tauch},get flieger(){return flieger},get tour(){return tour},get fahrt(){return fahrt},get fov(){return fov},get vorgezeigt(){return vorgezeigt},U,schein,ort(v){let a=0,b=root.scrollHeight;for(let i=0;i<40;i++){const m=(a+b)/2;toT(m)<v?a=m:b=m}return a},get dw(){return dw},wake,SP,frame,drop,hop,licht,nach,yaw,RAD:rad,start(){PK.forEach((k,i)=>{hp[i]=fold[k];hvl[i]=0;gp[i]=home()[k];gv[i]=0});intro=0;wake()},get intro(){return intro},get s(){return s},get tier(){return tier},get held(){return held},get play(){return play},get stops(){return stops},q,get orb(){return orb},pan:pans[0],rig:rigs[0],get main(){return main},ik,THREE,slotA,RR,cam,bodies,startTask,get task(){return task},get carry(){return carry},get fall(){return fall},get lead(){return lead},get place(){return place},get jobs(){return jobs},get ga(){return ga},get lean(){return lean},get mood(){return[mA,mB,mp]},ziele,geist,griff,fit,hold,HOLD,PIV,gripOf,goto,r,jump(y){cancel();scrollTo({top:y,behavior:'instant'});s=toT(y);vs=0;play=null;PoOk=false},settled:()=>!running||(!gl&&!play)};wake()}
