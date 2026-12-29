"use strict";
/* Binam Data: Insertar > Agregar un minigráfico (tabla o matriz seleccionada). Medido en Desktop 2.159 (notes/25-medicion-vcalc2.md):
   diálogo «Agregar un minigráfico» con «Eje Y» (campo + «Resumen», desactivado para medidas), «Eje X» (campo) y «Aplicar grupo de
   cálculo a» (Minigráfico completo / Valores individuales); «Crear» añade al pozo Valores el campo «<Y> por <X>» (menú: Quitar campo,
   Cambiar nombre, Mover, Editar minigráfico) y una columna con una línea por fila y por el total. El visual guarda
   `sparks: [{y: {type: "measure", name} | {table, column, agg}, x: {table, column}, apply}]` (en PBIR: SparklineData).
   La línea se dibuja con la serie del eje X por cada fila (consulta propia). Cargado después de elements.js. */

const SP = (() => {
  const OK = new Set(["table", "matrix"]);
  const AGGS = [["SUM", "Suma"], ["AVERAGE", "Promedio"], ["MIN", "Mínimo"], ["MAX", "Máximo"], ["COUNT", "Recuento"], ["DISTINCTCOUNT", "Recuento (distinto)"]];
  const nameOf = (s) => `${s.y.type === "measure" ? s.y.name : s.y.column} por ${s.x.column}`;
  const ySpec = (s) => specOf([s.y.type === "measure" ? { type: "measure", name: s.y.name } : { agg: s.y.agg || "SUM", table: s.y.table, column: s.y.column }]);
  const sparks = (v) => (v && OK.has(v.type) && v.sparks) || [];
  const line = (ys, color) => {
    const W = 80, H = 18, a = (ys || []).filter((y) => typeof y === "number");
    if (a.length < 2) return h("td", { class: "spk" }, a.length ? svg("svg", { width: W, height: H, class: "sparkline" }, svg("circle", { cx: W / 2, cy: H / 2, r: 1.8, fill: color })) : "");
    const lo = Math.min(...a), hi = Math.max(...a);
    return h("td", { class: "spk" }, svg("svg", { width: W, height: H, class: "sparkline" }, svg("polyline", { points: a.map((y, i) => ((i / (a.length - 1)) * (W - 2) + 1) + "," + (H - 2 - ((y - lo) / (hi - lo || 1)) * (H - 4))).join(" "), fill: "none", stroke: color, "stroke-width": 1.4 })));
  };
  // series por clave de fila y del total, de cada minigráfico del visual (nr = campos de fila)
  async function load(v, nr) {
    const base = queryFor(v), out = [];
    for (const s of sparks(v)) {
      const x = [s.x.table, s.x.column], ms = ySpec(s);
      const r = await api("POST", "/api/query", { groups: base.groups.slice(0, nr).concat([x]), measures: ms, filters: base.filters, limit: 5000 });
      const t = await api("POST", "/api/query", { groups: [x], measures: ms, filters: base.filters, limit: 1000 });
      const m = new Map();
      (r.rows || []).forEach((row) => { const k = row.slice(0, nr).join("\u0000"); if (!m.has(k)) m.set(k, []); m.get(k).push(row[nr + 1]); });
      out.push({ name: nameOf(s), m, tot: (t.rows || []).map((row) => row[1]) });
    }
    const color = (typeof fo === "function" && fo(v, "tbl", "sparkColor")) || "#118DFF";
    return { names: out.map((o) => o.name), cells: (key) => out.map((o) => line(o.m.get(key.join("\u0000")), color)), total: () => out.map((o) => line(o.tot, color)) };
  }

  // diálogo con el mismo aspecto que los de chrome.js (que no se exporta)
  const dlg = (title, body, foot) => {
    document.querySelectorAll(".mdl-modal").forEach((x) => x.remove());
    const m = h("div", { class: "mdl-modal", role: "dialog", "aria-modal": "true", "aria-label": title },
      h("div", { class: "md-box" }, h("div", { class: "md-h" }, h("b", {}, title), h("button", { class: "md-x", "aria-label": tr("Cerrar"), onclick: () => m.remove() }, "✕")), h("div", { class: "md-b" }, body), h("div", { class: "md-f" }, foot)));
    m.addEventListener("keydown", (e) => { if (e.key === "Escape") m.remove(); });
    document.body.append(m);
    return m;
  };

  // modelo: medidas y columnas
  const fieldOpts = (cols) => {
    const g = [];
    if (!cols) g.push(h("optgroup", { label: tr("Medidas") }, S.model.measures.map((m) => h("option", { value: "m|" + m.name }, m.name))));
    S.model.tables.forEach((t) => g.push(h("optgroup", { label: t.name }, t.columns.map((c) => h("option", { value: "c|" + t.name + "|" + c.name }, c.name)))));
    return [h("option", { value: "" }, tr("Seleccionar un campo")), ...g];
  };
  const parse = (val) => { const p = val.split("|"); return p[0] === "m" ? { type: "measure", name: p.slice(1).join("|") } : { table: p[1], column: p.slice(2).join("|") }; };

  function open(edit) {
    const v = visual(S.sel);
    if (!v || !OK.has(v.type)) return toast(tr("Seleccione una tabla o una matriz para agregar un minigráfico."), true);
    const y = h("select", { id: "sp-y", "aria-label": tr("Eje Y") }, fieldOpts(false)), agg = h("select", { id: "sp-agg", "aria-label": tr("Resumen"), disabled: true }, AGGS.map(([k, l]) => h("option", { value: k }, l)));
    const x = h("select", { id: "sp-x", "aria-label": tr("Eje X") }, fieldOpts(true));
    const ap = h("select", { id: "sp-apply", "aria-label": tr("Aplicar grupo de cálculo a") }, h("option", { value: "Point" }, "Valores individuales"), h("option", { value: "Sparkline" }, tr("Minigráfico completo")));
    y.onchange = () => { agg.disabled = !y.value.startsWith("c|"); };
    const cur = edit != null ? v.sparks[edit] : null;
    if (cur) {
      y.value = cur.y.type === "measure" ? "m|" + cur.y.name : "c|" + cur.y.table + "|" + cur.y.column; y.onchange();
      if (cur.y.agg) agg.value = cur.y.agg;
      x.value = "c|" + cur.x.table + "|" + cur.x.column; ap.value = cur.apply === "Sparkline" ? "Sparkline" : "Point";
    }
    const ok = h("button", { class: "primary", id: "sp-ok", onclick: () => {
      if (!y.value || !x.value) return toast(tr("Seleccione el eje Y y el eje X."), true);
      const yy = parse(y.value), s = { y: yy.type === "measure" ? yy : { ...yy, agg: agg.value }, x: parse(x.value), apply: ap.value };
      if (cur) v.sparks[edit] = s; else (v.sparks = v.sparks || []).push(s);
      m.remove(); saveReport(); redrawVisual(v);
    } }, cur ? "Aceptar" : "Crear");
    const m = dlg(cur ? tr("Editar minigráfico") : tr("Agregar un minigráfico"), [
      h("p", {}, tr("Los minigráficos son gráficos sencillos que se pueden agregar a las columnas de una tabla o matriz.")),
      h("div", { class: "sp-row" }, h("div", {}, h("label", {}, "Eje Y"), y), h("div", {}, h("label", {}, "Resumen"), agg)),
      h("label", {}, "Eje X"), x, h("label", {}, tr("Aplicar grupo de cálculo a")), ap], [h("span", { class: "sp" }), ok, h("button", { onclick: () => m.remove() }, tr("Cancelar"))]);
    return m;
  }
  ACT.spark = () => open();
  return { load, sparks, open, nameOf, ySpec };
})();
