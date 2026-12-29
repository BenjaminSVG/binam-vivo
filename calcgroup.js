"use strict";
/* Binam Data: grupos de cálculo. Botón «Grupo de cálculo» de la Vista de modelo (Inicio > Cálculos), aviso de medidas implícitas, editor del grupo
   (tabla, columna, precedencia, elementos con DAX y cadena de formato dinámico) y presentación en el panel Datos.
   Flujo, textos y objetos generados medidos en Desktop 2.159: notes/17-grupos-calculo-medido.md. Motor: POST/DELETE /api/calcgroup.
   Cargado después de params.js; todo corre al hacer clic. */

(() => {
const groups = () => (S.model && S.model.calcgroups) || [];
const find = (t) => groups().find((g) => g.table.toLowerCase() === String(t).toLowerCase());
// nombres que propone Desktop (es-ES): «Grupo de cálculo», «Columna de grupo de cálculo», «Elemento de cálculo»; los repetidos llevan « 2», « 3»…
const NAMES = { table: "Grupo de cálculo", col: tr("Columna de grupo de cálculo"), item: tr("Elemento de cálculo") };
const uniq = (base, used) => { const u = new Set(used.map((x) => x.toLowerCase())); let n = base, i = 1; while (u.has(n.toLowerCase())) n = `${base} ${++i}`; return n; };

// Formato dinámico de una celda (cadena de formato que devuelve el elemento de cálculo); null = usar el formato de la medida
window.dfv = (x, f) => { try { return PBIFMT.format(x, String(f), visualCulture()); } catch (e) { return null; } };

function confirmImplicit() {
  return new Promise((res) => {
    const done = (v) => { m.remove(); res(v); };
    const m = h("div", { class: "mdl-modal", role: "dialog", "aria-modal": "true", "aria-label": tr("Este cambio desaconsejará las medidas implícitas") },
      h("div", { class: "md-box cg-confirm" }, h("div", { class: "md-h" }, h("b", {}, tr("Este cambio desaconsejará las medidas implícitas")), h("button", { class: "md-x", "aria-label": tr("Cerrar"), onclick: () => done(false) }, "✕")),
        h("div", { class: "md-b" }, h("p", {}, tr("Al agregar un grupo de cálculo, se desaconsejarán las medidas implícitas en este modelo. Esto significa que tendrás que crear medidas explícitas para agregar columnas de datos."))),
        h("div", { class: "md-f" }, h("span", { class: "sp" }), h("button", { class: "primary", id: "cg-yes", onclick: () => done(true) }, "Sí"), h("button", { id: "cg-no", onclick: () => done(false) }, tr("Cancelar")))));
    m.addEventListener("keydown", (e) => { if (e.key === "Escape") done(false); });
    document.body.append(m);
    m.querySelector("#cg-yes").focus();
  });
}

ACT.newcalcgroup = async () => {
  if (!S.model) return;
  const first = !groups().length && !(S.model.meta || {}).discourageImplicit;
  if (first && !(await confirmImplicit())) return;
  const name = uniq(NAMES.table, [...S.model.tables.map((t) => t.name)]);
  try {
    S.model = await api("POST", "/api/calcgroup", { name, column: NAMES.col, discourage: true, items: [{ name: NAMES.item, expr: "SELECTEDMEASURE()" }] });
  } catch (e) { toast(e.message, true); return; }
  S.dtab = "tables"; renderAll();
  openEditor(name);
};
ACT.editcalcgroup = (t) => { if (S.model && find(t)) openEditor(t); };

function openEditor(table) {
  document.querySelectorAll(".mdl-modal").forEach((x) => x.remove());
  const g = find(table);
  const st = { old: g.table, name: g.table, col: g.column, prec: String(g.precedence), sel: 0, items: g.items.map((i) => ({ name: i.name, expr: i.expr, fmt: i.fmt || "", dyn: !!i.fmt })) };
  const err = h("div", { class: "pm-err cg-err", id: "cg-err", role: "alert", hidden: true });
  const say = (t) => { err.textContent = t || ""; err.hidden = !t; };
  const list = h("div", { class: "cg-list", id: "cg-items", role: "listbox", "aria-label": tr("Orden del elemento de cálculo") }), right = h("div", { class: "cg-right", id: "cg-item" });
  const inp = (id, label, key, type = "text") => h("div", { class: "cg-f" }, h("label", { for: id, class: "pm-l" }, label), h("input", { id, type, "aria-label": label, value: st[key], oninput: (e) => { st[key] = e.target.value; } }));
  const m = h("div", { class: "mdl-modal", role: "dialog", "aria-modal": "true", "aria-label": tr("Grupo de cálculo") },
    h("div", { class: "md-box cg-dlg" }, h("div", { class: "md-h" }, h("b", {}, tr("Grupo de cálculo")), h("button", { class: "md-x", "aria-label": tr("Cerrar"), onclick: () => m.remove() }, "✕")),
      h("div", { class: "md-b cg-body" },
        h("div", { class: "cg-left" }, inp("cg-name", "Nombre", "name"), inp("cg-col", tr("Nombre de columna"), "col"), inp("cg-prec", "Precedencia", "prec", "number"),
          h("label", { class: "pm-l" }, tr("Orden del elemento de cálculo")), list,
          h("button", { class: "cg-add", id: "cg-add", onclick: () => { const n = uniq(NAMES.item, st.items.map((i) => i.name)); st.items.push({ name: n, expr: "SELECTEDMEASURE()", fmt: "", dyn: false }); st.sel = st.items.length - 1; drawList(); drawItem(); } }, tr("+ Nuevo elemento de cálculo"))),
        right, err),
      h("div", { class: "md-f" }, h("button", { class: "cg-del", id: "cg-del", onclick: del }, tr("Eliminar grupo")), h("span", { class: "sp" }), h("button", { class: "primary", id: "cg-apply", onclick: apply }, tr("Aplicar")), h("button", { id: "cg-close", onclick: () => m.remove() }, "Cerrar"))));
  m.addEventListener("keydown", (e) => { if (e.key === "Escape") m.remove(); });
  document.body.append(m);

  function drawList() {
    list.replaceChildren(...st.items.map((it, i) => h("div", { class: "cg-it" + (i === st.sel ? " on" : ""), role: "option", "aria-selected": i === st.sel ? "true" : "false", "data-item": it.name },
      h("button", { class: "cg-pick", onclick: () => { st.sel = i; drawList(); drawItem(); } }, it.name || tr("(sin nombre)")),
      h("button", { class: "cg-up", title: tr("Mover antes"), "aria-label": tr("Mover antes ") + it.name, disabled: i === 0, onclick: () => { [st.items[i - 1], st.items[i]] = [st.items[i], st.items[i - 1]]; if (st.sel === i) st.sel = i - 1; else if (st.sel === i - 1) st.sel = i; drawList(); } }, "↑"),
      h("button", { class: "cg-dn", title: tr("Mover después"), "aria-label": tr("Mover después ") + it.name, disabled: i === st.items.length - 1, onclick: () => { [st.items[i + 1], st.items[i]] = [st.items[i], st.items[i + 1]]; if (st.sel === i) st.sel = i + 1; else if (st.sel === i + 1) st.sel = i; drawList(); } }, "↓"),
      h("button", { class: "cg-x", title: tr("Quitar"), "aria-label": tr("Quitar ") + it.name, disabled: st.items.length < 2, onclick: () => { st.items.splice(i, 1); st.sel = Math.max(0, Math.min(st.sel, st.items.length - 1)); drawList(); drawItem(); } }, "✕"))));
  }
  function drawItem() {
    const it = st.items[st.sel];
    const nm = h("input", { id: "cg-iname", "aria-label": tr("Nombre del elemento"), value: it.name, oninput: (e) => { it.name = e.target.value; const b = list.querySelectorAll(".cg-pick")[st.sel]; if (b) { b.textContent = it.name || tr("(sin nombre)"); b.closest(".cg-it").dataset.item = it.name; } } });
    const ex = h("textarea", { id: "cg-expr", "aria-label": tr("Expresión DAX del elemento"), class: "cg-dax", spellcheck: "false", placeholder: "SELECTEDMEASURE()", oninput: (e) => { it.expr = e.target.value; } });
    ex.value = it.expr; DaxEd.suggest(ex);
    const fm = h("textarea", { id: "cg-fmt", "aria-label": tr("Expresión DAX de la cadena de formato"), class: "cg-dax", spellcheck: "false", hidden: !it.dyn, oninput: (e) => { it.fmt = e.target.value; } });
    fm.value = it.fmt; DaxEd.suggest(fm);
    const lab = h("span", { id: "cg-dynl" }, it.dyn ? "Sí" : "No");
    const dyn = h("input", { type: "checkbox", id: "cg-dyn", role: "switch", "aria-label": tr("Cadena de formato dinámico"), checked: it.dyn, onchange: (e) => {
      it.dyn = e.target.checked; if (it.dyn && !it.fmt) { it.fmt = '""'; fm.value = it.fmt; } fm.hidden = !it.dyn; fl.hidden = !it.dyn; lab.textContent = it.dyn ? "Sí" : "No";
    } });
    const fl = h("label", { for: "cg-fmt", class: "pm-l", hidden: !it.dyn }, tr("Cadena de formato"));
    right.replaceChildren(h("label", { for: "cg-iname", class: "pm-l" }, tr("Nombre del elemento")), nm,
      h("label", { for: "cg-expr", class: "pm-l" }, tr("Expresión DAX (use SELECTEDMEASURE() para la medida a la que se aplica el elemento)")), ex,
      h("div", { class: "pm-l" }, tr("Cadena de formato dinámico")), h("label", { class: "cg-sw" }, dyn, lab), fl, fm);
  }

  async function apply() {
    say("");
    const body = { name: st.name.trim(), old: st.old, column: st.col.trim(), precedence: Math.trunc(+st.prec || 0), replace: true, items: st.items.map((i) => ({ name: i.name, expr: i.expr, fmt: i.dyn ? i.fmt : "" })) };
    try {
      S.model = await api("POST", "/api/calcgroup", body);
      st.old = body.name; st.name = body.name; st.col = body.column; st.prec = String(body.precedence);
      renderAll(); toast(tr("Grupo de cálculo «{0}» actualizado", body.name));
    } catch (e) { say(e.message); }
  }
  let sure = false;
  async function del(e) {
    if (!sure) { sure = true; e.currentTarget.textContent = tr("¿Eliminar? Confirmar"); say(`Se eliminará el grupo «${st.old}» y su tabla. Pulse de nuevo para confirmar.`); return; }
    try { S.model = await api("DELETE", "/api/calcgroup?name=" + encodeURIComponent(st.old)); m.remove(); renderAll(); toast(tr("Grupo de cálculo eliminado")); } catch (e) { say(e.message); }
  }
  drawList(); drawItem();
  m.querySelector("#cg-name").focus();
}

/* ---------- panel Datos: la tabla del grupo lleva su icono y un lápiz para editarla (la columna Ordinal ya va oculta por meta.cols) ---------- */
const _rfCg = window.renderFields;
window.renderFields = function () {
  _rfCg.apply(this, arguments);
  if (!S.model || S.dtab === "model" || !groups().length) return;
  for (const el of [...document.querySelectorAll("#fieldtree .tbl")]) {
    const head = el.querySelector(".thead"); if (!head) continue;
    const tn = head.textContent.replace(/✎/g, "").trim(), g = find(tn);
    if (!g || el.classList.contains("calcgroup")) continue;
    el.classList.add("calcgroup");
    const ic = head.querySelector(".ico, svg"); if (ic && window.ico) { const n = ico("calcgroup", 16); n.classList.add("cg-ico"); ic.replaceWith(n); }
    head.append(h("button", { class: "link cg-edit", title: tr("Editar grupo de cálculo"), "aria-label": tr("Editar grupo de cálculo ") + g.table, onclick: (e) => { e.stopPropagation(); openEditor(g.table); } }, "✎"));
  }
};
})();
