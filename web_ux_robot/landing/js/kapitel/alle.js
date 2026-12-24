import { held } from './held.js';
import * as grund from './grund.js';
import { kreis } from './kreis.js';
import { ui, pad } from './steuer1.js';
import * as steuer2 from './steuer2.js';
import * as steuer3 from './steuer3.js';
import * as steuer4 from './steuer4.js';
import { kette, sehen } from './sicher.js';
import { sz_standard, sz_logistik, sz_amr, sz_bau, sz_bar, sz_labor } from './szenen.js';
import { figur, guide } from './mensch.js';
import { schichten } from './schichten.js';
import { apps } from './technik1.js';
import { stapel } from './stapel.js';
import { messen, hardware, ende } from './technik2.js';
export const KAPITEL = {
  held,
  ...grund,
  kreis,
  ui,
  pad,
  ...steuer2,
  ...steuer3,
  ...steuer4,
  kette,
  sehen,
  figur,
  guide,
  sz_standard,
  sz_logistik,
  sz_amr,
  sz_bau,
  sz_bar,
  sz_labor,
  schichten,
  stapel,
  apps,
  messen,
  hardware,
  ende
};
