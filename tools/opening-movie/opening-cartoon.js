/* AFTER HOURS — Stage 1 cinematic opening (v3.0): "A Day at Starlight Wonder Park".
 * An in-world family commercial from the years the park was open, made in the manner of a 1940s theatrical cartoon.
 * A father, a mother, their little boy and the park's mascot clown spend a happy day at the park; the park narrator
 * (the recorded v1.8 commercial voice, assets/audio/narration/narrator-cm.wav) introduces it.
 *
 * Drawn by code on a 2D canvas at 30 frames per second. Nothing is a moved picture: every character is re-drawn every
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
    footsteps: false,       // the patter of feet in the sound track (true brings it back)
    duration: 56,
    // the finished film as a file (set in the game): { file, audio }. null = drawn live. If the file cannot be fetched or
    // played, the same film is drawn live instead, so the opening never comes up empty
    video: null,
    narration: {
      file: './narrator-cm.wav',
      gain: 0.9,
      lines: [
        { id: 'CM1', at: 3.05, from: 0.08, to: 2.42, text: 'ようこそ、\nスターライト・ワンダーパークへ！', status: 'recorded' },
        { id: 'CM2', at: 11.15, from: 3.0, to: 7.5, text: 'ここは、子どもも大人も\n笑顔になれる夢の遊園地。', status: 'recorded' },
        { id: 'CM3', at: 0, from: 8.08, to: 13.25, text: 'きらめくメリーゴーランド、​不思議な鏡の館、​楽しいゲームセンター。', status: 'recorded', enabled: false },
        { id: 'S03', at: 21.2, from: 0, to: 0, text: '愉快な仲間たちが、​あなたをお待ちしています！', status: 'not recorded', enabled: false, file: null },
        { id: 'CM4', at: 36.7, from: 13.85, to: 16.86, text: '大切な人と、\n忘れられない思い出を。', status: 'recorded' },
        { id: 'CM5', at: 48.95, from: 17.44, to: 20.9, text: 'スターライト・ワンダーパーク。\nあなたの笑顔を、いつまでも。', status: 'recorded' },
      ],
    },
  };
  const FPS = 30, VH = 720, SAFE = 480, MAXHALF = 900, GROUND = 636;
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

  // ================================================================== the cast, second version (v2)
  // Each character has a skeleton with depth: pelvis, chest and head turn on their own (yaw 0 = towards us, +1 = the way
  // he faces, -1 = back over his shoulder), arms and legs are two bones solved in three dimensions, so an elbow or a
  // knee always folds the way a person's does and a limb that comes towards us is foreshortened. What is near is drawn
  // over what is far. Local space: ground y = 0, +x = the way he faces, z = towards us.
  const SKIN = '#f8eeda', SKIN_SH = '#dfcdb0';          // the clown's greasepaint
  const HSKIN = '#f5d6b6', HSKIN_SH = '#dcb28e';        // people
  const Q90 = Math.PI / 2, DEG = Math.PI / 180, BYAW = Q90 * 0.86, HYAW = Q90 * 0.68;
  const v3 = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const nrm3 = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1e-6; return [a[0] / l, a[1] / l, a[2] / l]; };
  // two bones from S to T, the joint pushed towards `pole`; a little cartoon stretch at full reach
  function bend3(S, T, L, pole, grow = 1.12) {
    let d = [T[0] - S[0], T[1] - S[1], T[2] - S[2]]; const D0 = Math.hypot(d[0], d[1], d[2]) || 1e-6; d = [d[0] / D0, d[1] / D0, d[2] / D0];
    const s = clamp(D0 / (L * 0.995), 1, grow), b = (L / 2) * s, D = clamp(D0, L * 0.24, b * 2 * 0.998), x = D / 2, h = Math.sqrt(Math.max(0, b * b - x * x));
    const k = dot3(pole, d), pp = nrm3([pole[0] - d[0] * k, pole[1] - d[1] * k, pole[2] - d[2] * k]);
    const J = v3(v3(S, d, x), pp, h), E = v3(S, d, D);
    return { J, E, reach: D0 / L, short: D0 - D };
  }

  function bones(P, R) {
    const wf = 1 / Math.sqrt(Math.max(0.4, P.st)), tc = P.cY * BYAW, tp = P.pY * BYAW;
    const hip = [P.px + (P.shakeX || 0), -R.leg * (1 - 0.46 * P.cr) - P.up - P.jump];
    const L = R.torso * P.st, dir = [Math.sin(P.ln), -Math.cos(P.ln)], perp = [Math.cos(P.ln), Math.sin(P.ln)];
    const top = [hip[0] + dir[0] * L, hip[1] + dir[1] * L], ctl = [(hip[0] + top[0]) / 2 + perp[0] * P.bd * 26, (hip[1] + top[1]) / 2 + perp[1] * P.bd * 26];
    const sp = (u) => { const a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u; return [a * hip[0] + b * ctl[0] + c * top[0], a * hip[1] + b * ctl[1] + c * top[1]]; };
    const nm = (u) => { const tx = 2 * (1 - u) * (ctl[0] - hip[0]) + 2 * u * (top[0] - ctl[0]), ty = 2 * (1 - u) * (ctl[1] - hip[1]) + 2 * u * (top[1] - ctl[1]), l = Math.hypot(tx, ty) || 1, r = lerp(P.pR, P.cR, u), nx = -ty / l, ny = tx / l; return [nx * Math.cos(r) - ny * Math.sin(r), nx * Math.sin(r) + ny * Math.cos(r)]; };
    const yaw = (u) => lerp(tp, tc, sstep(0.15, 0.85, u));
    // half widths of the body at u, towards -n and +n (an oval cross-section, fuller in front)
    const sq = clamp(1 - P.st, -0.2, 0.45);
    const half = (u) => { const i = u * (R.prof.length - 1), a = Math.floor(i), w = lerp(R.prof[a], R.prof[Math.min(R.prof.length - 1, a + 1)], i - a) * wf * (1 + sq * 0.55 * (1 - u)), t = yaw(u), c = Math.cos(t) * w, s = Math.sin(t), f = w * (R.belly || 0.92) * (1 + 0.1 * Math.sin(u * 3)), b = w * 0.74; return [Math.hypot(c, s * (s > 0 ? b : f)), Math.hypot(c, s * (s > 0 ? f : b)), w, f, t]; };
    // a point on the front of the body: u up the spine, v -1..1 round from the breast bone; [x, y, seen]
    const front = (u, v = 0) => { const c = sp(u), n = nm(u), h = half(u), a = v * 1.45, lat = h[2] * Math.sin(a), dep = h[3] * Math.cos(a), x = lat * Math.cos(h[4]) + dep * Math.sin(h[4]); return [c[0] + n[0] * x, c[1] + n[1] * x, dep * Math.cos(h[4]) - lat * Math.sin(h[4])]; };
    const sc = sp(0.86), sn = nm(0.9), sh = (s, up) => [sc[0] + sn[0] * s * R.sh * wf * Math.cos(tc) + Math.sin(tc) * 2, sc[1] + sn[1] * s * R.sh * wf * Math.cos(tc) - up * 10, -s * R.sh * Math.sin(tc)];
    const hn = nm(0), hp = (s) => [hip[0] + hn[0] * s * R.hipW * Math.cos(tp), hip[1] + 5 + hn[1] * s * R.hipW * Math.cos(tp), -s * R.hipW * Math.sin(tp)];
    const ha = P.ln * 0.34 + P.hdR, nk = R.neck + P.nk * 10;
    const headC = [top[0] + Math.sin(ha) * nk + P.hX + Math.sin(tc) * 5, top[1] - Math.cos(ha) * nk + P.hN + Math.max(0, P.hdP) * 7];
    return { wf, hip, top, sp, nm, half, front, yaw, ha, headC, tc, tp, sh: [sh(-1, P.sL), sh(1, P.sR)], hp: [hp(-1), hp(1)] };
  }
  const armTarget = (K, P, R, i) => { const S = K.sh[i], a = (i ? P.aR : P.aL) * DEG, r = (i ? P.rR : P.rL) * R.armLen, z = clamp(i ? P.zR : P.zL, -0.98, 0.98), c = Math.sqrt(1 - z * z); return [S[0] + Math.sin(a) * r * c, S[1] + Math.cos(a) * r * c, S[2] + z * r]; };
  // the arm: the palm goes to T; the wrist, the elbow and the way the hand points follow
  function solveArm(K, P, R, i, T) {
    const s = i ? 1 : -1, S = K.sh[i], F = [Math.sin(K.tc), 0, Math.cos(K.tc)], O = [s * Math.cos(K.tc), 0, -s * Math.sin(K.tc)], w = i ? P.wR : P.wL, po = 11 * R.hand;
    let W = T, r = null, dir = [0, 1];
    for (let n = 0; n < 4; n++) {
      const d = nrm3([W[0] - S[0], W[1] - S[1], W[2] - S[2]]), up = sstep(0.1, -0.75, d[1]);           // a raised hand: the elbow points out; a lowered one: back and out
      let pole = [lerp(-F[0] * 0.7 + O[0] * 0.5, O[0] * 0.95 + F[0] * 0.15, up), lerp(0.62, 0.35, up), lerp(-F[2] * 0.7 + O[2] * 0.5, O[2] * 0.95 + F[2] * 0.15, up)];
      const e = i ? P.eR : P.eL; if (e) { const c = Math.cos(e), q = Math.sin(e), k = dot3(pole, d), x = [d[1] * pole[2] - d[2] * pole[1], d[2] * pole[0] - d[0] * pole[2], d[0] * pole[1] - d[1] * pole[0]]; pole = [0, 1, 2].map((j) => pole[j] * c + x[j] * q + d[j] * k * (1 - c)); }
      r = bend3(S, W, R.armLen, pole);
      const fx = r.E[0] - r.J[0], fy = r.E[1] - r.J[1], l = Math.hypot(fx, fy); if (l > 3) dir = [fx / l, fy / l];
      const c = Math.cos(w), q = Math.sin(w), hd = [dir[0] * c - dir[1] * q, dir[0] * q + dir[1] * c]; r.hd = hd;
      W = [T[0] - hd[0] * po, T[1] - hd[1] * po, T[2]];
    }
    r.S = S; r.palm = [r.E[0] + r.hd[0] * po, r.E[1] + r.hd[1] * po, r.E[2]]; r.fore = dir; r.i = i; r.miss = Math.hypot(r.palm[0] - T[0], r.palm[1] - T[1]);
    return r;
  }
  // the foot: x along the ground, y up, r = pitch (+ heel up on the toe, - toe up on the heel), d = which way it points
  function solveLeg(K, P, R, i, spec) {
    const s = i ? 1 : -1, H = K.hp[i], x = i ? P.fRx : P.fLx, y = i ? P.fRy : P.fLy, r = i ? P.fRr : P.fLr, d0 = i ? P.fRd : P.fLd;
    const fp = P.pF === undefined ? K.tp : P.pF * BYAW, d = clamp(d0 > -2 ? d0 : Math.sin(fp) * 1.05 + s * 0.85 * Math.cos(fp), -1, 1), sg = d < 0 ? -1 : 1, sx = sg * Math.max(0.58, Math.abs(d));
    const o = [x, -y - P.jump - s * Math.sin(fp) * R.hipW * 0.28], pv = (r > 0 ? spec.toeP : spec.heelP) * sx, c = Math.cos(r * sg), q = Math.sin(r * sg);
    const tr = (px, py) => [o[0] + pv + (px - pv) * c - py * q, o[1] + (px - pv) * q + py * c], A = tr(0, -R.ankle);
    const F = [Math.sin(K.tp), 0, Math.cos(K.tp)], O = [s * Math.cos(K.tp), 0, -s * Math.sin(K.tp)], b = R.bow || 0.3;
    const g3 = bend3(H, [A[0], A[1], H[2] * 0.8], R.legLen * (P.lgS || 1), [F[0] + O[0] * b, -0.12, F[2] + O[2] * b], 1.16);
    return { H, knee: g3.J, ankle: g3.E, o, sx, sg, r, pv, i, tr, reach: g3.reach };
  }

  // ---- shared parts --------------------------------------------------------------------------------------------
  // hands: three fingers and a thumb. f = [angle, length, curl] from the forefinger (thumb side) outwards, th = [angle, length]
  const HANDS = {
    relax: { f: [[0.22, 14, 0.35], [0.02, 15.5, 0.4], [-0.2, 13, 0.45]], th: [0.8, 12], fist: 0 },
    open: { f: [[0.42, 18, 0], [0, 20, 0], [-0.42, 17, 0]], th: [1.25, 14], fist: 0 },
    flat: { f: [[0.1, 18, 0.05], [0, 19, 0.05], [-0.1, 17, 0.05]], th: [0.7, 12], fist: 0 },
    offer: { f: [[0.24, 16, 0.25], [0.02, 18, 0.2], [-0.2, 15, 0.3]], th: [1.15, 14], fist: 0 },
    point: { f: [[0.06, 22, 0], [-0.08, 5, 1], [-0.3, 4, 1]], th: [0.55, 9], fist: 0.5 },
    grip: { f: [[0.2, 4, 1], [0, 4.5, 1], [-0.2, 4, 1]], th: [0.15, 10], fist: 1 },
    fist: { f: [[0.22, 4, 1], [0, 5, 1], [-0.22, 4, 1]], th: [0.25, 11], fist: 1 },
    cup: { f: [[0.25, 13, 0.9], [0.04, 14, 0.9], [-0.18, 12, 0.9]], th: [0.95, 12], fist: 0.2 },
  };
  function mixHand(a, b, u) { if (u >= 1 || a === b) return b; if (u <= 0) return a; return { f: a.f.map((q, i) => q.map((v, j) => lerp(v, b.f[i][j], u))), th: a.th.map((v, j) => lerp(v, b.th[j], u)), fist: lerp(a.fist, b.fist, u) }; }
  // at (x, y), fingers along rot (0 = up); th = +1 / -1: the thumb's side
  function drawHand(g, x, y, rot, H, th, fill = C.white, shade = '#d8cfb8', s = 1) {
    g.save(); g.translate(x, y); g.rotate(rot); g.scale(th * s, s);
    const ink = 3.1 / s * boil.ink, W = 12.4, seg = (f) => { const a = f[0], l = f[1], b = a + f[2] * 0.9, x0 = Math.sin(a) * 8 + a * 9, y0 = -Math.cos(a) * 7, m = l * 0.55; const x1 = x0 + Math.sin(a) * m, y1 = y0 - Math.cos(a) * m; return [x0, y0, x1, y1, x1 + Math.sin(b) * (l - m) * (1 - f[2] * 0.35), y1 - Math.cos(b) * (l - m) * (1 - f[2] * 0.35)]; };
    const F = H.f.map(seg), line = (q) => { g.beginPath(); g.moveTo(q[0], q[1]); g.quadraticCurveTo(q[2], q[3], q[4], q[5]); };
    const ta = H.th[0], tb = [9, 3], tt = [9 + Math.sin(ta) * H.th[1], 3 - Math.cos(ta) * H.th[1]], thumb = () => { g.beginPath(); g.moveTo(tb[0], tb[1]); g.quadraticCurveTo(tb[0] + Math.sin(ta) * 7 + 2, tb[1] - Math.cos(ta) * 3, tt[0], tt[1]); };
    const palm = (k) => { g.beginPath(); g.ellipse(0, 1, 13.2 + k, 12.6 + k, 0, 0, TAU); };
    g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = C.ink; g.fillStyle = C.ink;
    g.save(); g.translate(th * 0.8, 1.3); for (const q of F) { line(q); g.lineWidth = W + ink * 2.1; g.stroke(); } thumb(); g.lineWidth = 10.5 + ink * 2.1; g.stroke(); palm(ink * 1.05); g.fill(); g.restore();
    for (const q of F) { line(q); g.lineWidth = W + ink * 2; g.stroke(); } thumb(); g.lineWidth = 10.5 + ink * 2; g.stroke(); palm(ink); g.fill();
    g.strokeStyle = fill; g.fillStyle = fill; for (const q of F) { line(q); g.lineWidth = W; g.stroke(); } thumb(); g.lineWidth = 10.5; g.stroke(); palm(0); g.fill();
    g.save(); palm(0); g.clip(); g.beginPath(); g.ellipse(0, 1, 13.2, 12.6, 0, 0, TAU); g.rect(-30, -30, 60, 60); g.restore();
    g.strokeStyle = shade; g.lineWidth = 3; g.beginPath(); g.arc(-th * 0.6, 1, 10.6, 0.5, 2.3); g.stroke();
    // the lines between the fingers; on a closed hand, the folded fingers and the thumb across them
    g.strokeStyle = C.ink; g.lineWidth = 1.9 / s; g.beginPath();
    for (let k = 0; k < 2; k++) { const a = F[k], b = F[k + 1], u = lerp(0.75, 1, H.fist), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, ex = (lerp(a[0], a[4], u) + lerp(b[0], b[4], u)) / 2, ey = (lerp(a[1], a[5], u) + lerp(b[1], b[5], u)) / 2, sp = Math.abs(H.f[k][0] - H.f[k + 1][0]); if (sp < 0.34 || H.fist > 0.4) { g.moveTo(mx, my + 2 + H.fist * 5); g.lineTo(ex, ey - 1); } }
    g.stroke();
    if (H.fist > 0.35) { thumb(); g.strokeStyle = C.ink; g.lineWidth = 10.5 + ink * 1.8; g.stroke(); g.strokeStyle = fill; g.lineWidth = 10; g.stroke(); }
    g.restore();
  }
  // a shoe; the same outline as ever, turned about its toe or its heel
  function drawShoe(g, F, id, spec, lag = 0) {
    g.save(); g.translate(F.o[0] + F.pv, F.o[1]); g.rotate(F.r * F.sg); g.translate(-F.pv, 0); g.scale(F.sx, 1);
    const q0 = spec.pts.slice(); if (lag) for (let i = 0; i < q0.length; i += 2) if (q0[i] > spec.toeP - 8) q0[i + 1] += lag * (q0[i] - spec.toeP + 8) * 0.03;
    const p = boiled(q0, id), shape = (q) => spline(q, p, true, 0.9);
    cel(g, shape, spec.fill, spec.shade, 3.4, 5);
    if (spec.toe) { g.save(); g.beginPath(); shape(g); g.clip(); g.fillStyle = spec.toe; g.fillRect(spec.toeX, -40, 60, 60); g.restore(); g.beginPath(); shape(g); g.strokeStyle = C.ink; g.lineWidth = 3 * boil.ink; g.stroke(); }
    if (spec.heel) cel(g, (q) => q.rect(-7, -2, 6, 7), spec.shade, null, 2.4);
    g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(spec.hx || 6, spec.hy || -12, 8, 3, -0.1, 0, TAU); g.fill();
    g.restore();
  }
  const SHOE = {
    clown: { toeP: 34, heelP: -14, pts: [-17, -2, -15, -17, 2, -22, 22, -15, 42, -14, 52, -24, 47, -34, 39, -29, 44, -24, 40, -19, 30, 1, 4, 3], fill: C.red, shade: C.redSh, hy: -14 },
    dad: { toeP: 25, heelP: -11, pts: [-13, -1, -12, -13, 2, -16, 17, -12, 29, -9, 34, -3, 30, 2, 2, 3], fill: '#6a4530', shade: '#4b2f20' },
    mom: { toeP: 17, heelP: -7, pts: [-9, -1, -8, -10, 4, -11, 15, -7, 23, -3, 22, 1, 2, 1], fill: C.red, shade: C.redSh, heel: true, hx: 5, hy: -7 },
    kid: { toeP: 18, heelP: -8, pts: [-10, -1, -10, -13, 2, -15, 13, -12, 23, -8, 26, -2, 23, 2, -2, 3], fill: C.white, shade: '#d8cfb8', toe: C.red, toeX: 14, hx: 2, hy: -10 },
  };
  function polyTail(p, u) { const r = []; for (let i = p.length - 2; i >= 0; i -= 2) r.push(p[i], p[i + 1]); const c = polyCut(r, u), o = []; for (let i = c.length - 2; i >= 0; i -= 2) o.push(c[i], c[i + 1]); return o; }

  // ---- faces ----------------------------------------------------------------------------------------------------
  // F(x, y, out) puts a point of the front view on the turned and tipped head: x, y, how squarely we see it, in front?
  function headMap(P, Rx, Ry) {
    const th = P.hdY * HYAW, ph = P.hdP * 0.6, ct = Math.cos(th), st = Math.sin(th), cp = Math.cos(ph), sp = Math.sin(ph);
    const F = (x, y, out = 1) => { const sx = clamp(x / Rx, -0.98, 0.98), sy = clamp(y / Ry, -0.98, 0.98), cz = Math.sqrt(Math.max(0.02, 1 - sx * sx - sy * sy * 0.55)); const X = sx * ct + cz * st, Z = cz * ct - sx * st, Y = sy * cp + Z * sp * 0.9; return [X * Rx * out, Y * Ry * out, clamp(Z, 0.12, 1), Z > -0.05]; };
    F.th = th; F.s = st; F.c = ct; F.ph = ph; return F;
  }
  function drawMouth(g, P, F, M0, lip) {
    const s = P.mS, o = P.mO, w = M0[1] * P.mW * (1 - 0.42 * P.mR), y = M0[0], cx = P.mX * 8, cU = -s * w * 0.36, mid = s * w * 0.24 * (1 - P.mR), A = P.mA * 5;
    const F0 = F; F = (a, b, o) => { const q = F0(a, b, o); q[0] *= 1 - 0.13 * Math.abs(F0.s); return q; }; F.s = F0.s; F.c = F0.c;
    const L = F(cx - w, y + cU + A, 1.02), R = F(cx + w, y + cU - A, 1.02), sc = Math.max(0.35, F.c);
    if (o < 0.06) {
      g.strokeStyle = lip || C.ink; g.lineWidth = lip ? 4.4 : 3.4; const B = F(cx, y + mid * 2.1 - cU * 0.15, 1.06);
      g.beginPath(); g.moveTo(L[0], L[1]); g.quadraticCurveTo(B[0], B[1] * 2 - (L[1] + R[1]) / 2, R[0], R[1]); g.stroke();
      if (Math.abs(s) > 0.3 && !lip) { g.lineWidth = 2.5; g.beginPath(); for (const [q, d] of [[L, -1], [R, 1]]) { if (q[2] < 0.25) continue; g.moveTo(q[0] + d * 3, q[1] - 5); g.quadraticCurveTo(q[0] + d * 6.5, q[1], q[0] + d * 1.5, q[1] + 4); } g.stroke(); }
      return;
    }
    const drop = o * (w * 0.84 + 5 + P.mR * 7), by = y + mid + drop * 1.1 + P.mR * 4;
    const B = F(cx, by, 1.04), bl = F(cx - w * (0.72 + P.mR * 0.25), y + mid * 0.6 + drop * 0.98, 1.03), br = F(cx + w * (0.72 + P.mR * 0.25), y + mid * 0.6 + drop * 0.98, 1.03), tl = F(cx - w * 0.6, y + cU * 0.3 - P.mR * drop * 0.5, 1.04), tr = F(cx + w * 0.6, y + cU * 0.3 - P.mR * drop * 0.5, 1.04), Tp = F(cx, y + mid * 1.2 - P.mR * drop * 0.55 - (1 - Math.abs(s)) * o * 6 * (1 - P.mR), 1.05);
    const shape = (q) => { q.moveTo(L[0], L[1]); q.bezierCurveTo(tl[0], tl[1], lerp(tl[0], Tp[0], 0.6), Tp[1], Tp[0], Tp[1]); q.bezierCurveTo(lerp(tr[0], Tp[0], 0.6), Tp[1], tr[0], tr[1], R[0], R[1]); q.bezierCurveTo(br[0], br[1], lerp(br[0], B[0], 0.35), B[1], B[0], B[1]); q.bezierCurveTo(lerp(bl[0], B[0], 0.35), B[1], bl[0], bl[1], L[0], L[1]); q.closePath(); };
    g.beginPath(); shape(g); g.fillStyle = '#571410'; g.fill();
    g.save(); g.clip(); g.beginPath(); ell(g, B[0] + F.s * 2, B[1] + drop * 0.08, w * 0.6 * sc, drop * (0.46 + 0.1 * P.tg)); g.fillStyle = '#d7685c'; g.fill();
    if (s > 0.25 && P.mR < 0.4) { g.fillStyle = '#fffdf4'; g.beginPath(); g.moveTo(L[0] - 4, L[1] - 3); g.bezierCurveTo(tl[0], tl[1] + 8, lerp(tl[0], Tp[0], 0.6), Tp[1] + 8 + o * 3, Tp[0], Tp[1] + 8 + o * 3); g.bezierCurveTo(lerp(tr[0], Tp[0], 0.6), Tp[1] + 8 + o * 3, tr[0], tr[1] + 8, R[0] + 4, R[1] - 3); g.lineTo(R[0] + 4, R[1] - 30); g.lineTo(L[0] - 4, L[1] - 30); g.closePath(); g.fill(); }
    g.restore();
    g.beginPath(); shape(g); g.strokeStyle = lip || C.ink; g.lineWidth = lip ? 3.8 : 3.2; g.stroke();
    if (s > 0.55) { g.strokeStyle = C.ink; g.lineWidth = 2.5; g.beginPath(); for (const [q, d] of [[L, -1], [R, 1]]) { if (q[2] < 0.25) continue; g.moveTo(q[0] + d * 2.5, q[1] - 6); g.quadraticCurveTo(q[0] + d * 7, q[1] - 1, q[0] + d * 2.5, q[1] + 4); } g.stroke(); }
  }
  // eyes with an upper and a lower lid; E: {sx, y, rx, ry, skin, makeup, lashes}; returns [cx, cy, rx, ry, closed] per eye
  function drawEyes(g, P, F, E) {
    const out = [], order = F.s >= 0 ? [1, -1] : [-1, 1], res = {};
    for (const side of order) {
      const q = F(side * E.sx, E.y, 1.0), n = F(0, E.y)[2], w = clamp(q[2] / 0.92, 0.3, 1.06), rx = E.rx * w * (1 + (P.eS - 1) * 0.5), ry = E.ry * P.eS * (1 + Math.max(0, P.lU - 1) * 0.4), cx = q[0], cy = q[1];
      const wink = side < 0 ? P.wkL : P.wkR, open = clamp(P.lU, 0, 1) * (1 - wink), low = clamp(P.lL + wink * 0.6);
      res[side] = [cx, cy, rx, ry, open < 0.13 || open + (1 - low) < 0.5]; if (!q[3]) continue;
      g.lineCap = 'round';
      if (res[side][4]) {
        const joy = low > 0.25 || P.mS > 0.35, a = P.lA * side * 4;
        g.strokeStyle = C.ink; g.lineWidth = 3.5; g.beginPath();
        if (joy) { g.moveTo(cx - rx * 1.02, cy + 5 - a * 0.4); g.quadraticCurveTo(cx, cy - ry * 0.72, cx + rx * 1.02, cy + 5 + a * 0.4); } else { g.moveTo(cx - rx, cy + 1); g.quadraticCurveTo(cx, cy + 10, cx + rx, cy + 1); }
        g.stroke();
        if (E.lashes) { g.lineWidth = 2.3; g.beginPath(); const ox = cx + side * rx, oy = cy + (joy ? 3 : 1); g.moveTo(ox, oy); g.lineTo(ox + side * 7, oy - 4); g.moveTo(ox - side * 3, oy - 3); g.lineTo(ox + side * 3, oy - 10); g.stroke(); }
        continue;
      }
      g.beginPath(); ell(g, cx, cy, rx, ry); g.fillStyle = '#fffdf4'; g.fill();
      g.save(); g.beginPath(); ell(g, cx, cy, rx, ry); g.clip();
      const pr = Math.min(E.rx * 1.02, E.ry) * 0.48 * P.pu, prx = pr * 0.95 * lerp(1, w, 0.7), px = cx + P.eX * Math.max(1, rx - prx) * 0.92, py = cy + P.eY * (ry - pr * 1.25) * 0.86 + 1.5;
      g.beginPath(); ell(g, px, py, prx, pr * 1.42); g.fillStyle = C.ink; g.fill();
      if (P.sp > 0.05) { g.fillStyle = '#fffdf4'; g.beginPath(); star(g, px - pr * 0.3, py - pr * 0.5, pr * (0.5 + P.sp * 0.45), -Math.PI / 2, 0.38, 4); g.fill(); g.beginPath(); circle(g, px + pr * 0.4, py + pr * 0.55, pr * 0.22); g.fill(); }
      else { g.beginPath(); circle(g, px - pr * 0.3, py - pr * 0.6, pr * 0.34); g.fillStyle = '#fffdf4'; g.fill(); }
      const ang = P.lA * side * ry * 0.34;
      if (open < 1 || P.lA) { const ly = cy - ry + (1 - open) * ry * 2 - (open >= 1 ? 5 : 0); g.fillStyle = E.skin; g.beginPath(); g.moveTo(cx - rx - 5, cy - ry - 6); g.lineTo(cx + rx + 5, cy - ry - 6); g.lineTo(cx + rx + 5, ly - ang); g.quadraticCurveTo(cx, ly + 3 - Math.min(3, ry * 0.1), cx - rx - 5, ly + ang); g.closePath(); g.fill(); g.strokeStyle = C.ink; g.lineWidth = 3.2; g.beginPath(); g.moveTo(cx + rx + 5, ly - ang); g.quadraticCurveTo(cx, ly + 3, cx - rx - 5, ly + ang); g.stroke(); }
      if (low > 0.03) { const ly = cy + ry - low * ry * 1.05; g.fillStyle = E.skin; g.beginPath(); g.moveTo(cx - rx - 5, cy + ry + 6); g.lineTo(cx - rx - 5, ly + 5); g.quadraticCurveTo(cx, ly - 7 * low - 1, cx + rx + 5, ly + 5); g.lineTo(cx + rx + 5, cy + ry + 6); g.closePath(); g.fill(); g.strokeStyle = C.ink; g.lineWidth = 2.4; g.beginPath(); g.moveTo(cx - rx - 5, ly + 5); g.quadraticCurveTo(cx, ly - 7 * low - 1, cx + rx + 5, ly + 5); g.stroke(); }
      g.restore();
      g.beginPath(); ell(g, cx, cy, rx, ry); g.strokeStyle = C.ink; g.lineWidth = 2.8; g.stroke();
      if (E.makeup) { g.strokeStyle = C.ink; g.lineWidth = 2.6; g.beginPath(); g.moveTo(cx, cy - ry - 3); g.lineTo(cx, cy - ry - 11); g.moveTo(cx, cy + ry + 3); g.lineTo(cx, cy + ry + 10); g.stroke(); }
      if (E.lashes) {
        const ly = cy - ry + (1 - open) * ry * 2; g.strokeStyle = C.ink; g.lineWidth = 2.4; g.beginPath();
        for (const k of [0.5, 0.85, 1.15]) { const a = -Math.PI / 2 + side * k, x = cx + Math.cos(a) * rx, y = Math.max(ly, cy + Math.sin(a) * ry); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 6 + side * 2, y + Math.sin(a) * 6 - 2); } g.stroke();
      }
    }
    out.push(res[-1], res[1]); return out;
  }
  function drawBrows(g, P, F, eyes, col, lw) {
    g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round';
    for (const side of [-1, 1]) { const e = eyes[side < 0 ? 0 : 1]; if (e[2] < 3) continue; const y = e[1] - e[3] * (e[4] ? 0.55 : 0.9) - 8 - (P.bH + side * P.bS) * 8, a = P.bA * 7 * side, w = e[2] * 0.9; g.beginPath(); g.moveTo(e[0] - w, y + a); g.quadraticCurveTo(e[0], y - 5.5, e[0] + w, y - a); g.stroke(); }
  }
  function drawSweat(g, P, t) { if (P.sw > 0.02) for (let k = 0; k < 2; k++) { const q = (t * 1.7 + k * 0.5) % 1, x = -58 - q * 20 - k * 8, y = -34 - q * 16 + q * q * 50; g.globalAlpha = P.sw * (1 - q); cel(g, (p) => { p.moveTo(x, y - 9); p.quadraticCurveTo(x + 8, y + 3, x, y + 7); p.quadraticCurveTo(x - 8, y + 3, x, y - 9); p.closePath(); }, '#cfe6e2', null, 2.2); g.globalAlpha = 1; } }
  // the outline of the face: the jaw drops with the mouth, cheeks rise and fill with a smile, the far cheek shows as it turns
  function faceLine(P, F, pts, id) {
    const s = F.s, jaw = P.mO * (9 + P.mR * 5), puff = P.ck * 5 + Math.max(0, P.mS) * P.lL * 3.5;
    return boiled(pts.map((v, i) => { const odd = i % 2, x = odd ? pts[i - 1] : v, y = odd ? v : pts[i + 1]; if (odd) return v + (y > 15 ? jaw * sstep(15, 48, y) : 0) + F.ph * (y < 0 ? 2 : 5); const far = Math.sign(x) === Math.sign(s) ? Math.abs(s) : 0, side = Math.sign(x); return x * (1 - far * 0.1 * sstep(25, -12, y)) + side * (y > 0 && y < 40 ? puff + far * 2 : 0) + s * (y > 30 ? 9 : 4.5); }), id);
  }
  // hats (origin = the middle of the brim)
  function drawCone(g, bend, sq, id) {
    const hw = 31, h = 66 * sq, tx = -6 + bend[0], ty = -h + bend[1] * 0.6;
    const cone = (q, j) => { q.moveTo(j(-hw, id), j(0, id + 1)); q.quadraticCurveTo(j(-hw * 0.5 + bend[0] * 0.35, id + 2), -h * 0.55, tx, ty); q.quadraticCurveTo(j(hw * 0.5 + bend[0] * 0.35, id + 3), -h * 0.55, j(hw, id + 4), j(0, id + 5)); q.quadraticCurveTo(0, 13 / sq, -hw, 0); q.closePath(); };
    cel(g, (q) => cone(q, jit), C.red, C.redSh, 3.4, 6);
    g.save(); g.beginPath(); cone(g, (v) => v); g.clip(); g.fillStyle = C.cream; for (const [dx, dy, r] of [[-9, -20, 5.5], [10, -30, 5], [-2, -43, 4]]) { g.beginPath(); circle(g, dx + bend[0] * (-dy / h) * 0.5, dy * sq, r); g.fill(); } g.restore();
    cel(g, (q) => { q.moveTo(-hw - 3, -2); q.quadraticCurveTo(0, 15 / sq, hw + 3, -2); q.quadraticCurveTo(0, 5, -hw - 3, -2); q.closePath(); }, C.cream, C.creamSh, 3, 3);
    cel(g, (q) => circle(q, tx + bend[0] * 0.5, ty - 5 + bend[1] * 0.3, 11.5), C.cream, C.creamSh, 3.2, 4);
  }
  const HATC = ['#8a6a45', '#6b5033'];
  function drawPie(g, sq, sc = 1) {
    g.save(); g.scale(sc, sc);
    cel(g, (q) => { ell(q, 0, 0, 52, 11); }, HATC[0], HATC[1], 3.2, 4);
    const crown = (q) => { q.moveTo(-34, -2); q.lineTo(-31, -30 * sq); q.quadraticCurveTo(0, -38 * sq, 31, -30 * sq); q.lineTo(34, -2); q.quadraticCurveTo(0, 6, -34, -2); q.closePath(); };
    cel(g, crown, HATC[0], HATC[1], 3.2, 6);
    g.save(); g.beginPath(); crown(g); g.clip(); g.fillStyle = C.red; g.fillRect(-40, -12 * sq, 80, 9 * sq); g.restore();
    g.strokeStyle = C.ink; g.lineWidth = 2.4; g.beginPath(); g.moveTo(-26, -29 * sq); g.quadraticCurveTo(0, -24 * sq, 26, -29 * sq); g.stroke(); g.restore();
  }
  // where the hat sits on the head, in the character's space: [x, y, angle]; brim point `gx` of it
  function hatHome(act) {
    const { P, K, A } = act, H = A.st.hatAt, th = P.hdY * HYAW, x = (H[0] * Math.cos(th) + Math.sin(th) * 5) / Math.sqrt(P.hS), y = (H[1] + P.hdP * 9) * P.hS - P.htY, a = K.ha, c = Math.cos(a), s = Math.sin(a);
    return [K.headC[0] + x * c - y * s, K.headC[1] + x * s + y * c, a + H[2] * Math.cos(th) + Math.sin(th) * 0.05 + P.htT];
  }
  const brimPt = (h, gx) => [h[0] + Math.cos(h[2]) * gx + Math.sin(h[2]) * 2, h[1] + Math.sin(h[2]) * gx - Math.cos(h[2]) * 2];
  function drawHatItem(g, act) {
    const { P, K, A, d: D } = act, h = hatHome(act), i = A.hatHand ?? 1, gx = (A.gx ?? A.st.brim) * 1;
    let [x, y, a] = h;
    if (P.htH > 0) { const k = P.htH, arm = K.arm[i], ang = lerp(h[2], P.htR, k), q = brimPt([0, 0, ang], gx); x = lerp(x, arm.palm[0] - q[0], k); y = lerp(y, arm.palm[1] - q[1], k); a = ang; }
    act.hatW = [x, y, a];
    g.save(); g.translate(x, y); g.rotate(a);
    if (A.st.cone) { const q = P.htH > 0.5 ? [clamp(-D.hand[0] * 0.6, -28, 28), 0] : [clamp(-D.head[0] * 1.0, -34, 34), clamp(-D.head[1] * 0.8, -24, 24)]; drawCone(g, q, P.htS, 500); } else drawPie(g, P.htS);
    g.restore();
  }

  // arms and legs as they are drawn: the solved bones, an easy bend at the joint
  const limb = (a, j, b, id, round = 0.34) => { const r = ARM.round; ARM.round = round; const p = armPoly(boiled([a[0], a[1], j[0], j[1], b[0], b[1]], id)); ARM.round = r; return p; };
  function thumbSide(arm, P, K, i) {
    const o = i ? P.tR : P.tL; if (o) return o;
    // the thumb is on the upper side of a level hand; on a hanging or a raised hand it is towards the body
    const d = arm.hd, n = [-d[1], d[0]], s = i ? 1 : -1, inx = -s * Math.cos(K.tc) + Math.sin(K.tc) * (d[1] > 0 ? 1 : -0.4);
    return n[1] * -1.1 + n[0] * inx * 0.9 > 0 ? 1 : -1;
  }
  function armItem(act, i, paint) {
    const { P, K, A } = act, arm = K.arm[i], R = A.st.rig, st = A.st, o = i ? P.oR : P.oL, h = i ? P.ohR : P.ohL;
    const back = o === 1 || (o === 0 && arm.S[2] < -R.sh * 0.3 && arm.palm[2] < R.sh * 0.5), z = o === 3 ? 30 : back ? -40 : 10 + (arm.S[2] > 0 ? 1 : 0);
    const hp = handPose(act, i), sz = R.hand * (1 + clamp(arm.palm[2] / R.armLen, -1, 1) * 0.1), th = thumbSide(arm, P, K, i), rot = Math.atan2(arm.hd[0], -arm.hd[1]), hcol = st.glove || st.skin;
    const hand = (g) => drawHand(g, arm.palm[0], arm.palm[1], rot, hp, th, hcol[0], hcol[1], sz);
    const out = [{ z, part: i ? 'armR' : 'armL', f: (g) => { paint(g, arm, i); if (!h) hand(g); } }];
    if (h) out.push({ z: h === 3 ? 34 : h === 2 ? 12 : -41, part: i ? 'handR' : 'handL', f: hand });
    return out;
  }

  // ---- the clown -----------------------------------------------------------------------------------------------
  function clownItems(act) {
    const { P, K, d: D, A } = act, R = A.st.rig, items = [];
    const leg = (i) => {
      const F = K.leg[i], col = i ? [C.red, C.redSh] : [C.cream, C.creamSh];
      return (g) => {
        const p = limb(F.H, F.knee, F.ankle, 100 + i * 40, 0.62); hosePoly(g, p, 23, col[0], col[1]);
        drawShoe(g, F, 180 + i * 20, SHOE.clown, clamp(-D.foot[i] * 1.0, -16, 20));
        const a = F.ankle, k = [p[p.length - 4], p[p.length - 3]], an = Math.atan2(a[1] - k[1], a[0] - k[0]) - Q90;
        g.save(); g.translate(a[0], a[1] + 1); g.rotate(clamp(an, -0.9, 0.9)); cel(g, (q) => { const c = boiled([-15, -5, -8, 4, 0, -3, 8, 4, 15, -5, 9, -12, -9, -12], 120 + i * 40); q.moveTo(c[0], c[1]); for (let n = 2; n < c.length; n += 2) q.lineTo(c[n], c[n + 1]); q.closePath(); }, C.cream, C.creamSh, 2.8, 3); g.restore();
      };
    };
    const near = K.tp >= 0 ? 0 : 1; items.push({ z: -30, part: 'legs', f: leg(1 - near) }, { z: -20, part: 'legs', f: leg(near) });
    items.push({ z: 0, part: 'body', f: (g) => {
      const n = 7, Lp = [], Rp = [], Mp = [];
      for (let i = 0; i < n; i++) { const u = i / (n - 1), c = K.sp(u), m = K.nm(u), h = K.half(u), q = K.front(u, 0); Lp.push(c[0] - m[0] * h[0], c[1] - m[1] * h[0]); Rp.push(c[0] + m[0] * h[1], c[1] + m[1] * h[1]); Mp.push(q[0], q[1]); }
      const ol = Lp.slice(); for (let i = n - 1; i >= 0; i--) ol.push(Rp[i * 2], Rp[i * 2 + 1]);
      const ob = boiled(ol, 300), body = (q) => spline(q, ob, true, 0.85);
      cel(g, body, C.cream, C.creamSh, 3.6, 7);
      g.save(); g.beginPath(); body(g); g.clip();
      g.beginPath(); g.moveTo(Mp[0], Mp[1] + 30); for (let i = 0; i < n; i++) g.lineTo(Mp[i * 2], Mp[i * 2 + 1]); const t = K.top, nn = K.nm(1), n0 = K.nm(0); g.lineTo(Mp[n * 2 - 2] + (t[0] - K.sp(0.8)[0]), Mp[n * 2 - 1] - 30); g.lineTo(t[0] + nn[0] * 140, t[1] + nn[1] * 140 - 30); g.lineTo(K.hip[0] + n0[0] * 140, K.hip[1] + n0[1] * 140 + 30); g.closePath(); g.fillStyle = C.red; g.fill();
      g.beginPath(); for (let i = 0; i < n; i++) { const x = Rp[i * 2] - 9 * K.wf, y = Rp[i * 2 + 1]; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.lineTo(Rp[n * 2 - 2] + 80, Rp[n * 2 - 1]); g.lineTo(Rp[0] + 80, Rp[1] + 20); g.closePath(); g.fillStyle = C.redSh; g.fill();
      g.strokeStyle = C.ink; g.lineWidth = 2.4 * boil.ink; g.beginPath(); for (let i = 0; i < n; i++) i ? g.lineTo(Mp[i * 2], Mp[i * 2 + 1]) : g.moveTo(Mp[0], Mp[1]); g.stroke(); g.restore();
      for (const u of [0.24, 0.47, 0.7]) { const c = K.front(u, 0), w = Math.max(0.45, Math.cos(K.yaw(u))); cel(g, (q) => ell(q, jit(c[0], 330 + u), jit(c[1], 331 + u), 7.2 * K.wf * w, 7.2 * K.wf), C.cream, C.creamSh, 2.6, 2.5); }
      // the hem: points of cloth that trail the hips and flare when he drops
      const hx = D.hip[0], hy = D.hip[1], h0 = K.half(0.06), m0 = K.nm(0.02), c0 = K.sp(0.07), drop = 30 + clamp(-hy * 0.35, -10, 16), pts = [], nz = 6, at = (u, v) => { const w = lerp(-h0[0] - 6, h0[1] + 6, u); return [c0[0] + m0[0] * w - m0[1] * v, c0[1] + m0[1] * w + m0[0] * v]; };
      { const q = at(0, -6); pts.push(q[0], q[1]); }
      for (let k = 0; k <= nz * 2; k++) { const u = k / (nz * 2), tip = k % 2 === 1, q = at(u, tip ? drop : drop * 0.38); pts.push(jit(q[0] + (tip ? hx * 0.75 : hx * 0.25) + (tip ? (u - 0.5) * clamp(hy * 0.5, -6, 14) : 0), 360 + k), jit(q[1], 380 + k)); }
      { const q = at(1, -6); pts.push(q[0], q[1]); }
      const hem = (q) => { q.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) q.lineTo(pts[i], pts[i + 1]); q.closePath(); }, mid = K.front(0.05, 0), ang = Math.atan2(m0[1], m0[0]);
      cel(g, hem, C.red, C.redSh, 3.2, 4);
      g.save(); g.beginPath(); hem(g); g.clip(); g.translate(mid[0] + hx * 0.3, mid[1]); g.rotate(ang); g.fillStyle = C.cream; g.fillRect(0, -40, 220, 120); g.fillStyle = C.creamSh; g.fillRect(h0[1] - (mid[0] - c0[0]) - 12, -40, 200, 120); g.restore();
      g.beginPath(); hem(g); g.strokeStyle = C.ink; g.lineWidth = 3.2 * boil.ink; g.stroke();
    } });
    const hatFree = P.htH > 0.001;
    items.push({ z: 20, part: 'head', f: (g) => {
      const hd = D.head, F = headMap(P, 57, 60), s = F.s, hw = 1 / Math.sqrt(P.hS);
      g.save(); g.translate(K.headC[0], K.headC[1]); g.rotate(K.ha); g.scale(hw, P.hS);
      g.save(); g.translate(-hd[0] * 0.25 - s * 3, 44 / P.hS + 5 - P.hdP * 3); g.rotate(clamp(-hd[0] * 0.006, -0.2, 0.2) - K.ha * 0.6);
      cel(g, (q) => { for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU, x = Math.cos(a) * 39, y = Math.sin(a) * 11; q.moveTo(x + 13, y); q.ellipse(jit(x, 400 + k), jit(y, 410 + k), 13, 9.5, 0, 0, TAU); } }, C.cream, C.creamSh, 3, 3); g.restore();
      const tuft = (side) => {
        const a = side * 1.42 + F.th * 0.8, ox = Math.sin(a) * 51 - hd[0] * 0.5, near = Math.cos(a), oy = -4 - hd[1] * 0.4 - P.hr * 16 + F.ph * 4, sc = (1 + near * 0.12) * (1 + P.hr * 0.12), dr = Math.sign(ox) || side;
        const lumps = [[0, 0, 21], [-13 * side, -17, 16], [-17 * side, 9, 15], [-3 * side, 23, 13], [9 * side, -21, 13], [16 * side, 2, 12]].map(([x, y, r], i) => [ox + (x - hd[0] * 0.12 * (i % 3)) * sc * (1 - Math.max(0, near) * 0.25) + dr * P.hr * (i % 2 ? 9 : 3), oy + (y - P.hr * (y < 0 ? 16 : -2)) * sc, r * sc * (1 - P.hr * 0.15), i]);
        cel(g, (q) => { for (const [x, y, r, i] of lumps) circle(q, jit(x, 430 + side * 9 + i), jit(y, 440 + side * 9 + i), r); }, C.orange, C.orangeSh, 3.2, 5); return near;
      };
      const front = [-1, 1].filter((q) => Math.cos(q * 1.42 + F.th * 0.8) > 0.3); for (const q of [-1, 1]) if (!front.includes(q)) tuft(q);
      const face = faceLine(P, F, [-50, -8, -45, -36, -23, -52, 0, -55, 23, -52, 45, -36, 50, -8, 47, 19, 31, 42, 0, 50, -31, 42, -47, 19], 460);
      cel(g, (q) => spline(q, face, true, 0.9), SKIN, SKIN_SH, 3.6, 7);
      g.save(); g.beginPath(); spline(g, face, true, 0.9); g.clip(); g.fillStyle = 'rgba(233,150,138,.6)'; for (const q of [-1, 1]) { const c = F(q * 33, 19 - Math.max(0, P.mS) * 2 - P.lL * 4); if (!c[3]) continue; g.beginPath(); ell(g, c[0], c[1], (10.5 + P.bl * 3) * Math.max(0.4, c[2] * 1.1), 10.5 + P.bl * 3); g.fill(); }
      drawMouth(g, P, F, [29, 25]); g.restore();
      cel(g, (q) => { for (const [x, r, k] of [[-25, 12, 0], [-8, 13, 1], [10, 13, 2], [27, 11, 3]]) circle(q, jit(x * (1 - Math.abs(s) * 0.12) + s * 8 - hd[0] * 0.15, 470 + k), jit(-50 + F.ph * 8 - P.hr * 9 * (k % 2 ? 1.4 : 0.8), 480 + k), r * (1 + P.hr * 0.2)); }, C.orange, C.orangeSh, 3, 4);
      const eyes = drawEyes(g, P, F, { sx: 21, y: -10, rx: 14.5, ry: 21, skin: SKIN, makeup: true }); drawBrows(g, P, F, eyes, C.ink, 4.6);
      const no = F(0, 10, 1.2); cel(g, (q) => circle(q, no[0], no[1], 10.4), C.red, C.redSh, 3, 3.5); g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); circle(g, no[0] - 3.5, no[1] - 3.5, 2.6); g.fill();
      for (const q of front) tuft(q);
      drawSweat(g, P, act.t); g.restore();
      if (!hatFree) drawHatItem(g, act);
    } });
    if (hatFree) items.push({ z: P.htH > 0.5 ? 31 : 21, part: 'hat', f: (g) => drawHatItem(g, act) });
    const sleeve = (g, arm, i) => {
      const p = limb(arm.S, arm.J, arm.E, 600 + i * 100, 0.5); hosePoly(g, p, 21, C.cream, C.creamSh);
      g.save(); g.translate(arm.E[0] - arm.fore[0] * 8, arm.E[1] - arm.fore[1] * 8); g.rotate(Math.atan2(arm.fore[1], arm.fore[0]));
      cel(g, (q) => { const c = boiled([-9, -15, 3, -19, -1, -10, 6, -5, 0, 0, 6, 5, -1, 10, 3, 19, -9, 15], 630 + i * 100); q.moveTo(c[0], c[1]); for (let n = 2; n < c.length; n += 2) q.lineTo(c[n], c[n + 1]); q.closePath(); }, C.red, C.redSh, 2.8, 3); g.restore();
    };
    items.push(...armItem(act, 0, sleeve), ...armItem(act, 1, sleeve)); return items;
  }

  // ---- people --------------------------------------------------------------------------------------------------
  function personItems(act) {
    const { P, K, A } = act, st = A.st, R = st.rig, items = [], L = st.legs;
    const leg = (i) => (g) => {
      const F = K.leg[i], p = limb(F.H, F.knee, F.ankle, 100 + i * 40, 0.4);
      hosePoly(g, p, R.legW, L.fill, L.shade);
      if (L.sock) hosePoly(g, polyTail(p, 0.2), R.legW + 1, L.sock, null);
      if (L.cuff) { const q = polyTail(p, 0.1), n = q.length, dx = q[n - 2] - q[0], dy = q[n - 1] - q[1], l = Math.hypot(dx, dy) || 1, w = R.legW / 2 + 2.5; g.save(); g.translate(q[n - 2], q[n - 1] + 3); g.rotate(Math.atan2(dy, dx) - Q90); cel(g, (c) => { c.moveTo(-w, -7); c.quadraticCurveTo(0, -4, w, -7); c.lineTo(w, 2); c.quadraticCurveTo(0, 6, -w, 2); c.closePath(); }, L.cuff, null, 2.8); g.restore(); }
      if (L.shorts) hosePoly(g, polyCut(p, L.shorts.len), R.legW + L.shorts.extra, L.shorts.fill, L.shorts.shade);
      drawShoe(g, F, 180 + i * 20, st.shoe);
    };
    const near = K.tp >= 0 ? 0 : 1; items.push({ z: -30, part: 'legs', f: leg(1 - near) }, { z: -20, part: 'legs', f: leg(near) });
    items.push({ z: 0, part: 'body', f: (g) => {
      const n = 7, Lp = [], Rp = []; for (let i = 0; i < n; i++) { const u = i / (n - 1), c = K.sp(u), m = K.nm(u), h = K.half(u); Lp.push(c[0] - m[0] * h[0], c[1] - m[1] * h[0]); Rp.push(c[0] + m[0] * h[1], c[1] + m[1] * h[1]); }
      const ol = Lp.slice(); for (let i = n - 1; i >= 0; i--) ol.push(Rp[i * 2], Rp[i * 2 + 1]);
      const ob = boiled(ol, 300), body = (q) => spline(q, ob, true, 0.85);
      hose(g, [K.top[0], K.top[1] + 6, (K.top[0] + K.headC[0]) / 2, (K.top[1] + K.headC[1]) / 2 + 8, K.headC[0], K.headC[1] + 20], R.neckW, st.skin[0], st.skin[1]);
      cel(g, body, st.torso.fill, st.torso.shade, 3.4, 7);
      g.save(); g.beginPath(); body(g); g.clip(); st.torso.pattern?.(g, K, act, Lp, Rp); g.restore();
      g.beginPath(); body(g); g.strokeStyle = C.ink; g.lineWidth = 3.4 * boil.ink; g.stroke();
      st.torso.over?.(g, K, act);
    } });
    if (st.skirt) items.push({ z: 5, part: 'body', f: (g) => st.skirt(g, K, act) });
    items.push({ z: 20, part: 'head', f: (g) => st.head(g, act) });
    if (st.hatAt && P.hat > 0.5 && !st.cone) items.push({ z: P.htH > 0.5 ? 31 : 21, part: 'head', f: (g) => drawHatItem(g, act) });
    const paint = (g, arm, i) => {
      const p = limb(arm.S, arm.J, arm.E, 600 + i * 100), a = st.arms; hosePoly(g, p, R.armW, a.fill, a.shade);
      if (a.sleeve) hosePoly(g, polyCut(p, a.sleeve.len), R.armW + a.sleeve.extra, a.sleeve.fill, a.sleeve.shade);
      if (a.puff) cel(g, (q) => ell(q, arm.S[0], arm.S[1] + 3, R.armW * 1.05, R.armW * 0.85, 0), a.puff[0], a.puff[1], 3, 3);
    };
    items.push(...armItem(act, 0, paint), ...armItem(act, 1, paint)); return items;
  }

  function personHead(g, act, H) {
    const { P, K, d: D, A } = act, st = A.st, hd = D.head, F = headMap(P, H.rx, 60), hw = 1 / Math.sqrt(P.hS);
    g.save(); g.translate(K.headC[0], K.headC[1]); g.rotate(K.ha); g.scale(hw * H.size, P.hS * H.size);
    const ear = (side) => { const a = side * 1.5 + F.th * 0.85; return [Math.sin(a) * 50, Math.cos(a)]; };
    H.back?.(g, F, hd, P, act);
    const drawEar = (side) => { const [x, n] = ear(side), w = lerp(0.85, 0.95, clamp(n)); cel(g, (q) => ell(q, x, H.ears[0] + F.ph * -6, H.ears[1] * w, H.ears[1] * 1.28), st.skin[0], st.skin[1], 3, 3); if (n > 0.25) { g.strokeStyle = HSKIN_SH; g.lineWidth = 2.4; g.beginPath(); g.arc(x, H.ears[0] - F.ph * 6, H.ears[1] * 0.5, -1.9, 1.5); g.stroke(); } };
    if (H.ears) for (const q of [-1, 1]) if (ear(q)[1] < 0.3) drawEar(q);
    const face = faceLine(P, F, H.face, 460); cel(g, (q) => spline(q, face, true, 0.9), st.skin[0], st.skin[1], 3.6, 7);
    g.save(); g.beginPath(); spline(g, face, true, 0.9); g.clip();
    for (const q of [-1, 1]) { const c = F(q * 30, H.eye.y + 28 - Math.max(0, P.mS) * 2 - P.lL * 4); if (!c[3]) continue; g.fillStyle = H.cheeks; g.beginPath(); ell(g, c[0], c[1], (9 + P.bl * 4) * Math.max(0.4, c[2] * 1.1), 9 + P.bl * 4); g.fill(); if (H.freckles) { g.fillStyle = 'rgba(150,80,50,.55)'; for (let k = 0; k < 3; k++) { const f = F(q * (24 + k * 6), H.eye.y + 22 + (k % 2) * 4); g.beginPath(); circle(g, f[0], f[1], 1.7); g.fill(); } } }
    drawMouth(g, P, F, H.mouth, H.mouth[2]); g.restore();
    // the hair at the back of the head comes into view as it turns away
    if (Math.abs(F.s) > 0.12 && H.nape) { const q = -Math.sign(F.s), k = sstep(0.12, 0.6, Math.abs(F.s)), e = Math.abs(ear(q)[0]) * (ear(q)[1] > 0 ? 1 : 1.1), w = H.rx - 2, b = H.nape[1], col = H.nape[0], y = F.ph * 5; g.save(); g.beginPath(); spline(g, face, true, 0.9); g.clip(); const X = (v) => q * v; cel(g, (c) => { c.moveTo(X(lerp(w + 14, e - 12, k)), -62); c.quadraticCurveTo(X(lerp(w + 14, e - 16, k)), -20 + y, X(lerp(w + 14, e - 5, k)), -12 + y); c.quadraticCurveTo(X(lerp(w + 14, e + 14, k)), 4 + y, X(lerp(w + 14, e + 6, k)), b + y); c.quadraticCurveTo(X(w), b + 10 + y, X(w + 16), b - 8 + y); c.lineTo(X(w + 16), -66); c.closePath(); }, col[0], col[1], 3, 3); g.restore(); g.beginPath(); spline(g, face, true, 0.9); g.strokeStyle = C.ink; g.lineWidth = 3.6 * boil.ink; g.stroke(); }
    H.front?.(g, F, hd, P, act);
    if (H.ears) for (const q of [-1, 1]) if (ear(q)[1] >= 0.3) drawEar(q);
    const eyes = drawEyes(g, P, F, Object.assign({ skin: st.skin[0] }, H.eye)); drawBrows(g, P, F, eyes, H.brow[0], H.brow[1]);
    H.nose(g, F, P); H.extra?.(g, F, P, hd, act); drawSweat(g, P, act.t); g.restore();
  }
  // hair that turns with the head: the near side slides in, the far side goes round the back
  const hairX = (F, x, d = 9) => x * (1 - Math.abs(F.s) * 0.06) + F.s * (x * F.s < 0 ? d * 1.5 : d * 0.7);
  const DAD_HAIR = ['#5e3d27', '#45291a'];
  const dadHead = (g, act) => personHead(g, act, {
    size: 1.0, rx: 54, nape: [DAD_HAIR, 20], face: [-50, -10, -47, -38, -27, -54, 0, -57, 27, -54, 47, -38, 50, -10, 50, 18, 38, 42, 0, 52, -38, 42, -50, 18],
    eye: { sx: 19, y: -12, rx: 10.5, ry: 14 }, mouth: [33, 19], ears: [-2, 11], brow: [DAD_HAIR[1], 5.2], cheeks: 'rgba(226,128,104,.42)',
    front: (g, F) => { const y = F.ph * 7; cel(g, (q) => spline(q, [-50, -6, -50, -36, -32, -56, 0, -60, 30, -56, 48, -38, 49, -14, 40, -34, 18, -42, -6, -44, -26, -40, -42, -26].map((v, i, a) => (i % 2 ? v + (v > -45 ? y : y * 0.3) : hairX(F, v))), true, 0.8), DAD_HAIR[0], DAD_HAIR[1], 3, 4); },
    nose: (g, F) => { const n = F(0, 9, 1.2); cel(g, (q) => ell(q, n[0], n[1], 12, 10), '#eab08f', '#cf8e6c', 3, 3.5); g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); circle(g, n[0] - 4, n[1] - 4, 2.6); g.fill(); },
    extra: (g, F, P) => { const n = F(0, 22, 1.14), w = Math.max(0.62, F.c), up = -P.mO * 1.5 - Math.max(0, P.mS) * 1; cel(g, (q) => { const x = n[0], y = n[1] + up, a = x - 17 * w - F.s * 2, b = x + 17 * w - F.s * 2; q.moveTo(a, y + 1); q.quadraticCurveTo(x - 8 * w, y - 9, x, y - 3); q.quadraticCurveTo(x + 8 * w, y - 9, b, y + 1); q.quadraticCurveTo(x + 4 * w, y + 6, x, y + 2); q.quadraticCurveTo(x - 4 * w, y + 6, a, y + 1); q.closePath(); }, DAD_HAIR[0], null, 2.6); },
  });
  const MOM_HAIR = ['#6b2f22', '#4e1f16'];
  const momHead = (g, act) => personHead(g, act, {
    size: 0.95, rx: 49, nape: [MOM_HAIR, 34], face: [-44, -10, -41, -36, -24, -52, 0, -55, 24, -52, 41, -36, 44, -10, 42, 16, 28, 38, 0, 47, -28, 38, -42, 16],
    eye: { sx: 18, y: -10, rx: 11, ry: 15, lashes: true }, mouth: [28, 13, '#b8352a'], ears: null, brow: [MOM_HAIR[1], 3.4], cheeks: 'rgba(233,130,118,.5)',
    back: (g, F, hd) => { const lx = -hd[0] * 0.7, ly = -hd[1] * 0.5; cel(g, (q) => { for (const [x, y, r, k] of [[-44, 14, 17, 0], [-40, 36, 15, 1], [-24, 46, 13, 2], [44, 14, 17, 3], [40, 36, 15, 4], [24, 46, 13, 5], [0, 40, 22, 6]]) circle(q, jit(x * (1 - Math.abs(F.s) * 0.12) + lx * (y / 46) - F.s * 13, 820 + k), jit(y + ly * (y / 46) - F.ph * 4, 830 + k), r); }, MOM_HAIR[0], MOM_HAIR[1], 3, 5); },
    front: (g, F, hd) => {
      const y = F.ph * 6, hx = (v) => hairX(F, v, 9);
      cel(g, (q) => spline(q, [-46, 4, -47, -30, -30, -54, 0, -60, 30, -54, 47, -30, 46, 4, 38, -20, 22, -36, 0, -38, -22, -36, -38, -20].map((v, i) => (i % 2 ? v + (v > -45 ? y : y * 0.3) : hx(v))), true, 0.8), MOM_HAIR[0], MOM_HAIR[1], 3, 4);
      for (const q of [-1, 1]) cel(g, (c) => circle(c, hx(q * 21) - hd[0] * 0.15, -52 - hd[1] * 0.12 + y * 0.5, 15), MOM_HAIR[0], MOM_HAIR[1], 3, 4);
      g.strokeStyle = MOM_HAIR[1]; g.lineWidth = 2; g.beginPath(); for (const q of [-1, 1]) { const x = hx(q * 21) - hd[0] * 0.15, v = -52 - hd[1] * 0.12 + y * 0.5; g.moveTo(x + 6, v); g.arc(x, v, 6, 0, Math.PI * 1.4); } g.stroke();
      cel(g, (q) => { const x = hx(34), v = -42 + y; q.moveTo(x, v); q.lineTo(x + 11, v - 9); q.lineTo(x + 12, v + 7); q.closePath(); q.moveTo(x, v); q.lineTo(x - 9, v - 11); q.lineTo(x - 11, v + 5); q.closePath(); }, C.red, C.redSh, 2.4, 2);
    },
    nose: (g, F) => { const n = F(0, 7, 1.12), d = F.s < -0.05 ? -1 : 1, k = Math.abs(F.s); g.lineCap = 'round'; const q = (c) => { c.moveTo(n[0] - 5 * d * (1 + k), n[1] - 9); c.quadraticCurveTo(n[0] + 7 * d, n[1] + 1, n[0] + (3 - k) * d, n[1] + 4); c.quadraticCurveTo(n[0], n[1] + 7, n[0] - 4 * d, n[1] + 5); }; g.beginPath(); q(g); g.fillStyle = HSKIN; g.fill(); g.strokeStyle = C.ink; g.lineWidth = 2.6; g.stroke(); },
    extra: (g, F) => { const a = -1.3 + F.th * 0.9; if (Math.cos(a) > -0.1) { g.beginPath(); circle(g, Math.sin(a) * 43, 17, 4); g.fillStyle = C.white; g.fill(); g.strokeStyle = C.ink; g.lineWidth = 1.6; g.stroke(); } },
  });
  const KID_HAIR = ['#9a6334', '#764822'];
  const kidHead = (g, act, girl) => personHead(g, act, {
    size: 1.0, rx: 56, nape: [act.A.st.hair || KID_HAIR, 22], face: [-52, -6, -48, -34, -28, -52, 0, -56, 28, -52, 48, -34, 52, -6, 49, 20, 34, 42, 0, 50, -34, 42, -49, 20],
    eye: { sx: 21, y: -6, rx: 14, ry: 19, lashes: !!girl }, mouth: [28, 17], ears: girl ? null : [2, 11], brow: [KID_HAIR[1], 4], cheeks: 'rgba(233,130,118,.55)', freckles: !girl,
    back: girl ? (g, F, hd) => { for (const q of [-1, 1]) cel(g, (c) => { const x = q * 52 - hd[0] * 0.6 - F.s * 8, y = 4 - hd[1] * 0.4; c.moveTo(q * 40, -20); c.quadraticCurveTo(x + q * 18, y - 10, x + q * 8, y + 30); c.quadraticCurveTo(x - q * 6, y + 10, q * 38, -6); c.closePath(); }, act.A.st.hair[0], act.A.st.hair[1], 3, 4); } : null,
    front: (g, F, hd, P, act) => {
      const H = act.A.st.hair || KID_HAIR, y = F.ph * 7, hx = (v) => hairX(F, v, 8);
      cel(g, (q) => spline(q, [-52, -6, -50, -36, -30, -58, 0, -62, 30, -58, 50, -36, 51, -10, 42, -26, 30, -30, 20, -24, 10, -34, -4, -28, -16, -36, -30, -28, -44, -22].map((v, i) => (i % 2 ? v + (v > -45 ? y : y * 0.3) : hx(v))), true, 0.75), H[0], H[1], 3, 4);
      if (!girl) {
        const bx = 4 + F.s * 4, by = -60 + y * 0.3, lag = [-hd[0] * 0.9, -hd[1] * 0.6], up = P.hr; g.strokeStyle = C.ink; g.lineCap = 'round';
        if (P.wearHat < 0.5) for (let k = 0; k < 3; k++) { const a = -0.3 + k * 0.35, L = 15 + k * 3 + up * 14, ex = bx + Math.sin(a) * L + lag[0] * (0.6 + k * 0.2) - 6, ey = by - Math.cos(a) * L * (0.8 + up * 0.4) + lag[1]; g.lineWidth = 9; g.beginPath(); g.moveTo(bx + k * 3, by + 4); g.quadraticCurveTo(bx + k * 4 + lag[0] * 0.3, by - L * 0.6, ex, ey); g.stroke(); g.strokeStyle = H[0]; g.lineWidth = 5; g.stroke(); g.strokeStyle = C.ink; }
        if (P.wearHat > 0.5) { g.save(); g.translate(F.s * 6 - hd[0] * 0.2, -50 + y * 0.5 - hd[1] * 0.2 - P.htY); g.rotate(-0.16 * F.c + P.htT); drawPie(g, P.htS, 1.12); g.restore(); }
      } else for (const q of [-1, 1]) cel(g, (c) => { const x = hx(q * 46), v = -40; c.moveTo(x - 7, v - 6); c.lineTo(x + 7, v + 6); c.lineTo(x + 7, v - 6); c.lineTo(x - 7, v + 6); c.closePath(); }, C.red, C.redSh, 2.4, 2);
    },
    nose: (g, F) => { const n = F(0, 10, 1.15); cel(g, (q) => ell(q, n[0], n[1], 6.5, 5.5), '#eeb595', null, 2.6); },
  });

  // clothes, laid on the turned body
  const band = (g, K, u, w, col, drop = 5) => { const c = K.sp(u), n = K.nm(u), h = K.half(u), a = [c[0] - n[0] * (h[0] + 6), c[1] - n[1] * (h[0] + 6)], b = [c[0] + n[0] * (h[1] + 6), c[1] + n[1] * (h[1] + 6)], f = K.front(u, 0); g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'butt'; g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo(f[0], f[1] + drop, b[0], b[1]); g.stroke(); };
  const dadTorso = {
    fill: C.mustard, shade: C.mustardSh,
    pattern: (g, K) => {
      const a = K.front(1.02, -0.46), b = K.front(1.02, 0.46), v = K.front(0.5, 0); g.fillStyle = C.cream; g.beginPath(); g.moveTo(a[0], a[1] - 12); g.lineTo(v[0], v[1]); g.lineTo(b[0], b[1] - 12); g.closePath(); g.fill();
      const c = K.sp(0.1), n = K.nm(0.1); g.fillStyle = '#6a5a4a'; g.beginPath(); g.moveTo(c[0] - n[0] * 90, c[1] - n[1] * 90 + 8); g.lineTo(c[0] + n[0] * 90, c[1] + n[1] * 90 + 8); g.lineTo(c[0] + n[0] * 90, c[1] + 110); g.lineTo(c[0] - n[0] * 90, c[1] + 110); g.closePath(); g.fill();
      band(g, K, 0.1, 11, '#3d2a1e', 9); g.fillStyle = 'rgba(120,70,20,.35)'; for (const u of [0.28, 0.4]) { const q = K.front(u, 0); g.beginPath(); circle(g, q[0], q[1], 3.6); g.fill(); }
    },
    over: (g, K) => {
      const t = K.front(0.97, 0), c = Math.max(0.5, Math.cos(K.tc)), x = t[0] * 0.55 + K.top[0] * 0.45 + Math.sin(K.tc) * 5, y = K.top[1];
      cel(g, (q) => { q.moveTo(x - 4 * c, y - 4); q.lineTo(x - 18 * c, y + 8); q.lineTo(x - 20 * c, y - 10); q.closePath(); q.moveTo(x + 4 * c, y - 4); q.lineTo(x + 18 * c, y + 8); q.lineTo(x + 20 * c, y - 10); q.closePath(); }, C.white, C.creamSh, 2.4, 2);
      cel(g, (q) => { const v = y - 3; q.moveTo(x, v); q.lineTo(x - 13 * c, v - 8); q.lineTo(x - 13 * c, v + 8); q.closePath(); q.moveTo(x, v); q.lineTo(x + 13 * c, v - 8); q.lineTo(x + 13 * c, v + 8); q.closePath(); }, C.red, C.redSh, 2.6, 2);
    },
  };
  const momTorso = {
    fill: C.teal, shade: C.tealDk,
    pattern: (g, K) => { g.fillStyle = C.cream; for (let i = 0; i < 4; i++) for (let j = -3; j <= 3; j++) { const q = K.front(0.2 + i * 0.22, (j + (i % 2) * 0.5) * 0.44); if (q[2] < 1) continue; g.beginPath(); circle(g, q[0], q[1], 3.5); g.fill(); } },
    over: (g, K) => {
      const c = Math.max(0.55, Math.cos(K.tc)), x = K.top[0] + Math.sin(K.tc) * 5, y = K.top[1];
      cel(g, (q) => { q.moveTo(x - 24 * c, y - 6); q.quadraticCurveTo(x - 16 * c, y + 12, x, y + 4); q.quadraticCurveTo(x + 16 * c, y + 12, x + 24 * c, y - 6); q.quadraticCurveTo(x, y + 2, x - 24 * c, y - 6); q.closePath(); }, C.white, C.creamSh, 2.6, 2);
      const w = K.sp(0.3), n = K.nm(0.3), h = K.half(0.3), l = -h[0] - 3, r = h[1] + 3, B = (a, v) => [w[0] + n[0] * a, w[1] + n[1] * a + v];
      cel(g, (q) => { const a = B(l, -5), b = B(r, -5), d = B(r, 5), e = B(l, 5), m = B((l + r) / 2, 0); q.moveTo(a[0], a[1]); q.quadraticCurveTo(m[0], m[1] - 1, b[0], b[1]); q.lineTo(d[0], d[1]); q.quadraticCurveTo(m[0], m[1] + 9, e[0], e[1]); q.closePath(); }, C.red, C.redSh, 2.4, 2);
    },
  };
  const momSkirt = (g, K, act, col = [C.teal, C.tealDk], dots = true) => {
    const { P, d: D } = act, w = K.sp(0.3), n = K.nm(0.3), h = K.half(0.3), A0 = [w[0] - n[0] * (h[0] + 1), w[1] - n[1] * (h[0] + 1)], A1 = [w[0] + n[0] * (h[1] + 1), w[1] + n[1] * (h[1] + 1)];
    const kx = (K.leg[0].knee[0] + K.leg[1].knee[0]) / 2 - K.hip[0], spread = Math.abs(K.leg[0].knee[0] - K.leg[1].knee[0]);
    const swayX = clamp(D.hip[0] * 0.8, -30, 30) + kx * 0.55, lift = clamp(D.hip[1] * 0.5, -14, 16), flare = 1 + P.twirl * 0.5 + clamp(-D.hip[1] * 0.012, -0.1, 0.3) + spread * 0.004;
    const hem = K.hip[1] + 62 * (1 - P.cr * 0.25) - lift, hx = K.hip[0] + swayX, wide = 50 * flare, wav = [], nn = 7;
    for (let k = 0; k <= nn; k++) { const u = k / nn, x = hx - wide + u * wide * 2, y = hem + Math.sin(u * Math.PI * 3.5 + swayX * 0.05) * 4 * (k % 2 ? 1 : -0.4) - Math.abs(u - 0.5) * 8; wav.push(jit(x, 900 + k), jit(y, 910 + k)); }
    const build = (q) => { q.moveTo(A0[0], A0[1]); q.quadraticCurveTo(lerp(A0[0], hx - wide, 0.55) - 5, lerp(w[1], hem, 0.5), wav[0], wav[1]); for (let k = 1; k <= nn; k++) { const px = wav[(k - 1) * 2], py = wav[(k - 1) * 2 + 1], x = wav[k * 2], y = wav[k * 2 + 1]; q.quadraticCurveTo((px + x) / 2, Math.max(py, y) + 7, x, y); } q.quadraticCurveTo(lerp(A1[0], hx + wide, 0.55) + 5, lerp(w[1], hem, 0.5), A1[0], A1[1]); q.closePath(); };
    cel(g, build, col[0], col[1], 3.4, 8);
    g.save(); g.beginPath(); build(g); g.clip(); g.fillStyle = C.cream; if (dots) for (let k = 0; k < 18; k++) { const r = (k / 6) | 0, f = lerp(0.24, 0.86, r / 2), x = lerp((A0[0] + A1[0]) / 2, hx, f) + ((k % 6) - 2.5 + (r % 2) * 0.5) * wide * lerp(0.28, 0.4, f) + K.tp * 3, y = lerp(w[1], hem, f); g.beginPath(); circle(g, x, y, 3.8); g.fill(); }
    g.strokeStyle = 'rgba(30,60,56,.5)'; g.lineWidth = 2; g.beginPath(); for (const k of [0.3, 0.55, 0.78]) { g.moveTo(lerp(w[0], hx, 0.4) + (k - 0.5) * 30, lerp(w[1], hem, 0.35)); g.lineTo(hx - wide + k * wide * 2, hem - 2); } g.stroke(); g.restore();
  };
  const kidTorso = (a, b) => ({ fill: a, shade: b, pattern: (g, K) => { for (const u of [0.16, 0.41, 0.66]) band(g, K, u, 10, C.cream, 5); }, over: (g, K) => { const c = Math.max(0.6, Math.cos(K.tc)), x = K.top[0] + Math.sin(K.tc) * 4, y = K.top[1]; cel(g, (q) => { q.moveTo(x - 15 * c, y - 4); q.quadraticCurveTo(x, y + 9, x + 15 * c, y - 4); q.quadraticCurveTo(x, y + 2, x - 15 * c, y - 4); q.closePath(); }, C.red, C.redSh, 2.4, 2); } });
  const girlSkirt = (g, K, act) => { const { d: D } = act, hx = K.hip[0] + clamp(D.hip[0] * 0.7, -18, 18), w = K.sp(0.18), hem = K.hip[1] + 26; cel(g, (q) => { q.moveTo(w[0] - 24, w[1]); q.lineTo(hx - 36, hem); q.quadraticCurveTo(hx, hem + 8, hx + 36, hem); q.lineTo(w[0] + 24, w[1]); q.closePath(); }, C.pink, '#c97868', 3, 5); };

  const WALKER = { pY: 0.62, cY: 0.56, hdY: 0.6 };
  const STY = {
    clown: { k: 0.8, items: clownItems, cone: true, hatAt: [-10, -45, -0.2], brim: 33, glove: [C.white, '#d8cfb8'], skin: [SKIN, SKIN_SH], shoe: SHOE.clown,
      rig: { leg: 128, torso: 104, sh: 31, legLen: 112, armLen: 110, neck: 38, shadow: 62, hipW: 16, ankle: 16, hand: 1, bow: 0.8, prof: [45, 46, 42, 37, 31, 27], belly: 0.95 },
      gait: { Lc: 210, lift: 28, bob: 8, runLc: 320, runLift: 46, runBob: 20, sway: 1 }, def: { pY: 0, cY: 0, hdY: 0, mS: 0.8, mO: 0.15, aL: -22, rL: 0.86, aR: 22, rR: 0.86, fLx: -25, fRx: 25 } },
    dad: { k: 0.9, items: personItems, head: dadHead, hatAt: [0, -52, -0.08], brim: 47, torso: dadTorso, shoe: SHOE.dad, skin: [HSKIN, HSKIN_SH],
      rig: { leg: 118, torso: 110, sh: 36, legLen: 107, armLen: 102, neck: 36, neckW: 20, ankle: 12, hipW: 15, prof: [50, 56, 56, 51, 45, 38], legW: 25, armW: 19, hand: 0.82, shadow: 54, belly: 1.06 },
      legs: { fill: '#6a5a4a', shade: '#51443a', cuff: '#5a4a3c' }, arms: { fill: C.cream, shade: C.creamSh },
      gait: { Lc: 190, lift: 15, bob: 7, runLc: 300, runLift: 34, runBob: 13, sway: 0.7 }, def: Object.assign({ mS: 0.7, aL: -5, rL: 0.9, aR: 9, rR: 0.9, fLx: -15, fRx: 15 }, WALKER) },
    mom: { k: 0.86, items: personItems, head: momHead, torso: momTorso, skirt: momSkirt, shoe: SHOE.mom, skin: [HSKIN, HSKIN_SH],
      rig: { leg: 124, torso: 92, sh: 25, legLen: 113, armLen: 97, neck: 38, neckW: 13, ankle: 9, hipW: 9, prof: [32, 28, 24, 27, 30, 25], legW: 11, armW: 11, hand: 0.68, shadow: 44, belly: 0.95 },
      legs: { fill: HSKIN, shade: HSKIN_SH }, arms: { fill: HSKIN, shade: HSKIN_SH, puff: [C.teal, C.tealDk] },
      gait: { Lc: 168, lift: 14, bob: 5, runLc: 250, runLift: 30, runBob: 11, sway: 1.3 }, def: Object.assign({ mS: 0.75, aL: -8, rL: 0.88, aR: 12, rR: 0.88, fLx: -10, fRx: 10 }, WALKER) },
    kid: { k: 0.74, items: personItems, head: (g, a) => kidHead(g, a, false), torso: kidTorso(C.mustard, C.mustardSh), shoe: SHOE.kid, skin: [HSKIN, HSKIN_SH], hair: KID_HAIR,
      rig: { leg: 72, torso: 64, sh: 20, legLen: 65, armLen: 63, neck: 34, neckW: 12, ankle: 8, hipW: 9, prof: [30, 32, 31, 28, 25, 21], legW: 13, armW: 12, hand: 0.66, shadow: 38, belly: 1 },
      legs: { fill: HSKIN, shade: HSKIN_SH, shorts: { len: 0.42, extra: 10, fill: C.navy, shade: C.navySh }, sock: C.white }, arms: { fill: HSKIN, shade: HSKIN_SH, sleeve: { len: 0.32, extra: 6, fill: C.mustard, shade: C.mustardSh } },
      gait: { Lc: 118, lift: 15, bob: 6, runLc: 220, runLift: 34, runBob: 13, sway: 0.8 }, def: Object.assign({ mS: 0.8, aL: -6, rL: 0.88, aR: 12, rR: 0.88, fLx: -10, fRx: 10 }, WALKER) },
  };
  STY.man = Object.assign({}, STY.dad, { torso: Object.assign({}, dadTorso, { fill: C.tealLt, shade: '#7aa898' }), legs: { fill: C.navy, shade: C.navySh, cuff: C.navySh }, k: 0.8 });
  STY.lady = Object.assign({}, STY.mom, { torso: Object.assign({}, momTorso, { fill: C.plum, shade: C.plumSh, pattern: null }), skirt: (g, K, a) => momSkirt(g, K, a, [C.plum, C.plumSh], false), arms: { fill: HSKIN, shade: HSKIN_SH, puff: [C.plum, C.plumSh] }, k: 0.78 });
  STY.girl = Object.assign({}, STY.kid, { head: (g, a) => kidHead(g, a, true), torso: { fill: C.pink, shade: '#c97868', over: kidTorso().over }, skirt: girlSkirt, hair: ['#3e2a1e', '#2a1a12'], legs: { fill: HSKIN, shade: HSKIN_SH, sock: C.white }, arms: { fill: HSKIN, shade: HSKIN_SH, sleeve: { len: 0.3, extra: 6, fill: C.pink, shade: '#c97868' } }, k: 0.7 });
  STY.boy2 = Object.assign({}, STY.kid, { torso: kidTorso(C.green, C.greenSh), hair: ['#3e2a1e', '#2a1a12'], arms: { fill: HSKIN, shade: HSKIN_SH, sleeve: { len: 0.32, extra: 6, fill: C.green, shade: C.greenSh } }, k: 0.68 });
  // ================================================================== acting (v2)
  // A channel is a list of moves [from t0 to t1, reach v, with this ease]; a later move takes over from wherever the
  // earlier one has got to. pose() spreads a pose over the body the way a person moves: eyes first, then the head,
  // the trunk, the arms, the hands last. Times in seconds, durations in frames (30 a second).
  EASE.wk = (t) => { const a = 0.14; return t < a ? (0.5 * t * t) / a / (1 - a) : t < 1 - a ? (t - a / 2) / (1 - a) : 1 - (0.5 * (1 - t) * (1 - t)) / a / (1 - a); };
  EASE.snap = (t) => 1 - Math.pow(1 - t, 4); EASE.os = (t) => { const c = 1.15; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  EASE.slow = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const FR = 1 / 30;
  const DEFP = {
    x: 0, face: 1, jump: 0, up: 0, px: 0, cr: 0, ln: 0, bd: 0, st: 1, pY: 0, pR: 0, cY: 0, cR: 0, sL: 0, sR: 0, nk: 0, hX: 0, hN: 0, hdY: 0, hdP: 0, hdR: 0, hS: 1,
    aL: -8, rL: 0.88, zL: 0, eL: 0, wL: 0, tL: 0, oL: 0, ohL: 0, aR: 8, rR: 0.88, zR: 0, eR: 0, wR: 0, tR: 0, oR: 0, ohR: 0,
    fLx: -12, fLy: 0, fLr: 0, fLd: -9, fRx: 12, fRy: 0, fRr: 0, fRd: -9,
    eX: 0, eY: 0, lU: 1, lL: 0, lA: 0, wkL: 0, wkR: 0, eS: 1, pu: 1, bH: 0, bA: 0, bS: 0, mS: 0.7, mO: 0.05, mW: 1, mX: 0, mA: 0, mR: 0, tg: 0, ck: 0, bl: 0, sp: 0, sw: 0, hr: 0,
    hat: 1, htH: 0, htR: -0.2, htT: 0, htY: 0, htS: 1, wearHat: 0, twirl: 0, tb: 0, gait: 0, run: 0, swing: 1, tread: 0, bounce: 1, lf: 0, clap: 0, lgS: 1, jug: 0, ride: 0, shake: 0, wv: 0,
  };
  // how many frames a part leads (-) or follows (+) the trunk
  const LAG = { eX: -3, eY: -3, lU: -2, bH: -2, bA: -2, eS: -2, hdY: -1, hdP: -1, hdR: -1, mS: 0, mO: 0, aL: 1, aR: 1, rL: 1, rR: 1, zL: 1, zR: 1, wL: 3, wR: 3, gL: 2, gR: 2, sL: 0, sR: 0, htT: 2, hr: 1 };
  let UID = 0;
  function actor(styleName, o = {}) {
    const st = STY[styleName], uid = ++UID, A = { st, name: o.name || styleName, uid, k: o.k ?? st.k, z: o.z ?? 0, gy: o.gy ?? GROUND, tr: {}, hands: { gL: [], gR: [] }, def: Object.assign({}, DEFP, st.def, o.def || {}), hooks: {}, holds: [], ex: [], ph: hash(uid * 3.3) * 10, blinks: [], lfHz: 4.4 + hash(uid * 2.1) * 1.2, dirty: true };
    A.hdef = [o.gL || 'relax', o.gR || 'relax'];
    for (let t = 0.5 + hash(uid * 7) * 2; t < 60; t += 2.3 + hash(t * 3 + uid) * 2.4) A.blinks.push(t);
    return A;
  }
  function M(A, t0, t1, o, ease = 'io') { A.dirty = true; for (const k of Object.keys(o)) { if (k === 'gL' || k === 'gR') { A.hands[k].push([t0, Math.max(t1, t0 + 1e-4), o[k]]); continue; } (A.tr[k] || (A.tr[k] = [])).push({ t0, t1: Math.max(t1, t0 + 1e-4), v: o[k], e: ease, f: 0 }); } }
  const SET = (A, t, o) => M(A, t, t, o, 'lin');
  // pose: reach p in d frames from t. opt.lag scales the overlap; opt.mid = a breakdown drawing on the way
  function pose(A, t, d, p, ease = 'io', opt = {}) {
    const q = opt.lag ?? 1, dur = d * FR, mid = opt.mid || {}, at = opt.at ?? 0.5;
    for (const k of new Set([...Object.keys(p), ...Object.keys(mid)])) {
      const off = (LAG[k] || 0) * q * FR * Math.min(1, d / 6), a = t + off;
      if (k in mid) { M(A, a, a + dur * at, { [k]: mid[k] }, opt.me || 'lin'); if (k in p) M(A, a + dur * at, a + dur, { [k]: p[k] }, ease === 'io' ? 'o' : ease); } else M(A, a, a + dur, { [k]: p[k] }, ease);
    }
    return t + dur;
  }
  function compile(A) {
    A.dirty = false;
    for (const k in A.tr) { const L = A.tr[k]; L.forEach((s, i) => { s.i = i; }); L.sort((a, b) => a.t0 - b.t0 || a.i - b.i); for (let i = 0; i < L.length; i++) L[i].f = i ? segAt(L[i - 1], L[i].t0) : A.def[k] ?? 0; }
    for (const k of ['gL', 'gR']) A.hands[k].sort((a, b) => a[0] - b[0]);
  }
  const segAt = (s, t) => { const u = clamp((t - s.t0) / (s.t1 - s.t0)); return u >= 1 ? s.v : s.e === 'hold' ? s.f : s.f + (s.v - s.f) * EASE[s.e](u); };
  function chan(A, k, t) { if (A.dirty) compile(A); const L = A.tr[k]; if (!L) return A.def[k] ?? 0; let i = L.length - 1; while (i >= 0 && L[i].t0 > t + 1e-7) i--; return i < 0 ? A.def[k] ?? 0 : segAt(L[i], t); }
  function handPose(act, i) { const A = act.A, L = A.hands[i ? 'gR' : 'gL'], t = act.t; let a = A.hdef[i], b = a, u = 1; for (const s of L) { if (s[0] > t) break; a = b; b = s[2]; u = clamp((t - s[0]) / (s[1] - s[0])); } return mixHand(HANDS[a], HANDS[b], EASE.io(u)); }
  // moves this big between two drawings are drawn on ones
  const BIG = { aL: 11, aR: 11, rL: 0.16, rR: 0.16, tb: 0.2, clap: 0.2, sh: 0.2, grab: 0.2, hd: 0.2, hug: 0.2, pat: 0.2, rest: 0.2, tk: 0.2, rh: 0.2, kn: 0.2, hL: 0.3, hR: 0.3, cr: 0.16, ln: 0.1, bd: 0.16, cY: 0.3, hdY: 0.32, hdP: 0.26, jump: 6, x: 5 };
  const ones = (A, a, b) => A.ex.push([a, b, 1]), hold = (A, a, b) => A.ex.push([a, b, 0]);
  // which drawing is up: on ones while he moves fast or travels, on twos otherwise, or one drawing held
  function expose(A, t) {
    let m = A.dex || 2; if (chan(A, 'gait', t) > 0.02 || chan(A, 'ride', t) > 0.02) m = 1;
    for (const [a, b, n] of A.ex) if (t >= a - 1e-6 && t < b - 1e-6) m = n ? n : -a - 1e-3;
    if (m === 2) { const a = Math.floor(t * 15 + 1e-3) / 15, b = a + 1 / 15; for (const k in BIG) if ((k in A.def || k in A.tr) && Math.abs(chan(A, k, b) - chan(A, k, a)) > BIG[k]) { m = 1; break; } }
    return m < 0 ? -m - 1e-3 : Math.floor(t * (30 / m) + 1e-3) / (30 / m);
  }

  // walk (or run) to x1 between t0 and t1: the gait solver plants the feet, so they cannot slide
  function walk(A, t0, t1, x1, o = {}) { M(A, t0, t1, { x: x1 }, o.ease || 'wk'); M(A, t0 - 0.06, t0 + 0.1, { gait: 1 }, 'io'); if (o.run !== undefined) M(A, t0 - 0.06, t0 + 0.12, { run: o.run }, 'io'); if (!o.keep) M(A, t1 - 0.06, t1 + 0.14, { gait: 0 }, 'io'); }
  const cruise = (A, t0, t1, x0, x1, run = 0) => { SET(A, t0, { x: x0, gait: 1, run }); M(A, t0 + 1e-3, t1, { x: x1 }, 'lin'); };
  function buildGait(A, t0, t1) {
    const dt = 1 / 120, n = Math.ceil((t1 - t0) / dt) + 3, ph = new Float32Array(n), G = A.st.gait; let x = chan(A, 'x', t0), p = A.phase0 || 0;
    for (let i = 0; i < n; i++) { const t = t0 + i * dt, nx = chan(A, 'x', t), run = chan(A, 'run', t), Lc = lerp(G.Lc, G.runLc, run) * A.k; if (chan(A, 'gait', t) > 0.01) p += Math.abs(nx - x) / Lc + chan(A, 'tread', t) * dt; x = nx; ph[i] = p; }
    A.gaitT = { t0, dt, ph };
  }
  function gaitPhase(A, t) { const T = A.gaitT; if (!T) return 0; const f = (t - T.t0) / T.dt, i = clamp(Math.floor(f), 0, T.ph.length - 2), u = clamp(f - i); return lerp(T.ph[i], T.ph[i + 1], u); }
  // one step: heel, flat, the heel peels off, push from the toe; the free leg folds and passes the standing one
  function applyGait(A, P, t) {
    const w = P.gait; if (w <= 0.002) return;
    const G = A.st.gait, run = P.run, Lc = lerp(G.Lc, G.runLc, run), s = lerp(0.56, 0.36, run), lift = lerp(G.lift, G.runLift, run), bob = lerp(G.bob, G.runBob, run) * P.bounce, p = gaitPhase(A, t), up = lerp(-0.4, 0.1, run), off = lerp(0.8, 1.05, run);
    const foot = (ph) => {
      const u = frac(ph); if (u < s) { const c = u / s; return [Lc * s / 2 - u * Lc, 0, c < 0.18 ? up * (1 - c / 0.18) : c > 0.58 ? off * Math.pow((c - 0.58) / 0.42, 1.5) : 0]; }
      const v = (u - s) / (1 - s), sv = Math.sin(Math.PI * v); return [-Lc * s / 2 + Lc * s * EASE.io(v), lift * Math.pow(sv, 0.9) * (1 + run * 0.5 * sv), v < 0.55 ? off * (1 - Math.pow(v / 0.55, 2)) : up * sstep(0.55, 0.98, v)];
    };
    P.pF = P.pY; const L = foot(p), Rf = foot(p + 0.5), dl = Math.abs(L[0] - 4 - P.fLx), dr = Math.abs(Rf[0] + 4 - P.fRx), w1 = clamp(w * 2), w2 = clamp(w * 2 - 1), a1 = dl > dr ? w1 : w2, b1 = dl > dr ? w2 : w1, sl = 11 * Math.sin(Math.PI * a1) * (L[1] < 4 ? 1 : 0), sr = 11 * Math.sin(Math.PI * b1) * (Rf[1] < 4 ? 1 : 0);      // into and out of the walk the feet change over one at a time, lifted
    P.fLx = lerp(P.fLx, L[0] - 4, a1); P.fLy = lerp(P.fLy, L[1], a1) + sl; P.fLr = lerp(P.fLr, L[2], a1);
    P.fRx = lerp(P.fRx, Rf[0] + 4, b1); P.fRy = lerp(P.fRy, Rf[1], b1) + sr; P.fRr = lerp(P.fRr, Rf[2], b1);
    const q = frac(p * 2), wb = Math.cos(TAU * (q - 0.62)) - 0.9, rb = Math.sin(Math.PI * frac(q - 0.36 + 1)) * 1.3 - 0.6, a = Math.cos(TAU * p), k = P.swing * w, lag = Math.cos(TAU * (p - 0.07)), lag2 = Math.cos(TAU * (p - 0.14));
    P.up += lerp(wb, rb, run) * bob * w; P.cr += run * 0.1 * w; P.ln += lerp(0.03, 0.17, run) * w; P.st *= 1 + lerp(wb + 0.4, rb, run) * 0.012 * w;
    P.pY += a * 0.15 * G.sway * w; P.cY -= lag * 0.13 * w; P.pR += Math.sin(TAU * p) * 0.05 * G.sway * w; P.cR -= Math.sin(TAU * p) * 0.03 * w; P.hdP += lerp(wb + 0.5, rb, run) * 0.05 * w;
    const am = lerp(24, 52, run); P.aL -= lag * am * k; P.aR += lag * am * k; P.rL -= ((0.5 - 0.5 * lag2) * lerp(0.06, 0.16, run) + run * 0.16) * k; P.rR -= ((0.5 + 0.5 * lag2) * lerp(0.06, 0.16, run) + run * 0.16) * k; P.wL += lag2 * 0.25 * k; P.wR -= lag2 * 0.25 * k;
  }

  // a jump: sink, throw, stretch off the toes; knees up at the top; reach for the ground; give; settle
  function hop(A, t0, t1, x0, x1, h, o = {}) {
    const f = A.st.rig.leg / 128, n = (t1 - t0) / FR, arms = o.arms ?? 1, pre = o.pre ?? 5, D = A.def, far = Math.abs(x1 - x0) > 20;
    M(A, t0, t1, { x: x1 }, 'lin'); M(A, t0, (t0 + t1) / 2, { jump: h }, 'o'); M(A, (t0 + t1) / 2, t1, { jump: 0 }, 'i');
    if (pre) pose(A, t0 - pre * FR, pre - 1, Object.assign({ cr: 0.62, st: 0.86, ln: far ? 0.16 : 0.05, hdP: 0.12 }, arms ? { aL: -52, rL: 0.8, aR: -38, rR: 0.8 } : {}), 'o', { lag: 0.3 });
    M(A, t0 - FR, t0 + FR, { cr: -0.06, st: 1.18, ln: far ? 0.14 : 0, hdP: -0.16 }, 'o'); M(A, t0 - FR, t0 + FR, { fLr: 0.95, fRr: 0.8 }, 'o');
    if (arms) M(A, t0 - FR, t0 + n * 0.45 * FR, { aL: -118, rL: 0.92, aR: 122, rR: 0.92, gL: 'open', gR: 'open' }, 'o');
    M(A, t0 + 2 * FR, t0 + n * 0.5 * FR, { st: 1.0, fLy: 26 * f, fRy: 15 * f, fLr: 0.5, fRr: 0.2, fLx: D.fLx - 8 * f, fRx: D.fRx + 6 * f, ln: 0 }, 'io');
    M(A, t0 + n * 0.58 * FR, t1, { st: 1.1, fLy: 0, fRy: 0, fLr: 0.25, fRr: 0.15, fLx: D.fLx, fRx: D.fRx }, 'i');
    M(A, t1, t1 + 2 * FR, { cr: o.land ?? 0.66, st: 0.8, fLr: 0, fRr: 0, hdP: 0.16 }, 'o'); if (arms) M(A, t1 - FR, t1 + 4 * FR, { aL: -40, rL: 0.84, aR: 40, rR: 0.84 }, 'o');
    M(A, t1 + 3 * FR, t1 + 8 * FR, { cr: -0.03, st: 1.03, hdP: -0.04 }, 'io'); M(A, t1 + 8 * FR, t1 + 12 * FR, { cr: 0, st: 1, hdP: 0 }, 'io');
    if (arms) M(A, t1 + 4 * FR, t1 + 10 * FR, { aL: D.aL, rL: D.rL, aR: D.aR, rR: D.rR, gL: 'relax', gR: 'relax' }, 'io');
    ones(A, t0 - pre * FR, t1 + 8 * FR);
  }
  // laughter in bursts: the breath is pushed out in jolts, the shoulders hop, then he draws breath again
  const laugh = (A, t0, t1, v = 1) => { M(A, t0, t0 + 4 * FR, { lf: v }, 'o'); M(A, t1 - 6 * FR, t1 + 2 * FR, { lf: 0 }, 'io'); };

  function poseOf(A, t) {
    const P = {}; for (const k in A.def) P[k] = chan(A, k, t); for (const k in A.tr) if (!(k in P)) P[k] = chan(A, k, t);
    applyGait(A, P, t);
    for (const b of A.blinks) { const k = t - b; if (k > 0 && k < 0.2) { const u = k < 0.07 ? 1 - k / 0.07 : k < 0.1 ? 0 : (k - 0.1) / 0.1; P.lU *= u; } }
    if (P.lf > 0.01) {
      const L = P.lf, n = t * A.lfHz + A.ph, c = frac(n / 5), b = frac(n), j = (b < 0.3 ? Math.sin((b / 0.3) * Q90) : Math.pow(1 - (b - 0.3) / 0.7, 1.5)) * (c < 0.8 ? 1 - c * 0.35 : 0.1), br = c > 0.8 ? Math.sin(((c - 0.8) / 0.2) * Math.PI) : 0;
      P.sL += (0.35 + 0.65 * j) * L; P.sR += (0.35 + 0.65 * j) * L; P.st *= 1 - (0.05 * j - 0.03 * br) * L; P.bd -= 0.12 * j * L; P.hdP -= (0.34 + 0.2 * j) * L; P.hN += (2.5 * j - 2 * br) * L;
      P.lU = lerp(P.lU, 0.05, L); P.lL = lerp(P.lL, 1, L); P.mS = lerp(P.mS, 1, L); P.mO = lerp(P.mO, 0.42 + 0.42 * j + 0.1 * br, L); P.bH += 0.35 * L; P.ck += 0.4 * L; P.rL -= 0.03 * j * L; P.rR -= 0.03 * j * L;
    }
    if (P.wv > 0.01) { const w = Math.sin(t * 10.5 + A.ph); P.aR += w * 9 * P.wv; P.wR += Math.sin(t * 10.5 + A.ph - 0.9) * 0.42 * P.wv; }
    P.shakeX = P.shake ? (Math.round(t * 30) % 2 ? 1 : -1) * P.shake * 5 : 0;
    return P;
  }

  function evalActor(A, ft, sim, byName) {
    const t = expose(A, ft), P = poseOf(A, t), R = A.st.rig; let rootX = P.x, rootY = A.gy; const f = P.face < 0 ? -1 : 1, k = A.k, K = bones(P, R);
    if (A.ride && P.ride > 0.001) { const m = byName[A.ride.on]; if (m) { const q = m.K.sp(0.96), s = m.toWorld([q[0] + (A.ride.dx || 0), q[1] - (A.ride.up || 0)]), w = P.ride; rootX = lerp(rootX, s[0] - f * k * K.hip[0], w); rootY = lerp(rootY, s[1] - k * K.hip[1], w) - Math.sin(Math.PI * clamp(w)) * (A.ride.arc || 0); } }
    const a = { A, P, K, rootX, rootY, f, k, t, ft, toWorld: (p) => [rootX + f * k * p[0], rootY + k * p[1]], toLocal: (w) => [(w[0] - rootX) / (f * k), (w[1] - rootY) / k], d: { head: [0, 0], hip: [0, 0], hand: [0, 0], foot: [0, 0] } };
    const s = sim && sim.s && sim.s[A.uid]; if (s && s.shown) a.d = s.shown;
    K.leg = [solveLeg(K, P, R, 0, A.st.shoe), solveLeg(K, P, R, 1, A.st.shoe)];
    K.T = [armTarget(K, P, R, 0), armTarget(K, P, R, 1)];
    for (const i of [0, 1]) { const q = K.T[i], hang = clamp((q[1] - K.sh[i][1]) / R.armLen, 0.15, 1) * (A.drag ?? 0.7); q[0] += a.d.hand[0] * hang; q[1] += a.d.hand[1] * hang * 0.4; }
    if (P.clap > 0.01) { const n = K.sp(0.66), r = R.armLen, o = (0.5 + 0.5 * Math.cos(t * (A.clapHz || 4.2) * TAU + (A.clapPh ?? A.ph))), w = P.clap, c = [n[0] + Math.sin(K.tc) * r * 0.5, n[1] + r * 0.05], z = Math.cos(K.tc) * r * 0.5; for (const i of [0, 1]) { const q = i ? 1 : -1, e = o * r * 0.2 + r * 0.045; K.T[i] = [lerp(K.T[i][0], c[0] + q * e, w), lerp(K.T[i][1], c[1] - e * 0.25, w), lerp(K.T[i][2], z, w)]; } P.tL = 1; P.tR = -1; }
    A.hooks.post?.(K, P, t, A); return a;
  }
  const targetsOf = (a) => { const K = a.K; return { head: a.toWorld(K.headC), hip: a.toWorld(K.hip), hand: a.toWorld([(K.sh[0][0] + K.sh[1][0]) / 2, (K.sh[0][1] + K.sh[1][1]) / 2]), footL: a.toWorld(K.leg[0].tr(a.A.st.shoe.toeP, 0)), footR: a.toWorld(K.leg[1].tr(a.A.st.shoe.toeP, 0)) }; };
  // hands that hold something: {side, w: channel, partner, pside} two hands meet; {side, w, to(byName, a)} a point of the
  // world; {side, w, brim} the brim of his own hat
  function resolveHolds(acts, byName) {
    const snap = {}; for (const a of acts) snap[a.A.name] = [a.toWorld(a.K.T[0]), a.toWorld(a.K.T[1])];
    for (const a of acts) for (const h of a.A.holds) {
      const w = h.w ? a.P[h.w] || 0 : 1; if (w <= 0.001) continue; let q;
      if (h.brim !== undefined) q = a.toWorld(brimPt(hatHome(a), h.brim));
      else if (h.partner) { const b = byName[h.partner]; if (!b) continue; const own = snap[a.A.name][h.side], o = snap[h.partner][h.pside], sh = h.share ?? 0.5; q = meetWithin(a, h.side, b, h.pside, [lerp(own[0], o[0], sh), lerp(own[1], o[1], sh)]); } else q = h.to(byName, a);
      if (!q) continue; const l = a.toLocal(q), T = a.K.T[h.side]; a.K.T[h.side] = [lerp(T[0], l[0], w), lerp(T[1], l[1], w), lerp(T[2], h.z !== undefined ? h.z * a.A.st.rig.armLen : T[2] * (1 - w), w)];
    }
    for (const a of acts) { const R = a.A.st.rig; a.K.arm = [solveArm(a.K, a.P, R, 0, a.K.T[0]), solveArm(a.K, a.P, R, 1, a.K.T[1])]; a.handsW = a.K.arm.map((m) => a.toWorld(m.palm)); }
  }
  // two hands that hold each other meet at a point both arms can reach (both partners get the same point)
  function meetWithin(a, sa, b, sb, p) {
    const D = [[a, sa], [b, sb]].sort((x, y) => (x[0].A.name < y[0].A.name ? -1 : 1)).map(([q, s]) => { const c = q.toWorld(q.K.sh[s]); return [c[0], c[1], q.A.st.rig.armLen * q.k * 1.02, q.A.st.rig.armLen * q.k * 0.4]; }), cd = Math.hypot(D[1][0] - D[0][0], D[1][1] - D[0][1]);
    if (cd > D[0][2] + D[1][2]) { const u = D[0][2] / (D[0][2] + D[1][2]); return [lerp(D[0][0], D[1][0], u), lerp(D[0][1], D[1][1], u)]; }
    let [x, y] = p; for (let i = 0; i < 12; i++) for (const [cx, cy, r, r0] of D) { const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy) || 1e-6, q = clamp(d, r0, r); if (q !== d) { x = cx + (dx / d) * q; y = cy + (dy / d) * q; } }
    return [x, y];
  }
  function evalAll(shot, t, sim) { const byName = Object.assign({}, shot.props), acts = []; for (const A of shot.actors) { const a = evalActor(A, t, sim, byName); byName[A.name] = a; acts.push(a); } resolveHolds(acts, byName); return { acts, byName }; }

  // follow-through: springs towed by the head, the hips, the shoulders and the toes; balloons on their strings
  function newSim(shot) { return { t: shot.t0 - 0.2, s: null, b: null }; }
  function stepSim(shot, sim, t) {
    const DT0 = 1 / 60, SP = { head: [230, 15], hip: [180, 13], hand: [120, 11], footL: [420, 22], footR: [420, 22] };
    if (!sim.s) {
      const { acts, byName } = evalAll(shot, sim.t, null); sim.s = {};
      for (const a of acts) { const tg = targetsOf(a), S = (sim.s[a.A.uid] = { shown: null, key: -1 }); for (const k in tg) S[k] = { x: tg[k][0], y: tg[k][1], vx: 0, vy: 0 }; }
      sim.b = (shot.balloons || []).map((B) => { const q = balloonTarget(B, sim.t, byName); return { x: q ? q[0] : 0, y: q ? q[1] : 0, vx: 0, vy: 0 }; });
    }
    while (sim.t < t - 1e-6) {
      const DT = Math.min(DT0, t - sim.t); sim.t += DT; const { acts, byName } = evalAll(shot, sim.t, sim);
      for (const a of acts) {
        const tg = targetsOf(a), S = sim.s[a.A.uid]; for (const k in SP) { const s = S[k], [st, dm] = SP[k]; s.vx += (st * (tg[k][0] - s.x) - dm * s.vx) * DT; s.vy += (st * (tg[k][1] - s.y) - dm * s.vy) * DT; s.x += s.vx * DT; s.y += s.vy * DT; }
        const key = Math.floor(sim.t * 15 + 1e-3) + (a.t === a.ft ? sim.t : 0); if (key !== S.key) { S.key = key; const e = (k, m) => [m * Math.tanh((S[k].x - tg[k][0]) / (a.f * a.k * m)), m * Math.tanh((S[k].y - tg[k][1]) / (a.k * m))].map((v) => (Math.abs(v) < 0.7 ? 0 : v)); S.shown = { head: e('head', 24), hip: e('hip', 34), hand: e('hand', 34), foot: [e('footL', 30)[1], e('footR', 30)[1]] }; }
      }
      (shot.balloons || []).forEach((B, i) => {
        const q = balloonTarget(B, sim.t, byName), s = sim.b[i]; if (!q) return; const br = Math.sin(sim.t * 1.3 + i * 2) * 6, p = B.pull ? B.pull(sim.t) : 0;
        s.vx += ((26 + p * 60) * (q[0] + br * (1 - p) - s.x) - (3.4 + p * 5) * s.vx) * DT; s.vy += ((30 + p * 60) * (q[1] - s.y) - (3.8 + p * 5) * s.vy) * DT; s.x += s.vx * DT; s.y += s.vy * DT;
        const r = B.r(sim.t), L = (B.lenAt ? B.lenAt(sim.t) : B.len) + r, dx = s.x - q.hand[0], dy = s.y - q.hand[1], dd = Math.hypot(dx, dy); if (dd > L) { s.x = q.hand[0] + (dx / dd) * L; s.y = q.hand[1] + (dy / dd) * L; }
      });
    }
  }
  const handW = (a, side) => (a.handsW ? a.handsW[side] : a.toWorld(a.K.T[side]));
  // balloons: {col, r(t), len, hold: [[t, actor, side]], ox}: who has the string, and where the balloon wants to be
  const balloonHolder = (B, t) => { let h = B.hold[0]; for (const q of B.hold) if (t >= q[0]) h = q; return h; };
  function balloonTarget(B, t, byName) { const h = balloonHolder(B, t), a = byName[h[1]]; if (!a) return null; const hand = handW(a, h[2]), r = B.r(t), L = (B.lenAt ? B.lenAt(t) : B.len) + r, ox = B.oxAt ? B.oxAt(t) : B.ox || 0, out = [hand[0] + ox, hand[1] - Math.sqrt(Math.max(0, L * L - ox * ox))]; out.hand = hand; return out; }
  function drawBalloon(g, B, s, a, side, t, cam) {
    const r = B.r(t); if (r < 1) return; const h = handW(a, side), x = s.x - cam, y = s.y, hx = h[0] - cam, hy = h[1], sq = 1 + clamp(Math.hypot(s.vx, s.vy) / 900, 0, 0.18), ang = Math.atan2(s.vx, 600) * 0.6, L = (B.lenAt ? B.lenAt(t) : B.len) + r, sl = clamp(1 - Math.hypot(x - hx, y - hy) / L) * 40;
    g.lineCap = 'round'; g.beginPath(); g.moveTo(hx, hy); g.bezierCurveTo(hx - s.vx * 0.05 + sl, lerp(hy, y, 0.4), x + s.vx * 0.06 - sl * 0.5, y + r * 1.4 + 16, x, y + r * 1.15); g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
    g.save(); g.translate(x, y); g.rotate(ang); g.scale(1 / Math.sqrt(sq), sq); cel(g, (q) => ell(q, 0, 0, r * 0.88, r * 1.05), B.col[0], B.col[1], 3, Math.max(3, r * 0.17)); cel(g, (q) => { q.moveTo(-r * 0.14, r * 1.02); q.lineTo(r * 0.14, r * 1.02); q.lineTo(0, r * 1.2); q.closePath(); }, B.col[0], null, 2.4);
    g.beginPath(); g.ellipse(-r * 0.32, -r * 0.4, r * 0.15, r * 0.3, -0.5, 0, TAU); g.fillStyle = 'rgba(255,255,255,.6)'; g.fill(); g.restore();
  }
  function drawShadow(g, a, cam) {
    if (a.P.ride > 0.5) return; const R = a.A.st.rig, x = a.rootX - cam + a.f * a.k * ((a.K.leg[0].o[0] + a.K.leg[1].o[0]) / 2 + 4), h = a.P.jump + Math.min(a.P.fLy, a.P.fRy), sh = clamp(1 - h / 260, 0.32, 1), sp = Math.abs(a.K.leg[0].o[0] - a.K.leg[1].o[0]) * 0.28;
    g.fillStyle = `rgba(70,52,30,${0.28 * lerp(0.6, 1, sh)})`; g.beginPath(); g.ellipse(x, a.A.gy + 7 * a.k, (R.shadow + sp) * a.k * sh, 9 * a.k * sh, 0, 0, TAU); g.fill();
  }
  // everybody, back to front. An item of the nearer figure covers the farther one unless the shot says otherwise (zmap)
  function drawCast(g, shot, acts, byName, sim, t, cam) {
    const items = []; for (const a of acts) for (const it of a.A.st.items(a)) { const z0 = (a.A.zf ? a.A.zf(t) : a.A.z) * 100 + it.z; items.push({ z: shot.zmap ? shot.zmap(a, it, z0, t) ?? z0 : z0, a, f: it.f }); }
    (shot.balloons || []).forEach((B, i) => { const s = sim && sim.b && sim.b[i], h = balloonHolder(B, t), a = byName[h[1]]; if (!s || !a) return; items.push({ z: B.zAt ? B.zAt(t) : (a.A.zf ? a.A.zf(t) : a.A.z) * 100 + (B.z ?? -45), bal: 1, f: () => { boil.base = 77000 + i * 50; drawBalloon(g, B, s, a, h[2], t, cam); } }); });
    items.sort((p, q) => p.z - q.z);
    for (const it of items) { if (it.bal) { it.f(); boil.base = 0; continue; } const a = it.a; g.save(); g.translate(a.rootX - cam, a.rootY); g.scale(a.f * a.k, a.k); boil.base = a.A.uid * 5000; boil.ink = clamp(0.86 / a.k, 0.95, 1.4); g.lineJoin = 'round'; g.lineCap = 'round'; it.f(g); g.restore(); boil.base = 0; boil.ink = 1; }
  }
  // ================================================================== the storyboard (v2 acting, same story and timing)
  // Film time in seconds. Narration (recorded): CM1 3.05 "ようこそ…", CM2 11.15 "ここは、子どもも大人も…",
  // CM4 36.7 "大切な人と…", CM5 48.95 "スターライト・ワンダーパーク。あなたの笑顔を、いつまでも。"
  const SHOTS = [];
  const shot = (o) => { SHOTS.push(o); return o; };
  const look = (A, t, x, y, d = 2) => M(A, t, t + d * FR, { eX: x, eY: y }, 'o');
  const blink = (A, t) => A.blinks.push(t);
  const clearBlinks = (A, a, b) => { A.blinks = A.blinks.filter((q) => q < a || q > b); };
  // one foot is picked up, carried to x and put down (the other one holds him)
  function step(A, t, d, side, x, o = {}) { const k = side ? 'fR' : 'fL', T = d * FR, h = o.h ?? 14; M(A, t, t + T, { [k + 'x']: x }, 'io'); M(A, t, t + T * 0.5, { [k + 'y']: h }, 'o'); M(A, t + T * 0.5, t + T, { [k + 'y']: 0 }, 'i'); M(A, t - FR, t + T * 0.35, { [k + 'r']: o.off ?? 0.6 }, 'o'); M(A, t + T * 0.35, t + T, { [k + 'r']: o.heel ?? -0.25 }, 'io'); M(A, t + T, t + T + 2 * FR, { [k + 'r']: 0 }, 'o'); }
  // the whole figure shifts by dx in n frames: one foot steps in the first half, the other in the second; neither slides
  function shuffle(A, t, n, dx, o = {}) { const d = dx / A.k * (A.def.face || 1) , T = n * FR, m = t + T / 2, lead = o.lead ?? 1, a = lead ? 'fR' : 'fL', b = lead ? 'fL' : 'fR', A0 = o[a], B0 = o[b], h = o.h ?? 12; M(A, t, t + T, { x: o.to }, 'lin');
    M(A, t, m, { [a + 'x']: A0 + d / 2, [b + 'x']: B0 - d / 2 }, 'lin'); M(A, m, t + T, { [a + 'x']: A0, [b + 'x']: B0 }, 'lin');
    for (const [k, s] of [[a, t], [b, m]]) { M(A, s, s + T / 4, { [k + 'y']: h, [k + 'r']: 0.5 }, 'o'); M(A, s + T / 4, s + T / 2, { [k + 'y']: 0, [k + 'r']: o.r ?? 0 }, 'i'); } }
  // the spot he stands on becomes his new root (after steps taken with the pelvis and the feet)
  function reroot(A, t, dx, o = {}) { const L = dx / A.k; SET(A, t, Object.assign({ x: o.x, px: o.px ?? 0, fLx: o.fL ?? A.def.fLx, fRx: o.fR ?? A.def.fRx }, {})); return L; }
  const SMILE = { lU: 0.85, lL: 0.35, mS: 1, mO: 0.02, bH: 0.3, bA: 0, mR: 0, eS: 1, pu: 1 };
  const clapAt = (A, hz, t) => { A.clapHz = hz; A.clapPh = Math.PI - TAU * hz * t; };

  // ===== SCENE 01 — ようこそ！ (0 - 7.55): the board swings in; he lands, looks at us, and shows us the gate ==========
  {
    const cl = actor('clown', { name: 'clown', k: 0.84, def: { face: -1, x: 1080, mO: 0.2 } });
    clearBlinks(cl, 2, 7.6); cl.hatHand = 1; cl.holds.push({ side: 1, w: 'tb', brim: 31 });
    hop(cl, 2.1, 2.7, 1080, 230, 230); SET(cl, 2.0, { pY: 0.5, cY: 0.5, hdY: 0.4, mO: 0.6, mS: 1 });
    pose(cl, 2.72, 8, { pY: 0, cY: 0.05, hdY: 0, mO: 0.06, mS: 0.9, lU: 1, eX: 0, eY: 0 }, 'io');
    // he notices us: the eyes, then a slow pleased smile
    M(cl, 2.96, 3.02, { lU: 0.1 }, 'o'); M(cl, 3.05, 3.12, { lU: 1.05 }, 'o'); M(cl, 3.05, 3.14, { bH: 0.7, hN: -3 }, 'o');
    // hand to the brim, makes himself small ...
    pose(cl, 3.12, 7, { tb: 1, aR: 128, rR: 0.7, gR: 'grip', gL: 'relax' }, 'o', { lag: 0 }); SET(cl, 3.2, { ohR: 3 });
    pose(cl, 3.2, 8, { cr: 0.34, st: 0.9, sL: 0.9, sR: 0.7, hdP: 0.22, hN: 5, lU: 0.55, lL: 0.3, bH: 0.1, aL: -12, rL: 0.66, zL: 0.3, mS: 1 }, 'o');
    // ... and opens up: the hat swings out in a wide arc, the chest follows, the other hand is left on his heart
    SET(cl, 3.5, { htH: 1 }); M(cl, 3.5, 3.61, { tb: 0 }, 'io');
    M(cl, 3.5, 3.5 + 7 * FR, { aR: 116, rR: 1 }, 'os'); M(cl, 3.5, 3.5 + 8 * FR, { htR: 0.75 }, 'os'); M(cl, 3.5, 3.5 + 6 * FR, { wR: 0.25 }, 'o');
    pose(cl, 3.5, 7, { cr: -0.04, st: 1.08, sL: 0, sR: 0.25, bd: 0.28, ln: -0.06, cY: 0.22, hdP: -0.2, hdR: -0.08, hN: 0, lU: 1, lL: 0.3, bH: 0.8, mO: 0.55, aL: 28, rL: 0.52, zL: 0.55, gL: 'flat' }, 'os');
    M(cl, 3.74, 3.9, { st: 1.02, mO: 0.45 }, 'io');
    // the bow: the head goes down last and comes up last
    pose(cl, 3.92, 13, { ln: 0.5, bd: -0.55, cr: 0.22, st: 0.98, px: -16, cY: 0.3, hdP: 0.55, hdR: 0.12, hN: 8, lU: 0.05, lL: 0.7, mO: 0.02, mS: 1, aR: 74, rR: 1, aL: 34, rL: 0.5, zL: 0.6 }, 'slow', { lag: 1.5 });
    M(cl, 3.96, 4.36, { htR: 1.5 }, 'slow'); M(cl, 3.95, 4.3, { fRr: -0.28 }, 'io'); hold(cl, 4.5, 4.74);
    pose(cl, 4.78, 9, { ln: -0.04, bd: 0.16, cr: 0, st: 1.05, px: 0, cY: 0.12, hdP: -0.1, hdR: 0, hN: 0, lU: 1, lL: 0.25, mO: 0.35, aR: 128, rR: 1, aL: -14, rL: 0.84, zL: 0, gL: 'relax' }, 'os', { lag: 1.4 });
    M(cl, 4.8, 5.1, { htR: 0.5 }, 'io'); M(cl, 4.8, 4.95, { fRr: 0 }, 'io');
    // back on with it: he ducks to meet it, it lands a little askew, he straightens it with a push
    M(cl, 5.2, 5.4, { aR: 152, rR: 0.68, htR: -0.05 }, 'i'); pose(cl, 5.22, 5, { hdP: 0.12, sR: 0.5, lU: 0.6, eY: -0.9, mO: 0.05 }, 'io', { lag: 0 });
    SET(cl, 5.4, { htH: 0, tb: 1, htT: 0.1 }); M(cl, 5.4, 5.47, { htS: 0.68, cr: 0.16, hN: 6, st: 0.95, lU: 0.05 }, 'o'); M(cl, 5.47, 5.74, { htS: 1, htT: 0, cr: 0, hN: 0, st: 1, lU: 1, sR: 0, eY: 0 }, 'oe');
    M(cl, 5.52, 5.56, { tb: 0 }, 'lin'); SET(cl, 5.6, { ohR: 0 }); M(cl, 5.52, 5.8, { aR: 30, rR: 0.84 }, 'io'); M(cl, 5.56, 5.7, { gR: 'relax' });
    // the eyes go to the board; a beat later the head; the hand only begins
    look(cl, 5.82, 0.75, -0.9); pose(cl, 5.9, 7, { hdY: 0.55, hdP: -0.5, hdR: -0.06, bH: 0.8, mO: 0.3, mS: 1 }, 'os'); pose(cl, 5.98, 6, { aR: 62, rR: 0.72, gR: 'offer', wR: -0.5, cY: 0.22 }, 'o');
    // wind-up, across the body and down ...
    pose(cl, 6.3, 8, { cr: 0.5, st: 0.86, px: -14, ln: 0.12, bd: -0.35, cY: -0.35, pY: -0.1, hdY: 0.2, hdP: 0.1, aR: -48, rR: 0.72, zR: 0.5, gR: 'relax', wR: 0.3, aL: 26, rL: 0.5, zL: 0.6, gL: 'flat', lU: 0.5, lL: 0.4, mO: 0, eX: 0.3, eY: 0.2, sR: 0.4, sL: 0.3 }, 'o', { lag: 0.6 });
    // ... and the big sweep, up on his toes: there it is!
    M(cl, 6.58, 6.7, { aR: 60, rR: 1.02, zR: 0.15 }, 'i'); M(cl, 6.7, 6.84, { aR: 138, rR: 1, zR: 0 }, 'o'); M(cl, 6.6, 6.72, { gR: 'flat' }); M(cl, 6.72, 6.88, { gR: 'open', wR: -0.28 }, 'o');
    M(cl, 6.56, 6.72, { jump: 30, cr: -0.04, st: 1.16, fLr: 0.8, fRr: 0.7 }, 'o'); M(cl, 6.72, 6.9, { jump: 0, st: 1.08, fLr: 0.2, fRr: 0.1 }, 'i');
    pose(cl, 6.56, 6, { px: 4, ln: -0.08, bd: 0.34, cY: 0.34, pY: 0.05, hdY: 0.42, hdP: -0.42, hdR: -0.1, eX: 0.7, eY: -0.8, lU: 1, lL: 0.3, bH: 1, mO: 0.75, mS: 1, sR: 0.3, sL: 0 }, 'os');
    M(cl, 6.9, 6.97, { cr: 0.26, st: 0.93, fLr: 0, fRr: 0 }, 'o'); M(cl, 6.97, 7.16, { cr: 0, st: 1 }, 'os');
    pose(cl, 7.04, 6, { hdY: 0.06, hdP: -0.06, hdR: -0.08, eX: 0, eY: 0, mO: 0.35, lU: 0.9, lL: 0.45 }, 'io'); hold(cl, 7.34, 7.6);
    ones(cl, 3.1, 4.5); ones(cl, 4.75, 5.7); ones(cl, 5.8, 7.34);
    shot({ id: 'S01', t0: 0, t1: 7.55, actors: [cl], cam: () => 0, zoom: (t) => 1 + sstep(0, 7.5, t) * 0.035, zy: 600,
      mq: (t) => ({ appear: clamp((t - 0.5) / 0.62), t, swing: t < 1.12 ? 0 : 0.12 * Math.exp(-2.6 * (t - 1.12)) * Math.sin(8.5 * (t - 1.12)) + Math.sin(t * 1.3) * 0.006, letters: 1.12 }),
      iris: (t, act) => (t < 1.0 ? [0, 380, EASE.io(t / 1.0)] : t > 7.08 ? [act.clown.face[0], act.clown.face[1], 1 - EASE.i3(clamp((t - 7.08) / 0.47))] : null) });
  }

  // ===== SCENE 02 — 家族の来場 (7.55 - 17.95): the road to the gate; the boy cannot wait =============================
  {
    const dad = actor('dad', { name: 'dad', z: 0, def: { x: -1480 } }), mom = actor('mom', { name: 'mom', z: 1, def: { x: -1270 } }), kid = actor('kid', { name: 'kid', z: 2, def: { x: -1370 } });
    for (const A of [dad, mom, kid]) A.drag = 0.5;
    kid.holds.push({ side: 0, w: 'hL', partner: 'dad', pside: 1, share: 0.5 }, { side: 1, w: 'hR', partner: 'mom', pside: 0, share: 0.5 });
    dad.holds.push({ side: 1, w: 'hR', partner: 'kid', pside: 0, share: 0.5 }); mom.holds.push({ side: 0, w: 'hL', partner: 'kid', pside: 1, share: 0.5 });
    SET(kid, 6, { hL: 1, hR: 1, aL: -108, rL: 0.9, aR: 112, rR: 0.9, swing: 0.15, gL: 'cup', gR: 'cup', bounce: 1.35, mO: 0.3, mS: 1, hdP: -0.25, oR: 2 });
    SET(dad, 6, { hR: 1, aR: 10, rR: 0.86, gR: 'cup', swing: 0.6, mS: 0.9, hdY: 0.45, hdP: 0.14, eY: 0.3, oR: 2 }); SET(mom, 6, { x: -1220, hL: 1, aL: -14, rL: 0.84, gL: 'cup', swing: 0.5, hdY: 0.5, mS: 0.9 });
    walk(dad, 6.6, 10.25, -880); walk(kid, 6.6, 10.0, -770); walk(mom, 6.6, 10.35, -574);
    // two trotting steps, and he looks up at one of them, then at the other
    look(kid, 7.95, -0.8, -0.7); pose(kid, 8.02, 6, { hdY: -0.35, hdP: -0.5, mO: 0.45 }, 'os'); look(dad, 8.18, 0.5, 0.9); pose(dad, 8.26, 8, { hdY: 0.35, hdP: 0.42, hdR: 0.06, mO: 0.3, bH: 0.4 }, 'io'); M(dad, 8.5, 8.9, { mO: 0.05 }, 'io');
    look(kid, 8.72, 0.9, -0.8); pose(kid, 8.78, 7, { hdY: 0.75, hdP: -0.5, mO: 0.5 }, 'os'); look(mom, 8.95, -0.8, 0.8); pose(mom, 9.02, 9, { hdY: -0.3, hdP: 0.38, hdR: -0.07, mO: 0.22, mS: 1, lL: 0.3 }, 'io');
    pose(dad, 9.15, 9, { hdY: 0.55, hdP: 0.05, hdR: 0, eX: 0.2, eY: 0, bH: 0 }, 'io'); pose(mom, 9.72, 9, { hdY: 0.5, hdP: 0, hdR: 0, eX: 0.2, eY: 0, mO: 0.02, lL: 0 }, 'io');
    // --- 10.0 his eyes run to the gate; the mouth falls open; the head whips round
    look(kid, 9.9, 1, -0.55); M(kid, 9.94, 10.02, { mO: 0.5, mR: 0.8, mS: 0.2, lU: 1.2, eS: 1.12, pu: 0.8 }, 'o'); pose(kid, 10.02, 4, { hdY: 0.62, hdP: 0.05, hdR: 0 }, 'snap', { lag: 0 });
    pose(kid, 10.06, 4, { cr: 0.4, st: 0.88, hN: 3, lU: 0.7 }, 'o', { lag: 0 });
    M(kid, 9.9, 9.96, { hR: 0, gR: 'open' }, 'lin'); M(mom, 9.9, 9.96, { hL: 0 }, 'lin'); SET(kid, 9.96, { oR: 0 });
    pose(kid, 10.18, 4, { cr: -0.06, st: 1.18, up: 6, fLr: 0.5, fRr: 0.5, eS: 1.42, lU: 1.3, pu: 0.62, bH: 1.3, mO: 0.85, mR: 0.5, mS: 0.7, hr: 1, hdP: -0.25, sp: 1, aR: 78, rR: 0.9, gR: 'open' }, 'os', { lag: 0.4 });
    pose(kid, 10.34, 5, { st: 1, cr: 0.06, up: 0, fLr: 0, fRr: 0, hr: 0.45, eS: 1.25, mR: 0.2, mS: 1, aR: 104, rR: 1, gR: 'point' }, 'io', { lag: 0.5 });
    // mother has walked on a step: she looks back, a hand to her cheek later on
    pose(mom, 10.16, 6, { aL: -10, rL: 0.84, gL: 'open' }, 'o'); M(mom, 10.34, 10.5, { gL: 'relax' }); look(mom, 10.4, -1, 0.4); pose(mom, 10.5, 10, { hdY: -0.62, hdP: 0.22, cY: 0.1, bH: 0.7, mO: 0.25, aR: 14, rR: 0.7 }, 'io');
    look(dad, 10.3, 1, -0.3); pose(dad, 10.42, 8, { bH: 0.8, hdY: 0.66, hdP: -0.02, mO: 0.15, lU: 1.1 }, 'io');
    // --- he wants to go NOW. Still holding father's hand he puts a foot forward, sinks, and the chest runs on ahead
    look(kid, 10.56, -0.9, -0.5); pose(kid, 10.6, 4, { hdY: -0.2, hdP: -0.3, mO: 0.3 }, 'o', { lag: 0 });                               // a glance: hold on!
    pose(kid, 10.66, 6, { px: -9, ln: -0.18, cr: 0.36, cY: 0.35, pY: 0.72, bd: 0.2, lA: 0.5, bA: -0.7, mO: 0.1, mS: 0.9, mR: 0, hr: 0.1, aR: 40, rR: 0.6, gR: 'fist', eS: 1.05, lU: 0.95, sp: 0 }, 'o', { lag: 0.5 });
    step(kid, 10.7, 5, 1, 36, { h: 12 }); look(kid, 10.78, 1, -0.2);
    const tug = (t, k, d = 5) => { pose(kid, t, d, { px: 13 + k * 5, ln: 0.44 + k * 0.12, bd: -0.3, cr: 0.42, st: 1.1 + k * 0.03, cY: 0.86, pY: 0.66, hdY: 0.66, hdP: -0.34, hdR: 0.08, sL: 0.4, fLr: 0.75 + k * 0.1, aL: -92, rL: 1.02, mO: 0.16 + k * 0.1, mS: -0.1, mW: 1.25, lU: k > 0.6 ? 0.04 : 0.82, lL: k > 0.6 ? 1 : 0.25, lA: 0.9, bA: -1, bH: -0.2, aR: 66, rR: 0.68 }, 'snap', { lag: 0.3 }); };
    const ease = (t, d = 4) => pose(kid, t, d, { px: 5, ln: 0.2, cr: 0.34, st: 0.97, fLr: 0.35, hdP: -0.12, lU: 0.75, lL: 0.2, mO: 0.08, mS: 0.3, rL: 0.94 }, 'io', { lag: 0.3 });
    M(kid, 10.8, 10.92, { fLx: -24 }, 'io'); M(kid, 10.8, 10.86, { fLy: 7 }, 'o'); M(kid, 10.86, 10.93, { fLy: 0 }, 'i'); tug(10.88, 0.4); ease(11.16, 4); shuffle(kid, 11.18, 8, 40, { to: -730, fL: -24, fR: 36 }); tug(11.44, 0.9, 4); ease(11.7, 3); tug(11.8, 1, 4);
    // the pull arrives: wrist, elbow, shoulder, chest; then his weight, one stumbling step, and the hat comes last
    pose(dad, 10.92, 4, { aR: 58, rR: 1.02 }, 'snap', { lag: 0 }); pose(dad, 11.0, 4, { sR: -0.7, cY: 0.86, cR: 0.16 }, 'snap', { lag: 0 });
    pose(dad, 11.05, 6, { ln: 0.34, bd: -0.2, px: 16, st: 1.03, hdP: -0.3, hdR: -0.16, hX: -5, eS: 1.28, lU: 1.25, pu: 0.75, bH: 1.2, mO: 0.45, mR: 0.7, mS: 0.1, aL: -46, rL: 0.92, gL: 'open' }, 'os', { lag: 0.4 });
    M(dad, 11.08, 11.18, { fLr: 0.5 }, 'o'); step(dad, 11.14, 5, 1, 52, { h: 16 }); M(dad, 11.3, 11.38, { cr: 0.3, px: 34 }, 'o'); M(dad, 11.38, 11.56, { cr: 0.06 }, 'io');
    M(dad, 11.12, 11.24, { htY: 15, htT: -0.3 }, 'o'); M(dad, 11.24, 11.42, { htY: 0, htT: 0.16 }, 'i'); M(dad, 11.42, 11.5, { htS: 0.8 }, 'o'); M(dad, 11.5, 11.66, { htS: 1 }, 'oe');
    step(dad, 11.52, 6, 0, 22.8, { h: 10 }); pose(dad, 11.5, 9, { ln: 0.1, bd: 0, px: 37.8, hdP: 0.14, hdR: 0, hX: 0, eS: 1.02, lU: 1, pu: 1, bH: 0.6, mO: 0.12, mR: 0, mS: 1, aL: -14, rL: 0.84, gL: 'relax', sR: -0.2, cR: 0.05, cY: 0.7, aR: 44, rR: 0.96 }, 'io');
    M(dad, 11.72, 11.76, { fRx: 52.8 }, 'lin'); SET(dad, 11.9, { x: -846, px: 0, fLx: -15, fRx: 15 });
    pose(dad, 11.8, 4, { ln: 0.2, sR: -0.5, aR: 54, rR: 1.0 }, 'o', { lag: 0 }); pose(dad, 12.02, 8, { ln: 0, sR: 0, cR: 0, cY: 0.5, aR: 24, rR: 0.86, hdP: 0.3, eY: 0.7, eX: 0.5, htT: 0 }, 'io');
    // "子どもも" — he turns round: please? please!
    pose(kid, 11.98, 6, { px: 0, ln: 0, bd: 0.1, cr: 0.06, st: 1, fLr: 0, cY: 0.1, pY: 0.45, hdY: -0.5, hdP: -0.5, hdR: -0.06, eX: -0.8, eY: -0.5, eS: 1.25, lU: 1.1, lL: 0, lA: -0.45, bA: 0.6, bH: 0.8, mO: 0.4, mS: 1, mW: 1, sp: 0.8, sL: 0, aL: -100, rL: 0.8, aR: 16, rR: 0.62, gR: 'fist' }, 'io', { lag: 0.8 });
    step(kid, 12.0, 5, 1, 12, { h: 8 }); step(kid, 12.06, 5, 0, -10, { h: 8 });
    hop(kid, 12.22, 12.58, -730, -734, 46, { arms: 0, pre: 4, land: 0.5 }); hop(kid, 12.76, 13.02, -734, -738, 30, { arms: 0, pre: 4, land: 0.45 });
    SET(kid, 12.2, { ln: 0 }); pose(kid, 12.2, 5, { aR: 60, rR: 0.7 }, 'o'); M(kid, 12.3, 12.5, { mO: 0.75, lA: 0, bA: 0 }, 'io');
    // father laughs: all right, off you go. The hand opens — a clear picture of the two hands letting go
    pose(dad, 12.3, 8, { hdY: 0.5, hdP: 0.2, lU: 0.8, lL: 0.5, mS: 1, mO: 0.3, bH: 0.4 }, 'io'); laugh(dad, 12.42, 13.08, 0.75);
    M(kid, 13.06, 13.1, { hL: 0 }, 'lin'); M(dad, 13.06, 13.1, { hR: 0 }, 'lin'); M(dad, 13.05, 13.12, { gR: 'open' }); M(kid, 13.06, 13.12, { gL: 'open' });
    pose(dad, 13.06, 4, { aR: 88, rR: 0.9, wR: -0.3, hdP: 0.06, lU: 1, lL: 0.3, mO: 0.3, eX: 0.6, eY: 0.2 }, 'o', { lag: 0.5 });
    // mother is the last to laugh
    pose(mom, 12.72, 8, { aL: 30, rL: 0.5, zL: 0.25, gL: 'flat', hdP: 0.1, hdR: -0.1, sL: 0.4 }, 'io'); laugh(mom, 12.86, 14.0, 0.85); pose(mom, 13.95, 8, { aL: -8, rL: 0.88, zL: 0, gL: 'relax', hdR: 0, hdP: 0, cY: 0.56, aR: 12, rR: 0.88, sL: 0 }, 'io');
    // --- 13.1 the boy is off: down on the back foot, the legs spin, and away off the toe
    pose(kid, 13.06, 4, { px: 2, ln: -0.14, cr: 0.5, st: 0.9, bd: 0.2, pY: 0.7, cY: 0.35, hdY: 0.62, hdP: -0.05, hdR: 0, eX: 1, eY: -0.2, eS: 1.1, lU: 1, lA: 0.5, bA: -0.5, bH: 0.3, mO: 0.3, sp: 0, aL: -58, rL: 0.7, aR: 62, rR: 0.66, gL: 'fist', gR: 'fist' }, 'o', { lag: 0.3 });
    SET(kid, 13.2, { gait: 1, run: 1, tread: 7, swing: 0.5, bounce: 0.5 });
    M(kid, 13.3, 13.5, { px: 0, ln: 0.2, st: 1.08, cr: 0, cY: 0.7, tread: 0, swing: 1, bounce: 1, aL: -4, rL: 0.84, aR: 8, rR: 0.84, bd: -0.1 }, 'o'); M(kid, 13.5, 13.9, { st: 1 }, 'io');
    walk(kid, 13.42, 15.3, -60, { run: 1, ease: 'o' }); M(kid, 13.4, 13.5, { mO: 0.65, mS: 1, lA: 0, bA: 0, bH: 0.6 }, 'o');
    pose(kid, 15.08, 6, { ln: -0.14, px: -8, cr: 0.2, hdP: -0.1 }, 'o'); pose(kid, 15.3, 6, { ln: 0, px: 0, cr: 0 }, 'os');
    // father: the wind of it takes his hat; he claps it on and hurries after
    pose(dad, 13.38, 4, { eS: 1.3, lU: 1.25, bH: 1.3, mO: 0.6, mR: 0.6, lL: 0, hdP: -0.16, hdY: 0.68, st: 1.05, sL: 0.5, sR: 0.5 }, 'os', { lag: 0 }); M(dad, 13.38, 13.54, { htY: 40, htT: 0.35 }, 'o'); M(dad, 13.54, 13.72, { htY: 0, htT: 0.05 }, 'i'); M(dad, 13.72, 13.78, { htS: 0.66, hN: 5, cr: 0.16 }, 'o'); M(dad, 13.78, 13.98, { htS: 1, htT: 0, hN: 0, cr: 0 }, 'oe');
    dad.holds.push({ side: 0, w: 'tb', brim: -44 }); pose(dad, 13.5, 6, { aL: -150, rL: 0.8, gL: 'flat' }, 'io', { lag: 0 }); M(dad, 13.66, 13.74, { tb: 1 }, 'io'); SET(dad, 13.6, { ohL: 3 });
    pose(dad, 13.76, 7, { eS: 1.02, lU: 1, bH: 0.3, mO: 0.35, mR: 0, mS: 0.9, hdP: 0, st: 1, sL: 0.3, sR: 0, aR: 30, rR: 0.72, wR: 0, gR: 'fist' }, 'io');
    walk(dad, 13.86, 16.55, -398, { run: 0.75 }); M(dad, 14.9, 15.0, { tb: 0 }, 'io'); SET(dad, 15.0, { ohL: 0 }); pose(dad, 14.9, 8, { aL: -6, rL: 0.84, gL: 'fist', sL: 0 }, 'io'); M(dad, 14.6, 15.4, { sw: 1 }, 'io'); pose(dad, 15.2, 10, { mO: 0.5, mS: 0.35, hdP: -0.12, lA: -0.3, bA: 0.5 }, 'io');
    look(mom, 14.0, 0.3, 0); walk(mom, 14.02, 16.4, -218, { run: 0.3 }); pose(mom, 14.0, 10, { hdY: 0.55, mO: 0.2, aL: -10, aR: 20, rR: 0.76 }, 'io');
    // the boy turns in the gate and jumps and waves them on
    pose(kid, 15.34, 7, { pY: -0.4, cY: -0.5, hdY: -0.55, eX: -0.6, eY: -0.1, mO: 0.6, sp: 0.4 }, 'io', { lag: 1.3 }); step(kid, 15.36, 5, 1, 8, { h: 10 }); step(kid, 15.44, 5, 0, -12, { h: 10 });
    for (const [a, b, h] of [[15.62, 15.9, 40], [16.06, 16.34, 48], [16.5, 16.76, 32]]) hop(kid, a, b, -60, -60, h, { arms: 0, pre: 4, land: 0.5 });
    pose(kid, 15.56, 6, { aR: 150, rR: 0.96, gR: 'open', aL: -26, rL: 0.7 }, 'os'); M(kid, 15.7, 15.8, { wv: 1 }, 'io'); M(kid, 16.76, 16.86, { wv: 0 }, 'io'); pose(kid, 16.8, 5, { aR: 20, rR: 0.7, gR: 'fist', aL: -20, rL: 0.7, gL: 'fist' }, 'io');
    // father arrives puffing, hands on his knees; then the two of them laugh
    for (const i of [0, 1]) dad.holds.push({ side: i, w: 'kn', z: 0.2, to: (B, a) => a.toWorld([a.K.leg[i].knee[0], a.K.leg[i].knee[1] - 12]) });
    M(dad, 16.46, 16.68, { kn: 1 }, 'io'); M(dad, 17.16, 17.3, { kn: 0 }, 'io');
    pose(dad, 16.46, 8, { cr: 0.5, ln: 0.66, bd: -0.55, px: -20, aL: 34, rL: 0.84, aR: 42, rR: 0.84, gL: 'cup', gR: 'cup', hdP: 0.32, hdR: 0.1, mO: 0.6, mS: 0.3, mR: 0.3, lU: 0.5, sL: 0.5, sR: 0.5 }, 'o');
    for (const t of [16.74, 16.98]) { M(dad, t, t + 4 * FR, { st: 1.05, sL: 1, sR: 1, mO: 0.7 }, 'io'); M(dad, t + 4 * FR, t + 7 * FR, { st: 0.97, sL: 0.3, sR: 0.3, mO: 0.35 }, 'io'); }
    pose(dad, 17.18, 8, { cr: 0, ln: -0.05, bd: 0.2, px: 0, st: 1, aL: -8, rL: 0.88, aR: 12, rR: 0.88, gL: 'relax', gR: 'relax', hdP: -0.08, hdR: 0, mO: 0.4, mS: 1, mR: 0, lU: 1, lL: 0.3, bH: 0.5, lA: 0, bA: 0, sw: 0, sL: 0, sR: 0 }, 'os');
    look(mom, 16.78, -0.8, 0.2); pose(mom, 16.86, 8, { hdY: -0.5, cY: 0.2, hdP: 0.1, aL: 28, rL: 0.5, zL: 0.25, gL: 'flat' }, 'io'); laugh(mom, 17.02, 17.5, 0.8); look(mom, 17.4, 0.3, 0); pose(mom, 17.45, 8, { hdY: 0.55, cY: 0.56, aL: -8, rL: 0.86, zL: 0, gL: 'relax' }, 'io');
    // through the gate, the others after him
    pose(kid, 16.94, 6, { pY: 0.66, cY: 0.6, hdY: 0.6, eX: 0.5, eY: -0.2, ln: -0.1, cr: 0.3 }, 'io', { lag: 0.8 }); pose(kid, 17.12, 5, { ln: 0.1, cr: 0 }, 'o');
    walk(kid, 17.14, 18.4, 520, { run: 1, keep: true }); walk(dad, 17.6, 19, 90, { keep: true, run: 0 }); walk(mom, 17.5, 19, 260, { keep: true, run: 0 });
    ones(kid, 9.86, 10.6); ones(kid, 10.62, 12.1); hold(kid, 10.52, 10.58); ones(dad, 10.9, 11.95); ones(dad, 13.3, 14.1); ones(kid, 13.0, 13.5);
    const camAt = (t) => (t < 10.1 ? lerp(-1220, -775, (t - 7.55) / 2.55) : t < 10.5 ? lerp(-775, -760, EASE.o((t - 10.1) / 0.4)) : t < 13.35 ? -760 : t < 17.0 ? lerp(-760, -150, EASE.io3((t - 13.35) / 3.65)) : lerp(-150, -90, (t - 17) / 1));
    shot({ id: 'S02', t0: 7.55, t1: 17.95, actors: [dad, mom, kid], cam: camAt, zoom: (t) => 1 + 0.16 * sstep(10.3, 10.9, t) * (1 - sstep(13.2, 14.2, t)), zy: 620,
      extra: (g, t, cam) => dust(g, t, cam, 13.25, -735, 1), iris: (t, act) => (t < 8.1 ? [act.kid.face[0], act.kid.face[1] - 30, EASE.io(clamp((t - 7.55) / 0.55))] : null) });
  }
  // dust puffs where someone takes off (a cel cloud that swells and thins out)
  function dust(g, t, cam, t0, x, dir) {
    const k = t - t0; if (k < 0 || k > 0.8) return;
    for (let i = 0; i < 4; i++) { const u = clamp((k - i * 0.05) / 0.7); if (u <= 0) continue; const r = 10 + u * 22 - i * 2, cx = x - cam - dir * (16 + i * 16 + u * 30), cy = GROUND - 8 - u * 14 - i * 4; const w = r * (u < 0.55 ? 1 : 1 - (u - 0.55) / 0.5); if (w < 2) continue; cel(g, (q) => { circle(q, cx, cy, w); circle(q, cx + w * 0.7, cy + 3, w * 0.7); }, '#efe4c8', '#d3c39c', 2.4, 3); }
  }
  // ===== SCENE 03 — ピエロとの出会い (17.95 - 31.15): the clown, the hat, the balloons ================================
  {
    const X = 930, CX = X + 158, KX = X - 92, K2 = X - 34;
    const dad = actor('dad', { name: 'dad', z: 0, def: { x: X - 690 } }), mom = actor('mom', { name: 'mom', z: 1, def: { x: X - 570 } }), kid = actor('kid', { name: 'kid', z: 4, def: { x: X - 420 } });
    const cl = actor('clown', { name: 'clown', z: 3, k: 0.8, def: { face: -1, x: X + 740, hdY: 0.35, cY: 0.25 } });
    cl.hatHand = 1; clearBlinks(cl, 21, 27.4); clearBlinks(kid, 20, 21.4); clearBlinks(kid, 27.8, 29);
    // --- they come in, each looking at something else
    walk(kid, 17.3, 19.25, KX); walk(mom, 17.3, 19.5, X - 218); walk(dad, 17.3, 19.72, X - 335);
    SET(kid, 17.3, { bounce: 1.4, hdY: 0.5, hdP: -0.45, eY: -0.4, mO: 0.5, mS: 1, aL: -14, aR: 14, rL: 0.8, rR: 0.8 }); SET(mom, 17.3, { hdY: 0.3, hdP: -0.4, eY: -0.4, mO: 0.15, mS: 1, hdR: -0.06 }); SET(dad, 17.3, { hdY: 0.55, hdP: -0.2, eY: -0.3, mS: 1, mO: 0.1 });
    look(kid, 18.42, -0.9, -0.5); pose(kid, 18.5, 7, { hdY: -0.4, hdP: -0.4 }, 'os'); pose(kid, 19.2, 7, { hdY: 0.35, hdP: -0.6, eX: 0.3, eY: -0.7, aL: -14, aR: 14 }, 'io');
    look(dad, 18.62, -0.6, -0.6); pose(dad, 18.72, 10, { hdY: 0.15, hdP: -0.35, hdR: -0.06 }, 'io'); pose(mom, 19.05, 10, { aL: 22, rL: 0.58, zL: 0.3, aR: -14, rR: 0.58, zR: 0.45, gL: 'flat', gR: 'flat', hdY: 0.1 }, 'io');
    // --- 19.55 he bounds in; each hop is smaller, and the last one turns into a long slide on those shoes
    hop(cl, 19.55, 20.05, X + 740, X + 355, 150); hop(cl, 20.2, 20.62, X + 355, X + 262, 92, { pre: 3 }); hop(cl, 20.8, 21.08, X + 262, X + 226, 36, { pre: 3, arms: 0, land: 0.3 });
    SET(cl, 19.4, { mO: 0.5, mS: 1, pY: 0.4, cY: 0.4, hdY: 0.5 });
    M(cl, 21.08, 21.4, { x: CX }, 'o3'); M(cl, 21.06, 21.16, { ln: -0.34, bd: 0.2, px: -26, cr: 0.42, st: 0.96, fLr: -0.42, fRr: -0.34, fLx: 12, fRx: 40, aL: -76, rL: 0.95, aR: 84, rR: 0.95, gL: 'open', gR: 'open', lU: 1.2, mO: 0.35, mR: 0.3 }, 'o');
    M(cl, 21.34, 21.5, { ln: 0, bd: 0, px: 0, cr: 0.5, fLr: 0, fRr: 0, lU: 1, mR: 0 }, 'io'); step(cl, 21.38, 4, 0, -18, { h: 10 }); step(cl, 21.46, 4, 1, 18, { h: 8 }); ones(cl, 19.4, 21.6);
    // the boy: the eyes first, then the face, a real take, and then he cannot keep still
    look(kid, 20.06, 1, 0.05); pose(kid, 20.1, 3, { hdY: 0.6, hdP: 0.05, hdR: 0, mO: 0.25, mR: 0.5, cr: 0.2, st: 0.94 }, 'o', { lag: 0 });
    pose(kid, 20.16, 4, { eS: 1.42, lU: 1.3, pu: 0.65, sp: 1, mO: 0.85, mR: 0.3, mS: 0.9, hr: 1, bH: 1.2, cr: -0.05, st: 1.14, hdP: -0.16, aL: -44, aR: 50, gL: 'open', gR: 'open' }, 'os', { lag: 0.3 }); pose(kid, 20.32, 5, { st: 1, cr: 0, hr: 0.4, eS: 1.25, pu: 0.9 }, 'io', { lag: 0 });
    hop(kid, 20.5, 20.78, KX, KX, 40, { arms: 0, pre: 4, land: 0.5 }); hop(kid, 20.96, 21.24, KX, KX, 48, { arms: 0, pre: 4, land: 0.5 }); pose(kid, 20.44, 5, { aL: -34, rL: 0.7, aR: 40, rR: 0.7, gL: 'fist', gR: 'fist' }, 'io');
    pose(kid, 21.34, 8, { aL: 20, rL: 0.56, zL: 0.35, aR: -8, rR: 0.56, zR: 0.5, eS: 1.12, mO: 0.35, mS: 1, hr: 0.1, hdP: 0, sL: 0.4, sR: 0.4, ln: 0.06 }, 'io');
    // the parents only follow him with their eyes at first
    look(dad, 20.2, 1, 0.1, 3); look(mom, 20.3, 1, 0, 3); pose(mom, 20.5, 9, { hdY: 0.55, hdP: 0, hdR: 0.05, bH: 0.5, mO: 0.2 }, 'io'); pose(dad, 20.66, 9, { hdY: 0.6, hdP: 0.02, hdR: 0, bH: 0.7, mO: 0.2 }, 'io');
    look(mom, 21.1, 0.7, 0.25, 4); look(dad, 21.16, 0.7, 0.25, 4); pose(dad, 21.2, 10, { aL: -28, rL: 0.56, aR: 30, rR: 0.56, gL: 'fist', gR: 'fist', mO: 0.06, bH: 0.2 }, 'io');
    // --- he is down at the boy's height. Hand to the hat — the hat comes off — the arm opens in an arc — the bow
    pose(cl, 21.5, 5, { pY: 0.08, cY: 0.35, hdY: 0.5, hdP: 0.1, eX: 0.6, eY: 0.2, aL: -18, rL: 0.84, gL: 'relax', mO: 0.12, mS: 1, lU: 0.9, lL: 0.3, cr: 0.52 }, 'io');
    cl.holds.push({ side: 1, w: 'tb', brim: 31 }); pose(cl, 21.5, 5, { tb: 1, aR: 128, rR: 0.7, gR: 'grip' }, 'o', { lag: 0 }); SET(cl, 21.58, { ohR: 3 }); M(cl, 21.66, 21.74, { sR: 0.6, htS: 0.94 }, 'io');
    SET(cl, 21.78, { htH: 1, aR: 138, rR: 0.74, htS: 1 }); M(cl, 21.78, 21.88, { tb: 0 }, 'io'); M(cl, 21.78, 22.0, { aR: 104, rR: 1, htR: 0.9, sR: 0 }, 'os'); pose(cl, 21.78, 6, { bH: 0.7, mO: 0.45, cr: 0.3, st: 1.05, bd: 0.18, hdP: -0.12 }, 'os', { lag: 0.4 });
    pose(cl, 22.04, 9, { ln: 0.44, bd: -0.5, cr: 0.42, st: 0.98, px: -12, hdP: 0.5, hdR: 0.1, hN: 7, lU: 0.06, lL: 0.7, mO: 0.02, aR: 60, rR: 1, htR: 1.5, aL: -96, rL: 0.9, gL: 'open', wL: 0.3, bH: 0.2 }, 'slow', { lag: 0.9 });
    pose(cl, 22.4, 7, { ln: 0.06, bd: 0, cr: 0.34, st: 1.02, px: 0, hdP: 0.06, hdR: -0.06, hN: 0, lU: 1, lL: 0.25, mO: 0.3, aL: -14, rL: 0.8, gL: 'relax', wL: 0, eX: 0.7, eY: 0.2, bH: 0.6 }, 'os', { lag: 0.7 });
    // --- the hat is turned over under the boy's nose: nothing in it? He leans in. A hand goes in ...
    pose(cl, 22.62, 7, { aR: 66, rR: 0.84, zR: 0.2, htR: 2.9, lU: 0.6, lL: 0.4, hdR: 0.08, mO: 0.1, bA: 0.4 }, 'io'); look(cl, 22.62, 0.9, 0.3);
    pose(kid, 22.66, 7, { ln: 0.26, px: 8, bd: -0.15, hdP: 0.14, eY: 0.1, mO: 0.14, mR: 0.5, mS: 0.4, aL: -24, rL: 0.84, aR: -18, rR: 0.84, zL: 0, zR: 0, gL: 'relax', gR: 'relax', sL: 0, sR: 0, fLr: 0.3 }, 'io');
    cl.holds.push({ side: 0, w: 'rh', z: 0.5, to: (B, a) => a.toWorld([a.K.T[1][0] - 2, a.K.T[1][1] - 24]) });
    pose(cl, 22.84, 5, { aL: 40, rL: 0.8, zL: 0.55, cY: 0.5, gL: 'flat' }, 'io', { lag: 0 }); M(cl, 22.84, 23.0, { rh: 1 }, 'io'); M(cl, 22.98, 23.06, { gL: 'grip' }); M(cl, 23.0, 23.1, { cr: 0.44, sL: -0.4, lU: 0.5 }, 'o');
    // ... 23.12 pop! up they come, well clear of his face
    M(cl, 23.1, 23.2, { rh: 0 }, 'lin'); M(cl, 23.1, 23.18, { aL: -60, rL: 0.9, zL: 0.3 }, 'i'); M(cl, 23.18, 23.32, { aL: -146, rL: 0.94, zL: 0 }, 'os');
    pose(cl, 23.1, 6, { cr: 0.04, st: 1.1, sL: 0.3, cY: 0.1, hdY: 0.1, hdP: -0.3, hdR: 0.1, eX: -0.7, eY: -0.8, lU: 1.1, lL: 0.2, mO: 0.65, mS: 1, bH: 0.9, bA: 0 }, 'os', { lag: 0.4 }); M(cl, 23.3, 23.45, { st: 1 }, 'io');
    pose(kid, 23.14, 4, { ln: -0.16, px: -6, bd: 0.2, hdP: -0.55, hdY: 0.5, eX: 0.6, eY: -0.9, eS: 1.35, lU: 1.25, mO: 0.75, mR: 0.3, mS: 0.9, sp: 1, hr: 0.8, aL: -56, rL: 0.9, aR: 48, rR: 0.9, gL: 'open', gR: 'open', fLr: 0 }, 'os', { lag: 0.4 }); M(kid, 23.5, 23.8, { hr: 0.1, eS: 1.15 }, 'io');
    look(mom, 23.24, 0.8, -0.8); pose(mom, 23.34, 7, { hdP: -0.35, mO: 0.35, bH: 0.8 }, 'io'); look(dad, 23.32, 0.8, -0.7); pose(dad, 23.44, 8, { hdP: -0.25, bH: 0.8, mO: 0.15 }, 'io');
    // the hat goes back on; a hand on the hip: pleased with himself, and not looking
    M(cl, 23.3, 23.5, { aR: 146, rR: 0.7, htR: 0, zR: 0 }, 'io'); M(cl, 23.38, 23.5, { tb: 1 }, 'io'); SET(cl, 23.5, { htH: 0, htT: 0.08, ohR: 3 }); M(cl, 23.5, 23.57, { htS: 0.68, hN: 6, lU: 0.1 }, 'o'); M(cl, 23.57, 23.82, { htS: 1, htT: 0, hN: 0, lU: 0.62 }, 'oe');
    M(cl, 23.62, 23.68, { tb: 0 }, 'lin'); SET(cl, 23.68, { ohR: 0 }); pose(cl, 23.62, 8, { aR: 32, rR: 0.56, gR: 'fist', wR: 0 }, 'io', { lag: 0 });
    pose(cl, 23.68, 7, { hdY: 0.25, hdP: -0.16, hdR: -0.06, eX: 0.5, eY: 0, lL: 0.45, mO: 0.02, mS: 1, mA: 0.5, bH: 0.7, cY: 0.15 }, 'io');
    // --- 24.08 the strings go tight: wrist, elbow, shoulder — heels — and only then the toes
    M(cl, 24.06, 24.14, { aL: -149, rL: 1.03, wL: -0.2 }, 'snap'); M(cl, 24.12, 24.2, { sL: 1.2, st: 1.07, cR: -0.1 }, 'o'); pose(cl, 24.1, 3, { eS: 1.2, lU: 1.15, bH: 1.1, mA: 0.2, hdR: 0.08 }, 'o', { lag: 0 }); M(cl, 24.14, 24.26, { cr: -0.05, fLr: 0.35, fRr: 0.3 }, 'io');
    pose(cl, 24.24, 3, { eS: 1, lU: 0.55, lL: 0.45, mS: 1, mA: 0.6, bH: 0.6, hdR: -0.04, hdP: -0.14 }, 'io', { lag: 0 });            // (as if he had meant to)
    M(cl, 24.26, 24.44, { st: 1.13, fLr: 1.05, fRr: 1.0 }, 'i'); M(cl, 24.44, 25.4, { jump: 168 }, 'io'); M(cl, 24.46, 24.6, { st: 1.05, fLr: 0.9, fRr: 0.75, fLx: -9, fRx: 9, fLy: 4, ln: 0.03 }, 'o');
    // only the eyes go down. Nobody moves. ... Then the legs find out, one after the other
    M(cl, 24.56, 24.62, { eX: 0.15, eY: 1, lU: 0.72 }, 'o');
    M(cl, 24.84, 24.9, { eS: 1.22, lU: 1.15, lL: 0, bH: 1.1, mS: -0.1, mA: 0, mO: 0.12, mW: 1.1 }, 'o');
    [[24.86, 0], [24.96, 1], [25.07, 0], [25.17, 1], [25.28, 0], [25.4, 1], [25.56, 0], [25.74, 1]].forEach(([t, s], i) => { const k = s ? 'fR' : 'fL', b = s ? 9 : -9, v = i > 5 ? 0.55 : 1; M(cl, t, t + 0.085, { [k + 'x']: b + 30 * v, [k + 'y']: 44 * v, [k + 'r']: -0.5 * v }, 'o'); M(cl, t + 0.1, t + 0.22, { [k + 'x']: b - 20 * v, [k + 'y']: 20 * v, [k + 'r']: 1.05 }, 'io'); M(cl, t + 0.22, t + 0.34, { [k + 'x']: b, [k + 'y']: 3, [k + 'r']: 0.8 }, 'io'); });
    M(cl, 24.9, 25.05, { aR: 74, rR: 0.92, gR: 'open', ln: 0.1 }, 'os'); for (let t = 25.05, i = 0; t < 25.34; t += 0.1, i++) M(cl, t, t + 0.1, { aR: i % 2 ? 86 : 48 }, 'io');
    // he looks at us: ... well
    pose(cl, 25.36, 6, { hdY: 0, hdP: 0, hdR: 0.1, eX: 0, eY: 0, eS: 1, lU: 0.95, mS: 0.5, mO: 0.02, mX: 0.3, mW: 1, bA: 0.7, bH: 0.7, sw: 1, aR: 62, rR: 0.72, wR: 0.7, sR: 0.9, gR: 'open' }, 'io'); M(cl, 25.58, 25.7, { mO: 0.3, mS: 0.9, lL: 0.4, mX: 0 }, 'o'); M(cl, 25.5, 25.8, { ln: -0.04 }, 'io');
    // --- 25.92 the air goes out. He falls. Toes, knees, seat; the hat is the last to come down
    pose(cl, 25.94, 3, { eS: 1.35, lU: 1.3, lL: 0, pu: 0.6, bA: 0, bH: 1.3, mO: 0.2, mR: 1, mS: 0, sw: 0, eY: -1, eX: -0.4, hdP: -0.3, sR: 0.2 }, 'snap', { lag: 0 });
    M(cl, 26.1, 26.42, { jump: 0 }, 'i'); pose(cl, 26.1, 4, { st: 1.22, hr: 1, mO: 0.95, eY: 1, eX: 0, hdP: 0.14, aR: 132, rR: 0.98, gR: 'open', wR: 0 }, 'o', { lag: 0 }); M(cl, 26.08, 26.36, { fLx: -20, fRx: 20, fLy: 0, fRy: 0, fLr: 0.85, fRr: 0.7, ln: 0 }, 'io'); M(cl, 26.14, 26.4, { htY: 26, htT: 0.1 }, 'io');
    M(cl, 26.42, 26.46, { fLr: 0, fRr: 0, cr: 0.5, st: 1 }, 'lin'); M(cl, 26.46, 26.53, { cr: 1.1, st: 0.66, hS: 0.84, sL: 0.8, sR: 0.8, hN: 8 }, 'o'); M(cl, 26.42, 26.52, { aL: -112, rL: 0.95, aR: 74, rR: 0.95, lU: 0.02, mO: 0.15, mS: 0.2, mR: 0, hr: 0.4 }, 'o');
    M(cl, 26.44, 26.53, { htY: 0 }, 'i'); M(cl, 26.53, 26.58, { htS: 0.62 }, 'o'); M(cl, 26.58, 26.68, { htS: 1.06, htY: 15, htT: -0.14 }, 'o'); M(cl, 26.68, 26.82, { htY: 0, htT: 0.05 }, 'i'); M(cl, 26.82, 26.86, { htS: 0.86 }, 'o'); M(cl, 26.86, 27.02, { htS: 1, htT: 0 }, 'oe'); hold(cl, 26.53, 26.6);
    // ... which was all part of the act
    pose(cl, 26.62, 7, { cr: -0.02, st: 1.1, hS: 1, hN: 0, sL: 0.1, sR: 0, ln: -0.05, bd: 0.22, cY: 0.2, hdY: 0.3, hdP: -0.14, hdR: -0.1, eS: 1, pu: 1, eX: 0.5, eY: 0, lU: 0.06, lL: 0.9, mO: 0.6, mS: 1, mW: 1.05, bH: 0.5, hr: 0, aL: -140, rL: 0.94, aR: 112, rR: 1, gR: 'open', wR: -0.2 }, 'os', { lag: 0.6 });
    M(cl, 26.64, 26.78, { fRx: 42, fRr: -0.5 }, 'os'); M(cl, 26.64, 26.7, { fRy: 12 }, 'o'); M(cl, 26.7, 26.8, { fRy: 0 }, 'i'); M(cl, 26.86, 27.0, { st: 1 }, 'io'); M(cl, 26.98, 27.1, { lU: 1, lL: 0.3 }, 'io'); step(cl, 27.2, 5, 1, 18, { h: 8 });
    ones(cl, 21.5, 24.56); hold(cl, 24.66, 24.8); ones(cl, 24.8, 25.6); ones(cl, 25.9, 27.1);
    // --- how they laugh: the boy at once, his father after him, his mother last
    pose(kid, 24.5, 5, { eY: -0.9, mO: 0.6, hdP: -0.6, aL: -40, aR: 36, px: 0, ln: 0 }, 'o'); laugh(kid, 24.64, 25.86, 1); pose(kid, 24.76, 6, { aL: 24, rL: 0.56, zL: 0.4, aR: 100, rR: 0.98, gR: 'point', gL: 'flat', hdP: -0.3, bd: 0.1 }, 'io');
    pose(dad, 24.5, 5, { eY: -0.8, bH: 1, hdP: -0.36, mO: 0.35, mR: 0.4 }, 'io'); laugh(dad, 24.95, 25.95, 1); pose(dad, 25.0, 8, { aL: 26, rL: 0.6, zL: 0.35, gL: 'flat', aR: 20, rR: 0.7, mR: 0, ln: -0.08, gR: 'relax' }, 'io');
    pose(mom, 24.54, 6, { eY: -0.9, hdP: -0.45, bH: 1, mO: 0.45, mR: 0.6 }, 'io'); laugh(mom, 25.12, 26.0, 0.9); pose(mom, 25.1, 8, { aR: -6, rR: 0.56, zR: 0.5, ohR: 3, gR: 'flat', aL: 18, rL: 0.62, hdR: 0.1, mR: 0, gL: 'flat' }, 'io');
    // the fall: three flinches, one after another; then they clap
    pose(kid, 26.0, 4, { eS: 1.35, lU: 1.3, mO: 0.6, mR: 0.9, mS: 0.1, hdP: -0.4, aR: 40, rR: 0.7, gR: 'open', bd: 0 }, 'os', { lag: 0 }); pose(dad, 26.08, 4, { eS: 1.25, lU: 1.2, mO: 0.4, mR: 0.8, mS: 0.1, hdP: -0.16, aL: -30, aR: 40, gR: 'open' }, 'os', { lag: 0 }); pose(mom, 26.12, 4, { eS: 1.2, lU: 1.2, mO: 0.35, mR: 0.8, hdR: 0 }, 'os', { lag: 0 });
    for (const [A, t, h] of [[kid, 26.44, 1], [dad, 26.48, 0.6], [mom, 26.5, 0.7]]) { M(A, t, t + 0.07, { lU: 0.05, sL: h, sR: h, cr: 0.14 * h, hN: 5 * h }, 'o'); M(A, t + 0.1, t + 0.28, { lU: 1, sL: 0, sR: 0, cr: 0, hN: 0 }, 'os'); }
    pose(kid, 26.6, 5, { eS: 1.1, mO: 0.5, mR: 0, mS: 1, hdP: -0.16, eY: -0.2 }, 'os'); M(kid, 26.64, 26.76, { clap: 1 }, 'io'); clapAt(kid, 5.2, 26.9); laugh(kid, 26.7, 27.4, 0.7);
    pose(dad, 26.74, 6, { eS: 1, mO: 0.35, mR: 0, mS: 1, hdP: 0, lU: 1, eY: 0 }, 'io'); M(dad, 26.84, 26.98, { clap: 1 }, 'io'); clapAt(dad, 3.4, 27.1); pose(mom, 26.8, 6, { eS: 1, mO: 0.25, mR: 0, mS: 1, hdP: 0, eY: 0, ohR: 0 }, 'io'); M(mom, 26.98, 27.1, { clap: 1 }, 'io'); clapAt(mom, 4.3, 27.2);
    M(kid, 27.3, 27.42, { clap: 0 }, 'io'); M(dad, 27.66, 27.8, { clap: 0 }, 'io'); M(mom, 27.8, 27.94, { clap: 0 }, 'io');
    pose(dad, 27.64, 8, { aL: -10, rL: 0.86, aR: 14, rR: 0.86, zL: 0, gL: 'relax', gR: 'relax', mO: 0.05, hdP: 0.08, eY: 0.2, lL: 0.3, lU: 0.9, ln: 0 }, 'io'); pose(mom, 27.78, 9, { aL: 20, rL: 0.58, zL: 0.3, aR: -12, rR: 0.58, zR: 0.45, hdP: 0.1, hdR: 0.1, eY: 0.2, mO: 0.05, lL: 0.35, lU: 0.9 }, 'io');
    // --- the present. Knees first, down to where the boy's eyes are; the free hand takes the red string out of the bunch
    pose(cl, 27.24, 7, { aL: -96, rL: 0.84, aR: 30, rR: 0.8, gR: 'relax', bd: 0, ln: 0, hdR: 0.04, hdP: 0, mO: 0.1, lU: 0.9, lL: 0.35, mA: 0, wR: 0, wL: 0 }, 'io');
    pose(cl, 27.38, 11, { cr: 1.12, ln: 0.14, bd: -0.18, px: 6, hdY: 0.42, hdP: 0.06, cY: 0.35, pY: 0.2, eX: 0.6, eY: 0, fLr: 0.5 }, 'slow', { lag: 0.6 });
    cl.holds.push({ side: 1, w: 'tk', z: 0.4, to: (B, a) => a.toWorld([a.K.T[0][0] + 6, a.K.T[0][1] - 16]) }); pose(cl, 27.5, 6, { aL: -62, rL: 0.74, zL: 0.35 }, 'io', { lag: 0 }); M(cl, 27.52, 27.7, { tk: 1, aR: 10, rR: 0.7, zR: 0.5 }, 'io'); M(cl, 27.64, 27.72, { gR: 'grip' }); look(cl, 27.5, -0.5, -0.1); look(cl, 27.76, 0.7, 0.05);
    M(cl, 27.78, 27.9, { tk: 0 }, 'io'); pose(cl, 27.78, 7, { aR: 68, rR: 0.94, zR: 0.1, hdR: 0.1, mO: 0.2, bH: 0.6 }, 'slow', { lag: 0 }); pose(cl, 27.86, 7, { aL: -118, rL: 0.84, zL: 0 }, 'io', { lag: 0 });
    walk(kid, 27.34, 27.9, K2); pose(kid, 27.36, 6, { aL: -14, rL: 0.78, aR: 14, rR: 0.78, zL: 0, zR: 0, gL: 'relax', gR: 'relax', eS: 1.1, mO: 0.3, hdP: -0.06, hdY: 0.55, eX: 0.7, eY: 0 }, 'io');
    look(kid, 27.88, 0.8, -0.75); pose(kid, 27.94, 5, { hdP: -0.24, eS: 1.3, sp: 1, mO: 0.35, mR: 0.5, bH: 0.9, sL: 0.5, sR: 0.3 }, 'o');
    // the small fingers close on it; for a moment they both have it; then the glove opens
    kid.holds.push({ side: 1, w: 'tk', z: 0.2, to: (B) => { const h = B.clown.toWorld(B.clown.K.T[1]); return [h[0] - 7, h[1] - 15]; } }); pose(kid, 28.02, 6, { ln: 0.14, px: 7, fLr: 0.35 }, 'io'); pose(kid, 28.5, 6, { ln: 0, px: 0, fLr: 0 }, 'io'); pose(kid, 28.04, 5, { aR: 92, rR: 0.9, gR: 'open' }, 'io', { lag: 0 }); M(kid, 28.06, 28.24, { tk: 1 }, 'io'); M(kid, 28.24, 28.3, { gR: 'grip' });
    look(kid, 28.3, 0.9, 0); M(kid, 28.34, 28.44, { mO: 0.7, mR: 0, mS: 1, eS: 1.2, lL: 0.15, sL: 0, sR: 0 }, 'os'); M(cl, 28.4, 28.48, { gR: 'open' }); M(cl, 28.3, 28.42, { lU: 0.75, lL: 0.55, mS: 1, mO: 0.25, hdR: 0.14 }, 'io');
    M(kid, 28.46, 28.54, { tk: 0 }, 'lin'); pose(kid, 28.44, 5, { aR: 120, rR: 1, zR: 0 }, 'o', { lag: 0 }); pose(kid, 28.46, 5, { hdP: -0.5, hdY: 0.45, eY: -0.9, eX: 0.5, hdR: -0.06 }, 'io');
    pose(cl, 28.5, 6, { aR: 52, rR: 0.76, gR: 'relax' }, 'io'); pose(cl, 28.56, 10, { cr: 0, ln: 0, bd: 0, px: 0, pY: 0, cY: 0.25, hdR: 0.04, hdP: 0.14, eY: 0.4, fLr: 0, mO: 0.15, lU: 0.95, lL: 0.3, aL: -128, rL: 0.84, aR: 26, rR: 0.84 }, 'slow', { lag: 0.8 });
    hop(kid, 28.74, 29.0, K2, K2, 46, { arms: 0, pre: 4, land: 0.5 }); hop(kid, 29.2, 29.46, K2, K2, 34, { arms: 0, pre: 4, land: 0.42 }); M(kid, 28.7, 28.8, { aL: -50, gL: 'open', mO: 0.8 }, 'o'); pose(kid, 29.62, 8, { aL: -16, gL: 'relax', hdP: -0.5, mO: 0.35, eS: 1.1, aR: 124, rR: 1 }, 'io');
    // --- hats: he lifts his, father lifts his; mother waves
    look(cl, 28.92, 0.9, -0.1); pose(cl, 28.98, 6, { hdY: 0.5, hdP: 0, eY: 0 }, 'io'); pose(cl, 29.02, 6, { tb: 1, aR: 128, rR: 0.7, gR: 'grip' }, 'io', { lag: 0 }); SET(cl, 29.12, { ohR: 3 }); M(cl, 29.26, 29.38, { htY: 22, htT: 0.12 }, 'o'); M(cl, 29.28, 29.42, { hN: 5, hdP: 0.2, lU: 0.5 }, 'io'); M(cl, 29.5, 29.6, { htY: 0, htT: 0 }, 'i'); M(cl, 29.6, 29.72, { hN: 0, hdP: 0, lU: 0.95 }, 'io');
    dad.holds.push({ side: 1, w: 'tb', brim: 46 }); look(dad, 29.14, 0.9, 0); pose(dad, 29.26, 6, { tb: 1, aR: 150, rR: 0.75, gR: 'grip', hdP: 0 }, 'io', { lag: 0 }); SET(dad, 29.36, { ohR: 3 }); M(dad, 29.5, 29.6, { htY: 20, htT: 0.14 }, 'o'); M(dad, 29.52, 29.66, { hN: 4, hdP: 0.2, lU: 0.6, lL: 0.5, mO: 0.25 }, 'io'); M(dad, 29.74, 29.84, { htY: 0, htT: 0 }, 'i'); M(dad, 29.86, 30.0, { hN: 0, hdP: 0.05, lU: 1, lL: 0.2 }, 'io');
    M(dad, 29.9, 30.0, { tb: 0 }, 'io'); SET(dad, 30.0, { ohR: 0 }); pose(dad, 29.9, 8, { aR: 12, rR: 0.88, gR: 'relax' }, 'io', { lag: 0 });
    look(mom, 29.2, 0.9, 0); pose(mom, 29.4, 7, { aR: 138, rR: 0.82, zR: 0, gR: 'open', hdR: 0.1, hdP: 0, mO: 0.3, aL: -8, rL: 0.86, zL: 0, gL: 'relax' }, 'os'); M(mom, 29.56, 29.66, { wv: 0.9 }, 'io'); M(mom, 30.4, 30.6, { wv: 0 }, 'io'); pose(mom, 30.5, 8, { aR: 10, rR: 0.86, gR: 'relax' }, 'io');
    M(cl, 29.74, 29.84, { tb: 0 }, 'io'); SET(cl, 29.84, { ohR: 0 }); pose(cl, 29.74, 7, { aR: 30, rR: 0.8, gR: 'relax' }, 'io', { lag: 0 }); look(cl, 29.96, 0.7, 0.5); pose(cl, 30.02, 8, { aR: 132, rR: 0.8, gR: 'open', hdP: 0.14, hdR: 0.08, mO: 0.35, cr: 0.1, ln: 0.06 }, 'os'); M(cl, 30.16, 30.26, { wv: 1 }, 'io');
    ones(kid, 20.0, 20.5); ones(kid, 28.0, 28.7); ones(cl, 27.4, 28.9); ones(kid, 23.1, 23.4);
    const ballR = (t) => (t < 23.1 ? 0 : t < 23.3 ? lerp(0, 9, (t - 23.1) / 0.2) : t < 24.5 ? lerp(9, 66, EASE.i((t - 23.3) / 1.2)) + Math.sin(t * 30) * 1.2 : t < 25.92 ? 66 + Math.sin(t * 3) * 1.5 : t < 26.22 ? lerp(66, 27, EASE.o((t - 25.92) / 0.3)) : 27 + Math.sin(t * 2.2) * 0.6);
    const pull = (t) => (t > 24.0 && t < 25.95 ? 1 : 0);
    const balloons = [
      { col: [C.mustard, C.mustardSh], r: (t) => ballR(t) * 0.94, len: 50, oxAt: (t) => lerp(18, 50, sstep(8, 60, ballR(t))), pull, hold: [[0, 'clown', 0]] },
      { col: [C.tealLt, '#79a898'], r: (t) => ballR(t) * 0.9, len: 66, oxAt: (t) => (t > 28 ? -16 : lerp(-20, -50, sstep(8, 60, ballR(t)))), pull, hold: [[0, 'clown', 0]] },
      { col: [C.red, C.redSh], r: ballR, len: 58, ox: 0, pull, hold: [[0, 'clown', 0], [27.76, 'clown', 1], [28.32, 'kid', 1]] },
    ];
    shot({ id: 'S03', t0: 17.95, t1: 31.15, actors: [dad, mom, cl, kid], balloons, cam: (t) => X - 62 + Math.sin(t * 0.3) * 4 + sstep(27.2, 28.2, t) * 46, zoom: (t) => 1.33 - sstep(24.0, 24.7, t) * 0.28 + sstep(26.7, 27.6, t) * 0.36 + sstep(18, 24, t) * 0.02, zy: 636,
      extra: (g, t, cam, byName) => { dust(g, t, cam, 21.1, X + 205, -1); magic(g, t, 23.12, byName.clown); } });
  }
  // a little burst of stars where the magic happens
  function magic(g, t, t0, a) {
    const k = t - t0; if (k < 0 || k > 0.7 || !a) return; const c = a.hatW || handW(a, 1);
    for (let i = 0; i < 7; i++) { const ang = (i / 7) * TAU + 0.3, d = 20 + EASE.o(k / 0.7) * 60, r = 9 * (1 - k / 0.7); if (r < 1) continue; g.save(); g.translate(c[0] - (a.cam || 0) + Math.cos(ang) * d, c[1] - 30 + Math.sin(ang) * d); g.rotate(k * 6 + i); cel(g, (q) => star(q, 0, 0, r, -Math.PI / 2, 0.45), i % 2 ? C.mustard : C.cream, null, 2.2); g.restore(); }
  }
  const RED_ONE = (o = {}) => Object.assign({ col: [C.red, C.redSh], r: () => 27, len: 58, hold: [[0, 'kid', 1]] }, o);
  // ===== SCENE 04 — 家族の楽しい一日 (30.75 - 40.6): a day at the park, in three short pieces =========================
  // 04a: the boy runs ahead with his balloon, his parents come laughing behind him
  {
    const kid = actor('kid', { name: 'kid', z: 3 }), dad = actor('dad', { name: 'dad', z: 1 }), mom = actor('mom', { name: 'mom', z: 2 });
    const man = actor('man', { name: 'man', z: -2, gy: GROUND - 30, k: 0.7, def: { face: -1 } }), girl = actor('girl', { name: 'girl', z: -1, gy: GROUND - 28, k: 0.6, def: { face: -1 } });
    cruise(kid, 30.4, 34.5, 716, 1703, 1); SET(kid, 30.4, { aR: 128, rR: 0.98, gR: 'grip', oR: 2, swing: 0.55, mO: 0.6, mS: 1, hdY: 0.5, hdP: -0.25, eY: -0.4, bounce: 1.15, aL: -10, rL: 0.84, gL: 'fist' }); kid.phase0 = 0.12;
    look(kid, 32.12, -0.9, 0); pose(kid, 32.2, 6, { hdY: -0.5, hdP: -0.05, mO: 0.75, cY: 0.3 }, 'os'); look(kid, 32.86, 0.8, -0.2); pose(kid, 32.94, 6, { hdY: 0.6, hdP: -0.2, mO: 0.55, cY: 0.6 }, 'io');      // a look back: are they coming?
    cruise(dad, 30.4, 34.5, 338, 1324, 0.3); cruise(mom, 30.4, 34.5, 486, 1458, 0.3); dad.phase0 = 0.3; mom.phase0 = 0.67;
    mom.holds.push({ side: 0, w: 'hL', partner: 'dad', pside: 1 }); dad.holds.push({ side: 1, w: 'hR', partner: 'mom', pside: 0 });
    SET(mom, 30.4, { hL: 1, aL: -24, rL: 0.84, gL: 'cup', swing: 0.5, hdY: -0.35, eX: -0.5, mS: 1, mO: 0.15, oL: 1 }); SET(dad, 30.4, { hR: 1, aR: 26, rR: 0.86, gR: 'cup', swing: 0.5, hdY: 0.55, eX: 0.5, mS: 1, mO: 0.2, oR: 2 });
    laugh(dad, 31.3, 32.3, 0.9); laugh(mom, 31.62, 32.55, 0.9); pose(mom, 31.5, 8, { aR: 24, rR: 0.56, zR: 0.35, gR: 'flat' }, 'io'); pose(mom, 32.6, 9, { hdY: 0.55, hdP: -0.05, eX: 0.5, aR: 10, rR: 0.84, zR: 0, gR: 'relax' }, 'io');
    pose(dad, 32.5, 8, { aL: -150, rL: 0.84, gL: 'open', hdY: 0.6, hdP: -0.05, mO: 0.45 }, 'os'); M(dad, 32.66, 32.74, { aL: -138 }, 'io'); M(dad, 32.8, 32.9, { aL: -156 }, 'io'); M(dad, 32.96, 33.06, { aL: -140 }, 'io'); pose(dad, 33.2, 9, { aL: -8, rL: 0.86, gL: 'relax', mO: 0.2 }, 'io');
    cruise(man, 30.4, 34.5, 1275, 790); cruise(girl, 30.4, 34.5, 1205, 720); man.phase0 = 0.4; girl.phase0 = 0.85;
    man.holds.push({ side: 1, w: 'hR', partner: 'girl', pside: 0 }); girl.holds.push({ side: 0, w: 'hL', partner: 'man', pside: 1 });
    SET(man, 30.4, { hR: 1, aR: 14, gR: 'cup', mS: 1, hdY: 0.45, hdP: 0.2, eY: 0.4 }); SET(girl, 30.4, { hL: 1, aL: -110, rL: 0.9, gL: 'cup', bounce: 1.4, mS: 1, mO: 0.3, eY: -0.5, hdP: -0.3 }); look(girl, 31.7, -0.9, -0.3, 3); pose(girl, 31.8, 7, { hdY: 0.05, mO: 0.5 }, 'io');     // (a balloon!)
    shot({ id: 'S04a', t0: 30.75, t1: 34.15, actors: [man, girl, dad, mom, kid], balloons: [RED_ONE({ len: 72, pull: () => 0.6, ox: 8 })], cam: (t) => 800 + 220 * (t - 31), zoom: () => 1.1, zy: 620 });
  }
  // 04b: the clown juggles; the two balloons he has left are tied to his tub
  {
    const X = 1400;
    const cl = actor('clown', { name: 'clown', z: 2, k: 0.8, def: { x: X + 46, face: 1, mS: 1, mO: 0.3 } }), kid = actor('kid', { name: 'kid', z: 4, def: { x: X - 215, hdY: 0.5, hdP: -0.25, eX: 0.5, eY: -0.5, mS: 1, mO: 0.6 } });
    const mom = actor('mom', { name: 'mom', z: 3, def: { x: X - 335, hdY: 0.45, hdP: -0.2, eX: 0.5, eY: -0.4, mS: 1, mO: 0.15 } }), lady = actor('lady', { name: 'lady', z: 0, gy: GROUND - 34, k: 0.7, def: { x: X - 92, hdY: 0.4, hdP: -0.2, eX: 0.4, eY: -0.5, mS: 1, mO: 0.1 } });
    const boy = actor('boy2', { name: 'boy', z: 1, gy: GROUND - 30, k: 0.6, def: { x: X + 338, face: -1, hdY: 0.45, hdP: -0.3, eX: 0.5, eY: -0.6, mS: 1, mO: 0.5 } });
    // a three-ball cascade: the hands scoop under each catch
    const TJ = 0.3, J0 = 33.6, J1 = 36.1, hy = -168;
    const handPath = (side, t) => { const f = (t - J0) / TJ, ph = side > 0 ? frac(f / 2) : frac((f - 1) / 2), a = [side * 58, hy - 4], b = [side * 106, hy]; if (ph < 0.75) { const u = ph / 0.75; return [lerp(a[0], b[0], EASE.io(u)), lerp(a[1], b[1], u) - Math.sin(Math.PI * u) * 14]; } const u = (ph - 0.75) / 0.25; return [lerp(b[0], a[0], EASE.io(u)), lerp(b[1], a[1], u) + Math.sin(Math.PI * u) * 22]; };
    cl.hooks.post = (K, P, t) => { const w = P.jug; if (w < 0.01) return; for (const i of [0, 1]) { const h = handPath(i ? 1 : -1, t); K.T[i] = [lerp(K.T[i][0], h[0], w), lerp(K.T[i][1], h[1], w), lerp(K.T[i][2], 48, w)]; } };
    const ballAt = (a, j, t) => {
      const palm = (s) => { const h = a.toLocal(a.handsW[s > 0 ? 1 : 0]); return [h[0], h[1] - 15]; }, f = (t - J0) / TJ; let n = j + 3 * Math.floor((f - j) / 3); if (n > f) n -= 3; if (n < 0) return palm(j % 2 === 0 ? 1 : -1);
      const k = (f - n) / 2.5, from = n % 2 === 0 ? 1 : -1; if (k > 1) return palm(-from); const p = handPath(from, J0 + n * TJ); return [lerp(p[0], -from * 106, k), lerp(p[1], hy, k) - 15 - Math.sin(Math.PI * k) * 268];
    };
    SET(cl, 33.5, { jug: 1, gL: 'cup', gR: 'cup', hdP: -0.28, eY: -0.8 }); ones(cl, 33.8, 36.8);
    for (let t = 33.6, i = 0; t < 36.05; t += 0.3, i++) { M(cl, t, t + 0.15, { cr: 0.13, px: i % 2 ? 4 : -4 }, 'io'); M(cl, t + 0.15, t + 0.3, { cr: 0 }, 'io'); M(cl, t, t + 0.14, { eX: i % 2 ? 0.45 : -0.45, hdY: i % 2 ? 0.1 : -0.1 }, 'io'); }
    look(kid, 34, 0.5, -0.6);
    // the finish: two in the hands, and the third goes up where the whistle went
    M(cl, 35.98, 36.1, { cr: 0.34, st: 0.94 }, 'o'); M(cl, 36.08, 36.14, { jug: 0 }, 'lin'); pose(cl, 36.1, 5, { cr: -0.04, st: 1.1, aL: -116, rL: 1, aR: 116, rR: 1, gL: 'cup', gR: 'cup', bd: 0.24, hdP: -0.1, hdY: 0, eX: 0, eY: 0, lU: 0.06, lL: 0.9, mO: 0.75, mS: 1, px: 0, bH: 0.5 }, 'os', { lag: 0.3 }); M(cl, 36.16, 36.3, { fRx: 46, fRr: -0.45 }, 'os'); M(cl, 36.16, 36.22, { fRy: 12 }, 'o'); M(cl, 36.22, 36.32, { fRy: 0 }, 'i'); M(cl, 36.28, 36.42, { st: 1 }, 'io');
    // the crowd: each claps at his own speed; the boy bounces on his toes
    for (const [A, hz, t] of [[mom, 3.8, 33.9], [lady, 3.1, 34.0], [boy, 5.4, 33.95]]) { SET(A, 33.5, { clap: 1 }); clapAt(A, hz, t); }
    SET(kid, 33.5, { aR: 124, rR: 1, gR: 'grip', oR: 2, aL: -30, rL: 0.7, gL: 'fist' });
    hop(kid, 34.3, 34.56, X - 215, X - 215, 30, { arms: 0, pre: 4, land: 0.42 }); hop(kid, 34.8, 35.06, X - 215, X - 215, 34, { arms: 0, pre: 4, land: 0.45 }); hop(kid, 35.3, 35.56, X - 215, X - 215, 28, { arms: 0, pre: 4, land: 0.42 }); hop(kid, 35.8, 36.06, X - 215, X - 215, 34, { arms: 0, pre: 4, land: 0.45 });
    laugh(kid, 36.16, 37.4, 0.8); laugh(mom, 36.26, 37.4, 0.6); hop(boy, 35.1, 35.36, X + 338, X + 338, 26, { arms: 0, pre: 4, land: 0.42 });
    const TX = X + 232, TY = GROUND - 22, post = { handsW: [[TX, TY - 46], [TX, TY - 46]], A: { z: 0 } };
    const balloons = [RED_ONE(), { col: [C.mustard, C.mustardSh], r: () => 25, len: 88, ox: 18, hold: [[0, 'post', 0]] }, { col: [C.tealLt, '#79a898'], r: () => 24, len: 120, ox: -14, hold: [[0, 'post', 0]] }];
    shot({ id: 'S04b', t0: 33.85, t1: 36.75, actors: [lady, boy, cl, mom, kid], balloons, props: { post }, cam: () => X, zoom: () => 1.12, zy: 600,
      under: (g, t, cam) => { const x = TX - cam, y = TY; g.fillStyle = 'rgba(70,52,30,.25)'; g.beginPath(); g.ellipse(x + 3, y + 3, 44, 7, 0, 0, TAU); g.fill(); cel(g, (q) => { q.moveTo(x - 28, y - 42); q.lineTo(x + 28, y - 42); q.lineTo(x + 38, y); q.quadraticCurveTo(x, y + 7, x - 38, y); q.closePath(); }, C.red, C.redSh, 3.4, 5); cel(g, (q) => star(q, x, y - 19, 11, -Math.PI / 2, 0.45), C.mustard, null, 2.4); cel(g, (q) => ell(q, x, y - 43, 31, 6.5), C.cream, C.creamSh, 3.2, 2); },
      extra: (g, t, cam, byName) => { const a = byName.clown; for (let j = 0; j < 3; j++) { let p = ballAt(a, j, Math.min(t, J1)); if (t > J1) { const u = clamp((t - J1) / 0.12), h = j === 1 ? null : a.toLocal(a.handsW[j ? 1 : 0]), q = h ? [h[0], h[1] - 15] : [0, -330 - 210 * EASE.o(clamp((t - J1) / 0.5))]; p = [lerp(p[0], q[0], EASE.io(u)), lerp(p[1], q[1], EASE.io(u))]; } const w = a.toWorld(p), r = 16 * a.k, col = [[C.mustard, C.mustardSh], [C.tealLt, '#79a898'], [C.white, '#d8cfb8']][j]; cel(g, (q) => circle(q, w[0] - cam, w[1], r), col[0], col[1], 2.8, 3.4); g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); circle(g, w[0] - cam - 4, w[1] - 5, 3); g.fill(); } } });
  }
  // 04c: "大切な人と、忘れられない思い出を。" — up on father's shoulders, and a stroll together
  {
    const dad = actor('dad', { name: 'dad', z: 1, def: { x: 800, hat: 0, hdY: 0.4, cY: 0.4, mS: 1 } }), kid = actor('kid', { name: 'kid', z: 2, def: { x: 872, hdY: -0.2, mS: 1, mO: 0.3, wearHat: 1 } }), mom = actor('mom', { name: 'mom', z: 0, def: { x: 640, hdY: 0.5, mS: 1 } });
    kid.ride = { on: 'dad', dx: 0, up: 53, arc: 80 }; clearBlinks(kid, 36.8, 38.6); clearBlinks(dad, 36.9, 37.7);
    SET(kid, 36.2, { aR: 128, rR: 0.98, gR: 'grip', oR: 2, aL: -30, rL: 0.8 });
    // he bends at the knees behind the boy and takes him by the sides; the boy looks up at him over his shoulder
    SET(dad, 36.3, { hdP: 0.2, eX: 0.5, eY: 0.6 }); pose(dad, 36.5, 10, { cr: 0.78, ln: 0.3, bd: -0.14, px: -14, hdP: 0.2, hdY: 0.45, mO: 0.15, eY: 0.3, cY: 0.55, aL: 40, rL: 0.8, zL: 0.3, aR: 52, rR: 0.86 }, 'slow', { lag: 0.6 });
    for (const i of [0, 1]) dad.holds.push({ side: i, w: 'grab', z: 0.2, to: (B) => { const q = B.kid.K.sp(0.42); return B.kid.toWorld([q[0] + (i ? 23 : -25), q[1]]); } });
    M(dad, 36.6, 36.84, { grab: 1 }, 'io'); M(dad, 36.7, 36.85, { gL: 'open', gR: 'open' });
    look(kid, 36.5, -0.9, -0.6); pose(kid, 36.56, 6, { hdY: -0.45, hdP: -0.4, mO: 0.5 }, 'io'); pose(kid, 36.8, 4, { cr: 0.5, st: 0.9, aL: -50, hdP: -0.2 }, 'o', { lag: 0 });
    // the boy springs, and father lifts from the legs
    M(kid, 36.94, 37.02, { cr: -0.06, st: 1.16, fLr: 1, fRr: 0.9 }, 'o'); M(kid, 36.96, 37.46, { ride: 1 }, 'slow'); M(dad, 36.94, 37.02, { cr: 0.86, lU: 0.3, mO: 0.1, lL: 0.7 }, 'io'); M(dad, 37.0, 37.3, { cr: -0.02, ln: 0, bd: 0.06, px: 0, st: 1.07, hdP: -0.3, hdY: 0.25, cY: 0.3 }, 'io'); M(dad, 37.12, 37.24, { lU: 1, lL: 0.2, eY: -0.9, mO: 0.4 }, 'o');
    M(kid, 37.02, 37.3, { st: 1.04, cr: 0, fLx: -40, fRx: 44, fLy: 24, fRy: 30, fLr: 0.5, fRr: 0.3 }, 'io'); pose(kid, 37.04, 7, { hdY: 0.1, hdP: -0.2, eS: 1.3, lU: 1.25, mO: 0.8, bH: 1, eX: 0, eY: 0.3, hr: 0.6, aL: -96, rL: 0.95, gL: 'open', cY: 0.05, pY: 0.05 }, 'io');
    M(kid, 37.28, 37.46, { fLx: -62, fRx: 62, fLy: -50, fRy: -50, fLr: 0.1, fRr: 0.1, st: 1, lgS: 2.05 }, 'io');
    // 37.46 he sits; the weight arrives: knees, back, then the head under it — and up again
    M(dad, 37.46, 37.56, { cr: 0.42, st: 0.9, hN: 6, sL: 0.5, sR: 0.5, lU: 0.1, mO: 0.08 }, 'o'); M(dad, 37.58, 37.84, { cr: 0, st: 1, hN: 0, sL: 0.15, sR: 0.15, lU: 1, mO: 0.35 }, 'os');
    M(kid, 37.46, 37.56, { st: 0.84, hN: 7, hr: 1 }, 'o'); M(kid, 37.56, 37.66, { st: 1.07, hN: -2 }, 'o'); M(kid, 37.66, 37.84, { st: 1, hN: 0, hr: 0.1 }, 'io'); M(kid, 37.5, 37.58, { htY: 8 }, 'o'); M(kid, 37.58, 37.72, { htY: 0 }, 'i');
    // father's hands let go of the waist and take the shins; the boy steadies himself on father's head
    for (const i of [0, 1]) dad.holds.push({ side: i, w: 'sh', z: 0.35, to: (B) => { const L = B.kid.K.leg[i]; return B.kid.toWorld([lerp(L.knee[0], L.ankle[0], 0.62) + (i ? 2 : -2), lerp(L.knee[1], L.ankle[1], 0.62)]); } });
    M(dad, 37.34, 37.56, { sh: 1 }, 'io'); SET(dad, 37.58, { grab: 0 }); M(dad, 37.42, 37.52, { gL: 'grip', gR: 'grip', ohL: 2, ohR: 2 }); M(dad, 37.36, 37.56, { aL: -60, rL: 0.6, aR: 60, rR: 0.6, eL: -0.9, eR: 0.9 }, 'io');
    kid.holds.push({ side: 0, w: 'hd', z: 0.3, to: (B) => B.dad.toWorld([B.dad.K.headC[0] - 30, B.dad.K.headC[1] - 50]) }); M(kid, 37.5, 37.66, { hd: 1, aL: -40, rL: 0.6 }, 'io'); M(kid, 37.5, 37.6, { gL: 'flat' });
    // look how far you can see!
    pose(kid, 37.78, 6, { hdY: 0.4, hdP: -0.14, eX: 0.5, eY: -0.1, eS: 1.38, lU: 1.3, pu: 0.75, sp: 1, mO: 0.45, mR: 0.8, mS: 0.4, bH: 1.1 }, 'os'); pose(kid, 38.16, 6, { eS: 1.15, lU: 1.05, pu: 1, mO: 0.6, mR: 0.1, mS: 1, bH: 0.6 }, 'io');
    pose(dad, 37.7, 7, { hdY: 0.35, hdP: -0.12, eY: -0.7, eX: 0.2, mO: 0.3, cY: 0.35 }, 'io');
    walk(dad, 37.9, 40.9, 1066, { keep: true }); SET(dad, 37.8, { swing: 0, bounce: 0.9 }); walk(mom, 36.3, 37.2, 672); walk(mom, 37.98, 40.95, 922, { keep: true });
    // mother sees it all: a hand to her heart, then a wave of it; father and mother laugh, not together
    pose(mom, 36.95, 7, { hdY: 0.45, hdP: -0.3, eY: -0.7, eX: 0.5, bH: 0.9, mO: 0.35, mR: 0.3, aR: 20, rR: 0.56, zR: 0.35, gR: 'flat' }, 'io'); pose(mom, 37.6, 8, { mR: 0, mO: 0.2, hdR: 0.08, aL: 20, rL: 0.58, zL: 0.3, gL: 'flat', swing: 0.2 }, 'io');
    laugh(mom, 38.26, 39.0, 0.85); laugh(dad, 38.44, 39.1, 0.8);
    // the boy looks down at her; she looks up, and they smile at each other
    look(kid, 38.72, -0.8, 0.9); pose(kid, 38.8, 8, { hdY: -0.45, hdP: 0.4, hdR: -0.1, mO: 0.5, lL: 0.3, cY: -0.15, sp: 0.7 }, 'io'); look(mom, 39.02, 0.5, -0.95); pose(mom, 39.06, 8, { hdY: 0.3, hdP: -0.5, hdR: 0.1, mO: 0.3, mS: 1, lL: 0.35, bH: 0.6 }, 'io');
    pose(mom, 39.24, 7, { aR: 138, rR: 0.78, zR: 0, gR: 'open', aL: -8, rL: 0.86, zL: 0, gL: 'relax' }, 'os'); M(mom, 39.4, 39.5, { wv: 0.8 }, 'io'); M(mom, 40.3, 40.5, { wv: 0 }, 'io');
    pose(dad, 39.3, 8, { hdY: 0.1, hdP: -0.1, eX: -0.7, eY: 0.1, mO: 0.25, lL: 0.3 }, 'io'); pose(dad, 40.1, 8, { hdY: 0.45, eX: 0.4 }, 'io');
    const KZ = { legs: 114.5, body: 104, head: 121.5, armL: 106, armR: 106, handL: 123, handR: 123 }, DZ = { armL: 113, armR: 113, handL: 116, handR: 116 };
    const zmap = (a, it, z0) => { const r = a.byKid ?? 0; return z0; };
    shot({ id: 'S04c', t0: 36.45, t1: 40.6, actors: [dad, kid, mom], balloons: [RED_ONE({ len: 46, zAt: (t) => (t > 37.25 ? 103 : 180) })], cam: (t) => lerp(838, 985, EASE.io(clamp((t - 36.45) / 4.2))), zoom: () => 1.16, zy: 600,
      zmap: (a, it, z0, t) => { const r = chan(kid, 'ride', t); if (a.A === kid && r > 0.55) return KZ[it.part] ?? z0; if (a.A === dad && /^(arm|hand)/.test(it.part || '')) return r > 0.9 ? DZ[it.part] : t > 36.6 ? (it.part[0] === 'h' ? 262 : (it.part === 'armR' ? 200 : 205) - 90) : z0; return z0; } });
  }

  // ===== SCENE 05 — 幸せな記念写真 (40.6 - 48.4): everybody in, say cheese ... flash! ================================
  {
    const X = 930;
    const cl = actor('clown', { name: 'clown', z: 2, k: 0.8, def: { x: X + 190, face: -1, hdY: 0.45, cY: 0.25 } }), kid = actor('kid', { name: 'kid', z: 4, def: { x: X - 540 } }), dad = actor('dad', { name: 'dad', z: 1, def: { x: X - 640 } }), mom = actor('mom', { name: 'mom', z: 0, def: { x: X - 720 } });
    // he waves them over: here, here!
    SET(cl, 40.3, { aL: -126, rL: 0.84, gL: 'grip', aR: 112, rR: 0.9, gR: 'open', wv: 1, eX: 0.6, mS: 1, mO: 0.5 }); for (const t of [40.66, 40.96]) { M(cl, t, t + 0.12, { cr: 0.14, hN: 3 }, 'io'); M(cl, t + 0.12, t + 0.28, { cr: 0, hN: 0 }, 'io'); }
    SET(kid, 40.2, { aR: 126, rR: 0.98, gR: 'grip', oR: 2, mO: 0.6, mS: 1, swing: 0.6, hdP: -0.1 }); walk(kid, 40.3, 41.34, X + 62, { run: 1, ease: 'o' });
    pose(kid, 41.2, 4, { ln: -0.28, px: -12, cr: 0.34, st: 0.94, fLr: -0.3, fRr: -0.35, aL: -70 }, 'o', { lag: 0 }); pose(kid, 41.42, 6, { ln: 0, px: 0, cr: 0, st: 1, fLr: 0, fRr: 0, aL: -14 }, 'os', { lag: 0 });
    walk(dad, 40.35, 42.0, X - 58); walk(mom, 40.4, 42.14, X - 178); SET(dad, 40.2, { hdY: 0.55, mO: 0.15, mS: 1 }); SET(mom, 40.2, { hdY: 0.5, mO: 0.15, mS: 1 });
    M(cl, 41.2, 41.3, { wv: 0 }, 'io'); pose(cl, 41.24, 8, { aR: 36, rR: 0.82, gR: 'relax', hdY: 0.3, hdP: 0.16, eY: 0.5, mO: 0.3 }, 'io');
    // they turn to the camera, each in his own time
    look(kid, 41.56, 0, 0); pose(kid, 41.62, 7, { pY: 0, cY: 0, hdY: 0, hdP: 0, mO: 0.45 }, 'io'); step(kid, 41.66, 4, 0, -13, { h: 7 }); step(kid, 41.76, 4, 1, 13, { h: 7 }); look(dad, 42.0, 0, 0); pose(dad, 42.04, 8, { pY: 0.05, cY: 0.05, hdY: 0, hdP: 0, mO: 0.1 }, 'io'); step(dad, 42.2, 4, 0, -18, { h: 7 }); step(dad, 42.28, 4, 1, 18, { h: 7 }); look(mom, 42.1, 0, 0); pose(mom, 42.2, 8, { pY: 0.3, cY: 0.15, hdY: 0.05, hdP: 0, mO: 0.1 }, 'io');
    // father sets his hat straight; mother leans in to the boy; the boy's balloon goes up; the clown puts an arm round him
    dad.holds.push({ side: 0, w: 'tb', brim: -44 }, { side: 1, w: 'pat', z: 0.2, to: (B) => B.kid.toWorld([B.kid.K.sh[0][0] - 9, B.kid.K.sh[0][1] + 13]) }); pose(dad, 42.2, 6, { tb: 1, aL: -150, rL: 0.8, gL: 'grip' }, 'io', { lag: 0 }); SET(dad, 42.3, { ohL: 3 }); M(dad, 42.4, 42.48, { htT: 0.16, htY: 3 }, 'o'); M(dad, 42.48, 42.6, { htT: -0.03, htY: 0 }, 'os'); M(dad, 42.66, 42.72, { tb: 0 }, 'io'); SET(dad, 42.72, { ohL: 0 }); pose(dad, 42.66, 7, { aL: -24, rL: 0.66, gL: 'fist' }, 'io', { lag: 0 }); M(dad, 42.5, 42.74, { pat: 1, ln: 0.1, px: 6, sR: -0.3, hdR: 0.05, aR: 30, rR: 0.8 }, 'io'); M(dad, 42.5, 42.6, { gR: 'flat' });
    mom.holds.push({ side: 1, w: 'rest', z: 0.3, to: (B) => B.dad.toWorld([B.dad.K.sh[0][0] - 4, B.dad.K.sh[0][1] + 20]) }); pose(mom, 42.42, 9, { ln: 0.13, px: 10, bd: -0.06, hdR: 0.16, hdP: 0.04, mO: 0.15, mS: 1, aL: -10, rL: 0.86 }, 'slow'); M(mom, 42.42, 42.72, { rest: 1, aR: 50, rR: 0.7 }, 'io'); step(mom, 42.46, 5, 1, 26, { h: 9 }); M(mom, 42.5, 42.6, { gR: 'flat' });
    pose(kid, 42.58, 5, { aR: 108, rR: 0.9, cr: 0.2, st: 0.95 }, 'o', { lag: 0 }); pose(kid, 42.74, 5, { aR: 148, rR: 1, cr: -0.03, st: 1.06, eS: 1.15, sp: 1, mO: 0.8, mS: 1, bH: 0.6, aL: -26, rL: 0.7, gL: 'fist' }, 'os', { lag: 0.3 }); M(kid, 42.94, 43.1, { st: 1, cr: 0 }, 'io');
    cl.holds.push({ side: 1, w: 'hug', z: 0.2, to: (B) => B.kid.toWorld([B.kid.K.sh[1][0] + 9, B.kid.K.sh[1][1] + 11]) }); M(cl, 42.3, 42.62, { hug: 1, aR: 50, rR: 0.8 }, 'io'); M(cl, 42.4, 42.5, { gR: 'flat' }); pose(cl, 42.3, 10, { ln: 0.12, cr: 0.3, px: 6, hdR: 0.1, hdP: 0.14, hdY: 0.35, eX: 0.5, eY: 0.5, mO: 0.35, aL: -120, rL: 0.9 }, 'slow');
    // "cheese!" — and only now, last of all, he looks at us
    pose(dad, 43.0, 6, { mO: 0.5, lU: 0.85, lL: 0.45, bH: 0.4, st: 1.02 }, 'os'); pose(mom, 43.12, 6, { mO: 0.4, lU: 0.85, lL: 0.4, bH: 0.3 }, 'os'); pose(kid, 43.18, 5, { lL: 0.25, mO: 0.85 }, 'os');
    look(cl, 43.36, -0.1, 0); pose(cl, 43.42, 6, { hdY: 0, hdP: 0, hdR: 0.1, mO: 0.62, mS: 1, lL: 0.3, bH: 0.6, eX: 0, eY: 0 }, 'os', { lag: 0.3 }); for (const A of [dad, mom, kid, cl]) { hold(A, 43.68, 48.5); clearBlinks(A, 43.0, 48.5); }
    ones(kid, 41.1, 41.7); ones(dad, 42.2, 42.9); ones(kid, 42.5, 43.1);
    const balloons = [RED_ONE({ len: 50 }), { col: [C.mustard, C.mustardSh], r: () => 26, len: 48, ox: 15, hold: [[0, 'clown', 0]] }, { col: [C.tealLt, '#79a898'], r: () => 25, len: 64, ox: -14, hold: [[0, 'clown', 0]] }];
    const S5 = shot({ id: 'S05', t0: 40.6, t1: 44.15, actors: [mom, dad, cl, kid], balloons, cam: (t) => X - 30 + sstep(40.6, 42.6, t) * 20, zoom: (t) => 1.12 + sstep(41.5, 44, t) * 0.12, zy: 600 });
    S5.freeze = 43.92;
  }

  // ===== SCENE 06 — エンディング (48.4 - 56): the end card; the clown says goodbye from the side ======================
  {
    const cl = actor('clown', { name: 'clown', z: 1, k: 0.86, gy: 772, def: { face: -1, x: 990, mS: 1, mO: 0.3 } }); cl.holds.push({ side: 1, w: 'tb', brim: 31 }); clearBlinks(cl, 49, 52); clearBlinks(cl, 52.8, 56.2); blink(cl, 51.5);
    SET(cl, 49.4, { hdY: 0.4, cY: 0.3, mO: 0.5 }); hop(cl, 49.7, 50.18, 990, 392, 150);
    // he finds us; a smile; and then the hand comes up and turns at the wrist
    look(cl, 50.3, 0, 0); pose(cl, 50.36, 6, { hdY: 0, cY: 0.08, hdR: 0.06, mO: 0.2, lU: 0.95, lL: 0.3, bH: 0.5 }, 'io'); pose(cl, 50.52, 8, { aR: 142, rR: 0.86, gR: 'open', wR: 0.2, mO: 0.5, sR: 0.2, aL: 24, rL: 0.54, zL: 0.5, gL: 'flat' }, 'os'); M(cl, 50.74, 50.86, { wv: 1.6 }, 'io');
    M(cl, 52.8, 52.96, { wv: 0 }, 'io'); pose(cl, 52.98, 7, { aR: 128, rR: 0.7, gR: 'grip', wR: 0 }, 'io', { lag: 0 }); M(cl, 53.08, 53.22, { tb: 1 }, 'io'); SET(cl, 53.1, { ohR: 3 });
    M(cl, 53.32, 53.4, { htY: 20, htT: 0.12, lU: 0.06, lL: 0.8, mO: 0.15 }, 'o'); M(cl, 53.34, 53.44, { hN: 5, hdP: 0.25 }, 'io'); M(cl, 53.48, 53.56, { htY: 0, htT: 0, hN: 0 }, 'i'); M(cl, 53.56, 53.62, { tb: 0 }, 'lin'); SET(cl, 53.62, { ohR: 0 });
    pose(cl, 53.6, 8, { cr: 0.56, st: 0.86, ln: 0.08, bd: -0.3, hdP: 0.24, aL: 30, rL: 0.5, zL: 0.6, aR: -30, rR: 0.5, zR: 0.5, gL: 'fist', gR: 'fist', sL: 0.6, sR: 0.6, lU: 0.5, lL: 0.4, mO: 0 }, 'o', { lag: 0 });
    pose(cl, 53.94, 5, { cr: -0.05, st: 1.14, ln: 0, bd: 0.28, hdP: -0.14, hdR: 0.06, aL: -122, rL: 1, zL: 0, aR: 122, rR: 1, zR: 0, gL: 'open', gR: 'open', sL: 0, sR: 0, lU: 1.05, lL: 0.25, mO: 0.85, bH: 0.9, hr: 0.5 }, 'os', { lag: 0.3 }); M(cl, 54.12, 54.34, { st: 1, hr: 0, bd: 0.14 }, 'io'); pose(cl, 54.3, 8, { lL: 0.4, mO: 0.5, lU: 0.95 }, 'io');
    ones(cl, 49.5, 51); ones(cl, 52.9, 54.5); hold(cl, 54.7, 56.3);
    shot({ id: 'S06', t0: 48.4, t1: 56.1, actors: [cl], cam: () => 0, card: true });
  }
  if (!SHOTS.some((s) => s.id === 'S05')) { shot({ id: 'S05', t0: 40, t1: 44, actors: [], cam: () => 0 }); shot({ id: 'S06', t0: 48, t1: 56, actors: [], cam: () => 0, card: true }); }
  for (const s of SHOTS) for (const A of s.actors) buildGait(A, s.t0 - 0.6, s.t1 + 0.6);
  const SHOT = Object.fromEntries(SHOTS.map((s) => [s.id, s]));
  // wipes between the pieces of the day; dir +1: the new picture comes in from the left
  const WIPES = [{ t0: 30.75, t1: 31.15, from: 'S03', to: 'S04a', dir: 1 }, { t0: 33.85, t1: 34.15, from: 'S04a', to: 'S04b', dir: -1 }, { t0: 36.45, t1: 36.75, from: 'S04b', to: 'S04c', dir: 1 }];
  const T = { flash: 44.0, poster: 44.12, spin: 48.4, spun: 48.85, runout: 54.55, fade: 55.2, end: CONFIG.duration };

  // one world shot at film time ft
  function renderWorldShot(g, V, S, sh, ft) {
    if (!sh.sim || sh.sim.t > ft + 1e-6) sh.sim = newSim(sh);
    stepSim(sh, sh.sim, ft);
    const { acts, byName } = evalAll(sh, ft, sh.sim), cam = sh.cam(ft), zoom = sh.zoom ? sh.zoom(ft) : 1, zy = sh.zy || 560;
    for (const a of acts) a.cam = cam;
    drawWorld(g, V, S, { cam, zoom, zx: 0, zy, t: ft, mq: sh.mq ? sh.mq(ft) : null }, (view) => {
      view(); boil.base = 0; sh.under?.(g, ft, cam); for (const a of acts) drawShadow(g, a, cam);
      drawCast(g, sh, acts, byName, sh.sim, ft, cam); boil.base = 0; g.save(); sh.extra?.(g, ft, cam, byName); g.restore();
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
    drawCast(g, sh, acts, byName, sh.posterSim, t, cx);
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
      const sh = SHOT.S06; if (!sh.sim || sh.sim.t > ft + 1e-6) sh.sim = newSim(sh);
      stepSim(sh, sh.sim, ft); const { acts, byName } = evalAll(sh, ft, sh.sim);
      designSpace(g, V, S.weave[0], S.weave[1]); drawCast(g, sh, acts, byName, sh.sim, ft, 0);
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
      const f24 = Math.floor(ft * 24 + 1e-3); boil.seed = Math.floor(ft * 10 + 1e-3);      // grain, weave and the line's wander keep the pace of a 24-frame print
      S.weave = [noise1(f24 * 0.9) * 0.8, noise1(f24 * 1.3 + 7) * 0.6];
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
      filmPost(g, V, film, f24, age);
      // the end of the reel: a few frames of leader flash past, then black
      if (ft >= T.runout && ft < T.fade + 0.2) { const k = f24 % 3; if (hash(f24 * 1.31) < 0.35) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 0.18 + k * 0.08; g.fillStyle = k ? '#fff4d6' : '#120a06'; g.fillRect(0, 0, V.W, V.H); g.globalAlpha = 1; } }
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

  // The sounds of steps, landings, claps and juggling, [time, kind, who, force]: kept exactly as in the first version of
  // the film, whose sound track this is. The new drawings are timed to them.
  const CUES = [[2.7,"land","clown",230],[7.8667,"step","dad",0],[8.3167,"step","dad",0],[8.7583,"step","dad",0],[9.2083,"step","dad",0],[9.6583,"step","dad",0],[11.3083,"step","dad",0],[14.4333,"step","dad",0.75],[14.9,"step","dad",0.75],[15.3583,"step","dad",0.75],[15.825,"step","dad",0.75],[16.3083,"step","dad",0.75],[17.8833,"step","dad",0.75],[7.725,"step","mom",0],[8.1,"step","mom",0],[8.475,"step","mom",0],[8.8583,"step","mom",0],[9.2333,"step","mom",0],[9.6083,"step","mom",0],[10.0167,"step","mom",0],[14.775,"step","mom",0.32],[15.375,"step","mom",0.32],[15.9833,"step","mom",0.32],[16.6167,"step","mom",0.32],[17.725,"step","mom",0.32],[7.6083,"step","kid",0],[7.8167,"step","kid",0],[8.0333,"step","kid",0],[8.2417,"step","kid",0],[8.4583,"step","kid",0],[8.6667,"step","kid",0],[8.8833,"step","kid",0],[9.0917,"step","kid",0],[9.3083,"step","kid",0],[9.5167,"step","kid",0],[9.825,"step","kid",0],[10.9917,"step","kid",1],[11.1417,"step","kid",1],[11.2833,"step","kid",1],[11.4333,"step","kid",1],[11.575,"step","kid",1],[11.7167,"step","kid",1],[11.8667,"step","kid",1],[13.2333,"step","kid",1],[13.3083,"step","kid",1],[13.425,"step","kid",1],[13.5333,"step","kid",1],[13.6583,"step","kid",1],[13.7917,"step","kid",1],[13.9417,"step","kid",1],[14.1083,"step","kid",1],[14.3083,"step","kid",1],[14.55,"step","kid",1],[14.9167,"step","kid",1],[17.3333,"step","kid",1],[17.4833,"step","kid",1],[17.6333,"step","kid",1],[17.7917,"step","kid",1],[17.9417,"step","kid",1],[12.6,"land","kid",74],[13.02,"land","kid",40],[15.9,"land","kid",46],[16.34,"land","kid",52],[16.76,"land","kid",38],[18.075,"step","dad",0],[18.5,"step","dad",0],[18.925,"step","dad",0],[19.35,"step","dad",0],[26.925,"clap","dad",0.98],[27.2208,"clap","dad",1],[27.5167,"clap","dad",1],[17.975,"step","mom",0],[18.3167,"step","mom",0],[18.6583,"step","mom",0],[19,"step","mom",0],[19.3833,"step","mom",0],[27.0625,"clap","mom",0.957],[27.2917,"clap","mom",1],[27.5167,"clap","mom",1],[20.05,"land","clown",150],[20.62,"land","clown",100],[21.08,"land","clown",50],[18.0167,"step","kid",0],[18.2083,"step","kid",0],[18.4083,"step","kid",0],[18.6,"step","kid",0],[18.8,"step","kid",0],[18.9917,"step","kid",0],[27.5833,"step","kid",0],[27.7417,"step","kid",0],[27.9,"step","kid",0],[20.78,"land","kid",40],[21.22,"land","kid",46],[29,"land","kid",52],[29.46,"land","kid",40],[26.6083,"clap","kid",0.695],[26.8042,"clap","kid",1],[26.9958,"clap","kid",1],[27.1875,"clap","kid",1],[27.3792,"clap","kid",1],[31.075,"step","man",0],[31.6333,"step","man",0],[32.1833,"step","man",0],[32.7417,"step","man",0],[33.2917,"step","man",0],[33.85,"step","man",0],[30.825,"step","girl",0],[31.1167,"step","girl",0],[31.4167,"step","girl",0],[31.7083,"step","girl",0],[32,"step","girl",0],[32.3,"step","girl",0],[32.5917,"step","girl",0],[32.8917,"step","girl",0],[33.1833,"step","girl",0],[33.475,"step","girl",0],[33.775,"step","girl",0],[34.0667,"step","girl",0],[31.125,"step","dad",0.3],[31.5333,"step","dad",0.3],[31.9417,"step","dad",0.3],[32.3417,"step","dad",0.3],[32.75,"step","dad",0.3],[33.1583,"step","dad",0.3],[33.5667,"step","dad",0.3],[33.975,"step","dad",0.3],[30.9083,"step","mom",0.3],[31.25,"step","mom",0.3],[31.5917,"step","mom",0.3],[31.9333,"step","mom",0.3],[32.275,"step","mom",0.3],[32.6167,"step","mom",0.3],[32.9583,"step","mom",0.3],[33.3,"step","mom",0.3],[33.6417,"step","mom",0.3],[33.9833,"step","mom",0.3],[30.8917,"step","kid",1],[31.225,"step","kid",1],[31.5583,"step","kid",1],[31.8833,"step","kid",1],[32.2167,"step","kid",1],[32.5417,"step","kid",1],[32.875,"step","kid",1],[33.2,"step","kid",1],[33.5333,"step","kid",1],[33.8667,"step","kid",1],[34.025,"clap","lady",1],[34.35,"clap","lady",1],[34.6708,"clap","lady",1],[34.9917,"clap","lady",1],[35.3167,"clap","lady",1],[35.6375,"clap","lady",1],[35.9625,"clap","lady",1],[36.2833,"clap","lady",1],[36.6083,"clap","lady",1],[35.36,"land","boy",26],[33.9875,"clap","boy",1],[34.175,"clap","boy",1],[34.3583,"clap","boy",1],[34.5417,"clap","boy",1],[34.7292,"clap","boy",1],[34.9125,"clap","boy",1],[35.1,"clap","boy",1],[35.2833,"clap","boy",1],[35.4708,"clap","boy",1],[35.6542,"clap","boy",1],[35.8417,"clap","boy",1],[36.025,"clap","boy",1],[36.2083,"clap","boy",1],[36.3958,"clap","boy",1],[36.5792,"clap","boy",1],[33.9583,"clap","mom",1],[34.2208,"clap","mom",1],[34.4833,"clap","mom",1],[34.7458,"clap","mom",1],[35.0083,"clap","mom",1],[35.2708,"clap","mom",1],[35.5375,"clap","mom",1],[35.8,"clap","mom",1],[36.0625,"clap","mom",1],[36.325,"clap","mom",1],[36.5875,"clap","mom",1],[34.56,"land","kid",30],[35.06,"land","kid",34],[35.56,"land","kid",28],[36.06,"land","kid",32],[38.85,"step","dad",0],[39.4333,"step","dad",0],[40.0667,"step","dad",0],[38.475,"step","mom",0],[39.0917,"step","mom",0],[39.625,"step","mom",0],[40.2833,"step","mom",0],[40.95,"step","mom",0],[41.1417,"step","mom",0],[41.3417,"step","mom",0],[41.5333,"step","mom",0],[41.7333,"step","mom",0],[41.925,"step","mom",0],[40.8167,"step","dad",0],[41.025,"step","dad",0],[41.2417,"step","dad",0],[41.45,"step","dad",0],[41.6667,"step","dad",0],[41.9083,"step","dad",0],[40.65,"step","kid",1],[40.7417,"step","kid",1],[40.85,"step","kid",1],[40.9833,"step","kid",1],[41.2083,"step","kid",1],[50.18,"land","clown",150],[33.6,"throw","clown",0],[34.35,"catch","clown",0],[33.9,"throw","clown",0],[34.65,"catch","clown",0],[34.2,"throw","clown",0],[34.95,"catch","clown",0],[34.5,"throw","clown",0],[35.25,"catch","clown",0],[34.8,"throw","clown",0],[35.55,"catch","clown",0],[35.1,"throw","clown",0],[35.85,"catch","clown",0],[35.4,"throw","clown",0],[36.15,"catch","clown",0],[35.7,"throw","clown",0],[36,"throw","clown",0]];
  const animationCues = () => CUES;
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
      if (kind === 'step') CONFIG.footsteps && at(t, (a) => I.step(a, who, v));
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
  if (!CONFIG.video) loadVoice();

  // ------------------------------------------------------------------ the film as a file
  // The whole file is fetched in the background while the title is up and played from memory (no range requests, no
  // stalls). The picture is a muted inline <video>; the sound is a separate track on the game's own sound clock, and the
  // picture is held to that clock.
  const VID = { blob: null, url: '', sound: null, buf: null, decoding: false, failed: false, silent: false, used: false, el: null };
  function loadVideo() {
    const get = (f, k) => fetch(f, { priority: 'low' }).then((q) => (q.ok ? q[k]() : Promise.reject(new Error('HTTP ' + q.status))));
    get(CONFIG.video.file, 'blob').then((b) => { VID.blob = b.type.startsWith('video/') ? b : new Blob([b], { type: 'video/mp4' }); }).catch((err) => { VID.failed = true; loadVoice(); console.warn('opening: film file unavailable, drawing it live:', err && err.message); });
    get(CONFIG.video.audio, 'arrayBuffer').then((b) => { VID.sound = b; }).catch((err) => { VID.silent = true; loadVoice(); console.warn('opening: sound file unavailable, playing it live:', err && err.message); });
    const v = (VID.el = document.createElement('video')); v.id = 'ahc-video'; v.muted = true; v.defaultMuted = true; v.playsInline = true; v.preload = 'auto'; v.disablePictureInPicture = true; for (const k of ['muted', 'playsinline', 'webkit-playsinline']) v.setAttribute(k, ''); v.setAttribute('aria-hidden', 'true');
    // a phone in low-power mode plays nothing that no touch has asked for: the first tap on the title asks for it
    const bless = () => { removeEventListener('click', bless, true); removeEventListener('touchend', bless, true); if (VID.used) return; try { attachVideo(); if (VID.url) { const q = v.play(); q && q.then(() => { if (!VID.used) v.pause(); }).catch(() => {}); } else v.load(); } catch (_) {} };
    addEventListener('click', bless, true); addEventListener('touchend', bless, true);
  }
  function attachVideo() { if (VID.blob && !VID.url) { VID.url = URL.createObjectURL(VID.blob); VID.el.src = VID.url; } }
  function decodeSound(ctx) {
    if (VID.buf || VID.decoding || VID.silent || !VID.sound || !ctx) return; VID.decoding = true;
    const ok = (b) => { VID.buf = b; VID.decoding = false; }, no = () => { VID.silent = true; VID.decoding = false; loadVoice(); };
    try { const q = ctx.decodeAudioData(VID.sound.slice(0), ok, no); q && q.catch && q.catch(() => {}); } catch (_) { no(); }
  }
  if (CONFIG.video) loadVideo();

  // ------------------------------------------------------------------ the tape programme the game plays
  // kit: { end(tape), skip(show, fn), setFrame(top, footer), text(str), time(sec) } from the payload's S14Tape.
  const CSS = `#tape.ahc-film{background:#050302}#tape.ahc-film #tape-image{opacity:1;object-fit:fill}#tape.ahc-film .tape-top{font-size:0}#tape.ahc-film .tape-top>span{display:none}#tape.ahc-film .tape-footer{display:none}#tape.ahc-film #tape-text{visibility:hidden}
#tape.ahc-film.ahc-cap #tape-text{visibility:visible;position:absolute;left:max(3.2vw,calc(env(safe-area-inset-left) + 8px));right:auto;top:50%;bottom:auto;transform:translateY(-50%);margin:0;writing-mode:vertical-rl;white-space:pre;text-align:start;padding:16px 7px;width:auto;height:auto;max-width:none;max-height:94vh;background:#f6ead0;border:2px solid #2b1c17;border-radius:6px;box-shadow:2px 3px 0 rgba(43,28,23,.55);font-family:"Hiragino Mincho ProN","Yu Mincho",serif;font-weight:700;font-size:clamp(13px,min(4.5vh,3.6vw),34px);line-height:1.55;letter-spacing:.06em;color:#2b1c17;text-shadow:none}
#tape.ahc-film.ahc-cap #tape-text:empty{visibility:hidden}
#ahc-video{display:none}#tape.ahc-video{overflow:hidden}#tape.ahc-video #ahc-video{display:block;position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:auto;height:min(100%,56.25vw);aspect-ratio:12/5;max-width:none;object-fit:cover;pointer-events:none;background:#050302}#tape.ahc-video #tape-image{visibility:hidden}`;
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
        film = null; next = 0; this.src = null; this.seekAt = 0; this.still = 0; this.refused = false; this.beat = this.waited = performance.now(); this.mode = CONFIG.video && !VID.failed ? 'wait' : 'draw';
        lastFrame = -1; score = null; voices = []; played = new Set(); caption = ''; this.anchor = null; this.skipped = false;
        if (this.mode === 'draw') this.live(tape);
        else {
          attachVideo(); const a = tape.audio; a && a.ctx && decodeSound(a.ctx);
          clearInterval(this.watch); this.watch = setInterval(() => { if (VID.used && !VID.el.paused && performance.now() - this.beat > 300) VID.el.pause(); }, 150);      // while the game is paused, so is the picture
        }
        this.voiced = true; this.log = { frames: 0, slow: 0, events: 0, voice: [], started: performance.now() };
      },
      // draw it here and now, with the live score (unless the sound track is already running)
      live(tape) {
        this.mode = 'draw'; this.stopVideo(); film = createFilm(tape.canvas); lastFrame = -1; loadVoice();
        if (!this.src && !score) try {
          const a = tape.audio; if (a && a.ctx && a.master && a.ready) { score = makeScore(a.ctx, a.master); score.begin(a.ctx.currentTime - tape.elapsed); next = 0; while (next < score.events.length && score.events[next][0] < tape.elapsed) next++; decodeVoice(a.ctx); }
        } catch (err) { console.warn('opening cartoon: no sound', err); score = null; }
      },
      stopVideo() {
        const v = VID.el; VID.used = false; clearInterval(this.watch); document.querySelector('#tape').classList.remove('ahc-video'); if (!v) return;
        try { v.pause(); v.removeAttribute('src'); v.load(); } catch (_) {} v.remove(); if (VID.url) { URL.revokeObjectURL(VID.url); VID.url = ''; }
      },
      // before the first picture: wait for the file (a few seconds at most), then for the player to be really running
      cue(tape) {
        const v = VID.el, now = performance.now(), a = tape.audio; a && a.ctx && decodeSound(a.ctx);
        if (VID.failed || (!VID.blob && now - this.waited > 9000)) { console.warn('opening: film file not ready, drawing it live'); return this.live(tape); }
        if (!VID.blob) { if (now - this.waited > 1200 && !caption) { caption = '読み込み中…'; kit.text(caption); } return; }
        if (!VID.used) {
          attachVideo(); VID.used = true; this.asked = now; const el = document.querySelector('#tape'); el.prepend(v); el.classList.add('ahc-video'); try { if (v.currentTime > 0.01) v.currentTime = 0; } catch (_) {}
          const q = v.play(); q && q.catch((err) => { if (!err || err.name !== 'AbortError') this.refused = true; });
        } else if (v.paused && !this.refused) { const q = v.play(); q && q.catch(() => {}); }
        if (this.refused || now - this.asked > 4000) { console.warn('opening: the player did not start, drawing it live'); return this.live(tape); }
        if (v.currentTime <= 0 || v.paused || v.readyState < 2) return;
        if (!VID.buf && !VID.silent && a && a.ready && now - this.asked < 1500) return;      // give the sound a moment
        tape.elapsed = Math.min(1.5, v.currentTime); this.anchor = null; this.mode = 'film'; this.still = now;
        if (VID.silent && a && a.ready) try { score = makeScore(a.ctx, a.master); score.begin(a.ctx.currentTime - tape.elapsed); decodeVoice(a.ctx); } catch (_) { score = null; }
      },
      // keep the picture on the sound's clock
      follow(tape, n) {
        const v = VID.el, now = performance.now(); if (v.paused && !v.ended) { const q = v.play(); q && q.catch(() => {}); }
        if (v.currentTime !== this.lastV) { this.lastV = v.currentTime; this.still = now; } else if (now - this.still > 2500 && !v.ended) { console.warn('opening: the player stopped, drawing it live'); this.live(tape); return false; }
        const d = v.currentTime - n;
        if (Math.abs(d) > 0.4) { if (now - this.seekAt > 900) { this.seekAt = now; try { v.currentTime = n + 0.05; } catch (_) {} } } else { const q = d > 0.04 ? 0.95 : d < -0.04 ? 1.05 : 1; if (v.playbackRate !== q) v.playbackRate = q; }
        this.log.drift = Math.max(this.log.drift || 0, n > 1 ? Math.abs(d) : 0);
        return true;
      },
      // the picture follows the sound card's clock while it runs (so a slow device drops drawings, never time)
      clock(tape, dt) {
        const c = (score || this.src) && tape.audio && tape.audio.ctx;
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
        const at = performance.now(); if (at - this.beat > 300) this.still = at; this.beat = at;
        if (this.mode === 'wait') { this.cue(tape); if (this.mode === 'wait') return; }
        tape.elapsed = this.clock(tape, dt);
        if (this.mode === 'film' && !this.src && VID.buf && tape.audio && tape.audio.ready) try {
          const c = tape.audio.ctx, s = c.createBufferSource(), g = (this.gain = c.createGain()); s.buffer = VID.buf; g.gain.value = CONFIG.video.gain ?? 1; s.connect(g).connect(tape.audio.master); s.start(0, tape.elapsed); this.src = s; this.anchor = null;
        } catch (err) { console.warn('opening: no sound', err); VID.buf = null; VID.silent = true; }
        const n = tape.elapsed;
        if (n >= CONFIG.duration) return this.finish(tape);
        if (this.mode === 'film' && !this.follow(tape, n)) return;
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
        if (this.mode === 'film') { this.log.frames++; kit.time(n); return; }
        const frame = Math.floor(n * FPS + 1e-4), v = innerWidth + 'x' + innerHeight;
        if (frame === lastFrame && v === sizeKey) return;      // 30 pictures a second, whatever the display runs at
        lastFrame = frame; sizeKey = v;
        const t0 = performance.now();
        try { film.render(n); } catch (err) { console.error('opening cartoon: render failed, starting the game', err); return this.finish(tape); }   // never strand the player in the film
        const ms = performance.now() - t0;
        this.log.frames++; if (ms > 34) this.log.slow++;
        kit.time(n);
      },
      finish(tape) {
        score && score.stop(); score = null; this.stopVideo(); VID.buf = null;
        if (this.src) { try { const c = this.src.context; this.gain.gain.setTargetAtTime(0, c.currentTime, 0.03); this.src.stop(c.currentTime + 0.15); } catch (_) {} this.src = null; }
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
    version: '3.0.0', config: CONFIG, duration: CONFIG.duration, fps: FPS,
    create: createFilm,
    program: typeof makeProgram === 'function' ? makeProgram : null,
    score: typeof makeScore === 'function' ? makeScore : null,
    shots: SHOTS.map((s) => ({ id: s.id, t0: s.t0, t1: s.t1 })),
    _debug: { SHOTS, SHOT, STY, WIPES, T, evalAll, newSim, stepSim, actor, M, SET, pose, drawCast, drawShadow, chan, expose, buildGait, walk, HANDS, cues: () => animationCues() },
  };
})();
