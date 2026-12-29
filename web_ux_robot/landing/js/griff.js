// Bedienpunkte über der 3D-Szene: echte Knöpfe (Maus, Finger, Tastatur), folgen einem 3D-Punkt
import * as THREE from 'three';
import { klemm, misch, sprachlich, RUHIG } from './hilfe.js';
import { schildDa } from './nacheinander.js';
const v = new THREE.Vector3(), PF = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
export class Griffe {
  constructor(A) {
    this.A = A;
    this.liste = [];
    this.strahl = new THREE.Raycaster();
  }
  /** o: kap, name [de,en], ort () => Vector3, art 'ring'|'punkt'|'knopf', zieh(dx,dy,e) in px, ende(), taste(dx,dy), klick(), an () => bool */
  neu(o) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'griff ' + (o.art || 'ring');
    b.setAttribute('aria-label', o.name[0]);
    b.dataset.enAria = o.name[1];
    if (o.zeichen) b.innerHTML = `<span aria-hidden="true">${o.zeichen}</span>`;
    if (o.mass) b.style.setProperty('--mass', o.mass + 'px');
    if (o.doppelt) {
      b.tabIndex = -1;
      b.setAttribute('aria-hidden', 'true');
    }
    sprachlich(b);
    o.kap.el.querySelector('.griffe').append(b);
    const G = { ...o, b, zieht: false, x: 0, y: 0 };
    this.liste.push(G);
    G.nimm = (e) => {
      e.preventDefault();
      b.focus({ preventScroll: true });
      b.setPointerCapture(e.pointerId);
      G.zieht = true;
      G.weit = 0;
      G.sx = e.clientX;
      G.sy = e.clientY;
      b.classList.add('zieht');
      this.A.beruehrt();
      o.beginn?.(e);
      o.halt?.(true);
    };
    b.addEventListener('pointerdown', (e) => {
      if (e.button) return; // rechte Taste verschiebt die Kamera (app.js)
      const Z = this.naechster(G, e);
      if (Z.zieh || Z.halt) Z.nimm(e);
    });
    b.addEventListener('pointermove', (e) => {
      if (!G.zieht || !o.zieh) return;
      this.A.beruehrt();
      G.weit = Math.max(G.weit, Math.hypot(e.clientX - G.sx, e.clientY - G.sy));
      o.zieh(e.clientX - G.sx, e.clientY - G.sy, e);
    });
    const aus = () => {
      if (!G.zieht) return;
      G.zieht = false;
      b.classList.remove('zieht');
      o.ende?.();
      o.halt?.(false);
    };
    b.addEventListener('pointerup', aus);
    b.addEventListener('pointercancel', aus);
    b.addEventListener('lostpointercapture', aus);
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    b.addEventListener('click', (e) => {
      if (e.detail && G.weit > 8) { G.weit = 0; return; } // Ende eines Zugs ist kein Klick auf das, was dort liegt
      const Z = this.naechster(G, e);
      if (!Z.klick) return;
      this.A.beruehrt();
      Z.klick();
    });
    const t = new Set(), sag = () => {
      let x = 0, y = 0;
      t.forEach((k) => {
        x += PF[k][0];
        y += PF[k][1];
      });
      this.A.beruehrt();
      o.taste(x, y);
    };
    if (o.taste) {
      b.addEventListener('keydown', (e) => {
        if (!PF[e.key]) return;
        e.preventDefault();
        if (!t.has(e.key)) {
          t.add(e.key);
          sag();
        }
      });
      b.addEventListener('keyup', (e) => {
        if (t.delete(e.key)) sag();
      });
      b.addEventListener('blur', () => {
        if (t.size) {
          t.clear();
          sag();
        }
      });
    }
    return G;
  }
  /** Liegen Griffe dicht beieinander, gilt der nächstgelegene (nicht der oberste); Tastatur-Klicks haben keinen Ort */
  naechster(G, e) {
    if (e.type === 'click' && !e.detail) return G;
    const weit = (H) => {
      const f = (H.b.offsetHeight || 1) / (H.b.offsetWidth || 1);
      return Math.hypot(e.clientX - H.x, (e.clientY - H.y) / f);
    };
    let Z = G, d = weit(G);
    for (const H of this.liste) if (H !== G && H.da && H.kap === G.kap) {
      const q = weit(H);
      if (q < d) {
        d = q;
        Z = H;
      }
    }
    return Z;
  }
  /** Schnittpunkt des Zeigers mit waagerechter Ebene z */
  aufEbene(e, z, aus = new THREE.Vector3()) {
    const R = this.A.regie;
    this.strahl.setFromCamera({ x: e.clientX / innerWidth * 2 - 1, y: 1 - e.clientY / R.Hv * 2 }, this.A.B.K);
    const { origin: o, direction: d } = this.strahl.ray;
    if (Math.abs(d.z) < 1e-4) return null;
    const t = (z - o.z) / d.z;
    return t > 0 ? aus.copy(o).addScaledVector(d, t) : null;
  }
  px(p) {
    const R = this.A.regie;
    v.copy(p).project(this.A.B.K);
    return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * R.Hv, vorn: v.z < 1 };
  }
  bild() {
    const { frei: { x: links, w }, idle, Hv, band } = this.A.regie, g = 24;
    for (const G of this.liste) {
      const p = G.kap.te > 0.4 && (!G.an || G.an()) && this.px(G.ort()),
        an = !!p && (idle.ab < 0.06 || (p.x > links && p.x < links + w)); // filmt die Idle-Kamera, läge ein Griff neben der freien Fläche auf dem Text
      if (an !== G.da) {
        G.da = an;
        G.b.classList.toggle('da', an);
      }
      if (!an) continue;
      const x = klemm(p.x, g, innerWidth - g), y = klemm(p.y, g + 40, Hv - band - g);
      if (Math.abs(x - G.x) > 0.1 || Math.abs(y - G.y) > 0.1) {
        G.x = x;
        G.y = y;
        G.b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
      }
    }
  }
}
const auf = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
/** Beschriftung an einem 3D-Punkt; seite: 'r' | 'l' | 'o' | 'u'; rang: wer bei Platzmangel vorgeht (stark 2, Text 0, Nummer -1) · fach(): fester senkrechter Versatz, damit eine Reihe von Schildern in Ordnung auffächert */
export class Schilder {
  constructor(A) {
    this.A = A;
    this.liste = [];
    this.masse = new ResizeObserver((E) => {
      for (const e of E) {
        const G = e.target.G;
        G.w = e.target.offsetWidth;
        G.h = e.target.offsetHeight;
        G.x = 1e5;
      }
      this.A.schmutz = true;
    });
  }
  neu(o) {
    const s = document.createElement('span'), art = o.art || '';
    s.className = 'schild' + (art ? ' ' + art : '');
    s.innerHTML = `<i aria-hidden="true"></i><span data-en="${(o.text[1] || o.text[0]).replace(/"/g, '&quot;')}">${o.text[0]}</span>`;
    if (o.still) s.setAttribute('aria-hidden', 'true');
    o.kap.el.querySelector('.griffe').append(s);
    const zahl = art.includes('zahl'),
      G = {
        rang: art.includes('stark') ? 2 : zahl ? -1 : 0,
        ...o,
        el: s,
        linie: s.firstElementChild,
        t: s.lastElementChild,
        zahl,
        k: -1,
        x: 1e5,
        y: 0,
        w: 0,
        h: 0,
        dx: 0,
        zx: 0,
        zy: 0,
        vx: 0,
        vy: 0,
        fy: 0,
        zu: 0,
        frisch: true,
        lage: ''
      };
    sprachlich(G.t);
    G.t.G = G;
    this.masse.observe(G.t);
    G.nr = this.liste.filter((x) => x.kap === G.kap).length; // so viele erscheinen vor ihm
    this.liste.push(G);
    this.liste.sort((a, b) => b.rang - a.rang);
    return G;
  }
  /** Versatz, damit das Schild in der freien Fläche bleibt */
  versatz(G, x) {
    const F = this.A.regie.frei,
      li = F.x + 10,
      re = F.x + F.w - (this.A.regie.zoomFeld ? 34 : 10), // rechts steht die Skala der Zoomleiste
      a = G.jetzt === 'l' ? x - 14 - G.w : G.jetzt === 'r' ? x + 14 : x - G.w / 2;
    return a < li ? li - a : a + G.w > re ? re - a - G.w : 0;
  }
  /** Hat das Schild neben seinem Punkt Platz, ohne verschoben zu werden? */
  passt(G) { return !this.versatz(G, this.A.griffe.px(G.ort()).x); }
  /** Seite des Schilds; im schmalen Layout gilt „schmal“ */
  dreh(G) {
    const s = (!this.A.regie.quer && G.schmal) || G.seite || 'r';
    if (s === G.jetzt) return;
    if (G.jetzt) G.el.classList.remove(G.jetzt);
    G.el.classList.add(s);
    G.jetzt = s;
    G.x = 1e5;
  }
  /** Kasten auf dem Bildschirm, ohne Ausweichen: links, oben, rechts, unten */
  kasten(G) {
    const s = G.zahl ? 'm' : G.jetzt,
      x = G.dx + (s === 'l' ? G.x - 14 - G.w : s === 'r' ? G.x + 14 : G.x - G.w / 2),
      y = (s === 'o' ? G.y - 10 - G.h : s === 'u' ? G.y + 10 : G.y - G.h / 2) + G.fy;
    return [x, y, x + G.w, y + G.h];
  }
  /** Freier Platz neben den schon gesetzten Schildern: Verschiebung [x, y] oder null */
  platz(G, b, belegt) {
    const R = this.A.regie,
      F = R.frei,
      L = G.zu > 0.5 ? 8 : 3,
      trifft = (x, y) => belegt.some(
        (c) => b[0] + x < c[2] + L - 0.5 && c[0] < b[2] + x + L - 0.5 && b[1] + y < c[3] + L - 0.5 &&
          c[1] < b[3] + y + L - 0.5
      );
    let gut = null, best = 1e9;
    const nimm = (x, y) => {
      const k = Math.abs(x) + Math.abs(y) + 0.6 * (Math.abs(x - G.zx) + Math.abs(y - G.zy));
      if (k < best && !trifft(x, y)) {
        best = k;
        gut = [x, y];
      }
    };
    nimm(0, 0);
    const s = G.jetzt,
      steht = s === 'o' || s === 'u',
      X = G.zahl ? 34 : steht ? G.w / 2 - 8 : 0,
      Y = G.zahl ? 34 : steht ? 46 : 36;
    for (const c of belegt) {
      for (const x of [c[0] - L - b[2], c[2] + L - b[0]])
        if (Math.abs(x + (G.zahl ? 0 : G.dx)) <= X && b[0] + x >= F.x + 4 && b[2] + x <= F.x + F.w - 4) nimm(x, 0);
      for (const y of [c[1] - L - b[3], c[3] + L - b[1]])
        if (Math.abs(y) <= Y && (G.zahl || !steht || (s === 'o') === (y < 0)) && b[1] + y >= R.kopf + 2 &&
          b[3] + y <= R.Hv - R.band - 4)
          nimm(0, y);
    }
    return gut;
  }
  /** Liegt auf dem Weg zum neuen Platz ein anderes sichtbares Schild? */
  kreuzt(G, b, wx, wy) {
    for (const H of this.liste) {
      if (H === G || !(H.k > 0.05) || !H.box) continue;
      for (let q = 0; q <= 1; q += 0.2) {
        const x = G.vx + wx * q, y = G.vy + wy * q;
        if (auf([b[0] + x, b[1] + y, b[2] + x, b[3] + y], H.box)) return true;
      }
    }
    return false;
  }
  /** Schild und Verbindungslinie um den Ausweich-Versatz rücken */
  rueck(G) {
    const x = Math.round((G.dx + G.vx) * 2) / 2, y = Math.round((G.vy + G.fy) * 2) / 2, lage = x + '|' + y;
    if (lage === G.lage) return;
    G.lage = lage;
    G.t.style.transform = x || y ? `translate(${x}px,${y}px)` : '';
    if (G.zahl) return;
    const s = G.jetzt;
    if (s === 'o' || s === 'u') {
      G.linie.style.transform = !y ? '' : `scaleY(${(1 + (s === 'o' ? -y : y) / 10).toFixed(2)})`;
      return;
    }
    /* seitlich: Linie endet an der nahen Kante; liegt das Schild über seinem Punkt, läuft sie senkrecht bis an den Kasten oder entfällt */
    const w = s === 'l' ? -1 : 1;
    let X = 14 * w + x, Y = y;
    if (X * w < 4) {
      X = 0;
      Y = !G.fach && Math.abs(y) > G.h / 2 ? y - Math.sign(y) * G.h / 2 : 0;
    }
    const l = Math.hypot(X, Y);
    G.linie.style.transform = !Y && X === 14 * w
      ? ''
      : l < 1 ? 'scaleX(0)' : `rotate(${Math.atan2(Y * w, X * w).toFixed(3)}rad) scaleX(${(l / 14).toFixed(2)})`;
  }
  zeige(G, k) {
    if (Math.abs(k - G.k) <= 0.01 && !(k === 0 && G.k)) return;
    G.k = k;
    G.el.style.opacity = k.toFixed(2);
    G.el.style.visibility = k > 0.01 ? 'visible' : 'hidden';
  }
  bild() {
    const R = this.A.regie, H = R.hud, F = R.frei, still = RUHIG || this.A.pause, belegt = [R.zoomFeld, this.A.wort].filter(Boolean), mitte = F.x + F.w / 2;
    for (const G of this.liste) {
      let k = G.kap.te > 0.01 ? G.kap.te * (G.da ? G.da() : 1) : 0;
      /* nie dauerhaft halb durchsichtig: ab der Schwelle blendet ein Schild von selbst ganz ein oder aus; matt = gewolltes Zurücktreten */
      if (still) {
        k = k > 0.3 ? 1 : 0;
        G.an = !!k;
        G.a = k;
      } else if (G.kap.te <= 0.01 || !schildDa(this.A, G.kap, G.nr)) {
        G.an = false;
        G.a = 0;
      } else {
        G.an = k > (G.an ? 0.25 : 0.4);
        k = G.a = klemm((G.a || 0) + (G.an ? 0.03 : -0.12));
      }
      if (G.matt && k > 0) k *= G.m = still ? G.matt() : misch(G.m ?? 1, G.matt(), 0.25);
      if (k > 0.01 && !G.h) {
        G.w = G.t.offsetWidth;
        G.h = G.t.offsetHeight;
      }
      if (k < 0.01 || !G.h) {
        this.zeige(G, 0);
        G.frisch = true;
        continue;
      }
      this.dreh(G);
      if (G.fach) G.fy = G.fach();
      const p = this.A.griffe.px(G.ort()),
        px = p.x + this.versatz(G, p.x),
        oben = R.kopf + (G.jetzt === 'o' ? G.h + 12 : G.h / 2);
      if (p.x > F.x + F.w + (G.rand ?? 70) || p.x < F.x - (G.rand ?? 90) || p.y > R.Hv - R.band + 40 || p.y < oben - 50) {
        this.zeige(G, 0);
        G.frisch = true;
        continue;
      }
      if (p.y < oben) p.y = oben;
      if (R.band) p.y = Math.min(p.y, R.Hv - R.band - (G.jetzt === 'u' ? G.h + 12 : G.jetzt === 'o' ? 0 : G.h / 2));
      if (H && px > H.x - G.w && px < H.x + H.w + G.w && p.y > H.y - G.h) p.y = H.y - G.h;
      if (Math.abs(p.x - G.x) > 0.1 || Math.abs(p.y - G.y) > 0.1) {
        G.x = p.x;
        G.y = p.y;
        G.el.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`;
        G.dx = Math.round(this.versatz(G, p.x));
      }
      /* Nie zwei Schilder übereinander: erst rücken (die Linie bleibt dran), sonst zurücktreten, bis wieder Platz ist */
      const b = this.kasten(G), verdeckt = !R.zu && G.kap.felder?.some((c) => auf([Math.min(b[0], p.x), Math.min(b[1], p.y), Math.max(b[2], p.x), Math.max(b[3], p.y)], c)),
        hier = [...belegt, ...(G.kap.zeilen || []).map(([h, o, u]) => [mitte - h, o, mitte + h, u])]; // belegt sind auch die Bildunterschrift und das Live-Fenster des Kapitels
      if (G.kap.glas) hier.push(G.kap.glas);
      const z = verdeckt ? null : this.platz(G, b, hier), gleich = still || G.frisch, wunsch = k;
      G.frisch = false;
      if (z) [G.zx, G.zy] = z;
      if (gleich) {
        G.vx = G.zx;
        G.vy = G.zy;
        G.zu = +!z;
        G.um = false;
      }
      else {
        /* kleine Wege ohne Verzug, große weich; läge ein anderes Schild im Weg: hier ausblenden, am neuen Platz wieder ein */
        const wx = G.zx - G.vx, wy = G.zy - G.vy, weit = Math.abs(wx) + Math.abs(wy);
        if (G.um && G.zu > 0.98) {
          G.vx = G.zx;
          G.vy = G.zy;
          G.um = false;
        } else if (z && !G.um && weit >= 9 && this.kreuzt(G, b, wx, wy)) G.um = true;
        if (!G.um) {
          const zug = weit < 9 ? 0.65 : 0.2;
          G.vx += (G.zx - G.vx) * zug;
          G.vy += (G.zy - G.vy) * zug;
        }
        const eng = G.box && G.k > 0.1 &&
          hier.some((c) => auf([b[0] + G.vx, b[1] + G.vy, b[2] + G.vx, b[3] + G.vy], c));
        G.zu = klemm(G.zu + (z && !G.um && !eng ? -0.14 : eng ? 0.6 : 0.25));
      }
      this.rueck(G);
      k *= 1 - G.zu;
      if (z && wunsch > 0.02) belegt.push([b[0] + G.zx, b[1] + G.zy, b[2] + G.zx, b[3] + G.zy]);
      /* wer neu erscheint, wartet, bis sein Platz geräumt ist */
      G.box = [b[0] + G.vx, b[1] + G.vy, b[2] + G.vx, b[3] + G.vy];
      if (!still && k > G.k && this.liste.some((H) => H !== G && H.k > 0.12 && H.box && auf(G.box, H.box)))
        k = Math.max(0, G.k - 0.1);
      this.zeige(G, still ? k : Math.min(k, Math.max(0, G.k) + 0.14));
    }
  }
}
