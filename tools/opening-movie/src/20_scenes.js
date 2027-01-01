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
