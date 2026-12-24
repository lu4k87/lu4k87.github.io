// Filmband: spielt einen MP4-Film stufenlos an jeder Stelle ab.
// Zwischen zwei Filmbildern wird mit den Kameradaten aus Blender perspektivisch weitergerechnet, deshalb gibt es beim Scrollen keine Sprünge.
// Braucht WebCodecs + WebGL 2; sonst meldet filmband() null und film.js nimmt das normale Video.
{
const lager = {}; // geladene Filme bleiben im Speicher, falls die Grafikverbindung neu aufgebaut werden muss
const holen = async (mp4, posen) => {
  const [antwort, pose] = await Promise.all([fetch(mp4), fetch(posen).then(r => r.json())]);
  const daten = new Uint8Array(antwort.ok ? +antwort.headers.get('content-length') || 0 : 0), leser = antwort.body.getReader();
  const q = { pose, daten, da: 0, fertig: !daten.length, mehr: () => q.lauf ??= leser.read().then(({ done, value }) => { q.lauf = null; if (done) q.fertig = true; else { daten.set(value, q.da); q.da += value.length; } }) };
  return q;
};
window.filmband = async (canvas, mp4, posen) => {
  let kaputt = false, neu = () => {};
  canvas.addEventListener('webglcontextlost', () => { canvas.dataset.verloren = 1; kaputt = true; neu(); });
  const GOP = 8, gl = window.VideoDecoder && canvas.getContext('webgl2', { alpha: false, antialias: false });
  if (!gl) return null;
  const quelle = await (lager[mp4] ??= holen(mp4, posen)), { pose, daten } = quelle;
  let film = null;
  while (!(film = daten.length ? mp4Lesen(daten, quelle.da) : null) && !quelle.fertig) await quelle.mehr();
  if (!film || film.n !== pose.length) return null;
  const config = { codec: film.codec, description: film.avcc, codedWidth: film.w, codedHeight: film.h, optimizeForLatency: true };
  if (!(await VideoDecoder.isConfigSupported(config)).supported) return null;

  canvas.width = film.w; canvas.height = film.h; gl.viewport(0, 0, film.w, film.h);
  const prog = programm(gl), ort = n => gl.getUniformLocation(prog, n), U = { A: ort('A'), B: ort('B'), f: ort('f'), yuv: ort('yuv') };
  gl.useProgram(prog); gl.uniform1iv(ort('a'), [0, 1, 2]); gl.uniform1iv(ort('b'), [3, 4, 5]); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const bilder = new Map(), frei = [], puffer = []; // Bildnummer → Texturen: Helligkeit + zwei Farbebenen, oder eine fertige RGB-Textur
  const textur = (w, h) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); if (w) gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8, w, h);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  };
  const EBENEN = [[film.w, film.h], [film.w / 2, film.h / 2], [film.w / 2, film.h / 2]];
  let jetzt = 0, richtung = 1;
  const gebraucht = i => !kaputt && !bilder.has(i) && Math.abs(Math.floor(i / GOP) - Math.floor(jetzt / GOP)) < 3;
  const hochladen = async (v, i) => {
    if (v.format !== 'I420') { // vom Grafikchip entpackt: liegt schon dort, direkt übernehmen
      const [t] = frei.pop() || [textur()]; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, v); return bilder.set(i, [t]);
    }
    // vom Prozessor entpackt: Ebenen einzeln hochladen. Als ganzes Bild stürzte der Grafikprozess unter Vulkan ab; so ist es außerdem nur ein Drittel des Speichers
    const p = puffer.pop() || new Uint8Array(v.allocationSize()), lage = await v.copyTo(p);
    if (gebraucht(i)) {
      const t = frei.pop() || EBENEN.map(([w, h]) => textur(w, h)); gl.activeTexture(gl.TEXTURE0);
      EBENEN.forEach(([w, h], k) => { gl.bindTexture(gl.TEXTURE_2D, t[k]); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, lage[k].stride); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RED, gl.UNSIGNED_BYTE, p, lage[k].offset); });
      gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); bilder.set(i, t);
    }
    puffer.push(p);
  };
  const offen = new Set();
  const entpackt = v => {
    const i = Math.round(v.timestamp / 1000), lauf = (gebraucht(i) ? hochladen(v, i) : Promise.resolve()).catch(() => { kaputt = true; }).then(() => { v.close(); offen.delete(lauf); if (kaputt || Math.abs(i - jetzt) < 2) neu(); });
    offen.add(lauf);
  };
  // drei Entpacker arbeiten gleichzeitig an verschiedenen Bildgruppen (gemessen: 192 statt 57 Bilder/s bei 2560 × 1280)
  const entpacker = [0, 1, 2].map(() => { const d = new VideoDecoder({ output: entpackt, error() { kaputt = true; neu(); } }); d.configure(config); return { d, frei: true }; });
  const inArbeit = new Set();
  const letzte = Math.ceil(film.n / GOP) - 1;
  const fehlt = g => { if (g < 0 || g > letzte) return false; for (let i = g * GOP; i < Math.min(film.n, (g + 1) * GOP); i++) if (!bilder.has(i)) return true; return false; };
  const gruppeDa = g => { const s = film.teile[Math.min(film.n, (g + 1) * GOP) - 1]; return s.o + s.l <= quelle.da; };
  const nachschub = () => { // hält die Bildgruppen rund um die aktuelle Stelle bereit, nächste in Laufrichtung zuerst
    const g = Math.floor(jetzt / GOP);
    for (const e of entpacker) {
      if (!e.frei || kaputt) continue;
      const g1 = [g, g + richtung, g + 2 * richtung, g - richtung].find(q => !inArbeit.has(q) && fehlt(q) && gruppeDa(q));
      if (g1 === undefined) return;
      for (const [i, t] of bilder) if (Math.abs(Math.floor(i / GOP) - g) > 2) { bilder.delete(i); frei.push(t); }
      e.frei = false; inArbeit.add(g1);
      for (let i = g1 * GOP; i < Math.min(film.n, (g1 + 1) * GOP); i++) {
        const { o, l } = film.teile[i];
        e.d.decode(new EncodedVideoChunk({ type: i % GOP ? 'delta' : 'key', timestamp: i * 1000, data: daten.subarray(o, o + l) }));
      }
      e.d.flush().then(() => Promise.all(offen)).then(() => { e.frei = true; inArbeit.delete(g1); nachschub(); }, () => { kaputt = true; neu(); });
    }
  };
  (async () => { while (!quelle.fertig && !kaputt) { await quelle.mehr(); nachschub(); } nachschub(); })();

  const seite = film.h / film.w;
  if (gl.isContextLost()) kaputt = true;
  const zeichne = x => { // x = Stelle in Bildern, darf krumm sein; true, wenn das passende Bild schon da ist
    if (Math.abs(x - jetzt) > .001) richtung = x > jetzt ? 1 : -1;
    if (kaputt) return false;
    jetzt = x; nachschub();
    let i = Math.min(film.n - 1, Math.floor(x + 1e-4)), j = Math.min(film.n - 1, i + 1), f = Math.max(0, x - i), genau = true;
    if (!bilder.has(i) || (f > .001 && !bilder.has(j))) { // schnelles Scrollen: nächstliegendes fertiges Bild
      genau = false; let best = -1; for (const k of bilder.keys()) if (best < 0 || Math.abs(k - x) < Math.abs(best - x)) best = k;
      if (best < 0) return false;
      i = j = best; f = 0; x = Math.max(best - 1.5, Math.min(best + 1.5, x));
    }
    if (f <= .001) j = i;
    const v = zwischen(pose, x);
    [...bilder.get(i), ...bilder.get(j)].forEach((t, k, alle) => { gl.activeTexture(gl.TEXTURE0 + (alle.length === 2 ? k * 3 : k)); gl.bindTexture(gl.TEXTURE_2D, t); });
    gl.uniform1i(U.yuv, bilder.get(i).length === 3);
    gl.uniformMatrix3fv(U.A, false, abbildung(v, pose[i], seite)); gl.uniformMatrix3fv(U.B, false, abbildung(v, pose[j], seite));
    gl.uniform1f(U.f, f); gl.drawArrays(gl.TRIANGLES, 0, 3);
    return genau;
  };
  const ende = () => { kaputt = true; neu = () => {}; for (const { d } of entpacker) if (d.state !== 'closed') d.close(); gl.getExtension('WEBGL_lose_context')?.loseContext(); }; // gibt Grafikspeicher und Entpacker frei
  return { n: film.n, ende, zeichne, bereit: f => { neu = f; }, get kaputt() { return kaputt; }, get im() { return bilder.size; } };

  // ---- Kamera: Drehung als Quaternion x y z w, Blick entlang -z
  function zwischen(p, x) {
    const i = Math.max(0, Math.min(p.length - 2, Math.floor(x))), f = x - i, a = p[i], b = p[i + 1];
    const s = a[3] * b[3] + a[4] * b[4] + a[5] * b[5] + a[6] * b[6] < 0 ? -1 : 1, r = a.map((q, k) => q + ((k > 2 && k < 7 ? s : 1) * b[k] - q) * f);
    const l = Math.hypot(r[3], r[4], r[5], r[6]); for (let k = 3; k < 7; k++) r[k] /= l;
    return r;
  }
  function dreh([, , , x, y, z, w]) { return [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]; }
  // Bildpunkt der gedachten Kamera v → Bildpunkt im Filmbild p, gerechnet über eine Ebene im Abstand des Blickpunkts
  function abbildung(v, p, h) {
    const V = dreh(v), P = dreh(p), d = v[8], t = [0, 1, 2].map(k => v[k] - p[k]), M = [];
    for (let r = 0; r < 3; r++) {
      const z = [0, 1, 2].map(c => d * (P[0][r] * V[0][c] + P[1][r] * V[1][c] + P[2][r] * V[2][c]));
      z[2] -= P[0][r] * t[0] + P[1][r] * t[1] + P[2][r] * t[2]; M.push(z);
    }
    // Strahl aus uv: ((u-.5)/f, (v-.5)*h/f, -1); zurück: u = .5 - f*x/z, v = .5 - f*y/(z*h)
    const S = M.map(([a, b, c]) => [a / v[7], b * h / v[7], -c - .5 * a / v[7] - .5 * b * h / v[7]]);
    const Z = S[2].map(q => -q), X = S[0].map((q, k) => p[7] * q + .5 * Z[k]), Y = S[1].map((q, k) => p[7] / h * q + .5 * Z[k]);
    return [X[0], Y[0], Z[0], X[1], Y[1], Z[1], X[2], Y[2], Z[2]];
  }
  function programm(g) {
    const p = g.createProgram(), sh = (t, q) => { const s = g.createShader(t); g.shaderSource(s, '#version 300 es\nprecision highp float;' + q); g.compileShader(s); g.attachShader(p, s); };
    sh(g.VERTEX_SHADER, 'out vec2 uv;void main(){uv=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);gl_Position=vec4(uv*2.-1.,0,1);}');
    sh(g.FRAGMENT_SHADER, `in vec2 uv;out vec4 c;uniform sampler2D a[3],b[3];uniform mat3 A,B;uniform float f;uniform bool yuv;
      vec3 rgb(float y,float u,float v){y=1.164384*(y-.0627451);u-=.5019608;v-=.5019608;return clamp(vec3(y+1.792741*v,y-.213249*u-.532909*v,y+2.112402*u),0.,1.);} // BT.709
      float drin(vec2 p){vec2 q=min(p,1.-p);return smoothstep(-.0005,.004,min(q.x,q.y));}
      void main(){vec3 p=A*vec3(uv,1),q=B*vec3(uv,1);vec2 s=p.xy/p.z,t=q.xy/q.z;
      float x=(1.-f)*(drin(s)+1e-4),y=f*(drin(t)+1e-4);s.y=1.-s.y;t.y=1.-t.y;
      vec3 m=texture(a[0],s).rgb,n=texture(b[0],t).rgb;
      if(yuv){m=rgb(m.r,texture(a[1],s).r,texture(a[2],s).r);n=rgb(n.r,texture(b[1],t).r,texture(b[2],t).r);}
      c=vec4((m*x+n*y)/(x+y),1);}`);
    g.linkProgram(p); return p;
  }
  // ---- MP4: nur was ffmpeg mit +faststart schreibt (eine Videospur, H.264)
  function mp4Lesen(u, bis) {
    const d = new DataView(u.buffer), name = o => String.fromCharCode(...u.subarray(o + 4, o + 8));
    const finde = (von, ende, weg) => { for (let o = von; o + 8 <= ende;) { const l = d.getUint32(o); if (name(o) === weg[0]) return weg.length > 1 ? finde(o + 8, o + l, weg.slice(1)) : [o + 8, o + l]; if (l < 8) break; o += l; } return null; };
    const moov = finde(0, bis, ['moov']);
    if (!moov || moov[1] > bis) return null;
    const stbl = finde(...moov, ['trak', 'mdia', 'minf', 'stbl']), box = n => finde(...stbl, [n])[0];
    const avc1 = box('stsd') + 8, w = d.getUint16(avc1 + 32), h = d.getUint16(avc1 + 34), [c0, c1] = finde(avc1 + 86, avc1 + d.getUint32(avc1), ['avcC']);
    const avcc = u.slice(c0, c1), codec = 'avc1.' + [...avcc.subarray(1, 4)].map(q => q.toString(16).padStart(2, '0')).join('');
    const sz = box('stsz'), n = d.getUint32(sz + 8), co = box('stco'), nc = d.getUint32(co + 4), sc = box('stsc'), ns = d.getUint32(sc + 4), teile = [];
    for (let k = 0, e = 0, i = 0; k < nc; k++) {
      while (e + 1 < ns && d.getUint32(sc + 8 + (e + 1) * 12) <= k + 1) e++;
      let o = d.getUint32(co + 8 + k * 4);
      for (let q = d.getUint32(sc + 8 + e * 12 + 4); q-- && i < n; i++) { const l = d.getUint32(sz + 12 + i * 4); teile.push({ o, l }); o += l; }
    }
    return { w, h, n, codec, avcc, teile };
  }
};
}
