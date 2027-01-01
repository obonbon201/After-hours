/* Memory: a phone's Safari has a fixed allowance for canvases. Every painted texture kept its canvas after the picture had gone to the
   graphics chip (184 MB in all), so the opening's scenery no longer fitted and came out black. Once a texture that is painted only
   once has been uploaded, its canvas is emptied here. (After a lost graphics context the page has to be reloaded anyway.) */
(() => {
  const AH2 = (window.AH2 = window.AH2 || {});
  const previousMount = AH2.mount;
  AH2.mount = function (host) {
    const result = previousMount ? previousMount.apply(this, arguments) : undefined;
    try { AH2.lighten(host); } catch (e) { console.warn('[lighten]', e); }
    return result;
  };
  AH2.lighten = (host) => {
    const all = window.__ahStatic || [], R = host.renderer; if (!R || !R.initTexture) return;
    const used = new Set(), mats = new Set();
    host.scene.traverse((o) => { for (const m of [].concat(o.material || [])) mats.add(m); });
    for (const m of mats) for (const k in m) { const t = m[k]; if (t && t.isTexture) used.add(t); }
    const byCanvas = new Map(), keep = [];
    for (const t of new Set([...all, ...used])) if (t.image instanceof HTMLCanvasElement) (byCanvas.get(t.image) || byCanvas.set(t.image, []).get(t.image)).push(t);
    const known = new Set(all); let freed = 0;
    for (const [c, ts] of byCanvas) {
      if (!ts.every((t) => known.has(t)) || c.width < 2) continue;                                  // something else draws or reads this one
      if (!ts.some((t) => used.has(t) || t.userData.spent)) { keep.push(...ts); continue; }        // not on show yet: try again next time
      for (const t of ts) if (used.has(t)) R.initTexture(t);
      freed += c.width * c.height * 4; c.width = c.height = 1;
    }
    window.__ahStatic = keep; AH2.freed = (AH2.freed || 0) + freed;
  };
})();
