"use strict";
/* Binam Data formatos de archivo: filtros del selector, detección del tipo por extensión Y por contenido, mensajes claros para lo que no se admite
   y el M de cada formato (Excel .xlsx/.xls, texto/CSV, JSON, XML, Parquet, PDF, HTML local). Medido contra Desktop en notes/26-formatos.md.
   Se carga después de pq.js (usa newQuery, navigate, toast, mStr... del ámbito global) y antes de getdata.js/chrome.js. */

const FMT = (() => {
  /* origen de «Obtener datos» -> extensiones del selector de archivos */
  const ACCEPT = { "Libro de Excel": ".xlsx,.xlsm,.xls", "Texto o CSV": ".csv,.txt,.tsv,.prn", JSON: ".json", XML: ".xml", Parquet: ".parquet", PDF: ".pdf", "Página web": ".html,.htm,.xhtml" };
  /* tipo detectado -> origen que lo carga */
  const SRC_OF = { xlsx: "Libro de Excel", xls: "Libro de Excel", text: "Texto o CSV", json: "JSON", xml: "XML", parquet: "Parquet", pdf: "PDF", html: "Página web", sqlite: "SQLite" };
  const LABEL = { xlsx: tr("libro de Excel (.xlsx)"), xls: tr("libro de Excel 97-2003 (.xls)"), text: "texto delimitado", json: "JSON", xml: "XML", parquet: "Parquet", pdf: "PDF", html: tr("página HTML"), sqlite: tr("base de datos SQLite"),
    ods: tr("hoja de cálculo OpenDocument (.ods)"), xlsb: tr("libro binario de Excel (.xlsb)"), pbix: "informe (.pbix/.pbit)", office: tr("documento de Office"), zip: "archivo comprimido", gz: "archivo comprimido (gzip)", unknown: "formato desconocido" };
  /* mensajes para lo que Binam Data no lee (los mismos casos que Power BI Desktop rechaza o que no tienen lector) */
  const NO = {
    ods: tr("El formato OpenDocument (.ods) no es compatible con «Libro de Excel». Guárdalo como .xlsx o .csv y vuelve a intentarlo."),
    xlsb: tr("Los libros binarios de Excel (.xlsb) no son compatibles. Guárdalo como .xlsx y vuelve a intentarlo."),
    pbix: tr("Los archivos .pbix y .pbit son informes. Usa Archivo > Abrir informe. Para cargar solo los datos, expórtalos a CSV o Excel."),
    office: tr("Este archivo es un documento de Office que no es una hoja de cálculo. Guarda los datos como .xlsx o .csv."),
    zip: tr("Es un archivo comprimido: extrae su contenido y carga cada archivo (o usa «Carpeta»)."),
    gz: tr("Es un archivo comprimido (gzip): descomprímelo y carga el archivo resultante."),
    pdf: tr("Binam Data no admite la extracción de tablas de archivos PDF. Exporta la tabla a CSV o Excel y carga ese archivo."),
    unknown: tr("No se reconoce el formato del archivo. Formatos admitidos: Excel (.xlsx, .xlsm, .xls), texto/CSV, JSON, XML, Parquet, HTML y carpetas."),
  };
  const extOf = (n) => { const m = /\.([A-Za-z0-9]+)$/.exec(String(n || "")); return m ? "." + m[1].toLowerCase() : ""; };
  const EXT_KIND = { ".xlsx": "xlsx", ".xlsm": "xlsx", ".xltx": "xlsx", ".xls": "xls", ".csv": "text", ".txt": "text", ".tsv": "text", ".prn": "text", ".tab": "text", ".json": "json", ".xml": "xml", ".parquet": "parquet", ".pdf": "pdf",
    ".html": "html", ".htm": "html", ".xhtml": "html", ".ods": "ods", ".xlsb": "xlsb", ".pbix": "pbix", ".pbit": "pbix", ".docx": "office", ".pptx": "office", ".doc": "office", ".zip": "zip", ".gz": "gz", ".db": "sqlite", ".sqlite": "sqlite", ".sqlite3": "sqlite" };
  const has = (u8, s, at = 0) => { for (let i = 0; i < s.length; i++) if (u8[at + i] !== s.charCodeAt(i)) return false; return true; };
  const idx = (u8, s) => { const n = s.length; outer: for (let i = 0; i + n <= u8.length; i++) { for (let j = 0; j < n; j++) if (u8[i + j] !== s.charCodeAt(j)) continue outer; return i; } return -1; };
  const decodeHead = (u8) => {
    const h = u8.subarray(0, Math.min(u8.length, 4096));
    if (h[0] === 0xff && h[1] === 0xfe) return new TextDecoder("utf-16le").decode(h.subarray(2));
    if (h[0] === 0xfe && h[1] === 0xff) return new TextDecoder("utf-16be").decode(h.subarray(2));
    return new TextDecoder("utf-8").decode(h[0] === 0xef && h[1] === 0xbb && h[2] === 0xbf ? h.subarray(3) : h);
  };
  /* tipo por contenido: los binarios son concluyentes; el texto se resuelve con la extensión cuando es ambiguo */
  function sniff(u8, name) {
    const ext = EXT_KIND[extOf(name)] || "";
    if (!u8 || !u8.length) return ext || "text";
    if (has(u8, "PAR1")) return "parquet";
    if (has(u8, "%PDF-")) return "pdf";
    if (has(u8, "SQLite format 3")) return "sqlite";
    if (u8[0] === 0xd0 && u8[1] === 0xcf && u8[2] === 0x11 && u8[3] === 0xe0) return ext === "office" ? "office" : "xls";
    if (u8[0] === 0x1f && u8[1] === 0x8b) return "gz";
    if (has(u8, "PK\x03\x04")) {
      if (idx(u8, "xl/workbook.bin") >= 0) return "xlsb";
      if (idx(u8, "xl/workbook.xml") >= 0) return "xlsx";
      if (idx(u8, "application/vnd.oasis.opendocument.spreadsheet") >= 0) return "ods";
      if (idx(u8, "DataModel") >= 0 || idx(u8, "Report/Layout") >= 0 || idx(u8, "Report\\Layout") >= 0 || idx(u8, "Connections") >= 0 && ext === "pbix") return "pbix";
      if (idx(u8, "word/document.xml") >= 0 || idx(u8, "ppt/presentation.xml") >= 0) return "office";
      return ext === "pbix" ? "pbix" : ext === "xlsx" || ext === "ods" ? ext : "zip";
    }
    const t = decodeHead(u8).replace(/^\s+/, "");
    if (/^<(!doctype\s+html|html|head|body|table|div|p[\s>])/i.test(t)) return "html";
    if (t[0] === "<") return /<table[\s>]/i.test(t) && !/^<\?xml/i.test(t) ? "html" : "xml";
    if (/^(\[\s*(\{|\[|"|\d|-|true|false|null|\])|\{\s*("|\}))/.test(t)) return "json";
    return "text";
  }
  /* ¿se carga la ruta/archivo con este origen? -> {src, note} o {msg} */
  function route(srcName, kind) {
    if (NO[kind] && kind !== "pdf") return { msg: NO[kind] };
    if (kind === "unknown") return { msg: NO.unknown };
    const want = SRC_OF[kind];
    if (!want) return { msg: NO.unknown };
    if (want === srcName) return { src: srcName };
    return { src: want, note: tr("Se detectó ") + LABEL[kind] + tr(": se cargará con «") + want + "»." };
  }

  /* ---------- M de cada formato ---------- */
  const q = (s) => mStr(s);
  const ENCS = [["65001", "65001: Unicode (UTF-8)"], ["1252", "1252: Europa occidental (Windows)"], ["20127", "20127: US-ASCII"], ["1200", "1200: Unicode"]];
  const M = {
    json: (bin, enc) => `let
    Origen = Json.Document(${bin}${enc && enc !== "65001" ? ", " + enc : ""}),
    #"Convertido en tabla" = if Value.Is(Origen, type list)
        then (try Table.FromRecords(Origen, List.Distinct(List.Combine(List.Transform(Origen, Record.FieldNames))), MissingField.UseNull) otherwise Table.FromList(Origen, Splitter.SplitByNothing()))
        else Record.ToTable(Origen)
in
    #"Convertido en tabla"`,
    parquet: (bin) => `let\n    Origen = Parquet.Document(${bin})\nin\n    Origen`,
    xml: (bin) => `Xml.Tables(${bin})`,
    html: (bin) => `Web.Page(${bin})`,
    pdf: () => "",
  };
  /* tabla de navegación -> elementos {label, nav (sufijo M), promote}. `cols` y `rows` vienen de Table.RemoveColumns(origen, {"Data","Table"}, MissingField.Ignore) */
  function navItems(cols, rows, kindHint) {
    const ix = (c) => cols.indexOf(c);
    if (ix("Item") >= 0 && ix("Kind") >= 0) {
      // base de datos (SQLite, ODBC: tienen Schema): Item + Schema como en Desktop, y los encabezados ya son los de las columnas
      const db = kindHint === "db" || ix("Schema") >= 0, sc = (r) => (r[ix("Schema")] === null || r[ix("Schema")] === undefined ? "null" : q(r[ix("Schema")]));
      return rows.map((r) => ({ label: String(r[ix("Item")]), schema: ix("Schema") >= 0 ? r[ix("Schema")] : null, kind: r[ix("Kind")], nav: db && ix("Schema") >= 0 ? `{[Item=${q(r[ix("Item")])},Schema=${sc(r)}]}[Data]` : `{[Item=${q(r[ix("Item")])},Kind=${q(r[ix("Kind")])}]}[Data]`, promote: !db && r[ix("Kind")] !== "Table" }));
    }
    if (kindHint === "html" || ix("Caption") >= 0) {
      return rows.map((r, i) => ({ label: r[ix("Source")] === "Service" ? "Document" : (r[ix("Caption")] || "Table " + i) + (r[ix("Id")] ? " [" + r[ix("Id")] + "]" : ""), kind: r[ix("Source")], nav: `{${i}}[Data]`, promote: false }));
    }
    if (ix("Name") >= 0) {
      const dc = kindHint === "xml" ? "Table" : "Data";
      return rows.map((r) => ({ label: String(r[ix("Name")]), kind: "Sheet", nav: `{[Name=${q(r[ix("Name")])}]}[${dc}]`, promote: kindHint !== "xml" }));
    }
    return [];
  }
  /* bloque sugerido dentro de una hoja: quita las filas de encima, se queda con sus columnas y corta en la primera fila vacía (así crece con filas nuevas) */
  const blockM = (sheet, b) => `Table.FirstN(Table.SelectColumns(Table.Skip(${sheet}, ${b.skip}), {${b.columns.map(q).join(", ")}}), each List.AnyTrue(List.Transform(Record.FieldValues(_), (celda) => try (if celda is text then Text.Trim(celda) <> "" else celda <> null) otherwise true)))`;
  const loadM = (src, it) => `let\n    Origen = ${src},\n    Navegación = ${it.block ? blockM(`Origen${it.nav}`, it.block) : `Origen${it.nav}`}${it.promote ? `,\n    #"Encabezados promovidos" = Table.PromoteHeaders(Navegación, [PromoteAllScalars=true])\nin\n    #"Encabezados promovidos"` : "\nin\n    Navegación"}`;
  const titleBlockM = (src, nav) => `let
    Origen = ${src},
    Hoja_sheet = Origen${nav},
    #"Filtrar contenido nulo y espacios en blanco" = (celdas) => List.Select(celdas, (celda) => if celda is text then Text.Trim(celda) <> "" else celda <> null),
    #"Filas superiores quitadas" = Table.Skip(Hoja_sheet, each try List.IsEmpty(List.Skip(#"Filtrar contenido nulo y espacios en blanco"(Record.FieldValues(_)), 1)) otherwise false)
in
    #"Filas superiores quitadas"`;
  const isNavTable = (cols, kindHint) => (cols.includes("Name") && (cols.includes("Data") || cols.includes("Table"))) || (kindHint === "html" && cols.includes("Caption"));
  const isBin = (srcName) => ["Libro de Excel", "Parquet", "PDF"].includes(srcName);

  /* bytes de un File del navegador (primeros KB para detectar; todo para incrustar) */
  /* principio y final del archivo: los nombres de un zip están en su directorio central, al final */
  const head = async (file) => {
    if (file.size <= 81920) return new Uint8Array(await file.arrayBuffer());
    const a = new Uint8Array(await file.slice(0, 8192).arrayBuffer()), z = new Uint8Array(await file.slice(file.size - 65536).arrayBuffer());
    const o = new Uint8Array(a.length + z.length); o.set(a); o.set(z, a.length); return o;
  };
  const b64 = async (file) => { const u = new Uint8Array(await file.arrayBuffer()); let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };

  /* escritorio: cuadro nativo, que da la ruta -> File.Contents (Actualizar relee el archivo). null = cancelado */
  const pickNative = async (srcName) => (await window.__BINAM_NATIVE__.call("open", { kind: "datafile", types: [{ label: tr(srcName), exts: (ACCEPT[srcName] || "").split(",").filter(Boolean) }] }))?.path || null;
  /* el navegador no da la ruta: el contenido se copia dentro de la consulta */
  const COPY_NOTE = tr("El navegador no da la ruta del archivo: su contenido se copiará dentro del informe y Actualizar no volverá a leer el archivo. Para que se actualice, escribe la ruta completa o usa la app de escritorio.");
  const COPY_RE = /(Excel\.Workbook|Csv\.Document|Parquet\.Document|Xml\.Tables|Web\.Page)\(\s*(Binary\.FromText|Text\.ToBinary)\(|Json\.Document\(\s*(Text\.ToBinary\(|")/;
  /* aviso al actualizar: consultas que llevan una copia del archivo (null si ninguna) */
  const copyNote = (queries) => { const n = (queries || []).filter((x) => COPY_RE.test(x.m || "")).map((x) => x.name); return n.length ? tr("Actualizar no vuelve a leer el archivo original de: ") + n.join(", ") + tr(" (usan una copia guardada en el informe). Vuelve a importarlo para ver los cambios.") : null; };

  /* menú Nueva consulta / conectores antiguos: `onFile` recibe la ruta (escritorio) o el File (navegador) */
  function pickAny(srcName, onFile) {
    if (window.__BINAM_NATIVE__) return pickNative(srcName).then((p) => p && onFile(p)).catch((err) => toast(err.message || String(err), true));
    return new Promise((res) => {
      const f = h("input", { type: "file", accept: ACCEPT[srcName] || "", style: "display:none", onchange: async (e) => {
        const file = e.target.files[0]; f.remove();
        if (!file) return res();
        try { await onFile(file); toast(COPY_NOTE); } catch (err) { toast(err.message || String(err), true); } finally { res(); }
      } });
      document.body.append(f); f.click();
    });
  }
  /* ruta o archivo -> consulta. `file` (File) o `path` (texto): detecta el tipo y carga con el origen que corresponda */
  async function importSource(srcName, { file, path }) {
    if (typeof file === "string") { path = file; file = undefined; }
    const name = file ? file.name : path;
    const kind = file ? sniff(await head(file), name) : (EXT_KIND[extOf(path)] || "unknown");
    const r = route(srcName, kind);
    if (r.msg) throw new Error(r.msg);
    if (r.src === "PDF") throw new Error(NO.pdf);
    if (r.note) toast(r.note);
    if (r.src === "JSON") {
      if (file && file.size > 4e6) throw new Error(tr("Archivo demasiado grande para incrustarlo (máx. 4 MB)"));
      const v = await form("JSON", [{ id: "encoding", label: tr("Origen de archivo"), type: "select", options: ENCS, value: "65001" }]);
      if (!v) return;
      const bin = file ? "Binary.FromText(" + q(await b64(file)) + ", BinaryEncoding.Base64)" : "File.Contents(" + q(path) + ")";
      const load = async () => { await newQuery(pathBase(name), M.json(bin, v.encoding)); await afterLoadDetect(); };
      rememberSrc("JSON: " + name, load);
      return load();
    }
    if (r.src === "Texto o CSV") {
      if (file && file.size > 4e6) throw new Error(tr("Archivo demasiado grande para incrustarlo (máx. 4 MB)"));
      if (!file) return importTextPath(r.src, path);
      return importCsv(await readText(file), name);
    }
    if (file && file.size > 6e6) throw new Error(tr("Archivo demasiado grande para incrustarlo (máx. 6 MB). Escribe su ruta en «Obtener datos»."));
    const bin = file ? `Binary.FromText(${q(await b64(file))}, BinaryEncoding.Base64)` : `File.Contents(${q(path)})`;
    const label = r.src + ": " + name;
    const base = String(name).replace(/^.*[\\/]/, "").replace(/\.[^.]+$/, "").replace(/_+/g, " ").trim() || "Datos";
    if (r.src === "Parquet") { rememberSrc(label, () => importSource(srcName, { file, path })); await newQuery(base, M.parquet(bin)); await afterLoadDetect(); return; }
    if (r.src === "Libro de Excel") { rememberSrc(label, () => importSource(srcName, { file, path })); await navigate("Navegador: " + base, excelWorkbookM(bin)); return; }
    if (r.src === "XML" || r.src === "Página web") {
      const k = r.src === "XML" ? "xml" : "html", src = M[k](bin);
      rememberSrc(label, () => importSource(srcName, { file, path }));
      await navigate("Navegador: " + base, src, k);
      return;
    }
    throw new Error(tr("Este formato se carga desde su propio origen: ") + r.src);
  }

  async function importTextPath(src, path) {
    const bin = `File.Contents(${q(path)})`, base = pathBase(path);
    rememberSrc(src + ": " + path, () => importTextPath(src, path));
    const found = await sniffPath(path);
    await newQuery(base, `let\n    Origen = Csv.Document(${bin}, [Delimiter=${q(found.del)}${found.ansi ? ", Encoding=1252" : ""}, QuoteStyle=QuoteStyle.Csv]),\n    #"Encabezados promovidos" = Table.PromoteHeaders(Origen, [PromoteAllScalars=true])\nin\n    #"Encabezados promovidos"`);
    await afterLoadDetect();
  }
  /* delimitador y codificación de un CSV del disco: sin BOM y con bytes que no son UTF-8 se lee como 1252, como Desktop */
  const sniffPath = async (path) => {
    const r = (await api("POST", "/api/m/run", { m: `let t = Text.FromBinary(File.Contents(${q(path)})) in #table({"t", "ansi"}, {{Text.Start(t, 4000), Text.Contains(t, Character.FromNumber(65533))}})`, limit: 1 })).rows[0];
    return { del: guessDelim(String(r[0])), ansi: r[1] === true };
  };
  /* texto de un archivo elegido en el navegador, con la misma regla */
  const readText = async (file) => {
    const u = new Uint8Array(await file.arrayBuffer());
    if (u[0] === 0xff && u[1] === 0xfe) return new TextDecoder("utf-16le").decode(u);
    if (u[0] === 0xfe && u[1] === 0xff) return new TextDecoder("utf-16be").decode(u);
    try { return new TextDecoder("utf-8", { fatal: true }).decode(u); } catch { return new TextDecoder("windows-1252").decode(u); }
  };

  return { pickNative, sniffPath, readText, copyNote, COPY_NOTE, ENCS, ACCEPT, SRC_OF, LABEL, NO, EXT_KIND, extOf, sniff, route, M, navItems, loadM, titleBlockM, blockM, isNavTable, isBin, head, b64, pickAny, importSource, q };
})();
