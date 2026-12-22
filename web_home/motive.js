/* Motive des Zwillings: je Projekt eine Szene aus seinen eigenen Inhalten, als Punkte und feine Linien.
   Läuft als Worker, damit die Seite beim Bauen nicht stockt, und liefert reine Daten.
   Bewegt werden die Teile später über Knochen (regie.js): jeder Punkt gehört zu einem Knochen, 0 = fest. */
const PI=Math.PI,rad=PI/180,clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t,ss=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
/* fester Zufall: jede Ladung sieht gleich aus */
let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647},saat=n=>{seed=n*7919+7},gauss=()=>Math.sqrt(-2*Math.log(rnd()+1e-9))*Math.cos(2*PI*rnd());
const rausch=(()=>{const h=(x,y,z)=>{let n=Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453;return n-Math.floor(n)};return(x,y,z=0)=>{const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z),f=t=>t*t*(3-2*t),u=f(x-X),v=f(y-Y),w=f(z-Z),e=(a,b)=>lerp(lerp(h(X,Y+a,Z+b),h(X+1,Y+a,Z+b),u),lerp(h(X,Y+a+1,Z+b),h(X+1,Y+a+1,Z+b),u),0);return lerp(lerp(e(0,0),e(1,0),v),lerp(e(0,1),e(1,1),v),w)}})();
const wolke3=(x,y,z=0)=>rausch(x,y,z)*.55+rausch(x*2.1+7,y*2.1,z*2.1)*.28+rausch(x*4.3,y*4.3+3,z*4.3)*.17;

/* ---------- Baukasten ---------- */
const F=11; // je Punkt: x y z, Knochen, Größe, Laufphase, Ton, Deckkraft, Normale
class Bau{
  constructor(n){this.n=n;this.p=new Float32Array(n*F);this.o=new Float32Array(n);this.i=0;this.seg=[];this.fl=[];this.d=.016;this.voll=.5;this.hof=.05;
    this.m=[1,0,0,0, 0,1,0,0, 0,0,1,0];this.st={b:0,s:1,f:-1,fl:0,t:0,a:1,fest:0,o:null,os:.12}}
  /* Stift: b Knochen · s Größe · f Laufphase, fl Zuwachs je Länge · t Ton (−1 Akzent, 0 Grundton, 1 hell) · a Deckkraft · fest = Rückseite verdeckt · o Reihenfolge beim Aufbau */
  mit(q,fn){const a=this.st;this.st={...a,...q};fn(this);this.st=a;return this}
  lokal(x,y,z,fn,{ry=0,rx=0,rz=0,s=1}={}){const a=this.m,cy=Math.cos(ry),sy=Math.sin(ry),cx=Math.cos(rx),sx=Math.sin(rx),cz=Math.cos(rz),sz=Math.sin(rz);
    const r=[cy*cz+sy*sx*sz,-cy*sz+sy*sx*cz,sy*cx, cx*sz,cx*cz,-sx, -sy*cz+cy*sx*sz,sy*sz+cy*sx*cz,cy*cx].map(v=>v*s),t=[x,y,z],m=[];
    for(let i=0;i<3;i++){for(let j=0;j<3;j++)m.push(a[i*4]*r[j]+a[i*4+1]*r[3+j]+a[i*4+2]*r[6+j]);m.push(a[i*4]*t[0]+a[i*4+1]*t[1]+a[i*4+2]*t[2]+a[i*4+3])}this.m=m;fn(this);this.m=a;return this}
  pkt(x,y,z,nx=0,ny=0,nz=0,f=this.st.f,s=1,t=this.st.t){if(this.i>=this.n)return-1;const m=this.m,q=this.st,k=this.i*F,p=this.p;
    p[k]=m[0]*x+m[1]*y+m[2]*z+m[3];p[k+1]=m[4]*x+m[5]*y+m[6]*z+m[7];p[k+2]=m[8]*x+m[9]*y+m[10]*z+m[11];p[k+3]=q.b;p[k+4]=q.s*s;p[k+5]=f;p[k+6]=t;p[k+7]=q.fest?-q.a:q.a;
    if(nx||ny||nz){p[k+8]=m[0]*nx+m[1]*ny+m[2]*nz;p[k+9]=m[4]*nx+m[5]*ny+m[6]*nz;p[k+10]=m[8]*nx+m[9]*ny+m[10]*nz}
    this.o[this.i]=(q.o===null?p[k]*.4+.5:q.o)+rnd()*q.os;return this.i++}
  strich(a,b){if(a>=0&&b>=0)this.seg.push(a,b)}
  /* Linienzug: jede Ecke bleibt erhalten, dazwischen Punkte im Abstand d */
  linie(P,{zu=false,d=this.d,n=[0,0,0]}={}){const q=this.st;let L=0,a=-1,a0=-1;const m=P.length,ph=()=>q.f<0?-1:(q.f+L*q.fl)%1;
    for(let i=0;i<(zu?m:m-1);i++){const A=P[i],B=P[(i+1)%m],l=Math.hypot(B[0]-A[0],B[1]-A[1],B[2]-A[2]),k=Math.max(1,Math.round(l/d));if(!i){a=a0=this.pkt(...A,...n,ph())}
      for(let j=1;j<=k;j++){L+=l/k;if(zu&&i===m-1&&j===k){this.strich(a,a0);break}const t=j/k,c=this.pkt(lerp(A[0],B[0],t),lerp(A[1],B[1],t),lerp(A[2],B[2],t),...n,ph());this.strich(a,c);a=c}}return this}
  kurve(fn,n,{zu=false,nr=[0,0,0]}={}){const q=this.st;let a=-1,a0=-1;for(let i=0;i<(zu?n:n+1);i++){const t=i/n,P=fn(t),c=this.pkt(P[0],P[1],P[2],...nr,q.f<0?-1:(q.f+t*q.fl)%1);if(a<0)a0=c;this.strich(a,c);a=c}if(zu)this.strich(a,a0);return this}
  /* Kreis bzw. Bogen: e = 'y' liegend, 'z' stehend mit Blick nach vorn, 'x' seitlich */
  kreis(r,{x=0,y=0,z=0,e='y',von=0,bis=2*PI,d=this.d,ry=r}={}){const zu=Math.abs(bis-von)>6.28,n=Math.max(8,Math.round(Math.abs(bis-von)*Math.max(r,ry)/d));
    return this.kurve(t=>{const a=lerp(von,bis,t),c=Math.cos(a)*r,s=Math.sin(a)*ry;return e==='y'?[x+c,y,z-s]:e==='z'?[x+c,y+s,z]:[x,y+s,z+c]},n,{zu})}
  /* Rahmen mit runden Ecken, stehend (Blick +z) oder liegend */
  rahmen(w,h,{x=0,y=0,z=0,r=.02,e='z',d=this.d}={}){const P=[],q=(cx,cy,a0)=>{for(let i=0;i<=4;i++){const a=a0+i/4*PI/2;P.push([cx+Math.cos(a)*r,cy+Math.sin(a)*r])}},X=w/2-r,Y=h/2-r;q(X,Y,0);q(-X,Y,PI/2);q(-X,-Y,PI);q(X,-Y,PI*1.5);
    return this.linie(P.map(p=>e==='z'?[x+p[0],y+p[1],z]:[x+p[0],y,z+p[1]]),{zu:true,d})}
  /* Quader auf dem Boden: Kanten als Linien, Flächen als Punkte (g = Gewicht) */
  kasten(w,h,t,{x=0,y=0,z=0,g=1,k=true,d=this.d}={}){const X=w/2,Z=t/2,e=(a,b,c)=>[x+a*X,y+b*h,z+c*Z];
    if(k){for(const b of[0,1])this.linie([e(-1,b,-1),e(1,b,-1),e(1,b,1),e(-1,b,1)],{zu:true,d});for(const a of[-1,1])for(const c of[-1,1])this.linie([e(a,0,c),e(a,1,c)],{d})}
    if(g){const A=w*t,B=w*h,C=t*h,S=A+2*B+2*C;this.flaeche(S*g,()=>{let q=rnd()*S;const u=rnd()-.5,v=rnd(),s=rnd()<.5?-1:1;if((q-=A)<0)return[x+u*w,y+h,z+(v-.5)*t,0,1,0];if((q-=2*B)<0)return[x+u*w,y+v*h,z+s*Z,0,0,s];return[x+s*X,y+v*h,z+u*t,s,0,0]})}return this}
  /* Fläche: Zufallspunkte, verteilt nach Gewicht auf alles, was die Linien übrig lassen */
  flaeche(g,fn){if(g>0)this.fl.push([g,fn,this.st,this.m]);return this}
  kugel(r,g,{x=0,y=0,z=0,f=null}={}){return this.flaeche(g,()=>{const c=rnd()*2-1,a=rnd()*2*PI,s=Math.sqrt(1-c*c),nx=Math.cos(a)*s,nz=Math.sin(a)*s;return[x+nx*r,y+c*r,z+nz*r,nx,c,nz]})}
  scheibe(r,g,{x=0,y=0,z=0,e='y'}={}){return this.flaeche(g,()=>{const q=Math.sqrt(rnd())*r,a=rnd()*2*PI,c=Math.cos(a)*q,s=Math.sin(a)*q;return e==='y'?[x+c,y,z+s,0,1,0]:[x+c,y+s,z,0,0,1]})}
  platte(w,h,g,{x=0,y=0,z=0,e='z'}={}){return this.flaeche(g,()=>{const u=(rnd()-.5)*w,v=(rnd()-.5)*h;return e==='z'?[x+u,y+v,z,0,0,1]:[x+u,y,z+v,0,1,0]})}
  /* Vieleck füllen (Punkte in der Ebene z) */
  fuelle(P,g,z=0){let a=1e9,b=-1e9,c=1e9,d=-1e9;for(const p of P){a=Math.min(a,p[0]);b=Math.max(b,p[0]);c=Math.min(c,p[1]);d=Math.max(d,p[1])}const drin=(x,y)=>{let o=false;for(let i=0,j=P.length-1;i<P.length;j=i++)if(P[i][1]>y!==P[j][1]>y&&x<(P[j][0]-P[i][0])*(y-P[i][1])/(P[j][1]-P[i][1])+P[i][0])o=!o;return o};
    return this.flaeche(g,()=>{for(let i=0;i<40;i++){const x=lerp(a,b,rnd()),y=lerp(c,d,rnd());if(drin(x,y))return[x,y,z,0,0,1]}return[P[0][0],P[0][1],z,0,0,1]})}
  /* voll = Anteil der freien Punkte für Flächen; der Rest wird ein feiner Hof um die Formen */
  fertig(){const rest=Math.round((this.n-this.i)*this.voll);let S=0;for(const f of this.fl)S+=f[0];if(S>0){let z=0,n=0;const i0=this.i;for(const[g,fn,st,m]of this.fl){z+=g;const bis=Math.round(rest*z/S);this.st=st;this.m=m;for(;n<bis;n++){const q=fn();this.pkt(q[0],q[1],q[2],q[3]||0,q[4]||0,q[5]||0,q[6]===undefined?st.f:q[6],q[7]===undefined?1:q[7],q[8]===undefined?st.t:q[8])}}}
    const e=this.i,p=this.p;while(this.i<this.n){const a=Math.floor(rnd()*e)*F,k=this.i*F,s=this.hof*Math.pow(rnd(),2.2);p.copyWithin(k,a,a+F);for(let c=0;c<3;c++)p[k+c]+=gauss()*s;p[k+4]*=.45+rnd()*.4;p[k+5]=-1;p[k+7]=Math.abs(p[k+7])*(.16+.3*rnd());p[k+8]=p[k+9]=p[k+10]=0;this.o[this.i]=this.o[a/F]+.1*rnd();this.i++}return this}
}
/* Normale als zwei Bytes (Oktaeder), 0 = keine */
const okt=(x,y,z)=>{const l=Math.abs(x)+Math.abs(y)+Math.abs(z);if(l<1e-6)return 0;x/=l;y/=l;if(z<0){const a=(1-Math.abs(y))*(x<0?-1:1),b=(1-Math.abs(x))*(y<0?-1:1);x=a;y=b}return 1+Math.round((x*.5+.5)*254)+Math.round((y*.5+.5)*254)*256};
/* Schichten eines Motivs auf die Texel verteilen. Klasse Q = jeder dritte Texel, P = die übrigen; ohne Klasse alle */
function packen(schichten,N){const pos=new Float32Array(N*4),inf=new Uint8Array(N*4),seg=[];
  for(const[b,kl]of schichten){const n=b.n,plaetze=new Uint32Array(n);for(let i=0,k=0;i<N&&k<n;i++)if(!kl||(kl==='Q')===(i%3===0))plaetze[k++]=i;
    const reihe=Uint32Array.from({length:n},(_,i)=>i).sort((x,y)=>b.o[x]-b.o[y]),wo=new Uint32Array(n);
    for(let r=0;r<n;r++){const i=reihe[r],t=plaetze[r],k=i*F,p=b.p;wo[i]=t;pos.set([p[k],p[k+1],p[k+2],p[k+3]*65536+okt(p[k+8],p[k+9],p[k+10])],t*4);
      const a=p[k+7];inf.set([clamp(p[k+4]/4)*255,p[k+5]<0?0:1+(p[k+5]%1)*254,clamp(p[k+6]*.5+.5)*254+.5,a<0?128+clamp(-a)*127:clamp(a)*127],t*4)}
    const s=new Uint32Array(b.seg.length);for(let i=0;i<s.length;i++)s[i]=wo[b.seg[i]];seg.push(s)}
  return{pos,inf,seg}}

/* ---------- Roboter ---------- */
const GLIEDER=['link_base','link1','link2','link3','link4','link5','link6','shell','finger1','finger2'];let teile=[],haut=null;
/* Oberfläche des echten Modells als Flächenverteilung, dazu seine scharfen Kanten */
function modell(){if(haut)return haut;const T=[],S=[];let su=0;const K=[];
  for(const{link,P,I}of teile){const g=GLIEDER.indexOf(link)+1;if(!g)continue;const id=new Map(),w=new Uint32Array(P.length/3),nr=new Map(),v=i=>[P[i*3],P[i*3+1],P[i*3+2]];
    for(let i=0;i<w.length;i++){const k=`${Math.round(P[i*3]*2e4)},${Math.round(P[i*3+1]*2e4)},${Math.round(P[i*3+2]*2e4)}`;if(!id.has(k))id.set(k,i);w[i]=id.get(k)}
    for(let i=0;i<I.length;i+=3){const a=v(I[i]),b=v(I[i+1]),c=v(I[i+2]),u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],q=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],n=[u[1]*q[2]-u[2]*q[1],u[2]*q[0]-u[0]*q[2],u[0]*q[1]-u[1]*q[0]],l=Math.hypot(...n);if(l<1e-10)continue;n[0]/=l;n[1]/=l;n[2]/=l;su+=l;S.push(su);T.push([a,b,c,n,g]);
      for(let e=0;e<3;e++){const x=w[I[i+e]],y=w[I[i+(e+1)%3]],k=x<y?x*1e5+y:y*1e5+x,o=nr.get(k);if(o)o.push(n);else nr.set(k,[n,x,y])}}
    const E=[];for(const o of nr.values()){const[n,x,y,m]=o;if(m&&n[0]*m[0]+n[1]*m[1]+n[2]*m[2]>.8)continue;const a=v(x),b=v(y);if(Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])<.0006)continue;E.push([x,y,a,b,m?[(n[0]+m[0])/2,(n[1]+m[1])/2,(n[2]+m[2])/2]:n])}K.push([g,E])}
  return haut={T,S,su,K}}
function arm(b,g,kanten=true){const{T,S,su,K}=modell();
  b.flaeche(g,()=>{const z=rnd()*su;let a=0,e=S.length-1;while(a<e){const m=(a+e)>>1;if(S[m]<z)a=m+1;else e=m}const t=T[a];let u=rnd(),v=rnd();if(u+v>1){u=1-u;v=1-v}const w=1-u-v;b.st={...b.st,b:t[4]};return[t[0][0]*w+t[1][0]*u+t[2][0]*v,t[0][1]*w+t[1][1]*u+t[2][1]*v,t[0][2]*w+t[1][2]*u+t[2][2]*v,...t[3]]});
  if(kanten)for(const[k,E]of K)b.mit({b:k,s:.75,t:.55},()=>{const pk=new Map(),ort=(i,p,n)=>{if(!pk.has(i))pk.set(i,b.pkt(...p,...n));return pk.get(i)};for(const[x,y,A,B,n]of E){let a=ort(x,A,n);const l=Math.hypot(A[0]-B[0],A[1]-B[1],A[2]-B[2]),m=Math.ceil(l/.012);for(let j=1;j<m;j++){const t=j/m,c=b.pkt(lerp(A[0],B[0],t),lerp(A[1],B[1],t),lerp(A[2],B[2],t),...n);b.strich(a,c);a=c}b.strich(a,ort(y,B,n))}})}

/* ---------- Motive ---------- */
const PW=.3,PH=.1875,LAND='AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD+AAAAAAAAAAAAAAAAAAAAAAAABf/////4AAAAAAAAEAAAAAAAAAAAAAAH/B///8AAPAAAAAAAAAAAAAAAAAAAAAD4f///wAAAAAAAAAGAAAAAAAAAAAAQAiAB///AAAAAAMAA//AAAAAAAAAAA+JtvAD//4AAAAABAQf//3AAAAAAAAAAfwj/AH//gAAAAAEDf///+/8AAAA//v//FmPAP/4AAAf8ADt////////8OB//////4PB/4AAAH/8v/3////////wMf/////9B4D8AeAA++P///////////AA//////ABgHgAAAPn////////////4AH///9/4B4AMAAAB+e//////////w8AAHgH///gHkAAAAAH4/////////+AIAAAAAH///gP4AAAAYDH/////////gDgAAAAAH///x/wAAACgg/////////8AOAAAAAAf///n/wAAAbH//////////+AwAAAAAA/////9AAAAN///////////0AAAAAAAB////+GAAAAf///////////QAAAAAAAD//5/8AAAAB///////////4AAAAAAAAP//0/QAAAAD9/h8///////AAAAAAAAA///f4AAAAD8J8Bz//////wQAAAAAAAD///+AAAAAPAT3vn/////+AAAAAAAAAP///wAAAAB8AN/8f////4QIAAAAAAAAf///AAAAABggD/5/////xhAAAAAAAAA///8AAAAAH+AA///////A4AAAAAAAAB///AAAAAA/8AD//////8EAAAAAAAAAD//4AAAAAH/+9///////4AAAAAAAAAAD/AQAAAAAf////P/////gAAAAAAAAAAX4BAAAAAH///7+f////8AAAAAAAAAAAPgAAAAAAf///n8B////gAAAAAAAAAAAeAAAAAAD////f+B///8AAAAAAAAAAAB4QQAAAAP///+/4H+P8AAAAAAAAAAAADzAIAAAA////5/gHwfgAAAAAAAAAAAAD8AAAAAD////n4AeB+AgAAAAAAAAAAAA8AAAAAP////OABwB8CAAAAAAAAAAAAAwAAAAA/////AADAF4AAAAAAAAAAAAABBwAAAB////8gAMADAAAAAAAAAAAAAACP8AAAH////+AAgBAAAAAAAAAAAAAAAB/4AAAP////4AAgAACAAAAAAAAAAAAAH/8AAAIH///AAAAsCAAAAAAAAAAAAAAf/wAAAAH//4AAABQ4AAAAAAAAAAAAAD//gAAAAf//AAAADHgAAAAAAAAAAAAAP//gAAAB/94AAAAMcAgAAAAAAAAAAAA///wAAAH//AAAAAYyA4AAAAAAAAAAAD///gAAAP/8AAAAAgAB4AAAAAAAAAAAP///AAAA//wAAAABQAHwAAAAAAAAAAAf//8AAAB//AAAAAAAABAAAAAAAAAAAB///gAAAH/8AAAAAAAAAAAAAAAAAAAAD//+AAAAf/wgAAAAABxAAAAAAAAAAAAP//wAAAD//CAAAAAAfEAAAAAAAAAAAAP//AAAAP/44AAAAAH+YAAAAAAAAAAAAf/8AAAA//DAAAAAAf/gAAAAAAAAAAAB//wAAAB/4MAAAAAP//AAAAAAAAAAAAH/8AAAAH/wwAAAAB//+AAAAAAAAAAAAf/AAAAAf+CAAAAAH//8AAAAAAAAAAAB/8AAAAA/wAAAAAAf//4AAAAAAAAAAAP/gAAAAD/AAAAAAB///gAAAAAAAAAAA/8AAAAAH4AAAAAAD//8AAAAAAAAAAAD/wAAAAAfAAAAAAAPB/wAAAAAAAAAAAP4AAAAAAAAAAAAAAAB+AAAAAAAAAAAB/gAAAAAAAAAAAAAAAD4AAAAAAAAAAAH4AAAAAAAAAAAAAAAAAAAYAAAAAAAAAfAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA8AAAAAAAAAAAAAAAAAQAYAAAAAAAAAHgAAAAAAAAAAAAAAAAAACAAAAAAAAAAeAAAAAAAAAAAAAAAAAAAAAAAAAAAAADwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAGAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAcAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAeAAP/8d+AAAAAAAAAAAAAwAAAAAAAA//4f/////8AAAAAAAAAAAPgAAAAH/////P///////wAAAAAAADAAeAAAB///////////////AAAAAK/of//wAAAf//////////////gAAAAf/////gAAD////////////////AAAAP/////4ABwP///////////////wAAAAf/////+AAD////////////////AAAAP///////n//////////////////gA//////////////////////////////D/////////////////////////////8P/////////////////////////////w';
let land=null;const istLand=(la,lo)=>{if(!land){const s=atob(LAND);land=Uint8Array.from(s,c=>c.charCodeAt(0))}const x=Math.floor(((lo/360+.5)%1+1)%1*180),y=clamp(Math.floor((.5-la/180)*90),0,89);return land[y*23+(x>>3)]>>(7-x%8)&1};
const M={};
/* 0 · Zwilling der ganzen Zelle: Roboter, gehaltene Karte, Körper, Karten im Rack, Winkelskala, Gelenkbögen
   Knochen: 1–10 Glieder · 11 gehaltene Karte · 12–14 Körper · 15–28 Karten · 29 Greifpunkt · 30 Zeiger · 31–36 Gelenke */
M.zwilling=b=>{b.d=.011;arm(b,1);
  b.mit({b:11,t:.6,s:1},()=>{b.rahmen(PW,PH,{r:.008});b.rahmen(PW-.03,PH-.03,{r:.004});b.platte(PW,PH,.05)});
  b.mit({s:.8,o:-.2,t:.2},()=>{for(const[r,s]of[[.2,.6],[.3,.6],[.44,1],[.47,.7]])b.mit({s},()=>b.kreis(r));
    for(let i=0;i<72;i++){const a=i*5*rad,l=i%6?.012:.026;b.linie([[Math.cos(a)*.44,0,Math.sin(a)*.44],[Math.cos(a)*(.44+l),0,Math.sin(a)*(.44+l)]],{d:.006})}});
  [[.035,.035,.035,1],[.034,.034,.034,0],[.062,.03,.031,0]].forEach(([w,h,t,rund],i)=>b.mit({b:12+i,s:.9,t:.5,o:.1},()=>{b.d=.006;if(rund){for(const y of[0,h])b.kreis(w/2,{y});for(let k=0;k<6;k++){const a=k*PI/3;b.linie([[Math.cos(a)*w/2,0,Math.sin(a)*w/2],[Math.cos(a)*w/2,h,Math.sin(a)*w/2]])}}else b.kasten(w,h,t,{g:.2});b.d=.011}));
  for(let i=0;i<14;i++)b.mit({b:15+i,s:.7,t:.1,a:.75,o:.75+i*.02},()=>{b.d=.012;b.rahmen(PW,PH,{r:.008});for(let k=0;k<3;k++)b.linie([[-PW*.38,PH*(.24-k*.17),0],[PW*(.36-.2*((i*7+k*5)%4)/3),PH*(.24-k*.17),0]]);b.d=.011});
  b.mit({b:29,s:.9,t:.8},()=>{b.d=.004;for(const r of[.03,.045])b.kreis(r,{e:'z'});b.d=.011});
  b.mit({b:30,s:1.3,t:.9},()=>{b.d=.006;b.linie([[.12,0,0],[.44,0,0]]);b.kreis(.44,{von:-.35,bis:.35});b.d=.011});
  for(let j=0;j<6;j++)b.mit({b:31+j,s:.9,t:.7,f:0,fl:1},()=>{b.d=.004;b.kreis(j<3?.062:.05,{e:'z',von:0,bis:PI*1.5});b.mit({f:-1,s:.6,a:.6},()=>b.kreis(j<3?.068:.056,{e:'z'}));b.d=.011})};

/* 1 · UX Robot: der Zwilling palettiert. Förderband, Kartons, Palette, Kamerablick auf den nächsten Karton
   Knochen: 1–10 Glieder · 11 Reichweite · 12–15 Kartons auf dem Band · 16–23 Palette · 24 Blickkegel · 25 Rahmen der Erkennung · 26 geplanter Weg · 27 Band */
export const KARTON=[.054,.036,.036],BAND={x0:-.66,x1:-.12,z:.22,y:.075},PAL={x:.25,z:.2,y:.03};
M.zelle=b=>{b.d=.011;b.voll=.36;b.hof=.02;b.mit({a:.72},()=>arm(b,1.15));const[W,H,T]=KARTON;
  const karton=()=>{b.kasten(W,H,T,{g:3,d:.007});b.mit({t:.8,s:.7},()=>b.linie([[-W/2,H,0],[W/2,H,0]],{d:.006}))};
  for(let i=0;i<4;i++)b.mit({b:12+i,t:-1,s:.9},karton);for(let i=0;i<8;i++)b.mit({b:16+i,t:-1,s:.9},karton);
  // Förderband: Rahmen, Rollen, Beine
  b.mit({t:.15,s:.75,o:.1},()=>{const{x0,x1,z,y}=BAND,w=.05,L=x1-x0;for(const s of[-1,1]){b.linie([[x0,y,z+s*w],[x1,y,z+s*w]]);b.linie([[x0,y-.022,z+s*w],[x1,y-.022,z+s*w]]);for(const x of[x0,x1])b.linie([[x,y,z+s*w],[x,y-.022,z+s*w]]);for(const t of[.08,.5,.92])b.linie([[x0+L*t,y-.022,z+s*w],[x0+L*t,-.02,z+s*w]])}
    const n=22;for(let i=0;i<n;i++){const x=x0+(i+.5)/n*L;for(const s of[-1,1])b.kreis(.009,{x,y:y-.009,z:z+s*w*.9,e:'z',d:.007});for(const u of[0,PI])b.linie([[x,y-.009+Math.cos(u)*.009,z-w*.9],[x,y-.009+Math.cos(u)*.009,z+w*.9]],{d:.01})}});
  // Palette: Deckbretter und Klötze
  b.mit({t:.2,s:.75,o:.2},()=>{const{x,z,y}=PAL;for(let i=0;i<5;i++)b.kasten(.024,.006,.17,{x:x-.072+i*.036,y:y-.006,z,g:.3,d:.012});for(const u of[-1,0,1])for(const v of[-1,0,1])b.kasten(.026,.02,.026,{x:x+u*.066,y:y-.028,z:z+v*.066,g:.2,d:.012})});
  // Reichweite als Kuppel aus Meridianen
  b.mit({b:11,s:.55,a:.6,t:0,o:.6},()=>{const R=.47;for(let m=0;m<12;m++){const a=m*30*rad;b.kurve(t=>{const e=t*PI/2;return[Math.cos(a)*Math.cos(e)*R,Math.sin(e)*R,Math.sin(a)*Math.cos(e)*R]},34)}for(let l=1;l<4;l++){const e=l*22*rad;b.kreis(Math.cos(e)*R,{y:Math.sin(e)*R,d:.022})}});
  b.mit({s:.8,o:0,t:.1},()=>{b.kreis(.47,{d:.012});for(let i=0;i<72;i++){const a=i*5*rad,l=i%6?.01:.022;b.linie([[Math.cos(a)*.47,0,Math.sin(a)*.47],[Math.cos(a)*(.47+l),0,Math.sin(a)*(.47+l)]],{d:.006})}});
  // Kamerablick: Spitze oben, Öffnung unten (Einheit 1, wird je Bild gestreckt)
  b.mit({b:24,s:.7,t:.9,f:0,fl:1,o:.8},()=>{const e=[[-.5,-1,-.4],[.5,-1,-.4],[.5,-1,.4],[-.5,-1,.4]];for(const p of e)b.linie([[0,0,0],p],{d:.05});b.mit({f:-1},()=>{for(const k of[.55,1])b.linie(e.map(p=>[p[0]*k,-k,p[2]*k]),{zu:true,d:.05});b.platte(1,.8,.05,{y:-1,e:'y'})})});
  // Erkennung: Ecken eines Rahmens um den Karton
  b.mit({b:25,s:1.3,t:1,o:.85},()=>{const w=W*.72,h=H*.72,t=T*.8,l=.016;for(const x of[-1,1])for(const y of[-1,1])for(const z of[-1,1]){const p=[x*w,y*h+H/2,z*t];b.linie([[p[0]-x*l,p[1],p[2]],p,[p[0],p[1]-y*l,p[2]]],{d:.004});b.linie([p,[p[0],p[1],p[2]-z*l]],{d:.004})}});
  // Weg vom Band zur Palette
  b.mit({b:26,s:.95,t:.6,f:0,fl:1,o:.9},()=>b.kurve(t=>{const a=lerp(126.5,-39,0),x=lerp(BAND.x1-.04,PAL.x,t),z=lerp(BAND.z,PAL.z,t)+Math.sin(t*PI)*.05;return[x,lerp(BAND.y+.05,PAL.y+.08,t)+Math.sin(t*PI)*.17,z]},64))};

/* 2 · Look, Speak, Confirm: drei Bilder nacheinander. Auge (Knochen 1 Iris, 2 Lid, 3 Blickziel) · Welle (1–48 Balken) · Haken (1 Ring, 2 Haken, 3 Skala) */
M.blick=b=>{b.d=.013;const lid=(x,k)=>k*.5*Math.pow(Math.max(0,1-x*x),.72);
  for(const k of[1,-.86]){b.mit({s:1.25,t:.3},()=>b.kurve(t=>{const x=lerp(-1,1,t);return[x,lid(x,k),0]},170));b.mit({b:2,s:.8,a:.7},()=>b.kurve(t=>{const x=lerp(-1,1,t);return[x*1.04,lid(x,k)*1.22+k*.03,-.02]},170))}
  b.mit({b:2,s:.6,a:.5},()=>b.kurve(t=>{const x=lerp(-1.02,.98,t);return[x,.66*Math.pow(Math.max(0,1-x*x*.92),.6)+.02,-.04]},150));
  for(let i=0;i<46;i++){const x=lerp(-.86,.86,i/45),y=lid(x,1),l=.075+.05*Math.sin(i*1.7)**2;b.mit({b:2,s:.6,a:.65},()=>b.linie([[x,y,0],[x*1.09,y+l,.03]],{d:.016}))}
  b.mit({b:1,s:1.1,t:.2},()=>{for(const[r,s]of[[.42,1.4],[.4,.7],[.19,1],[.165,1.5]])b.mit({s},()=>b.kreis(r,{e:'z',d:.008}));
    for(let i=0;i<150;i++){const a=i/150*2*PI,r0=.2+rnd()*.035,r1=.3+rnd()*.09,v=(rnd()-.5)*.07;b.mit({s:.6+rnd()*.5,t:rnd()<.35?.7:-.2},()=>b.linie([[Math.cos(a)*r0,Math.sin(a)*r0,0],[Math.cos(a+v)*(r0+r1)/2,Math.sin(a+v)*(r0+r1)/2,-.01],[Math.cos(a+v)*r1,Math.sin(a+v)*r1,0]],{d:.013}))}
    b.flaeche(2.2,()=>{const q=.2+.2*Math.sqrt(rnd()),a=rnd()*2*PI;return[Math.cos(a)*q,Math.sin(a)*q,-.02+.05*(.4-q),0,0,1]});b.mit({t:1,s:1.5},()=>b.scheibe(.045,.12,{x:.075,y:.085,z:.03,e:'z'}))});
  b.flaeche(1.1,()=>{const x=rnd()*2-1,y=lerp(lid(x,-.86),lid(x,1),rnd());return Math.hypot(x,y)<.43?[x,lid(x,1),0,0,0,1]:[x,y,-.03,0,0,1,-1,.7]});
  b.mit({b:3,s:1.2,t:1},()=>{b.kreis(.07,{e:'z',d:.008});for(const a of[0,PI/2,PI,PI*1.5])b.linie([[Math.cos(a)*.09,Math.sin(a)*.09,0],[Math.cos(a)*.14,Math.sin(a)*.14,0]],{d:.008})})};
M.welle=b=>{b.d=.02;const n=48;for(let i=0;i<n;i++){const x=lerp(-1.25,1.25,i/(n-1)),w=.017;b.mit({b:1+i,s:1,t:i%2?.1:.5,o:i/n},()=>{for(const s of[-1,1])b.linie([[x+s*w,-.5,0],[x+s*w,.5,0]],{d:.022});for(const k of[-1,1])b.linie([[x-w,k*.5,0],[x,k*.54,0],[x+w,k*.5,0]]);b.flaeche(1,()=>[x+(rnd()-.5)*2*w,rnd()-.5,(rnd()-.5)*.05,0,0,1])})}
  b.mit({s:.7,a:.6},()=>{b.linie([[-1.34,0,0],[1.34,0,0]]);b.mit({f:0,fl:.8,t:1,s:.9},()=>{for(const k of[.62,-.62])b.linie([[-1.34,k,-.05],[1.34,k,-.05]])})})};
const HAKEN=[[-.36,.02],[-.27,.11],[-.09,-.07],[.29,.31],[.38,.22],[-.09,-.25]];
M.haken=b=>{b.d=.012;b.mit({b:2,s:1.2,t:.6,o:.6,os:.4},()=>{for(const z of[.05,-.05])b.linie(HAKEN.map(p=>[p[0],p[1]-.02,z]),{zu:true});for(const p of HAKEN)b.linie([[p[0],p[1]-.02,-.05],[p[0],p[1]-.02,.05]]);b.fuelle(HAKEN.map(p=>[p[0],p[1]-.02]),1.6,.05)});
  b.mit({b:1,s:1.1,t:.3,f:0,fl:1},()=>{b.kreis(.66,{e:'z'});b.kreis(.63,{e:'z'});b.flaeche(1.4,()=>{const a=rnd()*2*PI,q=.63+rnd()*.03;return[Math.cos(a)*q,Math.sin(a)*q,(rnd()-.5)*.06,0,0,1,a/(2*PI)]})});
  b.mit({b:3,s:.7,a:.7},()=>{for(let i=0;i<120;i++){const a=i*3*rad,l=i%10?.022:.05;b.linie([[Math.cos(a)*.74,Math.sin(a)*.74,0],[Math.cos(a)*(.74+l),Math.sin(a)*(.74+l),0]])}b.kreis(.9,{e:'z',d:.03})})};

/* 3 · Kosmos: vier Größenordnungen. Erde und Mond → Sonnensystem → Milchstraße → kosmisches Netz
   Knochen: 1 Erde · 2 Mond · 3 Mondbahn · 4 Sonne und Bahnen · 5–12 Planeten · 13 Gürtel · 14 Milchstraße · 15 unser Ort · 16 Netz · 17 Lufthülle */
export const BAHN=[.17,.235,.31,.39,.6,.8,.98,1.14],HIER=[.66,.02,-.34];const PR=[.012,.02,.021,.015,.05,.042,.029,.028];
M.erde=b=>{const R=.44,dreh=(la,lo)=>[Math.cos(la*rad)*Math.cos(lo*rad)*R,Math.sin(la*rad)*R,-Math.cos(la*rad)*Math.sin(lo*rad)*R];
  b.mit({b:1,fest:1,o:.3,os:.3},()=>{b.flaeche(5,()=>{for(let i=0;i<30;i++){const la=Math.asin(rnd()*2-1)/rad,lo=rnd()*360-180;if(istLand(la,lo)){const p=dreh(la,lo);return[...p.map(v=>v*1.004),p[0]/R,p[1]/R,p[2]/R,-1,1.15,Math.abs(la)>68?.95:.35]}}return[0,R,0,0,1,0]});
    b.flaeche(1.5,()=>{const la=Math.asin(rnd()*2-1)/rad,lo=rnd()*360-180,p=dreh(la,lo);return[...p,p[0]/R,p[1]/R,p[2]/R,-1,.6,0]});
    b.mit({s:.5,a:.55},()=>{for(let la=-60;la<=60;la+=30)b.kurve(t=>dreh(la,t*360),150,{zu:true});for(let lo=0;lo<180;lo+=30)b.kurve(t=>dreh(t*360,lo),170,{zu:true})})});
  b.mit({b:17,s:.9,t:.7,a:.6},()=>b.flaeche(.8,()=>{const c=rnd()*2-1,a=rnd()*2*PI,s=Math.sqrt(1-c*c),q=R*(1.02+Math.abs(gauss())*.022),n=[Math.cos(a)*s,c,Math.sin(a)*s];return[n[0]*q,n[1]*q,n[2]*q,...n]}));
  b.mit({b:2,fest:1,t:.8},()=>{b.kugel(.095,.7);b.mit({s:.7},()=>{for(const[x,y,r]of[[.3,.4,.03],[-.4,.1,.022],[.05,-.5,.026],[.45,-.2,.016],[-.2,.55,.016]]){const n=[x,y,Math.sqrt(1-x*x-y*y)];b.kurve(t=>{const a=t*2*PI;const p=[n[0]*.095+Math.cos(a)*r,n[1]*.095+Math.sin(a)*r,n[2]*.096];const l=.096/Math.hypot(...p);return p.map(v=>v*l)},18,{zu:true})}})});
  b.mit({b:3,s:.7,a:.7,t:.3,f:0,fl:1},()=>b.kreis(1.05,{d:.014}))};
M.sonnensystem=b=>{b.mit({b:4,t:-1,s:1.6,o:0},()=>{b.kugel(.062,.7);b.flaeche(.5,()=>{const c=rnd()*2-1,a=rnd()*2*PI,s=Math.sqrt(1-c*c),q=.062+Math.abs(gauss())*.035;return[Math.cos(a)*s*q,c*q,Math.sin(a)*s*q,0,0,0,-1,.7]})});
  BAHN.forEach((r,i)=>{b.mit({b:4,s:.62,a:.8,t:.25,f:(i*.37)%1,fl:1,o:.2+i*.08},()=>b.kreis(r,{d:.0125}));b.mit({b:5+i,fest:1,t:i===2?1:i===4||i===5?-.5:.4,s:1.15,o:.3+i*.08},()=>{b.kugel(PR[i],.12+PR[i]*9);if(i===5)b.mit({fest:0,t:.6,s:.8},()=>{for(const q of[1.45,1.65,1.9,2.2])b.kreis(PR[i]*q,{d:.004})});if(i===2)b.mit({fest:0,s:.8,t:1},()=>b.kreis(.04,{d:.006}))})});
  b.mit({b:13,s:.6,t:.1,o:.45},()=>b.flaeche(.9,()=>{const a=rnd()*2*PI,q=.49+gauss()*.028;return[Math.cos(a)*q,gauss()*.008,Math.sin(a)*q,0,0,0,-1,.5+rnd()]}));
  b.mit({b:4,s:.6,t:0,a:.6,o:.95},()=>b.flaeche(.7,()=>{const a=rnd()*2*PI,q=1.24+Math.abs(gauss())*.12;return[Math.cos(a)*q,gauss()*.03,Math.sin(a)*q,0,0,0,-1,.4+rnd()*.7]}))};
M.milchstrasse=b=>{b.mit({b:14},()=>{
  b.mit({t:-.75,o:0,os:.1},()=>b.flaeche(1.5,()=>{const r=Math.abs(gauss())*.12,a=rnd()*2*PI;return[Math.cos(a)*r*1.5,gauss()*.055*Math.exp(-r*3),Math.sin(a)*r*.8,0,0,0,-1,.85+rnd()*.5,-.9+r*2.6]}));
  b.flaeche(7.4,()=>{const q=rnd(),haupt=q<.76,r=.13+1.3*Math.pow(rnd(),.74),k=haupt?Math.floor(rnd()*2)*PI:(Math.floor(rnd()*2)+.5)*PI,st=(haupt?.19:.32)*(1-r*.3),a=k+Math.log(r/.13)*1.95+gauss()*st,hell=Math.exp(-Math.abs(gauss())*.6),reg=haupt&&rnd()<.03;b.st={...b.st,o:r*.62,os:.1};return[Math.cos(a)*r,gauss()*.02*(1+.6*Math.exp(-r*4)),Math.sin(a)*r,0,0,0,-1,rnd()<.03?2.1:reg?1.7:.5+.65*hell,reg?-.7:lerp(-.35,.45,ss(.15,.8,r))+gauss()*.15]});
  // Kugelsternhaufen im Halo
  for(let i=0;i<26;i++){const a=rnd()*2*PI,c=rnd()*2-1,q=.4+rnd()*.8,s=Math.sqrt(1-c*c),x=Math.cos(a)*s*q,y=c*q*.6,z=Math.sin(a)*s*q;b.mit({t:.7,o:.7},()=>b.flaeche(.02,()=>[x+gauss()*.012,y+gauss()*.012,z+gauss()*.012,0,0,0,-1,.8]))}});
  b.mit({b:15,s:1.2,t:1,o:.8},()=>{b.kreis(.034,{d:.005});b.kreis(.055,{d:.006});b.linie([[0,0,0],[0,.16,0]],{d:.006});b.mit({s:2.4},()=>b.pkt(0,0,0))})};
M.netz=b=>{const K=[];for(let i=0;i<4000&&K.length<92;i++){const p=[(rnd()-.5)*3.7,(rnd()-.5)*2.2,(rnd()-.5)*2.2];if(K.every(k=>Math.hypot(k[0]-p[0],k[1]-p[1],k[2]-p[2])>.31))K.push(p)}
  const E=[],gr=new Array(K.length).fill(0);K.forEach((k,i)=>K.map((o,j)=>[Math.hypot(o[0]-k[0],o[1]-k[1],o[2]-k[2]),j]).filter(o=>o[1]!==i).sort((x,y)=>x[0]-y[0]).slice(0,3).forEach(([l,j])=>{if(!E.some(e=>e[0]===j&&e[1]===i)){E.push([i,j,l]);gr[i]++;gr[j]++}}));
  b.mit({b:16},()=>{K.forEach((k,i)=>b.mit({o:.5+k[0]*.25},()=>b.flaeche(.12+gr[i]*.05,()=>{const q=.012+Math.abs(gauss())*.022*Math.sqrt(gr[i]);const c=rnd()*2-1,a=rnd()*2*PI,s=Math.sqrt(1-c*c);return[k[0]+Math.cos(a)*s*q,k[1]+c*q,k[2]+Math.sin(a)*s*q,0,0,0,-1,.8+rnd()*1.1,lerp(1,-.4,clamp(q*16))]})));
    for(const[i,j,l]of E){const A=K[i],B=K[j],v=[gauss()*.07,gauss()*.07,gauss()*.07],ort=t=>{const w=Math.sin(t*PI);return[0,1,2].map(q=>lerp(A[q],B[q],t)+v[q]*w)};b.mit({s:.5,a:.55,t:.2,f:rnd(),fl:.5,o:.5+A[0]*.25},()=>b.kurve(ort,Math.round(l/.03)));
      b.mit({o:.5+A[0]*.25},()=>b.flaeche(l*.9,()=>{let t=rnd();t=lerp(t,t<.5?2*t*t:1-2*(1-t)*(1-t),.8);const p=ort(t),q=.012+.02*Math.sin(t*PI);return[p[0]+gauss()*q,p[1]+gauss()*q,p[2]+gauss()*q,0,0,0,-1,.5+rnd()*.6,gauss()*.3]}))}})};

/* 4 · Biochar: vier Größenordnungen nach innen. Kohlestück → Gewebe aus Zellen → Zellwand mit Poren → Kohlenstoffatome
   Knochen: 1 Stück · 2 Maßstab · 3 Gewebe · 4 Zellwand · 5–7 Atomlagen · 8–25 Gasmoleküle */
M.kohle=b=>{const X=.82,Y=.36,Z=.34,form=(x,y,z)=>{const n=wolke3(x*3.1+4,y*3.1,z*3.1),m=Math.abs(rausch(x*1.3,y*9,z*9)-.5);return 1+(n-.5)*.34-m*.12};
  const aussen=(u,v)=>{const a=v*2*PI,c=Math.cos(a),s=Math.sin(a),k=Math.pow(Math.pow(Math.abs(c),5)+Math.pow(Math.abs(s),5),-1/5),x=lerp(-X,X,u),w=1-.1*Math.pow(Math.abs(u*2-1),6);const y=s*k*Y*w,z=c*k*Z*w,f=form(x,y,z);return[x+(rausch(y*8,z*8,u<.5?1:5)-.5)*.1*ss(.42,.5,Math.abs(u-.5)),y*f,z*f,0,s,c]};
  b.mit({b:1,fest:0},()=>{b.flaeche(5,()=>{const p=aussen(rnd(),rnd()),r=Math.abs((rausch(p[0]*1.2,p[1]*22,p[2]*22)-.5)*2);return[...p,-1,.6+r*.9,r>.55?-.8:-.1]});
    // Stirnflächen mit Jahrringen, Längsrisse
    for(const e of[0,1])for(let k=1;k<=13;k++)b.mit({s:.8,t:k%4?-.2:.7,a:.8},()=>b.kurve(t=>{const p=aussen(e,t),q=k/13;return[p[0]+(1-q)*(e?.03:-.03),p[1]*q,p[2]*q]},Math.round(20+k*8),{zu:true}));
    for(let i=0;i<34;i++){const v=rnd(),u0=rnd()*.7,l=.12+rnd()*.35;b.mit({s:.7,t:rnd()<.3?.8:.2,a:.85},()=>b.kurve(t=>aussen(Math.min(1,u0+l*t),v+.01*Math.sin(t*9+i)),Math.round(l*90)))}});
  b.mit({b:2,s:1.05,t:.9},()=>{b.linie([[-X,-.56,.3],[X,-.56,.3]]);for(let i=0;i<=8;i++){const x=lerp(-X,X,i/8),l=i%4?.03:.06;b.linie([[x,-.56,.3],[x,-.56+l,.3]],{d:.01})}})};
/* Gewebe wie im Querschnitt von Buchenholz: viele enge Fasern, dazwischen weite Gefäße, alles Röhren in die Tiefe */
M.gewebe=b=>{const G=[];for(let i=0;i<9000&&G.length<340;i++){const gr=G.length<21,r=gr?.115+rnd()*.055:.036+rnd()*.03,x=(rnd()-.5)*3.5,y=(rnd()-.5)*2.1;if(G.every(g=>Math.hypot(g[0]-x,g[1]-y)>g[2]+r+.006))G.push([x,y,r,gr])}
  b.mit({b:3},()=>{for(const[x,y,r,gr]of G){const n=gr?26:10,ph=rnd()*6,k=Array.from({length:n},(_,i)=>1+(rausch(x*9+Math.cos(i/n*2*PI),y*9+Math.sin(i/n*2*PI))-.5)*(gr?.22:.42)),q=a=>{const t=((a-ph)/(2*PI)%1+1)%1*n,i=Math.floor(t);return r*lerp(k[i%n],k[(i+1)%n],t-i)},z0=(wolke3(x*1.4,y*1.4,2)-.5)*.34,tief=gr?.95:.3+rnd()*.35,o=.5+x*.25;
    b.mit({s:gr?1.25:.95,t:gr?.55:.05,o},()=>b.kurve(t=>{const a=t*2*PI;return[x+Math.cos(a)*q(a),y+Math.sin(a)*q(a),z0]},Math.round(r*2*PI/.016),{zu:true}));
    b.mit({s:.62,t:gr?-.6:-.2,o},()=>{for(const e of gr?[.16,.4,.7]:[.4])b.mit({a:.75-e*.6},()=>b.kurve(t=>{const a=t*2*PI;return[x+Math.cos(a)*q(a),y+Math.sin(a)*q(a),z0-tief*e]},Math.round(r*2*PI/.026),{zu:true}));for(let i=0;i<(gr?9:3);i++){const a=rnd()*2*PI;b.mit({a:.55},()=>b.linie([[x+Math.cos(a)*q(a),y+Math.sin(a)*q(a),z0],[x+Math.cos(a)*q(a),y+Math.sin(a)*q(a),z0-tief*.8]],{d:.03}))}});
    b.mit({o},()=>b.flaeche(r*(gr?1.5:1),()=>{const a=rnd()*2*PI,e=Math.pow(rnd(),1.7);return[x+Math.cos(a)*q(a),y+Math.sin(a)*q(a),z0-e*tief,-Math.cos(a),-Math.sin(a),0,-1,1-e*.5,gr?lerp(.3,-.9,e):lerp(.1,-.5,e)]}))}})};
/* Zellwand: gewölbte Haut, durchlöchert von Poren in drei Größen */
M.poren=b=>{const P=[],hoch=(x,y)=>.2*Math.sin(x*1.5+.4)*Math.cos(y*1.3)+.07*Math.sin(x*4.1+y*2.7)-.12*x*x*.3;for(let i=0;i<14000&&P.length<230;i++){const g=P.length,r=g<9?.13+rnd()*.07:g<60?.05+rnd()*.035:.014+rnd()*.018,x=(rnd()-.5)*3.3,y=(rnd()-.5)*2;if(P.every(p=>Math.hypot(p[0]-x,p[1]-y)>p[2]+r+.014))P.push([x,y,r])}
  b.mit({b:4},()=>{for(const[x,y,r]of P){b.mit({s:r>.1?1.3:.9,t:r>.1?.8:.35,o:.5+x*.25},()=>{b.kurve(t=>{const a=t*2*PI,X=x+Math.cos(a)*r,Y=y+Math.sin(a)*r;return[X,Y,hoch(X,Y)]},Math.max(9,Math.round(r*2*PI/.014)),{zu:true})});if(r>.045)b.mit({s:.7,t:-.6,a:.7,o:.5+x*.25},()=>{for(const e of[.4,.8])b.kurve(t=>{const a=t*2*PI,q=r*(1-e*.32),X=x+Math.cos(a)*q,Y=y+Math.sin(a)*q;return[X,Y,hoch(x,y)-e*r*1.9]},Math.max(9,Math.round(r*2*PI/.022)),{zu:true})})}
    b.flaeche(5,()=>{for(let i=0;i<20;i++){const x=(rnd()-.5)*3.4,y=(rnd()-.5)*2.1;let d=9;for(const p of P)d=Math.min(d,Math.hypot(p[0]-x,p[1]-y)-p[2]);if(d>0){const e=.02,n=[-(hoch(x+e,y)-hoch(x-e,y))/(2*e),-(hoch(x,y+e)-hoch(x,y-e))/(2*e),1],l=Math.hypot(...n);return[x,y,hoch(x,y),n[0]/l,n[1]/l,n[2]/l,-1,.55+.8*Math.exp(-d*26),lerp(-.25,.45,Math.exp(-d*30))]}}return[0,0,0,0,0,1]});
    b.flaeche(1.6,()=>{const p=P[Math.floor(Math.pow(rnd(),2.2)*P.length)],a=rnd()*2*PI,e=rnd(),q=p[2]*(1-e*.32);return[p[0]+Math.cos(a)*q,p[1]+Math.sin(a)*q,hoch(p[0],p[1])-e*p[2]*1.9,-Math.cos(a),-Math.sin(a),0,-1,.8,lerp(.1,-.9,e)]})})};
/* Kohlenstoff: drei gewellte Lagen aus Sechsringen, Atome als Kügelchen, Bindungen als Linien */
M.atome=b=>{const c=.088,W=c*Math.sqrt(3),lage=(l,x,y)=>[x,y,(l-1)*-.3+.1*Math.sin(x*1.7+l*1.4)*Math.cos(y*1.9+l)+.035*Math.sin(x*5+l*2)*Math.sin(y*4)];
  for(let l=0;l<3;l++)b.mit({b:5+l},()=>{const at=new Map(),R=l===0?1.42:l===1?1.6:1.7,off=l*.05,ort=(x,y)=>{const k=Math.round(x*400)+','+Math.round(y*400);if(!at.has(k)){const p=lage(l,x+off,y+off*.6);at.set(k,[...p,-1])}return k};const bond=new Set();
    for(let r=-14;r<=14;r++)for(let q=-13;q<=13;q++){const x=(q+(r&1)/2)*W,y=r*c*1.5;const D=Math.hypot(x/R,y/(R*.6));if(D>1||wolke3(x*1.7+l*9,y*1.7,3)<.3+D*.14)continue;let vor=null,erst=null;for(let e=0;e<6;e++){const a=(e*60+30)*rad,k=ort(x+Math.cos(a)*c,y+Math.sin(a)*c);if(vor)bond.add(vor<k?vor+'|'+k:k+'|'+vor);else erst=k;vor=k}bond.add(vor<erst?vor+'|'+erst:erst+'|'+vor)}
    const hell=1-l*.28;for(const p of at.values())b.mit({s:2.1*hell,t:.8-l*.5,a:hell,o:.5+p[0]*.25},()=>{p[3]=b.pkt(p[0],p[1],p[2])});for(const k of bond){const[x,y]=k.split('|').map(q=>at.get(q));b.mit({s:.55,t:-.2,a:.8*hell,o:.5+x[0]*.25},()=>{let v=x[3];for(let j=1;j<5;j++){const t=j/5,n=b.pkt(lerp(x[0],y[0],t),lerp(x[1],y[1],t),lerp(x[2],y[2],t));b.strich(v,n);v=n}b.strich(v,y[3])})}
    const A=[...at.values()];b.mit({t:.5-l*.4,a:hell},()=>b.flaeche(A.length*.01*hell,()=>{const p=A[Math.floor(rnd()*A.length)],q=.019,z=rnd()*2-1,a=rnd()*2*PI,s=Math.sqrt(1-z*z);b.st={...b.st,o:.5+p[0]*.25};return[p[0]+Math.cos(a)*s*q,p[1]+z*q,p[2]+Math.sin(a)*s*q,Math.cos(a)*s,z,Math.sin(a)*s,-1,.8]}))})};

/* 5 · AI Agency: das Agentenbüro im echten Grundriss (web_ai_agency/office.js, „Werkbank-Loft“), 1 Einheit = 7,35 cm im Motiv
   Knochen: 1 Boden und Wände · 2–19 Stationen · 20 Rundweg · 21–34 Agenten · 35 Auftrag */
export const BU=.0735,STATION=[['bench',.5,0,15,5.2,0],['skills',-11.9,-7,5,3,0],['memory',-7,-7,3.6,3,0],['previews',-2.4,-7,5,3,0],['mcp',2.2,-7,3,3,0],['hooks',5.6,-7,3.2,3,0],['settings',8.6,-7,2.2,3,0],['robot',12.4,-6.8,4.5,4,0],['doors',-13,-2.8,4.5,3,PI/2],['roles',-13,1.8,3.5,3,PI/2],['tresen',-11.5,6.8,4.5,3.5,PI],['agents',-7,6.8,4,3.5,PI],['claims',-3,6.8,3.5,3.5,PI],['docs',.5,6.8,3,3.5,PI],['qa',5.5,6.8,6,3.5,PI],['post',13,-2.5,4,3,-PI/2],['repos',13,1.5,4,3,-PI/2],['sync',13,5.5,4,3,-PI/2]],WEG=[[-9,-4.3],[9.8,-4.3],[9.8,4.3],[-9,4.3]];
const EINRICHTUNG={
  bench(b){for(let i=0;i<8;i++){const x=(i%4-1.5)*3.5,s=i<4?-1:1;b.kasten(2.3,.75,.9,{x,z:s*1,g:.5});b.lokal(x,.8,s*.9,()=>{b.rahmen(1.2,.75,{y:.55,r:.08});b.mit({t:.7,s:.8},()=>{for(let k=0;k<4;k++)b.linie([[-.45,.76-k*.14,0],[-.45+.3+((i*3+k*5)%5)*.13,.76-k*.14,0]])});b.linie([[0,0,0],[0,.17,0]])},{ry:s<0?PI:0});b.kreis(.32,{x,y:.5,z:s*1.95});b.linie([[x,0,s*1.95],[x,.5,s*1.95]])}b.mit({s:.8,t:-.4},()=>b.rahmen(14.6,4.8,{e:'y',r:.4}))},
  skills(b,w,d){for(let r=0;r<4;r++){b.linie([[-w/2+.2,.3+r*.55,-d/2+.3],[w/2-.2,.3+r*.55,-d/2+.3]]);if(r<3)for(let i=0;i<21;i++){const x=-w/2+.35+i*(w-.7)/20,h=.28+((i*7+r*5)%5)*.04;b.linie([[x,.3+r*.55,-d/2+.3],[x+((i+r)%6?0:.08),.3+r*.55+h,-d/2+.3]])}}for(const s of[-1,1])b.linie([[s*(w/2-.2),0,-d/2+.3],[s*(w/2-.2),1.95,-d/2+.3]])},
  memory(b,w,d){for(let i=0;i<4;i++){const x=-w/2+.5+i*.85;b.kasten(.72,1.7,.7,{x,z:-d/2+.6,g:.5});for(let k=1;k<4;k++){b.linie([[x-.3,k*.42,-d/2+.96],[x+.3,k*.42,-d/2+.96]]);b.linie([[x-.09,k*.42+.2,-d/2+.97],[x+.09,k*.42+.2,-d/2+.97]])}}},
  previews(b,w,d){for(let i=0;i<6;i++){const x=(i%3-1)*1.45,y=.75+Math.floor(i/3)*.95;b.rahmen(1.2,.75,{x,y,z:-d/2+.2,r:.05});b.linie([[x-.45,y-.2,-d/2+.21],[x-.1,y+.12,-d/2+.21],[x+.12,y-.06,-d/2+.21],[x+.4,y-.2,-d/2+.21]])}},
  mcp(b,w,d){for(let i=0;i<4;i++){const x=(i-1.5)*.7;b.kreis(.2,{x,y:1.45,z:-d/2+.25,e:'z'});b.mit({f:0,fl:.6,t:.6},()=>b.kurve(t=>[lerp(x,(i%2?1:-1)*.5+x*.3,t),lerp(1.25,.3,t)-Math.sin(t*PI)*.25,-d/2+.3+t*1.3],16))}b.rahmen(w-.3,1.1,{y:1.45,z:-d/2+.2,r:.1})},
  hooks(b,w,d){b.kasten(1.9,2,.5,{z:-d/2+.4,g:.5});b.mit({t:.9,s:1.2},()=>{for(let i=0;i<9;i++)b.kreis(.13,{x:(i%3-1)*.55,y:.5+Math.floor(i/3)*.55,z:-d/2+.67,e:'z',d:.12})})},
  settings(b,w,d){b.rahmen(1.4,1.5,{y:1.15,z:-d/2+.2,r:.1});for(let i=0;i<8;i++){const x=(i%4-1.5)*.3,y=.85+Math.floor(i/4)*.6;b.linie([[x,y-.15,-d/2+.21],[x,y+.15,-d/2+.21]]);b.linie([[x-.07,y+(i%3?.08:-.08),-d/2+.23],[x+.07,y+(i%3?.08:-.08),-d/2+.23]])}},
  robot(b,w){b.kasten(1.5,.6,1.1,{g:.5});b.mit({t:.8,s:1.2},()=>b.linie([[0,.6,0],[0,1.15,0],[.5,1.75,.1],[1.05,1.35,.2],[1.05,1.05,.2]],{d:.12}));for(const p of[[0,1.15,0],[.5,1.75,.1],[1.05,1.35,.2]])b.kreis(.1,{x:p[0],y:p[1],z:p[2],e:'z',d:.09});b.mit({t:-1,s:1},()=>b.kreis(w/2-.35,{y:.02,d:.3}))},
  doors(b,w,d){for(let i=0;i<3;i++){const x=(i-1)*1.4;b.rahmen(1.1,2.1,{x,y:1.05,z:-d/2+.15,r:.06});b.kreis(.16,{x,y:1.5,z:-d/2+.16,e:'z',d:.1})}},
  roles(b,w,d){b.linie([[0,0,-.4],[0,1.8,-.4]]);for(let i=0;i<7;i++){const a=i/7*2*PI,x=Math.cos(a)*.75,z=Math.sin(a)*.75-.4,y=i%2?1.25:1.6;b.linie([[0,y,-.4],[x,y,z]]);b.kreis(.24,{x,y:y+.03,z,d:.14});b.kreis(.13,{x,y:y+.2,z,d:.12})}},
  tresen(b,w,d){b.kasten(3.2,1,.7,{z:.2,g:.5});b.kasten(.7,1,1.4,{x:-1.25,z:-.6,g:.5});b.mit({t:.9,s:1.2},()=>{b.kreis(.17,{y:1.05,z:.2,d:.1});b.kurve(t=>[Math.cos(t*PI)*.17,1.05+Math.sin(t*PI)*.17,.2],8)})},
  agents(b,w,d){for(let i=0;i<12;i++){const x=(i%4-1.5)*.85,z=(Math.floor(i/4)-1)*.95;b.kreis(.2,{x,y:.02,z,d:.14});b.kreis(.17,{x,y:.75,z,d:.12});b.mit({s:1.3,t:.4},()=>b.kreis(.13,{x,y:1,z,e:'z',d:.1}))}},
  claims(b,w,d){b.rahmen(w-.5,1.6,{y:1.2,z:-d/2+.2,r:.08});for(let i=0;i<8;i++)b.mit({t:i%3?.2:.9},()=>b.rahmen(.42,.42,{x:(i%4-1.5)*.68,y:.85+Math.floor(i/4)*.72,z:-d/2+.23,r:.03}))},
  docs(b,w,d){b.linie([[0,0,0],[0,.95,0]]);for(const s of[-1,1])b.lokal(s*.4,1.15,0,()=>{b.rahmen(.7,.9,{r:.04});for(let k=0;k<4;k++)b.linie([[-.24,.28-k*.17,0],[.24-.12*(k%2),.28-k*.17,0]])},{rx:-.5,ry:s*-.18})},
  qa(b,w,d){for(let i=0;i<4;i++){const x=(i-1.5)*1.4;b.rahmen(1.1,2.7,{x,y:.03,e:'y',r:.1});b.mit({t:.7},()=>{b.linie([[x-.45,0,-.5],[x-.45,1.1,-.5],[x+.45,1.1,-.5],[x+.45,0,-.5]]);b.linie([[x-.18,.62,-.5],[x-.04,.46,-.5],[x+.24,.84,-.5]],{d:.1})})}},
  post(b,w,d){b.linie([[-.9,0,-.3],[-.9,1.3,-.3]]);b.linie([[.9,0,-.3],[.9,1.3,-.3]]);b.kurve(t=>[-Math.cos(t*PI)*.9,1.3+Math.sin(t*PI)*.5,-.3],20);b.kasten(.7,.5,.6,{x:-1.35,z:.5,g:.6});b.kasten(.55,.4,.5,{x:1.4,z:.6,g:.6});b.kasten(.45,.35,.4,{x:1.4,y:.4,z:.6,g:.6})},
  repos(b,w,d){b.kasten(1.9,1.9,1.3,{z:-d/2+.8,g:.6});b.mit({t:.8},()=>{b.kreis(.5,{y:1,z:-d/2+1.47,e:'z'});b.kreis(.14,{y:1,z:-d/2+1.47,e:'z',d:.1});for(let i=0;i<3;i++){const a=i*PI*2/3+.5;b.linie([[Math.cos(a)*.14,1+Math.sin(a)*.14,-d/2+1.47],[Math.cos(a)*.5,1+Math.sin(a)*.5,-d/2+1.47]])}})},
  sync(b,w,d){b.linie([[0,0,-.6],[0,2.3,-.6]]);b.mit({f:0,fl:1,t:.7},()=>{for(const[r,y]of[[.35,1.7],[.62,2],[.9,2.3]])b.kreis(r,{y,z:-.6})});for(const s of[-1,1])b.kasten(.6,.5,.5,{x:s*1.1,z:.7,g:.6})}};
M.buero=b=>{b.lokal(0,0,0,()=>{b.d=.2;
  b.mit({b:1,s:.95,t:.15,o:.05},()=>{b.rahmen(30,18,{e:'y',r:.5});b.rahmen(30,18,{e:'y',y:.7,r:.5});b.mit({s:.55,a:.5},()=>{for(let x=-14;x<=14;x+=2)b.linie([[x,0,-9],[x,0,9]],{d:.5});for(let z=-8;z<=8;z+=2)b.linie([[-15,0,z],[15,0,z]],{d:.5})});b.platte(30,18,26,{e:'y'})});
  STATION.forEach(([id,x,z,w,d,r],i)=>b.mit({b:2+i,s:.85,t:.1,o:.25+(x+15)*.012},()=>b.lokal(x,0,z,()=>{if(id!=='bench'){b.mit({s:1,t:.3},()=>b.rahmen(w-.15,d-.15,{e:'y',y:.02,r:.15}));b.linie([[-w/2+.1,0,-d/2+.1],[-w/2+.1,1.1,-d/2+.1],[w/2-.1,1.1,-d/2+.1],[w/2-.1,0,-d/2+.1]]);b.platte(w,d,w*d*.55,{e:'y',y:.02})}EINRICHTUNG[id](b,w,d)},{ry:r})));
  b.mit({b:20,s:1.35,t:-.8,f:0,fl:3/54,o:.7},()=>b.linie(WEG.map(p=>[p[0],.05,p[1]]),{zu:true,d:.16}));
  for(let i=0;i<14;i++)b.mit({b:21+i,s:1.1,t:i%3?.55:-.7,o:.8},()=>{b.d=.13;b.kugel(.27,.8,{y:1.18});b.flaeche(1.5,()=>{const a=rnd()*2*PI,h=rnd(),q=lerp(.36,.2,h);return[Math.cos(a)*q,.05+h*.82,Math.sin(a)*q,Math.cos(a),.2,Math.sin(a)]});b.kreis(.37,{y:.05});b.kreis(.2,{y:.87});b.kreis(.27,{y:1.18});b.d=.2});
  b.mit({b:35,s:1.15,t:1,o:.9},()=>{b.d=.09;b.kasten(.5,.42,.42,{g:.7});b.d=.2})},{s:BU})};

/* 6 · ACCREDO: sechs Phasen als Stufen, dazwischen fünf Übergabe-Tore, vierzehn Dokumente wandern bis zum Siegel
   Knochen: 1–6 Stufen · 7–11 Tore · 12–25 Dokumente · 26 Siegel · 27 Monatsleiste */
export const STUFE=i=>[-1.2+i*.44,-.52+i*.15,0];
M.accredo=b=>{b.d=.014;for(let i=0;i<6;i++){const[x,y]=STUFE(i);b.mit({b:1+i,s:.95,t:.25,o:i*.13},()=>{b.kasten(.38,.045,.62,{x,y,g:1.3});b.mit({t:.9,s:1.1},()=>{for(let k=0;k<=i;k++)b.kreis(.013,{x:x-.13+k*.035,y:y+.02,z:.312,e:'z',d:.008})});b.mit({s:.6,a:.6},()=>{for(const u of[-1,1])for(const v of[-1,1])b.linie([[x+u*.17,-.74,v*.28],[x+u*.17,y,v*.28]],{d:.02})})})}
  for(let i=0;i<5;i++){const[x,y]=STUFE(i);b.mit({b:7+i,s:1,t:-.7,f:0,fl:1,o:.1+i*.13},()=>{const X=x+.22,Y=y+.045;b.kurve(t=>{const a=t*PI;return[X,Y+.2+Math.sin(a)*.2,-Math.cos(a)*.22]},44);for(const s of[-1,1])b.linie([[X,Y-.05,s*.22],[X,Y+.2,s*.22]])})}
  for(let i=0;i<14;i++)b.mit({b:12+i,s:.95,t:i%4===3?-.6:.6,o:.4+i*.03},()=>{const w=.13,h=.18,k=.035;b.linie([[-w/2,-h/2,0],[w/2,-h/2,0],[w/2,h/2-k,0],[w/2-k,h/2,0],[-w/2,h/2,0]],{zu:true,d:.009});b.linie([[w/2-k,h/2,0],[w/2-k,h/2-k,0],[w/2,h/2-k,0]],{d:.009});for(let l=0;l<5;l++)b.mit({s:.7},()=>b.linie([[-w*.34,h*.24-l*.025,0],[w*(.34-.16*((i+l*2)%3)/2),h*.24-l*.025,0]],{d:.009}));b.platte(w,h,.028)});
  b.mit({b:26,s:1.25,t:.9,o:.95},()=>{b.kurve(t=>{const a=t*2*PI,q=.21+.014*Math.cos(a*18);return[Math.cos(a)*q,Math.sin(a)*q,0]},220,{zu:true});b.kreis(.165,{e:'z'});b.mit({t:-.4},()=>b.kreis(.15,{e:'z'}));b.linie(HAKEN.map(p=>[p[0]*.29,(p[1]-.02)*.29,.01]),{zu:true,d:.008});b.fuelle(HAKEN.map(p=>[p[0]*.29,(p[1]-.02)*.29]),.12,.01);b.flaeche(.22,()=>{const a=rnd()*2*PI,q=.165+rnd()*.04;return[Math.cos(a)*q,Math.sin(a)*q,0,0,0,1]});for(const s of[-1,1])b.linie([[s*.05,-.2,-.01],[s*.12,-.42,-.01],[s*.045,-.37,-.01],[s*.0,-.41,-.01],[0,-.21,-.01]],{d:.012})});
  b.mit({b:27,s:.8,t:.2,o:.1},()=>{b.linie([[-1.42,-.74,.42],[1.2,-.74,.42]]);for(let i=0;i<=13;i++){const x=lerp(-1.42,1.2,i/13);b.linie([[x,-.74,.42],[x,-.74+(i%13?.03:.06),.42]],{d:.01})}})};

/* 7 · Applied Research (KreiswertS): Region Kamp-Lintfort mit den zwölf Demo-Betrieben an ihren Orten (web_applied_research/daten.js)
   Knochen: 1 Karte · 2–13 Betriebe · 14–17 Kreisläufe */
export const KM=.098,ORT=(la,lo)=>[(lo-6.555)*69.3*KM,(51.507-la)*111.3*KM],BETRIEB=[['P',51.5115,6.5585],['V',51.4945,6.5370],['R',51.5010,6.5735],['V',51.5440,6.5830],['V',51.5350,6.6070],['V',51.4640,6.6120],['V',51.4460,6.5600],['P',51.4555,6.6450],['V',51.5755,6.5230],['V',51.5360,6.4380],['R',51.4600,6.5420],['R',51.5300,6.6420]],KREIS=[[0,9,2],[0,3,2],[7,4,11],[7,5,10,6]],HOCH=.17;
const RHEIN=[[51.405,6.729],[51.440,6.727],[51.460,6.712],[51.480,6.706],[51.500,6.703],[51.520,6.693],[51.535,6.680],[51.555,6.660],[51.575,6.640],[51.610,6.622]],BAB=[[[51.405,6.582],[51.432,6.597],[51.458,6.597],[51.480,6.590],[51.497,6.588],[51.520,6.580],[51.545,6.565],[51.572,6.540],[51.610,6.512]],[[51.497,6.588],[51.494,6.640],[51.491,6.690],[51.489,6.760]],[[51.431,6.360],[51.429,6.470],[51.432,6.597],[51.434,6.670],[51.432,6.760]]],
  LAND_=[[[51.503,6.543],[51.516,6.566],[51.531,6.582],[51.546,6.598]],[[51.503,6.543],[51.482,6.578],[51.466,6.604],[51.452,6.626]],[[51.503,6.543],[51.471,6.545],[51.441,6.548]],[[51.503,6.543],[51.521,6.490],[51.5395,6.4247]],[[51.503,6.543],[51.541,6.528],[51.5786,6.5136]],[[51.5395,6.4247],[51.561,6.468],[51.5786,6.5136]],[[51.4516,6.6262],[51.446,6.590],[51.441,6.548]],[[51.5463,6.5981],[51.566,6.556],[51.5786,6.5136]],[[51.5463,6.5981],[51.580,6.590],[51.612,6.578]],[[51.4516,6.6262],[51.425,6.620],[51.405,6.612]],[[51.5395,6.4247],[51.533,6.365]],[[51.441,6.548],[51.446,6.455],[51.451,6.365]]],
  BACH=[[[51.546,6.598],[51.531,6.552],[51.521,6.500],[51.515,6.448],[51.509,6.365]],[[51.438,6.528],[51.449,6.580],[51.456,6.630],[51.472,6.668],[51.490,6.700]],[[51.582,6.440],[51.566,6.482],[51.561,6.530],[51.574,6.582],[51.590,6.632]]],
  STADT=[[51.5030,6.5430,2.1],[51.4516,6.6262,2.4],[51.4410,6.5480,1.7],[51.5463,6.5981,1.6],[51.5786,6.5136,1.1],[51.5395,6.4247,1.1]],WALD=[[51.556,6.500,3.4,1.7,-18],[51.590,6.440,2.6,1.3,8],[51.476,6.438,2.3,1.3,32],[51.432,6.500,1.7,1,-5],[51.522,6.418,1.4,.8,20],[51.425,6.665,1.4,.8,0]],SEE=[[51.528,6.636,.95,.45,-30],[51.514,6.650,.6,.35,10],[51.472,6.556,.5,.32,0],[51.566,6.622,.75,.38,40]];
/* weiche Kurve durch Stützpunkte */
const glatt=P=>t=>{const n=P.length-1,x=clamp(t)*n,i=Math.min(n-1,Math.floor(x)),f=x-i,a=P[Math.max(0,i-1)],b=P[i],c=P[i+1],d=P[Math.min(n,i+2)];return b.map((_,k)=>.5*(2*b[k]+(c[k]-a[k])*f+(2*a[k]-5*b[k]+4*c[k]-d[k])*f*f+(3*b[k]-a[k]-3*c[k]+d[k])*f*f*f))};
M.karte=b=>{b.d=.016;const drin=(x,z)=>Math.hypot(x/1.42,z/1.2),weg=(P,o={},v=0,y=0)=>{const g=glatt(P.map(p=>ORT(...p))),L=P.reduce((s,p,i)=>i?s+Math.hypot(...ORT(...p).map((q,k)=>q-ORT(...P[i-1])[k])):0,0);b.mit(o,()=>b.kurve(t=>{const p=g(t),q=g(t+.01),l=Math.hypot(q[0]-p[0],q[1]-p[1])||1;return[p[0]-(q[1]-p[1])/l*v,y,p[1]+(q[0]-p[0])/l*v]},Math.round(L/(o.dd||.014))))};
  b.mit({b:1,o:0,os:.35},()=>{
    b.flaeche(3.2,()=>{for(;;){const x=(Math.round((rnd()-.5)*78)+.0)*.0375,z=(Math.round((rnd()-.5)*66)+.0)*.0375,D=drin(x,z);if(D<1&&rnd()>D*D*.7)return[x,0,z,0,1,0,-1,.55,.0]}});
    // Rhein: Ufer als Linien, dazwischen strömt das Wasser
    const R=glatt(RHEIN.map(p=>ORT(...p)));for(const s of[-1,1])weg(RHEIN,{s:1.15,t:.55},s*.042);b.mit({f:0},()=>b.flaeche(1.7,()=>{const t=rnd(),p=R(t),q=R(t+.01),l=Math.hypot(q[0]-p[0],q[1]-p[1])||1,v=(rnd()-.5)*.08;return[p[0]-(q[1]-p[1])/l*v,0,p[1]+(q[0]-p[0])/l*v,0,1,0,(t*1.6+rnd()*.1)%1,.9,.3]}));
    for(const w of BAB){for(const s of[-1,1])weg(w,{s:.95,t:-.55},s*.009);weg(w,{s:.8,t:-1,f:rnd(),fl:2,a:.8},0)}for(const w of LAND_)weg(w,{s:.62,t:.1,a:.8});for(const w of BACH)weg(w,{s:.55,t:.6,a:.6,dd:.02});
    for(const[la,lo,rx,ry,r]of SEE){const[x,z]=ORT(la,lo);b.mit({s:.9,t:.6},()=>b.lokal(x,0,z,()=>b.kreis(rx*KM*.55,{ry:ry*KM*.8}),{ry:r*rad}))}
    // Wald: kleine Bäume als Striche mit Krone
    for(const[la,lo,rx,ry,r]of WALD){const[x,z]=ORT(la,lo);for(let i=0;i<rx*ry*15;i++){const a=rnd()*2*PI,q=Math.sqrt(rnd()),c=Math.cos(r*rad),s=Math.sin(r*rad),u=Math.cos(a)*q*rx*KM,v=Math.sin(a)*q*ry*KM,X=x+u*c-v*s,Z=z+u*s+v*c,h=.018+rnd()*.022;if(drin(X,Z)<1.05){b.mit({s:.6,t:.15},()=>b.linie([[X,0,Z],[X,h,Z]],{d:.012}));b.mit({s:1.5,t:.25,a:.8},()=>b.pkt(X,h,Z))}}}
    // Orte: Häuser, zur Mitte hin dichter und höher
    for(const[la,lo,r]of STADT){const[x,z]=ORT(la,lo);for(let i=0;i<r*26;i++){const a=rnd()*2*PI,q=Math.abs(gauss())*r*KM*.42,X=x+Math.cos(a)*q,Z=z+Math.sin(a)*q,h=(.012+rnd()*.03)*(1.3-Math.min(1,q/(r*KM)));b.mit({s:.62,t:.35},()=>b.lokal(X,0,Z,()=>b.kasten(.02+rnd()*.018,h,.016+rnd()*.014,{g:0,d:.02}),{ry:rnd()*3}))}}});
  // Betriebe: Oktaeder = Produzent, Kugel = Verarbeiter, Pyramide = Recycler
  BETRIEB.forEach(([art,la,lo],i)=>{const[x,z]=ORT(la,lo);b.mit({b:2+i,s:1.2,t:art==='V'?.3:art==='P'?-1:1,o:.45+i*.02},()=>b.lokal(x,0,z,()=>{b.mit({s:.8},()=>{b.kreis(.034,{d:.008});b.kreis(.052,{d:.01})});b.linie([[0,0,0],[0,HOCH-.04,0]],{d:.009});const r=.042,y=HOCH;b.d=.009;
    if(art==='P'){const e=[[r,y,0],[0,y,r],[-r,y,0],[0,y,-r]];b.linie(e,{zu:true});for(const p of e)for(const s of[-1,1])b.linie([p,[0,y+s*r*1.25,0]]);b.kugel(r*.4,.12,{y})}
    else if(art==='V'){for(const e of['x','y','z'])b.kreis(r,{y,e});b.kugel(r,.16,{y})}
    else{const e=[0,1,2].map(k=>[Math.cos(k*2*PI/3+.5)*r*1.1,y-r*.7,Math.sin(k*2*PI/3+.5)*r*1.1]);b.linie(e,{zu:true});for(const p of e)b.linie([p,[0,y+r*1.1,0]]);b.kugel(r*.38,.12,{y:y-r*.2})}b.d=.016}))});
  // Kreisläufe: Material wandert vom Produzenten zum Verarbeiter, zum Recycler und zurück
  KREIS.forEach((K,k)=>b.mit({b:14+k,o:.75+k*.05,t:k%2?-.6:.7},()=>{const n=K.length;K.forEach((a,i)=>{const e=K[(i+1)%n],A=ORT(BETRIEB[a][1],BETRIEB[a][2]),B=ORT(BETRIEB[e][1],BETRIEB[e][2]),L=Math.hypot(A[0]-B[0],A[1]-B[1]),ort=(t,q=0)=>[lerp(A[0],B[0],t)+Math.sin(t*PI)*(B[1]-A[1])*.16,HOCH+Math.sin(t*PI)*(.05+L*.36)+q,lerp(A[1],B[1],t)-Math.sin(t*PI)*(B[0]-A[0])*.16];
    for(let q=0;q<4;q++)b.mit({s:q?.6:1.1,a:q?.75:1,f:i/n,fl:1/n},()=>b.kurve(t=>{const p=ort(t),w=t*L*14+q*2.1,k=q?.011*Math.sin(Math.min(1,Math.min(t,1-t)*7)*PI/2):0;return[p[0]+Math.cos(w)*k,p[1]+Math.sin(w)*k,p[2]+Math.sin(w)*k]},Math.round(L*90)));b.mit({s:.8},()=>b.flaeche(L*.07,()=>{const t=rnd(),p=ort(t);return[p[0]+gauss()*.007,p[1]+gauss()*.007,p[2]+gauss()*.007,0,0,0,((i+t)/n+.0)%1,.5+rnd()*.8]}))})}))};

/* 8 · KreiswertS App: Kreislauf als Möbiusband, darin wandert das Granulat. Knochen: 1 Band · 2 Rest · 3 Werk · 4 Granulat */
M.kreislauf=b=>{b.d=.014;const ort=(a,w)=>{const R=.66*(1+.13*Math.cos(3*a-PI*1.5)),k=1.5*a,c=Math.cos(a),s=Math.sin(a);return[c*(R+w*Math.cos(k)),s*(R+w*Math.cos(k)),w*Math.sin(k)]};
  b.mit({b:1},()=>{for(let i=0;i<9;i++){const w=lerp(-.15,.15,i/8),r=i===0||i===8;b.mit({s:r?1.35:.6,t:r?.7:.1,a:r?1:.65,f:(i*.13)%1,fl:r?1:2},()=>b.kurve(t=>ort(t*2*PI,w),r?440:260))}
    for(let i=0;i<96;i++)b.mit({s:.55,a:.5},()=>b.kurve(t=>ort(i/96*2*PI,lerp(-.15,.15,t)),12));
    for(let i=0;i<3;i++)b.mit({s:1.5,t:1},()=>{const a=i*2*PI/3+.9;for(const o of[0,.05,.1])b.linie([ort(a+o,-.1),ort(a+o+.13,0),ort(a+o,.1)],{d:.012})});
    b.flaeche(4.5,()=>{const a=rnd()*2*PI,p=ort(a,(rnd()-.5)*.29);return[p[0]+gauss()*.004,p[1]+gauss()*.004,p[2]+gauss()*.004,0,0,0,(a/(2*PI)*3+rnd()*.12)%1,.5+rnd()*1.1,rnd()<.25?-.8:.1]})});
  b.mit({b:2,s:1.1,t:-.6},()=>{b.kasten(.16,.12,.14,{y:-.06,g:1,d:.01});b.linie([[-.08,.06,0],[.08,.06,0]],{d:.01})});
  b.mit({b:3,s:1.1,t:.6},()=>{b.linie([[-.12,-.08,0],[-.12,.05,0],[-.04,.0,0],[-.04,.05,0],[.04,.0,0],[.04,.05,0],[.12,.0,0],[.12,-.08,0]],{zu:true,d:.01});b.linie([[.07,.03,0],[.07,.13,0],[.1,.13,0],[.1,.01,0]],{d:.01});b.fuelle([[-.12,-.08],[-.12,.03],[.12,0],[.12,-.08]],.05)});
  b.mit({b:4,s:1.2,t:.9},()=>{for(let i=0;i<16;i++){const a=i*2.4,q=.022*Math.sqrt(i);b.kreis(.017,{x:Math.cos(a)*q,y:Math.sin(a)*q*.8-.01,z:(i%3-1)*.02,e:'z',d:.008})}})};

/* 9 · UX Lab Orga: Wochenkalender mit Buchungen. Knochen: 1 Blatt · 2–13 Buchungen · 14 Jetzt-Linie · 15 Heute */
export const BUCHUNG=[[0,0,2,-.2],[2,0,1,.8],[4,0,1,-.7],[1,1,3,.4],[5,1,1,.1],[0,2,1,.8],[2,2,2,-.7],[4,2,2,.2],[0,3,2,.3],[3,3,1,-.8],[1,4,2,.6],[4,4,1,.1]],ZELLE=[.29,.235];
M.kalender=b=>{b.d=.015;const[W,H]=ZELLE,X=-3.5*W,Y=.52;
  b.mit({b:1,s:.9,t:.15},()=>{b.mit({s:1.3,t:.5},()=>b.rahmen(7*W+.1,5*H+.36,{y:-.0,r:.05}));for(let i=0;i<=7;i++)b.linie([[X+i*W,Y-.06,0],[X+i*W,Y-5*H-.06,0]]);for(let i=0;i<=5;i++)b.linie([[X,Y-i*H-.06,0],[X+7*W,Y-i*H-.06,0]]);
    b.mit({s:1.1,t:.8},()=>{for(let i=0;i<7;i++)b.linie([[X+(i+.3)*W,Y+.02,0],[X+(i+.7)*W,Y+.02,0]],{d:.01})});b.mit({s:.8,t:.4},()=>{for(let i=0;i<35;i++){const x=X+(i%7+.86)*W,y=Y-Math.floor(i/7)*H-.095;b.linie([[x-.012,y,0],[x+.012,y,0]],{d:.008})}});
    b.mit({s:1.2,t:.6},()=>{for(let i=0;i<9;i++){const x=lerp(-.86,.86,i/8);b.kurve(t=>{const a=t*2*PI;return[x,.675+Math.sin(a)*.05,Math.cos(a)*.035]},22,{zu:true})}});b.platte(7*W,5*H,.5,{y:Y-.06-2.5*H,z:-.01})});
  BUCHUNG.forEach(([,,n,t],i)=>b.mit({b:2+i,s:1.05,t,o:.4+i*.04},()=>{const w=n*W-.04,h=H*.5;b.rahmen(w,h,{r:.025,d:.012});b.platte(w-.02,h-.02,w*h*8);b.mit({t:1,s:1},()=>{b.kreis(.022,{x:-w/2+.05,y:.018,e:'z',d:.007});b.kurve(k=>[-w/2+.05+Math.cos(k*PI)*.034,-.045+Math.sin(k*PI)*.036,.004],10);b.linie([[-w/2+.1,.02,.004],[w/2-.05,.02,.004]],{d:.011});b.linie([[-w/2+.1,-.02,.004],[w/2-.1,-.02,.004]],{d:.011})})}));
  b.mit({b:14,s:1.4,t:-1,o:.9},()=>{b.linie([[X,0,.03],[X+7*W,0,.03]],{d:.012});b.scheibe(.022,.06,{x:X,z:.03,e:'z'})});b.mit({b:15,s:1.5,t:.95,o:.85},()=>{b.rahmen(W,5*H,{r:.02,d:.012});b.platte(W,5*H,.3)})};

/* 10 · Stele CMS: drei Stelen, jede spielt ihre Folien. Knochen: 1–3 Stelen · 4–12 Folien (je Stele Bild, Text, Zahlen) · 13–15 Funkwellen */
const FOLIE=[b=>{b.rahmen(.5,.42,{y:.2,r:.02});b.linie([[-.25,.05,0],[-.1,.24,0],[-.01,.14,0],[.11,.3,0],[.25,.1,0]]);b.kreis(.045,{x:-.13,y:.33,e:'z'});b.fuelle([[-.25,0],[-.25,.05],[-.1,.24],[-.01,.14],[.11,.3],[.25,.1],[.25,0]],.35);b.mit({t:.9},()=>{b.linie([[-.25,-.12,0],[.1,-.12,0]]);b.linie([[-.25,-.19,0],[.2,-.19,0]]);b.linie([[-.25,-.26,0],[.02,-.26,0]])})},
  b=>{b.mit({s:1.7,t:.9},()=>{b.linie([[-.25,.4,0],[.18,.4,0]]);b.linie([[-.25,.32,0],[.02,.32,0]])});for(let i=0;i<9;i++)b.linie([[-.25,.2-i*.065,0],[.25-.16*((i*5)%4)/3,.2-i*.065,0]]);b.rahmen(.24,.09,{x:-.13,y:-.43,r:.03})},
  b=>{b.kreis(.17,{y:.27,e:'z'});b.kreis(.14,{y:.27,e:'z',von:-1.2,bis:2.6});b.linie([[0,.27,0],[0,.37,0]]);b.linie([[0,.27,0],[.07,.23,0]]);for(let i=0;i<6;i++){const x=-.22+i*.088,h=.1+((i*7)%5)*.05;b.rahmen(.055,h,{x,y:-.4+h/2,r:.006});b.platte(.055,h,h*.25,{x,y:-.4+h/2})}}];
export const STELEN=[[0,0,.12,1],[-.92,.03,-.5,.82],[.9,.03,-.62,.78]];
M.stele=b=>{b.d=.015;STELEN.forEach(([x,y,z,s],k)=>{b.mit({b:1+k,s:1.1,t:.3,o:.1+k*.2},()=>b.lokal(x,y,z,()=>{for(const q of[.03,-.03])b.rahmen(.68,1.4,{z:q,r:.03});for(const u of[-1,1])for(const v of[-1,1])b.linie([[u*.325,v*.685,-.03],[u*.325,v*.685,.03]]);b.mit({s:.8},()=>b.rahmen(.6,1.16,{y:.06,z:.032,r:.015}));b.rahmen(.5,.34,{y:-.71,z:0,e:'y',r:.05});b.mit({s:.6},()=>b.kreis(.018,{y:-.61,z:.032,e:'z',d:.008}));b.flaeche(.35,()=>[(rnd()<.5?-1:1)*(.3+rnd()*.04),(rnd()-.5)*1.4,.03,0,0,1])},{s}));
    FOLIE.forEach((f,i)=>b.mit({b:4+k*3+i,s:1,t:i===1?.35:i===2?-.5:.1,o:.35+k*.2},()=>b.lokal(0,0,0,()=>{b.mit({s:.7,a:.6},()=>b.rahmen(.58,1.12,{r:.012}));f(b)},{})))});
  for(let i=0;i<3;i++)b.mit({b:13+i,s:1.2,t:.9,o:.9},()=>b.kreis(.16+i*.11,{e:'z',von:PI*.22,bis:PI*.78}))};

/* 11 · Claude Ops: das „BRAIN“ mit den Chats, die darum kreisen. Knochen: 1 Gehirn · 2–9 Chats · 10–12 Bahnen */
M.hirn=b=>{const form=(c,a,sd)=>{const s=Math.sqrt(1-c*c),nx=Math.cos(a)*s,ny=c,nz=Math.abs(Math.sin(a)*s),f=Math.abs(wolke3(nx*3.3+sd*3+5,ny*3.6+2,nz*3.3+sd)-.5)*2,falte=ss(.02,.22,f);let r=1-.1*(1-falte);if(ny<-.25)r*=1-.42*ss(.25,.8,-ny);const x=nx*.74*r*(1+.06*ny),y=ny*.55*r+.05*Math.cos(nx*2.6),z=(nz*.52*r+.022)*sd;return[x,y,z,nx,ny,nz*sd,falte]};
  b.mit({b:1},()=>{b.flaeche(6,()=>{const p=form(rnd()*2-1,rnd()*PI,rnd()<.5?-1:1);return[p[0],p[1],p[2],p[3],p[4],p[5],-1,.5+p[6]*.75,lerp(-.85,.5,p[6])]});
    b.flaeche(.5,()=>{const c=rnd()*2-1,a=rnd()*2*PI,s=Math.sqrt(1-c*c),l=Math.abs(Math.sin(c*26))*.012;return[-.5+Math.cos(a)*s*(.2+l),-.34+c*.12,Math.sin(a)*s*(.26+l),Math.cos(a)*s,c,Math.sin(a)*s,-1,.8,.2]});b.flaeche(.2,()=>{const h=rnd(),a=rnd()*2*PI,q=lerp(.09,.06,h);return[-.27-h*.05+Math.cos(a)*q,-.34-h*.3,Math.sin(a)*q,Math.cos(a),0,Math.sin(a)]});
    // Nervenbahnen: Impulse laufen über die Windungen
    for(let i=0;i<64;i++){let c=rnd()*1.7-.8,a=.2+rnd()*2.7,sd=i%2?-1:1,k=rnd()*6;b.mit({s:.8,t:.9,a:.8,f:rnd(),fl:.7},()=>b.kurve(t=>{const w=k+wolke3(c*2,a*2,i)*7;c=clamp(c+Math.sin(w)*.02,-.96,.96);a=clamp(a+Math.cos(w)*.03,.03,PI-.03);const p=form(c,a,sd);return[p[0]*1.012,p[1]*1.012,p[2]*1.012]},44))}});
  for(let i=0;i<8;i++)b.mit({b:2+i,s:1.15,t:i===2?-1:.6,o:.7+i*.03},()=>{b.kugel(.034,.16);b.d=.007;b.kreis(.058,{e:'z',von:PI/2,bis:PI/2-2*PI*(.35+((i*5)%7)/11)});b.mit({s:.6,a:.6},()=>b.kreis(.068,{e:'z'}));b.linie([[.09,.018,0],[.2,.018,0]]);b.mit({s:.7},()=>b.linie([[.09,-.014,0],[.16,-.014,0]]));b.d=.016});
  for(let i=0;i<3;i++)b.mit({b:10+i,s:.65,t:.2,a:.75,f:0,fl:2,o:.6},()=>b.kreis(1+i*.13,{d:.017}))};

/* 12 · Trading Dashboard: Kerzenchart mit Durchschnitt, Volumen und Swing-Zonen (gezeichneter Verlauf, keine echten Kurse)
   Knochen: 1 Raster · 2–27 Kerzen · 28 Durchschnitt · 29 Zonen · 30 Fadenkreuz */
export const KERZEN=(()=>{let s=11;const r=()=>{s=(s*16807)%2147483647;return s/2147483647};let p=.0;const K=[];for(let i=0;i<26;i++){const ziel=.3*Math.sin(i*.42-.9)+i*.016-.2,o=p,c=lerp(p,ziel,.42)+(r()-.5)*.15;K.push([o,c,Math.max(o,c)+r()*.07,Math.min(o,c)-r()*.07,.3+r()*.7]);p=c}return K})(),KX=i=>lerp(-1.22,1.22,i/25);
M.kurse=b=>{b.d=.013;b.mit({b:1,s:.6,t:.1,a:.7},()=>{for(let i=0;i<=6;i++)b.linie([[-1.34,-.5+i*.18,-.06],[1.34,-.5+i*.18,-.06]],{d:.02});for(let i=0;i<=8;i++)b.linie([[lerp(-1.34,1.34,i/8),-.86,-.06],[lerp(-1.34,1.34,i/8),.6,-.06]],{d:.02});b.mit({s:1.1,t:.5,a:1},()=>b.linie([[-1.34,-.86,0],[1.34,-.86,0]]))});
  KERZEN.forEach(([o,c,h,l,v],i)=>{const x=KX(i),auf=c>=o,w=.066,y0=Math.min(o,c),y1=Math.max(o,c,y0+.012);b.mit({b:2+i,s:1.15,t:auf?.25:-1,o:i/26},()=>{b.linie([[x,l,0],[x,y0,0]],{d:.01});b.linie([[x,y1,0],[x,h,0]],{d:.01});b.lokal(x,y0,0,()=>b.kasten(w,y1-y0,.05,{g:auf?1.2:3,d:.011}));b.mit({s:.8,a:.8},()=>{b.linie([[x-w/2,-.86,0],[x-w/2,-.86+v*.2,0],[x+w/2,-.86+v*.2,0],[x+w/2,-.86,0]]);b.platte(w,v*.2,v*.014,{x,y:-.86+v*.1})})})});
  const mw=i=>{let s=0,n=0;for(let k=Math.max(0,Math.floor(i)-5);k<=i;k++){s+=KERZEN[k][1];n++}return s/n},g=glatt(KERZEN.map((_,i)=>[KX(i),mw(i)]));
  b.mit({b:28,s:1.35,t:.95,f:0,fl:1.5,o:.9},()=>b.kurve(t=>[...g(t),.05],300));b.mit({b:28,s:.7,t:.6},()=>b.flaeche(.35,()=>{const t=rnd(),p=g(t);return[p[0],p[1]-Math.pow(rnd(),2)*.22,.045,0,0,0,-1,.6]}));
  b.mit({b:29,s:.8,t:.7,o:.95},()=>{for(const[y,h]of[[-.44,.1],[.36,.1]]){b.mit({t:y<0?.3:-.9},()=>{for(const k of[-1,1])for(let i=0;i<34;i++){const x=lerp(-1.3,1.3,i/34);b.linie([[x,y+k*h/2,.02],[x+.04,y+k*h/2,.02]],{d:.01})}b.platte(2.6,h,.35,{y,z:.02})})}});
  b.mit({b:30,s:.9,t:1,o:.95},()=>{b.linie([[0,-.86,.06],[0,.62,.06]],{d:.02});b.kreis(.03,{z:.06,e:'z',d:.007})})};

/* 13 · Radial HUD: acht Bereiche an ihrem festen Platz, je mit Untermenü. Knochen: 1 Mitte · 2–9 Bereiche · 10–17 Untermenüs · 18 Mauszeiger */
const ZEICHEN=[b=>{b.rahmen(.15,.1,{r:.015});b.kreis(.028,{e:'z'});b.linie([[-.03,.05,0],[-.018,.068,0],[.018,.068,0],[.03,.05,0]])},b=>{b.linie([[-.05,-.065,0],[.05,-.065,0],[.05,.035,0],[.02,.065,0],[-.05,.065,0]],{zu:true});b.linie([[0,-.03,0],[0,.03,0]]);b.linie([[-.03,0,0],[.03,0,0]])},b=>{b.kreis(.062,{e:'z'});b.linie([[0,.036,0],[0,0,0],[.03,-.016,0]])},b=>b.linie([[-.075,-.05,0],[.075,-.05,0],[.075,.038,0],[.0,.038,0],[-.018,.058,0],[-.075,.058,0]],{zu:true}),
  b=>{for(const x of[-1,1])for(const y of[-1,1])b.rahmen(.048,.048,{x:x*.034,y:y*.034,r:.008})},b=>{b.linie([[-.055,-.055,0],[.018,.018,0]]);b.kreis(.034,{x:.036,y:.036,e:'z',von:-.2,bis:4.9});b.linie([[-.066,-.044,0],[-.044,-.066,0]])},b=>{b.rahmen(.1,.13,{y:-.008,r:.012});b.rahmen(.05,.024,{y:.06,r:.006});for(let i=0;i<3;i++)b.linie([[-.028,.02-i*.028,0],[.028,.02-i*.028,0]])},b=>{b.linie([[-.035,-.055,0],[.055,0,0],[-.035,.055,0]],{zu:true})}];
M.radial=b=>{b.d=.011;const ring=(r0,r1,a0,a1)=>{const P=[],k=Math.max(4,Math.round((a1-a0)/.05));for(let i=0;i<=k;i++){const a=lerp(a0,a1,i/k);P.push([Math.cos(a)*r1,Math.sin(a)*r1,0])}for(let i=k;i>=0;i--){const a=lerp(a0,a1,i/k);P.push([Math.cos(a)*r0,Math.sin(a)*r0,0])}return P};
  b.mit({b:1,s:1.2,t:.5,o:0},()=>{b.kreis(.27,{e:'z'});b.mit({s:.7},()=>b.kreis(.3,{e:'z'}));b.scheibe(.27,.35,{z:-.01,e:'z'});b.mit({s:.7,f:0,fl:1,t:.9},()=>b.kreis(1.12,{e:'z',d:.014}));b.mit({s:.6,a:.6},()=>{for(let i=0;i<96;i++){const a=i/96*2*PI,l=i%12?.018:.045;b.linie([[Math.cos(a)*1.14,Math.sin(a)*1.14,0],[Math.cos(a)*(1.14+l),Math.sin(a)*(1.14+l),0]],{d:.012})}})});
  for(let i=0;i<8;i++){const a=PI/2-i*PI/4,t=[.2,-.7,.7,-.2,.4,-.9,.1,.8][i];b.mit({b:2+i,s:1.1,t,o:.2+i*.05},()=>{for(const z of[0,-.05])b.mit({s:z?.6:1.1},()=>b.linie(ring(.35,.72,a-.355,a+.355).map(p=>[p[0],p[1],z]),{zu:true}));b.flaeche(.75,()=>{const w=a+(rnd()-.5)*.7,q=Math.sqrt(lerp(.35*.35,.72*.72,rnd()));return[Math.cos(w)*q,Math.sin(w)*q,-.01,0,0,1]});b.mit({t:1,s:1.35},()=>b.lokal(Math.cos(a)*.545,Math.sin(a)*.545,.03,()=>{b.d=.008;ZEICHEN[i](b);b.d=.011},{s:1.25}))});
    b.mit({b:10+i,s:.95,t,o:.6+i*.04},()=>{for(let k=0;k<4;k++){const m=a+(k-1.5)*.2;b.linie(ring(.78,1.04,m-.09,m+.09),{zu:true});b.mit({s:.9,t:.9},()=>b.kreis(.034,{x:Math.cos(m)*.91,y:Math.sin(m)*.91,z:.01,e:'z',d:.009}))}b.flaeche(.22,()=>{const m=a+(Math.floor(rnd()*4)-1.5)*.2+(rnd()-.5)*.17,q=lerp(.78,1.04,rnd());return[Math.cos(m)*q,Math.sin(m)*q,-.01,0,0,1]})})}
  const Z=[[0,0],[0,-.17],[.04,-.135],[.068,-.195],[.094,-.183],[.067,-.125],[.118,-.12]];b.mit({b:18,s:1.4,t:1,o:.95},()=>{b.linie(Z.map(p=>[p[0]-.045,p[1]+.09,.05]),{zu:true,d:.008});b.fuelle(Z.map(p=>[p[0]-.045,p[1]+.09]),.12,.05)})};

/* 14 · AI Dev Workflow: ein Satz geht durch fünf Tore und kommt als geprüfter Code heraus
   Knochen: 1–5 Tore (Beauftragen, Planen, Bauen, Prüfen, Abliefern) · 6–37 Codezeilen · 38 Paket · 39 Bahn */
export const TOR=i=>-1.12+i*.56;
const TORZEICHEN=[b=>{b.linie([[-.05,.05,0],[0,0,0],[-.05,-.05,0]]);b.linie([[.02,-.05,0],[.08,-.05,0]])},b=>{for(let i=0;i<3;i++){b.rahmen(.024,.024,{x:-.05,y:.045-i*.045,r:.004});b.linie([[-.02,.045-i*.045,0],[.07,.045-i*.045,0]])}},b=>{for(const s of[-1,1])b.linie([[s*.035,.06,0],[s*.055,.055,0],[s*.055,.015,0],[s*.075,0,0],[s*.055,-.015,0],[s*.055,-.055,0],[s*.035,-.06,0]])},b=>b.linie([[-.06,.0,0],[-.02,-.045,0],[.07,.05,0]]),b=>{b.linie([[0,-.055,0],[0,.06,0]]);b.linie([[-.04,.02,0],[0,.06,0],[.04,.02,0]])}];
M.ablauf=b=>{b.d=.012;for(let i=0;i<5;i++)b.mit({b:1+i,s:1.2,t:i===3?1:.35,o:i*.15},()=>{for(const[r,s,x]of[[.36,1.3,0],[.33,.7,0],[.36,.7,.04]])b.mit({s},()=>b.kreis(r,{x,e:'x'}));b.mit({f:0,fl:1,s:.7,t:.9},()=>b.kreis(.39,{x:.02,e:'x',d:.014}));for(let k=0;k<24;k++){const a=k/24*2*PI;b.mit({s:.6},()=>b.linie([[0,Math.sin(a)*.36,Math.cos(a)*.36],[.04,Math.sin(a)*.36,Math.cos(a)*.36]]))}b.flaeche(.5,()=>{const a=rnd()*2*PI,q=lerp(.33,.36,rnd());return[rnd()*.04,Math.sin(a)*q,Math.cos(a)*q,0,Math.sin(a),Math.cos(a)]});b.mit({t:1,s:1.3},()=>b.lokal(.02,.5,0,()=>{b.d=.008;TORZEICHEN[i](b);b.d=.012},{s:1.1}))});
  for(let i=0;i<32;i++){let x=-.17+(i%4===1?.03:i%4===2?.06:0);const e=.17-((i*7)%5)*.035;b.mit({b:6+i,s:1.15,o:.3+rnd()*.5},()=>{let k=0;while(x<e){const l=Math.min(e-x,.025+rnd()*.07);b.mit({t:[.1,.9,-.8,.4][(i+k++)%4]},()=>{b.linie([[x,0,0],[x+l,0,0]],{d:.008});b.platte(l,.012,l*.35,{x:x+l/2})});x+=l+.014}})}
  b.mit({b:38,s:1.3,t:1,o:.95},()=>{b.d=.01;b.kasten(.2,.2,.2,{y:-.1,g:3});b.linie([[-.05,.0,.102],[-.015,-.04,.102],[.055,.045,.102]]);b.d=.012});
  b.mit({b:39,s:.6,t:.3,a:.8,f:0,fl:3,o:.1},()=>{for(let i=0;i<8;i++){const a=i/8*2*PI;b.linie([[-1.5,Math.sin(a)*.3,Math.cos(a)*.3],[1.5,Math.sin(a)*.3,Math.cos(a)*.3]],{d:.02})}})};

/* ---------- Datensätze ---------- */
/* je Satz eine Textur; Motive mit vier Größenordnungen teilen sich zwei Texturen, je Textur zwei Ebenen nebeneinander */
const SATZ={zwilling:['zwilling'],zelle:['zelle'],blick:['blick'],welle:['welle'],haken:['haken'],kosmos1:['erde','sonnensystem'],kosmos2:['milchstrasse','netz'],kohle1:['gewebe','kohle'],kohle2:['atome','poren'],buero:['buero'],accredo:['accredo'],karte:['karte'],kreislauf:['kreislauf'],kalender:['kalender'],stele:['stele'],hirn:['hirn'],kurse:['kurse'],radial:['radial'],ablauf:['ablauf']};
export const NAMEN=Object.keys(SATZ),modellteile=t=>{teile=t;haut=null};
export function baue(name,N){const l=SATZ[name],q=Math.ceil(N/3);return packen(l.map((m,i)=>{saat(m.charCodeAt(0)*31+m.length);const b=new Bau(l.length<2?N:i?q:N-q);M[m](b);const linien=b.i;b.fertig();b.linien=linien;return[b,l.length<2?'':i?'Q':'P']}),N)}
if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope)onmessage=({data:d})=>{if(d.teile)modellteile(d.teile);if(d.name){const s=baue(d.name,d.N);postMessage({name:d.name,...s},[s.pos.buffer,s.inf.buffer,...s.seg.map(x=>x.buffer)])}};
