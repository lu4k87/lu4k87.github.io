/* Kino: lebende Displays und der Flug in ein Projekt hinein.
   Filme: kurze, stumme Schleifen auf der vorgezeigten Tafel, auf der berührten Tafel im Schrank und in der Kachel. Geladen wird erst,
   wenn man sie gleich braucht; bei Datensparen, reduzierter Bewegung oder gesperrtem Abspielen bleibt das Standbild.
   Flug: das Bild löst sich von Kachel oder Tafel und wächst auf den ganzen Bildschirm, zurück geht es denselben Weg. */
import * as THREE from './three/three.module.min.js';
import SPUR from './film/farben.js?v=3c5fb61e';

const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t;
const BILD=4/30;   // Abstand der Farbwerte in SPUR (Sekunden)
const LEER=new THREE.DataTexture(new Uint8Array([0,0,0,255]),1,1);LEER.needsUpdate=true;

/* Uniforms einer Tafel: uFilm Bild, uFm Fortschritt des Aufdeckens (läuft schräg über das Display), uFa Deckkraft */
export const filmU=()=>({uFilm:{value:LEER},uFm:{value:0},uFa:{value:0}});
export const FILMKOPF='uniform sampler2D uFilm;uniform float uFm,uFa;';
/* nach map_fragment: Film (sRGB) in linear wandeln, hinter einer feinen Lichtkante aufdecken */
export const FILMBILD=`if(uFa>0.){vec3 fv=texture2D(uFilm,vMapUv).rgb;fv=mix(fv/12.92,pow((fv+.055)/1.055,vec3(2.4)),step(.04045,fv))*diffuse;
  float fe=uFm*1.8-vMapUv.x-vMapUv.y*.35,fk=clamp(fe/.28,0.,1.);fk*=fk*(3.-2.*fk);diffuseColor.rgb=mix(diffuseColor.rgb,fv,fk*uFa);
  diffuseColor.rgb+=exp(-pow((fe-.1)/.05,2.))*.16*uFa*(1.-smoothstep(.9,1.,uFm));}`;

class Film{
  constructor(id,url,u){
    this.id=id;this.url=url;this.u=u;this.v=null;this.tex=null;
    const s=SPUR[id];
    if(s?.c){const b=atob(s.c);this.spur=Uint8Array.from(b,z=>z.charCodeAt(0));this.n=this.spur.length/3}
  }
  hol(){
    if(this.v)return;
    const v=this.v=document.createElement('video');
    v.muted=v.loop=v.playsInline=true;v.setAttribute('muted','');v.setAttribute('playsinline','');v.preload='auto';v.disablePictureInPicture=true;v.tabIndex=-1;v.setAttribute('aria-hidden','true');
    v.addEventListener('loadeddata',()=>{const t=this.tex=new THREE.VideoTexture(v);t.colorSpace=THREE.NoColorSpace;this.u.uFilm.value=t},{once:true});
    v.src=this.url;
  }
  get bereit(){return!!this.tex&&!this.nein&&this.v.readyState>=2}
  /* an: soll laufen · wach: Bildschleife läuft */
  tick(dt,an,wach=true){
    const{uFm,uFa}=this.u;
    if(an)this.hol();
    if(this.v){if(an&&wach){if(this.v.paused&&!this.nein)this.v.play().catch(e=>{if(e.name==='NotAllowedError')this.nein=true})}else if(!this.v.paused&&(!wach||uFa.value<=0))this.v.pause()}
    if(an&&this.bereit){uFa.value=Math.min(1,uFa.value+dt/.25);uFm.value=Math.min(1,uFm.value+dt/1.15)}
    else{uFa.value=Math.max(0,uFa.value-dt/.55);if(uFa.value<=0)uFm.value=0}
    return uFa.value>0;
  }
  /* mittlere Farbe des gezeigten Moments (sRGB 0–1) */
  farbe(o){
    if(!this.spur||!this.v)return null;
    const x=this.v.currentTime/BILD,i=Math.floor(x)%this.n,k=(i+1)%this.n,f=x%1;
    for(let c=0;c<3;c++)o[c]=lerp(this.spur[i*3+c],this.spur[k*3+c],f)/255;
    return o;
  }
}

/* ids = Projektliste, us[i] = Uniforms der Tafel i, kacheln[i] = <a class="tile"> */
export function filme({ids,us,kacheln,basis,aus}){
  const sparen=()=>aus()||navigator.connection?.saveData||/2g/.test(navigator.connection?.effectiveType||'');
  const alle=ids.map((id,i)=>SPUR[id]?new Film(id,basis(`film/${id}.mp4?v=3c5fb61e`),us[i]):null);
  let zeigt=-1,seit=0,schirm=-1;
  /* Film auch in der Kachel zeigen, solange sie berührt wird */
  function kachel(i){
    if(schirm===i)return;
    if(schirm>=0){const v=alle[schirm].v;v.classList.remove('an');const alt=schirm;setTimeout(()=>{if(schirm!==alt)v.remove()},320)}
    schirm=i;
    if(i>=0){const v=alle[i].v;v.className='fv';kacheln[i].querySelector('.ph img').after(v);requestAnimationFrame(()=>v.classList.add('an'))}
  }
  return{
    alle,hol(i){if(!sparen())alle[i]?.hol()},
    /* halt = vorgezeigte Tafel, zeig = berührte Tafel oder Kachel. Liefert den laufenden Film der vorgezeigten Tafel */
    tick(dt,{halt=-1,zeig=-1,kachelnFrei=true}){
      if(zeig!==zeigt){zeigt=zeig;seit=0}else seit+=dt;
      const nein=sparen(),z=!nein&&zeig>=0&&seit>.22?zeig:-1;let an=false;
      alle.forEach((f,i)=>{if(f&&(f.v||i===halt||i===z))an=f.tick(dt,!nein&&(i===halt||i===z))||an});
      kachel(z>=0&&kachelnFrei&&alle[z]?.bereit&&alle[z].u.uFa.value>0&&!alle[z].v.paused?z:-1);
      return an;
    },
    ruhe(){for(const f of alle)if(f?.v&&!f.v.paused)f.v.pause()}
  };
}

/* ---------- Flug: ein Bild zwischen vier Ecken und dem ganzen Bildschirm ---------- */
/* Abbildung des Rechtecks w × h auf vier Punkte (oben links, oben rechts, unten rechts, unten links) als matrix3d */
export function matrix(w,h,[a,b,c,d]){
  const dx1=b[0]-c[0],dy1=b[1]-c[1],dx2=d[0]-c[0],dy2=d[1]-c[1],sx=a[0]-b[0]+c[0]-d[0],sy=a[1]-b[1]+c[1]-d[1],q=dx1*dy2-dx2*dy1||1e-6;
  const g=(sx*dy2-dx2*sy)/q,k=(dx1*sy-sx*dy1)/q;
  const m=[(b[0]-a[0]+g*b[0])/w,(b[1]-a[1]+g*b[1])/w,0,g/w,(d[0]-a[0]+k*d[0])/h,(d[1]-a[1]+k*d[1])/h,0,k/h,0,0,1,0,a[0],a[1],0,1];
  return`matrix3d(${m.map(v=>+v.toFixed(7)).join()})`;
}
const kurve=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
/* ecken() liefert den Startplatz (bei der Rückkehr neu gemessen), radius die Rundung dort */
export function flug({bild,ecken,radius=10,dauer=.62}){
  const huelle=document.createElement('div'),img=new Image();huelle.className='flug';img.alt='';img.src=bild;huelle.append(img);document.body.append(huelle);
  let x=0,ziel=1,lauf=false,zu=0,fertig=null;
  const mal=()=>{
    // Ziel ist das ganze Bild (16:10) so groß, dass es den Bildschirm füllt, oben bündig wie die Seite selbst
    const w=Math.max(innerWidth,innerHeight*1.6),h=w/1.6,X=(innerWidth-w)/2,e=kurve(x),von=ecken(),nach=[[X,0],[X+w,0],[X+w,h],[X,h]],q=von.map((p,i)=>[lerp(p[0],nach[i][0],e),lerp(p[1],nach[i][1],e)]);
    const s=Math.max(.05,Math.hypot(q[1][0]-q[0][0],q[1][1]-q[0][1])/w);
    huelle.style.width=w+'px';huelle.style.height=h+'px';huelle.style.transform=matrix(w,h,q);huelle.style.borderRadius=`${(radius*(1-e)/s).toFixed(1)}px`;huelle.style.opacity=clamp(x*9).toFixed(2)};
  const schritt=t=>{const d=Math.min(.04,(t-zu)/1000);zu=t;x=clamp(x+(ziel?d:-d)/dauer);mal();if(x===ziel){lauf=false;const f=fertig;fertig=null;if(!ziel)huelle.remove();f?.();return}requestAnimationFrame(schritt)};
  const los=(z,f)=>{ziel=z;fertig=f;if(!lauf){lauf=true;zu=performance.now();requestAnimationFrame(schritt)}};
  return{hin:f=>los(1,f),zurueck:f=>los(0,f),get x(){return x}};
}
