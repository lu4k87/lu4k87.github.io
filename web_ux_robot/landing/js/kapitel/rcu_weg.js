// Der Gang durch UX | Control Interface: je Station, was die Maus tut, welcher aufgezeichnete Zustand folgt und was der Arm dazu macht.
// Bausteine: [Art, Dauer in s, …]. Zustände heißen wie in docs/landing/rcu/zustaende_*.json, Ausschnitte sind [x, y, Breite, Höhe] in Bildpunkten der Oberfläche (1920 × 1080).
const M = (s, d = 0.8) => ['maus', d, s], // Maus fährt zu 'selektor' oder 'selektor|Beschriftung deutsch/englisch'
  K = (z, d = 0.5) => ['klick', d, z], // Klick, danach dieser Zustand
  H = (z, d, v) => ['halt', d, z, v], // Taste halten, der Arm fährt in Richtung v
  W = (d) => ['warte', d],
  Z = (z, d = 0) => ['zustand', d, z],
  A = (a, eng) => ['bild', 0, a, eng], // Ausschnitt heranholen, null = alles · im engen Fenster (js/rcu.js) folgt das Bild darin der Maus, außer eng nennt etwas anderes: anderer Ausschnitt, 'ganz' oder 'szene' (nur die 3D-Ansicht)
  L = (an) => ['leiste', 0, an], // Bereichsleiste mit Namen
  R = (n, d = 0) => ['arm', d, n], // Fahrt des Arms (oberflaeche.js), läuft neben der Maus her
  B = () => ['bis', 0], // erst weiter, wenn der Arm da ist
  T = (d) => ['tippe', d],
  S = () => ['still', 0]; // Standbild für Besucher ohne Bewegung (sonst: der letzte Zustand)
const DOCK = [16, 76, 1130, 944], DOCKARM = [74, 84, 1500, 926];
/** So lange baut sich das Fenster auf, bevor die erste Station beginnt (s) */
export const AUFBAU = 2.6;
/** Jede Station beginnt in der Grundansicht: Sie läuft im Rundgang wie auch einzeln angeklickt */
const WEG = [
  /* Rahmen */
  [A([1000, 0, 920, 430]), M('#hdr-speed-down', 1), K('tempo', 1.1), M('#hdr-btn-control'), K('steuerung', 2.2)],
  [A([240, 0, 900, 500]), M('#hdr-btn-window', 0.9), K('fenster', 0.7), M('#hdr-shot-btn', 0.6), W(0.5), M('#hdr-theme-btn', 0.5), W(1)],
  [A([0, 76, 900, 944]), M('[data-scene=standard]', 0.9), L(true), W(0.5), M('[data-scene=demining]', 1.5), W(0.5), M('[data-task=assist]', 1), W(0.8)],
  /* Digital Twin */
  [A([760, 440, 1000, 580]), M('@rot', 1), K('objektmenue', 0.8), M('.obj-menu-item|Greifen/Grasp', 0.7), W(1.4)],
  [A([540, 76, 820, 480]), M('#btn-layers', 1), K('ebenen', 0.7), M('.layer-tab|Hilfen/Aids', 0.6), W(0.4), M('.layer-tab|Sicherheit/Safety', 0.6), W(1)],
  [M('#btn-planning', 0.8), K('planung', 0), A([560, 76, 840, 740]), W(0.7), M('#btn-scene-confirm-path', 0.6), W(0.5), M('#btn-twin-sandbox', 0.6), W(1)],
  /* Bewegen */
  [A([640, 84, 1264, 800], 'ganz'), M('#btn-arrow-x-plus', 1), H('jog_x', 1.4, [1, 0, 0]), Z('basis', 0.15), M('#btn-arrow-y-plus', 0.6), H('jog_y', 1.4, [0, 1, 0]), Z('basis', 0.15), M('[data-jog="0,0,1,0,0,0"]', 0.7), H('jog_z', 1.2, [0, 0, 1]), Z('basis', 0.5)],
  [A([1180, 300, 740, 710]), M('#jog-grip-toggle', 0.8), K('greifer', 0.6), M('#btn-grip-close', 0.6), K('greifer_zu', 0.9), M('#btn-grip-open', 0.5), K('greifer', 1)],
  /* Aufgaben */
  [A(DOCK), M('[data-task=teach]', 1), L(true), W(0.3), K('teach', 0.9), L(false), W(0.15), S(), M('#btn-seq-play', 0.9), K('teach_frage', 0.6), M('.settings-pill|Abspielen/Play', 0.7), K('teach_lauf0', 0.4), Z('teach_lauf1', 0.3), A(DOCKARM, 'szene'), Z('teach_lauf2'), R('ueber', 1.6), B(), Z('teach_lauf3'), R('nimm', 0.7), Z('teach_lauf4'), R('punkt', 1.8), B(), Z('teach_lauf5', 1), Z('teach_fertig', 1.2)],
  [R('stell'), A(DOCK), M('[data-task=assist]', 0.9), L(true), K('assist', 0.7), L(false), M('#vla-input', 0.8), T(1.5), Z('assist_text', 0.2), M('#btn-vla-send', 0.5), K('assist_denkt', 1), A(DOCK, [16, 76, 660, 470]), Z('assist_plan', 1.6), S(), A(DOCK), M('#btn-vla-execute', 0.8), B(), K('assist_lauf1', 0.2), A(DOCKARM, 'szene'), R('hole', 2.4), B(), Z('assist_lauf2'), R('auf', 2.4), B(), Z('assist_fertig', 1.6)],
  [A(DOCK), M('[data-task=remote]', 0.9), L(true), K('remote', 0.6), L(false), A(DOCKARM), R('zurueck', 0.6), M('.task-win-tab|Gesten/Gest', 0.9), K('remote_gesten', 1.9), B()],
  [A(DOCK), M('[data-task=vision]', 1), R('zurueck'), L(true), K('vision', 0.8), L(false), M('.vis-pick|Würfel/Cube', 0.9), W(2.2), B(), W(0.6), M('.vis-cam-btn|Werkzeug/Tool', 0.8), W(1.2)],
  [A(DOCK), M('[data-task=physics]', 0.9), K('objekte_wahl', 0.6), M('.area-btn|Transform', 0.6), K('objekte', 0.7), M('#tuner-slider-x', 0.8), W(0.6), M('#tuner-slider-z', 0.5), W(0.9)],
  /* Dienste und Hilfe */
  [A([140, 560, 900, 520]), M('#hdr-btn-services', 0.9), K('dienste', 1.3), A([740, 520, 1180, 560]), M('#hdr-btn-conn', 1), K('geraete', 1.8)],
  [A([60, 560, 1860, 520]), M('#btn-console-toggle', 0.8), K('diagnose', 2.6)],
  [A(DOCK), M('#btn-guides', 1), K('anleitungen', 0.8), M('.gd-tile|Roboter steuern/Control', 0.8), W(0.8), M('.gd-tile|Pick', 0.6), W(1)],
  [M('#rail-btn-settings', 0.9), K('einstellungen', 0), A([240, 90, 1440, 976]), W(0.7), M('.settings-nav-item|Gamepad', 0.8), W(0.5), M('.settings-nav-item|Maus/Mouse', 0.5), W(1)],
  [A(null, [900, 0, 1020, 560]), R('kreise'), M('#btn-estop-header', 1.3), K('notaus', 0.8), A(null, 'ganz'), W(1.6), M('#btn-estop-banner-reset', 0.9), K('basis', 0.6), R('heim'), W(1.2)]
];
/** Diese Stationen laufen von selbst, alle anderen auf einen Klick (Wahl des Users 2026-12-28) */
export const VON_SELBST = [0, 6, 8, 9, 11, 17];
/** Bausteine der Stationen wer mit Anfang t und Ende b in Sekunden · S[j] = Anfang der Station wer[j] */
const plan = (wer, t = 0) => {
  const P = [], S = [];
  for (const n of wer) {
    S.push(t);
    for (const [art, d, was, v] of [Z('basis'), L(false), ...WEG[n]]) {
      P.push({ art, t, b: t + d, d, was, v, n });
      t += d;
    }
    t += 0.25;
  }
  return { wer, P, S, ende: t };
};
export const RUNDGANG = plan(VON_SELBST, AUFBAU), EINZELN = WEG.map((_, n) => plan([n]));
/** Sekunde, in der eine Station am meisten zeigt: Standbild für Besucher ohne Bewegung */
export const zeigt = ({ P }) => {
  const s = P.find((x) => x.art === 'still'), e = P.findLast((x) => ['zustand', 'klick', 'halt'].includes(x.art) && x.was !== 'basis');
  return s ? s.t - 0.1 : e ? Math.max(e.b, e.t + 0.3) - 0.1 : P.at(-1).b;
};
/** Zustand → Station: wer selbst bedient, sieht links dieselbe Zeile leuchten */
export const STATION = { tempo: 0, steuerung: 0, fenster: 1, objektmenue: 3, ebenen: 4, planung: 5, jog_x: 6, jog_y: 6, jog_z: 6, greifer: 7, greifer_zu: 7, remote: 10, remote_gesten: 10, vision: 11, objekte_wahl: 12, objekte: 12, ansicht: 3, dienste: 13, geraete: 13, diagnose: 14, anleitungen: 15, einstellungen: 16, notaus: 17 };
/** Was eine Taste tut, wenn der Besucher selbst klickt: [Selektor, Zustand]; steht der Zustand schon, geht es zurück zur Grundansicht */
export const TASTEN = [
  ['.task-win-close, .settings-modal-close, #guides-drawer .is-sq.is-quiet', 'basis'], ['.estop-header-reset', 'basis'], ['#btn-estop-header, #btn-estop', 'notaus'],
  ['#hdr-speed-down', 'tempo'], ['#hdr-speed-up', 'basis'], ['#hdr-btn-control', 'steuerung'], ['#hdr-btn-window', 'fenster'], ['#hdr-btn-settings, #rail-btn-settings, [data-task=settings]', 'einstellungen'],
  ['#btn-layers', 'ebenen'], ['#btn-planning', 'planung'], ['#hdr-btn-services', 'dienste'], ['#hdr-btn-conn', 'geraete'], ['#btn-console-toggle, [data-task=diag]', 'diagnose'], ['#btn-guides, [data-task=guides]', 'anleitungen'],
  ['[data-task=move]', 'basis'], ['[data-task=teach]', 'teach'], ['[data-task=assist]', 'assist'], ['[data-task=remote]', 'remote'], ['[data-task=vision]', 'vision'], ['[data-task=physics]', 'objekte_wahl'], ['[data-task=view]', 'ansicht'],
  ['.area-btn|Transform', 'objekte'], ['.task-win-tab|Gesten/Gest', 'remote_gesten'], ['.task-win-tab|Fern/Remote', 'remote'],
  ['#jog-grip-toggle', 'greifer'], ['#btn-grip-close', 'greifer_zu'], ['#btn-grip-open', 'greifer'], ['#btn-seq-play', 'teach_frage'], ['.settings-pill|Abbrechen/Cancel', 'teach']
];
/** Fahrtasten: Richtung der Spitze */
export const FAHRT = { '#btn-arrow-x-plus': [1, 0, 0], '#btn-arrow-x-minus': [-1, 0, 0], '#btn-arrow-y-plus': [0, 1, 0], '#btn-arrow-y-minus': [0, -1, 0], '[data-jog="0,0,1,0,0,0"]': [0, 0, 1], '[data-jog="0,0,-1,0,0,0"]': [0, 0, -1] };
