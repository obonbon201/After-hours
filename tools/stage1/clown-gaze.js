/* Stage 1: the clown's gaze made visible. A dim red cone comes out of each eye and both land on one circle of light,
 * 8 m across, on the ground ahead (69 degrees up from straight down: about 8 m in front of its feet).
 *  - it points where the head points, so it sweeps as the clown turns;
 *  - once it has found you the circle is on you, and stays on you until it catches you or loses you; while you are out of
 *    its sight for a moment it lies where it believes you went;
 *  - walls and buildings stop it: the light climbs the wall instead of passing through;
 *  - it is a picture of the gaze only. The rules for being seen are unchanged (S14Stalker.canSee).
 * Unlit additive geometry: no real lights, three small draw calls. */
(() => {
  const AH2 = (window.AH2 = window.AH2 || {});
  const previousMount = AH2.mount;
  AH2.mount = function (host) {
    const result = previousMount ? previousMount.apply(this, arguments) : undefined;
    try { install(host); } catch (e) { console.warn('[clown-gaze]', e); }
    return result;
  };

  const DIAMETER = 8, ANGLE = 69 * Math.PI / 180;      // circle on the ground; angle between the beam and straight down
  const POOL = 0.27, CONE = 0.095, EYES = 0.8;         // strengths
  const RED = '#ff2413';
  const SEG = 48, RINGS = 7, FLOOR = 0.13;             // FLOOR clears the raised paving (0.105)
  const EYE = [0.138, 0.07, 0.19];                      // in the head's own space
  const SEE_THROUGH = new Set(['fence', 'bench', 'attraction', 'bin', 'shelf', 'cabinet', 'door-leaf']);   // as S14Stalker

  function install(host) {
    const T = host.THREE, world = host.world, story = host.story;
    if (!T || !world || !story || world.clownGaze) return;
    const scene = host.scene || world.scene;
    const root = new T.Group(); root.name = 'clown-gaze'; root.visible = false; scene.add(root);
    const strength = { pool: { value: 0 }, cone: { value: 0 } }, tint = { value: new T.Color(RED) };

    const geo = (n, index, extra) => {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3));
      for (const [name, size, data] of extra) g.setAttribute(name, new T.BufferAttribute(data, size));
      g.setIndex(index); return g;
    };
    const mesh = (g, vs, fs, s, order) => {
      const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { tint, strength: s }, vertexShader: vs, fragmentShader: fs,
        transparent: true, depthWrite: false, blending: 2 /* additive */, side: 2 /* double */, fog: false }));
      m.frustumCulled = false; m.renderOrder = order; root.add(m); return m;
    };

    // the circle of light: a polar grid, every point of it carried along its own ray from the eyes
    const nP = 1 + RINGS * SEG, rad = new Float32Array(nP), ip = [];
    for (let r = 0; r < RINGS; r++) for (let s = 0; s < SEG; s++) {
      const a = 1 + r * SEG + s, b = 1 + r * SEG + (s + 1) % SEG; rad[a] = (r + 1) / RINGS;
      if (r === 0) ip.push(0, a, b); else ip.push(a - SEG, a, b, a - SEG, b, b - SEG);
    }
    const pool = mesh(geo(nP, ip, [['rad', 1, rad]]),
      'attribute float rad;varying float r;void main(){r=rad;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      'uniform vec3 tint;uniform float strength;varying float r;void main(){float a=(.55+.45*(1.-r*r))*(1.-smoothstep(.8,1.,r));gl_FragColor=vec4(tint,a*strength);}',
      strength.pool, 4);

    // two shafts, one from each eye to the edge of the circle
    const nC = 2 * 2 * SEG, along = new Float32Array(nC), ic = [];
    for (let e = 0; e < 2; e++) for (let s = 0; s < SEG; s++) {
      const o = e * 2 * SEG, a = o + s, b = o + (s + 1) % SEG; along[SEG + a] = 1; ic.push(a, SEG + a, SEG + b);
    }
    const cone = mesh(geo(nC, ic, [['along', 1, along], ['side', 3, new Float32Array(nC * 3)]]),
      'attribute float along;attribute vec3 side;varying float v;varying float e;void main(){v=along;vec4 mv=modelViewMatrix*vec4(position,1.);' +
      'e=abs(dot(normalize(normalMatrix*side),normalize(-mv.xyz)));gl_Position=projectionMatrix*mv;}',
      'uniform vec3 tint;uniform float strength;varying float v;varying float e;void main(){float a=mix(1.,.28,sqrt(v))*smoothstep(0.,.5,e);gl_FragColor=vec4(tint,a*strength);}',
      strength.cone, 5);

    // the eyes themselves (drawn on opaque black: no speckles in Safari)
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g2 = cv.getContext('2d');
    g2.fillStyle = '#000'; g2.fillRect(0, 0, 64, 64);
    const gr = g2.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, '#fff'); gr.addColorStop(0.18, '#a0a0a0'); gr.addColorStop(0.5, '#282828'); gr.addColorStop(1, '#000');
    g2.fillStyle = gr; g2.fillRect(0, 0, 64, 64);
    const eyeMat = new T.MeshBasicMaterial({ map: new T.CanvasTexture(cv), color: RED, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: 2 });
    const eyes = [0, 1].map(() => { const s = new T.Mesh(new T.PlaneGeometry(0.3, 0.3), eyeMat); s.renderOrder = 6; root.add(s); return s; });

    const E = [new T.Vector3(), new T.Vector3()], F = new T.Vector3(), near = [];
    let dirX = 0, dirZ = 1, level = 0, last = 0, aimX = 0, aimZ = 0, held = 0;
    // how far along the ray from the eyes to (x, z) the first wall stands (1 = nothing in the way)
    const reach = (ox, oz, x, z) => {
      let best = 1; const dx = x - ox, dz = z - oz, len = Math.hypot(dx, dz) || 1;
      for (const c of near) {
        let t0 = 0, t1 = best;
        if (Math.abs(dx) < 1e-7) { if (ox < c.minX || ox > c.maxX) continue; }
        else { let a = (c.minX - ox) / dx, b = (c.maxX - ox) / dx; if (a > b) { const q = a; a = b; b = q; } if (a > t0) t0 = a; if (b < t1) t1 = b; }
        if (Math.abs(dz) < 1e-7) { if (oz < c.minZ || oz > c.maxZ) continue; }
        else { let a = (c.minZ - oz) / dz, b = (c.maxZ - oz) / dz; if (a > b) { const q = a; a = b; b = q; } if (a > t0) t0 = a; if (b < t1) t1 = b; }
        if (t0 < t1 && t0 > 0) best = Math.max(0, t0 - 0.05 / len);
      }
      return best;
    };

    const update = (k) => {
      const now = performance.now() / 1000, dt = Math.min(0.1, Math.max(0, now - last)); last = now;
      const m = k.model, st = k.state;
      const on = m.root.visible && !story.scaring && st !== 'capture' && st !== 'reveal' && st !== 'dormant' && st !== 'absent';
      level = on ? Math.min(1, level + dt * 2) : 0;    // comes up over half a second, gone at once when it catches you
      root.visible = level > 0;
      if (!root.visible) return;
      m.head.updateWorldMatrix(true, false);
      const w = m.head.matrixWorld;
      E[0].set(-EYE[0], EYE[1], EYE[2]).applyMatrix4(w); E[1].set(EYE[0], EYE[1], EYE[2]).applyMatrix4(w);
      F.set(w.elements[8], 0, w.elements[10]).normalize();
      const s = level < 0.1 ? 1 : 1 - Math.exp(-dt * 9);   // follows the head, without its shivers
      dirX += (F.x - dirX) * s; dirZ += (F.z - dirZ) * s; const l = Math.hypot(dirX, dirZ) || 1; dirX /= l; dirZ /= l;
      const ox = (E[0].x + E[1].x) / 2, oy = (E[0].y + E[1].y) / 2, oz = (E[0].z + E[1].z) / 2, R = DIAMETER / 2;
      const ahead = (oy - FLOOR) * Math.tan(ANGLE), bx = ox + dirX * ahead, bz = oz + dirZ * ahead;
      // on the hunt: the circle goes to you (quickly, not at once) and comes back to the path ahead when it gives up
      const mark = st === 'chase' ? (k.seen || !k.trail ? host.player.position : k.trail) : null;
      if (mark) { if (!held) { aimX = bx; aimZ = bz; } const q = 1 - Math.exp(-dt * 8); aimX += (mark.x - aimX) * q; aimZ += (mark.z - aimZ) * q; }
      held = level < 0.1 ? 0 : Math.max(0, Math.min(1, held + dt * (mark ? 6 : -1.6)));
      const h = held * held * (3 - 2 * held), cx = bx + (aimX - bx) * h, cz = bz + (aimZ - bz) * h, far = Math.hypot(cx - ox, cz - oz) + R;
      near.length = 0;
      for (const c of world.colliders) {
        if (c.disabled || SEE_THROUGH.has(c.kind) || Math.max(c.maxX - c.minX, c.maxZ - c.minZ) < 1.2) continue;   // posts and boxes do not cut it
        if (c.minX > ox + far || c.maxX < ox - far || c.minZ > oz + far || c.maxZ < oz - far) continue;
        near.push(c);
      }
      const P = pool.geometry.attributes.position, C = cone.geometry.attributes.position, N = cone.geometry.attributes.side;
      const put = (i, x, z) => { const t = reach(ox, oz, x, z); P.setXYZ(i, ox + (x - ox) * t, oy + (FLOOR - oy) * t, oz + (z - oz) * t); return t; };
      put(0, cx, cz);
      for (let r = 0; r < RINGS; r++) for (let q = 0; q < SEG; q++) {
        const a = q / SEG * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), d = R * (r + 1) / RINGS, x = cx + ca * d, z = cz + sa * d;
        const t = put(1 + r * SEG + q, x, z);
        if (r === RINGS - 1) for (let e = 0; e < 2; e++) {
          const o = e * 2 * SEG + q, v = E[e], sx = x - v.x, sy = FLOOR - v.y, sz = z - v.z;
          C.setXYZ(o, v.x, v.y, v.z); C.setXYZ(o + SEG, v.x + sx * t, v.y + sy * t, v.z + sz * t);
          const nx = -sy * ca, ny = sx * ca + sz * sa, nz = -sy * sa;      // across the rim's tangent and the side line
          N.setXYZ(o, nx, ny, nz); N.setXYZ(o + SEG, nx, ny, nz);
        }
      }
      P.needsUpdate = C.needsUpdate = N.needsUpdate = true;
      for (let e = 0; e < 2; e++) { eyes[e].position.copy(E[e]); eyes[e].quaternion.copy(host.camera.quaternion); }
      const pp = host.player.position, d = Math.hypot(pp.x - ox, pp.z - oz), haze = Math.max(0, Math.min(1, (64 - d) / 30)) * level;
      strength.pool.value = POOL * haze; strength.cone.value = CONE * haze; eyeMat.opacity = EYES * haze;
    };

    const hook = setInterval(() => {
      const s = story.ah14 && story.ah14.story, k = s && s.stalker; if (!k) return;
      clearInterval(hook);
      const inner = k.update;
      k.update = function () { const r = inner.apply(this, arguments); try { update(this); } catch (e) { root.visible = false; } return r; };
    }, 200);
    world.clownGaze = { root, pool, cone, strength };
  }
})();
