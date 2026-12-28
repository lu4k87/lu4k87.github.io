// Kapitel „Messen“: weitere Messwerte der laufenden Armbewegung (User 2026-12-26, Auswahl Raum:C, Arm:A + B, Tisch:A)
// Fahrten als Bögen · Winkelskalen an den Gelenken · Tacho und Höhenlineal am Greifer · Tempo-Wand mit Sauger-Balken. Nichts ist erfunden.
import * as THREE from 'three';
import { farbe, uni } from '../buehne.js';
import { Faden, bild as BILD, kreis } from '../faden.js';
import { istEn, klemm, nach, rad, stufe } from '../hilfe.js';
import { V } from './helfer.js';

const KREIS = Math.PI * 2, VMAX = 0.4, // m/s, oberes Ende der Tempo-Skala
  HOCH = 0.21, WY = -0.062, // Tempo-Wand: Höhe bei VMAX, Lage hinter der Kurve von J1
  FAHRTEN = 5, BOGEN = 48,
  KANTE = 'float kante(float a,float b,float x,float w){ return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x)); }',
  ENDE = `
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
  /** Skala je Gelenk: [Lage auf der Drehachse zum Betrachter hin, Radius] in m */
  SKALA = [[-0.115, 0.098], [0.068, 0.082], [0.062, 0.078], [-0.04, 0.066], [0.052, 0.064], [0, 0.056]];
export const zahlwort = (x, n = 0) => { const s = x.toFixed(n).replace('-', '−'); return istEn() ? s : s.replace('.', ','); };

/** o: g Gruppe · geo Band aus NP Messpunkten (x = Alter, y = 0/1) · NP, DAUER · XA, XL Zeitachse · reif() Sichtbarkeit der Schilder · fach(j) Auffächern der Namen · th(name) Gewicht je Messung: winkel, skalen, tempo, hoehe, fahrten */
export function messwerte(A, k, { g, geo, NP, DAUER, XA, XL, reif, fach, th }) {
  const F = A.F, a = farbe('akzent'), t = farbe('text'), rot = farbe('rot'), TAKT = DAUER / NP, texte = [], breit = () => (A.regie.quer ? reif() : 0);
  const schild = (text, ort, da, x, mess = 'fahrten') => {
    const e = A.schilder.neu({ kap: k, text: [''], still: true, ort, da: () => da() * th(mess), ...x }).el.lastElementChild;
    e.removeAttribute('data-en');
    let alt = '';
    texte.push(() => { const n = text(); if (n !== alt) e.textContent = alt = n; });
  };
  const netz = (form, ordnung, o) => {
    const m = new THREE.Mesh(form, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, ...o }));
    m.frustumCulled = false;
    m.renderOrder = ordnung;
    g.add(m);
    return m;
  };
  const faden = (n, o) => { const f = new Faden(n, o); g.add(f); return f; };

  // ── Aufzeichnung: Tempo, Sauger, Ort und Winkel im Takt der Kurven ──
  const D = new Float32Array(NP * 2), tx = new THREE.DataTexture(D, NP, 2, THREE.RedFormat, THREE.FloatType);
  tx.minFilter = tx.magFilter = THREE.NearestFilter;
  const orte = Array.from({ length: NP }, () => F.p.clone()), winkel = Array.from({ length: NP }, () => Float32Array.from(F.q)), von = new Float32Array(6), bis = new Float32Array(6), fahrten = [];
  let kopf = 0, zeit = 0, tempo = 0, griff = null, hielt = false, neu = true, gezeigt = 0, spitze = 0;
  const ort = (alter) => orte[(kopf - alter + NP) % NP], hielt_ = (alter) => D[NP + (kopf - alter + NP) % NP] > 0.5;
  /** misst = Kapitel ist zu sehen: Fahrten aus anderen Kapiteln zählen nicht */
  const nimm = (n, misst) => {
    kopf = n;
    zeit += TAKT;
    neu = true;
    const p = A.arm.spitze, haelt = !!F.teil;
    tempo += ((F.stopp ? 0 : Math.min(F.v, 1)) - tempo) * 0.6;
    D[n] = klemm(tempo / VMAX);
    D[NP + n] = +haelt;
    orte[n].copy(p);
    winkel[n].set(F.q);
    for (let j = 0; j < 6; j++) {
      von[j] = bis[j] = F.q[j];
      for (const w of winkel) { von[j] = Math.min(von[j], w[j]); bis[j] = Math.max(bis[j], w[j]); }
    }
    spitze = haelt && hielt ? Math.max(spitze, tempo) : haelt ? tempo : spitze;
    if (!misst) griff = null;
    else if (haelt && !hielt) griff = { p: p.clone(), t: zeit };
    else if (!haelt && griff) {
      if (griff.p.distanceTo(p) > 0.05) fahrten.push({ n: (fahrten.at(-1)?.n || 0) + 1, von: griff.p, nach: p.clone(), dauer: zeit - griff.t, v: spitze });
      if (fahrten.length > FAHRTEN) fahrten.shift();
      griff = null;
    }
    hielt = haelt;
  };

  // ── Fahrten: jede vom Greifen bis zum Ablegen ein Bogen, die neueste unten und hell ──
  const bogen = Array.from({ length: FAHRTEN }, (_, i) => faden(BOGEN, { farbe: a.clone(), breite: [4.5, 2.6, 2.2, 1.8, 1.6][i], tief: false })),
    ringe = [0, 1].map(() => faden(64, { farbe: a, breite: 2.6 })), spur = faden(BOGEN, { farbe: t, breite: 2.4, strich: 0.012, tief: false }),
    weg = Array.from({ length: BOGEN }, () => new V()), anker = new V(); // Schild am vorderen Teil des Bogens: hinten steht das Teil
  for (const r of ringe) r.setze(kreis(0.05, 0.003, 64));
  schild(() => {
    const f = fahrten.at(-1);
    return f ? `${istEn() ? 'Run' : 'Fahrt'} ${f.n}: ${zahlwort(f.dauer, 1)} s, ${zahlwort(f.von.distanceTo(f.nach) * 100)} cm` : '';
  }, () => anker, () => (fahrten.length ? reif() * stufe(Math.hypot(A.arm.spitze.x - anker.x, A.arm.spitze.y - anker.y), 0.09, 0.15) : 0), { seite: 'u', art: 'stark' }); // weicht dem Greifer aus
  const fahrtenBild = (e) => {
    const auf = stufe(e, 0.4, 1) * th('fahrten'), f = fahrten.at(-1);
    if (f && f.n !== gezeigt) {
      gezeigt = f.n;
      fahrten.slice().reverse().forEach((q, i) => {
        const h = 0.09 + i * 0.055;
        bogen[i].setze(weg.map((p, m) => p.lerpVectors(q.von, q.nach, m / (BOGEN - 1)).setZ(0.05 + Math.sin(Math.PI * m / (BOGEN - 1)) * h)));
      });
      const hinten = f.von.x < f.nach.x ? f.von : f.nach;
      anker.lerpVectors(hinten, hinten === f.von ? f.nach : f.von, 0.68).setZ(0.125);
      ringe[0].position.set(f.von.x, f.von.y, 0);
      ringe[1].position.set(f.nach.x, f.nach.y, 0);
    }
    bogen.forEach((b, i) => {
      b.visible = i < fahrten.length;
      b.U.uK.value = auf * [1, 0.62, 0.44, 0.3, 0.2][i];
      b.U.uF.value.copy(i ? t : a).lerp(a, i ? 0.35 : 1);
    });
    for (const r of ringe) { r.visible = !!f; r.U.uK.value = auf * 0.8; }
    spur.visible = !!griff && !!F.teil;
    if (!spur.visible) return;
    const n = Math.min(Math.round((zeit - griff.t) / TAKT), NP - 1);
    spur.setze(weg.map((p, m) => p.copy(ort(Math.round(n * m / (BOGEN - 1))))));
    spur.U.uK.value = auf * 0.8;
  };

  // ── Winkelskalen: Zeiger = Winkel jetzt, Feld = Bereich der letzten Sekunden ──
  const Q = new THREE.PlaneGeometry(2, 2), drehung = new THREE.Matrix4(), achse = new V(), mitte = new V(), blick = new V(), RECHTS = new V(0.77, 0.63, 0), grad = (x) => zahlwort(x / rad) + '°';
  const skalen = SKALA.map(([, r], j) => {
    const U = { uF: { value: a }, uB: { value: t }, uVon: { value: 0 }, uBis: { value: 0 }, uQ: { value: 0 }, uK: { value: 0 }, uA: { value: 0 }, uHell: uni.uHell }, s = { U, k: 0, ort: new V(), alt: F.q[j], gross: new V(r, r, 1) };
    s.m = netz(Q, 9, {
      uniforms: U,
      vertexShader: 'varying vec2 p; void main(){ p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform vec3 uF,uB; uniform float uVon,uBis,uQ,uK,uA,uHell; varying vec2 p; const float T=6.2831853; ${KANTE}
      void main(){ float r=length(p); if(r>1.) discard; float w=fwidth(r)*.7,g=atan(p.y,p.x),s=mod(g-uVon,T),da=uBis-uVon,wa=w/max(r,.2);
        float feld=da<.004?0.:smoothstep(-wa,wa,s)*(1.-smoothstep(da-wa,da+wa,s))*kante(.50,.95,r,w)*mix(.5,.85,uA);
        float fein=abs(fract(g/T*36.+.5)-.5)/36.*T*r, grob=abs(fract(g/T*4.+.5)-.5)/4.*T*r;
        float strich=(1.-smoothstep(.006,.006+w*1.6,fein))*kante(.90,.97,r,w)*.6+(1.-smoothstep(.009,.009+w*1.6,grob))*kante(.86,.97,r,w)*.9;
        float zeiger=(1.-smoothstep(.022,.022+w*1.6,abs(mod(g-uQ+T*.5,T)-T*.5)*r))*kante(.56,.98,r,w);
        float al=max(max(feld,kante(.965,.985,r,w)*.55),max(min(strich,1.),zeiger))*uK; if(al<.004) discard;
        gl_FragColor=vec4(mix(uB,uF,clamp(feld*3.,0.,1.)*(1.-zeiger))*mix(1.+.5*zeiger,1.,uHell),al);${ENDE}`
    });
    s.m.matrixAutoUpdate = false;
    // J4 und J6 stehen in dieser Vorführung still bzw. sitzen im Tacho: Skala ja, Schild nein
    if (j !== 3 && j !== 5) schild(() => `J${j + 1} ${grad(von[j])} ${istEn() ? 'to' : 'bis'} ${grad(bis[j])}`, () => s.ort, () => (bis[j] - von[j] > 0.03 ? breit() : 0), { seite: j === 4 ? 'r' : 'l' }, 'skalen');
    return s;
  });
  const skalenBild = (d, e) => {
    const auf = stufe(e, 0.3, 0.95) * th('skalen');
    skalen.forEach((s, j) => {
      const q = A.arm.q[j], M = s.m.matrix.copy(A.arm.M[j]).multiply(drehung.makeRotationZ(-q)), E = M.elements;
      achse.set(E[8], E[9], E[10]);
      mitte.set(E[12], E[13], E[14]);
      const zu = j === 0 || j === 3 || j === 5 ? 1 : Math.sign(achse.dot(blick.subVectors(A.B.K.position, mitte))) || 1;
      mitte.addScaledVector(achse, SKALA[j][0] * zu);
      M.scale(s.gross).setPosition(mitte);
      s.m.matrixWorldNeedsUpdate = true;
      s.k = nach(s.k, Math.abs(q - s.alt) / d > 0.05 ? 1 : 0, 5, d);
      s.alt = q;
      // auch zwischen zwei Messpunkten: Der Zeiger steht nie neben seinem Feld
      s.U.uVon.value = von[j] = Math.min(von[j], F.q[j]);
      s.U.uBis.value = bis[j] = Math.max(bis[j], F.q[j]);
      s.U.uQ.value = q;
      s.U.uA.value = s.k;
      s.U.uK.value = auf * (bis[j] - von[j] > 0.03 ? 1 : 0.32);
      s.ort.copy(mitte).addScaledVector(RECHTS, SKALA[j][1] * (j === 4 ? 1 : -1));
    });
  };

  // ── Greifer: Tacho rundum, daneben Lineal und Lot bis zum Tisch ──
  const HK = { value: 0 }, GU = { uF: { value: a }, uB: { value: t }, uV: { value: 0 }, uK: { value: 0 }, uHell: uni.uHell, uM: { value: new V() }, uH: { value: 0.1 } }, tachoOrt = new V(), hoeheOrt = new V(), quer = new V(), lotWeg = [new V(), new V()];
  netz(Q, 11, {
    uniforms: GU, depthTest: false,
    vertexShader: 'uniform vec3 uM; varying vec2 p; void main(){ p=position.xy; vec4 q=viewMatrix*vec4(uM,1.); q.xy+=p*.078; gl_Position=projectionMatrix*q; }',
    fragmentShader: `uniform vec3 uF,uB; uniform float uV,uK,uHell; varying vec2 p; const float T=6.2831853; ${KANTE}
    void main(){ float r=length(p),w=fwidth(r)*.7,s=(mod(atan(p.x,p.y)+T*.5,T)/T-.125)/.75; if(s<-.004||s>1.004) discard;
      float bahn=kante(.80,.94,r,w),voll=bahn*(1.-smoothstep(uV-.004,uV+.004,s))*step(.004,uV);
      float strich=(1.-smoothstep(.009,.009+w*1.6,abs(fract(s*4.+.5)-.5)/4.*.75*T*r))*kante(.66,.76,r,w)*.85;
      float al=max(max(bahn*.26,voll),strich)*uK; if(al<.004) discard; gl_FragColor=vec4(mix(uB,uF,voll)*mix(1.+.35*voll,1.,uHell),al);${ENDE}`
  });
  netz(Q, 10, {
    uniforms: { ...GU, uK: HK },
    vertexShader: 'uniform vec3 uM; uniform float uH; varying vec2 p; void main(){ p=vec2(position.x*.5+.5,(position.y*.5+.5)*uH); vec4 q=viewMatrix*vec4(uM.xy,p.y+.002,1.); q.x+=.062+p.x*.022; gl_Position=projectionMatrix*q; }',
    fragmentShader: `uniform vec3 uF,uB; uniform float uK,uH; varying vec2 p; void main(){ float w=fwidth(p.y)*.8,wx=fwidth(p.x),cm=abs(fract(p.y*100.+.5)-.5)/100.,cm5=abs(fract(p.y*20.+.5)-.5)/20.;
      float s=(1.-smoothstep(.00022,.00022+w*1.4,cm))*step(p.x,.45)*.75+(1.-smoothstep(.0003,.0003+w*1.5,cm5))*step(p.x,.9),l=1.-smoothstep(wx*1.2,wx*2.4,p.x),oben=1.-smoothstep(.0006,.0006+w*1.6,uH-p.y);
      float al=max(min(s,1.),max(l,oben))*uK; if(al<.004) discard; gl_FragColor=vec4(mix(uB,uF,oben),al);${ENDE}`
  });
  const lot = faden(2, { farbe: a, breite: 2.2, strich: 0.01 }), fuss = faden(64, { farbe: a, breite: 2.4 });
  fuss.setze(kreis(0.03, 0.003, 64));
  let v = 0;
  schild(() => `${zahlwort(v, 2)} m/s`, () => tachoOrt, breit, { seite: 'r' }, 'tempo');
  schild(() => `${istEn() ? 'Height' : 'Höhe'} ${zahlwort(Math.max(0, A.arm.spitze.z) * 100)} cm`, () => hoeheOrt, breit, { seite: 'r' }, 'hoehe');
  const greiferBild = (d, e) => {
    const p = A.arm.spitze, auf = stufe(e, 0.4, 1);
    v = nach(v, F.stopp ? 0 : Math.min(F.v, 0.5), 8, d);
    if (v < 0.004) v = 0;
    GU.uM.value.copy(p);
    GU.uV.value = klemm(v / VMAX);
    GU.uH.value = Math.max(0.004, p.z);
    GU.uK.value = auf * th('tempo');
    HK.value = lot.U.uK.value = fuss.U.uK.value = auf * th('hoehe');
    lotWeg[0].set(p.x, p.y, p.z - (F.teil?.h || 0));
    lotWeg[1].set(p.x, p.y, 0.003);
    lot.setze(lotWeg);
    fuss.position.set(p.x, p.y, 0);
    quer.setFromMatrixColumn(A.B.K.matrixWorld, 0);
    tachoOrt.copy(p).addScaledVector(quer, 0.074).setZ(p.z + 0.03);
    hoeheOrt.copy(p).addScaledVector(quer, 0.084).setZ(Math.max(0.02, p.z * 0.45));
  };

  // ── Tempo als Wand hinter den Kurven, an ihrem Fuß der Sauger: gleiche Zeitachse ──
  const WU = { tX: { value: tx }, uKopf: { value: 0 }, uRest: { value: 0 }, uAuf: { value: 0 }, uRot: { value: 0 }, uF: { value: a }, uR: { value: rot }, uHell: uni.uHell, ...BILD },
    HOL = `uniform sampler2D tX; uniform float uKopf,uRest,uAuf; varying float vS,vA,vW;
    float hol(float a,float j){ return texture2D(tX,vec2((mod(uKopf-a+${NP * 4}.,${NP}.)+.5)/${NP}.,j)).r; }
    float wert(float a,float j){ return a<.5?hol(0.,j):mix(hol(a,j),hol(a+1.,j),1.-uRest); }
    vec3 punkt(float a){ return vec3(${XA}+a/${NP - 3}.*${XL},${WY},.002+(.006+${HOCH}*wert(a,.25))*uAuf); }`,
    FARBE = 'vec3 ton(){ return mix(uF,uR,uRot*smoothstep(.02,0.,vA)); }', hoehe = (m) => 0.008 + HOCH * m / VMAX, ende = new V();
  const wandNetze = [];
  wandNetze.push(netz(geo, 5, {
    uniforms: WU,
    vertexShader: `${HOL} void main(){ vS=position.y; vA=position.x/${NP - 3}.; vec3 q=punkt(position.x); q.z=mix(.002,q.z,vS); gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.); }`,
    fragmentShader: `uniform vec3 uF,uR; uniform float uRot; varying float vS,vA; ${FARBE} void main(){ float al=(.05+.36*pow(max(vS,0.),1.4))*(1.-smoothstep(.72,1.,vA)); if(al<.004) discard; gl_FragColor=vec4(ton(),al);${ENDE}`
  }));
  // Oberkante als Linie fester Breite auf dem Bildschirm: bleibt auch an steilen Flanken glatt
  wandNetze.push(netz(geo, 6, {
    uniforms: WU,
    vertexShader: `${HOL} uniform vec2 uBild; void main(){ vA=position.x/${NP - 3}.; vS=position.y*2.-1.; mat4 M=projectionMatrix*modelViewMatrix; vec4 p=M*vec4(punkt(position.x),1.),q=M*vec4(punkt(max(position.x-1.,0.)),1.),b=M*vec4(punkt(min(position.x+1.,${NP - 3}.)),1.);
      vec2 d=b.xy/max(b.w,.01)*uBild-q.xy/max(q.w,.01)*uBild; float l=length(d); d=l>1e-3?d/l:vec2(1.,0.); vS*=2.9; p.xy+=vec2(-d.y,d.x)*vS*2./uBild*p.w; gl_Position=p; }`,
    fragmentShader: `uniform vec3 uF,uR; uniform float uRot,uHell; varying float vS,vA; ${FARBE} void main(){ float al=(1.-smoothstep(1.1,2.3,abs(vS)))*(1.-smoothstep(.72,1.,vA)); if(al<.004) discard; gl_FragColor=vec4(ton()*mix(1.45,1.,uHell),al);${ENDE}`
  }));
  const BK = { value: 0 };
  netz(geo, 6, {
    uniforms: { ...WU, uAuf: BK },
    vertexShader: `${HOL} void main(){ vA=position.x/${NP - 3}.; vW=wert(position.x,.75); gl_Position=projectionMatrix*modelViewMatrix*vec4(${XA}+vA*${XL},${WY}-.012-position.y*.022,.0034,1.); }`,
    fragmentShader: `uniform vec3 uF; uniform float uAuf; varying float vA,vW; void main(){ gl_FragColor=vec4(uF,mix(.10,.95,smoothstep(.45,.55,vW))*(1.-smoothstep(.72,1.,vA))*uAuf);${ENDE}`
  });
  const linien = [0.1, 0.2, 0.3].map((m) => {
    const f = faden(2, { farbe: t, breite: 1, strich: 0.012 }), z = hoehe(m), rand = new V(XA + XL * 0.9, WY, z);
    f.setze([new V(XA, WY, z), rand]);
    schild(() => `${zahlwort(m, 1)} m/s`, () => rand, breit, { seite: 'r' }, 'tempo');
    return f;
  });
  schild(() => (istEn() ? 'Speed' : 'Tempo'), () => ende.set(XA - 0.008, WY, 0.012), reif, { seite: 'l', fach: () => fach(-1) }, 'tempo');
  const balken = new V(), halten = { da: false };
  schild(() => (istEn() ? 'Suction holds' : 'Sauger hält'), () => balken, () => (halten.da ? breit() : 0), { seite: 'u' });
  const wandBild = (e, rest, halt) => {
    WU.uKopf.value = kopf;
    WU.uRest.value = rest;
    WU.uRot.value = halt;
    WU.uAuf.value = stufe(e, 0.35, 1) * th('tempo');
    BK.value = stufe(e, 0.35, 1) * th('fahrten');
    wandNetze.forEach((m) => { m.visible = WU.uAuf.value > 0.01; });
    for (const f of linien) f.U.uK.value = 0.42 * stufe(e, 0.6, 1) * th('tempo');
    if (!neu) return;
    neu = false;
    tx.needsUpdate = true;
    // Schild steht unter der Mitte des neuesten Balkens
    let i = 0;
    const grenze = NP * 0.7;
    while (i < grenze && !hielt_(i)) i++;
    const start = i;
    while (i < grenze && hielt_(i)) i++;
    halten.da = i > start;
    if (halten.da) balken.set(XA + XL * (start + i) / 2 / NP, WY - 0.024, 0.004);
  };

  return {
    fahrten, nimm, winkel, WY,
    tempo: () => v, hoehe: () => Math.max(0, A.arm.spitze.z),
    /** d Sekunden seit dem letzten Bild · e Auftritt 0..1 · rest Bruchteil bis zum nächsten Messpunkt · halt 0..1 E-STOP */
    bild(d, e, rest, halt) {
      fahrtenBild(e);
      skalenBild(d, e);
      greiferBild(d, e);
      wandBild(e, rest, halt);
      for (const f of texte) f();
    }
  };
}
