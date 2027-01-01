/* AFTER HOURS — Stage 1 cinematic opening (v2.0): "A Day at Starlight Wonder Park".
 * An in-world family commercial from the years the park was open, made in the manner of a 1940s theatrical cartoon.
 * A father, a mother, their little boy and the park's mascot clown spend a happy day at the park; the park narrator
 * (the recorded v1.8 commercial voice, assets/audio/narration/narrator-cm.wav) introduces it.
 *
 * Drawn by code on a 2D canvas at 24 frames per second. Nothing is a moved picture: every character is re-drawn every
 * frame from its pose (squash and stretch, anticipation, overlap, follow-through), the ink "boils" on twos, feet are
 * planted by a gait solver so they never slide, and the painted backgrounds are parallax layers.
 * Music and effects are original and synthesised (Web Audio); only the narration is a recording.
 * The film names no attraction; the park's texts and the narration cues live in CONFIG.
 *
 * Game contract (unchanged from v1.9.6): window.AHOpeningCartoon.program(kit) returns a tape programme
 * {start(tape), update(tape, dt)} for the existing tape player (payload: opening()). If this file is missing the
 * game falls back to the old v1.8 commercial.
 */
(() => {
  'use strict';
  // ------------------------------------------------------------------ configuration
  // Narration: the five recorded lines of the v1.8 commercial (narrator-cm.wav, measured: 0.15-2.34, 3.06-7.42,
  // 8.14-13.19, 13.91-16.78, 17.50-20.83 s). `at` = film second the cut of the file starts; from/to = seconds in the
  // file. CM3 names three attractions, so it is off by default (the park's rides may change). `S03` is a slot for a
  // line that has NOT been recorded: it stays silent and captionless until a file is given.
  const CONFIG = {
    park: ['STARLIGHT', 'WONDER PARK'],
    welcome: 'WELCOME TO',
    posterCopy: 'FUN FOR THE WHOLE FAMILY!',          // v1.8 commercial on-screen copy
    posterFoot: 'MAKE MEMORIES',                       // v1.8 commercial on-screen copy
    endCopy: 'あなたの笑顔を、いつまでも。',            // v1.8 slogan (CM5)
    captions: true,
    duration: 56,
    narration: {
      file: './narrator-cm.wav',
      gain: 0.9,
      lines: [
        { id: 'CM1', at: 3.05, from: 0.08, to: 2.42, text: 'ようこそ、​スターライト・ワンダーパークへ！', status: 'recorded' },
        { id: 'CM2', at: 11.15, from: 3.0, to: 7.5, text: 'ここは、​子どもも大人も​笑顔になれる​夢の遊園地。', status: 'recorded' },
        { id: 'CM3', at: 0, from: 8.08, to: 13.25, text: 'きらめくメリーゴーランド、​不思議な鏡の館、​楽しいゲームセンター。', status: 'recorded', enabled: false },
        { id: 'S03', at: 21.2, from: 0, to: 0, text: '愉快な仲間たちが、​あなたをお待ちしています！', status: 'not recorded', enabled: false, file: null },
        { id: 'CM4', at: 36.7, from: 13.85, to: 16.86, text: '大切な人と、​忘れられない思い出を。', status: 'recorded' },
        { id: 'CM5', at: 48.95, from: 17.44, to: 20.9, text: 'スターライト・ワンダーパーク。​あなたの笑顔を、​いつまでも。', status: 'recorded' },
      ],
    },
  };
  const FPS = 24, VH = 720, SAFE = 480, MAXHALF = 900, GROUND = 636;
  const TAU = Math.PI * 2;
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const frac = (v) => v - Math.floor(v);
  const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const noise1 = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(hash(i), hash(i + 1), u) * 2 - 1; };
  const EASE = {
    lin: (t) => t,
    io: (t) => t * t * (3 - 2 * t),
    io3: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    i: (t) => t * t,
    i3: (t) => t * t * t,
    o: (t) => 1 - (1 - t) * (1 - t),
    o3: (t) => 1 - Math.pow(1 - t, 3),
    ob: (t) => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },       // overshoot
    oe: (t) => (t === 0 || t === 1 ? t : Math.pow(2, -9 * t) * Math.sin((t * 8 - 0.75) * (TAU / 3)) + 1),   // settle wobble
    hold: () => 0,
  };

  // palette: muted retro cel colours on warm paper, one warm black for every ink line
  const C = {
    ink: '#2b1c17', paper: '#f3e6c4', cream: '#f6ead0', creamSh: '#d9c7a0', red: '#c5422f', redSh: '#96301f', redDk: '#7c2518',
    orange: '#e08a2e', orangeSh: '#b9661c', mustard: '#e3ad3d', mustardSh: '#bd8626', teal: '#4f8f86', tealDk: '#2f6660', tealLt: '#9cc7b6',
    sky0: '#7fb7b0', sky1: '#bfd9bd', sky2: '#f2e2b4', pink: '#e9968a', white: '#fbf5e4',
    navy: '#3d5a78', navySh: '#2c4560', brown: '#7a5236', brownSh: '#5a3a24', plum: '#8a5a7a', plumSh: '#694360', green: '#6f9a5a', greenSh: '#557a44',
  };

  // ------------------------------------------------------------------ drawing helpers
  // Smooth closed/open curve through points (Catmull-Rom -> cubic Bezier). pts: [x0,y0,x1,y1,...]
  function spline(g, p, closed, k = 0.5) {
    const n = p.length >> 1;
    if (n < 2) return;
    const P = (i) => { const j = closed ? ((i % n) + n) % n : clamp(i, 0, n - 1); return [p[j * 2], p[j * 2 + 1]]; };
    g.moveTo(p[0], p[1]);
    const last = closed ? n : n - 1;
    for (let i = 0; i < last; i++) {
      const a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2);
      g.bezierCurveTo(b[0] + ((c[0] - a[0]) * k) / 3, b[1] + ((c[1] - a[1]) * k) / 3, c[0] - ((d[0] - b[0]) * k) / 3, c[1] - ((d[1] - b[1]) * k) / 3, c[0], c[1]);
    }
    if (closed) g.closePath();
  }
  // "Boil": every drawing is re-traced, so its points wander a little from one drawing to the next.
  // base separates one character's ids from another's; ink scales the line so small characters keep the same pen.
  const boil = { seed: 0, amp: 0.9, base: 0, ink: 1 };
  const jit = (v, id) => v + (hash((id + boil.base) * 7.31 + boil.seed * 13.7) - 0.5) * 2 * boil.amp;
  function boiled(p, id) { const o = new Array(p.length); for (let i = 0; i < p.length; i++) o[i] = jit(p[i], id + i * 1.37); return o; }

  // Inked cel shape: heavier line on the shadow side (lower right), flat fill, one crescent of shade.
  function cel(g, build, fill, shade, lw = 3.4, sh = 5) {
    lw *= boil.ink;
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.save(); g.translate(1.0, 1.5); g.beginPath(); build(g); g.strokeStyle = C.ink; g.lineWidth = lw * 1.25; g.stroke(); g.restore();
    g.beginPath(); build(g); g.strokeStyle = C.ink; g.lineWidth = lw; g.stroke();
    g.fillStyle = fill; g.fill();
    if (shade) {
      g.save(); g.clip();
      g.fillStyle = shade; g.fillRect(-4000, -4000, 8000, 8000);
      g.translate(-sh, -sh * 0.8); g.beginPath(); build(g); g.fillStyle = fill; g.fill();
      g.restore();
    }
  }
  // Rubber-hose limb: an inked tube along a curve
  function hose(g, pts, w, fill, shade) {
    const o = 6 * boil.ink;
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.save(); g.translate(1.0, 1.5); g.beginPath(); spline(g, pts, false); g.strokeStyle = C.ink; g.lineWidth = w + o * 1.25; g.stroke(); g.restore();
    g.beginPath(); spline(g, pts, false); g.strokeStyle = C.ink; g.lineWidth = w + o; g.stroke();
    if (shade) { g.strokeStyle = shade; g.lineWidth = w; g.stroke(); g.save(); g.translate(-w * 0.16, -w * 0.14); g.beginPath(); spline(g, pts, false); g.strokeStyle = fill; g.lineWidth = w * 0.72; g.stroke(); g.restore(); }
    else { g.strokeStyle = fill; g.lineWidth = w; g.stroke(); }
  }
  // ---- arms (arm fix): shoulder -> upper arm -> elbow -> forearm -> wrist -> hand
  // Two-bone IK. Each bone is half the rig's armLen and keeps that length; a hand that reaches further stretches
  // both bones together a little (the cartoon licence, up to ARM.stretch), then stops. A hand pulled in closer than
  // ARM.minReach is held there, so the elbow never folds shut. Of the two possible elbows the solver takes the one
  // on the side of its pole (out and down from the shoulder, where a person's elbow goes); the follow-through sim
  // remembers how far the elbow is turned and turns it over smoothly (through depth) when a pose asks for the other
  // side. The outline is two bones joined by a rounded elbow, so the drawn arm is the solved arm.
  const ARM = { upper: 0.5, stretch: 1.18, minReach: 0.27, pole: [0.8, 0.6], round: 0.34 };
  // joint view for development (shoulder blue, elbow red, wrist green, the bones, the elbow angle): switched off in
  // the release; set ARMDBG.on = true from the console (window.AHOpeningCartoon._debug.arms) to see it again.
  const ARMDBG = { on: false, log: null };
  // > 0: the elbow belongs on the +normal side of the shoulder->wrist line (normal = direction rotated +90deg)
  function elbowPref(sh, wr, side) { const dx = wr[0] - sh[0], dy = wr[1] - sh[1], d = Math.hypot(dx, dy) || 1e-6; return (-dy / d) * ARM.pole[0] * side + (dx / d) * ARM.pole[1]; }
  // How far round the elbow is turned (sim): c = +1 / -1 is the elbow seen side-on on either side of the
  // shoulder-wrist line, 0 is the elbow pointing at the camera or away (the arm then reads foreshortened, not bent).
  // c follows the pole with a little inertia, so when a pose asks for the other side the elbow turns over through
  // depth in a few frames instead of jumping across.
  const elbowAim = (sh, wr, side) => clamp(elbowPref(sh, wr, side) * 2.4, -1, 1);
  function elbowTurn(prev, sh, wr, side, dt) {
    const aim = elbowAim(sh, wr, side); if (!prev) return { c: aim, v: 0 };
    const w = 26, a = w * w * (aim - prev.c) - 2 * w * prev.v, v = prev.v + a * dt;
    return { c: clamp(prev.c + v * dt, -1, 1), v };
  }
  function armIK(sh, hand, L, side, turn) {
    const dx = hand[0] - sh[0], dy = hand[1] - sh[1], d0 = Math.hypot(dx, dy) || 1e-6, ux = dx / d0, uy = dy / d0;
    const s = clamp(d0 / L, 1, ARM.stretch), A = L * ARM.upper * s, B = L * (1 - ARM.upper) * s;
    const d = clamp(d0, L * ARM.minReach, (A + B) * 0.9995);
    const x = (A * A - B * B + d * d) / (2 * d), h = Math.sqrt(Math.max(0, A * A - x * x)), sg = turn ? turn.c : elbowAim(sh, hand, side);
    const el = [sh[0] + ux * x - uy * h * sg, sh[1] + uy * x + ux * h * sg], wr = [sh[0] + ux * d, sh[1] + uy * d];
    const v1 = [sh[0] - el[0], sh[1] - el[1]], v2 = [wr[0] - el[0], wr[1] - el[1]];
    const theta = Math.acos(clamp((v1[0] * v2[0] + v1[1] * v2[1]) / ((Math.hypot(v1[0], v1[1]) * Math.hypot(v2[0], v2[1])) || 1), -1, 1)) * 180 / Math.PI;
    return { sh, el, wr, side, sign: sg, theta, reach: d0 / L, L };
  }
  // the drawn limb: shoulder, a straight upper arm, a rounded elbow, a straight forearm (pts = boiled [S, E, W])
  function armPoly(p) {
    const S = [p[0], p[1]], E = [p[2], p[3]], W = [p[4], p[5]], r = ARM.round, out = [S[0], S[1]];
    const P1 = [lerp(E[0], S[0], r), lerp(E[1], S[1], r)], P2 = [lerp(E[0], W[0], r), lerp(E[1], W[1], r)];
    out.push(P1[0], P1[1]);
    for (let k = 1; k < 8; k++) { const u = k / 8, q = qpt(P1, E, P2, u); out.push(q[0], q[1]); }
    out.push(P2[0], P2[1], W[0], W[1]);
    return out;
  }
  // the first fraction u (by length) of a polyline
  function polyCut(p, u) {
    let L = 0; for (let i = 2; i < p.length; i += 2) L += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
    let want = L * u; const out = [p[0], p[1]];
    for (let i = 2; i < p.length; i += 2) {
      const l = Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
      if (l >= want) { const k = want / (l || 1); out.push(lerp(p[i - 2], p[i], k), lerp(p[i - 1], p[i + 1], k)); return out; }
      want -= l; out.push(p[i], p[i + 1]);
    }
    return out;
  }
  function hosePoly(g, p, w, fill, shade) {
    const o = 6 * boil.ink, path = () => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); };
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.save(); g.translate(1.0, 1.5); path(); g.strokeStyle = C.ink; g.lineWidth = w + o * 1.25; g.stroke(); g.restore();
    path(); g.strokeStyle = C.ink; g.lineWidth = w + o; g.stroke();
    if (shade) { g.strokeStyle = shade; g.lineWidth = w; g.stroke(); g.save(); g.translate(-w * 0.16, -w * 0.14); path(); g.strokeStyle = fill; g.lineWidth = w * 0.72; g.stroke(); g.restore(); }
    else { g.strokeStyle = fill; g.lineWidth = w; g.stroke(); }
  }
  const heldW = (act, idx) => { let w = 0; for (const h of act.A.holds) if (h.side === idx) w = Math.max(w, h.w ? act.P[h.w] || 0 : 1); return clamp(w); };
  function armNote(act, J) {
    if (!ARMDBG.on && !ARMDBG.log) return;
    (act.armJ || (act.armJ = [])).push(J);
    if (ARMDBG.log) { const S = act.toWorld(J.sh), E = act.toWorld(J.el), W = act.toWorld(J.wr); ARMDBG.log.push({ n: act.A.name, side: J.side, sh: J.sh, el: J.el, wr: J.wr, L: J.L, theta: J.theta, reach: J.reach, sign: J.sign, wW: W, sW: S, eW: E, holds: act.A.holds.map((h) => [h.side, h.partner || null, h.pside ?? null, h.w ? act.P[h.w] : 1]) }); }
  }
  function drawArmDebug(g, a, cam) {
    for (const J of a.armJ || []) {
      const S = a.toWorld(J.sh), E = a.toWorld(J.el), W = a.toWorld(J.wr);
      g.save(); g.setLineDash([5, 4]); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.9)';
      g.beginPath(); g.moveTo(S[0] - cam, S[1]); g.lineTo(E[0] - cam, E[1]); g.lineTo(W[0] - cam, W[1]); g.stroke(); g.setLineDash([]);
      if (ARMDBG.screen) { const m = g.getTransform(); for (const p of [S, E, W]) { const q = m.transformPoint(new DOMPoint(p[0] - cam, p[1])); ARMDBG.screen.push([q.x, q.y, a.A.name]); } }
      for (const [p, c] of [[S, '#2f6fff'], [E, '#ff2a2a'], [W, '#18c23a']]) { g.beginPath(); g.arc(p[0] - cam, p[1], 6, 0, TAU); g.fillStyle = c; g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#000'; g.stroke(); }
      g.font = '700 15px sans-serif'; g.textAlign = 'center'; g.lineWidth = 3.5; g.strokeStyle = '#000'; g.fillStyle = J.theta < 45 ? '#ff6a6a' : '#fff';
      const tx = E[0] - cam + (E[0] - (S[0] + W[0]) / 2) * 0.6, ty = E[1] - 12 + (E[1] - (S[1] + W[1]) / 2) * 0.6;
      g.strokeText(Math.round(J.theta) + '°', tx, ty); g.fillText(Math.round(J.theta) + '°', tx, ty);
      g.restore();
    }
  }
  const circle = (g, x, y, r) => { g.moveTo(x + r, y); g.arc(x, y, Math.max(0.01, r), 0, TAU); };
  const ell = (g, x, y, rx, ry, rot = 0) => { g.moveTo(x + rx * Math.cos(rot), y + rx * Math.sin(rot)); g.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, TAU); };
  function star(g, x, y, r, rot = -Math.PI / 2, inner = 0.46, n = 5) {
    for (let k = 0; k < n * 2; k++) { const a = rot + (k * Math.PI) / n, q = k % 2 ? r * inner : r; k ? g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q) : g.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
    g.closePath();
  }
  // a point on the quadratic curve a-b-c
  const qpt = (a, b, c, u) => [(1 - u) * (1 - u) * a[0] + 2 * u * (1 - u) * b[0] + u * u * c[0], (1 - u) * (1 - u) * a[1] + 2 * u * (1 - u) * b[1] + u * u * c[1]];

  // ------------------------------------------------------------------ sign-painter lettering (stroke glyphs, box 1 x 1.3)
  const GLYPH = {
    A: [[0.04, 1.3, 0.5, 0, 0.96, 1.3], [0.24, 0.86, 0.76, 0.86]],
    F: [[0.16, 1.3, 0.16, 0, 0.9, 0], [0.16, 0.6, 0.72, 0.6]],
    T: [[0.04, 0, 0.96, 0], [0.5, 0, 0.5, 1.3]],
    E: [[0.9, 0, 0.16, 0, 0.16, 1.3, 0.9, 1.3], [0.16, 0.63, 0.74, 0.63]],
    R: [[0.16, 1.3, 0.16, 0], ['c', 0.16, 0, 0.58, 0, 0.88, 0.14, 0.9, 0.35, 0.86, 0.56, 0.58, 0.68, 0.16, 0.68], [0.5, 0.68, 0.92, 1.3]],
    H: [[0.12, 0, 0.12, 1.3], [0.88, 0, 0.88, 1.3], [0.12, 0.63, 0.88, 0.63]],
    O: [['o', 0.5, 0.65, 0.42, 0.65]],
    U: [['c', 0.12, 0, 0.12, 0.85, 0.22, 1.2, 0.5, 1.3, 0.78, 1.2, 0.88, 0.85, 0.88, 0]],
    S: [['c', 0.86, 0.2, 0.66, 0.02, 0.32, 0.0, 0.15, 0.26, 0.26, 0.55, 0.5, 0.65, 0.78, 0.78, 0.87, 1.04, 0.68, 1.28, 0.35, 1.3, 0.12, 1.1]],
    W: [[0.02, 0, 0.26, 1.3, 0.5, 0.42, 0.74, 1.3, 0.98, 0]],
    L: [[0.16, 0, 0.16, 1.3, 0.88, 1.3]],
    C: [['c', 0.88, 0.26, 0.7, 0.03, 0.4, 0.0, 0.16, 0.3, 0.1, 0.65, 0.16, 1.0, 0.4, 1.3, 0.7, 1.27, 0.88, 1.04]],
    M: [[0.05, 1.3, 0.05, 0, 0.5, 0.82, 0.95, 0, 0.95, 1.3]],
    I: [[0.2, 0, 0.8, 0], [0.5, 0, 0.5, 1.3], [0.2, 1.3, 0.8, 1.3]],
    G: [['c', 0.88, 0.26, 0.7, 0.03, 0.4, 0.0, 0.16, 0.3, 0.1, 0.65, 0.16, 1.0, 0.4, 1.3, 0.7, 1.27, 0.9, 1.02, 0.9, 0.74], [0.56, 0.74, 0.9, 0.74]],
    N: [[0.12, 1.3, 0.12, 0, 0.88, 1.3, 0.88, 0]],
    D: [[0.14, 0, 0.14, 1.3], ['c', 0.14, 0, 0.6, 0.02, 0.88, 0.3, 0.9, 0.65, 0.86, 1.0, 0.6, 1.28, 0.14, 1.3]],
    P: [[0.16, 1.3, 0.16, 0], ['c', 0.16, 0, 0.6, 0, 0.88, 0.12, 0.9, 0.34, 0.86, 0.56, 0.6, 0.68, 0.16, 0.68]],
    K: [[0.14, 0, 0.14, 1.3], [0.88, 0, 0.14, 0.8], [0.4, 0.56, 0.9, 1.3]],
    '!': [[0.5, 0, 0.5, 0.86], ['o', 0.5, 1.22, 0.05, 0.05]],
    ' ': [],
  };
  const GLYPH_W = { W: 1.25, M: 1.2, I: 0.62, ' ': 0.5, '!': 0.4, default: 1 };
  function glyphPath(g, ch, x, y, s, wx = 1) {
    for (const st of GLYPH[ch] || []) {
      if (st[0] === 'o') { g.moveTo(x + (st[1] + st[3]) * s * wx, y + st[2] * s); g.ellipse(x + st[1] * s * wx, y + st[2] * s, st[3] * s * wx, st[4] * s, 0, 0, TAU); continue; }
      const curve = st[0] === 'c', q = curve ? st.slice(1) : st, pts = q.map((v, i) => (i % 2 ? y + v * s : x + v * s * wx));
      if (curve) spline(g, pts, false, 1); else { g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); }
    }
  }
  // word centred on x; returns per-letter x positions (for bouncing each letter on its own)
  function layoutWord(word, s, gap = 0.22) {
    const ws = [...word].map((c) => (GLYPH_W[c] || GLYPH_W.default) * s), total = ws.reduce((a, b) => a + b, 0) + gap * s * (word.length - 1);
    let x = -total / 2; return [...word].map((c, i) => { const o = { c, x, w: ws[i] }; x += ws[i] + gap * s; return o; });
  }
  function letter(g, ch, x, y, s, weight, fill, drop, wx = 1) {
    if (ch === ' ') return;
    g.lineCap = 'round'; g.lineJoin = 'round';
    if (drop) { g.beginPath(); glyphPath(g, ch, x + s * 0.07, y + s * 0.09, s, wx); g.strokeStyle = drop; g.lineWidth = weight + 9; g.stroke(); }
    g.beginPath(); glyphPath(g, ch, x, y, s, wx); g.strokeStyle = C.ink; g.lineWidth = weight + 8; g.stroke();
    g.strokeStyle = fill; g.lineWidth = weight; g.stroke();
    g.save(); g.translate(-weight * 0.13, -weight * 0.15); g.beginPath(); glyphPath(g, ch, x, y, s, wx); g.strokeStyle = 'rgba(255,240,210,.4)'; g.lineWidth = weight * 0.17; g.stroke(); g.restore();
  }
  // a bouncing word: each letter drops in at d0 + i*step, squashes, then rides the beat
  const BEAT = 0.5;
  const beatHop = (t, delay = 0) => { const p = (((t - delay) % BEAT) + BEAT) % BEAT / BEAT; return p < 0.55 ? Math.sin((p / 0.55) * Math.PI) : 0; };
  const beatSquash = (t, delay = 0) => { const p = (((t - delay) % BEAT) + BEAT) % BEAT / BEAT; return p > 0.55 && p < 0.9 ? Math.sin(((p - 0.55) / 0.35) * Math.PI) : 0; };
  function bounceWord(g, word, cx, baseY, s, weight, fill, drop, t, d0, step, idx0 = 0, fallH = 420) {
    const lay = layoutWord(word, s);
    lay.forEach((L, i) => {
      const idx = idx0 + i, k = t - (d0 + i * step);
      if (k < 0 || L.c === ' ') return;
      let dy = 0, sx = 1, sy = 1, rot = 0;
      if (k < 0.3) { const u = k / 0.3; dy = -fallH * (1 - u * u); sy = 1.22; sx = 0.86; }
      else if (k < 0.42) { const u = (k - 0.3) / 0.12; sy = lerp(0.6, 0.72, u); sx = (1 / Math.sqrt(sy)) * 1.08; }
      else if (k < 0.68) { const u = (k - 0.42) / 0.26; sy = lerp(0.72, 1, EASE.oe(u)); sx = 1 / Math.sqrt(sy); dy = -Math.sin(u * Math.PI) * s * 0.2; }
      else { const h = beatHop(t, idx * 0.035), q = beatSquash(t, idx * 0.035); dy = -h * s * 0.13; sy = 1 + h * 0.08 - q * 0.11; sx = 1 - h * 0.05 + q * 0.08; rot = Math.sin(t * 2.2 + idx * 0.9) * 0.022; }
      const bx = cx + L.x + L.w / 2, by = baseY + s * 1.3;
      g.save(); g.translate(bx, by); g.rotate(rot); g.scale(sx, sy); g.translate(-bx, -by);
      letter(g, L.c, cx + L.x, baseY + dy, s, weight, fill, drop, GLYPH_W[L.c] || 1);
      g.restore();
    });
  }

  // Gouache texture for painted backgrounds: soft blotches + fine speckle, only where paint already is.
  // (x0,y0,w,h) is the painted area in the canvas' own (already transformed) units; ox shifts the pattern so tiles join.
  function paintTexture(g, w, h, seed = 1, strength = 1, ox = 0, total = w) {
    g.save(); g.globalCompositeOperation = 'source-atop';
    const n = Math.round((total * h) / 9000);
    for (let i = 0; i < n; i++) {
      const x = hash(seed + i * 1.1) * total - ox, y = hash(seed + i * 2.3 + 5) * h, r = 14 + hash(seed + i * 3.7) * 60;
      if (x < -130 || x > w + 130) continue;
      g.globalAlpha = (0.025 + hash(seed + i * 9.3) * 0.035) * strength;
      g.fillStyle = hash(seed + i * 5.1) > 0.5 ? '#fff6dc' : '#3a2a1e';
      g.beginPath(); g.ellipse(x, y, r * 1.8, r * 0.55, (hash(seed + i * 4.4) - 0.5) * 0.5, 0, TAU); g.fill();
    }
    const m = Math.round((total * h) / 260);
    g.globalAlpha = 0.05 * strength;
    for (let i = 0; i < m; i++) {
      const x = hash(seed + i * 1.93) * total - ox; if (x < 0 || x > w) continue;
      g.fillStyle = hash(seed + i * 0.77) > 0.5 ? '#fff' : '#241812';
      g.fillRect(x, hash(seed + i * 2.71) * h, 1.3, 1.3);
    }
    g.restore();
  }
  const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  // ------------------------------------------------------------------ view + film stock
  // 720 design units high. The middle 960 units (4:3, the Academy frame) hold the action; wider screens see more
  // background, narrower ones letterbox.
  let filmScale = 1;
  // Safari gives out canvases that stay empty once a page has used its share: the scenery then vanishes and only the
  // black base and the line-drawn cast remain. Look at every painted layer; if one is empty, paint them all smaller.
  function painted(S) {
    // put one solid dot in a corner of each layer, see whether it is there, and put the corner back as it was
    const p = mkCanvas(1, 1), g = p.getContext('2d', { willReadFrequently: true }), q = mkCanvas(1, 1), h = q.getContext('2d'); if (!g || !h) return false;
    for (const cv of [S.sky, ...Object.values(S.layers).flatMap((l) => l.tiles.map((t) => t.cv))]) {
      const c = cv.getContext('2d'); if (!c) return false;
      c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
      h.clearRect(0, 0, 1, 1); h.drawImage(cv, 0, 0, 1, 1, 0, 0, 1, 1); c.fillStyle = '#fff'; c.fillRect(0, 0, 1, 1);
      g.clearRect(0, 0, 1, 1); g.drawImage(cv, 0, 0, 1, 1, 0, 0, 1, 1); const ok = g.getImageData(0, 0, 1, 1).data[3] > 200;
      c.clearRect(0, 0, 1, 1); c.drawImage(q, 0, 0); c.restore(); if (!ok) return false;
    }
    return true;
  }
  function fitView(cv) {
    const box = window.AHFilmBox || {};                        // the stand-alone player: { w, h, lines } (the game fills the window)
    const iw = Math.max(1, box.w || innerWidth), ih = Math.max(1, box.h || innerHeight), dpr = Math.min(3, window.devicePixelRatio || 1);
    const coarse = (() => { try { return matchMedia('(pointer:coarse)').matches; } catch (_) { return false; } })();
    const aspect = iw / ih, cap = (box.lines || (coarse ? 640 : 720)) * filmScale;
    let H = Math.round(Math.min(cap, Math.max(300, ih * dpr))), W = Math.round(H * aspect);
    if (W > 1920) { W = 1920; H = Math.round(W / aspect); }
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const wide = aspect >= 4 / 3;
    const s = wide ? H / VH : W / (SAFE * 2);                 // px per design unit
    const half = wide ? Math.min(MAXHALF, W / 2 / s) : SAFE;  // visible half width (design units)
    const ph = VH * s, py = Math.round((H - ph) / 2);
    return { W, H, s, half, ox: W / 2, oy: py, ph, key: W + 'x' + H };
  }
  function makeFilm(V) {
    const tiles = [0, 1, 2].map(() => {
      const c = mkCanvas(160, 160), g = c.getContext('2d'), im = g.createImageData(160, 160), d = im.data;
      for (let i = 0; i < d.length; i += 4) { const v = 96 + Math.random() * 64 + (Math.random() < 0.02 ? 70 : 0); d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
      g.putImageData(im, 0, 0); return c;
    });
    const vig = mkCanvas(V.W, V.H), g = vig.getContext('2d');
    const r = Math.hypot(V.W, V.H) / 2, grd = g.createRadialGradient(V.W / 2, V.H / 2, r * 0.45, V.W / 2, V.H / 2, r * 1.02);
    grd.addColorStop(0, 'rgba(30,14,6,0)'); grd.addColorStop(0.7, 'rgba(30,14,6,.13)'); grd.addColorStop(1, 'rgba(18,8,3,.55)');
    g.fillStyle = grd; g.fillRect(0, 0, V.W, V.H);
    // rounded projector gate
    const rad = V.H * 0.045; g.fillStyle = '#050302'; g.beginPath(); g.rect(0, 0, V.W, V.H);
    const x0 = V.ox - V.half * V.s, x1 = V.ox + V.half * V.s, y0 = V.oy, y1 = V.oy + V.ph;
    g.moveTo(x0 + rad, y0); g.arcTo(x0, y0, x0, y1, rad); g.arcTo(x0, y1, x1, y1, rad); g.arcTo(x1, y1, x1, y0, rad); g.arcTo(x1, y0, x0, y0, rad); g.closePath();
    g.fill('evenodd');
    return { tiles, vig };
  }
  // age: 0..1 (how worn the print looks)
  function filmPost(g, V, film, frame, age) {
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
    g.globalCompositeOperation = 'multiply'; g.fillStyle = '#f6e7c8'; g.fillRect(0, 0, V.W, V.H);
    g.globalCompositeOperation = 'overlay'; g.globalAlpha = 0.18 + age * 0.14;
    const t = film.tiles[frame % 3]; g.save(); g.translate(-Math.floor(hash(frame * 1.7) * 160), -Math.floor(hash(frame * 2.9 + 4) * 160));
    g.fillStyle = g.createPattern(t, 'repeat'); g.fillRect(0, 0, V.W + 160, V.H + 160); g.restore();
    g.globalCompositeOperation = 'source-over';
    const dust = 1 + Math.floor(hash(frame * 3.3) * (1.5 + age * 6));
    for (let i = 0; i < dust; i++) {
      const x = hash(frame * 5.1 + i) * V.W, y = hash(frame * 6.7 + i * 3) * V.H, r = (0.5 + hash(frame + i * 7) * 1.8) * V.s;
      g.globalAlpha = 0.3 + hash(frame * 2 + i) * 0.4; g.fillStyle = hash(frame * 9 + i) > 0.35 ? '#120a06' : '#fff7e0';
      g.beginPath(); g.ellipse(x, y, r * (1 + hash(i + frame) * 2), r, hash(i * 3 + frame) * 3, 0, TAU); g.fill();
    }
    if (hash(frame * 0.37) < 0.1 + age * 0.35) {
      const x = hash(Math.floor(frame / 5) * 4.1) * V.W + (hash(frame) - 0.5) * 3;
      g.globalAlpha = 0.18 + age * 0.22; g.fillStyle = '#fff7e0'; g.fillRect(x, 0, Math.max(1, V.s * 0.9), V.H);
    }
    const fl = (hash(frame * 0.91) - 0.5) * (0.06 + age * 0.12);
    g.globalAlpha = Math.abs(fl); g.fillStyle = fl > 0 ? '#fff4d6' : '#000'; g.fillRect(0, 0, V.W, V.H);
    g.globalAlpha = 1; g.drawImage(film.vig, 0, 0);
  }
  // design-space transform (x = 0 is the middle of the frame); zoom is about (zx, zy)
  function designSpace(g, V, wx = 0, wy = 0, zoom = 1, zx = 0, zy = VH / 2) {
    const s = V.s * zoom;
    g.setTransform(s, 0, 0, s, V.ox + (wx + zx * (1 - zoom)) * V.s, V.oy + (wy + zy * (1 - zoom)) * V.s);
  }
  // iris: black everywhere except a circle (design units)
  function iris(g, V, cx, cy, r) {
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#050302'; g.beginPath(); g.rect(0, 0, V.W, V.H);
    if (r > 0.5) { const x = V.ox + cx * V.s, y = V.oy + cy * V.s; g.moveTo(x + r * V.s, y); g.arc(x, y, r * V.s, 0, TAU); }
    g.fill('evenodd');
    if (r > 0.5) { g.beginPath(); g.arc(V.ox + cx * V.s, V.oy + cy * V.s, r * V.s, 0, TAU); g.strokeStyle = 'rgba(5,3,2,.55)'; g.lineWidth = 10 * V.s; g.stroke(); }
  }

  // ------------------------------------------------------------------ the painted park
  // Painted layers (no ink line, gouache texture) are rendered once into tiles; anything that moves is a cel on top.
  // World x is measured on the ground plane: the entrance arch stands at x = 0, the road outside is x < 0 and the
  // park's lawns are x > 0. cam = the world x at the middle of the frame.
  const CAMMIN = -1300, CAMMAX = 1750;
  const LAYERS = { far: 0.12, mid: 0.32, near: 0.62, plane: 1, fore: 1.6 };

  function makeWorld(V) {
    const S = { layers: {}, flags: [], bulbs: [], clouds: [] };
    const TILE = Math.max(400, Math.floor(1900 / V.s));                 // design units per tile (<= ~1900 px)
    const layer = (name, y0, y1, paint, seed) => {
      const p = LAYERS[name], x0 = CAMMIN * p - V.half - 70, x1 = CAMMAX * p + V.half + 70, tiles = [];
      for (let tx = x0; tx < x1; tx += TILE) {
        const w = Math.min(TILE, x1 - tx), cv = mkCanvas(w * V.s, (y1 - y0) * V.s), g = cv.getContext('2d');
        g.scale(V.s, V.s); g.translate(-tx, -y0); paint(g, x0, x1);
        g.setTransform(1, 0, 0, 1, 0, 0); g.scale(V.s, V.s); paintTexture(g, w, y1 - y0, seed, 1, tx - x0, x1 - x0);
        tiles.push({ cv, x: tx, w });
      }
      S.layers[name] = { tiles, y0, h: y1 - y0, p };
    };
    const grad = (g, x0, y0, x1, y1, a, b) => { const q = g.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, a); q.addColorStop(1, b); return q; };
    const hills = (g, x0, x1, base, amp, seed, fillTop, fillBot, bottom) => {
      g.beginPath(); g.moveTo(x0, bottom);
      for (let x = x0; x <= x1 + 40; x += 40) g.lineTo(x, base - (noise1(x * 0.0021 + seed) * 0.6 + noise1(x * 0.0063 + seed * 3) * 0.4 + 0.5) * amp);
      g.lineTo(x1 + 40, bottom); g.closePath(); g.fillStyle = grad(g, 0, base - amp, 0, bottom, fillTop, fillBot); g.fill();
    };
    const tree = (g, x, y, r, c0, c1) => {
      g.fillStyle = '#6b4a35'; g.fillRect(x - r * 0.09, y - r * 0.9, r * 0.18, r * 0.95);
      for (const [dx, dy, q] of [[-0.42, -1.25, 0.62], [0.4, -1.3, 0.66], [0, -1.72, 0.74], [0, -1.2, 0.6]]) { g.beginPath(); circle(g, x + dx * r, y + dy * r, q * r); g.fillStyle = c1; g.fill(); }
      for (const [dx, dy, q] of [[-0.5, -1.36, 0.52], [0.3, -1.42, 0.56], [-0.08, -1.84, 0.62]]) { g.beginPath(); circle(g, x + dx * r, y + dy * r, q * r); g.fillStyle = c0; g.fill(); }
    };
    const poplar = (g, x, y, h, c0, c1) => { g.beginPath(); g.ellipse(x, y - h * 0.55, h * 0.16, h * 0.56, 0, 0, TAU); g.fillStyle = c1; g.fill(); g.beginPath(); g.ellipse(x - h * 0.035, y - h * 0.58, h * 0.11, h * 0.5, 0, 0, TAU); g.fillStyle = c0; g.fill(); };
    // striped show tent; returns the top of its pole (a flag goes there)
    const tent = (g, x, y, w, h, a, b) => {
      const roofH = h * 0.5, bodyH = h * 0.42, n = Math.max(6, Math.round(w / 26)), top = y - bodyH - roofH;
      for (let k = 0; k < n; k++) { g.fillStyle = k % 2 ? a : b; g.fillRect(x - w * 0.44 + (k * w * 0.88) / n, y - bodyH, (w * 0.88) / n + 0.6, bodyH); }
      g.fillStyle = 'rgba(40,24,16,.16)'; g.fillRect(x + w * 0.12, y - bodyH, w * 0.32, bodyH);
      for (let k = 0; k < n; k++) {
        const u0 = k / n, u1 = (k + 1) / n, xa = x - w / 2 + u0 * w, xb = x - w / 2 + u1 * w;
        g.beginPath(); g.moveTo(x, top); g.quadraticCurveTo(lerp(x, xa, 0.55), y - bodyH - roofH * 0.3, xa, y - bodyH); g.lineTo(xb, y - bodyH); g.quadraticCurveTo(lerp(x, xb, 0.55), y - bodyH - roofH * 0.3, x, top); g.closePath();
        g.fillStyle = k % 2 ? b : a; g.fill();
      }
      g.beginPath(); g.moveTo(x, top); g.quadraticCurveTo(x + w * 0.3, y - bodyH - roofH * 0.3, x + w / 2, y - bodyH); g.lineTo(x + w * 0.1, y - bodyH); g.closePath(); g.fillStyle = 'rgba(40,24,16,.15)'; g.fill();
      for (let k = 0; k < n; k++) { g.beginPath(); circle(g, x - w / 2 + ((k + 0.5) * w) / n, y - bodyH + 1, w / n / 2); g.fillStyle = k % 2 ? b : a; g.fill(); }
      // the doorway is open and lit: warm light, a fringe of bunting
      g.fillStyle = '#f3cf7a'; g.beginPath(); g.moveTo(x - w * 0.08, y); g.quadraticCurveTo(x, y - bodyH * 0.95, x + w * 0.08, y); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,250,220,.5)'; g.beginPath(); g.moveTo(x - w * 0.045, y); g.quadraticCurveTo(x, y - bodyH * 0.7, x + w * 0.045, y); g.closePath(); g.fill();
      g.fillStyle = '#5a4336'; g.fillRect(x - 1.5, top - h * 0.2, 3, h * 0.22);
      return [x, top - h * 0.2];
    };
    const pennants = (g, a, b, y, sag, size, cols) => {
      g.beginPath(); g.moveTo(a, y); g.quadraticCurveTo((a + b) / 2, y + sag * 2, b, y); g.strokeStyle = '#5a4a3a'; g.lineWidth = 1.6; g.stroke();
      const n = Math.max(4, Math.round((b - a) / (size * 1.5)));
      for (let k = 0; k < n; k++) {
        const u = (k + 0.5) / n, x = lerp(a, b, u), yy = y + Math.sin(u * Math.PI) * sag * 1.0;
        g.beginPath(); g.moveTo(x - size * 0.5, yy); g.lineTo(x + size * 0.5, yy + 1); g.lineTo(x, yy + size * 1.2); g.closePath(); g.fillStyle = cols[k % cols.length]; g.fill();
      }
    };

    // ---- sky (fixed; drawn at the view's scale)
    {
      const cv = mkCanvas(V.half * 2 * V.s, VH * V.s), g = cv.getContext('2d'); g.scale(V.s, V.s);
      const q = g.createLinearGradient(0, 0, 0, 560); q.addColorStop(0, C.sky0); q.addColorStop(0.5, C.sky1); q.addColorStop(1, C.sky2);
      g.fillStyle = q; g.fillRect(0, 0, V.half * 2, VH);
      const sx = V.half + 300, sy = 150;
      for (const [r, a] of [[210, 0.07], [150, 0.1], [104, 0.16]]) { g.beginPath(); circle(g, sx, sy, r); g.fillStyle = `rgba(255,244,205,${a})`; g.fill(); }
      g.beginPath(); circle(g, sx, sy, 64); g.fillStyle = '#fdf0c2'; g.fill();
      paintTexture(g, V.half * 2, VH, 3, 1.5);
      S.sky = cv;
    }
    // ---- clouds (cel-like sprites that drift)
    for (let k = 0; k < 3; k++) {
      const w = 300, h = 130, cv = mkCanvas(w * V.s, (h + 40) * V.s), g = cv.getContext('2d'); g.scale(V.s, V.s); g.translate(0, 40);
      const lumps = [[70, 86, 44], [118, 62, 54], [176, 56, 60], [228, 80, 46], [150, 92, 50]].map(([x, y, r], i) => [x + (hash(k * 9 + i) - 0.5) * 24, y + (hash(k * 5 + i + 3) - 0.5) * 12, r * (0.85 + hash(k + i * 2) * 0.3)]);
      g.beginPath(); for (const [x, y, r] of lumps) circle(g, x, y, r); g.rect(48, 84, 204, 34); g.fillStyle = '#e3dcc0'; g.fill();
      g.beginPath(); for (const [x, y, r] of lumps) circle(g, x - 6, y - 7, r * 0.9); g.fillStyle = '#fbf6e2'; g.fill();
      g.globalCompositeOperation = 'destination-out'; g.fillRect(0, 112, w, 30); g.globalCompositeOperation = 'source-over';
      g.setTransform(1, 0, 0, 1, 0, 0); g.scale(V.s, V.s); paintTexture(g, w, h + 40, 40 + k, 0.8);
      S.clouds.push(cv);
    }
    // ---- far: hazy hills and the park's skyline of small tents and towers
    layer('far', 250, 600, (g, x0, x1) => {
      hills(g, x0, x1, 470, 90, 1.3, '#a9c9ae', '#b9d2b0', 600);
      const n = Math.round((x1 - x0) / 70);
      for (let k = 0; k < n; k++) {
        const x = x0 + (k + 0.5) * ((x1 - x0) / n) + (hash(k * 3.1) - 0.5) * 40, y = 452 + hash(k * 1.7) * 26, kind = k % 4;
        g.fillStyle = '#86b0a3';
        if (kind === 0) { g.beginPath(); g.moveTo(x - 26, y); g.lineTo(x, y - 46); g.lineTo(x + 26, y); g.closePath(); g.fill(); g.fillRect(x - 0.8, y - 58, 1.6, 14); if (k % 8 === 0) S.flags.push({ L: 'far', x, y: y - 58, s: 0.45, c: k % 3 }); }
        else if (kind === 1) { g.fillRect(x - 7, y - 80, 14, 80); g.beginPath(); g.moveTo(x - 12, y - 80); g.lineTo(x, y - 104); g.lineTo(x + 12, y - 80); g.closePath(); g.fill(); }
        else if (kind === 2) { g.beginPath(); g.arc(x, y - 22, 26, Math.PI, 0); g.fill(); g.fillRect(x - 26, y - 22, 52, 22); }
        else { g.beginPath(); g.moveTo(x - 40, y); g.lineTo(x - 14, y - 34); g.lineTo(x + 14, y - 34); g.lineTo(x + 40, y); g.closePath(); g.fill(); }
      }
      hills(g, x0, x1, 520, 50, 4.4, '#9cc0a2', '#a8c8a2', 600);
    }, 21);
    // ---- mid: the show grounds (striped tents, a domed pavilion, trees)
    layer('mid', 150, 640, (g, x0, x1) => {
      hills(g, x0, x1, 540, 46, 7.7, '#8fb489', '#86ab7c', 640);
      const tents = [[-640, 170, 230, '#c9584a', '#efe2c4'], [-300, 150, 200, '#e3ad3d', '#efe2c4'], [40, 130, 170, '#4f8f86', '#efe2c4'],
        [210, 190, 250, '#c9584a', '#efe2c4'], [520, 160, 210, '#e3ad3d', '#efe2c4'], [690, 140, 190, '#4f8f86', '#efe2c4']];
      for (let k = 0; k < 22; k++) { const x = x0 + hash(k * 2.3 + 1) * (x1 - x0); if (tents.some((q) => Math.abs(q[0] - x) < q[1] * 0.6) || Math.abs(x - 370) < 150) continue; k % 3 ? tree(g, x, 548 + hash(k) * 14, 34 + hash(k * 5) * 16, '#7fae79', '#5f9366') : poplar(g, x, 552, 120 + hash(k * 7) * 50, '#79a877', '#5c8f64'); }
      tents.forEach(([x, w, h, a, b], i) => { const top = tent(g, x, 556, w, h, a, b); S.flags.push({ L: 'mid', x: top[0], y: top[1], s: 0.9, c: i % 3 }); });
      // the pavilion: cream walls, a gold dome, a red door with a star
      const px = 370, py = 542;
      g.fillStyle = grad(g, px - 110, 0, px + 110, 0, '#efdfb6', '#d4c094'); g.fillRect(px - 110, py - 170, 220, 170);
      g.fillStyle = '#b9643f'; g.fillRect(px - 122, py - 184, 244, 18);
      g.beginPath(); g.ellipse(px, py - 184, 96, 82, 0, Math.PI, 0); g.fillStyle = grad(g, px - 96, 0, px + 96, 0, '#e6b54a', '#c08a2c'); g.fill();
      g.beginPath(); g.ellipse(px - 26, py - 210, 30, 40, -0.4, Math.PI, 0); g.fillStyle = 'rgba(255,240,190,.35)'; g.fill();
      g.fillStyle = '#5a4336'; g.fillRect(px - 1.5, py - 300, 3, 36); S.flags.push({ L: 'mid', x: px, y: py - 300, s: 0.9, c: 2 });
      for (const dx of [-74, 74]) { g.fillStyle = '#7fb3b3'; g.beginPath(); g.moveTo(px + dx - 16, py - 60); g.lineTo(px + dx - 16, py - 112); g.arc(px + dx, py - 112, 16, Math.PI, 0); g.lineTo(px + dx + 16, py - 60); g.closePath(); g.fill(); }
      g.fillStyle = '#c4553e'; g.beginPath(); g.moveTo(px - 31, py); g.lineTo(px - 31, py - 81); g.arc(px, py - 81, 31, Math.PI, 0); g.lineTo(px + 31, py); g.closePath(); g.fill();
      g.beginPath(); star(g, px, py - 78, 14); g.fillStyle = '#f2c95a'; g.fill();
      hills(g, x0, x1, 590, 30, 2.2, '#88ad78', '#7fa56e', 640);
    }, 33);
    // ---- near: hedge, the picket fence along the road, lamp posts strung with bulbs and pennants
    layer('near', 330, 660, (g, x0, x1) => {
      for (let x = x0; x < x1; x += 46) { g.beginPath(); circle(g, x + hash(x) * 20, 520 + hash(x * 1.3) * 8, 36 + hash(x * 2.1) * 12); g.fillStyle = '#5f8f63'; g.fill(); }
      for (let x = x0; x < x1; x += 46) { g.beginPath(); circle(g, x + hash(x) * 20 - 6, 514 + hash(x * 1.3) * 8, 26 + hash(x * 2.1) * 10); g.fillStyle = '#76a672'; g.fill(); }
      const fenceEnd = -230;
      g.fillStyle = '#efe4c8';
      for (let x = Math.floor(x0 / 26) * 26; x < Math.min(x1, fenceEnd); x += 26) { g.beginPath(); g.moveTo(x, 600); g.lineTo(x, 520); g.lineTo(x + 8, 508); g.lineTo(x + 16, 520); g.lineTo(x + 16, 600); g.closePath(); g.fill(); g.fillStyle = '#d3c39c'; g.fillRect(x + 11, 520, 5, 80); g.fillStyle = '#efe4c8'; }
      g.fillStyle = '#e2d5b3'; g.fillRect(x0, 532, fenceEnd - x0, 7); g.fillRect(x0, 552, fenceEnd - x0, 6);
      // flower boxes inside the park
      for (let x = 120; x < x1; x += 150) { g.fillStyle = '#b9643f'; g.fillRect(x - 40, 530, 80, 24); g.fillStyle = 'rgba(40,20,10,.2)'; g.fillRect(x + 14, 530, 26, 24); for (let k = 0; k < 7; k++) { g.beginPath(); circle(g, x - 34 + k * 11, 525 - hash(x + k) * 8, 7); g.fillStyle = ['#e9968a', '#f2d27a', '#fbf5e4'][k % 3]; g.fill(); } }
      const posts = []; for (let x = Math.ceil(x0 / 330) * 330 - 165; x < x1; x += 330) posts.push(x);
      for (const x of posts) {
        if (Math.abs(x) < 60) continue;
        g.fillStyle = '#3f5f5c'; g.fillRect(x - 4, 372, 8, 280); g.fillRect(x - 10, 632, 20, 22);
        g.beginPath(); circle(g, x, 362, 15); g.fillStyle = '#fdf0c2'; g.fill(); g.beginPath(); circle(g, x - 4, 358, 7); g.fillStyle = '#fffbe8'; g.fill();
        g.fillStyle = '#3f5f5c'; g.fillRect(x - 12, 374, 24, 5);
      }
      for (let i = 0; i + 1 < posts.length; i++) {
        const a = posts[i], b = posts[i + 1];
        g.beginPath(); g.moveTo(a, 384); g.quadraticCurveTo((a + b) / 2, 460, b, 384); g.strokeStyle = '#3f5f5c'; g.lineWidth = 1.8; g.stroke();
        for (let k = 1; k < 9; k++) { const u = k / 9, x = lerp(a, b, u), y = 384 + Math.sin(u * Math.PI) * 38 + 6; S.bulbs.push({ x, y, k: i * 9 + k }); }
        if (a > 0) pennants(g, a, b, 378, 30, 18, ['#c9584a', '#f2c95a', '#efe2c4', '#4f8f86']);
      }
    }, 47);
    // ---- plane: the ground the characters stand on (a dirt road outside, a paved promenade inside)
    layer('plane', 540, 720, (g, x0, x1) => {
      g.fillStyle = grad(g, 0, 548, 0, 720, '#9bb86f', '#7f9f58'); g.fillRect(x0, 556, x1 - x0, 170);
      g.beginPath(); g.moveTo(x0, 584); for (let x = x0; x <= x1 + 60; x += 60) g.lineTo(x, 584 + noise1(x * 0.006) * 5); g.lineTo(x1 + 60, 720); g.lineTo(x0, 720); g.closePath();
      g.fillStyle = grad(g, 0, 584, 0, 720, '#ecd9a8', '#d2b983'); g.fill();
      const N = Math.round((x1 - x0) / 9);
      for (let k = 0; k < N; k++) { const x = x0 + hash(k * 1.9) * (x1 - x0), y = 592 + hash(k * 3.3) * 120; g.beginPath(); g.ellipse(x, y, 5 + hash(k) * 14, 1.6 + hash(k * 2) * 2.4, 0, 0, TAU); g.fillStyle = hash(k * 7) > 0.5 ? 'rgba(255,246,214,.5)' : 'rgba(160,128,80,.3)'; g.fill(); }
      // paving stones inside the gate
      for (let x = 260; x < x1; x += 52) for (let r = 0; r < 3; r++) { const xx = x + (r % 2) * 26 + (hash(x + r) - 0.5) * 6, yy = 604 + r * 36; g.beginPath(); g.ellipse(xx, yy, 21 + r * 3, 6 + r * 2.4, 0, 0, TAU); g.fillStyle = 'rgba(190,150,96,.32)'; g.fill(); }
      const M = Math.round((x1 - x0) / 15);
      for (let k = 0; k < M; k++) { const x = x0 + hash(k * 2.7 + 9) * (x1 - x0), y = 560 + hash(k * 4.1) * 22; g.beginPath(); g.moveTo(x - 5, y + 6); g.lineTo(x - 2, y - 6); g.lineTo(x, y + 4); g.lineTo(x + 3, y - 8); g.lineTo(x + 6, y + 6); g.closePath(); g.fillStyle = hash(k) > 0.5 ? '#86a85f' : '#a9c47c'; g.fill(); }
      for (const sx of [-236, 236]) { g.beginPath(); g.ellipse(sx + 18, 616, 62, 9, 0, 0, TAU); g.fillStyle = 'rgba(70,52,30,.28)'; g.fill(); }
    }, 59);
    // ---- foreground: bushes framing the static shots, low flowers along the bottom elsewhere
    layer('fore', 470, 720, (g, x0, x1) => {
      const bush = (x, w, h) => {
        for (let k = 0; k < 7; k++) { g.beginPath(); circle(g, x + (k / 6 - 0.5) * w, 722 - h * (0.55 + hash(x + k) * 0.45), h * 0.5); g.fillStyle = '#3f7068'; g.fill(); }
        for (let k = 0; k < 7; k++) { g.beginPath(); circle(g, x + (k / 6 - 0.5) * w - 8, 716 - h * (0.55 + hash(x + k) * 0.45), h * 0.36); g.fillStyle = '#56887a'; g.fill(); }
        for (let k = 0; k < 9; k++) { const fx = x + (hash(x * 3 + k) - 0.5) * w, fy = 716 - h * (0.3 + hash(x * 5 + k) * 0.6); g.beginPath(); for (let q = 0; q < 5; q++) circle(g, fx + Math.cos(q * 1.257) * 7, fy + Math.sin(q * 1.257) * 7, 5.5); g.fillStyle = k % 2 ? '#f0d9a0' : '#d97a66'; g.fill(); g.beginPath(); circle(g, fx, fy, 4); g.fillStyle = '#e3ad3d'; g.fill(); }
      };
      // only low clumps along the bottom edge: they pass in front of the lawn, never in front of anybody's feet
      for (let x = x0 + 60; x < x1; x += 300 + hash(x) * 220) bush(x, 150 + hash(x * 3) * 60, 40 + hash(x * 5) * 14);
    }, 71);
    // ---- the entrance arch (its own cel-painted sprite, on the plane)
    {
      const w = 660, h = 620, cv = mkCanvas(w * V.s, h * V.s), g = cv.getContext('2d'); g.scale(V.s, V.s); g.translate(w / 2, 0);
      const base = 612, topY = 236;
      for (const sx of [-1, 1]) {
        const x = sx * 236;
        cel(g, (q) => { q.rect(x - 30, topY, 60, base - topY); }, C.cream, C.creamSh, 3.6, 8);
        g.save(); g.beginPath(); g.rect(x - 30, topY, 60, base - topY); g.clip();
        for (let y = topY - 60; y < base; y += 62) { g.beginPath(); g.moveTo(x - 32, y + 44); g.lineTo(x + 32, y); g.lineTo(x + 32, y + 28); g.lineTo(x - 32, y + 72); g.closePath(); g.fillStyle = C.red; g.fill(); }
        g.fillStyle = 'rgba(60,30,20,.2)'; g.fillRect(x + 12, topY, 18, base - topY); g.restore();
        g.beginPath(); g.rect(x - 30, topY, 60, base - topY); g.strokeStyle = C.ink; g.lineWidth = 3.6; g.stroke();
        cel(g, (q) => { q.rect(x - 40, base - 22, 80, 26); }, C.tealDk, null, 3.4);
        cel(g, (q) => { q.rect(x - 40, topY - 14, 80, 20); }, C.mustard, C.mustardSh, 3.4, 4);
        cel(g, (q) => { circle(q, x, topY - 38, 24); }, '#fdf0c2', '#e9d49a', 3.4, 6);
      }
      cel(g, (q) => { q.moveTo(-276, topY - 14); q.bezierCurveTo(-276, -10, 276, -10, 276, topY - 14); q.lineTo(196, topY - 14); q.bezierCurveTo(196, 90, -196, 90, -196, topY - 14); q.closePath(); }, C.teal, C.tealDk, 3.8, 9);
      g.save(); g.beginPath(); g.moveTo(-276, topY - 14); g.bezierCurveTo(-276, -10, 276, -10, 276, topY - 14); g.lineTo(196, topY - 14); g.bezierCurveTo(196, 90, -196, 90, -196, topY - 14); g.closePath(); g.clip();
      for (let k = 0; k < 11; k++) { const a = Math.PI + (k + 0.5) * (Math.PI / 11); g.beginPath(); star(g, Math.cos(a) * 236, topY - 14 + Math.sin(a) * 180, 12, a); g.fillStyle = C.mustard; g.fill(); }
      g.restore();
      cel(g, (q) => star(q, 0, 40, 34), C.mustard, C.mustardSh, 3.6, 5);
      paintTexture(g, w, h, 83, 0.7);
      S.arch = { cv, w, h };
    }
    S.release = () => {
      for (const k of Object.keys(S.layers)) for (const t of S.layers[k].tiles) t.cv.width = 0;
      S.sky.width = 0; S.arch.cv.width = 0; for (const c of S.clouds) c.width = 0;
      for (const k of ['endCard']) if (S[k]) S[k].width = 0;
    };
    return S;
  }

  // a waving flag: the cloth is re-drawn every frame from a travelling wave (it is not a rotated picture)
  function flag(g, x, y, s, col, t, id) {
    const len = 54 * s, h = 30 * s, n = 6, top = [], bot = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n, wv = Math.sin(t * 7 - u * 5.2 + id) * 7 * s * u + Math.sin(t * 3.1 - u * 2.5 + id * 2) * 4 * s * u;
      top.push(x + u * len, y + wv + u * 3 * s); bot.push(x + u * len * (1 - 0.06 * Math.sin(t * 7 + id)), y + h * (1 - u * 0.25) + wv * 1.15 + u * 3 * s);
    }
    const pts = top.slice(); for (let i = n; i >= 0; i--) pts.push(bot[i * 2], bot[i * 2 + 1]);
    if (s > 0.6) cel(g, (q) => { q.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) q.lineTo(jit(pts[i], id * 31 + i), jit(pts[i + 1], id * 37 + i)); q.closePath(); }, col[0], col[1], 2.6 * Math.max(0.7, s), 4 * s);
    else { g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); g.fillStyle = col[0]; g.fill(); }
  }
  const FLAGCOL = [[C.red, C.redSh], [C.mustard, C.mustardSh], [C.cream, C.creamSh]];

  // The park's name board over the gate. It swings in from the depth of the picture (S1); afterwards it just hangs.
  // mq: {appear 0..1, t (beat clock), swing (rad), letters: film time the letters started}
  function drawMarquee(g, ax, mq) {
    const a = mq.appear; if (a <= 0) return;
    const sc = lerp(0.18, 1, EASE.ob(a)), lift = (1 - EASE.o(a)) * 80;
    g.save(); g.translate(ax, 84 - lift); g.rotate(mq.swing); g.scale(sc, sc);
    // chains
    g.strokeStyle = C.ink; g.lineWidth = 3; g.beginPath(); for (const x of [-150, 150]) { g.moveTo(x, -20); g.lineTo(x, 14); } g.stroke();
    for (const x of [-150, 150]) for (let k = 0; k < 3; k++) { g.beginPath(); g.ellipse(x, -14 + k * 11, 3, 5.5, 0, 0, TAU); g.lineWidth = 2; g.stroke(); }
    // scalloped board with bulbs
    const bw = 220, by0 = 12, by1 = 168;
    const edge = (q) => { q.moveTo(-bw, by0 + 10); for (let k = 0; k <= 10; k++) { const x = lerp(-bw, bw, k / 10); q.quadraticCurveTo(x - bw / 10, by0 - 14, x, by0 + 4); } q.lineTo(bw + 8, (by0 + by1) / 2); q.lineTo(bw, by1); q.quadraticCurveTo(0, by1 + 14, -bw, by1); q.lineTo(-bw - 8, (by0 + by1) / 2); q.closePath(); };
    cel(g, edge, C.red, C.redSh, 3.8, 7);
    cel(g, (q) => { q.moveTo(-bw + 16, by0 + 18); q.lineTo(bw - 16, by0 + 18); q.lineTo(bw - 16, by1 - 12); q.quadraticCurveTo(0, by1, -bw + 16, by1 - 12); q.closePath(); }, C.paper, C.creamSh, 3, 5);
    const beat = Math.floor(mq.t / (BEAT / 2));
    for (let k = 0; k < 14; k++) { const x = lerp(-bw + 8, bw - 8, k / 13), y = k === 0 || k === 13 ? (by0 + by1) / 2 : by0 + 2; const on = (k + beat) % 2 === 0; g.beginPath(); circle(g, x, y, on ? 6 : 4.6); g.fillStyle = on ? '#fff6c8' : '#e2b35a'; g.fill(); g.strokeStyle = C.ink; g.lineWidth = 1.6; g.stroke(); }
    // lettering
    g.font = 'italic 700 17px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'italic 700 19px Georgia, "Times New Roman", serif';
    g.globalAlpha = sstep(0.3, 0.8, a); g.fillStyle = C.tealDk; g.fillText('— ' + CONFIG.welcome + ' —', 0, by0 + 31); g.globalAlpha = 1;
    bounceWord(g, CONFIG.park[0], 0, by0 + 48, 33, 9, C.red, C.redDk, mq.t, mq.letters, 0.07, 0, 300);
    bounceWord(g, CONFIG.park[1], 0, by0 + 106, 25, 7.5, C.tealDk, null, mq.t, mq.letters + 0.45, 0.06, 9, 300);
    g.restore();
  }

  // bg: {cam, zoom, zx, zy, t (scenery clock), mq (marquee or null)}
  function drawWorld(g, V, S, bg, drawActors) {
    const { cam, t } = bg, L = S.layers;
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(S.sky, V.ox - V.half * V.s, V.oy, V.half * 2 * V.s, VH * V.s);
    const view = () => designSpace(g, V, S.weave[0], S.weave[1], bg.zoom || 1, bg.zx || 0, bg.zy || 430);
    view();
    for (let k = 0; k < 6; k++) { const span = V.half * 2 + 700, x = ((((k * 431 - t * (9 + (k % 3) * 4) - cam * 0.05) % span) + span) % span) - V.half - 350, y = 60 + (k % 3) * 62 + (k % 2) * 18, sc = 0.8 + (k % 3) * 0.28; g.drawImage(S.clouds[k % 3], x, y - 40 * sc, 300 * sc, 170 * sc); }
    for (let k = 0; k < 3; k++) { const x = -V.half - 80 + (((t * 46 + k * 300 + 200) % (V.half * 2 + 500))), y = 150 + k * 34 + Math.sin(t * 1.4 + k) * 12, f = Math.sin(t * 9 + k * 2); g.beginPath(); g.moveTo(x - 13, y - f * 8); g.quadraticCurveTo(x - 6, y - 5 - f * 3, x, y); g.quadraticCurveTo(x + 6, y - 5 - f * 3, x + 13, y - f * 8); g.strokeStyle = C.ink; g.lineWidth = 2.4; g.lineCap = 'round'; g.stroke(); }
    const put = (l) => { const off = cam * l.p, lim = V.half / (bg.zoom || 1) + 40; for (const tl of l.tiles) { const x = tl.x - off; if (x > lim || x + tl.w < -lim) continue; g.drawImage(tl.cv, x, l.y0, tl.w, l.h); } };
    const flagsOf = (name) => { const l = L[name]; for (let i = 0; i < S.flags.length; i++) { const f = S.flags[i]; if (f.L !== name) continue; const x = f.x - cam * l.p; if (Math.abs(x) > V.half + 80) continue; flag(g, x, f.y, f.s, FLAGCOL[f.c % 3], t, i * 1.7); } };
    put(L.far); flagsOf('far');
    put(L.mid); flagsOf('mid');
    put(L.near);
    { const l = L.near, beat = Math.floor(t / BEAT); for (const b of S.bulbs) { const x = b.x - cam * l.p; if (Math.abs(x) > V.half + 20) continue; const on = (b.k + beat) % 2 === 0; g.beginPath(); circle(g, x, b.y, on ? 6.5 : 5); g.fillStyle = on ? ['#fdf0c2', '#f3b9a4', '#f6dc86'][b.k % 3] : ['#c9b98a', '#b7705f', '#c29a45'][b.k % 3]; g.fill(); g.strokeStyle = C.ink; g.lineWidth = 1.6; g.stroke(); } }
    put(L.plane);
    const ax = -cam;
    if (Math.abs(ax) < V.half + 400) {
      g.drawImage(S.arch.cv, ax - S.arch.w / 2, 0, S.arch.w, S.arch.h);
      for (const sx of [-1, 1]) { g.fillStyle = C.ink; g.fillRect(ax + sx * 236 - 2, 120, 4, 58); flag(g, ax + sx * 236, 122, 0.95, FLAGCOL[sx > 0 ? 0 : 1], t, 50 + sx); }
      for (let k = 0; k < 3; k++) { const bx = ax - 300 - k * 30 + Math.sin(t * 1.2 + k * 2.1) * 8, by = 250 + k * 46 + Math.sin(t * 1.8 + k) * 7, lag = Math.sin(t * 1.2 + k * 2.1 - 0.9) * 10; g.beginPath(); g.moveTo(bx, by + 40); g.bezierCurveTo(bx - lag, by + 110, ax - 262 + lag, 420, ax - 262, 470); g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke(); cel(g, (q) => ell(q, bx, by, 31, 38), FLAGCOL[k][0], FLAGCOL[k][1], 3, 6); g.beginPath(); g.ellipse(bx - 11, by - 14, 5, 10, -0.5, 0, TAU); g.fillStyle = 'rgba(255,255,255,.55)'; g.fill(); }
      drawMarquee(g, ax, bg.mq || { appear: 1, t, swing: 0, letters: -10 });
    }
    drawActors && drawActors(view);
    view(); put(L.fore);
  }

  // ------------------------------------------------------------------ the characters
  // Every character is drawn in its own space: ground at y = 0, root at x = 0, local +x = the way it faces.
  // A spine curve gives the body its line of action, limbs are rubber hose, the head is a 2.5D drawing whose
  // features slide and narrow as it turns. Nothing here is a stored picture.
  const SKIN = '#f8eeda', SKIN_SH = '#dfcdb0';          // the clown's greasepaint
  const HSKIN = '#f5d6b6', HSKIN_SH = '#dcb28e';        // people

  function skeleton(P, R) {
    const wf = 1 / Math.sqrt(Math.max(0.35, P.stretch));
    const hip = [P.shakeX || 0, -R.leg * P.legS * (1 - 0.42 * P.crouch) - P.jump - P.bob];
    const L = R.torso * P.stretch, dir = [Math.sin(P.lean), -Math.cos(P.lean)], perp = [Math.cos(P.lean), Math.sin(P.lean)];
    const top = [hip[0] + dir[0] * L, hip[1] + dir[1] * L];
    const ctl = [(hip[0] + top[0]) / 2 + perp[0] * P.bend * 24, (hip[1] + top[1]) / 2 + perp[1] * P.bend * 24];
    const sp = (u) => { const a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u; return [a * hip[0] + b * ctl[0] + c * top[0], a * hip[1] + b * ctl[1] + c * top[1]]; };
    const nm = (u) => { const tx = 2 * (1 - u) * (ctl[0] - hip[0]) + 2 * u * (top[0] - ctl[0]), ty = 2 * (1 - u) * (ctl[1] - hip[1]) + 2 * u * (top[1] - ctl[1]), l = Math.hypot(tx, ty) || 1; return [-ty / l, tx / l]; };
    const ha = P.lean * 0.5 + P.hTilt;
    const nk = R.neck + 9 * P.hSq;
    const headC = [top[0] + Math.sin(ha) * nk + P.hX, top[1] - Math.cos(ha) * nk + P.hNod];
    const sc = sp(0.86), sn = nm(0.86);
    const shL = [sc[0] - sn[0] * R.sh * wf, sc[1] - sn[1] * R.sh * wf], shR = [sc[0] + sn[0] * R.sh * wf, sc[1] + sn[1] * R.sh * wf];
    return {
      wf, hip, top, sp, nm, ha, headC, shL, shR,
      handL: [shL[0] + P.lx, shL[1] + P.ly], handR: [shR[0] + P.rx, shR[1] + P.ry],
      footL: [P.flx, -P.jump - P.fll], footR: [P.frx, -P.jump - P.frl],
    };
  }

  // ---- shared parts --------------------------------------------------------------------------------------------
  // glove / hand: palm + three fingers + thumb; open 0 (fist) .. 1 (spread). rot = where the fingers point
  function drawHand(g, x, y, rot, open, side, id, fill = C.white, shade = '#d8cfb8', s = 1) {
    g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s);
    const f = 7 + open * 13, sp = 0.2 + open * 0.42;
    cel(g, (q) => {
      for (let k = -1; k <= 1; k++) { const a = k * sp, cx = Math.sin(a) * (9 + f), cy = -Math.cos(a) * (9 + f); q.moveTo(cx + 6.4, cy); q.ellipse(cx, cy, 6.4, 6.4 + open * 2.5, a, 0, TAU); }
      const ta = side * (1.15 + open * 0.35); q.moveTo(Math.sin(ta) * 15 + 6, -Math.cos(ta) * 13); q.ellipse(Math.sin(ta) * 15, -Math.cos(ta) * 13 + 4, 5.8, 8, ta, 0, TAU);
      q.moveTo(14.5, 2); q.ellipse(0, 2, 14.5, 14, 0, 0, TAU);
    }, fill, shade, 3.2 / s, 4);
    g.strokeStyle = C.ink; g.lineWidth = 1.7 / s; g.lineCap = 'round'; g.beginPath();
    for (const k of [-0.5, 0.5]) { const a = k * sp; g.moveTo(Math.sin(a) * 9, -Math.cos(a) * 9 + 1); g.lineTo(Math.sin(a) * (8 + f * 0.8), -Math.cos(a) * (8 + f * 0.8)); }
    g.stroke(); g.restore();
  }
  // a shoe at the foot point; flip = -1 turns it to point backwards (a clown's or a front-facing stance)
  function drawShoe(g, x, y, flip, rot, id, spec) {
    g.save(); g.translate(x, y); g.rotate(rot * flip); g.scale(flip * spec.s, spec.s);
    const p = boiled(spec.pts, id), shape = (q) => spline(q, p, true, 0.9);
    cel(g, shape, spec.fill, spec.shade, 3.4 / spec.s, 5);
    if (spec.toe) { g.save(); g.beginPath(); shape(g); g.clip(); g.fillStyle = spec.toe; g.fillRect(spec.toeX, -40, 60, 60); g.restore(); g.beginPath(); shape(g); g.strokeStyle = C.ink; g.lineWidth = 3 / spec.s; g.stroke(); }
    if (spec.heel) cel(g, (q) => q.rect(-7, -2, 6, 7), spec.shade, null, 2.4 / spec.s);
    g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(spec.hx || 6, spec.hy || -12, 8, 3, -0.1, 0, TAU); g.fill();
    g.restore();
  }
  const SHOE = {
    clown: { s: 1, pts: [-17, -2, -15, -17, 2, -22, 22, -15, 42, -14, 52, -24, 47, -34, 39, -29, 44, -24, 40, -19, 30, 1, 4, 3], fill: C.red, shade: C.redSh, hy: -14 },
    dad: { s: 1, pts: [-13, -1, -12, -13, 2, -16, 17, -12, 29, -9, 34, -3, 30, 2, 2, 3], fill: '#6a4530', shade: '#4b2f20' },
    mom: { s: 1, pts: [-9, -1, -8, -10, 4, -11, 15, -7, 23, -3, 22, 1, 2, 1], fill: C.red, shade: C.redSh, heel: true, hx: 5, hy: -7 },
    kid: { s: 1, pts: [-10, -1, -10, -13, 2, -15, 13, -12, 23, -8, 26, -2, 23, 2, -2, 3], fill: C.white, shade: '#d8cfb8', toe: C.red, toeX: 14, hx: 2, hy: -10 },
  };
  // mouth: smile -1..1, open 0..1, width w. lip = lipstick colour (outline only, it is a cartoon)
  function drawMouth(g, P, mx, my, w, lip) {
    const s = P.smile, o = P.mOpen, cy0 = -s * w * 0.36, mid = s * w * 0.24;
    if (o < 0.07) {
      g.strokeStyle = lip || C.ink; g.lineWidth = lip ? 4.4 : 3.4; g.beginPath(); g.moveTo(mx - w, my + cy0); g.quadraticCurveTo(mx, my + mid * 2 - cy0 * 0.2, mx + w, my + cy0); g.stroke();
      if (s > 0.3 && !lip) { g.lineWidth = 2.6; g.beginPath(); g.moveTo(mx - w - 3, my + cy0 - 5); g.quadraticCurveTo(mx - w - 6, my + cy0, mx - w - 1, my + cy0 + 4); g.moveTo(mx + w + 3, my + cy0 - 5); g.quadraticCurveTo(mx + w + 6, my + cy0, mx + w + 1, my + cy0 + 4); g.stroke(); }
      return;
    }
    const drop = o * (w * 0.8 + Math.abs(s) * 4), shape = (q) => { q.moveTo(mx - w, my + cy0); q.quadraticCurveTo(mx, my + mid * 1.2 - (1 - Math.abs(s)) * o * 9, mx + w, my + cy0); q.quadraticCurveTo(mx + w * 0.72, my + mid + drop * 1.05, mx, my + mid + drop * 1.15); q.quadraticCurveTo(mx - w * 0.72, my + mid + drop * 1.05, mx - w, my + cy0); q.closePath(); };
    g.beginPath(); shape(g); g.fillStyle = '#571410'; g.fill();
    g.save(); g.clip(); g.beginPath(); ell(g, mx, my + mid + drop * 1.15, w * 0.62, drop * 0.5); g.fillStyle = '#d7685c'; g.fill();
    if (s > 0.45) { g.fillStyle = '#fffdf4'; g.beginPath(); g.moveTo(mx - w, my + cy0 - 2); g.quadraticCurveTo(mx, my + mid * 1.2 + 9, mx + w, my + cy0 - 2); g.lineTo(mx + w, my + cy0 - 12); g.lineTo(mx - w, my + cy0 - 12); g.closePath(); g.fill(); }
    g.restore();
    g.beginPath(); shape(g); g.strokeStyle = lip || C.ink; g.lineWidth = lip ? 3.8 : 3.2; g.stroke();
  }
  // eyes: E = {sx, y, rx, ry, skin, makeup, lashes}; returns [cx, cy, rx, ry] per eye
  function drawEyes(g, P, u, fx, E) {
    const eyes = [];
    for (const side of [-1, 1]) {
      const cx = side * E.sx * (1 - 0.18 * Math.abs(u)) + fx, cy = E.y, rx = E.rx * (1 - side * u * 0.3) * (1 + (P.eSc - 1) * 0.45), ry = E.ry * P.eSc * (1 + Math.max(0, P.lid - 1) * 0.45);
      eyes.push([cx, cy, rx, ry]);
      const open = clamp(P.lid, 0, 1);
      if (open < 0.14) {
        g.strokeStyle = C.ink; g.lineWidth = 3.4; g.beginPath();
        if (P.smile > 0.35) { g.moveTo(cx - rx, cy + 4); g.quadraticCurveTo(cx, cy - ry * 0.6, cx + rx, cy + 4); }
        else { g.moveTo(cx - rx, cy - 2); g.quadraticCurveTo(cx, cy + 8, cx + rx, cy - 2); }
        g.stroke();
        if (E.lashes) { g.lineWidth = 2.4; g.beginPath(); const ox = cx + side * rx, oy = cy + (P.smile > 0.35 ? 2 : -1); g.moveTo(ox, oy); g.lineTo(ox + side * 7, oy - 5); g.moveTo(ox - side * 3, oy - 3); g.lineTo(ox + side * 2, oy - 10); g.stroke(); }
        continue;
      }
      g.beginPath(); ell(g, cx, cy, rx, ry); g.fillStyle = '#fffdf4'; g.fill(); g.strokeStyle = C.ink; g.lineWidth = 2.8; g.stroke();
      g.save(); g.beginPath(); ell(g, cx, cy, rx, ry); g.clip();
      const pr = Math.min(rx, ry) * 0.48 * P.pup, px = cx + P.eX * (rx - pr) * 0.9, py = cy + P.eY * (ry - pr * 1.5) * 0.8 + 2;
      g.beginPath(); ell(g, px, py, pr * 0.95, pr * 1.45); g.fillStyle = C.ink; g.fill();
      if (P.sparkle > 0.05) { g.fillStyle = '#fffdf4'; g.beginPath(); star(g, px - pr * 0.35, py - pr * 0.55, pr * (0.5 + P.sparkle * 0.5), -Math.PI / 2, 0.38, 4); g.fill(); g.beginPath(); circle(g, px + pr * 0.4, py + pr * 0.5, pr * 0.22); g.fill(); }
      else { g.beginPath(); circle(g, px - pr * 0.32, py - pr * 0.62, pr * 0.34); g.fillStyle = '#fffdf4'; g.fill(); }
      if (open < 1) { const ly = cy - ry + (1 - open) * ry * 2; g.fillStyle = E.skin; g.fillRect(cx - rx - 3, cy - ry - 3, rx * 2 + 6, ly - (cy - ry) + 3); g.strokeStyle = C.ink; g.lineWidth = 2.8; g.beginPath(); g.moveTo(cx - rx - 2, ly); g.quadraticCurveTo(cx, ly + 3, cx + rx + 2, ly); g.stroke(); }
      g.restore();
      if (E.makeup) { g.strokeStyle = C.ink; g.lineWidth = 2.6; g.beginPath(); g.moveTo(cx, cy - ry - 3); g.lineTo(cx, cy - ry - 11); g.moveTo(cx, cy + ry + 3); g.lineTo(cx, cy + ry + 10); g.stroke(); }
      if (E.lashes) {
        const ly = cy - ry + (1 - open) * ry * 2;
        g.strokeStyle = C.ink; g.lineWidth = 2.4; g.beginPath();
        for (const k of [0.5, 0.85, 1.15]) { const a = -Math.PI / 2 + side * k, x = cx + Math.cos(a) * rx, y = Math.max(ly, cy + Math.sin(a) * ry); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 6 + side * 2, y + Math.sin(a) * 6 - 2); }
        g.stroke();
      }
    }
    return eyes;
  }
  function drawBrows(g, P, eyes, col, lw) {
    g.strokeStyle = col; g.lineWidth = lw;
    for (const side of [-1, 1]) { const e = eyes[side < 0 ? 0 : 1], y = e[1] - (P.lid < 0.14 ? e[3] * 0.55 : e[3] * 0.9) - 8 - P.brow * 7, a = P.browA * 6 * side, w = e[2] * 0.85; g.beginPath(); g.moveTo(e[0] - w, y + a); g.quadraticCurveTo(e[0], y - 5, e[0] + w, y - a); g.stroke(); }
  }
  // a hat in head space (origin = head centre); the clown's cone, the father's pork-pie
  function drawHat(g, bend, sq, id) {
    const bx = 0, by = 0, hw = 31, h = 66 * sq, tx = bx - 6 + bend[0], ty = by - h + bend[1] * 0.6;
    cel(g, (q) => {
      q.moveTo(jit(bx - hw, id), jit(by, id + 1));
      q.quadraticCurveTo(jit(bx - hw * 0.5 + bend[0] * 0.35, id + 2), by - h * 0.55, tx, ty);
      q.quadraticCurveTo(jit(bx + hw * 0.5 + bend[0] * 0.35, id + 3), by - h * 0.55, jit(bx + hw, id + 4), jit(by, id + 5));
      q.quadraticCurveTo(bx, by + 13 / sq, bx - hw, by); q.closePath();
    }, C.red, C.redSh, 3.4, 6);
    g.save(); g.beginPath(); g.moveTo(bx - hw, by); g.quadraticCurveTo(bx - hw * 0.5 + bend[0] * 0.35, by - h * 0.55, tx, ty); g.quadraticCurveTo(bx + hw * 0.5 + bend[0] * 0.35, by - h * 0.55, bx + hw, by); g.quadraticCurveTo(bx, by + 13 / sq, bx - hw, by); g.closePath(); g.clip();
    g.fillStyle = C.cream; for (const [dx, dy, r] of [[-9, -20, 5.5], [10, -30, 5], [-2, -43, 4]]) { g.beginPath(); circle(g, bx + dx + bend[0] * (-dy / h) * 0.5, by + dy * sq, r); g.fill(); }
    g.restore();
    cel(g, (q) => { q.moveTo(bx - hw - 3, by - 2); q.quadraticCurveTo(bx, by + 15 / sq, bx + hw + 3, by - 2); q.quadraticCurveTo(bx, by + 5, bx - hw - 3, by - 2); q.closePath(); }, C.cream, C.creamSh, 3, 3);
    cel(g, (q) => circle(q, tx + bend[0] * 0.5, ty - 5 + bend[1] * 0.3, 11.5), C.cream, C.creamSh, 3.2, 4);
  }
  function drawPorkPie(g, sq, tilt, col, band) {
    g.save(); g.rotate(tilt);
    cel(g, (q) => { ell(q, 0, 0, 52, 11); }, col[0], col[1], 3.2, 4);
    cel(g, (q) => { q.moveTo(-34, -2); q.lineTo(-31, -30 * sq); q.quadraticCurveTo(0, -38 * sq, 31, -30 * sq); q.lineTo(34, -2); q.quadraticCurveTo(0, 6, -34, -2); q.closePath(); }, col[0], col[1], 3.2, 6);
    g.save(); g.beginPath(); g.moveTo(-34, -2); g.lineTo(-31, -30 * sq); q2(g, sq); g.lineTo(34, -2); g.quadraticCurveTo(0, 6, -34, -2); g.closePath(); g.clip(); g.fillStyle = band; g.fillRect(-40, -12 * sq, 80, 9 * sq); g.restore();
    g.strokeStyle = C.ink; g.lineWidth = 2.4; g.beginPath(); g.moveTo(-26, -29 * sq); g.quadraticCurveTo(0, -24 * sq, 26, -29 * sq); g.stroke();
    g.restore();
  }
  function q2(g, sq) { g.quadraticCurveTo(0, -38 * sq, 31, -30 * sq); }

  // ---- the clown (the park's mascot; the same drawing in every shot) -------------------------------------------
  function drawClown(g, act) {
    const P = act.P, K = act.K, D = act.d, R = act.A.st.rig;
    g.lineJoin = 'round'; g.lineCap = 'round';
    const leg = (hx, hy, foot, side, col, shade, id) => {
      const ax = foot[0], ay = foot[1] - 16, d = Math.hypot(ax - hx, ay - hy), slack = Math.sqrt(Math.max(0, R.legLen * R.legLen - d * d)) * 0.5;
      const mx = (hx + ax) / 2 + side * (slack + 4), my = (hy + ay) / 2 + slack * 0.12;
      hose(g, boiled([hx, hy, mx, my, ax, ay], id), 23, col, shade);
      cel(g, (q) => { const p = boiled([ax - 15, ay - 5, ax - 8, ay + 4, ax, ay - 3, ax + 8, ay + 4, ax + 15, ay - 5, ax + 9, ay - 12, ax - 9, ay - 12], id + 20); q.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) q.lineTo(p[i], p[i + 1]); q.closePath(); }, C.cream, C.creamSh, 2.8, 3);
    };
    const hipW = 16 * K.wf;
    leg(K.hip[0] - hipW, K.hip[1] + 6, K.footL, -1, C.cream, C.creamSh, 100);
    leg(K.hip[0] + hipW, K.hip[1] + 6, K.footR, 1, C.red, C.redSh, 140);
    drawShoe(g, K.footL[0], K.footL[1], -1, P.flr, 180, SHOE.clown); drawShoe(g, K.footR[0], K.footR[1], 1, P.frr, 200, SHOE.clown);
    // torso: a bean round the spine, split cream / red like the costume
    const prof = [45, 46, 42, 37, 31, 27], n = prof.length, Lp = [], Rp = [], Sp = [];
    for (let i = 0; i < n; i++) { const u = i / (n - 1), c = K.sp(u), m = K.nm(u), r = prof[i] * K.wf; Lp.push(c[0] - m[0] * r, c[1] - m[1] * r); Rp.push(c[0] + m[0] * r, c[1] + m[1] * r); Sp.push(c[0], c[1]); }
    const outline = []; for (let i = 0; i < n; i++) outline.push(Lp[i * 2], Lp[i * 2 + 1]); for (let i = n - 1; i >= 0; i--) outline.push(Rp[i * 2], Rp[i * 2 + 1]);
    const ob = boiled(outline, 300), body = (q) => spline(q, ob, true, 0.85);
    cel(g, body, C.cream, C.creamSh, 3.6, 7);
    g.save(); g.beginPath(); body(g); g.clip();
    g.beginPath(); g.moveTo(Sp[0], Sp[1] + 30); for (let i = 0; i < n; i++) g.lineTo(Sp[i * 2], Sp[i * 2 + 1]); g.lineTo(Sp[n * 2 - 2], Sp[n * 2 - 1] - 30); g.lineTo(Rp[n * 2 - 2] + 60, Rp[n * 2 - 1] - 30); g.lineTo(Rp[0] + 60, Rp[1] + 30); g.closePath();
    g.fillStyle = C.red; g.fill();
    g.beginPath(); for (let i = 0; i < n; i++) { const x = Rp[i * 2] - 9 * K.wf, y = Rp[i * 2 + 1]; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.lineTo(Rp[n * 2 - 2] + 60, Rp[n * 2 - 1]); g.lineTo(Rp[0] + 60, Rp[1]); g.closePath(); g.fillStyle = C.redSh; g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 2.4 * boil.ink; g.beginPath(); for (let i = 0; i < n; i++) i ? g.lineTo(Sp[i * 2], Sp[i * 2 + 1]) : g.moveTo(Sp[0], Sp[1]); g.stroke();
    g.restore();
    for (const u of [0.24, 0.47, 0.7]) { const c = K.sp(u); cel(g, (q) => circle(q, jit(c[0], 330 + u), jit(c[1], 331 + u), 7.2 * K.wf), C.cream, C.creamSh, 2.6, 2.5); }
    // the hem: points of cloth that trail the hips (follow-through) and flare when he drops
    {
      const hx = D.hip[0], hy = D.hip[1], w = 52 * K.wf, y0 = K.hip[1] - 8, drop = 30 + clamp(-hy * 0.35, -10, 16), pts = [], nz = 6;
      pts.push(K.hip[0] - w, y0 - 6);
      for (let k = 0; k <= nz * 2; k++) { const u = k / (nz * 2), x = K.hip[0] - w + u * 2 * w, tip = k % 2 === 1; pts.push(jit(x + (tip ? hx * 0.75 : hx * 0.25) + (tip ? (u - 0.5) * clamp(hy * 0.5, -6, 14) : 0), 360 + k), jit(y0 + (tip ? drop : drop * 0.38), 380 + k)); }
      pts.push(K.hip[0] + w, y0 - 6);
      const hem = (q) => { q.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) q.lineTo(pts[i], pts[i + 1]); q.closePath(); };
      cel(g, hem, C.red, C.redSh, 3.2, 4);
      g.save(); g.beginPath(); hem(g); g.clip(); g.fillStyle = C.cream; g.fillRect(K.hip[0] + hx * 0.3, y0 - 20, 200, 90); g.fillStyle = C.creamSh; g.fillRect(K.hip[0] + w * 0.62 + hx * 0.3, y0 - 20, 200, 90); g.restore();
      g.beginPath(); hem(g); g.strokeStyle = C.ink; g.lineWidth = 3.2 * boil.ink; g.stroke();
    }
    // head
    const hc = K.headC, u = P.hTurn, fx = u * 17, hd = D.head;
    g.save(); g.translate(hc[0], hc[1]); g.rotate(K.ha); const hw = 1 / Math.sqrt(P.hSq); g.scale(hw, P.hSq);
    g.save(); g.translate(-hd[0] * 0.25, 44 / P.hSq + 4); g.rotate(clamp(-hd[0] * 0.006, -0.2, 0.2));
    cel(g, (q) => { for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU, x = Math.cos(a) * 40, y = Math.sin(a) * 11; q.moveTo(x + 13, y); q.ellipse(jit(x, 400 + k), jit(y, 410 + k), 13, 9.5, 0, 0, TAU); } }, C.cream, C.creamSh, 3, 3);
    g.restore();
    for (const side of [-1, 1]) {
      const sc = (1 - side * u * 0.3) * (1 + P.hairUp * 0.12), ox = side * (50 - side * u * 9) - hd[0] * 0.5, oy = -4 - hd[1] * 0.4 - P.hairUp * 16;
      const lumps = [[0, 0, 21], [-13 * side, -17, 16], [-17 * side, 9, 15], [-3 * side, 23, 13], [9 * side, -21, 13], [16 * side, 2, 12]].map(([x, y, r], i) => [ox + (x - hd[0] * 0.12 * (i % 3)) * sc + side * P.hairUp * (i % 2 ? 9 : 3), oy + (y - P.hairUp * (y < 0 ? 16 : -2)) * sc, r * sc * (1 - P.hairUp * 0.15), i]);
      cel(g, (q) => { for (const [x, y, r, i] of lumps) circle(q, jit(x, 430 + side * 9 + i), jit(y, 440 + side * 9 + i), r); }, C.orange, C.orangeSh, 3.2, 5);
    }
    const face = boiled([-50, -8, -45, -36, -23, -52, 0, -55, 23, -52, 45, -36, 50, -8, 47, 19, 31, 42, 0, 50, -31, 42, -47, 19].map((v, i) => (i % 2 ? v : v * (1 - Math.sign(v) * u * 0.05) + u * 3)), 460);
    cel(g, (q) => spline(q, face, true, 0.9), SKIN, SKIN_SH, 3.6, 7);
    g.save(); g.beginPath(); spline(g, face, true, 0.9); g.clip();
    g.fillStyle = 'rgba(233,150,138,.6)'; for (const side of [-1, 1]) { g.beginPath(); circle(g, side * 34 * (1 - side * u * 0.2) + fx * 0.9, 19, 10.5 + P.blush * 3); g.fill(); }
    drawMouth(g, P, fx * 1.12, 29, 25 * P.mW * (1 - Math.abs(u) * 0.12));
    g.restore();
    cel(g, (q) => { for (const [x, r, k] of [[-25, 12, 0], [-8, 13, 1], [10, 13, 2], [27, 11, 3]]) circle(q, jit(x + u * 4 - hd[0] * 0.15, 470 + k), jit(-50 - P.hairUp * 9 * (k % 2 ? 1.4 : 0.8), 480 + k), r * (1 + P.hairUp * 0.2)); }, C.orange, C.orangeSh, 3, 4);
    const eyes = drawEyes(g, P, u, fx, { sx: 21, y: -10, rx: 14.5, ry: 21, skin: SKIN, makeup: true });
    drawBrows(g, P, eyes, C.ink, 4.6);
    cel(g, (q) => circle(q, fx * 1.32, 10, 10), C.red, C.redSh, 3, 3.5);
    g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); circle(g, fx * 1.32 - 3.5, 6.5, 2.6); g.fill();
    if (P.sweat > 0.02) for (let k = 0; k < 2; k++) { const q = (act.t * 1.7 + k * 0.5) % 1, x = 58 + q * 26 + k * 8, y = -34 - q * 16 + q * q * 50; g.globalAlpha = P.sweat * (1 - q); cel(g, (p) => { p.moveTo(x, y - 9); p.quadraticCurveTo(x + 8, y + 3, x, y + 7); p.quadraticCurveTo(x - 8, y + 3, x, y - 9); p.closePath(); }, '#cfe6e2', null, 2.2); g.globalAlpha = 1; }
    const hatFree = P.hatFly >= 1 || P.hatH > 0.02;
    if (!hatFree) { g.save(); g.translate(-10 + u * 9, -45); g.rotate(-0.2 + u * 0.08 + clamp(hd[0] * 0.004, -0.25, 0.25)); drawHat(g, [clamp(-hd[0] * 0.9, -34, 34), clamp(-hd[1] * 0.7, -22, 22)], P.hatSq, 500); g.restore(); }
    g.restore();
    // the hat when it is off his head (held, or flying)
    const hatHome = [hc[0] + Math.sin(K.ha) * 45 - 10, hc[1] - Math.cos(K.ha) * 45 * P.hSq];
    if (hatFree) {
      let x, y, r;
      if (P.hatFly >= 1) { x = hatHome[0] + Math.sin(P.hatRot) * 10; y = hatHome[1] - P.hatFly; r = P.hatRot - 0.2; }
      else { const hx = K.handR[0] - 20, hy = K.handR[1] + 6, k = EASE.io(P.hatH); x = lerp(hatHome[0], hx, k); y = lerp(hatHome[1], hy, k); r = lerp(-0.2, 0.55 + P.hatRot, k); }
      act.hatAt = [x, y, r];
      g.save(); g.translate(x, y); g.rotate(r); drawHat(g, [clamp(-D.hand[0] * 0.5, -26, 26), 0], 1, 520); g.restore();
    }
    act.A.hooks.inFront?.(g, act);
    // arms (rubber hose) and gloves, drawn last so they play in front
    const arm = (sh, hand, side, bend, open, rot, id, lag, idx) => {
      const J = armIK(sh, [hand[0] + lag[0], hand[1] + lag[1]], R.armLen, side, act.el && act.el[idx]);
      const hx = J.wr[0], hy = J.wr[1], ex = J.el[0], ey = J.el[1];
      hosePoly(g, armPoly(boiled([sh[0], sh[1], ex, ey, hx, hy], id)), 21, C.cream, C.creamSh);
      armNote(act, J);
      const dx = hx - ex, dy = hy - ey, l = Math.hypot(dx, dy) || 1, ang = Math.atan2(dy, dx);
      g.save(); g.translate(hx - (dx / l) * 11, hy - (dy / l) * 11); g.rotate(ang);
      cel(g, (q) => { const p = boiled([-9, -15, 3, -19, -1, -10, 6, -5, 0, 0, 6, 5, -1, 10, 3, 19, -9, 15], id + 30); q.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) q.lineTo(p[i], p[i + 1]); q.closePath(); }, C.red, C.redSh, 2.8, 3);
      g.restore();
      drawHand(g, hx + (dx / l) * 5, hy + (dy / l) * 5, ang + Math.PI / 2 + rot, open, side, id + 60);
      return [hx + (dx / l) * 5, hy + (dy / l) * 5];
    };
    const fL = P.relL * (1 - heldW(act, 0)), fR = P.relR * (1 - heldW(act, 1)), lagL = [D.hand[0] * fL, D.hand[1] * fL * 0.6], lagR = [D.hand[0] * fR, D.hand[1] * fR * 0.6];
    act.hands = [arm(K.shL, K.handL, -1, P.lb, P.lo, P.lr, 600, lagL, 0), arm(K.shR, K.handR, 1, P.rb, P.ro, P.rr, 700, lagR, 1)];
    act.A.hooks.over?.(g, act);
  }

  // ---- people ---------------------------------------------------------------------------------------------------
  // st: {rig, skin, legs, arms, torso, head} — the father, the mother and the boy (and the extras) are one drawing
  // routine with their own proportions, clothes and heads.
  function drawPerson(g, act) {
    const { P, K, d: D, A } = act, st = A.st, R = st.rig;
    g.lineJoin = 'round'; g.lineCap = 'round';
    const hands = [null, null];
    const arm = (sideIdx) => {
      const side = sideIdx ? 1 : -1, sh = sideIdx ? K.shR : K.shL, hand = sideIdx ? K.handR : K.handL, rel = (sideIdx ? P.relR : P.relL) * (1 - heldW(act, sideIdx));
      const J = armIK(sh, [hand[0] + D.hand[0] * rel, hand[1] + D.hand[1] * rel * 0.6], R.armLen, side, act.el && act.el[sideIdx]);
      const hx = J.wr[0], hy = J.wr[1], ex = J.el[0], ey = J.el[1], id = 600 + sideIdx * 100;
      const poly = armPoly(boiled([sh[0], sh[1], ex, ey, hx, hy], id));
      hosePoly(g, poly, R.armW, st.arms.fill, st.arms.shade);
      if (st.arms.sleeve) { const s = st.arms.sleeve; hosePoly(g, polyCut(poly, s.len), R.armW + s.extra, s.fill, s.shade); }
      armNote(act, J);
      if (st.arms.puff) cel(g, (q) => ell(q, sh[0], sh[1] + 3, R.armW * 1.05, R.armW * 0.85, 0), st.arms.puff[0], st.arms.puff[1], 3, 3);
      const dx = hx - ex, dy = hy - ey, l = Math.hypot(dx, dy) || 1, ang = Math.atan2(dy, dx);
      const hp = [hx + (dx / l) * 3, hy + (dy / l) * 3];
      drawHand(g, hp[0], hp[1], ang + Math.PI / 2 + (sideIdx ? P.rr : P.lr), sideIdx ? P.ro : P.lo, side, id + 60, st.skin[0], st.skin[1], R.hand);
      hands[sideIdx] = hp;
    };
    const backFront = P.clap > 0.05 || P.armsFront > 0.5;
    if (!backFront) arm(0);
    // legs: the knee bends forward (+x), it is a person
    const leg = (side, foot, id) => {
      const hx = K.hip[0] + side * R.hipW * K.wf, hy = K.hip[1] + 4, ax = foot[0], ay = foot[1] - R.ankle;
      const d = Math.hypot(ax - hx, ay - hy) || 1, slack = Math.sqrt(Math.max(0, R.legLen * R.legLen - d * d)) * 0.5;
      let nx = -(ay - hy) / d, ny = (ax - hx) / d; if (nx < 0) { nx = -nx; ny = -ny; }
      const kx = (hx + ax) / 2 + nx * slack * 0.9 + side * slack * 0.15, ky = (hy + ay) / 2 + ny * slack * 0.9;
      const pts = boiled([hx, hy, kx, ky, ax, ay], id);
      hose(g, pts, R.legW, st.legs.fill, st.legs.shade);
      if (st.legs.shorts) { const s = st.legs.shorts, e = qpt([pts[0], pts[1]], [pts[2], pts[3]], [pts[4], pts[5]], s.len), m = qpt([pts[0], pts[1]], [pts[2], pts[3]], [pts[4], pts[5]], s.len * 0.5); hose(g, [pts[0], pts[1], m[0], m[1], e[0], e[1]], R.legW + s.extra, s.fill, s.shade); }
      if (st.legs.sock) { const a = qpt([pts[0], pts[1]], [pts[2], pts[3]], [pts[4], pts[5]], 0.84); hose(g, [a[0], a[1], (a[0] + ax) / 2, (a[1] + ay) / 2, ax, ay], R.legW + 1, st.legs.sock, null); }
      if (st.legs.cuff) { const a = qpt([pts[0], pts[1]], [pts[2], pts[3]], [pts[4], pts[5]], 0.9); hose(g, [a[0], a[1], (a[0] + ax) / 2, (a[1] + ay) / 2, ax, ay + 2], R.legW + 3, st.legs.cuff, null); }
    };
    const flip = P.feetOut > 0.5 ? -1 : 1;
    leg(-1, K.footL, 100); drawShoe(g, K.footL[0], K.footL[1], flip, P.flr, 180, st.shoe);
    leg(1, K.footR, 140); drawShoe(g, K.footR[0], K.footR[1], 1, P.frr, 200, st.shoe);
    // torso
    const prof = R.prof, n = prof.length, Lp = [], Rp = [], Sp = [];
    for (let i = 0; i < n; i++) { const u = i / (n - 1), c = K.sp(u), m = K.nm(u), r = prof[i] * K.wf; Lp.push(c[0] - m[0] * r, c[1] - m[1] * r); Rp.push(c[0] + m[0] * r, c[1] + m[1] * r); Sp.push(c[0], c[1]); }
    const outline = []; for (let i = 0; i < n; i++) outline.push(Lp[i * 2], Lp[i * 2 + 1]); for (let i = n - 1; i >= 0; i--) outline.push(Rp[i * 2], Rp[i * 2 + 1]);
    const ob = boiled(outline, 300), body = (q) => spline(q, ob, true, 0.85);
    // neck under the collar
    hose(g, [K.top[0], K.top[1] + 6, (K.top[0] + K.headC[0]) / 2, (K.top[1] + K.headC[1]) / 2 + 8, K.headC[0], K.headC[1] + 20], R.neckW, st.skin[0], st.skin[1]);
    cel(g, body, st.torso.fill, st.torso.shade, 3.4, 7);
    g.save(); g.beginPath(); body(g); g.clip(); st.torso.pattern?.(g, K, act, Sp, Lp, Rp); g.restore();
    g.beginPath(); body(g); g.strokeStyle = C.ink; g.lineWidth = 3.4 * boil.ink; g.stroke();
    st.torso.over?.(g, K, act, Sp, Lp, Rp);
    st.skirt?.(g, K, act);
    // head
    st.head(g, act);
    act.A.hooks.inFront?.(g, act);
    if (backFront) arm(0);
    arm(1);
    act.hands = hands;
    act.A.hooks.over?.(g, act);
  }

  // shared head routine for people. H: {face pts, eye, mouth:[y, w, lip], nose(g,fx), back(g,u,hd,P), front(g,u,hd,P),
  //   ears: [y, r] | null, cheeks, freckles, extra(g,u,fx,P)}
  function personHead(g, act, H) {
    const { P, K, d: D, A } = act, st = A.st, u = P.hTurn, fx = u * 16, hd = D.head;
    const hc = K.headC;
    g.save(); g.translate(hc[0], hc[1]); g.rotate(K.ha); const hw = 1 / Math.sqrt(P.hSq); g.scale(hw * H.size, P.hSq * H.size);
    const rot = u * 0.9, ear = (side) => { const x = side * (46 * Math.cos(rot)) + fx * 0.2 + side * 3, depth = -side * Math.sin(rot); return [x, depth]; };
    H.back?.(g, u, hd, P, act);
    if (H.ears) for (const side of [-1, 1]) { const [x, depth] = ear(side); if (depth < 0.15) cel(g, (q) => ell(q, x + side * 5, H.ears[0], H.ears[1] * (1 - Math.max(0, -depth) * 0.25), H.ears[1] * 1.3), st.skin[0], st.skin[1], 3, 3); }
    const face = boiled(H.face.map((v, i) => (i % 2 ? v : v * (1 - Math.sign(v) * u * 0.05) + u * 3)), 460);
    cel(g, (q) => spline(q, face, true, 0.9), st.skin[0], st.skin[1], 3.6, 7);
    g.save(); g.beginPath(); spline(g, face, true, 0.9); g.clip();
    if (H.cheeks) { g.fillStyle = H.cheeks; for (const side of [-1, 1]) { g.beginPath(); circle(g, side * 30 * (1 - side * u * 0.2) + fx * 0.9, H.eye.y + 28, 9 + P.blush * 4); g.fill(); } }
    if (H.freckles) { g.fillStyle = 'rgba(150,80,50,.55)'; for (const side of [-1, 1]) for (let k = 0; k < 3; k++) { g.beginPath(); circle(g, side * (24 + k * 6) * (1 - side * u * 0.2) + fx * 0.9, H.eye.y + 22 + (k % 2) * 4, 1.7); g.fill(); } }
    drawMouth(g, P, fx * 1.1, H.mouth[0], H.mouth[1] * P.mW * (1 - Math.abs(u) * 0.12), H.mouth[2]);
    g.restore();
    H.front?.(g, u, hd, P, act);
    if (H.ears) for (const side of [-1, 1]) { const [x, depth] = ear(side); if (depth >= 0.15) cel(g, (q) => ell(q, x - side * 2, H.ears[0], H.ears[1] * 0.8, H.ears[1] * 1.25), st.skin[0], st.skin[1], 3, 3); }
    const eyes = drawEyes(g, P, u, fx, Object.assign({ skin: st.skin[0] }, H.eye));
    drawBrows(g, P, eyes, H.brow[0], H.brow[1]);
    H.nose(g, fx, P);
    H.extra?.(g, u, fx, P, hd, act);
    if (P.sweat > 0.02) for (let k = 0; k < 2; k++) { const q = (act.t * 1.7 + k * 0.5) % 1, x = 56 + q * 24 + k * 8, y = -34 - q * 16 + q * q * 50; g.globalAlpha = P.sweat * (1 - q); cel(g, (p) => { p.moveTo(x, y - 9); p.quadraticCurveTo(x + 8, y + 3, x, y + 7); p.quadraticCurveTo(x - 8, y + 3, x, y - 9); p.closePath(); }, '#cfe6e2', null, 2.2); g.globalAlpha = 1; }
    g.restore();
  }

  // the father: a big, soft, kindly man; sweater vest, bow tie, pork-pie hat, a little moustache
  const DAD_HAIR = ['#5e3d27', '#45291a'];
  const dadHead = (g, act) => personHead(g, act, {
    size: 1.0,
    face: [-50, -10, -47, -38, -27, -54, 0, -57, 27, -54, 47, -38, 50, -10, 50, 18, 38, 42, 0, 52, -38, 42, -50, 18],
    eye: { sx: 19, y: -12, rx: 10.5, ry: 14 }, mouth: [32, 19], ears: [-2, 11], brow: [DAD_HAIR[1], 5.2], cheeks: 'rgba(226,128,104,.42)',
    front: (g, u, hd, P) => { const s = u * 7; cel(g, (q) => spline(q, [-50 + s, -6, -50 + s, -36, -32 + s, -56, 0 + s, -60, 30 + s, -56, 48 + s, -38, 49 + s, -14, 40 + s, -34, 18 + s, -42, -6 + s, -44, -26 + s, -40, -42 + s, -26], true, 0.8), DAD_HAIR[0], DAD_HAIR[1], 3, 4); },
    nose: (g, fx) => { cel(g, (q) => ell(q, fx * 1.35, 9, 12, 10), '#eab08f', '#cf8e6c', 3, 3.5); g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); circle(g, fx * 1.35 - 4, 5, 2.6); g.fill(); },
    extra: (g, u, fx, P, hd, act) => {
      cel(g, (q) => { const x = fx * 1.3; q.moveTo(x - 16, 22); q.quadraticCurveTo(x - 8, 14, x, 19); q.quadraticCurveTo(x + 8, 14, x + 16, 22); q.quadraticCurveTo(x + 4, 27, x, 23); q.quadraticCurveTo(x - 4, 27, x - 16, 22); q.closePath(); }, DAD_HAIR[0], null, 2.6);
      // hat: pops off his head with a start, trails the head when he moves
      if (P.noHat > 0.5) return;
      const lift = P.hatFly, tilt = -0.08 + u * 0.06 + clamp(hd[0] * 0.004, -0.2, 0.2) + P.hatRot;
      g.save(); g.translate(u * 6 - hd[0] * 0.15, -52 - lift - hd[1] * 0.2); drawPorkPie(g, P.hatSq, tilt, ['#8a6a45', '#6b5033'], C.red); g.restore();
    },
  });
  // the mother: bright and gentle; polka-dot dress, rolled curls, red lips
  const MOM_HAIR = ['#6b2f22', '#4e1f16'];
  const momHead = (g, act) => personHead(g, act, {
    size: 0.95,
    face: [-44, -10, -41, -36, -24, -52, 0, -55, 24, -52, 41, -36, 44, -10, 42, 16, 28, 38, 0, 47, -28, 38, -42, 16],
    eye: { sx: 18, y: -10, rx: 11, ry: 15, lashes: true }, mouth: [28, 13, '#b8352a'], ears: null, brow: [MOM_HAIR[1], 3.4], cheeks: 'rgba(233,130,118,.5)',
    back: (g, u, hd, P) => {
      // curls at the nape: they swing late when she turns or skips (follow-through)
      const lx = -hd[0] * 0.7, ly = -hd[1] * 0.5;
      cel(g, (q) => { for (const [x, y, r, k] of [[-44, 14, 17, 0], [-40, 36, 15, 1], [-24, 46, 13, 2], [44, 14, 17, 3], [40, 36, 15, 4], [24, 46, 13, 5], [0, 40, 22, 6]]) circle(q, jit(x + lx * (y / 46) - u * 8, 820 + k), jit(y + ly * (y / 46), 830 + k), r); }, MOM_HAIR[0], MOM_HAIR[1], 3, 5);
    },
    front: (g, u, hd, P) => {
      const s = u * 8;
      cel(g, (q) => spline(q, [-46 + s, 4, -47 + s, -30, -30 + s, -54, 0 + s, -60, 30 + s, -54, 47 + s, -30, 46 + s, 4, 38 + s, -20, 22 + s, -36, 0 + s, -38, -22 + s, -36, -38 + s, -20], true, 0.8), MOM_HAIR[0], MOM_HAIR[1], 3, 4);
      // the two rolls on top
      for (const side of [-1, 1]) cel(g, (q) => circle(q, side * 21 + s - hd[0] * 0.15, -52 - hd[1] * 0.12, 15), MOM_HAIR[0], MOM_HAIR[1], 3, 4);
      g.strokeStyle = MOM_HAIR[1]; g.lineWidth = 2; g.beginPath(); for (const side of [-1, 1]) { const x = side * 21 + s - hd[0] * 0.15, y = -52 - hd[1] * 0.12; g.moveTo(x + 6, y); g.arc(x, y, 6, 0, Math.PI * 1.4); } g.stroke();
      // a ribbon
      cel(g, (q) => { const x = 34 + s, y = -42; q.moveTo(x, y); q.lineTo(x + 11, y - 9); q.lineTo(x + 12, y + 7); q.closePath(); q.moveTo(x, y); q.lineTo(x - 9, y - 11); q.lineTo(x - 11, y + 5); q.closePath(); }, C.red, C.redSh, 2.4, 2);
    },
    nose: (g, fx) => { g.strokeStyle = C.ink; g.lineWidth = 2.6; g.beginPath(); g.moveTo(fx * 1.3 - 2, 2); g.quadraticCurveTo(fx * 1.3 + 7, 12, fx * 1.3 - 1, 14); g.stroke(); },
    extra: (g, u, fx) => { if (Math.abs(u) < 0.9) { g.beginPath(); circle(g, -40 * Math.cos(u * 0.9) + fx * 0.2, 16, 4); g.fillStyle = C.white; g.fill(); g.strokeStyle = C.ink; g.lineWidth = 1.6; g.stroke(); } },
  });
  // the boy: big head, big eyes, a cowlick that has a life of its own
  const KID_HAIR = ['#9a6334', '#764822'];
  const kidHead = (g, act, girl) => personHead(g, act, {
    size: 1.0,
    face: [-52, -6, -48, -34, -28, -52, 0, -56, 28, -52, 48, -34, 52, -6, 49, 20, 34, 42, 0, 50, -34, 42, -49, 20],
    eye: { sx: 21, y: -6, rx: 14, ry: 19, lashes: !!girl }, mouth: [28, 17], ears: girl ? null : [2, 11], brow: [KID_HAIR[1], 4], cheeks: 'rgba(233,130,118,.55)', freckles: !girl,
    back: girl ? (g, u, hd) => { for (const side of [-1, 1]) cel(g, (q) => { const x = side * 52 - hd[0] * 0.6, y = 4 - hd[1] * 0.4; q.moveTo(side * 40, -20); q.quadraticCurveTo(x + side * 18, y - 10, x + side * 8, y + 30); q.quadraticCurveTo(x - side * 6, y + 10, side * 38, -6); q.closePath(); }, act.A.st.hair[0], act.A.st.hair[1], 3, 4); } : null,
    front: (g, u, hd, P, act) => {
      const s = u * 8, H = act.A.st.hair || KID_HAIR;
      cel(g, (q) => spline(q, [-52 + s, -6, -50 + s, -36, -30 + s, -58, 0 + s, -62, 30 + s, -58, 50 + s, -36, 51 + s, -10, 42 + s, -26, 30 + s, -30, 20 + s, -24, 10 + s, -34, -4 + s, -28, -16 + s, -36, -30 + s, -28, -44 + s, -22], true, 0.75), H[0], H[1], 3, 4);
      if (!girl) {
        // the cowlick: three strands that trail the head and stand up when he is startled
        const bx = 4 + s, by = -60, lag = [-hd[0] * 0.9, -hd[1] * 0.6], up = P.hairUp;
        g.strokeStyle = C.ink; g.lineCap = 'round';
        for (let k = 0; k < 3; k++) {
          const a = -0.3 + k * 0.35, L = 15 + k * 3 + up * 14, ex = bx + Math.sin(a) * L + lag[0] * (0.6 + k * 0.2) - 6, ey = by - Math.cos(a) * L * (0.8 + up * 0.4) + lag[1];
          g.lineWidth = 9; g.beginPath(); g.moveTo(bx + k * 3, by + 4); g.quadraticCurveTo(bx + k * 4 + lag[0] * 0.3, by - L * 0.6, ex, ey); g.stroke();
          g.strokeStyle = H[0]; g.lineWidth = 5; g.stroke(); g.strokeStyle = C.ink;
        }
        // father's hat, much too big for him
        if (P.wearHat > 0.5) { g.save(); g.translate(s * 0.6 - hd[0] * 0.2, -50 - hd[1] * 0.2); g.scale(1.12, 1.12); drawPorkPie(g, 1, -0.16 + u * 0.05, ['#8a6a45', '#6b5033'], C.red); g.restore(); }
      } else {
        for (const side of [-1, 1]) cel(g, (q) => { const x = side * 46 + s * 0.5, y = -40; q.moveTo(x - 7, y - 6); q.lineTo(x + 7, y + 6); q.lineTo(x + 7, y - 6); q.lineTo(x - 7, y + 6); q.closePath(); }, C.red, C.redSh, 2.4, 2);
      }
    },
    nose: (g, fx) => { cel(g, (q) => ell(q, fx * 1.35, 10, 6.5, 5.5), '#eeb595', null, 2.6); },
  });

  // clothes
  const dadTorso = {
    fill: C.mustard, shade: C.mustardSh,
    pattern: (g, K) => {
      // shirt in the V of the vest, trousers below the belt
      const top = K.sp(1), v = K.sp(0.5);
      g.fillStyle = C.cream; g.beginPath(); g.moveTo(top[0] - 22, top[1] - 10); g.lineTo(v[0], v[1]); g.lineTo(top[0] + 22, top[1] - 10); g.closePath(); g.fill();
      const b = K.sp(0.1), nb = K.nm(0.1);
      g.fillStyle = '#6a5a4a'; g.beginPath(); g.moveTo(b[0] - nb[0] * 90 + 0, b[1] - nb[1] * 90 + 8); g.lineTo(b[0] + nb[0] * 90, b[1] + nb[1] * 90 + 8); g.lineTo(b[0] + nb[0] * 90, b[1] + 90); g.lineTo(b[0] - nb[0] * 90, b[1] + 90); g.closePath(); g.fill();
      g.fillStyle = '#3d2a1e'; g.beginPath(); g.moveTo(b[0] - nb[0] * 90, b[1] - nb[1] * 90 - 2); g.lineTo(b[0] + nb[0] * 90, b[1] + nb[1] * 90 - 2); g.lineTo(b[0] + nb[0] * 90, b[1] + nb[1] * 90 + 9); g.lineTo(b[0] - nb[0] * 90, b[1] - nb[1] * 90 + 9); g.closePath(); g.fill();
      g.fillStyle = 'rgba(120,70,20,.35)'; for (const uu of [0.28, 0.4]) { const c = K.sp(uu); g.beginPath(); circle(g, c[0], c[1], 3.6); g.fill(); }
    },
    over: (g, K, act) => {
      const top = K.sp(1);
      cel(g, (q) => { q.moveTo(top[0] - 4, top[1] - 4); q.lineTo(top[0] - 18, top[1] + 8); q.lineTo(top[0] - 20, top[1] - 10); q.closePath(); q.moveTo(top[0] + 4, top[1] - 4); q.lineTo(top[0] + 18, top[1] + 8); q.lineTo(top[0] + 20, top[1] - 10); q.closePath(); }, C.white, C.creamSh, 2.4, 2);
      cel(g, (q) => { const x = top[0], y = top[1] - 4; q.moveTo(x, y); q.lineTo(x - 13, y - 8); q.lineTo(x - 13, y + 8); q.closePath(); q.moveTo(x, y); q.lineTo(x + 13, y - 8); q.lineTo(x + 13, y + 8); q.closePath(); }, C.red, C.redSh, 2.6, 2);
    },
  };
  const momTorso = {
    fill: C.teal, shade: C.tealDk,
    pattern: (g, K) => { g.fillStyle = C.cream; for (let i = 0; i < 9; i++) { const c = K.sp(0.2 + (i % 3) * 0.3), nn = K.nm(0.5); const o = ((i / 3) | 0) - 1; g.beginPath(); circle(g, c[0] + nn[0] * o * 16 + (i % 2) * 5, c[1] + nn[1] * o * 16, 3.6); g.fill(); } },
    over: (g, K) => {
      const top = K.sp(1), w = K.sp(0.3), nw = K.nm(0.3);
      cel(g, (q) => { q.moveTo(top[0] - 24, top[1] - 6); q.quadraticCurveTo(top[0] - 16, top[1] + 12, top[0], top[1] + 4); q.quadraticCurveTo(top[0] + 16, top[1] + 12, top[0] + 24, top[1] - 6); q.quadraticCurveTo(top[0], top[1] + 2, top[0] - 24, top[1] - 6); q.closePath(); }, C.white, C.creamSh, 2.6, 2);
      cel(g, (q) => { q.moveTo(w[0] - nw[0] * 30, w[1] - nw[1] * 30 - 5); q.lineTo(w[0] + nw[0] * 30, w[1] + nw[1] * 30 - 5); q.lineTo(w[0] + nw[0] * 30, w[1] + nw[1] * 30 + 5); q.lineTo(w[0] - nw[0] * 30, w[1] - nw[1] * 30 + 5); q.closePath(); }, C.red, C.redSh, 2.4, 2);
    },
  };
  // the skirt: hangs from the waist, trails the hips and swings with her stride
  const momSkirt = (g, K, act, col = [C.teal, C.tealDk], dots = true) => {
    const { P, d: D } = act, w = K.sp(0.3), nw = K.nm(0.3), hw = 28 * K.wf;
    const swayX = clamp(D.hip[0] * 0.8, -26, 26) + (P.flx + P.frx) * 0.12, lift = clamp(D.hip[1] * 0.5, -12, 14), flare = 1 + P.twirl * 0.5 + clamp(-D.hip[1] * 0.012, -0.1, 0.3);
    const hem = K.hip[1] + 62 - lift, hx = K.hip[0] + swayX, wide = 52 * flare;
    const pts = [w[0] - nw[0] * hw, w[1] - nw[1] * hw, lerp(w[0] - nw[0] * hw, hx - wide, 0.55) - 4, lerp(w[1], hem, 0.55)];
    const n = 7, wav = [];
    for (let k = 0; k <= n; k++) { const u = k / n, x = hx - wide + u * wide * 2, y = hem + Math.sin(u * Math.PI * 3.5 + swayX * 0.05) * 4 * (k % 2 ? 1 : -0.4); wav.push(jit(x, 900 + k), jit(y, 910 + k)); }
    const build = (q) => {
      q.moveTo(pts[0], pts[1]); q.quadraticCurveTo(pts[2], pts[3], wav[0], wav[1]);
      for (let k = 1; k <= n; k++) { const px = wav[(k - 1) * 2], py = wav[(k - 1) * 2 + 1], x = wav[k * 2], y = wav[k * 2 + 1]; q.quadraticCurveTo((px + x) / 2, Math.max(py, y) + 7, x, y); }
      q.quadraticCurveTo(lerp(w[0] + nw[0] * hw, hx + wide, 0.55) + 4, lerp(w[1], hem, 0.55), w[0] + nw[0] * hw, w[1] + nw[1] * hw); q.closePath();
    };
    cel(g, build, col[0], col[1], 3.4, 8);
    g.save(); g.beginPath(); build(g); g.clip(); g.fillStyle = C.cream; if (dots) for (let k = 0; k < 14; k++) { const x = hx - wide + 8 + (k % 5) * wide * 0.45 + ((k / 5) | 0) * 9, y = lerp(w[1], hem, 0.25 + ((k / 5) | 0) * 0.3); g.beginPath(); circle(g, x, y, 3.8); g.fill(); }
    g.strokeStyle = 'rgba(30,60,56,.5)'; g.lineWidth = 2; g.beginPath(); for (const k of [0.3, 0.55, 0.78]) { g.moveTo(lerp(w[0], hx, 0.4) + (k - 0.5) * 30, lerp(w[1], hem, 0.35)); g.lineTo(hx - wide + k * wide * 2, hem - 2); } g.stroke(); g.restore();
  };
  const kidTorso = (a, b) => ({
    fill: a, shade: b,
    pattern: (g, K) => { g.fillStyle = C.cream; for (const u of [0.18, 0.42, 0.66]) { const c = K.sp(u), nn = K.nm(u); g.save(); g.translate(c[0], c[1]); g.rotate(Math.atan2(nn[1], nn[0])); g.fillRect(-60, -5, 120, 10); g.restore(); } },
    over: (g, K) => { const top = K.sp(1); cel(g, (q) => { q.moveTo(top[0] - 15, top[1] - 4); q.quadraticCurveTo(top[0], top[1] + 9, top[0] + 15, top[1] - 4); q.quadraticCurveTo(top[0], top[1] + 2, top[0] - 15, top[1] - 4); q.closePath(); }, C.red, C.redSh, 2.4, 2); },
  });
  const girlSkirt = (g, K, act) => {
    const { d: D } = act, hx = K.hip[0] + clamp(D.hip[0] * 0.7, -18, 18), w = K.sp(0.18), hem = K.hip[1] + 26;
    cel(g, (q) => { q.moveTo(w[0] - 24, w[1]); q.lineTo(hx - 36, hem); q.quadraticCurveTo(hx, hem + 8, hx + 36, hem); q.lineTo(w[0] + 24, w[1]); q.closePath(); }, C.pink, '#c97868', 3, 5);
  };

  // styles: proportions (local units), clothes, gait. k = scale on screen. hipW etc. are rig parts.
  const STY = {
    clown: { k: 0.8, draw: drawClown, rig: { leg: 128, torso: 104, sh: 31, legLen: 111, armLen: 108, neck: 38, shadow: 62 }, shoe: SHOE.clown,
      gait: { Lc: 210, lift: 28, bob: 7, runLc: 320, runLift: 46, runBob: 20 }, def: { smile: 0.8, mOpen: 0.15, lx: -40, ly: 88, rx: 40, ry: 88, flx: -25, frx: 25, lo: 0.6, ro: 0.6, hTurn: 0 } },
    dad: { k: 0.9, draw: drawPerson, head: dadHead, torso: dadTorso, shoe: SHOE.dad, skin: [HSKIN, HSKIN_SH],
      rig: { leg: 118, torso: 110, sh: 34, legLen: 106, armLen: 100, neck: 36, neckW: 20, ankle: 12, hipW: 15, prof: [50, 56, 56, 51, 45, 38], legW: 25, armW: 19, hand: 0.82, shadow: 54 },
      legs: { fill: '#6a5a4a', shade: '#51443a', cuff: '#5a4a3c' }, arms: { fill: C.cream, shade: C.creamSh },
      gait: { Lc: 190, lift: 20, bob: 5, runLc: 300, runLift: 34, runBob: 13 }, def: { lx: -26, ly: 92, rx: 26, ry: 92, flx: -16, frx: 16, hTurn: 0.4, smile: 0.7, lo: 0.4, ro: 0.4 } },
    mom: { k: 0.86, draw: drawPerson, head: momHead, torso: momTorso, skirt: momSkirt, shoe: SHOE.mom, skin: [HSKIN, HSKIN_SH],
      rig: { leg: 124, torso: 92, sh: 25, legLen: 112, armLen: 96, neck: 38, neckW: 13, ankle: 9, hipW: 9, prof: [32, 28, 24, 27, 30, 25], legW: 11, armW: 11, hand: 0.68, shadow: 44 },
      legs: { fill: HSKIN, shade: HSKIN_SH }, arms: { fill: HSKIN, shade: HSKIN_SH, puff: [C.teal, C.tealDk] },
      gait: { Lc: 168, lift: 18, bob: 4, runLc: 250, runLift: 30, runBob: 11 }, def: { lx: -20, ly: 86, rx: 20, ry: 86, flx: -11, frx: 11, hTurn: 0.4, smile: 0.75, lo: 0.5, ro: 0.5 } },
    kid: { k: 0.74, draw: drawPerson, head: (g, a) => kidHead(g, a, false), torso: kidTorso(C.mustard, C.mustardSh), shoe: SHOE.kid, skin: [HSKIN, HSKIN_SH], hair: KID_HAIR,
      rig: { leg: 72, torso: 64, sh: 20, legLen: 64, armLen: 62, neck: 34, neckW: 12, ankle: 8, hipW: 9, prof: [30, 32, 31, 28, 25, 21], legW: 13, armW: 12, hand: 0.66, shadow: 38 },
      legs: { fill: HSKIN, shade: HSKIN_SH, shorts: { len: 0.42, extra: 10, fill: C.navy, shade: C.navySh }, sock: C.white }, arms: { fill: HSKIN, shade: HSKIN_SH, sleeve: { len: 0.32, extra: 6, fill: C.mustard, shade: C.mustardSh } },
      gait: { Lc: 118, lift: 16, bob: 4, runLc: 220, runLift: 34, runBob: 14 }, def: { lx: -16, ly: 56, rx: 16, ry: 56, flx: -11, frx: 11, hTurn: 0.4, smile: 0.85, lo: 0.4, ro: 0.4 } },
  };
  // extras: the same routines with other clothes (other families in the park)
  STY.man = Object.assign({}, STY.dad, { torso: Object.assign({}, dadTorso, { fill: C.tealLt, shade: '#7aa898' }), legs: { fill: C.navy, shade: C.navySh, cuff: C.navySh }, k: 0.8 });
  STY.lady = Object.assign({}, STY.mom, { torso: Object.assign({}, momTorso, { fill: C.plum, shade: C.plumSh, pattern: null }), skirt: (g, K, a) => momSkirt(g, K, a, [C.plum, C.plumSh], false), arms: { fill: HSKIN, shade: HSKIN_SH, puff: [C.plum, C.plumSh] }, k: 0.78 });
  STY.girl = Object.assign({}, STY.kid, { head: (g, a) => kidHead(g, a, true), torso: { fill: C.pink, shade: '#c97868', over: kidTorso().over }, skirt: girlSkirt, hair: ['#3e2a1e', '#2a1a12'],
    legs: { fill: HSKIN, shade: HSKIN_SH, sock: C.white }, arms: { fill: HSKIN, shade: HSKIN_SH, sleeve: { len: 0.3, extra: 6, fill: C.pink, shade: '#c97868' } }, k: 0.7 });
  STY.boy2 = Object.assign({}, STY.kid, { torso: kidTorso(C.green, C.greenSh), hair: ['#3e2a1e', '#2a1a12'], arms: { fill: HSKIN, shade: HSKIN_SH, sleeve: { len: 0.32, extra: 6, fill: C.green, shade: C.greenSh } }, k: 0.68 });

  // ------------------------------------------------------------------ acting: pose-to-pose keys, then in-betweened
  // Every channel is a curve of keys [time, value, ease]. M(A, t0, t1, {...}) = "between t0 and t1, move to these
  // values". Parts are keyed a few frames apart on purpose (eyes lead, the head follows, the body arrives last), and
  // no two characters share a key time, so nobody moves in unison.
  EASE.wk = (t) => { const a = 0.14; return t < a ? (0.5 * t * t) / a / (1 - a) : t < 1 - a ? (t - a / 2) / (1 - a) : 1 - (0.5 * (1 - t) * (1 - t)) / a / (1 - a); };
  const DEFP = {
    x: 0, face: 1, lift: 0, jump: 0, bob: 0, crouch: 0, lean: 0, bend: 0, stretch: 1, legS: 1,
    hTilt: 0, hTurn: 0, hNod: 0, hX: 0, hSq: 1,
    eX: 0, eY: 0, lid: 1, eSc: 1, pup: 1, brow: 0, browA: 0, smile: 0.7, mOpen: 0.1, mW: 1,
    lx: -30, ly: 80, lb: 1, lr: 0, lo: 0.5, rx: 30, ry: 80, rb: 1, rr: 0, ro: 0.5,
    flx: -16, fll: 0, flr: 0, frx: 16, frl: 0, frr: 0, feetOut: 0,
    gait: 0, run: 0, swing: 1, bounce: 1, leanGait: 1,
    hatH: 0, hatFly: 0, hatRot: 0, hatSq: 1, hairUp: 0, sweat: 0, shake: 0,
    laugh: 0, clap: 0, tread: 0, jug: 0, noHat: 0, wearHat: 0, sparkle: 0, blush: 0, twirl: 0, armsFront: 0, ride: 0, holdL: 0, holdR: 0, wave: 0, waveR: 0,
  };
  let UID = 0;
  function actor(styleName, o = {}) {
    const st = STY[styleName], uid = ++UID;
    const A = { st, name: o.name || styleName, uid, k: o.k ?? st.k, z: o.z ?? 0, gy: o.gy ?? GROUND, tr: {}, def: Object.assign({}, DEFP, st.def, o.def || {}),
      hooks: {}, hops: [], holds: [], ph: hash(uid * 3.3) * 10, blinks: [], breath: 2.1 + hash(uid * 1.7) * 0.9, armK: st.rig.armLen / 100 };
    for (let t = 0.5 + hash(uid * 7) * 2; t < 60; t += 2.3 + hash(t * 3 + uid) * 2.4) A.blinks.push(t);
    return A;
  }
  function M(A, t0, t1, o, ease = 'io') {
    for (const k of Object.keys(o)) {
      const tr = A.tr[k] || (A.tr[k] = [[-1e9, A.def[k] ?? 0, 'hold']]), last = tr[tr.length - 1];
      if (t0 > last[0]) tr.push([t0, last[1], 'hold']);
      tr.push([t1, o[k], ease]);
    }
  }
  const SET = (A, t, o) => M(A, t - 1e-3, t, o, 'lin');
  function chan(A, k, t) {
    const tr = A.tr[k]; if (!tr) return A.def[k] ?? 0;
    let i = tr.length - 1; while (i > 0 && tr[i][0] > t) i--;
    if (i === tr.length - 1) return tr[i][1];
    const a = tr[i], b = tr[i + 1], u = clamp((t - a[0]) / Math.max(1e-6, b[0] - a[0]));
    return b[2] === 'hold' ? a[1] : a[1] + (b[1] - a[1]) * EASE[b[2]](u);
  }
  // walk (or run) to x1 between t0 and t1: the gait solver plants the feet, so they cannot slide
  function walk(A, t0, t1, x1, o = {}) {
    M(A, t0, t1, { x: x1 }, o.ease || 'wk');
    M(A, t0 - 0.06, t0 + 0.1, { gait: 1 }, 'io');
    if (o.run !== undefined) M(A, t0 - 0.06, t0 + 0.12, { run: o.run }, 'io');
    if (!o.keep) M(A, t1 - 0.04, t1 + 0.16, { gait: 0 }, 'io');
  }
  // hop list: [t0, t1, x0, x1, height] (x in world units); each hop: anticipation, stretch off the ground, squash on landing
  function hopPose(A, t, P) {
    const R = A.st.rig, s = A.armK;
    for (let i = 0; i < A.hops.length; i++) {
      const [t0, t1, x0, x1, h] = A.hops[i];
      if (t < t0 - 0.14 || t > t1 + 0.26) continue;
      if (t < t0) { const u = EASE.o((t - (t0 - 0.14)) / 0.14); P.x = x0; P.crouch = Math.max(P.crouch, 0.7 * u); P.stretch = Math.min(P.stretch, 1 - 0.22 * u); P.lean = lerp(P.lean, -0.1, u); P.lx = lerp(P.lx, -58 * s, u); P.ly = lerp(P.ly, 60 * s, u); P.rx = lerp(P.rx, 30 * s, u); P.ry = lerp(P.ry, 70 * s, u); return; }
      if (t < t1) {
        const u = (t - t0) / (t1 - t0), v = Math.abs(1 - 2 * u), air = 1 - v;
        P.x = lerp(x0, x1, u); P.jump = h * 4 * u * (1 - u); P.stretch = 1 + 0.3 * v * v; P.crouch = 0.42 * air; P.lean = lerp(0.24, -0.14, EASE.io(u));
        const fs = R.leg / 128;
        P.flx = P.flx + lerp(-22, 14, u) * fs; P.frx = P.frx + lerp(-22, 14, u) * fs; P.fll = 30 * air * fs; P.frl = 22 * air * fs; P.flr = lerp(0.5, -0.3, u); P.frr = lerp(-0.5, 0.3, u);
        P.lx = lerp(-64, -78, air) * s; P.ly = lerp(64, -46, air) * s; P.rx = lerp(40, 78, air) * s; P.ry = lerp(72, -46, air) * s; P.lo = 1; P.ro = 1; P.lb = 0.5; P.rb = 0.5;
        P.mOpen = Math.max(P.mOpen, 0.6); P.smile = 1; P.brow = 0.6; P.eY = lerp(-0.4, 0.5, u);
        P.gait = 0; return;
      }
      const k = t - t1; P.x = x1;
      if (k < 0.24) { const u = k / 0.24; P.stretch = lerp(0.66, 1, EASE.oe(u)); P.crouch = Math.max(P.crouch, 0.8 * (1 - EASE.io(u))); P.lean = lerp(-0.1, P.lean, EASE.o(u)); P.lo = lerp(1, P.lo, u); P.ro = lerp(1, P.ro, u); P.mOpen = lerp(0.5, P.mOpen, u); P.gait = 0; }
      return;
    }
  }
  // the gait table: walking phase from the distance actually covered (so stride follows speed, and a stop is a stop)
  function buildGait(A, t0, t1) {
    const dt = 1 / 120, n = Math.ceil((t1 - t0) / dt) + 3, ph = new Float32Array(n), G = A.st.gait;
    let x = chan(A, 'x', t0), p = A.phase0 || 0;
    for (let i = 0; i < n; i++) { const t = t0 + i * dt, nx = chan(A, 'x', t), run = chan(A, 'run', t), Lc = lerp(G.Lc, G.runLc, run) * A.k; if (chan(A, 'gait', t) > 0.01) p += Math.abs(nx - x) / Lc + chan(A, 'tread', t) * dt; x = nx; ph[i] = p; }
    A.gaitT = { t0, dt, ph };
  }
  function gaitPhase(A, t) { const T = A.gaitT; if (!T) return 0; const f = (t - T.t0) / T.dt, i = clamp(Math.floor(f), 0, T.ph.length - 2), u = clamp(f - i); return lerp(T.ph[i], T.ph[i + 1], u); }
  function applyGait(A, P, t) {
    const w = P.gait; if (w <= 0.002) return;
    const G = A.st.gait, run = P.run, Lc = lerp(G.Lc, G.runLc, run), s = lerp(0.5, 0.36, run), lift = lerp(G.lift, G.runLift, run), bob = lerp(G.bob, G.runBob, run) * P.bounce;
    const p = gaitPhase(A, t);
    const foot = (ph) => {
      const u = frac(ph);
      if (u < s) return [Lc * s / 2 - u * Lc, 0, 0];
      const v = (u - s) / (1 - s), sv = Math.sin(Math.PI * v);
      return [-Lc * s / 2 + Lc * s * EASE.io(v), lift * sv * (1 + run * 0.5 * sv), 0.8 * sv * (1 - 2 * v)];
    };
    const L = foot(p), Rf = foot(p + 0.5), settle = Math.sin(Math.PI * clamp(w)) * (w < 0.98 ? 1 : 0);
    const dl = Math.abs(L[0] - 4 - P.flx), dr = Math.abs(Rf[0] + 4 - P.frx);
    P.flx = lerp(P.flx, L[0] - 4, w); P.fll = lerp(P.fll, L[1], w) + settle * (dl > dr ? 9 : 0); P.flr = lerp(P.flr, L[2], w);
    P.frx = lerp(P.frx, Rf[0] + 4, w); P.frl = lerp(P.frl, Rf[1], w) + settle * (dr >= dl ? 9 : 0); P.frr = lerp(P.frr, Rf[2], w);
    const q = frac(p * 2), wb = Math.sin(Math.PI * q), rb = Math.sin(Math.PI * frac(q - 0.36 + 1));
    P.bob += lerp(wb, rb, run) * bob * w;
    P.crouch += run * 0.12 * w;
    P.lean += lerp(0.04, 0.2, run) * w * P.leanGait;
    P.hNod += lerp(wb, rb, run) * 2 * w;
    const a = clamp(L[0] / (Lc * s / 2), -1.3, 1.3), sw = P.swing * w, k = A.armK;
    P.rx += a * lerp(20, 26, run) * sw * k; P.lx -= a * lerp(20, 26, run) * sw * k;
    P.ry -= (Math.abs(a) * 5 + run * 34) * sw * k; P.ly -= (Math.abs(a) * 5 + run * 34) * sw * k;
    if (run > 0.2) { P.rb = lerp(P.rb, 1.4, run * sw); P.lb = lerp(P.lb, 1.4, run * sw); }
  }
  // which drawing of the performance is on screen: on ones while things move fast, on twos otherwise
  const ONES = [];
  const poseTime = (ft) => (ONES.some(([a, b]) => ft >= a && ft < b) ? ft : Math.floor(ft * 12 + 1e-4) / 12);

  function poseOf(A, t) {
    const P = {};
    for (const k in A.def) P[k] = chan(A, k, t);
    for (const k in A.tr) if (!(k in P)) P[k] = chan(A, k, t);
    hopPose(A, t, P);
    applyGait(A, P, t);
    for (const b of A.blinks) { const k = t - b; if (k > 0 && k < 0.22) P.lid *= k < 0.08 ? 1 - k / 0.08 : (k - 0.08) / 0.14; }
    if (P.laugh > 0.01) { const L = P.laugh, s = Math.abs(Math.sin(t * 13 + A.ph)); P.lid = lerp(P.lid, 0, L); P.smile = Math.max(P.smile, L); P.mOpen = lerp(P.mOpen, 0.5 + 0.35 * s, L); P.hTilt -= 0.12 * L; P.hNod -= 4 * L * s; P.bob += 3 * L * s; P.stretch *= 1 + 0.025 * L * s; }
    if (P.wave > 0.01) { const w = Math.sin(t * 11 + A.ph); P.lr += w * 0.5 * P.wave; P.lx += w * 9 * P.wave * A.armK; }
    if (P.waveR > 0.01) { const w = Math.sin(t * 10.5 + A.ph + 1); P.rr += w * 0.5 * P.waveR; P.rx += w * 9 * P.waveR * A.armK; }
    P.stretch *= 1 + Math.sin(t * A.breath + A.ph) * 0.012;
    P.ly += Math.sin(t * A.breath + A.ph - 0.6) * 1.1; P.ry += Math.sin(t * A.breath + A.ph - 0.6) * 1.1;
    P.shakeX = P.shake ? (Math.round(t * FPS) % 2 ? 1 : -1) * P.shake * 6 : 0;
    P.relL = clamp((P.ly - 20) / 60, 0.25, 1); P.relR = clamp((P.ry - 20) / 60, 0.25, 1);
    return P;
  }

  // one character at time t: pose -> skeleton -> placed in the world
  function evalActor(A, t, sim, byName) {
    const P = poseOf(A, t), R = A.st.rig;
    let rootX = P.x, rootY = A.gy - P.lift;
    const K = skeleton(P, R);
    // riding on someone's shoulders: the seat follows the mount's shoulders (and every bob of his walk)
    if (A.ride && P.ride > 0.001) {
      const m = byName[A.ride.on]; if (m) {
        const top = m.toWorld(m.K.sp(0.97)), seatY = top[1] - 6 - (A.ride.raise || 0), hipLocal = K.hip[1];
        const sx = top[0] + m.f * m.k * (A.ride.dx || 0), sy = seatY - A.k * hipLocal, w = P.ride;
        rootX = lerp(rootX, sx, w); rootY = lerp(rootY, sy, w) - Math.sin(Math.PI * clamp(w)) * (A.ride.arc || 70);
        A.seatY = top[1] + 2;
      }
    }
    if (P.clap > 0.01) {
      const nn = K.nm(0.72), rate = A.clapHz || 4.2, o = (0.5 + 0.5 * Math.cos(t * rate * TAU + A.ph)) * 20 * A.armK + 3, w = P.clap;
      // (arm fix) the hands meet ~0.62 of an arm's length from each shoulder: the elbows bend about 80 degrees
      const mid = [(K.shL[0] + K.shR[0]) / 2, (K.shL[1] + K.shR[1]) / 2], hw = Math.hypot(K.shR[0] - K.shL[0], K.shR[1] - K.shL[1]) / 2;
      const dn = [K.hip[0] - K.top[0], K.hip[1] - K.top[1]], dl = Math.hypot(dn[0], dn[1]) || 1, drop = Math.sqrt(Math.max(0, (0.62 * R.armLen) ** 2 - hw * hw));
      const cx = mid[0] + (dn[0] / dl) * drop + nn[0] * 26 * A.armK, cy = mid[1] + (dn[1] / dl) * drop;
      K.handL = [lerp(K.handL[0], cx - o * 0.7, w), lerp(K.handL[1], cy - o * 0.3, w)]; K.handR = [lerp(K.handR[0], cx + o * 0.7, w), lerp(K.handR[1], cy + o * 0.3, w)];
      P.lo = lerp(P.lo, 0.9, w); P.ro = lerp(P.ro, 0.9, w); P.lb = lerp(P.lb, -1, w); P.rb = lerp(P.rb, 1, w);
    }
    A.hooks.post?.(K, P, t, A);
    const f = P.face < 0 ? -1 : 1, k = A.k;
    const toWorld = (p) => [rootX + f * k * p[0], rootY + k * p[1]];
    const toLocal = (w) => [(w[0] - rootX) / (f * k), (w[1] - rootY) / k];
    const d = { head: [0, 0], hip: [0, 0], hand: [0, 0] };
    const s = sim && sim.s && sim.s[A.uid];
    if (s) {
      const tg = targetsOf(K, toWorld);
      for (const key of Object.keys(d)) d[key] = [clamp((s[key].x - tg[key][0]) / (f * k), -60, 60), clamp((s[key].y - tg[key][1]) / k, -60, 60)];
    }
    return { A, P, K, rootX, rootY, f, k, toWorld, toLocal, d, t, el: s ? s.el : null };
  }
  const targetsOf = (K, toWorld) => ({ head: toWorld(K.headC), hip: toWorld(K.hip), hand: toWorld([(K.shL[0] + K.shR[0]) / 2, (K.shL[1] + K.shR[1]) / 2]) });
  // hands that hold something in the world (another hand, a shoulder, a balloon string)
  // {side, w: channel, partner, pside, share} = two hands meet half way; {side, w, to(byName, a)} = hand goes to a point
  function resolveHolds(acts, byName) {
    const snap = {}; for (const a of acts) snap[a.A.name] = [a.toWorld(a.K.handL), a.toWorld(a.K.handR)];
    for (const a of acts) for (const h of a.A.holds) {
      const w = h.w ? a.P[h.w] : 1; if (w <= 0.001) continue;
      let tw;
      if (h.partner) { const p = snap[h.partner]; if (!p) continue; const own = snap[a.A.name][h.side], q = p[h.pside], sh = h.share ?? 0.5; tw = [lerp(own[0], q[0], sh), lerp(own[1], q[1], sh)]; if (byName[h.partner]) tw = meetWithin(a, h.side, byName[h.partner], h.pside, tw); }
      else tw = h.to(byName, a);
      if (!tw) continue;
      const tl = a.toLocal(tw), key = h.side ? 'handR' : 'handL';
      a.K[key] = [lerp(a.K[key][0], tl[0], w), lerp(a.K[key][1], tl[1], w)];
    }
  }
  // two hands that hold each other meet at a point both arms reach (both partners get the same point)
  function meetWithin(a, sa, b, sb, p) {
    const D = [[a, sa], [b, sb]].sort((x, y) => (x[0].A.name < y[0].A.name ? -1 : 1)).map(([q, s]) => { const c = q.toWorld(s ? q.K.shR : q.K.shL); return [c[0], c[1], q.A.st.rig.armLen * q.k * 0.97, q.A.st.rig.armLen * q.k * 0.55]; });
    const cd = Math.hypot(D[1][0] - D[0][0], D[1][1] - D[0][1]);
    if (cd > D[0][2] + D[1][2]) { const u = D[0][2] / (D[0][2] + D[1][2]); return [lerp(D[0][0], D[1][0], u), lerp(D[0][1], D[1][1], u)]; }
    let x = p[0], y = p[1];
    // inside both reaches, and not so close to either shoulder that the arm must fold up (a small child's hand is
    // taken lower, by the grown-up's arm, rather than pressed into the child's shoulder)
    for (let i = 0; i < 10; i++) for (const [cx, cy, r, r0] of D) { const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy) || 1e-6; const q = clamp(d, r0, r); if (q !== d) { x = cx + (dx / d) * q; y = cy + (dy / d) * q; } }
    return [x, y];
  }
  // world position of a character's hand (L = 0, R = 1) as drawn (glove centre)
  const handW = (a, side) => a.toWorld(side ? a.K.handR : a.K.handL);
  function evalAll(shot, t, sim) {
    const byName = {}, acts = [];
    for (const A of shot.actors) { const a = evalActor(A, t, sim, byName); byName[A.name] = a; acts.push(a); }
    resolveHolds(acts, byName);
    return { acts, byName };
  }

  const elbowSides = (a, prev, dt) => [elbowTurn(prev && prev[0], a.K.shL, a.K.handL, -1, dt), elbowTurn(prev && prev[1], a.K.shR, a.K.handR, 1, dt)];
  // follow-through: springs towed by each character's head, hips and shoulders; balloons on their strings
  function newSim(shot) { return { t: shot.t0, s: null, b: null }; }
  function stepSim(shot, sim, t) {
    const DT0 = 1 / 48;
    if (!sim.s) {
      const { acts, byName } = evalAll(shot, sim.t, null); sim.s = {};
      for (const a of acts) { const tg = targetsOf(a.K, a.toWorld); sim.s[a.A.uid] = {}; for (const k of Object.keys(tg)) sim.s[a.A.uid][k] = { x: tg[k][0], y: tg[k][1], vx: 0, vy: 0 }; sim.s[a.A.uid].el = elbowSides(a, null, 0); }
      sim.b = (shot.balloons || []).map((B) => { const tg = balloonTarget(B, sim.t, byName); return { x: tg ? tg[0] : 0, y: tg ? tg[1] : 0, vx: 0, vy: 0 }; });
    }
    while (sim.t < t - 1e-6) {
      const DT = Math.min(DT0, t - sim.t); sim.t += DT;
      const { acts, byName } = evalAll(shot, sim.t, null);
      for (const a of acts) {
        const tg = targetsOf(a.K, a.toWorld), S = sim.s[a.A.uid];
        S.el = elbowSides(a, S.el, DT);
        for (const [k, st, dm] of [['head', 210, 12], ['hip', 170, 11], ['hand', 120, 9]]) { const s = S[k]; s.vx += (st * (tg[k][0] - s.x) - dm * s.vx) * DT; s.vy += (st * (tg[k][1] - s.y) - dm * s.vy) * DT; s.x += s.vx * DT; s.y += s.vy * DT; }
      }
      (shot.balloons || []).forEach((B, i) => {
        const tg = balloonTarget(B, sim.t, byName), s = sim.b[i]; if (!tg) return;
        const breeze = Math.sin(sim.t * 1.3 + i * 2) * 8;
        s.vx += (26 * (tg[0] + breeze - s.x) - 3.2 * s.vx) * DT; s.vy += (30 * (tg[1] - s.y) - 3.6 * s.vy) * DT; s.x += s.vx * DT; s.y += s.vy * DT;
        const hd = tg.hand, r = B.r(sim.t), L = B.len + r, dx = s.x - hd[0], dy = s.y - hd[1], dd = Math.hypot(dx, dy);
        if (dd > L) { s.x = hd[0] + (dx / dd) * L; s.y = hd[1] + (dy / dd) * L; }
      });
    }
  }
  // balloons: {col, r(t), len, hold: [[t, actorName, side]], ox}
  function balloonHolder(B, t) { let h = B.hold[0]; for (const q of B.hold) if (t >= q[0]) h = q; return h; }
  function balloonTarget(B, t, byName) {
    const h = balloonHolder(B, t), a = byName[h[1]]; if (!a) return null;
    const hand = handW(a, h[2]), r = B.r(t), out = [hand[0] + (B.ox || 0) * a.f * a.k, hand[1] - (B.len + r) * (B.up ?? 1)]; out.hand = hand; return out;
  }
  function drawBalloons(g, shot, sim, t, byName, cam) {
    (shot.balloons || []).forEach((B, i) => {
      const s = sim.b && sim.b[i]; if (!s) return;
      const h = balloonHolder(B, t), a = byName[h[1]]; if (!a) return;
      const hand = (a.handsW && a.handsW[h[2]]) || handW(a, h[2]), r = B.r(t); if (r < 1) return;
      const x = s.x - cam, y = s.y, hx = hand[0] - cam, hy = hand[1];
      const sq = 1 + clamp(Math.hypot(s.vx, s.vy) / 900, 0, 0.18), ang = Math.atan2(s.vx, 600) * 0.6;
      g.beginPath(); g.moveTo(hx, hy); g.bezierCurveTo(hx - s.vx * 0.04, lerp(hy, y, 0.5), x + s.vx * 0.05, y + r * 1.4 + 20, x, y + r * 1.15); g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
      g.save(); g.translate(x, y); g.rotate(ang); g.scale(1 / Math.sqrt(sq), sq);
      cel(g, (q) => ell(q, 0, 0, r * 0.88, r * 1.05), B.col[0], B.col[1], 3, Math.max(3, r * 0.17));
      cel(g, (q) => { q.moveTo(-r * 0.14, r * 1.02); q.lineTo(r * 0.14, r * 1.02); q.lineTo(0, r * 1.2); q.closePath(); }, B.col[0], null, 2.4);
      g.beginPath(); g.ellipse(-r * 0.32, -r * 0.4, r * 0.15, r * 0.3, -0.5, 0, TAU); g.fillStyle = 'rgba(255,255,255,.6)'; g.fill();
      g.restore();
    });
  }
  function drawShadow(g, a, cam) {
    const R = a.A.st.rig, x = a.rootX - cam + a.f * a.k * (a.K.footL[0] + a.K.footR[0]) / 2, h = (a.P.jump + a.P.lift / a.k + a.P.ride * 120), sh = clamp(1 - h / 300, 0.3, 1);
    g.fillStyle = 'rgba(70,52,30,.28)'; g.beginPath(); g.ellipse(x, a.A.gy + 8 * a.k, R.shadow * a.k * sh, 9 * a.k * sh, 0, 0, TAU); g.fill();
  }
  function drawActor(g, a, cam) {
    g.save(); g.translate(a.rootX - cam, a.rootY); g.scale(a.f * a.k, a.k);
    boil.base = a.A.uid * 5000; boil.ink = clamp(0.86 / a.k, 0.95, 1.4);
    a.armJ = null; a.A.st.draw(g, a);
    a.handsW = (a.hands || []).map((h) => (h ? a.toWorld(h) : null));
    g.restore(); boil.base = 0; boil.ink = 1;
    if (ARMDBG.on) drawArmDebug(g, a, cam);
  }

  // ------------------------------------------------------------------ the storyboard
  // Film time in seconds. Narration (recorded): CM1 3.05 "ようこそ…", CM2 11.15 "ここは、子どもも大人も…",
  // CM4 36.7 "大切な人と…", CM5 48.95 "スターライト・ワンダーパーク。あなたの笑顔を、いつまでも。"
  const SHOTS = [];
  const shot = (o) => { SHOTS.push(o); return o; };
  // hops also move the position track, so after the last landing the character stays where he landed
  const hop = (A, ...hs) => { for (const h of hs) { A.hops.push(h); M(A, h[0], h[1], { x: h[3] }, 'lin'); } };
  const cruise = (A, t0, t1, x0, x1, run = 0) => { SET(A, t0, { x: x0, gait: 1, run }); M(A, t0, t1, { x: x1 }, 'lin'); };
  const greet = (A, t, deep = 1) => {
    // he doffs his hat with a flourish and bows (hat stays in his hand if keep)
    M(A, t, t + 0.14, { ry: 97, rx: 47, crouch: 0.14 }, 'o');
    M(A, t + 0.14, t + 0.36, { rx: -14, ry: -110, rb: -0.7, ro: 0.15, crouch: 0, hTilt: -0.07 }, 'o3');
    M(A, t + 0.36, t + 0.68, { hatH: 1, rx: 98, ry: -92, rb: 0.6, lean: -0.07, hTilt: 0.13, lid: 0, smile: 1, mOpen: 0.75, lx: -88, ly: 28, lo: 1, brow: 0.7 }, 'ob');
  };
  const slowFeet = [];

  // ===== SCENE 01 — ようこそ！ (0 - 7.55): the gate; the board swings in; the clown springs in and bows ==========
  {
    const cl = actor('clown', { name: 'clown', k: 0.84, def: { face: -1, x: 1080 } });
    hop(cl, [2.1, 2.7, 1080, 150, 230]);
    ONES.push([1.9, 3.05], [3.3, 3.75], [6.3, 7.15]);
    // the bow, on the narrator's "ようこそ、スターライト・ワンダーパークへ！"
    greet(cl, 3.0);
    M(cl, 3.9, 4.38, { lean: 0.36, bend: 0.36, hNod: 15, crouch: 0.24, stretch: 0.94, rx: 30, ry: 34, rb: 1.2, lx: -96, ly: -12, hTilt: 0.1, mOpen: 0.3 }, 'io3');
    M(cl, 4.38, 4.8, { hNod: 17, lean: 0.38 }, 'io');
    M(cl, 4.82, 5.16, { lean: -0.04, bend: 0, hNod: 0, crouch: 0, stretch: 1.02, rx: 98, ry: -92, rb: 0.6, lx: -70, ly: 30, lid: 1, mOpen: 0.5, hTilt: 0.05 }, 'ob');
    M(cl, 5.16, 5.4, { rx: -14, ry: -110, rb: -0.7, hTilt: 0, lx: -40, ly: 88, lo: 0.6, stretch: 1 }, 'io3');
    M(cl, 5.4, 5.49, { hatH: 0, hatSq: 0.66, hNod: 6, ro: 0.15 }, 'o');
    M(cl, 5.49, 5.72, { hatSq: 1, hNod: 0, mOpen: 0.15, smile: 0.8, brow: 0 }, 'oe');
    M(cl, 5.54, 5.86, { rx: 40, ry: 88, rb: 1, ro: 0.6 }, 'io');
    // presents the board: eyes first, then the head, the arm sweeps up last
    M(cl, 5.86, 5.96, { eX: 0.7, eY: -0.8 }, 'o');
    M(cl, 5.92, 6.16, { hTilt: -0.12, hNod: -5, hTurn: 0.3 }, 'io');
    M(cl, 5.98, 6.3, { rx: 74, ry: -64, rb: 0.4, ro: 1, rr: -0.4, smile: 1, mOpen: 0.45, lean: -0.04 }, 'ob');
    // anticipation ... TA-DA!
    M(cl, 6.32, 6.58, { crouch: 0.55, stretch: 0.8, lx: -14, ly: 40, lb: -1, lo: 0, rx: 14, ry: 40, rb: -1, ro: 0, rr: 0, eX: 0, eY: 0, hTilt: 0, hTurn: 0, hNod: 8, lid: 0.3, mOpen: 0.1, lean: 0 }, 'o');
    M(cl, 6.58, 6.76, { crouch: -0.1, stretch: 1.2, jump: 46, lx: -102, ly: -62, rx: 102, ry: -62, lo: 1, ro: 1, lb: 0.5, rb: 0.5, lid: 1.1, smile: 1, mOpen: 0.9, brow: 0.9, hairUp: 0.45, hNod: -4 }, 'ob');
    M(cl, 6.76, 6.92, { jump: 0, stretch: 1.1 }, 'i');
    M(cl, 6.92, 7.04, { crouch: 0.32, stretch: 0.84, hairUp: 0.1 }, 'o');
    M(cl, 7.04, 7.3, { crouch: 0, stretch: 1, hNod: 0 }, 'oe');
    shot({ id: 'S01', t0: 0, t1: 7.55, actors: [cl], cam: () => 0, zoom: (t) => 1 + sstep(0, 7.5, t) * 0.035, zy: 600,
      mq: (t) => ({ appear: clamp((t - 0.5) / 0.62), t, swing: t < 1.12 ? 0 : 0.12 * Math.exp(-2.6 * (t - 1.12)) * Math.sin(8.5 * (t - 1.12)) + Math.sin(t * 1.3) * 0.006, letters: 1.12 }),
      iris: (t, act) => (t < 1.0 ? [0, 380, EASE.io(t / 1.0)] : t > 7.08 ? [act.clown.face[0], act.clown.face[1], 1 - EASE.i3(clamp((t - 7.08) / 0.47))] : null) });
  }

  // ===== SCENE 02 — 家族の来場 (7.55 - 17.95): the road to the gate =============================================
  {
    const dad = actor('dad', { name: 'dad', z: 0, def: { x: -1480 } }), mom = actor('mom', { name: 'mom', z: 1, def: { x: -1270 } }), kid = actor('kid', { name: 'kid', z: 2, def: { x: -1370 } });
    // hand in hand: father's right with the boy's left, the boy's right with mother's left (they meet half way)
    kid.holds.push({ side: 0, w: 'holdL', partner: 'dad', pside: 1 }, { side: 1, w: 'holdR', partner: 'mom', pside: 0 });
    dad.holds.push({ side: 1, w: 'holdR', partner: 'kid', pside: 0 });
    mom.holds.push({ side: 0, w: 'holdL', partner: 'kid', pside: 1 });
    for (const [A, c] of [[kid, ['holdL', 'holdR']], [dad, ['holdR']], [mom, ['holdL']]]) for (const h of c) SET(A, 6, { [h]: 1 });
    ONES.push([10.05, 10.45], [13.15, 13.7], [13.4, 13.6]);
    // --- the walk in: the boy trots (two of his steps to one of his father's), skipping a little
    walk(dad, 6.6, 10.25, -880); walk(kid, 6.6, 10.0, -770); walk(mom, 6.6, 10.35, -650);
    SET(kid, 6.6, { bounce: 1.6, hTurn: 0.35, smile: 0.95, mOpen: 0.35 });
    SET(dad, 6.6, { hTurn: 0.55, eX: 0.3, eY: 0.4, smile: 0.85 }); SET(mom, 6.6, { hTurn: 0.25, eX: -0.4, eY: 0.4, smile: 0.9 });
    // they chat as they go: the father looks down at the boy, the mother back at him
    M(dad, 8.3, 8.6, { hTilt: 0.06, mOpen: 0.35 }, 'io'); M(dad, 8.9, 9.2, { hTilt: 0, mOpen: 0.1 }, 'io');
    M(mom, 8.55, 8.9, { hTurn: -0.45, eX: -1, eY: 0.5, mOpen: 0.3 }, 'io'); M(mom, 9.4, 9.7, { hTurn: 0.3, eX: 0, eY: 0, mOpen: 0.1 }, 'io');
    M(kid, 8.4, 8.6, { hTurn: -0.3, eX: -0.8, eY: -0.6 }, 'io'); M(kid, 8.95, 9.15, { hTurn: 0.5, eX: 0.6, eY: -0.5 }, 'io');
    // --- 10.0 the boy sees the park: he stops dead, lets go of his mother's hand, and points
    M(kid, 9.9, 10.0, { bounce: 1 }, 'io');
    M(kid, 9.98, 10.08, { eX: 1, eY: -0.9 }, 'o');
    M(kid, 10.04, 10.12, { holdR: 0 }, 'o'); M(mom, 10.04, 10.14, { holdL: 0 }, 'o');
    M(kid, 10.06, 10.18, { crouch: 0.45, stretch: 0.82, hNod: 7, lid: 0.5 }, 'o');
    M(kid, 10.18, 10.34, { crouch: -0.08, stretch: 1.28, jump: 24, eSc: 1.5, lid: 1.35, pup: 0.62, brow: 1.4, mOpen: 0.9, smile: 0.9, hairUp: 1, hTurn: 0.75, hTilt: -0.22, hNod: 0, sparkle: 1, rx: 46, ry: -46, ro: 1, rr: -0.7 }, 'ob');
    M(kid, 10.34, 10.5, { jump: 0, stretch: 1.06 }, 'i');
    M(kid, 10.5, 10.6, { crouch: 0.2, stretch: 0.94 }, 'o'); M(kid, 10.6, 10.74, { stretch: 1, hairUp: 0.3 }, 'oe');
    // mother walks on a step, looks back over her shoulder at him and laughs
    M(mom, 10.35, 10.6, { eX: -1, eY: 0.5 }, 'o'); M(mom, 10.42, 10.78, { hTurn: -0.7, lean: -0.05, hTilt: -0.05, smile: 1 }, 'io3');
    M(mom, 10.9, 11.2, { rx: -6, ry: -36, rb: -0.8, ro: 0.8, rr: 0.2 }, 'io'); M(mom, 11.0, 11.4, { laugh: 0.75 }, 'io');
    // father: brows up, then the boy grabs his hand and pulls with everything he has
    M(dad, 10.3, 10.42, { eX: 1, eY: -0.3 }, 'o'); M(dad, 10.38, 10.7, { brow: 0.9, smile: 1, hTurn: 0.7, mOpen: 0.4 }, 'io');
    M(kid, 10.62, 10.8, { rx: 16, ry: 56, ro: 0.4, rr: 0, hTurn: 0.6, hTilt: 0, eY: -0.3, sparkle: 0.6 }, 'io');
    M(kid, 10.62, 10.86, { lean: -0.22, crouch: 0.32 }, 'o');                        // anticipation: he sets his heels
    M(kid, 10.86, 11.08, { lean: 0.6, stretch: 1.24, crouch: 0.15, mOpen: 0.7, brow: 1, browA: -0.6 }, 'ob');
    SET(kid, 10.86, { gait: 1, run: 1, tread: 3.2, swing: 0.4 });                       // feet scrabble on the spot
    M(kid, 10.86, 12.0, { x: -735 }, 'io');
    M(dad, 10.95, 11.2, { lean: 0.28, hatFly: 16, hatRot: 0.2, eSc: 1.2, mOpen: 0.6 }, 'o');
    walk(dad, 11.05, 11.5, -846);
    M(dad, 11.2, 11.5, { hatFly: 0, hatRot: 0 }, 'oe');
    M(dad, 11.45, 11.8, { lean: 0.02, eSc: 1 }, 'io'); M(dad, 11.5, 12.0, { laugh: 0.7 }, 'io');
    // "子どもも" — he lets go and jumps for joy
    M(kid, 11.96, 12.06, { holdL: 0, tread: 0, swing: 1 }, 'o'); M(dad, 11.98, 12.1, { holdR: 0 }, 'o');
    M(kid, 12.0, 12.12, { gait: 0, run: 0, lean: 0, stretch: 1, crouch: 0, mOpen: 0.8, brow: 0.8, browA: 0, hTurn: 0.2 }, 'o');
    hop(kid, [12.2, 12.6, -735, -735, 74], [12.74, 13.02, -735, -735, 40]);
    // "大人も" — the parents laugh together, looking at each other
    M(dad, 12.4, 12.7, { hTurn: 0.75, eX: 1, rx: -4, ry: 44, rb: 1, ro: 0.5 }, 'io');
    M(dad, 12.65, 13.0, { laugh: 1, lean: -0.06 }, 'io'); M(mom, 12.7, 13.05, { laugh: 1, hTurn: -0.75 }, 'io');
    // --- 13.2 the boy is off: anticipation, legs a blur on the spot, then away
    M(kid, 13.1, 13.3, { crouch: 0.5, lean: -0.28, stretch: 0.86, lx: -40, ly: 30, rx: -30, ry: 34, lb: -1, rb: -1, hTurn: 0.7, eX: 1, mOpen: 0.4, brow: 0.6 }, 'o');
    SET(kid, 13.22, { gait: 1, run: 1, tread: 7, swing: 0.2, bounce: 0.6 });
    M(kid, 13.32, 13.5, { lean: 0.32, stretch: 1.1, crouch: 0, tread: 0, swing: 1, bounce: 1, lx: -16, ly: 56, rx: 16, ry: 56, lb: 1, rb: 1 }, 'o');
    walk(kid, 13.42, 15.3, -60, { run: 1, ease: 'o' });
    M(kid, 15.15, 15.35, { lean: -0.1 }, 'o');
    // father: his hat jumps off his head (a take), then he hurries after; mother follows with a light run
    M(dad, 13.4, 13.52, { laugh: 0, eSc: 1.35, brow: 1.2, mOpen: 0.7, hatFly: 42, hatRot: -0.25, hairUp: 0 }, 'o');
    M(dad, 13.52, 13.74, { hatFly: 0, hatRot: 0, hatSq: 0.72, eSc: 1.05 }, 'i'); M(dad, 13.74, 13.92, { hatSq: 1 }, 'oe');
    M(dad, 13.6, 13.85, { hTurn: 0.6, eX: 0.6, rx: 26, ry: 92, smile: 0.6, mOpen: 0.5 }, 'io');
    walk(dad, 13.86, 16.55, -232, { run: 0.75 });
    M(dad, 14.6, 15.4, { sweat: 1, smile: 0.4 }, 'io');
    M(mom, 13.9, 14.15, { laugh: 0.35, hTurn: 0.5, rx: 20, ry: 86, ro: 0.5 }, 'io');
    walk(mom, 14.15, 16.85, -330, { run: 0.32 });
    // the boy turns at the gate, jumps and waves them on
    M(kid, 15.32, 15.5, { face: -1 }, 'hold'); M(kid, 15.3, 15.45, { hTurn: 0 }, 'io'); M(kid, 15.48, 15.62, { hTurn: 0.4 }, 'io');
    hop(kid, [15.62, 15.9, -60, -60, 46], [16.06, 16.34, -60, -60, 52], [16.5, 16.76, -60, -60, 38]);
    M(kid, 15.6, 15.8, { rx: 30, ry: -52, ro: 1, waveR: 1, mOpen: 0.75, smile: 1 }, 'ob');
    M(kid, 16.8, 17.0, { waveR: 0, rx: 16, ry: 56, ro: 0.4 }, 'io');
    // father arrives puffing: hands on his knees, then a laugh
    M(dad, 16.5, 16.8, { crouch: 0.32, lean: 0.48, lx: -6, ly: 118, rx: 34, ry: 112, hNod: 6, mOpen: 0.6, smile: 0.3 }, 'o');
    M(dad, 17.1, 17.45, { crouch: 0, lean: -0.04, lx: -26, ly: 92, rx: 26, ry: 92, hNod: 0, laugh: 0.8, sweat: 0 }, 'ob');
    M(mom, 16.85, 17.15, { laugh: 0.9, rx: -6, ry: -36, rb: -0.8, ro: 0.8 }, 'io');
    // and he is through the gate, the others after him
    M(kid, 17.0, 17.14, { face: 1 }, 'hold'); M(kid, 17.0, 17.14, { hTurn: 0.5 }, 'io');
    walk(kid, 17.14, 18.4, 520, { run: 1, keep: true });
    walk(dad, 17.5, 19, 240, { keep: true }); walk(mom, 17.4, 19, 160, { keep: true });
    const camAt = (t) => (t < 10.1 ? lerp(-1220, -775, (t - 7.55) / 2.55) : t < 10.5 ? lerp(-775, -760, EASE.o((t - 10.1) / 0.4)) : t < 13.35 ? -760 : t < 17.0 ? lerp(-760, -150, EASE.io3((t - 13.35) / 3.65)) : lerp(-150, -90, (t - 17) / 1));
    shot({ id: 'S02', t0: 7.55, t1: 17.95, actors: [dad, mom, kid], cam: camAt, zoom: () => 1, zy: 600,
      extra: (g, t, cam) => dust(g, t, cam, 13.25, -735, 1), iris: (t, act) => (t < 8.1 ? [act.kid.face[0], act.kid.face[1] - 30, EASE.io(clamp((t - 7.55) / 0.55))] : null) });
  }
  // dust puffs where someone takes off (a cel cloud that swells and thins out)
  function dust(g, t, cam, t0, x, dir) {
    const k = t - t0; if (k < 0 || k > 0.8) return;
    for (let i = 0; i < 4; i++) { const u = clamp((k - i * 0.05) / 0.7); if (u <= 0) continue; const r = 10 + u * 22 - i * 2, cx = x - cam - dir * (16 + i * 16 + u * 30), cy = GROUND - 8 - u * 14 - i * 4; g.globalAlpha = 1 - u; cel(g, (q) => { circle(q, cx, cy, r); circle(q, cx + r * 0.7, cy + 3, r * 0.7); }, '#efe4c8', '#d3c39c', 2.4, 3); g.globalAlpha = 1; }
  }

  // ===== SCENE 03 — ピエロとの出会い (17.95 - 31.15): the clown meets the family =====================================
  {
    const X = 1000;
    const dad = actor('dad', { name: 'dad', z: 0, def: { x: X - 680 } }), mom = actor('mom', { name: 'mom', z: 1, def: { x: X - 560 } }), kid = actor('kid', { name: 'kid', z: 4, def: { x: X - 420 } });
    const cl = actor('clown', { name: 'clown', z: 3, k: 0.8, def: { face: -1, x: X + 760 } });
    ONES.push([19.5, 21.4], [22.6, 23.4], [24.05, 24.6], [26.05, 26.95], [28.2, 28.5]);
    // --- the family walks in, looking about them
    walk(kid, 17.5, 19.25, X - 85); walk(mom, 17.5, 19.5, X - 195); walk(dad, 17.5, 19.7, X - 300);
    SET(kid, 17.5, { bounce: 1.5, hTurn: 0.4, eY: -0.5, smile: 1, mOpen: 0.5 }); SET(mom, 17.5, { hTurn: 0.45, eY: -0.6, hTilt: -0.08 }); SET(dad, 17.5, { hTurn: 0.5, eY: -0.4 });
    M(kid, 18.6, 18.9, { hTurn: -0.5, eX: -0.8 }, 'io'); M(kid, 19.2, 19.5, { hTurn: 0.5, eX: 0.6, eY: -0.8, hTilt: -0.12 }, 'io');
    M(mom, 19.1, 19.6, { rx: 4, ry: 50, lx: -4, ly: 50, armsFront: 1, lo: 0.3, ro: 0.3, smile: 1 }, 'io');
    M(dad, 19.4, 19.8, { eY: -0.9, hTilt: -0.1, smile: 0.9 }, 'io');
    // --- 19.55 the clown bounds in: three hops, each smaller
    hop(cl, [19.55, 20.05, X + 760, X + 360, 150], [20.2, 20.62, X + 360, X + 185, 100], [20.76, 21.08, X + 185, X + 120, 50]);
    // the boy sees him: eyes first, a take, then he can't keep still
    M(kid, 20.06, 20.16, { eX: 1, eY: 0 }, 'o');
    M(kid, 20.14, 20.36, { eSc: 1.45, sparkle: 1, lid: 1.25, mOpen: 0.85, smile: 1, hTurn: 0.75, hTilt: 0, hairUp: 0.8, brow: 1.1 }, 'ob');
    hop(kid, [20.5, 20.78, X - 85, X - 85, 40], [20.94, 21.22, X - 85, X - 85, 46]);
    M(kid, 21.24, 21.5, { armsFront: 1, lx: 24, ly: 20, rx: 4, ry: 22, lo: 0.1, ro: 0.1, lb: -1, rb: 1, hairUp: 0.2 }, 'io');
    M(mom, 20.3, 20.6, { hTurn: 0.6, eX: 0.6, hTilt: 0.12, eY: 0, brow: 0.6 }, 'io');
    M(dad, 20.45, 20.75, { hTurn: 0.65, eX: 0.6, hTilt: 0, eY: 0, brow: 0.8, smile: 1 }, 'io');
    M(dad, 20.8, 21.15, { lx: -40, ly: 52, lb: 1.2, rx: 36, ry: 52, rb: -1.2 }, 'io');           // hands on his hips
    // --- he greets them: hat off, a deep bow
    greet(cl, 21.32);
    M(cl, 22.05, 22.35, { lean: 0.3, bend: 0.3, hNod: 12, crouch: 0.2, stretch: 0.95, lx: -96, ly: -10, hTilt: 0.08 }, 'io3');
    M(cl, 22.4, 22.62, { lean: 0, bend: 0, hNod: 0, crouch: 0, stretch: 1, lx: -40, ly: 80, lo: 0.6, lid: 1, mOpen: 0.4, hTilt: 0 }, 'ob');
    // the hat trick: he shows the boy the hat is empty, reaches in ... balloons!
    M(cl, 22.62, 22.92, { rx: 62, ry: -6, rb: 0.6, hatRot: 2.5, eX: 0.8, eY: 0.4, smile: 1, mOpen: 0.25 }, 'io');
    M(kid, 22.75, 23.05, { lean: 0.18, eSc: 1.2, hTurn: 0.6, eY: 0.3, mOpen: 0.3, smile: 0.6, armsFront: 0, lx: -16, ly: 56, lo: 0.4 }, 'io');
    M(cl, 22.92, 23.1, { lx: 98, ly: -16, lb: 0.5, lo: 0.8 }, 'io');
    M(cl, 23.1, 23.36, { lx: 38, ly: -150, lb: -0.4, lo: 0.15, eY: -0.8, eX: 0.3, mOpen: 0.6 }, 'o3');
    M(cl, 23.36, 23.56, { rx: -14, ry: -110, rb: -0.7, hatRot: 0 }, 'io3');
    M(cl, 23.56, 23.64, { hatH: 0, hatSq: 0.66, hNod: 6, ro: 0.15 }, 'o');
    M(cl, 23.64, 23.86, { hatSq: 1, hNod: 0, rx: 40, ry: 88, rb: 1, ro: 0.6 }, 'oe');
    // they keep on growing ... a take ... and up he goes
    M(cl, 23.7, 24.0, { hTilt: -0.12, eY: -1, eX: 0.2, mOpen: 0.5, smile: 0.5 }, 'io');
    M(cl, 24.08, 24.28, { eSc: 1.4, lid: 1.3, brow: 1.2, mOpen: 0.95, smile: 0, mW: 0.7, hairUp: 0.6 }, 'ob');
    M(cl, 24.3, 24.46, { ly: -196, lx: 30, stretch: 1.24, crouch: -0.1 }, 'o');
    M(cl, 24.46, 25.4, { jump: 176, lean: -0.05 }, 'io');
    M(cl, 24.46, 24.7, { flx: -10, frx: 12, fll: 22, frl: 4, rx: 70, ry: -40, ro: 1, rb: 0.5 }, 'io');
    M(cl, 24.7, 24.9, { fll: 0, frl: 26, rx: 64, ry: 16 }, 'io'); M(cl, 24.9, 25.1, { fll: 26, frl: 2, rx: 74, ry: -30 }, 'io'); M(cl, 25.1, 25.3, { fll: 4, frl: 24, rx: 60, ry: 10 }, 'io');
    // at the top: he looks at us, a sheepish shrug
    M(cl, 25.36, 25.62, { eX: 0, eY: 0, hTilt: 0.06, eSc: 1, lid: 1, brow: 0.7, browA: 0.6, smile: 0.55, mOpen: 0.08, mW: 1, rx: 54, ry: -14, ro: 1, rr: 0.3, fll: 10, frl: 10, sweat: 1, hairUp: 0 }, 'io');
    // the balloons let their air out ... he drops ... and lands in a pose
    M(cl, 25.92, 26.12, { eSc: 1.3, browA: 0, brow: 1, mOpen: 0.7, smile: 0, sweat: 0 }, 'o');
    M(cl, 26.12, 26.42, { jump: 0, stretch: 1.3, rx: 70, ry: -120, rb: 0.3, hairUp: 1, ly: -170, fll: 0, frl: 0, flx: -25, frx: 25 }, 'i');
    M(cl, 26.42, 26.52, { crouch: 0.9, stretch: 0.6, hSq: 0.8, legS: 0.9, hairUp: 0.3 }, 'o');
    M(cl, 26.52, 26.86, { crouch: 0, stretch: 1.1, legS: 1, hSq: 1, frl: 44, frx: -34, lean: 0.1, lx: 36, ly: -124, rx: 104, ry: -62, ro: 1, rb: 0.5, smile: 1, mOpen: 0.7, lid: 0, brow: 0.6, hTilt: 0.15, eSc: 1 }, 'ob');
    M(cl, 27.1, 27.4, { frl: 0, frx: 25, stretch: 1, hTilt: 0.05, lid: 1 }, 'oe');
    // everyone laughs (each in his own way and time)
    M(kid, 24.6, 24.9, { lean: 0, laugh: 1, rx: 36, ry: -52, ro: 1, rr: -0.6, eSc: 1 }, 'io');
    M(dad, 24.9, 25.2, { laugh: 1, lx: -26, ly: 92, rx: -4, ry: 48, rb: 1 }, 'io');
    M(mom, 25.05, 25.35, { laugh: 0.85, armsFront: 0, lx: -20, ly: 86, rx: -6, ry: -36, rb: -0.8, ro: 0.8 }, 'io');
    M(kid, 26.45, 26.7, { laugh: 0.6, clap: 1, rx: 16, ry: 56 }, 'io'); kid.clapHz = 5.2;
    M(dad, 26.65, 26.95, { laugh: 0.4, clap: 1 }, 'io'); dad.clapHz = 3.4;
    M(mom, 26.8, 27.1, { laugh: 0.3, clap: 1 }, 'io'); mom.clapHz = 4.4;
    M(kid, 27.45, 27.6, { clap: 0, laugh: 0 }, 'io'); M(dad, 27.55, 27.8, { clap: 0, laugh: 0, smile: 1 }, 'io'); M(mom, 27.6, 27.85, { clap: 0, laugh: 0, smile: 1, rx: 20, ry: 86 }, 'io');
    // --- the present: he bends down to the boy with the red balloon
    M(cl, 27.6, 28.0, { crouch: 0.42, lean: 0.34, lx: 62, ly: -24, lb: 0.6, eX: 0.6, eY: 0.6, smile: 1, mOpen: 0.3, hNod: 8 }, 'io3');
    walk(kid, 27.5, 28.0, X + 35);
    M(kid, 27.9, 28.1, { eY: -0.6, hTilt: -0.12, eSc: 1.25, sparkle: 1 }, 'o');
    M(kid, 28.0, 28.26, { rx: 30, ry: -30, ro: 1, rr: -0.4 }, 'ob');
    M(kid, 28.3, 28.42, { ro: 0.1, mOpen: 0.85, smile: 1, lid: 1.2 }, 'o');
    M(cl, 28.42, 28.82, { crouch: 0, lean: 0, lx: 40, ly: -120, hNod: 0, eY: 0 }, 'io');
    hop(kid, [28.72, 29.0, X + 35, X + 35, 52], [29.18, 29.46, X + 35, X + 35, 40]);
    M(kid, 29.5, 29.8, { rx: 22, ry: -26, ro: 0.1, eY: -1, hTilt: -0.14, hTurn: 0.4, smile: 1, mOpen: 0.4, sparkle: 0.6 }, 'io');
    // he tips his hat to the parents, the father tips his back, the mother waves
    M(cl, 28.95, 29.15, { eX: 1, eY: -0.1, hTurn: 0.25 }, 'io');
    M(cl, 29.05, 29.26, { rx: -14, ry: -112, rb: -0.7, ro: 0.2 }, 'io3'); M(cl, 29.26, 29.38, { hatFly: 12 }, 'o'); M(cl, 29.38, 29.52, { hatFly: 0 }, 'i'); M(cl, 29.52, 29.84, { rx: 40, ry: 88, rb: 1, ro: 0.6 }, 'io');
    M(dad, 29.3, 29.5, { rx: -22, ry: -112, rb: -0.6, ro: 0.2 }, 'io3'); M(dad, 29.5, 29.62, { hatFly: 9, smile: 1, mOpen: 0.3 }, 'o'); M(dad, 29.62, 29.76, { hatFly: 0 }, 'i'); M(dad, 29.76, 30.1, { rx: 26, ry: 92, rb: 1, ro: 0.4 }, 'io');
    M(mom, 29.42, 29.66, { rx: 16, ry: -66, ro: 1, rb: 0.6, waveR: 1, hTilt: 0.08 }, 'ob'); M(mom, 30.4, 30.7, { waveR: 0, rx: 20, ry: 86, ro: 0.5 }, 'io');
    M(cl, 30.0, 30.3, { eX: 0.4, eY: 0.4, hTurn: 0, lean: 0.06, rx: 70, ry: -40, ro: 1, waveR: 1 }, 'io');
    const ballR = (t) => (t < 23.1 ? 0 : t < 23.3 ? 8 : t < 24.5 ? lerp(8, 70, EASE.i((t - 23.3) / 1.2)) + Math.sin(t * 30) * 1.2 : t < 25.92 ? 70 + Math.sin(t * 3) * 1.5 : t < 26.22 ? lerp(70, 27, EASE.o((t - 25.92) / 0.3)) : 27 + Math.sin(t * 2.2) * 0.6);
    const balloons = [
      { col: [C.red, C.redSh], r: ballR, len: 58, ox: 0, hold: [[0, 'clown', 0], [28.3, 'kid', 1]] },
      { col: [C.mustard, C.mustardSh], r: (t) => ballR(t) * 0.94, len: 50, ox: -34, hold: [[0, 'clown', 0]] },
      { col: [C.tealLt, '#79a898'], r: (t) => ballR(t) * 0.9, len: 64, ox: 30, hold: [[0, 'clown', 0]] },
    ];
    shot({ id: 'S03', t0: 17.95, t1: 31.15, actors: [dad, mom, cl, kid], balloons, cam: (t) => X - 50 + Math.sin(t * 0.3) * 4 + sstep(27.2, 28.2, t) * 60 - sstep(18, 19.6, t) * 0 , zoom: (t) => 1.36 - sstep(24.0, 24.7, t) * 0.3 + sstep(26.7, 27.6, t) * 0.34 + sstep(18, 24, t) * 0.03, zy: 636,
      extra: (g, t, cam, byName) => { magic(g, t, 23.12, byName.clown); } });
  }
  // a little burst of stars where the magic happens
  function magic(g, t, t0, a) {
    const k = t - t0; if (k < 0 || k > 0.7 || !a) return;
    const c = a.hatAt ? a.toWorld([a.hatAt[0], a.hatAt[1]]) : handW(a, 1);
    for (let i = 0; i < 7; i++) { const ang = (i / 7) * TAU + 0.3, d = 20 + EASE.o(k / 0.7) * 60, r = 9 * (1 - k / 0.7); if (r < 1) continue; g.save(); g.translate(c[0] - (a.cam || 0) + Math.cos(ang) * d, c[1] - 30 + Math.sin(ang) * d); g.rotate(k * 6 + i); cel(g, (q) => star(q, 0, 0, r, -Math.PI / 2, 0.45), i % 2 ? C.mustard : C.cream, null, 2.2); g.restore(); }
  }

  // ===== SCENE 04 — 家族の楽しい一日 (31 - 40.6): a day at the park, in three short pieces ===========================
  // 04a: the boy runs ahead with his balloon, his parents laughing behind him
  {
    const kid = actor('kid', { name: 'kid', z: 3 }), dad = actor('dad', { name: 'dad', z: 1 }), mom = actor('mom', { name: 'mom', z: 2 });
    const man = actor('man', { name: 'man', z: -2, gy: GROUND - 30, k: 0.7, def: { face: -1, hTurn: 0.4 } }), girl = actor('girl', { name: 'girl', z: -1, gy: GROUND - 28, k: 0.6, def: { face: -1, hTurn: 0.4 } });
    cruise(kid, 30.5, 34.5, 716, 1703, 1); SET(kid, 30.5, { rx: 26, ry: -34, ro: 0.1, swing: 0.6, smile: 1, mOpen: 0.6, hTurn: 0.5, eY: -0.4, bounce: 1.2 });
    M(kid, 32.2, 32.5, { hTurn: -0.4, eX: -1, eY: 0 }, 'io'); M(kid, 32.9, 33.2, { hTurn: 0.5, eX: 0.4, eY: -0.5 }, 'io');   // a look back: are they coming?
    cruise(dad, 30.5, 34.5, 347, 1333, 0.3); cruise(mom, 30.5, 34.5, 479, 1451, 0.3);
    mom.holds.push({ side: 0, w: 'holdL', partner: 'dad', pside: 1 }); dad.holds.push({ side: 1, w: 'holdR', partner: 'mom', pside: 0 });
    SET(mom, 30.5, { holdL: 1, hTurn: -0.55, eX: -0.8, smile: 1 }); SET(dad, 30.5, { holdR: 1, hTurn: 0.6, eX: 0.6, smile: 1 });
    M(dad, 31.3, 31.6, { laugh: 0.8 }, 'io'); M(dad, 32.6, 32.9, { laugh: 0.2 }, 'io');
    M(mom, 31.5, 31.8, { laugh: 0.9 }, 'io'); M(mom, 32.4, 32.8, { laugh: 0, hTurn: 0.5, eX: 0.6, eY: -0.3 }, 'io');
    cruise(man, 30.5, 34.5, 1260, 780); cruise(girl, 30.5, 34.5, 1200, 720);
    man.holds.push({ side: 1, w: 'holdR', partner: 'girl', pside: 0 }); girl.holds.push({ side: 0, w: 'holdL', partner: 'man', pside: 1 });
    SET(man, 30.5, { holdR: 1, smile: 0.9 }); SET(girl, 30.5, { holdL: 1, bounce: 1.4, smile: 1, eY: -0.5 });
    const balloons = [{ col: [C.red, C.redSh], r: () => 27, len: 58, hold: [[0, 'kid', 1]] }];
    shot({ id: 'S04a', t0: 30.75, t1: 34.15, actors: [man, girl, dad, mom, kid], balloons, cam: (t) => 800 + 220 * (t - 31), zoom: () => 1.1, zy: 620 });
  }
  // 04b: the clown juggles for the crowd
  {
    const X = 1400;
    const cl = actor('clown', { name: 'clown', z: 2, k: 0.8, def: { x: X + 110, face: 1, hTurn: 0, smile: 1, mOpen: 0.35 } });
    const kid = actor('kid', { name: 'kid', z: 4, def: { x: X - 215, face: 1, hTurn: 0.55, eY: -0.5, smile: 1, mOpen: 0.6 } });
    const mom = actor('mom', { name: 'mom', z: 3, def: { x: X - 330, face: 1, hTurn: 0.5, eY: -0.4, smile: 1 } });
    const lady = actor('lady', { name: 'lady', z: 0, gy: GROUND - 34, k: 0.7, def: { x: X - 90, face: 1, hTurn: 0.45, eY: -0.6, smile: 1 } });
    const boy = actor('boy2', { name: 'boy', z: 1, gy: GROUND - 30, k: 0.6, def: { x: X + 330, face: -1, hTurn: 0.4, eY: -0.7, smile: 1, mOpen: 0.5 } });
    ONES.push([33.9, 36.7]);
    // juggling: a three-ball cascade, the hands scoop under each catch (keyed in the post hook from the ball times)
    const TAU_J = 0.3, J0 = 33.6, J1 = 36.15;
    const handPath = (side, t) => {
      // phase of this hand in its own throw cycle (2 throws per cycle of 2*TAU_J)
      const f = (t - J0) / TAU_J, ph = side > 0 ? frac(f / 2) : frac((f - 1) / 2);
      // 0..0.75 empty: inner -> out and up to the catch; 0.75..1 holding: scoop down and in to the throw
      const inner = [side * 16, -132], outer = [side * 62, -128];
      if (ph < 0.75) { const u = ph / 0.75; return [lerp(inner[0], outer[0], EASE.io(u)), lerp(inner[1], outer[1], u) - Math.sin(Math.PI * u) * 12]; }
      const u = (ph - 0.75) / 0.25; return [lerp(outer[0], inner[0], EASE.io(u)), lerp(outer[1], inner[1], u) + Math.sin(Math.PI * u) * 18];
    };
    cl.hooks.post = (K, P, t) => {
      const w = P.jug; if (w < 0.01) return;
      const L = handPath(-1, t), R = handPath(1, t);
      K.handL = [lerp(K.handL[0], L[0], w), lerp(K.handL[1], L[1], w)]; K.handR = [lerp(K.handR[0], R[0], w), lerp(K.handR[1], R[1], w)];
      P.lo = lerp(P.lo, 0.35, w); P.ro = lerp(P.ro, 0.35, w); P.lb = lerp(P.lb, -1, w); P.rb = lerp(P.rb, 1, w);
    };
    cl.hooks.over = (g, act) => {
      const t = act.t, w = act.P.jug; if (w < 0.5) return;
      for (let j = 0; j < 3; j++) {
        // ball j is thrown at (j + 3m) * TAU_J from the hand (j + 3m) % 2 (0 = left), caught 2.5 TAU_J later by the other hand
        const f = (t - J0) / TAU_J; let n = j + 3 * Math.floor((f - j) / 3); if (n > f) n -= 3;
        const k = (f - n) / 2.5, from = n % 2 === 0 ? 1 : -1;
        let x, y;
        if (n < 0) { const hp = handPath(j % 2 === 0 ? 1 : -1, t); x = hp[0]; y = hp[1] - 12; }
        else if (k <= 1) { const a = handPath(from, J0 + n * TAU_J), b = [-from * 62, -128]; x = lerp(a[0], b[0], k); y = lerp(a[1], b[1], k) - Math.sin(Math.PI * k) * 270; }
        else { const hp = handPath(-from, t); x = hp[0]; y = hp[1] - 12; }
        const col = [[C.mustard, C.mustardSh], [C.tealLt, '#79a898'], [C.white, '#d8cfb8']][j];
        cel(g, (q) => circle(q, x, y, 16), col[0], col[1], 3.2, 4);
        g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); circle(g, x - 5, y - 6, 3.6); g.fill();
      }
    };
    SET(cl, 33.6, { jug: 1, eY: -0.85, hTilt: -0.05 });
    // his knees keep time; his eyes follow the balls
    for (let t = 33.6; t < 36.1; t += 0.6) { M(cl, t, t + 0.3, { crouch: 0.12, eX: 0.25 }, 'io'); M(cl, t + 0.3, t + 0.6, { crouch: 0, eX: -0.25 }, 'io'); }
    M(cl, 36.1, 36.24, { jug: 0, rx: 98, ry: -90, lx: -98, ly: -90, ro: 1, lo: 1, rb: 0.5, lb: 0.5, eY: 0, eX: 0, smile: 1, mOpen: 0.8, lid: 0, crouch: 0.1 }, 'ob');
    M(cl, 36.3, 36.55, { lean: 0.25, hNod: 10, crouch: 0.2 }, 'io');
    // the crowd: each claps at his own speed; the boy bounces on his toes
    SET(mom, 33.6, { clap: 1 }); mom.clapHz = 3.8; SET(lady, 33.6, { clap: 1 }); lady.clapHz = 3.1;
    SET(boy, 33.6, { clap: 1 }); boy.clapHz = 5.4;
    SET(kid, 33.6, { rx: 24, ry: -28, ro: 0.1, lx: -10, ly: 30, lo: 0.8 });
    hop(kid, [34.3, 34.56, X - 215, X - 215, 30], [34.8, 35.06, X - 215, X - 215, 34], [35.3, 35.56, X - 215, X - 215, 28], [35.8, 36.06, X - 215, X - 215, 32]);
    M(kid, 36.1, 36.35, { laugh: 0.8 }, 'io'); M(mom, 36.15, 36.4, { laugh: 0.5 }, 'io');
    hop(boy, [35.1, 35.36, X + 330, X + 330, 26]);
    const balloons = [{ col: [C.red, C.redSh], r: () => 27, len: 58, hold: [[0, 'kid', 1]] }];
    shot({ id: 'S04b', t0: 33.85, t1: 36.75, actors: [lady, boy, cl, mom, kid], balloons, cam: () => X, zoom: () => 1.12, zy: 600 });
  }
  // 04c: "大切な人と、忘れられない思い出を。" — up on father's shoulders, and a stroll together
  {
    const dad = actor('dad', { name: 'dad', z: 1, def: { x: 790, hTurn: 0.5 } }), kid = actor('kid', { name: 'kid', z: 2, def: { x: 890, face: -1, hTurn: 0.5, eY: -0.4 } }), mom = actor('mom', { name: 'mom', z: 0, def: { x: 660, hTurn: 0.4 } });
    kid.ride = { on: 'dad', dx: -24, arc: 80, raise: 28 };
    SET(dad, 36.3, { noHat: 1 }); SET(kid, 36.3, { wearHat: 1 }); kid.legsOver = 'dad';
    A_zf(kid, (P) => (P.ride > 0.55 ? 0.5 : 2));
    ONES.push([36.8, 37.6]);
    // he bends, takes the boy under the arms ...
    M(dad, 36.6, 36.92, { crouch: 0.46, lean: 0.4, hNod: 6, armsFront: 1, smile: 1, mOpen: 0.3, eX: 0.6, eY: 0.5 }, 'io3');
    M(dad, 36.6, 36.92, { grab: 1 }, 'io');
    dad.holds.push({ side: 0, w: 'grab', to: (B) => B.kid && B.kid.toWorld(B.kid.K.sp(0.75)) }, { side: 1, w: 'grab', to: (B) => B.kid && B.kid.toWorld(B.kid.K.sp(0.6)) });
    M(kid, 36.7, 36.95, { crouch: 0.3, lx: -30, ly: -30, rx: 26, ry: -40, ro: 0.1, mOpen: 0.7, smile: 1, eSc: 1.2 }, 'o');
    // ... and up he goes, round onto the shoulders
    M(kid, 36.95, 37.5, { ride: 1, crouch: 0.85, flx: 30, frx: 40, fll: -50, frl: -54, face: 1, lean: 0.12 }, 'io');
    M(kid, 37.2, 37.5, { hTurn: 0.4, laugh: 0.8 }, 'io');
    M(dad, 36.98, 37.45, { crouch: 0, lean: -0.02, hNod: 0 }, 'o');
    M(dad, 37.42, 37.62, { grab: 0, armsFront: 0 }, 'io');
    dad.holds.push({ side: 1, w: 'hk', partner: 'kid', pside: 0, share: 0.6 }); kid.holds.push({ side: 0, w: 'hk', partner: 'dad', pside: 1, share: 0.4 });
    M(dad, 37.45, 37.7, { hk: 1, rx: 20, ry: -60, eY: -0.8, hTilt: -0.12, hTurn: 0.4 }, 'io'); M(kid, 37.45, 37.7, { hk: 1, lx: -10, ly: -20, rx: 20, ry: -36, laugh: 0.3 }, 'io');
    M(dad, 37.45, 37.6, { crouch: 0.12, stretch: 0.95 }, 'o'); M(dad, 37.6, 37.85, { crouch: 0, stretch: 1 }, 'oe');      // the weight settles
    // a stroll together; mother takes his other hand
    walk(dad, 37.8, 40.8, 1090, { keep: true, ease: 'io' });
    walk(mom, 36.8, 37.6, 700);
    walk(mom, 37.85, 40.8, 970, { keep: true, ease: 'io' });
    mom.holds.push({ side: 1, w: 'hm', partner: 'dad', pside: 0 }); dad.holds.push({ side: 0, w: 'hm', partner: 'mom', pside: 1 });
    M(mom, 37.6, 37.9, { hm: 1, hTurn: 0.5, eY: -0.7, hTilt: -0.1, smile: 1 }, 'io'); M(dad, 37.6, 37.9, { hm: 1 }, 'io');
    // they look at each other and laugh; the boy waves to us
    M(mom, 38.25, 38.6, { laugh: 0.9, hTilt: 0.12 }, 'io'); M(dad, 38.4, 38.75, { laugh: 0.8, hTurn: -0.2, eX: -0.8, eY: 0 }, 'io');
    M(mom, 39.2, 39.5, { laugh: 0, hTurn: 0.45, eX: 0.6, eY: -0.6 }, 'io'); M(dad, 39.35, 39.7, { laugh: 0, hTurn: 0.4, eX: 0.2, eY: -0.6 }, 'io');
    M(kid, 38.8, 39.1, { laugh: 0, hTurn: 0, eX: 0, eY: 0, waveR: 1, rx: 24, ry: -46, ro: 0.1, smile: 1, mOpen: 0.7, sparkle: 0.8 }, 'io');
    const balloons = [{ col: [C.red, C.redSh], r: () => 27, len: 58, hold: [[0, 'kid', 1]] }];
    shot({ id: 'S04c', t0: 36.45, t1: 40.6, actors: [dad, kid, mom], balloons, cam: (t) => lerp(830, 1000, EASE.io(clamp((t - 36.45) / 4.2))), zoom: () => 1.16, zy: 600 });
  }
  function A_zf(A, f) { A.zf = f; }

  // ===== SCENE 05 — 幸せな記念写真 (40.6 - 48.4): everybody in, say cheese ... flash! ================================
  {
    const X = 1000;
    const cl = actor('clown', { name: 'clown', z: 2, k: 0.8, def: { x: X + 190, face: -1, hTurn: 0.4 } });
    const kid = actor('kid', { name: 'kid', z: 4, def: { x: X - 500 } }), dad = actor('dad', { name: 'dad', z: 1, def: { x: X - 610 } }), mom = actor('mom', { name: 'mom', z: 0, def: { x: X - 660 } });
    ONES.push([41.2, 41.6]);
    // he waves them over
    SET(cl, 40.5, { rx: 54, ry: -30, ro: 1, waveR: 1, eX: 0.6, smile: 1, mOpen: 0.4 });
    walk(kid, 40.45, 41.35, X + 60, { run: 1, ease: 'o' });
    M(kid, 41.3, 41.5, { lean: -0.24, stretch: 0.9 }, 'o'); M(kid, 41.5, 41.75, { lean: 0, stretch: 1 }, 'oe');
    walk(dad, 40.5, 42.0, X - 90); walk(mom, 40.65, 42.1, X - 200);
    M(cl, 41.2, 41.5, { waveR: 0, rx: 40, ry: 88, ro: 0.6, hTurn: 0, eX: 0 }, 'io');
    // turn to the camera, each in his own time
    M(kid, 41.6, 41.9, { hTurn: 0, eX: 0, eY: 0, smile: 1, mOpen: 0.5 }, 'io'); SET(kid, 41.75, { feetOut: 1 });
    M(dad, 42.05, 42.4, { hTurn: 0, eX: 0, eY: 0, smile: 1 }, 'io'); SET(dad, 42.2, { feetOut: 1 });
    M(mom, 42.15, 42.5, { hTurn: 0.1, eX: 0, eY: 0, smile: 1 }, 'io'); SET(mom, 42.3, { feetOut: 1 });
    // squeeze in: an arm round the boy, a hand on his shoulder, a head on a shoulder
    cl.holds.push({ side: 1, w: 'hug', to: (B) => B.kid && B.kid.toWorld([B.kid.K.shR[0] + 4, B.kid.K.shR[1] - 2]) });
    M(cl, 42.2, 42.6, { hug: 1, lean: 0.12, crouch: 0.12, hTilt: 0.08, smile: 1, mOpen: 0.5 }, 'io');
    dad.holds.push({ side: 1, w: 'pat', to: (B) => B.kid && B.kid.toWorld([B.kid.K.shL[0] - 2, B.kid.K.shL[1] - 4]) });
    M(dad, 42.3, 42.65, { pat: 1, lean: 0.06, hTilt: 0.05 }, 'io');
    mom.holds.push({ side: 1, w: 'rest', to: (B) => B.dad && B.dad.toWorld([B.dad.K.shL[0] + 6, B.dad.K.shL[1] + 6]) });
    M(mom, 42.4, 42.8, { rest: 1, lean: 0.12, hTilt: 0.16, hX: 6 }, 'io');
    M(kid, 42.4, 42.7, { rx: 22, ry: -26, ro: 0.1, lx: -6, ly: 40, lo: 0.9, sparkle: 1, eSc: 1.15, mOpen: 0.75 }, 'ob');
    // "cheese!"
    M(cl, 42.9, 43.2, { mOpen: 0.7, smile: 1, brow: 0.5 }, 'io'); M(dad, 43.0, 43.3, { mOpen: 0.55, smile: 1, brow: 0.4 }, 'io'); M(mom, 43.05, 43.35, { mOpen: 0.4, smile: 1 }, 'io'); M(kid, 43.1, 43.3, { mOpen: 0.85, smile: 1 }, 'io');
    const balloons = [{ col: [C.red, C.redSh], r: () => 27, len: 52, hold: [[0, 'kid', 1]] }];
    const S5 = shot({ id: 'S05', t0: 40.6, t1: 44.15, actors: [mom, dad, cl, kid], balloons, cam: (t) => X - 30 + sstep(40.6, 42.6, t) * 20, zoom: (t) => 1.12 + sstep(41.5, 44, t) * 0.12, zy: 600 });
    S5.freeze = 43.92;
    for (const A of S5.actors) A.blinks = A.blinks.filter((b) => b < 43.4 || b > 44.3);
  }

  // ===== SCENE 06 — エンディング (48.4 - 56): the end card; the clown waves goodbye from the side ====================
  {
    const cl = actor('clown', { name: 'clown', z: 1, k: 0.86, gy: 772, def: { face: -1, x: 900, hTurn: 0.2, smile: 1, mOpen: 0.4 } });
    hop(cl, [49.7, 50.18, 900, 392, 150]);
    ONES.push([49.5, 50.5], [53.85, 54.3]);
    M(cl, 50.36, 50.62, { rx: 46, ry: -70, rb: 0.5, ro: 1, rr: -0.2, eX: -0.2, hTurn: 0, smile: 1, mOpen: 0.5 }, 'ob');
    M(cl, 50.5, 50.7, { waveR: 1 }, 'io');
    M(cl, 52.9, 53.1, { waveR: 0 }, 'io');
    M(cl, 53.1, 53.32, { rx: -14, ry: -112, rb: -0.7, ro: 0.2 }, 'io3'); M(cl, 53.32, 53.44, { hatFly: 14, lid: 0 }, 'o'); M(cl, 53.44, 53.6, { hatFly: 0 }, 'i');
    M(cl, 53.62, 53.9, { crouch: 0.4, stretch: 0.82, lx: -14, ly: 40, lb: -1, rx: 14, ry: 40, rb: -1, lo: 0, ro: 0, lid: 0.4, mOpen: 0.1 }, 'o');
    M(cl, 53.9, 54.08, { crouch: -0.1, stretch: 1.18, lx: -100, ly: -60, rx: 100, ry: -60, lo: 1, ro: 1, lb: 0.5, rb: 0.5, lid: 1.05, mOpen: 0.9, brow: 0.8, hairUp: 0.4 }, 'ob');
    M(cl, 54.08, 54.4, { crouch: 0, stretch: 1, hairUp: 0 }, 'oe');
    shot({ id: 'S06', t0: 48.4, t1: 56.1, actors: [cl], cam: () => 0, card: true });
  }
  for (const s of SHOTS) for (const A of s.actors) buildGait(A, s.t0 - 0.6, s.t1 + 0.6);
  const SHOT = Object.fromEntries(SHOTS.map((s) => [s.id, s]));
  // wipes between the pieces of the day; dir +1: the new picture comes in from the left
  const WIPES = [{ t0: 30.75, t1: 31.15, from: 'S03', to: 'S04a', dir: 1 }, { t0: 33.85, t1: 34.15, from: 'S04a', to: 'S04b', dir: -1 }, { t0: 36.45, t1: 36.75, from: 'S04b', to: 'S04c', dir: 1 }];
  const T = { flash: 44.0, poster: 44.12, spin: 48.4, spun: 48.85, runout: 54.55, fade: 55.2, end: CONFIG.duration };
  // tracking shots are shot on ones (the camera moves every frame, so must the characters)
  for (const id of ['S02', 'S04a']) SHOT[id].ones = true;

  // one world shot at film time ft
  function renderWorldShot(g, V, S, sh, ft) {
    const pt = sh.ones ? ft : poseTime(ft);
    if (!sh.sim || sh.sim.t > pt + 1e-6) sh.sim = newSim(sh);
    stepSim(sh, sh.sim, pt);
    const { acts, byName } = evalAll(sh, pt, sh.sim);
    const cam = sh.cam(ft), zoom = sh.zoom ? sh.zoom(ft) : 1, zy = sh.zy || 560;
    for (const a of acts) a.A.cam = cam;
    const bg = { cam, zoom, zx: 0, zy, t: ft, mq: sh.mq ? sh.mq(ft) : null };
    drawWorld(g, V, S, bg, (view) => {
      view();
      for (const a of acts) drawShadow(g, a, cam);
      const order = acts.slice().sort((p, q) => (p.A.zf ? p.A.zf(p.P) : p.A.z) - (q.A.zf ? q.A.zf(q.P) : q.A.z));
      for (const a of order) { a.cam = cam; drawActor(g, a, cam); }
      // a rider's legs hang in front of the one carrying him (the rest of him is behind his head)
      for (const a of order) if (a.A.legsOver && a.P.ride > 0.6 && a.A.seatY) { g.save(); g.beginPath(); g.rect(-5000, a.A.seatY, 10000, 4000); g.clip(); drawActor(g, a, cam); g.restore(); }
      boil.base = 77000; drawBalloons(g, sh, sh.sim, pt, byName, cam); boil.base = 0;
      g.save(); g.translate(0, 0); sh.extra?.(g, pt, cam, byName); g.restore();
    });
    if (sh.iris) {
      const faces = {};
      for (const a of acts) { const w = a.toWorld(a.K.headC); faces[a.A.name] = { face: [(w[0] - cam) * zoom, (w[1] - zy) * zoom + zy] }; }
      const ir = sh.iris(ft, faces);
      if (ir) iris(g, V, ir[0], ir[1], Math.hypot(V.half, VH) * 1.05 * Math.max(0, ir[2]));
    }
    return { acts, byName, cam };
  }

  // ---- the snapshot turned into a poster (the happiest frame of the film, printed as an advertisement)
  function drawPoster(g, V, S, ft, amt) {
    const sh = SHOT.S05, t = sh.freeze;
    if (!sh.posterSim || sh.posterSim.t > t + 1e-6) { sh.posterSim = newSim(sh); stepSim(sh, sh.posterSim, t); }
    const { acts, byName } = evalAll(sh, t, sh.posterSim);
    const k = ft - T.poster, z = 1 + EASE.o(clamp(k / 4.2)) * 0.06;
    designSpace(g, V, S.weave[0], S.weave[1], z, 0, 380);
    // backdrop: deep teal with a slow sunburst
    g.fillStyle = C.tealDk; g.fillRect(-V.half - 200, -100, V.half * 2 + 400, VH + 200);
    g.save(); g.translate(0, 360); g.rotate(ft * 0.08);
    for (let i = 0; i < 24; i += 2) { const a0 = (i / 24) * TAU, a1 = ((i + 1) / 24) * TAU; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a0) * 1400, Math.sin(a0) * 1400); g.lineTo(Math.cos(a1) * 1400, Math.sin(a1) * 1400); g.closePath(); g.fillStyle = C.teal; g.fill(); }
    g.restore();
    // the card
    g.save(); g.translate(0, 352); g.rotate(-0.025 + Math.sin(ft * 0.9) * 0.004);
    const W = 330, H = 300;
    g.fillStyle = 'rgba(20,12,8,.35)'; g.fillRect(-W + 12, -H + 16, W * 2, H * 2);
    cel(g, (q) => q.rect(-W, -H, W * 2, H * 2), C.paper, C.creamSh, 4, 0);
    cel(g, (q) => q.rect(-W + 16, -H + 16, W * 2 - 32, H * 2 - 32), C.mustard, null, 3);
    g.save(); g.beginPath(); g.rect(-W + 22, -H + 22, W * 2 - 44, H * 2 - 44); g.clip();
    g.fillStyle = '#f2c95a'; g.fillRect(-W, -H, W * 2, H * 2);
    for (let i = 0; i < 32; i += 2) { const a0 = (i / 32) * TAU - 0.05, a1 = ((i + 1) / 32) * TAU - 0.05; g.beginPath(); g.moveTo(0, 30); g.lineTo(Math.cos(a0) * 900, 30 + Math.sin(a0) * 900); g.lineTo(Math.cos(a1) * 900, 30 + Math.sin(a1) * 900); g.closePath(); g.fillStyle = '#f7dc8a'; g.fill(); }
    // a strip of lawn and the bunting of the park
    g.fillStyle = '#93b06a'; g.fillRect(-W, 196, W * 2, H); g.fillStyle = '#a9c47c'; g.fillRect(-W, 196, W * 2, 8);
    for (let i = 0; i < 11; i++) { const x = -W + 30 + i * 62, y = -H + 70 + Math.sin(i * 0.6) * 4; g.beginPath(); g.moveTo(x - 16, y); g.lineTo(x + 16, y); g.lineTo(x, y + 26); g.closePath(); g.fillStyle = [C.red, C.cream, C.teal][i % 3]; g.fill(); }
    g.beginPath(); g.moveTo(-W, -H + 70); g.lineTo(W, -H + 70); g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
    // the group, as they stood for the picture (no boil: a print does not move)
    const sv = boil.amp; boil.amp = 0; boil.seed = 9;
    const cx = SHOT.S05.cam(t), gs = 1.04;
    g.save(); g.translate(0, 226); g.scale(gs, gs); g.translate(-20, -GROUND);
    for (const a of acts) drawShadow(g, a, cx);
    for (const a of acts.slice().sort((p, q) => p.A.z - q.A.z)) drawActor(g, a, cx);
    boil.base = 77000; drawBalloons(g, sh, sh.posterSim, t, byName, cx); boil.base = 0;
    g.restore();
    boil.amp = sv;
    // halftone dots: it is a print
    g.globalAlpha = 0.07; g.fillStyle = '#5a3a1a'; for (let y = -H; y < H; y += 9) for (let x = -W + ((y / 9) % 2) * 4.5; x < W; x += 9) { g.beginPath(); g.arc(x, y, 1.6, 0, TAU); g.fill(); } g.globalAlpha = 1;
    g.restore(); g.restore();
    // lettering: the copy of the old commercial
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const pop = EASE.ob(clamp((k - 0.3) / 0.45));
    if (pop > 0) {
      g.save(); g.translate(0, 352 - H + 112); g.scale(pop, pop); g.rotate(-0.03);
      g.font = 'italic 900 40px Georgia, "Times New Roman", serif'; g.lineJoin = 'round';
      const txt = CONFIG.posterCopy, wv = (i) => Math.sin(ft * 5 + i * 0.5) * 2;
      g.lineWidth = 11; g.strokeStyle = C.ink; g.strokeText(txt, 3, 4 + wv(0)); g.fillStyle = C.redDk; g.fillText(txt, 3, 5);
      g.strokeText(txt, 0, wv(0)); g.fillStyle = C.red; g.fillText(txt, 0, wv(0)); g.fillStyle = 'rgba(255,240,210,.35)'; g.fillText(txt, -1, wv(0) - 2);
      g.restore();
    }
    const pop2 = EASE.ob(clamp((k - 0.8) / 0.45));
    if (pop2 > 0) {
      g.save(); g.translate(0, 352 + H - 16); g.scale(pop2, pop2);
      cel(g, (q) => { q.moveTo(-250, -24); q.quadraticCurveTo(0, -36, 250, -24); q.lineTo(262, 24); q.quadraticCurveTo(0, 12, -262, 24); q.closePath(); }, C.red, C.redSh, 3.4, 5);
      g.font = '700 25px Georgia, "Times New Roman", serif'; g.fillStyle = C.cream; g.fillText(CONFIG.park.join(' '), 0, -2);
      g.font = 'italic 700 15px Georgia, "Times New Roman", serif'; g.fillStyle = C.cream; g.fillText('— ' + CONFIG.posterFoot + ' —', 0, -40);
      g.restore();
    }
    // stars pop on the beat round the card
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU + 0.2, x = Math.cos(a) * 420, y = 352 + Math.sin(a) * 330, h = beatHop(ft, (i % 4) * 0.125), born = sstep(0.4 + i * 0.08, 0.7 + i * 0.08, k);
      if (Math.abs(x) > V.half - 10 || born <= 0) continue;
      g.save(); g.translate(x, y - h * 8); g.rotate(Math.sin(ft * 2 + i) * 0.2); g.scale(EASE.ob(born) * (1 + h * 0.2), EASE.ob(born) * (1 + h * 0.2));
      cel(g, (q) => star(q, 0, 0, i % 2 ? 20 : 28, -Math.PI / 2, 0.5), i % 2 ? C.cream : C.mustard, i % 2 ? C.creamSh : C.mustardSh, 3, 4); g.restore();
    }
    if (amt < 1) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1 - amt; g.fillStyle = '#fffaf0'; g.fillRect(0, 0, V.W, V.H); g.globalAlpha = 1; }
  }

  // ---- the end card: a painted sunburst and medallion (once), lettering and ribbon on top (every frame)
  function makeEndCard(V) {
    const W = V.half * 2, cv = mkCanvas(W * V.s, VH * V.s), g = cv.getContext('2d');
    g.scale(V.s, V.s); g.translate(V.half, 0);
    g.fillStyle = C.teal; g.fillRect(-V.half, 0, W, VH);
    const cx = 0, cy = 330, rays = 28;
    for (let k = 0; k < rays; k += 2) {
      const a0 = (k / rays) * TAU + 0.05, a1 = ((k + 1) / rays) * TAU + 0.05 + (hash(k) - 0.5) * 0.03;
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a0) * 1400, cy + Math.sin(a0) * 1400); g.lineTo(cx + Math.cos(a1) * 1400, cy + Math.sin(a1) * 1400); g.closePath(); g.fillStyle = '#5f9f93'; g.fill();
    }
    const vg = g.createRadialGradient(cx, cy, 120, cx, cy, 900); vg.addColorStop(0, 'rgba(255,240,200,.28)'); vg.addColorStop(1, 'rgba(20,50,50,.34)');
    g.fillStyle = vg; g.fillRect(-V.half, 0, W, VH);
    g.beginPath(); for (let k = 0; k < 26; k++) { const a = (k / 26) * TAU; circle(g, cx + Math.cos(a) * 250, cy + Math.sin(a) * 250, 36); } g.fillStyle = C.ink; g.fill();
    g.beginPath(); for (let k = 0; k < 26; k++) { const a = (k / 26) * TAU; circle(g, cx + Math.cos(a) * 250, cy + Math.sin(a) * 250, 31.5); } circle(g, cx, cy, 258); g.fillStyle = C.mustard; g.fill();
    g.beginPath(); circle(g, cx, cy, 242); g.fillStyle = C.ink; g.fill();
    g.beginPath(); circle(g, cx, cy, 237); g.fillStyle = C.paper; g.fill();
    g.beginPath(); circle(g, cx, cy, 222); g.strokeStyle = C.red; g.lineWidth = 3; g.setLineDash([2, 9]); g.lineCap = 'round'; g.stroke(); g.setLineDash([]);
    paintTexture(g, W, VH, 11, 1.2);
    return cv;
  }
  function drawEndCard(g, V, S, ft, spin) {
    if (!S.endCard) S.endCard = makeEndCard(V);
    const u = EASE.o3(spin), t = ft - T.spun;
    designSpace(g, V, S.weave[0], S.weave[1]);
    g.save(); g.translate(0, 360); g.rotate((1 - u) * Math.PI * 3); g.scale(Math.max(0.01, u), Math.max(0.01, u)); g.translate(0, -360);
    g.drawImage(S.endCard, -V.half, 0, V.half * 2, VH);
    const cy = 330;
    // the bunting swags and balloons of the title card (they keep time with the band)
    for (const side of [-1, 1]) {
      const x0 = side * (V.half + 20), y0 = 22, x1 = 0, y1 = 54, sag = 70 + Math.sin(ft * 1.3 + side) * 5;
      const P = (q) => [lerp(x0, x1, q), lerp(y0, y1, q) + Math.sin(q * Math.PI) * sag];
      g.beginPath(); for (let q = 0; q <= 1.001; q += 0.05) { const p = P(q); q ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke();
      const n = Math.max(6, Math.round(V.half / 62));
      for (let k = 0; k < n; k++) {
        const q = (k + 0.5) / n, a = P(q - 0.035), b = P(q + 0.035), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, sw = Math.sin(ft * 5.2 + k * 1.3 + side) * 7 + beatHop(ft, k * 0.03) * -6 * side;
        const tip = jit(mx + sw, 900 + k + side * 40), tipY = jit(my + 44 + beatSquash(ft, k * 0.03) * -5, 950 + k + side * 40);
        cel(g, (qq) => { qq.moveTo(a[0], a[1]); qq.lineTo(b[0], b[1]); qq.quadraticCurveTo((b[0] + tip) / 2 + sw * 0.4, (b[1] + tipY) / 2, tip, tipY); qq.quadraticCurveTo((a[0] + tip) / 2 + sw * 0.4, (a[1] + tipY) / 2, a[0], a[1]); qq.closePath(); }, [C.red, C.cream, C.mustard][k % 3], [C.redSh, C.creamSh, C.mustardSh][k % 3], 3, 4);
      }
    }
    for (let k = 0; k < 3; k++) {
      const side = -1, bx = side * (Math.min(V.half - 70, 400) + k * 34 - 20) + Math.sin(ft * 1.1 + k * 2) * 7, by = 300 + k * 52 - (k === 1 ? 70 : 0) + Math.sin(ft * 1.7 + k * 1.9) * 9 - beatHop(ft, 0.06 + k * 0.05) * 8;
      const sq = 1 + beatSquash(ft, 0.06 + k * 0.05) * 0.07, lagX = Math.sin(ft * 1.1 + k * 2 - 0.9) * 10;
      g.beginPath(); g.moveTo(bx, by + 44); g.bezierCurveTo(bx - lagX, by + 110, bx + lagX * 1.4, by + 190, side * (V.half - 30) * 0.9, VH + 20); g.strokeStyle = C.ink; g.lineWidth = 2.2; g.stroke();
      const col = [[C.red, C.redSh], [C.mustard, C.mustardSh], [C.cream, C.creamSh]][k % 3];
      cel(g, (q) => { ell(q, bx, by, 34 * sq, 42 / sq); }, col[0], col[1], 3.2, 7);
      g.beginPath(); g.ellipse(bx - 12, by - 16, 6, 11, -0.5, 0, TAU); g.fillStyle = 'rgba(255,255,255,.6)'; g.fill();
    }
    // the star on top and the park's name, letter by letter (on the narrator's "スターライト・ワンダーパーク")
    { const h = beatHop(ft, 0), sc = EASE.ob(clamp((t - 0.05) / 0.35)); if (sc > 0) { g.save(); g.translate(0, cy - 150 - h * 6); g.rotate(Math.sin(ft * 2) * 0.08); g.scale(sc, sc); cel(g, (q) => star(q, 0, 0, 40, -Math.PI / 2, 0.48), C.mustard, C.mustardSh, 3.6, 5); g.restore(); } }
    bounceWord(g, CONFIG.park[0], 0, cy - 86, 54, 15, C.red, C.redDk, ft, T.spun + 0.15, 0.075, 0, 420);
    bounceWord(g, CONFIG.park[1], 0, cy + 6, 38, 12, C.tealDk, null, ft, T.spun + 0.75, 0.06, 9, 420);
    // the ribbon with the slogan unrolls (on "あなたの笑顔を、いつまでも。")
    const rb = clamp((ft - 50.3) / 0.55);
    if (rb > 0) {
      const w = 290 * EASE.ob(rb), y = cy + 238 + Math.sin(ft * 2.1) * 3 - beatHop(ft, 0.1) * 5, sag = 10 + Math.sin(ft * 1.4) * 3;
      for (const side of [-1, 1]) cel(g, (q) => { const x = side * w; q.moveTo(x - side * 30, y - 20); q.lineTo(x + side * 58, y - 8 + sag); q.lineTo(x + side * 34, y + 14 + sag); q.lineTo(x + side * 58, y + 38 + sag); q.lineTo(x - side * 30, y + 34); q.closePath(); }, C.redSh, C.redDk, 3.2, 4);
      cel(g, (q) => { q.moveTo(-w, y - 30); q.quadraticCurveTo(0, y - 30 + sag, w, y - 30); q.lineTo(w, y + 26); q.quadraticCurveTo(0, y + 26 + sag, -w, y + 26); q.closePath(); }, C.red, C.redSh, 3.4, 5);
      if (rb > 0.6) { g.globalAlpha = sstep(0.6, 1, rb); g.font = '700 28px "Hiragino Maru Gothic ProN","Hiragino Sans","Yu Gothic","Meiryo",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = C.ink; g.fillText(CONFIG.endCopy, 2, y + 2 + sag * 0.5); g.fillStyle = C.cream; g.fillText(CONFIG.endCopy, 0, y - 1 + sag * 0.5); g.globalAlpha = 1; }
    }
    g.restore();
    // the clown, in front of the card
    if (spin >= 1) {
      const sh = SHOT.S06, pt = poseTime(ft);
      if (!sh.sim || sh.sim.t > pt + 1e-6) sh.sim = newSim(sh);
      stepSim(sh, sh.sim, pt);
      const { acts } = evalAll(sh, pt, sh.sim);
      designSpace(g, V, S.weave[0], S.weave[1]);
      for (const a of acts) drawActor(g, a, 0);
    }
  }

  // ------------------------------------------------------------------ the film
  function createFilm(canvas) {
    let V = null, S = null, film = null, buf = null;
    const g = canvas.getContext('2d');
    function ensure() {
      const v = fitView(canvas);
      if (V && v.key === V.key) return;
      S && S.release(); V = v; S = makeWorld(V);
      for (let n = 0; n < 2 && !painted(S); n++) { S.release(); filmScale *= 0.6; V = fitView(canvas); S = makeWorld(V); console.warn('[opening] scenery repainted at', V.key); }
      S.weave = [0, 0]; film = makeFilm(V);
      buf = mkCanvas(V.W, V.H);
      for (const s of SHOTS) { s.sim = null; s.posterSim = null; }
    }
    function blank(c) { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.fillStyle = '#050302'; c.fillRect(0, 0, V.W, V.H); }
    function render(t) {
      ensure();
      const frame = Math.floor(t * FPS + 1e-4), ft = frame / FPS;
      boil.seed = Math.floor(frame / 2);
      S.weave = [noise1(frame * 0.9) * 0.8, noise1(frame * 1.3 + 7) * 0.6];
      blank(g);
      let age = 0.12;
      const wipe = WIPES.find((w) => ft >= w.t0 && ft < w.t1);
      if (ft < T.flash) {
        if (wipe) {
          // the incoming shot on the screen, the outgoing one from the buffer behind a travelling edge
          renderWorldShot(g, V, S, SHOT[wipe.to], ft);
          const bg = buf.getContext('2d'); blank(bg); const keep = boil.seed; renderWorldShot(bg, V, S, SHOT[wipe.from], ft); boil.seed = keep;
          const u = EASE.io((ft - wipe.t0) / (wipe.t1 - wipe.t0)), ex = V.ox + (wipe.dir > 0 ? lerp(-V.half, V.half, u) : lerp(V.half, -V.half, u)) * V.s;
          g.setTransform(1, 0, 0, 1, 0, 0); g.save(); g.beginPath(); wipe.dir > 0 ? g.rect(ex, 0, V.W - ex, V.H) : g.rect(0, 0, ex, V.H); g.clip(); g.drawImage(buf, 0, 0); g.restore();
          g.fillStyle = C.ink; g.fillRect(ex - 5 * V.s, 0, 10 * V.s, V.H); g.fillStyle = C.mustard; g.fillRect(ex - 2.5 * V.s, 0, 5 * V.s, V.H);
        } else {
          const sh = SHOTS.find((s) => !s.card && ft >= s.t0 && ft < s.t1 && !WIPES.some((w) => w.from === s.id && ft >= w.t1)) || SHOTS[0];
          renderWorldShot(g, V, S, sh, ft);
        }
      } else if (ft < T.spin) {
        const amt = sstep(T.poster, T.poster + 0.5, ft);
        if (ft < T.poster) { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#fffaf0'; g.fillRect(0, 0, V.W, V.H); }
        else drawPoster(g, V, S, ft, amt);
      } else {
        const spin = clamp((ft - T.spin) / (T.spun - T.spin));
        if (spin < 1) { drawPoster(g, V, S, ft, 1); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = `rgba(10,20,20,${spin * 0.7})`; g.fillRect(0, 0, V.W, V.H); }
        drawEndCard(g, V, S, ft, spin);
        age = 0.12 + sstep(T.runout, T.fade + 0.4, ft) * 0.7;
      }
      // the shutter: one white frame and a soft fall-off
      if (ft >= T.flash && ft < T.flash + 0.1) { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#fffdf6'; g.fillRect(0, 0, V.W, V.H); }
      filmPost(g, V, film, frame, age);
      // the end of the reel: a few frames of leader flash past, then black
      if (ft >= T.runout && ft < T.fade + 0.2) { const k = frame % 3; if (hash(frame * 1.31) < 0.35) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 0.18 + k * 0.08; g.fillStyle = k ? '#fff4d6' : '#120a06'; g.fillRect(0, 0, V.W, V.H); g.globalAlpha = 1; } }
      if (ft >= T.fade) { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#000'; g.globalAlpha = sstep(T.fade, T.end - 0.2, ft); g.fillRect(0, 0, V.W, V.H); g.globalAlpha = 1; }
      return frame;
    }
    return { render, release() { S && S.release(); S = null; V = null; film = null; buf && (buf.width = 0); buf = null; }, get view() { return V; } };
  }

  // ------------------------------------------------------------------ sound: an original tune and effects, all synthesised
  // The score is a list of timed events the game schedules a fraction of a second ahead against the picture clock.
  // Footfalls, claps and juggling catches are read off the animation itself, so they land on the drawing.
  const NOTE = (() => { const n = {}, names = ['C', 'Cs', 'D', 'Ds', 'E', 'F', 'Fs', 'G', 'Gs', 'A', 'As', 'B']; for (let o = 1; o <= 7; o++) names.forEach((k, i) => (n[k + o] = 440 * Math.pow(2, (i - 9 + (o - 4) * 12) / 12))); return n; })();
  const voicedLines = () => CONFIG.narration.lines.filter((l) => l.enabled !== false && l.status === 'recorded' && l.to > l.from);

  // the animation's own beats: [time, kind, actor style]
  function animationCues() {
    const out = [];
    for (const s of SHOTS) {
      const t0 = Math.max(s.t0, 0), t1 = s.t1;
      for (const A of s.actors) {
        if (A.gaitT) {
          let last = null;
          for (let t = t0; t < t1; t += 1 / 120) {
            const w = chan(A, 'gait', t), q = Math.floor(gaitPhase(A, t) * 2 + 0.02);
            if (last !== null && q !== last && w > 0.5) out.push([t, 'step', A.st === STY.clown ? 'clown' : A.name, chan(A, 'run', t)]);
            last = q;
          }
        }
        for (const h of A.hops) if (h[1] > t0 && h[1] < t1) out.push([h[1], 'land', A.name, h[4]]);
        if (A.tr.clap) {
          let last = null;
          for (let t = t0; t < t1; t += 1 / 240) { const c = chan(A, 'clap', t), q = Math.floor(t * (A.clapHz || 4.2) + A.ph / TAU + 0.5); if (last !== null && q !== last && c > 0.6) out.push([t, 'clap', A.name, c]); last = q; }
        }
      }
    }
    // juggling (scene 04b): throws on every beat of the cascade, catches 2.5 beats later
    for (let n = 0; 33.6 + n * 0.3 < 36.15; n++) { const t = 33.6 + n * 0.3; out.push([t, 'throw', 'clown', 0]); if (t + 0.75 < 36.2) out.push([t + 0.75, 'catch', 'clown', 0]); }
    return out;
  }

  function makeScore(c, dest) {
    const out = c.createGain(); out.gain.value = 0.0001;
    const hp = c.createBiquadFilter(), lp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 130; lp.type = 'lowpass'; lp.frequency.value = 4600; lp.Q.value = 0.4;
    const music = c.createGain(), fx = c.createGain(), amb = c.createGain(); music.gain.value = 0.6; fx.gain.value = 0.8; amb.gain.value = 1;
    music.connect(hp); fx.connect(hp); hp.connect(lp); lp.connect(out); amb.connect(out); out.connect(dest);
    const nbuf = c.createBuffer(1, c.sampleRate, c.sampleRate), nd = nbuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const tone = (bus, f, t, d, o = {}) => {
      const osc = c.createOscillator(), g = c.createGain(), a = o.a ?? 0.006, r = o.r ?? 0.07, v = o.g ?? 0.1;
      osc.type = o.type || 'triangle'; osc.frequency.setValueAtTime(f, t);
      if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + d);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a);
      if (o.decay) g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v * o.decay), t + d); else g.gain.setValueAtTime(v, t + Math.max(a, d - r * 0.3));
      g.gain.exponentialRampToValueAtTime(0.0001, t + d + r);
      let last = osc;
      if (o.lp) { const q = c.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = o.lp; q.Q.value = o.q ?? 0.7; last.connect(q); last = q; }
      if (o.bp) { const q = c.createBiquadFilter(); q.type = 'bandpass'; q.frequency.value = o.bp; q.Q.value = o.q ?? 3; last.connect(q); last = q; }
      if (o.vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = o.vibHz || 5.5; lg.gain.value = o.vib; l.connect(lg).connect(osc.detune); l.start(t); l.stop(t + d + r + 0.05); }
      last.connect(g).connect(bus); osc.start(t); osc.stop(t + d + r + 0.05);
      return osc;
    };
    const noise = (bus, t, d, o = {}) => {
      const s = c.createBufferSource(), q = c.createBiquadFilter(), g = c.createGain(), v = o.g ?? 0.1;
      s.buffer = nbuf; s.loop = true; q.type = o.type || 'bandpass'; q.frequency.setValueAtTime(o.f || 2000, t); if (o.to) q.frequency.exponentialRampToValueAtTime(o.to, t + d); q.Q.value = o.q ?? 0.8;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + (o.a ?? 0.003)); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      s.connect(q).connect(g).connect(bus); s.start(t, Math.random() * 0.5); s.stop(t + d + 0.03);
    };
    // ---- instruments
    const I = {
      bass: (t, f, d = 0.26) => { tone(music, f, t, d, { type: 'triangle', g: 0.2, decay: 0.3, r: 0.06 }); tone(music, f * 2, t, d * 0.6, { type: 'square', g: 0.022, lp: 700, decay: 0.2 }); },
      chord: (t, fs, d = 0.1, g = 0.03) => { for (const f of fs) tone(music, f, t, d, { type: 'square', g, lp: 1500, decay: 0.25, r: 0.04 }); },
      lead: (t, f, d, g = 0.085) => tone(music, f, t, d * 0.92, { type: 'square', g, lp: 1900, a: 0.018, r: 0.06, vib: d > 0.3 ? 14 : 0 }),
      xylo: (t, f, g = 0.1, bus = music) => { tone(bus, f, t, 0.16, { type: 'sine', g, a: 0.002, decay: 0.08, r: 0.05 }); tone(bus, f * 3.01, t, 0.05, { type: 'sine', g: g * 0.32, a: 0.001, decay: 0.05, r: 0.02 }); },
      box: (t, f, g = 0.085) => { tone(music, f, t, 0.9, { type: 'sine', g, a: 0.002, decay: 0.03, r: 0.1 }); tone(music, f * 2.76, t, 0.25, { type: 'sine', g: g * 0.22, a: 0.001, decay: 0.03, r: 0.05 }); },
      brass: (t, fs, d = 0.3, g = 0.04) => { for (const f of fs) tone(music, f, t, d, { type: 'sawtooth', g, lp: 1500, a: 0.02, r: 0.09, vib: 8 }); },
      kick: (t, g = 0.3) => tone(fx, 150, t, 0.13, { type: 'sine', to: 46, g, decay: 0.1, r: 0.04 }),
      brush: (t, g = 0.05) => noise(music, t, 0.07, { f: 3200, q: 0.7, g }),
      block: (t, g = 0.12, f = 1150) => { tone(fx, f, t, 0.03, { type: 'sine', g, a: 0.001, decay: 0.1, r: 0.03 }); tone(fx, f * 1.52, t, 0.02, { type: 'sine', g: g * 0.5, a: 0.001, decay: 0.1, r: 0.02 }); },
      crash: (t, d = 1.1, g = 0.09) => noise(fx, t, d, { type: 'highpass', f: 4800, g }),
      whistle: (t, f0, f1, d, g = 0.09) => tone(fx, f0, t, d, { type: 'sine', to: f1, g, a: 0.02, r: 0.05, vib: 26, vibHz: 7 }),
      pizz: (t, f, g = 0.13) => tone(fx, f, t, 0.1, { type: 'triangle', g, a: 0.002, decay: 0.08, r: 0.05, lp: 2600 }),
      ting: (t, f = 2637, g = 0.06) => { tone(fx, f, t, 0.7, { type: 'sine', g, a: 0.002, decay: 0.04, r: 0.1 }); tone(fx, f * 2.4, t, 0.3, { type: 'sine', g: g * 0.3, a: 0.001, decay: 0.05, r: 0.05 }); },
      boing: (t, g = 0.16, d = 0.9) => { const o = tone(fx, 170, t, d, { type: 'sine', g, a: 0.004, decay: 0.03, r: 0.1 }); const l = c.createOscillator(), lg = c.createGain(); l.frequency.setValueAtTime(30, t); l.frequency.exponentialRampToValueAtTime(11, t + d); lg.gain.setValueAtTime(120, t); lg.gain.exponentialRampToValueAtTime(4, t + d); l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + d + 0.2); o.frequency.exponentialRampToValueAtTime(110, t + d); },
      thud: (t, g = 0.4) => { tone(fx, 78, t, 0.2, { type: 'sine', to: 38, g, decay: 0.08, r: 0.08 }); noise(fx, t, 0.09, { type: 'lowpass', f: 420, g: g * 0.3 }); },
      pop: (t, g = 0.2) => { noise(fx, t, 0.02, { type: 'highpass', f: 1500, g }); tone(fx, 96, t, 0.05, { type: 'sine', g: g * 0.8, decay: 0.2, r: 0.03 }); },
      zip: (t, up = true, g = 0.06) => noise(fx, t, 0.1, { f: up ? 700 : 2800, to: up ? 2800 : 700, q: 4, g }),
      gulp: (t) => { tone(fx, 150, t, 0.07, { type: 'sine', to: 92, g: 0.14, r: 0.02 }); tone(fx, 96, t + 0.08, 0.09, { type: 'sine', to: 200, g: 0.12, r: 0.03 }); },
      timp: (t, f = 98, g = 0.22) => tone(fx, f, t, 0.3, { type: 'sine', to: f * 0.94, g, decay: 0.08, r: 0.1 }),
      whoosh: (t, d = 0.35, g = 0.07) => noise(fx, t, d, { f: 600, to: 3200, q: 1.4, g, a: d * 0.5 }),
      roll: (t, d, g0 = 0.04, g1 = 0.16) => { for (let k = 0; k * 0.045 < d; k++) I.timp(t + k * 0.045, 98, lerp(g0, g1, (k * 0.045) / d)); },
      glissUp: (t, n = 8, step = 0.03, g = 0.06) => ['C5', 'E5', 'G5', 'C6', 'E6', 'G6', 'C7', 'E7'].slice(0, n).forEach((q, i) => I.xylo(t + i * step, NOTE[q], g, fx)),
      glissDown: (t, n = 8, step = 0.035, g = 0.06) => ['C7', 'G6', 'E6', 'C6', 'G5', 'E5', 'C5', 'G4'].slice(0, n).forEach((q, i) => I.xylo(t + i * step, NOTE[q], g, fx)),
      // a balloon blown up: a rubbery squeak that climbs
      squeak: (t, f0, f1, d, g = 0.05) => { tone(fx, f0, t, d, { type: 'sawtooth', to: f1, g, a: 0.03, r: 0.05, bp: 1400, q: 2, vib: 40, vibHz: 22 }); noise(fx, t, d, { f: 900, to: 2200, q: 2, g: g * 0.5, a: d * 0.3 }); },
      // the air let out: a long raspberry
      deflate: (t, d = 0.34) => { tone(fx, 120, t, d, { type: 'sawtooth', to: 70, g: 0.08, lp: 900, vib: 300, vibHz: 34 }); noise(fx, t, d, { f: 2400, to: 500, q: 1.2, g: 0.07, a: 0.02 }); },
      // a cartoon laugh: "ha" syllables through two vowel formants (synthesised, not a recording)
      laugh: (t, f0, d, g = 0.05) => {
        const n = Math.max(2, Math.floor(d / 0.13));
        for (let i = 0; i < n; i++) {
          const tt = t + i * 0.13 + (hash(i * 3 + f0) - 0.5) * 0.025, f = f0 * (1 + 0.1 * Math.sin(i * 1.9)) * (1 - (i / n) * 0.12), gg = g * (1 - (i / n) * 0.45);
          for (const [F, k] of [[f0 > 300 ? 950 : 720, 1], [f0 > 300 ? 1500 : 1150, 0.6]]) tone(fx, f, tt, 0.085, { type: 'sawtooth', to: f * 0.86, g: gg * k, a: 0.008, r: 0.04, bp: F, q: 4 });
          noise(fx, tt, 0.06, { f: 1800, q: 1, g: gg * 0.25 });
        }
      },
      clap: (t, g = 0.07) => { noise(fx, t, 0.04, { f: 1300 + Math.random() * 500, q: 1.1, g }); noise(fx, t + 0.006, 0.03, { f: 2600, q: 0.9, g: g * 0.6 }); },
      // the camera: shutter, flash, film advance
      shutter: (t) => { noise(fx, t, 0.018, { type: 'highpass', f: 3000, g: 0.2 }); noise(fx, t + 0.06, 0.02, { type: 'highpass', f: 2500, g: 0.15 }); tone(fx, 3600, t + 0.02, 0.25, { type: 'sine', to: 6200, g: 0.03, r: 0.05 }); noise(fx, t + 0.14, 0.22, { f: 700, q: 3, g: 0.05 }); },
      step: (t, who, run) => {
        if (who === 'kid' || who === 'girl' || who === 'boy') I.pizz(t, NOTE[run > 0.5 ? 'G5' : 'E5'] * (1 + hash(t) * 0.04), 0.035);
        else if (who === 'mom' || who === 'lady') I.block(t, 0.04, 1900);
        else if (who === 'clown') I.block(t, 0.05, 520);
        else I.block(t, 0.045, 330);
      },
    };

    const E = [], at = (t, fn) => E.push([t, fn]), B = BEAT;
    // ---- the tune (C major, 120 to the minute; eight bars, its own melody)
    const CH = { C: ['C3', ['E4', 'G4', 'C5']], F: ['F2', ['F4', 'A4', 'C5']], G: ['G2', ['F4', 'G4', 'B4']], Am: ['A2', ['E4', 'A4', 'C5']], Dm: ['D3', ['F4', 'A4', 'D5']] };
    const TUNE = [
      ['C', [[0, 'G4', 0.5], [0.5, 'C5', 0.5], [1, 'E5', 1], [2, 'D5', 0.5], [2.5, 'C5', 0.5], [3, 'E5', 1]]],
      ['C', [[0, 'G5', 1.5], [1.5, 'E5', 0.5], [2, 'C5', 1], [3, 'D5', 0.5], [3.5, 'E5', 0.5]]],
      ['F', [[0, 'F5', 0.5], [0.5, 'A5', 0.5], [1, 'C6', 1], [2, 'A5', 0.5], [2.5, 'F5', 0.5], [3, 'A5', 1]]],
      ['G', [[0, 'G5', 1], [1, 'B4', 0.5], [1.5, 'D5', 0.5], [2, 'F5', 1], [3, 'D5', 0.5], [3.5, 'B4', 0.5]]],
      ['C', [[0, 'C5', 0.5], [0.5, 'E5', 0.5], [1, 'G5', 1], [2, 'E5', 0.5], [2.5, 'G5', 0.5], [3, 'C6', 1]]],
      ['Am', [[0, 'A5', 1.5], [1.5, 'G5', 0.5], [2, 'E5', 1], [3, 'C5', 0.5], [3.5, 'E5', 0.5]]],
      ['Dm', [[0, 'D5', 0.5], [0.5, 'F5', 0.5], [1, 'A5', 1], [2, 'G5', 0.5], [2.5, 'F5', 0.5], [3, 'D5', 0.5], [3.5, 'B4', 0.5]], 'G'],
      ['C', [[0, 'C5', 1], [1, 'E5', 0.5], [1.5, 'G5', 0.5], [2, 'C6', 1.6]]],
    ];
    const sw = (b) => (Math.abs((b % 1) - 0.5) < 0.01 ? 0.045 : 0);
    const bar = (t0, k, o = {}) => {
      const [ch, mel, ch2] = TUNE[k % 8], lv = o.level ?? 1;
      for (let b = 0; b < 4; b++) {
        const c0 = CH[b >= 2 && ch2 ? ch2 : ch], t = t0 + b * B;
        if (o.rhythm !== false) {
          if (b % 2 === 0) at(t, (a) => { I.bass(a, NOTE[c0[0]] * (b === 2 ? 1.5 : 1)); if (lv > 0.7) I.kick(a, 0.15 * lv); });
          else at(t, (a) => { I.chord(a, c0[1].map((n) => NOTE[n]), 0.1, 0.03 * lv); I.brush(a, 0.045 * lv); });
          at(t + B / 2 + 0.045, (a) => I.brush(a, 0.02 * lv));
        }
      }
      if (o.melody !== false) for (const [b, n, d] of mel) { if (o.until !== undefined && b >= o.until) continue; at(t0 + (b + sw(b)) * B, (a) => (o.xylo ? I.xylo(a, NOTE[n] * 2, 0.07 * lv) : I.lead(a, NOTE[n], d * B, 0.085 * lv))); }
      if (o.bells) for (const [b, n] of mel) at(t0 + (b + sw(b)) * B, (a) => I.xylo(a, NOTE[n] * 2, 0.045, fx));
    };
    // ---- the band, bar by bar (melody rests under the narrator)
    const BARS = [
      [2, 0], [4, 1, { melody: false, level: 0.75 }], [6, 2, { until: 2 }],
      [8, 3, { xylo: true }], [12, 5, { melody: false, level: 0.65 }], [14, 6, { melody: false, level: 0.7 }], [16, 7],
      [18, 0, { melody: false, level: 0.5 }], [20, 1, { melody: false, level: 0.6 }], [22, 2, { melody: false, level: 0.5 }],
      [26.5, 4, { rhythm: true }], [28.5, 5], [30.5, 6], [32.5, 7, { bells: true }], [34.5, 0, { xylo: true }],
      [36.5, 1, { melody: false, level: 0.7 }], [38.5, 2, { melody: false, level: 0.7 }], [40.5, 3], [42.5, 4, { level: 0.8, until: 3 }],
      [44.5, 0, { bells: true }], [46.5, 1, { bells: true }], [48.5, 2, { melody: false, level: 0.6 }], [50.5, 3, { melody: false, level: 0.6 }], [52.5, 7],
    ];
    for (const [t, k, o] of BARS) bar(t, k, o);
    // the narrator: the band drops back while he speaks
    for (const l of voicedLines()) { const a0 = l.at - 0.2, a1 = l.at + (l.to - l.from) + 0.1; at(a0, (a) => { music.gain.setTargetAtTime(0.2, a, 0.08); fx.gain.setTargetAtTime(0.42, a, 0.06); }); at(a1, (a) => { music.gain.setTargetAtTime(0.6, a, 0.25); fx.gain.setTargetAtTime(0.8, a, 0.2); }); }

    // ---- SCENE 01
    at(0, (a) => { I.timp(a, 98, 0.25); I.crash(a, 1.4, 0.07); I.brass(a, [NOTE.C4, NOTE.E4, NOTE.G4, NOTE.C5], 0.5, 0.036); });
    at(0.5, (a) => I.whistle(a, 500, 1250, 0.55, 0.06)); at(1.12, (a) => { I.ting(a, 2093, 0.06); I.block(a, 0.12, 700); });
    ['C5', 'D5', 'E5', 'F5', 'G5', 'A5', 'B5', 'C6', 'D6'].forEach((n, i) => at(1.12 + i * 0.07 + 0.3, (a) => I.xylo(a, NOTE[n], 0.09, fx)));
    ['E6', 'F6', 'G6', 'A6', 'B6', 'C7', 'D7', 'E7', 'F7', 'G7'].forEach((n, i) => at(1.57 + i * 0.06 + 0.3 + (i > 5 ? 0.06 : 0), (a) => I.block(a, 0.04, 900 + i * 45)));
    at(1.98, (a) => I.zip(a, false, 0.04)); at(2.1, (a) => I.whistle(a, 420, 1800, 0.3, 0.08)); at(2.4, (a) => I.whistle(a, 1800, 380, 0.3, 0.07));
    at(2.7, (a) => { I.thud(a, 0.3); I.boing(a, 0.13, 0.5); I.crash(a, 0.2, 0.05); });
    at(3.14, (a) => I.zip(a, true, 0.04)); I.glissUp && ['E5', 'G5', 'C6', 'E6', 'G6', 'C7'].forEach((n, i) => at(3.38 + i * 0.05, (a) => I.xylo(a, NOTE[n], 0.07, fx)));
    at(3.68, (a) => I.ting(a, 2637, 0.05)); at(3.92, (a) => I.pizz(a, NOTE.C3, 0.12)); at(4.82, (a) => I.whistle(a, 600, 1200, 0.3, 0.05)); at(5.42, (a) => { I.block(a, 0.15, 700); I.pop(a, 0.07); });
    at(5.98, (a) => I.brass(a, [NOTE.E4, NOTE.G4], 0.16, 0.04)); at(6.32, (a) => I.whistle(a, 900, 420, 0.26, 0.07));
    at(6.58, (a) => { I.brass(a, [NOTE.C4, NOTE.E4, NOTE.G4, NOTE.C5], 0.5, 0.045); I.crash(a, 1.0, 0.09); I.timp(a, 98, 0.24); I.boing(a, 0.08, 0.5); });
    at(6.92, (a) => I.thud(a, 0.14)); at(7.08, (a) => I.glissDown(a, 8, 0.05, 0.05));
    // ---- SCENE 02
    at(7.55, (a) => I.glissUp(a, 6, 0.06, 0.05));
    at(10.0, (a) => { I.pizz(a, NOTE.C4, 0.12); I.bass(a, NOTE.C3, 0.2); }); at(10.18, (a) => { I.ting(a, 3136, 0.07); I.whistle(a, 600, 1900, 0.2, 0.08); }); at(10.24, (a) => I.glissUp(a, 6, 0.025, 0.05));
    at(10.86, (a) => I.zip(a, true, 0.05)); for (let k = 0; k < 9; k++) at(10.9 + k * 0.12, (a) => I.bass(a, NOTE[k % 2 ? 'Cs3' : 'C3'] * 0.5, 0.1));
    at(11.05, (a) => I.boing(a, 0.07, 0.4)); at(11.2, (a) => I.pop(a, 0.06));
    at(12.2, (a) => I.whistle(a, 700, 1600, 0.2, 0.06)); at(12.42, (a) => I.ting(a, 2349, 0.05)); at(12.74, (a) => I.whistle(a, 800, 1300, 0.14, 0.05));
    for (let k = 0; k < 10; k++) at(13.22 + k * 0.02, (a) => I.xylo(a, NOTE[k % 2 ? 'D6' : 'C6'], 0.05, fx));
    at(13.24, (a) => I.zip(a, true, 0.05)); at(13.42, (a) => { I.whoosh(a, 0.3, 0.08); I.whistle(a, 2000, 600, 0.35, 0.06); });
    at(13.4, (a) => { I.pop(a, 0.1); I.whistle(a, 800, 1600, 0.12, 0.06); }); at(13.55, (a) => I.whistle(a, 1600, 700, 0.18, 0.05)); at(13.74, (a) => I.block(a, 0.1, 600));
    at(17.14, (a) => I.whoosh(a, 0.3, 0.07));
    // ---- SCENE 03
    for (const [t, n] of [[18.2, 'E6'], [18.7, 'G6'], [19.2, 'C7'], [19.45, 'B6']]) at(t, (a) => I.box(a, NOTE[n], 0.05));
    for (const [t0, t1, , , h] of [[19.55, 20.05, 0, 0, 150], [20.2, 20.62, 0, 0, 100], [20.76, 21.08, 0, 0, 50]]) { at(t0 - 0.12, (a) => I.zip(a, false, 0.04)); at(t0, (a) => I.whistle(a, 420, 420 + h * 6, (t1 - t0) * 0.5, 0.08)); at((t0 + t1) / 2, (a) => I.whistle(a, 420 + h * 6, 380, (t1 - t0) * 0.5, 0.07)); }
    at(20.14, (a) => { I.ting(a, 3136, 0.07); I.glissUp(a, 6, 0.03, 0.05); });
    at(21.32, (a) => I.zip(a, true, 0.04)); ['E5', 'G5', 'C6', 'E6', 'G6', 'C7'].forEach((n, i) => at(21.7 + i * 0.05, (a) => I.xylo(a, NOTE[n], 0.07, fx)));
    at(22.0, (a) => I.ting(a, 2637, 0.05)); at(22.06, (a) => I.pizz(a, NOTE.C3, 0.12)); at(22.4, (a) => I.whistle(a, 600, 1200, 0.22, 0.05));
    at(22.64, (a) => I.lead(a, NOTE.E5, 0.2, 0.05)); at(22.86, (a) => I.lead(a, NOTE.Gs5, 0.36, 0.05)); at(22.95, (a) => I.gulp(a));
    at(23.12, (a) => { I.pop(a, 0.16); I.ting(a, 2637, 0.07); I.glissUp(a, 8, 0.022, 0.06); });
    at(23.3, (a) => I.squeak(a, 260, 520, 0.42)); at(23.7, (a) => I.squeak(a, 380, 760, 0.4)); at(24.05, (a) => I.squeak(a, 560, 1250, 0.42, 0.06));
    at(24.08, (a) => { I.brass(a, [NOTE.C4, NOTE.Ds4, NOTE.Fs4, NOTE.A4], 0.3, 0.04); I.whistle(a, 300, 2200, 0.14, 0.08); });
    at(24.46, (a) => I.whistle(a, 400, 1500, 0.95, 0.07)); for (let k = 0; k < 8; k++) at(24.5 + k * 0.11, (a) => I.box(a, NOTE[['C6', 'D6', 'E6', 'G6', 'A6', 'C7', 'D7', 'E7'][k]], 0.04));
    at(24.6, (a) => I.laugh(a, 520, 1.7, 0.045)); at(24.92, (a) => I.laugh(a, 165, 1.3, 0.05)); at(25.08, (a) => I.laugh(a, 380, 1.0, 0.035));
    at(25.38, (a) => I.pizz(a, NOTE.G4, 0.1)); at(25.6, (a) => I.pizz(a, NOTE.E4, 0.1));
    at(25.92, (a) => I.deflate(a, 0.34)); at(26.12, (a) => I.whistle(a, 1600, 300, 0.3, 0.08));
    at(26.42, (a) => { I.thud(a, 0.35); I.boing(a, 0.16, 0.7); I.crash(a, 0.4, 0.06); });
    at(26.52, (a) => { I.brass(a, [NOTE.C4, NOTE.E4, NOTE.G4, NOTE.C5], 0.4, 0.045); I.crash(a, 0.9, 0.08); I.glissUp(a, 7, 0.03, 0.05); });
    at(26.6, (a) => I.laugh(a, 540, 0.8, 0.035));
    at(28.32, (a) => { I.ting(a, 3136, 0.06); I.glissUp(a, 5, 0.03, 0.04); });
    at(29.27, (a) => I.block(a, 0.09, 1250)); at(29.51, (a) => I.block(a, 0.08, 800));
    // ---- SCENE 04
    at(30.75, (a) => I.whoosh(a, 0.4, 0.07)); at(33.85, (a) => I.whoosh(a, 0.3, 0.07));
    at(36.1, (a) => { I.brass(a, [NOTE.C4, NOTE.E4, NOTE.G4, NOTE.C5], 0.35, 0.04); I.crash(a, 0.8, 0.07); }); at(36.12, (a) => I.laugh(a, 520, 0.6, 0.03));
    at(36.45, (a) => I.whoosh(a, 0.3, 0.07));
    at(36.95, (a) => I.whistle(a, 500, 1500, 0.5, 0.07)); at(37.2, (a) => I.laugh(a, 530, 0.9, 0.04)); at(37.46, (a) => I.thud(a, 0.12));
    at(38.26, (a) => I.laugh(a, 380, 0.7, 0.03)); at(38.42, (a) => I.laugh(a, 160, 0.7, 0.04));
    for (const t of [38.9, 39.2, 39.5]) at(t, (a) => I.ting(a, 2349 + (t - 38.9) * 600, 0.035));
    // ---- SCENE 05
    at(41.32, (a) => { I.zip(a, false, 0.06); I.whoosh(a, 0.2, 0.05); }); at(41.36, (a) => I.block(a, 0.08, 700));
    at(42.9, (a) => I.roll(a, 1.05, 0.03, 0.15));
    at(T.flash, (a) => { I.shutter(a); I.ting(a, 3520, 0.05); });
    at(T.poster, (a) => { I.brass(a, [NOTE.C4, NOTE.E4, NOTE.G4, NOTE.C5], 0.6, 0.045); I.crash(a, 1.4, 0.08); I.timp(a, 98, 0.24); I.glissUp(a, 8, 0.04, 0.05); });
    for (let k = 0; k < 8; k++) at(44.6 + k * 0.45, (a) => I.ting(a, [2637, 3136, 2349, 3520][k % 4], 0.03));
    // ---- SCENE 06
    at(T.spin, (a) => { I.whoosh(a, 0.45, 0.08); I.roll(a, 0.42, 0.04, 0.14); }); at(T.spun, (a) => { I.brass(a, [NOTE.G3, NOTE.C4, NOTE.E4, NOTE.G4], 0.3, 0.04); I.crash(a, 0.7, 0.07); });
    ['C5', 'D5', 'E5', 'F5', 'G5', 'A5', 'B5', 'C6', 'D6'].forEach((n, i) => at(T.spun + 0.15 + i * 0.075 + 0.3, (a) => I.xylo(a, NOTE[n], 0.07, fx)));
    at(49.7, (a) => I.whistle(a, 420, 1500, 0.24, 0.07)); at(49.94, (a) => I.whistle(a, 1500, 400, 0.24, 0.06)); at(50.18, (a) => { I.thud(a, 0.2); I.boing(a, 0.08, 0.4); });
    at(50.3, (a) => I.glissUp(a, 8, 0.04, 0.045));
    at(53.32, (a) => I.block(a, 0.08, 1250)); at(53.62, (a) => I.whistle(a, 900, 420, 0.26, 0.06));
    at(54.0, (a) => { I.brass(a, [NOTE.C3, NOTE.G3, NOTE.C4, NOTE.E4, NOTE.G4, NOTE.C5], 1.1, 0.04); I.timp(a, 65.4, 0.3); I.timp(a + 0.12, 98, 0.26); I.crash(a, 2.2, 0.1); I.bass(a, NOTE.C2, 0.9); });
    at(54.12, (a) => { music.gain.setTargetAtTime(0.0001, a + 0.9, 0.3); });
    // ---- the animation's own sounds
    for (const [t, kind, who, v] of animationCues()) {
      if (kind === 'step') at(t, (a) => I.step(a, who, v));
      else if (kind === 'land') at(t, (a) => (who === 'clown' ? null : I.pizz(a, NOTE.C5 * (1 + v / 200), 0.07)));
      else if (kind === 'clap') at(t, (a) => I.clap(a, 0.06 * v));
      else if (kind === 'throw') at(t, (a) => I.block(a, 0.03, 1600));
      else if (kind === 'catch') at(t, (a) => I.block(a, 0.06, 980));
    }
    // ---- the projector under everything (and the reel running out at the end)
    let proj = null;
    const startProjector = (a) => {
      const len = c.sampleRate, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * 0.05;
      for (let k = 0; k < 24; k++) { const s0 = Math.floor((k / 24) * len), amp = k % 2 ? 0.5 : 0.9; for (let i = 0; i < 520; i++) d[s0 + i] += (Math.random() * 2 - 1) * amp * Math.exp(-i / 90); }
      const s = c.createBufferSource(), q = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; s.loop = true; q.type = 'bandpass'; q.frequency.value = 1700; q.Q.value = 0.5;
      g.gain.setValueAtTime(0.0001, a); g.gain.exponentialRampToValueAtTime(0.035, a + 0.5);
      s.connect(q).connect(g).connect(amb); s.start(a); proj = { s, g };
    };
    at(0, startProjector);
    at(T.runout, (a) => { if (!proj) return; proj.g.gain.setTargetAtTime(0.09, a, 0.15); for (let k = 0; k < 6; k++) noise(amb, a + k * 0.09 + Math.random() * 0.03, 0.03, { type: 'highpass', f: 1800, g: 0.07 }); });
    at(T.fade, (a) => { if (!proj) return; proj.s.playbackRate.setValueAtTime(1, a); proj.s.playbackRate.linearRampToValueAtTime(0.4, a + 0.8); proj.g.gain.setTargetAtTime(0.0001, a + 0.2, 0.2); });
    at(T.end - 0.3, (a) => out.gain.setTargetAtTime(0.0001, a, 0.1));

    E.sort((p, q) => p[0] - q[0]);
    return {
      events: E, out,
      begin(a) { out.gain.setValueAtTime(0.0001, a); out.gain.exponentialRampToValueAtTime(1.5, a + 0.12); },
      stop() { try { const a = c.currentTime; out.gain.cancelScheduledValues(a); out.gain.setTargetAtTime(0.0001, a, 0.04); setTimeout(() => { try { out.disconnect(); proj && proj.s.stop(); } catch (_) {} }, 400); } catch (_) {} },
    };
  }

  // ------------------------------------------------------------------ the narration (the recorded v1.8 voice)
  // The file is fetched once (the single-file build answers ./assets/... from the embedded table) and decoded on the
  // game's own AudioContext when the film starts. Each line is a cut of the one file, started on the picture clock.
  const VOICE = { bytes: null, buf: null, loading: false, failed: false };
  function loadVoice() {
    if (VOICE.loading || VOICE.bytes || !CONFIG.narration.file) return;
    if (!window.__ahEmbedded && location.protocol === 'file:') { VOICE.failed = true; return; }
    VOICE.loading = true;
    try {
      fetch(CONFIG.narration.file).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('HTTP ' + r.status))))
        .then((b) => { VOICE.bytes = b; }).catch((err) => { VOICE.failed = true; console.warn('opening cartoon: narration unavailable:', err && err.message); })
        .finally(() => { VOICE.loading = false; });
    } catch (_) { VOICE.failed = true; VOICE.loading = false; }
  }
  function decodeVoice(ctx) {
    if (VOICE.buf || VOICE.decoding || !VOICE.bytes || !ctx) return;
    VOICE.decoding = true;
    try {
      const p = ctx.decodeAudioData(VOICE.bytes.slice(0), (b) => { VOICE.buf = b; }, () => { VOICE.failed = true; });
      if (p && p.then) p.then((b) => { VOICE.buf = b; }).catch(() => { VOICE.failed = true; });
    } catch (_) { VOICE.failed = true; }
  }
  loadVoice();

  // ------------------------------------------------------------------ the tape programme the game plays
  // kit: { end(tape), skip(show, fn), setFrame(top, footer), text(str), time(sec) } from the payload's S14Tape.
  const CSS = `#tape.ahc-film{background:#050302}#tape.ahc-film #tape-image{opacity:1;object-fit:fill}#tape.ahc-film .tape-top{font-size:0}#tape.ahc-film .tape-top>span{display:none}#tape.ahc-film .tape-footer{display:none}#tape.ahc-film #tape-text{visibility:hidden}
#tape.ahc-film.ahc-cap #tape-text{visibility:visible;word-break:keep-all;overflow-wrap:anywhere;line-break:strict;margin:auto auto max(12px,calc(env(safe-area-inset-bottom) + 6px));padding:5px 20px 6px;max-width:min(90vw,820px);background:#f6ead0;border:2px solid #2b1c17;border-radius:6px;box-shadow:2px 3px 0 rgba(43,28,23,.55);font-family:"Hiragino Maru Gothic ProN","Hiragino Sans","Yu Gothic","Meiryo",sans-serif;font-weight:700;font-size:clamp(15px,2.2vw,23px);line-height:1.5;letter-spacing:.04em;color:#2b1c17;text-shadow:none}
#tape.ahc-film.ahc-cap #tape-text:empty{visibility:hidden}
@media (max-width:600px){#tape.ahc-film.ahc-cap #tape-text{font-size:15px;padding:4px 12px 5px}}`;
  function makeProgram(kit) {
    let film = null, score = null, next = 0, lastFrame = -1, sizeKey = '', voices = [], played = new Set(), caption = '';
    const lines = voicedLines();
    return {
      duration: CONFIG.duration, segments: [[0, '']], cartoon: true,
      start(tape) {
        if (!document.getElementById('ahc-style')) { const st = document.createElement('style'); st.id = 'ahc-style'; st.textContent = CSS; document.head.append(st); }
        const el = document.querySelector('#tape'); el.classList.add('ahc-film'); if (CONFIG.captions) el.classList.add('ahc-cap');
        kit.setFrame('', ''); kit.text('');
        try { localStorage.setItem('after-hours-s18-cm', '1'); } catch (_) {}
        kit.skip(true, () => { this.skipped = true; });   // SKIP is offered from the very first showing
        film = createFilm(tape.canvas); next = 0; lastFrame = -1; score = null; voices = []; played = new Set(); caption = ''; this.anchor = null; this.skipped = false;
        loadVoice();
        try { const a = tape.audio; if (a && a.ctx && a.master && a.ready) { score = makeScore(a.ctx, a.master); score.begin(a.ctx.currentTime); decodeVoice(a.ctx); } } catch (err) { console.warn('opening cartoon: no sound', err); score = null; }
        this.voiced = true; this.log = { frames: 0, slow: 0, events: 0, voice: [], started: performance.now() };
      },
      // the picture follows the sound card's clock while it runs (so a slow device drops drawings, never time)
      clock(tape, dt) {
        const c = score && tape.audio && tape.audio.ctx;
        if (c && c.state === 'running') {
          const now = c.currentTime;
          if (!this.anchor) this.anchor = { a: now, e: tape.elapsed };
          const n = this.anchor.e + (now - this.anchor.a);
          if (n + 1e-4 < tape.elapsed) this.anchor = { a: now, e: tape.elapsed };
          return Math.max(tape.elapsed, n);
        }
        this.anchor = null;
        return tape.elapsed + dt;
      },
      update(tape, dt) {
        if (this.skipped) { tape.elapsed = CONFIG.duration; return this.finish(tape); }
        tape.elapsed = this.clock(tape, dt);
        const n = tape.elapsed;
        if (n >= CONFIG.duration) return this.finish(tape);
        if (score) {
          const c = tape.audio.ctx, ev = score.events;
          while (next < ev.length && ev[next][0] <= n + 0.32) { try { ev[next][1](Math.max(c.currentTime, c.currentTime + (ev[next][0] - n))); } catch (_) {} next++; this.log.events++; }
          if (!VOICE.buf) decodeVoice(c);
          // narration cuts: start on the picture clock; a cut that is late (file still decoding) joins in mid-line
          if (VOICE.buf) for (const l of lines) {
            if (played.has(l.id)) continue;
            const len = l.to - l.from, late = n - l.at;
            if (l.at > n + 0.3) continue;
            played.add(l.id);
            if (late > len - 0.5) continue;
            try {
              const src = c.createBufferSource(), g = c.createGain(), when = c.currentTime + Math.max(0, l.at - n), off = l.from + Math.max(0, late);
              src.buffer = VOICE.buf; g.gain.value = CONFIG.narration.gain; src.connect(g).connect(tape.audio.master);
              src.start(when, off, l.to - off); voices.push({ src, g });
              this.log.voice.push({ id: l.id, film: +n.toFixed(3), late: +Math.max(0, late).toFixed(3) });
            } catch (_) {}
          }
        }
        // captions follow the narrator's lines (they are the recorded words)
        if (CONFIG.captions) { const l = lines.find((q) => n >= q.at - 0.05 && n < q.at + (q.to - q.from) + 0.3); const txt = l ? l.text : ''; if (txt !== caption) { caption = txt; kit.text(txt); } }
        const frame = Math.floor(n * FPS + 1e-4), v = innerWidth + 'x' + innerHeight;
        if (frame === lastFrame && v === sizeKey) return;      // 24 pictures a second, whatever the display runs at
        lastFrame = frame; sizeKey = v;
        const t0 = performance.now();
        try { film.render(n); } catch (err) { console.error('opening cartoon: render failed, starting the game', err); return this.finish(tape); }   // never strand the player in the film
        const ms = performance.now() - t0;
        this.log.frames++; if (ms > 34) this.log.slow++;
        kit.time(n);
      },
      finish(tape) {
        score && score.stop(); score = null;
        for (const v of voices) { try { const c = v.src.context, a = c.currentTime; v.g.gain.setTargetAtTime(0, a, 0.02); v.src.stop(a + 0.1); } catch (_) {} }
        voices = [];
        film && film.release(); film = null;
        kit.text('');
        const el = document.querySelector('#tape'); el.classList.remove('ahc-film', 'ahc-cap');
        kit.end(tape);
      },
    };
  }
  window.AHOpeningCartoon = {
    version: '2.0.0', config: CONFIG, duration: CONFIG.duration, fps: FPS,
    create: createFilm,
    program: typeof makeProgram === 'function' ? makeProgram : null,
    score: typeof makeScore === 'function' ? makeScore : null,
    shots: SHOTS.map((s) => ({ id: s.id, t0: s.t0, t1: s.t1 })),
    _debug: { SHOTS, evalAll, cues: () => animationCues(), arms: ARMDBG },
  };
})();
