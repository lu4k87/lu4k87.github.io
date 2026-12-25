// Klänge der Kapitel Sprachsteuerung (gesprochener Befehl, Ansage, Fahrgeräusch) und Eye-Tracking (Rückfrage vor dem Greifen). Es klingt nur, was jemand anklickt.
const MERK = 'ux_ton', roh = new Map();
let AC = null, summe = null, wort = null, feld = null;
const lies = () => { try { return localStorage.getItem(MERK) !== '0'; } catch { return true; } };
export const ton = {
  an: lies(),
  laufend: new Set(),
  /** Dateien vorab holen und entpacken; braucht noch keine Bedienung */
  lade(basis, namen) {
    const O = window.OfflineAudioContext && new OfflineAudioContext(1, 1, 44100);
    if (!O) return;
    for (const n of namen) if (!roh.has(n)) {
      const x = { da: null };
      roh.set(n, x);
      x.warte = fetch(basis + 'ton/' + n + '.mp3').then((r) => {
        if (!r.ok) throw new Error(r.status);
        return r.arrayBuffer();
      }).then((b) => O.decodeAudioData(b)).then((b) => (x.da = b)).catch(() => null);
    }
  },
  schalte(an) {
    this.an = an;
    try { localStorage.setItem(MERK, an ? '1' : '0'); } catch { /* ohne Speicher gilt es für diesen Besuch */ }
    if (!an) this.still();
  },
  /** im Klick aufrufen: erst danach darf der Browser klingen */
  wecke() {
    if (!this.an) return false;
    if (!AC) {
      const K = window.AudioContext;
      if (!K) return false;
      AC = new K();
      summe = new DynamicsCompressorNode(AC, { threshold: -12, ratio: 4 });
      wort = new AnalyserNode(AC, { fftSize: 1024, smoothingTimeConstant: 0 });
      feld = new Float32Array(wort.fftSize);
      summe.connect(AC.destination);
      wort.connect(summe);
    }
    if (AC.state === 'suspended') AC.resume();
    return true;
  },
  /** liefert die Dauer in s oder 0, wenn nichts klingt */
  spiel(n, { laut = 1, nach = 0, sprache = false, schleife = false } = {}) {
    const b = this.an && AC && roh.get(n)?.da;
    if (!b) return 0;
    const q = new AudioBufferSourceNode(AC, { buffer: b, loop: schleife }), g = new GainNode(AC, { gain: laut }), x = { q, g, n };
    q.connect(g).connect(sprache ? wort : summe);
    q.start(AC.currentTime + nach);
    this.laufend.add(x);
    q.onended = () => this.laufend.delete(x);
    return b.duration;
  },
  /** einen Klang (oder alle) weich beenden */
  still(n) {
    for (const x of this.laufend) if (!n || x.n === n) {
      x.g.gain.setTargetAtTime(0, AC.currentTime, 0.05);
      try { x.q.stop(AC.currentTime + 0.25); } catch { /* war noch nicht gestartet */ }
    }
  },
  spielt(n) { return [...this.laufend].some((x) => x.n === n); },
  /** Lautstärke der Stimme gerade eben, 0…1 */
  pegel() {
    if (!wort) return 0;
    wort.getFloatTimeDomainData(feld);
    let s = 0;
    for (const v of feld) s += v * v;
    return Math.min(1, Math.sqrt(s / feld.length) * 6);
  }
};
document.addEventListener('visibilitychange', () => { if (document.hidden) ton.still(); });
