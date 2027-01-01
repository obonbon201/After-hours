/* The clown, version 2 (modelled in Blender: assets/models/clown_v2.glb).
 * The game's own skeleton (hips, torso, head, jaw, hat, arms, legs) stays, so everything that poses or reads those parts
 * (the capture, the gaze, hiding places) goes on working. This file
 *  - hangs the new meshes on those parts, on every clown there is (the stalker and the one in the mirrors);
 *  - replaces the walking, running and roaring by the clips in the file, in step with the ground speed.
 * If the file cannot be loaded the old clown simply stays. */
(() => {
  const AH2 = (window.AH2 = window.AH2 || {});
  const URL_ = './assets/models/clown_v2.glb', TAU = Math.PI * 2;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  const previousMount = AH2.mount;
  AH2.mount = function (host) {
    const result = previousMount ? previousMount.apply(this, arguments) : undefined;
    load(host).catch((e) => console.warn('[clown-model] keeping the old clown:', e));
    return result;
  };

  async function load(host) {
    const T = host.THREE, res = await fetch(URL_); if (!res.ok) throw new Error('HTTP ' + res.status);
    const buf = await res.arrayBuffer(), dv = new DataView(buf); if (dv.getUint32(0, true) !== 0x46546c67) throw new Error('not a GLB');
    const jl = dv.getUint32(12, true), G = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jl))), base = 28 + jl;
    const TYPE = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
    const read = (i) => { const a = G.accessors[i], v = G.bufferViews[a.bufferView], o = base + (v.byteOffset || 0) + (a.byteOffset || 0), A = TYPE[a.componentType], n = a.count * SIZE[a.type]; return new A(buf.slice(o, o + n * A.BYTES_PER_ELEMENT)); };

    // ---- textures (phones get the body at half size: the face is what comes close)
    const small = matchMedia('(pointer:coarse)').matches;
    const image = async (i, srgb) => {
      const d = G.images[G.textures[i].source], v = G.bufferViews[d.bufferView], url = URL.createObjectURL(new Blob([new Uint8Array(buf, base + (v.byteOffset || 0), v.byteLength)], { type: d.mimeType }));
      const im = new Image(); im.src = url; await im.decode(); URL.revokeObjectURL(url);
      let src = im; const max = !small ? 2048 : /head_color/.test(d.name) ? 2048 : /color|head_normal/.test(d.name) ? 1024 : 512, k = Math.min(1, max / im.width);
      if (k < 1) { src = document.createElement('canvas'); src.width = Math.round(im.width * k); src.height = Math.round(im.height * k); src.getContext('2d').drawImage(im, 0, 0, src.width, src.height); }
      const t = new T.CanvasTexture(src); t.flipY = false; t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = srgb ? T.SRGBColorSpace : ''; t.anisotropy = small ? 2 : 4; (window.__ahStatic ||= []).push(t); return t;
    };
    const cache = new Map(), tex = (ref, srgb) => { if (!ref) return Promise.resolve(null); const k = ref.index + (srgb ? 's' : 'l'); if (!cache.has(k)) cache.set(k, image(ref.index, srgb)); return cache.get(k); };
    const mats = await Promise.all(G.materials.map(async (m) => {
      const p = m.pbrMetallicRoughness || {}, c = new T.Color(...(p.baseColorFactor || [1, 1, 1]).slice(0, 3));
      c.multiplyScalar({ body: 0.52, frill: 0.52, skin: 0.58, teeth: 0.34, eye: 0.75 }[m.name] ?? 1);        // the hand torch is strong and near: keep the paint readable in it
      if (m.name === 'gum') c.multiply(new T.Color(0.15, 0.062, 0.058));       // wet flesh: stays red, apart from teeth and lips, in the full beam
      if (m.name === 'pupils') return () => new T.MeshStandardMaterial({ color: '#050404', roughness: 0.3, metalness: 0 });   // wide black eyes that catch the torch
      const [map, rm, nm] = await Promise.all([tex(p.baseColorTexture, true), tex(p.metallicRoughnessTexture, false), tex(m.normalTexture, false)]);
      return () => {
        const x = new T.MeshStandardMaterial({ color: c, map, roughnessMap: rm, normalMap: nm, roughness: p.roughnessFactor ?? 1, metalness: 0, side: m.doubleSided ? T.DoubleSide : T.FrontSide });
        x.name = 'Clown v2 ' + m.name; if (m.name === 'skin') { x.emissive.set('#302116'); x.emissiveIntensity = 0.12; } if (m.name === 'eye') { x.emissive.set('#b8ab88'); x.emissiveIntensity = 0.16; } return x;   // as the old face
      };
    }));

    // ---- geometry per part, and the clips
    const parts = {};
    for (const n of G.nodes) parts[n.name] = { pos: n.translation || [0, 0, 0], rot: n.rotation || [0, 0, 0, 1], mesh: n.mesh == null ? [] : G.meshes[n.mesh].primitives.map((q) => {
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(read(q.attributes.POSITION), 3)); g.setAttribute('normal', new T.BufferAttribute(read(q.attributes.NORMAL), 3)); g.setAttribute('uv', new T.BufferAttribute(read(q.attributes.TEXCOORD_0), 2)); g.setIndex(new T.BufferAttribute(read(q.indices), 1)); g.computeBoundingSphere(); return { g, m: q.material };
    }) };
    // the light model for a distance (15 k triangles instead of 72 k): same parts, same materials, fewer polygons. Optional.
    const farOf = new Map();
    try {
      const fr = await fetch('./assets/models/clown_v2_far.glb'); if (!fr.ok) throw new Error('HTTP ' + fr.status);
      const fb = await fr.arrayBuffer(), fl = new DataView(fb).getUint32(12, true), Q = JSON.parse(new TextDecoder().decode(new Uint8Array(fb, 20, fl)));
      const get = (i) => { const a = Q.accessors[i], v = Q.bufferViews[a.bufferView], o = 28 + fl + (v.byteOffset || 0) + (a.byteOffset || 0), A = TYPE[a.componentType], n = a.count * SIZE[a.type]; return new A(fb.slice(o, o + n * A.BYTES_PER_ELEMENT)); };
      for (const n of Q.nodes) if (n.mesh != null && parts[n.name]) for (const q of Q.meshes[n.mesh].primitives) {
        const near = parts[n.name].mesh.find((x) => G.materials[x.m].name === Q.materials[q.material].name); if (!near) continue;
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(get(q.attributes.POSITION), 3)); g.setAttribute('normal', new T.BufferAttribute(get(q.attributes.NORMAL), 3)); g.setAttribute('uv', new T.BufferAttribute(get(q.attributes.TEXCOORD_0), 2)); g.setIndex(new T.BufferAttribute(get(q.indices), 1)); g.computeBoundingSphere(); farOf.set(near.g, g);
      }
    } catch (err) { console.warn('[clown-model] no light model:', err); }
    const clips = {};
    for (const a of G.animations) { const c = clips[a.name] = { rot: {}, pos: {}, len: 0 }; for (const h of a.channels) { const s = a.samplers[h.sampler], t = read(s.input), v = read(s.output); c.len = Math.max(c.len, t[t.length - 1]); (h.target.path === 'rotation' ? c.rot : h.target.path === 'translation' ? c.pos : {})[G.nodes[h.target.node].name] = { t, v }; } }
    const seek = (t, x) => { let i = 0, j = t.length - 1; while (j - i > 1) { const m = (i + j) >> 1; if (t[m] <= x) i = m; else j = m; } return [i, j, j > i ? clamp((x - t[i]) / (t[j] - t[i]), 0, 1) : 0]; };
    const qa = new T.Quaternion(), qb = new T.Quaternion(), qc = new T.Quaternion(), e = new T.Euler();
    const rotAt = (c, n, x, out) => { const k = c.rot[n]; if (!k) return out.identity(); const [i, j, f] = seek(k.t, x), v = k.v; qa.set(v[i * 4], v[i * 4 + 1], v[i * 4 + 2], v[i * 4 + 3]); qb.set(v[j * 4], v[j * 4 + 1], v[j * 4 + 2], v[j * 4 + 3]); return out.copy(qa).slerp(qb, f); };
    const posAt = (c, x) => { const k = c.pos.hips, [i, j, f] = seek(k.t, x), v = k.v; return [0, 1, 2].map((d) => v[i * 3 + d] + (v[j * 3 + d] - v[i * 3 + d]) * f); };

    const dress = (m) => {
      if (m.v2) return;
      const J = { hips: m.hips, torso: m.torso, head: m.head, jaw: m.jaw, hat: m.hat };
      for (const a of m.arms) { const k = a.side < 0 ? 'L' : 'R'; J['upper' + k] = a.upper; J['fore' + k] = a.fore; J['hand' + k] = a.hand; }
      for (const l of m.legs) { const k = l.side < 0 ? 'L' : 'R'; J['thigh' + k] = l.thigh; J['shin' + k] = l.shin; J['foot' + k] = l.foot; }
      const own = {}, ghost = Object.values(m.materials).some((x) => x.transparent), names = Object.keys(J).filter((n) => n !== 'hat');
      let ref = null; m.root.traverse((o) => { if (!ref && o.isMesh && /^Clown /.test(o.name)) ref = o; });
      for (const [n, o] of Object.entries(J)) {
        for (const c of [...o.children]) if (c.isMesh && /^Clown /.test(c.name)) { o.remove(c); c.geometry.dispose(); }
        const p = parts[n]; o.position.fromArray(p.pos); if (n === 'hat') o.quaternion.fromArray(p.rot);
        for (const q of p.mesh) {
          const x = new T.Mesh(q.g, own[q.m] ||= mats[q.m]()); x.name = 'Clown v2 ' + n; x.userData.noBake = true;
          if (ref) { x.castShadow = ref.castShadow; x.receiveShadow = ref.receiveShadow; x.layers.mask = ref.layers.mask; x.renderOrder = ref.renderOrder; }
          o.add(x);
          // whichever camera draws it decides: light beyond 11 m, full again within 9 m (from the next frame on)
          const near = q.g, far = farOf.get(q.g);
          if (far) x.onBeforeRender = (_r, _s, cam) => { const a = cam.matrixWorld.elements, b = x.matrixWorld.elements, d = Math.hypot(a[12] - b[12], a[14] - b[14]); if (x.geometry === near ? d > 11 : d < 9) x.geometry = d > 10 ? far : near; };
        }
      }
      // the mirror clown wears a stronger light of its own: carry that over
      const lit = m.materials.cloth && m.materials.cloth.emissive;
      if (m.v2Glow || (lit && lit.r + lit.g + lit.b > 0.05)) for (const x of Object.values(own)) if (x.emissive) { x.emissive.copy(m.materials.skin.emissive); x.emissiveMap = x.map; x.emissiveIntensity = m.materials.skin.emissiveIntensity; }
      const set = (c, x, w) => {   // w < 1: blend towards what is already there
        for (const n of names) { rotAt(c, n, x, qc); if (w >= 1) J[n].quaternion.copy(qc); else J[n].quaternion.slerp(qc, w); }
        const p = posAt(c, x), h = J.hips.position; if (w >= 1) h.set(p[0], p[1], p[2]); else h.set(h.x + (p[0] - h.x) * w, h.y + (p[1] - h.y) * w, h.z + (p[2] - h.z) * w);
      };
      const turnBy = (o, x, y, z, before) => { qc.setFromEuler(e.set(x, y, z, 'XYZ')); before ? o.quaternion.premultiply(qc) : o.quaternion.multiply(qc); };
      // same arguments as the old pose: phase, time, distance to you, ground speed, turning, angle to you
      m.pose = function (phase, time, dist = 20, speed = 0, turning = 0, look = 0) {
        const dt = this.lastPoseTime === undefined ? 1 / 60 : clamp(time - this.lastPoseTime, 0, 0.1); this.lastPoseTime = time;
        const going = phase === 'chase' || phase === 'walk' || phase === 'approach', k = this.chaseBlend = (this.chaseBlend || 0) + ((going ? 1 : 0) - (this.chaseBlend || 0)) * (1 - Math.exp(-7 * dt));
        this.gait = (this.gait || 0) + dt * (going ? Math.max(0, speed) : 0) * Math.PI / 1.12;   // one step every 1.12 m, as the footsteps
        const ph = (((this.gait / TAU) % 1) + 1) % 1, fast = this.v2.fast += (smooth((speed - 1.9) / 2.3) - this.v2.fast) * (1 - Math.exp(-8 * dt));
        set(clips.Roar, 0, 1);                                   // standing, one hand raised
        if (k > 0.001) { set(clips.Walk, ph * clips.Walk.len, k); if (fast > 0.001) { const g = clips.Run; this.v2.hold = J; set(g, ph * g.len, fast * k); } }
        turnBy(this.torso, phase === 'alarm' ? 0.12 : 0, 0, clamp(turning, -1, 1) * 0.065 * k + (1 - k) * Math.sin(time * 0.9) * 0.006);
        turnBy(this.head, 0, clamp(look, -0.6, 0.6) * k, 0, true); turnBy(this.head, Math.min(0.4, Math.atan2(1.4, dist)) * 0.75 * k, 0, (1 - k) * Math.sin(time * 0.7) * 0.02);
        if (phase === 'alarm') turnBy(this.jaw, 0.23, 0, 0); else if (phase === 'voice') turnBy(this.jaw, 0.055 * (1 + Math.sin(time * 29)), 0, 0);
        for (const f of this.legs) f.contact = ((ph + (f.side < 0 ? 0 : 0.5)) % 1) < 0.5;
        this.root.scale.setScalar(1);
      };
      m.v2 = { fast: 0, clips, roar: (t, T_) => set(clips.Roar, clamp(t / T_, 0, 1) * clips.Roar.len, 1) };
      m.triangles = Object.values(parts).reduce((s, p) => s + p.mesh.reduce((q, x) => q + x.g.index.count / 3, 0), 0); m.root.userData.triangles = m.triangles;
      m.lastPoseTime = undefined; m.pose('waiting', 0); m.lastPoseTime = undefined;
      try { const v = m.root.visible; m.root.visible = true; host.renderer.compile(host.scene, host.camera); for (const x of Object.values(own)) for (const t of [x.map, x.roughnessMap, x.normalMap]) if (t) host.renderer.initTexture(t); m.root.visible = v; } catch (err) { console.warn('[clown-model] warm-up', err); }
    };
    for (const m of AH2.clowns || []) dress(m);
    warm(host, AH2.clowns || []);
    AH2.onClown = (m) => setTimeout(() => dress(m), 0);          // a clown made later, once its maker has set it up
    AH2.lighten && AH2.lighten(host);
    AH2.clownReady = true;
  }

  // Draw the clown and its red gaze once, unseen, with the torch on and off. A phone builds a drawing program the first time it is
  // used; without this the game stopped for a moment when the clown first came into view, and again when LIGHT was pressed.
  function warm(host, clowns) {
    const R = host.renderer, scene = host.scene, torch = host.story.ah14 && host.story.ah14.torch, fx = host.effects, L = 9; if (!R || !torch || !fx || !clowns.length) return;
    const cam = host.camera.clone(), back = [], keep = (o, k, v) => { const was = o[k]; back.push(() => { o[k] = was; }); o[k] = v; };
    const show = (root) => { for (let o = root; o; o = o.parent) if (!o.visible) keep(o, 'visible', true); root.traverse((o) => { if (o.isMesh || o.isSprite) { const l = o.layers.mask; back.push(() => { o.layers.mask = l; }); o.layers.enable(L); keep(o, 'frustumCulled', false); if (!o.visible) keep(o, 'visible', true); } }); };
    try {
      for (const m of clowns) show(m.root);
      const g = host.world.clownGaze; if (g) show(g.root);
      scene.traverse((o) => { if (o.isLight) { const l = o.layers.mask; back.push(() => { o.layers.mask = l; }); o.layers.enable(L); } });
      cam.layers.set(L); const target = R.getRenderTarget(), on = torch.visible;
      R.setRenderTarget(fx.target); for (const v of [!on, on]) { torch.visible = v; R.render(scene, cam); } R.setRenderTarget(target);
    } catch (err) { console.warn('[clown-model] warm-up draw', err); }
    for (const f of back.reverse()) f();
  }
})();
