// Grafikarbeit beim Laden in Häppchen (User 2026-12-31: „die Animation immer sauber läuft und flüssig“): Der Browser gibt auch das Bild über die Grafikkarte aus. Kommt zu viel auf einmal,
// steht der Film im Ladebildschirm. Deshalb folgt auf jedes Häppchen eine Pause, bis die Karte fertig und ein Bild gezeigt ist
const bild = () => new Promise((r) => {
  const t = setTimeout(r, 60); // verdeckter Tab: dort kommt kein Bild
  requestAnimationFrame(() => {
    clearTimeout(t);
    r();
  });
});
/** Wartet, bis die Grafikkarte alles Bisherige erledigt hat, mindestens ein Bild */
export async function atem(R) {
  const gl = R.getContext(), marke = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), bis = performance.now() + 1000;
  gl.flush();
  do await bild(); while (marke && performance.now() < bis && !gl.isContextLost() && gl.getSyncParameter(marke, gl.SYNC_STATUS) !== gl.SIGNALED);
  gl.deleteSync(marke);
}
let kette = Promise.resolve(), last = 0;
/** tu() ausführen, streng nacheinander. gewicht: 1 = so viel verträgt ein Bild; kleinere Schritte teilen sich eines */
export function haeppchen(R, tu, gewicht = 1) {
  const lauf = kette.then(async () => {
    if (last && last + gewicht > 1) {
      last = 0;
      await atem(R);
    }
    last += gewicht;
    return tu();
  });
  kette = lauf.catch(() => { /* der Aufrufer erfährt es, die Reihe geht weiter */ });
  return lauf;
}
/** Bild auf die Grafikkarte legen, bevor es gebraucht wird */
export const hochladen = (R, t) => haeppchen(R, () => R.initTexture(t), (t.image?.width || 0) * (t.image?.height || 0) / 1e6);
