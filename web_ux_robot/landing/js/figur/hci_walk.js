// Unverändert aus UX Robot übernommen (Stand 584f8182), nur Importpfade angepasst
// ── Gang der HCI-Figur: Schritte statt gleitender Fuesse (twin/hci_mode.js) ──
// Reine Rechnung ohne three.js, Test: test/hci_walk_test.mjs.
//   - travel():      Strecke mit weichem Anlauf und Auslauf, s(t)
//   - planSteps():   Schrittfolge zu einer bekannten Koerperbahn; Fuss-Lage zu JEDER Zeit t, ohne Zustand.
//                    Pause, Zeitraffer und Phasenwechsel aendern daran nichts
//   - createStepper(): tritt einem Koerper nach, dessen Bahn niemand kennt (Figur mit der Maus gezogen)
// Lage eines Fusses: { x, y, yaw, lift 0..1, pitch [rad, + = Zehen runter] }; Blick bei yaw 0 = -y.
export const STEP_S = 0.5;               // Dauer eines Schritts beim Gehen
const CATCH_S = 0.3, CATCH_M = 0.07;    // Nachtreten: Schrittdauer, Abstand zum Standplatz, ab dem sie tritt
const SETTLE_M = 0.012;                  // so genau steht sie am Ende auf ihrem Standplatz
const SIDES = ['Left', 'Right'];

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => {
  const c = clamp01(x);
  return c * c * (3 - 2 * c);
};
const smoother = (x) => {
  const c = clamp01(x);
  return c * c * c * (c * (6 * c - 15) + 10);
};
export function turnTo(a, b, k) {        // Winkel auf dem kurzen Weg
  const d = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + d * k;
}

// Weg L mit Tempo v, Anlauf und Auslauf je ramp Sekunden (Tempo waechst als smoothstep)
export function travel(L, v, ramp) {
  const r = Math.min(ramp, L / v), T = L / v + r;
  const part = (t) => {
    const x = clamp01(t / r);
    return v * r * (x * x * x - x * x * x * x / 2);
  };
  return { T, at: (t) => (t <= 0 ? 0 : t >= T ? L : t < r ? part(t) : t > T - r ? L - part(T - t) : v * (t - r / 2)) };
}

// Standplatz eines Fusses zur Koerperlage; off = { Left: [x, y], Right: [x, y] } im Figur-Rahmen
export function standFoot(off, side, body) {
  const [x, y] = off[side], cs = Math.cos(body.yaw), sn = Math.sin(body.yaw);
  return { x: body.x + x * cs - y * sn, y: body.y + x * sn + y * cs, yaw: body.yaw, lift: 0, pitch: 0 };
}
function swing(a, b, u) {
  const k = smoother(u),
    b1 = Math.sin(Math.PI * clamp01(u)) ** 2,
    far = Math.min(1, Math.hypot(b.x - a.x, b.y - a.y) / 0.25 + Math.abs(turnTo(0, b.yaw - a.yaw, 1)) / 1.2);
  return {
    x: a.x + (b.x - a.x) * k,
    y: a.y + (b.y - a.y) * k,
    yaw: turnTo(a.yaw, b.yaw, k),
    lift: b1 * (0.35 + 0.65 * far),
    pitch: 0.3 * far * b1 * Math.cos(Math.PI * u)
  };
}

// body(t) -> { x, y, yaw } fuer 0..T (davor und danach steht sie); first = Fuss des ersten Schritts.
// Ein Fuss setzt dort auf, wo der Koerper in der Mitte seiner Standzeit ist: so liegt er vor und hinter
// ihr gleich weit weg. Die letzten zwei Schritte enden auf dem Standplatz, sie schliesst die Fuesse.
// stepS = Dauer eines Schritts: langsamer Gang braucht laengere Schritte, sonst trippelt sie
export function planSteps(body, T, off, first = 'Right', stepS = STEP_S) {
  const at = (t) => body(Math.min(T, Math.max(0, t))), n = Math.ceil(T / stepS + 0.5);
  const other = first === 'Left' ? 'Right' : 'Left';
  const lands = { Left: [], Right: [] }, steps = [];
  for (let k = 0; k < n; k++) {
    const side = k % 2 ? other : first, foot = standFoot(off, side, at((k + 1.5) * stepS));
    lands[side].push({ k, foot });
    steps.push({ side, ...foot });
  }
  const end = n * stepS;
  return {
    steps,
    end,
    // 0 = steht, 1 = geht
    weight: (t) => Math.min(smooth(t / 0.35), smooth((end - t) / 0.35)),
    feet(t) {
      const out = {};
      for (const side of SIDES) {
        let from = standFoot(off, side, at(0));
        out[side] = from;
        for (const { k, foot } of lands[side]) {
          const u = t / stepS - k;
          if (u <= 0) break;
          out[side] = u < 1 ? swing(from, foot, u) : foot;
          from = foot;
        }
      }
      return out;
    },
  };
}

export function createStepper() {
  const st = { feet: null, step: null, last: 'Left', w: 0 };
  return {
    get feet() { return st.feet; },
    get weight() { return smooth(st.w); },
    reset() {
      st.feet = null;
      st.step = null;
      st.w = 0;
    },
    // Koerper steht jetzt bei body und laeuft mit vel [m/s]; true = ein Fuss ist unterwegs
    tick(dt, body, vel, off) {
      if (!st.feet) st.feet = Object.fromEntries(SIDES.map(s => [s, standFoot(off, s, body)]));
      const lead = CATCH_S,
        want = (s) => standFoot(off, s, { x: body.x + vel.x * lead, y: body.y + vel.y * lead, yaw: body.yaw });
      if (!st.step) {
        const speed = Math.hypot(vel.x, vel.y), miss = SIDES.map((s) => {
          const p = standFoot(off, s, body), f = st.feet[s];
          return [s, Math.hypot(p.x - f.x, p.y - f.y)];
        });
        miss.sort((a, b) => b[1] - a[1]);
        // beide etwa gleich weit weg: der andere Fuss ist dran
        const [side, d] = miss[0][1] - miss[1][1] < 0.02 && miss[0][0] === st.last ? miss[1] : miss[0];
        if (d > (speed > 0.05 ? CATCH_M : SETTLE_M))
          st.step = { side, t: 0, from: { ...st.feet[side], lift: 0, pitch: 0 } };
      }
      if (st.step) {
        const p = st.step;
        p.t += dt / CATCH_S;
        st.feet[p.side] = p.t < 1 ? swing(p.from, want(p.side), p.t) : { ...st.feet[p.side], lift: 0, pitch: 0 };
        if (p.t >= 1) {
          st.last = p.side;
          st.step = null;
        }
      }
      const busy = !!st.step;
      st.w = clamp01(st.w + (busy ? dt : -dt) / 0.2);
      return busy || st.w > 0;
    },
  };
}
