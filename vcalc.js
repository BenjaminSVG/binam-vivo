"use strict";
/* Binam Data: cálculos visuales. Modo de edición del visual seleccionado (Inicio > Cálculos > Nuevo cálculo visual y menús contextuales):
   «Volver al informe», barra de fórmulas «Cálculo =» con ✗ ✓ y fx (11 plantillas), guía 1/2-2/2, lista de campos del visual
   (clic = insertar [Campo]; ojo = ocultar/mostrar), cálculos del visual con formato. Medido en Desktop 2.159: notes/08-inicio-medido.md.
   Motor: `vcalcs` y `hide` en POST /api/query (crates/binam/src/vcalc.rs). El visual guarda `vcalcs` [{label, expr, fmt}] y
   `vcalcHide` [columnas]; se persisten con el informe (saveReport). Cargado después de interact.js. */

const VC = (() => {
  const TYPES = new Set(["table", "bar", "column", "line", "area", "stackbar", "stackcol", "pctbar", "pctcol", "stackarea", "pctarea", "combo", "combostack", "card", "multicard", "matrix"]);
  const ok = (v) => v && TYPES.has(v.type) && !v._asTable;
  const q0 = queryFor, fv0 = fv;
  // el visual pide sus cálculos al motor; los campos ocultos se quitan allí (siguen disponibles para los cálculos)
  queryFor = function (v) {
    const q = q0.apply(this, arguments);
    // matriz con campo en Columnas: el motor evalúa cada celda con sus totales y el eje COLUMNS (notes/25)
    if (v && v.type === "matrix" && ser(v).length && q.groups.length >= 2) q.matrix = q.groups.length - 1;
    if (v && ok(v) && (v.vcalcs || []).length) { q.vcalcs = v.vcalcs.map((c) => ({ label: c.label, expr: c.expr })); if ((v.vcalcHide || []).length) q.hide = v.vcalcHide; }
    return q;
  };
  // formato propio del cálculo (cadena de formato) por encima del formato del visual
  fv = function (v, x, label) {
    const c = v && typeof x === "number" && (v.vcalcs || []).find((k) => k.fmt && k.label === label);
    if (c) { try { return PBIFMT.format(x, String(c.fmt), visualCulture()); } catch (e) { /* formato inválido: formato del visual */ } }
    return fv0.apply(this, arguments);
  };

  const NAMES = ["Personalizado", "Suma en ejecución", "Promedio móvil", "Porcentaje de elementos primarios", "Porcentaje de total general", "Promedio de elementos secundarios", "Frente a la anterior", "Frente a siguiente", "Frente a los primeros", "Frente a los últimos", "Búsqueda de un valor con contexto", "Buscar un valor con totales"];
  // DAX de las plantillas medido en Desktop 2.159 (notes/23): Desktop deja marcadores [Campo], Eje, WindowSize, [Columna], SearchValue; aquí se rellenan con el campo del visual
  const tplExpr = (name, c) => {
    const V = "[" + c.v + "]", G = "[" + c.g + "]", K = c.k == null ? "\"valor\"" : typeof c.k === "number" ? c.k : "\"" + String(c.k).replace(/"/g, "\"\"") + "\"";
    return {
      "Personalizado": "", "Suma en ejecución": `RUNNINGSUM(${V})`, "Promedio móvil": `MOVINGAVERAGE(${V}, 2)`,
      "Porcentaje de elementos primarios": `DIVIDE(${V}, COLLAPSE(${V}, ROWS))`, "Porcentaje de total general": `DIVIDE(${V}, COLLAPSEALL(${V}, ROWS))`,
      "Promedio de elementos secundarios": `EXPAND(AVERAGE(${V}), ROWS)`, "Frente a la anterior": `${V} - PREVIOUS(${V})`, "Frente a siguiente": `${V} - NEXT(${V})`,
      "Frente a los primeros": `${V} - FIRST(${V})`, "Frente a los últimos": `${V} - LAST(${V})`,
      "Búsqueda de un valor con contexto": `LOOKUP(${V}, ${G}, ${K})`, "Buscar un valor con totales": `LOOKUPWITHTOTALS(${V}, ${G}, ${K})`,
    }[name];
  };
  const NAME_OF = Object.fromEntries(NAMES.slice(1).map((n) => [n, n])); // medido: la plantilla pone su nombre del menú como nombre del cálculo

  let st = null, host = null, timer = 0, seq = 0;
  const cur = () => (st && visual(st.vid)) || null;
  // medido: nombres por defecto «Cálculo», «Cálculo 1», «Cálculo 2»…; un nombre repetido recibe un dígito pegado («Cálculo 2» -> «Cálculo 21», «Cálculo» -> «Cálculo1»)
  const uniq = (base, used) => { const u = new Set(used.map((x) => x.toLowerCase())); let n = base, i = 0; const sp = base === "Cálculo" ? " " : ""; while (u.has(n.toLowerCase())) n = base + sp + ++i; return n; };
  const hasSeen = () => { try { return localStorage.getItem("binam.vcalc.coach") === "1"; } catch (e) { return false; } };
  const seen = () => { try { localStorage.setItem("binam.vcalc.coach", "1"); } catch (e) { /* sin almacenamiento */ } };

  // columnas del resultado del visual con los cálculos anteriores al que se edita; `ng` = columnas de agrupación
  async function context(v, upto) {
    const base = queryFor(v), q = { ...base, hide: undefined, vcalcs: (v.vcalcs || []).slice(0, upto).map((c) => ({ label: c.label, expr: c.expr })), limit: 50 };
    const r = await api("POST", "/api/query", q);
    return { cols: r.columns, ng: base.groups.length, first: r.rows[0] ? r.rows[0][0] : null };
  }

  async function validate() {
    const my = ++seq, v = cur(); if (!v) return;
    const expr = st.expr.trim(), msg = host.querySelector("#vc-msg"), go = host.querySelector("#vc-ok");
    const used = (v.vcalcs || []).filter((_, i) => i !== st.idx).map((c) => c.label).concat((st.cols || []).slice(0, st.ng));
    let err = "";
    if (!st.name.trim()) err = tr("Escriba un nombre para el cálculo.");
    else if (used.some((n) => n.toLowerCase() === st.name.trim().toLowerCase())) err = tr("Ya existe un campo con ese nombre en el visual.");
    else if (!expr) err = tr("Escriba la expresión del cálculo.");
    let preview = "";
    if (!err) {
      try {
        const before = st.idx < 0 ? (v.vcalcs || []).length : st.idx;
        const q = { ...queryFor(v), hide: undefined, vcalcs: (v.vcalcs || []).slice(0, before).map((c) => ({ label: c.label, expr: c.expr })).concat([{ label: st.name.trim(), expr }]), limit: 50 };
        const r = await api("POST", "/api/query", q); if (my !== seq) return;
        const k = r.columns.length - 1;
        preview = r.rows.slice(0, 4).map((x) => (x[k] == null ? "(en blanco)" : typeof x[k] === "number" ? +x[k].toFixed(4) : x[k])).join(" · ");
      } catch (e) { if (my !== seq) return; err = e.message; }
    }
    st.valid = !err; msg.className = "vc-msg " + (err ? "bad" : "good"); msg.textContent = err || tr("Expresión válida") + (preview ? ": " + preview : "");
    msg.setAttribute("role", err ? "alert" : "status"); go.disabled = !!err;
  }
  const later = () => { clearTimeout(timer); timer = setTimeout(validate, 220); };

  function insert(txt) {
    const ta = host.querySelector("#vc-expr"), a = ta.selectionStart ?? ta.value.length, b = ta.selectionEnd ?? a;
    ta.value = ta.value.slice(0, a) + txt + ta.value.slice(b); ta.selectionStart = ta.selectionEnd = a + txt.length; ta.focus(); st.expr = ta.value; later();
  }
  function setExpr(t) { st.expr = t; const ta = host.querySelector("#vc-expr"); ta.value = t; ta.focus(); ta.selectionStart = ta.selectionEnd = t.length; if (!host.querySelector("#vc-name").value || /^Cálculo( \d+)?$/.test(st.name)) { /* conserva el nombre */ } later(); }

  function tplMenu(btn) {
    host.querySelector(".vc-fxm")?.remove();
    const m = h("div", { class: "vc-fxm", role: "menu" }, NAMES.map((n) => h("button", { role: "menuitem", "data-tpl": n, onclick: () => { m.remove(); applyTpl(n); } }, n)));
    btn.after(m);
  }
  function applyTpl(n) {
    const c = { v: st.cols[st.ng] || st.cols[st.cols.length - 1], g: st.cols[0], k: st.first };
    setExpr(tplExpr(n, c));
    if (n !== "Personalizado" && (st.idx >= 0 ? false : /^Cálculo( \d+)?$/.test(st.name))) { st.name = uniq(NAME_OF[n], (cur().vcalcs || []).map((x) => x.label).concat(st.cols)); host.querySelector("#vc-name").value = st.name; }
  }

  async function commit() {
    const v = cur(); if (!v || !st.valid) return;
    v.vcalcs = v.vcalcs || [];
    const item = { label: st.name.trim(), expr: st.expr.trim(), ...(st.fmt.trim() ? { fmt: st.fmt.trim() } : {}) };
    if (st.idx >= 0) { const old = v.vcalcs[st.idx].label; v.vcalcs[st.idx] = item; if (old !== item.label) renameRefs(v, old, item.label); } else v.vcalcs.push(item);
    saveReport(); redrawVisual(v); await open(v, -1, true);
  }
  // al renombrar un cálculo se actualizan las referencias [Nombre] de los posteriores y su ocultación
  function renameRefs(v, a, b) {
    const re = new RegExp("\\[" + a.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\]", "gi");
    v.vcalcs.forEach((c) => { c.expr = c.expr.replace(re, "[" + b + "]"); });
    v.vcalcHide = (v.vcalcHide || []).map((x) => (x.toLowerCase() === a.toLowerCase() ? b : x));
  }
  function remove(i) {
    const v = cur(), gone = v.vcalcs[i].label; v.vcalcs.splice(i, 1);
    v.vcalcHide = (v.vcalcHide || []).filter((x) => x.toLowerCase() !== gone.toLowerCase());
    if (!v.vcalcs.length) delete v.vcalcs;
    if (!(v.vcalcHide || []).length) delete v.vcalcHide;
    saveReport(); redrawVisual(v); open(v, -1, true);
  }
  function toggleHide(col) {
    const v = cur(), s = new Set((v.vcalcHide || []).map((x) => x.toLowerCase())), k = col.toLowerCase();
    s.has(k) ? s.delete(k) : s.add(k);
    v.vcalcHide = [...s].map((l) => (st.all || []).find((c) => c.toLowerCase() === l) || l);
    if (!v.vcalcHide.length) delete v.vcalcHide;
    saveReport(); redrawVisual(v); open(v, st.idx, true);
  }

  function render() {
    const v = cur(); if (!host || !v) return;
    const hid = new Set((v.vcalcHide || []).map((x) => x.toLowerCase()));
    const fields = (st.all || []).map((c, i) => {
      const grp = i < st.ng, h_ = hid.has(c.toLowerCase());
      return h("span", { class: "vc-chip" + (h_ ? " off" : "") + (grp ? " grp" : ""), "data-col": c }, h("button", { class: "vc-ref", title: tr("Insertar [") + c + tr("] en la fórmula"), onclick: () => insert("[" + c + "]") }, c),
        grp ? null : h("button", { class: "vc-eye", "aria-label": (h_ ? "Mostrar " : "Ocultar ") + c, "aria-pressed": String(h_), title: h_ ? tr("Mostrar el campo") : tr("Ocultar el campo"), onclick: () => toggleHide(c) }, ico(h_ ? "eyeoff" : "eye", 14)));
    });
    const list = (v.vcalcs || []).map((c, i) => h("div", { class: "vc-item" + (i === st.idx ? " on" : ""), "data-i": i },
      h("b", {}, c.label), h("code", {}, " = " + c.expr), c.fmt ? h("i", { class: "vc-f" }, "  [" + c.fmt + "]") : null,
      h("button", { class: "vc-edit", "aria-label": tr("Editar ") + c.label, onclick: () => open(v, i, true) }, "Editar"),
      h("button", { class: "vc-del", "aria-label": tr("Quitar ") + c.label, onclick: () => remove(i) }, "Quitar")));
    const coach = st.coach ? h("div", { class: "vc-coach", role: "note" }, st.coach === 1
      ? [h("b", {}, tr("Elegir una plantilla (1 de 2)")), tr(" Seleccione el botón Fx para ver las plantillas de cálculos visuales comunes. Elija entre una suma en ejecución, una media móvil y mucho más. "), h("button", { id: "vc-next", onclick: () => { st.coach = 2; render(); } }, "Siguiente")]
      : [h("b", {}, tr("Editar en la barra de fórmulas (2 de 2)")), tr(" Para crear o modificar un cálculo, escriba directamente en la barra de fórmulas. Tenga en cuenta que solo puede hacer referencia a los datos que ya están en el objeto visual. "), h("button", { id: "vc-got", onclick: () => { st.coach = 0; seen(); render(); } }, "Entendido")]) : "";
    host.replaceChildren(
      h("div", { class: "vc-top" }, h("button", { id: "vc-back", class: "vc-link", onclick: close }, tr("← Volver al informe")), h("span", { class: "vc-t" }, tr("Cálculo visual · ") + (vtitle(v) || v.type))),
      coach,
      h("div", { class: "vc-bar" },
        h("input", { id: "vc-name", "aria-label": tr("Nombre del cálculo"), value: st.name, oninput: (e) => { st.name = e.target.value; later(); } }),
        h("span", { class: "vc-eq" }, "="),
        h("textarea", { id: "vc-expr", rows: 2, spellcheck: "false", placeholder: tr("Cálculo ="), "aria-label": tr("Fórmula del cálculo visual"), oninput: (e) => { st.expr = e.target.value; later(); },
          onkeydown: (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); if (st.valid) commit(); } if (e.key === "Escape") cancel(); } }, st.expr),
        h("button", { id: "vc-cancel", class: "vc-b", "aria-label": tr("Descartar cambios"), title: tr("Descartar"), onclick: cancel }, ico("xmark", 14)),
        h("button", { id: "vc-ok", class: "vc-b ok", "aria-label": tr("Aplicar el cálculo"), title: tr("Aplicar (Entrar)"), disabled: !st.valid, onclick: commit }, ico("chk", 14)),
        h("button", { id: "vc-fx", class: "vc-b", "aria-label": tr("Plantillas de cálculo visual"), title: tr("Plantillas"), "aria-haspopup": "menu", onclick: (e) => tplMenu(e.currentTarget) }, "fx")),
      h("div", { class: "vc-row" }, h("label", {}, "Formato ", h("input", { id: "vc-fmt", "aria-label": tr("Cadena de formato del cálculo"), placeholder: tr("p. ej. #,0.00 o 0.0%"), value: st.fmt, oninput: (e) => { st.fmt = e.target.value; } })), h("div", { id: "vc-msg", class: "vc-msg" }, "")),
      h("div", { class: "vc-fields" }, h("span", { class: "vc-lab" }, tr("Campos del visual:")), ...fields),
      list.length ? h("div", { class: "vc-list" }, ...list) : "");
    const vx = host.querySelector("#vc-expr"); vx.value = st.expr;
    /* a visual calculation only sees the fields of its visual */
    DaxEd.suggest(vx, { words: ["ROWS", "COLUMNS"], model: () => ({ tables: [], measures: ((st && st.cols) || []).map((c) => ({ name: c, d: tr("Campo del visual") })) }) });
    later();
  }

  async function open(v, idx = -1, keep) {
    if (!v) v = S.sel && visual(S.sel);
    if (!v) return toast(tr("Seleccione un objeto visual para agregarle un cálculo visual."), true);
    if (!ok(v)) return toast(tr("Este visual no admite cálculos visuales todavía."), true);
    const upto = idx < 0 ? (v.vcalcs || []).length : idx;
    let c; try { c = await context(v, upto); } catch (e) { return toast(e.message, true); }
    let all = c.cols; try { all = (await context(v, (v.vcalcs || []).length)).cols; } catch (e) { /* se queda con el contexto parcial */ }
    const cur_ = idx >= 0 ? v.vcalcs[idx] : null;
    st = { vid: v.id, idx, cols: c.cols, all, ng: c.ng, first: c.first, name: cur_ ? cur_.label : uniq("Cálculo", (v.vcalcs || []).map((x) => x.label).concat(c.cols)), expr: cur_ ? cur_.expr : "", fmt: cur_ ? cur_.fmt || "" : "", valid: !!cur_, coach: keep ? 0 : hasSeen() ? 0 : 1 };
    if (!host) { host = h("section", { id: "vc-panel", class: "vc-panel", "aria-label": tr("Cálculo visual") }); document.body.append(host); }
    host.hidden = false; document.body.classList.add("vcalc-on"); render(); host.querySelector("#vc-expr").focus();
  }
  function cancel() { if (!st) return; st.expr = ""; open(cur(), -1, true); }
  function close() { clearTimeout(timer); seq++; if (host) host.hidden = true; document.body.classList.remove("vcalc-on"); st = null; }

  const css = document.createElement("style");
  css.textContent = `.vc-panel{position:fixed;left:48px;right:0;bottom:26px;z-index:900;background:#faf9f8;border-top:2px solid #117865;box-shadow:0 -4px 14px rgba(0,0,0,.18);padding:8px 14px;font-size:13px;max-height:44vh;overflow:auto}.vc-panel[hidden]{display:none}
.vc-top{display:flex;gap:14px;align-items:center;margin-bottom:6px}.vc-link{border:0;background:none;color:light-dark(#0f6cbd,var(--info-ink));cursor:pointer;font-size:13px;padding:0}.vc-t{font-weight:600}
.vc-bar{display:flex;gap:6px;align-items:flex-start}#vc-name{width:170px;border:1px solid var(--line2);padding:6px;font-size:13px}.vc-eq{padding-top:5px;font-weight:600}#vc-expr{flex:1;font-family:Consolas,monospace;font-size:13px;padding:6px;border:1px solid var(--line2);resize:vertical}
.vc-b{min-width:34px;height:32px;border:1px solid var(--line2);background:var(--panel);cursor:pointer;font-size:15px}.vc-b.ok{color:var(--accent);font-weight:700}.vc-b:disabled{color:light-dark(#a19f9d,var(--muted));cursor:default}.vc-fxm{position:absolute;right:14px;z-index:5;background:var(--panel);box-shadow:0 4px 14px rgba(0,0,0,.3);display:flex;flex-direction:column;min-width:260px}.vc-fxm button{border:0;background:none;text-align:left;padding:6px 12px;cursor:pointer}.vc-fxm button:hover{background:light-dark(#eee,var(--hover))}
.vc-row{display:flex;gap:16px;align-items:center;margin:6px 0}.vc-row input{border:1px solid var(--line2);padding:4px;width:170px}.vc-msg{font-size:12px}.vc-msg.bad{color:light-dark(#a4262c,var(--error-ink))}.vc-msg.good{color:#107c10}
.vc-fields{display:flex;gap:6px;flex-wrap:wrap;align-items:center}.vc-lab{color:var(--muted)}.vc-chip{display:inline-flex;border:1px solid var(--line2);background:#fff}.vc-chip.grp{background:light-dark(#f3f2f1,var(--hover))}.vc-chip.off .vc-ref{text-decoration:line-through;color:light-dark(#a19f9d,var(--muted))}.vc-chip button{border:0;background:none;cursor:pointer;padding:2px 7px}
.vc-list{margin-top:8px}.vc-item{padding:3px 0;border-top:1px solid #edebe9}.vc-item.on{background:light-dark(#e6f2ff,var(--sel))}.vc-item button{margin-left:8px;border:0;background:none;color:light-dark(#0f6cbd,var(--info-ink));cursor:pointer}.vc-item code{color:#323130}
.vc-coach{background:light-dark(#fff4ce,var(--warning-bg));padding:6px 10px;margin-bottom:6px}.vc-coach button{margin-left:8px}body.vcalc-on #canvas{margin-bottom:0}`;
  document.head.append(css);

  ACT.vcalc = () => open();
  return { open, close, tpl: (name) => { const v = S.sel && visual(S.sel); if (!v) return; open(v).then(() => { if (st) applyTpl(name); }); }, NAMES, get state() { return st; } };
})();
