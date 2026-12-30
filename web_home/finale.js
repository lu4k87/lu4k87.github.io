/* Finale am Seitenende: ein Workflow für alle Projekte. Das Licht durchläuft die fünf Tore des Ablaufs (regie.js), vom letzten Tor
   gehen feine Fäden zu jeder Tafel im Schrank; kommt ein Funke an, leuchtet die Tafel kurz auf. */
import * as THREE from './three/three.module.min.js';
import {tint,HINTER} from './geist.js?v=bbe09642';
import {RUNDE,ANLAUF,torZeit} from './regie.js?v=bbe09642';

const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),ss=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
const STUFEN=56,FLUG=1.25,VERSATZ=.085,START=torZeit(4)*RUNDE+.12;   // Flugzeit eines Funkens, Abstand zum nächsten (Sekunden)

export function faeden(n){
  const seite=[],lauf=[],nr=[],idx=[];
  for(let i=0;i<n;i++)for(let k=0;k<=STUFEN;k++){
    const v=(i*(STUFEN+1)+k)*2;
    for(const s of[-1,1]){seite.push(s);lauf.push(k/STUFEN);nr.push(i)}
    if(k<STUFEN)idx.push(v,v+1,v+2,v+1,v+3,v+2);
  }
  const g=new THREE.BufferGeometry(),at=(a,d)=>g.setAttribute(a,new THREE.Float32BufferAttribute(d,1));
  g.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(seite.length*3),3));at('seite',seite);at('lauf',lauf);at('nr',nr);g.setIndex(idx);
  const u={...tint,uA:{value:0},uPx:{value:.001},uVon:{value:new THREE.Vector3()},uZu:{value:[...Array(n)].map(()=>new THREE.Vector3())},uZeit:{value:-9}};
  const m=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:u,...HINTER,transparent:true,depthWrite:false,premultipliedAlpha:true,side:THREE.DoubleSide,
    vertexShader:`attribute float seite,lauf,nr;uniform vec3 uVon,uZu[${n}];uniform float uPx,uZeit;varying float vS,vT,vF;
     vec3 bahn(float t,vec3 b){vec3 m=mix(uVon,b,.52);m.y=max(uVon.y,b.y)+.16+.07*sin(nr*1.7);m.z+=.16*sin(nr*2.3);return mix(mix(uVon,m,t),mix(m,b,t),t);}
     void main(){vec3 b=uZu[int(nr+.5)];vec4 a=modelViewMatrix*vec4(bahn(lauf,b),1.),c=modelViewMatrix*vec4(bahn(min(1.,lauf+.01),b),1.),e=modelViewMatrix*vec4(bahn(max(0.,lauf-.01),b),1.);
      vec2 r=c.xy/c.z-e.xy/e.z,n=normalize(vec2(-r.y,r.x)+1e-6);vS=seite;vT=lauf;float z=(uZeit-nr*${VERSATZ.toFixed(3)})/${FLUG.toFixed(2)};vF=z<0.||z>1.6?-9.:z<1.?z*z*(3.-2.*z):z;
      float k=exp(-pow((lauf-vF)*16.,2.));a.xy+=n*seite*uPx*-a.z*(1.1+1.3*k);gl_Position=projectionMatrix*a;}`,
    fragmentShader:`varying float vS,vT,vF;uniform vec3 uC,uE;uniform float uA,uAdd;
     void main(){float r=1.-smoothstep(.1,1.,abs(vS)),d=vF-vT,f=d>0.?exp(-d*7.):exp(-d*d*900.),spur=step(0.,vF)*smoothstep(1.55,1.,vF);
      float a=uA*r*smoothstep(0.,.06,vT)*(.13*step(vT,max(vF,0.))*spur+.85*f*spur);if(a<.004)discard;gl_FragColor=vec4(mix(uC,uE,clamp(f*1.2,0.,1.))*a,a*(1.-uAdd));}`}));
  m.frustumCulled=false;m.renderOrder=6;m.visible=false;
  /* Aufleuchten der Tafel i, t Sekunden nach dem Start der Fäden: schnell an, weich aus */
  const an=(i,t)=>{const d=t-i*VERSATZ-FLUG*.97;return d<0?0:ss(0,.12,d)*Math.exp(-d*1.9)};
  return{netz:m,u,blitz:new Float32Array(n),
    /* zeit = Sekunden seit Aufbau des Motivs, von = letztes Tor, zu(i,ziel) = Oberkante der Tafel i */
    tick(dt,an_,zeit,von,zu,px){
      const da=an_&&von?1:0;u.uA.value+=(da-u.uA.value)*(1-Math.exp(-dt*(da?3:6)));m.visible=u.uA.value>.01;
      const z=zeit-ANLAUF-START,t=z<0?-1:z%RUNDE;u.uZeit.value=t;u.uPx.value=px;
      if(von){u.uVon.value.copy(von);for(let i=0;i<n;i++)zu(i,u.uZu.value[i])}
      for(let i=0;i<n;i++)this.blitz[i]=da&&t>=0?an(i,t):this.blitz[i]*Math.exp(-dt*5);
      return m.visible},
    /* Stand der Runde für die Schrittleiste: 0 = Anfang, 1 = Ende, dazu der Schritt, in dem das Licht gerade steht */
    stand(zeit){const p=zeit<ANLAUF?0:((zeit-ANLAUF)%RUNDE)/RUNDE,x=clamp(.1+(p-torZeit(0))/(torZeit(1)-torZeit(0))*.2);return{x,schritt:p>.95?-1:Math.min(4,Math.floor(x*5))}}
  };
}
