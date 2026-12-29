"use strict";
/* Binam Data interaction layer (mouse, keyboard, menus). Loaded last. Owns: multi-select, marquee, move/resize with guides, context menus,
   visual header icons, focus mode, spotlight, clipboard, page-tab menu/reorder, column resize, legend hover/click, Ctrl-click data points.
   Styles injected here are only for the classes this file creates (ix-*). */
(() => {
  if (window.IX) return;
  const IX = (window.IX = {});
  S.multi = new Set(); IX.clip = null; IX.mod = false;
  const css = document.createElement("style");
  css.textContent = `
.ix-menu{position:fixed;z-index:9999;min-width:200px;background:var(--panel);border:1px solid var(--line2,#c8c6c4);box-shadow:0 4px 14px rgba(0,0,0,.25);padding:4px 0;font-size:12px}
.ix-menu button{display:flex;width:100%;justify-content:space-between;gap:24px;border:0;background:none;padding:6px 14px;text-align:left;cursor:pointer;font:inherit}
.ix-menu button:hover:not([disabled]){background:light-dark(#f3f2f1,var(--hover))}.ix-menu button[disabled]{color:light-dark(#a19f9d,var(--muted));cursor:default}.ix-menu hr{border:0;border-top:1px solid #e1dfdd;margin:4px 0}.ix-menu kbd{color:#8a8886;font:inherit}
.visual .rh{position:absolute;width:8px;height:8px;background:var(--panel);border:1px solid var(--ink,#252423);z-index:6;display:none;box-sizing:border-box}
.visual.sel .rh,.visual.msel .rh{display:block}.visual.locked .rh{display:none!important}.visual .grip{display:none}
.rh[data-h=n]{top:-4px;left:calc(50% - 4px);cursor:ns-resize}.rh[data-h=s]{bottom:-4px;left:calc(50% - 4px);cursor:ns-resize}.rh[data-h=e]{right:-4px;top:calc(50% - 4px);cursor:ew-resize}.rh[data-h=w]{left:-4px;top:calc(50% - 4px);cursor:ew-resize}
.rh[data-h=ne]{top:-4px;right:-4px;cursor:nesw-resize}.rh[data-h=nw]{top:-4px;left:-4px;cursor:nwse-resize}.rh[data-h=se]{bottom:-4px;right:-4px;cursor:nwse-resize}.rh[data-h=sw]{bottom:-4px;left:-4px;cursor:nesw-resize}
.visual{overflow:visible!important}.visual.msel{border-color:var(--ink,#252423)!important;box-shadow:0 0 0 1px var(--ink,#252423)!important}
.vicons{position:absolute;top:2px;right:4px;display:none;gap:2px;z-index:5;background:rgba(255,255,255,.92);border:1px solid var(--line,#e1dfdd);padding:1px 2px}
.visual:is(.sel,:hover,:focus-visible,:has(.vicons :focus-visible)) .vicons{display:flex}.vicons button{border:0;background:none;cursor:pointer;font-size:12px;padding:0 3px;line-height:16px}.vicons button:hover{background:#edebe9}
.ix-guide{position:absolute;background:#e8590c;z-index:50;pointer-events:none}.ix-marq{position:absolute;border:1px solid #0078d4;background:rgba(0,120,212,.12);z-index:50;pointer-events:none}
.visual.locked :is(.vh,.pbi-title-extras){cursor:default}.ix-focusing .visual:not(.ix-focus){visibility:hidden}.visual.ix-focus{z-index:40}
.ix-spotting .visual:not(.ix-spot){opacity:.25}.ix-back{position:absolute;left:8px;top:8px;z-index:60;border:1px solid var(--line2,#c8c6c4);background:var(--panel);padding:3px 10px;cursor:pointer;font-size:12px}
.ix-rz{position:absolute;top:0;right:0;width:6px;height:100%;cursor:col-resize;z-index:2}
.pg.ix-drag{opacity:.5}.pg.hid{opacity:.55;font-style:italic}.pg-edit{font:inherit;width:90px}
.vlegend .li{cursor:pointer}.vlegend .li.off{opacity:.4}
`;
  document.head.append(css);

  Object.defineProperty(IX, "grid", { get: () => !!S.snap, set: (x) => (S.snap = !!x) });
  const cw = () => PAGE_W / COLS, zf = () => S.zEff || 1;
  const typing = () => /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
  const ids = () => (S.multi.size > 1 ? [...S.multi] : S.sel ? [S.sel] : []);
  const vis = () => ids().map(visual).filter(Boolean);
  const elOf = (id) => document.querySelector(`#canvas .visual[data-id="${id}"]`);
  const save = (re = true) => { saveReport(); if (re) renderCanvas(); };
  const clone = (x) => JSON.parse(JSON.stringify(x, REPORT_REPLACER)); // como al guardar: el orden elegido (_o) viaja como `sort`

  /* ---------- selection ---------- */
  const withGroup = (set) => { for (const id of [...set]) { const g = visual(id)?.gid; if (g) page().visuals.forEach((u) => u.gid === g && set.add(u.id)); } return set; };
  function paint() {
    document.querySelectorAll("#canvas .visual").forEach((e) => { e.classList.toggle("msel", S.multi.size > 1 && S.multi.has(e.dataset.id)); e.classList.toggle("sel", S.sel === e.dataset.id || (S.multi.size > 1 && S.multi.has(e.dataset.id))); });
  }
  IX.select = (list, primary) => { S.multi = withGroup(new Set(list)); S.sel = primary ?? [...S.multi][0] ?? null; paint(); renderViz(); if (window.M5) M5.pane?.(); };
  IX.toggle = (id) => { const s = new Set(S.multi.size ? S.multi : S.sel ? [S.sel] : []); s.has(id) ? s.delete(id) : s.add(id); IX.select([...s], s.has(id) ? id : [...s][0]); };

  /* ---------- canvas post-processing ---------- */
  const rc0 = window.renderCanvas;
  window.renderCanvas = function () {
    for (const id of [...S.multi]) if (!visual(id)) S.multi.delete(id);
    rc0.apply(this, arguments);
    document.querySelectorAll("#canvas .visual").forEach((el) => {
      const v = visual(el.dataset.id); if (!v) return;
      el.classList.toggle("locked", !!v.locked);
      el.append(...["n", "s", "e", "w", "ne", "nw", "se", "sw"].map((d) => h("i", { class: "rh", "data-h": d })));
      const ib = [h("button", { "data-i": "focus", "data-tip": "Modo de enfoque", "aria-label": tr("Modo de enfoque") }, "⤢"), h("button", { "data-i": "more", "data-tip": "Más opciones", "aria-label": tr("Más opciones") }, "…")], vt = el.querySelector(".vtools");
      if (vt) { vt.classList.add("vicons"); vt.prepend(...ib); } else el.append(h("div", { class: "vicons" }, ...ib)); // share the drill bar when the visual has one
      if (S.multi.size > 1 && S.multi.has(v.id)) el.classList.add("msel", "sel");
      if (IX.focusId === v.id) enterFocusStyle(el, v);
    });
    $("#canvas").classList.toggle("ix-focusing", !!IX.focusId);
    $("#canvas").classList.toggle("ix-spotting", !!IX.spot);
    document.querySelectorAll("#canvas .visual").forEach((el) => el.classList.toggle("ix-spot", IX.spot === el.dataset.id));
    decorateTables();
  };

  /* ---------- guides ---------- */
  const clearGuides = () => document.querySelectorAll(".ix-guide").forEach((g) => g.remove());
  function guides(box, skip) {
    clearGuides();
    const c = $("#canvas"), W = cw(), xs = [], ys = [];
    for (const u of page().visuals) if (!skip.has(u.id) && !u.hidden) { xs.push(u.x, u.x + u.w, u.x + u.w / 2); ys.push(u.y, u.y + u.h, u.y + u.h / 2); }
    const bx = [box.x, box.x + box.w, box.x + box.w / 2], by = [box.y, box.y + box.h, box.y + box.h / 2];
    const H = parseFloat(c.style.height) || 720;
    new Set(bx.filter((x) => xs.includes(x))).forEach((x) => c.append(h("div", { class: "ix-guide", style: `left:${x * W}px;top:0;width:1px;height:${H}px` })));
    new Set(by.filter((y) => ys.includes(y))).forEach((y) => c.append(h("div", { class: "ix-guide", style: `top:${y * ROW_H}px;left:0;height:1px;width:${PAGE_W}px` })));
  }
  const bbox = (vs) => { const x = Math.min(...vs.map((v) => v.x)), y = Math.min(...vs.map((v) => v.y)); return { x, y, w: Math.max(...vs.map((v) => v.x + v.w)) - x, h: Math.max(...vs.map((v) => v.y + v.h)) - y }; };
  const placeAll = (vs) => vs.forEach((v) => { const e = elOf(v.id); if (e) place(e, v, cw()); });

  function edgeSnap(B, dx, dy, skip) { // snap the moving box edges to other visuals' edges within 4px
    const W = cw(), xs = [], ys = [];
    for (const u of page().visuals) if (!skip.has(u.id) && !u.hidden) { xs.push(u.x, u.x + u.w, u.x + u.w / 2); ys.push(u.y, u.y + u.h, u.y + u.h / 2); }
    const best = (edges, cand, unit) => { let b = null; for (const e of edges) for (const c of cand) { const d = c - e; if (Math.abs(d) * unit <= 4 && (b === null || Math.abs(d) < Math.abs(b))) b = d; } return b; };
    const bx = best([B.x + dx, B.x + dx + B.w, B.x + dx + B.w / 2], xs, W), by = best([B.y + dy, B.y + dy + B.h, B.y + dy + B.h / 2], ys, ROW_H);
    return [dx + (bx ?? 0), dy + (by ?? 0)];
  }
  function startDrag(e, mode, dir) {
    const vs = mode === "move" ? vis().filter((v) => !v.locked) : [visual(e.target.closest(".visual").dataset.id)];
    if (!vs.length || vs[0].locked) return;
    TIP.hide();
    const o = vs.map((v) => [v, v.x, v.y, v.w, v.h]), sx = e.clientX, sy = e.clientY, z = zf(), W = cw(), skip = new Set(vs.map((v) => v.id)), B = bbox(vs);
    const lockedRatio = mode === "resize" && aspectLocked(vs[0]) && B.w > 0 && B.h > 0;
    let moved = false;
    const mv = (m) => {
      const q = (px, u) => (IX.grid ? Math.round(px / u) : Math.round(px) / u); // free = whole pixels, grid = whole cells
      let dx = q((m.clientX - sx) / z, W), dy = q((m.clientY - sy) / z, ROW_H);
      if (mode === "move" && !IX.grid && !m.altKey) [dx, dy] = edgeSnap(B, dx, dy, skip);
      if (!moved && (Math.abs(m.clientX - sx) > 3 || Math.abs(m.clientY - sy) > 3)) moved = true;
      if (mode === "move") {
        const ddx = Math.min(Math.max(-B.x, dx), COLS - B.x - B.w), ddy = Math.max(-B.y, dy);
        const g = (n) => (IX.grid ? Math.round(n) : n); o.forEach(([v, x, y]) => { v.x = g(x + ddx); v.y = g(y + ddy); });
        guides({ x: B.x + ddx, y: B.y + ddy, w: B.w, h: B.h }, skip);
      } else if (lockedRatio) {
        const [v, x, y, w, hh] = o[0];
        const west = dir.includes("w"), east = dir.includes("e"), north = dir.includes("n"), south = dir.includes("s");
        const dw = west ? -dx : east ? dx : 0, dh = north ? -dy : south ? dy : 0;
        // The dragged axis with the larger relative change drives the resize. Snap that axis only.
        const change = Math.abs(dw / w) >= Math.abs(dh / hh) ? dw / w : dh / hh;
        const maxWidth = west ? x + w : COLS - x;
        const maxHeight = north ? y + hh : Infinity;
        const min = Math.min(1, Math.max(2 / w, 2 / hh));
        const scale = Math.min(Math.max(1 + change, min), Math.max(1, Math.min(maxWidth / w, maxHeight / hh)));
        const nw = w * scale, nh = hh * scale;
        Object.assign(v, { x: west ? x + w - nw : x, y: north ? y + hh - nh : y, w: nw, h: nh });
        guides(v, skip);
      } else {
        const [v, x, y, w, hh] = o[0]; let nx = x, ny = y, nw = w, nh = hh;
        if (dir.includes("e")) nw = Math.min(Math.max(2, w + dx), COLS - x);
        if (dir.includes("w")) { const d = Math.min(Math.max(-x, dx), w - 2); nx = x + d; nw = w - d; }
        if (dir.includes("s")) nh = Math.max(2, hh + dy);
        if (dir.includes("n")) { const d = Math.min(Math.max(-y, dy), hh - 2); ny = y + d; nh = hh - d; }
        const g = (n) => (IX.grid ? Math.round(n) : n); Object.assign(v, { x: g(nx), y: g(ny), w: g(nw), h: g(nh) });
        guides(v, skip);
      }
      placeAll(vs);
    };
    const up = () => { removeEventListener("mousemove", mv); removeEventListener("mouseup", up); clearGuides(); if (moved) save(); };
    addEventListener("mousemove", mv); addEventListener("mouseup", up);
  }

  function startMarquee(e) {
    const c = $("#canvas"), r = c.getBoundingClientRect(), z = zf(), sx = (e.clientX - r.left) / z, sy = (e.clientY - r.top) / z, W = cw(), add = e.ctrlKey || e.shiftKey, base = new Set(add ? S.multi : []);
    const box = h("div", { class: "ix-marq" }); c.append(box); let moved = false, hit = [];
    const mv = (m) => {
      const x = (m.clientX - r.left) / z, y = (m.clientY - r.top) / z;
      if (Math.abs(x - sx) + Math.abs(y - sy) > 4) moved = true;
      const L = Math.min(x, sx), T = Math.min(y, sy), R = Math.max(x, sx), B = Math.max(y, sy);
      Object.assign(box.style, { left: L + "px", top: T + "px", width: R - L + "px", height: B - T + "px" });
      hit = page().visuals.filter((v) => !v.hidden && v.x * W < R && (v.x + v.w) * W > L && v.y * ROW_H < B && (v.y + v.h) * ROW_H > T).map((v) => v.id);
      document.querySelectorAll("#canvas .visual").forEach((el) => el.classList.toggle("msel", hit.includes(el.dataset.id) || base.has(el.dataset.id)));
    };
    const up = () => {
      removeEventListener("mousemove", mv); removeEventListener("mouseup", up); box.remove();
      if (moved) IX.select([...base, ...hit]);
      else if (!add) {
        const hadCross = !!S.cross;
        S.cross = null;
        IX.select([]);
        if (hadCross) renderCanvas();
      }
    };
    addEventListener("mousemove", mv); addEventListener("mouseup", up);
  }

  const canvasWrap = () => $("#canvaswrap");
  canvasWrap().addEventListener("mousedown", (e) => {
    if (e.button !== 0) return;
    const rh = e.target.closest(".rh"), vh = e.target.closest(".vh,.pbi-title-extras"), ve = e.target.closest(".visual");
    if (rh) { e.preventDefault(); e.stopPropagation(); const id = ve.dataset.id; if (S.sel !== id || S.multi.size > 1) IX.select([id], id); startDrag(e, "resize", rh.dataset.h); return; }
    if (ve && (e.ctrlKey || e.metaKey || e.shiftKey) && (vh || e.target === ve || e.shiftKey && !e.target.closest(".mk"))) { e.preventDefault(); e.stopPropagation(); IX.toggle(ve.dataset.id); return; }
    if (vh) {
      e.preventDefault(); e.stopImmediatePropagation();
      const id = ve.dataset.id;
      if (!S.multi.has(id) || S.multi.size < 2) IX.select([id], id);
      startDrag(e, "move"); return;
    }
    if (ve) { if (S.multi.size > 1 && !S.multi.has(ve.dataset.id)) { S.multi = new Set(); paint(); } return; }
    if (e.target.closest("#canvas, #pagebox, #canvaswrap") && !e.target.closest(".ix-back")) startMarquee(e);
  }, true);

  /* clicking blank space inside a visual clears its data selection */
  document.addEventListener("click", (e) => { IX.mod = e.ctrlKey || e.metaKey || e.shiftKey; }, true);
  $("#canvas").addEventListener("click", (e) => {
    const ve = e.target.closest(".visual"); if (!ve || e.target.closest(".mk,.band,.li,tr,.mrc-card,button,input,label,select,.slicer,a,.vicons,.vtools")) return;
    if (S.cross && S.cross.vid === ve.dataset.id) { S.cross = null; renderCanvas(); }
  });

  /* ---------- cross-filter: Ctrl/Shift+click adds data points ---------- */
  const tc0 = window.toggleCross;
  window.toggleCross = function (v, val) {
    if (IX.mod && S.cross && S.cross.vid === v.id && S.cross.page === S.page) {
      const vals = S.cross.values, i = vals.indexOf(val); i >= 0 ? vals.splice(i, 1) : vals.push(val);
      if (!vals.length) S.cross = null; renderCanvas(); return;
    }
    return tc0.apply(this, arguments);
  };
  /* sort persists across redraws (table header click, chart axis sort) */
  const qf0 = window.queryFor;
  window.queryFor = (v, order, noCross) => {
    const q = qf0(v, order || v._o || v.sort, noCross);
    /* «Mostrar valor como» is computed by the engine: each value field's `show` rides on its measure spec */
    if (v.type !== "scatter") (v.fields.values || []).forEach((f, i) => { if (f.show && q.measures[i]) q.measures[i].show = f.show; });
    if (q.measures.some((m) => m.show)) q.nrow = q.groups.length - ((v.fields.series || []).length && v.type !== "table" ? 1 : 0);
    return q;
  };
  /* tag marks with their category so menus can find the data point */
  const mk0 = window.mk;
  window.mk = function (v, g, tag, attrs, cat) { const e = mk0.apply(this, arguments); if (cat != null) { e.dataset.cat = cat; e.dataset.vid = v.id; } return e; };

  /* ---------- menu ---------- */
  IX.closeMenu = () => document.querySelectorAll(".ix-menu").forEach((m) => m.remove());
  IX.menu = (x, y, items, parent) => {
    if (!parent) IX.closeMenu();
    let sub, active;
    const openSubmenu = (ev, items) => {
      const button = ev.currentTarget;
      if (button === active && sub?.isConnected) return;
      document.querySelectorAll(".ix-menu").forEach((menu) => {
        if (menu !== m && !m.ancestors.includes(menu)) menu.remove();
      });
      active = button;
      if (items) {
        const r = button.getBoundingClientRect();
        sub = IX.menu(r.right, r.top, items, m);
        if (r.right + sub.offsetWidth > innerWidth - 4) sub.style.left = Math.max(2, r.left - sub.offsetWidth) + "px"; // sin sitio a la derecha: no tapar al botón padre
      }
    };
    const m = h("div", { class: "ix-menu", role: "menu" }, items.filter(Boolean).map((it) => it === "-" ? h("hr") :
      h("button", {
        role: "menuitem", disabled: !!it.dis && !it.sub, title: it.tip || "",
        onpointerenter: (ev) => { if (ev.pointerType !== "touch") openSubmenu(ev, it.sub); },
        onclick: (ev) => {
          if (it.sub) openSubmenu(ev, it.sub);
          else { IX.closeMenu(); it.fn(); }
        },
      }, it.i ? h("span", { class: "ix-ic" }, h("i", {}, ico(it.i, 16)), it.t) : it.t,
      it.sub ? h("kbd", {}, "▸") : it.k ? h("kbd", {}, it.k) : null)));
    m.ancestors = parent ? [...parent.ancestors, parent] : [];
    document.body.append(m);
    m.style.left = Math.max(2, Math.min(x, innerWidth - m.offsetWidth - 4)) + "px"; m.style.top = Math.max(2, Math.min(y, innerHeight - m.offsetHeight - 4)) + "px";
    setTimeout(() => document.addEventListener("mousedown", function off(e) { if (!e.target.closest(".ix-menu")) { IX.closeMenu(); document.removeEventListener("mousedown", off, true); } }, true));
    return m;
  };

  /* ---------- actions ---------- */
  const A = (IX.act = {}), PASTE_OFFSET_PX = 8;
  A.copy = () => { const vs = vis(); if (vs.length) { IX.clip = vs.map(clone); toast(vs.length + " visual(es) copiado(s)"); } };
  A.paste = () => {
    if (!IX.clip) return; const n = [], gmap = {};
    /* Desktop pega la copia desplazada ~(+8,+8) px fisicos; el lienzo de Desktop se veia a ~1,03x (pagina 1280 -> ~1325 px fisicos), asi que ~8 px del lienzo.
       En celdas de Binam Data (columna 64 px, fila 32 px): dx = 8/64 = 0,125 columnas, dy = 8/32 = 0,25 filas. */
    const DX = PASTE_OFFSET_PX / (PAGE_W / COLS), DY = PASTE_OFFSET_PX / ROW_H;
    for (const c of IX.clip) { const v = { ...clone(c), id: uid(), x: Math.min(COLS - c.w, c.x + DX), y: c.y + DY }; if (c.gid) v.gid = gmap[c.gid] = gmap[c.gid] || uid(); delete v.locked; page().visuals.push(v); n.push(v.id); }
    IX.clip = IX.clip.map((c) => ({ ...c, x: Math.min(COLS - c.w, c.x + DX), y: c.y + DY }));
    saveReport(); renderCanvas(); IX.select(n);
  };
  /* ---- Copiar formato (un solo uso): copia el formato del visual seleccionado y lo aplica al siguiente visual en el que se haga clic ---- */
  IX.brush = null; // { src: id }
  const brushLeave = () => { IX.brush = null; document.body.classList.remove("ix-brush"); IX.syncClip(); };
  IX.brushToggle = () => {
    if (IX.brush) return brushLeave();
    const v = S.multi.size > 1 ? null : S.sel && visual(S.sel); if (!v) return;
    IX.brush = { src: v.id }; document.body.classList.add("ix-brush"); IX.syncClip(); toast(tr("Copiar formato: haz clic en otro objeto visual (Esc cancela)"));
  };
  // Propiedades aplicables: mismo tipo = todo el formato; tipos distintos = solo las secciones/propiedades que el esquema del destino también tiene. Nunca el texto del título (contenido), campos, datos, posición ni tamaño.
  IX.applyFormat = (src, dst) => {
    const keep = dst.format && dst.format.title && dst.format.title.text;
    const sf = clone(src.format || {}), out = {};
    if (src.type === dst.type) Object.assign(out, sf);
    else { const dd = defaultsOf(dst.type); for (const [sid, o] of Object.entries(sf)) if (dd[sid] && o && typeof o === "object") { const k = Object.keys(o).filter((p) => p in dd[sid]); if (k.length) out[sid] = Object.fromEntries(k.map((p) => [p, o[p]])); } }
    if (out.title && "text" in out.title) delete out.title.text;
    if (src.type === dst.type) for (const s of Object.keys(out)) { const o = out[s]; if (o && typeof o === "object" && !Array.isArray(o)) for (const a of ["titleText"]) delete o[a]; }
    dst.format = out; if (keep != null) dst.format.title = { ...dst.format.title, text: keep };
    norm(dst);
  };
  document.addEventListener("mousedown", (e) => {
    if (!IX.brush) return; const el = e.target.closest && e.target.closest("#canvas .visual");
    if (!el || e.target.closest(".ix-menu")) return;
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    const dst = visual(el.dataset.id), src = visual(IX.brush.src); brushLeave();
    if (dst && src && dst.id !== src.id) { IX.applyFormat(src, dst); saveReport(); renderCanvas(); IX.select([dst.id]); toast(tr("Formato aplicado")); } else if (dst) IX.select([dst.id]);
    const eat = (c) => { c.stopPropagation(); c.preventDefault(); }; document.addEventListener("click", eat, true); setTimeout(() => document.removeEventListener("click", eat, true), 300);
  }, true);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && IX.brush) { e.stopPropagation(); brushLeave(); } }, true);
  A.dup = () => { const c = IX.clip; A.copy(); A.paste(); IX.clip = c || IX.clip; };
  A.del = () => { const s = new Set(ids()); if (!s.size) return; const p = page(); p.visuals = p.visuals.filter((v) => !s.has(v.id)); if (S.cross && s.has(S.cross.vid)) S.cross = null; S.multi = new Set(); S.sel = null; IX.focusId = null; save(); renderViz(); };
  A.all = () => IX.select(page().visuals.filter((v) => !v.hidden).map((v) => v.id));
  A.nudge = (dx, dy) => { const vs = vis().filter((v) => !v.locked); if (!vs.length) return; const B = bbox(vs); dx = Math.min(Math.max(-B.x, dx), COLS - B.x - B.w); dy = Math.max(-B.y, dy); vs.forEach((v) => { v.x += dx; v.y += dy; }); save(); };
  A.front = () => { const s = new Set(ids()), p = page(); p.visuals = [...p.visuals.filter((v) => !s.has(v.id)), ...p.visuals.filter((v) => s.has(v.id))]; save(); };
  A.back = () => { const s = new Set(ids()), p = page(); p.visuals = [...p.visuals.filter((v) => s.has(v.id)), ...p.visuals.filter((v) => !s.has(v.id))]; save(); };
  A.lock = () => { const vs = vis(), on = !vs.every((v) => v.locked); vs.forEach((v) => (v.locked = on)); save(); };
  A.group = () => { const g = uid(), vs = vis(); if (vs.length > 1) { vs.forEach((v) => (v.gid = g)); save(); } };
  A.ungroup = () => { vis().forEach((v) => delete v.gid); save(); };
  A.align = (k) => {
    const vs = vis(), B = bbox(vs); if (vs.length < 2) return;
    for (const v of vs) {
      if (k === "l") v.x = B.x; else if (k === "r") v.x = B.x + B.w - v.w; else if (k === "c") v.x = Math.round(B.x + (B.w - v.w) / 2);
      else if (k === "t") v.y = B.y; else if (k === "b") v.y = B.y + B.h - v.h; else if (k === "m") v.y = Math.round(B.y + (B.h - v.h) / 2);
    }
    save();
  };
  A.dist = (ax) => {
    const vs = vis(), P = ax === "h" ? "x" : "y", Z = ax === "h" ? "w" : "h"; if (vs.length < 3) return;
    vs.sort((a, b) => a[P] - b[P]); const B = bbox(vs), total = vs.reduce((s, v) => s + v[Z], 0), gap = (B[P === "x" ? "w" : "h"] - total) / (vs.length - 1);
    let pos = B[P]; for (const v of vs) { v[P] = Math.round(pos); pos += v[Z] + gap; }
    save();
  };
  function enterFocusStyle(el, v) { el.classList.add("ix-focus"); Object.assign(el.style, { left: "0px", top: "0px", width: PAGE_W - 6 + "px", height: Math.max(PAGE_MIN_H, pageHeight()) - 6 + "px" }); if (!el.querySelector(".ix-back")) el.append(h("button", { class: "ix-back", onclick: (e) => { e.stopPropagation(); A.unfocus(); } }, tr("← Volver al informe"))); }
  A.focus = (id) => { IX.focusId = id; IX.spot = null; renderCanvas(); };
  A.unfocus = () => { const v = visual(IX.focusId); if (v) delete v._asTable; IX.focusId = null; renderCanvas(); };
  A.spot = (id) => { IX.spot = IX.spot === id ? null : id; renderCanvas(); };
  A.export = async (v) => {
    if (window.OBX) return OBX.exportDialog(v);
    try {
      const r = await api("POST", "/api/query", { ...queryFor(v), limit: 100000 }), esc = (x) => { const s = x == null ? "" : String(x); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
      const csv = "﻿" + [r.columns, ...r.rows].map((row) => row.map(esc).join(",")).join("\r\n");
      if (await saveFile((fo(v, "title", "text") || v.type).replace(/[^\w\- áéíóúñ]/g, "") + ".csv", "text/csv", csv) && !window.__BINAM_NATIVE__) toast(tr("Datos exportados"));
    } catch (e) { toast(e.message, true); }
  };

  /* ---------- «Mostrar punto de datos como tabla» (medido en Desktop 2.160, notes/41 A) ----------
     Vista con los registros del punto: columnas usadas en el visual + columnas de texto de las tablas implicadas,
     filtros del punto aplicados, «Volver al informe» y «Exportar datos» (CSV de esas columnas). */
  IX.ptview = null;
  const ptCols = (v) => { // columnas del punto: usadas en el visual (grupos y valores, en el orden visual) + texto de sus tablas
    const out = [], seen = new Set(), add = (f) => { if (f && f.table && f.column) { const k = f.table + "." + f.column; if (!seen.has(k)) { seen.add(k); out.push({ table: f.table, column: f.column }); } } };
    const gs = v.fields.groups || [], vs = v.fields.values || [];
    for (let i = 0; i < Math.max(gs.length, vs.length); i++) { if (gs[i]) add(gs[i]); if (vs[i]) add(vs[i]); } // medido: categoria, ventas, ciudad, lat
    gs.forEach(add); vs.forEach(add); (v.fields.series || []).forEach(add);
    for (const t of [...new Set(out.map((c) => c.table))]) for (const c of (tableOf(t)?.columns || [])) if (c.type === "text") add({ table: t, column: c.name });
    return out;
  };
  const ptFilterTxt = (pv) => pv.filters.map((f) => (f.values && f.values.length ? `${f.column || f.table + "." + (f.column || "")} es ${f.values.map(String).join(", ")}` : f.column || "")).filter(Boolean).join(" · ") || "—";
  A.ptable = async (v, pt) => {
    const g = window.M5 && M5.curG(v); if (!g) return toast(tr("Este objeto visual no tiene un campo de datos"), true);
    const cols = ptCols(v); if (!cols.length) return toast(tr("Este objeto visual no tiene columnas de tabla"), true);
    const pv = colType(g.table, g.column) === "number" ? +pt : pt;
    const filters = [...filtersFor(v), { table: g.table, column: g.column, values: [pv] }];
    try {
      const r = await api("POST", "/api/query", { groups: cols.map((c) => [c.table, c.column]), measures: [], filters, limit: DESK_LINES0 });
      IX.ptview = { v, cols: r.columns, rows: r.rows, filters };
      renderCanvas(); renderViz();
    } catch (e) { toast(e.message, true); }
  };
  /* «Ver registros» (documentado: elegir un punto de datos y ver las filas de detrás): todas las columnas de la tabla de los valores, con los filtros del punto, de las segmentaciones y de la selección cruzada.
     El motor devuelve filas distintas: dos filas idénticas en todo se ven como una (se avisa en el cuadro). */
  const RECORDS = 1000;
  const factTable = (v) => {
    const f = (v.fields.values || []).concat(v.fields.y2 || [], v.fields.x || [], v.fields.y || []);
    const col = f.find((x) => x.table), mea = f.find((x) => x.type === "measure");
    return col?.table || S.model.measures.find((m) => m.name === mea?.name)?.home || M5.curG(v)?.table;
  };
  A.records = async (v, pt) => {
    const g = M5.curG(v), t = tableOf(factTable(v)); if (!g || !t) return toast(tr("Este objeto visual no tiene un campo de datos"), true);
    const cols = t.columns.map((c) => [t.name, c.name]), pv = colType(g.table, g.column) === "number" ? +pt : pt;
    try {
      const r = await api("POST", "/api/query", { groups: cols, measures: [], filters: [...filtersFor(v), { table: g.table, column: g.column, values: [pv] }], limit: RECORDS });
      const tbl = h("table", { class: "grid rec-t", style: "font-size:12px;border-collapse:collapse" },
        h("thead", {}, h("tr", {}, r.columns.map((x) => h("th", { style: "text-align:left;padding:2px 10px" }, x)))),
        h("tbody", {}, r.rows.map((row) => h("tr", {}, row.map((x) => h("td", { class: typeof x === "number" ? "num" : "", style: "padding:2px 10px" }, x == null ? "" : String(x)))))));
      const m = ACT.dlg(tr("Ver registros"), [h("p", { class: "rec-n" }, `${g.column}: ${pt} · ${t.name} · ` + (r.truncated ? tr("primeras {0} filas", r.rows.length) : tr("{0} filas", r.rows.length))), h("p", { class: "muted" }, tr("Las filas idénticas en todas las columnas se muestran una sola vez.")), h("div", { style: "max-height:50vh;max-width:80vw;overflow:auto" }, tbl)], [], "wide");
      m.querySelector(".md-f").append(h("span", { class: "sp" }), h("button", { class: "primary", onclick: () => m.remove() }, tr("Cerrar")));
    } catch (e) { toast(e.message, true); }
  };
  ACT.seerecords = () => {
    const v = S.sel && visual(S.sel); if (!v) return toast(tr("Selecciona un objeto visual"), true);
    if (S.cross?.vid === v.id) return A.records(v, S.cross.values[0]);
    IX.recordsFor = v.id; toast(tr("Haz clic en un punto de datos para ver sus registros"));
  };
  const tc = window.toggleCross;
  window.toggleCross = function (v, val) {
    if (IX.recordsFor === v.id) { IX.recordsFor = null; return A.records(v, val); }
    return tc.apply(this, arguments);
  };
  A.ptExport = async () => {
    const pv = IX.ptview; if (!pv) return;
    try {
      const base = ((window.fo && fo(pv.v, "title", "text")) || "data").replace(/[^\w\- áéíóúñÁÉÍÓÚÑ]/g, "").trim() || "data"; // nombre con título: no medido
      const csv = window.OBX ? OBX.csvText(pv.cols, pv.rows) : "﻿" + [pv.cols, ...pv.rows].map((r) => r.map((x) => { const s = x == null ? "" : String(x); return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(",") + "\r\n").join("");
      if (await saveFile(base + ".csv", "text/csv", csv) && !window.__BINAM_NATIVE__) toast(tr("Datos exportados"));
    } catch (e) { toast(e.message, true); }
  };
  const DESK_LINES0 = 30000; // mismo tope que la exportación de Desktop (notes/41 A)
  function ptRender() {
    const c = $("#canvas"), pv = IX.ptview, v = pv.v;
    c.replaceChildren();
    const back = h("button", { class: "primary", onclick: () => { IX.ptview = null; renderCanvas(); renderViz(); } }, tr("← Volver al informe"));
    const more = h("button", { "data-i": "more", "data-tip": "Más opciones", "aria-label": tr("Más opciones"), onclick: (e) => { const r = e.currentTarget.getBoundingClientRect(); IX.menu(r.left, r.bottom + 2, [{ t: tr("Exportar datos"), fn: () => A.ptExport() }]); } }, "…");
    const tbl = h("table", { class: "grid", style: "font-size:12px;border-collapse:collapse" },
      h("thead", {}, h("tr", {}, pv.cols.map((x) => h("th", { style: "text-align:left;padding:2px 10px;border-bottom:1px solid #bbb" }, x)))),
      h("tbody", {}, pv.rows.map((row) => h("tr", {}, row.map((x) => h("td", { class: typeof x === "number" ? "num" : "", style: "padding:2px 10px" }, x == null ? "" : String(x)))))));
    c.append(h("div", { class: "ptview", style: "position:absolute;left:0;top:0;width:" + PAGE_W + "px;height:100%;background:var(--panel);display:flex;flex-direction:column" },
      h("div", { style: "display:flex;align-items:center;gap:10px;padding:8px 14px;border-bottom:1px solid #ddd" }, back, h("b", {}, (window.fo && fo(v, "title", "text")) || v.type), h("span", { class: "muted" }, pv.rows.length + " filas"), h("span", { style: "flex:1" }), more),
      h("div", { class: "muted", style: "padding:4px 14px;font-size:12px" }, "Filtros: " + ptFilterTxt(pv)),
      h("div", { style: "flex:1;overflow:auto;padding:4px 14px" }, tbl)));
  }
  const rcPtv = window.renderCanvas;
  window.renderCanvas = function () {
    if (IX.ptview && (!S.report || S.view !== "report" || !page().visuals.includes(IX.ptview.v))) IX.ptview = null;
    if (IX.ptview) return ptRender();
    return rcPtv.apply(this, arguments);
  };
  A.filter = (v, g, cat, exclude) => {
    v.filters = v.filters || []; let f = v.filters.find((x) => x.table === g.table && x.column === g.column);
    if (!exclude) { v.filters = v.filters.filter((x) => x !== f); v.filters.push({ table: g.table, column: g.column, kind: "basic", values: [cat] }); }
    else { if (!f || f.kind !== "adv") { v.filters = v.filters.filter((x) => x !== f); f = { table: g.table, column: g.column, kind: "adv", logic: "and", conds: [] }; v.filters.push(f); } f.conds.push({ op: "ne", value: cat }); }
    S.cross = null; save(); M5?.pane?.();
  };

  /* ---------- context menus ---------- */
  /* «Ordenar por» como Desktop: la categoría, cada valor y el sentido, con marca en lo elegido (notes/68 R101) */
  const sortSub = (v) => {
    const g = v.fields.groups || [], names = [g[0]?.column || "Categoría", ...(v.fields.values || []).map((f) => (f.type === "measure" ? f.name : `${aggLabel(f.agg)} de ${f.column}`))];
    const o = v._o || v.sort, set = (x) => () => { v._o = { col: 1, desc: true, ...o, ...x }; saveReport(); redrawVisual(v); }, col = (i) => (i ? g.length + i - 1 : 0);
    return [...names.map((t, i) => ({ t, k: o?.col === col(i) ? "✓" : "", fn: set({ col: col(i) }) })), "-",
      { t: tr("Orden descendente"), k: o?.desc === true ? "✓" : "", fn: set({ desc: true }) }, { t: tr("Orden ascendente"), k: o?.desc === false ? "✓" : "", fn: set({ desc: false }) }];
  };
  function visualItems(v, pt) {
    const multi = S.multi.size > 1, hier = window.M5 && typeof M5.drill === "function", chart = CHART_TYPES.has(v.type) && !["card", "gauge", "kpi"].includes(v.type);
    const out = [];
    if (pt) { // medido en Desktop 2.158/2.159 (ctx_bar.png, ctx_line_pt.png): lista y orden exactos del menú de un punto de datos
      const g = M5.curG(v), dt = IX.dtOk(g), line = /line|area/.test(v.type), hh = M5.hasHier(v), calc = IX.calcSub();
      const drillIn = () => { const d = v.drill || (v.drill = { level: 0, path: [], mode: false, exp: false }); d.mode = true; M5.click(v, pt); };
      return [{ t: tr("Copia"), sub: line ? [{ t: tr("Copiar objeto visual"), fn: A.copy }] : [{ t: tr("Copiar valor"), fn: () => copyText(pt) }, { t: tr("Copiar selección"), fn: () => copyText(pt) }, { t: tr("Copiar objeto visual"), fn: A.copy }] },
        ...(line ? [] : [{ t: tr("Explorar en profundidad"), dis: !hh, fn: drillIn }]), { t: tr("Mostrar como tabla"), fn: () => M5.drill(v, "table") },
        ...(chart && !line ? [{ t: tr("Mostrar punto de datos como tabla"), fn: () => A.ptable(v, pt) }] : []), // medido en barras (notes/41 A); en líneas no consta
        ...(line ? [] : [{ t: tr("Mostrar el siguiente nivel"), dis: !hh, fn: () => M5.drill(v, "next") }, { t: tr("Expandir al siguiente nivel"), dis: !hh, fn: () => M5.drill(v, "expand") }]),
        { t: tr("Incluir"), fn: () => A.filter(v, g, pt) }, { t: tr("Excluir"), fn: () => A.filter(v, g, pt, true) },
        ...(line ? [{ t: tr("Analizar"), dis: true, sub: [{ t: tr("Explicación del aumento"), dis: true }] }] : []),
        { t: tr("Agrupar"), dis: true }, { t: tr("Resumir"), dis: true },
        { t: tr("Nuevo cálculo visual"), sub: calc }, { t: tr("Configurar una respuesta comprobada (versión preliminar)"), dis: true },
        "-", { t: tr("Obtener detalles"), dis: !dt.length, tip: tr("No hay páginas de obtención de detalles para este campo"), fn: () => A.drill(dt[0][1], g, pt) }];
    }
    if (SORTABLE.has(v.type) && !multi && !v.gid) // gráfico: lista y orden de Desktop 2.161 (notes/68 R101); el resto de órdenes siguen en la cinta y el teclado
      return [{ t: tr("Copia"), sub: [{ t: tr("Copiar objeto visual"), k: "Ctrl+C", fn: A.copy }] }, { t: tr("Agrupar"), dis: true }, { t: v._asTable ? tr("Mostrar como gráfico") : tr("Mostrar como tabla"), fn: () => M5.drill(v, "table") },
        { t: tr("Analizar"), dis: true }, { t: tr("Resumir"), dis: true }, { t: tr("Nuevo cálculo visual"), sub: IX.calcSub() }, { t: tr("Configurar una respuesta comprobada (versión preliminar)"), dis: true }];
    out.push({ t: tr("Copiar"), k: "Ctrl+C", fn: A.copy }, { t: tr("Duplicar"), fn: A.dup }, "-");
    if (chart || v._asTable) out.push({ t: v._asTable ? tr("Mostrar como gráfico") : tr("Mostrar como tabla"), fn: () => M5.drill(v, "table") });
    out.push({ t: tr("Modo de enfoque"), dis: multi, fn: () => A.focus(v.id) }, { t: IX.spot === v.id ? tr("Quitar resaltado") : tr("Resaltar (Spotlight)"), dis: multi, fn: () => A.spot(v.id) }); // «Exportar datos» no va en el clic derecho (medido en Desktop 2.160): solo en el menú «…»
    out.push("-", { t: tr("Traer al frente"), fn: A.front }, { t: tr("Enviar al fondo"), fn: A.back }, { t: vis().every((u) => u.locked) ? tr("Desbloquear") : tr("Bloquear"), fn: A.lock });
    if (multi) out.push("-", { t: tr("Agrupar"), k: "Ctrl+G", fn: A.group }, { t: tr("Desagrupar"), fn: A.ungroup }, "-", ...[["l", "Alinear a la izquierda"], ["c", "Alinear al centro"], ["r", "Alinear a la derecha"], ["t", "Alinear arriba"], ["m", "Alinear al medio"], ["b", "Alinear abajo"]].map(([k, t]) => ({ t, fn: () => A.align(k) })), { t: tr("Distribuir horizontalmente"), dis: S.multi.size < 3, fn: () => A.dist("h") }, { t: tr("Distribuir verticalmente"), dis: S.multi.size < 3, fn: () => A.dist("v") });
    else if (v.gid) out.push("-", { t: tr("Desagrupar"), fn: A.ungroup });
    out.push("-", { t: tr("Eliminar"), k: "Supr", fn: A.del });
    return out;
  }
  IX.calcSub = () => ["Personalizado", "Suma en ejecución", "Promedio móvil", "Porcentaje de elementos primarios", "Porcentaje de total general", "Promedio de elementos secundarios", "Frente a la anterior", "Frente a siguiente", "Frente a los primeros", "Frente a los últimos", "Búsqueda de un valor con contexto", "Buscar un valor con totales"].map((t) => ({ t, fn: () => VC.tpl(t) }));
  /* menú «…» de la cabecera (medido en Desktop 2.159, menu_more.png) */
  IX.moreItems = (v) => {
    const chart = SORTABLE.has(v.type);
    return [{ t: tr("Mostrar como tabla"), i: "table", fn: () => M5.drill(v, "table") }, { t: tr("Exportar datos"), i: "export", fn: () => A.export(v) }, { t: tr("Nuevo cálculo visual"), i: "calc", sub: IX.calcSub() }, { t: tr("Destacados"), i: "spot", fn: () => A.spot(v.id) },
      { t: tr("Ordenar por"), i: "sort", dis: !chart, sub: sortSub(v) },
      { t: tr("Configurar una respuesta comprobada (versión preliminar)"), i: "answer", dis: true }, { t: tr("Quitar"), i: "x", fn: A.del }]; // orden de Desktop 2.161 (notes/68 R84)
  };
  /* menú de celda de tabla/matriz: lista y orden medidos en Desktop 2.158 (private/ref/s1/ctx_cell.png) */
  const copyText = (s) => { try { navigator.clipboard?.writeText(String(s)).catch(() => {}); } catch (x) { /* sin portapapeles */ } };
  IX.cellItems = (v, td) => {
    const fila = td.closest("tr"), tb = td.closest("table"), ci = td.cellIndex, gs = v.fields.groups || [], mx = v.type === "matrix";
    const txt = (c) => (c ? c.textContent.replace(/^\s*[+−-]\s*(?=\S)/, "").trim() : "");
    const value = txt(td), rowTxt = [...fila.cells].map(txt).join("\t");
    // fila de grupo (matriz): la más cercana por encima que lleva el botón +/−
    const compact = !!tb.dataset.compact, pmKey = (b) => (compact ? b.closest("tr").dataset.key : b.getAttribute("aria-label").replace(/^\S+\s/, ""));
    let gr = fila; while (gr && !(gr.cells[0] && gr.cells[0].querySelector(".ix-pm"))) gr = gr.previousElementSibling;
    const pm = gr && gr.cells[0].querySelector(".ix-pm"), key = pm ? pmKey(pm) : null, off = !!(key && (compact ? !(v.expanded || []).includes(key) : (v.collapsed || []).includes(key)));
    const setCol = (on) => { const s = new Set((compact ? v.expanded : v.collapsed) || []); on !== compact ? s.add(key) : s.delete(key); v[compact ? "expanded" : "collapsed"] = [...s]; saveReport(); redrawVisual(v); };
    const g = ci < gs.length && value && !td.classList.contains("num") ? gs[ci] : null, cat = g && colType(g.table, g.column) === "number" ? +value : value;
    const g2 = !mx ? g : (ci < gs.length && value ? gs[ci] : null);
    return [
      { t: tr("Copia"), sub: [{ t: tr("Copiar valor"), fn: () => copyText(value) }, { t: tr("Copiar selección"), fn: () => copyText(rowTxt) }, { t: tr("Copiar objeto visual"), fn: A.copy }] },
      ...(!mx ? [] : [{ t: tr("Expandir"), dis: !(key && off), fn: () => setCol(false) },
      { t: tr("Contraer"), dis: !(mx && key && !off), sub: [{ t: tr("Esta fila"), fn: () => setCol(true) }, { t: tr("Todas las filas"), fn: () => { if (compact) v.expanded = []; else v.collapsed = [...tb.querySelectorAll(".ix-pm")].map(pmKey); saveReport(); redrawVisual(v); } }] }]),
      { t: tr("Mostrar como tabla"), fn: () => M5.drill(v, "table") },
      { t: tr("Resumir"), dis: true },
      { t: tr("Incluir"), dis: !g2, fn: () => A.filter(v, g2, g2 && colType(g2.table, g2.column) === "number" ? +value : value) },
      { t: tr("Excluir"), dis: !g2, fn: () => A.filter(v, g2, g2 && colType(g2.table, g2.column) === "number" ? +value : value, true) },
      { t: tr("Agrupar"), dis: true }, { t: tr("Resumir"), dis: true },
      ...(mx ? [{ t: tr("Liberar encabezados de fila"), dis: true }] : []),
      { t: tr("Nuevo cálculo visual"), sub: IX.calcSub() },
      { t: tr("Configurar una respuesta comprobada (versión preliminar)"), dis: true },
      { t: tr("Personalización del cálculo total"), dis: true }];
  };
  function openVisualMenu(e, ve, pt) {
    const id = ve.dataset.id; if (!S.multi.has(id) || S.multi.size < 2) IX.select([id], id);
    const v = visual(id), td = e.target.closest("tbody td");
    if (td && (v.type === "table" || v.type === "matrix") && !v._asTable && S.multi.size < 2) return IX.menu(e.clientX, e.clientY, IX.cellItems(v, td));
    IX.menu(e.clientX, e.clientY, visualItems(v, pt));
  }
  $("#canvas").addEventListener("contextmenu", (e) => {
    const ve = e.target.closest(".visual"); e.preventDefault();
    if (!ve) return;
    let pt = null; const m = e.target.closest(".mk[data-cat],.band[data-cat]");
    if (m) pt = m.dataset.cat; else { const tr = e.target.closest("tbody tr"), v = visual(ve.dataset.id); if (tr && v.fields.groups.length && ve.querySelector("table.grid")) pt = tr.cells[0].textContent; }
    if (pt != null && !visual(ve.dataset.id).fields.groups.length) pt = null;
    if (pt != null) { const v = visual(ve.dataset.id), g = M5.curG(v); if (g && colType(g.table, g.column) === "number") pt = +pt; }
    openVisualMenu(e, ve, pt);
  });
  $("#canvas").addEventListener("click", (e) => {
    const b = e.target.closest(".vicons [data-i]"); if (!b) return; e.stopPropagation();
    const ve = b.closest(".visual"), v = visual(ve.dataset.id), r = b.getBoundingClientRect();
    if (b.dataset.i === "focus") A.focus(v.id); else { if (!S.multi.has(v.id) || S.multi.size < 2) IX.select([v.id], v.id); IX.menu(r.left, r.bottom + 2, IX.moreItems(v)); }
  });

  /* ---------- keyboard ---------- */
  document.addEventListener("keydown", (e) => {
    if (S.view !== "report" || typing() || document.querySelector(".mdl-modal,#palette,dialog[open]")) return;
    const k = e.key, mod = e.ctrlKey || e.metaKey, kl = k.toLowerCase();
    const stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (mod && kl === "s") { stop(); ACT.save(); }
    else if (S.reading) return;
    else if (mod && kl === "a") { stop(); A.all(); }
    else if (mod && kl === "c" && ids().length) { stop(); A.copy(); }
    else if (mod && kl === "x" && ids().length) { stop(); A.copy(); A.del(); }
    else if (mod && kl === "v") { stop(); if (IX.clip) A.paste(); }
    else if (mod && kl === "d") { stop(); } // Desktop 2.159: Ctrl+D no hace nada
    else if (mod && kl === "g" && S.multi.size > 1) { stop(); e.shiftKey ? A.ungroup() : A.group(); }
    else if ((k === "Delete" || k === "Backspace") && ids().length) { stop(); A.del(); }
    else if (k.startsWith("Arrow") && mod) { stop(); } // Ctrl+flecha no hace nada en Desktop
    else if (k.startsWith("Arrow") && ids().length) { stop(); const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k]; const u = IX.grid ? [1, 1] : [(e.shiftKey ? 10 : 1) / cw(), (e.shiftKey ? 10 : 1) / ROW_H]; A.nudge(d[0] * u[0], d[1] * u[1]); }
    else if (k === "Escape") { if (document.querySelector(".ix-menu")) IX.closeMenu(); else if (IX.focusId) A.unfocus(); else if (IX.spot) A.spot(IX.spot); else if (IX.ptview) { IX.ptview = null; renderCanvas(); } else if (S.cross) { S.cross = null; renderCanvas(); } else { S.multi = new Set(); deselect(); paint(); } }
  }, true);

  /* ---------- zoom with Ctrl+wheel ---------- */
  canvasWrap().addEventListener("wheel", (e) => { if (!(e.ctrlKey || e.metaKey)) return; e.preventDefault(); setZoom(Math.round(curZoom() * 100) + (e.deltaY < 0 ? 10 : -10)); }, { passive: false });

  /* ---------- page tabs ---------- */
  IX.renamePage = (i) => {
    const btn = document.querySelectorAll("#pagebar .pg")[i], p = S.report.pages[i]; if (!btn || !p) return;
    const inp = h("input", { class: "pg-edit", value: p.name, "aria-label": tr("Nombre de la página") });
    const done = (ok) => { if (inp._d) return; inp._d = 1; if (ok && inp.value.trim()) { p.name = inp.value.trim(); saveReport(); } renderPages(); };
    inp.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter") done(true); else if (e.key === "Escape") done(false); });
    inp.addEventListener("blur", () => done(true));
    btn.replaceChildren(inp); inp.focus(); inp.select();
  };
  IX.pageMenu = (e, i) => {
    const ps = S.report.pages, p = ps[i];
    const home = S.report.home === p.id || (!S.report.home && i === 0);
    IX.menu(e.clientX, e.clientY, [ // medido en Desktop 2.158 (ctx_tab.png, ctx_tab2.png)
      { t: (home ? "✓ " : "") + tr("Establecer como página de aterrizaje"), fn: () => { S.report.home = p.id; saveReport(); } },
      { t: tr("Duplicar"), fn: () => { const c = clone(p); c.id = uid(); c.name = tr("Duplicado de {0}", p.name); c.visuals.forEach((v) => { v.id = uid(); }); ps.splice(i + 1, 0, c); S.page = i + 1; S.sel = S.cross = null; saveReport(); renderAll(); } },
      { t: tr("Cambiar nombre"), fn: () => { S.page = i; renderAll(); IX.renamePage(i); } },
      ...(home ? [] : [{ t: tr("Eliminar"), dis: ps.length < 2, fn: async () => { if (!await DLG.confirm(tr("¿Eliminar esta página?"), { ok: "Eliminar", danger: true }) || !ps.includes(p)) return; ps.splice(ps.indexOf(p), 1); S.page = Math.min(S.page, ps.length - 1); S.sel = S.cross = null; saveReport(); renderAll(); } },
        { t: (p.hidden ? "✓ " : "") + tr("Ocultar"), dis: !p.hidden && ps.filter((x) => !x.hidden).length < 2, fn: () => { p.hidden = !p.hidden; saveReport(); renderPages(); } },
        { t: tr("Mover a"), dis: ps.length < 2, sub: [{ t: tr("Al principio"), dis: i === 0, fn: () => { ps.unshift(...ps.splice(i, 1)); S.page = 0; saveReport(); renderAll(); } }, { t: tr("Al final"), dis: i === ps.length - 1, fn: () => { ps.push(...ps.splice(i, 1)); S.page = ps.length - 1; saveReport(); renderAll(); } }] }]),
    ]);
  };
  const rp0 = window.renderPages;
  window.renderPages = function () {
    rp0.apply(this, arguments);
    document.querySelectorAll("#pagebar .pg").forEach((b, i) => { if (S.report.pages[i]?.hidden) b.classList.add("hid"); b.dataset.i = i; });
  };
  $("#pagebar").addEventListener("dblclick", (e) => { const b = e.target.closest(".pg"); if (!b) return; e.stopImmediatePropagation(); IX.renamePage(+b.dataset.i); }, true);
  /* re-selecting the current tab must not rebuild the bar: a rebuild between the two clicks of a double click loses the dblclick */
  $("#pagebar").addEventListener("click", (e) => { const b = e.target.closest(".pg"); if (b && b.classList.contains("on") && !e.target.closest(".pg-del,input")) e.stopImmediatePropagation(); }, true);
  $("#pagebar").addEventListener("contextmenu", (e) => { const b = e.target.closest(".pg"); if (!b) return; e.preventDefault(); IX.pageMenu(e, +b.dataset.i); });
  $("#pagebar").addEventListener("mousedown", (e) => {
    const b = e.target.closest(".pg"); if (!b || e.button !== 0 || e.target.closest("input,.pg-del")) return;
    const from = +b.dataset.i, sx = e.clientX; let on = false;
    const mv = (m) => { if (!on && Math.abs(m.clientX - sx) > 6) { on = true; b.classList.add("ix-drag"); } };
    const up = (m) => {
      removeEventListener("mousemove", mv); removeEventListener("mouseup", up); b.classList.remove("ix-drag"); if (!on) return;
      const tabs = [...document.querySelectorAll("#pagebar .pg")]; let to = tabs.findIndex((t) => { const r = t.getBoundingClientRect(); return m.clientX >= r.left && m.clientX <= r.right; });
      if (to < 0) to = m.clientX < tabs[0].getBoundingClientRect().left ? 0 : tabs.length - 1;
      if (to === from) return; b.addEventListener("click", (c) => c.stopImmediatePropagation(), { capture: true, once: true });
      const cur = S.report.pages[S.page], [p] = S.report.pages.splice(from, 1); S.report.pages.splice(to, 0, p); S.page = S.report.pages.indexOf(cur); saveReport(); renderPages();
    };
    addEventListener("mousemove", mv); addEventListener("mouseup", up);
  });

  /* ---------- table: resize columns by dragging the header edge ---------- */
  function decorateTables() {
    document.querySelectorAll("#canvas .visual").forEach((el) => {
      const v = visual(el.dataset.id); if (!v || (v.type !== "table" && v.type !== "matrix")) return;
      const tb = el.querySelector("table.grid"); if (!tb || tb.dataset.ixr) return;
      const row = tb.querySelector("thead tr:last-child"); if (!row) return;
      [...row.children].forEach((th, i) => {
        if (getComputedStyle(th).position === "static") th.style.position = "relative";
        if (v.colw && v.colw[i]) th.style.width = th.style.minWidth = v.colw[i] + "px";
        th.append(h("i", { class: "ix-rz", "data-c": i, onclick: (e) => e.stopPropagation(), onmousedown: (e) => {
          e.preventDefault(); e.stopPropagation(); const sx = e.clientX, w0 = th.offsetWidth, z = zf();
          const mv = (m) => { const w = Math.max(30, Math.round(w0 + (m.clientX - sx) / z)); th.style.width = th.style.minWidth = w + "px"; (v.colw = v.colw || {})[i] = w; };
          const up = () => { removeEventListener("mousemove", mv); removeEventListener("mouseup", up); saveReport(); };
          addEventListener("mousemove", mv); addEventListener("mouseup", up);
        } }));
      });
      tb.dataset.ixr = 1;
    });
  }
  /* tables draw asynchronously: decorate when their DOM appears */
  new MutationObserver(() => { clearTimeout(IX._t); IX._t = setTimeout(() => { decorateTables(); legends(); }, 30); }).observe($("#canvas"), { childList: true, subtree: true });

  /* ---------- legend: hover highlights the series, click isolates it (Ctrl adds) ---------- */
  const cnorm = (c) => { const t = document.createElement("i"); t.style.color = c || ""; document.body.append(t); const r = getComputedStyle(t).color; t.remove(); return r; };
  function paintSeries(vz, v) {
    const on = v._leg && v._leg.size ? v._leg : v._hov ? new Set([v._hov]) : null;
    vz.querySelectorAll(".li").forEach((l) => l.classList.toggle("off", !!on && !on.has(l.firstChild && cnorm(l.firstChild.style.background))));
    vz.querySelectorAll(".mk").forEach((m) => { const c = cnorm(m.getAttribute("fill") || m.getAttribute("stroke")); m.style.opacity = on && !on.has(c) ? ".3" : ""; });
  }
  function legends() {
    document.querySelectorAll("#canvas .visual .vlegend:not([data-ixl])").forEach((lg) => {
      lg.dataset.ixl = 1; const ve = lg.closest(".visual"), v = visual(ve.dataset.id); if (!v) return;
      const colorOf = (li) => cnorm(li.firstChild.style.background);
      lg.addEventListener("mouseover", (e) => { const li = e.target.closest(".li"); if (!li) return; v._hov = colorOf(li); paintSeries(ve, v); });
      lg.addEventListener("mouseleave", () => { v._hov = null; paintSeries(ve, v); });
      lg.addEventListener("click", (e) => { const li = e.target.closest(".li"); if (!li) return; e.stopPropagation(); const c = colorOf(li); v._leg = v._leg || new Set(); if (e.ctrlKey || e.metaKey || e.shiftKey) v._leg.has(c) ? v._leg.delete(c) : v._leg.add(c); else if (v._leg.size === 1 && v._leg.has(c)) v._leg.clear(); else v._leg = new Set([c]); paintSeries(ve, v); });
    });
  }
})();

/* ===== second pass: drill through, matrix +/-, field menus and well drag, slicer search, canvas menu, Power Query and Model view ===== */
(() => {
  const IX = window.IX, A = IX.act, $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const css = document.createElement("style");
  css.textContent = `
.ix-pm{border:1px solid #8a8886;background:var(--panel);width:14px;height:14px;line-height:10px;padding:0;margin-right:4px;cursor:pointer;font-size:11px}
.pg.ix-return{font-weight:600}.ix-ss{width:100%;box-sizing:border-box;margin-bottom:4px;font:inherit;padding:2px 4px}
.chip.ix-drag{opacity:.4}.well.ix-over{outline:2px solid #0078d4}.pq-step.ix-drag,.pq-th.ix-drag{opacity:.5}
.ix-sp{width:5px;flex:none;cursor:col-resize;margin:0 -2px;z-index:3;background:transparent}.ix-sp:hover{background:rgba(0,120,212,.35)}
.pq-th{position:relative}.pq-th .ix-rz{right:0}
.mcard .mc-rz{position:absolute;right:0;bottom:0;width:12px;height:12px;cursor:nwse-resize;background:linear-gradient(135deg,transparent 50%,#8a8886 50%)}
.mcard.ix-ms{box-shadow:0 0 0 2px #0078d4}.ix-mm{position:absolute;right:12px;bottom:12px;width:170px;height:110px;background:light-dark(rgba(255,255,255,.92),var(--panel));border:1px solid light-dark(#c8c6c4,var(--line2));z-index:20;cursor:pointer}
.ix-mm i{position:absolute;background:light-dark(#c8c6c4,var(--press));border:1px solid light-dark(#8a8886,var(--line2));box-sizing:border-box}.ix-mm b{position:absolute;border:2px solid light-dark(#0078d4,var(--accent));box-sizing:border-box;pointer-events:none}
.ix-marq2{position:fixed;border:1px solid #0078d4;background:rgba(0,120,212,.12);z-index:60;pointer-events:none}
`;
  document.head.append(css);

  /* ---------- drill through ---------- */
  /* Obtención de detalles con varios campos (documentado públicamente; no medido en Desktop): page.drillthrough = { table, column, fields?, keepAll? }.
     «table/column» es el primer campo (compatibilidad); «fields» lista todos; la página es destino de un punto si CUALQUIERA de sus campos coincide con el del punto.
     «keepAll» (Mantener todos los filtros, activo por defecto): al navegar se arrastran las segmentaciones de la página de origen y el filtro cruzado previo. */
  IX.dtFields = (p) => {
    const d = p?.drillthrough;
    if (d) {
      const { fields, table, column } = d;
      return (fields?.length ? fields : [{ table, column }]).filter((f) => f?.table && f.column);
    }
    const binding = p?.pbi?.extra?.pageBinding;
    if (binding?.type !== "Drillthrough" || !Array.isArray(binding.parameters)) return [];
    return binding.parameters.flatMap(({ fieldExpr }) => {
      const col = fieldExpr?.Column;
      const table = col?.Expression?.SourceRef?.Entity;
      return table && col.Property ? [{ table, column: col.Property }] : [];
    });
  };
  IX.dtMatch = (p, g) => (g ? IX.dtFields(p).find((f) => f.table === g.table && f.column === g.column) : undefined);
  IX.dtOk = (g) => S.report.pages.map((p, i) => [p, i]).filter(([p, i]) => i !== S.page && IX.dtMatch(p, g));
  IX.dtCarry = (g) => {
    const out = [], seen = new Set([g.table + "" + g.column]);
    const add = (f) => { const k = f.table + "" + f.column; if (seen.has(k) || !f.values || !f.values.length) return; seen.add(k); out.push({ table: f.table, column: f.column, values: [...f.values] }); };
    for (const u of page().visuals) if (u.type === "slicer") slicerFilters(u).forEach(add);
    if (S.cross) { if (S.cross.vid !== "_dt") add(S.cross); (S.cross.more || []).forEach(add); }
    return out;
  };
  A.drill = (pi, g, pt) => {
    const more = (S.report.pages[pi].drillthrough || {}).keepAll === false ? [] : IX.dtCarry(g);
    IX.back = { from: S.page, page: pi }; S.page = pi; S.sel = null; S.multi = new Set();
    S.cross = { vid: "_dt", page: pi, table: g.table, column: g.column, values: [pt], ...(more.length ? { more } : {}) }; renderAll();
  };
  const rp1 = window.renderPages;
  window.renderPages = function () {
    rp1.apply(this, arguments);
    if (IX.back && S.page !== IX.back.page) IX.back = null;
    if (IX.back) $("#pagebar").prepend(h("button", { class: "pg ix-return", title: tr("Volver a la página de origen"), onclick: () => { const f = IX.back.from; IX.back = null; S.page = f; S.cross = null; S.sel = null; renderAll(); } }, tr("← Atrás")));
  };

  /* ---------- matrix: collapse / expand first-level row groups ---------- */
  async function decorateMatrix() {
    for (const el of $$("#canvas .visual")) {
      const v = visual(el.dataset.id), tb = v && v.type === "matrix" && el.querySelector("table.matrix"); if (!tb || tb.dataset.ixm) continue;
      const nr = v.fields.groups.length; if (nr < 2 || tb.dataset.compact) continue;
      const hasS = (v.fields.series || []).length > 0;
      tb.dataset.ixm = 1;
      const rows = [...tb.tBodies[0].rows], starts = [];
      rows.forEach((tr, i) => { const t = tr.cells[0] && tr.cells[0].textContent.trim(); if (t) starts.push([i, t]); });
      const col = new Set(v.collapsed || []);
      let tot = null;
      let fill = null;
      if (col.size && hasS) { try { fill = await IX.matrixSeries(v, tb, rows, starts, nr, col); } catch (e) { /* leave expanded values */ } }
      else if (col.size) { const q = queryFor(v); try { const r = await api("POST", "/api/query", { groups: q.groups.slice(0, 1), measures: q.measures, filters: q.filters, limit: 500 }); tot = { cols: r.columns.slice(1), m: new Map(r.rows.map((x) => [String(x[0]), x.slice(1)])) }; } catch (e) { /* leave expanded values */ } }
      starts.forEach(([i, key], k) => {
        const end = k + 1 < starts.length ? starts[k + 1][0] : rows.length, c0 = rows[i].cells[0], off = col.has(key);
        const b = h("button", { class: "ix-pm", "aria-label": (off ? "Expandir " : "Contraer ") + key, title: off ? "Expandir" : "Contraer", onclick: (e) => { e.stopPropagation(); const s = new Set(v.collapsed || []); s.has(key) ? s.delete(key) : s.add(key); v.collapsed = [...s]; saveReport(); redrawVisual(v); } }, off ? "+" : "−");
        c0.prepend(b);
        if (off) {
          for (let j = i + 1; j < end; j++) rows[j].style.display = "none";
          for (let c = 1; c < nr; c++) rows[i].cells[c].textContent = "";
          if (hasS) { if (fill) fill(key, rows[i]); return; }
          const t = tot && tot.m.get(key);
          if (t) t.forEach((x, m) => { const td = rows[i].cells[nr + m]; if (td) td.textContent = fv(v, x, tot.cols[m]); });
        }
      });
    }
  }

  /* ---------- Data pane: field context menu; wells: chip menu and drag ---------- */
  const fi0 = window.fieldItem;
  const isSens = (f) => MDL.isSens(`${f.table}[${f.column}]`);
  window.fieldItem = function (f) { const e = fi0.apply(this, arguments); e.dataset.f = JSON.stringify(f); if (f.kind === "column" && isSens(f)) e.append(MDL.sensTag()); return e; };
  const hidden = () => (S.report.hiddenFields ||= []);
  const fkey = (f) => (f.kind === "measure" ? "m:" + f.name : f.table + "." + f.column);
  const rf0 = window.renderFields;
  window.renderFields = function () { rf0.apply(this, arguments); if (!IX.showHidden) $$("#fieldtree .field").forEach((e) => { try { if (hidden().includes(fkey(JSON.parse(e.dataset.f)))) e.style.display = "none"; } catch (x) { /* no f */ } }); };
  document.addEventListener("contextmenu", (e) => {
    const fe = e.target.closest("#fieldtree .field"), th = e.target.closest("#fieldtree .thead");
    if (fe) {
      e.preventDefault(); const f = JSON.parse(fe.dataset.f), col = f.kind === "column", k = fkey(f), on = hidden().includes(k);
      const flt = (sc) => () => M5.addFilter(sc, f.table, f.column), hd = () => { const l = hidden(), i = l.indexOf(k); i >= 0 ? l.splice(i, 1) : l.push(k); saveReport(); renderFields(); };
      IX.menu(e.clientX, e.clientY, [{ t: tr("Agregar al cuadro de campo"), fn: () => addField(f) }, { t: tr("Seleccionar"), fn: () => {} }, { t: tr("Crear jerarquía"), dis: !col || !window.HU || HU.isAuto(f.table), fn: () => HU.create(f.table, f.column) }, ...(window.HU ? HU.addMenu(f) : []), "-",
        { t: tr("Nueva medida"), fn: () => ACT.newmeasure() }, { t: tr("Nueva columna"), fn: () => ACT.newcol() }, { t: tr("Nueva medida rápida"), fn: () => QM.open(f.kind === "measure" ? (S.model.measures.find((m) => m.name === f.name) || {}).home : f.table) }, "-",
        { t: tr("Cambiar nombre"), dis: col && colFixed(f.table), fn: () => askRename(f) }, { t: tr("Eliminar del modelo"), dis: col && colFixed(f.table), fn: () => removeFromModel(col ? f.column : f.name, col ? () => deleteColumn(f.table, f.column) : async () => { S.model = await api("DELETE", "/api/measures?name=" + encodeURIComponent(f.name)); renderAll(); }) }, { t: on ? tr("Mostrar") : tr("Ocultar"), fn: hd }, { t: col && isSens(f) ? tr("Quitar marca de sensible") : tr("Marcar como sensible"), dis: !col, fn: () => MDL.setSensitive(`${f.table}[${f.column}]`, !isSens(f)) }, "-",
        { t: (IX.showHidden ? "✓ " : "") + tr("Ver ocultos"), fn: () => { IX.showHidden = !IX.showHidden; renderFields(); } }, { t: tr("Mostrar todos"), dis: !hidden().length, fn: () => { S.report.hiddenFields = []; renderFields(); } }, "-",
        { t: tr("Contraer todo"), fn: () => { open.clear(); renderFields(); } }, { t: tr("Expandir todo"), fn: () => { S.model.tables.forEach((t) => open.add(t.name)); renderFields(); } }, "-",
        { t: tr("Nuevo grupo"), dis: true },
        { t: tr("Agregar a filtros"), dis: !col, sub: [{ t: tr("Añadir a filtros de este visual"), dis: !S.sel, fn: flt("visual") }, { t: tr("Añadir a filtros de la página"), fn: flt("page") }, { t: tr("Añadir a filtros de todas las páginas"), fn: flt("report") }] },
        { t: tr("Agregar para obtener detalles"), dis: !col, fn: () => flt("page")() }]); // medido: ctx_col.png
    } else if (th) {
      e.preventDefault(); IX.menu(e.clientX, e.clientY, [{ t: tr("Seleccionar"), fn: () => {} }, "-", { t: tr("Nueva medida"), fn: () => ACT.newmeasure() }, { t: tr("Nueva columna"), fn: () => ACT.newcol() }, { t: tr("Nueva medida rápida"), fn: () => QM.open(th.textContent.trim()) }, "-", { t: tr("Actualizar"), fn: () => ACT.refresh() }, { t: tr("Administrar relaciones"), fn: () => ACT.relations() }, "-", { t: tr("Cambiar nombre"), dis: !S.model.tables.some((t) => t.name === th.textContent.trim()), fn: () => askRenameTable(th.textContent.trim()) }, { t: tr("Eliminar del modelo"), dis: !S.model.tables.some((t) => t.name === th.textContent.trim()), fn: () => removeFromModel(th.textContent.trim(), () => deleteTable(th.textContent.trim())) }, { t: tr("Ocultar"), dis: true }, "-", { t: (IX.showHidden ? "✓ " : "") + tr("Ver ocultos"), fn: () => { IX.showHidden = !IX.showHidden; renderFields(); } }, { t: tr("Mostrar todos"), dis: !hidden().length, fn: () => { S.report.hiddenFields = []; renderFields(); } }, "-", { t: tr("Contraer todo"), fn: () => { open.clear(); renderFields(); } }, { t: tr("Expandir todo"), fn: () => { S.model.tables.forEach((t) => open.add(t.name)); renderFields(); } }]);
    }
  });
  const AGGS = AGG_WELL;
  const wellMove = (v, from, i, to, at) => {
    const f = v.fields[from][i]; if (!f) return;
    if (from === to) { const l = v.fields[from]; l.splice(i, 1); l.splice(Math.min(at, l.length), 0, f); }
    else if (v.type === "table") return; // un solo pozo: lo que agrupa va siempre antes que lo que se agrega
    else { const w = wellsOf(v.type).find((x) => x[0] === to); if (!w) return toast(tr("Esa área no existe en este visual"), true); if (w[3] === "val" ? !isValField(f) : f.kind === "measure") return toast(tr("Esta área no admite ese campo"), true); v.fields[from].splice(i, 1); place_field(v, to, f, w[2]); }
    saveReport(); redrawVisual(v); renderViz();
  };
  const chipCtx = (chip) => { const well = chip.closest(".well"), v = visual(S.sel); if (!well || !v) return null; const l = v.fields[well.dataset.well] || [], i = [...well.querySelectorAll(".chip")].indexOf(chip); return { v, key: well.dataset.well, l, i, f: l[i] }; };
  document.addEventListener("contextmenu", (e) => {
    const chip = e.target.closest("#vizpane .chip"); if (!chip) return; const c = chipCtx(chip); if (!c || !c.f) return; e.preventDefault();
    const { v, key, l, i, f } = c, redo = () => { saveReport(); redrawVisual(v); renderViz(); };
    IX.menu(e.clientX, e.clientY, [{ t: tr("Quitar campo"), fn: () => { l.splice(i, 1); redo(); } }, { t: tr("Mover arriba"), dis: i === 0, fn: () => { [l[i - 1], l[i]] = [l[i], l[i - 1]]; redo(); } }, { t: tr("Mover abajo"), dis: i === l.length - 1, fn: () => { [l[i + 1], l[i]] = [l[i], l[i + 1]]; redo(); } },
      ...(f.type === "agg" ? ["-", ...aggWellFor(f).map((a) => ({ t: tr("Resumir por ") + aggLabel(a).toLowerCase() + (f.agg === a ? " ✓" : ""), fn: () => { f.agg = a; redo(); } }))] : []),
      ...(key === "groups" || key === "series" ? ["-", { t: tr("Ordenar eje ascendente"), fn: () => { v._o = { col: 0, desc: false }; saveReport(); redo(); } }, { t: tr("Ordenar eje descendente"), fn: () => { v._o = { col: 0, desc: true }; saveReport(); redo(); } }] : [])]);
  });
  document.addEventListener("mousedown", (e) => { // drag chips to reorder inside a well or move to another well
    const chip = e.target.closest("#vizpane .chip"); if (!chip || e.button !== 0 || e.target.closest("select,button")) return;
    const c = chipCtx(chip); if (!c || !c.f) return; const sx = e.clientX, sy = e.clientY; let on = false, over = null;
    const mv = (m) => { if (!on && Math.hypot(m.clientX - sx, m.clientY - sy) > 5) { on = true; chip.classList.add("ix-drag"); } if (!on) return; if (over) over.classList.remove("ix-over"); const t = document.elementFromPoint(m.clientX, m.clientY); over = t && t.closest("#vizpane .well"); if (over) over.classList.add("ix-over"); };
    const up = (m) => {
      removeEventListener("mousemove", mv); removeEventListener("mouseup", up); chip.classList.remove("ix-drag"); if (over) over.classList.remove("ix-over"); if (!on || !over) return;
      chip.addEventListener("click", (x) => x.stopImmediatePropagation(), { capture: true, once: true });
      const chips = [...over.querySelectorAll(".chip")]; let at = chips.findIndex((k) => m.clientY < k.getBoundingClientRect().top + k.offsetHeight / 2); if (at < 0) at = chips.length;
      if (over.dataset.well === c.key && at > c.i) at--;
      wellMove(c.v, c.key, c.i, over.dataset.well, at);
    };
    addEventListener("mousemove", mv); addEventListener("mouseup", up);
  });
  /* drop a field on blank canvas: new visual there */
  const cv = $("#canvas");
  cv.addEventListener("dragover", (e) => { if (!e.target.closest(".visual")) e.preventDefault(); });
  cv.addEventListener("drop", (e) => {
    if (e.target.closest(".visual")) return; e.preventDefault();
    try { const f = JSON.parse(e.dataTransfer.getData("text/plain")), r = cv.getBoundingClientRect(), z = S.zEff || 1; S.sel = null; addField(f); const v = visual(S.sel); if (v) { v.x = Math.max(0, Math.min(COLS - v.w, Math.round((e.clientX - r.left) / z / (PAGE_W / COLS)))); v.y = Math.max(0, Math.round((e.clientY - r.top) / z / ROW_H)); saveReport(); renderCanvas(); } } catch (x) { /* not a field */ }
  });
  /* blank-canvas menu */
  cv.addEventListener("contextmenu", (e) => {
    if (e.target.closest(".visual")) return;
    // Desktop 2.158 no muestra menu en el lienzo vacio (ctx_canvas2.png)
  });

  /* ---------- Power Query: step drag, column drag, column width, splitters ---------- */
  const noClick = (el) => el.addEventListener("click", (x) => x.stopImmediatePropagation(), { capture: true, once: true });
  document.addEventListener("mousedown", (e) => {
    const st = e.target.closest("#pq-steps .pq-step"); if (!st || e.button !== 0 || e.target.closest("button,input")) return;
    const i = +st.dataset.i, sy = e.clientY; let on = false;
    const mv = (m) => { if (!on && Math.abs(m.clientY - sy) > 6) { on = true; st.classList.add("ix-drag"); } };
    const up = async (m) => {
      removeEventListener("mousemove", mv); removeEventListener("mouseup", up); st.classList.remove("ix-drag"); if (!on) return; noClick(st);
      const all = $$("#pq-steps .pq-step"); let to = all.findIndex((s) => { const r = s.getBoundingClientRect(); return m.clientY >= r.top && m.clientY <= r.bottom; });
      if (to < 0) to = m.clientY < all[0].getBoundingClientRect().top ? 0 : all.length - 1;
      let k = i; while (k !== to) { const d = to > k ? 1 : -1; await moveStep(k, d); k += d; }
    };
    addEventListener("mousemove", mv); addEventListener("mouseup", up);
  });
  document.addEventListener("mousedown", (e) => {
    const th = e.target.closest("#pq-grid th.pq-th"); if (!th || e.button !== 0 || e.target.closest("button,input,.ix-rz")) return;
    const sx = e.clientX; let on = false;
    const mv = (m) => { if (!on && Math.abs(m.clientX - sx) > 6) { on = true; th.classList.add("ix-drag"); } };
    const up = (m) => {
      removeEventListener("mousemove", mv); removeEventListener("mouseup", up); th.classList.remove("ix-drag"); if (!on) return; noClick(th);
      const ths = $$("#pq-grid th.pq-th"), from = ths.indexOf(th); const to = ths.findIndex((t) => { const r = t.getBoundingClientRect(); return m.clientX >= r.left && m.clientX <= r.right; });
      if (to < 0 || to === from) return;
      const cols = colNames().slice(), [c] = cols.splice(from, 1); cols.splice(to, 0, c);
      addStep("Columnas reordenadas", (P) => `Table.ReorderColumns(${P}, ${mCols(cols)})`);
    };
    addEventListener("mousemove", mv); addEventListener("mouseup", up);
  });
  IX.pqw = {};
  function decoratePQ() {
    $$("#pq-grid th.pq-th").forEach((th) => {
      const nm = th.querySelector(".nm"), name = nm && nm.textContent, key = (PQ.cur || "") + "|" + name;
      if (IX.pqw[key]) th.style.width = th.style.minWidth = th.style.maxWidth = IX.pqw[key] + "px";
      if (th.querySelector(".ix-rz")) return;
      th.append(h("i", { class: "ix-rz", onclick: (e) => e.stopPropagation(), onmousedown: (e) => {
        e.preventDefault(); e.stopPropagation(); const sx = e.clientX, w0 = th.offsetWidth;
        const mv = (m) => { const w = Math.max(40, w0 + m.clientX - sx); IX.pqw[key] = w; th.style.width = th.style.minWidth = th.style.maxWidth = w + "px"; };
        const up = () => { removeEventListener("mousemove", mv); removeEventListener("mouseup", up); };
        addEventListener("mousemove", mv); addEventListener("mouseup", up);
      } }));
    });
    const body = $("#pq-body"), L = $("#pq-left"), R = $("#pq-right"); if (!body || !L || !R || body.querySelector(".ix-sp")) return;
    const sp = (side, el) => h("div", { class: "ix-sp", "data-side": side, role: "separator", "aria-orientation": "vertical", onmousedown: (e) => {
      e.preventDefault(); const sx = e.clientX, w0 = el.offsetWidth;
      const mv = (m) => { el.style.width = Math.max(120, Math.min(600, w0 + (side === "l" ? 1 : -1) * (m.clientX - sx))) + "px"; };
      const up = () => { removeEventListener("mousemove", mv); removeEventListener("mouseup", up); };
      addEventListener("mousemove", mv); addEventListener("mouseup", up);
    } });
    L.after(sp("l", L)); R.before(sp("r", R));
  }
  new MutationObserver(() => { clearTimeout(IX._pq); IX._pq = setTimeout(() => { if ($("#pq-grid")) decoratePQ(); }, 40); }).observe($("#view-pq"), { childList: true, subtree: true });

  /* ---------- Model view: card resize, multi-select, marquee, minimap ---------- */
  IX.mset = new Set();
  const mstore = () => { const L = S.mdlLayout >= 0 ? S.model.meta.layouts[S.mdlLayout] : null; return L || S.model.meta; };
  const saveMeta = () => api("PUT", "/api/meta", S.model.meta).catch((e) => toast(e.message, true));
  const mz = () => { const w = $("#mdl-diagram .mdl-world"); return w ? new DOMMatrix(getComputedStyle(w).transform).a || 1 : 1; };
  const mpaint = () => $$("#mdl-diagram .mcard").forEach((c) => c.classList.toggle("ix-ms", IX.mset.size > 1 && IX.mset.has(c.dataset.t)));
  const mdl = $("#mdl-diagram");
  mdl.addEventListener("mousedown", (e) => {
    if (e.button !== 0) return;
    const rz = e.target.closest(".mc-rz"), hd = e.target.closest(".mc-h"), card = e.target.closest(".mcard");
    if (rz) {
      e.preventDefault(); e.stopImmediatePropagation(); const c = rz.closest(".mcard"), n = c.dataset.t, sx = e.clientX, sy = e.clientY, w0 = c.offsetWidth, h0 = c.offsetHeight, z = mz();
      const st = (mstore().size = mstore().size || {});
      const mv = (m) => { const w = Math.max(140, Math.round(w0 + (m.clientX - sx) / z)), hh = Math.max(60, Math.round(h0 + (m.clientY - sy) / z)); st[n] = [w, hh]; c.style.width = w + "px"; c.style.height = hh + "px"; MDL.drawLines(); };
      const up = () => { removeEventListener("mousemove", mv); removeEventListener("mouseup", up); saveMeta(); MDL.render(); };
      addEventListener("mousemove", mv); addEventListener("mouseup", up); return;
    }
    if (hd && (e.ctrlKey || e.metaKey || e.shiftKey)) { e.preventDefault(); e.stopImmediatePropagation(); const n = card.dataset.t; IX.mset.has(n) ? IX.mset.delete(n) : IX.mset.add(n); mpaint(); return; }
    if (hd && IX.mset.size > 1 && IX.mset.has(card.dataset.t)) {
      e.preventDefault(); e.stopImmediatePropagation(); const sx = e.clientX, sy = e.clientY, z = mz(), pos = (mstore().pos = mstore().pos || {}), o = [...IX.mset].map((n) => [n, [...(pos[n] || [0, 0])]]); let moved = false;
      const mv = (m) => { moved = true; o.forEach(([n, p]) => { pos[n] = [Math.round(p[0] + (m.clientX - sx) / z), Math.round(p[1] + (m.clientY - sy) / z)]; const c = $(`.mcard[data-t="${CSS.escape(n)}"]`, mdl); if (c) { c.style.left = pos[n][0] + "px"; c.style.top = pos[n][1] + "px"; } }); MDL.drawLines(); };
      const up = () => { removeEventListener("mousemove", mv); removeEventListener("mouseup", up); if (moved) { saveMeta(); MDL.render(); } };
      addEventListener("mousemove", mv); addEventListener("mouseup", up); return;
    }
    if (!card && !e.target.closest(".rhit") && (e.shiftKey || e.ctrlKey || e.metaKey)) { // marquee
      e.preventDefault(); e.stopImmediatePropagation(); const sx = e.clientX, sy = e.clientY, box = h("div", { class: "ix-marq2" }); document.body.append(box);
      const mv = (m) => {
        const L = Math.min(sx, m.clientX), T = Math.min(sy, m.clientY), R = Math.max(sx, m.clientX), B = Math.max(sy, m.clientY);
        Object.assign(box.style, { left: L + "px", top: T + "px", width: R - L + "px", height: B - T + "px" });
        IX.mset = new Set($$(".mcard", mdl).filter((c) => { const r = c.getBoundingClientRect(); return r.left < R && r.right > L && r.top < B && r.bottom > T; }).map((c) => c.dataset.t)); mpaint();
      };
      const up = () => { removeEventListener("mousemove", mv); removeEventListener("mouseup", up); box.remove(); };
      addEventListener("mousemove", mv); addEventListener("mouseup", up);
    }
  }, true);
  IX.mm = () => {
    const main = mdl.parentElement, w = $(".mdl-world", mdl); if (!main || !w || S.view !== "model") return;
    let mm = main.querySelector(".ix-mm");
    if (!mm) {
      mm = h("div", { class: "ix-mm", role: "img", "aria-label": tr("Minimapa") }); main.append(mm);
      mm.addEventListener("mousedown", (e) => {
        e.preventDefault(); e.stopPropagation();
        const go = (m) => { const r = mm.getBoundingClientRect(), g = mm._g; if (!g) return; const wx = g.x + (m.clientX - r.left) / g.s, wy = g.y + (m.clientY - r.top) / g.s, z = mz(); if (S.mz == null) S.mz = z; S.mpan = [mdl.clientWidth / 2 - wx * z, mdl.clientHeight / 2 - wy * z]; applyZoom(); };
        go(e); const up = () => { removeEventListener("mousemove", go); removeEventListener("mouseup", up); }; addEventListener("mousemove", go); addEventListener("mouseup", up);
      });
    }
    if (getComputedStyle(main).position === "static") main.style.position = "relative";
    const cs = $$(".mcard", mdl).map((c) => ({ n: c.dataset.t, x: c.offsetLeft, y: c.offsetTop, w: c.offsetWidth, h: c.offsetHeight })); if (!cs.length) return;
    const z = mz(), pan = S.mpan || [0, 0], vx = -pan[0] / z, vy = -pan[1] / z, vw = mdl.clientWidth / z, vh = mdl.clientHeight / z;
    const x0 = Math.min(vx, ...cs.map((c) => c.x)), y0 = Math.min(vy, ...cs.map((c) => c.y)), x1 = Math.max(vx + vw, ...cs.map((c) => c.x + c.w)), y1 = Math.max(vy + vh, ...cs.map((c) => c.y + c.h)), s = Math.min(168 / (x1 - x0), 108 / (y1 - y0));
    mm._g = { x: x0, y: y0, s };
    mm.replaceChildren(...cs.map((c) => h("i", { style: `left:${(c.x - x0) * s}px;top:${(c.y - y0) * s}px;width:${c.w * s}px;height:${c.h * s}px`, title: c.n })), h("b", { style: `left:${(vx - x0) * s}px;top:${(vy - y0) * s}px;width:${vw * s}px;height:${vh * s}px` }));
  };
  function decorateModel() { $$("#mdl-diagram .mcard").forEach((c) => { if (!c.querySelector(".mc-rz")) c.append(h("i", { class: "mc-rz", "aria-label": tr("Redimensionar tarjeta") })); }); mpaint(); IX.mm(); }
  new MutationObserver(() => { clearTimeout(IX._md); IX._md = setTimeout(decorateModel, 40); }).observe(mdl, { childList: true, subtree: true, attributes: true, attributeFilter: ["style"] });
  document.addEventListener("binam:view", () => setTimeout(decorateModel, 120));
  document.addEventListener("keydown", (e) => { if (S.view === "model" && e.key === "Escape" && IX.mset.size) { IX.mset = new Set(); mpaint(); } }, true);

  new MutationObserver(() => { clearTimeout(IX._t2); IX._t2 = setTimeout(() => { decorateMatrix(); }, 40); }).observe($("#canvas"), { childList: true, subtree: true });
})();

/* ===== third pass: show value as, field alias, drill-through field dialog, matrix +/- with series, filter header icon ===== */
(() => {
  const IX = window.IX, A = IX.act, $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const css = document.createElement("style");
  css.textContent = `.ix-dlg-b{position:fixed;inset:0;background:rgba(0,0,0,.25);z-index:10000;display:flex;align-items:center;justify-content:center}
.ix-dlg{background:var(--panel);border:1px solid #c8c6c4;box-shadow:0 8px 28px rgba(0,0,0,.3);padding:16px 18px;min-width:320px;font-size:13px}
.ix-dlg h3{margin:0 0 10px;font-size:15px}.ix-dlg label{display:block;margin:8px 0 2px}.ix-dlg input,.ix-dlg select{width:100%;box-sizing:border-box;font:inherit;padding:3px 5px}
.ix-dlg .ix-f{display:flex;gap:8px;justify-content:flex-end;margin-top:14px}`;
  document.head.append(css);

  /* small modal: rows = [{k,label,type:"text"|"select",value,options:[[v,label]]}] -> resolves values or null */
  IX.fit = (m) => { m.style.maxHeight = innerHeight - 8 + "px"; m.style.overflowY = "auto"; m.style.top = Math.max(2, Math.min(parseFloat(m.style.top) || 0, innerHeight - m.offsetHeight - 4)) + "px"; m.style.left = Math.max(2, Math.min(parseFloat(m.style.left) || 0, innerWidth - m.offsetWidth - 4)) + "px"; };
  IX.dtAddField = (p, table, column) => {
    const d = p.drillthrough; if (!d || !table || !column) return false; const l = IX.dtFields(p);
    if (l.some((f) => f.table === table && f.column === column)) { toast(tr("Ese campo ya está en la obtención de detalles"), true); return false; }
    d.fields = [...l, { table, column }]; saveReport(); toast(tr("Campo de obtención de detalles agregado: {0}.{1}", table, column)); return true;
  };
  IX.dtRemoveField = (p, table, column) => {
    const d = p.drillthrough, l = IX.dtFields(p).filter((f) => !(f.table === table && f.column === column)); if (!d || !l.length) return false;
    d.fields = l; d.table = l[0].table; d.column = l[0].column; saveReport(); return true;
  };
  IX.ask = (title, rows, ok = tr("Aceptar")) => new Promise((res) => {
    const inputs = rows.map((r) => r.type === "select"
      ? h("select", { "data-k": r.k, "aria-label": r.label, onchange: () => r.onchange && r.onchange(inputs, rows) }, (r.options || []).map(([v, l]) => h("option", { value: v, selected: v === r.value }, l)))
      : h("input", { "data-k": r.k, "aria-label": r.label, value: r.value ?? "" }));
    const done = (okv) => { b.remove(); res(okv ? Object.fromEntries(inputs.map((i) => [i.dataset.k, i.value])) : null); };
    const b = h("div", { class: "ix-dlg-b", onmousedown: (e) => e.target === b && done(false) },
      h("div", { class: "ix-dlg", role: "dialog", "aria-modal": "true", onkeydown: (e) => { e.stopPropagation(); if (e.key === "Escape") done(false); else if (e.key === "Enter" && e.target.tagName !== "SELECT") done(true); } },
        h("h3", {}, title), ...rows.flatMap((r, i) => [h("label", {}, r.label), inputs[i]]),
        h("div", { class: "ix-f" }, h("button", { class: "primary", "data-ok": "", onclick: () => done(true) }, ok), h("button", { "data-cancel": "", onclick: () => done(false) }, tr("Cancelar")))));
    document.body.append(b); (inputs[0] || b).focus(); inputs[0] && inputs[0].select && inputs[0].select();
  });

  /* ---------- show value as + alias: applied to the query result ---------- */
  /* [key, menu text, column name prefix, applies to] — «Mostrar valor como»; texts and prefixes (%TG/%TC/%TR) measured in Desktop 2.159 (notes/21); the rest are Binam Data's own */
  IX.SHOW = [["pct", "Porcentaje de total general", "%TG "], ["pctcol", tr("Porcentaje del total de columna"), "%TC "], ["pctrow", tr("Porcentaje del total de fila"), "%TR "], ["pctparent", tr("% del total principal"), tr("% del total principal de ")],
    ["running", "Total acumulado", tr("Total acumulado de ")], ["diffprev", tr("Diferencia respecto al anterior"), tr("Diferencia con el anterior de ")], ["diffnext", tr("Diferencia respecto al siguiente"), tr("Diferencia con el siguiente de ")],
    ["difffirst", tr("Diferencia respecto al primero"), tr("Diferencia con el primero de ")], ["difflast", tr("Diferencia respecto al último"), tr("Diferencia con el último de ")],
    ["pctdiffprev", tr("% de diferencia respecto al anterior"), tr("% de diferencia con el anterior de ")], ["pctdiffnext", tr("% de diferencia respecto al siguiente"), tr("% de diferencia con el siguiente de ")], ["rank", "Rango", tr("Rango de ")]];
  /* medido en Desktop 2.159 (notes/21): tabla, gráficos y circular ofrecen «Ningún cálculo» y «Porcentaje de total general»; la matriz añade columna y fila. Los demás modos siguen valiendo en el motor (visuales guardados) pero no se ofrecen. */
  IX.showFor = (v) => IX.SHOW.filter(([k]) => k === "pct" || (v.type === "matrix" && (k === "pctcol" || k === "pctrow")));
  IX.shownName = (f, base) => { const s = IX.SHOW.find((x) => x[0] === f.show); return f.alias || (s ? s[2] + base : base); };
  const mg0 = M5.merge;
  M5.merge = (v, r) => {
    r = mg0(v, r);
    const vals = v.fields.values || [], gs = v.fields.groups || [];
    if (!r || !r.columns || !(vals.some((f) => f.alias || f.show) || gs.some((f) => f.alias))) return r;
    let q; try { q = queryFor(v, undefined, true); } catch (e) { return r; }
    const nm = q.measures.length, ng = r.columns.length - nm; if (ng < 0) return r;
    r = { ...r, columns: [...r.columns], rows: r.rows.map((x) => [...x]) };
    if (!(v.fields.series || []).length || v.type === "scatter") gs.slice(0, ng).forEach((f, i) => { if (f.alias) r.columns[i] = f.alias; });
    vals.slice(0, nm).forEach((f, i) => {
      const j = ng + i; if (j >= r.columns.length) return;
      if (f.show) { r.columns[j] = IX.shownName(f, r.columns[j]); if (!f.alias && /^(pct|pctdiff)/.test(f.show) && !/%/.test(r.columns[j])) r.columns[j] += " %"; }
      else if (f.alias) r.columns[j] = f.alias;
    });
    return r;
  };

  /* chip menu additions: rename, show value as */
  document.addEventListener("contextmenu", (e) => {
    const chip = e.target.closest("#vizpane .chip"); if (!chip) return;
    const well = chip.closest(".well"), v = visual(S.sel); if (!well || !v) return;
    const l = v.fields[well.dataset.well] || [], i = [...well.querySelectorAll(".chip")].indexOf(chip), f = l[i]; if (!f) return;
    setTimeout(() => {
      const m = document.querySelector(".ix-menu"); if (!m) return; const redo = () => { saveReport(); redrawVisual(v); renderViz(); };
      const add = (t, fn) => m.append(h("button", { role: "menuitem", onclick: () => { IX.closeMenu(); fn(); } }, t));
      m.append(h("hr"));
      add(tr("Cambiar nombre para este visual"), async () => { const r = await IX.ask(tr("Cambiar nombre para este visual"), [{ k: "n", label: tr("Nombre"), value: f.alias || f.name || f.column }]); if (r) { r.n.trim() ? (f.alias = r.n.trim()) : delete f.alias; redo(); } });
      if (f.alias) add(tr("Restablecer nombre"), () => { delete f.alias; redo(); });
      if (well.dataset.well === "values" && ["table", "matrix", "card"].includes(v.type) && window.M5 && M5.cfDialog) {
        m.append(h("hr"));
        [["bg", "Color de fondo"], ["font", "Color de fuente"], ["bars", "Barras de datos"], ["icons", "Iconos"], ["url", "URL web"]].filter(([k]) => v.type !== "card" || k === "bg" || k === "font" || k === "icons").forEach(([k, t]) => add(tr("Formato condicional: ") + t, () => (k === "url" ? toast(tr("URL web: aún no disponible en Binam Data")) : M5.cfDialog(v, f, k))));
        if ((v.cf || []).length) add(tr("Quitar el formato condicional"), () => { v.cf = []; redo(); });
      }
      if (well.dataset.well === "values") {
        m.append(h("hr"));
        add((f.show ? "" : "✓ ") + tr("Mostrar valor como: Ningún cálculo"), () => { delete f.show; redo(); });
        IX.showFor(v).forEach(([k, t]) => add((f.show === k ? "✓ " : "") + tr("Mostrar valor como: ") + tr(t), () => { f.show = k; redo(); }));
      }
      IX.fit(m);
    }, 0);
  });

  /* ---------- drill-through: pick the field in a dialog (no prompt) ---------- */
  IX.pageMenu = ((pm0) => (e, i) => {
    pm0(e, i); const p = S.report.pages[i], m = document.querySelector(".ix-menu"); if (!m) return;
    // Desktop no tiene esta entrada en el menú (notes/68 R102): se activa soltando un campo en el pozo del panel de visualizaciones
    if (p.drillthrough) {
      m.append(h("button", { role: "menuitem", onclick: () => { IX.closeMenu(); delete p.drillthrough; saveReport(); toast(tr("Obtención de detalles desactivada")); } }, "Quitar obtención de detalles"));
      m.append(h("button", { role: "menuitem", "data-dt": "add", onclick: async () => {
        IX.closeMenu();
        const tables = S.model.tables, cols = (t) => (tableOf(t)?.columns || []).map((c) => [c.name, c.name]);
        const r = await IX.ask(tr("Agregar campo de obtención de detalles"), [
          { k: "table", label: tr("Tabla"), type: "select", value: tables[0].name, options: tables.map((t) => [t.name, t.name]), onchange: (ins) => { const c = ins.find((x) => x.dataset.k === "column"), t = ins.find((x) => x.dataset.k === "table").value; c.replaceChildren(...cols(t).map(([v, l]) => h("option", { value: v }, l))); } },
          { k: "column", label: tr("Columna"), type: "select", value: cols(tables[0].name)[0]?.[0], options: cols(tables[0].name) }]);
        if (r) IX.dtAddField(p, r.table, r.column);
      } }, "Agregar campo de obtención de detalles…"));
      if (IX.dtFields(p).length > 1) IX.dtFields(p).forEach((f) => m.append(h("button", { role: "menuitem", "data-dt": "rm", onclick: () => { IX.closeMenu(); IX.dtRemoveField(p, f.table, f.column); } }, `Quitar campo: ${f.table}.${f.column}`)));
      m.append(h("button", { role: "menuitem", "data-dt": "keep", onclick: () => { IX.closeMenu(); p.drillthrough.keepAll = p.drillthrough.keepAll === false; saveReport(); toast(tr("Mantener todos los filtros: ") + (p.drillthrough.keepAll === false ? "No" : "Sí")); } }, "Mantener todos los filtros: " + (p.drillthrough.keepAll === false ? "No" : "Sí")));
    }
    IX.fit(m);
  })(IX.pageMenu);

  /* ---------- matrix +/- also with series ---------- */
  IX.matrixSeries = async (v, tb, rows, starts, nr, col) => {
    const q = queryFor(v), ser = q.groups.slice(nr);
    const th = [...tb.tHead.rows[0].cells].slice(nr), colVals = []; for (const c of th) { const t = c.textContent.trim(); if (t === "Total") break; colVals.push(t); }
    const nmz = Math.max(1, q.measures.length);
    const [a, b] = await Promise.all([
      api("POST", "/api/query", { groups: [q.groups[0], ...ser.slice(0, 1)], measures: q.measures, filters: q.filters, limit: 5000 }),
      api("POST", "/api/query", { groups: [q.groups[0]], measures: q.measures, filters: q.filters, limit: 500 })]);
    const cell = new Map(a.rows.map((x) => [String(x[0]) + "\u0001" + String(x[1]), x.slice(2)])), tot = new Map(b.rows.map((x) => [String(x[0]), x.slice(1)]));
    return (key, tr) => {
      colVals.forEach((c, ci) => { const vs = cell.get(key + "\u0001" + c); for (let m = 0; m < nmz; m++) { const td = tr.cells[nr + ci * nmz + m]; if (td) td.textContent = vs && vs[m] != null ? fv(v, vs[m], a.columns[2 + m]) : ""; } });
      const t = tot.get(key); if (t) for (let m = 0; m < nmz; m++) { const td = tr.cells[nr + colVals.length * nmz + m]; if (td && td.classList.contains("tot")) td.textContent = fv(v, t[m], b.columns[1 + m]); }
    };
  };

  /* ---------- header: filter icon when the visual has its own filters ---------- */
  const rc1 = window.renderCanvas;
  window.renderCanvas = function () {
    rc1.apply(this, arguments); placeIcons();
    $$("#canvas .visual").forEach((el) => {
      const v = visual(el.dataset.id), bar = el.querySelector(".vicons"); if (!v || !bar) return;
      if (!bar.querySelector('[data-i="filter"]')) { // Desktop: el icono de filtro siempre está; sin filtros aplicados queda atenuado
        const on = (v.filters || []).some((f) => (f.values && f.values.length) || (f.conds && f.conds.length) || f.by);
        bar.append(h("button", { "data-i": "filter", class: on ? "on" : "", "data-tip": tr("Filtros y segmentaciones que afectan a este objeto visual"), "aria-label": tr("Filtros aplicados a este visual") }, "▽"));
      }
      const rank = (b) => { const k = b.dataset.t || b.dataset.i, o = ["up", "mode", "next", "expand", "table", "filter", "focus", "more"].indexOf(k); return o < 0 ? 9 : o; }; // orden de Desktop (ctx_bar.png)
      [...bar.children].sort((a, b) => rank(a) - rank(b)).forEach((b) => bar.append(b));
    });
  };
  $("#canvas").addEventListener("click", (e) => { const b = e.target.closest('.vicons [data-i="filter"]'); if (!b) return; e.stopPropagation(); const p = $("#pane-filters"); p && p.classList.remove("collapsed", "off"); }, true);
})();

/* ---------- cuadro de texto (visual sin datos) + estado Cortar/Copiar/Pegar de la cinta Inicio ---------- */
(() => {
  const ALLOW = new Set(["B", "STRONG", "I", "EM", "U", "BR", "DIV", "P", "SPAN", "A", "FONT"]);
  const KEEP = /^(color|font-size|font-weight|font-style|text-decoration|text-decoration-line|text-align|font-family|background-color)$/;
  const cleanStyle = (s) => s.split(";").map((x) => x.trim()).filter((x) => KEEP.test(x.split(":")[0].trim().toLowerCase()) && !/url\(|expression/i.test(x)).join(";");
  function clean(node, out) {
    for (const n of node.childNodes) {
      if (n.nodeType === 3) out.append(document.createTextNode(n.nodeValue));
      else if (n.nodeType === 1 && ALLOW.has(n.tagName)) {
        const e = document.createElement(n.tagName === "FONT" ? "span" : n.tagName.toLowerCase());
        let st = cleanStyle(n.getAttribute("style") || "");
        if (n.tagName === "FONT" && /^#?[0-9a-z]+$/i.test(n.getAttribute("color") || "")) st += ";color:" + n.getAttribute("color");
        if (st) e.setAttribute("style", st);
        const mea = n.getAttribute("data-measure"); // «Valor»: medida viva dentro del texto
        if (mea) { e.setAttribute("data-measure", mea); e.setAttribute("contenteditable", "false"); }
        if (n.tagName === "A") { const hr = n.getAttribute("href") || ""; if (/^(https?:|mailto:)/i.test(hr)) { e.setAttribute("href", hr); e.setAttribute("target", "_blank"); e.setAttribute("rel", "noopener"); } }
        clean(n, e); out.append(e);
      } else if (n.nodeType === 1 && !/^(SCRIPT|STYLE)$/.test(n.tagName)) clean(n, out);
    }
  }
  const sanitize = (html) => { const t = document.createElement("template"); t.innerHTML = html; const o = document.createElement("div"); clean(t.content, o); return o.innerHTML; };
  IX.sanitize = sanitize;
  const css = document.createElement("style");
  css.textContent = `.vb.tbx-vb{padding:0;overflow:hidden}.tbx{width:100%;height:100%;box-sizing:border-box;font-family:"Segoe UI",system-ui,sans-serif;padding:6px 8px;overflow:auto;outline:none;font-size:14px;line-height:1.35;color:#252423;word-break:break-word;cursor:text}
body.ix-brush #canvas .visual,body.ix-brush #canvas .visual *{cursor:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24'%3E%3Cpath d='M3 21c3 0 5-1 5-4 0-2-3-2-4 0-1 2-1 4-1 4z' fill='%23252423'/%3E%3Cpath d='M9 15 19 4l2 2-9 11z' fill='%23fff' stroke='%23252423' stroke-width='1.6'/%3E%3C/svg%3E") 3 21,copy!important}
.tbx a{color:light-dark(#0f6cbd,var(--info-ink));text-decoration:underline}.tbx-bar .tbx-sep{width:1px;align-self:stretch;background:#c8c6c4;margin:0 3px}.tbx-bar button[aria-disabled=true]{opacity:.5;cursor:not-allowed}.tbx-bar select.tbx-font{width:88px}.tbx-bar{position:fixed;z-index:9998;display:flex;align-items:center;gap:2px;background:var(--panel);border:1px solid var(--line2,#c8c6c4);box-shadow:0 2px 8px rgba(0,0,0,.25);padding:3px 4px;font-size:12px}
.rbtn[aria-disabled=true]{opacity:.42}.tbx-bar button{min-width:26px;height:24px;border:1px solid transparent;background:none;cursor:pointer;font:inherit}.tbx-bar button:hover{background:#edebe9}.tbx-bar select{height:24px}.tbx-bar input[type=color]{width:26px;height:24px;padding:0;border:0;background:none}`;
  document.head.append(css);

  let cur = null, bar = null, saved = null, timer = 0;
  const commit = (v, ed, final) => {
    const html = sanitize(ed.innerHTML), text = ed.innerText;
    const changed = html !== (v.html || "") || text !== (v.text || "");
    if (changed) { v.html = html; v.text = text; }
    if (final) {
      if (changed || timer) saveReport();
      clearTimeout(timer); timer = 0;
    } else if (changed) {
      clearTimeout(timer);
      timer = setTimeout(() => { timer = 0; saveReport(); }, 700);
    }
  };
  const closeBar = () => { if (cur && cur.ed.isConnected) commit(cur.v, cur.ed, true); bar && bar.remove(); bar = cur = null; };
  document.addEventListener("selectionchange", () => {
    if (!cur) return; const s = getSelection();
    if (s.rangeCount && cur.ed.contains(s.anchorNode)) saved = s.getRangeAt(0).cloneRange();
  });
  document.addEventListener("mousedown", (e) => { if (cur && !cur.ed.contains(e.target) && !e.target.closest(".tbx-bar, .bd-dlg")) closeBar(); }, true);
  function openBar(v, ed) {
    closeBar(); cur = { v, ed }; saved = null;
    const run = (fn) => {
      ed.focus();
      const s = getSelection();
      if (saved) { s.removeAllRanges(); s.addRange(saved); }
      if (!s.rangeCount || s.isCollapsed) document.execCommand("selectAll");
      document.execCommand("styleWithCSS", false, true); fn(); commit(v, ed, false);
    };
    const btn = (label, txt, fn, st = "") => h("button", { title: label, "aria-label": label, style: st, onmousedown: (e) => e.preventDefault(), onclick: () => run(fn) }, txt);
    const sizes = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36, 40, 48, 60, 72];
    const sz = h("select", { "aria-label": tr("Tamaño de fuente"), onchange: () => {
      const px = sz.value; run(() => { document.execCommand("fontSize", false, "7"); ed.querySelectorAll('font[size="7"],span[style*="xxx-large"]').forEach((e) => { e.removeAttribute("size"); e.style.fontSize = px + "px"; }); });
    } }, h("option", { value: "" }, tr("Tamaño")), sizes.map((n) => h("option", { value: n }, n)));
    const col = h("input", { type: "color", value: "#252423", title: tr("Color de fuente"), "aria-label": tr("Color de fuente"), onchange: () => run(() => document.execCommand("foreColor", false, col.value)) });
    // Fuente por defecto medida en Desktop: Segoe UI 10,5 (10,5 pt = 14 px, el tamano base del editor). 'Valor' y 'Revision' existen en Desktop pero su significado no consta en las notas: presentes y desactivados.
    const fam = h("select", { class: "tbx-font", "aria-label": tr("Fuente"), title: tr("Fuente"), onchange: () => { const f = fam.value; if (f) run(() => document.execCommand("fontName", false, f)); } },
      h("option", { value: "" }, "Segoe UI"), ["Segoe UI", "Arial", "Calibri", "Cambria", "Consolas", "Georgia", "Times New Roman", "Verdana"].map((n) => h("option", { value: n }, n)));
    sz.firstChild.textContent = "10,5"; sz.title = "Tamaño de fuente (10,5 pt = 14 px por defecto)";
    const dis = (label) => h("button", { title: label + tr(": no disponible en Binam Data (función por medir)"), "aria-label": label, "aria-disabled": "true", class: "tbx-na", onmousedown: (e) => e.preventDefault(), onclick: () => toast(label + tr(": no disponible en Binam Data todavía (función por medir)")) }, label);
    bar = h("div", { class: "tbx-bar", role: "toolbar", "aria-label": tr("Formato del cuadro de texto") },
      fam, sz,
      btn("Negrita", "B", () => document.execCommand("bold"), "font-weight:700"), btn("Cursiva", "I", () => document.execCommand("italic"), "font-style:italic"), btn("Subrayado", "U", () => document.execCommand("underline"), "text-decoration:underline"),
      col, btn("Alinear a la izquierda", "⇤", () => document.execCommand("justifyLeft")), btn("Centrar", "↔", () => document.execCommand("justifyCenter")), btn("Alinear a la derecha", "⇥", () => document.execCommand("justifyRight")),
      btn(tr("Insertar vínculo"), "🔗", async () => { const sel = getSelection(), range = sel.rangeCount ? sel.getRangeAt(0).cloneRange() : null; const u = await DLG.prompt(tr("Dirección del vínculo (https://…)"), "https://"); if (!range || !u || !/^(https?:|mailto:)/i.test(u) || !ed.isConnected) return; ed.focus(); sel.removeAllRanges(); sel.addRange(range); document.execCommand("createLink", false, u); }),
      h("span", { class: "tbx-sep" }), h("button", { title: tr("Valor"), "aria-label": tr("Valor"), onmousedown: (e) => e.preventDefault(), onclick: () => insertValue(v, ed) }, tr("Valor")), dis("Revisión"));
    document.body.append(bar);
    const r = ed.closest(".visual").getBoundingClientRect();
    bar.style.left = Math.max(2, Math.min(r.left, innerWidth - bar.offsetWidth - 4)) + "px";
    bar.style.top = (r.top - bar.offsetHeight - 4 < 2 ? r.bottom + 4 : r.top - bar.offsetHeight - 4) + "px";
  }
  /* «Valor» (documentado: insertar en el texto un valor calculado que sigue a los filtros). Aquí se elige una medida del modelo. */
  async function fillValues(v, ed) {
    for (const s of ed.querySelectorAll("[data-measure]")) {
      const name = s.getAttribute("data-measure");
      try {
        const r = await api("POST", "/api/query", { groups: [], measures: [{ type: "measure", name }], filters: filtersFor(v), limit: 1 });
        s.textContent = r.rows[0] && r.rows[0][0] != null ? fv(v, r.rows[0][0], r.columns[0]) : tr("(En blanco)");
      } catch { s.textContent = "#ERROR"; }
    }
  }
  async function insertValue(v, ed) {
    if (!S.model.measures.length) return toast(tr("El modelo no tiene medidas: crea una primero."), true);
    const s = getSelection(), at = saved || (s.rangeCount && ed.contains(s.anchorNode) ? s.getRangeAt(0).cloneRange() : null);
    const r = await IX.ask(tr("Insertar valor"), [{ k: "m", label: tr("Medida"), type: "select", value: S.model.measures[0].name, options: S.model.measures.map((m) => [m.name, m.name]) }]);
    if (!r) return;
    const span = h("span", { "data-measure": r.m, contenteditable: "false" }, "…");
    if (at && ed.contains(at.startContainer)) { at.deleteContents(); at.insertNode(span); } else ed.append(span);
    await fillValues(v, ed);
    v.html = sanitize(ed.innerHTML); v.text = ed.innerText; saveReport(); redrawVisual(v);
  }
  DRAW.textbox = (v, body) => {
    body.className = "vb tbx-vb";
    const ed = h("div", { class: "tbx", role: "textbox", "aria-multiline": "true", "aria-label": tr("Cuadro de texto") });
    ed.setAttribute("contenteditable", v.locked ? "false" : "true"); ed.spellcheck = false;
    ed.innerHTML = sanitize(v.html || "");
    ed.addEventListener("focus", () => openBar(v, ed));
    ed.addEventListener("input", () => commit(v, ed, false));
    ed.addEventListener("keydown", (e) => { if (e.key === "Escape") { closeBar(); ed.blur(); } });
    ed.addEventListener("click", (e) => { const a = e.target.closest("a[href]"); if (a && (e.ctrlKey || e.metaKey)) window.open(a.href, "_blank", "noopener"); });
    ed.addEventListener("paste", (e) => { e.preventDefault(); document.execCommand("insertText", false, e.clipboardData.getData("text/plain")); });
    body.append(ed);
    fillValues(v, ed);
  };
  IX.editText = (id) => { const ed = document.querySelector(`#canvas .visual[data-id="${id}"] .tbx`); if (ed) ed.focus(); };
  const rc = window.renderCanvas;
  window.renderCanvas = function () { closeBar(); return rc.apply(this, arguments); };

  /* ---- Cortar/Copiar/Pegar: solo activos si hay algo que hacer (Informe) ---- */
  IX.syncClip = () => {
    const rep = S.view === "report" && S.report, sel = !!rep && (S.multi.size > 1 || (!!S.sel && !!visual(S.sel))), one = !!rep && S.multi.size <= 1 && !!S.sel && !!visual(S.sel);
    if (IX.brush && (!rep || !visual(IX.brush.src))) { IX.brush = null; document.body.classList.remove("ix-brush"); }
    const st = { cut: sel, copy: sel, paste: !!rep && !!IX.clip, cpfmt: one || !!IX.brush };
    for (const [a, on] of Object.entries(st)) document.querySelectorAll(`#ribbon .rbtn[data-act="${a}"]`).forEach((b) => { on ? b.removeAttribute("aria-disabled") : b.setAttribute("aria-disabled", "true"); if (a === "cpfmt") { b.classList.toggle("on", !!IX.brush); b.setAttribute("aria-pressed", IX.brush ? "true" : "false"); } });
  };
  const wrap = (o, k) => { const f = o[k]; o[k] = function () { const r = f.apply(this, arguments); IX.syncClip(); return r; }; };
  wrap(window, "renderViz"); wrap(window, "mountMenu"); wrap(IX, "select"); wrap(IX.act, "copy"); wrap(IX.act, "paste"); wrap(IX.act, "del");
  document.addEventListener("binam:view", () => IX.syncClip());
})();
