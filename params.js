"use strict";
/* Binam Data: «Parámetro nuevo» (Modelado > Parámetros): menú «Intervalo numérico» / «Campos», diálogo «Parámetros», segmentador generado y
   presentación del parámetro en el panel Datos. Textos, valores por defecto y objetos generados medidos en Desktop 2.159: notes/14-parametros-medido.md.
   Motor: POST /api/parameter/whatif y /api/parameter/fields. Cargado antes de chrome.js; todo corre al hacer clic. */

(() => {
const meta = () => (S.model && S.model.meta) || {};
const fieldParam = (t) => (meta().params || {})[t];
const whatif = (t) => (meta().whatif || {})[t];
// ¿es el campo (columna) de etiquetas de un parámetro de campos? Se usa al soltar un campo en un visual: va a «Valores» como {param}
window.isParamCol = (f) => !!f && f.kind === "column" && !!fieldParam(f.table) && fieldParam(f.table).display === f.column;

const freeName = (base) => { const used = new Set(S.model.tables.map((t) => t.name.toLowerCase())); let n = base, i = 1; while (used.has(n.toLowerCase())) n = `${base} ${++i}`; return n; };
const quote = (s) => "'" + String(s).replace(/'/g, "''") + "'";

function menu(anchor, items) {
  document.querySelectorAll(".mdl-menu").forEach((x) => x.remove());
  const r = (anchor || document.body).getBoundingClientRect();
  const m = h("div", { class: "mdl-menu", role: "menu", "data-menu": "newparam", style: `left:${r.left}px;top:${r.bottom}px` }, items.map(([t, fn]) => h("button", { role: "menuitem", onclick: () => { m.remove(); fn(); } }, t)));
  document.body.append(m);
  setTimeout(() => document.addEventListener("click", () => m.remove(), { once: true }), 0);
}

ACT.newparam = () => {
  if (!S.model) return;
  const anchor = (window.event && window.event.target && window.event.target.closest && window.event.target.closest(".rbtn")) || document.querySelector('.rbtn[data-act="newparam"]');
  menu(anchor, [["Intervalo numérico", () => openParam("range")], ["Campos", () => openParam("fields")]]);
};

/* Segmentador en la página actual: parámetro de intervalo = control deslizante de un valor; parámetro de campos = lista */
function addSlicer(table, column, style) {
  const v = addVisual("slicer");
  v.fields.groups = [{ table, column }];
  v.format = { ...v.format, title: { text: column }, slicer: { style } };
  saveReport(); renderCanvas(); renderViz();
  return v;
}

function openParam(kind0) {
  document.querySelectorAll(".mdl-modal").forEach((x) => x.remove());
  let kind = kind0, chosen = []; // chosen: [{label, table, name, isMeasure}]
  const st = { type: "int", min: "0", max: "20", step: "1", def: "", slicer: true, q: "" }, open = new Set();
  const name = h("input", { id: "pm-name", "aria-label": tr("Nombre"), value: freeName(tr("Parámetro")), oninput: () => sync() });
  const err = h("div", { class: "pm-err", role: "alert", hidden: true });
  const kindSel = h("select", { id: "pm-kind", "aria-label": tr("¿Qué ajustará la variable?"), onchange: (e) => { kind = e.target.value; draw(); } }, [["range", "Intervalo numérico"], ["fields", "Campos"]].map(([v, l]) => h("option", { value: v, selected: v === kind }, l)));
  const body = h("div", { class: "pm-body" });
  const create = h("button", { class: "primary", id: "pm-create", onclick: () => submit() }, "Crear");
  const m = h("div", { class: "mdl-modal", role: "dialog", "aria-modal": "true", "aria-label": tr("Parámetros") },
    h("div", { class: "md-box pm-dlg" }, h("div", { class: "md-h" }, h("b", {}, tr("Parámetros")), h("button", { class: "md-x", "aria-label": tr("Cerrar"), onclick: () => m.remove() }, "✕")),
      h("div", { class: "md-b" },
        h("p", { class: "pm-desc" }, tr("Agregue parámetros a objetos visuales y expresiones DAX para que los usuarios puedan usar segmentaciones de datos para ajustar las entradas y ver resultados diferentes. "), h("a", { href: "https://learn.microsoft.com/power-bi/transform-model/desktop-what-if", target: "_blank", rel: "noopener noreferrer" }, tr("Más información"))),
        h("label", { for: "pm-kind", class: "pm-l" }, tr("¿Qué ajustará la variable?")), kindSel,
        h("label", { for: "pm-name", class: "pm-l" }, tr("Nombre")), name, body, err),
      h("div", { class: "md-f" }, h("span", { class: "sp" }), create, h("button", { id: "pm-cancel", onclick: () => m.remove() }, tr("Cancelar")))));
  m.addEventListener("keydown", (e) => { if (e.key === "Escape") m.remove(); });
  document.body.append(m);

  const num = (id, label, key) => h("div", { class: "pm-f" }, h("label", { for: id, class: "pm-l" }, label), h("input", { id, type: "number", step: "any", "aria-label": label, value: st[key], oninput: (e) => { st[key] = e.target.value; sync(); } }));
  const slicerBox = () => h("label", { class: "pm-chk" }, h("input", { type: "checkbox", id: "pm-slicer", checked: st.slicer, onchange: (e) => { st.slicer = e.target.checked; } }), tr("Agregar segmentación en esta página"));

  function drawFields() {
    const tbls = S.model.tables.filter((t) => !/^LocalDateTable_/.test(t.name)), meas = S.model.measures || [];
    const q = st.q.toLowerCase(), has = (t, n, isM) => chosen.some((c) => c.table === t && c.name === n && c.isMeasure === isM);
    const toggle = (t, n, isM, on) => { if (on) chosen.push({ label: n, table: t, name: n, isMeasure: isM }); else chosen = chosen.filter((c) => !(c.table === t && c.name === n && c.isMeasure === isM)); drawFields_(); sync(); };
    const tree = tbls.map((t) => {
      const items = [...meas.filter((x) => x.home === t.name).map((x) => [x.name, true]), ...t.columns.map((c) => [c.name, false])].filter(([n]) => !q || n.toLowerCase().includes(q) || t.name.toLowerCase().includes(q));
      if (!items.length) return null;
      const isOpen = open.has(t.name) || !!q;
      return h("div", { class: "pm-t" }, h("button", { class: "pm-th", "aria-expanded": isOpen ? "true" : "false", onclick: () => { isOpen ? open.delete(t.name) : open.add(t.name); drawFields_(); } }, h("span", { class: "arrow" }, isOpen ? "▾" : "▸"), ico("table", 14), t.name),
        isOpen ? items.map(([n, isM]) => h("label", { class: "pm-fi" + (isM ? " meas" : ""), "data-field": t.name + "." + n }, h("input", { type: "checkbox", checked: has(t.name, n, isM), onchange: (e) => toggle(t.name, n, isM, e.target.checked) }), ico(isM ? "calc" : "abc", 13), n)) : null);
    });
    let dragI = -1;
    const sel = h("div", { class: "pm-drop" + (chosen.length ? "" : " empty"), id: "pm-sel" }, chosen.length ? chosen.map((c, i) => h("div", { class: "pm-chip", draggable: "true", "data-label": c.label,
      ondragstart: () => { dragI = i; }, ondragover: (e) => e.preventDefault(),
      ondrop: (e) => { e.preventDefault(); if (dragI < 0 || dragI === i) return; const [x] = chosen.splice(dragI, 1); chosen.splice(i, 0, x); dragI = -1; drawFields_(); } },
    h("span", {}, c.label), h("button", { class: "pm-up", title: tr("Mover antes"), "aria-label": tr("Mover antes"), disabled: i === 0, onclick: () => { [chosen[i - 1], chosen[i]] = [chosen[i], chosen[i - 1]]; drawFields_(); } }, "↑"),
    h("button", { class: "pm-dn", title: tr("Mover después"), "aria-label": tr("Mover después"), disabled: i === chosen.length - 1, onclick: () => { [chosen[i + 1], chosen[i]] = [chosen[i], chosen[i + 1]]; drawFields_(); } }, "↓"),
    h("button", { class: "pm-x", title: tr("Quitar"), "aria-label": tr("Quitar ") + c.label, onclick: () => { chosen.splice(i, 1); drawFields_(); sync(); } }, "✕"))) : h("span", { class: "pm-ph" }, tr("Seleccionar campos de la sección Campos")));
    return h("div", { class: "pm-cols" },
      h("div", { class: "pm-left" }, h("label", { class: "pm-l" }, tr("Agregar y reordenar campos")), sel, slicerBox()),
      h("div", { class: "pm-right" }, h("label", { class: "pm-l", for: "pm-q" }, "Campos"), h("input", { id: "pm-q", type: "search", placeholder: tr("Buscar"), "aria-label": tr("Buscar"), value: st.q, oninput: (e) => { st.q = e.target.value; const p = e.target.selectionStart; drawFields_(); const n = $("#pm-q"); n.focus(); n.setSelectionRange(p, p); } }), h("div", { class: "pm-tree" }, tree)));
  }
  function drawFields_() { if (kind === "fields") body.replaceChildren(drawFields()); }
  function draw() {
    err.hidden = true;
    if (kind === "range") {
      const ty = h("select", { id: "pm-type", "aria-label": tr("Tipo de datos"), onchange: (e) => { st.type = e.target.value; } }, [["int", "Número entero"], ["float", "Número decimal"], ["fixed", "Número decimal fijo"]].map(([v, l]) => h("option", { value: v, selected: v === st.type }, l)));
      body.replaceChildren(h("label", { for: "pm-type", class: "pm-l" }, tr("Tipo de datos")), ty,
        h("div", { class: "pm-grid" }, num("pm-min", "Mínimo", "min"), num("pm-max", "Máximo", "max"), num("pm-step", "Incremento", "step"), num("pm-def", "Valor predeterminado", "def")), slicerBox());
    } else drawFields_();
    sync();
  }
  function sync() { create.disabled = !name.value.trim() || (kind === "fields" && !chosen.length); }

  async function submit() {
    err.hidden = true;
    const nm = name.value.trim();
    if (S.model.tables.some((t) => t.name.toLowerCase() === nm.toLowerCase())) { err.textContent = tr("Ya existe una tabla llamada «{0}». Use otro nombre.", nm); err.hidden = false; return; }
    create.disabled = true;
    try {
      if (kind === "range") {
        const min = +st.min, max = +st.max, step = +st.step, d = st.def.trim() === "" ? null : +st.def;
        if (!(step > 0) || !(max >= min)) throw new Error(tr("El mínimo debe ser menor o igual que el máximo y el incremento mayor que cero."));
        if (d !== null && (!(d >= min) || !(d <= max))) throw new Error(tr("El valor predeterminado debe estar entre el mínimo y el máximo."));
        S.model = await api("POST", "/api/parameter/whatif", { name: nm, type: st.type, measure: tr("Valor de ") + nm, min, max, step, default: d });
        if (st.slicer) addSlicer(nm, nm, "slider");
      } else {
        const fields = chosen.map((c) => ({ label: c.label, ref: `${quote(c.isMeasure ? ((S.model.measures || []).find((x) => x.name === c.name) || {}).home || c.table : c.table)}[${c.name}]` }));
        S.model = await api("POST", "/api/parameter/fields", { name: nm, fields_name: nm + " Campos", order_name: nm + " Orden", fields });
        if (st.slicer) addSlicer(nm, nm, "list");
      }
      m.remove(); renderAll(); toast(tr("Parámetro «{0}» creado", nm));
    } catch (e) { err.textContent = e.message; err.hidden = false; sync(); }
  }
  draw();
  name.focus(); name.select();
}

/* ---------- panel Datos: el parámetro se ve como en Desktop (icono de parámetro; la medida «Valor de …» dentro de su tabla) ---------- */
const _rf = window.renderFields;
window.renderFields = function () {
  _rf.apply(this, arguments);
  if (!S.model || S.dtab === "model") return;
  const wi = meta().whatif || {}, fp = meta().params || {};
  for (const el of [...document.querySelectorAll("#fieldtree .tbl")]) {
    const head = el.querySelector(".thead"); if (!head) continue;
    const tn = head.textContent.trim();
    if (!wi[tn] && !fp[tn]) continue;
    if (el.querySelector(".field.measure") && !el.querySelector(".field:not(.measure)")) continue; // el grupo global «Medidas» (solo medidas), no una tabla
    el.classList.add("param");
    const ic = head.querySelector(".ico, svg"); if (ic && window.ico) { const n = ico("param", 16); n.classList.add("pm-ico"); ic.replaceWith(n); }
    if (wi[tn]) {
      const mf = [...document.querySelectorAll("#fieldtree .field.measure")].find((f) => f.querySelector(".fname").textContent === wi[tn].measure);
      const cols = el.querySelector(".cols");
      if (mf && cols) { const grp = mf.closest(".tbl"); cols.append(mf); if (grp && grp !== el && !grp.querySelector(".field")) grp.remove(); }
    }
    for (const f of el.querySelectorAll(".field:not(.measure)")) { if (fp[tn] && f.querySelector(".fname").textContent === fp[tn].display) f.classList.add("param-col"); }
  }
};
})();
