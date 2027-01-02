// UX Robot – Scroll-Seite: Start, Bildschleife, Bedienung (Licht, Sprache, Kapitel)
import * as THREE from 'three';
import { Buehne, MASS, uni, farbe, setzeAlarm } from './buehne.js';
import { ladeHalter } from './halter.js';
import { ladeArm, armStoffe, ik } from './arm.js';
import { Fuehrung, HEIM } from './fuehrung.js';
import { baueTeile, bauU, unter } from './teile.js';
import { Schablone } from './schablone.js';
import { Auftrag } from './auftrag.js';
import { nachbarn } from './nachbarn.js';
import { Regie, RASTE } from './regie.js';
import { Rolle } from './rolle.js';
import { Griffe, Schilder } from './griff.js';
import { ladeKlein, winkelFuer } from './auftritt.js';
import { Fluss } from './fluss.js';
import { Welle } from './welle.js';
import { kegel } from './kegel.js';
import { Zeitband } from './band.js';
import { zeigerring } from './zeigerring.js';
import { radpulte } from './radpult.js';
import { Zoomleiste } from './zoomleiste.js';
import { Klappe, insKapitel } from './klappe.js';
import { Mehr } from './mehr.js';
import { Nacheinander } from './nacheinander.js';
import { bild as fadenBild } from './faden.js';
import { uni as stoffUni } from './stoffe.js';
import { atem } from './haeppchen.js';
import { RUHIG, T, setzeSprache, istEn, beiSprache, nach, stufe, winkelnah, klemm, nochmal, pausiere } from './hilfe.js';
import { ton } from './ton.js';
import { Ladefilm } from './ladefilm.js';
import { Ladeliste } from './ladeliste.js';
import { Uebergang } from './uebergang.js';
import { Vorrat } from './vorrat.js';
import { Twin } from './twin.js';
import { KAPITEL } from './kapitel/alle.js';

const W = document.documentElement,
  $ = (s, e = document) => e.querySelector(s),
  $$ = (s, e = document) => [...e.querySelectorAll(s)];
const A = {
  THREE,
  ik,
  basis: new URL('../m/', import.meta.url).href,
  handy: Math.min(screen.width, screen.height) < 600,
  RUHIG,
  T,
  maus: { x: 0, y: 0, ex: 0, ey: 0, da: false },
  klein: Array.from({ length: MASS.plaetze }, () => ({ soll: 1, k: 0 })),
  kleinDa: 0,
  letzte: -99,
  zeit: 0,
  hell: 0,
  alarm: 0,
  fehler: []
};
A.beruehrt = () => {
  A.letzte = A.zeit;
  A.wach = 5;
  A.hand = A.zeit + 20;
};
A.selbst = (s = 4) => !RUHIG && !A.pause && A.zeit - A.letzte > s;
addEventListener('error', (e) => A.fehler.push(String(e.message)));
addEventListener('unhandledrejection', (e) => A.fehler.push(String(e.reason?.stack || e.reason)));

// ── Licht + Sprache ──
const merke = (k, v) => {
  try {
    v === undefined ? 0 : localStorage.setItem(k, v);
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const setzeThema = (t, fest) => {
  W.dataset.theme = t;
  $('meta[name=theme-color]').content = t === 'light' ? '#e4e8e8' : '#0d0f11';
  const b = $('#licht');
  b.setAttribute('aria-pressed', String(t === 'light'));
  if (fest) merke('project_docs_theme', t);
};
setzeThema(W.dataset.theme || 'dark');
$('#licht').addEventListener('click', () => setzeThema(W.dataset.theme === 'light' ? 'dark' : 'light', true));
matchMedia('(prefers-color-scheme: light)').addEventListener('change', (e) => {
  if (!merke('project_docs_theme')) setzeThema(e.matches ? 'light' : 'dark');
});
const sprich = (en) => {
  setzeSprache(en);
  $('#sprachwahl').setAttribute('aria-label', en ? 'Sprache: Deutsch' : 'Language: English');
  $('#sprachwahl').textContent = en ? 'DE' : 'EN';
  $('#sprachwahl').lang = en ? 'de' : 'en';
};
$('#sprachwahl').addEventListener('click', () => {
  sprich(!istEn());
  merke('project_docs_lang', istEn() ? 'en' : 'de');
  if (A.regie) neuMessen();
});
sprich(
  (new URLSearchParams(location.search).get('lang') || merke('project_docs_lang') ||
    (navigator.language?.startsWith('de') ? 'de' : 'en')) === 'en'
);
/* Pfeil rechts in der Kopfzeile (breite Fenster, User 2026-12-28): blendet Verweise und Tasten nach rechts aus und wieder ein; zu Beginn sind sie eingeklappt (Klasse kopf-zu aus dem Kopf der Seite, vor dem ersten Bild) */
const kopfpfeil = $('.kopfpfeil'), nennePfeil = () => {
  const zu = W.classList.contains('kopf-zu');
  kopfpfeil.setAttribute('aria-expanded', String(!zu));
  kopfpfeil.setAttribute('aria-label', kopfpfeil.title = zu ? T('Leiste einblenden', 'Show toolbar') : T('Leiste ausblenden', 'Hide toolbar'));
};
kopfpfeil.addEventListener('click', () => {
  W.classList.toggle('kopf-zu');
  nennePfeil();
});
beiSprache(nennePfeil);
nennePfeil();
/* Breite der Leiste: So weit rückt die Werteanzeige, wenn sie offen ist (css/seite.css, .werte) */
new ResizeObserver(([e]) => $('.werte').style.setProperty('--kopfleiste', `${Math.ceil(e.borderBoxSize[0].inlineSize)}px`)).observe($('.kopfleiste'));
/* Die übrigen Projektseiten übernehmen Sprache und Licht aus dem Speicher */
document.addEventListener('click', (e) => {
  if (e.target.closest('a[data-seite]')) {
    merke('project_docs_lang', istEn() ? 'en' : 'de');
    merke('project_docs_theme', W.dataset.theme);
  }
});

// ── Kapitel ──
const kap = $$('section.kap').map(
  (el, i) => ({ id: el.id, el, i, kamera: [{ c: [1.25, -1.5, 0.75], t: [0, 0, 0.2] }], ...(KAPITEL[el.id] || {}) })
),
  text = kap.map((k) => $('.text', k.el));
const zuKapitel = (i, weich = true) => {
  if (A.regie?.quer) {
    A.schmutz = true;
    A.direkt = false;
    /* In und aus Hallen mit eigener Lage (Kapitel: blende) führt kein freier Flugweg: überblenden statt durch Wände und Säulen fahren. Ebenso, wenn das laufende Kapitel von vorn beginnen kann (vonVorn) */
    const r = A.regie.akt;
    if (weich && (i === r ? kap[i].o?.vonVorn : kap.slice(Math.min(i, r), Math.max(i, r) + 1).some((k) => k.blende))) weich = false;
    clearTimeout(A.schnitt);
    A.sprung = null;
    if (weich) W.classList.remove('schnitt', 'geschnitten'); // neue Fahrt mitten in der Abblende: Bild wieder aufhellen
    if (weich || !A.gestartet || RUHIG || A.pause) A.regie.fahre(i, weich);
    else {
      /* weiter Sprung: abblenden, umsetzen, aufblenden */
      W.classList.add('schnitt', 'geschnitten');
      A.sprung = i;
      A.schnitt = setTimeout(() => {
        A.sprung = null;
        A.regie.fahre(i, false);
        A.regie.start = null;
        requestAnimationFrame(() => W.classList.remove('schnitt'));
        A.schnitt = setTimeout(() => W.classList.remove('geschnitten'), 800);
      }, 240);
    }
    return;
  }
  const y = A.regie && !A.aus ? A.regie.ruhe(i) : kap[i].el.offsetTop;
  scrollTo({ top: y, behavior: weich && !RUHIG ? 'smooth' : 'instant' });
};
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (a && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
    const i = kap.findIndex((k) => '#' + k.id === a.getAttribute('href'));
    if (i >= 0) {
      e.preventDefault();
      $('#menue').open && $('#menue').close();
      zuKapitel(i, Math.abs(i - (A.regie?.akt || 0)) < (A.regie?.quer ? 2 : 4));
      history.pushState(null, '', '#' + kap[i].id);
      const h = $('h1,h2', kap[i].el);
      h.tabIndex = -1;
      h.focus({ preventScroll: true });
    }
    return;
  }
  const b = e.target.closest('[data-tu]');
  if (b) {
    const k = kap.find((x) => x.el.contains(b));
    A.beruehrt();
    k?.o?.tu?.[b.dataset.tu]?.(b, k);
  }
});
addEventListener('popstate', () => {
  const i = kap.findIndex((k) => '#' + k.id === location.hash);
  if (i >= 0) zuKapitel(i, false);
});
/* Kommt das Fenster zurück, meldet der Browser das Element von vorhin noch einmal: Niemand hat etwas gewählt, die Seite bleibt, wo sie ist */
let vorhin = null;
addEventListener('focus', () => { vorhin = document.activeElement; });
document.addEventListener('focusin', (e) => {
  const zurueck = e.target === vorhin;
  vorhin = null;
  if (zurueck) return;
  const i = kap.findIndex((k) => k.el.contains(e.target)),
    da = i >= 0 && A.regie?.quer && e.target.matches(':focus-visible');
  for (const k of kap) if (k.hol && k.hol !== k.frage) k.hol = null;
  if (!da) return;
  if (e.target.closest('.text')) {
    kap[i].hol = e.target;
    A.schmutz = true;
  }
  if (kap[i].te < 0.5 && nacheinander.z !== i) zuKapitel(i, false); /* schmal: der Browser holt das Element selbst ins Bild (scroll-padding) */
});
// Tasten zum Halten (Zeiger + Tastatur)
for (const b of $$('[data-halt]')) {
  const k = kap.find((x) => x.el.contains(b)), sag = (an) => {
    if (b.an === an) return;
    b.an = an;
    b.classList.toggle('gedrueckt', an);
    A.beruehrt();
    k.o?.halt?.(b.dataset.halt, an, b);
  };
  b.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    b.setPointerCapture(e.pointerId);
    sag(true);
  });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) b.addEventListener(n, () => sag(false));
  b.addEventListener('keydown', (e) => {
    if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
      e.preventDefault();
      sag(true);
    }
  });
  b.addEventListener('keyup', (e) => {
    if (e.key === ' ' || e.key === 'Enter') sag(false);
  });
  b.addEventListener('contextmenu', (e) => e.preventDefault());
}
addEventListener('pointermove', (e) => {
  const m = A.maus;
  m.ex = e.clientX;
  m.ey = e.clientY;
  m.x = e.clientX / innerWidth * 2 - 1;
  m.y = e.clientY / innerHeight * 2 - 1;
  m.da = e.pointerType !== 'touch';
  m.auf = !!e.target.closest?.('.text a,.text button,.kopf,.leiste,.zoomleiste,.klappe,dialog');
  m.griff = !!e.target.closest?.('.griff');
  m.t = A.zeit;
}, { passive: true });
addEventListener('pointerdown', (e) => {
  A.maus.unten = true;
  A.maus.ex = e.clientX;
  A.maus.ey = e.clientY;
}, { passive: true });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => {
  A.maus.unten = false;
}, { passive: true });

// ── Ansicht drehen: auf freier Fläche ziehen oder Pfeil links/rechts ──
let zug = null;
const aufBuehne = (e, ausser = 'button') => {
  const R = A.regie;
  return R && !RUHIG &&
    !e.target.closest?.(ausser + ',a,input,label,dialog,.kopf,.leiste,.zoomleiste,.klappe,.text.da,.kap .text:not(.live *)') &&
    (R.quer ? e.clientX > R.frei.x - 24 : e.clientY < R.Hv);
}, frei = (e) => aufBuehne(e) && !kap[A.regie.akt].ohneDreh, zugAus = (e) => {
  if (!zug) return;
  const R = A.regie, z = zug, o = kap[R.akt].o;
  zug = null;
  R.zieht = false;
  W.classList.remove('dreht');
  if (e?.type !== 'pointerup') return;
  if (!z.los) o?.klick?.(e);
  else if (!A.pause && performance.now() - z.zeit < 60) R.schwung = klemm(z.tempo, -3.2, 3.2);
};
addEventListener('pointerdown', (e) => {
  if (e.button || !e.isPrimary || !frei(e)) return;
  const R = A.regie;
  zug = {
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    d: R.dSoll,
    n: R.nSoll,
    los: false,
    zeit: performance.now(),
    tempo: 0
  };
  R.schwung = 0;
}, { passive: true });
addEventListener('pointermove', (e) => {
  if (!zug && e.pointerType !== 'touch') {
    const o = kap[A.regie?.akt]?.o;
    if (o?.ueber) W.classList.toggle('zeigt', !!frei(e) && o.ueber(e));
  }
  if (!zug || e.pointerId !== zug.id) return;
  const dx = e.clientX - zug.x, dy = e.clientY - zug.y, R = A.regie;
  if (!zug.los) {
    if (Math.hypot(dx, dy) < 5) return;
    zug.los = R.zieht = true;
    W.classList.add('dreht');
  }
  if (!A.pause) A.beruehrt();
  const jetzt = performance.now(), v = zug.d - dx * 0.0046;
  if (jetzt > zug.zeit) zug.tempo += ((v - R.dSoll) / (jetzt - zug.zeit) * 1000 - zug.tempo) * 0.45;
  zug.zeit = jetzt;
  R.dSoll = v;
  if (e.pointerType !== 'touch') R.nSoll = zug.n + dy * 0.0036;
}, { passive: true });
for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, zugAus, { passive: true });

// ── Kamera verschieben: rechte Maustaste auf der Bühne halten und ziehen, auch auf den Griffen im Bild ──
let schub = null, schubEnde = -1e3;
const schubAus = (e) => {
  if (!schub) return;
  schub = null;
  schubEnde = e.timeStamp;
  A.regie.zieht = false;
  A.schmutz = true;
  W.classList.remove('dreht');
};
addEventListener('pointerdown', (e) => {
  if (e.button !== 2 || !aufBuehne(e, 'button:not(.griff)')) return;
  schub = { id: e.pointerId, x: e.clientX, y: e.clientY, los: false };
  A.regie.schwung = 0;
}, { passive: true });
addEventListener('pointermove', (e) => {
  if (e.pointerId !== schub?.id) return;
  if (!(e.buttons & 2)) return schubAus(e); // Loslassen verpasst (außerhalb des Fensters, zweite Taste)
  const dx = e.clientX - schub.x, dy = e.clientY - schub.y;
  if (!schub.los) {
    if (Math.hypot(dx, dy) < 3) return;
    schub.los = A.regie.zieht = true;
    W.classList.add('dreht');
  }
  schub.x = e.clientX;
  schub.y = e.clientY;
  if (!A.pause) A.beruehrt();
  A.regie.schiebe(dx, dy);
}, { passive: true });
for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, schubAus, { passive: true });
/* Das Kontextmenü käme beim Drücken (Linux, macOS) oder beim Loslassen (Windows) dazwischen; neben der Bühne öffnet es wie gewohnt */
addEventListener('contextmenu', (e) => { if (zug || schub || e.timeStamp - schubEnde < 400) e.preventDefault(); });
addEventListener('keydown', (e) => {
  if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey ||
    RUHIG ||
    !A.regie ||
    e.target.closest?.('button,input,dialog,a'))
    return;
  A.regie.dSoll += e.key === 'ArrowLeft' ? -0.16 : 0.16;
  A.schmutz = true;
});

// ── Kapitel wechseln: Mausrad, Zeitband, Bild auf/ab · Zoomen: Leiste rechts, Mausrad mit Umschalttaste, zwei Finger, Pfeil hoch/runter, + und − ──
const zoome = (d, eng) => {
  A.regie.zoome(d, eng);
  A.schmutz = true;
  if (!A.pause) A.beruehrt();
};
const rolle = new Rolle();
/** Text, der höher ist als das Fenster und unter dem Finger liegt */
const langerText = (e) => {
  const k = kap[A.regie.akt];
  return k.ueber > 0 && e.target.closest?.('.text') === k.text ? k : null;
};
addEventListener('wheel', (e) => {
  const R = A.regie;
  if (!R || !W.classList.contains('live') || e.ctrlKey || e.target.closest?.('dialog')) return;
  if (!R.quer && e.clientY > R.Hv) return; /* schmal: Text unter der Bühne scrollt normal */
  e.preventDefault();
  /* Mit Umschalttaste melden Browser das Rad als waagrecht */
  const dy = (e.shiftKey && !e.deltaY ? e.deltaX : e.deltaY) * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? innerHeight : 1);
  if (!R.quer || e.shiftKey) {
    zoome(klemm(dy / 100, -3, 3) * RASTE);
    return;
  }
  if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
  const k = kap[R.akt], tu = rolle.dazu(dy, e.timeStamp, R.unterwegs(), (d) => k.ueber > 0 && (d > 0 ? (k.schub || 0) < k.ueber - 1 : k.schub > 1));
  if (tu === 'text') {
    k.schub = klemm((k.schub || 0) + dy, 0, k.ueber);
    k.hol = null;
    A.schmutz = true;
  } else if (tu) blaettern(tu);
}, { passive: false });
/* Zwei Finger: Abstand = Zoom. Ein Finger auf einem zu hohen Text schiebt ihn */
const finger = new Map();
let spanne = 0;
const abstandFinger = () => {
  const [a, b] = [...finger.values()];
  return Math.hypot(a.x - b.x, a.y - b.y);
};
addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'touch' || !A.regie || (!A.regie.quer && e.clientY > A.regie.Hv)) return; // schmal: Der Text darunter gehört dem Browser
  finger.set(e.pointerId, { x: e.clientX, y: e.clientY, text: A.regie.quer ? langerText(e) : null });
  if (finger.size === 2) {
    spanne = abstandFinger();
    zugAus();
  }
}, { passive: true });
addEventListener('pointermove', (e) => {
  const f = finger.get(e.pointerId);
  if (!f) return;
  const dy = e.clientY - f.y;
  f.x = e.clientX;
  f.y = e.clientY;
  if (finger.size === 2 && spanne) {
    const s = abstandFinger();
    if (s > 10) zoome(Math.log(spanne / s), true);
    spanne = s;
  } else if (f.text) {
    f.text.lauf = f.text.schub = klemm((f.text.schub || 0) - dy, 0, f.text.ueber);
    A.schmutz = true;
  }
}, { passive: true });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, (e) => {
  finger.delete(e.pointerId);
  spanne = 0;
}, { passive: true });
/** d Kapitel vor oder zurück; Nachbarn mit sichtbarer Fahrt, weiter weg mit Schnitt */
const blaettern = (d) => {
  const von = A.sprung ?? A.regie.weiter?.i ?? A.regie.akt, i = klemm(von + d, 0, kap.length - 1); // A.sprung: Ziel einer Abblende, die gerade läuft
  if (i === von) return;
  zuKapitel(i, Math.abs(d) < 2);
  history.replaceState(null, '', i ? '#' + kap[i].id : location.pathname + location.search);
};
addEventListener('keydown', (e) => {
  const R = A.regie;
  if (!R?.quer || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || $('#menue').open) return;
  if (e.target.closest?.('input,textarea,select') || (e.key === ' ' && e.target.closest?.('button,a'))) return;
  const tu = {
    ArrowUp: () => zoome(-RASTE), ArrowDown: () => zoome(RASTE), '+': () => zoome(-RASTE), '-': () => zoome(RASTE),
    PageDown: () => blaettern(1), PageUp: () => blaettern(-1), ' ': () => blaettern(e.shiftKey ? -1 : 1),
    Home: () => zuKapitel(0, false), End: () => zuKapitel(kap.length - 1, false)
  }[e.key];
  if (!tu) return;
  e.preventDefault();
  tu();
});
/* Escape: weg vom vergrößerten Bildschirm */
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || e.defaultPrevented || !A.regie?.nah || $('#menue').open) return;
  A.regie.vorFlaeche(null);
  A.schmutz = true;
});
/* Doppelklick auf die freie Fläche: Ansicht zurück */
addEventListener('dblclick', (e) => {
  if (!A.regie || RUHIG || !frei(e)) return;
  A.regie.heim();
  A.schmutz = true;
});

// ── Zeitband, Menü ──
const menue = $('#menue'), band = A.band = new Zeitband(A, kap, (d) => blaettern(d)), leiste = new Zoomleiste(A, zoome), klappe = new Klappe(A), mehr = A.mehr = new Mehr(A),
  nacheinander = A.nacheinander = new Nacheinander(A);
$('#kapitelknopf').addEventListener('click', () => {
  menue.showModal();
  $(`#menue a[href="#${kap[A.regie?.akt || 0].id}"]`)?.focus();
});
menue.addEventListener('click', (e) => {
  if (e.target === menue) menue.close();
});
/** Name im Browser-Tab, im Verlauf und in Lesezeichen: ab dem zweiten Kapitel mit dessen Namen */
const titel = (i) => (i ? `${band.name(i).replace(/\u2060/g, '')} · UX Robot` : T(W.dataset.titelDe, W.dataset.titelEn));
$('.sprung').addEventListener('click', (e) => { if (insKapitel(A)) e.preventDefault(); });
beiSprache(() => { document.title = titel(A.regie?.akt || 0); });
let gezeigt;
/** Rahmen der Seite (Schleier, Zeitband, Titel) auf das Kapitel stellen, dessen Text gerade steht (js/nacheinander.js) */
const zeigeAktiv = (i) => {
  gezeigt = i;
  W.dataset.kapitel = kap[i].id;
  W.toggleAttribute('data-form', !!kap[i].el.dataset.form);
  if (kap[i].el.dataset.form) W.dataset.form = kap[i].el.dataset.form; // Halle oder Szene: Text auf eigener Fläche, kein Schleier
  band.zeige(i);
  $('.sprung').href = '#' + kap[i].id;
  document.title = titel(i);
  for (const a of $$('#menue .mliste a')) {
    if (a.hash === '#' + kap[i].id) a.setAttribute('aria-current', 'step');
    else a.removeAttribute('aria-current');
  }
};
const schleier = $('.schleier'), wegBalken = $('.kopf .weg');
let dicht = 0, wegWert = '';
const leuchte = () => {
  /* ganz nah oder nach links geschoben ragt das Gerät hinter den Text: Schleier dichter */
  const n = A.regie.quer ? Math.round(Math.max(klemm(-(A.regie.zoom + A.regie.idle.ln) / 0.5), A.regie.links || 0, A.regie.kap[A.akt]?.dicht ?? 0) * 50) / 50 : 0;
  if (n !== dicht) schleier.style.setProperty('--dicht', dicht = n);
};
zeigeAktiv(0);

// ── Werteanzeige ──
const wx = $('#w-x'), wy = $('#w-y'), wz = $('#w-z'), wzust = $('#w-zustand'), hud = $('.werte');
let hudT = 0, hudS = '';
function werte(dt) {
  hudT -= dt;
  if (hudT > 0) return;
  hudT = 0.08;
  const F = A.F, mm = (v) => String(Math.round(v * 1000) || 0).replace('-', '−');
  wx.textContent = mm(F.p.x);
  wy.textContent = mm(F.p.y);
  wz.textContent = mm(F.p.z);
  const s = F.stopp ? 'stopp' : F.v > 0.006 || Math.abs(F.zw - F.w) > 0.02 ? 'faehrt' : 'bereit';
  if (s + istEn() !== hudS) {
    hudS = s + istEn();
    hud.dataset.zustand = s;
    wzust.textContent = { stopp: 'E-STOP', faehrt: T('Fährt', 'Moving'), bereit: T('Bereit', 'Ready') }[s];
  }
}

// ── Start ──
/* Bilder und Figur: Ein Netzaussetzer darf kein Kapitel kosten (Gerätedateien: modell.js) */
const einmal = THREE.Loader.prototype.loadAsync;
THREE.Loader.prototype.loadAsync = function(...x) { return nochmal(() => einmal.apply(this, x)); };
const neuMessen = () => {
  if (A.aus) return;
  const c = $('#buehne'), r = c.parentElement.getBoundingClientRect(), R = A.regie, quer = R.quer, i = R.weiter?.i ?? R.akt ?? 0, u = R.unterwegs() ? 0.3 : kap[i].u || 0;
  R.messen();
  /* Handy oder Tablet gedreht: Alle Texte sind anders hoch, dieselbe Scrollhöhe läge in einem anderen Kapitel */
  if (A.gestartet && A.breite !== innerWidth && !(quer && R.quer)) {
    if (R.quer) R.halte(i, u);
    else {
      R.weiter = null;
      scrollTo({ top: R.ruhe(i, u), behavior: 'instant' });
    }
    R.sollY = null;
    R.g = R.soll();
  }
  A.breite = innerWidth;
  A.dpr = Math.min(devicePixelRatio || 1, 2) * A.feinheit;
  const px = r.width * r.height * A.dpr * A.dpr, max = 5.2e6 * ((G.max ?? A.B.guete) > 1 ? 1 : 0.4); // Handy: weniger Bildpunkte
  if (px > max) A.dpr *= Math.sqrt(max / px);
  A.B.masse(Math.round(r.width), Math.round(r.height), A.dpr);
  fadenBild.uBild.value.set(r.width, r.height);
  A.schmutz = true;
};
A.feinheit = 1;
A.lade = {};
/** Was ein Kapitel beim Bauen in die Szene hängt, bleibt unsichtbar, bis es fertig ist (sonst blitzt es im laufenden Kapitel auf) */
const halte = () => {
  const B = A.B, O = [B.S, B.dinge, B.buehne, B.ring, ...B.plaetze], neu = [], add = THREE.Object3D.prototype.add;
  A.arm.traverse((o) => O.push(o));
  for (const h of O) h.add = function(...x) {
    for (const o of x) {
      neu.push([o, o.visible]);
      o.visible = false;
    }
    return add.apply(this, x);
  };
  return {
    neu,
    los(da) {
      for (const h of O) delete h.add;
      for (const [o, s] of neu) o.visible = da && s;
    }
  };
};
/** Großes Kapitel (vorab): seine Dateien kommen neben der Warteschlange, sobald es höchstens drei Kapitel vor dem Besucher liegt oder direkt hinter ihm; weiter hinten brächte das Laden nur die Fahrt zum Stocken */
const holeVorab = (k) => (k.holt ||= k.vorab(A).then(() => { k.geholt = true; }, (e) => { k.geholt = e; }));
const inNaehe = () => {
  const hier = A.sprung ?? A.regie.akt;
  for (const k of kap) if (k.vorab && !k.holt && k.i - hier < 4 && k.i - hier > -2) holeVorab(k).then(() => { if (A.alles) baue(k); });
};
/** Kapitel i vorbereiten (einmal, nacheinander); Fehler betreffen nur dieses Kapitel */
const baue = (k) => (k.bauen ||= (async () => {
  if (k.vorab) await holeVorab(k);
  const H = halte();
  try {
    if (k.geholt instanceof Error) throw k.geholt;
    A.imBau = k;
    const v = k.bau ? k.bau(A, k) : {};
    A.imBau = null;
    const o = await v;
    k.neu = H.neu.map((x) => x[0]);
    await A.B.waerme(k.neu);
    await A.welten?.lichtkarten();
    const sichtbar = A.gestartet && A.regie.akt === k.i && !RUHIG && A.sprung == null;
    if (sichtbar) {
      /* Das Kapitel steht schon im Bild (Sprung während des Ladens): einblenden statt aufspringen */
      W.classList.add('schnitt', 'geschnitten');
      await pausiere(150);
    }
    H.los(true);
    if (sichtbar && A.sprung == null) { // ein Klick während der Pause hat schon einen neuen Sprung geplant: der blendet selbst auf
      requestAnimationFrame(() => W.classList.remove('schnitt'));
      clearTimeout(A.schnitt);
      A.schnitt = setTimeout(() => W.classList.remove('geschnitten'), 800);
    }
    o.bild?.({ x: -1, u: 0, e: 0, te: 0, aktiv: false, dt: 0, t: A.zeit });
    k.o = o;
  } catch (e) {
    console.error(k.id, e);
    H.los(false);
    A.fehler.push(k.id + ': ' + (e.stack || e));
    k.o = {};
  }
})());
/** Grafikspeicher ging verloren (Treiber, Ruhezustand): Lichtkarten und Programme neu anlegen, bevor sie gebraucht werden */
async function nachVerlust() {
  for (const w of A.welten?.liste?.values() || []) w.karte = null;
  const dort = A.feld?.e > 0; // Steht der Besucher gerade im Feld, kommt sein Boden zuerst, sonst bliebe er über zehn Sekunden dunkel
  if (dort) await A.feld.nachVerlust();
  for (const k of kap) if (k.neu) await A.B.waerme(k.neu);
  await A.welten?.lichtkarten();
  if (!dort) await A.feld?.nachVerlust();
}
const LADEZEIT = 30000; // ms ab dem Beginn des Films, er selbst braucht rund 15 s
/** Ladebildschirm (css/laden.css): Solange er steht, gehen Rad, Tasten und Finger nicht an die Seite darunter */
const sperre = () => {
  const zu = new AbortController(), hinten = [...document.body.children].filter((e) => !e.matches('.laden, script'));
  for (const e of hinten) e.inert = true;
  for (const n of ['wheel', 'touchmove', 'keydown', 'pointerdown', 'pointermove']) {
    addEventListener(n, (e) => {
      e.stopPropagation();
      if (n === 'wheel' && !e.ctrlKey && !e.target.closest?.('.laden')) e.preventDefault();
    }, { capture: true, passive: false, signal: zu.signal });
  }
  return () => {
    zu.abort();
    for (const e of hinten) e.inert = false;
  };
};
const ladefilm = new Ladefilm($('.laden-bahn')), ladeliste = new Ladeliste($('.laden'), ladefilm), uebergang = A.uebergang = new Uebergang(A, ladefilm), geladen = (k) => ladeliste.geladen(k), GROB = matchMedia('(pointer: coarse)').matches;
/** Nach Abstürzen schaltet Chrome die Grafik ab, dann gibt es keinen Kontext: gleich die Standbilder zeigen statt erst den Ladebildschirm */
const kann3d = () => {
  const gl = window.WebGL2RenderingContext && document.createElement('canvas').getContext('webgl2');
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return !!gl;
};
async function start() {
  const geht = kann3d();
  /* Erst der ruhige Auftakt: Texte, Film und Shader-Vorrat. Danach bewegt sich der Roboterarm, und nichts hält ihn mehr auf */
  if (geht) await ladeliste.auftakt(new Vorrat(W.dataset.vorrat, GROB ? '1' : '3'), () => A.eilig);
  const flaeche = $('#buehne');
  let B;
  try {
    if (!geht) throw new Error('WebGL 2 fehlt');
    B = A.B = new Buehne(flaeche, GROB ? 1 : 3);
  } catch (e) {
    console.warn(e);
    ohne3d();
    return;
  }
  // erst nach der Bühne anmelden: three.js und das Umgebungslicht müssen vor nachVerlust() wieder stehen, sonst bleibt der Arm in den Szenen schwarz
  for (const n of ['webglcontextlost', 'webglcontextrestored']) flaeche.addEventListener(n, () => {
    (A.verlust ||= []).push(n.slice(12));
    clearTimeout(A.warteBild);
    if (n.endsWith('restored')) nachVerlust();
    else A.warteBild = setTimeout(ohne3d, 6000); // Der Browser gibt die Grafik nicht zurück: Standbilder statt leerer Bühne
  });
  A.S = B.dinge;
  A.akzent = farbe('akzent');
  A.griffe = new Griffe(A);
  A.schilder = new Schilder(A);
  A.welle = new Welle(A);
  A.regie = new Regie(A, kap);
  W.classList.add('live');
  A.frei = sperre();
  A.pulteWeg = radpulte(neuMessen);
  neuMessen();
  A.regie.g = A.regie.soll();
  A.hell = W.dataset.theme === 'light' ? 1 : 0;
  B.setzeHell(A.hell);
  A.armBau = bauU(-0.01, 0.62, farbe('akzent'));
  A.armBau.uBau.value = 0;
  A.arm = await ladeArm(A.basis, armStoffe({ bau: A.armBau }));
  A.S.add(A.arm);
  uebergang.merke(A.arm);
  A.F = new Fuehrung(A.arm);
  A.halterBau = { ...A.armBau, uBau: { value: 0 } }; // kommt beim Start erst nach dem Arm
  A.halter = await ladeHalter(A.basis, A.arm, A.halterBau);
  A.teile = baueTeile(farbe('akzent'));
  for (const t of Object.values(A.teile)) A.S.add(t.m);
  A.schablone = new Schablone(A);
  await A.schablone.waerme();
  A.auftrag = new Auftrag(A, kap);
  A.weiche = nachbarn(A);
  A.fluss = new Fluss(A);
  A.twin = new Twin(A);
  if (B.guete > 1) A.kegel = kegel(A); // Handy: ein Licht weniger je Bildpunkt
  A.ring = zeigerring(A);
  A.haende = [];
  A.armDa = 0;
  A.ringW = winkelFuer(-0.6);
  B.ring.rotation.z = A.ringW;
  A.ladeKleinLauf = ladeKlein(A).then(() => {
    A.kleinFertig = true;
  }).catch((e) => A.fehler.push(String(e)));
  history.scrollRestoration = 'manual';
  /* „Starten“ führt immer zum Deckblatt (User 2026-12-28), auch wenn die Adresse noch ein Kapitel nennt (neu geladen, kopierter Link) */
  const marke = !!location.hash;
  if (marke) history.replaceState(null, '', location.pathname + location.search);
  if (marke || A.regie.quer) {
    zuKapitel(0, false);
    A.regie.g = A.regie.soll();
  }
  A.regie.schritt(0);
  await atem(B.R);
  if (!A.eilig) await Promise.race([ladefilm.bereit, pausiere(12000)]); // langsames Netz: Die Kapitel warten nicht ewig auf den Film
  ladefilm.los();
  ladeliste.zaehle();
  await baue(kap[A.regie.akt]);
  geladen(kap[A.regie.akt]);
  addEventListener('resize', neuMessen);
  new ResizeObserver(() => {
    clearTimeout(A.rt);
    A.rt = setTimeout(neuMessen, 120);
  }).observe(document.body);
  document.fonts?.ready.then(neuMessen);
  const spalten = new ResizeObserver(() => {
    A.regie.spalten();
    A.schmutz = true;
  });
  for (const t of text) spalten.observe(t);
  /* Erst alles laden, dann starten (User 2026-12-27). Die Bildschleife läuft erst danach: Neben ihr brauchten die Kapitel viermal so lang.
     Den Start löst der Besucher aus (Knopf), damit darf der Browser auch klingen. Dauert es zu lang (langsames Netz), kommt der Knopf
     trotzdem, der Rest lädt nach dem Start im Leerlauf */
  A.starte = () => {
    if (A.laeuft || A.aus) return;
    A.laeuft = true;
    A.frei();
    const schrift = uebergang.beginne();
    requestAnimationFrame(laufe);
    W.classList.add('bereit');
    ladefilm.aus();
    ladeliste.aus();
    if (nacheinander.darf()) nacheinander.anfang(kap[A.regie.akt], schrift);
  };
  const knopf = $('.laden-start'), startklar = () => {
    if (A.laeuft || A.aus || $('.laden').classList.contains('startklar')) return;
    $('.laden').classList.add('startklar');
    ladefilm.startklar();
    addEventListener('keydown', (e) => e.key === 'Tab' && knopf.classList.add('tasten'), true); // der Rahmen für die Tastatur kommt erst, wenn jemand mit Tab wandert
    knopf.focus({ preventScroll: true }); // Eingabetaste startet
  };
  knopf.addEventListener('click', () => {
    const klingt = ton.wecke(), klick = () => klingt && ton.spiel('klick', { laut: 0.8 }), weg = ladefilm.druecke(knopf, klick);
    if (weg) {
      uebergang.vorlauf(schritt);
      return weg.then(A.starte);
    }
    if (!knopf.classList.contains('getippt')) klick();
    A.starte();
  });
  setTimeout(startklar, LADEZEIT);
  // vom aktuellen Kapitel aus vorwärts
  const ruhe = () => new Promise(
    (r) => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 700 }) : setTimeout(r, 60))
  );
  for (let n = 1; n < kap.length + 1; n++) {
    await (A.laeuft ? ruhe() : pausiere(0)); // die Pause lässt den Ladebildschirm zeichnen
    const offen = kap.filter((k) => !k.o && (!k.vorab || k.geholt));
    if (!offen.length) break;
    const a = A.regie.akt;
    offen.sort((x, y) => (x.i < a ? x.i + 100 : x.i) - (y.i < a ? y.i + 100 : y.i));
    await baue(offen[0]);
    geladen(offen[0]);
    A.schmutz = true;
  }
  A.alles = true;
  ladefilm.zeige();
  await ladeliste.gezeigt;
  $('.laden').classList.add('voll');
  ladeliste.voll();
  await uebergang.waerme(schritt);
  startklar();
}

/** Kein 3D möglich: Text und Standbilder bleiben, Bedienelemente ohne Wirkung werden abgeschaltet */
function ohne3d() {
  const hier = A.regie && A.gestartet ? kap[A.regie.akt] : null;
  A.anhalten = A.aus = true;
  A.frei?.();
  if (A.regie) A.regie.quer = false; // Rad, Tasten und Finger gehören wieder dem Browser
  W.classList.remove('live', 'bereit', 'fuehrt', 'schnitt', 'geschnitten', 'ruht', 'estop', 'zeigt');
  W.classList.add('ohne3d');
  A.pulteWeg?.();
  $$('img[data-src]').forEach((i) => {
    i.src = i.dataset.src;
    i.removeAttribute('data-src');
  });
  $$('main button').forEach((b) => {
    b.disabled = true;
  });
  for (const t of $$('.text')) t.removeAttribute('style');
  (hier ?? kap.find((k) => '#' + k.id === location.hash))?.el.prepend($('.aus3d')); // Hinweis dort, wo der Besucher gerade liest
  if (hier?.i) hier.el.scrollIntoView();
}

// ── Bildschleife ──
let vor = 0, zeiten = [];
function laufe(ms) {
  requestAnimationFrame(laufe);
  if (document.hidden || A.B.R.getContext().isContextLost()) {
    vor = ms;
    return;
  }
  const roh = (ms - vor) / 1000;
  vor = ms;
  const dt = Math.min(roh, 0.05);
  if (A.anhalten) return;
  inNaehe();
  if (RUHIG || A.pause) return standbild(dt);
  guete(roh); /* vor dem Zeichnen: ein Größenwechsel leert die Bühne */
  schritt(dt);
}
/** Reduzierte Bewegung (Systemeinstellung) oder „Bewegung anhalten“: Jedes Kapitel steht als fertiges Bild; Scrollen und Drehen gehen weiter, eine Bedienung lässt Arm und Anzeige einige Sekunden laufen */
let standKap = -1;
A.wach = A.hand = 0;
A.schmutz = true;
function standbild(dt) {
  A.wach = Math.max(0, A.wach - dt);
  if (A.wach > 0 || (A.F.plan && A.zeit < A.hand)) {
    schritt(dt);
    return;
  }
  const R = A.regie,
    bewegt = Math.abs(R.soll() - R.g) > 1e-4 || A.hell !== (W.dataset.theme === 'light' ? 1 : 0) || R.zieht ||
      Math.abs(R.dSoll - R.dreh) + Math.abs(R.nSoll - R.neig) + Math.abs(R.zSoll - R.zoom) + R.vSoll.distanceTo(R.versatz) > 3e-3 || Math.abs(+!!R.nah - R.nahK) > 1e-3 || !!R.start || R.rollt;
  if (A.schmutz || bewegt) {
    A.schmutz = false;
    schritt(RUHIG || !bewegt ? 1e-3 : dt);
    if (!RUHIG) return;
  }
  const n = kap[A.akt];
  if (n?.o && standKap !== n.i) {
    standKap = n.i;
    A.hand = 0;
    for (let i = 0; i < 80; i++) schritt(1 / 30, i === 79);
  }
}
const steht = () => RUHIG || A.pause, wecke = (s) => { A.wach = Math.max(A.wach, s); };
for (const n of ['pointerdown', 'pointerup', 'click', 'keydown', 'input', 'resize']) addEventListener(n, (e) => {
  const z = e.target instanceof Element ? e.target : null;
  if (!steht() || z?.closest('[data-ruhe]')) return;
  const bedient = n === 'keydown'
    ? (e.key !== 'Tab' && z?.closest('.griff, .text input')) ||
    (/^(Enter| )$/.test(e.key) && z?.closest('.text button')) ||
    (kap[A.akt]?.id === 'ui' && /^(t|r|g|enter|escape|delete)$/i.test(e.key))
    : z?.closest('.griff, .text button, .text input');
  if (!bedient) {
    A.schmutz = true;
    return;
  }
  wecke(9);
  A.hand = A.zeit + 24;
}, { passive: true });
addEventListener('pointermove', () => { if (steht() && kap[A.akt]?.zeiger) wecke(2.2); }, { passive: true });
for (const b of $$('[data-ruhe]')) b.addEventListener('click', () => {
  A.pause = !A.pause;
  A.wach = A.hand = 0;
  standKap = A.akt;
  A.schmutz = true;
  W.classList.toggle('ruht', A.pause);
});
function schritt(dt, zeichne = true) {
  A.zeit += dt;
  stoffUni.uZeit.value = A.zeit;
  const { B, F, regie: R } = A, ziel = W.dataset.theme === 'light' ? 1 : 0;
  if (A.hell !== ziel) {
    const d = RUHIG ? 1 : dt / 0.8;
    A.hell = ziel > A.hell ? Math.min(ziel, A.hell + d) : Math.max(ziel, A.hell - d);
    B.setzeHell(A.hell);
  }
  const schaltet = A.hell !== ziel; // Hell/Dunkel hat seinen eigenen Verlauf
  R.schritt(dt);
  if (R.akt !== A.akt) {
    const v = kap[A.akt], n = kap[R.akt];
    v?.o?.aus?.(n);
    A.akt = R.akt;
    if (A.gestartet) history.replaceState(null, '', R.akt ? '#' + n.id : location.pathname + location.search);
    A.gestartet = true;
    F.abbruch();
    if (F.stopp && !n.haeltStopp) A.stopp(false);
    F.achse = null;
    F.eigen = null;
    F.unten = null;
    F.faktor = 1;
    F.tempo = 0.3;
    A.neuAn = true;
  }
  nacheinander.takt(dt);
  if (nacheinander.z !== gezeigt) zeigeAktiv(nacheinander.z);
  const n = kap[A.akt];
  if (A.neuAn && n.o) {
    A.neuAn = false;
    A.letzte = A.zeit - 3;
    ordne(n.o.teile);
    n.o.an?.();
  }
  A.armDa = RUHIG || uebergang.steht ? 1 : Math.min(1, A.armDa + dt / 1.7);
  A.armBau.uBau.value = A.armDa * (A.armWeg ? 0 : 1);
  A.arm.visible = !A.armWeg;
  R.kamera(dt);
  uebergang.kamera(); /* vor den Kapiteln: Was an der Kamera hängt (MR-Brille, Schallringe), stünde sonst ein Bild zurück und zitterte bei jeder Bewegung */
  for (const k of kap) {
    const sicht = k.e > 0.001 || k.sah;
    if (k.o?.bild && sicht) try {
      k.o.bild({ x: k.x, u: k.u, e: k.e, te: k.te, aktiv: k.i === A.akt, dt: k.e > 0.001 ? dt : 9, t: A.zeit });
    } catch (f) {
      console.error(k.id, f);
      A.fehler.push(k.id + ': ' + (f.stack || f));
      k.o.bild = null;
      if (k.o.gruppe) k.o.gruppe.visible = false;
    }
    k.sah = k.e > 0.001;
  }
  A.welten?.bild(dt);
  if (A.immer) for (const f of A.immer) f(dt);
  A.kegel?.(dt);
  B.lichtNach(RUHIG || schaltet ? 0 : dt);
  A.welle.bild();
  if (!n.o?.fuehrt) ruhelage(dt);
  uebergang.arm(dt);
  F.schritt(dt);
  n.o?.nachArm?.(dt);
  try {
    A.person?.bild(dt);
  } catch (f) {
    A.fehler.push('person: ' + (f.stack || f));
    A.person = null;
  }
  for (const t of Object.values(A.teile)) t.schritt(dt, unter(t, Object.values(A.teile)));
  A.schablone.bild(dt);
  A.auftrag.bild(dt);
  // Ring + kleine Geräte
  let rw = null;
  for (const k of kap) if (k.ring != null) {
    if (k.s <= R.g + 0.001 || rw == null) {
      const nx = kap.slice(k.i + 1).find((q) => q.ring != null),
        a = winkelFuer(typeof k.ring === 'function' ? k.ring(k.u) : k.ring);
      rw = a;
      if (nx) {
        const t = stufe(R.g, nx.s - R.ringVor, nx.s + 0.17);
        rw = a + (winkelFuer(typeof nx.ring === 'function' ? nx.ring(0) : nx.ring) - a) * t;
      }
    }
  }
  A.ringW = rw ?? A.ringW;
  B.ring.rotation.z = A.ringW;
  const ks = kap.find((k) => k.kleinAb);
  const kz = ks && ks.e > 0 ? 1 : ks && R.g > ks.s ? 1 : 0;
  /* Kreisflächen nur dort, wo die Steuerungskomponenten darauf stehen (User 2026-12-26); sonst ist der Ring glatt */
  const kreise = nach(A.kreise ?? 0, kz && !n.ohneKlein ? 1 : 0, 5, dt);
  if (kreise !== A.kreise) {
    A.kreise = Math.abs(kreise - Math.round(kreise)) < 0.002 ? Math.round(kreise) : kreise;
    for (const { userData: { kreis } } of B.plaetze) {
      kreis.visible = A.kreise > 0;
      kreis.scale.set(A.kreise || 1, A.kreise || 1, 1);
    }
  }
  A.weiche();
  A.klein.forEach((o, i) => {
    if (!o.g) return;
    if (R.quer) {
      const x = A.griffe.px(B.plaetze[i].getWorldPosition(tv)).x;
      o.imText = x < R.frei.x + (o.imText ? 24 : -8);
    } else o.imText = false;
    const s = kz * (o.soll ?? 1) * (n.ohneKlein || o.weicht || (o.imText && !n.kleinAb) ? 0 : 1);
    o.verz = s
      ? Math.min(1, (o.verz || 0) + dt * 2.4 / (1 + (A.kleinWelle ? i * 0.25 : 0)))
      : Math.max(0, (o.verz || 0) - dt * 3.2);
    if (o.verz !== o.k) {
      o.k = o.verz;
      o.bau.uBau.value = o.k;
      o.g.visible = o.k > 0.002;
      if (o.schirm) {
        o.schirm.visible = o.k > 0.6;
        o.schirm.material.color.setScalar(stufe(o.k, 0.6, 1));
      }
    }
  });
  A.alarm = nach(A.alarm, F.stopp ? 1 : 0, 14, dt);
  setzeAlarm(A.alarm < 0.004 ? 0 : A.alarm);
  B.nach.rot = A.alarm;
  A.halterBau.uBau.value = Math.min(A.armBau.uBau.value, uebergang.halter);
  A.halter.folge();
  A.fluss.bild(dt);
  B.ring.updateMatrixWorld();
  if (R.quer) kap.forEach((k, i) => {
    const t = text[i], q = devicePixelRatio || 1, p = k.tt > 0 ? Math.round(R.pan(k, dt) * q) / q + R.daneben(k) : 0;
    if (Math.abs((t.tt ?? -1) - k.tt) > 0.003 || (t.tt !== k.tt && (k.tt === 0 || k.tt === 1)) || p !== t.pan || t.greifbar !== k.greifbar) {
      t.tt = k.tt;
      t.pan = p;
      t.greifbar = k.greifbar;
      t.style.opacity = k.tt.toFixed(3);
      t.style.translate = `0 ${-p.toFixed(2)}px`;
      t.classList.toggle('da', k.greifbar);
      if (k.leiste ??= $('.wegband, .blattgrund', k.el)) {
        k.leiste.style.opacity = t.style.opacity;
        k.leiste.style.visibility = k.tt > 0.01 ? '' : 'hidden';
      }
    }
  });
  else if (A.warQuer) for (const t of text) {
    t.style.opacity = t.style.translate = '';
    t.tt = -1;
    t.classList.add('da');
  }
  A.warQuer = R.quer;
  /* nur am Balken selbst: am Wurzelelement gesetzt, rechnet der Browser je Bild die Stile der ganzen Seite neu (15 ms) */
  const wg = (R.g / R.ende).toFixed(4);
  if (wg !== wegWert) wegBalken.style.setProperty('--weg', wegWert = wg);
  werte(dt);
  leuchte();
  band.bild(dt);
  leiste.bild();
  klappe.bild();
  mehr.bild();
  A.griffe.bild();
  A.schilder.bild();
  A.ring(dt);
  for (const h of A.haende) h.stoff.uniforms.uHell.value = A.hell;
  if (!zeichne) return;
  const feld = A.feld;
  if (!feld?.kapitel || !feld.welle(feld.kapitel)) {
    A.twin.rendere();
    A.B.zeichne(A.zeit);
    uebergang.male();
  }
  feld?.zeichne();
}
const ruhelage = () => {
  const F = A.F;
  if (F.plan) return;
  F.folge(
    tv.set(
      HEIM.x + Math.sin(A.zeit * 0.5) * 0.02,
      Math.sin(A.zeit * 0.31) * 0.05,
      HEIM.z + Math.sin(A.zeit * 0.43) * 0.015
    ),
    0
  );
}, tv = new THREE.Vector3();
/** Teile der Grundszene anordnen: {blau:[x,y,w,z?], …}; fehlende verschwinden */
function ordne(o = {}) {
  const F = A.F;
  if (F.teil) F.loese();
  for (const [n, t] of Object.entries(A.teile)) o[n] ? t.nach(...o[n]) : t.weg();
}
A.ordne = ordne;
A.stopp = (an) => {
  A.F.stopp = an;
  W.classList.toggle('estop', an);
};
A.pruefeKlein = () => A.kleinFertig;
/** Bildrate halten: erst Tiefenunschärfe, dann Spiegel, zuletzt Feinheit: Schrift auf den Bildschirmen und Kanten bleiben scharf.
 *  Macht weniger Feinheit das Bild nicht schneller, bremst etwas anderes: Dann gilt gleich wieder die volle. Läuft es nach einem Rückgang wieder flüssig, geht es stufenweise hoch
 *  (nach jedem Rückfall wartet der nächste Versuch doppelt so lange). Hilft auch die kleinste Stufe nicht, bremst entweder der
 *  Bildschirmtakt (30 Hz, Energiesparen; alle Bilder gleich lang): Dann gilt wieder die volle Qualität. Oder andere Programme
 *  belasten den Rechner (Bilder ungleich lang): Dann bleibt eine mittlere Stufe mit voller Feinheit, nach einer Minute wird neu gemessen. */
const STUFEN = [[1, 3], [1, 2], [1, 1], [0.86, 1], [0.74, 1]],
  VOLL = 2, // letzte Stufe mit voller Feinheit
  G = { stufe: 0, vorher: 0, pause: 30, seit: 0, warten: 8, hoch: false, erst: 0, ruhe: 0 };
function setzeStufe(i) {
  const B = A.B;
  G.max ??= B.guete;
  G.stufe = i;
  G.seit = A.zeit;
  A.feinheit = STUFEN[i][0];
  B.guete = Math.min(G.max, STUFEN[i][1]);
  B.nach.dof = B.guete > 2;
  neuMessen();
}
function guete(dt) {
  if (dt > 0.2) return;
  zeiten.push(dt);
  if (zeiten.length < 50) return;
  const mittel = zeiten.reduce((a, b) => a + b) / 50,
    m = zeiten.sort((a, b) => a - b)[25],
    takt = zeiten[5] > m * 0.9 && zeiten[44] < m * 1.1; /* Median: einzelne Aussetzer beim Laden kosten keine Schärfe */
  zeiten = [];
  if (A.festeGuete || A.zeit < 4 || A.zeit < G.ruhe) return;
  if (m > (A.alles ? 0.0245 : 0.045)) { // beim Laden stockt es kurz: Dafür die Schärfe nicht hin und her schalten
    if (G.stufe > VOLL && m > G.vorher * 0.9) {
      G.ruhe = A.zeit + (G.pause = Math.min(600, G.pause * 2));
      setzeStufe(VOLL);
      return;
    }
    if (G.stufe === STUFEN.length - 1) {
      if (A.alles && m > G.erst * 0.85) {
        A.festeGuete = takt;
        G.ruhe = A.zeit + 60;
        setzeStufe(takt ? 0 : 1);
      }
      return;
    }
    G.vorher = m;
    if (!G.stufe) G.erst = m;
    if (G.hoch) {
      G.hoch = false;
      G.warten = Math.min(240, G.warten * 2);
    }
    setzeStufe(Math.min(STUFEN.length - 1, G.stufe + (m > 0.034 ? 2 : 1)));
  } else if (G.stufe && mittel < 0.0185 && A.alles && A.zeit - G.seit > G.warten) {
    G.hoch = true;
    setzeStufe(G.stufe - 1);
  }
}
A.stufe = G;

// ── Zugriff für Prüfwerkzeuge ──
window.A = A;
window.__zu = (id, u = 0.4) => {
  const i = kap.findIndex((k) => k.id === id);
  A.direkt = true; // ohne Einblenden (js/nacheinander.js), bis wieder jemand blättert
  if (A.regie.quer) A.regie.halte(i, u);
  else scrollTo({ top: A.regie.ruhe(i, u), behavior: 'instant' });
  A.regie.g = A.regie.soll();
  A.schmutz = true;
};
/** Stelle x (Bildschirmhöhen ab Kapitelanfang) einstellen */
window.__bei = (id, x) => {
  const R = A.regie, k = R.kap.find((q) => q.id === id);
  A.direkt = true;
  if (R.quer) R.stelle(k.s + x);
  else scrollTo({ top: R.anfang + (k.s + x) * R.H, behavior: 'instant' });
  R.g = R.soll();
  A.schmutz = true;
};
/** Ein Schritt ohne Bild (2 statt 10 bis 20 ms). Was sonst beim Zeichnen mitläuft, rechnet er trotzdem: Lage aller Teile im Raum, onBeforeRender der Netze, Kameras der kleinen Fenster */
const ohneBild = (dt) => {
  schritt(dt, false);
  const { S, K, R } = A.B, F = A.fenster, render = R.render, lage = (s, k) => { s.updateMatrixWorld(); k.updateMatrixWorld(); };
  lage(S, K);
  S.traverseVisible((o) => { if (Object.hasOwn(o, 'onBeforeRender')) o.onBeforeRender(R, S, K, o.geometry, o.material, null); });
  if (!F) return;
  R.render = lage;
  try {
    F.vorher(klemm(A.zeit - F.zeit, 0, 0.1));
  } finally {
    R.render = render;
  }
  F.zeit = A.zeit;
  for (const f of F.liste) f.fertig = false;   // das nächste Bild zeichnet jedes Fenster neu
};
/** n Schritte rechnen, nur der letzte zeichnet. alle = true: jeder, false: keiner. Feld und Gesamtübersicht zeichnen immer: Sie rechnen dabei selbst weiter */
window.__schritt = (n = 1, dt = 1 / 60, alle = null) => {
  for (let i = 1; i <= n; i++) alle ?? (i === n || A.feld?.e > 0 || !!A.B.davor) ? schritt(dt) : ohneBild(dt);
};
/** Für Tests und Aufnahmen: fertig geladen; drückt dann auch „Starten“ */
window.__fertig = () => {
  A.eilig = true;
  if (A.alles && !A.laeuft) {
    A.direkt = true;
    A.starte();
  }
  return !!A.alles && document.fonts.status === 'loaded';
};
window.__kap = () => kap.map((k) => ({ id: k.id, s: k.s, L: k.L, da: !!k.o }));
start().catch((e) => {
  A.fehler.push(String(e.stack || e));
  console.error(e);
  ohne3d();
});
