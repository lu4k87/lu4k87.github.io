import { held } from './held.js';
import * as grund from './grund.js';
import { gesamt } from './gesamt.js';
import { deckblatt } from './auftakt.js';
import * as titel from './titel.js';
import { warum } from './warum.js';
import { was } from './was.js';
import { umgebung } from './umgebung.js';
import { ui, pad } from './steuer1.js';
import { rcu } from './oberflaeche.js';
import * as steuer2 from './steuer2.js';
import * as steuer3 from './steuer3.js';
import { vla } from './vla.js';
import { touch, remote } from './steuer4.js';
import { kette } from './kette.js';
import { sehen } from './sicher.js';
import { ueben } from './ueben.js';
import { ausweichen } from './ausweichen.js';
import { sz_standard } from './standard.js';
import { sz_logistik } from './szenen.js';
import { sz_amr } from './fahrt.js';
import { sz_bau } from './bau.js';
import { sz_bar } from './bar.js';
import { sz_labor } from './labor.js';
import { sz_feld } from './raeumen.js';
import { figur } from './mensch.js';
import { guide } from './guide.js';
import { kinematik } from './kinematik.js';
import { schichten } from './schichten.js';
import { apps } from './technik1.js';
import { nexus } from './nexus.js';
import { stapel } from './stapel.js';
import { hardware } from './hardware.js';
import { messen } from './messen.js';
import { ende } from './ende.js';
import { docker } from './docker.js';
import { monitoring, diagnose, evaluierung } from './auswertung.js';
import { angeschlossen } from './leitungen.js';
/** Reihenfolge wie auf dem Ring der Übersicht (tools/landing/texte.py, nr) */
const GERAETE = { ui, pad, ...steuer2, ...steuer3, vla, touch, remote }, RING = ['ui', 'pad', 'geste', 'sprache', 'blick', 'vr', 'mr', 'vla', 'touch', 'remote'];
export const KAPITEL = {
  held,
  ...grund,
  deckblatt,
  ...titel,
  warum,
  was,
  umgebung,
  gesamt,
  uebersicht: angeschlossen(grund.uebersicht),
  rcu,
  ...Object.fromEntries(RING.map((id, i) => [id, angeschlossen(GERAETE[id], i)])),
  kette,
  sehen,
  ueben,
  ausweichen,
  figur,
  guide,
  sz_standard,
  sz_logistik,
  sz_amr,
  sz_bau,
  sz_bar,
  sz_labor,
  sz_feld,
  kinematik,
  schichten,
  stapel,
  apps,
  nexus,
  diagnose,
  docker,
  messen,
  monitoring,
  evaluierung,
  hardware,
  ende
};
