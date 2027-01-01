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
