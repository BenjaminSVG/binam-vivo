"use strict";
/* Binam Data user hierarchies and automatic date/time in the UI. Loaded after chrome.js; wraps renderFields, addField, place_field, queryFor and ACT.options.
   - Data pane: user hierarchies (nested levels, drag a level to reorder, drop a column of the same table to add a level) and the
     "Jerarquía de fechas" (Año, Trimestre, Mes, Día) under a date field that has an automatic LocalDateTable.
   - A hierarchy dragged to a visual becomes chips {table, column, hier, lv, hs} in the groups well; queryFor then sends `hier` to /api/query
     ({table, name, level, path | expand, pos, n}) and the server derives the grouping, so drill down/up/expand follow the model hierarchy.
   - Not measured against Desktop (UI is off limits while the oracle is in use): default hierarchy name, position of hierarchies among the fields,
     level renaming, behaviour of the "Date Hierarchy" menus. Measured by DAX (notes/15-jerarquias.md): INFO.HIERARCHIES / INFO.LEVELS columns. */
window.HU = (() => {
  const meta = () => (S.model && S.model.meta) || {};
  const defs = () => meta().hierarchies || [];
  const find = (t, n) => defs().find((d) => d.table === t && String(d.name).toLowerCase() === String(n).toLowerCase());
  const isAuto = (t) => !!(meta().tables && meta().tables[t] && meta().tables[t].auto);
  const ES = { Year: "Año", Quarter: "Trimestre", Month: "Mes", Day: "Día" };
  const label = (d, c) => (isAuto(d.table) ? ES[c] || c : c);
  const title = (d) => (isAuto(d.table) && d.name === "Date Hierarchy" ? tr("Jerarquía de fechas") : d.name);
  const open = new Set();
  const ctype = (t, c) => { const tb = S.model.tables.find((x) => x.name === t), col = tb && tb.columns.find((x) => x.name === c); return col ? col.type : "text"; };
  const icOf = (ty) => (ty === "number" ? "sigma" : ty === "date" ? "cal" : "abc");
  const hsig = (d) => d.levels.join("|");
  const allVisuals = () => (S.report ? S.report.pages.flatMap((p) => p.visuals || []) : []);
  const cul = () => meta().culture || "es-ES";

  /* ---------- visuals: chips of a hierarchy ---------- */
  function untag(x) { delete x.hier; delete x.lv; delete x.hs; return x; }
  function sync(v) { // chips follow the model: levels changed -> rebuilt; hierarchy deleted or run broken -> plain fields
    const g = v.fields && v.fields.groups;
    if (!g || !g.some((x) => x.hier)) return;
    const out = [];
    for (let i = 0; i < g.length;) {
      const c = g[i];
      if (!c.hier) { out.push(c); i++; continue; }
      let j = i; while (j < g.length && g[j].hier === c.hier && g[j].table === c.table) j++;
      const run = g.slice(i, j), d = find(c.table, c.hier);
      if (!d) run.forEach((x) => out.push(untag(x)));
      else if (run[0].hs !== hsig(d)) d.levels.forEach((l, k) => out.push({ table: d.table, column: l, hier: d.name, lv: k, hs: hsig(d) }));
      else if (run.length !== d.levels.length || run.some((x, k) => x.lv !== k)) run.forEach((x) => out.push(untag(x)));
      else run.forEach((x) => { x.hier = d.name; out.push(x); });
      i = j;
    }
    g.length = 0; g.push(...out);
  }
  function of(v) { // the hierarchy that makes up the whole groups well, or null
    const g = (v.fields && v.fields.groups) || [];
    if (!g.length || !g[0].hier) return null;
    const d = find(g[0].table, g[0].hier);
    return d && g.length === d.levels.length && g.every((x, k) => x.hier === d.name && x.table === d.table && x.lv === k && x.column === d.levels[k]) ? d : null;
  }
  function apply(v, q) { // add `hier` to the query: the server replaces the hierarchy's groups in place
    const d = of(v);
    if (!d || !q.groups || !window.M5 || v.type === "slicer") return q; // el segmentador pide todos los niveles (lista con sangría), sin exploración
    const k = d.levels.length, dr = v.drill || {}, ht = M5.ht(v) && k > 1, lv = Math.min(dr.level || 0, k - 1), expand = !ht || !!dr.exp, start = ht && !dr.exp ? lv : 0;
    const pos = q.groups.findIndex((x) => x[0] === d.table && x[1] === d.levels[start]);
    if (pos < 0) return q;
    let n = 0; while (pos + n < q.groups.length && q.groups[pos + n][0] === d.table && q.groups[pos + n][1] === d.levels[start + n]) n++;
    q.hier = { table: d.table, name: d.name, level: expand ? start + n - 1 : lv, pos, n, ...(expand ? { expand: true } : { path: Array.from({ length: lv }, (_, i) => (dr.path && dr.path[i] != null ? dr.path[i] : null)) }) };
    return q;
  }
  function place(vis, d) {
    norm(vis);
    const wd = wellDef(vis.type, "groups");
    if (!wd) { toast(tr("Este visual no admite jerarquías"), true); return false; }
    const max = wd[2], n = d.levels.length;
    if (max < n) { place0(vis, "groups", { kind: "column", table: d.table, column: d.levels[0] }, max); return true; }
    let list = vis.fields.groups.filter((x) => !(x.table === d.table && d.levels.includes(x.column)));
    if (list.length + n > max) list = [];
    d.levels.forEach((l, k) => list.push({ table: d.table, column: l, hier: d.name, lv: k, hs: hsig(d) }));
    vis.fields.groups = list;
    return true;
  }
  const place0 = place_field, add0 = addField, q0 = queryFor;
  place_field = function (vis, key, f, max) {
    if (f && f.kind === "hier") {
      const d = find(f.table, f.name); if (!d) return;
      if (key === "groups") return place(vis, d);
      f = { kind: "column", table: d.table, column: d.levels[0] };
    }
    return place0(vis, key, f, max);
  };
  addField = function (f, vis) {
    if (!f || f.kind !== "hier") return add0.apply(this, arguments);
    const d = find(f.table, f.name); if (!d) return toast(tr("La jerarquía ya no existe"), true);
    vis = vis || (S.sel && visual(S.sel)) || addVisual("table");
    if (!place(vis, d)) return;
    S.sel = vis.id; saveReport(); renderCanvas(); renderViz();
  };
  queryFor = function (v) { norm(v); sync(v); return apply(v, q0.apply(this, arguments)); };

  /* ---------- model operations ---------- */
  async function run(p, fix) { try { const m = await p; if (fix) fix(); S.model = m; allVisuals().forEach(sync); saveReport(); renderAll(); return true; } catch (e) { toast(e.message, true); return false; } }
  const uniq = (t, base) => { let n = base, i = 2; while (find(t, n)) n = base + " " + i++; return n; };
  const create = (t, c) => { const name = uniq(t, tr("Jerarquía de ") + c); return run(api("POST", "/api/hierarchy", { table: t, name, levels: [c] })).then((ok) => { if (ok) { open.add(t + "|" + name); renderFields(); toast(tr("Jerarquía «") + name + tr("» creada")); } return ok; }); };
  const setLevels = (d, levels) => run(api("PUT", "/api/hierarchy", { table: d.table, name: d.name, levels }));
  const remove = async (d) => await DLG.confirm(tr("¿Eliminar la jerarquía {0}?", d.name), { ok: "Eliminar", danger: true }) && run(api("DELETE", `/api/hierarchy?table=${encodeURIComponent(d.table)}&name=${encodeURIComponent(d.name)}`));
  async function rename(d) {
    const r = await IX.ask(tr("Cambiar nombre de la jerarquía"), [{ k: "n", label: tr("Nombre"), value: d.name }]);
    if (!r || !r.n.trim() || r.n.trim() === d.name) return;
    const to = r.n.trim();
    const ok = await run(api("PUT", "/api/hierarchy", { table: d.table, name: d.name, to }), () => allVisuals().forEach((v) => ((v.fields || {}).groups || []).forEach((x) => { if (x.hier === d.name && x.table === d.table) x.hier = to; })));
    if (ok && open.delete(d.table + "|" + d.name)) { open.add(d.table + "|" + to); renderFields(); }
  }
  const addLevel = (d, col, at) => { if (d.levels.includes(col)) return toast(tr("Ese campo ya es un nivel de la jerarquía"), true); const l = [...d.levels]; l.splice(at == null ? l.length : at, 0, col); return setLevels(d, l); };
  const moveLevel = (d, from, to) => { const l = [...d.levels], [m] = l.splice(from, 1); l.splice(Math.max(0, Math.min(to, l.length)), 0, m); return setLevels(d, l); };
  const dropLevel = (d, at) => (ev) => { // a level dragged inside the hierarchy reorders it; a column of the same table is added as a level
    if (isAuto(d.table)) return;
    ev.preventDefault(); ev.stopPropagation();
    const pl = ev.dataTransfer.getData("application/x-binam-hlevel");
    if (pl) { const p = JSON.parse(pl); if (p.table === d.table && p.name === d.name) moveLevel(d, p.i, at == null ? d.levels.length - 1 : at); return; }
    try { const f = JSON.parse(ev.dataTransfer.getData("text/plain")); if (f.kind !== "column") return; if (f.table !== d.table) return toast(tr("Los niveles deben ser columnas de la misma tabla"), true); addLevel(d, f.column, at); } catch { /* not a field */ }
  };

  /* ---------- Data pane ---------- */
  const levelEl = (d, c, i) => { const f = { kind: "column", table: d.table, column: c, type: ctype(d.table, c) };
    return h("div", { class: "hfield hlevel", draggable: "true", "data-hlevel": i, "data-col": c, title: c,
      ondragstart: (e) => { e.stopPropagation(); e.dataTransfer.setData("text/plain", JSON.stringify(f)); e.dataTransfer.setData("application/x-binam-hlevel", JSON.stringify({ table: d.table, name: d.name, i })); },
      ondragover: (e) => { if (!isAuto(d.table)) e.preventDefault(); }, ondrop: dropLevel(d, i), ondblclick: () => addField(f) },
    h("span", { class: "ico" }, ico(icOf(f.type), 14)), h("span", { class: "fname" }, label(d, c))); };
  function node(d) {
    const k = d.table + "|" + d.name, on = open.has(k), hf = { kind: "hier", table: d.table, name: d.name }, toggle = (e) => { e.stopPropagation(); on ? open.delete(k) : open.add(k); renderFields(); };
    let icon; try { icon = ico("hierarchy", 14); } catch (e) { icon = ico("table", 14); }
    return h("div", { class: "hwrap" + (on ? " open" : ""), "data-t": d.table, "data-n": d.name },
      h("div", { class: "hfield hier", draggable: "true", "data-hier": d.name, title: tr("Jerarquía: ") + d.levels.map((c) => label(d, c)).join(" › "),
        ondragstart: (e) => { e.stopPropagation(); e.dataTransfer.setData("text/plain", JSON.stringify(hf)); },
        ondragover: (e) => { if (!isAuto(d.table)) e.preventDefault(); }, ondrop: dropLevel(d, null), ondblclick: () => addField(hf) },
      DATAPANE.box(hf), h("span", { class: "harrow", role: "button", "aria-label": on ? "Contraer" : "Expandir", onclick: toggle }, on ? "▾" : "▸"), h("span", { class: "ico" }, icon), h("span", { class: "fname" }, title(d)),
      ),
    on ? h("div", { class: "hlevels" }, d.levels.map((c, i) => levelEl(d, c, i))) : null);
  }
  const wrapOf = (el) => { const w = el.closest(".hwrap"); return w && find(w.dataset.t, w.dataset.n); };
  function draw() {
    const m = meta();
    for (const el of [...document.querySelectorAll("#fieldtree .tbl")]) {
      const th = el.querySelector(".thead"), cols = el.querySelector(".cols"), tn = th && th.textContent.trim(); if (!cols || !tn || el.querySelector(".field.measure") || isAuto(tn)) continue;
      const own = defs().filter((d) => d.table === tn && !isAuto(d.table));
      if (own.length) cols.prepend(...own.map(node));
      for (const fe of [...cols.querySelectorAll(".field")]) { // the date hierarchy sits under the date field
        let f; try { f = JSON.parse(fe.dataset.f); } catch (e) { continue; }
        if (f.kind !== "column" || f.type !== "date") continue;
        const lt = Object.keys(m.tables || {}).find((k) => m.tables[k].auto === `${tn}[${f.column}]`), d = lt && defs().find((x) => x.table === lt);
        if (d) fe.after(node(d));
      }
    }
  }
  const rf0 = window.renderFields;
  window.renderFields = function () { rf0.apply(this, arguments); if (!S.model || S.dtab === "model") return; draw(); ensure(); };

  document.addEventListener("contextmenu", (e) => {
    const hl = e.target.closest("#fieldtree .hlevel"), hr = e.target.closest("#fieldtree .hier"), el = hl || hr; if (!el) return;
    const d = wrapOf(el); if (!d) return;
    e.preventDefault(); const auto = isAuto(d.table), hf = { kind: "hier", table: d.table, name: d.name };
    if (hl) {
      const i = +hl.dataset.hlevel, f = { kind: "column", table: d.table, column: d.levels[i], type: ctype(d.table, d.levels[i]) };
      IX.menu(e.clientX, e.clientY, [{ t: tr("Agregar al cuadro de campo"), fn: () => addField(f) }, ...(auto ? [] : ["-", { t: tr("Subir nivel"), dis: i === 0, fn: () => moveLevel(d, i, i - 1) }, { t: tr("Bajar nivel"), dis: i === d.levels.length - 1, fn: () => moveLevel(d, i, i + 1) },
        { t: tr("Quitar de la jerarquía"), fn: () => (d.levels.length > 1 ? setLevels(d, d.levels.filter((_, k) => k !== i)) : remove(d)) }])]);
    } else {
      IX.menu(e.clientX, e.clientY, [{ t: tr("Agregar al cuadro de campo"), fn: () => addField(hf) }, ...(auto ? [] : [{ t: tr("Cambiar nombre"), fn: () => rename(d) }, { t: tr("Eliminar"), fn: () => remove(d) }]), "-",
        { t: open.has(d.table + "|" + d.name) ? "Contraer" : "Expandir", fn: () => { const k = d.table + "|" + d.name; open.has(k) ? open.delete(k) : open.add(k); renderFields(); } }]);
    }
  });
  function addMenu(f) { // "Agregar a la jerarquía" in a column's field menu
    if (f.kind !== "column" || isAuto(f.table)) return [];
    const hs = defs().filter((d) => d.table === f.table && !isAuto(d.table));
    return hs.length ? [{ t: tr("Agregar a la jerarquía"), sub: hs.map((d) => ({ t: d.name, dis: d.levels.includes(f.column), fn: () => addLevel(d, f.column) })) }] : [];
  }

  /* ---------- automatic date/time ---------- */
  const gAuto = () => { try { return !!JSON.parse(localStorage.getItem("binam.options") || "{}").autoDate; } catch (e) { return false; } }; // global option, saved by Opciones (chrome.js)
  const effective = () => (meta().autodate === undefined ? gAuto() : !!meta().autodate);
  let tried = "", busy = false;
  const missing = () => { // date columns without LocalDateTable (same rule as the server)
    const m = meta(), out = [];
    for (const t of S.model.tables) {
      if (isAuto(t.name) || t.name.startsWith("LocalDateTable_")) continue;
      for (const c of t.columns) if (c.type === "date" && (m.tables || {})[t.name]?.date !== c.name && !Object.values(m.tables || {}).some((x) => x.auto === `${t.name}[${c.name}]`)) out.push(`${t.name}[${c.name}]`);
    }
    return out;
  };
  function ensure() { // with the option on, every date column of a loaded table gets its automatic date table
    if (busy || !S.model || !effective()) return;
    const sig = missing().join("|"); if (!sig || sig === tried) return;
    tried = sig; busy = true;
    api("POST", "/api/autodate/all", { enabled: true, culture: cul() }).then((m) => { S.model = m; busy = false; allVisuals().forEach(sync); renderAll(); }).catch((e) => { busy = false; toast(e.message, true); });
  }
  const setAuto = (on) => { tried = ""; return run(api("POST", "/api/autodate/all", { enabled: on, culture: cul() })); };
  const opt0 = ACT.options;
  ACT.options = function () { // the "archivo actual" checkbox shows the real state of the model; Aceptar applies a change
    const r = opt0.apply(this, arguments), box = document.querySelector(".mdl-modal"); if (!box || !S.model) return r;
    let pending = null;
    const sync = () => { const c = box.querySelector('input[data-k="autoDateFile"]'); if (c) c.checked = pending === null ? effective() : pending; };
    box.addEventListener("change", (e) => {
      if (!e.target.dataset || e.target.dataset.k !== "autoDateFile") return;
      pending = e.target.checked;
      box.pending.set("autodate", async () => { if (pending !== effective() && !(await setAuto(pending))) throw new Error(tr("No se pudo cambiar la fecha y hora automáticas.")); });
    });
    box.addEventListener("click", (e) => { if (e.target.closest(".op-c")) setTimeout(sync, 0); });
    sync(); return r;
  };

  const css = document.createElement("style");
  css.textContent = `.hfield{display:flex;align-items:center;gap:4px;padding:2px 6px;cursor:grab;font-size:12px;white-space:nowrap}.hfield:hover{background:rgba(0,0,0,.06)}
.hfield .harrow{width:12px;cursor:pointer;text-align:center;font-size:10px;color:#605e5c}.hfield .fname{flex:1;overflow:hidden;text-overflow:ellipsis}
.hfield .add{display:none}.hfield:hover .add{display:inline}.hlevels{margin-left:18px;border-left:1px dotted #c8c6c4}.hlevel{padding-left:8px}`;
  document.head.append(css);
  return { find, of, sync, create, rename, remove, setLevels, addLevel, moveLevel, setAuto, ensure, effective, missing, addMenu, isAuto, label, title, open };
})();
