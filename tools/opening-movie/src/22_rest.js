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
    const cl = actor('clown', { name: 'clown', z: 1, k: 0.86, gy: 772, def: { face: -1, x: 900, mS: 1, mO: 0.3 } }); cl.holds.push({ side: 1, w: 'tb', brim: 31 }); clearBlinks(cl, 49, 52); clearBlinks(cl, 52.8, 56.2); blink(cl, 51.5);
    SET(cl, 49.4, { hdY: 0.4, cY: 0.3, mO: 0.5 }); hop(cl, 49.7, 50.18, 900, 392, 150);
    // he finds us; a smile; and then the hand comes up and turns at the wrist
    look(cl, 50.3, 0, 0); pose(cl, 50.36, 6, { hdY: 0, cY: 0.08, hdR: 0.06, mO: 0.2, lU: 0.95, lL: 0.3, bH: 0.5 }, 'io'); pose(cl, 50.52, 8, { aR: 142, rR: 0.86, gR: 'open', wR: 0.2, mO: 0.5, sR: 0.2, aL: 24, rL: 0.54, zL: 0.5, gL: 'flat' }, 'os'); M(cl, 50.74, 50.86, { wv: 1.6 }, 'io');
    M(cl, 52.8, 52.96, { wv: 0 }, 'io'); pose(cl, 52.98, 7, { aR: 128, rR: 0.7, gR: 'grip', wR: 0 }, 'io', { lag: 0 }); M(cl, 53.08, 53.22, { tb: 1 }, 'io'); SET(cl, 53.1, { ohR: 3 });
    M(cl, 53.32, 53.4, { htY: 20, htT: 0.12, lU: 0.06, lL: 0.8, mO: 0.15 }, 'o'); M(cl, 53.34, 53.44, { hN: 5, hdP: 0.25 }, 'io'); M(cl, 53.48, 53.56, { htY: 0, htT: 0, hN: 0 }, 'i'); M(cl, 53.56, 53.62, { tb: 0 }, 'lin'); SET(cl, 53.62, { ohR: 0 });
    pose(cl, 53.6, 8, { cr: 0.56, st: 0.86, ln: 0.08, bd: -0.3, hdP: 0.24, aL: 30, rL: 0.5, zL: 0.6, aR: -30, rR: 0.5, zR: 0.5, gL: 'fist', gR: 'fist', sL: 0.6, sR: 0.6, lU: 0.5, lL: 0.4, mO: 0 }, 'o', { lag: 0 });
    pose(cl, 53.94, 5, { cr: -0.05, st: 1.14, ln: 0, bd: 0.28, hdP: -0.14, hdR: 0.06, aL: -122, rL: 1, zL: 0, aR: 122, rR: 1, zR: 0, gL: 'open', gR: 'open', sL: 0, sR: 0, lU: 1.05, lL: 0.25, mO: 0.85, bH: 0.9, hr: 0.5 }, 'os', { lag: 0.3 }); M(cl, 54.12, 54.34, { st: 1, hr: 0, bd: 0.14 }, 'io'); pose(cl, 54.3, 8, { lL: 0.4, mO: 0.5, lU: 0.95 }, 'io');
    ones(cl, 49.5, 51); ones(cl, 52.9, 54.5); hold(cl, 54.7, 56.3);
    shot({ id: 'S06', t0: 48.4, t1: 56.1, actors: [cl], cam: () => 0, card: true });
  }
