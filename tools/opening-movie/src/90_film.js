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
