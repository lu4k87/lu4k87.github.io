// AI Dev Workflow: Ablauf in drei Ansichten (Systemkarte · Zeitstrahl · Linienplan) + Rollen-Staffelstab, Umzug von der alten Startseite.
// Eine Uhr je Ansicht, Zustand nur aus seek(t), Layout einmal je Schritt bzw. Größenänderung messen; „Bewegung reduzieren“ = Standbild.
// Daten: comps = [Gruppe, Icon, Name de, Zusatz de, Name en, Zusatz en]; steps.de/en = [Name, Satz, Stopp lang, Stopp kurz],
// steps.w = [Komponente, lang de, kurz de, lang en, kurz en]; r = Rolle (Index in roles).
const FLOW = {
  groups: {
    wer: {"c": "c1", "de": "Wer handelt", "en": "Who acts"},
    wissen: {"c": "c3", "de": "Wissen und Werkzeuge", "en": "Knowledge and tools"},
    abst: {"c": "c4", "de": "Abstimmung", "en": "Coordination"},
    ablage: {"c": "c2", "de": "Ablage – Weg des Stands", "en": "Storage – path of the state"}
  },
  comps: {
    du: ["wer", "user", "Du", "Product Owner – gibt frei", "You", "Product owner – approves"],
    chat: ["wer", "chat", "Chat", "Claude · Codex · Gemini", "Chat", "Claude · Codex · Gemini"],
    regeln: ["wissen", "book", "Regeln + Memory", "RULES.md · AGENTS.md · memory/", "Rules + memory", "RULES.md · AGENTS.md · memory/"],
    skills: ["wissen", "spark", "Skills", "Anleitung je Thema", "Skills", "Guide per topic"],
    agenten: ["wissen", "bot", "Agenten", "Helfer mit eigenem Auftrag", "Agents", "Helpers with their own task"],
    tools: ["wissen", "tool", "Tools", "Skripte in tools/ + bin/", "Tools", "Scripts in tools/ + bin/"],
    hooks: ["wissen", "bolt", "Hooks", "Skripte, die von selbst laufen", "Hooks", "Scripts that run on their own"],
    claims: ["abst", "flag", "Claims", "wer bearbeitet welche Datei", "Claims", "who edits which file"],
    aufgaben: ["abst", "list", "Aufgaben", "TODOS.md · Übergabe-Zettel · Postfach", "Tasks", "TODOS.md · handoff notes · mailbox"],
    dateien: ["ablage", "doc", "Lokale Dateien", "Arbeitsordner auf dem Rechner", "Local files", "Working folder on the computer"],
    lrepo: ["ablage", "git", "Lokales Repo", "Git auf dem Rechner", "Local repo", "Git on the computer"],
    orepo: ["ablage", "github", "Online-Repo", "GitHub", "Online repo", "GitHub"],
    grepo: ["ablage", "box", "Globales Repo", "ai_dev_workflow_global – für alle Projekte", "Global repo", "ai_dev_workflow_global – for all projects"],
    prepo: ["ablage", "folders", "Projekt-Repos", "dev_ws · __project_*", "Project repos", "dev_ws · __project_*"],
    rechner: ["ablage", "laptop", "Andere Rechner", "Labor · Home-PC · Laptop", "Other computers", "Lab · home PC · laptop"],
    seite: ["ablage", "globe", "Webseite", "lu4k87.github.io", "Website", "lu4k87.github.io"]
  },
  roles: {
    de: ["Organizer", "Fachrolle", "Prüfer", "Synchronizer"],
    en: ["Organizer", "Specialist", "Reviewer", "Synchronizer"]
  },
  steps: [
    { r: 0, de: ["Auftrag", "Du nennst die Aufgabe – der Chat startet mit frischem Stand.", "Freigaben gibt nur der User, in diesem Chat.", "nur User gibt frei"],
      en: ["Request", "You state the task – the chat starts from a fresh state.", "Only the user approves, in this chat.", "only user approves"],
      w: [
        ["du", "schreibt die Aufgabe – Text, Bild oder Link", "Aufgabe nennen", "writes the task – text, image or link", "state task"],
        ["hooks", "Pull vor jeder Anfrage, Lagebild", "Pull + Lagebild", "pull before every request, situation report", "pull + report"],
        ["orepo", "liefert den Stand anderer Chats und Rechner", "Stand holen", "provides the state of other chats and computers", "fetch state"],
        ["grepo", "Regeln, Memory, Skills per Fast-Forward aktuell", "Regeln, Skills", "rules, memory, skills fast-forwarded", "rules, skills"],
        ["prepo", "dev_ws + aktives Projekt aktuell", "Projekt aktuell", "dev_ws + active project up to date", "project current"],
        ["regeln", "Regeln + Memory-Index geladen", "geladen", "rules + memory index loaded", "loaded"],
        ["claims", "Lagebild zeigt fremde Claims", "fremde Claims", "situation report shows claims of others", "others' claims"],
        ["chat", "Organizer liest Lagebild und Postfach", "Organizer", "organizer reads situation report and mailbox", "Organizer"],
        ["skills", "answer-page – festes Antwortformat", "answer-page", "answer-page – fixed answer format", "answer-page"]
      ] },
    { r: 0, de: ["Plan", "Der Organizer schätzt den Aufwand, wählt Fachrolle und Prüfstufe.", "Unklar → Rückfrage statt raten · neue UI erst als Vorschau.", "unklar → fragen"],
      en: ["Plan", "The organizer estimates the effort, picks specialist role and check level.", "Unclear → ask instead of guessing · new UI first as a preview.", "unclear → ask"],
      w: [
        ["chat", "Organizer: Aufwand, Fachrolle, Prüfstufe", "Organizer plant", "organizer: effort, specialist role, check level", "Organizer plans"],
        ["skills", "Finder-Tabelle → Skill zum Thema", "Finder → Skill", "finder table → skill for the topic", "finder → skill"],
        ["hooks", "chat_length_hint erinnert an Skills", "chat_length_hint", "chat_length_hint suggests skills", "chat_length_hint"],
        ["agenten", "ws-explorer für breite Suche", "ws-explorer", "ws-explorer for broad searches", "ws-explorer"],
        ["aufgaben", "TODOS.md – nur Status ändern", "TODOS-Status", "TODOS.md – change status only", "TODOS status"],
        ["tools", "Vorschau mit build.py", "build.py", "preview with build.py", "build.py"],
        ["dateien", "Vorschau-Seite in der Schatzkammer", "Vorschau", "preview page in the treasury", "preview"],
        ["du", "beantwortet Fragen, nimmt Vorschau ab", "Vorschau abnehmen", "answers questions, approves the preview", "approve preview"]
      ] },
    { r: 1, de: ["Umsetzung", "Die Fachrolle ändert den kleinsten Teil am richtigen Ort.", "Datei eines anderen Chats → erst abstimmen, nie überschreiben.", "fremde Datei"],
      en: ["Implementation", "The specialist changes the smallest part in the right place.", "File of another chat → coordinate first, never overwrite.", "other chat's file"],
      w: [
        ["chat", "Designer · Entwickler · Redakteur", "Fachrolle", "designer · developer · editor", "specialist"],
        ["skills", "Skill zum Thema, root-cause bei Bugs", "Skill zum Thema", "skill for the topic, root-cause for bugs", "topic skill"],
        ["claims", "todo_claim_hook trägt jede Datei ein", "Datei eintragen", "todo_claim_hook registers every file", "register file"],
        ["orepo", "Claim als Git-Ref sofort gepusht", "Claim-Ref", "claim pushed as Git ref at once", "claim ref"],
        ["agenten", "ws-worker für klar umrissene Änderungen", "ws-worker", "ws-worker for well-defined changes", "ws-worker"],
        ["hooks", "pre_tool_guard + post_edit_check", "Guard, Edit-Check", "pre_tool_guard + post_edit_check", "guard, edit check"],
        ["dateien", "Code, Doku, UI – nur eigene Dateien", "Dateien ändern", "code, docs, UI – own files only", "change files"]
      ] },
    { r: 2, de: ["Prüfung", "Der Prüfer belegt den Stand – nach der letzten Änderung, kein „sollte gehen“.", "Prüfung rot → zurück zu Schritt 3, kein „fertig“.", "rot → zurück zu 3"],
      en: ["Check", "The reviewer proves the state – after the last change, no “should work”.", "Check red → back to step 3, no “done”.", "red → back to 3"],
      w: [
        ["chat", "Prüfer: Definition of Done nach Prüfstufe", "Prüfer", "reviewer: definition of done by check level", "Reviewer"],
        ["skills", "test-isolated", "test-isolated", "test-isolated", "test-isolated"],
        ["tools", "ui_new_code_checker.py, pytest", "Checker, pytest", "ui_new_code_checker.py, pytest", "checker, pytest"],
        ["agenten", "test-runner · ui-verifier · safety-reviewer (Projekte: web-test-runner · web-ui-verifier · security-reviewer)", "test-runner …", "test-runner · ui-verifier · safety-reviewer (projects: web-test-runner · web-ui-verifier · security-reviewer)", "test-runner …"],
        ["dateien", "Tests und Screenshots auf diesem Stand", "Tests, Bilder", "tests and screenshots on this state", "tests, images"],
        ["hooks", "pre-commit: Tests, Begriffe, Format", "pre-commit", "pre-commit: tests, terms, format", "pre-commit"]
      ] },
    { r: 3, de: ["Abschluss", "Der Synchronizer committet, pusht und antwortet im festen Format.", "Nie --force, nie fremde Änderungen mitcommitten.", "nie --force"],
      en: ["Finish", "The synchronizer commits, pushes and answers in the fixed format.", "Never --force, never commit changes of other chats.", "never --force"],
      w: [
        ["chat", "Synchronizer: Commit + Push", "Synchronizer", "synchronizer: commit + push", "Synchronizer"],
        ["skills", "commit – im Stil des Repos", "commit", "commit – in the style of the repo", "commit"],
        ["lrepo", "Commit – nur eigene, geprüfte Dateien", "Commit", "commit – own, checked files only", "commit"],
        ["prepo", "Projektarbeit ins Projekt-Repo", "Projekt-Commit", "project work into the project repo", "project commit"],
        ["grepo", "Werkzeug-Änderung: eigener Commit", "Werkzeug-Commit", "tooling change: own commit", "tooling commit"],
        ["orepo", "Push", "Push", "push", "push"],
        ["claims", "Claim gelöscht", "Claim gelöscht", "claim removed", "claim removed"],
        ["aufgaben", "offener Rest → Übergabe-Zettel", "Übergabe-Zettel", "open rest → handoff note", "handoff note"],
        ["hooks", "format_check prüft die Antwort", "format_check", "format_check checks the answer", "format_check"],
        ["du", "liest Ergebnis, Prüfung, Status", "Ergebnis lesen", "reads result, checks, status", "read result"]
      ] },
    { r: null, de: ["Verteilung", "Git-Hooks verteilen den Stand – ganz ohne Chat.", "Repos bleiben privat, wenn nicht ausdrücklich öffentlich.", "Repos privat"],
      en: ["Distribution", "Git hooks distribute the state – without any chat.", "Repos stay private unless explicitly public.", "repos private"],
      w: [
        ["hooks", "pre-push → pages_hook.sh, chat_sync", "pre-push, sync", "pre-push → pages_hook.sh, chat_sync", "pre-push, sync"],
        ["tools", "publish_pages.py baut die Seiten", "publish_pages", "publish_pages.py builds the pages", "publish_pages"],
        ["seite", "zeigt den neuen Stand", "neu gebaut", "shows the new state", "rebuilt"],
        ["rechner", "holen den Stand per ws_sync.sh", "ws_sync.sh", "fetch the state via ws_sync.sh", "ws_sync.sh"],
        ["du", "nutzt Seite und Projekte", "Seite nutzen", "uses page and projects", "use page"]
      ] }
  ],
  ui: {
    de: {"step": "Schritt", "stop": "Stopp", "play": "Abspielen", "pause": "Pause", "loop": "dann wieder 1", "rail": "Schritte des Ablaufs", "both": "beide Repos liegen lokal und online:", "stopWhen": "Stopp, wenn …", "zWer": "Wer handelt", "zChat": "Chat · Rolle", "zAbst": "Abstimmung", "zWis": "Wissen und Werkzeuge", "zHook": "Automatik", "zAbl": "Ablage – Weg des Stands", "loopB": "Nach Schritt 6 beginnt die nächste Aufgabe wieder bei 1", "loopC": "nächste Aufgabe → wieder Schritt 1", "dot": "Punkt = arbeitet in diesem Schritt", "seg": "dicke Linie = arbeitet über zwei Schritte durch", "hover": "Zeiger auf einen Punkt zeigt die Einzelheit", "mpTitle": "Ablauf einer Aufgabe als Linienplan", "mpDesc": "Jede Komponente ist eine Linie, jeder der sechs Schritte eine Station; ein Punkt zeigt, dass die Komponente in diesem Schritt arbeitet."},
    en: {"step": "Step", "stop": "Stop", "play": "Play", "pause": "Pause", "loop": "then 1 again", "rail": "Steps of the flow", "both": "both repos exist locally and online:", "stopWhen": "Stop when …", "zWer": "Who acts", "zChat": "Chat · role", "zAbst": "Coordination", "zWis": "Knowledge and tools", "zHook": "Automation", "zAbl": "Storage – path of the state", "loopB": "After step 6 the next task starts again at 1", "loopC": "next task → step 1 again", "dot": "dot = works in this step", "seg": "thick line = keeps working across two steps", "hover": "point at a dot for the detail", "mpTitle": "Task flow as a line map", "mpDesc": "Every component is a line, each of the six steps a station; a dot shows that the component works in that step."}
  }
};

(() => {
  const box = document.getElementById('wf-flow');
  if (!box) return;
  const D = FLOW;
  const NS = 'http://www.w3.org/2000/svg';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const en = () => document.documentElement.lang === 'en';
  const ui = k => D.ui[en() ? 'en' : 'de'][k];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const ico = name => `<svg class="ic${/^(github|play|pause)$/.test(name) ? ' fill' : ''}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
  const comp = id => { const c = D.comps[id]; return { icon: c[1], name: en() ? c[4] : c[2], sub: en() ? c[5] : c[3], col: `var(--${D.groups[c[0]].c})` }; };
  const step = i => {
    const s = D.steps[i], L = s[en() ? 'en' : 'de'];
    return { n: L[0], t: L[1], stop: L[2], stopS: L[3], r: s.r, w: s.w.map(w => ({ id: w[0], long: en() ? w[3] : w[1], short: en() ? w[4] : w[2] })) };
  };
  const setBtn = (btn, on) => {   // Abspielen/Pause-Knopf
    btn.setAttribute('aria-pressed', String(on));
    btn.querySelector('span').textContent = ui(on ? 'pause' : 'play');
    btn.querySelector('use').setAttribute('href', on ? '#i-pause' : '#i-play');
  };

  // ---------- Systemkarte: jede Komponente einmal, Auftrags-Paket mit Leuchtspur (svg-path-draw) ----------
  const A = { el: document.getElementById('wf-p-map'), cur: 1, t: 99, plan: null, auto: false, once: false, played: false, raf: 0, last: 0, ro: null };
  const LEAD = .35, SEG = .85, GLOW = .8, TRAIL = 90, HOLD = 1.8;
  A.render = () => {
    const node = id => {
      const c = comp(id);
      const roles = id === 'chat' ? `<span class="wa-roles">${D.roles[en() ? 'en' : 'de'].map((r, i) => `<span data-r="${i}">${esc(r)}</span>`).join('')}</span>` : '';
      return `<div class="wa-n" data-id="${id}" style="--c:${c.col}"><span class="wa-nh">${ico(c.icon)}<strong>${esc(c.name)}</strong><b class="wa-o" aria-hidden="true"></b></span>`
        + `<small class="wa-sub">${esc(c.sub).replace(/([a-z]_)(?=[a-z])/g, '$1<wbr>')}</small><span class="wa-act"></span>${roles}</div>`;
    };
    const zone = (cls, title, inner) => `<div class="wa-z ${cls}" role="group" aria-label="${esc(title)}"><p class="wa-zt" aria-hidden="true">${esc(title)}</p><div class="wa-zb">${inner}</div></div>`;
    const down = `<span class="wa-dn" aria-hidden="true">${ico('down')}</span>`;
    A.el.innerHTML = `<div class="wa-top"><div class="wa-rail" role="group" aria-label="${esc(ui('rail'))}">`
      + D.steps.map((_, i) => `<button type="button" data-s="${i + 1}" aria-pressed="false"><i>${i + 1}</i><span>${esc(step(i).n)}</span></button>`).join('')
      + `<span class="wa-loop">${ico('sync')}<span>${esc(ui('loop'))}</span></span></div>`
      + `<button type="button" class="wf-play" aria-pressed="false">${ico('play')}<span>${esc(ui('play'))}</span></button></div>`
      + `<div class="wa-cap" aria-live="polite"><p class="wa-sum"><b></b> <span></span></p><p class="wa-stop">${ico('stop')}<span></span></p></div>`
      + `<div class="wa-map">`
      + zone('z-du', ui('zWer'), node('du')) + zone('z-chat', ui('zChat'), node('chat'))
      + zone('z-abst', ui('zAbst'), node('claims') + node('aufgaben'))
      + zone('z-wis', ui('zWis'), ['regeln', 'skills', 'agenten', 'tools'].map(node).join(''))
      + zone('z-hook', ui('zHook'), node('hooks'))
      + zone('z-abl', ui('zAbl'), `<div class="wa-pair">${node('grepo')}${node('prepo')}</div><p class="wa-note">${esc(ui('both'))}</p>`
        + `${node('dateien')}${down}${node('lrepo')}${down}${node('orepo')}${down}<div class="wa-pair">${node('rechner')}${node('seite')}</div>`)
      + `</div>`;
    const map = A.el.querySelector('.wa-map');
    const fx = document.createElementNS(NS, 'svg');
    fx.setAttribute('class', 'wa-fx'); fx.setAttribute('aria-hidden', 'true');
    fx.innerHTML = '<path class="wa-route"/><path class="wa-trail"/><circle class="wa-halo" r="15"/><circle class="wa-dot" r="6"/>';
    map.prepend(fx);
    A.map = map; A.fx = fx; [A.route, A.trailEl, A.halo, A.dot] = fx.children;
    A.nodes = Object.fromEntries([...map.querySelectorAll('.wa-n')].map(n => [n.dataset.id, n]));
    A.el.querySelectorAll('.wa-rail button').forEach(b => b.addEventListener('click', () => { A.played = true; A.auto = A.once = false; setBtn(A.btn, false); A.show(+b.dataset.s, 0); A.start(); }));
    A.btn = A.el.querySelector('.wf-play');
    A.btn.addEventListener('click', () => {
      A.played = true;   // selbst gesteuert → kein Auto-Play mehr
      if (A.auto) { A.auto = A.once = false; A.stop(); setBtn(A.btn, false); return; }
      A.auto = true; A.once = false; setBtn(A.btn, true);
      if (A.t >= A.plan.end) A.show(A.cur % 6 + 1, 0);
      A.start();
    });
    if (A.ro) A.ro.disconnect();
    A.ro = new ResizeObserver(() => { A.setup(A.cur); A.seek(A.t); });
    A.ro.observe(map);
    A.show(A.cur, A.t);
  };
  A.setup = n => {   // Layout-Konstanten für Schritt n
    const s = step(n - 1), mr = A.map.getBoundingClientRect(), tmp = document.createElementNS(NS, 'path');
    A.fx.setAttribute('viewBox', `0 0 ${Math.max(1, mr.width)} ${Math.max(1, mr.height)}`);
    const pts = s.w.map(({ id }) => { const r = A.nodes[id].getBoundingClientRect(); return [r.left - mr.left + r.width / 2, r.top - mr.top + r.height / 2]; });
    let d = `M${pts[0][0]} ${pts[0][1]}`; const parts = [d];
    for (let i = 1; i < pts.length; i++) {   // rechtwinklig: erst waagrecht, dann senkrecht, Ecke gerundet
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], dx = x1 - x0, dy = y1 - y0;
      if (Math.abs(dx) < 1 || Math.abs(dy) < 1) d += ` L${x1} ${y1}`;
      else { const r = Math.min(14, Math.abs(dx) / 2, Math.abs(dy) / 2), sx = Math.sign(dx), sy = Math.sign(dy); d += ` L${x1 - sx * r} ${y0} Q${x1} ${y0} ${x1} ${y0 + sy * r} L${x1} ${y1}`; }
      parts.push(d);
    }
    A.route.setAttribute('d', d); A.trailEl.setAttribute('d', d);
    const cum = parts.map(p => { tmp.setAttribute('d', p); return tmp.getTotalLength(); });
    const L = A.route.getTotalLength() || 1, samples = [];
    for (let k = 0; k <= 240; k++) { const q = A.route.getPointAtLength(L * k / 240); samples.push([q.x, q.y]); }
    A.route.style.strokeDasharray = `${L} ${L}`; A.trailEl.style.strokeDasharray = `${TRAIL} ${L + TRAIL}`;
    const at = s.w.map((_, i) => LEAD + i * SEG);
    A.plan = { s, L, cum, samples, at, end: at[at.length - 1] + .45 };
  };
  A.seek = tt => {   // ganzer Zustand nur aus t
    const { s, at, cum, L, samples, end } = A.plan;
    let len = 0;
    for (let i = 0; i < at.length; i++) {
      if (tt >= at[i]) len = cum[i];
      if (i + 1 < at.length && tt > at[i] && tt < at[i + 1]) len = cum[i] + (cum[i + 1] - cum[i]) * ease((tt - at[i]) / SEG);
    }
    const f = Math.max(0, Math.min(1, len / L)) * (samples.length - 1), i0 = Math.floor(f), i1 = Math.min(i0 + 1, samples.length - 1), u = f - i0;
    const x = samples[i0][0] + (samples[i1][0] - samples[i0][0]) * u, y = samples[i0][1] + (samples[i1][1] - samples[i0][1]) * u;
    const vis = tt < LEAD ? tt / LEAD : tt > end ? Math.max(0, 1 - (tt - end) / .5) : 1;
    A.dot.setAttribute('transform', `translate(${x} ${y})`);
    A.halo.setAttribute('transform', `translate(${x} ${y}) scale(${1 + .25 * Math.sin(tt * 7)})`);
    A.dot.style.opacity = vis; A.halo.style.opacity = .22 * vis; A.trailEl.style.opacity = .4 * vis; A.route.style.opacity = .7 * vis;
    A.route.style.strokeDashoffset = L - len;
    A.trailEl.style.strokeDashoffset = -(len - TRAIL);
    const order = Object.fromEntries(s.w.map((w, i) => [w.id, [i, w.long]]));
    for (const [id, el] of Object.entries(A.nodes)) {
      const hit = order[id], on = !!hit && tt >= at[hit[0]];
      el.classList.toggle('on', on);
      el.style.setProperty('--glow', on ? Math.max(0, 1 - (tt - at[hit[0]]) / GLOW).toFixed(3) : 0);
      el.querySelector('.wa-o').textContent = hit ? hit[0] + 1 : '';
      el.querySelector('.wa-act').textContent = hit ? hit[1] : '';
    }
  };
  A.show = (n, t0) => {
    A.cur = n; const s = step(n - 1);
    A.el.querySelectorAll('.wa-rail button').forEach(b => { const k = +b.dataset.s; b.setAttribute('aria-pressed', String(k === n)); b.classList.toggle('done', k < n); });
    A.el.querySelector('.wa-sum b').textContent = `${ui('step')} ${n} · ${s.n}`;
    A.el.querySelector('.wa-sum span').textContent = s.t;
    A.el.querySelector('.wa-stop span').textContent = `${ui('stop')}: ${s.stop}`;
    A.el.querySelectorAll('.wa-roles span').forEach(r => r.classList.toggle('on', +r.dataset.r === s.r));
    A.setup(n);
    A.t = reduce || t0 === undefined ? A.plan.end + 1 : t0;
    A.seek(A.t);
  };
  A.tick = now => {   // die eine Uhr
    const dt = Math.min(.05, (now - (A.last || now)) / 1000); A.last = now;
    A.t += dt; A.seek(A.t);
    if (A.t > A.plan.end + HOLD) {
      if (A.auto && !(A.once && A.cur === 6)) A.show(A.cur % 6 + 1, 0);
      else { A.auto = A.once = false; setBtn(A.btn, false); return A.stop(); }
    }
    A.raf = requestAnimationFrame(A.tick);
  };
  A.start = () => { if (reduce || A.raf) return; A.last = 0; A.raf = requestAnimationFrame(A.tick); };
  A.stop = () => { cancelAnimationFrame(A.raf); A.raf = 0; };
  A.on = () => {};
  A.off = () => { A.stop(); A.auto = A.once = false; if (A.btn) setBtn(A.btn, false); };
  // einmal 1 → 6 abspielen, sobald die Karte erstmals ins Bild kommt; Klick hält an
  new IntersectionObserver(es => {
    if (!es[0].isIntersecting || A.played || reduce || A.el.hidden) return;
    A.played = true; A.auto = A.once = true; setBtn(A.btn, true); A.show(1, 0); A.start();
  }, { threshold: .35 }).observe(A.el);

  // ---------- Zeitstrahl: ein Schritt offen, Weg als nummerierte Kette ----------
  const B = { el: document.getElementById('wf-p-time'), open: 2 };
  B.render = () => {
    const legend = Object.values(D.groups).map(g => `<li style="--c:var(--${g.c})"><i></i>${esc(en() ? g.en : g.de)}</li>`).join('')
      + `<li style="--c:var(--stop)"><i></i>${esc(ui('stop'))}</li>`;
    const items = D.steps.map((_, i) => {
      const s = step(i);
      const icons = s.w.map(w => { const c = comp(w.id); return `<span style="--c:${c.col}" title="${esc(c.name)}">${ico(c.icon)}</span>`; }).join('');
      const chain = s.w.map(w => { const c = comp(w.id); return `<li style="--c:${c.col}"><span class="wb-kh">${ico(c.icon)}<strong>${esc(c.name)}</strong></span><span>${esc(w.long)}</span></li>`; }).join('');
      return `<li class="wb-s"><div class="wb-rail" aria-hidden="true"><span class="wb-n">${i + 1}</span><span class="wb-line"></span></div>`
        + `<details name="wf-time" data-i="${i}"${i === B.open ? ' open' : ''}><summary><span class="wb-h"><b><span class="wf-vh">${esc(ui('step'))} ${i + 1}: </span>${esc(s.n)}</b><span>${esc(s.t)}</span></span>`
        + `<span class="wb-ic" aria-hidden="true">${icons}</span><span class="wb-ch" aria-hidden="true">${ico('chev')}</span></summary>`
        + `<div class="wb-body"><ol class="wb-weg">${chain}<li class="wb-stop">${ico('stop')}<span><strong>${esc(ui('stopWhen'))}</strong>${esc(s.stop)}</span></li></ol></div></details></li>`;
    }).join('');
    B.el.innerHTML = `<ul class="wb-leg">${legend}</ul><ol class="wb">${items}</ol><p class="wb-loop">${ico('sync')}<span>${esc(ui('loopB'))}</span></p>`;
    B.el.querySelectorAll('details').forEach(d => d.addEventListener('toggle', () => { if (d.open) B.open = +d.dataset.i; }));
  };
  B.on = B.off = () => {};

  // ---------- Linienplan: jede Komponente eine Linie, Abspielkopf fährt die Stationen ab (chart-scrub-readout) ----------
  const C = { el: document.getElementById('wf-p-metro'), t: 0, run: !reduce, raf: 0, last: 0, hot: -1, seen: false, io: null };
  const ROWS = [['wer', ['du', 'chat']], ['wissen', ['regeln', 'skills', 'agenten', 'tools', 'hooks']], ['abst', ['claims', 'aufgaben']],
    ['ablage', ['dateien', 'lrepo', 'orepo', 'grepo', 'prepo', 'rechner', 'seite']]];
  const W = 1056, LX = 196, TOP = 96, RH = 40, GH = 34, CW = (W - LX) / 6, SX = i => LX + i * CW + 16, MOVE = .7, STEP = 2.6;
  C.render = () => {
    const act = new Map();
    D.steps.forEach((_, i) => step(i).w.forEach(w => act.set(`${w.id}|${i}`, w)));
    const ys = {}, heads = [], p = [];
    let y = TOP;
    for (const [g, ids] of ROWS) { heads.push([g, y + GH - 10]); y += GH; for (const id of ids) { ys[id] = y + RH / 2; y += RH; } }
    const ystop = y + 34 + RH / 2, H = Math.round(ystop + 30), x1 = SX(0), x6 = SX(5);
    p.push(`<svg class="wc-svg" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="wc-title wc-desc">`,
      `<title id="wc-title">${esc(ui('mpTitle'))}</title><desc id="wc-desc">${esc(ui('mpDesc'))}</desc>`,
      `<defs><marker id="wc-ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="wc-arf"/></marker></defs>`,
      `<path class="wc-loop" d="M${x6 + 20} 66 V 26 Q ${x6 + 20} 18 ${x6 + 12} 18 H ${x1 + 8} Q ${x1} 18 ${x1} 26 V 40" marker-end="url(#wc-ar)"/>`,
      `<text class="wc-ll" x="${(x1 + x6) / 2}" y="12" text-anchor="middle">${esc(ui('loopC'))}</text>`);
    D.steps.forEach((_, i) => {
      const x = SX(i);
      p.push(`<line class="wc-col" x1="${x}" y1="${TOP - 6}" x2="${x}" y2="${ystop}"/>`,
        `<g class="wc-head" data-s="${i}"><circle cx="${x}" cy="62" r="15"/><text class="wc-hn" x="${x}" y="67" text-anchor="middle">${i + 1}</text><text class="wc-ht" x="${x + 24}" y="67">${esc(step(i).n)}</text></g>`);
    });
    p.push(`<g class="wc-phg" aria-hidden="true"><line class="wc-ph" x1="0" y1="${TOP - 6}" x2="0" y2="${ystop + 14}"/></g>`);
    for (const [g, yy] of heads) {
      const c = `var(--${D.groups[g].c})`;
      p.push(`<text class="wc-g" x="0" y="${yy}" style="--c:${c}">${esc((en() ? D.groups[g].en : D.groups[g].de))}</text>`,
        `<line class="wc-gl" x1="0" y1="${yy + 8}" x2="${W}" y2="${yy + 8}" style="--c:${c}"/>`);
    }
    for (const [id, yy] of Object.entries(ys)) {
      const c = comp(id), st = `style="--c:${c.col}"`;
      p.push(`<g ${st}><title>${esc(c.name)} – ${esc(c.sub)}</title><use href="#i-${c.icon}" x="0" y="${yy - 10}" width="20" height="20" class="wc-ic${c.icon === 'github' ? ' fill' : ''}"/><text class="wc-n" x="30" y="${yy + 5}">${esc(c.name)}</text></g>`,
        `<line class="wc-tr" ${st} x1="${LX - 8}" y1="${yy}" x2="${W - 4}" y2="${yy}"/>`);
      for (let i = 0; i < 5; i++) if (act.has(`${id}|${i}`) && act.has(`${id}|${i + 1}`)) p.push(`<line class="wc-seg" ${st} x1="${SX(i)}" y1="${yy}" x2="${SX(i + 1)}" y2="${yy}"/>`);
    }
    for (const [key, w] of act) {
      const [id, i] = key.split('|'), yy = ys[id], x = SX(+i), c = comp(id);
      p.push(`<g style="--c:${c.col}"><title>${esc(ui('step'))} ${+i + 1} · ${esc(c.name)}: ${esc(w.long)}</title><circle class="wc-dot" data-s="${i}" cx="${x}" cy="${yy}" r="8"/><text class="wc-st" x="${x + 10}" y="${yy - 11}">${esc(w.short)}</text></g>`);
    }
    p.push(`<text class="wc-g" x="0" y="${ystop - 30}" style="--c:var(--stop)">${esc(ui('stopWhen'))}</text>`,
      `<line class="wc-gl" x1="0" y1="${ystop - 22}" x2="${W}" y2="${ystop - 22}" style="--c:var(--stop)"/>`);
    D.steps.forEach((_, i) => {
      const s = step(i), x = SX(i);
      p.push(`<g><title>${esc(ui('step'))} ${i + 1}: ${esc(s.stop)}</title><use href="#i-stop" x="${x - 10}" y="${ystop - 10}" width="20" height="20" class="wc-stopi"/><text class="wc-st" x="${x + 14}" y="${ystop + 5}">${esc(s.stopS)}</text></g>`);
    });
    p.push('</svg>');
    C.el.innerHTML = `<div class="wc-scroll">${p.join('')}</div><div class="wc-cap"><button type="button" class="wf-play" aria-pressed="false">${ico('play')}<span>${esc(ui('play'))}</span></button>`
      + `<span><i class="wc-kd"></i>${esc(ui('dot'))}</span><span><i class="wc-ks"></i>${esc(ui('seg'))}</span><span class="wc-hv">${esc(ui('hover'))}</span></div>`;
    C.ph = C.el.querySelector('.wc-phg'); C.dots = [...C.el.querySelectorAll('.wc-dot')]; C.heads = [...C.el.querySelectorAll('.wc-head')];
    C.btn = C.el.querySelector('.wf-play'); C.hot = -1;
    if (reduce) C.ph.style.display = 'none';
    else C.btn.addEventListener('click', () => { C.run = !C.run; C.sync(); });
    C.btn.hidden = reduce;
    C.seek(C.t); C.sync();
  };
  C.seek = tt => {
    const i = Math.floor(tt / STEP) % 6, u = tt % STEP, from = SX((i + 5) % 6);
    C.ph.setAttribute('transform', `translate(${u < MOVE ? from + (SX(i) - from) * ease(u / MOVE) : SX(i)} 0)`);
    const h = u < MOVE ? -1 : i;
    if (h === C.hot) return;
    C.hot = h;
    C.dots.forEach(d => d.classList.toggle('hot', +d.dataset.s === h));
    C.heads.forEach(g => g.classList.toggle('hot', +g.dataset.s === h));
  };
  C.tick = now => { const dt = Math.min(.05, (now - (C.last || now)) / 1000); C.last = now; C.t += dt; C.seek(C.t); C.raf = requestAnimationFrame(C.tick); };
  C.sync = () => {   // Uhr läuft nur sichtbar, im Bild und nicht pausiert
    const go = C.run && !reduce && C.seen && !C.el.hidden;
    if (C.btn) setBtn(C.btn, C.run && !reduce);
    if (go && !C.raf) { C.last = 0; C.raf = requestAnimationFrame(C.tick); }
    if (!go && C.raf) { cancelAnimationFrame(C.raf); C.raf = 0; }
  };
  C.io = new IntersectionObserver(es => { C.seen = es[0].isIntersecting; C.sync(); });
  C.io.observe(C.el);
  C.on = C.off = () => C.sync();

  // ---------- Tabs ----------
  const views = { map: A, time: B, metro: C };
  const tabs = [...box.querySelectorAll('[role="tab"]')];
  const select = (key, focus) => {
    tabs.forEach(t => {
      const on = t.dataset.view === key;
      t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
      if (on && focus) t.focus();
    });
    Object.entries(views).forEach(([k, v]) => (k === key ? v.on : v.off)());
    store('flow_view', key);
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(t.dataset.view));
    t.addEventListener('keydown', e => {
      const k = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (k === undefined) return;
      e.preventDefault(); select(tabs[(k + tabs.length) % tabs.length].dataset.view, true);
    });
  });
  const renderAll = () => Object.values(views).forEach(v => v.render());
  box.hidden = false;
  renderAll();
  const q = new URLSearchParams(location.search).get('wf');
  select(views[q] ? q : views[store('flow_view')] ? store('flow_view') : 'map');
  new MutationObserver(renderAll).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
})();

// Rollen: Staffelstab wandert Organizer → Fachrolle → Prüfer → Synchronizer; eine Uhr, ganzer Zustand nur aus seek(t).
(() => {
  const relay = document.getElementById('xa-relay');
  if (!relay) return;
  const root = document.documentElement, reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = s => relay.querySelector(s), legs = [...relay.querySelectorAll('.xa-leg')], track = $('.xa-track'), pp = $('[data-act="play"]');
  const HOLD = 1.4, MOVE = .4, P = HOLD + MOVE, n = legs.length, end = (n - 1) * P + HOLD, ease = x => 1 - Math.pow(1 - x, 3);
  let t = 0, raf = 0, last = 0, touched = false, cx = legs.map(() => 0);
  const at = () => Math.min(n - 1, Math.floor((t + .02) / P));
  const ui = () => {
    const run = !!raf;
    pp.querySelector('use').setAttribute('href', run ? '#i-pause' : '#i-play');
    pp.setAttribute('aria-label', run ? (root.lang === 'en' ? 'Pause' : 'Anhalten') : (root.lang === 'en' ? 'Play' : 'Abspielen'));
    $('.xa-pos').textContent = `${at() + 1} / ${n}`;
  };
  const seek = to => {
    t = Math.max(0, Math.min(end, to));
    const k = Math.min(n - 1, Math.floor(t / P)), f = t - k * P, mv = k < n - 1 && f > HOLD ? ease((f - HOLD) / MOVE) : 0;
    const x = cx[k] + (k < n - 1 ? (cx[k + 1] - cx[k]) * mv : 0), cur = mv > .5 ? k + 1 : k;
    $('.xa-baton').style.transform = `translateX(${x.toFixed(1)}px)`;
    $('.xa-run').style.transform = `scaleX(${(x / (track.clientWidth || 1)).toFixed(4)})`;
    legs.forEach((l, i) => { l.classList.toggle('on', i === cur); l.classList.toggle('done', i <= cur); });
    ui();
  };
  const tick = now => { const dt = Math.min(.05, (now - (last || now)) / 1000); last = now; raf = t + dt < end ? requestAnimationFrame(tick) : 0; seek(t + dt); };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; ui(); };
  const play = () => { stop(); if (reduce) return seek(end); if (t >= end) t = 0; last = 0; raf = requestAnimationFrame(tick); ui(); };
  const go = i => { touched = true; stop(); seek(Math.max(0, Math.min(n - 1, i)) * P + .01); };
  $('.xa-ctl').addEventListener('click', e => {
    const act = e.target.closest('button')?.dataset.act;
    if (act === 'play') { touched = true; if (raf) stop(); else play(); }
    else if (act) go(at() + (act === 'next' ? 1 : -1));
  });
  legs.forEach((l, i) => l.addEventListener('click', () => go(i)));
  new ResizeObserver(() => {
    const r = track.getBoundingClientRect();
    cx = legs.map(l => { const b = l.getBoundingClientRect(); return b.left + b.width / 2 - r.left; });
    seek(t);
  }).observe(relay);
  new MutationObserver(ui).observe(root, { attributes: true, attributeFilter: ['lang'] });
  if (reduce) return seek(end);
  const io = new IntersectionObserver(es => { if (es[0].isIntersecting) { io.disconnect(); if (!touched) play(); } }, { threshold: .3 });
  io.observe(relay);
})();
