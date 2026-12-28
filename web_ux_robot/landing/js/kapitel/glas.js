// Glastafel mit Schrift: Zeichen und Name liegen als Bild auf der Tafel, Farbe und Zustand kommen aus dem Shader. So verdeckt der Arm die Schrift richtig
import * as THREE from 'three';
import { farbe } from '../buehne.js';
import { beiSprache } from '../hilfe.js';
import { schein } from './helfer.js';

const F = (s) => ({ value: new THREE.Color(s) });
export class Glas {
  /** b, h in m · male(ctx, b, h) zeichnet weiß auf durchsichtig, in Bildpunkten; läuft bei jedem Sprachwechsel neu · px = Breite des Bilds */
  constructor(b, h, male, px = 512) {
    const c = document.createElement('canvas');
    c.width = px;
    c.height = Math.round(px * h / b);
    const t = new THREE.CanvasTexture(c), x = c.getContext('2d', { willReadFrequently: true });
    t.anisotropy = 8;
    this.U = {
      tT: { value: t },
      uM: { value: new THREE.Vector2(b, h) },
      uAn: { value: 0 }, // bestanden 0…1
      uRot: { value: 0 }, // abgelehnt 0…1
      uScan: { value: -1 }, // Prüflicht: Höhe 0…1, -1 = aus
      uMatt: { value: 1 },
      uR: { value: farbe('rot') },
      uG0: F('#141a1d'), // Glas dunkel, hell
      uG1: F('#fbfdfd'),
      uT0: F('#eef2f3'), // Schrift dunkel, hell
      uT1: F('#14181a')
    };
    this.m = schein(
      new THREE.PlaneGeometry(b, h),
      `vec2 d=abs(p.xy)-uM*.5+.012; float s=length(max(d,0.))+min(max(d.x,d.y),0.)-.012,w=fwidth(s),drin=smoothstep(w,-w,s),rand=drin*smoothstep(-.0022-w,-.0022+w,s);
       vec4 t=texture2D(tT,u); vec3 z=mix(uF,uR,uRot),g=mix(uG0,uG1,uHell),sch=mix(uT0,uT1,uHell); float an=max(uAn,uRot);
       g=mix(g,z,an*.92); sch=mix(sch,mix(vec3(.015,.10,.08),vec3(1.),max(uHell,uRot)),an);
       float scan=uScan<0.?0.:smoothstep(.10,0.,abs(u.y-uScan))*.5;
       c=mix(g,z,clamp(scan+rand*(1.-an)*.9,0.,1.)); c=mix(c,sch,t.a); a=drin*max(max(mix(.62,.80,uHell),an*.94),max(t.a,rand))*uMatt;`,
      { u: this.U, kopf: 'uniform sampler2D tT; uniform vec2 uM; uniform float uAn,uRot,uScan,uMatt; uniform vec3 uR,uG0,uG1,uT0,uT1;', ordnung: 4 }
    );
    const neu = () => {
      x.clearRect(0, 0, c.width, c.height);
      x.fillStyle = x.strokeStyle = '#fff';
      x.lineCap = x.lineJoin = 'round';
      male(x, c.width, c.height);
      t.needsUpdate = true;
    };
    document.fonts.load('500 40px "Hanken Grotesk"').catch(() => {}).then(() => beiSprache(neu)); // ohne Schriftdatei zeichnet der Browser mit der Ersatzschrift
  }
}
/** Zeichen aus Linien (Raster ±10) mittig auf mx, my zeichnen */
export const linien = (x, L, mx, my, mass, dick) => {
  x.lineWidth = dick;
  for (const l of L) {
    x.beginPath();
    l.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](mx + a * mass / 20, my - b * mass / 20));
    x.stroke();
  }
};
/** Text mittig, umbrochen auf die Breite */
export const satz = (x, text, mx, y, breit, zeile) => {
  const Z = [];
  for (const w of text.split(' ')) {
    const p = Z.length ? `${Z[Z.length - 1]} ${w}` : w;
    if (Z.length && x.measureText(p).width <= breit) Z[Z.length - 1] = p;
    else Z.push(w);
  }
  x.textAlign = 'center';
  Z.forEach((t, i) => x.fillText(t, mx, y + i * zeile));
};
