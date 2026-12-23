/* Tafel wenden: Gelenk 6 dreht die vorgezeigte Tafel um ihre Hochachse, auf der Rückseite steht der QR-Code des Projekts.
   d = Drehung gegenüber der Bildseite (rad), z = Ruhelage (−π, 0 oder π). Weiter reicht das Gelenk nicht, dort federt es wie an einem Anschlag. */
import * as THREE from './three/three.module.min.js';
const PI=Math.PI,clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),ss=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
const B=1536,H=960,SPALTE=976,BREIT=480,TINTE='#0f1519';   // Bild der Rückseite: links der Code mit Ruhezone, rechts die Textspalte
const spring=(x,v,to,w,dt)=>{const e=Math.exp(-w*dt),q=x-to,c=v+w*q;return[to+(q+c*dt)*e,(v-w*c*dt)*e]};

/* paare = Tafeln echt und gespiegelt · daten(i) = {titel, adresse, hinweis, svg} in der gewählten Sprache */
export function wende({paare,daten}){
  const c=document.createElement('canvas'),x=c.getContext('2d'),tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=8;tex.version=0; // erst nach dem Malen hochladen, sonst legt die Grafikkarte die falsche Größe an
  const mat=[0,1].map(k=>Object.assign(new THREE.MeshBasicMaterial({map:tex,toneMapped:false}),k?{stencilWrite:true,stencilRef:1,stencilFunc:THREE.EqualStencilFunc}:{}));
  let d=0,v=0,z=0,zieh=null,an=-1,seite='back',gemalt='',breite=480,wink=0;

  /* Zeilen, die in die Spalte passen; Trennstellen: Leerzeichen, in Adressen auch nach _ */
  const zeilen=(text,px,dicke)=>{x.font=`${dicke} ${px}px ${getComputedStyle(document.body).fontFamily}`;const o=[''];for(const w of text.split(/(?<=[ _])/)){const t=o.at(-1)+w;if(o.at(-1)&&x.measureText(t.trimEnd()).width>BREIT)o.push(w);else o[o.length-1]=t}return o.map(t=>t.trimEnd())};
  const passt=(l,px,dicke)=>l.every(t=>{x.font=`${dicke} ${px}px ${getComputedStyle(document.body).fontFamily}`;return x.measureText(t).width<=BREIT});
  function male(i){
    const{titel,adresse,hinweis,svg}=daten(i),n=+svg.getAttribute('viewBox').split(' ')[2],m=Math.floor(760/n),q=n*m,allein=breite<330,y0=Math.round((H-q)/2),x0=allein?Math.round((B-q)/2):y0;
    if(c.width!==B){c.width=B;c.height=H}x.setTransform(1,0,0,1,0,0);x.fillStyle='#fff';x.fillRect(0,0,B,H);x.strokeStyle=TINTE;
    x.setTransform(m,0,0,m,x0,y0);x.lineWidth=1;x.stroke(new Path2D(svg.querySelector('path').getAttribute('d')));x.setTransform(1,0,0,1,0,0);
    if(!allein){ // Schrift so groß, dass sie auf dem Schirm mindestens 13 px hat
      x.fillStyle=TINTE;x.textBaseline='alphabetic';let g=112,l;do{g-=4;l=zeilen(titel,g,650)}while(g>60&&(!passt(l,g,650)||l.length>2));l.forEach((t,k)=>x.fillText(t,SPALTE,y0+g*.74+k*g*1.04));
      const p=Math.round(clamp(13.6*B/breite,40,58)),a=adresse.split(/(?<=\/)/).flatMap(t=>zeilen(t,p,650)),h=zeilen(hinweis,p,450);let y=y0+q-p*.04;
      for(const t of a.reverse()){x.font=`650 ${p}px ${getComputedStyle(document.body).fontFamily}`;x.fillText(t,SPALTE,y);y-=p*1.22}y-=p*.42;for(const t of h.reverse()){x.font=`450 ${p}px ${getComputedStyle(document.body).fontFamily}`;x.fillText(t,SPALTE,y);y-=p*1.22}}
    tex.needsUpdate=true}
  const flaechen=(i,ein)=>paare.forEach((p,k)=>{const o=p[i].userData[seite];if(ein){o.userData.bild??=o.material;o.material=mat[k]}else if(o.userData.bild){o.material=o.userData.bild;o.userData.bild=null}});

  return{mat,get d(){return d},get z(){return z},get zieht(){return!!zieh},
    get hinten(){return ss(.05,.6,-Math.cos(d))},   // 1 = die Rückseite ist zu sehen
    /* Rückseite vorbereiten: s = Fläche, die gerade vom Betrachter weg zeigt, px = Breite der Tafel auf dem Schirm */
    bereit(i,s,px,sprache){if(Math.abs(d)<.02){flaechen(Math.max(i,0),false);seite=s}const k=i+sprache+s;if(k!==gemalt||Math.abs(px-breite)>40){breite=px;gemalt=k;male(i)}},
    um(){z=z?0:-PI;zieh=null;wink=0},zu(){z=0;zieh=null;wink=0},
    winken(){if(!z&&!zieh)wink=1e-6},   // kurzer Hinweis: die Tafel dreht sich etwas an und zurück
    greif(){zieh={d0:d,zu:d};wink=0},
    fuehre(f){if(!zieh)return;const w=zieh.d0+f*PI,u=Math.abs(w)-PI;zieh.zu=u>0?Math.sign(w)*(PI+Math.min(.34,u*.22)):w},
    lass(){if(!zieh)return;zieh=null;z=clamp(Math.round((d+v*.18)/PI),-1,1)*PI},
    /* i = gehaltene Tafel, frei = sie steht vor dem Betrachter. Liefert, ob sich noch etwas bewegt */
    tick(dt,i,frei,sprache){
      if(i<0){d=v=z=0;zieh=null;wink=0}else if(!frei&&(z||zieh))this.zu();
      if(wink){wink+=dt;if(wink>1.5||!frei)wink=0}
      if(zieh)[d,v]=spring(d,v,zieh.zu,22,dt);else[d,v]=spring(d,v,d+clamp(z+(wink?.3*Math.sin(Math.min(1,wink/1.5)*PI)**2:0)-d,-.9,.9),6.2,dt);
      const ruht=!zieh&&!wink&&Math.abs(d-z)<6e-4&&Math.abs(v)<2e-3;if(ruht){d=z;v=0}
      const soll=Math.abs(d)>.5&&i>=0?i:-1;if(soll!==an){if(an>=0)flaechen(an,false);if(soll>=0)flaechen(soll,true);an=soll}
      if(an>=0&&gemalt!==an+sprache+seite)this.bereit(an,seite,breite,sprache);
      return!ruht}};
}
