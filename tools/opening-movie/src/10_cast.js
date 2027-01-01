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
