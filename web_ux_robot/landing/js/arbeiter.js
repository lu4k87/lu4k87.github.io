// Entpackt Gerätedateien neben dem Hauptfaden: gzip( u32 Länge Kopf | Kopf JSON | Bytes ) → fertige Felder je Teil
self.onmessage = async ({ data: { id, url } }) => {
  try {
    const r = await fetch(url, { cache: 'no-cache' }); // immer nachfragen (meist nur „unverändert“): sonst zeigt der Browser bis zu 10 min das alte Modell zur neuen Seite
    if (!r.ok) throw new Error(url + ' ' + r.status);
    const b = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),
      n = new DataView(b).getUint32(0, true),
      K = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))),
      B = new Uint8Array(b),
      gut = [];
    let o = 4 + n;
    for (const t of K.teile) {
      t.feld = K.rmax ? welt(t, B, o) : felder(t, B, o);
      for (const f of Object.values(t.feld)) gut.push(f.buffer);
      o += K.rmax ? t.n * (8 + t.k + (t.uv ? 4 : 0)) + t.nb : t.n * 9 + t.nb + (t.haut ? t.n * 8 : 0);
    }
    self.postMessage({ id, K }, gut);
  } catch (e) { self.postMessage({ id, fehler: String(e) }); }
};
const punkte = (t, B, o, n, p) => {
  for (let k = 0; k < 3; k++) {
    let v = 0;
    for (let i = 0; i < n; i++) {
      const z = B[o + k * n + i] | (B[o + (k + 3) * n + i] << 8);
      v += z & 1 ? -((z + 1) >> 1) : z >> 1;
      p[i * 3 + k] = t.min[k] + v * t.r;
    }
  }
};
const flaechen = (t, B, q, n) => {
  const I = n > 65535 ? new Uint32Array(t.i) : new Uint16Array(t.i);
  for (let i = 0, hw = 0; i < t.i; i++) {
    let c = B[q++];
    if (c & 128) {
      const d = B[q++];
      c = (c & 127) | ((d & 127) << 7);
      if (d & 128) c |= B[q++] << 14;
    }
    I[i] = hw - c;
    if (!c) hw++;
  }
  return I;
};
/** Szenen: Punkte, Normalen (Int8 × 4), a = Farbe + Rauheit (oder Schatten), b = Licht + Hauptlicht, me = Metall, uv */
function welt(t, B, o) {
  const n = t.n, p = new Float32Array(n * 3), no = new Int8Array(n * 4), a = new Uint8Array(n * 4), f = { p, no, a };
  punkte(t, B, o, n, p);
  let q = o + 6 * n;
  for (let i = 0, x0 = 0, y0 = 0; i < n; i++) {
    x0 = (x0 + B[q + i]) & 255;
    y0 = (y0 + B[q + n + i]) & 255;
    let x = x0 / 127.5 - 1, y = y0 / 127.5 - 1;
    const z = 1 - Math.abs(x) - Math.abs(y);
    if (z < 0) {
      const X = x;
      x = (1 - Math.abs(y)) * (X >= 0 ? 1 : -1);
      y = (1 - Math.abs(X)) * (y >= 0 ? 1 : -1);
    }
    const l = 127 / Math.hypot(x, y, z);
    no[i * 4] = Math.round(x * l);
    no[i * 4 + 1] = Math.round(y * l);
    no[i * 4 + 2] = Math.round(z * l);
  }
  q += 2 * n;
  const kanal = (ziel, br, st) => {
    for (let i = 0, v = 0; i < n; i++) {
      v = (v + B[q + i]) & 255;
      ziel[i * br + st] = v;
    }
    q += n;
  };
  if (t.k > 4) {
    f.b = new Uint8Array(n * 4);
    f.me = new Uint8Array(n);
    kanal(a, 4, 0);
    kanal(a, 4, 1);
    kanal(a, 4, 2);
    kanal(a, 4, 3);
    kanal(f.me, 1, 0);
    for (let k = 0; k < 4; k++) kanal(f.b, 4, k);
  } else for (let k = 0; k < t.k; k++) kanal(a, 4, k);
  if (t.uv) {
    const u = f.uv = new Float32Array(n * 2), [u0, v0, r] = t.uv;
    for (let k = 0; k < 2; k++) {
      let v = 0;
      for (let i = 0; i < n; i++) {
        const z = B[q + k * n + i] | (B[q + (k + 2) * n + i] << 8);
        v += z & 1 ? -((z + 1) >> 1) : z >> 1;
        u[i * 2 + k] = (k ? v0 : u0) + v * r;
      }
    }
    q += 4 * n;
  }
  f.I = flaechen(t, B, q, n);
  return f;
}
function felder(t, B, o) {
  const n = t.n, p = new Float32Array(n * 3), no = new Int8Array(n * 3), ao = new Uint8Array(n);
  for (let k = 0; k < 3; k++) {
    let v = 0;
    for (let i = 0; i < n; i++) {
      const z = B[o + k * n + i] | (B[o + (k + 3) * n + i] << 8);
      v += z & 1 ? -((z + 1) >> 1) : z >> 1;
      p[i * 3 + k] = t.min[k] + v * t.r;
    }
  }
  for (let i = 0, a = 0, b = 0, c = 0; i < n; i++) {
    a = (a + B[o + 6 * n + i]) & 255;
    b = (b + B[o + 7 * n + i]) & 255;
    c = (c + B[o + 8 * n + i]) & 255;
    ao[i] = c;
    let x = a / 127.5 - 1, y = b / 127.5 - 1;
    const z = 1 - Math.abs(x) - Math.abs(y);
    if (z < 0) {
      const X = x;
      x = (1 - Math.abs(y)) * (X >= 0 ? 1 : -1);
      y = (1 - Math.abs(X)) * (y >= 0 ? 1 : -1);
    }
    const l = 127 / Math.hypot(x, y, z);
    no[i * 3] = Math.round(x * l);
    no[i * 3 + 1] = Math.round(y * l);
    no[i * 3 + 2] = Math.round(z * l);
  }
  const I = n > 65535 ? new Uint32Array(t.i) : new Uint16Array(t.i);
  let q = o + 9 * n;
  for (let i = 0, hw = 0; i < t.i; i++) {
    let c = B[q++];
    if (c & 128) {
      const d = B[q++];
      c = (c & 127) | ((d & 127) << 7);
      if (d & 128) c |= B[q++] << 14;
    }
    I[i] = hw - c;
    if (!c) hw++;
  }
  const f = { p, no, ao, I };
  if (t.haut) {
    const s = new Uint8Array(n * 4), w = new Uint8Array(n * 4);
    for (let k = 0; k < 4; k++) for (let i = 0; i < n; i++) {
      s[i * 4 + k] = B[q + k * n + i];
      w[i * 4 + k] = B[q + (k + 4) * n + i];
    }
    f.s = s;
    f.w = w;
  }
  return f;
}
