"use strict";
/* Model metadata in the UI: display folders, data categories and Q&A synonyms. Loaded after hier.js; wraps renderFields, wellFor and defaultAggOf.
   - «Carpeta de visualización» (columns and measures, `Carpeta\Sub`, several folders separated by `;`): property in the Model view, tree in the Data pane.
     Stored in meta.cols["T[C]"].folder / meta.measures[name].folder through POST /api/displayfolder (the server normalises the path).
   - «Categoría de datos» (columns): meta.cols["T[C]"].cat = TMDL id (City, Latitude, WebUrl...) through POST /api/datacategory, which only accepts the
     categories valid for the column type. Effect: a Latitude/Longitude column dropped on a map goes to its Latitud/Longitud well (average), a
     City/State/Country column picks the geocoding order of the map; the id is exported as `dataCategory` in the TMDL view and in INFO.COLUMNS.
   - «Sinónimos» (tables, columns, measures): meta.*.syn = [text]; used by the Q&A visual to recognise a field by a synonym.
   Not measured against Desktop (see notes/18-metadatos-modelo.md): exact category list and names in Spanish, the place of folders among the fields,
   whether a field can sit in several folders, how Desktop stores synonyms (linguistic metadata of the culture). */
window.MET = (() => {
  const meta = () => (S.model && S.model.meta) || {};
  const CATS = [["", tr("Sin categorizar")], ["Address", "Dirección"], ["Place", "Lugar"], ["City", "Ciudad"], ["County", "Condado"], ["StateOrProvince", "Estado o provincia"], ["PostalCode", "Código postal"], ["Country", "País o región"], ["Continent", "Continente"], ["Latitude", "Latitud"], ["Longitude", "Longitud"], ["WebUrl", "Dirección URL web"], ["ImageUrl", "Dirección URL de la imagen"], ["Barcode", "Código de barras"]];
  const catsFor = (type) => CATS.filter(([id]) => (type === "number" ? !id || ["PostalCode", "Latitude", "Longitude"].includes(id) : type === "text" ? id !== "Latitude" && id !== "Longitude" : !id));
  const GEO_ORDER = { City: ["city", "region", "country"], Place: ["city", "region", "country"], StateOrProvince: ["region", "country"], County: ["region", "country"], Country: ["country", "region"], Continent: ["country"] };
  const catOf = (t, c) => ((meta().cols || {})[`${t}[${c}]`] || {}).cat || "";
  const synOf = (b, k) => ((meta()[b] || {})[k] || {}).syn || [];
  const fail = (e) => { try { toast(e.message || String(e), true); } catch (x) { /* no toast */ } };
  async function post(url, body) { try { S.model = await api("POST", url, body); renderAll(); return true; } catch (e) { fail(e); renderAll(); return false; } }
  const wrap = (label, el) => h("div", { class: "pr-f" }, h("label", { class: "pr-l" }, label), el);

  /* ---------- folders ---------- */
  const normFolder = (s) => String(s || "").split(";").map((f) => f.split("\\").map((x) => x.trim()).filter(Boolean).join("\\")).filter(Boolean).join(";");
  const pathsOf = (raw) => normFolder(raw).split(";").filter(Boolean).map((p) => p.split("\\"));
  const folderOf = (f) => (f.kind === "measure" ? ((meta().measures || {})[f.name] || {}).folder : ((meta().cols || {})[`${f.table}[${f.column}]`] || {}).folder) || "";
  const folderField = (kind, table, name, cur) => wrap(tr("Carpeta de visualización"), h("input", { id: "pr-folder", "aria-label": tr("Carpeta de visualización"), placeholder: tr("Carpeta\\Subcarpeta"), value: cur || "",
    onchange: (e) => post("/api/displayfolder", { kind, table, name, folder: e.target.value }) }));

  /* ---------- data category and synonyms ---------- */
  const catField = (table, col, type, cur, id = "pr-cat") => wrap(tr("Categoría de datos"), h("select", { id, "aria-label": tr("Categoría de datos"), onchange: (e) => post("/api/datacategory", { table, name: col, category: e.target.value }) },
    catsFor(type).map(([id, l]) => h("option", { value: id, selected: (cur || "") === id }, l))));
  const synField = (bucket, key, _x, label) => {
    const m = bucket === "cols" ? key.match(/^(.*)\[(.*)\]$/) : null;
    const body = bucket === "cols" ? { kind: "column", table: m[1], name: m[2] } : bucket === "measures" ? { kind: "measure", name: key } : { kind: "table", table: key };
    return wrap(label || "Sinónimos", h("input", { id: "pr-syn", "aria-label": tr("Sinónimos"), placeholder: tr("sinónimo 1, sinónimo 2"), value: synOf(bucket, key).join(", "),
      onchange: (e) => post("/api/synonyms", { ...body, synonyms: e.target.value }) }));
  };
  // synonyms registered for a field name (any table/column/measure with that name), for Q&A
  const syns = (name) => {
    const n = String(name).toLowerCase(), m = meta(), out = [];
    for (const [k, v] of Object.entries(m.measures || {})) if (k.toLowerCase() === n) out.push(...(v.syn || []));
    for (const [k, v] of Object.entries(m.cols || {})) { const c = k.replace(/^.*\[(.*)\]$/, "$1"); if (c.toLowerCase() === n) out.push(...(v.syn || [])); }
    for (const [k, v] of Object.entries(m.tables || {})) if (k.toLowerCase() === n) out.push(...(v.syn || []));
    return out;
  };
  /* «Preparación de datos para IA», «Configuración de Preguntas y respuestas» y «Esquema lingüístico»: descripciones y sinónimos del modelo en una sola tabla.
     Se guardan en meta.{tables|cols|measures}[clave].{desc, syn}; el visual de Preguntas y respuestas usa los sinónimos. */
  const prep = (title) => {
    const tables = S.model.tables || []; if (!tables.length) return toast(tr("No hay datos en el modelo."), true);
    const edits = new Map(), box = h("div", { style: "max-height:52vh;overflow:auto" });
    const itemsOf = (t) => [["tables", t.name, t.name, { kind: "table", table: t.name }],
      ...t.columns.map((c) => ["cols", `${t.name}[${c.name}]`, c.name, { kind: "column", table: t.name, name: c.name }]),
      ...(S.model.measures || []).filter((m) => m.home === t.name).map((m) => ["measures", m.name, "[" + m.name + "]", { kind: "measure", name: m.name }])];
    const draw = (name) => {
      const rows = itemsOf(tables.find((t) => t.name === name)).map(([b, k, label, body]) => {
        const id = b + "\u0000" + k, saved = (meta()[b] || {})[k] || {}, cur = edits.get(id) || { b, k, body, desc: saved.desc || "", syn: (saved.syn || []).join(", ") };
        const set = (p) => (e) => { cur[p] = e.target.value; edits.set(id, cur); };
        return h("tr", { "data-key": k }, h("td", {}, b === "tables" ? h("b", {}, label) : label),
          h("td", {}, h("textarea", { rows: 1, class: "prep-desc", style: "width:260px", "aria-label": tr("Descripción") + " " + label, value: cur.desc, oninput: set("desc") })),
          h("td", {}, h("input", { class: "prep-syn", style: "width:220px", placeholder: tr("sinónimo 1, sinónimo 2"), "aria-label": tr("Sinónimos") + " " + label, value: cur.syn, oninput: set("syn") })));
      });
      box.replaceChildren(h("table", { class: "grid" }, h("thead", {}, h("tr", {}, h("th", {}, tr("Campo")), h("th", {}, tr("Descripción")), h("th", {}, tr("Sinónimos")))), h("tbody", {}, rows)));
    };
    const pick = h("select", { id: "prep-table", "aria-label": tr("Tabla"), onchange: () => draw(pick.value) }, tables.map((t) => h("option", { value: t.name }, t.name)));
    const save = async () => {
      try {
        for (const { b, k, desc } of edits.values()) if (desc !== ((meta()[b] || {})[k]?.desc || "")) await MDL.setMeta(b, k, { desc: desc || undefined });
        for (const { b, k, body, syn } of edits.values()) if (syn !== synOf(b, k).join(", ")) S.model = await api("POST", "/api/synonyms", { ...body, synonyms: syn });
        m.remove(); renderAll(); toast(tr("Guardado"));
      } catch (e) { toast(e.message, true); }
    };
    const m = ACT.dlg(title, [h("p", {}, tr("Las descripciones explican cada campo y los sinónimos son otras formas de nombrarlo. El visual de Preguntas y respuestas reconoce los sinónimos.")), h("label", { class: "gdf-row" }, tr("Tabla"), pick), box], [], "wide");
    m.querySelector(".md-f").append(h("span", { class: "sp" }), h("button", { class: "primary", id: "prep-ok", onclick: save }, tr("Guardar")), h("button", { onclick: () => m.remove() }, tr("Cancelar")));
    draw(tables[0].name);
  };
  ACT.qnaconfig = () => prep(tr("Configuración de Preguntas y respuestas"));
  ACT.lingschema = () => prep(tr("Esquema lingüístico"));
  ACT.prepia = () => prep(tr("Preparación de datos para IA"));
  const geoOrder = (item) => (item && item.table && GEO_ORDER[catOf(item.table, item.column)]) || null;

  /* ---------- Data pane: folder tree ---------- */
  const openF = new Set();
  function build(tbl, node, q, path) {
    const kids = [...node.kids.keys()].sort((a, b) => a.localeCompare(b, "es", { sensitivity: "base" }));
    return [...kids.map((k) => {
      const sub = node.kids.get(k), p = path.concat(k), key = tbl + "|" + p.join("\\"), on = openF.has(key) || !!q;
      return h("div", { class: "dfold" + (on ? " open" : ""), "data-folder": p.join("\\") },
        h("div", { class: "dfhead", role: "button", tabindex: "0", "aria-expanded": on ? "true" : "false", title: p.join("\\"), onclick: () => { on ? openF.delete(key) : openF.add(key); renderFields(); } },
          h("span", { class: "dfarrow" }, on ? "▾" : "▸"), h("span", { class: "ico" }, ico("folder", 14)), h("span", { class: "fname" }, k)),
        on ? h("div", { class: "dfbody" }, build(tbl, sub, q, p)) : null);
    }), ...node.fields];
  }
  function draw() {
    const q = (document.querySelector("#fieldsearch") || {}).value || "";
    for (const el of [...document.querySelectorAll("#fieldtree .tbl")]) {
      const th = el.querySelector(".thead"), cols = el.querySelector(".cols"); if (!th || !cols) continue;
      const tbl = th.textContent.trim(), root = { kids: new Map(), fields: [] };
      const moved = [];
      for (const fe of [...cols.querySelectorAll(":scope > .field")]) {
        let f; try { f = JSON.parse(fe.dataset.f); } catch (e) { continue; }
        const paths = pathsOf(folderOf(f)); if (!paths.length) continue;
        moved.push(fe);
        paths.forEach((p, i) => {
          let n = root; for (const seg of p) { if (!n.kids.has(seg)) n.kids.set(seg, { kids: new Map(), fields: [] }); n = n.kids.get(seg); }
          n.fields.push(i === 0 ? fe : window.fieldItem(f));
        });
      }
      if (!moved.length) continue;
      const top = build(tbl, root, q, []);
      moved.forEach((fe) => { if (fe.parentNode === cols) fe.remove(); }); // fields of closed folders are not shown; open ones were re-parented by build()
      cols.prepend(...top);
    }
  }
  const rf0 = window.renderFields;
  window.renderFields = function () { rf0.apply(this, arguments); if (S.model && S.dtab !== "model") draw(); };

  /* ---------- map: effect of the data category ---------- */
  const wf0 = window.wellFor;
  window.wellFor = function (vis, f) {
    if (f && f.kind === "column" && typeof MAPS !== "undefined" && MAPS.has(vis.type)) {
      const cat = catOf(f.table, f.column), want = cat === "Latitude" ? "lat" : cat === "Longitude" ? "lon" : (GEO_ORDER[cat] || cat === "PostalCode" || cat === "Address") ? "groups" : null;
      const w = want && wellsOf(vis.type).find((x) => x[0] === want);
      if (w) return w;
    }
    return wf0.apply(this, arguments);
  };
  const da0 = window.defaultAggOf;
  window.defaultAggOf = function (f) { // lat/lon columns average, never add up (unless the column has its own «Resumir por»)
    const c = ((meta().cols || {})[`${f.table}[${f.column}]`] || {});
    if (!c.summarize && (c.cat === "Latitude" || c.cat === "Longitude")) return "AVERAGE";
    return da0.apply(this, arguments);
  };

  /* ---------- date table: the engine validates (unique, no blanks) and tells marked tables apart (INFO.TABLES DataCategory «Time») ---------- */
  window.unmarkDate = async (t) => { try { S.model = await api("DELETE", "/api/datetable?table=" + encodeURIComponent(t)); } catch (e) { fail(e); } };

  const css = document.createElement("style");
  css.textContent = `.dfold .dfhead{display:flex;align-items:center;gap:4px;padding:2px 4px;cursor:pointer;font-size:12px;white-space:nowrap;user-select:none}.dfold .dfhead:hover{background:rgba(0,0,0,.06)}
.dfold .dfarrow{width:12px;text-align:center;font-size:10px;color:#605e5c}.dfold .fname{flex:1;overflow:hidden;text-overflow:ellipsis}.dfbody{margin-left:14px}`;
  document.head.append(css);
  return { CATS, catsFor, catOf, normFolder, pathsOf, folderOf, folderField, catField, synField, syns, geoOrder };
})();
