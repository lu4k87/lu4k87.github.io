// Film folgt der Scrollposition: Ziel aus dem Scrollstand, Kamera läuft weich gefedert nach.
(() => {
  const film = document.querySelector('.film'), video = film.querySelector('video'), bild = film.querySelector('.bild');
  const beats = [...film.querySelectorAll('.beat')], head = document.querySelector('.head');
  const still = matchMedia('(prefers-reduced-motion: reduce)'), hochkant = matchMedia('(max-aspect-ratio: 4/5)');
  const FILME = { // Pfade relativ zu dieser Datei; hoch = eigener Flug fürs Handy, klein = gleiche Bilder für kleinere Bildschirme und Datensparen
    quer: ['media/flug-quer.mp4', 'media/flug-quer.json'], klein: ['media/flug-quer-klein.mp4', 'media/flug-quer.json'], hoch: ['media/flug-hoch.mp4', 'media/flug-hoch.json'],
  };
  const hier = document.currentScript.src, RATE = 32; // Bilder je Sekunde in den MP4-Dateien
  const wahl = () => FILME[hochkant.matches ? 'hoch' : innerWidth * devicePixelRatio > 1700 && !navigator.connection?.saveData ? 'quer' : 'klein'].map(p => new URL(p, hier).href);
  let band = null, fertigGeladen = still.matches, versuche = 0, lauf = 0;

  const ersatz = mp4 => fetch(mp4).then(r => r.ok ? r.blob() : Promise.reject(r.status)).then(b => { video.src = URL.createObjectURL(b); }); // ganz laden: Springen braucht dann keinen Server mit Teilabruf
  const starten = async () => {
    const [mp4, posen] = wahl(), ich = ++lauf;
    band?.ende(); band = null; bild.classList.remove('band', 'ersatz');
    while (window.filmband && versuche++ < 4) { // reißt die Grafikverbindung ab, wird sie auf einer frischen Fläche neu aufgebaut
      const alt = bild.querySelector('canvas'), c = alt.cloneNode(); delete c.dataset.verloren; alt.replaceWith(c);
      const b = await filmband(c, mp4, posen).catch(() => null);
      if (ich !== lauf) return b?.ende();
      if (b && !b.kaputt) { band = b; b.bereit(anstossen); return messen(); }
      if (!c.dataset.verloren) break;
    }
    return ersatz(mp4);
  };
  const laden = () => starten().catch(() => {}).finally(() => { fertigGeladen = true; }); // ohne Film bleibt das Standbild

  if (still.matches) { // ohne Bewegung: ein Standbild, die drei Stärken stehen vollständig darunter
    const r = document.createElement('div'); r.className = 'ruhe';
    r.append(...beats.slice(1)); film.after(r);
  } else {
    laden(); hochkant.addEventListener('change', () => { versuche = 0; laden(); }); // Handy gedreht: anderer Film
    video.addEventListener('loadeddata', () => { bild.classList.add('ersatz'); messen(); });
  }

  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  const FENSTER = [[-1, 0, .13, .2], [.25, .32, .44, .5], [.52, .59, .69, .75], [.78, .85, 2, 3]]; // Text: ein, voll, voll, aus
  const FEDER = 6.5; // je Sekunde; kleiner = weicher und träger
  let ziel = 0, ist = -1, tempo = 0, zuletzt = 0, laeuft = false, scharf = false;

  function anstossen() { if (!laeuft) { laeuft = true; zuletzt = 0; requestAnimationFrame(zeichnen); } }
  function messen() {
    const r = film.getBoundingClientRect();
    ziel = clamp(-r.top / Math.max(1, r.height - innerHeight));
    if (band) ziel = Math.round(ziel * (band.n - 1)) / (band.n - 1); // in Ruhe steht immer ein echtes, scharfes Filmbild
    head.classList.toggle('fest', r.bottom < innerHeight * .5);
    anstossen();
  }
  function zeichnen(zeit) {
    const dt = Math.min(.05, zuletzt ? (zeit - zuletzt) / 1000 : 1 / 60); zuletzt = zeit;
    if (ist < 0 || still.matches) { ist = ziel; tempo = 0; }
    // kritisch gedämpfte Feder, exakt gelöst: gleiches Gefühl bei 60 und 144 Hz, kein Überschwingen
    const x = ist - ziel, q = tempo + FEDER * x, e = Math.exp(-FEDER * dt);
    ist = ziel + (x + q * dt) * e; tempo = (tempo - FEDER * q * dt) * e;
    if (Math.abs(ziel - ist) < .00005 && Math.abs(tempo) < .0005) { ist = ziel; tempo = 0; }
    if (band?.kaputt) laden();
    if (band) {
      scharf = band.zeichne(ist * (band.n - 1));
      if (scharf) bild.classList.add('band');
    } else {
      const soll = (Math.round(ist * (video.duration * RATE - 1)) + .5) / RATE; // Mitte des Filmbilds, sonst zeigt das Video ein bis zwei Bilder daneben
      if (video.duration && !video.seeking && Math.abs(video.currentTime - soll) > .012) video.currentTime = soll;
      scharf = !video.seeking && (!video.duration || Math.abs(video.currentTime - soll) <= .012);
    }
    film.style.setProperty('--p', ist.toFixed(4));
    if (!still.matches) beats.forEach((b, i) => {
      const [a, c, d, f] = FENSTER[i], ein = smooth(a, c, ist), o = Math.min(ein, 1 - smooth(d, f, ist));
      b.style.setProperty('--o', o.toFixed(3)); b.style.setProperty('--dir', ein < 1 ? 1 : -1); b.classList.toggle('on', o > .01);
    });
    else { beats[0].style.setProperty('--o', 1); beats[0].classList.add('on'); }
    if (ist === ziel && scharf) laeuft = false; else requestAnimationFrame(zeichnen);
  }
  addEventListener('scroll', messen, { passive: true }); addEventListener('resize', messen);
  document.fonts?.ready.then(messen); messen();
  window.filmFertig = () => fertigGeladen && !laeuft && scharf; window.__scharf = () => scharf; window.filmTechnik = () => (band ? 'band ' : 'video ') + wahl()[0].split('/').pop(); // nur für Tests
})();
