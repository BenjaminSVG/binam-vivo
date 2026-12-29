/* Panel Datos como Desktop 2.161 (notes/68 R47 y R51): casilla siempre visible en cada campo, marca en las tablas usadas y todo por orden alfabético.
   Se carga la última: ordena lo que dejan las demás envolturas de renderFields (medidas en su tabla, jerarquías, carpetas, parámetros). */
(() => {
  const tree = () => document.querySelector("#fieldtree");
  const current = () => (S.view === "report" && S.sel && S.report ? visual(S.sel) : null);
  const same = (it, f) => (f.kind === "hier" ? it.hier === f.name && it.table === f.table
    : f.kind === "measure" ? it.type === "measure" && it.name === f.name
    : it.type !== "measure" && !it.hier && it.table === f.table && it.column === f.column);
  const items = (v) => Object.values(v?.fields || {}).flatMap((l) => (Array.isArray(l) ? l : []));

  function toggle(f, on) {
    const v = current();
    if (on || !v) addField(f);
    else {
      for (const k of Object.keys(v.fields)) if (Array.isArray(v.fields[k])) v.fields[k] = v.fields[k].filter((it) => !same(it, f));
      saveReport(); renderCanvas(); renderViz();
    }
    sync(); // si el visual no admite el campo, la casilla vuelve a quedar sin marcar
  }
  /** Casilla de un campo, una medida o una jerarquía. */
  function box(f) {
    const name = f.column || f.name;
    const b = h("input", { type: "checkbox", class: "add", title: tr("Añadir al visual"), "aria-label": name, onclick: (e) => { e.stopPropagation(); toggle(f, b.checked); }, ondblclick: (e) => e.stopPropagation() });
    b._f = f;
    return b;
  }
  function sync() {
    const t = tree(); if (!t) return;
    const used = items(current());
    t.classList.toggle("nochk", S.view !== "report");
    for (const b of t.querySelectorAll("input.add")) b.checked = used.some((it) => same(it, b._f));
    for (const el of t.querySelectorAll(":scope > .tbl")) {
      const on = [...el.querySelectorAll("input.add")].some((b) => b.checked) || used.some((it) => it.table && it.type !== "measure" && it.table === el.dataset.table)
        || used.some((it) => it.type === "measure" && S.model.measures.some((m) => m.name === it.name && m.home === el.dataset.table));
      el.classList.toggle("used", on);
    }
  }

  const cmp = (a, b) => a.localeCompare(b, "es", { sensitivity: "base", numeric: true });
  const label = (e) => e.querySelector(".fname")?.textContent.trim() || "";
  /** Ordena los campos de un grupo; la jerarquía automática sigue pegada a su fecha y las carpetas van delante. */
  function sortFields(host) {
    const blocks = [];
    for (const e of [...host.children]) {
      const auto = e.classList.contains("hwrap") && window.HU?.isAuto(e.dataset.t);
      if (auto && blocks.length) blocks.at(-1).push(e); else blocks.push([e]);
    }
    const folder = (e) => (e.classList.contains("dfold") ? 0 : 1);
    blocks.sort((a, b) => folder(a[0]) - folder(b[0]) || cmp(label(a[0]), label(b[0])));
    host.append(...blocks.flat());
  }
  function arrange() {
    const t = tree(), tables = [...t.querySelectorAll(":scope > .tbl")];
    for (const el of tables) {
      el.dataset.table = el.querySelector(".thead").textContent.replace(/✎/g, "").trim();
      el.querySelectorAll(".cols, .dfbody").forEach(sortFields);
    }
    // las tablas que solo tienen medidas van primero, como en Desktop
    const measures = (el) => (el.querySelector(".field.measure") && !el.querySelector(".field:not(.measure), .hwrap, .dfold") ? 0 : 1);
    const rank = new Map(tables.map((el) => [el, measures(el)]));
    t.append(...tables.sort((a, b) => rank.get(a) - rank.get(b) || cmp(a.dataset.table, b.dataset.table)));
  }

  window.DATAPANE = { box, sync };
  const fields = window.renderFields;
  window.renderFields = function () {
    fields.apply(this, arguments);
    if (!S.model || !tree() || S.dtab === "model") return;
    arrange(); sync();
  };
  const viz = window.renderViz;
  window.renderViz = function () { viz.apply(this, arguments); if (S.model) sync(); };
})();
