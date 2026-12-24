/* Namen an den Tafeln: ein schmaler Streifen an der Außenkante, wie der Rücken eines Buches. Er dreht sich um die Hochachse zum Betrachter
   und steht immer neben der Tafel, nie davor. Alle Namen liegen untereinander in einer Textur, gezeichnet wird in einem Zug.
   Solange der Roboter eine Tafel hält, ist ihr Streifen aus: dann steht der Name groß daneben */
import * as THREE from './three/three.module.min.js';
const B=.0155,L=.181,PX=7,SCHRIFT=11.2,RAND=8,HOCH=.1875/2;            // Breite und Länge in m · Bildpunkte je mm · Schrift und Einzug in mm
const ss=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)},lerp=(a,b,t)=>a+(b-a)*t;
export function schilder(namen,winkel,radius){
  const n=namen.length,w=Math.round(L*1000*PX),h=Math.round(B*1000*PX),c=document.createElement('canvas');c.width=w;c.height=h*n;
  const karte=new THREE.CanvasTexture(c);karte.anisotropy=8;karte.flipY=false;karte.generateMipmaps=true;karte.minFilter=THREE.LinearMipmapLinearFilter;
  const F='"Hanken",system-ui,sans-serif',male=()=>{const x=c.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,w,h*n);x.fillStyle='#fff';x.textBaseline='middle';
    namen.forEach((t,i)=>{x.font=`650 ${SCHRIFT*PX}px ${F}`;const platz=w-2*RAND*PX,b=x.measureText(t).width;if(b>platz)x.font=`650 ${SCHRIFT*PX*platz/b}px ${F}`;x.fillText(t,RAND*PX,h*(i+.5)+.4*PX)});karte.needsUpdate=true};
  const u={uK:{value:karte},uNacht:{value:0},uN:{value:n}},form=new THREE.PlaneGeometry(B,L),aZ=new THREE.InstancedBufferAttribute(new Float32Array(n*3),3);   // Zeile · berührt · Deckkraft
  form.setAttribute('aZ',aZ);
  const stoff=o=>new THREE.ShaderMaterial({uniforms:u,transparent:true,side:THREE.DoubleSide,toneMapped:false,...o,
    vertexShader:'attribute vec3 aZ;varying vec3 z;varying vec2 v;void main(){v=uv;z=aZ;gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader:`uniform sampler2D uK;uniform float uNacht,uN;varying vec3 z;varying vec2 v;
    void main(){if(z.z<.01)discard;vec2 m=vec2(${(B*1000).toFixed(1)},${(L*1000).toFixed(1)}),p=(v-.5)*m,q=abs(p)-m*.5+1.6;float d=length(max(q,0.))+min(max(q.x,q.y),0.)-1.6,a=1.-smoothstep(-fwidth(d),0.,d);
      float s=texture2D(uK,vec2(1.-v.y,(z.x+1.-v.x)/uN)).r;
      vec3 grund=mix(mix(vec3(.294,.325,.349),vec3(.196,.231,.259),uNacht),mix(vec3(.953,.961,.965),vec3(.89,.91,.922),uNacht),z.y),schrift=mix(mix(vec3(1.),vec3(.94,.957,.965),uNacht),vec3(.059,.082,.098),z.y);
      grund*=1.+(.1*exp(-v.x*v.x*90.)-.14*exp(-(1.-v.x)*(1.-v.x)*60.))*(1.-z.y*.6);a*=z.z;if(a<.02)discard;gl_FragColor=vec4(mix(grund,schrift,s),a);}`});
  const satz=(o,ordnung)=>{const m=new THREE.InstancedMesh(form,stoff(o),n);m.frustumCulled=false;m.renderOrder=ordnung;m.matrixAutoUpdate=false;return m};
  const vorn=satz({},2),spiegel=satz({stencilWrite:true,stencilRef:1,stencilFunc:THREE.EqualStencilFunc},-4);
  const M=new THREE.Matrix4,seite=new Float32Array(n).fill(9),lage=new Float32Array(n),an=new Float32Array(n).fill(1),hell=new Float32Array(n);namen.forEach((_,i)=>aZ.setXYZ(i,i,0,1));
  return{vorn,spiegel,seite,lage,an,hell,bereit:document.fonts.load(`650 20px "Hanken"`).catch(()=>{}).then(male),
    /* held = Tafel in der Hand · akt = berührte Tafel · hoch(i) = Mitte der Tafel über dem Tisch */
    update({cam,dt,held,akt,night,calm,hoch}){const C=cam.position,k=calm?1:1-Math.exp(-dt*9),f=calm?1:1-Math.exp(-dt*7);u.uNacht.value=night;
      for(let i=0;i<n;i++){const a=winkel(i),ax=Math.cos(a),az=-Math.sin(a),x=ax*radius,z=az*radius,y=hoch(i),dx=C.x-x,dz=C.z-z,e=Math.hypot(dx,dz)||1,vx=dx/e,vz=dz/e,rx=vz,rz=-vx; // v = zum Betrachter, r = im Bild nach rechts
        // Seite im Bild, zu der die Kante von der Tafel weg zeigt. Genau von vorn gesehen kippt sie erst mit etwas Abstand, sonst flackerte sie
        const q=ax*rx+az*rz;if(seite[i]===9){seite[i]=q<0?-1:1;lage[i]=seite[i]}else if(q*seite[i]<-.09)seite[i]=-seite[i];lage[i]=lerp(lage[i],seite[i],k);
        // die Hälfte der Breite neben die Kante, dazu die halbe Dicke der Tafel, soweit man auf ihre Kante sieht
        const o=lage[i]*(B/2+.0006+.0038*(1-ss(.02,.5,Math.abs(q))));M.set(rx,0,vx,x+rx*o+vx*.001,0,1,0,y,rz,0,vz,z+rz*o+vz*.001,0,0,0,1);vorn.setMatrixAt(i,M);spiegel.setMatrixAt(i,M);
        an[i]=lerp(an[i],i===held?0:1,i===held?(calm?1:1-Math.exp(-dt*16)):f);hell[i]=lerp(hell[i],i===akt?1:0,k);aZ.setXYZ(i,i,hell[i],an[i]*(1-.9*Math.max(0,1-Math.abs(lage[i]))))}
      vorn.instanceMatrix.needsUpdate=spiegel.instanceMatrix.needsUpdate=aZ.needsUpdate=true}}}
