// Arbeiter: übersetzt den Vorrat an Shader-Programmen (js/vorrat.js) in einer eigenen kleinen Bühne. Der Browser merkt sich das Ergebnis, dieselben Programme der Seite sind danach sofort da
let frei = Promise.resolve(), los = null, laeuft = false;
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
self.onmessage = async ({ data }) => {
  if (data === 'halt') {
    frei = new Promise((r) => { los = r; });
    return laeuft || self.postMessage('steht');
  }
  if (data === 'weiter') {
    los?.();
    if (!laeuft) los = null;
    return;
  }
  try {
    const r = await fetch(data.url), { zeilen, saetze, zusatz } = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json(), L = saetze[data.satz] || [],
      gl = new OffscreenCanvas(8, 8).getContext('webgl2', { antialias: false, depth: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true }),
      P = gl.getExtension('KHR_parallel_shader_compile'), text = (q) => q.map((i) => zeilen[i]).join('\n'),
      viele = P && !/OpenGL/i.test(gl.getParameter(gl.RENDERER)) ? 4 : 1, // OpenGL übersetzt auf dem Faden, der auch das Bild ausgibt: eins nach dem anderen, sonst greift „halt“ zu spät
      offen = [], alle = [];
    for (const x of zusatz) gl.getExtension(x); // der Browser merkt sich ein Programm samt den eingeschalteten Erweiterungen: Es müssen dieselben sein wie auf der Seite
    let n = 0;
    laeuft = true;
    const fertig = async () => {
      const p = offen.shift();
      if (P) while (!gl.getProgramParameter(p, P.COMPLETION_STATUS_KHR) && !gl.isContextLost()) await pause(4);
      gl.getProgramParameter(p, gl.LINK_STATUS); // erst damit liegt es sicher im Speicher des Browsers
      self.postMessage({ n: ++n, von: L.length });
    };
    for (const [ecken, flaechen, plaetze] of L) {
      if (los) {
        while (offen.length) await fertig();
        self.postMessage('steht');
        await frei;
        los = null;
      }
      const p = gl.createProgram();
      for (const [art, q] of [[gl.VERTEX_SHADER, ecken], [gl.FRAGMENT_SHADER, flaechen]]) {
        const s = gl.createShader(art);
        gl.shaderSource(s, text(q));
        gl.compileShader(s);
        gl.attachShader(p, s);
      }
      for (const [i, name] of plaetze) gl.bindAttribLocation(p, i, name);
      gl.linkProgram(p);
      gl.flush();
      offen.push(p);
      alle.push(p);
      if (offen.length >= viele) await fertig();
    }
    while (offen.length) await fertig();
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  } catch { /* ohne Vorrat übersetzt die Seite selbst */ }
  self.postMessage('fertig');
};
