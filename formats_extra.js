"use strict";
/* Binam Data formatos extra (clean-room, deducidos de la documentación pública de Power BI y de archivos creados por el usuario):
   - .pbids (JSON de fuente de datos): leer, validar, convertir a consulta M local y exportar desde una consulta.
   - tema del informe (JSON): validar claves del esquema público, importar sin perder claves desconocidas, exportar completo.
   - .pbiviz: solo detección y aviso honesto. NUNCA se ejecuta ni se carga su código (notes/20, notes/30); solo se lee el nombre y los
     metadatos de package.json dentro del zip.
   Un único nombre global (XF): los scripts comparten ámbito (js_dups.mjs). Se carga DESPUÉS de pagefmt.js y pbfile.js. */
const XF = (() => {
  const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
  const isObj = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
  const base = (p) => String(p).replace(/^.*[\\/]/, "");
  const stem = (p) => base(p).replace(/\.[^.]+$/, "");
  const ext = (p) => { const m = /\.([A-Za-z0-9]+)$/.exec(String(p || "")); return m ? m[1].toLowerCase() : ""; };
  const strip = (t) => String(t).replace(/^﻿/, "");
  const say = (m, bad) => { try { toast(m, !!bad); } catch (e) { /* sin interfaz */ } };

  /* ======================= .pbids ======================= */
  /* protocolo público -> [conector, etiqueta]; solo file y folder se pueden cargar en local (sin red saliente: HANDOFF §6.2) */
  const PROTO = {
    file: ["File", "Archivo"], folder: ["Folder", "Carpeta"], tds: ["SQL Server", "SQL Server"], sql: ["SQL Server", "SQL Server"],
    "analysis-services": ["Analysis Services", "Analysis Services"], oracle: ["Oracle", "Oracle"], odbc: ["ODBC", "ODBC"],
    "azure-data-explorer": ["Azure Data Explorer", "Azure Data Explorer"], http: ["Web", "Web"], web: ["Web", "Web"], sharepoint: ["SharePoint", "SharePoint"],
  };
  const FILE_FORMATS = { csv: "csv", txt: "csv", tsv: "csv", prn: "csv", json: "json", xlsx: "xlsx", xlsm: "xlsx", xls: "xls", xml: "xml", parquet: "parquet", html: "html", htm: "html" };
  const pbidsParse = (text) => {
    const out = { ok: false, version: null, connections: [], errors: [], warnings: [] };
    let j;
    try { j = JSON.parse(strip(text)); } catch (e) { out.errors.push(tr("El archivo .pbids no es un JSON válido: ") + e.message); return out; }
    if (!isObj(j)) { out.errors.push(tr("El archivo .pbids debe ser un objeto JSON con «version» y «connections».")); return out; }
    if (typeof j.version !== "string") out.errors.push(tr("Falta «version» (texto, por ejemplo \"0.1\")."));
    else { out.version = j.version; if (!/^0\.\d+$/.test(j.version)) out.warnings.push(tr("Versión de .pbids no conocida: «") + j.version + tr("» (se esperaba 0.1).")); }
    if (!Array.isArray(j.connections) || !j.connections.length) out.errors.push(tr("Falta «connections» con al menos una conexión."));
    else {
      if (j.connections.length > 1) out.warnings.push(tr("El archivo trae ") + j.connections.length + " conexiones; Binam Data importa solo la primera.");
      j.connections.forEach((c, i) => {
        const d = isObj(c) ? c.details : null;
        if (!isObj(d) || typeof d.protocol !== "string") { out.errors.push(tr("Conexión ") + (i + 1) + tr(": falta «details.protocol».")); return; }
        if (!isObj(d.address)) { out.errors.push(tr("Conexión ") + (i + 1) + tr(": falta «details.address».")); return; }
        if (c.mode != null && !["Import", "DirectQuery"].includes(c.mode)) out.warnings.push(tr("Conexión ") + (i + 1) + tr(": «mode» desconocido («") + c.mode + "»); se usa Import.");
        out.connections.push({ protocol: d.protocol.toLowerCase(), address: d.address, mode: c.mode === "DirectQuery" ? "DirectQuery" : "Import", authentication: d.authentication != null ? d.authentication : (c.authentication === undefined ? null : c.authentication), query: d.query === undefined ? null : d.query, options: isObj(c.options) ? c.options : undefined, kind: typeof d.kind === "string" ? d.kind : undefined });
      });
    }
    if (out.connections.some((c) => isObj(c.authentication) && Object.keys(c.authentication).some((k) => /pass|secret|token|key/i.test(k))))
      out.warnings.push(tr("El archivo trae credenciales: Binam Data no las lee ni las guarda."));
    out.ok = !out.errors.length && out.connections.length > 0;
    return out;
  };
  /* forma que escribe Power BI Desktop 2.160 (notes/40 §2): authentication y query dentro de details (null), options {}, mode null (Import), sin kind.
     Nunca se escriben credenciales. pbidsParse sigue leyendo la forma antigua (authentication a nivel de conexión, mode "Import", kind). */
  const pbidsBuild = (conns) => JSON.stringify({ version: "0.1", connections: [].concat(conns).slice(0, 1).map((c) => ({
    details: { protocol: c.protocol, address: c.address, authentication: null, query: c.query == null ? null : c.query },
    options: isObj(c.options) ? c.options : {},
    mode: c.mode === "DirectQuery" ? "DirectQuery" : null,
  })) }, null, 2);
  const mq = (s) => (typeof mStr === "function" ? mStr(s) : '"' + String(s).replace(/"/g, '""') + '"');
  /* conexión -> {supported, m, name, format, path, reason}. m es null cuando el formato se carga por FMT.importSource (Excel, Parquet, XML, HTML) */
  const pbidsToM = (c) => {
    const p = PROTO[c.protocol];
    if (!p) return { supported: false, reason: tr("Protocolo «") + c.protocol + tr("» desconocido.") };
    if (c.protocol === "file" || c.protocol === "folder") {
      const path = c.address && c.address.path;
      if (typeof path !== "string" || !path) return { supported: false, reason: tr("La dirección no trae «path».") };
      if (/^[a-z]+:\/\//i.test(path) || /^[\\/]{2}/.test(path)) return { supported: false, reason: tr("Binam Data no abre rutas de red o URL (sin red saliente): ") + path };
      if (c.protocol === "folder") return { supported: true, format: "folder", name: base(path) || "Carpeta", m: "let\n    Origen = Folder.Files(" + mq(path) + ")\nin\n    Origen", path };
      const fmt = FILE_FORMATS[ext(path)] || FILE_FORMATS[String(c.kind || (c.options && c.options.format) || "").toLowerCase()];
      if (!fmt) return { supported: false, reason: tr("Formato de archivo no reconocido: ") + base(path) };
      const b = "File.Contents(" + mq(path) + ")";
      const m = fmt === "csv" ? "let\n    Origen = Csv.Document(" + b + ", [Delimiter=" + mq(ext(path) === "tsv" ? "\t" : ",") + ", Encoding=65001, QuoteStyle=QuoteStyle.Csv]),\n    #\"Encabezados promovidos\" = Table.PromoteHeaders(Origen, [PromoteAllScalars=true])\nin\n    #\"Encabezados promovidos\""
        : fmt === "json" ? "let\n    Origen = Json.Document(" + b + ")\nin\n    Origen" : null;
      return { supported: true, format: fmt, name: stem(path) || "Datos", m, path };
    }
    return { supported: false, reason: p[1] + tr(" requiere una conexión remota: Binam Data no tiene red saliente ni almacén de credenciales. No se ha usado ningún dato de la conexión.") };
  };
  /* consulta M -> conexión .pbids (solo orígenes que el .pbids sabe describir) o null */
  const pbidsFromM = (m) => {
    const s = String(m || ""), lit = "\"((?:[^\"]|\"\")*)\"", un = (x) => x.replace(/""/g, '"');
    let r = new RegExp("Folder\\.(?:Files|Contents)\\(\\s*" + lit).exec(s);
    if (r) return { protocol: "folder", address: { path: un(r[1]) }, mode: "Import" };
    r = new RegExp("File\\.Contents\\(\\s*" + lit + "\\s*\\)").exec(s);
    if (r) return { protocol: "file", address: { path: un(r[1]) }, mode: "Import" };
    r = new RegExp("Sql\\.Database\\(\\s*" + lit + "\\s*,\\s*" + lit).exec(s);
    if (r) return { protocol: "tds", address: { server: un(r[1]), database: un(r[2]) }, mode: "Import" };
    r = new RegExp("AnalysisServices\\.Database\\(\\s*" + lit + "\\s*,\\s*" + lit).exec(s);
    if (r) return { protocol: "analysis-services", address: { server: un(r[1]), database: un(r[2]) }, mode: "Import" };
    return null;
  };
  /* importa el texto de un .pbids: {ok, imported, unsupported, warnings, errors}; crea la consulta si la fuente es local */
  async function pbidsImport(text) {
    const r = pbidsParse(text), res = { ok: false, imported: null, unsupported: null, warnings: r.warnings, errors: r.errors };
    if (!r.ok) return res;
    const x = pbidsToM(r.connections[0]);
    if (!x.supported) { res.unsupported = x.reason; return res; }
    if (x.m) await newQuery(x.name, x.m);
    else await FMT.importSource("", { path: x.path });
    res.imported = x.name; res.ok = true; return res;
  }
  const pbidsReport = (r, name) => {
    if (r.ok) { say(tr("Fuente de datos importada desde ") + (name || ".pbids") + (r.warnings.length ? " (" + r.warnings.length + " aviso(s))" : ""), false); return; }
    const msg = r.unsupported || r.errors.join(" ");
    try { ACT.notice(tr("Archivo de origen de datos (.pbids)"), msg, ...r.warnings); } catch (e) { say(msg, true); }
  };

  /* ======================= tema del informe ======================= */
  /* claves de color del esquema público de temas */
  const T_COLORS = ["background", "foreground", "tableAccent", "good", "neutral", "bad", "maximum", "center", "minimum", "null", "firstLevelElements", "secondLevelElements", "thirdLevelElements", "fourthLevelElements",
    "secondaryBackground", "hyperlink", "visitedHyperlink", "foregroundNeutralSecondary", "foregroundNeutralTertiary", "backgroundLight", "backgroundNeutral", "shapeStroke"];
  const T_OBJECTS = ["textClasses", "visualStyles", "icons"];
  const T_KNOWN = new Set(["name", "dataColors", ...T_COLORS, ...T_OBJECTS]);
  const themeParse = (text) => {
    const out = { ok: false, theme: null, errors: [], warnings: [] };
    let j;
    try { j = JSON.parse(strip(text)); } catch (e) { out.errors.push(tr("El tema no es un JSON válido: ") + e.message); return out; }
    if (!isObj(j)) { out.errors.push(tr("El tema debe ser un objeto JSON.")); return out; }
    if (j.name !== undefined && typeof j.name !== "string") out.warnings.push("«name» debe ser texto; se usa «Personalizado».");
    const tb = (window.THEMES_UI || [])[0] || { n: "Predeterminado", bg: "#fff", c: ["#118DFF", "#12239E", "#E66C37", "#6B007B", "#E044A7"] };
    let all = (tb.all || tb.c).slice();
    if (j.dataColors !== undefined) {
      if (!Array.isArray(j.dataColors)) out.warnings.push("«dataColors» debe ser una lista de colores #RRGGBB; se ignora.");
      else {
        const ok = j.dataColors.filter((x) => typeof x === "string" && HEX.test(x)), bad = j.dataColors.length - ok.length;
        if (bad) out.warnings.push(tr("«dataColors» trae ") + bad + " color(es) no válido(s); se ignoran.");
        if (ok.length) all = ok; else if (j.dataColors.length) out.warnings.push("«dataColors» sin ningún color válido; se conserva la paleta base.");
      }
    }
    const json = {};
    for (const k of Object.keys(j)) {
      if (k === "name" || k === "dataColors") continue;
      const v = j[k];
      if (T_COLORS.includes(k)) {
        if (typeof v === "string") { json[k] = v; if (!HEX.test(v)) out.warnings.push("«" + k + tr("»: color no válido («") + v + "»); se conserva tal cual."); }
        else out.warnings.push("«" + k + "»: debe ser un color #RRGGBB; se ignora.");
      } else if (T_OBJECTS.includes(k)) {
        if (isObj(v)) json[k] = v; else out.warnings.push("«" + k + "» debe ser un objeto; se ignora.");
      } else { json[k] = v; out.warnings.push(tr("Clave no reconocida «") + k + tr("»: se conserva y se vuelve a exportar sin cambios.")); }
    }
    if (isObj(json.textClasses)) for (const [cn, c] of Object.entries(json.textClasses)) {
      if (!isObj(c)) { out.warnings.push("textClasses." + cn + tr(" debe ser un objeto.")); continue; }
      if (c.color !== undefined && !(typeof c.color === "string" && HEX.test(c.color))) out.warnings.push("textClasses." + cn + ".color no es un color válido.");
      if (c.fontSize !== undefined && !(typeof c.fontSize === "number" && c.fontSize > 0)) out.warnings.push("textClasses." + cn + ".fontSize debe ser un número positivo.");
    }
    const bg = typeof json.background === "string" && HEX.test(json.background) ? json.background : tb.bg;
    const c5 = all.slice(0, 5); while (c5.length < 5) c5.push(c5[0]);
    out.theme = { n: typeof j.name === "string" && j.name.trim() ? j.name : "Personalizado", bg, c: c5, all, json };
    out.ok = true;
    return out;
  };
  /* tema (S.report.themeCustom o uno de THEMES_UI) -> objeto del esquema; conserva todas las claves leídas */
  const themeToJson = (t) => ({ name: t.n, dataColors: (t.all || t.c).slice(), ...(t.json || {}) });
  const themeCurrent = () => (S.report && (S.report.themeCustom || (window.THEMES_UI || [])[S.report.theme || 0])) || null;
  const themeSave = () => { const t = themeCurrent(); if (!t) return; return saveFile("Tema.json", "application/json", JSON.stringify(themeToJson(t), null, 2)); };
  const themeApply = (r) => {
    S.report.themeCustom = r.theme; saveReport(); renderCanvas();
    if (typeof renderViz === "function") renderViz();
    document.querySelectorAll(".thm[data-i]").forEach((b) => b.classList.remove("on"));
  };
  const themeLoad = () => {
    const f = h("input", { type: "file", accept: ".json", onchange: async () => {
      try {
        const r = themeParse(await f.files[0].text());
        if (!r.ok) throw new Error(r.errors.join(" "));
        themeApply(r);
        XF.lastThemeWarnings = r.warnings;
        say(r.warnings.length ? tr("Tema importado con ") + r.warnings.length + " aviso(s): " + r.warnings[0] : "Tema importado", !!r.warnings.length);
      } catch (e) { say(e.message, true); }
    } });
    f.click();
  };

  /* ======================= .pbiviz (solo detección) ======================= */
  const u16 = (d, o) => d[o] | (d[o + 1] << 8), u32 = (d, o) => (d[o] | (d[o + 1] << 8) | (d[o + 2] << 16) | (d[o + 3] << 24)) >>> 0;
  /* directorio central de un zip (bytes de la cola del archivo): [{name, csize, usize, method, off}] o null */
  const zipList = (tail) => {
    let e = -1;
    for (let i = tail.length - 22; i >= 0; i--) if (u32(tail, i) === 0x06054b50) { e = i; break; }
    if (e < 0) return null;
    const n = u16(tail, e + 10), size = u32(tail, e + 12);
    let p = e - size; if (p < 0) return null;
    const ents = [];
    for (let k = 0; k < n && p + 46 <= tail.length && u32(tail, p) === 0x02014b50; k++) {
      const nl = u16(tail, p + 28), xl = u16(tail, p + 30), cl = u16(tail, p + 32);
      ents.push({ method: u16(tail, p + 10), csize: u32(tail, p + 20), usize: u32(tail, p + 24), off: u32(tail, p + 42), name: new TextDecoder().decode(tail.subarray(p + 46, p + 46 + nl)) });
      p += 46 + nl + xl + cl;
    }
    return ents;
  };
  const PKG_MAX = 1e6;
  /* descomprime con tope: lanza si el resultado supera `max` bytes (no se confía en el tamaño declarado en el zip) */
  const inflateRaw = async (u8, max = PKG_MAX) => {
    const rd = new Blob([u8]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader(), parts = []; let n = 0;
    for (;;) {
      const { done, value } = await rd.read();
      if (done) break;
      n += value.length;
      if (n > max) { try { await rd.cancel(); } catch (e) { /* ya cerrado */ } throw new Error(tr("package.json expande más de ") + max + tr(" bytes: se rechaza")); }
      parts.push(value);
    }
    const out = new Uint8Array(n); let o = 0; for (const x of parts) { out.set(x, o); o += x.length; }
    return out;
  };
  /* inspecciona un File/Blob: {isPbiviz, names, meta}. No ejecuta nada; meta sale de package.json (texto JSON) */
  async function pbivizInspect(file) {
    const r = { isPbiviz: false, names: [], meta: null };
    try {
      const tail = new Uint8Array(await file.slice(Math.max(0, file.size - 131072)).arrayBuffer());
      const ents = zipList(tail);
      if (!ents) return r;
      r.names = ents.map((x) => x.name);
      r.isPbiviz = r.names.includes("package.json") && r.names.some((n) => /^resources\//i.test(n));
      const pj = ents.find((x) => x.name === "package.json");
      if (r.isPbiviz && pj && (pj.usize > PKG_MAX || pj.csize > PKG_MAX)) r.error = tr("package.json demasiado grande: se rechaza");
      else if (r.isPbiviz && pj) {
        const lh = new Uint8Array(await file.slice(pj.off, pj.off + 30).arrayBuffer());
        const at = pj.off + 30 + u16(lh, 26) + u16(lh, 28);
        let bytes = new Uint8Array(await file.slice(at, at + pj.csize).arrayBuffer());
        bytes = pj.method === 8 ? await inflateRaw(bytes) : pj.method === 0 ? (bytes.length <= PKG_MAX ? bytes : null) : null;
        if (bytes) {
          const p = JSON.parse(strip(new TextDecoder().decode(bytes))), v = isObj(p.visual) ? p.visual : {}, a = isObj(p.author) ? p.author : (isObj(v.author) ? v.author : {});
          r.meta = { name: v.displayName || v.name || p.displayName || p.name || null, guid: v.guid || p.guid || null, version: v.version || p.version || null, description: v.description || p.description || null, author: a.name || (typeof p.author === "string" ? p.author : null) };
        }
      }
    } catch (e) { r.error = String(e.message || e); }
    return r;
  }
  const PBIVIZ_MSG = tr("Binam Data no ejecuta objetos visuales personalizados. Un archivo .pbiviz contiene código de terceros (JavaScript) que Binam Data no carga: es una decisión de seguridad del proyecto.");
  async function pbivizNotice(file) {
    const r = file && file.slice && file.size ? await pbivizInspect(file) : { isPbiviz: false, names: [], meta: null };
    const lines = [PBIVIZ_MSG];
    if (r.meta && (r.meta.name || r.meta.version)) lines.push(tr("Archivo reconocido como visual: «") + (r.meta.name || file.name) + "»" + (r.meta.version ? tr(", versión ") + r.meta.version : "") + (r.meta.author ? tr(", de ") + r.meta.author : "") + ". No se ha cargado.");
    else if (file && file.size && !r.isPbiviz) lines.push(tr("Aviso: «") + file.name + tr("» no tiene la estructura de un .pbiviz (falta package.json o resources/)."));
    lines.push(tr("Usa los objetos visuales incluidos en Binam Data."));
    try { ACT.notice(tr("Importar un objeto visual"), ...lines); } catch (e) { say(PBIVIZ_MSG, true); }
    return { ...r, message: lines.join(" ") };
  }
  const pbivizPick = () => CustomVisual.pick();

  /* ======================= registro ======================= */
  const A = typeof ACT !== "undefined" ? ACT : null;
  if (A) {
    A.themesave = themeSave; A.themeload = themeLoad;
    A.pbidsopen = () => { const f = h("input", { type: "file", accept: ".pbids", onchange: async () => { const x = f.files[0]; if (!x) return; try { pbidsReport(await pbidsImport(await x.text()), x.name); } catch (e) { say(e.message, true); } } }); f.click(); };
    A.pbidssave = async () => {
      const q = typeof PQ !== "undefined" && PQ.list ? (PQ.list.find((x) => x.name === PQ.cur) || PQ.list[0]) : null, c = q && pbidsFromM(q.m);
      if (!c) { say(tr("La consulta actual no usa un origen que un .pbids pueda describir (archivo, carpeta, SQL Server o Analysis Services)."), true); return false; }
      return saveFile(stem(q.name) + ".pbids", "application/json", pbidsBuild(c));
    };
    A.pbiviz = pbivizPick;
  }
  const oft = window.openFileText;
  if (typeof oft === "function") window.openFileText = async (name, text) => {
    const e = ext(name);
    if (e === "pbids") { try { pbidsReport(await pbidsImport(text), name); } catch (err) { say(err.message, true); } return; }
    if (e === "pbiviz") { await pbivizNotice({ name, size: 0 }); return; }
    return oft(name, text);
  };
  if (window.PBFILE && PBFILE.addOpen) {
    PBFILE.addOpen({ label: tr("Archivos de origen de datos (*.pbids)"), exts: ["pbids"] });
    PBFILE.addOpen({ label: tr("Objetos visuales (*.pbiviz): solo aviso"), exts: ["pbiviz"] });
  }
  return { pbids: { parse: pbidsParse, build: pbidsBuild, toM: pbidsToM, fromM: pbidsFromM, importText: pbidsImport }, theme: { parse: themeParse, toJson: themeToJson, apply: themeApply, KNOWN: T_KNOWN },
    pbiviz: { inspect: pbivizInspect, notice: pbivizNotice, zipList, inflateRaw, MSG: PBIVIZ_MSG }, lastThemeWarnings: [] };
})();
window.XF = XF;
