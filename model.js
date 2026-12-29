"use strict";
/* Binam Data model view (like Power BI Desktop): table cards on a pannable / zoomable canvas, draggable cards, relationship lines
   with cardinality and cross-filter arrows, column-to-column drag to create relationships, Edit relationship dialog,
   properties pane, layout tabs, hide in report view, date table. Editor-only data lives in S.model.meta (saved with the project).
   Loaded after app.js: it replaces renderModel / applyZoom / ACT.relations and wraps renderFields / fmt. */

const MDL = (() => {
  const CW = 220, HEAD = 28, ROW = 20, MAXV = 8, PAD = 40;
  const M = () => (S.model.meta ||= {});
  const bucket = (k) => (M()[k] ||= {});
  const relKey = (r) => `${r.from[0]}[${r.from[1]}]>${r.to[0]}[${r.to[1]}]`;
  const cardOf = (r) => bucket("rels")[relKey(r)]?.card || (r.both ? "one-one" : "many-one");
  let sel = null; // { k: "table"|"col"|"meas"|"rel", t, c, i }
  const cam = { z: 1 };
  const eyeOff = (n = 12) => svg("svg", { class: "eyeoff", width: n, height: n, viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", "stroke-width": "1.3", "stroke-linecap": "round" },
    svg("path", { d: "M1.5 8s2.3-4.5 6.5-4.5S14.5 8 14.5 8s-2.3 4.5-6.5 4.5S1.5 8 1.5 8z" }), svg("circle", { cx: 8, cy: 8, r: 2 }), svg("path", { d: "M2.5 2.5l11 11" }));

  let saving = 0;
  function save() { const mine = ++saving; return api("PUT", "/api/meta", M()).catch((e) => mine === saving && toast(tr("No se pudo guardar el modelo: ") + e.message, true)); }
  function setMeta(k, key, patch) {
    const b = bucket(k); b[key] = { ...(b[key] || {}), ...patch };
    for (const f of Object.keys(b[key])) if (b[key][f] === undefined || b[key][f] === false || b[key][f] === "") delete b[key][f];
    if (!Object.keys(b[key]).length) delete b[key];
    return save();
  }
  function renameMeta(k, a, b) { const bk = bucket(k); if (bk[a]) { bk[b] = bk[a]; delete bk[a]; save(); } }
  const info = (k, key) => (S.model.meta && S.model.meta[k] && S.model.meta[k][key]) || {};
  /* Ordenar por columna / Resumen (Herramientas de columna y panel Propiedades). El motor valida la clave de orden (1:1) en /api/sortby. */
  window.SUMM_OPTS = [["", "Predeterminado"], ["none", "No resumir"], ["sum", "Suma"], ["average", "Promedio"], ["min", "Mínimo"], ["max", "Máximo"], ["count", "Recuento"], ["distinctcount", "Recuento (distinto)"]];
  window.colSortBy = async (t, c, by) => { try { S.model = await api("POST", "/api/sortby", { table: t, column: c, by: by || "" }); renderAll(); return true; } catch (e) { toast(e.message, true); renderAll(); return false; } };
  window.colSummarize = (t, c, s) => { setMeta("cols", `${t}[${c}]`, { summarize: s || undefined }); renderAll(); };

  /* ---------- layouts / geometry ---------- */
  const layouts = () => (M().layouts ||= []);
  const curLayout = () => (S.mdlLayout >= 0 ? layouts()[S.mdlLayout] : null);
  function pos(name) {
    const L = curLayout(), store = L ? (L.pos ||= {}) : (M().pos ||= {});
    if (!store[name]) {
      const ts = shown(), i = Math.max(0, ts.findIndex((t) => t.name === name)), per = Math.max(2, Math.ceil(Math.sqrt(ts.length * 1.5)));
      store[name] = [PAD + (i % per) * (CW + 110), PAD + Math.floor(i / per) * (HEAD + MAXV * ROW + 90)];
    }
    return store[name];
  }
  const autoDates = name => /^(LocalDateTable|DateTableTemplate)_/i.test(name) && info("tables", name).hidden;
  const shown = () => { const L = curLayout(); return S.model.tables.filter(t => !autoDates(t.name) && (!L || L.tables.includes(t.name))); };
  const allRows = (t) => [...t.columns.map((c) => ({ k: "col", n: c.name, type: c.type })), ...S.model.measures.filter((m) => m.home === t.name).map((m) => ({ k: "meas", n: m.name }))];
  const cards = () => (S.report.mdlCards ||= { db: false, rel: true, pin: false }); // panel Propiedades > Tarjetas (Desktop 2.158)
  const keysOf = (t) => new Set(S.model.relationships.flatMap((x) => [x.from, x.to]).filter((x) => x[0] === t.name).map((x) => x[1]));
  const isCollapsed = (name) => !!info("tables", name).collapsed;
  function rowsOf(t) { // filas visibles: «anclar» pone primero los campos relacionados; una tarjeta contraída solo conserva los relacionados si «mostrar campos relacionados»
    let rs = allRows(t); const ks = keysOf(t), key = (r) => r.k === "col" && ks.has(r.n), cf = cards();
    if (cf.pin) rs = [...rs.filter(key), ...rs.filter((r) => !key(r))];
    if (isCollapsed(t.name)) rs = cf.rel ? rs.filter(key) : [];
    return rs;
  }
  function rectOf(name) {
    const t = tableOf(name); if (!t || !shown().includes(t)) return null;
    const p = pos(name), n = rowsOf(t).length;
    const L = curLayout(), sz = (L ? L.size : M().size)?.[name]; // sizes set by dragging the corner handle (interact.js)
    return { x: p[0], y: p[1], w: sz ? sz[0] : CW, h: sz && !isCollapsed(name) ? sz[1] : HEAD + Math.min(n, MAXV) * ROW + 4, t };
  }
  function bounds() {
    const rs = shown().map((t) => rectOf(t.name));
    if (!rs.length) return { x: 0, y: 0, w: 400, h: 300 };
    const x0 = Math.min(...rs.map((r) => r.x)), y0 = Math.min(...rs.map((r) => r.y)), x1 = Math.max(...rs.map((r) => r.x + r.w)), y1 = Math.max(...rs.map((r) => r.y + r.h));
    return { x: x0 - 30, y: y0 - 30, w: x1 - x0 + 60, h: y1 - y0 + 60 };
  }

  /* ---------- camera (pan + zoom) ---------- */
  const vp = () => $("#mdl-diagram");
  function applyCam(anchor) {
    const v = vp(), w = v && $(".mdl-world", v); if (!w || !v.clientWidth) return;
    const b = bounds(); S.mdlSize = [b.w, b.h];
    const z = curZoom();
    if (S.mz == null || !S.mpan) S.mpan = [(v.clientWidth - b.w * z) / 2 - b.x * z, (v.clientHeight - b.h * z) / 2 - b.y * z];
    else if (anchor !== false && cam.z && cam.z !== z) { const cx = v.clientWidth / 2, cy = v.clientHeight / 2; S.mpan = [cx - (cx - S.mpan[0]) * (z / cam.z), cy - (cy - S.mpan[1]) * (z / cam.z)]; }
    cam.z = z;
    w.style.transform = `translate(${S.mpan[0]}px,${S.mpan[1]}px) scale(${z})`;
    $("#zoom").value = Math.round(z * 100); $("#zoomval").textContent = Math.round(z * 100) + " %";
  }
  const _applyZoom = window.applyZoom;
  window.applyZoom = function () { if (S.view === "model") return applyCam(); return _applyZoom.apply(this, arguments); };
  const toWorld = (cx, cy) => { const r = vp().getBoundingClientRect(); return [(cx - r.left - S.mpan[0]) / cam.z, (cy - r.top - S.mpan[1]) / cam.z]; };

  /* ---------- lines ---------- */
  const anchorY = (r, c) => { const i = rowsOf(r.t).findIndex((x) => x.k === "col" && x.n === c); return r.y + (i >= 0 && i < MAXV ? HEAD + i * ROW + ROW / 2 : HEAD / 2); };
  // Try the midpoint first, then a lane along the edge of an intervening card.
  function elbow(a, b, p, q, vertical) {
    const swap = ([x,y]) => vertical ? [y,x] : [x,y];
    const [x1,y1] = swap(p), [x2,y2] = swap(q), mid = (x1 + x2) / 2;
    const bounds = shown().map(t => rectOf(t.name)).filter(r => r && r.t !== a.t && r.t !== b.t).map(r => {
      const [x,y] = swap([r.x,r.y]), [w,h] = swap([r.w,r.h]);
      return { l:x-4, r:x+w+4, t:y-4, b:y+h+4 };
    });
    const overlaps = (u,v,l,r) => Math.min(u,v) < r && Math.max(u,v) > l;
    const lanes = [mid, ...bounds.flatMap(r => [r.l, r.r])].filter(x => x > Math.min(x1,x2) && x < Math.max(x1,x2));
    return lanes.sort((x,y) => Math.abs(x-mid)-Math.abs(y-mid)).find(x => !bounds.some(r =>
      (x > r.l && x < r.r && overlaps(y1,y2,r.t,r.b)) ||
      (y1 > r.t && y1 < r.b && overlaps(x1,x,r.l,r.r)) ||
      (y2 > r.t && y2 < r.b && overlaps(x,x2,r.l,r.r)))) ?? mid;
  }
  function geometry(rel) {
    if (autoDates(rel.from[0]) || autoDates(rel.to[0])) return null;
    const a = rectOf(rel.from[0]), b = rectOf(rel.to[0]); if (!a || !b || a === b) return null;
    const horiz = a.x + a.w + 24 <= b.x || b.x + b.w + 24 <= a.x;
    if (horiz) {
      const right = a.x < b.x, p1 = [right ? a.x + a.w : a.x, anchorY(a, rel.from[1])], p2 = [right ? b.x : b.x + b.w, anchorY(b, rel.to[1])], mx = elbow(a,b,p1,p2,false), d = right ? 1 : -1;
      return { horiz, p1, p2, d, path: `M${p1[0]} ${p1[1]} H${mx} V${p2[1]} H${p2[0]}`, s1: [(p1[0] + mx) / 2, p1[1]], s2: [(mx + p2[0]) / 2, p2[1]] };
    }
    const down = a.y < b.y, p1 = [a.x + a.w / 2, down ? a.y + a.h : a.y], p2 = [b.x + b.w / 2, down ? b.y : b.y + b.h], my = elbow(a,b,p1,p2,true), d = down ? 1 : -1;
    return { horiz, p1, p2, d, path: `M${p1[0]} ${p1[1]} V${my} H${p2[0]} V${p2[1]}`, s1: [p1[0], (p1[1] + my) / 2], s2: [p2[0], (my + p2[1]) / 2] };
  }
  const arrow = (pt, dx, dy) => svg("polygon", { class: "rarrow", points: [[pt[0] + dx * 5, pt[1] + dy * 5], [pt[0] - dx * 4 - dy * 4, pt[1] - dy * 4 + dx * 4], [pt[0] - dx * 4 + dy * 4, pt[1] - dy * 4 - dx * 4]].map((p) => p.join(",")).join(" ") });
  function drawLines() {
    const g = vp() && $(".mlines", vp()); if (!g) return;
    g.replaceChildren();
    S.model.relationships.forEach((r) => {
      const geo = geometry(r); if (!geo) return;
      const card = cardOf(r), on = sel && sel.k === "rel" && sel.i === r.i;
      const [m1, m2] = card === "one-one" ? ["1", "1"] : card === "many-many" ? ["*", "*"] : ["*", "1"];
      const [ox, oy] = geo.horiz ? [geo.d * 11, -7] : [9, geo.d * 13 + 4], [px, py] = geo.horiz ? [-geo.d * 11, -7] : [9, -geo.d * 13 + 4];
      const grp = svg("g", { class: "rel" + (on ? " sel" : "") + (r.active ? "" : " off"), "data-i": r.i });
      grp.append(svg("path", { d: geo.path, class: "rline" + (r.active ? "" : " off") }), svg("path", { d: geo.path, class: "rhit", "data-i": r.i }),
        svg("text", { x: geo.p1[0] + ox, y: geo.p1[1] + oy, class: "card-n", "text-anchor": "middle" }, m1), svg("text", { x: geo.p2[0] + px, y: geo.p2[1] + py, class: "card-n", "text-anchor": "middle" }, m2));
      const [ax, ay] = geo.horiz ? [geo.d, 0] : [0, geo.d];
      grp.append(arrow(geo.s1, -ax, -ay)); // the filter flows from the "one" side (to) towards the "many" side (from)
      if (r.both || card === "one-one") grp.append(arrow(geo.s2, ax, ay));
      g.append(grp);
    });
  }

  /* ---------- cards ---------- */
  function cardEl(t) {
    const r = rectOf(t.name), ti = info("tables", t.name), rels = S.model.relationships;
    const used = keysOf(t), col = isCollapsed(t.name);
    const ends = sel && sel.k === "rel" && rels[sel.i] ? [rels[sel.i].from, rels[sel.i].to] : [];
    const rows = rowsOf(t).map((x) => {
      const hid = x.k === "col" ? info("cols", `${t.name}[${x.n}]`).hidden : info("measures", x.n).hidden;
      const hot = x.k === "col" && ends.some((e) => e[0] === t.name && e[1] === x.n);
      const on = sel && sel.t === t.name && sel.c === x.n && sel.k === x.k;
      return h("div", { class: "mc-r " + x.k + (used.has(x.n) && x.k === "col" ? " key" : "") + (hid ? " hid" : "") + (hot ? " hot" : "") + (on ? " on" : ""), "data-t": t.name, "data-c": x.n, "data-k": x.k, title: x.n },
        ico(x.k === "meas" ? "calc" : x.type === "number" ? "sigma" : x.type === "date" ? "cal" : "abc", 12), h("span", {}, x.n), x.k === "col" && isSens(`${t.name}[${x.n}]`) ? sensTag() : null, hid ? eyeOff() : null);
    });
    return h("div", { class: "mcard" + (sel && sel.t === t.name && sel.k === "table" ? " sel" : "") + (ti.hidden ? " hid" : "") + (window.DQ ? DQ.cls(t.name) : ""), "data-t": t.name, style: `left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px` },
      h("div", { class: "mc-h", title: t.name + (window.DQ ? "\n" + DQ.tip(t.name) : "") }, ico(ti.date ? "cal" : "table", 14), window.DQ ? DQ.badge(t.name) : null, h("span", { class: "mc-n" }, t.name), cards().db && !ti.expr ? h("span", { class: "mc-db", title: tr("Base de datos") }, S.model.name || "Binam Data") : null, ti.hidden ? eyeOff(13) : null,
        h("button", { class: "mc-m", "aria-label": tr("Más opciones de {0}", t.name), title: tr("Más opciones"), "data-t": t.name }, ico("more", 14))),
      h("div", { class: "mc-b" }, rows), h("button", { class: "mc-c", "data-t": t.name, title: col ? tr("Expandir") : tr("Contraer"), "aria-label": col ? tr("Expandir {0}", t.name) : tr("Contraer {0}", t.name) }, ico(col ? "chevD" : "caretUp", 12)));
  }

  function render() {
    const v = vp(); if (!v || !S.model) return;
    if (!(S.mdlLayout >= -1) || S.mdlLayout >= layouts().length) S.mdlLayout = -1;
    v.classList.add("mv");
    const world = h("div", { class: "mdl-world" }, svg("svg", { class: "mlines", width: 1, height: 1 }));
    world.append(...shown().map(cardEl));
    v.replaceChildren(world);
    drawLines(); renderTabs(); renderProps(); applyCam(false);
    const box = $("#mdl-detail"); if (box) box.hidden = true;
    v.hidden = false;
  }

  function renderTabs() {
    const bar = $("#mdl-tabs"); if (!bar) return;
    const rename = async (i, name) => { const nm = await DLG.prompt(tr("Nombre del diseño"), name); if (nm) { layouts()[i].name = nm; save(); renderTabs(); } };
    const tab = (name, i) => h("button", { class: "pg" + (S.mdlLayout === i ? " on" : ""), "data-layout": i, title: i < 0 ? tr("Todas las tablas") : tr("Doble clic para renombrar · clic derecho para más"),
      onclick: () => { S.mdlLayout = i; sel = null; S.mz = null; render(); },
      ondblclick: () => i >= 0 && rename(i, name),
      oncontextmenu: (e) => { if (i < 0) return; e.preventDefault(); menu(e.clientX, e.clientY, [["Cambiar nombre", () => rename(i, name), 0, "abc"],
        ["Duplicar", () => { const L = layouts()[i]; layouts().push({ name: name + " (copia)", tables: [...L.tables], pos: JSON.parse(JSON.stringify(L.pos || {})) }); save(); S.mdlLayout = layouts().length - 1; render(); }, 0, "qdup"],
        ["Eliminar", () => { layouts().splice(i, 1); save(); S.mdlLayout = -1; render(); }, 0, "trash"]]); } }, i < 0 ? tr(name) : name);
    bar.replaceChildren(h("div", { class: "pg-wrap" }, tab("Todas las tablas", -1), layouts().map((L, i) => tab(L.name, i))),
      h("button", { class: "pg-add", id: "mdl-add-layout", title: tr("Nuevo diseño"), "aria-label": tr("Nuevo diseño"), onclick: () => {
        layouts().push({ name: tr("Diseño ") + (layouts().length + 1), tables: S.model.tables.map((t) => t.name), pos: JSON.parse(JSON.stringify(M().pos || {})) });
        save(); S.mdlLayout = layouts().length - 1; S.mz = null; render();
      } }, ico("plus", 13)));
  }

  /* ---------- context menu ---------- */
  function menu(x, y, items) {
    document.querySelectorAll(".mdl-menu").forEach((m) => m.remove());
    const m = h("div", { class: "mdl-menu", role: "menu" }, items.map(([label, fn, dis, ic]) => h("button", { role: "menuitem", disabled: !!dis || !fn, class: ic ? "mi-ic" : "", onclick: () => { m.remove(); fn(); } }, ic ? ico(ic, 14) : null, tr(label))));
    document.body.append(m);
    m.style.left = Math.min(x, innerWidth - m.offsetWidth - 4) + "px"; m.style.top = Math.min(y, innerHeight - m.offsetHeight - 4) + "px";
    setTimeout(() => document.addEventListener("mousedown", function off(e) { if (!m.contains(e.target)) { m.remove(); document.removeEventListener("mousedown", off); } }), 0);
  }
  const changed = () => { renderFields(); render(); };
  function tableMenu(x, y, name) {
    const ti = info("tables", name), L = curLayout();
    menu(x, y, [ // medido en Desktop 2.158 (pq2/p_cardctx.png); iconos como en el menú contextual de Desktop
      ["Agregar tablas relacionadas", null, 0, "relations"], ["Nueva medida", null, 0, "calc"], ["Nueva columna", null, 0, "newcol"], ["Actualizar", null, 0, "refresh"], ["Editar consulta", null, 0, "qadv"],
      [tr("Administrar relaciones"), () => manage(), 0, "relations"], [tr("Actualización incremental"), null, 0, "refresh"], [tr("Administrar agregaciones"), null, 0, "qagg"], [tr("Seleccionar columnas"), () => select({ k: "table", t: name }), 0, "table"], [tr("Seleccionar medidas"), null, 0, "calc"],
      ["Eliminar del modelo", () => removeFromModel(name, () => deleteTable(name)), 0, "trash"],
      [ti.hidden ? tr("Mostrar en la vista de informes") : tr("Ocultar en la vista de informes"), () => { setMeta("tables", name, { hidden: !ti.hidden }); changed(); }, 0, ti.hidden ? "eye" : "eyeoff"],
      ["Mostrar todos", () => { (S.model.tables || []).forEach((t) => setMeta("tables", t.name, { hidden: false })); changed(); }, 0, "table"],
      ["Contraer todo", () => collapseAll(true), 0, "caretUp"], ["Expandir todo", () => collapseAll(false), 0, "chevD"],
      [ti.date ? "Quitar marca de tabla de fechas" : tr("Marcar como tabla de fechas"), () => (ti.date ? unmarkDate(name).then(changed) : markDate(name)), 0, "cal"],
      ...(L ? [[tr("Quitar de este diseño"), () => { L.tables = L.tables.filter((x) => x !== name); save(); render(); }, 0, "minus"]] : []),
      ["Propiedades", () => select({ k: "table", t: name }), 0, "qprops"],
    ]);
  }
  function collapseAll(v) { shown().forEach((t) => setMeta("tables", t.name, { collapsed: v })); changed(); }
  const SENS_NOTE = tr("La IA no recibe sus valores ni los de columnas con el mismo nombre o derivadas de ella. No protege el archivo de origen, el informe guardado ni lo escrito a mano en títulos, filtros o fórmulas.");
  const isSens = (id) => (S.model.sensitive || []).includes(id.toLowerCase());
  async function setSensitive(id, on) {
    // solo la marca de esta columna, en un único guardado: las de otras columnas son del usuario
    const model = await setMeta("cols", id, { sensitive: on });
    if (!model) return;
    S.model.sensitive = model.sensitive; renderAll();
    if (on) toast(tr("«{0}» marcada como sensible. {1} Guarda el proyecto para conservar la marca.", id, SENS_NOTE));
    else toast(isSens(id) ? `«${id}» sigue siendo sensible: otra columna marcada la cubre (mismo nombre o derivada).` : `«${id}» ya no está marcada como sensible.`);
  }
  // Marcas cuya columna ya no existe (renombrada o borrada): siguen ocultando por nombre y solo se quitan desde aquí.
  function orphanMarks() {
    const have = new Set(S.model.tables.flatMap((t) => t.columns.map((c) => `${t.name}[${c.name}]`.toLowerCase())));
    return Object.entries((S.model.meta && S.model.meta.cols) || {}).filter(([k, v]) => v.sensitive && !have.has(k.toLowerCase())).map(([k]) => k);
  }
  const orphanList = () => orphanMarks().map((id) => h("p", { class: "pr-note pr-orphan" }, tr("Marca de una columna que ya no existe: {0} ", id),
    h("button", { type: "button", "data-orphan": id, onclick: () => setSensitive(id, false) }, tr("Quitar marca"))));
  const sensTag = () => h("span", { class: "sens", title: tr("Columna sensible. ") + SENS_NOTE }, "Sensible");
  function colMenu(x, y, t, c, k) {
    const key = k === "col" ? "cols" : "measures", id = k === "col" ? `${t}[${c}]` : c, hid = info(key, id).hidden;
    const sens = k === "col" && isSens(id);
    menu(x, y, [[hid ? tr("Mostrar en la vista de informes") : tr("Ocultar en la vista de informes"), () => { setMeta(key, id, { hidden: !hid }); changed(); }, 0, hid ? "eye" : "eyeoff"], ...(k === "col" ? [[sens ? "Quitar marca de sensible" : "Marcar como sensible", () => { setSensitive(id, !sens); }]] : []), ["Propiedades", () => select({ k, t, c }), 0, "qprops"],
      ["Cambiar nombre", () => askRename(k === "col" ? { kind: "column", table: t, column: c } : { kind: "measure", name: c }), k === "col" && colFixed(t), "abc"],
      ["Eliminar del modelo", () => removeFromModel(c, k === "col" ? () => deleteColumn(t, c) : async () => { S.model = await api("DELETE", "/api/measures?name=" + encodeURIComponent(c)); renderAll(); }), k === "col" && colFixed(t), "trash"]]);
  }

  /* ---------- selection / properties pane ---------- */
  function selRel(i) { // in place, so a double click on the same line still reaches it
    sel = { k: "rel", i }; S.mdlSel = null; const r = S.model.relationships[i];
    vp().querySelectorAll(".rel").forEach((g) => g.classList.toggle("sel", +g.dataset.i === i));
    vp().querySelectorAll(".mc-r").forEach((x) => x.classList.toggle("hot", x.dataset.k === "col" && [r.from, r.to].some((e) => e[0] === x.dataset.t && e[1] === x.dataset.c)));
    vp().querySelectorAll(".mcard.sel").forEach((x) => x.classList.remove("sel")); renderProps();
  }
  function select(s) {
    sel = s; S.mdlSel = (s && s.t) || null;
    render();
    if (S.view === "model" && s?.k === "col") {
      MST.tab = "Herramientas de columna";
      setMenu(S.view);
    }
  }
  const sw = (id, on, onchange) => h("label", { class: "sw" }, h("input", { type: "checkbox", id, checked: on, onchange: (e) => { e.target.parentNode.lastChild.textContent = e.target.checked ? tr("Sí") : "No"; onchange(e.target.checked); } }), h("span", { class: "sl" }), h("span", {}, on ? tr("Sí") : "No"));
  const field = (label, el) => h("div", { class: "pr-f" }, h("label", { class: "pr-l" }, label), el);
  const section = (title, ...kids) => h("details", { class: "pr-s", open: true }, h("summary", {}, title), h("div", { class: "pr-b" }, kids));
  const desc = (key, id, text) => field(tr("Descripción"), h("textarea", { class: "pr-desc", id: "pr-desc", rows: 2, "aria-label": tr("Descripción"), onchange: (e) => setMeta(key, id, { desc: e.target.value }) }, text));
  const FORMATS = [["", "General"], ["int", tr("Número entero")], ["dec", tr("Número decimal")], ["cur", "Moneda"], ["pct", "Porcentaje"]];
  const TYPES_ES = { number: tr("Número decimal"), int64: tr("Número entero"), decimal: tr("Número decimal"), currency: tr("Número decimal fijo"), percentage: "Porcentaje", date: "Fecha", datetime: tr("Fecha/hora"), time: "Hora", datetimezone: tr("Fecha/hora/zona horaria"), text: "Texto", bool: tr("Verdadero/falso"), measure: "Medida" };
  const NUM_T = new Set(["number", "int64", "decimal", "currency", "percentage", "measure"]);
  function fmtSection(key, id, type) {
    const f = info(key, id).fmt || {};
    const dec = h("input", { type: "number", min: 0, max: 10, id: "pr-dec", "aria-label": tr("Posiciones decimales"), value: f.d ?? 2, onchange: () => { const t = $("#pr-fmt").value; setMeta(key, id, { fmt: t ? { t, d: +dec.value } : undefined }); renderCanvas(); } });
    const num = NUM_T.has(type);
    return section("Formato", field("Tipo de datos", h("input", { value: TYPES_ES[type] || type, readonly: true, "aria-label": tr("Tipo de datos") })),
      num ? field("Formato", h("select", { id: "pr-fmt", "aria-label": tr("Formato"), onchange: (e) => { setMeta(key, id, { fmt: e.target.value ? { t: e.target.value, d: +dec.value } : undefined }); renderCanvas(); } }, FORMATS.map(([v, l]) => h("option", { value: v, selected: (f.t || "") === v }, tr(l))))) : null,
      num ? field(tr("Posiciones decimales"), dec) : null,
      num ? field(tr("Cadena de formato"), h("input", { id: "pr-fstr", "aria-label": tr("Cadena de formato"), placeholder: "#,0.00;(#,0.00)", value: f.s || "", onchange: (e) => { setMeta(key, id, { fmt: e.target.value.trim() ? { s: e.target.value.trim() } : undefined }); renderCanvas(); } })) : null);
  }
  function renderProps() {
    const b = $("#propbody"); if (!b) return;
    const rels = S.model.relationships;
    if (!sel) { // medido en Desktop 2.158 (pq2/o_model.png): sección «Tarjetas» con tres interruptores
      const cf = cards();
      const sw = (k, label) => h("div", { class: "pr-sw" }, h("div", {}, label), h("label", {}, h("input", { type: "checkbox", checked: cf[k], onchange: (e) => { cf[k] = e.target.checked; e.target.nextSibling.textContent = cf[k] ? tr("Sí") : "No"; saveReport(); render(); } }), h("span", {}, cf[k] ? tr("Sí") : "No")));
      b.replaceChildren(section(tr("Tarjetas"), sw("db", tr("Mostrar base de datos en el encabezado cuando sea aplicable")), sw("rel", tr("Mostrar campos relacionados cuando la tarjeta se contrae")), sw("pin", tr("Anclar campos relacionados a la parte superior de la tarjeta")))); return;
    }
    if (sel.k === "rel") {
      const r = rels[sel.i]; if (!r) { sel = null; return renderProps(); }
      relPane(b, r);
      return;
    }
    const t = tableOf(sel.t); if (!t) { sel = null; return renderProps(); }
    if (sel.k === "table") {
      const ti = info("tables", t.name), nrel = rels.filter((r) => r.from[0] === t.name || r.to[0] === t.name).length;
      b.replaceChildren(section("General", field("Nombre", h("input", { value: t.name, readonly: true, "aria-label": tr("Nombre de la tabla") })), desc("tables", t.name, ti.desc || ""),
        field(tr("Oculta en la vista de informes"), sw("pr-hid", !!ti.hidden, (v) => { setMeta("tables", t.name, { hidden: v }); changed(); })),
        field(tr("Tabla de fechas"), h("div", { class: "row0" }, h("span", {}, ti.date ? `Sí (${ti.date})` : "No"), h("button", { id: "pr-date", onclick: () => (ti.date ? unmarkDate(t.name).then(changed) : markDate(t.name)) }, ti.date ? tr("Quitar marca") : tr("Marcar como tabla de fechas")))),
        MET.synField("tables", t.name, "", tr("Sinónimos"))),
      section("Avanzadas", window.DQ ? field("Modo de almacenamiento", DQ.select(t.name)) : null, h("p", {}, `${nloc(t.rows)} filas · ${t.columns.length} columnas · ${nrel} relaciones`), ti.expr ? h("pre", { class: "pr-code", innerHTML: daxHtml(ti.expr) }) : null));
      return;
    }
    if (sel.k === "col") {
      const c = t.columns.find((x) => x.name === sel.c); if (!c) { sel = null; return renderProps(); }
      const id = `${t.name}[${c.name}]`, ci = info("cols", id);
      b.replaceChildren(section("General", field("Nombre", h("input", { value: c.name, readonly: true, "aria-label": tr("Nombre de la columna") })), field("Tabla", h("input", { value: t.name, readonly: true })), desc("cols", id, ci.desc || ""),
        MET.synField("cols", id, `${t.name}|${c.name}`, tr("Sinónimos")), MET.folderField("column", t.name, c.name, ci.folder),
        field(tr("Oculta en la vista de informes"), sw("pr-hid", !!ci.hidden, (v) => { setMeta("cols", id, { hidden: v }); changed(); })),
        field(tr("Columna sensible (no enviar a la IA)"), sw("pr-sens", isSens(id), (v) => setSensitive(id, v))), h("p", { class: "pr-note" }, SENS_NOTE), orphanList()),
      fmtSection("cols", id, c.dtype || c.type),
      section("Avanzadas",
        MET.catField(t.name, c.name, c.type, ci.cat),
        field("Ordenar por columna", h("select", { id: "pr-sortby", "aria-label": tr("Ordenar por columna"), onchange: (e) => colSortBy(t.name, c.name, e.target.value) }, [h("option", { value: "" }, "Ninguna"), ...t.columns.filter((x) => x.name !== c.name).map((x) => h("option", { value: x.name, selected: x.name === ci.sortby }, x.name))])),
        field("Resumir por", h("select", { id: "pr-summ", "aria-label": tr("Resumir por"), onchange: (e) => colSummarize(t.name, c.name, e.target.value) }, SUMM_OPTS.map(([v, l]) => h("option", { value: v, selected: (ci.summarize || "") === v }, l))))),
      ci.expr ? section(tr("Expresión DAX"), h("pre", { class: "pr-code", innerHTML: daxHtml(ci.expr) })) : null);
      return;
    }
    const m = S.model.measures.find((x) => x.name === sel.c); if (!m) { sel = null; return renderProps(); }
    const mi = info("measures", m.name);
    b.replaceChildren(section("General", field("Nombre", h("input", { value: m.name, readonly: true, "aria-label": tr("Nombre de la medida") })), field("Tabla principal", h("input", { value: m.home, readonly: true })), desc("measures", m.name, mi.desc || ""),
      MET.synField("measures", m.name, `|${m.name}`, tr("Sinónimos")), MET.folderField("measure", "", m.name, mi.folder),
      field(tr("Oculta en la vista de informes"), sw("pr-hid", !!mi.hidden, (v) => { setMeta("measures", m.name, { hidden: v }); changed(); }))),
    fmtSection("measures", m.name, "measure"), section(tr("Expresión DAX"), h("pre", { class: "pr-code", innerHTML: daxHtml(m.expression) }), h("button", { id: "pr-edit-meas", onclick: () => editMeasure(m.name) }, tr("Editar en la barra de fórmulas"))));
  }

  /* ---------- relationships: properties pane, edit dialog, manage dialog, delete ---------- */
  // crea (rel = null) o modifica una relación y guarda sus datos de editor (cardinalidad, filtro de seguridad en ambas direcciones)
  async function commitRel(rel, from, to, card, active, both, sec) {
    if (card === "one-many") { [from, to] = [to, from]; card = "many-one"; }
    both = both || card === "one-one";
    const old = rel && bucket("rels")[relKey(rel)];
    if (rel) delete bucket("rels")[relKey(rel)];
    try { S.model = await api(rel ? "PUT" : "POST", "/api/relationships", { ...(rel ? { i: rel.i } : {}), from, to, active, both }); }
    catch (e) { if (old) bucket("rels")[relKey(rel)] = old; throw e; }
    const nr = S.model.relationships.find((x) => relKey(x) === relKey({ from, to })) || S.model.relationships[S.model.relationships.length - 1];
    bucket("rels")[relKey(nr)] = { card, ...(sec && both ? { sec: true } : {}) }; save();
    return nr;
  }
  // panel Propiedades > Relación, igual que Desktop 2.158 (pq2/p_linectx.png)
  function relPane(b, r) {
    const ri = bucket("rels")[relKey(r)] || {}, card0 = cardOf(r);
    const st = { t: [r.from[0], r.to[0]], c: [r.from[1], r.to[1]], card: card0, act: r.active, dir: r.both || card0 === "one-one" ? "both" : "single", sec: !!ri.sec };
    let dirty = false;
    const err = h("div", { class: "md-err", id: "pr-rel-err" });
    const apply = h("button", { id: "pr-rel-apply", class: "pr-apply", disabled: true, onclick: async () => {
      if (st.t[0] === st.t[1]) { err.textContent = "Elige dos tablas distintas."; return; }
      try {
        const nr = await commitRel(r, [st.t[0], st.c[0]], [st.t[1], st.c[1]], st.card, st.act, st.dir === "both", st.sec);
        sel = { k: "rel", i: nr.i }; renderAll(); toast(tr("Relación actualizada"));
      } catch (e) { err.textContent = e.message; }
    } }, "Aplicar cambios");
    const touch = () => { dirty = true; apply.disabled = false; err.textContent = ""; };
    const opt = (list, cur) => list.map(([v, l]) => h("option", { value: v, selected: v === cur }, l));
    const tsel = (k) => h("select", { id: "pr-rel-t" + k, "aria-label": tr("Tabla"), onchange: (e) => { st.t[k] = e.target.value; st.c[k] = tableOf(st.t[k]).columns[0]?.name; touch(); draw(); } }, opt(S.model.tables.map((x) => [x.name, x.name]), st.t[k]));
    const csel = (k) => h("select", { id: "pr-rel-c" + k, "aria-label": tr("Columna"), onchange: (e) => { st.c[k] = e.target.value; touch(); } }, opt((tableOf(st.t[k])?.columns || []).map((x) => [x.name, x.name]), st.c[k]));
    const pair = (k) => h("div", { class: "pr-2" }, field("Tabla", tsel(k)), field("Columna", csel(k)));
    const swt = (id, on, dis, fn) => { const l = sw(id, on, fn); l.querySelector("input").disabled = dis; return l; };
    function draw() {
      const one = st.card === "one-one";
      b.replaceChildren(section("Relación", pair(0),
        field("Cardinality", h("select", { id: "pr-rel-card", "aria-label": tr("Cardinality"), onchange: (e) => { st.card = e.target.value; if (st.card === "one-one") st.dir = "both"; touch(); draw(); } },
          opt([["many-one", tr("Varios a uno (*:1)")], ["one-many", tr("Uno a varios (1:*)")], ["one-one", tr("Uno a uno (1:1)")], ["many-many", tr("Varios a varios (*:*)")]], st.card))),
        pair(1),
        field(tr("Activar esta relación"), swt("pr-rel-act", st.act, false, (v) => { st.act = v; touch(); })),
        field(tr("Dirección de filtro cruzado"), h("select", { id: "pr-rel-dir", "aria-label": tr("Dirección de filtro cruzado"), disabled: one, onchange: (e) => { st.dir = e.target.value; if (st.dir !== "both") st.sec = false; touch(); draw(); } }, opt([["single", "Único"], ["both", "Ambos"]], st.dir))),
        field(tr("Aplicar filtro de seguridad en ambas direcciones"), swt("pr-rel-sec", st.sec && st.dir === "both", st.dir !== "both", (v) => { st.sec = v; touch(); })),
        h("div", { class: "pr-ap" }, apply), err));
    }
    draw();
  }
  async function delRel(i) {
    if (!await DLG.confirm(tr("¿Eliminar esta relación?"), { ok: "Eliminar", danger: true })) return;
    const r = S.model.relationships[i]; delete bucket("rels")[relKey(r)];
    S.model = await api("DELETE", "/api/relationships?i=" + i); sel = null; save(); renderAll();
  }
  const modal = (title, body, foot, cls = "") => {
    document.querySelectorAll(".mdl-modal").forEach((x) => x.remove());
    const m = h("div", { class: "mdl-modal", role: "dialog", "aria-modal": "true", "aria-label": title }, h("div", { class: "md-box " + cls }, h("div", { class: "md-h" }, h("b", {}, title), h("button", { class: "md-x", "aria-label": tr("Cerrar"), onclick: () => m.remove() }, ico("xmark", 14))), h("div", { class: "md-b" }, body), h("div", { class: "md-f" }, foot)));
    m.addEventListener("keydown", (e) => { if (e.key === "Escape") m.remove(); });
    document.body.append(m); return m;
  };
  const previews = {};
  async function preview(name) { return (previews[name] ||= await api("GET", "/api/table?limit=5&name=" + encodeURIComponent(name))); }
  // spec: { i } to edit, or { from:[t,c], to:[t,c] } to create
  async function relDialog(spec, back) {
    let kept = false; // aceptado o eliminado: no se vuelve al administrador
    const rel = spec.i != null ? S.model.relationships[spec.i] : null;
    const st = { t: [rel ? rel.from[0] : spec.from[0], rel ? rel.to[0] : spec.to[0]], c: [rel ? rel.from[1] : spec.from[1], rel ? rel.to[1] : spec.to[1]] };
    const card0 = rel ? cardOf(rel) : "many-one";
    const err = h("div", { class: "md-err", id: "rel-err" });
    const panels = [0, 1].map(() => h("div", { class: "rd-p" }));
    async function paint(k) {
      const t = tableOf(st.t[k]); if (!t) return;
      if (!t.columns.some((c) => c.name === st.c[k])) st.c[k] = t.columns[0] && t.columns[0].name;
      const pv = await preview(st.t[k]);
      panels[k].replaceChildren(h("select", { class: "rd-t", "aria-label": k ? "Tabla 2" : "Tabla 1", onchange: (e) => { st.t[k] = e.target.value; paint(k); } }, S.model.tables.map((x) => h("option", { value: x.name, selected: x.name === st.t[k] }, x.name))),
        h("div", { class: "rd-g" }, h("table", { class: "grid" }, h("thead", {}, h("tr", {}, pv.columns.map((c) => h("th", { class: c === st.c[k] ? "on" : "", "data-c": c, onclick: () => { st.c[k] = c; paint(k); } }, c)))),
          h("tbody", {}, pv.rows.map((row) => h("tr", {}, row.map((x, j) => h("td", { class: (pv.columns[j] === st.c[k] ? "on " : "") + (typeof x === "number" ? "num" : "") }, x === null ? "" : typeof x === "number" ? fmt(x) : String(x)))))))));
    }
    await Promise.all([paint(0), paint(1)]);
    const cardSel = h("select", { id: "rel-card", "aria-label": tr("Cardinalidad") }, [["many-one", tr("Varios a uno (*:1)")], ["one-one", tr("Uno a uno (1:1)")], ["one-many", tr("Uno a varios (1:*)")], ["many-many", tr("Varios a varios (*:*)")]].map(([v, l]) => h("option", { value: v, selected: v === card0 }, l)));
    const dirSel = h("select", { id: "rel-dir", "aria-label": tr("Dirección del filtro cruzado") }, [["single", tr("Única")], ["both", tr("Ambas")]].map(([v, l]) => h("option", { value: v, selected: (rel && rel.both ? "both" : "single") === v }, l)));
    const act = h("input", { type: "checkbox", id: "rel-act", checked: rel ? rel.active : true });
    cardSel.onchange = () => { if (cardSel.value === "one-one") dirSel.value = "both"; };
    const ok = h("button", { class: "primary", id: "rel-ok", onclick: async () => {
      const from = [st.t[0], st.c[0]], to = [st.t[1], st.c[1]];
      if (from[0] === to[0]) { err.textContent = "Elige dos tablas distintas."; return; }
      try {
        const nr = await commitRel(rel, from, to, cardSel.value, act.checked, dirSel.value === "both", rel && (bucket("rels")[relKey(rel)] || {}).sec);
        kept = true; m.remove(); sel = { k: "rel", i: nr.i }; renderAll(); toast(rel ? tr("Relación actualizada") : tr("Relación creada"));
      } catch (e) { err.textContent = e.message; }
    } }, tr("Aceptar"));
    const m = modal(rel ? tr("Editar relación") : tr("Crear relación"), [h("p", { class: "muted" }, tr("Elige las tablas y haz clic en el encabezado de la columna que las relaciona.")), h("div", { class: "rd-ps" }, panels),
      h("div", { class: "rd-o" }, field(tr("Cardinalidad"), cardSel), field(tr("Dirección del filtro cruzado"), dirSel), h("label", { class: "rd-a" }, act, tr("Activar esta relación"))), err],
    [rel ? h("button", { class: "danger", id: "rel-del2", onclick: async () => { kept = true; m.remove(); await delRel(rel.i); } }, tr("Eliminar")) : null, h("span", { class: "sp" }), ok, h("button", { id: "rel-cancel", onclick: () => m.remove() }, tr("Cancelar"))], "wide");
    if (back) { // Cancelar, Escape o ✕ vuelven a quien abrió el diálogo
      const mo = new MutationObserver(() => {
        if (m.isConnected) return;
        mo.disconnect();
        if (!kept) setTimeout(() => { if (!document.querySelector(".mdl-modal")) back(); }, 0); // tras el Escape global
      });
      mo.observe(document.body, { childList: true });
    }
    return m;
  }
  function manage() {
    let pick = null;
    const list = h("div", { class: "rd-list" });
    const draw = () => {
      const rs = S.model.relationships;
      list.replaceChildren(h("table", { class: "grid rd-tab" }, h("thead", {}, h("tr", {}, [tr("Activa"), tr("De: tabla (columna)"), tr("Hacia: tabla (columna)"), tr("Cardinalidad"), tr("Filtro")].map((x) => h("th", {}, x)))),
        h("tbody", {}, rs.length ? rs.map((r) => h("tr", { "data-i": r.i, class: pick === r.i ? "on" : "", onclick: () => { pick = r.i; draw(); }, ondblclick: () => { m.remove(); relDialog({ i: r.i }, manage); } },
          h("td", {}, r.active ? ico("chk", 12) : ""), h("td", {}, `${r.from[0]} (${r.from[1]})`), h("td", {}, `${r.to[0]} (${r.to[1]})`), h("td", {}, { "many-one": "*:1", "one-one": "1:1", "many-many": "*:*" }[cardOf(r)]), h("td", {}, r.both ? tr("Ambas") : tr("Única")))) : [h("tr", {}, h("td", { colspan: 5, class: "muted" }, tr("Sin relaciones.")))])));
    };
    const m = modal(tr("Administrar relaciones"), list, [h("button", { class: "primary", id: "rel-new", onclick: () => { m.remove(); const [a, b] = S.model.tables; if (a && b) relDialog({ from: [a.name, a.columns[0] && a.columns[0].name], to: [b.name, b.columns[0] && b.columns[0].name] }, manage); } }, tr("Nueva relación…")),
      h("button", { id: "rel-edit", onclick: () => { if (pick != null) { m.remove(); relDialog({ i: pick }, manage); } } }, tr("Editar…")), h("button", { id: "rel-del", onclick: async () => { if (pick != null) { m.remove(); await delRel(pick); } } }, tr("Eliminar")), h("span", { class: "sp" }), h("button", { id: "rel-close", onclick: () => m.remove() }, tr("Cerrar"))], "wide");
    draw();
  }

  /* ---------- date table ---------- */
  function markDate(name) {
    const t = tableOf(name), dates = t.columns.filter((c) => c.type === "date");
    if (!dates.length) return toast(tr("«{0}» no tiene columnas de fecha", name), true);
    const pick = h("select", { id: "date-col", "aria-label": tr("Columna de fecha") }, dates.map((c) => h("option", { value: c.name }, c.name)));
    const err = h("div", { class: "md-err", id: "date-err" });
    const m = modal(tr("Marcar como tabla de fechas"), [h("p", {}, tr("Elige la columna de fecha de «{0}». Debe tener valores únicos y sin vacíos.", name)), pick, err],
      [h("span", { class: "sp" }), h("button", { class: "primary", id: "date-ok", onclick: async () => {
        try {
          const r = await api("GET", `/api/table?limit=1000000&name=${encodeURIComponent(name)}`), k = r.columns.indexOf(pick.value), vals = r.rows.map((x) => x[k]);
          if (vals.some((v) => v === null || v === "")) throw new Error(tr("La columna contiene valores vacíos."));
          if (new Set(vals).size !== vals.length) throw new Error(tr("La columna contiene fechas duplicadas."));
          S.model = await api("POST", "/api/datetable", { table: name, column: pick.value }); m.remove(); changed(); toast(tr("«{0}» marcada como tabla de fechas", name));
        } catch (e) { err.textContent = e.message; }
      } }, tr("Aceptar")), h("button", { onclick: () => m.remove() }, tr("Cancelar"))]);
  }

  /* ---------- pointer interaction ---------- */
  function pan(e) {
    e.preventDefault(); if (sel) { sel = null; S.mdlSel = null; render(); }
    if (S.mz == null) S.mz = cam.z;
    const sx = e.clientX, sy = e.clientY, p0 = [...S.mpan], v = vp(); v.classList.add("panning");
    const mv = (m) => { S.mpan = [p0[0] + m.clientX - sx, p0[1] + m.clientY - sy]; applyCam(false); };
    const up = () => { v.classList.remove("panning"); removeEventListener("mousemove", mv); removeEventListener("mouseup", up); };
    addEventListener("mousemove", mv); addEventListener("mouseup", up);
  }
  function cardDrag(e, name) {
    e.preventDefault();
    const p = pos(name), p0 = [...p], sx = e.clientX, sy = e.clientY, el = $(`.mcard[data-t="${CSS.escape(name)}"]`, vp());
    let moved = false;
    const mv = (m) => {
      const dx = (m.clientX - sx) / cam.z, dy = (m.clientY - sy) / cam.z;
      if (!moved && Math.hypot(dx, dy) < 3) return;
      moved = true; p[0] = Math.round(p0[0] + dx); p[1] = Math.round(p0[1] + dy);
      el.style.left = p[0] + "px"; el.style.top = p[1] + "px"; drawLines();
    };
    const up = () => { removeEventListener("mousemove", mv); removeEventListener("mouseup", up); if (moved) { save(); applyCam(false); } else select({ k: "table", t: name }); };
    addEventListener("mousemove", mv); addEventListener("mouseup", up);
  }
  function rowDrag(e, row) {
    e.preventDefault();
    const t = row.dataset.t, c = row.dataset.c, sx = e.clientX, sy = e.clientY;
    let tmp = null, started = false, target = null;
    const clear = () => vp().querySelectorAll(".mc-r.drop").forEach((x) => x.classList.remove("drop"));
    const mv = (m) => {
      if (!started && Math.hypot(m.clientX - sx, m.clientY - sy) < 5) return;
      if (!started) { started = true; tmp = svg("path", { class: "rtmp" }); $(".mlines", vp()).append(tmp); vp().classList.add("linking"); }
      const a = rectOf(t), [wx, wy] = toWorld(m.clientX, m.clientY), ay = anchorY(a, c), ax = wx > a.x + a.w / 2 ? a.x + a.w : a.x;
      tmp.setAttribute("d", `M${ax} ${ay} L${wx} ${wy}`);
      const over = document.elementFromPoint(m.clientX, m.clientY);
      const r2 = over && over.closest ? over.closest(".mc-r.col") : null;
      clear(); target = r2 && r2.dataset.t !== t ? r2 : null; if (target) target.classList.add("drop");
    };
    const up = () => {
      removeEventListener("mousemove", mv); removeEventListener("mouseup", up); vp().classList.remove("linking");
      if (!started) return select({ k: "col", t, c });
      if (tmp) tmp.remove();
      clear();
      if (target) relDialog({ from: [t, c], to: [target.dataset.t, target.dataset.c] });
    };
    addEventListener("mousemove", mv); addEventListener("mouseup", up);
  }
  function wire() {
    const v = vp();
    v.addEventListener("mousedown", (e) => {
      if (e.button !== 0 || e.target.closest(".mc-m, .mc-c")) return;
      const head = e.target.closest(".mc-h"), row = e.target.closest(".mc-r"), hit = e.target.closest(".rhit");
      if (head) return cardDrag(e, head.closest(".mcard").dataset.t);
      if (row && row.dataset.k === "col") return rowDrag(e, row);
      if (row) { select({ k: "meas", t: row.dataset.t, c: row.dataset.c }); return; }
      if (hit) { selRel(+hit.dataset.i); return; }
      pan(e);
    });
    // línea al pasar el ratón: verde, y resalta las columnas clave en las tarjetas (Desktop 2.158, pq2/p_hover.png)
    const hov = (i) => {
      v.querySelectorAll(".rel.hov, .mc-r.hov").forEach((x) => x.classList.remove("hov"));
      const r = i != null && S.model.relationships[i]; if (!r) return;
      v.querySelectorAll(`.rel[data-i="${i}"]`).forEach((x) => x.classList.add("hov"));
      v.querySelectorAll(".mc-r.col").forEach((x) => { if ([r.from, r.to].some((e) => e[0] === x.dataset.t && e[1] === x.dataset.c)) x.classList.add("hov"); });
    };
    v.addEventListener("mouseover", (e) => { const hit = e.target.closest && e.target.closest(".rhit"); if (hit) hov(+hit.dataset.i); });
    v.addEventListener("mouseout", (e) => { if (e.target.closest && e.target.closest(".rhit")) hov(null); });
    v.addEventListener("dblclick", (e) => { const hit = e.target.closest(".rhit"); if (hit) relDialog({ i: +hit.dataset.i }); });
    v.addEventListener("click", (e) => { const cc = e.target.closest(".mc-c"); if (cc) { setMeta("tables", cc.dataset.t, { collapsed: !isCollapsed(cc.dataset.t) }); render(); return; }
      const mm = e.target.closest(".mc-m"); if (mm) { const r = mm.getBoundingClientRect(); tableMenu(r.left, r.bottom, mm.dataset.t); } });
    v.addEventListener("contextmenu", (e) => {
      const row = e.target.closest(".mc-r"), card = e.target.closest(".mcard"), rl = e.target.closest(".rel");
      if (rl && !row && !card) { e.preventDefault(); const ri = +rl.dataset.i; menu(e.clientX, e.clientY, [["Eliminar", () => delRel(ri), 0, "trash"], ["Propiedades", () => selRel(ri), 0, "qprops"]]); return; } // medido: p_linectx.png
      if (row) { e.preventDefault(); colMenu(e.clientX, e.clientY, row.dataset.t, row.dataset.c, row.dataset.k); } else if (card) { e.preventDefault(); tableMenu(e.clientX, e.clientY, card.dataset.t); }
    });
    v.addEventListener("wheel", (e) => {
      e.preventDefault();
      if (!S.mpan) return;
      if (S.mz == null) S.mz = cam.z;
      if (e.ctrlKey) {
        const r = v.getBoundingClientRect(), z0 = cam.z, z1 = clampZ(z0 * (e.deltaY < 0 ? 1.1 : 1 / 1.1)), px = e.clientX - r.left, py = e.clientY - r.top;
        S.mpan = [px - (px - S.mpan[0]) * (z1 / z0), py - (py - S.mpan[1]) * (z1 / z0)]; S.mz = z1; applyCam(false);
      } else { S.mpan = [S.mpan[0] - (e.shiftKey ? e.deltaY : e.deltaX), S.mpan[1] - (e.shiftKey ? 0 : e.deltaY)]; applyCam(false); }
    }, { passive: false });
    document.addEventListener("keydown", (e) => {
      if (S.view !== "model" || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
      if (e.key === "Delete" && sel && sel.k === "rel") delRel(sel.i);
    });
  }

  /* ---------- measure formats in visuals ---------- */
  function applyFmt(v, f) {
    const d = f.d ?? 2;
    if (f.t === "int") return nloc(Math.round(v));
    if (f.t === "dec") return nloc(v, { minimumFractionDigits: d, maximumFractionDigits: d });
    if (f.t === "cur") return PBIFMT.visual(v, "Currency", visualCulture(), 1, d); // la moneda también es la de Windows
    if (f.t === "pct") return nloc(v * 100, { minimumFractionDigits: d, maximumFractionDigits: d }) + " %";
    return null;
  }
  const _fmt = window.fmt;
  window.fmt = function (v, label = "") {
    const f = typeof v === "number" && info("measures", label).fmt;
    if (!f && typeof v === "number" && typeof modelFmtString === "function") { // formato de columna en agregaciones implícitas (Suma/Promedio/…)
      const s = modelFmtString(label);
      if (s) { try { return PBIFMT.format(v, String(s), visualCulture()); } catch (e) { /* cadena inválida: formato por defecto */ } }
    }
    return (f && applyFmt(v, f)) || _fmt(v, label);
  };

  /* ---------- hide in report view (Data pane) ---------- */
  const _renderFields = window.renderFields;
  window.renderFields = function () {
    _renderFields.apply(this, arguments);
    if (!S.model || S.dtab === "model") return;
    const report = S.view === "report";
    for (const el of [...document.querySelectorAll("#fieldtree .tbl")]) {
      const tn = $(".thead", el).textContent.trim(), isMeas = !!el.querySelector(".field.measure");
      if (autoDates(tn)) { el.remove(); continue; }
      if (!isMeas && info("tables", tn).hidden) { if (report) { el.remove(); continue; } el.classList.add("mhid"); }
      for (const f of [...el.querySelectorAll(".field")]) {
        const nm = $(".fname", f).textContent, hid = isMeas ? info("measures", nm).hidden : info("cols", `${tn}[${nm}]`).hidden;
        if (hid && report) f.remove(); else if (hid) { f.classList.add("mhid"); $(".fname", f).after(eyeOff()); }
      }
      if (report && !el.querySelector(".field")) el.remove();
    }
  };

  /* ---------- wiring ---------- */
  window.renderModel = render;
  window.mdlTab = () => {};
  ACT.relations = () => { setView("model"); manage(); };
  ACT.markdate = () => { const t = S.view === "data" ? S.dataTable : S.mdlSel; if (t) markDate(t); else toast(tr("Selecciona una tabla"), true); };
  document.addEventListener("DOMContentLoaded", () => {
    wire();
    $("#fieldtree").addEventListener("dblclick", (e) => { // in the model view a double click on a table adds it to the current layout
      const th = e.target.closest(".thead"), L = curLayout(), nm = th && th.textContent.trim();
      if (S.view === "model" && th && L && !L.tables.includes(nm)) { L.tables.push(nm); save(); render(); }
    });
    document.addEventListener("binam:view", (e) => { if (e.detail === "model") { S.mz = null; render(); } });
  });
  return { shown, render, setMeta, setSensitive, isSens, sensTag, renameMeta, relDialog, manage, markDate, select, drawLines, applyFmt, get sel() { return sel; } };
})();

/* ---------- panel Datos como Desktop (notes/53 fila 8-9): las medidas viven dentro de su tabla, no en un grupo «Medidas» aparte ----------
   Se ejecuta después de los envoltorios anteriores (ocultar en la vista de informe, etc.), que aún ven el grupo global; los de params/hier/meta
   cargan después y trabajan sobre las tablas ya agrupadas. Las medidas sin tabla de inicio conocida se quedan en «Medidas». */
(() => {
  const rf = window.renderFields;
  const seen = new Set(); // las tablas con medidas empiezan abiertas (como el grupo «Medidas» de antes); después manda lo que haga el usuario
  window.renderFields = function () {
    if (S.model && S.dtab !== "model") for (const m of S.model.measures) if (!S.report?.pbi?.legacyLayout && m.home && !seen.has(m.home)) { seen.add(m.home); open.add(m.home); }
    rf.apply(this, arguments);
    if (!S.model || S.dtab === "model") return;
    const box = document.querySelector("#fieldtree"); if (!box) return;
    const head = (el) => el.querySelector(":scope > .thead");
    const grp = [...box.children].find((el) => el.classList.contains("tbl") && el.hasAttribute("data-measures") && el.querySelectorAll(".field").length && ![...el.querySelectorAll(".field")].some((f) => !f.classList.contains("measure")));
    if (!grp) return;
    const q = ($("#fieldsearch")?.value || "").toLowerCase();
    const byName = () => new Map([...box.children].filter((el) => el.classList.contains("tbl") && el !== grp).map((el) => [head(el).textContent.trim(), el]));
    const names = S.model.tables.map((t) => t.name);
    for (const f of [...grp.querySelectorAll(".field")]) {
      const nm = f.querySelector(".fname").textContent, m = S.model.measures.find((x) => x.name === nm), home = m && m.home;
      if (!home || !names.includes(home)) continue;
      let t = byName().get(home);
      if (!t) { // tabla solo de medidas (o sin columnas que casen con la búsqueda): se crea el grupo
        const el = h("div", { class: "tbl" + (open.has(home) || q ? " open" : "") + (S.fieldSel === home ? " cur" : "") },
          h("div", { class: "thead", onclick: () => { open.has(home) ? open.delete(home) : open.add(home); S.fieldSel = home; box.querySelectorAll(".tbl.cur").forEach((x) => x.classList.remove("cur")); el.classList.add("cur"); el.classList.toggle("open"); } },
            h("span", { class: "arrow" }, ico("chevR", 12)), ico("calc", 16), home), h("div", { class: "cols" }));
        const after = names.slice(names.indexOf(home) + 1).map((n) => byName().get(n)).find(Boolean);
        after ? after.before(el) : box.append(el); t = el;
      }
      const cols = t.querySelector(":scope > .cols"), firstCol = cols.querySelector(".field:not(.measure)");
      firstCol ? firstCol.before(f) : cols.append(f);
    }
    if (!grp.querySelector(".field")) grp.remove();
    if (!q && S.report?.pbi?.legacyLayout) {
      const onlyMeasures = [...box.children].filter(el => el.querySelector(".measure") && !el.querySelector(".field:not(.measure)"));
      box.prepend(...onlyMeasures);
    }
  };
})();
