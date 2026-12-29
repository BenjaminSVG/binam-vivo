"use strict";
/* Binam Data front end: no framework, no build step. State lives on the server (model, report); this file renders and edits it. */

let COLS = 20, PAGE_W = 1280, PAGE_MIN_H = 720; const ROW_H = 32; // tamaño de la página actual (pagefmt.js: PGF.sync()); sin dato, 1280x720; celda horizontal = 64 px
const COLORS = ["var(--c1)", "var(--c2)", "var(--c3)", "var(--c4)", "var(--c5)"];
const TYPES = []; // filled by charts.js: [id, icon, label, enabled]
const S = { model: null, report: null, page: 0, sel: null, cross: null, view: "report", dataTable: null, measure: null, tick: 0, z: null, mz: null, zEff: 0.5, vtab: "build", dtab: "tables", grid: false, mdlSel: null, mdlSize: null };
const $ = (s, r = document) => r.querySelector(s);

function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") e.className = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k === "spellcheck") e.setAttribute(k, String(v)); // en false hay que escribirlo: sin el atributo el navegador subraya las fórmulas (notes/68 R99)
    else if (v === true) e.setAttribute(k, "");
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c));
  return e;
}
const svg = (tag, attrs = {}, ...kids) => {
  const e = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  for (const c of kids.flat()) if (c != null) e.append(c.nodeType ? c : document.createTextNode(c));
  return e;
};

/* Error de una medida que nombra algo inexistente; los errores que dependen del contexto de filtro no cuentan. */
async function measureError(home, expression) {
  const r = await api("POST", "/api/measures/validate", { home, expression }).catch(() => null);
  if (!r || r.ok || !/(^|: )(column|table) |^identifier |^function |outside row context$/.test(r.engineError || "")) return null;
  return { text: r.error, detail: r.engineError };
}

function toast(msg, bad = false) {
  const t = $("#toast");
  t.textContent = msg; t.className = "on" + (bad ? " bad" : "");
  clearTimeout(toast.t);
  // «No se guardó…» queda hasta que se cierra (notes/68 R114)
  if (/^(No se guardó|Nothing was saved)/.test(msg)) { t.classList.add("stay"); t.append(h("button", { "aria-label": tr("Cerrar"), title: tr("Cerrar"), onclick: () => (t.className = "") }, "×")); return; }
  toast.t = setTimeout(() => (t.className = ""), bad ? 5000 : 2200);
}

// mensaje del analizador (en inglés) -> español; el primer grupo es lo que va delante («in call to …»)
const DAX_SYNTAX = [
  [/(^|: )in call to (.+?): , or \) expected at token (\d+)$/, "En la llamada a {0}: se esperaba «,» o «)» en el elemento {1}"],
  [/(^|: )unterminated (.+)$/, "Falta cerrar: {0}"],
  [/(^|: )VAR name expected$/, tr("Se esperaba el nombre de la variable")],
  [/(^|: )= expected after VAR name$/, "Se esperaba «=» después del nombre de la variable"],
  [/(^|: )= expected in (\w+)$/, "Se esperaba «=» en {0}"],
  [/(^|: )RETURN expected$/, tr("Se esperaba RETURN")],
  [/(^|: )\) expected$/, tr("Se esperaba «)»")],
  [/(^|: ), or \} expected$/, "Se esperaba «,» o «}»"],
  [/(^|: )\[name\] expected after the table name$/, tr("Se esperaba [nombre] después del nombre de la tabla")],
  [/(^|: )name expected$/, tr("Se esperaba un nombre")],
  [/(^|: )BY expected after ORDER$/, tr("Se esperaba BY después de ORDER")],
  [/(^|: )AT expected after START$/, tr("Se esperaba AT después de START")],
  [/(^|: )DEFINE FUNCTION needs a lambda: \(params\) => expr$/, "DEFINE FUNCTION necesita una función: (parámetros) => expresión"],
  [/(^|: )Too few arguments were passed to the (\w+) function\. The minimum argument count for the function is (\d+)\.$/, "Se pasaron muy pocos argumentos a la función {0}. El número mínimo de argumentos es {1}."],
  [/(^|: )unexpected (?:Some\(.*\)|None)$/, tr("Hay un elemento inesperado")],
];
/* mensajes del servidor y del motor con la app en inglés (lang/en-server.js): {nombre} o {} es un hueco que se copia tal cual */
const serverText = (() => {
  const hole = /\{\w*\}/g;
  const literal = (text) => text.replace(/[.*+?^$()|[\]\\]/g, "\\$&");
  const list = Object.entries(I18N.server || {}).map(([es, en]) => ({
    re: new RegExp("^" + literal(es).replace(/\{\w*\}/g, "([\\s\\S]*?)") + "$"), en, names: es.match(hole) || [],
  }));
  const CODE = /^((?:DQ(?:\d+|\.\w+) |\[OBC\d+\] |[A-Za-z]+\.[A-Za-z]+: )?)([\s\S]*)$/;
  return (message) => {
    const [, code, body] = message.match(CODE);
    for (const { re, en, names } of list) {
      const m = body.match(re);
      if (!m) continue;
      let k = 0;
      return code + en.replace(hole, (h) => m[(h === "{}" ? k++ : names.indexOf(h)) + 1] ?? h);
    }
    return message;
  };
})();
function engineMessage(message) {
  message = String(message).replace(/ \(compruébalo con get_schema\)/, "");
  // JSON dañado o demasiado anidado: el detalle del analizador viene en inglés
  if (I18N.lang !== "en") message = message.replace(/(DataFormat\.Error: )?We found extra characters at the end of JSON input\..*?line (\d+) column (\d+).*$/s, (_, p, line, col) => (p || "") + tr("El JSON no es válido (línea {0}, columna {1}).", line, col));
  if (I18N.lang === "en") {
    // frases del servidor que van dentro de mensajes compuestos, y errores de archivo de Windows (llegan en el idioma del sistema)
    for (const f of ["No se guardó nada.", "la consulta devolvió un error. Ábrela en Binam Data para ver el detalle.", "la consulta tardó demasiado.", "no se pudo entrar en la fuente. Revisa la contraseña.", "no se pudo conectar con el servidor.", "el resultado supera el tamaño máximo; filtra o resume los datos en el origen.", "no hay permiso para conectar con la fuente. Vuelve a programar la actualización."]) message = message.replace(f, () => tr(f));
    message = message.replace(/(\[[^\]]*\]) no existe: no hay ninguna medida ni columna con ese nombre/, (_, n) => tr("{0} no existe: no hay ninguna medida ni columna con ese nombre", n))
      .replace(/: [^:]*\(os error (2|3|5|32)\)/, (_, n) => ": " + tr({ 2: "No se encontró el archivo", 3: "No se encontró la ruta", 5: "Acceso denegado", 32: "El archivo está en uso" }[n]) + " (os error " + n + ")");
    return serverText(tr(message))
      .replace(/^No se puede leer el modelo de este \.pbix \((.*)\)\. No se pudo decodificar DataModel\..*$/s, (_, detail) => tr("No se puede leer el modelo de este .pbix ({0}). No se pudo decodificar DataModel. Puede estar dañado, usar una variante no admitida o estar cifrado. En la aplicación de escritorio de referencia, usa Archivo > Guardar como > .pbip (o Archivo > Exportar > Plantilla de informe .pbit, sin datos), con otro nombre para no sobrescribir tu .pbix, y abre ese archivo en Binam Data.", detail))
      .replace(/^JSON inválido: (.+)$/s, (_, detail) => tr("JSON inválido: {0}", detail))
      .replace(/^DAX inválido: (.+)$/s, (_, detail) => tr("DAX inválido: {0}", detail))
      .replace(/^DAX inválido en el elemento «(.*)»: (.+)$/s, (_, item, detail) => tr("DAX inválido en el elemento «{0}»: {1}", item, detail))
      .replace(/^Cadena de formato dinámico inválida en el elemento «(.*)»: (.+)$/s, (_, item, detail) => tr("Cadena de formato dinámico inválida en el elemento «{0}»: {1}", item, detail))
      .replace(/^No se pudo escribir el archivo temporal: (.+)$/s, (_, detail) => tr("No se pudo escribir el archivo temporal: {0}", detail))
      .replace(/^No se pudo guardar la recuperación: (.+)$/s, (_, detail) => tr("No se pudo guardar la recuperación: {0}", detail));
  }
  // errores de sintaxis del analizador DAX
  for (const [re, text] of DAX_SYNTAX) message = message.replace(re, (_, prefix, ...g) => prefix + text.replace(/\{(\d)\}/g, (m, i) => g[i]));
  return message
    .replace(/a query needs at least one EVALUATE$/, tr("La consulta necesita al menos una instrucción EVALUATE"))
    .replace(/^identifier (.+)$/, "Identificador desconocido: $1")
    .replace(/(^|: )column ([^:]+\]) is not in the (?:table|relation)$|(^|: )column (\S+) is not in the (?:table|relation)$/, (_, p1, a, p2, b) => (p1 || p2 || "") + tr("La columna {0} no está en la tabla", a || b))
    .replace(/(^|: )column ([^:]+\]|[^\s:]+)$/, (_, prefix, name) => prefix + tr("Columna desconocida: {0}", name))
    .replace(/(?:^|: )table (.+)$/, (match, name) => (match.startsWith(": ") ? ": " : "") + "Tabla desconocida: " + name)
    .replace(/^(function|operator) (.+)$/, (_, kind, name) => (kind === "function" ? tr("Función desconocida: ") : "Operador desconocido: ") + name)
    .replace(/^(\[.*\]) outside row context$/, tr("$1 está fuera del contexto de fila"))
    .replace(/unexpected end(?: of (?:input|expression))?$/, tr("Fin inesperado de la expresión"))
    .replace(/unexpected character (.+)$/, tr("Carácter inesperado $1"))
    .replace(/DEFINE or EVALUATE expected at token (\d+)$/, tr("Se esperaba DEFINE o EVALUATE en el elemento $1"))
    .replace(/trailing tokens from (\d+): (.+)$/, tr("Hay elementos inesperados a partir de la posición $1: $2"))
    .replace(/^(.*?)(\S+) expected (in|after) (.+)$/, (_, prefix, token, where, scope) => prefix + tr("Se esperaba ") + token + (where === "in" ? " en " : tr(" después de ")) + scope);
}

async function api(method, url, body) {
  // "Ver como": while a role / user is being simulated every query and DAX run carries it (notes/12-roles-medido.md)
  if (S.viewAs && method === "POST" && (url === "/api/query" || url === "/api/dax") && body && typeof body === "object" && !("as" in body)) body = { ...body, as: S.viewAs.roles, ...(S.viewAs.user ? { user: S.viewAs.user } : {}) };
  if (typeof DAXV !== "undefined" && (url === "/api/project" && method === "GET" || url.startsWith("/api/export_"))) await DAXV.flush(); // lo escrito en la vista DAX va en lo que se guarda
  // y no puede llegar al documento siguiente: antes de cambiarlo se termina de escribir en el actual
  if (typeof DAXV !== "undefined" && method !== "GET" && /^\/api\/(?:project|import)/.test(url)) await DAXV.flush().catch(() => {});
  const binary = body instanceof Blob;
  const r = await fetch(url, { method, headers: body !== undefined ? { "Content-Type": binary ? "application/octet-stream" : "application/json" } : {}, body: body === undefined || typeof body === "string" || binary ? body : JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  const engineError = j?.error;
  if (typeof engineError === "string") { j.error = engineMessage(engineError); j.engineError = engineError; }
  if (!r.ok) { const e = new Error(j.error || r.statusText); e.status = r.status; e.code = j.code; e.engineError = engineError; throw e; } // status/code: script_confirm.js distingue script_confirmation_required
  if (method !== "GET" && typeof GDX !== "undefined") {
    const route = url.split("?")[0];
    if (["/api/import_pbip", "/api/import/pbix", "/api/project", "/api/import/sample"].includes(route) && !/^pending_(confirmation|password)$/.test(j.status)) { GDX.dirty.on = false; S.file = S.confirmOverwrite = null; }
    if (/^\/api\/(?:import\/csv|table|relationships|measures(?:\/rename)?|meta|calc\/(?:column|table)|sortby|displayfolder|datacategory|synonyms|parameter\/(?:fields|whatif)|calcgroup|roles|hierarchy|datetable|autodate(?:\/all)?|queries(?:\/refresh)?|refresh)$/.test(route)) GDX.dirty.on = true;
  }
  return j;
}

/* ---------- formatting ---------- */
/* Desktop escribe los números con el formato regional de Windows, no con el idioma de la interfaz ni con el del modelo (notes/68 R45).
   El servidor lo pone en <html data-locale>; sin él (Docker, otro sistema) vale el idioma del navegador. */
const NUM_LOC = (() => {
  for (const l of [document.documentElement.dataset.locale, navigator.language]) { try { if (l && Intl.NumberFormat.supportedLocalesOf(l).length) return l; } catch { /* etiqueta no válida */ } }
  return "es-ES";
})();
// los enteros de hasta cuatro cifras (años, identificadores) van sin separador de miles
const nloc = (x, o = {}) => x.toLocaleString(NUM_LOC, { useGrouping: Number.isInteger(x) && Math.abs(x) < 1e4 ? false : "always", ...o });
const NUM_DEC = (1.5).toLocaleString(NUM_LOC).replace(/\d/g, "");
const dec1 = (x) => nloc(x, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const shortDate = new Intl.DateTimeFormat(NUM_LOC, { timeZone: "UTC", day: "2-digit", month: "2-digit", year: "numeric" });
function dateSeconds(value) {
  if (typeof value !== "string" || !/^\d{4}-\d\d-\d\d(?:T\d\d:\d\d:\d\d)?$/.test(value)) return NaN;
  return Date.parse(value.length === 10 ? value : value + "Z") / 1000;
}
function displayDate(value, pattern) {
  const seconds = dateSeconds(value);
  if (!Number.isFinite(seconds)) return String(value);
  if (pattern) return PBIFMT.formatDateSecs(seconds, pattern, NUM_LOC);
  return value.length === 10 ? shortDate.format(seconds * 1000) : PBIFMT.formatDateSecs(seconds, "General Date", NUM_LOC);
}
function fmt(v, label = "") {
  if (v === null || v === undefined) return "";
  if (typeof v !== "number") return displayDate(v);
  if (/%/.test(label)) return nloc(v * 100, { maximumFractionDigits: 1 }) + " %";
  if (Math.abs(v) >= 1e6) return nloc(v / 1e6, { maximumFractionDigits: 2 }) + tr(" mill.");
  return nloc(v, { useGrouping: "always", maximumFractionDigits: Number.isInteger(v) ? 0 : 2 });
}

/* ---------- report helpers ---------- */
const page = () => S.report.pages[S.page];
const visual = (id) => page().visuals.find((v) => v.id === id);
let saveTimer;
// al guardar se descartan las claves internas (_x); el orden elegido en un visual (v._o) se conserva como v.sort
const REPORT_REPLACER = (k, x) => (k[0] === "_" ? undefined : x && typeof x === "object" && x._o && x.fields && x.type ? { ...x, sort: x._o } : x);
function flushReport() {
  clearTimeout(saveTimer);
  window.PGF && PGF.persist();
  return api("PUT", "/api/report", JSON.stringify(S.report, REPORT_REPLACER));
}
function saveReport() {
  clearTimeout(saveTimer);
  window.PGF && PGF.persist();
  if (window.M5) M5.snap();
  saveTimer = setTimeout(() => api("PUT", "/api/report", JSON.stringify(S.report, REPORT_REPLACER)).catch((e) => toast(e.message, true)), 300);
}
const uid = () => "v" + Math.random().toString(36).slice(2, 8);
const tableOf = (name) => S.model.tables.find((t) => t.name === name);
const colType = (t, c) => (tableOf(t)?.columns.find((x) => x.name === c)?.type) || "text";

function valuesSpec(v) {
  return v.fields.values.map((f) => (f.type === "param" ? { param: f.table } : f.type === "measure" ? { name: f.name } : { agg: f.agg, table: f.table, column: f.column, label: `${aggLabel(f.agg)} de ${f.column}` }));
}
function aggLabel(a) { return { SUM: "Suma", AVERAGE: "Promedio", MIN: "Mínimo", MAX: "Máximo", COUNT: "Recuento", COUNTA: "Recuento", DISTINCTCOUNT: "Recuento distinto", MEDIAN: "Mediana", STDEV: tr("Desv. estándar"), VAR: "Varianza", FIRST: "Primero", LAST: "Último" }[a] || a; }
const AGG_WELL = ["SUM", "AVERAGE", "MIN", "MAX", "COUNT", "DISTINCTCOUNT", "MEDIAN", "STDEV", "VAR", "FIRST", "LAST"]; // opciones del pozo (Datos); el motor traduce STDEV/VAR a STDEV.S/VAR.S
// medido (notes/21): Primero/Último solo existen en columnas de texto; un campo que ya los usa los conserva
const aggWellFor = (f) => AGG_WELL.filter((a) => (a !== "FIRST" && a !== "LAST") || f.agg === a || colType(f.table, f.column) === "text");
// agregación por defecto de un campo-columna al soltarlo en un pozo de valores: propiedad Resumir por del modelo, si no por tipo
function defaultAggOf(f) {
  const m = (((S.model || {}).meta || {}).cols || {})[f.table + "[" + f.column + "]"], s = String((m && m.summarize) || "").toLowerCase();
  const o = { sum: "SUM", average: "AVERAGE", avg: "AVERAGE", min: "MIN", max: "MAX", distinctcount: "DISTINCTCOUNT", countd: "DISTINCTCOUNT" }[s];
  if (o) return o;
  if (s === "count") return f.type === "number" ? "COUNT" : "COUNTA";
  return f.type === "number" ? "SUM" : "DISTINCTCOUNT"; // "none" (No resumir) en un pozo de valores: el valor por tipo (no medido en Desktop)
}

const pageOf = (v) => v._pg || S.report.pages.find((p) => p.visuals.includes(v)) || page();
function filtersFor(v, noCross) {
  const pg = pageOf(v), out = [];
  for (const u of pg.visuals)
    if (u !== v && u.type === "slicer" && u.interactions?.to?.[v.id] !== "none") out.push(...slicerFilters(u)); // «Editar interacciones»: la segmentación no filtra a los objetos con «Ninguno»
  if (!noCross && pg === page() && S.cross && S.cross.page === S.page && S.cross.vid !== v.id && crossMode(v) !== "none") out.push({ table: S.cross.table, column: S.cross.column, values: S.cross.values }, ...(S.cross.more || []));
  if (window.M5) out.push(...M5.qf(v, pg));
  return out;
}

/* ---------- title bar / ribbon actions (dispatched by shell.js) ---------- */
ACT.sample = async () => {
  if (!(await confirmReplace())) return;
  clearTimeout(saveTimer);
  try { S.model = await api("POST", "/api/import/sample", ""); PQ.dirty = false; window.PEND?.sync(); S.serial = S.model.serial; S.report = await api("GET", "/api/report"); S.page = 0; S.sel = S.cross = null; $("#projname").value = S.model.name; renderAll(); toast(tr("Proyecto de ejemplo cargado")); } catch (e) { toast(e.message, true); }
};
/* Desktop app: window.__BINAM_NATIVE__ (injected by binam-desktop) gives native Open/Save dialogs; in a browser/Docker it is absent and the <input type=file> / download fallbacks below are used. */
const NAT = () => window.__BINAM_NATIVE__;
// save text through the native dialog, or as a browser download
window.projectFile = (path, saved = false) => {
  const name = path.split(/[\\/]/).pop();
  if (NAT() && name !== path) { S.file = path; S.confirmOverwrite = null; } // archivo activo: Guardar escribe en él (R89)
  S.report.title = $("#projname").value = name.replace(/\.(?:(?:binam|openbi)(?:\.json)?|pbix)$/i, "");
  $("#savedat").textContent = saved ? titleSavedLabel(new Date()) : "";
  START.done();
  if (!saved) window.franjaActualizacion?.(path);
  START.remember({ name, kind: "project", ...(/\.pbix$/i.test(name) && name !== path ? { path } : {}), loc: path.slice(0, -name.length).replace(/[\\/]$/, "") || "Este equipo" });
};
window.saveFile = async (name, mime, text) => {
  if (!/\.binam$/i.test(name) && !await PROT.exportar()) return false;
  if (NAT()) { const r = await NAT().call("save", { name, text }); if (r && /\.binam$/i.test(r.path)) projectFile(r.path, true); if (r) toast(tr("Guardado: ") + r.path); return !!r; }
  const a = h("a", { href: URL.createObjectURL(new Blob([text], { type: mime })), download: name });
  document.body.append(a); a.click(); a.remove(); return true;
};
// open a file's text: .csv/.tsv/.txt import as a table, anything else is a project
window.openFileText = async (name, text) => {
  try {
    if (/\.(csv|tsv|txt)$/i.test(name)) {
      const t = name.replace(/\.[^.]+$/, "").replace(/[^\wáéíóúñÁÉÍÓÚÑ ]/g, "_");
      S.model = await api("POST", "/api/import/csv?name=" + encodeURIComponent(t) + "&culture=" + encodeURIComponent(navigator.language || "en-US"), text);
      S.dataTable = t; renderAll(); toast(tr("Tabla «{0}» importada", t));
    } else { await api("POST", "/api/project", text); S.page = 0; S.sel = S.cross = null; await loadAll(); if (/\.(?:binam|openbi)(?:\.json)?$/i.test(name)) projectFile(name); toast(tr("Proyecto abierto")); }
  } catch (err) { toast(err.message, true); }
};
async function openProjectFile(file) {
  if (!/\.pbix$/i.test(file.name)) return openFileText(file.name, await file.text());
  if (!(await confirmReplace())) return false;
  const post = (confirm_paths) => api("POST", "/api/import/pbix",
    new Blob([JSON.stringify({ name: file.name, confirm_paths }), "\n", file]));
  try {
    let r = await post();
    if (r.status === "pending_confirmation") {
      if (!(await TRUST.ask(r.external || [], r.root, r))) return false;
      r = await post(r.external_paths);
      if (r.status === "pending_confirmation") throw new Error(tr("Confirma las rutas externas al volver a abrir el informe."));
    }
    PQ.dirty = false;
    S.page = 0; S.sel = S.cross = null;
    await loadAll();
    projectFile(file.name);
    showImportResult(r);
    return true;
  } catch (e) {
    toast(e.message, true);
    return false;
  }
}
ACT.open = () => $("#file-open").click();
/* Power BI project (PBIP / TMDL / model.bim): the server converts it and loads its data. Desktop: native picker; browser: the path is typed (browsers give no paths). Credentials are never asked for or stored. */
function showImportResult(r) {
  window.TRUST?.banner(r.external_pending);
  if (r.ok) {
    $("#pane-filters")?.classList.remove("collapsed");
    applyZoom();
    const date = r.modifiedMs && new Date(r.modifiedMs);
    $("#savedat").textContent = date ? (date.toDateString() === new Date().toDateString() && window.titleSavedLabel ? titleSavedLabel(date) : tr("Guardado por última vez: ") + date.toLocaleString(NUM_LOC)) : tr("Proyecto abierto");
  }
  const bad = Object.values(r.load || {}).filter((x) => x.status === "error").length;
  const warnings = new Set(r.warnings || []);
  for (const d of r.diagnostics || []) {
    if (["warning", "error"].includes(d.severity) || ["OBC208", "OBC210", "OBC211"].includes(d.code))
      warnings.add(`[${d.code}] ${d.message}`);
  }
  document.getElementById("import-warnings")?.remove();
  const msg = bad ? tr("Proyecto abierto; datos no cargados en {0} tabla(s)", bad) : tr("Proyecto de informe abierto");
  toast(msg + (warnings.size ? " · " + tr("{0} aviso(s)", warnings.size) : ""), !!bad || !!warnings.size);
  if (!warnings.size) return;
  const codes = new Set([...warnings].map(w => /^\[(OBC\d+)\]/.exec(w)?.[1]).filter(Boolean));
  const panel = h("details", { id: "import-warnings" },
    h("summary", {}, [tr("Avisos de apertura ({0})", warnings.size), ...codes].join(" · ")),
    h("div", { class: "iw-box" }, h("button", { onclick: () => panel.remove() }, tr("Cerrar avisos")), ...[...warnings].map(w => h("p", {}, w))));
  $(".statusbar").insertBefore(panel, $(".statusbar .st-sp")); // en la barra de estado: Desktop no tapa los paneles (notes/68 R79)
}
window.importPbip = async (path) => {
  toast(tr("Abriendo el proyecto de informe…"));
  try {
    const r = await api("POST", "/api/import_pbip", { path });
    S.page = 0; S.sel = S.cross = null; await loadAll();
    showImportResult(r);
  } catch (e) { toast(e.message, true); }
};
ACT.pbip = async () => {
  let path;
  if (NAT()) { const r = await NAT().call("open", { kind: "pbip" }); path = r && r.path; }
  else {
    const r = await askPath(tr("Abrir proyecto de informe (PBIP)"), tr("Ruta del proyecto"), "C:\\proyectos\\Ventas\\Ventas.pbip", () => ({ el: h("small", { class: "muted" }, tr("Archivo .pbip, plantilla .pbit, carpeta del proyecto o TMDL, o model.bim. Se leen los datos de las consultas M en este equipo; Binam Data no pide ni guarda credenciales.")), get: () => null }), ["pbip", "pbix", "pbit", "bim", "tmdl"]);
    path = r && r.path;
  }
  if (path) await importPbip(path);
};
/* warning band after opening a project whose tables could not load: link opens Power Query on the first one */
function renderLoadBand() {
  let b = $("#loadband");
  if (!b) { b = h("div", { id: "loadband", class: "loadband", role: "status", hidden: true }); const sh = document.querySelector(".shell"); if (sh) sh.before(b); else return; }
  const bad = Object.entries((S.model && S.model.load) || {}).filter(([, x]) => x.status === "error");
  b.hidden = !bad.length;
  if (!bad.length) { b.replaceChildren(); return; }
  const [name, st] = bad[0], why = String(st.message || "").replace(/\s+/g, " ").slice(0, 160);
  b.replaceChildren(h("span", { class: "msg", title: bad.map(([n, x]) => n + ": " + x.message).join("\n") }, tr("Datos no cargados en {0} tabla(s): {1}", bad.length, why)),
    h("button", { class: "link", onclick: () => { setView("pq"); if (typeof PQ !== "undefined" && PQ.list.some((q) => q.name === name)) selectQuery(name); } }, tr("Abrir Binam Queries")));
}
// Guardar en la app de escritorio: en el archivo activo sin preguntar; sin él, Guardar como
async function saveActive() {
  const file = S.file;
  // un informe protegido solo se guarda cifrado: un .pbix activo pasa por Guardar como (.binam)
  if (!file || (PROT.protegido() && /\.pbix$/i.test(file))) return PBFILE.saveAsNative();
  if (S.confirmOverwrite === file && !await DLG.confirm(tr("Binam Data volverá a escribir «{0}» con su propio formato: puede que la aplicación de escritorio de referencia no conserve todo su contenido o no lo abra. ¿Sobrescribir?", file), { ok: "Sobrescribir", danger: true })) return false;
  await api("PUT", "/api/report", JSON.stringify(S.report, REPORT_REPLACER));
  const text = /\.pbix$/i.test(file) ? "" : JSON.stringify(await api("GET", "/api/project"));
  toast(tr("Guardando…"));
  let r = await NAT().call("saveCurrent", { path: file, text });
  while (r && r.changed) {
    const choice = await changedOnDisk();
    if (choice === "reload") {
      if (/\.pbix$/i.test(file)) {
        await window.importPbip(file);
        return false;
      }
      const j = await NAT().call("reload", { path: file });
      if (j && j.text != null) { GDX.dirty.on = false; await openFileText(file, j.text); }
      return false;
    }
    if (choice !== "overwrite") return false;
    r = await NAT().call("saveCurrent", { path: file, text, force: true });
  }
  if (!r) return PBFILE.saveAsNative();
  if (r.failed || (r.written === false && !(await PBFILE.saveTo(r.path, { native: true })))) return false;
  if (/\.pbix$/i.test(file)) await NAT().call("recordarPbix", { path: file });
  GDX.dirty.on = false; projectFile(file, true); toast(tr("Guardado: ") + file);
  await borrarCopiaRecuperada().catch((error) => toast(error.message, true));
  return true;
}
// el archivo cambió desde que se abrió (p. ej. lo actualizó la tarea programada): no se pisa sin preguntar
function changedOnDisk() {
  return new Promise((res) => {
    const m = ACT.notice("Binam Data", tr("El archivo cambió desde que lo abriste, quizá por una actualización programada. Puedes recargarlo (se pierden tus cambios sin guardar) o guardar encima (se pierden los datos nuevos)."));
    let done = false;
    const end = (v) => { done = true; m.remove(); res(v); };
    new MutationObserver((_, mo) => { if (!m.isConnected) { mo.disconnect(); if (!done) res("cancel"); } }).observe(document.body, { childList: true });
    m.querySelector(".md-f").replaceChildren(h("span", { class: "sp" }),
      h("button", { id: "changed-reload", class: "primary", onclick: () => end("reload") }, tr("Recargar")),
      h("button", { id: "changed-overwrite", onclick: () => end("overwrite") }, tr("Guardar encima")),
      h("button", { id: "changed-cancel", onclick: () => end("cancel") }, tr("Cancelar")));
  });
}
ACT.save = async () => {
  try {
    if (NAT()) return await saveActive();
    await api("PUT", "/api/report", JSON.stringify(S.report, REPORT_REPLACER));
    const j = await api("GET", "/api/project");
    const base = (S.report.title || j.name || "proyecto").replace(/[^\w\- áéíóúñÁÉÍÓÚÑ]/g, "");
    const saved = await saveFile(base + ".binam", "application/json", JSON.stringify(j));
    if (saved && !NAT()) toast(tr("Proyecto descargado"));
    return saved;
  } catch (e) { toast(e.message, true); }
};

window.requestNativeClose = function (close = () => window.ipc.postMessage(JSON.stringify({ op: "closeConfirmed" })), cancel = () => {}) {
  if (document.getElementById("close-save")) return cancel();
  if (!GDX.dirty.on && !PQ.dirty) {
    if (!copiaRecuperada) return close();
    return borrarCopiaRecuperada().catch((error) => toast(error.message, true)).then(close);
  }
  const m = ACT.notice("Binam Data", tr("¿Desea guardar los cambios?"));
  m.style.zIndex = "2147483647";
  let closing = false;
  const accept = () => { closing = true; m.remove(); close(); };
  const mo = new MutationObserver(() => { if (!m.isConnected) { mo.disconnect(); if (!closing) cancel(); } }); // Cancelar, Escape o ✕
  mo.observe(document.body, { childList: true });
  const save = h("button", { id: "close-save", class: "primary", onclick: async () => {
    if (save.disabled) return;
    save.disabled = true;
    try {
      if (PQ.dirty) await applyAll(false);
      if (PQ.dirty) return;
      if (await ACT.save()) accept();
    } finally { save.disabled = false; }
  } }, tr("Guardar"));
  m.querySelector(".md-f").replaceChildren(h("span", { class: "sp" }), save,
    h("button", { id: "close-discard", onclick: async () => {
      // sin copia, cerrar es inmediato
      if (copiaRecuperada) await borrarCopiaRecuperada().catch((error) => toast(error.message, true));
      accept();
    } }, tr("No guardar")),
    h("button", { id: "close-cancel", onclick: () => m.remove() }, tr("Cancelar")));
};

// abrir otro documento reemplaza el actual: true si no hay cambios, se guardaron o se descartan
window.confirmReplace = () => new Promise((res) => requestNativeClose(() => res(true), () => res(false)));

/* ---------- top level ---------- */
// Una recarga de la página no repite la recuperación: pisaría los cambios hechos desde entonces.
if (NAT()?.recuperacion) {
  if (sessionStorage.getItem("recuperacionConsumida")) NAT().recuperacion = null;
  else sessionStorage.setItem("recuperacionConsumida", "1");
}
let copiaRecuperada = sessionStorage.getItem("copiaRecuperada");

async function borrarCopiaRecuperada() {
  if (!copiaRecuperada) return;
  const id = copiaRecuperada;
  await api("POST", "/api/version/descartar", JSON.stringify({ id }));
  if (copiaRecuperada === id) {
    copiaRecuperada = null;
    sessionStorage.removeItem("copiaRecuperada");
  }
}

async function prepararRecuperacion() {
  await DAXV.flush();
  clearTimeout(saveTimer);
  await api("PUT", "/api/report", JSON.stringify(S.report, REPORT_REPLACER));
  return {
    file: S.file, confirmOverwrite: S.confirmOverwrite,
    dirty: GDX.dirty.on, page: S.page, view: S.view,
    pq: { dirty: PQ.dirty, list: PQ.list, cur: PQ.cur, groups: PQ.groups },
  };
}

async function restaurarCopia(id) {
  const pedir = (contrasena) => api("POST", "/api/version/recuperar", JSON.stringify({ id, contrasena }));
  let estado = await pedir();
  if (estado.status === "pending_password") estado = await PROT.conContrasena(pedir);
  if (!estado) return false;
  const coincide = await NAT().call("rutaRecuperada", { copia: id });
  await loadAll();
  copiaRecuperada = id;
  sessionStorage.setItem("copiaRecuperada", id);
  S.file = estado.file;
  S.confirmOverwrite = estado.confirmOverwrite;
  if (S.report.pages[estado.page]) S.page = estado.page;
  if (estado.pq) Object.assign(PQ, estado.pq);
  GDX.dirty.on = estado.dirty;
  if (estado.view) setView(estado.view);
  renderAll();
  if (coincide && !GDX.dirty.on && !PQ.dirty) {
    await borrarCopiaRecuperada().catch((error) => toast(error.message, true));
  }
  return true;
}

async function ofrecerRecuperacion() {
  const r = NAT()?.recuperacion;
  if (!r) return;
  for (const id of r.pendientes ?? []) {
    const modal = ACT.notice(tr("Recuperar trabajo"), tr("Quedó una copia de recuperación de la sesión anterior."));
    const pie = modal.querySelector(".md-f");
    pie.replaceChildren(
      h("button", { onclick: async () => {
        try { await api("POST", "/api/version/descartar", JSON.stringify({ id })); modal.remove(); }
        catch (error) { toast(error.message, true); }
      } }, tr("Descartar")),
      h("button", { class: "primary", onclick: async () => {
        try { if (await confirmReplace() && await restaurarCopia(id)) modal.remove(); }
        catch (error) { toast(error.message, true); }
      } }, tr("Recuperar")),
    );
    break;
  }
}

async function loadAll() {
  S.model = await api("GET", "/api/model");
  S.serial = S.model.serial;
  S.report = await api("GET", "/api/report");
  document.getElementById("import-warnings")?.remove();
  const active = S.report.activePage ?? S.report.activePageName;
  const pages = S.report.pages;
  const index = Number.isInteger(active) ? active
    : typeof active === "string" ? pages.findIndex((p) => p.id === active || p.name === active || p.pbi?.name === active)
    : -1;
  S.page = pages[index] ? index : 0;
  S.sel = S.cross = null;
  await DAXV.load();
  if (window.M5) M5.reset();
  $("#projname").value = S.report.title || S.model.name || "";
  renderAll();
}
function renderAll() { renderFields(); renderCanvas(); renderPages(); renderViz(); renderData(); renderModel(); updateStatus(); renderLoadBand(); }

function deselect() {
  if (!S.sel) return;
  S.sel = null;
  document.querySelectorAll(".visual.sel").forEach((x) => x.classList.remove("sel"));
  renderViz();
}

document.addEventListener("DOMContentLoaded", () => {
  $("#file-open").onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    await openProjectFile(f);
    e.target.value = "";
  };
  // desktop: the native dialog replaces the browser file picker; drag-and-drop of files works in both
  for (const [id, kind] of [["#file-open", "project"], ["#file-csv", "csv"]]) $(id).addEventListener("click", async (e) => {
    if (!NAT()) return; e.preventDefault();
    if (kind === "csv") return FMT.pickAny("Texto o CSV", (path) => FMT.importSource("Texto o CSV", { file: path }));
    const r = await NAT().call("open", { kind }); if (r) openFileText(r.path || r.name, r.text);
  });
  const hasFiles = (e) => e.dataTransfer && [...e.dataTransfer.types].includes("Files");
  window.addEventListener("dragover", (e) => { if (hasFiles(e)) e.preventDefault(); });
  window.addEventListener("drop", async (e) => { if (!hasFiles(e)) return; e.preventDefault(); for (const f of e.dataTransfer.files) await openProjectFile(f); });
  $("#projname").onchange = (e) => { S.report.title = e.target.value; saveReport(); };
  $("#file-csv").onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const name = f.name.replace(/\.[^.]+$/, "").replace(/[^\wáéíóúñÁÉÍÓÚÑ ]/g, "_");
      S.model = await api("POST", "/api/import/csv?name=" + encodeURIComponent(name) + "&culture=" + encodeURIComponent(navigator.language || "en-US"), f);
      S.dataTable = name; renderAll(); toast(tr("Tabla «{0}» importada", name));
    } catch (err) { toast(err.message, true); }
    e.target.value = "";
  };
  $("#fieldsearch").oninput = renderFields;
  $("#canvaswrap").addEventListener("mousedown", (e) => { if (!e.target.closest(".visual")) deselect(); });
  $("#mdl-tab-all").onclick = () => mdlTab(false);
  $("#mdl-tab-det").onclick = () => mdlTab(true);
  document.addEventListener("keydown", (e) => {
    if ((e.key === "Delete" || e.key === "Backspace") && S.view === "report" && !S.reading && S.sel && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && !document.activeElement.isContentEditable) deleteVisual(S.sel);
  });
  window.addEventListener("resize", () => applyZoom());
  // los paneles, los avisos y las barras aparecen después del primer dibujo: el ajuste a la página sigue al hueco real (notes/68 R68)
  let hole = "";
  new ResizeObserver(([e]) => {
    const w = $("#canvaswrap"), now = w.offsetWidth + "x" + w.offsetHeight;
    if (now === hole || S.view !== "report" || !e.contentRect.width) return;
    hole = now; applyZoom();
  }).observe($("#canvaswrap"));
  // el servidor necesita el idioma antes de dar el modelo: ejemplo y nombres nuevos
  api("POST", "/api/idioma?lang=" + I18N.lang).catch(() => {}).then(loadAll).then(async () => {
    const nativo = NAT();
    if (!nativo) return;
    const id = nativo.recuperacion?.id;
    if (id && !nativo.project && !nativo.startup && !nativo.protegido) {
      try { await restaurarCopia(id); return; }
      catch (error) { toast(error.message, true); }
    }
    if (nativo.project) projectFile(nativo.project);
    // .binam protegido abierto desde el Explorador: se lee como un reciente y pide la contraseña
    if (nativo.protegido) {
      sessionStorage.setItem("startupConsumed", "1");
      const r = await nativo.call("recentProject", { path: nativo.protegido });
      if (r) await window.openFileText(nativo.protegido, r.text);
    }
    if (nativo.startup) {
      sessionStorage.setItem("startupConsumed", "1");
      await window.importPbip(nativo.startup);
    }
    await ofrecerRecuperacion();
  }).catch((e) => toast(tr("No se pudo cargar: ") + e.message, true)).finally(() => {
    document.dispatchEvent(new Event("binam:startup-settled"));
  });
});

function setView(v) {
  S.view = v;
  document.querySelectorAll(".view").forEach((e) => e.classList.toggle("on", e.id === "view-" + v));
  document.querySelectorAll("#leftnav .navbtn").forEach((b) => b.classList.toggle("on", b.dataset.view === v));
  if (v === "report") renderCanvas();
  document.dispatchEvent(new CustomEvent("binam:view", { detail: v }));
  renderFields();
}

/* ---------- zoom (report page and model diagram) ---------- */
const clampZ = (z) => Math.min(2, Math.max(0.1, Math.round(z * 100) / 100));
function pageHeight() {
  const { pbi, visuals } = page();
  if (pbi?.name && pbi.height > 0) return PAGE_MIN_H;
  return Math.max(PAGE_MIN_H, visuals.reduce((m, v) => Math.max(m, v.y + v.h), 0) * ROW_H + 8);
}
function fitZ() {
  if (S.view === "model") {
    const w = $("#mdl-diagram");
    return w.clientWidth && S.mdlSize ? clampZ(Math.min(1, (w.clientWidth - 32) / S.mdlSize[0], (w.clientHeight - 32) / S.mdlSize[1])) : 1;
  }
  const w = $("#canvaswrap");
  return w.clientWidth && S.report ? clampZ(Math.floor(100 * Math.min((w.clientWidth - 32) / PAGE_W, (w.clientHeight - 32) / pageHeight())) / 100) : S.zEff; // hacia abajo: redondear al alza deja barras (notes/68 R68)
}
const curZoom = () => (S.view === "model" ? S.mz : S.z ?? window.PGF?.displayZoom($("#canvaswrap").clientWidth, PAGE_W)) ?? fitZ();
/* la barra de iconos va encima del visual si hay sitio; pegada al borde superior de la página se queda dentro, sin agrandar */
function placeIcons() { document.querySelectorAll("#canvas .visual").forEach((el) => el.classList.toggle("vi-above", el.offsetTop * (S.zEff || 1) >= 26)); }
function applyZoom() {
  if (!S.report) return;
  window.PGF && PGF.sync();
  const z = curZoom();
  if (S.view === "report") {
    S.zEff = z;
    const H = pageHeight(), box = $("#pagebox"), c = $("#canvas");
    box.style.width = PAGE_W * z + "px"; box.style.height = H * z + "px";
    c.style.width = PAGE_W + "px"; c.style.height = H + "px"; c.style.transform = `scale(${z})`; c.style.setProperty("--iz", 1 / z);
    placeIcons();
    window.PGF && PGF.valign();
  } else if (S.view === "model" && S.mdlSize) {
    const box = $("#mdl-box"), i = $("#mdl-inner");
    box.style.width = S.mdlSize[0] * z + "px"; box.style.height = S.mdlSize[1] * z + "px";
    i.style.width = S.mdlSize[0] + "px"; i.style.height = S.mdlSize[1] + "px"; i.style.transform = `scale(${z})`;
  } else return;
  $("#zoom").value = Math.round(z * 100);
  $("#zoomval").textContent = Math.round(z * 100) + " %";
}
function setZoom(pct) { const z = clampZ(pct / 100); if (S.view === "model") S.mz = z; else S.z = z; applyZoom(); }
function fitZoom() {
  if (S.view === "model") S.mz = null;
  else { S.z = null; window.PGF?.fitToPage(); }
  applyZoom();
}

/* ---------- data pane ---------- */
const open = new Set();
const colInfo = (f) => S.model?.tables.find((t) => t.name === f.table)?.columns.find((c) => c.name === f.column);
// Desktop solo pone icono a las medidas, a las columnas calculadas y a los números que se resumen (Σ)
function fieldIcon(f) {
  if (f.kind === "measure") return "calc";
  if (colInfo(f)?.calc) return "calccol";
  return f.type === "number" && S.model?.meta?.cols?.[`${f.table}[${f.column}]`]?.summarize?.toLowerCase() !== "none" ? "sigma" : null;
}
function fieldItem(f) {
  const ic = fieldIcon(f), full = f.kind === "measure" ? `[${f.name}]` : `'${f.table}'[${f.column}]`;
  return h("div", { class: "field " + (f.kind === "measure" ? "measure" : ""), draggable: "true", title: full,
    onclick: (e) => { if (!e.target.closest("input,button,label")) ACT.selectDataField?.(f); },
    ondragstart: (e) => e.dataTransfer.setData("text/plain", JSON.stringify(f)), ondblclick: () => addField(f) },
  DATAPANE.box(f), h("span", { class: "ico" }, ic ? ico(ic, 14) : null), h("span", { class: "fname" }, f.column || f.name));
}
// pestaña Modelo: árbol por categorías, sin las tablas automáticas de fecha ni sus relaciones (notes/68 R82)
const openNodes = new Set();
function renderModelTree(box, q) {
  const m = S.model, meta = m.meta || {}, shownName = (n) => !/^(LocalDateTable|DateTableTemplate)_/i.test(n);
  const groups = new Set((m.calcgroups || []).map((g) => g.table || g.name));
  const params = typeof PQ !== "undefined" ? PQ.list.filter((x) => /IsParameterQuery\s*=\s*true/i.test(x.m || "")).map((x) => x.name) : [];
  const tmdl = (only) => (S.view === "tmdl" ? () => ACT.tmdlreload(only) : null);
  const cats = [
    ["Culturas", [meta.culture || "es-ES"]], ["Expresiones", params], ["Funciones", []], ["Grupos de cálculo", [...groups]],
    ["Medidas", m.measures.map((x) => x.name)], ["Perspectivas", (meta.perspectives || []).map((x) => x.name || x)],
    ["Relaciones", m.relationships.filter((r) => shownName(r.from[0]) && shownName(r.to[0])).map((r) => `${r.from[0]}[${r.from[1]}] → ${r.to[0]}[${r.to[1]}]`)],
    ["Roles", (meta.roles || []).map((x) => x.name || x)], ["Tablas", m.tables.filter((t) => shownName(t.name) && !groups.has(t.name)).map((t) => t.name)],
  ];
  for (const [name, all] of cats) {
    const items = all.filter((x) => !q || String(x).toLowerCase().includes(q));
    const el = h("div", { class: "tbl mnode" + (openNodes.has(name) || (q && items.length) ? " open" : ""), "data-cat": name },
      h("div", { class: "thead", onclick: () => { openNodes.has(name) ? openNodes.delete(name) : openNodes.add(name); el.classList.toggle("open"); }, ondblclick: name === "Tablas" ? tmdl() : null }, h("span", { class: "arrow" }, ico("chevR", 12)), tr(name)),
      h("div", { class: "cols" }, items.map((x) => h("div", { class: "drel", ondblclick: name === "Tablas" ? tmdl(x) : null }, x))));
    box.append(el);
  }
}

function renderFields() {
  const q = $("#fieldsearch").value.toLowerCase(), box = $("#fieldtree");
  box.replaceChildren();
  const measures = S.model.measures;
  if (S.dtab === "model") return renderModelTree(box, q);
  if (measures.length) {
    const ms = measures.filter((m) => !q || m.name.toLowerCase().includes(q));
    if (ms.length) box.append(h("div", { class: "tbl open", "data-measures": "" }, h("div", { class: "thead" }, h("span", { class: "arrow" }, ico("chevR", 12)), ico("calc", 16), tr("Medidas")), h("div", { class: "cols" }, ms.map((m) => fieldItem({ kind: "measure", name: m.name })))));
  }
  for (const t of S.model.tables.filter((x) => !/^(LocalDateTable|DateTableTemplate)_/i.test(x.name))) { // tablas de fecha automáticas: Desktop no las enseña (notes/68 R106)
    const cols = t.columns.filter((c) => !q || c.name.toLowerCase().includes(q) || t.name.toLowerCase().includes(q));
    if (!cols.length) continue;
    const cur = S.view === "data" ? S.dataTable === t.name : S.fieldSel === t.name; // tabla seleccionada: destino de Nueva medida
    const el = h("div", { class: "tbl" + (open.has(t.name) || q ? " open" : "") + (cur ? " cur" : "") },
      h("div", { class: "thead", onclick: () => {
        open.has(t.name) ? open.delete(t.name) : open.add(t.name);
        if (S.view === "data") { S.dataTable = t.name; renderData(); renderFields(); } else { S.fieldSel = t.name; box.querySelectorAll(".tbl.cur").forEach((x) => x.classList.remove("cur")); el.classList.add("cur"); el.classList.toggle("open"); }
      } }, h("span", { class: "arrow" }, ico("chevR", 12)), ico(t.calc ? "calctable" : "table", 16), t.name),
      h("div", { class: "cols" }, cols.map((c) => fieldItem({ kind: "column", table: t.name, column: c.name, type: c.type }))));
    box.append(el);
  }
}

function deleteVisual(id) {
  const p = page(); p.visuals = p.visuals.filter((v) => v.id !== id);
  if (S.sel === id) S.sel = null;
  if (S.cross?.vid === id) S.cross = null;
  saveReport(); renderCanvas(); renderViz();
}

/* ---------- canvas ---------- */
// R73: informe sin datos ni visuales. Textos y accesos medidos en Desktop (notes/68)
const WELCOME = [["excel", tr("Importar datos de Excel"), "getdata", "Libro de Excel"], ["db", tr("Importar datos de SQL Server"), "getdata", "Base de datos de SQL Server"], ["enter", tr("Pegar datos en una tabla en blanco"), "enter"], ["samples", tr("Usar datos de muestra"), "sample"]];
function renderWelcome() {
  $("#welcome")?.remove(); $("#emptypage")?.remove();
  if (!S.model || !page() || page().visuals.length) return; // al importar aún no hay página activa
  // página vacía con datos: Desktop explica cómo empezar (notes/68 R121); no intercepta el arrastre de campos
  if (S.model.tables.length) return void $("#canvaswrap").parentElement.append(h("div", { id: "emptypage", class: "emptypage" }, h("h2", {}, tr("Creación de objetos visuales con sus datos")), h("p", {}, tr("Seleccione o arrastre campos del panel Datos al lienzo."))));
  const go = (act, arg) => () => ACT[act](arg);
  $("#canvaswrap").parentElement.append(h("div", { id: "welcome", class: "welcome", role: "region", "aria-label": tr("Agregar datos al informe") },
    h("h2", {}, tr("Agregar datos al informe")), h("p", {}, tr("Una vez cargados los datos, aparecerán en el panel "), h("b", {}, tr("Datos")), I18N.lang === "en" ? " pane." : "."),
    h("div", { class: "wl-cards" }, WELCOME.map(([ic, t, act, arg]) => h("button", { class: "wl-card", "data-w": ic, onclick: go(act, arg) }, h("span", { class: "wl-ic " + ic }, ico(ic, 28)), h("span", {}, tr(t))))),
    h("button", { class: "link wl-more", onclick: go("getdata") }, tr("Obtener datos de otro origen →"))));
}
function renderCanvas() {
  TIP.redraw();
  const c = $("#canvas");
  renderWelcome();
  c.replaceChildren();
  c.classList.toggle("grid", S.grid);
  window.PGF && PGF.sync(); const cw = PAGE_W / COLS;
  const token = ++S.tick;
  applyZoom();
  zOrderOnce(page());
  if (typeof pbiSlicerInit === "function") pbiSlicerInit(page());
  for (const v of page().visuals) {
    const body = h("div", { class: "vb" });
    const el = h("div", { class: "visual" + (S.sel === v.id ? " sel" : ""), "data-id": v.id },
      h("div", { class: "vh" }), body, h("div", { class: "grip" }));
    styleVisual(el, v);
    place(el, v, cw);
    if (v.hidden) el.style.display = "none";
    if (window.M5 && M5.tabFor) M5.tabFor(el, v); // orden de tabulación (panel de selección): tabindex = posición
    el.addEventListener("mousedown", () => { if (S.sel !== v.id) { S.sel = v.id; document.querySelectorAll(".visual").forEach((x) => x.classList.toggle("sel", x.dataset.id === v.id)); renderViz(); } });
    el.addEventListener("dragover", (e) => { e.preventDefault(); el.classList.add("dropping"); });
    el.addEventListener("dragleave", () => el.classList.remove("dropping"));
    el.addEventListener("drop", (e) => { e.preventDefault(); el.classList.remove("dropping"); try { addField(JSON.parse(e.dataTransfer.getData("text/plain")), v); } catch { /* not a field */ } });
    drag(el, $(".vh", el), v, cw, "move"); drag(el, $(".grip", el), v, cw, "size");
    c.append(el);
    if (window.M5) M5.decorate(el, v);
    if (!v.hidden) drawVisual(v, body, token);
  }
}
/* Capas del informe importado: el DOM se pinta en el orden del array (atrás -> delante), pero Desktop manda `pbi.z` (PBIR position.z / Layout z).
   Se ordena el array una sola vez por página (estable; sin z se conserva el orden); después el panel de selección puede reordenar las capas. */
const zSorted = new WeakSet();
function zOrderOnce(p) {
  if (zSorted.has(p)) return;
  zSorted.add(p);
  const z = (v) => (typeof v.pbi?.z === "number" ? v.pbi.z : null);
  if (!p.visuals.some((v) => z(v) !== null)) return;
  const idx = new Map(p.visuals.map((v, i) => [v, i]));
  p.visuals.sort((a, b) => ((z(a) ?? idx.get(a) * 1000) - (z(b) ?? idx.get(b) * 1000)) || idx.get(a) - idx.get(b));
}
function place(el, v, cw) { Object.assign(el.style, { left: v.x * cw + "px", top: v.y * ROW_H + "px", width: v.w * cw + "px", height: v.h * ROW_H + "px" }); }
function drag(el, handle, v, cw, mode) {
  handle.addEventListener("mousedown", (e) => {
    e.preventDefault(); e.stopPropagation();
    TIP.hide();
    const sx = e.clientX, sy = e.clientY, ox = v.x, oy = v.y, ow = v.w, oh = v.h, z = S.zEff || 1; // pointer deltas are in screen px; the page is scaled by z
    const mv = (m) => {
      const dx = Math.round((m.clientX - sx) / z / cw), dy = Math.round((m.clientY - sy) / z / ROW_H);
      if (mode === "move") { v.x = Math.min(Math.max(0, ox + dx), COLS - v.w); v.y = Math.max(0, oy + dy); }
      else { v.w = Math.min(Math.max(2, ow + dx), COLS - v.x); v.h = Math.max(2, oh + dy); }
      place(el, v, cw);
    };
    const up = () => { removeEventListener("mousemove", mv); removeEventListener("mouseup", up); saveReport(); renderCanvas(); };
    addEventListener("mousemove", mv); addEventListener("mouseup", up);
    if (S.sel !== v.id) { S.sel = v.id; renderViz(); }
  });
}

function toggleCross(v, val) {
  if (window.M5 && M5.click(v, val)) return;
  const g = window.M5 ? M5.curG(v) : v.fields.groups[0];
  if (!g) return;
  S.cross = S.cross && S.cross.vid === v.id && S.cross.values[0] === val ? null : { vid: v.id, page: S.page, table: g.table, column: g.column, values: [val] };
  renderCanvas();
}
function refreshOthers() { renderCanvas(); }

/* ---------- pages ---------- */
function addPage() {
  let n = 1; while (S.report.pages.some((p) => p.name === tr("Página {0}", n))) n++; // Desktop usa el primer número libre
  S.report.pages.push({ id: uid(), name: tr("Página {0}", n), visuals: [], ...(window.PGF ? PGF.newPage() : {}) });
  S.page = S.report.pages.length - 1; S.sel = null; S.cross = null; saveReport(); renderAll();
}
async function deletePage() {
  if (S.report.pages.length < 2) return toast(tr("Solo hay una página"), true);
  const page = S.report.pages[S.page];
  if (!await DLG.confirm(tr("¿Eliminar esta página?"), { ok: "Eliminar", danger: true }) || !S.report.pages.includes(page)) return;
  S.report.pages.splice(S.report.pages.indexOf(page), 1); S.page = 0; S.sel = null; saveReport(); renderAll();
}
function renderPages() {
  const bar = $("#pagebar"), n = S.report.pages.length;
  bar.replaceChildren(
    h("div", { class: "pg-dev" }, h("button", { class: S.mobile ? "" : "on", title: tr("Vista de escritorio"), "aria-label": tr("Vista de escritorio"), onclick: () => S.mobile && ACT.mobile() }, ico("desk", 20)), h("button", { class: S.mobile ? "on" : "", title: tr("Diseño para móviles"), "aria-label": tr("Diseño para móviles"), onclick: () => !S.mobile && ACT.mobile() }, ico("phone", 20)),
      h("span", { class: "pg-nav" }, ico("chevR", 12), ico("chevR", 12))),
    h("div", { class: "pg-wrap" }, S.report.pages.map((p, i) => h("button", { class: "pg" + (i === S.page ? " on" : ""), title: tr("Doble clic para renombrar"),
      ondblclick: async () => { const nm = await DLG.prompt(tr("Nombre de la página"), p.name); if (nm) { p.name = nm; saveReport(); renderPages(); } },
      onclick: () => { S.page = i; S.sel = null; S.cross = null; renderAll(); } }, (S.report.home && S.report.home === p.id) ? ico("home", 14, "pg-home") : null, p.name,
    i === S.page && n > 1 ? h("span", { class: "pg-del", role: "button", title: tr("Eliminar página"), "aria-label": tr("Eliminar página"), onclick: (e) => { e.stopPropagation(); deletePage(); } }, ico("xmark", 11)) : null))),
    h("button", { class: "pg-add", title: tr("Nueva página"), "aria-label": tr("Nueva página"), onclick: addPage }, ico("plus", 20)));
  updateStatus();
}

/* ---------- table view ---------- */
async function renderData() {
  const box = $("#datapreview");
  if (!S.dataTable || !tableOf(S.dataTable)) S.dataTable = S.model.tables[0]?.name;
  updateStatus();
  if (!S.dataTable) { box.replaceChildren(h("p", { class: "muted pad" }, tr("No hay datos. Usa «Obtener datos» para importar un CSV o carga el ejemplo desde Archivo."))); return; }
  try {
    const r = await api("GET", "/api/table?limit=100&name=" + encodeURIComponent(S.dataTable));
    const formats = r.columns.map(column => modelFmtString("", { table: S.dataTable, column }));
    const cellText = (x, col) => {
      const pattern = formats[col];
      if (!pattern || x == null) return fmt(x);
      return typeof x === "number" ? PBIFMT.format(x, pattern, NUM_LOC) : displayDate(x, pattern);
    };
    // like Desktop: idle formula bar (X / check / empty field), then a compact grid with a filter button on each header
    box.replaceChildren(h("div", { class: "dv-fbar" }, h("button", { class: "dis", "aria-disabled": "true", "aria-label": tr("Cancelar"), title: tr("Cancelar") }, ico("xmark", 16)), h("button", { class: "dis", "aria-disabled": "true", "aria-label": tr("Confirmar"), title: tr("Confirmar") }, ico("chk", 16)),
      h("div", { class: "dv-ff" }, h("span"), ico("chevD", 14)),
      h("button", { class: "danger dv-del", title: tr("Eliminar tabla"), "aria-label": tr("Eliminar tabla"), onclick: async () => { const table = S.dataTable; if (await DLG.confirm(tr("¿Eliminar la tabla {0}?", table), { ok: "Eliminar", danger: true })) await deleteTable(table); } }, ico("xmark", 14), h("span", {}, tr("Eliminar tabla")))),
    h("div", { class: "dv-scroll" }, h("table", { class: "grid dv" }, h("thead", {}, h("tr", {}, r.columns.map((c) => h("th", { oncontextmenu: (e) => { e.preventDefault(); IX.menu(e.clientX, e.clientY, columnItems(S.dataTable, c)); } }, h("span", {}, c), h("i", { class: "dv-f", "aria-hidden": "true", title: tr("Filtrar") }, ico("filter", 10)))))), h("tbody", {}, r.rows.map((row) => h("tr", {}, row.map((x, col) => h("td", { class: typeof x === "number" ? "num" : "" }, cellText(x, col)))))))));
  } catch (e) { box.replaceChildren(h("div", { class: "err pad" }, e.message)); }
}

async function deleteTable(name) {
  let query;
  const run = async () => {
    S.model = await api("DELETE", "/api/table?name=" + encodeURIComponent(name));
    // el editor no debe volver a enviar la consulta borrada al aplicar
    query = PQ.list.find((q) => q.name === name);
    PQ.list = PQ.list.filter((q) => q.name !== name); if (PQ.cur === name) PQ.cur = PQ.list[0]?.name || null;
    if (S.dataTable === name) S.dataTable = null;
    renderAll();
  };
  await run();
  window.pushModelUndo(async () => {
    S.model = await api("POST", "/api/undo_delete");
    if (!PQ.dirty) loadFromModel(true); else if (query) PQ.list.push(query);
    renderAll();
  }, run);
}

/* ---------- model view ---------- */
function colsOf(t) { return (tableOf(t)?.columns || []).map((c) => c.name); }
function mdlTab(det) {
  $("#mdl-diagram").hidden = det; $("#mdl-detail").hidden = !det;
  $("#mdl-tab-all").classList.toggle("on", !det); $("#mdl-tab-det").classList.toggle("on", det);
  if (!det) applyZoom();
}
function renderModel() {
  const rels = $("#rels");
  rels.replaceChildren(...(S.model.relationships.length ? S.model.relationships.map((r) => h("div", { class: "rel" }, h("b", {}, `${r.from[0]}[${r.from[1]}]`), tr("→ (uno)"), h("b", {}, `${r.to[0]}[${r.to[1]}]`), r.active ? null : h("span", { class: "muted" }, tr("(inactiva)")),
    h("button", { class: "link danger", onclick: async () => { S.model = await api("DELETE", "/api/relationships?i=" + r.i); renderAll(); } }, "Eliminar"))) : [h("p", { class: "muted" }, tr("Sin relaciones."))]));
  const f = $("#relform"), tsel = (id, val) => h("select", { id, onchange: renderModelCols }, S.model.tables.map((t) => h("option", { value: t.name, selected: t.name === val }, t.name)));
  f.replaceChildren(h("span", {}, tr("Muchos:")), tsel("rf-t1"), h("select", { id: "rf-c1" }), h("span", {}, tr("→ Uno:")), tsel("rf-t2", S.model.tables[1]?.name), h("select", { id: "rf-c2" }),
    h("button", { class: "primary", onclick: async () => { try { S.model = await api("POST", "/api/relationships", { from: [$("#rf-t1").value, $("#rf-c1").value], to: [$("#rf-t2").value, $("#rf-c2").value] }); renderAll(); toast(tr("Relación creada")); } catch (e) { toast(e.message, true); } } }, tr("Crear relación")));
  renderModelCols();
  renderMeasures();
  renderDiagram();
  renderProps();
}
function renderModelCols() {
  for (const [t, c] of [["#rf-t1", "#rf-c1"], ["#rf-t2", "#rf-c2"]]) { const ts = $(t), cs = $(c); if (ts && cs) cs.replaceChildren(...colsOf(ts.value).map((n) => h("option", { value: n }, n))); }
}

/* diagram: one card per table in a grid, relationship lines between card edges (many "*" -> one "1") */
function renderDiagram() {
  const inner = $("#mdl-inner"), ts = S.model.tables, CW = 200, GX = 90, GY = 50, PAD = 30, MAXR = 10;
  inner.replaceChildren();
  const per = Math.max(2, Math.ceil(Math.sqrt(ts.length * 1.6))), pos = {};
  let y = PAD, W = 0;
  for (let r = 0; r * per < ts.length; r++) {
    const row = ts.slice(r * per, r * per + per);
    const rh = Math.max(...row.map((t) => 30 + 20 * Math.min(t.columns.length, MAXR) + (t.columns.length > MAXR ? 18 : 0)));
    row.forEach((t, i) => { pos[t.name] = { x: PAD + i * (CW + GX), y, w: CW, h: 30 + 20 * Math.min(t.columns.length, MAXR) + (t.columns.length > MAXR ? 18 : 0) }; W = Math.max(W, PAD + (i + 1) * (CW + GX) - GX + PAD); });
    y += rh + GY;
  }
  S.mdlSize = [Math.max(W, 400), Math.max(y - GY + PAD, 300)];
  const lines = svg("svg", { class: "mlines", width: S.mdlSize[0], height: S.mdlSize[1] });
  for (const r of S.model.relationships) {
    const a = pos[r.from[0]], b = pos[r.to[0]]; if (!a || !b) continue;
    const ac = [a.x + a.w / 2, a.y + a.h / 2], bc = [b.x + b.w / 2, b.y + b.h / 2];
    const horiz = Math.abs(ac[0] - bc[0]) > a.w;
    const p1 = horiz ? [ac[0] < bc[0] ? a.x + a.w : a.x, ac[1]] : [ac[0], ac[1] < bc[1] ? a.y + a.h : a.y];
    const p2 = horiz ? [ac[0] < bc[0] ? b.x : b.x + b.w, bc[1]] : [bc[0], ac[1] < bc[1] ? b.y : b.y + b.h];
    lines.append(svg("line", { x1: p1[0], y1: p1[1], x2: p2[0], y2: p2[1], class: "rline" + (r.active ? "" : " off") }),
      svg("text", { x: p1[0] + (horiz ? (p2[0] > p1[0] ? 8 : -14) : 6), y: p1[1] + (horiz ? -6 : (p2[1] > p1[1] ? 14 : -6)), class: "card-n" }, "*"),
      svg("text", { x: p2[0] + (horiz ? (p1[0] > p2[0] ? 8 : -14) : 6), y: p2[1] + (horiz ? -6 : (p1[1] > p2[1] ? 14 : -6)), class: "card-n" }, "1"));
  }
  inner.append(lines);
  for (const t of ts) {
    const p = pos[t.name], used = new Set(S.model.relationships.flatMap((r) => [r.from, r.to]).filter((x) => x[0] === t.name).map((x) => x[1]));
    inner.append(h("div", { class: "mcard" + (S.mdlSel === t.name ? " sel" : ""), style: `left:${p.x}px;top:${p.y}px;width:${p.w}px`, onclick: () => { S.mdlSel = t.name; renderDiagram(); renderProps(); applyZoom(); } },
      h("div", { class: "mc-h" }, ico("table", 14), h("span", {}, t.name)),
      t.columns.slice(0, MAXR).map((c) => h("div", { class: "mc-r" + (used.has(c.name) ? " key" : "") }, ico(c.type === "number" ? "sigma" : c.type === "date" ? "cal" : "abc", 12), h("span", {}, c.name))),
      t.columns.length > MAXR ? h("div", { class: "mc-r muted" }, tr("… {0} más", t.columns.length - MAXR)) : null));
  }
  applyZoom();
}
function renderProps() {
  const b = $("#propbody"), t = S.mdlSel && tableOf(S.mdlSel);
  if (!t) { b.replaceChildren(h("div", { class: "pr-sec" }, tr("Modelo")), h("p", {}, `${S.model.tables.length} tablas · ${S.model.relationships.length} relaciones · ${S.model.measures.length} medidas`), h("p", { class: "muted" }, tr("Selecciona una tabla del diagrama para ver sus propiedades."))); return; }
  const rels = S.model.relationships.filter((r) => r.from[0] === t.name || r.to[0] === t.name);
  b.replaceChildren(h("div", { class: "pr-sec" }, tr("Tabla")), h("label", { class: "pr-l" }, tr("Nombre")), h("input", { value: t.name, readonly: true, "aria-label": tr("Nombre de la tabla") }),
    h("p", {}, `${nloc(t.rows)} filas · ${t.columns.length} columnas · ${rels.length} relaciones`),
    h("div", { class: "pr-sec" }, tr("Columnas")), ...t.columns.map((c) => h("div", { class: "pr-c" }, h("span", {}, c.name), h("span", { class: "muted" }, c.type))));
}
function renderMeasures() {
  const list = $("#measurelist");
  list.replaceChildren(h("button", { class: "primary", onclick: () => { S.measure = { name: "", home: S.model.tables[0]?.name || "", expression: "", isNew: true }; renderMeasures(); } }, tr("+ Nueva medida")),
    ...S.model.measures.map((m) => h("button", { class: S.measure?.name === m.name && !S.measure.isNew ? "on" : "", onclick: () => { S.measure = { ...m }; renderMeasures(); } }, m.name)));
  const ed = $("#measureeditor");
  const m = S.measure;
  if (!m) { ed.replaceChildren(h("p", { class: "muted" }, tr("Elige una medida o crea una nueva. Se evalúan con el motor DAX de Binam Data."))); return; }
  const out = h("div", { class: "result", hidden: true });
  const body = () => ({ name: $("#m-name").value, home: $("#m-home").value, expression: $("#m-expr").value });
  ed.replaceChildren(
    h("div", { class: "formrow" }, h("label", {}, tr("Nombre")), h("input", { id: "m-name", value: m.name })),
    h("div", { class: "formrow" }, h("label", {}, tr("Tabla")), h("select", { id: "m-home" }, S.model.tables.map((t) => h("option", { value: t.name, selected: t.name === m.home }, t.name)))),
    h("textarea", { id: "m-expr", spellcheck: false, placeholder: "SUM(Ventas[Cantidad])" }, m.expression),
    h("div", { class: "row" },
      h("button", { onclick: async () => { const r = await api("POST", "/api/measures/validate", body()); out.hidden = false; out.className = "result" + (r.ok ? "" : " bad"); out.textContent = r.ok ? tr("Resultado total: {0}", fmt(r.value, $("#m-name").value) || tr("(vacío)")) : r.error; } }, tr("Validar")),
      h("button", { class: "primary", onclick: async () => { try { S.model = await api("POST", "/api/measures", body()); S.measure = { ...body() }; renderAll(); const broken = await measureError(body().home, body().expression); toast(broken ? broken.text : tr("Medida guardada"), !!broken); } catch (e) { toast(e.message, true); } } }, "Guardar"),
      m.isNew ? null : h("button", { class: "danger", onclick: async () => { S.model = await api("DELETE", "/api/measures?name=" + encodeURIComponent(m.name)); S.measure = null; renderAll(); } }, "Eliminar")),
    out);
  DaxEd.suggest($("#m-expr"));
}

/* ---------- About / legal / privacy ---------- */
function legalDialog(title, content, actions = []) {
  const close = h("button", { class: "primary", autofocus: true, onclick: () => d.close() }, tr("Cerrar"));
  const d = h("dialog", { class: "legal-dialog", "aria-label": title },
    h("div", { class: "md-h" }, h("b", {}, title)),
    h("div", { class: "md-b legal-copy", tabindex: "0", "aria-label": tr("Contenido") }, content),
    h("div", { class: "md-f" }, actions, h("span", { class: "sp" }), close));
  d.addEventListener("keydown", (e) => { if (e.key === "Escape") e.stopPropagation(); });
  d.addEventListener("close", () => d.remove(), { once: true });
  document.body.append(d);
  d.showModal();
  close.focus();
}

function privacyText(text) {
  const frag = document.createDocumentFragment();
  let list = null;
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) { list = null; continue; }
    const bullet = /^(\s*)- (.*)$/.exec(line);
    if (bullet && !list) { list = h("ul"); frag.append(list); }
    if (!bullet) list = null;
    const heading = line.startsWith("# ");
    const node = h(bullet ? "li" : heading ? "h2" : "p", { class: bullet?.[1] ? "legal-indent" : null });
    const copy = bullet ? bullet[2] : heading ? line.slice(2) : line;
    for (const part of copy.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/)) {
      if (part.startsWith("**")) node.append(h("strong", {}, part.slice(2, -2)));
      else if (part.startsWith("`")) node.append(h("code", {}, part.slice(1, -1)));
      else if (part.startsWith("*") && part.endsWith("*")) node.append(h("em", {}, part.slice(1, -1)));
      else node.append(document.createTextNode(part));
    }
    (list || frag).append(node);
  }
  return frag;
}

function legalDocument(title, sources, href) {
  const content = h("div", {}, tr("Cargando…"));
  legalDialog(title, content, [h("a", { href, target: "_blank", rel: "noopener noreferrer" }, tr("Abrir documento"))]);
  Promise.all(sources.map(async ([name, path, format]) => {
    const response = await fetch(path);
    if (!response.ok) throw new Error(tr("No se pudo cargar ") + name);
    const copy = (await response.text()).replace(/^\[(?:English|Español)\]\([^)]*\)\r?\n/m, "");
    return h("section", {}, format ? null : h("h2", {}, name), format ? privacyText(copy) : h("pre", {}, copy));
  })).then((sections) => content.replaceChildren(...sections), (error) => { content.textContent = error.message; });
}
ACT.legal = () => legalDocument(tr("Licencias y aviso legal"), [
  ["Licencia MIT", "/legal/license"], [tr("Avisos de terceros"), "/legal/third_party"], ["Marcas registradas", "/legal/trademarks"],
], "/legal#license");
ACT.privacy = () => legalDocument(tr("Privacidad"), [[tr("Política de privacidad"), I18N.lang === "en" ? "/legal/privacy" : "/legal/privacy_es", true]], I18N.lang === "en" ? "/legal#privacy" : "/legal#privacy_es");
ACT.binamInfo = () => legalDialog(tr("Más información sobre Binam Data"), [
  h("p", {}, tr("Binam Data es una aplicación de escritorio libre y gratuita con licencia MIT.")),
  h("p", {}, tr("Tus proyectos, tablas e informes se guardan en tu equipo. Binam Data no tiene cuentas ni recopila telemetría, informes de fallos ni datos de uso. La red está desactivada de fábrica. Puedes encenderla en Archivo > Opciones > Seguridad y aprobar cada origen remoto para la sesión. Al consultar un origen remoto, los datos viajan entre tu equipo y ese origen.")),
  h("p", {}, tr("Guardas los informes donde elijas. Las preferencias se guardan en %APPDATA%\\Binam Data\\settings.json y las credenciales compatibles en el Administrador de credenciales de Windows.")),
  h("p", {}, tr("Los scripts de R y Python ejecutan código local con tus permisos y pueden acceder a archivos y a la red aunque el interruptor de Binam Data esté apagado. Binam Data pide confirmación al habilitar un lenguaje, al cambiar su intérprete activo y al abrir un proyecto que use scripts. También pide autorización al abrir un .pbip con consultas a rutas externas al proyecto.")),
  h("p", {}, tr("Binam Data pide confirmación al importar un objeto visual personalizado y, si están habilitados, antes de ejecutarlo. El código del visual recibe los datos de sus campos y se ejecuta en un marco aislado. En Licencias puedes consultar el texto de la licencia MIT, los avisos de terceros y las marcas registradas.")),
], [
  h("a", { href: "/legal#privacy_es", onclick: (e) => { e.preventDefault(); ACT.privacy(); } }, "Privacidad"),
  h("a", { href: "/legal#license", onclick: (e) => { e.preventDefault(); ACT.legal(); } }, "Licencias"),
]);
// first launch: privacy notice, acceptance stored by the desktop app (native) or localStorage (browser)
document.addEventListener("DOMContentLoaded", () => {
  const key = "binam.privacy.accepted";
  let seen = NAT() ? NAT().privacy : !!navigator.webdriver; // automated browsers (UI tests) skip the notice
  try { seen = seen || localStorage.getItem(key) === "1"; } catch { /* storage blocked */ }
  if (seen) return;
  const d = h("div", { id: "aviso-privacidad", style: "position:fixed;inset:0;z-index:99999;background:#0009;display:flex;align-items:center;justify-content:center" },
    h("div", { style: "background:var(--panel);max-width:520px;padding:22px 26px;box-shadow:0 8px 40px #0006;font-size:14px;line-height:1.5" },
      h("h2", { style: "margin:0 0 8px" }, "Privacidad / Privacy"),
      h("p", {}, "Binam Data no envía telemetría, no usa cuentas y guarda tus datos solo en este equipo. Puedes autorizar por separado las conexiones de los informes y la búsqueda de versiones."),
      h("p", {}, "Binam Data sends no telemetry, has no accounts and keeps your data on this computer. You can authorize report connections and update checks separately."),
      h("div", { style: "text-align:right;margin-top:14px" },
        h("button", { onclick: () => ACT.privacy(), style: "padding:5px 14px;margin-right:8px" }, "Leer política / Read policy"),
        h("button", { onclick: () => { try { localStorage.setItem(key, "1"); } catch { /* ignore */ } if (NAT()) { NAT().privacy = true; NAT().call("privacy", {}); } d.remove(); document.dispatchEvent(new Event("binam:privacy")); }, style: "padding:5px 18px;background:var(--accent);color:var(--accent-ink);border:0" }, "Aceptar / Accept"))));
  document.body.append(d);
});
