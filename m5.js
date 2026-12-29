"use strict";
/* Binam Data M5: filters pane (visual / page / report), drill, show-as-table, page tooltips, edit interactions, bookmarks + selection pane,
   conditional formatting, undo/redo, command palette, PDF export. Loaded after viz.js; app.js/charts.js/viz.js call into window.M5 at run time. */
(() => {
  const HIER = new Set([...CARTESIAN, "scatter", "ribbon", "waterfall", "pie", "donut", "funnel", "treemap"]);
  const strip = () => JSON.stringify(S.report, REPORT_REPLACER);
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const same = (f, t, c) => f.table === t && f.column === c;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const icon = (d, n = 14) => { const e = svg("svg", { viewBox: "0 0 24 24", width: n, height: n, fill: "none", stroke: "currentColor", "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round" }); e.innerHTML = d; return e; };
  const IC = { eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', lock: '<rect x="5" y="11" width="14" height="9"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', erase: '<path d="M4 16 13 5l7 6-8 9H7z"/><path d="M9 20h11"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', chev: '<path d="m9 6 6 6-6 6"/>' };
  const M = { open: new Set() };
  window.M5 = M;

  /* ================= filters ================= */
  const OPS = {
    text: [["contains", "contiene"], ["ncontains", tr("no contiene")], ["starts", tr("empieza por")], ["nstarts", tr("no empieza por")], ["ends", tr("termina con")], ["nends", tr("no termina con")], ["eq", "es"], ["ne", tr("no es")], ["blank", tr("está en blanco")], ["nblank", tr("no está en blanco")]],
    number: [["lt", tr("es menor que")], ["le", tr("es menor o igual que")], ["gt", tr("es mayor que")], ["ge", tr("es mayor o igual que")], ["eq", "es"], ["ne", tr("no es")], ["blank", tr("está en blanco")], ["nblank", tr("no está en blanco")]],
    date: [["gt", tr("está después de")], ["ge", tr("está en o después de")], ["lt", tr("está antes de")], ["le", tr("está en o antes de")], ["eq", "es"], ["ne", tr("no es")], ["blank", tr("está en blanco")], ["nblank", tr("no está en blanco")]],
  };
  const opsOf = (ty) => OPS[ty] || OPS.text;
  const opName = (ty, op) => (opsOf(ty).find((x) => x[0] === op) || [0, op])[1];
  const UNITS_ES = [["days", tr("días")], ["weeks", "semanas"], ["rollingMonths", "meses"], ["months", "meses (calendario)"], ["years", tr("años")]];
  const CURRENT_ES = { days: "hoy", weeks: "esta semana", rollingMonths: "este mes", months: "este mes (calendario)", years: tr("este año") };
  const REL_ES = { last: tr("en los últimos"), this: "es este", next: tr("en los siguientes") };
  const iso = (d) => d.toISOString().slice(0, 10);
  const utc = (y, m, d) => new Date(Date.UTC(y, m, d));
  function relRange(rel, now = new Date()) {
    const t = utc(now.getFullYear(), now.getMonth(), now.getDate()), n = Math.max(1, +rel.n || 1), u = rel.unit === "rollingMonths" ? "months" : rel.unit;
    const start = (d) => (u === "days" ? d : u === "weeks" ? utc(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - ((d.getUTCDay() + 6) % 7)) : u === "months" ? utc(d.getUTCFullYear(), d.getUTCMonth(), 1) : utc(d.getUTCFullYear(), 0, 1));
    const add = (d, k) => (u === "days" ? utc(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + k) : u === "weeks" ? utc(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 7 * k) : u === "months" ? utc(d.getUTCFullYear(), d.getUTCMonth() + k, 1) : utc(d.getUTCFullYear() + k, 0, 1));
    const day = (d, k) => utc(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + k), s = start(t);
    if (rel.unit === "rollingMonths" && rel.mode !== "this") {
      const offset = rel.mode === "next" ? n : -n;
      const endOfMonth = utc(t.getUTCFullYear(), t.getUTCMonth() + offset + 1, 0);
      const shifted = utc(endOfMonth.getUTCFullYear(), endOfMonth.getUTCMonth(), Math.min(t.getUTCDate(), endOfMonth.getUTCDate()));
      return rel.mode === "next" ? [iso(day(t, 1)), iso(shifted)] : [iso(shifted), iso(t)];
    }
    if (rel.mode === "this") return [iso(s), iso(day(add(s, 1), -1))];
    if (rel.mode === "next") return [iso(add(s, 1)), iso(day(add(s, n + 1), -1))];
    return [iso(add(s, -n)), iso(day(s, -1))];
  }
  function toQ(f) {
    if (!f || !f.table || !f.column) return null;
    const k = f.kind || "basic", b = { table: f.table, column: f.column };
    if (k === "adv") return f.conds && f.conds.length ? { ...b, kind: "adv", conds: f.conds, logic: f.logic || "and" } : null;
    if (k === "topn") return f.by ? { ...b, kind: "topn", n: +f.n || 5, dir: f.dir || "top", by: f.by } : null;
    if (k === "rel") { if (!f.rel) return null; const [a, z] = relRange(f.rel); return { ...b, kind: "adv", logic: "and", conds: [{ op: "ge", value: a }, { op: "lt", value: iso(new Date(Date.parse(z) + 864e5)) }] }; }
    return f.values && f.values.length ? { ...b, values: f.values } : null;
  }
  const hasHier = (v) => HIER.has(v.type) && (v.fields.groups || []).length > 1;
  const lvl = (v) => Math.min((v.drill && v.drill.level) || 0, Math.max(0, (v.fields.groups || []).length - 1));
  M.dg = (v, list) => (!HIER.has(v.type) || list.length < 2 ? list : v.drill && v.drill.exp ? list.slice(0, lvl(v) + 1) : list.slice(lvl(v)));
  M.nG = (v) => (hasHier(v) && v.drill && v.drill.exp ? lvl(v) + 1 : 1);
  M.hasHier = hasHier; M.ht = (v) => HIER.has(v.type);
  M.curG =(v) => v.fields.groups[hasHier(v) ? lvl(v) : 0];
  function drillF(v) {
    if (!hasHier(v) || !v.drill || v.drill.exp) return [];
    const g = v.fields.groups, out = [];
    for (let i = 0; i < lvl(v); i++) if (v.drill.path && v.drill.path[i] != null) out.push({ table: g[i].table, column: g[i].column, values: [v.drill.path[i]] });
    return out;
  }
  M.qf = (v, pg) => [...(S.report.filters || []), ...(pg.filters || []), ...(v.filters || []), ...(v._extra || [])].map(toQ).filter(Boolean).concat(valueF(v), drillF(v));
  /* Filtro por el valor de un campo del visual («Total Ventas es mayor que 100», notes/68 R52): deja los elementos de la agrupación que cumplen.
     Solo con una columna de agrupación; con ninguna o con varias la tarjeta se ve pero no se edita. */
  const valueItems = (v) => { const seen = new Set(); return ["values", "x", "y", "size", "y2", "target"].flatMap((k) => v.fields[k] || []).filter((f) => (f.type === "measure" || f.type === "agg") && !seen.has(valueKey(f)) && seen.add(valueKey(f))); };
  const valueKey = (f) => (f.type === "measure" ? f.name : `${aggLabel(f.agg)} de ${f.column}`);
  function groupCols(v) {
    const g = v.fields.groups || [], shown = v.type === "table" || v.type === "matrix" ? g : M.dg(v, g).slice(0, M.nG(v)), cols = new Map();
    for (const f of [...shown, ...(v.fields.series || [])]) if (f.table && f.column) cols.set(f.table + "." + f.column, f);
    return [...cols.values()];
  }
  function valueF(v) {
    const g = groupCols(v); if (g.length !== 1) return [];
    const items = valueItems(v);
    return (v.mfilters || []).filter((m) => m.conds?.length && items.some((f) => valueKey(f) === m.key)).map((m) => ({ table: g[0].table, column: g[0].column, kind: "meas", by: specOf([items.find((f) => valueKey(f) === m.key)])[0], conds: m.conds, logic: m.logic || "and" }));
  }
  M.merge = (v, r) => {
    if (!(hasHier(v) && v.drill && v.drill.exp)) return r;
    const k = lvl(v) + 1;
    return { ...r, columns: [r.columns.slice(0, k).join(" · "), ...r.columns.slice(k)], rows: r.rows.map((x) => [x.slice(0, k).map(bl).join(" · "), ...x.slice(k)]) };
  };

  /* ----- drill ----- */
  const redo = () => { saveReport(); renderCanvas(); };
  const dr = (v) => (v.drill = v.drill || { level: 0, path: [], mode: false, exp: false });
  M.click = (v, val) => {
    if (!(hasHier(v) && v.drill && v.drill.mode && !v.drill.exp && lvl(v) < v.fields.groups.length - 1)) return false;
    const d = dr(v); d.path[d.level] = val; d.level++; redo(); return true;
  };
  const drillAct = {
    up: (v) => { const d = dr(v); if (d.exp) { d.level--; if (d.level <= 0) { d.level = 0; d.exp = false; } } else if (d.level > 0) { d.level--; d.path.length = d.level; } },
    mode: (v) => { const d = dr(v); d.mode = !d.mode; },
    next: (v) => { const d = dr(v); if (d.level < v.fields.groups.length - 1) { d.path[d.level] = null; d.level++; } },
    expand: (v) => { const d = dr(v); if (d.level < v.fields.groups.length - 1) { d.exp = true; d.level++; } },
    table: (v) => { v._asTable = !v._asTable; IX.focusId = v._asTable ? v.id : null; }, // modo de enfoque con la gráfica arriba y la tabla debajo (notes/68 R85)
  };
  M.drill = (v, a) => { drillAct[a](v); redo(); };

  M.plain = (v, body, r) => {
    v._names = [];
    body.append(h("table", { class: "grid", style: "font-size:12px" }, h("thead", {}, h("tr", {}, r.columns.map((c) => h("th", {}, c)))), h("tbody", {}, r.rows.map((row) => h("tr", {}, row.map((x, i) => h("td", { class: typeof x === "number" ? "num" : "" }, fv(v, x, r.columns[i]))))))));
  };

  /* ----- toolbar and edit-interactions overlay on each visual ----- */
  const tbtn = (t, label, txt, on) => h("button", { class: "vt2" + (on ? " on" : ""), "data-t": t, "data-tip": label, "aria-label": label }, txt);
  M.decorate = (el, v) => {
    el.querySelectorAll(".vtools,.vint").forEach((x) => x.remove());
    const d = v.drill || {}, bar = h("div", { class: "vtools" });
    if (HIER.has(v.type) && (hasHier(v) || !v.pbi?.visualType)) { // las 4 flechas siempre (Desktop); desactivadas si no hay jerarquía
      const hh = hasHier(v), arr = [tbtn("up", "Resumir", ico("caretUp", 11), false), tbtn("mode", tr("Haga clic para activar Explorar en profundidad."), ico("caret", 11), d.mode), tbtn("next", tr("Ir al siguiente nivel de la jerarquía"), ico("dn", 11), false), tbtn("expand", tr("Expandir todo un nivel en la jerarquía"), ico("dd", 11), d.exp)];
      arr.forEach((b) => { if (!hh) { b.disabled = true; } }); bar.append(...arr);
    }
    if (CHART_TYPES.has(v.type) && !["card", "gauge", "kpi"].includes(v.type) || v._asTable) bar.append(tbtn("table", "Mostrar como tabla", ico("table", 11), v._asTable));
    if (bar.children.length) { bar.addEventListener("click", (e) => { const b = e.target.closest("[data-t]"); if (b) { e.stopPropagation(); M.drill(v, b.dataset.t); } }); el.append(bar); }
    if (S.editInt && S.sel && S.sel !== v.id) {
      const src = visual(S.sel); if (!src) return;
      const cur = (src.interactions && src.interactions.to && src.interactions.to[v.id]) || (v.interactions && v.interactions.mode) || "highlight";
      el.append(h("div", { class: "vint", onmousedown: (e) => e.stopPropagation() }, [["filter", "Filtrar", ico("caret", 10)], ["highlight", "Resaltar", ico("hl", 11)], ["none", "Ninguno", ico("blk", 11)]].filter(([m]) => m !== "highlight" || HL_TYPES.has(v.type)).map(([m, n, g]) => h("button", { class: "vi2" + (cur === m ? " on" : ""), "data-m": m, title: n, "aria-label": n, onclick: (e) => { e.stopPropagation(); src.interactions = src.interactions || {}; src.interactions.to = { ...src.interactions.to, [v.id]: m }; saveReport(); renderCanvas(); } }, g))));
    }
  };
  const redecor = () => document.querySelectorAll("#canvas .visual").forEach((el) => { const v = visual(el.dataset.id); if (v) M.decorate(el, v); });
  Object.assign(ACT, { editint: () => { S.editInt = !S.editInt; document.body.classList.toggle("editint", S.editInt); redecor(); toast(S.editInt ? tr("Editar interacciones: selecciona un visual y elige filtrar, resaltar o ninguno en los demás") : tr("Edición de interacciones desactivada")); } });

  /* ----- page tooltips ----- */
  M.pageTip = (e, v, pgid, head) => {
    const pg = S.report.pages.find((p) => p.id === pgid);
    if (!pg || !pg.visuals.length) return false;
    const g = M.curG(v), extra = g ? [{ table: g.table, column: g.column, values: [head === bl(null) ? null : colType(g.table, g.column) === "number" ? +head : head] }] : [];
    const box = h("div", { class: "tippage" }), n = Math.min(3, pg.visuals.length), hh = Math.floor(230 / n);
    const items = pg.visuals.slice(0, n).map((x) => { const body = h("div", { class: "vb chart", style: `width:340px;height:${hh}px` }); box.append(h("div", { class: "tp-v", "data-type": x.type }, body)); return [{ ...x, _extra: extra, _pg: pg }, body]; });
    TIP.showNode(e, box);
    items.forEach(([x, body]) => drawVisual(x, body, S.tick));
    return true;
  };
  M.pageFmt = () => { const p = page(); return h("div", { class: "m5fmt" }, h("div", { class: "ft2" }, tr("Información de la página")), h("label", { class: "chk" }, h("input", { type: "checkbox", "data-fmt": "page.tooltip", checked: !!p.tooltip, onchange: (e) => { p.tooltip = e.target.checked; saveReport(); } }), tr("Permitir el uso como información sobre herramientas"))); };

  /* ----- conditional formatting ----- */
  const CF_KINDS = [["bars", "Barras de datos"], ["scale", "Escala de colores"], ["rules", "Reglas"]];
  const RULE_OPS = [[">", ">"], [">=", "≥"], ["<", "<"], ["<=", "≤"], ["=", "="], ["!=", "≠"]];
  const ruleHit = (op, x, y) => ({ ">": x > y, ">=": x >= y, "<": x < y, "<=": x <= y, "=": x === y, "!=": x !== y })[op];
  const lerp = (a, b, t) => { const p = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), A = p(a), B = p(b); return "#" + A.map((x, i) => Math.round(x + (B[i] - x) * t).toString(16).padStart(2, "0")).join(""); };
  function cfCols(v) { return [...(v.fields.values || []).map((f) => (f.type === "measure" ? f.name : `${aggLabel(f.agg)} de ${f.column}`))]; }
  /* Formato condicional según el cuadro de Desktop 2.159 (notes/32): Estilo (Degradado/Reglas/Valor de campo), Aplicar a, campo base, valores vacíos, Mínimo/Máximo (Valor más bajo/alto o Personalizado), color medio;
     barras: dirección, barra positiva/negativa, eje, solo la barra; iconos: diseño, alineación, estilo y reglas Porcentaje/Número. cf.target = bg|font|bars|icons|url (cf.kind antiguo «bars» = target bars). */
  const CF_TARGETS = [["bg", "Color de fondo"], ["font", "Color de fuente"], ["bars", "Barras de datos"], ["icons", "Iconos"], ["url", "URL web"], ["color", "Color de datos"]];
  /* reglas de texto y de fecha (F4a; no medidas en Desktop: se implementa lo documentado públicamente) y formato condicional en gráficos (target «color» = relleno de barras/columnas/sectores, marcadores de línea) */
  const TXT_OPS = [["contains", "contiene"], ["ncontains", tr("no contiene")], ["begins", tr("comienza con")], ["ends", tr("termina con")], ["is", "es"], ["isnot", tr("no es")], ["blank", tr("está en blanco")], ["notblank", tr("no está en blanco")]];
  const isTxtOp = (op) => TXT_OPS.some((o) => o[0] === op);
  const dnum = (s) => { const t = Date.parse(s); return isNaN(t) ? null : t; };
  const textHit = (u, x) => {
    const s = x == null ? "" : String(x).toLowerCase(), q = String(u.value ?? "").toLowerCase();
    return ({ contains: q !== "" && s.includes(q), ncontains: !s.includes(q), begins: s.startsWith(q), ends: s.endsWith(q), is: s === q, isnot: s !== q, blank: s === "", notblank: s !== "" })[u.op] === true;
  };
  const dateHit = (u, x) => { const a = dnum(x), t1 = dnum(u.value); if (a == null || t1 == null || !ruleHit(u.op, a, t1)) return false; if (u.op2 == null || u.op2 === "") return true; const t2 = dnum(u.value2); return t2 != null && ruleHit(u.op2, a, t2); };
  const isChartCf = (v) => v.type in (typeof CARTCFG !== "undefined" ? CARTCFG : {}) || ["pie", "donut", "funnel", "treemap"].includes(v.type);
  const cfName = (f) => (f.type === "measure" ? f.name : f.agg ? `${aggLabel(f.agg)} de ${f.column}` : f.column);
  const CF_STYLES = [["scale", "Degradado"], ["rules", "Reglas"], ["field", "Valor de campo"]];
  const ICON_SETS = { shapes: ["#d64550", "#f2a60c", "#3da35d"], flags: ["#d64550", "#f2a60c", "#3da35d"] };
  const ICON_GLYPH = ["◆", "▲", "●"];
  const CF_ICO = { "◆": "dia", "▲": "tri", "●": "dot" }; // glifos persistidos en v.cf -> iconos svg al pintar
  const cfTarget = (c) => c.target || (c.kind === "bars" ? "bars" : "bg");
  const cfStyle = (c) => (c.kind === "bars" || c.kind === "icons" ? (c.style || "rules") : c.kind);
  const cfBound = (c, nums, which) => { const m = c[which + "Mode"] === "custom" && c[which] !== "" && c[which] != null && !isNaN(+c[which]); return m ? +c[which] : which === "min" ? Math.min(...nums) : Math.max(...nums); };
  function cfPaint(c, x, nums, row, r) {
    const t = cfTarget(c), st = cfStyle(c), lo = nums.length ? cfBound(c, nums, "min") : 0, hi = nums.length ? cfBound(c, nums, "max") : 0;
    if (typeof x === "string" || (x == null && (c.rules || []).some((u) => isTxtOp(u.op)))) { // texto o fecha: solo Reglas o Valor de campo
      if (st === "field") return cfPaint({ ...c, kind: "field" }, 0, [0], row, r);
      if (st !== "rules" || t === "bars") return null;
      for (const u of c.rules || []) if (u.type === "date" ? dateHit(u, x) : isTxtOp(u.op) ? textHit(u, x) : false) return t === "icons" ? { icon: u.icon || "●", color: u.color } : { color: u.color };
      return null;
    }
    if (x == null) { if (c.empty === "none") return null; x = 0; }
    const pctOf = (y) => (hi === lo ? 100 : ((y - lo) / (hi - lo)) * 100);
    if (t === "bars") { const base = Math.min(lo, 0), span = (Math.max(hi, 0) - base) || 1, p = Math.max(0, Math.min(100, ((x - base) / span) * 100)); return { bar: p, color: x < 0 && c.neg ? c.neg : c.color || "#2f80ed", dir: c.dir, only: c.only }; }
    let col = null;
    if (st === "scale") { const tt = Math.max(0, Math.min(1, (x - lo) / ((hi - lo) || 1))); col = c.cmid ? (tt < 0.5 ? lerp(c.c1 || "#ffffff", c.cmid, tt * 2) : lerp(c.cmid, c.c2 || "#2f80ed", (tt - 0.5) * 2)) : lerp(c.c1 || "#ffffff", c.c2 || "#2f80ed", tt); }
    else if (st === "field") { const v = r && row != null && r.columns.indexOf(c.basis || c.col) >= 0 ? r.rows[row][r.columns.indexOf(c.basis || c.col)] : null; col = typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : null; }
    else { const rl = c.rules || []; for (const u of rl) { if (u.type === "date" || isTxtOp(u.op)) continue; const y = u.unit === "pct" ? lo + (hi - lo) * (+u.value / 100) : +u.value; if (ruleHit(u.op, x, y) && (u.op2 == null || ruleHit(u.op2, x, u.unit2 === "pct" ? lo + (hi - lo) * (+u.value2 / 100) : +u.value2))) { col = u.color; if (t === "icons") return { icon: u.icon || "●", color: u.color }; break; } } }
    return col ? { color: col } : null;
  }
  const cfIconRules = () => [{ op: ">=", value: 0, unit: "pct", unit2: "pct", op2: "<", value2: 33, color: ICON_SETS.shapes[0], icon: ICON_GLYPH[0] }, { op: ">=", value: 33, unit: "pct", unit2: "pct", op2: "<", value2: 67, color: ICON_SETS.shapes[1], icon: ICON_GLYPH[1] }, { op: ">=", value: 67, unit: "pct", unit2: "pct", op2: "<=", value2: 100, color: ICON_SETS.shapes[2], icon: ICON_GLYPH[2] }];
  /* gráficos: pinta por categoría el relleno de las marcas con data-cat (columnas, barras, sectores, embudo, mapa de árbol) y los marcadores de línea.
     Sin campo de leyenda: con series una marca no es un punto de un solo campo (no medido). */
  function cfChart(v, body, r, c) {
    if (cfTarget(c) !== "color" || (v.fields.series || []).length) return;
    const j = r.columns.indexOf(c.col); if (j < 0) return;
    const nums = r.rows.map((x) => x[j]).filter((x) => typeof x === "number"), byCat = new Map(r.rows.map((x, i) => [String(x[0]), i]));
    const paint = (i) => { const x = r.rows[i][j]; return cfPaint(c, typeof x === "number" ? x : null, nums, i, r); };
    body.querySelectorAll("[data-cat]").forEach((el) => {
      if (el.classList.contains("band") || el.dataset.cf) return;
      const i = byCat.get(el.dataset.cat); if (i == null) return;
      const pt = paint(i); if (!pt || !pt.color) return;
      el.setAttribute("fill", pt.color); el.dataset.cf = pt.color; el.classList.add("cf-chart");
    });
    const pts = [...body.querySelectorAll("circle.pt")], idx = r.rows.map((x, i) => i).filter((i) => typeof r.rows[i][j] === "number");
    if (pts.length && pts.length === idx.length) pts.forEach((el, k) => { const pt = paint(idx[k]); if (pt && pt.color) { el.setAttribute("fill", pt.color); el.dataset.cf = pt.color; el.classList.add("cf-chart"); } });
  }
  M.after = (v, body, r) => {
    for (const c of v.cf || []) {
      if (c.fx) continue; // fx del título: lo aplica titleFx
      const t = cfTarget(c);
      if (isChartCf(v)) { cfChart(v, body, r, c); continue; }
      if (v.type === "card") { const t = c.target || "font", e = body.querySelector(".card-val"), x = r.rows[0] && r.rows[0][0]; if (e && typeof x === "number") { const pt = cfPaint(c, x, [x], 0, r); if (pt && pt.color && t === "font") e.style.color = pt.color; else if (pt && pt.color && t === "bg") { e.style.background = pt.color; e.style.color = inkOn(pt.color); } else if (pt && pt.icon) e.prepend(h("span", { class: "cf-ico", style: `color:${pt.color};margin-right:4px` }, ico(CF_ICO[pt.icon] || "dot", 12))); } continue; }
      if ((v.type !== "table" && v.type !== "matrix") || (v.type === "matrix" && (v.fields.series || []).length)) continue;
      const j = r.columns.indexOf(c.col); if (j < 0) continue;
      const nums = r.rows.map((x) => x[j]).filter((x) => typeof x === "number");
      body.querySelectorAll("tbody tr").forEach((tr, i) => {
        const x = r.rows[i] && r.rows[i][j], td = tr.children[j], txt = (c.rules || []).some((u) => isTxtOp(u.op) || u.type === "date");
        if (!td || (typeof x !== "number" && typeof x !== "string" && !(x == null && (c.empty !== "none" || txt)))) return;
        const pt = cfPaint(c, typeof x === "number" || typeof x === "string" ? x : null, nums, i, r); if (!pt) return;
        if (pt.bar != null) { td.style.background = `linear-gradient(${pt.dir === "rtl" ? 270 : 90}deg, ${pt.color} ${pt.bar}%, transparent ${pt.bar}%)`; td.classList.add("cf-bar"); if (pt.only) td.style.color = "transparent"; }
        else if (pt.icon) { td.prepend(h("span", { class: "cf-ico", style: `color:${pt.color};margin-right:4px` }, ico(CF_ICO[pt.icon] || "dot", 12))); td.classList.add("cf-icon"); }
        else if (t === "font") { td.style.color = pt.color; td.classList.add("cf-font"); }
        else { td.style.background = pt.color; td.style.color = inkOn(pt.color); td.classList.add(cfStyle(c) === "scale" ? "cf-scale" : "cf-rule"); }
      });
    }
  };
  /* cuadro «<Destino> - <campo>» del menú del campo (Valores): mismos campos que Desktop */
  M.cfDialog = async (v, f, target) => {
    const name = cfName(f), list = (v.cf = v.cf || []);
    let c = list.find((x) => x.col === name && cfTarget(x) === target);
    const tl = CF_TARGETS.find((x) => x[0] === target)[1], iso = target === "icons", bars = target === "bars";
    const rows = [...(bars || iso ? [] : [{ k: "style", label: tr("Estilo de formato"), type: "select", value: c ? cfStyle(c) : "scale", options: CF_STYLES }]), { k: "empty", label: tr("Valores vacíos"), type: "select", value: c?.empty || "zero", options: [["zero", "Como cero"], ["none", "Sin formato"]] },
      ...(bars || !iso ? [{ k: "min", label: tr("Mínimo (vacío = valor más bajo)"), value: c?.minMode === "custom" ? c.min : "" }, { k: "max", label: tr("Máximo (vacío = valor más alto)"), value: c?.maxMode === "custom" ? c.max : "" }] : []),
      ...(bars ? [{ k: "color", label: tr("Barra positiva"), value: c?.color || "#2f80ed" }, { k: "neg", label: tr("Barra negativa"), value: c?.neg || "#d64550" }] : iso ? [] : [{ k: "c1", label: tr("Color del mínimo"), value: c?.c1 || "#ffffff" }, { k: "cmid", label: tr("Color medio (vacío = ninguno)"), value: c?.cmid || "" }, { k: "c2", label: tr("Color del máximo"), value: c?.c2 || "#2f80ed" }])];
    const r = await IX.ask(`${tl} - ${name}`, rows); if (!r) return;
    const e = c || (list.push(c = { col: name, rules: [] }), c);
    e.target = target; e.kind = bars ? "bars" : iso ? "icons" : r.style; e.empty = r.empty;
    if ("min" in r) { e.minMode = r.min === "" ? "auto" : "custom"; e.min = r.min === "" ? "" : +r.min; e.maxMode = r.max === "" ? "auto" : "custom"; e.max = r.max === "" ? "" : +r.max; }
    if (bars) { e.color = r.color; e.neg = r.neg; } else if (!iso) { e.c1 = r.c1; e.c2 = r.c2; e.cmid = r.cmid; if (e.kind === "rules" && !e.rules.length) e.rules.push({ op: ">", value: 0, color: "#f2994a" }); }
    else if (!(e.rules || []).some((u) => u.icon)) e.rules = cfIconRules();
    saveReport(); redrawVisual(v); renderViz();
  };
  /* reglas de texto o de fecha sobre una columna (cuadro propio: no medido). Una regla por cuadro; el color se aplica a fondo o fuente según el destino. */
  M.cfRuleDialog = async (v, f, target) => {
    const name = cfName(f), list = (v.cf = v.cf || []), tl = (CF_TARGETS.find((x) => x[0] === target) || CF_TARGETS[0])[1];
    const r = await IX.ask(`${tl} - ${name} (texto o fecha)`, [{ k: "type", label: tr("Tipo de regla"), type: "select", value: "text", options: [["text", "Texto"], ["date", "Fecha"]] },
      { k: "op", label: tr("Si el valor (texto: contiene…; fecha: >, ≥, <, ≤, =, ≠)"), type: "select", value: "contains", options: [...TXT_OPS, ...RULE_OPS] }, { k: "value", label: tr("Valor (fecha: AAAA-MM-DD)"), value: "" },
      { k: "op2", label: tr("y (solo fecha, opcional)"), type: "select", value: "", options: [["", "(ninguno)"], ...RULE_OPS] }, { k: "value2", label: tr("Segundo valor (fecha)"), value: "" }, { k: "color", label: tr("Entonces el color"), value: "#f2994a" }]);
    if (!r) return;
    const u = { type: r.type, op: r.op, value: r.value, color: r.color }; if (r.type === "date" && r.op2) { u.op2 = r.op2; u.value2 = r.value2; }
    const old = list.find((x) => x.col === name && cfTarget(x) === target && x.kind === "rules");
    if (old) old.rules.push(u); else list.push({ col: name, kind: "rules", target, empty: "none", rules: [u] });
    saveReport(); redrawVisual(v); renderViz();
  };
  /* menú del campo: formato condicional en gráficos (Color de datos) y reglas de texto/fecha en tablas y matrices */
  document.addEventListener("contextmenu", (e) => {
    const chip = e.target.closest && e.target.closest("#vizpane .chip"); if (!chip) return;
    const well = chip.closest(".well"), v = visual(S.sel); if (!well || !v) return;
    const f = (v.fields[well.dataset.well] || [])[[...well.querySelectorAll(".chip")].indexOf(chip)]; if (!f) return;
    setTimeout(() => {
      const m = document.querySelector(".ix-menu"); if (!m) return;
      const redo = () => { saveReport(); redrawVisual(v); renderViz(); }, add = (t, fn) => m.append(h("button", { role: "menuitem", "data-cf-item": "", onclick: () => { IX.closeMenu(); fn(); } }, t));
      if (well.dataset.well === "values" && isChartCf(v)) { m.append(h("hr")); add(tr("Formato condicional: Color de datos"), () => M.cfDialog(v, f, "color")); if ((v.cf || []).some((c) => cfTarget(c) === "color")) add(tr("Quitar el formato condicional"), () => { v.cf = v.cf.filter((c) => cfTarget(c) !== "color"); redo(); }); }
      else if ((v.type === "table" || v.type === "matrix") && ["values", "groups"].includes(well.dataset.well)) { m.append(h("hr")); [["bg", "Color de fondo"], ["font", "Color de fuente"]].forEach(([k, t]) => add(`Formato condicional por texto o fecha: ${t}`, () => M.cfRuleDialog(v, f, k))); }
      IX.fit && IX.fit(m);
    }, 20);
  });
  /* ---- fx de las propiedades del título (Desktop 2.159, notes/33 §2) ----
     Texto del título: solo «Valor de campo» (título dinámico = valor del campo/medida). Color del texto y Color de fondo del título: Degradado | Reglas | Valor de campo,
     con el mismo motor que el formato condicional (entradas de v.cf con fx = "color"|"bg"; las tablas las ignoran). Valor base = valor escalar del campo con los filtros del visual;
     Mínimo/Máximo automáticos valen ese mismo valor (usa Personalizado para un degradado útil). Estilos de Reglas: una regla (operador, valor, color). No medido: vista previa, «Agregar un color medio» exacto, otras propiedades con fx. */
  const fxSpec = (s) => (s.kind === "measure" ? { name: s.name } : colType(s.table, s.column) === "number" ? { agg: "SUM", table: s.table, column: s.column, label: s.column } : null);
  async function fxValue(v, s) {
    const sp = fxSpec(s), q = sp ? { groups: [], measures: [sp], filters: filtersFor(v), limit: 1 } : { groups: [[s.table, s.column]], measures: [], filters: filtersFor(v), limit: 1 };
    const r = await api("POST", "/api/query", q); return r.rows && r.rows[0] ? r.rows[0][0] : null;
  }
  const fxKey = (s) => (s.kind === "measure" ? "m:" + s.name : "c:" + s.table + "|" + s.column), fxLabel = (s) => (s.kind === "measure" ? s.name : s.table + "[" + s.column + "]");
  const fxParse = (k) => (k.startsWith("m:") ? { kind: "measure", name: k.slice(2) } : { kind: "column", table: k.slice(2).split("|")[0], column: k.slice(2).split("|").slice(1).join("|") });
  function fxFields(v) {
    const mine = [...(v.fields.values || []).filter((f) => f.type === "measure" || f.column).map((f) => (f.type === "measure" ? { kind: "measure", name: f.name } : { kind: "column", table: f.table, column: f.column })), ...(v.fields.groups || []).map((f) => ({ kind: "column", table: f.table, column: f.column }))];
    const all = [...S.model.measures.map((m) => ({ kind: "measure", name: m.name })), ...S.model.tables.flatMap((t) => t.columns.map((c) => ({ kind: "column", table: t.name, column: c.name })))];
    const seen = new Set(), out = [["", ""]];
    for (const s of mine) if (!seen.has(fxKey(s))) { seen.add(fxKey(s)); out.push([fxKey(s), tr("Datos de este objeto visual · ") + fxLabel(s)]); }
    for (const s of all) if (!seen.has(fxKey(s))) { seen.add(fxKey(s)); out.push([fxKey(s), fxLabel(s)]); }
    return out;
  }
  const fxCf = (v, w) => (v.cf || []).find((c) => c.fx === w);
  M.fxActive = (v, w) => (w === "text" ? !!(v.format && v.format.title && v.format.title.fx && v.format.title.fx.text) : !!fxCf(v, w));
  M.fxBtn = (v, w) => h("button", { class: "fxb" + (M.fxActive(v, w) ? " on" : ""), "data-fx": w, title: tr("Formato condicional (fx)"), "aria-label": "fx: " + tr(({ text: "Texto del título", color: "Color del texto", bg: "Color de fondo del título" })[w]), onclick: () => M.fxDialog(v, w) }, "fx");
  M.fxDialog = async (v, w) => {
    const nm = { text: "Texto del título", color: "Color del texto", bg: tr("Color de fondo del título") }[w], title = `${nm} - Título - Título`, fields = fxFields(v);
    const t = (v.format = v.format || {}).title = { ...(v.format && v.format.title) }, cur = fxCf(v, w);
    const done = () => { saveReport(); renderViz(); const el = document.querySelector(`.visual[data-id="${v.id}"]`); if (el) styleVisual(el, v); };
    if (w === "text") {
      const r = await IX.ask(title, [{ k: "style", label: tr("Estilo de formato"), type: "select", value: "field", options: [["field", "Valor de campo"]] }, { k: "field", label: tr("¿En qué campo debemos basar esto?"), type: "select", value: t.fx && t.fx.text ? fxKey(t.fx.text) : "", options: fields }]);
      if (!r) return;
      if (!r.field) { if (t.fx) { delete t.fx.text; } } else t.fx = { ...t.fx, text: fxParse(r.field) };
      return done();
    }
    const base = cur ? cur.base : null, has = (o) => cur && cur[o] != null ? cur[o] : "";
    const r = await IX.ask(title, [{ k: "style", label: tr("Estilo de formato"), type: "select", value: cur ? cur.kind : "scale", options: CF_STYLES }, { k: "field", label: tr("¿En qué campo debemos basar esto?"), type: "select", value: base ? fxKey(base) : (fields[1] || [""])[0], options: fields },
      { k: "empty", label: tr("Valores vacíos"), type: "select", value: cur?.empty || "zero", options: [["zero", "Como cero"], ["none", "Sin formato"]] }, { k: "min", label: tr("Mínimo (vacío = valor más bajo)"), value: cur?.minMode === "custom" ? cur.min : "" }, { k: "max", label: tr("Máximo (vacío = valor más alto)"), value: cur?.maxMode === "custom" ? cur.max : "" },
      { k: "c1", label: tr("Degradado: color del mínimo"), value: cur?.c1 || "#ffffff" }, { k: "cmid", label: tr("Degradado: color medio (vacío = ninguno)"), value: cur?.cmid || "" }, { k: "c2", label: tr("Degradado: color del máximo"), value: cur?.c2 || "#2f80ed" },
      { k: "op", label: tr("Reglas: si el valor es"), type: "select", value: cur?.rules?.[0]?.op || ">", options: RULE_OPS }, { k: "rv", label: tr("Reglas: valor"), value: cur?.rules?.[0]?.value ?? 0 }, { k: "rc", label: tr("Reglas: color"), value: cur?.rules?.[0]?.color || "#f2994a" }]);
    if (!r) return;
    v.cf = (v.cf || []).filter((c) => c.fx !== w);
    if (r.field) {
      const e = { fx: w, col: fxLabel(fxParse(r.field)), base: fxParse(r.field), kind: r.style, target: w === "bg" ? "bg" : "font", empty: r.empty, rules: [] };
      e.minMode = r.min === "" ? "auto" : "custom"; e.min = r.min === "" ? "" : +r.min; e.maxMode = r.max === "" ? "auto" : "custom"; e.max = r.max === "" ? "" : +r.max;
      e.c1 = r.c1; e.cmid = r.cmid; e.c2 = r.c2; if (r.style === "rules") e.rules = [{ op: r.op, value: +r.rv, color: r.rc }];
      v.cf.push(e);
    }
    done();
  };
  M.titleFx = (el, v) => {
    const fx = v.format && v.format.title && v.format.title.fx, cfs = (v.cf || []).filter((c) => c.fx);
    if (!(fx && fx.text) && !cfs.length) return;
    const tok = (v._fxTok = (v._fxTok || 0) + 1), vh = el.querySelector(".vh");
    (async () => {
      try {
        if (fx && fx.text) { const x = await fxValue(v, fx.text); if (tok !== v._fxTok) return; const s = x == null ? "" : typeof x === "number" ? fmt(x) : String(x); vh.textContent = s; vh.classList.toggle("empty", !(v.format.title.show !== false && s)); }
        for (const c of cfs) {
          const x = await fxValue(v, c.base); if (tok !== v._fxTok) return;
          const r = { columns: [c.col], rows: [[x]] }, pt = cfPaint(c, typeof x === "number" ? x : null, typeof x === "number" ? [x] : [], 0, r);
          if (pt && pt.color) { if (c.fx === "bg") { vh.style.background = pt.color; } else vh.style.color = pt.color; }
        }
      } catch (e) { /* consulta no disponible: se conserva el estilo estático */ }
    })();
  };
  function cfUI(v) {
    const list = (v.cf = v.cf || []), re = () => { saveReport(); redrawVisual(v); renderViz(); }, cols = v.type === "card" ? ["Valor"] : [...cfCols(v), ...(v.type === "table" || v.type === "matrix" ? (v.fields.groups || []).map((f) => f.column).filter(Boolean) : [])], chart = isChartCf(v);
    const sel = (opts, val, f, a = {}) => h("select", { class: "ps", ...a, onchange: (e) => f(e.target.value) }, opts.map(([k, n]) => h("option", { value: k, selected: k === val }, n)));
    const col = (val, f, a = {}) => h("input", { type: "color", class: "pc", value: val, ...a, onchange: (e) => f(e.target.value) });
    return h("div", { class: "cfui", "data-cf": "" }, h("div", { class: "ft2" }, tr("Formato condicional")), ...list.map((c, i) => c.fx ? null : h("div", { class: "cfrow", "data-cfi": i },
      v.type === "card" ? null : sel(cols.map((x) => [x, x]), c.col, (x) => { c.col = x; re(); }, { "aria-label": tr("Campo"), "data-cf-col": "" }),
      sel(CF_TARGETS.filter((x) => chart ? x[0] === "color" : x[0] !== "color" && (v.type !== "card" || x[0] === "bg" || x[0] === "font" || x[0] === "icons")), cfTarget(c), (x) => { c.target = x; if (x === "bars" || x === "icons") { c.kind = x; if (x === "icons" && !(c.rules || []).some((u) => u.icon)) c.rules = cfIconRules(); } else if (c.kind === "bars" || c.kind === "icons") c.kind = "scale"; re(); }, { "aria-label": tr("Aplicar a"), "data-cf-target": "" }),
      c.kind === "bars" || c.kind === "icons" ? null : sel(CF_STYLES, c.kind, (x) => { c.kind = x; re(); }, { "aria-label": tr("Estilo de formato"), "data-cf-kind": "" }),
      c.kind === "scale" ? [sel([["auto", "Valor más bajo"], ["custom", "Personalizado"]], c.minMode || "auto", (x) => { c.minMode = x; re(); }, { "aria-label": tr("Mínimo"), "data-cf-minmode": "" }), c.minMode === "custom" ? h("input", { type: "number", class: "pn", value: c.min ?? "", "data-cf-min": "", onchange: (e) => { c.min = e.target.value === "" ? "" : +e.target.value; re(); } }) : null,
        sel([["auto", "Valor más alto"], ["custom", "Personalizado"]], c.maxMode || "auto", (x) => { c.maxMode = x; re(); }, { "aria-label": tr("Máximo"), "data-cf-maxmode": "" }), c.maxMode === "custom" ? h("input", { type: "number", class: "pn", value: c.max ?? "", "data-cf-max": "", onchange: (e) => { c.max = e.target.value === "" ? "" : +e.target.value; re(); } }) : null,
        h("label", { class: "chk" }, h("input", { type: "checkbox", checked: !!c.cmid, "data-cf-mid": "", onchange: (e) => { c.cmid = e.target.checked ? "#ffffff" : ""; re(); } }), tr("Agregar un color medio")), c.cmid ? col(c.cmid, (x) => { c.cmid = x; re(); }, { "data-cf-cmid": "" }) : null] : null,
      sel([["zero", "Como cero"], ["none", "Sin formato"]], c.empty || "zero", (x) => { c.empty = x; re(); }, { "aria-label": tr("Valores vacíos"), "data-cf-empty": "" }),
      c.kind === "bars" ? [col(c.color || "#2f80ed", (x) => { c.color = x; re(); }, { "data-cf-c": "" }), col(c.neg || "#d64550", (x) => { c.neg = x; re(); }, { "data-cf-neg": "", title: tr("Barra negativa") }), h("label", { class: "chk" }, h("input", { type: "checkbox", checked: !!c.only, "data-cf-only": "", onchange: (e) => { c.only = e.target.checked; re(); } }), tr("Mostrar solo la barra"))] : null,
      c.kind === "scale" ? [col(c.c1 || "#ffffff", (x) => { c.c1 = x; re(); }, { "data-cf-c1": "" }), col(c.c2 || "#2f80ed", (x) => { c.c2 = x; re(); }, { "data-cf-c2": "" })] : null,
      c.kind === "rules" || c.kind === "icons" ? [...(c.rules = c.rules || []).map((u, k) => h("div", { class: "cfrule" }, c.kind === "icons" ? null : sel([["num", "Número"], ["text", "Texto"], ["date", "Fecha"]], u.type || (isTxtOp(u.op) ? "text" : "num"), (x) => { u.type = x; u.op = x === "text" ? "contains" : ">"; u.value = x === "num" ? 0 : ""; re(); }, { "aria-label": tr("Tipo de regla"), "data-cf-rtype": "" }),
          sel((u.type || (isTxtOp(u.op) ? "text" : "num")) === "text" ? TXT_OPS : RULE_OPS, u.op, (x) => { u.op = x; re(); }, { "data-cf-rop": "" }), h("input", { type: (u.type || "num") === "num" ? "number" : "text", class: "pn", value: u.value, placeholder: u.type === "date" ? "AAAA-MM-DD" : "", "data-cf-val": "", onchange: (e) => { u.value = (u.type || "num") === "num" ? +e.target.value : e.target.value; re(); } }), col(u.color, (x) => { u.color = x; re(); }, { "data-cf-rc": "" }), h("button", { class: "mv", onclick: () => { c.rules.splice(k, 1); re(); } }, ico("xmark", 11)))),
        h("button", { class: "link", "data-cf-rule": "", onclick: () => { c.rules.push({ op: ">", value: 0, color: "#f2994a" }); re(); } }, "+ Regla")] : null,
      h("button", { class: "mv", title: tr("Quitar"), onclick: () => { list.splice(i, 1); re(); } }, ico("xmark", 11)))),
    h("button", { class: "link", "data-cf-add": "", onclick: () => { list.push(chart ? { col: cols[0], kind: "scale", target: "color", c1: "#ffffff", c2: "#2f80ed", rules: [] } : { col: cols[0], kind: v.type === "card" ? "rules" : "bars", target: v.type === "card" ? "font" : "bars", color: "#2f80ed", rules: [] }); re(); } }, tr("+ Agregar formato condicional")));
  }
  // lo que Binam Data añade a una sección: va dentro de ella, no suelto al final del panel (notes/68 R78)
  const cfHost = (v) => (isChartCf(v) ? "colors" : v.type === "table" || v.type === "matrix" ? "cells" : null);
  M.secExtra = (v, id) => (id === "tooltip" ? M.tipPage(v) : id === cfHost(v) ? cfUI(v) : null);
  // sin ese apartado (líneas, por ejemplo) el bloque sigue al final del panel
  const hasSec = (list, id) => list.some((s) => (s.fid || s.id) === id || hasSec(s.with || [], id));
  M.extraFmt = (v) => (v.type === "card" || (isChartCf(v) && !hasSec(fmtVisual(v.type, v), "colors")) ? h("div", { class: "m5fmt" }, cfUI(v)) : null);
  M.tipPage = (v) => {
    const pages = S.report.pages.filter((p) => p.tooltip && !p.visuals.includes(v));
    return h("div", { class: "m5fmt" },
      h("div", { class: "ft2" }, tr("Página")),
      h("select", { class: "ps", "data-fmt": "tooltip.page", "aria-label": tr("Página de tooltip"), onchange: (e) => { v.format.tooltip = { ...v.format.tooltip, page: e.target.value }; saveReport(); redrawVisual(v); } }, h("option", { value: "" }, "Predeterminada"), pages.map((p) => h("option", { value: p.id, selected: fo(v, "tooltip", "page") === p.id }, p.name))));
  };

  /* ================= filters pane ================= */
  const fieldsOf = (v) => { const seen = new Set(), out = []; for (const f of [...(v.fields.groups || []), ...(v.fields.series || [])]) if (f.table && f.column && !f.type && !seen.has(f.table + "." + f.column)) { seen.add(f.table + "." + f.column); out.push(f); } return out; };
  function summary(f) {
    if (!f) return "es (todos)";
    const ty = colType(f.table, f.column), k = f.kind || "basic";
    if (k === "adv") return f.conds && f.conds.length ? f.conds.map((c) => opName(ty, c.op) + (/blank/.test(c.op) ? "" : " " + (ty === "date" ? displayDate(c.value) : c.value))).join(f.logic === "or" ? " o " : " y ") : "es (todos)";
    if (k === "topn") return f.by ? `${f.dir === "bottom" ? "Inferior" : "Superior"} ${f.n}` : "es (todos)";
    if (k === "rel") return f.rel ? (f.rel.mode === "this" ? CURRENT_ES[f.rel.unit] : `${f.rel.mode === "last" ? tr("últimos") : "siguientes"} ${f.rel.n} ${UNITS_ES.find((u) => u[0] === f.rel.unit)[1]}`) : "es (todos)";
    return f.values && f.values.length ? f.values.map((x) => fmt(x) || "(En blanco)").join(", ") : "es (todos)";
  }
  const loadVals = async (t, c) => (await api("POST", "/api/query", { groups: [[t, c]], measures: [{ dax: "COUNTROWS('" + t.replace(/'/g, "''") + "')", label: "n", home: t }], filters: [], limit: 500, order: { col: 0, desc: false } })).rows;
  function byOptions() {
    const o = S.model.measures.map((m) => ({ label: m.name, by: { name: m.name } }));
    for (const t of S.model.tables) for (const c of t.columns) if (c.type === "number") o.push({ label: `Suma de ${c.name}`, by: { agg: "SUM", table: t.name, column: c.name, label: `Suma de ${c.name}` } });
    return o;
  }
  const commit = () => { saveReport(); renderCanvas(); };

  // tipo elegido en la tarjeta y aún sin aplicar: el resumen y los datos siguen con el aplicado
  const kinds_ = new Map();
  function card(scope, list, t, c, o = {}) {
    let f = list.find((x) => same(x, t, c));
    const ens = () => f || (list.push((f = { table: t, column: c, kind: "basic", values: [] })), f);
    const key = scope + ":" + t + "." + c, open = M.open.has(key), ty = colType(t, c), lock = !!(f && f.locked);
    const sum = h("span", { class: "fc-s" }, summary(f));
    const upd = () => { sum.textContent = summary(f); };
    const pane = () => M.pane();
    const ib = (cls, d, title, on, fn, dis) => h("button", { class: "fc-b " + cls + (on ? " on" : ""), title: tr(title), "aria-label": tr(title), disabled: dis || false, onclick: (e) => { e.stopPropagation(); fn(); } }, icon(d));
    const head = h("div", { class: "fc-h", onclick: () => { open ? M.open.delete(key) : M.open.add(key); pane(); } },
      h("span", { class: "fc-ch" + (open ? " open" : "") }, icon(IC.chev, 10)), h("span", { class: "fc-n" }, c), sum,
      h("span", { class: "fc-bs" },
        ib("fc-eye", IC.eye, f && f.hidden ? "Mostrar filtro" : "Ocultar filtro", f && f.hidden, () => { ens().hidden = !f.hidden; saveReport(); pane(); }),
        ib("fc-lock", IC.lock, lock ? "Desbloquear filtro" : "Bloquear filtro", lock, () => { ens().locked = !f.locked; saveReport(); pane(); }),
        ib("fc-clear", IC.erase, tr("Borrar filtro"), false, () => { kinds_.delete(key); if (!f) return; f.kind = "basic"; f.values = []; delete f.conds; delete f.by; delete f.rel; commit(); pane(); }, lock),
        o.removable ? ib("fc-x", IC.x, "Quitar filtro", false, () => { list.splice(list.indexOf(f), 1); commit(); pane(); }, lock) : null));
    const el = h("div", { class: "fcard" + (f && f.hidden ? " hid" : "") + (lock ? " locked" : "") + (open ? " open" : ""), "data-field": `${t}.${c}`, "data-scope": scope }, head);
    if (open) {
      const kinds = [["basic", "Filtrado básico"], ["adv", "Filtrado avanzado"], ["topn", "Top N"], ...(ty === "date" ? [["rel", "Fecha relativa"]] : [])], kind = kinds_.get(key) || (f && f.kind) || "basic";
      const body = h("div", { class: "fc-body" }, h("label", { class: "fc-l" }, tr("Tipo de filtro")),
        h("select", { class: "ps fc-type", disabled: lock, onchange: (e) => { kinds_.set(key, e.target.value); pane(); } }, kinds.map(([k, n]) => h("option", { value: k, selected: k === kind }, n))));
      if (kind === "basic") {
        const search = h("input", { class: "fc-search", placeholder: tr("Buscar"), "aria-label": tr("Buscar valores"), oninput: () => draw() }), lst = h("div", { class: "fc-list" });
        let rows = [];
        const draw = () => {
          const q = search.value.toLowerCase(), cur = (f && f.values) || [];
          lst.replaceChildren(h("label", { class: "fc-i all" }, h("input", { type: "checkbox", disabled: lock, checked: !cur.length, onchange: () => { ens().values = []; f.kind = "basic"; upd(); commit(); draw(); } }), h("span", {}, "Seleccionar todo")),
            ...rows.filter(([x]) => !q || String(fmt(x)).toLowerCase().includes(q)).map(([x, n]) => h("label", { class: "fc-i" }, h("input", { type: "checkbox", disabled: lock, "data-val": String(x), checked: cur.includes(x), onchange: (e) => { const vals = new Set(ens().values || []); e.target.checked ? vals.add(x) : vals.delete(x); f.kind = "basic"; f.values = [...vals]; upd(); commit(); draw(); } }), h("span", {}, fmt(x) || "(En blanco)"), h("em", {}, fmt(n)))));
        };
        body.append(search, lst);
        loadVals(t, c).then((r) => { rows = r; draw(); }).catch((e) => lst.replaceChildren(h("div", { class: "err" }, e.message)));
      } else if (kind === "adv") {
        const cs = (f && f.kind === "adv" && f.conds) || [], c1 = cs[0] || { op: opsOf(ty)[0][0], value: "" }, c2 = cs[1] || { op: opsOf(ty)[0][0], value: "" };
        const it = ty === "number" ? "number" : ty === "date" ? "date" : "text";
        const opSel = (cc, n) => h("select", { class: "ps fc-op" + n, disabled: lock, onchange: (e) => { cc.op = e.target.value; } }, opsOf(ty).map(([k, nm]) => h("option", { value: k, selected: k === cc.op }, nm)));
        const val = (cc, n) => h("input", { class: "fc-val" + n, type: it, value: cc.value, disabled: lock, "aria-label": tr("Valor ") + n, oninput: (e) => { cc.value = e.target.value; } });
        let logic = (f && f.logic) || "and";
        body.append(h("label", { class: "fc-l" }, tr("Mostrar elementos cuando el valor")), opSel(c1, 1), val(c1, 1),
          h("div", { class: "fc-logic" }, ["and", "or"].map((k) => h("label", {}, h("input", { type: "radio", name: "lg" + key, value: k, checked: logic === k, disabled: lock, onchange: () => (logic = k) }), k === "and" ? "Y" : "O"))),
          opSel(c2, 2), val(c2, 2),
          h("button", { class: "primary fc-apply", disabled: lock, onclick: () => { const used = [c1, c2].filter((x, i) => /blank/.test(x.op) || (x.value !== "" && x.value != null) && (i === 0 || true)); const conds = used.map((x) => ({ op: x.op, value: ty === "number" && x.value !== "" ? +x.value : x.value })); ens().kind = "adv"; f.conds = conds; f.logic = logic; commit(); upd(); pane(); } }, tr("Aplicar filtro")));
      } else if (kind === "topn") {
        const bys = byOptions(), curBy = f && f.by ? Math.max(0, bys.findIndex((b) => JSON.stringify(b.by) === JSON.stringify(f.by))) : 0;
        let dir = (f && f.dir) || "top", n = (f && f.n) || 5, bi = curBy;
        body.append(h("label", { class: "fc-l" }, "Mostrar elementos"), h("div", { class: "fc-row" }, h("select", { class: "ps fc-dir", disabled: lock, onchange: (e) => (dir = e.target.value) }, [["top", "Superior"], ["bottom", "Inferior"]].map(([k, nm]) => h("option", { value: k, selected: k === dir }, nm))),
          h("input", { type: "number", class: "fc-n2", min: 1, value: n, disabled: lock, "aria-label": "N", oninput: (e) => (n = +e.target.value) })),
        h("label", { class: "fc-l" }, "Por valor"), h("select", { class: "ps fc-by", disabled: lock, onchange: (e) => (bi = +e.target.value) }, bys.map((b, i) => h("option", { value: i, selected: i === curBy }, b.label))),
        h("button", { class: "primary fc-apply", disabled: lock, onclick: () => { if (!bys[bi]) return; ens().kind = "topn"; f.dir = dir; f.n = Math.max(1, n | 0); f.by = bys[bi].by; commit(); upd(); pane(); } }, tr("Aplicar filtro")));
      } else {
        const rel = (f && f.rel) || { mode: "last", n: 3, unit: "months" };
        const R = { ...rel };
        body.append(h("label", { class: "fc-l" }, tr("Mostrar elementos cuando el valor")), h("select", { class: "ps fc-rmode", disabled: lock, onchange: (e) => (R.mode = e.target.value) }, Object.entries(REL_ES).map(([k, nm]) => h("option", { value: k, selected: k === R.mode }, nm))),
          h("div", { class: "fc-row" }, h("input", { type: "number", class: "fc-n2 fc-rn", min: 1, value: R.n, disabled: lock, oninput: (e) => (R.n = +e.target.value) }), h("select", { class: "ps fc-runit", disabled: lock, onchange: (e) => (R.unit = e.target.value) }, UNITS_ES.map(([k, nm]) => h("option", { value: k, selected: k === R.unit }, nm)))),
          h("button", { class: "primary fc-apply", disabled: lock, onclick: () => { ens().kind = "rel"; f.rel = R; commit(); upd(); pane(); } }, tr("Aplicar filtro")));
      }
      el.append(body);
    }
    return el;
  }
  function valueCard(v, f) {
    const k = valueKey(f), key = "value:" + v.id + ":" + k, open = M.open.has(key), can = groupCols(v).length === 1, cur = (v.mfilters || []).find((m) => m.key === k);
    const put = (m) => { v.mfilters = (v.mfilters || []).filter((x) => x.key !== k); if (m) v.mfilters.push({ key: k, ...m }); if (!v.mfilters.length) delete v.mfilters; commit(); M.pane(); };
    const text = cur?.conds?.length ? cur.conds.map((c) => opName("number", c.op) + (/blank/.test(c.op) ? "" : " " + nloc(c.value))).join(cur.logic === "or" ? " o " : " y ") : "es (todos)";
    const el = h("div", { class: "fcard" + (open ? " open" : ""), "data-field": k, "data-scope": "visual", "data-value": "" },
      h("div", { class: "fc-h", onclick: () => { open ? M.open.delete(key) : M.open.add(key); M.pane(); } }, h("span", { class: "fc-ch" + (open ? " open" : "") }, icon(IC.chev, 10)), h("span", { class: "fc-n" }, f.alias || k), h("span", { class: "fc-s" }, text),
        h("span", { class: "fc-bs" }, h("button", { class: "fc-b fc-clear", title: tr("Borrar filtro"), "aria-label": tr("Borrar filtro"), disabled: !cur, onclick: (e) => { e.stopPropagation(); put(null); } }, icon(IC.erase)))));
    if (!open) return el;
    if (!can) { el.append(h("div", { class: "fc-body" }, h("p", { class: "muted" }, tr("Binam Data filtra por valor cuando el visual agrupa por una sola columna.")))); return el; }
    const c = [0, 1].map((i) => ({ op: "gt", value: "", ...cur?.conds?.[i] }));
    let logic = cur?.logic || "and";
    const ops = (i) => h("select", { class: "ps fc-op" + (i + 1), "aria-label": tr("Condición ") + (i + 1), onchange: (e) => { c[i].op = e.target.value; } }, opsOf("number").map(([o, t]) => h("option", { value: o, selected: o === c[i].op }, t)));
    const val = (i) => h("input", { class: "fc-val" + (i + 1), type: "number", step: "any", value: c[i].value, "aria-label": tr("Valor ") + (i + 1), oninput: (e) => { c[i].value = e.target.value; } });
    el.append(h("div", { class: "fc-body" }, h("label", { class: "fc-l" }, tr("Mostrar elementos cuando el valor")), ops(0), val(0),
      h("div", { class: "fc-logic" }, ["and", "or"].map((x) => h("label", {}, h("input", { type: "radio", name: "lg" + key, value: x, checked: logic === x, onchange: () => (logic = x) }), x === "and" ? "Y" : "O"))), ops(1), val(1),
      h("button", { class: "primary fc-apply", onclick: () => { const conds = c.filter((x) => /blank/.test(x.op) || x.value !== "").map((x) => ({ op: x.op, value: /blank/.test(x.op) ? "" : +x.value })); put(conds.length ? { conds, logic } : null); } }, tr("Aplicar filtro"))));
    return el;
  }
  const drop = (list, scope) => h("div", { class: "fdrop", "data-scope": scope, ondragover: (e) => { e.preventDefault(); e.currentTarget.classList.add("over"); }, ondragleave: (e) => e.currentTarget.classList.remove("over"),
    ondrop: (e) => { e.preventDefault(); e.currentTarget.classList.remove("over"); try { const f = JSON.parse(e.dataTransfer.getData("text/plain")); if (f.kind !== "column") return toast(tr("Solo se pueden filtrar columnas"), true); M.addFilter(scope, f.table, f.column); } catch { /* not a field */ } } }, tr("Agregar campos de datos aquí"));
  const listFor = (scope) => (scope === "report" ? (S.report.filters = S.report.filters || []) : scope === "page" ? (page().filters = page().filters || []) : S.sel && visual(S.sel) ? (visual(S.sel).filters = visual(S.sel).filters || []) : null);
  M.addFilter = (scope, t, c) => { const l = listFor(scope); if (!l) return; if (!l.some((x) => same(x, t, c))) l.push({ table: t, column: c, kind: "basic", values: [] }); M.open.add(`${scope}:${t}.${c}`); saveReport(); M.pane(); };
  M.pane = () => {
    const pb = document.querySelector("#pane-filters .pbody");
    if (!pb || !S.report) return;
    [...pb.children].forEach((x) => !x.classList.contains("phead") && x.remove());
    const q = h("input", { class: "fp-search", placeholder: tr("Buscar"), "aria-label": tr("Buscar en filtros"), oninput: (e) => { const s = e.target.value.toLowerCase(); pb.querySelectorAll(".fcard").forEach((c) => (c.style.display = !s || c.dataset.field.toLowerCase().includes(s) ? "" : "none")); } });
    const v = S.sel && visual(S.sel), sec = (title, scope, l, body) => h("div", { class: "fsec", "data-scope": scope }, h("h3", {}, tr(title)), body);
    const mine = (scope, l, fixed = []) => {
      const cards = [], seen = new Set();
      for (const f of fixed) { seen.add(f.table + "." + f.column); cards.push(card(scope, l, f.table, f.column)); }
      for (const f of l) if (!seen.has(f.table + "." + f.column)) cards.push(card(scope, l, f.table, f.column, { removable: true }));
      if (scope === "visual") { // Desktop da también una tarjeta a cada valor, todas por orden alfabético
        cards.push(...valueItems(v).map((f) => valueCard(v, f)));
        cards.sort((a, b) => a.querySelector(".fc-n").textContent.localeCompare(b.querySelector(".fc-n").textContent, "es", { sensitivity: "base", numeric: true }));
      }
      return h("div", { class: "fcards" }, cards, drop(l, scope));
    };
    pb.append(h("div", { class: "fp-s" }, q));
    if (v) { norm(v); pb.append(sec("Filtros en este visual", "visual", v.filters, mine("visual", v.filters, fieldsOf(v)))); }
    else pb.append(h("div", { class: "fsec", "data-scope": "visual" }, h("h3", {}, tr("Filtros en este visual")), h("p", { class: "muted" }, tr("Selecciona un visual."))));
    const pl = (page().filters = page().filters || []), rl = (S.report.filters = S.report.filters || []);
    pb.append(sec("Filtros en esta página", "page", pl, mine("page", pl)), sec("Filtros en todas las páginas", "report", rl, mine("report", rl)));
  };
  M.onSel = () => { if (S.editInt) redecor(); clearTimeout(M._pt); M._pt = setTimeout(() => M.pane(), 0); };

  /* ================= bookmarks + selection pane ================= */
  function mkPane(id, title) {
    const a = h("aside", { class: "rpane off m5pane", id: "pane-" + id }, h("div", { class: "pbody" }, h("div", { class: "phead" }, h("h2", {}, title), h("button", { class: "chev x", "aria-label": tr("Cerrar ") + title, title: tr("Cerrar"), onclick: () => a.classList.add("off") }, ico("xmark", 12))), h("div", { id: id + "body", class: "m5body" })));
    return a;
  }
  const bms = () => (S.report.bookmarks = S.report.bookmarks || []);
  /* Marcadores (Desktop 2.159, notes/33 §7): menú por marcador con Actualizar, Cambiar nombre, Eliminar, Agrupar (desactivado con uno), casillas Datos / Mostrar / Página actual y
     Todos los objetos visuales / Objetos visuales seleccionados. Por defecto marcados: Datos, Mostrar, Página actual y Todos los objetos visuales (Desktop 2.161, notes/68 R107).
     Efecto real: Datos = segmentaciones, filtros de visual/página/informe y filtro cruzado; Mostrar = visibilidad de los objetos; Página actual = se vuelve a la página del marcador
     (sin marcar se aplica a la página que se esté viendo); alcance «seleccionados» = solo los objetos seleccionados al capturar (sin selección = todos). No medido: foco, spotlight, orden Z. */
  const BM_DEF = { data: true, display: true, page: true, scope: "all" }; // como Desktop 2.161 (notes/68 R107)
  const bmo = (b) => ({ ...BM_DEF, ...(b.opts || {}) });
  const selIds = () => (S.multi && S.multi.size > 1 ? [...S.multi] : S.sel ? [S.sel] : []);
  function capture(o = BM_DEF) {
    const p = page(), ids = o.scope === "selected" && selIds().length ? new Set(selIds()) : null, inS = (v) => !ids || ids.has(v.id), sl = {}, vf = {}, hid = {};
    for (const v of p.visuals) {
      if (!inS(v)) continue;
      if (v.type === "slicer") sl[v.id] = { selected: clone(v.selected || []), range: clone(v.range || null) };
      if (v.filters && v.filters.length) vf[v.id] = clone(v.filters);
      if (v.hidden) hid[v.id] = true;
    }
    const st = { page: p.id, opts: { ...o }, vis: ids ? p.visuals.filter(inS).map((v) => v.id) : null };
    if (o.data) Object.assign(st, { cross: S.cross ? clone(S.cross) : null, slicers: sl, vf, pf: clone(p.filters || []), rf: clone(S.report.filters || []) });
    if (o.display) st.hidden = hid;
    return st;
  }
  function apply(b) {
    const st = b.state, o = { ...(st.opts || { data: true, display: true, page: true }), ...(b.opts || {}) }; // las casillas del menú rigen al aplicar; marcadores antiguos: todo
    if (o.page !== false) { const i = S.report.pages.findIndex((p) => p.id === st.page); if (i < 0) return toast(tr("La página del marcador ya no existe"), true); S.page = i; }
    const p = page(), inS = (v) => !st.vis || st.vis.includes(v.id);
    for (const v of p.visuals) {
      if (!inS(v)) continue;
      if (o.data && st.slicers && v.type === "slicer") { const s = st.slicers[v.id]; v.selected = s ? clone(s.selected) : []; v.range = s ? clone(s.range) : null; }
      if (o.data && st.vf) v.filters = clone(st.vf[v.id] || []);
      if (o.display && st.hidden) v.hidden = !!st.hidden[v.id];
    }
    if (o.data && st.pf) { p.filters = clone(st.pf); S.report.filters = clone(st.rf); S.cross = st.cross ? clone(st.cross) : null; }
    S.sel = null; S.multi && S.multi.clear();
    saveReport(); renderAll(); M.panes();
  }
  const closeBm = () => document.getElementById("bm-menu")?.remove();
  document.addEventListener("mousedown", (e) => { if (!e.target.closest("#bm-menu,.bm-more,.sp-more")) closeBm(); }, true);
  function bmMenu(b, at) {
    closeBm();
    const o = bmo(b), it = (cls, label, fn, dis) => h("button", { class: "bm-mi " + cls, role: "menuitem", disabled: !!dis, onclick: () => { closeBm(); fn(); } }, label);
    const ck = (k, label) => h("label", { class: "bm-mi bm-ck", "data-opt": k, role: "menuitemcheckbox" }, h("input", { type: "checkbox", checked: !!o[k], onchange: (e) => { b.opts = { ...bmo(b), [k]: e.target.checked }; saveReport(); } }), label);
    const rd = (val, label) => h("label", { class: "bm-mi bm-rd", "data-scope": val, role: "menuitemradio" }, h("input", { type: "radio", name: "bm-scope", checked: o.scope === val, onchange: () => { b.opts = { ...bmo(b), scope: val }; saveReport(); } }), label);
    const m = h("div", { id: "bm-menu", class: "bm-menu", role: "menu", style: `left:${at.x}px;top:${at.y}px` },
      it("bm-upd", "Actualizar", () => { b.state = capture(bmo(b)); saveReport(); toast(tr("Marcador «") + b.name + tr("» actualizado")); }),
      it("bm-ren", "Cambiar nombre", () => { const el = document.querySelector(`#bmbody .bm-item[data-id="${b.id}"]`); if (!el) return; const inp = h("input", { class: "bm-input", value: b.name, onkeydown: (k) => { if (k.key === "Enter") { b.name = inp.value || b.name; saveReport(); M.panes(); } if (k.key === "Escape") M.panes(); } }); el.querySelector(".bm-name").replaceWith(inp); inp.focus(); inp.select(); }),
      it("bm-del", "Eliminar", () => { S.report.bookmarks = bms().filter((x) => x !== b); saveReport(); M.panes(); }),
      it("bm-grp", "Agrupar", () => { const ids = new Set([b.id, ...(S.bmSel || [])]), n = new Set(bms().map((x) => x.group).filter(Boolean)); let k = 1; while (n.has(tr("Grupo {0}", k))) k++; bms().forEach((x) => { if (ids.has(x.id)) x.group = tr("Grupo {0}", k); }); S.bmSel = new Set(); saveReport(); M.panes(); }, bms().length < 2),
      h("hr", {}), ck("data", "Datos"), ck("display", "Mostrar"), ck("page", tr("Página actual")), h("hr", {}), rd("all", tr("Todos los objetos visuales")), rd("selected", "Objetos visuales seleccionados"));
    document.body.append(m);
    m.style.left = Math.max(2, Math.min(at.x, innerWidth - m.offsetWidth - 4)) + "px"; m.style.top = Math.max(2, Math.min(at.y, innerHeight - m.offsetHeight - 4)) + "px";
  }
  /* Panel de selección: «Orden de las capas» (lista de delante hacia atrás; el orden del array de visuales es de atrás hacia delante) y «Orden de tabulación» (lista numerada, p.tabOrder). */
  const reading = (p) => [...p.visuals].sort((a, b) => a.y - b.y || a.x - b.x).map((v) => v.id);
  const tabList = (p) => { const ids = new Set(p.visuals.map((v) => v.id)), cur = (p.tabOrder || []).filter((id) => ids.has(id)), rest = reading(p).filter((id) => !cur.includes(id)); return [...cur, ...rest]; };
  M.tabFor = (el, v) => { const p = pageOf(v), n = v.hidden ? 0 : tabList(p).filter((id) => { const u = p.visuals.find((x) => x.id === id); return u && !u.hidden; }).indexOf(v.id) + 1; el.tabIndex = n > 0 ? n : -1; };
  const retab = () => document.querySelectorAll("#canvas .visual").forEach((e) => { const v = visual(e.dataset.id); if (v) M.tabFor(e, v); });
  function selPane(sb) {
    const p = page(), tabn = S.selTab === "tab" ? "tab" : "layers", vs = [...p.visuals].reverse();
    const head = h("div", { class: "sp-tabs", role: "tablist" }, [["layers", "Orden de las capas"], ["tab", "Orden de tabulación"]].map(([k, n]) => h("button", { class: k === tabn ? "on" : "", role: "tab", "aria-selected": k === tabn ? "true" : "false", "data-selTab": k, title: k === "tab" ? tr("Elija cómo se desplazarán los usuarios por los elementos de un informe y cómo los escucharán mediante un lector de pantalla.") : "", onclick: () => { S.selTab = k; M.panes(); } }, n)));
    if (tabn === "layers") {
      const mv = (d) => { const id = S.sel; if (!id) return; const i = p.visuals.findIndex((v) => v.id === id), j = i + d; if (i < 0 || j < 0 || j >= p.visuals.length) return; [p.visuals[i], p.visuals[j]] = [p.visuals[j], p.visuals[i]]; saveReport(); renderCanvas(); M.panes(); };
      const all = (hide) => { p.visuals.forEach((v) => { v.hidden = hide; }); saveReport(); renderCanvas(); M.panes(); };
      sb.replaceChildren(head, h("div", { class: "sp-bar" }, h("button", { class: "sp-up", title: tr("Traer hacia delante"), "aria-label": tr("Traer hacia delante"), onclick: () => mv(1) }, ico("caretUp", 12)), h("button", { class: "sp-dn", title: tr("Enviar hacia atrás"), "aria-label": tr("Enviar hacia atrás"), onclick: () => mv(-1) }, ico("caret", 12)), h("button", { class: "sp-showall", onclick: () => all(false) }, "Mostrar"), h("button", { class: "sp-hideall", onclick: () => all(true) }, "Ocultar")),
        ...vs.map((v) => h("div", { class: "sp-item" + (S.sel === v.id ? " on" : "") + (v.hidden ? " off" : ""), "data-id": v.id },
          h("button", { class: "sp-name link", onclick: () => { S.sel = v.id; if (S.multi) S.multi = new Set([v.id]); renderCanvas(); renderViz(); M.panes(); } }, vname(v)),
          h("button", { class: "sp-eye", title: v.hidden ? "Mostrar" : "Ocultar", "aria-label": v.hidden ? "Mostrar" : "Ocultar", onclick: () => { v.hidden = !v.hidden; saveReport(); renderCanvas(); M.panes(); } }, icon(IC.eye)),
          h("button", { class: "sp-more", title: tr("Más opciones"), "aria-label": tr("Más opciones"), onclick: (e) => { closeBm(); const r = e.currentTarget.getBoundingClientRect(), multi = S.multi && S.multi.size > 1, mm = h("div", { id: "bm-menu", class: "bm-menu", role: "menu", style: `left:${r.left - 120}px;top:${r.bottom}px` }, h("button", { class: "bm-mi", role: "menuitem", disabled: !multi, onclick: () => { closeBm(); ACT.group && ACT.group(); } }, "Agrupar"), h("button", { class: "bm-mi", role: "menuitem", disabled: true, title: tr("Resumir: no medido") }, "Resumir")); document.body.append(mm); } }, ico("more", 14))))); // Resumir: no medido
    } else {
      const ord = tabList(p).map((id) => p.visuals.find((v) => v.id === id)), vis = ord.filter((v) => !v.hidden), hid = ord.filter((v) => v.hidden);
      const move = (id, d) => { const l = tabList(p), i = l.indexOf(id), vl = l.filter((x) => !p.visuals.find((v) => v.id === x).hidden), k = vl.indexOf(id), t = vl[k + d]; if (t == null) return; const j = l.indexOf(t); [l[i], l[j]] = [l[j], l[i]]; p.tabOrder = l; saveReport(); retab(); M.panes(); };
      sb.replaceChildren(head, h("div", { class: "sp-bar" }, h("button", { class: "sp-match", onclick: () => { p.tabOrder = reading(p); saveReport(); retab(); M.panes(); } }, tr("Hacer que el orden de tabulación coincida con el orden visual"))),
        h("ol", { class: "tb-list" }, vis.map((v, i) => h("li", { class: "sp-item tb-item", "data-id": v.id, "data-n": i + 1 }, h("span", { class: "tb-n" }, String(i + 1)), h("span", { class: "sp-name" }, vname(v)),
          h("button", { class: "tb-up", title: tr("Subir en el orden de tabulación"), "aria-label": tr("Subir en el orden de tabulación"), disabled: i === 0, onclick: () => move(v.id, -1) }, ico("caretUp", 12)), h("button", { class: "tb-dn", title: tr("Bajar en el orden de tabulación"), "aria-label": tr("Bajar en el orden de tabulación"), disabled: i === vis.length - 1, onclick: () => move(v.id, 1) }, ico("caret", 12)))),
          hid.map((v) => h("li", { class: "sp-item tb-item off", "data-id": v.id }, h("span", { class: "tb-n" }, ""), h("span", { class: "sp-name" }, vname(v)))))); // ocultos: sin número y atenuados, al final
    }
  }
  M.panes = () => {
    const bb = $("#bmbody"), sb = $("#selbody"); if (!bb || !S.report) return;
    S.bmSel = S.bmSel || new Set(); S.bmCol = S.bmCol || new Set();
    const item = (b) => h("div", { class: "bm-item" + (S.bmSel.has(b.id) ? " msel" : ""), "data-id": b.id, oncontextmenu: (e) => { e.preventDefault(); bmMenu(b, { x: e.clientX, y: e.clientY }); } },
      h("button", { class: "bm-name link", title: tr("Aplicar marcador (Ctrl+clic: seleccionar para agrupar)"), onclick: (e) => { if (e.ctrlKey || e.metaKey) { S.bmSel.has(b.id) ? S.bmSel.delete(b.id) : S.bmSel.add(b.id); return M.panes(); } apply(b); } }, b.name),
      h("button", { class: "bm-more", title: tr("Más opciones"), "aria-label": tr("Más opciones"), onclick: (e) => { const r = e.currentTarget.getBoundingClientRect(); bmMenu(b, { x: r.left - 140, y: r.bottom }); } }, ico("more", 14)));
    const rows = [], seen = new Set();
    for (const b of bms()) { if (!b.group) rows.push(item(b)); else if (!seen.has(b.group)) { seen.add(b.group); const g = b.group, col = S.bmCol.has(g); rows.push(h("div", { class: "bm-grp", "data-g": g }, h("button", { class: "bm-gh link", "aria-expanded": col ? "false" : "true", onclick: () => { col ? S.bmCol.delete(g) : S.bmCol.add(g); M.panes(); } }, ico(col ? "chevR" : "caret", 10), " " + g), col ? null : bms().filter((x) => x.group === g).map(item))); } }
    bb.replaceChildren(...[h("button", { class: "primary", id: "bm-add", onclick: () => { bms().push({ id: uid(), name: tr("Marcador {0}", bms().length + 1), opts: { ...BM_DEF }, state: capture(BM_DEF) }); saveReport(); M.panes(); } }, "Agregar"), ...rows,
      bms().length ? null : h("p", { class: "muted" }, tr("Sin marcadores. «Agregar» guarda la página, los filtros, los segmentadores y la visibilidad."))].filter(Boolean)); // replaceChildren escribe «null» (notes/68 R108)
    selPane(sb);
  };

  /* ================= undo / redo ================= */
  let hist = [], hi = -1, pendingSnap, busy = false;
  const btns = () => { $("#btn-undo")?.classList.toggle("dis", hi <= 0 && !window.modelUndoable?.()); $("#btn-redo")?.classList.toggle("dis", hi >= hist.length - 1 && !window.modelUndoable?.(true)); };
  M.reset = () => { pendingSnap = typed = null; hist = [strip()]; hi = 0; btns(); };
  M.rewrite = (fn) => { hist = hist.map((j) => { const o = JSON.parse(j); fn(o); return JSON.stringify(o); }); };
  let typed = null; // campo cuyo tecleo produjo hist[hi]: escribir de seguido es un solo paso
  addEventListener("focusout", () => (typed = null), true);
  const push = (field = null) => {
    const j = strip();
    if (j !== hist[hi]) {
      if (field && field === typed && hi === hist.length - 1) hist[hi] = j;
      else { hist = hist.slice(0, hi + 1); hist.push(j); hi++; if (hist.length > 200) { hist.shift(); hi--; } }
      typed = field;
    }
    btns();
  };
  M.snap = () => {
    if (busy || pendingSnap) return;
    const e = window.event, snap = { field: e?.type === "input" ? e.target : null };
    pendingSnap = snap;
    queueMicrotask(() => {
      if (pendingSnap === snap) {
        pendingSnap = null;
        push(snap.field);
      }
    });
  };
  async function travel(d) {
    if (pendingSnap) {
      const { field } = pendingSnap;
      pendingSnap = null;
      push(field);
    }
    typed = null;
    const n = hi + d; if (n < 0 || n >= hist.length) return;
    hi = n; busy = true;
    let saved;
    try { S.report = JSON.parse(hist[hi]); if (!S.report.pages[S.page]) S.page = 0; S.sel = S.cross = null; renderAll(); M.panes(); saved = flushReport(); } catch (e) { toast(e.message, true); }
    busy = false; btns(); // sin esperar al servidor: una edición hecha mientras tanto también entra en el historial
    try { await saved; } catch (e) { toast(e.message, true); }
  }
  M.undo = () => travel(-1); M.redo = () => travel(1);

  /* ================= PDF export ================= */
  async function settle() { for (let i = 0; i < 40; i++) { await wait(250); if (![...document.querySelectorAll("#canvas .visual")].some((e) => e.style.display !== "none" && !e.querySelector(".vb").childElementCount)) break; } await wait(250); }
  M.endPdf = () => { document.getElementById("printroot")?.remove(); document.getElementById("pgstyle")?.remove(); document.body.classList.remove("printing"); };
  M.pdf = async (opts = {}) => {
    M.endPdf(); toast(tr("Preparando el PDF…"));
    const root = h("div", { id: "printroot" }), cur = S.page, cursel = S.sel;
    const mapsDeadline = performance.now() + 10000;
    document.body.append(root); S.sel = null;
    for (let i = 0; i < S.report.pages.length; i++) {
      S.page = i; renderCanvas(); await settle();
      await LiveMaps.wait($("#canvas"), Math.max(0, mapsDeadline - performance.now()));
      const canvas = $("#canvas"), cl = canvas.cloneNode(true), H = pageHeight();
      LiveMaps.preparePrint(canvas, cl);
      cl.removeAttribute("id"); cl.classList.remove("grid", "mobile"); cl.classList.add("export-canvas");
      Object.assign(cl.style, { width: `${PAGE_W}px`, height: `${H}px`, transform: "none", position: "relative",
        left: "0px", top: "0px", backgroundColor: canvas.style.backgroundColor || "#fff" });
      cl.querySelectorAll(".grip,.rh,.vicons,.vtools,.vint,.map-connect").forEach((x) => x.remove());
      root.append(h("section", { class: "pp", "data-page": S.report.pages[i].name, style: `width:${PAGE_W}px;height:${H}px;page:pg${i}` }, cl));
    }
    S.page = cur; S.sel = cursel; renderAll();
    document.head.append(h("style", { id: "pgstyle" }, [...root.children].map((s, i) => `@page pg${i}{size:${parseFloat(s.style.width)}px ${parseFloat(s.style.height)}px;margin:0}`).join("")));
    document.body.classList.add("printing");
    const n = root.children.length;
    if (!opts.noPrint) { if (await PROT.exportar()) window.print(); M.endPdf(); }
    return n;
  };
  window.addEventListener("afterprint", () => M.endPdf());

  /* ================= command palette ================= */
  const fold = (s) => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  function commands() {
    const out = [], ctx = CTX_OF[S.view] || "report", seen = new Set();
    for (const tab of MENU[ctx].tabs) for (const g of MENU[ctx].panels[tab]()) for (const it of g.items.flat()) {
      if (typeof it === "function" || !it.act) continue;
      const lab = tr(it.label).replace(/\n/g, " "), k = it.act + lab; if (seen.has(k)) continue; seen.add(k);
      out.push({ kind: tr("Comando"), label: lab, hint: tr(g.name), run: () => { const i = it.act.indexOf(":"); const f = ACT[i < 0 ? it.act : it.act.slice(0, i)]; f && f(i < 0 ? undefined : it.act.slice(i + 1)); } });
    }
    out.push({ kind: tr("Comando"), label: tr("Deshacer"), hint: "Ctrl+Z", run: M.undo }, { kind: tr("Comando"), label: tr("Rehacer"), hint: "Ctrl+Y", run: M.redo });
    for (const [id, , label] of TYPES) out.push({ kind: tr("Visual nuevo"), label: tr(label), hint: tr("Añadir"), run: () => { setView("report"); addVisual(id); } });
    for (const m of S.model.measures) out.push({ kind: tr("Campo"), label: m.name, hint: tr("Medida"), run: () => addField({ kind: "measure", name: m.name }) });
    for (const t of S.model.tables) for (const c of t.columns) out.push({ kind: tr("Campo"), label: `${t.name}[${c.name}]`, hint: c.type, run: () => addField({ kind: "column", table: t.name, column: c.name, type: c.type }) });
    S.report.pages.forEach((p, i) => out.push({ kind: tr("Página"), label: p.name, hint: tr("Ir a la página"), run: () => { setView("report"); S.page = i; S.sel = S.cross = null; renderAll(); } }));
    for (const v of page().visuals) out.push({ kind: tr("Visual"), label: vname(v), hint: tr(TD[v.type].label), run: () => { setView("report"); S.sel = v.id; renderCanvas(); renderViz(); } });
    for (const b of bms()) out.push({ kind: tr("Marcador"), label: b.name, hint: tr("Aplicar"), run: () => apply(b) });
    return out;
  }
  M.palette = () => {
    if ($("#palette")) return $("#palette").remove();
    const all = commands(); let sel = 0, shown = [];
    const input = h("input", { id: "pal-in", placeholder: tr("Escribe un comando, campo o visual…"), "aria-label": tr("Paleta de comandos"), autocomplete: "off" }), list = h("div", { id: "pal-list", role: "listbox" });
    const close = () => $("#palette")?.remove();
    const draw = () => {
      const toks = fold(input.value).split(/\s+/).filter(Boolean);
      shown = all.filter((c) => toks.every((t) => fold(c.kind + " " + c.label + " " + c.hint).includes(t))).slice(0, 60);
      sel = Math.min(sel, Math.max(0, shown.length - 1));
      list.replaceChildren(...shown.map((c, i) => h("div", { class: "pal-i" + (i === sel ? " on" : ""), role: "option", onmousedown: (e) => { e.preventDefault(); run(c); } }, h("span", { class: "pk" }, c.kind), h("span", { class: "pl2" }, c.label), h("span", { class: "ph2" }, c.hint))));
      list.children[sel]?.scrollIntoView({ block: "nearest" });
    };
    const run = (c) => { close(); try { c.run(); } catch (e) { toast(e.message, true); } };
    input.addEventListener("input", () => { sel = 0; draw(); });
    input.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); else if (e.key === "ArrowDown") { sel = Math.min(sel + 1, shown.length - 1); draw(); e.preventDefault(); } else if (e.key === "ArrowUp") { sel = Math.max(0, sel - 1); draw(); e.preventDefault(); } else if (e.key === "Enter" && shown[sel]) run(shown[sel]); });
    document.body.append(h("div", { id: "palette", onmousedown: (e) => e.target.id === "palette" && close() }, h("div", { class: "pal-box" }, input, list)));
    draw(); input.focus();
  };
  Object.assign(ACT, { undo: () => M.undo(), redo: () => M.redo(), palette: () => M.palette(), pdf: () => M.pdf() });

  document.addEventListener("keydown", (e) => {
    if (document.querySelector("dialog[open]")) return;
    const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey, typing = (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || document.activeElement.isContentEditable) && document.activeElement.id !== "pal-in";
    if (mod && k === "k") { e.preventDefault(); M.palette(); }
    else if (mod && k === "z" && !typing && ["report", "data", "model"].includes(S.view)) { e.preventDefault(); e.shiftKey ? M.redo() : M.undo(); }
    else if (mod && k === "y" && !typing && ["report", "data", "model"].includes(S.view)) { e.preventDefault(); M.redo(); }
  }, true);

  document.addEventListener("DOMContentLoaded", () => {
    const vr = $("#view-report");
    vr.insertBefore(mkPane("bm", "Marcadores"), $("#pane-filters"));
    vr.insertBefore(mkPane("sel", tr("Panel de selección")), $("#pane-filters"));
    const pb = $("#pane-filters .pbody");
    pb.querySelectorAll(".fsec").forEach((x) => x.remove());
    setTimeout(() => { if (S.report) { if (!hist.length) M.reset(); M.panes(); M.pane(); } }, 600); // sin borrar lo hecho antes de que salte
  });
  document.addEventListener("binam:view", () => M.panes && S.report && M.panes());
  const ra = renderAll; // keep the side panes in step with page/report changes
  window.renderAll = function () { ra(); M.panes(); };
})();
