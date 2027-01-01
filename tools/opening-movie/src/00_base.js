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

