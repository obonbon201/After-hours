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
