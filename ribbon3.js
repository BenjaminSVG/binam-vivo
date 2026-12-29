"use strict";
/* Binam Data cinta 3: Diseño para móviles, Analizador de rendimiento, Sincronización de segmentaciones, menú Botones (Insertar) y panel de
   formato propio de forma, imagen y botón. Textos medidos en Desktop 2.159 (notes/23-medicion-final.md); lo no medido se indica «no medido».
   Estado persistente: page.mobile = { layout: { [idVisual]: {x,y,w,h} } } (px del lienzo móvil), slicer.syncGroup / slicer.syncClone,
   visual.action = { type, target }. Cargado después de elements.js. */

const R3 = (() => {
  /* ======================= utilidades ======================= */
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const sections = (box, title, body) => h("details", { class: "r3sec", open: true }, h("summary", {}, title), h("div", { class: "r3body" }, body));
  const row = (label, ctl) => h("label", { class: "r3row" }, h("span", {}, label), ctl);
  const mkPane = (id, title, onclose) => {
    const a = h("aside", { class: "rpane off m5pane r3pane", id: "pane-" + id }, h("div", { class: "pbody" }, h("div", { class: "phead" }, h("h2", {}, title),
      h("button", { class: "chev x", "aria-label": tr("Cerrar ") + title, title: tr("Cerrar"), onclick: () => { a.classList.add("off"); if (onclose) onclose(); applyZoom(); syncPaneBtns(); } }, ico("xmark", 12))), h("div", { id: id + "body", class: "m5body" })));
    return a;
  };
  const slicersAll = () => S.report.pages.flatMap((p, pi) => p.visuals.filter((v) => v.type === "slicer").map((v) => ({ v, p, pi })));
  const selKey = (v) => JSON.stringify([v.selected || [], v.range || null]);

  /* ======================= Analizador de rendimiento ======================= */
  const PF = { rec: false, rows: [], t0: 0, open: new Set() };
  /* Medido en Desktop 2.160 (notes/41 §D): cada visual se desglosa en «Consulta DAX» + «Consulta directa» + «Otros» (visualización y resto), que suman la duración.
     Aquí: Consulta DAX = tiempo de /api/query y /api/dax pedidos por ese visual; Consulta directa = 0 (Binam Data no admite DirectQuery); Otros = el resto. */
  const PQ = { cur: null, ms: {} };
  const queryFor0 = window.queryFor; // queryFor(v) se evalúa justo antes de api(...): así se sabe de qué visual es la consulta
  if (queryFor0) window.queryFor = function (v) { PQ.cur = v && v.id; return queryFor0.apply(this, arguments); };
  const api0 = window.api;
  window.api = async function (method, url) {
    const vid = PQ.cur; PQ.cur = null;
    if (!PF.rec || !vid || !/^\/api\/(query|dax)\b/.test(String(url))) return api0.apply(this, arguments);
    const t = performance.now();
    try { return await api0.apply(this, arguments); } finally { PQ.ms[vid] = (PQ.ms[vid] || 0) + performance.now() - t; }
  };
  const drawVisual0 = window.drawVisual;
  window.drawVisual = async function (v) {
    if (!PF.rec) return drawVisual0.apply(this, arguments);
    const t = performance.now(); delete PQ.ms[v.id];
    try { return await drawVisual0.apply(this, arguments); } finally {
      const tot = performance.now() - t, dax = Math.min(tot, PQ.ms[v.id] || 0), r1 = (x) => Math.round(x * 10) / 10;
      PF.rows.push({ page: pageOf(v).name, visual: vname(v), type: v.type, ms: r1(tot), dax: r1(dax), direct: 0, other: r1(tot - dax), at: Math.round(performance.now() - PF.t0) }); drawPerf();
    }
  };
  const perfExport = () => saveFile("rendimiento.json", "application/json", JSON.stringify({ generator: "Binam Data", unit: "ms", note: "Duración por visual = Consulta DAX + Consulta directa (0: sin DirectQuery) + Otros", events: PF.rows }, null, 2));
  function drawPerf() {
    const b = $("#perfbody"); if (!b) return;
    const tot = PF.rows.reduce((s, r) => s + r.ms, 0);
    const sorted = [...PF.rows].sort((a, c) => c.ms - a.ms);
    b.replaceChildren(
      h("div", { class: "r3btns" },
        h("button", { id: "perf-start", class: "primary", disabled: PF.rec, onclick: () => { PF.rec = true; PF.rows = []; PF.t0 = performance.now(); drawPerf(); } }, tr("Iniciar grabación")),
        h("button", { id: "perf-refresh", disabled: !PF.rec, onclick: () => { toast(tr("Actualizando objetos visuales…")); renderCanvas(); } }, "Actualizar objetos visuales"),
        h("button", { id: "perf-stop", disabled: !PF.rec, onclick: () => { PF.rec = false; drawPerf(); } }, "Detener")),
      PF.rec || PF.rows.length ? null : h("p", { class: "muted" }, tr("Empiece a supervisar un informe para ver detalles sobre el tiempo que tarda cada objeto visual en consultar los datos y presentar el resultado.")),
      PF.rows.length ? h("div", { class: "r3res" }, h("p", { class: "muted" }, tr("{0} actualización(es) de visuales, {1} ms en total{2}", PF.rows.length, Math.round(tot), PF.rec ? " (grabando)" : "")),
        h("table", { class: "r3tbl", id: "perf-tbl" }, h("tr", {}, h("th", {}, "Objeto visual"), h("th", {}, tr("Duración (ms)"))),
          sorted.flatMap((r) => [h("tr", { "data-type": r.type, class: "perf-row", role: "button", tabindex: 0, "aria-expanded": PF.open.has(r) ? "true" : "false", onclick: () => { PF.open.has(r) ? PF.open.delete(r) : PF.open.add(r); drawPerf(); } }, h("td", {}, ico(PF.open.has(r) ? "chevD" : "chevR", 10), " " + `${r.visual} (${r.page})`), h("td", {}, String(r.ms))),
            ...(PF.open.has(r) ? [["Consulta DAX", r.dax], ["Consulta directa", r.direct], ["Otros", r.other]].map(([n, x]) => h("tr", { class: "perf-sub", "data-part": n }, h("td", { style: "padding-left:22px" }, n), h("td", {}, String(x)))) : [])])),
        h("div", { class: "r3btns" }, h("button", { id: "perf-export", onclick: perfExport }, "Exportar"), h("button", { id: "perf-clear", onclick: () => { PF.rows = []; drawPerf(); } }, "Borrar"))) : null);
  }

  /* ======================= Sincronización de segmentaciones ======================= */
  const syncCol = (v) => v.fields?.groups?.[0]?.column || "";
  const sameField = (a, b) => a.fields?.groups?.[0]?.table === b.fields?.groups?.[0]?.table && syncCol(a) === syncCol(b);
  const groupName = (v) => v.syncGroup || syncCol(v);
  // copia la selección de u a los demás miembros de su grupo (en todas las páginas)
  function propagate(u) {
    let cur = false;
    for (const { v, p } of slicersAll()) {
      if (v === u || !v.syncGroup || v.syncGroup !== u.syncGroup) continue;
      v.selected = JSON.parse(JSON.stringify(u.selected || [])); v.range = JSON.parse(JSON.stringify(u.range || null)); v._sk = selKey(v);
      if (p === page()) cur = true;
    }
    return cur;
  }
  function syncScan() {
    let redraw = false;
    for (const { v } of slicersAll()) {
      if (!v.syncGroup) continue;
      const k = selKey(v);
      if (v._sk === undefined) { v._sk = k; continue; }
      if (v._sk !== k) { v._sk = k; if (propagate(v)) redraw = true; }
    }
    return redraw;
  }
  const saveReport0 = window.saveReport;
  window.saveReport = function () { const rd = S.report && syncScan(); saveReport0.apply(this, arguments); if (rd) setTimeout(() => renderCanvas(), 0); };
  function setSync(v, pi, on, visible) {
    const pg = S.report.pages[pi], g = groupName(v);
    if (!v.syncGroup) v.syncGroup = g;
    let m = pg.visuals.find((x) => x.type === "slicer" && x !== v && x.syncGroup === v.syncGroup);
    if (on && !m) {
      const same = pg.visuals.find((x) => x.type === "slicer" && x !== v && sameField(x, v) && !x.syncGroup);
      if (same) { same.syncGroup = v.syncGroup; m = same; }
      else { m = JSON.parse(JSON.stringify(v)); m.id = uid(); m.syncClone = true; m.hidden = !visible; m.syncGroup = v.syncGroup; pg.visuals.push(m); }
      m.selected = JSON.parse(JSON.stringify(v.selected || [])); m.range = JSON.parse(JSON.stringify(v.range || null)); m._sk = selKey(m);
    } else if (!on && m) { if (m.syncClone) pg.visuals = pg.visuals.filter((x) => x !== m); else m.syncGroup = null; }
    else if (m && visible !== undefined) m.hidden = !visible;
  }
  function drawSync() {
    const b = $("#syncbody"); if (!b || !S.report) return;
    const v = S.sel && visual(S.sel), ok = v && v.type === "slicer" && v.fields?.groups?.[0];
    if (!ok) { b.replaceChildren(h("p", { class: "muted", id: "sync-hint" }, tr("Seleccione una segmentación en una de las páginas del informe para iniciar la sincronización en otras páginas."))); return; }
    const redo = () => { saveReport(); renderCanvas(); drawSync(); };
    const members = (pi) => S.report.pages[pi].visuals.find((x) => x.type === "slicer" && x.syncGroup && x.syncGroup === v.syncGroup && (x === v || sameField(x, v)));
    b.replaceChildren(
      h("p", { class: "muted" }, tr("Segmentación: "), h("b", {}, syncCol(v))),
      h("table", { class: "r3tbl", id: "sync-tbl" }, h("tr", {}, h("th", {}, tr("Página")), h("th", { title: tr("Sincronizar la selección en la página") }, "Sincronizar"), h("th", { title: tr("Mostrar la segmentación en la página") }, "Visible")),
        S.report.pages.map((pg, pi) => { const m = members(pi), cur = pi === S.page;
          return h("tr", { "data-page": pi }, h("td", {}, pg.name),
            h("td", {}, h("input", { type: "checkbox", class: "sy-on", "aria-label": tr("Sincronizar en ") + pg.name, checked: cur ? !!v.syncGroup : !!m, disabled: cur && !v.syncGroup && false, onchange: (e) => { if (cur) { v.syncGroup = e.target.checked ? groupName(v) : null; return redo(); } setSync(v, pi, e.target.checked, true); redo(); } })),
            h("td", {}, h("input", { type: "checkbox", class: "sy-vis", "aria-label": tr("Visible en ") + pg.name, checked: m ? !m.hidden : cur ? !v.hidden : false, disabled: !m && !cur, onchange: (e) => { (cur ? v : m).hidden = !e.target.checked; redo(); } }))); })),
      row(tr("Grupo de sincronización"), h("input", { type: "text", id: "sync-group", value: groupName(v), onchange: (e) => { const nv = e.target.value.trim(); if (!nv) return drawSync(); const old = v.syncGroup; slicersAll().forEach(({ v: x }) => { if (old && x.syncGroup === old) x.syncGroup = nv; }); if (!old) v.syncGroup = nv; redo(); } })),
      h("p", { class: "muted" }, tr("Sincronizar los filtros: la selección se copia a las segmentaciones del grupo. «Sincronizar campos» (grupos con campos distintos): no medido.")));
  }

  /* ======================= Diseño para móviles ======================= */
  const MW = 320, MH0 = 568; // tamaño del lienzo móvil: no medido (valores razonables de un teléfono)
  const mobOf = (p) => p.mobile;
  const stack = (p) => { const lay = {}; let y = 8; for (const v of [...p.visuals].filter((x) => !x.hidden).sort((a, c) => a.y - c.y || a.x - c.x)) { const hh = Math.max(96, Math.round(Math.min(v.h * ROW_H, 240))); lay[v.id] = { x: 8, y, w: MW - 16, h: hh }; y += hh + 8; } p.mobile = { layout: lay }; };
  const mobHeight = (p) => Math.max(MH0, Object.values(mobOf(p)?.layout || {}).reduce((m, b) => Math.max(m, b.y + b.h + 8), 0));
  let mobMenuSaved = null;
  function setMobile(on) {
    S.mobile = !!on; S.sel = null;
    const m = MENU.report;
    if (on && !mobMenuSaved) { mobMenuSaved = { tabs: m.tabs, def: m.def }; m.tabs = ["Ver", "Optimizar", "Ayuda"]; m.def = "Ver"; MST.tab = "Ver"; }
    if (!on && mobMenuSaved) { m.tabs = mobMenuSaved.tabs; m.def = mobMenuSaved.def; mobMenuSaved = null; MST.tab = "Inicio"; }
    $("#pane-mobile")?.classList.toggle("off", !on);
    if (on) ["pane-filters"].forEach((id) => $("#" + id)?.classList.add("collapsed"));
    setMenu("report"); renderCanvas(); renderPages(); renderViz(); drawMobPane(); applyZoom();
  }
  function drawMobPane() {
    const b = $("#mobilebody"); if (!b || !S.report) return;
    const p = page(), lay = mobOf(p)?.layout;
    if (!lay) { b.replaceChildren(h("p", { class: "muted" }, tr("Los cambios no afectarán a la vista de escritorio.")), h("button", { id: "mob-opt0", class: "primary", onclick: () => { stack(p); saveReport(); renderCanvas(); drawMobPane(); } }, tr("Optimizar para dispositivos móviles"))); return; }
    const inL = p.visuals.filter((v) => lay[v.id]), out = p.visuals.filter((v) => !lay[v.id]);
    b.replaceChildren(h("p", { class: "muted" }, tr("Los cambios no afectarán a la vista de escritorio.")),
      h("button", { id: "mob-opt", class: "primary", onclick: () => { stack(p); saveReport(); renderCanvas(); drawMobPane(); } }, tr("Optimizar diseño")),
      h("h4", {}, tr("Objetos visuales de la página")),
      ...inL.map((v) => h("div", { class: "sp-item", "data-id": v.id }, h("button", { class: "sp-name link", onclick: () => { S.sel = v.id; renderCanvas(); renderViz(); } }, vname(v)),
        h("button", { class: "bm-del", title: tr("Quitar del diseño móvil"), "aria-label": tr("Quitar ") + vname(v), onclick: () => { delete lay[v.id]; saveReport(); renderCanvas(); drawMobPane(); } }, ico("xmark", 11)))),
      out.length ? h("h4", {}, tr("No incluidos")) : null,
      ...out.map((v) => h("div", { class: "sp-item off", "data-id": v.id }, h("span", {}, vname(v)),
        h("button", { class: "link", "aria-label": tr("Añadir ") + vname(v), onclick: () => { const y = Math.max(8, ...Object.values(lay).map((q) => q.y + q.h + 8)); lay[v.id] = { x: 8, y, w: MW - 16, h: 160 }; saveReport(); renderCanvas(); drawMobPane(); } }, ico("plus", 12)))));
  }
  function mobRender() {
    TIP.redraw();
    const c = $("#canvas"), p = page();
    c.replaceChildren(); c.classList.add("mobile"); c.classList.remove("grid");
    const token = ++S.tick, H = mobHeight(p), lay = mobOf(p)?.layout;
    const w = $("#canvaswrap"), z = S.z ?? clampZ(w.clientWidth ? Math.min((w.clientWidth - 32) / MW, (w.clientHeight - 32) / H, 1.2) : 1);
    S.zEff = z;
    const box = $("#pagebox");
    box.style.width = MW * z + "px"; box.style.height = H * z + "px";
    c.style.width = MW + "px"; c.style.height = H + "px"; c.style.transform = `scale(${z})`;
    $("#zoom").value = Math.round(z * 100); $("#zoomval").textContent = Math.round(z * 100) + " %";
    if (!lay) { c.append(h("div", { class: "mob-intro", id: "mob-intro" }, h("p", {}, tr("Este diseño de página se ha creado para dispositivos móviles. Los visuales se apilan a ancho completo en un lienzo de teléfono y los cambios no afectan a la vista de escritorio.")), h("button", { id: "mob-opt-canvas", class: "primary", onclick: () => { stack(p); saveReport(); renderCanvas(); drawMobPane(); } }, tr("Página Optimizar para dispositivos móviles")))); return; }
    for (const v of p.visuals) {
      const bx = lay[v.id]; if (!bx) continue;
      const body = h("div", { class: "vb" });
      const el = h("div", { class: "visual" + (S.sel === v.id ? " sel" : ""), "data-id": v.id }, h("div", { class: "vh" }), body, h("div", { class: "grip" }));
      styleVisual(el, v);
      Object.assign(el.style, { left: bx.x + "px", top: bx.y + "px", width: bx.w + "px", height: bx.h + "px" });
      el.addEventListener("mousedown", () => { if (S.sel !== v.id) { S.sel = v.id; $$(".visual", c).forEach((x) => x.classList.toggle("sel", x.dataset.id === v.id)); renderViz(); } });
      for (const [h0, mode] of [[$(".vh", el), "move"], [$(".grip", el), "size"]]) h0.addEventListener("mousedown", (e) => {
        TIP.hide();
        e.preventDefault(); e.stopPropagation(); const sx = e.clientX, sy = e.clientY, o = { ...bx }, zz = S.zEff || 1;
        if (S.sel !== v.id) { S.sel = v.id; renderViz(); }
        const mv = (m) => { const dx = Math.round((m.clientX - sx) / zz), dy = Math.round((m.clientY - sy) / zz);
          if (mode === "move") { bx.x = Math.min(Math.max(0, o.x + dx), MW - bx.w); bx.y = Math.max(0, o.y + dy); } else { bx.w = Math.min(Math.max(48, o.w + dx), MW - bx.x); bx.h = Math.max(48, o.h + dy); }
          Object.assign(el.style, { left: bx.x + "px", top: bx.y + "px", width: bx.w + "px", height: bx.h + "px" }); };
        const up = () => { removeEventListener("mousemove", mv); removeEventListener("mouseup", up); saveReport(); renderCanvas(); };
        addEventListener("mousemove", mv); addEventListener("mouseup", up);
      });
      c.append(el);
      if (!v.hidden) drawVisual(v, body, token);
    }
  }
  const renderCanvas0 = window.renderCanvas;
  window.renderCanvas = function () { if (S.mobile && S.view === "report" && S.report) return mobRender(); $("#canvas")?.classList.remove("mobile"); return renderCanvas0.apply(this, arguments); };
  const applyZoom0 = window.applyZoom;
  window.applyZoom = function () { if (S.mobile && S.view === "report" && S.report) { return mobRender(); } return applyZoom0.apply(this, arguments); };
  // en el diseño móvil se desactivan Filtros, Analizador de rendimiento y Sincronización (medido)
  const verPanel = MENU.report.panels.Ver, optPanel = MENU.report.panels.Optimizar;
  const lockMob = (groups) => (S.mobile ? groups.map((g) => ({ ...g, items: g.items.map((it) => (it && /^(pane:filters|pane2:perf|pane2:sync)$/.test(it.act || "") ? { ...it, act: "mobdis", tip: tr("No disponible en el diseño para móviles") } : it)) })) : groups);
  MENU.report.panels.Ver = () => lockMob(verPanel().map((g) => (g.name === "Opciones de página" ? { ...g, items: [...g.items, R(tr("Vista de lectura"), "chk", "reading", "chkbox")] } : g)));
  MENU.report.panels.Optimizar = () => lockMob(optPanel().map((g) => ({ ...g, items: g.items.map((it) => (it && /^Bot[oó]n Aplicar todas/.test(it.label) ? R(it.label, it.i, "applyall", "big") : it)) })));
  ACT.applyall = () => { applyAll(); };
  ACT.reading = () => { S.reading = !S.reading; document.body.classList.toggle("reading", S.reading); document.querySelectorAll('.rbtn[data-act="reading"] .cbx').forEach((c) => c.classList.toggle("on", S.reading)); S.sel = null; renderCanvas(); renderViz(); toast(S.reading ? tr("Vista de lectura: un clic ejecuta las acciones (no medido)") : tr("Edición: Ctrl+clic ejecuta las acciones")); };
  // en modo lectura no se selecciona ni se arrastra: el clic llega solo al contenido del visual
  document.addEventListener("mousedown", (e) => { if (S.reading && e.target.closest?.("#canvas .visual")) e.stopPropagation(); }, true);

  /* ======================= Botones (Insertar) ======================= */
  // Galería de botones y navegadores.
  const BTN = [
    ["left", "Flecha izquierda", "M70 20L30 50L70 80", "back"], ["right", "Flecha derecha", "M30 20L70 50L30 80", null], ["reset", "Restablecer", "M72 30A28 28 0 1 0 78 52M72 14V32H54", "reset"],
    ["back", "Atrás", "M60 24L34 50L60 76M34 50H78", "back"], ["info", "Información", "M50 44V72M50 28V32", null], ["help", "Ayuda", "M38 38A12 12 0 1 1 52 52V60M50 72V74", null],
    ["bookmark", "Marcador", "M34 20H66V80L50 66L34 80Z", "bookmark"], ["blank", "En blanco", "", null], ["qna", "Preguntas y respuestas", "M18 20H82V66H48L27 82V66H18Z M42 36A8 8 0 1 1 50 44V48M50 56V57", "qna"], ["styled", tr("Botón"), "", null], ["clear", "Borrar todas las segmentaciones", "M18 62L52 24L82 46L52 82H32ZM38 44L66 66M34 90H84", "clear"]];
  const btnSvg = (k, w = 44) => { const b = BTN.find((x) => x[0] === k) || (k === "apply" ? ["apply", "", "M30 52L44 66L72 34"] : BTN.find(([id]) => id === "blank")); return `<svg viewBox="0 0 100 100" width="${w}" height="${w}" aria-hidden="true"><path d="${b[2]}" fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>${k === "info" ? '<circle cx="50" cy="50" r="40" fill="none" stroke="currentColor" stroke-width="6"/>' : ""}${k === "help" ? '<circle cx="50" cy="50" r="40" fill="none" stroke="currentColor" stroke-width="6"/>' : ""}</svg>`; };
  T("button", "button", tr("Botón"), [3, 2], 0, []);
  PLACEHOLDER.add("button");
  const BUTTON_STATES = [["default", "Valor predeterminado"], ["hover", "Al pasar el cursor"], ["pressed", "Al presionar"], ["disabled", "Deshabilitado"]];
  DRAW.button = (v, body) => {
    body.className = "vb btn-vb";
    body.replaceChildren();
    const style = v.buttonStyle || {};
    const base = { fill: v.fill || "#E6E6E6", color: v.color || "#333", text: v.text, icon: v.btn, ...style.default };
    const icon = { leftArrow: "left", rightArrow: "right", applyAllSlicers: "apply", clearAllSlicers: "clear", questionAndAnswer: "qna" };
    const radius = { rectangle: "0", rounded: "12px", pill: "999px" }[style.shape];
    if (radius) body.style.borderRadius = radius;
    body.style.backgroundColor = base.fill;
    body.style.color = base.color;
    for (const [name] of BUTTON_STATES) {
      if (name !== "default" && !style[name]) continue;
      const state = { ...base, ...style[name] };
      const parts = h("span", { class: "btn-content btn-content-" + name });
      parts.innerHTML = btnSvg(icon[state.icon] || state.icon || "blank");
      if (state.text) parts.append(h("span", { class: "btn-t" }, state.text));
      if (style[name]) {
        parts.style.backgroundColor = state.fill;
        parts.style.color = state.color;
        parts.style.border = state.border ? "1px solid " + state.border : "";
        parts.style.boxShadow = [state.shadow && "inset 0 -4px 8px #0004", state.glow && ("inset 0 0 8px " + state.glow)].filter(Boolean).join(", ");
      }
      body.append(parts);
    }
    hook(v, body);
  };
  const ACTIONS = [
    ["back", "Atrás"], ["bookmark", "Marcador"], ["drillthrough", "Obtener detalles"],
    ["page", "Navegación de páginas"], ["qna", "Preguntas y respuestas (retirada de febrero de 2027)"],
    ["url", "URL web"], ["applyall", "Aplicar todas las segmentaciones"], ["clear", "Borrar todas las segmentaciones"],
    ["datafunction", "Función de datos"],
  ];
  const DATA_FUNCTION_UNAVAILABLE = tr("Función de datos no disponible en Binam Data");
  const clone = (x) => JSON.parse(JSON.stringify(x ?? null));
  /* ---- modo lectura (no medido): sin editar, un clic normal ejecuta la acción; en edición hace falta Ctrl+clic ---- */
  const canAct = (e) => !!S.reading || e.ctrlKey || e.metaKey;
  const navPages = () => S.report.pages.filter((p) => !p.hidden && PGF.size(p).type !== "tooltip"); // no medido: Desktop omite las páginas ocultas; las de información sobre herramientas también aquí
  /* ---- segmentaciones en modo pendiente (no medido): v.pending = true, v.applied = { selected, range } es lo que filtra de verdad ---- */
  const usesApply = (v) => v.pending || !!S.report.queryReduction || pageOf(v)?.visuals.some((b) => !b.hidden && b.action?.type === "applyall" && b.action.enabled !== false);
  const pendingNow = (v) => usesApply(v) && selKey(v) !== selKey({ selected: v.applied?.selected, range: v.applied?.range });
  const applyOne = (v) => { v.applied = { selected: clone(v.selected || []), range: clone(v.range || null) }; };
  function applyAll() {
    const todo = page().visuals.filter((v) => v.type === "slicer" && pendingNow(v));
    if (!todo.length) { toast(tr("No hay selecciones de segmentación pendientes")); return 0; }
    const groups = new Set(todo.map((v) => v.syncGroup).filter(Boolean));
    for (const { v } of slicersAll()) if (todo.includes(v) || groups.has(v.syncGroup)) applyOne(v);
    saveReport(); renderCanvas(); toast(tr("{0} segmentación(es) aplicada(s)", todo.length)); return todo.length;
  }
  const sf0 = window.slicerFilters;
  window.slicerFilters = function (u) { return usesApply(u) && u.applied ? sf0.call(this, { ...u, selected: u.applied.selected, range: u.applied.range }) : sf0.apply(this, arguments); };
  const sl0 = DRAW.slicer;
  DRAW.slicer = function (v, body) {
    const o = sl0.apply(this, arguments);
    if (v.pending || S.report.queryReduction) { const pd = pendingNow(v); body.append(h("button", { class: "link sl-apply" + (pd ? " pend" : ""), disabled: !pd, "aria-label": tr("Aplicar"), title: tr("Aplicar la selección pendiente (no medido)"), onclick: () => { applyOne(v); saveReport(); renderCanvas(); } }, "Aplicar")); }
    return o;
  };
  const canvasBeforeActions = window.renderCanvas;
  window.renderCanvas = function () {
    const visuals = S.report ? page()?.visuals || [] : [];
    for (const v of visuals) {
      if (v.type !== "slicer") continue;
      if (usesApply(v)) {
        if (!v.applied) applyOne(v);
      } else delete v.applied;
    }
    return canvasBeforeActions.apply(this, arguments);
  };
  const hist = [];
  let initial = null;
  function captureInitial() {
    initial = {
      filters: clone(S.report.filters || []),
      pages: new Map(S.report.pages.map((p) => [p.id, {
        filters: clone(p.filters || []),
        visuals: new Map(p.visuals.map((v) => [v.id, clone({
          hidden: v.hidden, selected: v.selected, range: v.range, filters: v.filters, drill: v.drill,
        })])),
      }])),
    };
  }
  function resetReport(target) {
    if (target) return applyBm(target);
    S.report.filters = clone(initial?.filters || []);
    for (const p of S.report.pages) {
      const original = initial?.pages.get(p.id);
      p.filters = clone(original?.filters || []);
      for (const v of p.visuals) {
        const state = original?.visuals.get(v.id);
        v.filters = clone(state?.filters || []);
        if (state) v.hidden = !!state.hidden;
        if (state?.drill) v.drill = clone(state.drill);
        else delete v.drill;
        if (v.type === "slicer") {
          v.selected = clone(state?.selected || []);
          v.range = clone(state?.range);
          if (v.syncGroup) v._sk = selKey(v);
          if (usesApply(v)) applyOne(v);
        }
      }
    }
    S.cross = null; S.bmActive = null; IX.back = null; saveReport(); renderAll();
  }
  const previousPage = () => hist.findLastIndex((id) => id !== page()?.id && S.report.pages.some((p) => p.id === id));
  const drillTarget = (id) => id && S.report.pages.find((p) => p.id === id || p.pbi?.extra?.pageBinding?.name === id);
  const bookmark = (id) => (S.report.bookmarks || []).find((b) => b.id === id);
  const activeSlicers = () => page().visuals.filter((v) => v.type === "slicer");
  function actionDisabled(a) {
    if (!a || a.enabled === false || a.type === "none") return true;
    switch (a.type) {
      case "back": return previousPage() < 0;
      case "page": return a.target === page().id || !S.report.pages.some((p) => p.id === a.target);
      case "bookmark": return !bookmark(a.target);
      case "reset": return !!a.target && !bookmark(a.target);
      case "applyall": return !activeSlicers().some(pendingNow);
      case "clear": return !activeSlicers().some((v) => v.selected?.length || v.range || slicerFilters(v).length);
      case "drillthrough": {
        const p = drillTarget(a.target);
        return !IX.dtFields(p).length || p.id === page().id || !dtPick(p);
      }
      case "url": return !webUrl(a.target);
      case "datafunction": return true;
      default: return false;
    }
  }
  const trackPage = () => { if (!S.report) return; const id = page()?.id; if (id && hist.at(-1) !== id) hist.push(id); if (hist.length > 100) hist.shift(); };
  function runAction(v) {
    const a = v.action; if (!a || a.enabled === false || a.type === "none") return;
    if (a.type === "back") {
      const at = previousPage();
      if (at < 0) return;
      const i = S.report.pages.findIndex((p) => p.id === hist[at]);
      hist.length = at + 1; IX.back = null;
      S.page = i; S.sel = null; S.cross = null; renderAll();
    }
    else if (a.type === "page") {
      if (actionDisabled(a)) return;
      IX.back = null; S.page = S.report.pages.findIndex((p) => p.id === a.target);
      S.sel = null; S.cross = null; renderAll();
    }
    else if (a.type === "reset") resetReport(a.target);
    else if (a.type === "bookmark") { if (!applyBm(a.target)) return toast(tr("El marcador ya no existe"), true); }
    else if (a.type === "clear") {
      for (const s of activeSlicers()) {
        s.selected = []; s.range = null;
        if (s.syncGroup) {
          s._sk = selKey(s); propagate(s);
          for (const { v: peer } of slicersAll()) if (peer.syncGroup === s.syncGroup && usesApply(peer)) applyOne(peer);
        } else if (usesApply(s)) applyOne(s);
      }
      S.bmActive = null; saveReport(); renderCanvas();
    }
    else if (a.type === "applyall") applyAll();
    else if (a.type === "drill") { const t = page().visuals.find((x) => x.id === a.target); if (!t || !window.M5 || !M5.hasHier(t)) return toast(tr("El objeto visual de destino no existe o no tiene jerarquía"), true); M5.drill(t, a.dir || "next"); }
    else if (a.type === "qna") { const t = page().visuals.find((x) => x.id === a.target && x.type === "qa" && !x.hidden) || page().visuals.find((x) => x.type === "qa" && !x.hidden); if (!t) return toast(tr("Esta página no tiene un objeto visual de Preguntas y respuestas"), true);
      const inp = document.querySelector(`#canvas .visual[data-id="${CSS.escape(t.id)}"] .qi`); if (!inp) return; inp.focus(); inp.scrollIntoView?.({ block: "nearest" }); if (a.question) { inp.value = a.question; inp.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); } }
    else if (a.type === "drillthrough") { const pg = drillTarget(a.target), pi = S.report.pages.indexOf(pg); if (!IX.dtFields(pg).length || pi === S.page) return toast(tr("La página de destino no es de obtención de detalles"), true);
      const pk = dtPick(pg); if (!pk) return toast(tr("Seleccione un valor de {0} para obtener detalles", IX.dtFields(pg).map((f) => f.column).join(" o ")), true); IX.act.drill(pi, pk.f, pk.val); }
    else if (a.type === "url") {
      const url = webUrl(a.target);
      if (url) DLG.confirm(tr("¿Abrir este vínculo en el navegador?\n") + url, { ok: "Abrir" }).then((yes) => yes && window.open(url, "_blank", "noopener"));
    }
  }
  function applyBm(id) {
    const b = bookmark(id);
    if (!b || !b.state) return false;
    const groupWasClosed = b.group && S.bmCol?.delete(b.group);
    if (groupWasClosed) M5.panes();
    const item = [...document.querySelectorAll("#bmbody .bm-item")].find((el) => el.dataset.id === id);
    if (groupWasClosed) S.bmCol.add(b.group);
    const button = item?.querySelector(".bm-name");
    if (!button) return false;
    S.bmActive = id;
    button.click();
    const st = b.state, opts = { ...st?.opts, ...b.opts };
    if (opts.data !== false && st?.slicers) {
      for (const s of activeSlicers()) if ((!st.vis || st.vis.includes(s.id)) && usesApply(s)) applyOne(s);
      saveReport(); renderCanvas();
    }
    return true;
  }
  // valor de contexto para la obtención de detalles: filtro cruzado del campo, o una segmentación de la página con un único valor de ese campo
  function dtPick(pg) { for (const f of IX.dtFields(pg)) { const val = dtContext(f); if (val !== undefined) return { f, val }; } return undefined; } // con varios campos vale el primero con valor de contexto
  function dtContext(g) {
    const c = S.cross; if (c && c.table === g.table && c.column === g.column && c.values?.length === 1) return c.values[0];
    const sl = page().visuals.find((x) => x.type === "slicer" && x.fields?.groups?.[0]?.table === g.table && x.fields.groups[0].column === g.column );
    const values = sl && slicerFilters(sl).find((f) => f.table === g.table && f.column === g.column)?.values;
    return values?.length === 1 ? values[0] : undefined;
  }
  function runNav(kind, id) { if (kind === "bookmarks") { if (!applyBm(id)) toast(tr("El marcador ya no existe"), true); } else runAction({ action: { type: "page", target: id } }); }
  function hook(v, body) {
    const a = v.action, actionable = a && a.type !== "none", disabled = actionDisabled(a);
    const act = (e) => {
      if (!canAct(e) || actionDisabled(v.action)) return;
      e.preventDefault(); runAction(v);
    };
    body.onclick = act;
    body.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") act(e); };
    body.onmouseenter = a?.enabled !== false && a?.type === "tooltip" && a.target ? (e) => {
      const pg = S.report.pages.find((p) => p.id === a.target);
      if (pg) window.M5.pageTip(e, { fields: {} }, pg.id, null);
    } : null;
    body.onmouseleave = a?.type === "tooltip" ? () => TIP.hide() : null;
    body.classList.toggle("act-dis", !!actionable && disabled);
    if (actionable) {
      body.setAttribute("role", "button");
      body.setAttribute("aria-disabled", String(disabled));
      body.setAttribute("aria-label", v.format?.alt?.text || v.buttonStyle?.default?.text || v.text || BTN.find(([key]) => key === v.btn)?.[1] || tr("Ejecutar acción"));
      body.tabIndex = disabled ? -1 : 0;
      body.title = a.type === "datafunction" ? DATA_FUNCTION_UNAVAILABLE : (a.tooltipEnabled !== false && a.tooltip) || (disabled ? tr("Acción no disponible") : S.reading ? tr("Clic para seguir el vínculo") : tr("Ctrl+clic para seguir el vínculo"));
    } else {
      for (const attr of ["role", "aria-disabled", "aria-label", "tabindex", "title"]) body.removeAttribute(attr);
      if (a?.tooltipEnabled !== false && a?.tooltip) body.title = a.tooltip;
      if (v.type === "button" && v.format?.alt?.text) body.setAttribute("aria-label", v.format.alt.text);
    }
  }
  /* ---- Navegador (no medido salvo que existe el submenú): visual con un botón por página o marcador ---- */
  T("navigator", "button", "Navegador", [8, 2], 0, []);
  PLACEHOLDER.add("navigator");
  DRAW.navigator = (v, body) => {
    const n = v.nav || {}, kind = n.kind || "pages", pg = pageOf(v);
    body.className = "vb nav-vb" + (n.orient === "v" ? " v" : "");
    const items = kind === "bookmarks" ? (S.report.bookmarks || []).map((b) => ({ id: b.id, name: b.name, on: S.bmActive === b.id })) : navPages().map((p) => ({ id: p.id, name: p.name, on: p.id === pg.id }));
    if (!items.length) { body.replaceChildren(h("span", { class: "muted" }, kind === "bookmarks" ? tr("No hay marcadores") : tr("No hay páginas"))); return; }
    body.replaceChildren(...items.map((it) => h("button", { type: "button", class: "nav-b" + (it.on ? " on" : ""), "data-id": it.id, "aria-current": it.on ? (kind === "pages" ? "page" : "true") : null, "aria-disabled": kind === "pages" && it.on ? "true" : null, title: S.reading ? it.name : tr("Ctrl+clic para ir a ") + it.name,
      style: `background:${it.on ? n.sel || "#0078D4" : n.fill || "#E6E6E6"};color:${it.on ? n.selColor || "#FFFFFF" : n.color || "#333333"}`,
      onclick: (e) => { if (canAct(e) && !(kind === "pages" && it.on)) { e.preventDefault(); runNav(kind, it.id); } } }, it.name)));
  };
  // tooltip de página con el tipo «Información sobre herramientas»: se dibuja el lienzo entero (posiciones reales) filtrado por el punto
  const pageTip0 = window.M5.pageTip;
  window.M5.pageTip = function (e, v, pgid, head) {
    const pg = S.report.pages.find((p) => p.id === pgid);
    if (!pg || !pg.visuals.length || PGF.size(pg).type !== "tooltip") return pageTip0.apply(this, arguments);
    const g = v.fields && v.fields.groups ? window.M5.curG(v) : null, extra = g && head != null ? [{ table: g.table, column: g.column, values: [colType(g.table, g.column) === "number" ? +head : head] }] : [];
    const sz = PGF.size(pg), cw = 64, box = h("div", { class: "tippage tipcanvas", style: `position:relative;width:${sz.w}px;height:${sz.h}px;background:#fff` });
    const items = pg.visuals.filter((x) => !x.hidden).map((x) => { const body = h("div", { class: "vb chart", style: `position:absolute;left:${x.x * cw}px;top:${x.y * ROW_H}px;width:${x.w * cw}px;height:${x.h * ROW_H}px` }); box.append(body); return [{ ...x, _extra: extra, _pg: pg }, body]; });
    TIP.showNode(e, box);
    items.forEach(([x, body]) => drawVisual(x, body, S.tick));
    return true;
  };
  for (const t of ["shape", "image"]) { const d0 = DRAW[t]; DRAW[t] = function (v, body) { const r = d0.apply(this, arguments); hook(v, body); const im = body.querySelector("img"); if (im && v.rotation) im.style.transform = `rotate(${v.rotation}deg)`; return r; }; }
  const insertBtn = (k) => { const b = BTN.find((x) => x[0] === k) || (k === "applyall" ? ["applyall", "Aplicar todas las segmentaciones", "M30 52L44 66L72 34", "applyall"] : null); setView("report"); const v = addVisual("button", true); v.btn = BTN.some((x) => x[0] === k) ? k : "apply"; v.text = k === "applyall" ? "Aplicar" : k === "styled" ? tr("Botón") : v.text; if (k === "styled") v.buttonStyle = { shape: "rounded", default: {} }; v.fill = "#E6E6E6"; v.format = { title: { show: false }, background: { show: false }, border: { show: false } };
    const bc = boxCells({ x: 0, y: 0, w: 96, h: 64 }); v.w = bc.w; v.h = bc.h; v.action = { type: k === "applyall" ? "applyall" : b[3] || "none", target: "" }; saveReport(); renderCanvas(); renderViz(); return v; };
  const insertNav = (kind) => { setView("report"); const v = addVisual("navigator", true); v.nav = { kind, orient: "h", fill: "#E6E6E6", sel: "#0078D4", color: "#333333", selColor: "#FFFFFF" }; v.format = { title: { show: false }, background: { show: false }, border: { show: false } };
    const bc = boxCells({ x: 0, y: 0, w: 480, h: 48 }); v.w = bc.w; v.h = bc.h; saveReport(); renderCanvas(); renderViz(); return v; };
  ACT.buttons = () => {
    document.querySelectorAll(".mdl-menu").forEach((x) => x.remove());
    const r = (window.event?.target?.closest?.(".rbtn") || document.body).getBoundingClientRect();
    // Q&A and styled remain valid icons for saved reports. The measured gallery omits them.
    const items = BTN.filter(([key]) => key !== "qna" && key !== "styled");
    items.splice(items.length - 1, 0, ["applyall", "Aplicar todas las segmentaciones"]);
    const m = h("div", { class: "mdl-menu btn-menu", role: "menu", "aria-label": tr("Botones") }, items.map(([k, n]) =>
      h("button", { type: "button", "data-btn": k, onclick: () => { m.remove(); insertBtn(k); } }, h("span", { class: "bi" }), n)),
      h("button", { type: "button", "data-btn": "navigator", "aria-haspopup": "true", "aria-expanded": "false", onclick: (e) => { e.stopPropagation(); const sub = m.querySelector(".nav-sub"); sub.hidden = !sub.hidden; e.currentTarget.setAttribute("aria-expanded", String(!sub.hidden)); } }, h("span", { class: "bi" }), "Navegador"),
      h("div", { class: "nav-sub", hidden: true }, h("button", { type: "button", "data-btn": "nav-pages", onclick: () => { m.remove(); insertNav("pages"); } }, "Navegador de páginas"), h("button", { type: "button", "data-btn": "nav-bookmarks", onclick: () => { m.remove(); insertNav("bookmarks"); } }, "Navegador de marcadores")));
    m.querySelectorAll("button[data-btn]").forEach((b) => { const k = b.dataset.btn; const shared = { help: "help", info: "info", bookmark: "bookmark", reset: "refresh", applyall: "chk", navigator: "pageview" }[k];
      if (shared && b.firstChild?.classList?.contains("bi")) b.firstChild.append(ico(shared, 18));
      else if (BTN.some((x) => x[0] === k)) b.firstChild.innerHTML = btnSvg(k, 18); });
    m.style.left = r.left + "px"; m.style.top = r.bottom + "px"; document.body.append(m);
    setTimeout(() => document.addEventListener("click", () => m.remove(), { once: true }), 0);
  };
  ACT.mobdis = () => {};

  /* ======================= Panel de formato de forma / imagen / botón ======================= */
  const actionSec = (v, redo) => {
    const a = v.action || { type: "back", target: "", enabled: false };
    const enabled = a.enabled !== false && a.type !== "none";
    const kind = a.type === "none" ? "back" : a.type;
    const commit = () => { v.action = a; saveReport(); renderCanvas(); redo(); };
    const type = h("select", { id: "act-type", "aria-label": tr("Tipo de acción"), disabled: !enabled,
      onchange: (e) => { a.type = e.target.value; a.target = ""; commit(); } },
      ACTIONS.map(([k, n]) => h("option", { value: k, selected: kind === k }, n)));
    type.value = kind;
    const selectTarget = (id, label, items, active, placeholder = "Ninguno") => row(label, h("select", {
      id, "aria-label": label, disabled: !enabled || !active,
      onchange: (e) => { a.target = e.target.value; commit(); },
    }, h("option", { value: "" }, placeholder), items.map((x) => h("option", { value: x.id, selected: active && a.target === x.id }, x.name))));
    const pages = S.report.pages;
    const drill = kind === "drillthrough";
    const tooltipOn = a.tooltipEnabled ?? !!a.tooltip;
    return sections(null, tr("Acción"), [
      row("Activada", h("input", { type: "checkbox", id: "act-enabled", checked: enabled, onchange: (e) => {
        if (a.type === "none") a.type = "back";
        a.enabled = e.target.checked;
        commit();
      } })),
      row("Tipo", type),
      selectTarget("act-bookmark", "Marcador", S.report.bookmarks || [], kind === "bookmark"),
      selectTarget("act-target", "Destino", drill ? pages.filter((p) => IX.dtFields(p).length) : pages, kind === "page" || drill),
      row("URL web", h("input", { type: "text", id: "act-url", "aria-label": tr("URL web"), disabled: !enabled || kind !== "url",
        value: kind === "url" ? a.target || "" : "", onchange: (e) => { a.target = e.target.value.trim(); commit(); } })),
      enabled && kind === "datafunction" ? h("p", { class: "muted" }, DATA_FUNCTION_UNAVAILABLE) : null,
      enabled && !type.value ? h("p", { class: "muted" }, tr("Este botón conserva una acción local de Binam Data.")) : null,
      row("Información sobre herramientas", h("input", { type: "checkbox", id: "act-tooltip-enabled", checked: tooltipOn, disabled: !enabled,
        onchange: (e) => { a.tooltipEnabled = e.target.checked; commit(); } })),
      row("Texto", h("input", { type: "text", id: "act-tooltip", "aria-label": tr("Texto de información sobre herramientas"), value: a.tooltip || "", disabled: !enabled || !tooltipOn,
        onchange: (e) => { a.tooltip = e.target.value; commit(); } })),
    ]);
  };
  const num = (v, key, min, max, def, redo, label, id) => row(label, h("input", { type: "number", id, min, max, value: v[key] ?? def, onchange: (e) => { v[key] = Math.min(max, Math.max(min, +e.target.value || 0)); saveReport(); redo(); } }));
  const altSec = (v, redo) => sections(null, "Texto alternativo", row("Texto", h("input", { type: "text", id: "alt-text", value: (v.format?.alt?.text) || "", onchange: (e) => { norm(v); v.format.alt = { ...(v.format.alt || {}), text: e.target.value }; saveReport(); redo(); } })));
  const buttonEditState = new WeakMap();
  function fmtPane(v) {
    const redo = () => { renderCanvas(); }, rerender = () => { renderViz(); };
    const out = [];
    if (v.type === "shape") {
      out.push(sections(null, "Forma", row(tr("Tipo de forma"), h("select", { id: "shp-kind", onchange: (e) => { v.shape = e.target.value; saveReport(); redo(); } }, EL.SHAPES.map(([t, l]) => h("optgroup", { label: t }, l.map(([k, n]) => h("option", { value: k, selected: (v.shape || "rect") === k }, n))))))),
        sections(null, "Rotación", num(v, "rotation", 0, 359, 0, redo, tr("Rotación (°)"), "shp-rot")),
        sections(null, "Estilo", [
          row("Relleno", h("input", { type: "color", id: "shp-fill", value: v.fill || "#44546A", onchange: (e) => { v.fill = e.target.value; saveReport(); redo(); } })),
          num(v, "transparency", 0, 100, 0, redo, tr("Transparencia del relleno (%)"), "shp-tr"),
          row("Color de línea", h("input", { type: "color", id: "shp-stroke", value: v.stroke || "#44546A", onchange: (e) => { v.stroke = e.target.value; saveReport(); redo(); } })),
          num(v, "strokeWidth", 0, 20, 0, redo, tr("Grosor de línea (px)"), "shp-sw")]));
    } else if (v.type === "image") {
      out.push(sections(null, "Estilo", [
        row("Origen", h("select", { id: "img-src-kind", onchange: (e) => { v.srcKind = e.target.value; rerender(); } }, [["file", "Cargar imagen"], ["url", "URL de imagen"]].map(([k, n]) => h("option", { value: k, selected: (v.srcKind || (v.src && !String(v.src).startsWith("data:") ? "url" : "file")) === k }, n)))),
        (v.srcKind || (v.src && !String(v.src).startsWith("data:") ? "url" : "file")) === "url"
          ? row("URL", h("input", { type: "text", id: "img-url", placeholder: "https://…", value: String(v.src || "").startsWith("data:") ? "" : v.src || "", onchange: (e) => { v.src = e.target.value.trim(); saveReport(); redo(); } }))
          : h("button", { id: "img-browse", onclick: () => { const f = h("input", { type: "file", accept: "image/*" }); f.onchange = () => { const file = f.files[0]; if (!file) return; if (file.size > 4e6) return toast(tr("La imagen supera 4 MB"), true); const r = new FileReader(); r.onload = () => { v.src = String(r.result); saveReport(); redo(); }; r.readAsDataURL(file); }; f.click(); } }, "Examinar…"),
        row("Ajuste", h("select", { id: "img-fit", onchange: (e) => { v.fit = e.target.value; saveReport(); redo(); } }, [["Ajustar", "contain"], ["Rellenar", "cover"], ["Normal", "none"]].map(([t, k]) => h("option", { value: k, selected: (v.fit || "contain") === k }, t)))),
        num(v, "transparency", 0, 100, 0, redo, "Transparencia (%)", "img-tr"),
        num(v, "rotation", 0, 359, 0, redo, tr("Rotación (°)"), "img-rot")]));
    } else if (v.type === "navigator") {
      const nv = (v.nav = v.nav || { kind: "pages" }), col = (id, k, d, l) => row(l, h("input", { type: "color", id, value: nv[k] || d, onchange: (e) => { nv[k] = e.target.value; saveReport(); redo(); } }));
      out.push(sections(null, "Navegador", [
        row("Tipo", h("select", { id: "nav-kind", onchange: (e) => { nv.kind = e.target.value; saveReport(); redo(); } }, [["pages", "Navegador de páginas"], ["bookmarks", "Navegador de marcadores"]].map(([k, n]) => h("option", { value: k, selected: (nv.kind || "pages") === k }, n)))),
        row("Orientación", h("select", { id: "nav-orient", onchange: (e) => { nv.orient = e.target.value; saveReport(); redo(); } }, [["h", "Horizontal"], ["v", "Vertical"]].map(([k, n]) => h("option", { value: k, selected: (nv.orient || "h") === k }, n)))),
        col("nav-fill", "fill", "#E6E6E6", "Relleno"), col("nav-sel", "sel", "#0078D4", "Relleno del elemento activo"), col("nav-color", "color", "#333333", "Color del texto"), col("nav-selcolor", "selColor", "#FFFFFF", "Color del texto activo"),
        h("p", { class: "muted" }, tr("Formato del navegador: no medido (propio de Binam Data). Las páginas ocultas y las de información sobre herramientas no aparecen."))]));
    } else {
      const state = buttonEditState.get(v) || "default", opts = v.buttonStyle || {};
      const current = { ...opts.default, ...opts[state] };
      const update = (k, value) => {
        const style = v.buttonStyle ||= {};
        if (k === "shape") style.shape = value;
        else (style[state] ||= {})[k] = value;
        saveReport(); redo();
      };
      const input = (label, key, value, type, id) => row(label, h("input", {
        id, type, value: current[key] ?? value, onchange: (e) => update(key, e.target.value),
      }));
      const select = (label, id, value, choices, change) => row(label, h("select", { id, onchange: (e) => change(e.target.value) },
        choices.map(([k, name]) => h("option", { value: k, selected: value === k }, name))));
      out.push(sections(null, "Estilo", [
        select("Forma", "btn-shape", opts.shape || "rounded", [["rectangle", "Rectángulo"], ["rounded", "Rectángulo redondeado"], ["pill", "Cápsula"]], (value) => update("shape", value)),
        select("Estado", "btn-state", state, BUTTON_STATES, (value) => { buttonEditState.set(v, value); rerender(); }),
        select("Icono", "btn-icon", current.icon ?? v.btn ?? "blank", [...BTN, ["apply", "Aplicar todas las segmentaciones"]], (value) => update("icon", value)),
        input("Texto", "text", v.text ?? "", "text", "btn-text"),
        input("Relleno", "fill", v.fill || "#E6E6E6", "color", "btn-fill"),
        input("Color del icono y texto", "color", v.color || "#333333", "color", "btn-color"),
        input("Borde (color CSS)", "border", "", "text", "btn-border"),
        row("Sombra", h("input", { type: "checkbox", id: "btn-shadow", checked: current.shadow ?? false,
          onchange: (e) => update("shadow", e.target.checked) })),
        input("Resplandor (color CSS)", "glow", "", "text", "btn-glow"),
      ]));
    }
    if (v.type !== "navigator") out.push(actionSec(v, rerender));
    out.push(altSec(v, redo));
    return h("div", { class: "r3fmt", id: "r3fmt" }, out);
  }
  const renderFormat0 = window.renderFormat;
  window.renderFormat = function (box, v) {
    renderFormat0.apply(this, arguments);
    if (v && v.type === "slicer" && S.fsub === "visual") { const fm = box.querySelector(".fmt"); if (fm) fm.append(sections(null, tr("Aplicar selecciones"), [row(tr("Aplicar con botón (pendiente)"), h("input", { type: "checkbox", id: "sl-pending", checked: !!v.pending, onchange: (e) => { v.pending = e.target.checked; if (v.pending) applyOne(v); else delete v.applied; saveReport(); renderCanvas(); } })), h("p", { class: "muted" }, tr("Los cambios no filtran hasta pulsar «Aplicar» o un botón «Aplicar todas las segmentaciones». Propio de Binam Data, no medido."))])); return; }
    if (!v || !/^(shape|image|button|navigator)$/.test(v.type) || S.fsub !== "visual") return;
    const fm = box.querySelector(".fmt"); if (fm) fm.replaceChildren(fmtPane(v));
  };

  /* ======================= montaje ======================= */
  ACT.mobile = () => setMobile(!S.mobile);
  /* Cuadrícula y ajuste a la cuadrícula: se guardan en el informe (report.view = { grid, snap }); al cargar otro informe se leen de él. Desktop los guarda
     por usuario o por informe: no medido (PARITY.md). Un informe sin «view» conserva el valor de Opciones (cuadrícula) y ajuste desactivado. */
  let viewRep = null;
  function viewFromReport() {
    if (!S.report || S.report === viewRep) return; viewRep = S.report; hist.length = 0; captureInitial(); const w = S.report.view;
    if (typeof w?.grid === "boolean") S.grid = w.grid;
    else {
      // OPT es privado de chrome.js; leemos el valor global que guarda Opciones.
      try { S.grid = !!JSON.parse(localStorage.getItem("binam.options") || "{}")?.grid; }
      catch { S.grid = false; }
    }
    S.snap = w?.snap === true;
    document.querySelectorAll('.rbtn[data-act="grid"] .cbx').forEach((c) => c.classList.toggle("on", S.grid)); document.querySelectorAll('.rbtn[data-act="snap"] .cbx').forEach((c) => c.classList.toggle("on", S.snap));
  }
  const renderAll0 = window.renderAll;
  window.renderAll = function () { viewFromReport(); trackPage(); renderAll0.apply(this, arguments); drawSync(); drawMobPane(); drawPerf(); };
  const renderViz0 = window.renderViz;
  window.renderViz = function () { renderViz0.apply(this, arguments); drawSync(); };
  document.addEventListener("DOMContentLoaded", () => {
    const vr = $("#view-report"), anchor = $("#pane-filters");
    vr.insertBefore(mkPane("perf", tr("Analizador de rendimiento")), anchor);
    vr.insertBefore(mkPane("sync", tr("Sincronización de segmentaciones")), anchor);
    vr.insertBefore(mkPane("mobile", tr("Objetos visuales de la página"), () => {}), anchor);
    drawPerf(); drawSync();
    setTimeout(() => { trackPage(); drawSync(); }, 700);
  });
  return { setMobile, PF, PQ, propagate, runAction, hist, applyAll, applyOne, navPages, dtContext, dtPick };
})();
