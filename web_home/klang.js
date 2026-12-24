/* Klang: alles wird hier gerechnet, es gibt keine Tondatei. Aus, bis man ihn in der Kopfzeile einschaltet, und dann leise.
   Grund = ein ruhiger Akkord je Projekt · Arm = drei Motoren, die mit dem echten Tempo der Gelenke klingen · dazu kurze Ereignisse
   (Greifen, Ablegen, Hüpfer, Flug, Tore des Finales), links und rechts nach ihrem Ort im Bild. Alle Töne liegen in D-Dur und passen zueinander. */
const D2=73.42,H=n=>D2*2**(n/12),clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));   // Halbtöne über D2
const AKKORD=[[0,7,14,19],[0,7,16,26],[-3,4,12,19],[-7,0,9,16],[2,9,16,19],[-5,2,11,21]];   // Start, UX Robot, Kosmos, Biochar, AI Agency, Applied Research
const HOLZ=[36,40,43],TORE=[24,26,28,31,33],LEITER=[0,2,4,7,9];

/* c = AudioContext (für Prüfungen auch ein OfflineAudioContext); t = Zeitpunkt, sonst sofort */
export function klang(c){
  const amp=(g,...zu)=>{const n=c.createGain();n.gain.value=g;zu.forEach(z=>n.connect(z));return n};
  const deckel=c.createDynamicsCompressor();deckel.threshold.value=-16;deckel.ratio.value=8;deckel.attack.value=.003;deckel.release.value=.25;deckel.connect(c.destination);
  const haupt=amp(0,deckel),hall=c.createConvolver(),raum=amp(1,hall);hall.connect(amp(.55,haupt));
  {const n=Math.floor(c.sampleRate*1.9),b=c.createBuffer(2,n,c.sampleRate);for(let k=0;k<2;k++){const d=b.getChannelData(k);let y=0;for(let i=0;i<n;i++){const s=i/c.sampleRate;y+=((Math.random()*2-1)-y)*(.06+.5*Math.exp(-s*4));d[i]=y*Math.exp(-s*3.1)*Math.min(1,s/.012)}}hall.buffer=b}
  const rausch=c.createBuffer(1,c.sampleRate,c.sampleRate);{const d=rausch.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}
  const ort=(x,h)=>{const p=c.createStereoPanner();p.pan.value=clamp(x*.75,-.75,.75);p.connect(haupt);p.connect(amp(h,raum));return p};
  const huelle=(t,an,aus,g,ziel)=>{const e=amp(0,ziel);e.gain.setValueAtTime(0,t);e.gain.linearRampToValueAtTime(g,t+an);e.gain.exponentialRampToValueAtTime(g*.002,t+an+aus);e.gain.linearRampToValueAtTime(0,t+an+aus+.02);return e};
  const ton=(f,t,{an=.004,aus=.3,g=.1,ziel,art='sine'})=>{const o=c.createOscillator();o.type=art;o.frequency.value=f;o.connect(huelle(t,an,aus,g,ziel));o.start(t);o.stop(t+an+aus+.05)};
  const zisch=(t,{an=.002,aus=.03,g=.1,von,nach=von,Q=1,ziel})=>{const s=c.createBufferSource(),f=c.createBiquadFilter();s.buffer=rausch;s.loop=true;f.type='bandpass';f.Q.value=Q;f.frequency.setValueAtTime(von,t);f.frequency.exponentialRampToValueAtTime(nach,t+an+aus);s.connect(f);f.connect(huelle(t,an,aus,g,ziel));s.start(t,Math.random()*.9);s.stop(t+an+aus+.05)};
  const jetzt=t=>t??c.currentTime+.005;

  /* Motoren: Grundachse, Arm, Handgelenk. Höhe und Lautstärke folgen dem Tempo, dazu etwas Getrieberauschen */
  const motor=[[62,150],[78,180],[104,215]].map(([f0,hub],i)=>{const p=c.createStereoPanner(),g=amp(0,p),tief=c.createBiquadFilter(),a=c.createOscillator(),b=c.createOscillator(),s=c.createBufferSource(),band=c.createBiquadFilter();p.connect(haupt);p.connect(amp(.22,raum));
    tief.frequency.value=900;tief.connect(g);a.type='triangle';a.connect(tief);b.type='sine';b.connect(amp(.45,tief));s.buffer=rausch;s.loop=true;band.type='bandpass';band.Q.value=5;s.connect(band);band.connect(amp(.5,g));a.start();b.start();s.start(0,i*.3);return{n:0,f0,hub,p,g,a,b,band}});
  let grund=null,grundNr=-1;
  return{haupt,
    laut(an,t=c.currentTime){haupt.gain.cancelScheduledValues(t);haupt.gain.setTargetAtTime(an?.9:0,t,an?.5:.12)},
    /* v = Tempo der sechs Gelenke (rad/s), x = Ort des Greifers im Bild −1…1 */
    arm(v,x,t=c.currentTime){[Math.abs(v[0]),Math.max(Math.abs(v[1]),Math.abs(v[2])),Math.max(Math.abs(v[4]),Math.abs(v[5]))].forEach((w,i)=>{const m=motor[i],n=clamp(w,0,2.6),f=m.f0+m.hub*n;if(Math.abs(n-m.n)<.004&&n>=.012===m.n>=.012)return;m.n=n;m.a.frequency.setTargetAtTime(f,t,.05);m.b.frequency.setTargetAtTime(f*2.01,t,.05);m.band.frequency.setTargetAtTime(f*7,t,.05);m.g.gain.setTargetAtTime(n<.012?0:.016*Math.min(1,n*1.6)**.8,t,n<.012?.05:.07);m.p.pan.setTargetAtTime(clamp(x*.6,-.6,.6),t,.08)})},
    akkord(m,t){if(m===grundNr)return;grundNr=m;t=jetzt(t);if(grund){const g=grund;g.e.gain.cancelScheduledValues(t);g.e.gain.setTargetAtTime(0,t,.75);g.o.forEach(o=>o.stop(t+5))}
      const e=amp(0,haupt);e.connect(amp(.5,raum));e.gain.setTargetAtTime(1,t,.9);const o=AKKORD[m<AKKORD.length?m:1+(m-1)%(AKKORD.length-1)].flatMap((n,i)=>[-1,1].map(s=>{const o=c.createOscillator(),p=c.createStereoPanner(),l=c.createOscillator(),g=amp([.017,.014,.009,.0055][i],p);p.pan.value=s*(.15+i*.16);p.connect(e);o.type=i?'sine':'triangle';o.frequency.value=H(n);o.detune.value=s*(3+i);l.frequency.value=.05+.031*i+(s>0?.013:0);l.connect(amp([.006,.005,.0035,.002][i],g.gain));o.connect(g);o.start(t);l.start(t);return[o,l]})).flat();grund={e,o}},
    greifen(x,t){t=jetzt(t);const z=ort(x,.3);ton(330,t,{an:.03,aus:.07,g:.012,art:'triangle',ziel:z});zisch(t+.1,{aus:.016,g:.05,von:2600,Q:1.4,ziel:z});ton(210,t+.1,{an:.002,aus:.07,g:.045,ziel:z})},
    ablegen(x,t){t=jetzt(t);const z=ort(x,.35);for(const[f,d,g]of[[186,.12,.06],[412,.08,.03],[935,.05,.016]])ton(f,t,{an:.002,aus:d,g,ziel:z});zisch(t,{aus:.02,g:.035,von:1500,Q:.9,ziel:z})},
    /* Körper i kommt auf: Ton wie von einem Holzstab, k = Stärke */
    holz(i,k,x,t){t=jetzt(t);const f=H(HOLZ[i]),z=ort(x,.5);ton(f,t,{an:.003,aus:.5,g:.05*k,ziel:z});ton(f*3.98,t,{an:.002,aus:.11,g:.013*k,ziel:z});zisch(t,{aus:.01,g:.012*k,von:f*2,ziel:z})},
    flug(hin,t){t=jetzt(t);const z=ort(0,.4);zisch(t,{an:hin?.72:.25,aus:hin?.35:.7,g:.085,von:hin?170:1100,nach:hin?1500:190,Q:.7,ziel:z});ton(hin?D2:D2*1.5,t,{an:.6,aus:.6,g:.03,ziel:z})},
    tor(i,t){t=jetzt(t);const f=H(TORE[i]),z=ort(-.5+i*.12,.7);ton(f,t,{an:.012,aus:.95,g:.03,ziel:z});ton(f*2,t,{an:.008,aus:.4,g:.008,ziel:z})},
    funke(i,x,t){t=jetzt(t);ton(H(36+LEITER[i%5]+12*Math.floor(i/5)),t,{an:.006,aus:.5,g:.0085,ziel:ort(x,.8)})}};
}
