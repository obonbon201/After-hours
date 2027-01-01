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
