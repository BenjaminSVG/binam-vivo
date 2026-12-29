"use strict";
/* Binam Data Obtener datos: orígenes, fichas de conexión («Conectarse a un origen de datos») y segundas páginas (vista previa de CSV, «Elegir datos»
   de Excel), más Orígenes recientes, Catálogo de OneLake, Compartir, Publicar, Preparación de datos para IA y AI Chat.
   Textos y orden medidos en Desktop 2.159 (notes/27-obtener-datos-medido.md). Se carga antes de chrome.js (que pinta la ventana) y de pq.js. */

const GDX = (() => {
  const CLOUD = "Requiere una conexión a un servicio en la nube que Binam Data no incluye (Fabric o Power Platform). Binam Data es local y no usa cuentas.";
  const NET = tr("Binam Data no incluye este conector: es local y no se conecta a servidores ni a servicios en línea. Puedes exportar los datos a CSV, Excel o JSON y cargarlos desde Archivo.");
  const LOCAL = tr("Binam Data todavía no sabe leer este formato (por ahora: Excel, CSV, JSON, XML, carpeta y SQLite).");
  const PV = "Vista previa";
  /* [categoría, nombre, icono, cómo, ficha, etiqueta]: cómo = conector de pq.js (CONNECTORS) o "no"; ficha = tipo de formulario medido */
  const SRC0 = [
    ["Archivo", "Libro de Excel", "excel", "Libro de Excel", "file"], ["Archivo", "Texto o CSV", "table", "Texto o CSV", "file"], ["Archivo", "XML", "table", "XML", "file"], ["Archivo", "JSON", "table", "JSON", "file"],
    ["Archivo", "Carpeta", "folder", "Carpeta", "folder"], ["Archivo", "PDF", "report", "PDF", "file"], ["Archivo", "Parquet", "table", "Parquet", "parquet"], ["Archivo", "Carpeta de SharePoint", "folder", "no", "generic"],
    ["Base de datos", "Base de datos de SQL Server", "db", "no", "sql"], ["Base de datos", "Access", "db", "no", "generic"], ["Base de datos", "SQL Server Analysis Services", "db", "no", "ssas"], ["Base de datos", "Oracle Database", "db", "no", "generic"],
    ["Base de datos", "Base de datos DB2 de IBM", "db", "no", "generic"], ["Base de datos", "Base de datos MySQL", "db", "no", "generic"], ["Base de datos", "Base de datos PostgreSQL", "db", "no", "generic"], ["Base de datos", "Base de datos Sybase", "db", "no", "generic"],
    ["Base de datos", "Base de datos Teradata", "db", "no", "generic"], ["Base de datos", "Base de datos SAP HANA", "db", "no", "generic"], ["Base de datos", "Servidor de aplicaciones de SAP BW", "db", "no", "generic"], ["Base de datos", "Servidor de mensajes de SAP BW", "db", "no", "generic"],
    ["Base de datos", "Snowflake", "db", "no", "generic"], ["Base de datos", "Google BigQuery", "db", "no", "generic"], ["Base de datos", "Amazon Redshift", "db", "no", "generic"], ["Base de datos", "Impala", "db", "no", "generic"], ["Base de datos", "Vertica", "db", "no", "generic"],
    ["Base de datos", "Actian", "db", "no", "generic", PV], ["Base de datos", "Amazon Athena", "db", "no", "generic"], ["Base de datos", "Azure Database for PostgreSQL", "db", "no", "generic"], ["Base de datos", "Azure Databricks", "db", "no", "generic"],
    ["Base de datos", "BI Connector", "db", "no", "generic"], ["Base de datos", "ClickHouse", "db", "no", "generic"], ["Base de datos", "Cubos de AtScale", "db", "no", "generic"], ["Base de datos", "Data Virtuality LDW", "db", "no", "generic"],
    ["Base de datos", "Databricks", "db", "no", "generic"], ["Base de datos", "Denodo", "db", "no", "generic"], ["Base de datos", "Dremio Cloud", "db", "no", "generic"], ["Base de datos", "Dremio Software", "db", "no", "generic"],
    ["Base de datos", "SQLite", "db", "SQLite", "sqlite"],
    ["Microsoft Fabric", "Datamarts", "db", "no", "generic", PV], ["Microsoft Fabric", "Warehouse", "db", "no", "generic"], ["Microsoft Fabric", "Lakehouse", "db", "no", "generic"], ["Microsoft Fabric", "Base de datos SQL en Fabric", "db", "no", "generic", PV],
    ["Microsoft Fabric", "Bases de datos KQL", "db", "no", "generic"], ["Microsoft Fabric", "Modelos semánticos de Fabric", "db", "no", "generic"], ["Microsoft Fabric", "OneLake Files", "db", "no", "generic", PV],
    ["Power Platform", "Flujos de datos (heredado)", "db", "no", "orgacct"], ["Power Platform", "Common Data Service (heredado)", "db", "no", "generic"], ["Power Platform", "Dataverse", "db", "no", "dataverse"], ["Power Platform", "Flujos de datos", "db", "no", "orgacct"],
    ["Azure", "Base de datos de Azure SQL", "db", "no", "generic"], ["Azure", "Azure Synapse Analytics (SQL DW)", "db", "no", "generic"], ["Azure", "Azure Analysis Services", "db", "no", "generic"], ["Azure", "Blobs de Azure", "db", "no", "generic"],
    ["Azure", "Tablas de Azure", "db", "no", "generic"], ["Azure", "Azure Data Explorer (Kusto)", "db", "no", "generic"], ["Azure", "Azure Data Lake Storage Gen2", "db", "no", "generic"], ["Azure", "Azure Data Lake Storage Gen1", "db", "no", "generic"],
    ["Azure", "Azure HDInsight (HDFS)", "db", "no", "generic"], ["Azure", "Azure HDInsight Spark", "db", "no", "generic"], ["Azure", "Azure Cosmos DB (API SQL)", "db", "no", "generic"], ["Azure", "Azure Cosmos DB v2", "db", "no", "generic"],
    ["Azure", "Azure Cost Management", "db", "no", "generic"], ["Azure", "Azure Database for MySQL", "db", "no", "generic"], ["Azure", "Azure Resource Graph", "db", "no", "generic"],
    ["Servicios en línea", "Lista de SharePoint Online", "db", "no", "generic"], ["Servicios en línea", "Microsoft Exchange Online", "db", "no", "generic"], ["Servicios en línea", "Dynamics 365 (en línea)", "db", "no", "generic"], ["Servicios en línea", "Objetos de Salesforce", "db", "no", "generic"],
    ["Servicios en línea", "Informes de Salesforce", "db", "no", "generic"], ["Servicios en línea", "Google Analytics", "db", "no", "generic"], ["Servicios en línea", "Adobe Analytics", "db", "no", "generic"], ["Servicios en línea", "15Five", "db", "no", "generic", PV],
    ["Servicios en línea", "Asana", "db", "no", "generic"], ["Servicios en línea", "Assemble Views", "db", "no", "generic"], ["Servicios en línea", "Attio", "db", "no", "generic", PV], ["Servicios en línea", "Autodesk Forma", "db", "no", "generic"],
    ["Servicios en línea", "Automation Anywhere", "db", "no", "generic"], ["Servicios en línea", "Automy Analytics", "db", "no", "generic"], ["Servicios en línea", "Azure DevOps (Boards only)", "db", "no", "generic"], ["Servicios en línea", "Azure DevOps Server (Boards only)", "db", "no", "generic"],
    ["Servicios en línea", "Bitbucket", "db", "no", "generic", PV], ["Servicios en línea", "Bitly", "db", "no", "generic", PV], ["Servicios en línea", "CData Connect Cloud", "db", "no", "generic"], ["Servicios en línea", "Dynamics 365 Business Central", "db", "no", "generic"],
    ["Servicios en línea", "Dynamics NAV", "db", "no", "generic"], ["Servicios en línea", "Emigo Data Source", "db", "no", "generic"], ["Servicios en línea", "Funnel", "db", "no", "generic"], ["Servicios en línea", "GitHub", "db", "no", "generic", PV],
    ["Servicios en línea", "Hexagon PPM Smart API", "db", "no", "generic"], ["Servicios en línea", "Industrial App Store", "db", "no", "generic"], ["Servicios en línea", "LEAP", "db", "no", "generic", PV],
    ["Otro", "API web", "db", "Web", "web"], ["Otro", "Página web", "db", "Web", "web"], ["Otro", "Lista de SharePoint", "db", "no", "generic"], ["Otro", "OData", "db", "no", "odata"],
    ["Otro", "Active Directory", "db", "no", "generic"], ["Otro", "Spark", "db", "no", "generic"], ["Otro", "ODBC", "db", "ODBC", "odbc"], ["Otro", "Script de Python", "code", "script", "script"], ["Otro", "Script de R", "code", "script", "script"], ["Otro", "ADPAnalytics", "db", "no", "generic"],
    ["Otro", "Anaplan", "db", "no", "generic"], ["Otro", "Archivo Hadoop (HDFS)", "db", "no", "generic"], ["Otro", "BQE CORE", "db", "no", "generic"], ["Otro", "Bitsight Security Ratings", "db", "no", "generic"],
    ["Otro", "BuildingConnected & TradeTapp", "db", "no", "generic"], ["Otro", "Celonis EMS", "db", "no", "generic"], ["Otro", "Cherwell", "db", "no", "generic", PV], ["Otro", "CloudBluePSA", "db", "no", "generic", PV],
    ["Otro", "Cognite Data Fusion (OData)", "db", "no", "generic"], ["Otro", "Cognite Data Fusion (REST API)", "db", "no", "generic"], ["Otro", "Datos y analíticos de Bloomberg", "db", "no", "generic"], ["Otro", "Delta Sharing", "db", "no", "generic"],
    ["Otro", "Dynatrace Grail DQL", "db", "no", "generic"], ["Otro", "EQuIS", "db", "no", "generic"], ["Otro", "Eduframe", "db", "no", "generic", PV], ["Otro", "FHIR", "db", "no", "generic"],
    ["Otro", "FactSet", "db", "no", "generic"], ["Otro", "FactSet RMS", "db", "no", "generic", PV], ["Otro", "Hojas de cálculo de Google", "db", "no", "generic"], ["Otro", "Ideas Viva", "db", "no", "generic"], ["Otro", "InformationGrid", "db", "no", "generic"],
    ["Otro", "Datos de ejemplo", "samples", "sample", "sample"],
  ];
  const BLANK = ["Otro", "Consulta en blanco", "table", "Consulta en blanco", "blank"], TBLANK = ["Otro", "Tabla en blanco", "table", "Tabla en blanco", "tblank"];
  /* Lista completa medida con UI Automation (notes/27 §7): «*» = etiqueta Vista previa. Cada chip es la sublista de su categoría, en este orden;
     «Todo» muestra primero los FEAT[cat] primeros de cada categoría y después el resto de cada una, y al final Tabla en blanco y Consulta en blanco. */
  const ORD = {
    Archivo: "Libro de Excel|Texto o CSV|XML|JSON|Carpeta|PDF|Parquet|Carpeta de SharePoint",
    "Base de datos": "Base de datos de SQL Server|Access|SQL Server Analysis Services|Oracle Database|Base de datos DB2 de IBM|Base de datos MySQL|Base de datos PostgreSQL|Base de datos Sybase|Base de datos Teradata|Base de datos SAP HANA|Servidor de aplicaciones de SAP BW|Servidor de mensajes de SAP BW|Snowflake|Google BigQuery|Amazon Redshift|Impala|Vertica|Actian*|Amazon Athena|Azure Database for PostgreSQL|Azure HorizonDB Database|Azure Databricks|BI Connector|Base de datos Informix de IBM*|Bases de datos PICK / MultiValue con Linkar*|ClickHouse|ClickHouse Arrow Flight*|Cubos de AtScale|Data Virtuality LDW|Databricks|Denodo|Dremio Cloud|Dremio Software|Essbase|Exact Online Premium*|Exasol|Google BigQuery (Microsoft Entra ID)|IBM Netezza|Indexima|InterSystems Health Insight|Jethro*|KX kdb Insights Enterprise*|Kyligence|Kyvos ODBC|MariaDB|MarkLogic|Modelos de AtScale|MongoDB Atlas SQL|TIBCO(R) Data Virtualization|SQLite",
    "Microsoft Fabric": "Datamarts*|Warehouse|Lakehouse|Base de datos SQL en Fabric*|Bases de datos KQL|Modelos semánticos de Fabric|OneLake Files*",
    "Power Platform": "Flujos de datos (heredado)|Common Data Service (heredado)|Dataverse|Flujos de datos",
    Azure: "Base de datos de Azure SQL|Azure Synapse Analytics (SQL DW)|Azure Analysis Services|Blobs de Azure|Tablas de Azure|Azure Data Explorer (Kusto)|Azure Data Lake Storage Gen2|Azure Data Lake Storage Gen1|Azure HDInsight (HDFS)|Azure HDInsight Spark|Azure Cosmos DB (API SQL)|Azure Cosmos DB v2|Azure Cost Management|Azure Database for MySQL|Azure Resource Graph|Microsoft Azure Data Manager para Energía*|Registro de dispositivos de Azure (ADR)*|Área de trabajo de Azure Synapse Analytics*",
    "Servicios en línea": "Lista de SharePoint Online|Microsoft Exchange Online|Dynamics 365 (en línea)|Objetos de Salesforce|Informes de Salesforce|Google Analytics|Adobe Analytics|15Five*|Almacenamiento de datos de Intune*|Asana|Assemble Views|Attio*|Autodesk Forma|Automation Anywhere|Automy Analytics|Azure DevOps (Boards only)|Azure DevOps Server (Boards only)|Bitbucket*|Bitly*|CData Connect Cloud|Data.World - Obtener un conjunto de datos*|Dynamics 365 Business Central|Dynamics 365 Business Central (local)|Dynamics 365 Customer Insights*|Dynamics NAV|Emigo Data Source|Entersoft Business Suite*|Funnel|GitHub*|Hexagon PPM Smart API|Industrial App Store|LEAP*|LinkedIn Learning|Marketo*|Mixpanel*|Navegador de ventas de LinkedIn*|Palantir Foundry Datasets|Planview Enterprise Architecture|Planview IdeaPlace|Planview OKR*|Planview Portfolios|Planview ProjectPlace|Product Insights*|Profisee|Quickbase|Smartsheet|SoftOne BI*|SparkPost*|Supermetrics|SweetIQ*|TeamDesk*|Topcon Aptix Insights|Webtrends Analytics*|Witivio*|Zendesk|Zoho Creator|appFigures*|eWay-CRM",
    Otro: "API web|Página web|Lista de SharePoint|OData|Active Directory|Spark|ODBC|ADPAnalytics|Acterys: Model Automation & Planning*|Amazon OpenSearch Service*|Anaplan|Archivo Hadoop (HDFS)|Azure Cosmos DB for MongoDB para núcleo virtual*|BQE CORE|Bitsight Security Ratings|BuildingConnected & TradeTapp|Celonis EMS|Cherwell*|CloudBluePSA*|Cognite Data Fusion (OData)|Cognite Data Fusion (REST API)|Datos y analíticos de Bloomberg|Delta Sharing|Dynatrace Grail DQL|EQuIS|Eduframe*|FHIR|FactSet|FactSet RMS*|Hojas de cálculo de Google|Ideas Viva|InformationGrid|Jamf Pro|Kognitwin|Microsoft Exchange|Microsoft Sentinel*|OLE DB|OneStream|OpenSearch Project*|Paxata|QubolePresto*|Roamler*|SIS-CC SDMX*|Samsara|Script de Python|Script de R|Shortcuts Business Insights*|SingleStore Direct Query Connector|Siteimprove|SolarWinds Service Desk|Solver|Starburst|Starburst secured by Entra ID|Strategy|SumTotal|SurveyMonkey|Tenforce (Smart)List|Usercube*|Vena|Vessel Insight|Windsor|Wolters Kluwer CCH Tagetik|Wrike*|Zucchetti HR Infinity*|inwink*|Datos de ejemplo",
  };
  const FEAT = { Archivo: 8, "Base de datos": 17, "Microsoft Fabric": 3, "Power Platform": 4, Azure: 10, "Servicios en línea": 7, Otro: 7 };
  const SRC = (() => {
    const cs = Object.keys(ORD), all = cs.map((c) => ORD[c].split("|").map((s) => { const pv = s.endsWith("*"), n = pv ? s.slice(0, -1) : s, o = SRC0.find((r) => r[1] === n); return o ? [c, n, o[2], o[3], o[4], pv ? PV : o[5]] : [c, n, "db", "no", "generic", pv ? PV : undefined]; }));
    return [...all.flatMap((r, i) => r.slice(0, FEAT[cs[i]])), ...all.flatMap((r, i) => r.slice(FEAT[cs[i]])), TBLANK, BLANK];
  })();
  const CATS = ["Todo", "Archivo", "Base de datos", "Microsoft Fabric", "Power Platform", "Azure", "Servicios en línea", "Otro"];
  const HOME_CARDS = ["Libro de Excel", "Base de datos de SQL Server", "Carpeta de SharePoint", "Texto o CSV", "Flujos de datos (heredado)", "Flujos de datos", "Dataverse", "Lista de SharePoint Online"];
  const SIDE = ["Inicio", "Nuevo", "Datos recientes", "Catálogo de OneLake", "Tabla en blanco", "Consulta en blanco"];
  const find = (n) => SRC.find((r) => r[1] === n);
  /* entradas del menú Obtener datos ▾ -> origen de la lista */
  const MENU_SRC = { "Libro de Excel": "Libro de Excel", "Modelos semánticos": "Modelos semánticos de Fabric", "Flujos de datos": "Flujos de datos", Dataverse: "Dataverse", "SQL Server": "Base de datos de SQL Server",
    "Analysis Services": "SQL Server Analysis Services", "Texto o CSV": "Texto o CSV", Web: "Página web", "Fuente OData": "OData" };
  const conn = (r) => (typeof CONNECTORS !== "undefined" ? CONNECTORS.find((c) => c.n === r[3] && !c.dis) : null);
  /* Fichas guiadas por ODBC: el controlador (64 bits) lo instala cada usuario desde su fabricante; Binam Data no lo incluye.
     Sin probar contra servidores reales. */
  const NET_F = (port, db) => [["server", "Servidor", "Ejemplo: datos.empresa.local"], ["port", "Puerto", port], ["db", db, ""]];
  const DRV = {
    "Base de datos SAP HANA": { re: /HDBODBC|HANA/i, get: tr("SAP HANA Client (HDBODBC), que se descarga de SAP"), f: NET_F("30015", tr("Base de datos (opcional)")), cs: (v) => [["ServerNode", `${v.server}:${v.port || 30015}`], ["DATABASENAME", v.db]] },
    "Oracle Database": { re: /oracle/i, get: tr("Oracle Instant Client con el paquete ODBC, que se descarga de Oracle"), f: NET_F("1521", tr("Nombre del servicio")), cs: (v) => [["DBQ", `${v.server}:${v.port || 1521}/${v.db}`]] },
    "Base de datos PostgreSQL": { re: /postgres/i, get: tr("psqlODBC, que se descarga de postgresql.org"), f: NET_F("5432", "Base de datos"), cs: (v) => [["Server", v.server], ["Port", v.port || "5432"], ["Database", v.db]] },
    "Base de datos MySQL": { re: /mysql/i, get: tr("MySQL Connector/ODBC, que se descarga de MySQL"), f: NET_F("3306", "Base de datos"), cs: (v) => [["Server", v.server], ["Port", v.port || "3306"], ["Database", v.db]] },
    MariaDB: { re: /mariadb/i, get: tr("MariaDB Connector/ODBC, que se descarga de MariaDB"), f: NET_F("3306", "Base de datos"), cs: (v) => [["Server", v.server], ["Port", v.port || "3306"], ["Database", v.db]] },
    Snowflake: { re: /snowflake/i, get: tr("el controlador ODBC de Snowflake, que se descarga de Snowflake"), f: [["server", "Servidor", "cuenta.snowflakecomputing.com"], ["db", "Base de datos", ""], ["wh", tr("Almacén (warehouse)"), ""]], cs: (v) => [["Server", v.server], ["Database", v.db], ["Warehouse", v.wh]] },
    Access: { re: /\*\.accdb/i, get: tr("Microsoft Access Database Engine (64 bits), que se descarga de Microsoft"), f: [["file", tr("Ruta del archivo (.accdb o .mdb)"), "C:\\datos\\base.accdb"]], cs: (v) => [["DBQ", v.file]] },
  };
  const csPart = (s) => (/[;{}=]/.test(s) ? "{" + s.replaceAll("}", "}}") + "}" : s);
  const supported = (r) => !!DRV[r[1]] || r[4] === "sql" || r[4] === "odata" || r[4] === "blank" || r[4] === "tblank" || r[4] === "sample" || r[4] === "script" || !!conn(r);

  /* ---------- utilidades ---------- */
  const baseName = (f) => String(f).replace(/^.*[\\/]/, "").replace(/\.[^.]+$/, "").replace(/_+/g, " ").trim() || "Datos";
  const q = (s, r = document) => r.querySelector(s);
  const NATV = () => window.__BINAM_NATIVE__;
  const frow = (label, ctl, id) => h("label", { class: "gdf-row" }, h("span", { class: "gdf-l" }, tr(label)), ctl);
  const dis = (el, on = true) => { el.disabled = on; return el; };
  const inpEl = (id, ph, o = {}) => h("input", { id, class: "gdf-in", placeholder: ph || "", "aria-label": o.label || ph || id, ...o.attrs });
  const selEl = (id, opts, o = {}) => h("select", { id, class: "gdf-sel", "aria-label": o.label || id, disabled: !!o.disabled }, opts.map((x) => (Array.isArray(x) ? h("option", { value: x[0] }, x[1]) : h("option", { value: x }, x))));
  const guess = (vals) => {
    const v = vals.filter((x) => x !== null && x !== "");
    if (!v.length) return "ABC";
    if (v.every((x) => typeof x === "number" || /^-?\d+([.,]\d+)?$/.test(String(x)))) return "123";
    if (v.every((x) => /^\d{4}-\d{2}-\d{2}([T ].*)?$|^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(String(x)))) return "CAL";
    return "ABC";
  };
  const cell = (x, col) => (x === null || x === undefined ? "null" : typeof x === "object" && x.error !== undefined ? tr("Error") : typeof x === "object" ? (col === "Content" ? "[Binary]" : col === "Attributes" ? "[Record]" : JSON.stringify(x)) : String(x));
  window.gdfCell = cell;
  const gridEl = (res, detect = true) => {
    if (!res || !res.columns) return h("div", { class: "gdf-grid" });
    const types = res.columns.map((_, i) => (detect ? guess(res.rows.map((r) => r[i])) : "ABC"));
    return h("div", { class: "gdf-grid" }, h("table", {}, h("thead", {}, h("tr", {}, res.columns.map((c, i) => h("th", {}, h("i", { class: "gdf-ty" }, types[i] === "CAL" ? ico("cal", 11) : types[i]), c)))),
      h("tbody", {}, res.rows.map((r) => h("tr", {}, r.map((x, i) => h("td", { class: types[i] === "123" ? "n" : "" }, cell(x, res.columns[i]))))))));
  };
  const run = (m, limit = 200) => api("POST", "/api/m/run", { m, limit });
  /* base de datos local (SQLite, ODBC): «Opciones avanzadas» con la instrucción SQL opcional */
  const sqlBox = () => h("details", { class: "gdf-adv", id: "gdf-adv" }, h("summary", {}, tr("Opciones avanzadas")), h("label", { class: "gdf-l", for: "gdf-sql" }, tr("Instrucción SQL (opcional)")),
    h("textarea", { id: "gdf-sql", class: "gdf-in", rows: 4, spellcheck: false, style: "width:100%;min-height:72px;font-family:Consolas,monospace", "aria-label": tr("Instrucción SQL (opcional)"), placeholder: "SELECT * FROM tabla" }));
  const mBin = (s, kind) => (s.path ? `File.Contents(${mStr(s.path)})` : kind === "text" ? `Text.ToBinary(${mStr(s.text)})` : `Binary.FromText(${mStr(s.b64)}, BinaryEncoding.Base64)`);
  const readFile = (file, bin) => new Promise((res, rej) => {
    if (file.size > (bin ? 6e6 : 4e6)) return rej(new Error(tr("Archivo demasiado grande para incrustarlo (máx. ") + (bin ? 6 : 4) + tr(" MB). Escribe su ruta en el campo.")));
    if (!bin) return FMT.readText(file).then(res, rej);
    file.arrayBuffer().then((buf) => { const u = new Uint8Array(buf); let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); res(btoa(s)); }, rej);
  });
  const folderSvg = () => { const d = document.createElement("div"); d.className = "gdf-art"; d.innerHTML = '<svg viewBox="0 0 120 90" aria-hidden="true"><path d="M70 4c14 2 30 14 40 28l-30 6z" fill="#ececec"/><path d="M6 18l30 4 8 10 56-6-16 48-72 -4z" fill="#bdbdbd"/><path d="M42 34l62-8-18 52-70-6z" fill="#cfcfcf"/></svg>'; return d; };

  /* ---------- botón dividido Cargar ▾ ---------- */
  function loadBtn(foot, act, enabled = () => true) {
    const main = h("button", { class: "primary gdf-load", id: "gdf-load", onclick: () => act(false) }, tr("Cargar"));
    const car = h("button", { class: "primary gdf-car", id: "gdf-car", "aria-label": tr("Más opciones de carga"), "aria-haspopup": "menu", onclick: (e) => {
      e.stopPropagation(); document.querySelectorAll(".mdl-menu").forEach((x) => x.remove());
      const r = car.getBoundingClientRect();
      const mn = h("div", { class: "mdl-menu", role: "menu", "data-menu": "load", style: `left:${Math.max(4, r.right - 230)}px;bottom:${innerHeight - r.top + 2}px` },
        [[tr("Cargar"), false], [tr("Transformar datos"), true]].map(([t, ed]) => h("button", { role: "menuitem", disabled: !enabled(), onclick: () => { mn.remove(); act(ed); } }, t)));
      mn.addEventListener("keydown", e => {
        if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); mn.remove(); car.focus(); }
      });
      document.body.append(mn);
      mn.querySelector("button")?.focus();
      setTimeout(() => document.addEventListener("click", () => mn.remove(), { once: true }), 0);
    } }, ico("caret", 10));
    const sync = () => { const on = enabled(); main.disabled = !on; car.disabled = !on; };
    foot.append(h("span", { class: "gdf-split" }, main, car)); sync();
    return sync;
  }

  /* ---------- segundas páginas ---------- */
  function csvPage(m, st, body, foot, back, done) {
    const sel = { enc: "65001", del: ",", det: "200" };
    const enc = selEl("gdf-enc", [["65001", "65001: Unicode (UTF-8)"], ["1252", tr("1252: Europa occidental (Windows)")], ["20127", "20127: US-ASCII"], ["1200", "1200: Unicode"]], { label: tr("Origen de archivo"), disabled: !st.path }), del = selEl("gdf-del", [[",", tr("Coma")], [":", tr("Dos puntos")], ["=", tr("Signo igual")], [";", tr("Punto y coma")], [" ", tr("Espacio")], ["\t", tr("Tabulación")], ["|", tr("Barra vertical")]], { label: tr("Delimitador") }),
      det = selEl("gdf-det", [["200", tr("Basado en las primeras 200 filas")], ["all", tr("Basado en todo el conjunto de datos")], ["none", tr("No detectar tipos de datos")]], { label: tr("Detección del tipo de datos") });
    del.value = st.text ? guessDelim0(st.text) : ","; sel.del = del.value;
    const holder = h("div", { class: "gdf-prev" }), err = h("div", { class: "md-err", id: "gdf-err" });
    const mq = () => `let\n    Origen = Csv.Document(${mBin(st, "text")}, [Delimiter=${mStr(del.value)}${st.path ? ", Encoding=" + enc.value : ""}, QuoteStyle=QuoteStyle.Csv]),\n    #"Encabezados promovidos" = Table.PromoteHeaders(Origen, [PromoteAllScalars=true])\nin\n    #"Encabezados promovidos"`;
    let readable = true, syncLoad = () => {};
    const draw = async () => {
      err.textContent = ""; holder.replaceChildren(h("p", { class: "muted pad" }, tr("Cargando vista previa…")));
      try {
        const res = await run(mq());
        readable = res.columns.length > 0;
        if (!readable) throw new Error(tr("El archivo está vacío: no hay ninguna columna que cargar."));
        holder.replaceChildren(gridEl(res, det.value !== "none"));
      } catch (e) { holder.replaceChildren(); err.textContent = e.message; }
      syncLoad();
    };
    [enc, del, det].forEach((x) => x.addEventListener("change", draw));
    body.replaceChildren(h("h2", { class: "gdf-h" }, tr("Vista previa de los datos del archivo")), h("p", { class: "gdf-path" }, h("b", {}, tr("Ruta de acceso al archivo: ")), st.label),
      h("div", { class: "gdf-opts" }, frow(tr("Origen de archivo"), enc), frow(tr("Delimitador"), del), frow(tr("Detección del tipo de datos"), det),
        h("button", { class: "gdf-rf", id: "gdf-refresh", title: tr("Actualizar la vista previa"), "aria-label": tr("Actualizar la vista previa"), onclick: draw }, ico("refresh", 16))), err, holder);
    foot.replaceChildren(h("button", { id: "gdf-back", onclick: back }, tr("Atrás")), h("span", { class: "sp" }), h("button", { onclick: () => m.remove() }, tr("Cancelar")),
      h("button", { id: "gdf-ex", onclick: () => examplesPage(m, st, enc.value, del.value, body, foot, () => csvPage(m, st, body, foot, back, done), done) }, tr("Agregar tabla mediante ejemplos")));
    syncLoad = loadBtn(foot, (edit) => done([{ name: baseName(st.label), m: mq(), detect: det.value !== "none" }], edit, "Texto o CSV: " + baseName(st.label)), () => readable);
    if (st.path) FMT.sniffPath(st.path).then((d) => { del.value = d.del; if (d.ansi) enc.value = "1252"; }, () => {}).then(draw);
    else draw();
  }
  const ENCS = FMT.ENCS.map(([v, t]) => [v, tr(t)]);
  const DELS = [[",", "Coma"], [":", "Dos puntos"], ["=", "Signo igual"], [";", "Punto y coma"], [" ", "Espacio"], ["\t", "Tabulación"], ["|", "Barra vertical"]].map(([v, t]) => [v, tr(t)]);
  const DETS = [["200", "Basado en las primeras 200 filas"], ["all", "Basado en todo el conjunto de datos"], ["none", "No detectar tipos de datos"]].map(([v, t]) => [v, tr(t)]);
  const popMenu = (anchor, kind, items, align = "left") => {
    document.querySelectorAll(".mdl-menu").forEach((x) => x.remove());
    const r = anchor.getBoundingClientRect();
    const mn = h("div", { class: "mdl-menu", role: "menu", "data-menu": kind, style: (align === "left" ? `left:${Math.max(4, r.left)}px;top:${r.bottom + 2}px` : `left:${Math.max(4, r.right - 230)}px;bottom:${innerHeight - r.top + 2}px`) },
      items.filter(Boolean).map((x) => h("button", { role: x.check === undefined ? "menuitem" : "menuitemcheckbox", "aria-checked": x.check === undefined ? null : String(!!x.check), disabled: !!x.dis, onclick: () => { mn.remove(); x.fn(); } }, x.check === undefined ? null : h("span", { class: "gdf-ck" }, x.check ? ico("chk", 11) : ""), x.t)));
    document.body.append(mn); setTimeout(() => document.addEventListener("click", () => mn.remove(), { once: true }), 0);
    return mn;
  };
  /* diálogo sobre la ventana Obtener datos (ACT.dlg cierra los demás) */
  const subDlg = (title, nodes) => { const m = h("div", { class: "mdl-modal gdsub", role: "dialog", "aria-modal": "true", "aria-label": title }, h("div", { class: "md-box" }, h("div", { class: "md-h" }, h("b", {}, title), h("button", { class: "md-x", "aria-label": tr("Cerrar"), onclick: () => m.remove() }, ico("xmark", 14))), h("div", { class: "md-b" }, nodes), h("div", { class: "md-f" }))); document.body.append(m); return m; };
  const mId = (c) => (/^[A-Za-z_][\w.]*$/.test(c) ? c : '#"' + String(c).replace(/"/g, '""') + '"');
  const deflateB64 = async (txt) => {
    if (typeof CompressionStream === "undefined") return null;
    const u = new Uint8Array(await new Response(new Blob([txt]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer());
    let s = ""; u.forEach((c) => { s += String.fromCharCode(c); }); return btoa(s);
  };
  /* misma forma que Desktop (medido): Table.FromRows(Json.Document(Binary.Decompress(Binary.FromText("…", Base64), Compression.Deflate)), tipo con Serialized.Text) */
  const tableM = async (cols, rows) => {
    const js = JSON.stringify(rows.map((r) => r.map((v) => (v === "" ? null : v)))), z = await deflateB64(js);
    const bin = z ? `Binary.Decompress(Binary.FromText("${z}", BinaryEncoding.Base64), Compression.Deflate)` : `Binary.FromText("${btoa(unescape(encodeURIComponent(js)))}", BinaryEncoding.Base64)`;
    return `let\n    Origen = Table.FromRows(Json.Document(${bin}), let _t = ((type nullable text) meta [Serialized.Text = true]) in type table [${cols.map((c) => `${mId(c)} = _t`).join(", ")}])\nin\n    Origen`;
  };
  function blankPage(kind, m) {
    if (kind === "Consulta en blanco") {
      const ta = h("textarea", { id: "gdf-m", class: "gdf-code", spellcheck: false, "aria-label": tr("Consulta M") }, 'let\n    Origen = ""\nin\n    Origen');
      const gut = h("div", { class: "gdf-gut", "aria-hidden": "true" }), upd = () => { gut.textContent = ta.value.split("\n").map((_, i) => i + 1).join("\n"); };
      ta.addEventListener("input", upd); ta.addEventListener("scroll", () => (gut.scrollTop = ta.scrollTop)); upd(); mSuggest(ta);
      return { el: h("div", { class: "gdf-bq" }, h("h2", {}, "Consulta en blanco"), h("div", { class: "gdf-right gdf-codewrap" }, gut, ta)), go: () => { if (!ta.value.trim()) return; m.remove(); HOME.commit([{ name: tr("Consulta") + "1", m: ta.value, detect: false, typed: true }], true); } };
    }
    let cols = [tr("Columna 1")], data = [[""]];
    const name = h("input", { id: "gdb-name", class: "gdf-in", value: tr("Tabla"), "aria-label": tr("Nombre") }), grid = h("div", { class: "pq-enter gdb-grid", id: "gdb-grid" }), err = h("div", { class: "md-err", id: "gdb-err" });
    const uniq = (b) => { let n = b, k = 1; while (cols.includes(n)) n = b + " " + ++k; return n; };
    const draw = () => grid.replaceChildren(h("table", {}, h("thead", {}, h("tr", {}, h("th", { class: "rn" }), cols.map((c, i) => h("th", {}, h("i", { class: "gdf-ty" }, "ABC"), h("input", { value: c, "aria-label": tr("Nombre de columna {0}", i + 1), oninput: (e) => { cols[i] = e.target.value; } }))),
        h("th", { class: "add", id: "gdb-addc", role: "button", title: tr("Agregar columna"), "aria-label": tr("Agregar columna"), onclick: () => { cols.push(uniq(tr("Columna {0}", (cols.length + 1)))); data.forEach((r) => r.push("")); draw(); } }, ico("plus", 12)))),
      h("tbody", {}, data.map((r, k) => h("tr", {}, h("th", { class: "rn" }, String(k + 1)), r.map((v, i) => h("td", {}, h("input", { value: v, "aria-label": tr("Fila {0}, {1}", k + 1, cols[i]), oninput: (e) => { r[i] = e.target.value; } }))), h("td", {}))),
        h("tr", {}, h("th", { class: "rn add", id: "gdb-addr", role: "button", title: tr("Agregar fila"), "aria-label": tr("Agregar fila"), onclick: () => { data.push(cols.map(() => "")); draw(); } }, ico("plus", 12)), cols.map(() => h("td", {})), h("td", {})))));
    const promote = () => { cols = data[0].map((v, i) => v.trim() || tr("Columna {0}", (i + 1))); data = data.length > 1 ? data.slice(1) : [cols.map(() => "")]; draw(); };
    const demote = () => { data.unshift(cols.slice()); cols = cols.map((_, i) => tr("Columna {0}", (i + 1))); draw(); };
    const split = h("div", { class: "gdf-split gdb-split" }, h("button", { id: "gdb-hdr", onclick: promote }, ico("table", 16), " Usar primera fila como encabezado"),
      h("button", { id: "gdb-hdr-car", "aria-label": tr("Operaciones de encabezado"), "aria-haspopup": "menu", onclick: (e) => { e.stopPropagation(); popMenu(split, "hdr", [{ t: tr("Usar primera fila como encabezado"), fn: promote }, { t: tr("Usar encabezados como primera fila"), fn: demote }]); } }, ico("caret", 10)));
    draw();
    const create = async () => {
      const cn = cols.map((c) => c.trim()); err.textContent = "";
      if (cn.some((c) => !c) || new Set(cn).size !== cn.length) { err.textContent = tr("Los nombres de columna deben ser únicos y no estar vacíos."); return; }
      const rows = data.filter((r) => r.some((v) => v !== "")), nm = name.value.trim() || tr("Tabla");
      const mm = await tableM(cn, rows.length ? rows : [cn.map(() => "")]);
      m.remove(); HOME.commit([{ name: nm, m: mm, detect: false }], true);
    };
    const go = () => {
      if (!data.every((r) => r.every((v) => v === ""))) return create();
      const d = subDlg("Introducir datos", [h("p", {}, tr("Todas las celdas de esta tabla están vacías. ¿Está seguro de que quiere crear esta tabla?"))]);
      q(".md-f", d).append(h("span", { class: "sp" }), h("button", { class: "primary", id: "gdb-crear", onclick: () => { d.remove(); create(); } }, tr("Crear")), h("button", { id: "gdb-nocrear", onclick: () => d.remove() }, tr("Cancelar")));
    };
    return { el: h("div", { class: "gdf-bt" }, h("h2", {}, tr("Tabla en blanco")), h("p", { class: "gdb-intro" }, tr("Copie y pegue datos en la tabla o escríbalos manualmente.")), split, grid, err, h("label", { class: "gdf-row gdb-nm" }, h("span", { class: "gdf-l" }, tr("Nombre")), name)), go };
  }
  const guessDelim0 = (t) => { const l = String(t).split(/\r?\n/)[0] || ""; return [",", ";", "\t", "|"].map((d) => [d, l.split(d).length]).sort((a, b) => b[1] - a[1])[0][0]; };

  async function excelPage(m, st, body, foot, back, done, opt = {}) {
    const src = opt.src || excelWorkbookM(mBin(st, "bin")), chk = new Set(), tlabel = opt.label || "Libro de Excel";
    let items = [], cur = null, filter = "", multi = true, onlySel = false, prevOn = true;
    const err = h("div", { class: "md-err", id: "gdf-err" }), prev = h("div", { class: "gdf-prev2" }), tree = h("div", { class: "gdf-tree", role: "tree" });
    const search = h("input", { id: "gdf-q2", class: "gdf-in", placeholder: tr("Buscar"), "aria-label": tr("Buscar") });
    const ix = (r, c) => r.columns.indexOf(c);
    try { const r = await run(`Table.RemoveColumns(${src}, {"Data","Table"}, MissingField.Ignore)`, 500); items = FMT.navItems(r.columns, r.rows, opt.hint).map((x) => ({ ...x, item: x.label })); if (!items.length && opt.hint === "xml") items = [{ item: "Tabla", label: tr("Tabla"), kind: "Table", nav: "", promote: false }]; } catch (e) { if (opt.rethrow) throw e; err.textContent = e.message; }
    if (src.startsWith("Excel.Workbook(")) items.sort((a, b) => a.item.localeCompare(b.item, "es"));
    const nav = (it) => `${src}${it.nav}`;
    const query = (it) => it.wholeBelowTitle
      ? FMT.titleBlockM(excelWorkbookM(mBin(st, "bin"), false), it.nav)
      : FMT.loadM(src, it);
    const sheetPlan = (it) => {
      if (!src.startsWith("Excel.Workbook(") || !it.promote || it.skip) return it;
      return it.plan ??= run(nav(it), 20).then(({ rows }) => {
        const { promote } = GDX.sheetHeader(rows);
        return { ...it, promote, detect: promote };
      });
    };
    const sync0 = { fn: () => {} };
    /* «Tablas sugeridas» (Excel): bloques detectados dentro de las hojas (Binam.SuggestedTables) */
    let suggested = [];
    if (!opt.src) {
      try {
        const r = await run(`Binam.SuggestedTables(${mBin(st, "bin")})`, 200);
        suggested = r.rows.map((x) => {
          const [sheet, skip, , first, width, label, wholeBelowTitle] = x, base = items.find((it) => it.kind === "Sheet" && it.item === String(sheet));
          return base && { item: label, sheet, kind: "Table", nav: base.nav, promote: false, detect: false, wholeBelowTitle,
            block: { skip, columns: Array.from({ length: width }, (_, k) => "Column" + (first + k + 1)) } };
        }).filter(Boolean).sort((a, b) => a.item.localeCompare(b.item, "es", { numeric: true })); // Desktop las lista por nombre
      } catch (e) { err.textContent = e.message; }
    }
    /* «Seleccionar tablas relacionadas» (bases de datos): vecinos por clave foránea de lo marcado, un salto por pulsación */
    let links = null;
    const related = async () => {
      err.textContent = "";
      try {
        links ??= (await run(opt.fk, 5000)).rows;
        const key = (schema, name) => `${schema ?? ""}\u0000${name}`, mine = new Set([...chk].map((it) => key(it.schema, it.item))), add = new Set();
        for (const [cs, c, ps, p] of links) { if (mine.has(key(cs, c))) add.add(key(ps, p)); if (mine.has(key(ps, p))) add.add(key(cs, c)); }
        let n = 0;
        items.forEach((it) => { if (add.has(key(it.schema, it.item)) && !chk.has(it)) { chk.add(it); n++; } });
        if (!n) err.textContent = tr("No hay más tablas relacionadas por claves foráneas.");
        sync0.fn(); drawTree();
      } catch (e) { err.textContent = e.message; }
    };
    const relBtn = opt.fk ? h("button", { class: "gdf-disp", id: "gdf-related", disabled: true, onclick: related }, tr("Seleccionar tablas relacionadas")) : null;
    const drawPrev = async () => {
      if (!cur || !prevOn) { prev.replaceChildren(h("div", { class: "gdf-empty" }, h("div", { class: "gdf-empty-i" }), h("p", {}, tr("Seleccionar elementos del panel lateral para obtener una vista previa de ellos")))); return; }
      prev.replaceChildren(h("p", { class: "muted pad" }, tr("Cargando vista previa…")));
      try {
        const selected = cur, plan = await sheetPlan(selected);
        const previewM = plan.block ? query(plan) : plan.promote ? `Table.PromoteHeaders(${nav(plan)}, [PromoteAllScalars=true])` : nav(plan);
        const r = await run(previewM);
        if (cur !== selected || !prevOn) return;
        if (src.startsWith("Excel.Workbook(")) r.rows = r.rows.map(row => row.map(x => typeof x === "string" ? x.replace(/^(\d{4})-(\d{2})-(\d{2})(?:T00:00:00)?$/, "$3/$2/$1") : x));
        prev.replaceChildren(h("h3", { class: "gdf-ph" }, cur.item), gridEl(r)); } catch (e) { prev.replaceChildren(); err.textContent = e.message; }
    };
    const leaf = (it) => h("div", { class: "gdf-leaf" + (cur === it ? " on" : ""), "data-item": it.item, role: "treeitem", title: it.sheet ? tr("Hoja: ") + it.sheet : null, onclick: () => { cur = it; if (!multi) { chk.clear(); chk.add(it); sync0.fn(); } drawTree(); drawPrev(); } },
      multi ? h("input", { type: "checkbox", "aria-label": it.item, checked: chk.has(it), onclick: (e) => e.stopPropagation(), onchange: (e) => { e.target.checked ? chk.add(it) : chk.delete(it); cur = it; drawTree(); drawPrev(); sync0.fn(); } }) : null, ico("table", 16), h("span", {}, it.item));
    const node = (label, list) => [h("div", { class: "gdf-node" }, h("span", { class: "gdf-tw" }, ico("caret", 10)), ico("folder", 16), h("span", { class: "gdf-tn" }, label), h("span", { class: "gdf-tc" }, "[" + list.length + "]")), ...list.map(leaf)];
    const drawTree = () => {
      const shown = (it) => (!filter || gdNorm0(it.item).includes(gdNorm0(filter))) && (!onlySel || chk.has(it));
      const sug = suggested.filter(shown);
      tree.replaceChildren(...node(tr(tlabel), items.filter(shown)), ...(suggested.length ? node(tr("Tablas sugeridas"), sug) : []));
      if (relBtn) relBtn.disabled = !chk.size || !multi;
    };
    search.addEventListener("input", () => { filter = search.value; drawTree(); });
    body.replaceChildren(h("h2", { class: "gdf-h" }, tr("Elegir datos")), h("div", { class: "gdf-nav" }, h("div", { class: "gdf-navl" }, search, h("button", { class: "gdf-disp", id: "gdf-disp", "aria-haspopup": "menu", onclick: (e) => { e.stopPropagation(); popMenu(e.currentTarget, "display", [{ t: tr("Seleccionar varios elementos"), check: multi, fn: () => { multi = !multi; onlySel = false; if (!multi) { chk.clear(); if (cur) chk.add(cur); } sync0.fn(); drawTree(); } }, multi ? { t: tr("Solo elementos seleccionados"), check: onlySel, dis: chk.size === 0 && !onlySel, fn: () => { onlySel = !onlySel; drawTree(); } } : null, { t: tr("Habilitar vistas previas de datos"), check: prevOn, fn: () => { prevOn = !prevOn; drawPrev(); } }]); } }, tr("Opciones de presentación "), ico("chevD", 11)), tree, relBtn), h("div", { class: "gdf-navr" }, err, prev)));
    foot.replaceChildren(h("button", { id: "gdf-back", onclick: back }, tr("Atrás")), h("span", { class: "sp" }), h("button", { onclick: () => m.remove() }, tr("Cancelar")));
    sync0.fn = loadBtn(foot, async (edit) => {
      try {
        const plans = await Promise.all([...chk].map(sheetPlan));
        await done(plans.map(it => ({ name: String(it.item), m: query(it), detect: it.detect, ...(opt.storage ? { storage: opt.storage } : {}) })), edit, tlabel + ": " + st.label);
      } catch (e) { err.textContent = e.message; }
    }, () => chk.size > 0);
    drawTree(); drawPrev();
    if (src.startsWith("Excel.Workbook(")) {
      for (const it of items.slice()) {
        if (!tree.isConnected) break;
        try { await sheetPlan(it); } catch { delete it.plan; }
      }
    }
  }
  /* filas: esquema hija, tabla hija, esquema padre, tabla padre */
  const FK_SQLSERVER = "SELECT cs.name, c.name, ps.name, p.name FROM sys.foreign_keys AS f JOIN sys.tables AS c ON c.object_id = f.parent_object_id JOIN sys.schemas AS cs ON cs.schema_id = c.schema_id JOIN sys.tables AS p ON p.object_id = f.referenced_object_id JOIN sys.schemas AS ps ON ps.schema_id = p.schema_id";
  const FK_SQLITE = 'SELECT NULL AS cs, m.name AS c, NULL AS ps, t.name AS p FROM sqlite_master AS m JOIN pragma_foreign_key_list(m.name) AS f JOIN sqlite_master AS t ON t.name = f."table" COLLATE NOCASE WHERE m.type = \'table\'';
  const gdNorm0 = (s) => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

  /* ---------- ficha «Conectarse a un origen de datos» ---------- */
  const cred = (kind) => {
    const options = (labels) => labels.map((label) => [label, tr(label)]);
    const box = h("div", { class: "gdf-cred", id: "gdf-cred" }, h("h3", { class: "gdf-h3" }, tr("Credenciales de origen de datos")), frow("Ubicación", dis(inpEl("gdf-loc", "", { attrs: { value: tr("Crear nuevas credenciales") } })), "loc"));
    if (kind === "windows") box.append(frow(tr("Tipo de autenticación"), selEl("gdf-auth", options(["Windows", "Base de datos", "Cuenta Microsoft"]), { disabled: true })), h("div", { class: "gdf-l" }, tr("Modo de Autenticación de Windows")),
      h("label", { class: "gdf-rad" }, dis(h("input", { type: "radio", name: "gdf-w", checked: true })), tr("Usar mis credenciales actuales")), h("label", { class: "gdf-rad" }, dis(h("input", { type: "radio", name: "gdf-w" })), tr("Usar credenciales alternativas")),
      frow(tr("Nombre de usuario"), dis(inpEl("gdf-usr", "dominio\\alias"))), frow(tr("Contraseña"), dis(h("input", { type: "password", class: "gdf-in", "aria-label": tr("Contraseña") }))));
    else if (kind === "org") box.append(frow(tr("Tipo de autenticación"), selEl("gdf-auth", options(["Cuenta de organización"]), { disabled: true })), h("div", { class: "gdf-sess" }, h("p", {}, tr("No ha iniciado sesión. Inicie sesión.")),
      dis(h("button", { id: "gdf-signin", title: tr("Binam Data no usa cuentas: no hay inicio de sesión") }, tr("Iniciar sesión")))), frow(tr("Nivel de privacidad"), selEl("gdf-priv", options(["Ninguno"]), { disabled: true })));
    else box.append(frow(tr("Tipo de autenticación"), selEl("gdf-auth", options(["Anónima"]), { disabled: true })), frow(tr("Nivel de privacidad"), selEl("gdf-priv", options(["Ninguno", "Privado", "Organizacional", "Público"]), { disabled: true })));
    return box;
  };
  /* Script de Python / Script de R (Obtener datos > Otro; textos medidos en Desktop 2.160, notes/46 §2). La política de ejecución solo se cambia en Opciones: aquí nunca. */
  /* La confirmación de ejecución la pide script_confirm.js (envoltorio central de api: una vez por sesión, ante el 403 script_confirmation_required). */
  const scriptTypeOf = (vals) => {
    const v = vals.filter((x) => x !== null && x !== "");
    if (!v.length) return "type text";
    if (v.every((x) => typeof x === "boolean")) return "type logical";
    if (v.every((x) => (typeof x === "number" && Number.isInteger(x)) || /^-?\d+$/.test(String(x)))) return "Int64.Type";
    if (v.every((x) => typeof x === "number" || /^-?\d+(\.\d+)?$/.test(String(x)))) return "type number";
    if (v.every((x) => /^\d{4}-\d{2}-\d{2}$/.test(String(x)))) return "type date";
    return "type text";
  };
  function scriptPage(m, r) {
    const py = r[1] === "Script de Python", lang = py ? "Python" : "R", key = py ? "python" : "r", body = q(".md-b", m), foot = q(".md-f", m);
    const ta = h("textarea", { id: "gds-script", class: "gdf-in", rows: 12, spellcheck: false, style: "width:100%;min-height:200px;font-family:Consolas,monospace", "aria-label": "Script" });
    const info = h("p", { id: "gds-info", role: "note" }), err = h("div", { class: "md-err", id: "gds-err" });
    const ok = h("button", { class: "primary", id: "gds-ok", disabled: true }, "Aceptar");
    body.replaceChildren(h("h2", { class: "gdf-h" }, r[1]), h("label", { class: "gdf-l", for: "gds-script" }, "Script"), ta, info, err);
    foot.replaceChildren(h("span", { class: "sp" }), ok, h("button", { id: "gds-cancel", onclick: () => m.remove() }, tr("Cancelar")));
    ta.focus();
    (async () => {
      let S = null, det = [];
      try { S = await api("GET", "/api/scripting/settings"); } catch (e) { info.textContent = tr("No se pudo leer la configuración de scripts: ") + e.message; info.className = "md-err"; return; }
      const cfg = S[key] || {};
      if (!cfg.home) { try { det = ((await api("POST", "/api/scripting/detect")) || {})[key] || []; } catch { det = []; } }
      const home = cfg.home || (det[0] && det[0].home) || null;
      if (!home) { info.className = "md-err"; info.textContent = tr("{0} no está instalado. Para instalarlo e iniciar el script, vaya a Opciones y configuración > Opciones > Opciones de {0}.", lang); return; }
      if (!cfg.enabled) { info.className = "md-err"; info.textContent = tr("La ejecución de scripts de {0} está desactivada: actívala en Opciones > {1}", lang, py ? tr("Creación de scripts de Python") : tr("Script de R")); return; }
      info.textContent = tr("El script se ejecutará con la instalación de {0} siguiente: {1}. Para establecer la configuración y cambiar la instalación de {0} que quiere ejecutar, vaya a Opciones y configuración.", lang, home);
      ok.disabled = false;
    })();
    ok.onclick = async () => {
      const text = ta.value; err.textContent = "";
      if (!text.trim()) { err.textContent = tr("Escriba un script."); return; }
      ok.disabled = true;
      try {
        const fn = py ? "Python.Execute" : "R.Execute", src = `${fn}(${mStr(text)})`;
        const first = await run(`let
    Origen = ${src}
in
    Origen`);
        const names = (first.rows || []).map((x) => String(x[0]));
        const pick = names.includes("df") ? "df" : names.length === 1 ? names[0] : null;
        let mm = `let
    Origen = ${src}
in
    Origen`;
        if (pick) {
          const sid = mId(pick + "1"), nav = `Origen{[Name=${mStr(pick)}]}[Value]`;
          const sec = await run(`let
    Origen = ${src},
    ${sid} = ${nav}
in
    ${sid}`);
          const cols = sec.columns || [];
          mm = `let
    Origen = ${src},
    ${sid} = ${nav}` + (cols.length ? `,
    #"Tipo cambiado" = Table.TransformColumnTypes(${sid},{${cols.map((c, i) => `{${mStr(c)}, ${scriptTypeOf((sec.rows || []).map((x) => x[i]))}}`).join(", ")}})
in
    #"Tipo cambiado"` : `
in
    ${sid}`);
        }
        m.remove(); HOME.commit([{ name: r[1], m: mm, detect: false }], true);
      } catch (e) { err.textContent = e.message || String(e); ok.disabled = false; }
    };
  }
  function ficha(m, r, back) {
    if (r[4] === "script") return scriptPage(m, r);
    const body = q(".md-b", m), foot = q(".md-f", m), name = r[1], drv = DRV[name], kind = drv ? "odbc" : r[4], ok = supported(r);
    const st = { path: "", file: null, text: null, b64: null, label: "" };
    const note = h("div", { class: "gdf-note" + (ok ? " hid" : ""), id: "gd-note", role: "note" });
    note.textContent = ok ? "" : tr("No disponible en Binam Data. {0}", (kind === "parquet" || kind === "file" || kind === "folder" ? LOCAL : /^(Microsoft Fabric|Power Platform|Azure|Servicios en línea)$/.test(r[0]) || /dataverse|onelake|sharepoint|flujos/i.test(name) ? tr(CLOUD) : NET));
    const left = h("div", { class: "gdf-left" }, fileIcon(SOURCE_FILE_ICON[name], 32) || ico(r[2], 32), h("div", {}, h("div", { class: "gdf-sn" }, tr(kind === "web" ? "Página web" : name)), h("div", { class: "gdf-sc" }, tr(r[0] === "Archivo" || kind === "file" ? "Archivo" : r[0])),
      h("a", { class: "gdf-more", href: "https://learn.microsoft.com/es-es/power-query/connectors/", target: "_blank", rel: "noopener noreferrer" }, tr("Más información"))));
    const next = h("button", { class: "primary", id: "gdf-next", disabled: true }, tr("Siguiente"));
    let right, sync = () => {}, go = () => {};
    const stat = h("div", { class: "md-err", id: "gdf-err" });
    const credBox = (k) => { const c = cred(k); c.hidden = !!ok && false; return c; };
    if (kind === "blank") {
      const ta = h("textarea", { id: "gdf-m", class: "gdf-code", spellcheck: false, "aria-label": tr("Consulta M") }, 'let\n    Origen = ""\nin\n    Origen');
      const gut = h("div", { class: "gdf-gut", "aria-hidden": "true" }), upd = () => { gut.textContent = ta.value.split("\n").map((_, i) => i + 1).join("\n"); };
      ta.addEventListener("input", upd); ta.addEventListener("scroll", () => (gut.scrollTop = ta.scrollTop)); upd(); mSuggest(ta);
      right = h("div", { class: "gdf-right gdf-codewrap" }, gut, ta); next.disabled = false;
      go = () => { if (!ta.value.trim()) return; m.remove(); HOME.commit([{ name: tr("Consulta"), m: ta.value, detect: false, typed: true }], true); };
    } else if (kind === "sample") {
      right = h("div", { class: "gdf-right" }, h("p", { class: "muted" }, tr("Datos de ejemplo de Binam Data: un modelo pequeño para probar los objetos visuales."))); next.disabled = false; go = () => { m.remove(); ACT.sample(); };
    } else {
      const path = inpEl("gdf-path", "", { label: tr("ruta"), attrs: { disabled: !ok } });
      const col = [];
      let urlParam, jsonEnc;
      if (kind === "file" || kind === "parquet") {
        path.placeholder = tr("Ejemplo: https://contoso-my.sharepoint.com/personal/ana_contoso_com/Documents/Ventas") + (name === "Libro de Excel" ? ".xlsx" : name === "Texto o CSV" ? ".csv" : name === "JSON" ? ".json" : name === "XML" ? ".xml" : name === "PDF" ? ".pdf" : ".parquet");
        const acc = FMT.ACCEPT[name] || ".parquet";
        const fi = h("input", { type: "file", accept: acc, hidden: true, id: "gdf-file" });
        fi.addEventListener("change", async () => {
          const f = fi.files[0]; if (!f) return; stat.textContent = "";
          try { const isX = FMT.isBin(name); const d = await readFile(f, isX); st.file = f; st.path = ""; st.text = isX ? null : d; st.b64 = isX ? d : null; st.label = f.name; path.value = f.name; sync(); } catch (e) { stat.textContent = e.message; }
        });
        const browse = async () => {
          if (!NATV()) return fi.click();
          try { const p = await FMT.pickNative(name); if (p) { path.value = p; sync(); } } catch (e) { stat.textContent = e.message; }
        };
        col.push(h("label", { class: "gdf-l", for: "gdf-path" }, tr("Ruta de acceso al archivo "), h("span", { class: "req" }, "*")), h("div", { class: "gdf-pr" }, path, h("button", { id: "gdf-browse", disabled: !ok, onclick: browse }, ico("share", 14), tr(" Examinar…")), fi), NATV() ? null : h("p", { class: "muted gdf-hint", id: "gdf-copy" }, FMT.COPY_NOTE), folderSvg());
      } else if (kind === "folder") {
        path.placeholder = "D:\\Binam Data\\Documents\\Customers";
        col.push(h("label", { class: "gdf-l", for: "gdf-path" }, tr("Ruta de acceso de la carpeta "), h("span", { class: "req" }, "*")), h("div", { class: "gdf-pr" }, path, h("button", { id: "gdf-browse", disabled: !NATV(), title: NATV() ? tr("Buscar carpeta") : tr("El navegador no puede explorar carpetas: escribe la ruta (en la app de escritorio se abre el cuadro «Buscar carpeta»)"), onclick: async () => { const r = await NATV().call("pickfolder", {}); if (r && r.path) { path.value = r.path; sync(); } } }, ico("folder", 14), tr(" Examinar…"))));
      } else if (kind === "sqlite") {
        path.placeholder = "C:\\datos\\base.db";
        col.push(h("label", { class: "gdf-l", for: "gdf-path" }, tr("Ruta de acceso a la base de datos "), h("span", { class: "req" }, "*")), h("div", { class: "gdf-pr" }, path, h("button", { id: "gdf-browse", disabled: !NATV(), title: NATV() ? "Examinar" : tr("El navegador no puede explorar archivos locales: escribe la ruta (en la app de escritorio se abre el cuadro de Windows)"), onclick: async () => { const r = await NATV().call("open", { kind: "sqlite" }); if (r && r.path) { path.value = r.path; sync(); } } }, ico("folder", 14), tr(" Examinar…"))),
          h("p", { class: "muted gdf-hint", id: "gdf-ext" }, tr("Binam Data abre archivos SQLite en modo de solo lectura.")), sqlBox());
      } else if (drv) {
        const fields = {}, pick = selEl("gdf-drv", [["", tr("Comprobando…")]], { label: tr("Controlador") });
        const help = h("p", { class: "muted gdf-hint", id: "gdf-drvhelp" });
        const uid = inpEl("gdf-uid", "", { label: tr("Usuario"), attrs: { autocomplete: "off" } }), pwd = h("input", { type: "password", id: "gdf-pwd", class: "gdf-in", autocomplete: "off", "aria-label": tr("Contraseña") });
        const keep = h("input", { type: "checkbox", id: "gdf-keep" });
        st.uid = uid; st.pwd = pwd; st.keep = keep;
        const compose = () => {
          const v = Object.fromEntries(Object.entries(fields).map(([k, i]) => [k, i.value.trim()]));
          const full = pick.value && (drv.f[0][0] === "file" ? v.file : v.server && (v.db || /HANA/.test(name)));
          path.value = full ? `Driver={${pick.value}};` + drv.cs(v).filter(([, x]) => x).map(([k, x]) => `${k}=${csPart(x)}`).join(";") : "";
          sync();
        };
        const rows = drv.f.map(([k, label, ph]) => { fields[k] = inpEl("gdf-f-" + k, ph, { label }); fields[k].addEventListener("input", compose); return frow(label, fields[k]); });
        pick.addEventListener("change", compose);
        api("GET", "/api/odbc/sources").then((s) => {
          const found = (s.drivers || []).filter((d) => drv.re.test(d)).sort((a, b) => /unicode/i.test(b) - /unicode/i.test(a));
          pick.replaceChildren(...(found.length ? found.map((d) => h("option", { value: d }, d)) : [h("option", { value: "" }, tr("No instalado"))]));
          help.textContent = found.length ? tr("Conexión por ODBC. Sin probar contra un servidor real.") : `Falta el controlador: instala ${drv.get} (versión de 64 bits) y vuelve a abrir esta ficha. Binam Data no lo incluye.`;
          compose();
        }).catch((e) => { stat.textContent = e.message; });
        col.push(...rows, frow("Controlador", pick), help, sqlBox(),
          h("div", { class: "gdf-cred", id: "gdf-ocred" }, h("h3", { class: "gdf-h3" }, tr("Credenciales de origen de datos")), frow("Usuario (opcional)", uid), frow("Contraseña (opcional)", pwd), h("label", { class: "op-row" }, keep, tr(" Recordar en este equipo (Administrador de credenciales de Windows)"))),
          h("p", { class: "muted gdf-hint", id: "gdf-ro" }, tr("Solo lectura: Binam Data ejecuta una única instrucción SELECT (o WITH), sin cambios en los datos.")));
      } else if (kind === "odbc") {
        path.placeholder = "DSN=mi_origen   o   Driver={…};DBQ=C:\\datos\\base.accdb";
        const dsn = selEl("gdf-dsn", [["", tr("(escribe la cadena o elige un origen)")]], { label: tr("Nombre del origen de datos (DSN)") });
        const uid = inpEl("gdf-uid", "", { label: tr("Usuario"), attrs: { autocomplete: "off" } }), pwd = h("input", { type: "password", id: "gdf-pwd", class: "gdf-in", autocomplete: "off", "aria-label": tr("Contraseña") });
        const keep = h("input", { type: "checkbox", id: "gdf-keep" });
        st.uid = uid; st.pwd = pwd; st.dsn = dsn; st.keep = keep;
        api("GET", "/api/odbc/sources").then((s) => {
          if (!s.available) { stat.textContent = s.message || tr("No hay administrador de controladores ODBC en este equipo."); return; }
          dsn.append(...(s.dsns.length ? [h("optgroup", { label: tr("Orígenes de datos (DSN)") }, s.dsns.map((d) => h("option", { value: "DSN=" + d.name, title: d.driver }, d.name + "  (" + d.scope + ")")))] : []),
            h("optgroup", { label: tr("Controladores instalados") }, s.drivers.map((d) => h("option", { value: "Driver={" + d + "};" }, d))));
        }).catch(() => {});
        dsn.addEventListener("change", () => { if (dsn.value) { path.value = dsn.value; path.dispatchEvent(new Event("input")); path.focus(); } });
        col.push(h("label", { class: "gdf-l", for: "gdf-path" }, tr("Cadena de conexión (sin credenciales) "), h("span", { class: "req" }, "*")), path, frow("Nombre del origen de datos (DSN)", dsn), sqlBox(),
          h("div", { class: "gdf-cred", id: "gdf-ocred" }, h("h3", { class: "gdf-h3" }, tr("Credenciales de origen de datos")), frow("Usuario (opcional)", uid), frow("Contraseña (opcional)", pwd), h("label", { class: "op-row" }, keep, tr(" Recordar en este equipo (Administrador de credenciales de Windows)")),
            h("p", { class: "muted gdf-hint", id: "gdf-credhint" }, tr("El usuario y la contraseña no se escriben en el proyecto ni en la consulta. Sin «Recordar», solo se guardan en la memoria de Binam Data durante esta sesión. Si la cadena trae UID o PWD se quitan de ella."))),
          h("p", { class: "muted gdf-hint", id: "gdf-ro" }, tr("Solo lectura: Binam Data ejecuta una única instrucción SELECT (o WITH), sin cambios en los datos.")));
      } else if (kind === "web" || kind === "odata") {
        path.placeholder = kind === "web" ? "Ejemplo: https://powerquery.microsoft.com/en-us/connectors" : "Ejemplo: https://services.odata.org/Contoso/Contoso.svc";
        col.push(h("label", { class: "gdf-l", for: "gdf-path" }, tr("Dirección URL "), h("span", { class: "req" }, "*")), path);
      } else if (kind === "sql") {
        const sv = inpEl("gdf-srv", "Ejemplo: test.corp.contoso.com"), db = inpEl("gdf-db", "Ejemplo: Contoso_DB");
        col.push(h("label", { class: "gdf-l" }, "Servidor ", h("span", { class: "req" }, "*")), sv, frow("Base de datos", db), h("div", { class: "gdf-l" }, tr("Modo de conectividad")),
          h("label", { class: "gdf-rad" }, h("input", { type: "radio", name: "gdf-mode", id: "gdf-imp", checked: true }), "Importar"), h("label", { class: "gdf-rad" }, h("input", { type: "radio", name: "gdf-mode", id: "gdf-dq" }), "DirectQuery"),
          sqlBox(), credBox("windows"),
          h("p", { class: "muted gdf-hint", id: "gdf-sqlhint" }, tr("Binam Data solo lee (SELECT). La conexión pasa por la política de red y las credenciales del almacén de Binam Data; con DirectQuery no se traen filas hasta consultar un objeto visual.")));
      } else if (kind === "ssas") {
        col.push(frow("Servidor", dis(inpEl("gdf-srv", ""))), frow(tr("Base de datos (opcional)"), dis(inpEl("gdf-db", ""))), h("label", { class: "gdf-rad" }, dis(h("input", { type: "radio", name: "gdf-mode" })), "Importar"),
          h("label", { class: "gdf-rad" }, dis(h("input", { type: "radio", name: "gdf-mode", checked: true })), "DirectQuery"), h("details", { class: "gdf-adv" }, h("summary", {}, "Consulta MDX o DAX (opcional)")));
      } else if (kind === "dataverse") {
        col.push(h("label", { class: "gdf-l" }, tr("Dominio del entorno")), dis(inpEl("gdf-srv", "orgname.crm.dynamics.com")), h("details", { class: "gdf-adv" }, h("summary", {}, tr("Opciones avanzadas"))), credBox("org"),
          h("label", { class: "gdf-rad" }, dis(h("input", { type: "checkbox", checked: true })), tr("Usar conexión cifrada")));
      } else if (kind === "orgacct") col.push(credBox("org"));
      if (name === "JSON") {
        jsonEnc = selEl("gdf-json-enc", ENCS, { label: tr("Origen de archivo") });
        col.push(frow(tr("Origen de archivo"), jsonEnc));
      }
      if (kind === "web" || kind === "odata") {
        const params = urlParamOptions();
        if (params.length > 1) {
          urlParam = selEl("gdf-url-param", params, { label: tr("Parámetro de URL") });
          urlParam.addEventListener("change", () => sync());
          col.push(frow("Parámetro de URL", urlParam), h("p", { class: "muted gdf-hint" }, tr("Si eliges un parámetro, la dirección escrita se añade al final de su valor.")));
        }
      }
      if (kind === "web" && ok) { const f = selEl("gdf-fmt", [["json", "JSON"], ["csv", "CSV"], ["text", "Texto"]], { label: tr("Formato") }); st.fmt = f; col.push(frow("Formato (Binam Data)", f), h("p", { class: "muted gdf-hint" }, tr("https con la red activada y el origen aprobado, o http en este equipo. Las credenciales, si el servidor las exige, se piden aparte"))); }
      if (kind === "file" || kind === "web" || kind === "odata") col.push(credBox("anon"));
      right = h("div", { class: "gdf-right" }, h("h2", { class: "gdf-h2" }, kind === "blank" ? "" : kind === "ssas" ? tr("Base de datos SQL Server Analysis Services") : tr("Configuración de origen de datos")), note, ...col, stat);
      const typed = () => path.value.trim();
      sync = () => {
        const v = typed(); if (!st.file || v !== st.label) { st.file = null; st.text = st.b64 = null; st.path = v; st.label = v; }
        const c = q("#gdf-cred", right); if (c) c.hidden = !!v && !/^https?:/i.test(v);
        next.disabled = !ok || (!v && !urlParam?.value);
      };
      path.addEventListener("input", sync);
      go = async () => {
        stat.textContent = ""; const v = typed(); const param = urlParam?.value || ""; if (!v && !param) return;
        const cn = conn(r); const isFile = ["Libro de Excel", "Texto o CSV", "JSON", "XML", "Parquet", "PDF"].includes(name);
        let eff = name;
        try {
          if (isFile || (kind === "web" && !param && !/^https?:/i.test(v) && /\.(html?|xhtml)$/i.test(v))) {
            // el tipo se decide por la extensión y por el contenido: un archivo de otro formato se carga con su origen o se rechaza con un motivo claro
            const det = st.file ? FMT.sniff(await FMT.head(st.file), st.file.name) : (FMT.EXT_KIND[FMT.extOf(v)] || null);
            const rt = det ? FMT.route(name === "Página web" ? "Página web" : name, det) : { src: name };
            if (rt.msg) { stat.textContent = rt.msg; return; }
            eff = rt.src; if (rt.note) stat.textContent = rt.note;
            if (st.file && FMT.isBin(eff) !== FMT.isBin(name)) { if (FMT.isBin(eff)) { st.b64 = await FMT.b64(st.file); st.text = null; } else { st.text = await readFile(st.file, false); st.b64 = null; } }
            if (eff === "PDF") { stat.textContent = FMT.NO.pdf; return; }
          }
          if (eff === "Parquet") { const mm = FMT.M.parquet(mBin(st, "bin")); const res = await run(mm); return jsonPage(m, st, res, mm, body, foot, () => back(), commit(m), "Parquet"); }
          if (eff === "XML" || (eff === "Página web" && !param && !/^https?:/i.test(v))) { next.disabled = true; const hint = eff === "XML" ? "xml" : "html"; return await excelPage(m, st, body, foot, () => back(), commit(m), { src: FMT.M[hint](mBin(st, "bin")), hint, label: eff }); }
          if (eff === "Libro de Excel") { next.disabled = true; return await excelPage(m, st, body, foot, () => back(), commit(m)); }
          if (eff === "Texto o CSV") return csvPage(m, st, body, foot, () => back(), commit(m));
          if (eff === "JSON") {
            if (st.file?.size > 4e6) throw new Error("Archivo demasiado grande para incrustarlo (máx. 4 MB)");
            if (st.file && st.b64 == null) st.b64 = await FMT.b64(st.file);
            const mm = FMT.M.json(mBin(st, "bin"), jsonEnc?.value);
            await run(mm);
            return commit(m)([{ name: baseName(st.label), m: mm }], true, "JSON: " + baseName(st.label));
          }
          if (kind === "folder") { next.disabled = true; return await folderPage(m, v, body, foot, () => back(), commit(m)); }
          if (kind === "sqlite" || kind === "odbc") { next.disabled = true; return await dbPage(m, kind === "odbc" ? "ODBC" : "SQLite", v, st, body, foot, () => back(), commit(m)); }
          if (kind === "web") { m.remove(); return HOME.web({ path: v, param, more: st.fmt.value }); }
          if (kind === "odata") return commit(m)([{ name: "OData", m: odataQuery(v, param) }], true, "OData");
          if (cn && !isFile) { m.remove(); return HOME.src(cn.n); }
        } catch (e) {
          stat.textContent = e.message; next.disabled = false;
          if (kind === "odbc") await allowButton(stat);
        }
      };
      if (kind === "sql") { // SQL Server: Importar carga las filas por M; DirectQuery crea tablas sin filas (dq.js) que se consultan en vivo
        const srv = q("#gdf-srv", right), sdb = q("#gdf-db", right);
        sync = () => { next.disabled = !srv.value.trim(); }; srv.addEventListener("input", sync);
        go = async () => {
          stat.textContent = "";
          const server = srv.value.trim(), dbn = sdb.value.trim(), live = q("#gdf-dq", right).checked;
          if (!server) return;
          if (!dbn) { stat.textContent = tr("Indica el nombre de la base de datos."); return; }
          const sql = q("#gdf-sql", right).value.trim();
          if (sql && live) { stat.textContent = tr("Binam Data solo admite una instrucción SQL con el modo Importar."); return; }
          next.disabled = true;
          const hint = (e) => e.message.replace("SQL Server network access is disabled.", tr("El acceso de red a SQL Server está desactivado.")).replace(/Network permission is required for (.+?)\.$/, tr("Falta el permiso de red para $1.")) + (/network (access|permission)|permission for local/i.test(e.message) ? " Puedes permitirlo aquí o en Opciones > Seguridad." : "");
          /* notes/68 R167: permitir la red y aprobar el origen sin salir del formulario ni volver a escribirlo; sigue pidiendo confirmación */
          const allow = () => {
            const fail = h("div", { class: "md-err" });
            const dlg = subDlg(tr("Permitir la conexión"), [h("p", {}, tr("Se permitirán las conexiones de red de Binam Data (ajuste que se conserva) y que las consultas se conecten a {0} durante esta sesión, también si está en este equipo o en la red local.", server)), fail,
              h("div", { class: "gdf-row" }, h("button", { id: "gdf-allow-no", onclick: () => dlg.remove() }, tr("Cancelar")), h("button", { class: "primary", id: "gdf-allow-yes", onclick: async () => {
                try {
                  await api("POST", "/api/settings/network", { allow_network: true, confirmed: true });
                  await api("POST", "/api/settings/network/origin", { origin: "tds://" + server, confirmed: true, confirmed_local: true });
                  dlg.remove(); go();
                } catch (e) { fail.textContent = e.message; }
              } }, "Permitir y conectar"))]);
          };
          try {
            if (sql) {
              const mm = `let\n    Origen = Sql.Database(${mStr(server)}, ${mStr(dbn)}, [Query = ${mStr(sql)}])\nin\n    Origen`, res = await run(mm);
              body.replaceChildren(h("h2", { class: "gdf-h" }, tr("Vista previa de los datos")), h("p", { class: "gdf-path" }, h("b", {}, tr("Base de datos: ")), server + ", " + dbn), h("p", { class: "gdf-path", id: "gdf-sqlshow" }, h("b", {}, tr("Instrucción SQL: ")), sql), h("div", { class: "gdf-prev" }, gridEl(res)));
              foot.replaceChildren(h("button", { id: "gdf-back", onclick: () => back() }, tr("Atrás")), h("span", { class: "sp" }), h("button", { onclick: () => m.remove() }, tr("Cancelar")));
              return loadBtn(foot, (edit) => commit(m)([{ name: tr("Consulta"), m: mm }], edit, "SQL Server: " + server));
            }
            return await excelPage(m, { label: server + ", " + dbn }, body, foot, () => back(), live ? DQ.done(m) : commit(m), { src: `Sql.Database(${mStr(server)}, ${mStr(dbn)})`, fk: `Sql.Database(${mStr(server)}, ${mStr(dbn)}, [Query = ${mStr(FK_SQLSERVER)}])`, hint: "db", label: tr("Base de datos de SQL Server"), rethrow: true, storage: live ? "directQuery" : "" });
          } catch (e) {
            stat.textContent = hint(e); next.disabled = false;
            if (/network (access|permission)|permission for local/i.test(e.message)) stat.append(" ", h("button", { type: "button", id: "gdf-allow", onclick: allow }, "Permitir y conectar…"));
            stat.scrollIntoView({ block: "nearest" }); // el error queda bajo el formulario (notes/68 R166)
          }
        };
      }
    }
    if (kind === "file") sync();
    next.onclick = go;
    body.replaceChildren(h("h2", { class: "gdf-h" }, tr("Conectarse a un origen de datos")), h("div", { class: "gdf-cols" + (kind === "ssas" ? " one" : "") }, kind === "ssas" ? null : left, right));
    foot.replaceChildren(h("button", { id: "gdf-back", onclick: back }, tr("Atrás")), h("span", { class: "sp" }), h("button", { id: "gdf-cancel", onclick: () => m.remove() }, tr("Cancelar")), next);
    const f0 = q("#gdf-path", m) || q("#gdf-m", m); if (f0 && !f0.disabled) f0.focus();
  }
  /* SQLite y ODBC: sin SQL -> «Elegir datos» con las tablas y vistas; con SQL -> vista previa del resultado. Los errores de conexión vuelven a la ficha. */
  /* La conexión ODBC a un servidor necesita que el usuario apruebe su origen; se ofrece junto al error. */
  let odbcOrigins = [];
  async function allowButton(stat) {
    const s = await api("GET", "/api/settings/network").catch(() => null);
    const origin = s?.pending_origins?.find((o) => odbcOrigins.includes(o));
    if (!s?.allow_network || !origin) return;
    stat.append(h("button", { type: "button", id: "gdf-allow", onclick: async (e) => {
      const button = e.target;
      if (!await DLG.confirm(tr("¿Permitir que Binam Data se conecte a {0} durante esta sesión, también si está en la red interna?", origin.slice(5)), { ok: "Permitir" })) return;
      await api("POST", "/api/settings/network/origin", { origin, confirmed: true, confirmed_local: true });
      button.replaceWith(tr(" Conexión permitida: pulsa «Siguiente» otra vez."));
    } }, tr("Permitir esta conexión")));
  }

  async function dbPage(m, flavor, v, st, body, foot, back, done) {
    const sql = ((q("#gdf-sql", m) || {}).value || "").trim(), odbc = flavor === "ODBC";
    let cs = v, remember = async () => {};
    if (odbc) {
      const cred = { cs: v, uid: st.uid.value, pwd: st.pwd.value };
      const info = await api("POST", "/api/odbc/credentials", { ...cred, recordar: false });
      odbcOrigins = info.origins || [];
      // en el almacén solo entra una credencial que ya ha conectado
      if (st.keep && st.keep.checked) remember = () => api("POST", "/api/odbc/credentials", { ...cred, recordar: true });
      cs = info.cs;
      if (info.removed.length) toast(tr("Se quitó de la cadena: ") + info.removed.join(", ") + ". El usuario y la contraseña no se guardan en el proyecto.");
    }
    const lit = mStr(cs);
    try {
      if (sql) {
        const call = odbc ? `Odbc.Query(${lit}, ${mStr(sql)})` : `Sqlite.Database(${lit}, [Query=${mStr(sql)}])`;
        const mm = `let\n    Origen = ${call}\nin\n    Origen`, res = await run(mm);
        await remember();
        body.replaceChildren(h("h2", { class: "gdf-h" }, tr("Vista previa de los datos")), h("p", { class: "gdf-path" }, h("b", {}, odbc ? tr("Cadena de conexión: ") : tr("Base de datos: ")), cs), h("p", { class: "gdf-path", id: "gdf-sqlshow" }, h("b", {}, tr("Instrucción SQL: ")), sql), h("div", { class: "gdf-prev" }, gridEl(res)));
        foot.replaceChildren(h("button", { id: "gdf-back", onclick: back }, tr("Atrás")), h("span", { class: "sp" }), h("button", { onclick: () => m.remove() }, tr("Cancelar")));
        return loadBtn(foot, (edit) => done([{ name: tr("Consulta"), m: mm }], edit, flavor + ": " + cs));
      }
      await excelPage(m, { label: cs }, body, foot, back, done, { src: odbc ? `Odbc.DataSource(${lit})` : `Sqlite.Database(${lit})`, hint: "db", label: flavor, rethrow: true, fk: odbc ? "" : `Sqlite.Database(${lit}, [Query=${mStr(FK_SQLITE)}])` });
      await remember();
    } catch (e) { throw new Error((odbc ? tr("No se pudo leer el origen ODBC. ") : tr("No se pudo leer la base de datos. ")) + e.message); }
  }
  /* Carpeta: «Vista previa de los datos de la carpeta» (medido, m_carpeta): lista de archivos, Combinar y Cargar ▾ */
  async function folderPage(m, dir, body, foot, back, done) {
    const res = await run(`Folder.Files(${mStr(dir)})`);
    const base = String(dir).replace(/[\/]+$/, "").split(/[\/]/).pop() || "Datos";
    const plain = `let
    Origen = Folder.Files(${mStr(dir)}),
    Quitadas = Table.RemoveColumns(Origen, {"Attributes"})
in
    Quitadas`;
    const comb = `let
    Origen = Folder.Files(${mStr(dir)}),
    Csv = Table.SelectRows(Origen, each Text.Lower([Extension]) = ".csv"),
    Tablas = Table.AddColumn(Csv, "Datos", each Table.PromoteHeaders(Csv.Document([Content], [Delimiter=",", QuoteStyle=QuoteStyle.Csv]), [PromoteAllScalars=true])),
    Combinado = Table.Combine(Tablas[Datos])
in
    Combinado`;
    body.replaceChildren(h("h2", { class: "gdf-h" }, tr("Vista previa de los datos de la carpeta")), h("p", { class: "gdf-path" }, dir), h("div", { class: "gdf-prev" }, gridEl(res, false)));
    foot.replaceChildren(h("button", { id: "gdf-back", onclick: back }, tr("Atrás")), h("span", { class: "sp" }), h("button", { onclick: () => m.remove() }, tr("Cancelar")),
      h("button", { id: "gdf-comb", title: tr("Combinar los archivos de la carpeta"), onclick: () => combinePage(m, dir, res, body, foot, () => folderPage(m, dir, body, foot, back, done), done) }, "Combinar"));
    loadBtn(foot, (edit) => done([{ name: base, m: plain }], edit, "Carpeta: " + dir));
  }
  /* Carpeta > Combinar: página «Combinar archivos» (medido, notes/27 §8): archivo de ejemplo, opciones de CSV, vista previa, «Omitir archivos con errores»; crea las consultas auxiliares como Desktop */
  async function combinePage(m, dir, res, body, foot, back, done) {
    const base = String(dir).replace(/[\\/]+$/, "").split(/[\\/]/).pop() || "Datos", names = res.rows.map((r) => r[res.columns.indexOf("Name")]);
    const sample = selEl("gdf-sample", [["0", "Primer archivo"], ...names.map((n, i) => ["n" + i, n])], { label: tr("Archivo de ejemplo") });
    const enc = selEl("gdf-enc", ENCS, { label: tr("Origen de archivo") }), del = selEl("gdf-del", DELS, { label: tr("Delimitador") }), det = selEl("gdf-det", DETS, { label: tr("Detección del tipo de datos") });
    const skip = h("input", { type: "checkbox", id: "gdf-skip" }), holder = h("div", { class: "gdf-prev" }), err = h("div", { class: "md-err", id: "gdf-err" });
    const hid = `Table.SelectRows(Folder.Files(${mStr(dir)}), each [Attributes]?[Hidden]? <> true)`;
    const pick = () => (sample.value === "0" ? `${hid}{0}[Content]` : `${hid}{[Name = ${mStr(names[+sample.value.slice(1)])}]}[Content]`);
    const csv = (src, nc) => `Csv.Document(${src}, [Delimiter = ${mStr(del.value)}, Columns = ${nc}, Encoding = ${enc.value}, QuoteStyle = QuoteStyle.None])`;
    const hdr = (src, nc) => `let\n    Origen = ${csv(src, nc)},\n    #"Encabezados promovidos" = Table.PromoteHeaders(Origen, [PromoteAllScalars = true])\nin\n    #"Encabezados promovidos"`;
    let ncols = 1;
    const draw = async () => {
      err.textContent = ""; holder.replaceChildren(h("p", { class: "muted pad" }, tr("Cargando vista previa…")));
      try {
        const raw = await run(`Csv.Document(${pick()}, [Delimiter = ${mStr(del.value)}, Encoding = ${enc.value}, QuoteStyle = QuoteStyle.None])`, 1); ncols = Math.max(1, raw.columns.length);
        holder.replaceChildren(gridEl(await run(hdr(pick(), ncols)), false));
      } catch (e) { holder.replaceChildren(); err.textContent = e.message; }
    };
    [sample, enc, del, det].forEach((x) => x.addEventListener("change", draw));
    body.replaceChildren(h("h2", { class: "gdf-h" }, "Combinar archivos", h("span", { class: "gdf-help", title: tr("Combinar archivos de una carpeta") }, "?")), h("p", { class: "gdf-path" }, tr("Seleccione el objeto que quiera extraer de cada archivo.")),
      h("div", { class: "gdf-row gdf-sm" }, h("span", { class: "gdf-l" }, tr("Archivo de ejemplo:")), sample),
      h("div", { class: "gdf-opts" }, frow("Origen de archivo", enc), frow("Delimitador", del), frow("Detección del tipo de datos", det), h("button", { class: "gdf-rf", id: "gdf-refresh", title: tr("Actualizar la vista previa"), "aria-label": tr("Actualizar la vista previa"), onclick: draw }, ico("refresh", 16))),
      err, holder, h("label", { class: "gdf-rad gdf-skipl" }, skip, tr("Omitir archivos con errores")));
    foot.replaceChildren(h("button", { id: "gdf-back", onclick: back }, tr("Atrás")), h("span", { class: "sp" }), h("button", { onclick: () => m.remove() }, tr("Cancelar")));
    loadBtn(foot, (edit) => done(() => {
      const grp = tr("Transformar archivo de ") + base, nl = skip.checked;
      const sampleQuery = uniqQuery(tr("Archivo de ejemplo")), parameterQuery = uniqQuery(tr("Parámetro"));
      const transformQuery = uniqQuery(tr("Transformar archivo")), transform = mId(transformQuery);
      const root = `Text.TrimEnd(${mStr(dir)}, "\\")`;
      const inv = nl ? `each try ${transform}([Content]) otherwise null` : `each ${transform}([Content])`;
      return [
        { name: sampleQuery, group: grp, noload: true, detect: false, m: `let\n    Origen = Folder.Files(${mStr(dir)}),\n    #"Archivos ocultos filtrados" = Table.SelectRows(Origen, each [Attributes]?[Hidden]? <> true),\n    Navegación = ${sample.value === "0" ? `#"Archivos ocultos filtrados"{0}[Content]` : `#"Archivos ocultos filtrados"{[Name = ${mStr(names[+sample.value.slice(1)])}]}[Content]`}\nin\n    Navegación` },
        { name: parameterQuery, group: grp, noload: true, detect: false, m: `let\n    Parámetro = ${mId(sampleQuery)} meta [IsParameterQuery = true, IsParameterQueryRequired = false, Type = type binary, BinaryIdentifier = ${mId(sampleQuery)}]\nin\n    Parámetro` },
        { name: transformQuery, group: grp, noload: true, detect: false, m: `let\n    Origen = (Parámetro as binary) => let\n        Origen = ${csv("Parámetro", ncols)},\n        #"Encabezados promovidos" = Table.PromoteHeaders(Origen, [PromoteAllScalars = true])\n    in\n        #"Encabezados promovidos"\nin\n    Origen` },
        { name: uniqQuery(tr("Transformar Archivo de ejemplo")), group: grp, noload: true, detect: false, m: hdr(mId(parameterQuery), ncols) },
        { name: base, detect: det.value !== "none", m: `let\n    Origen = Folder.Files(${mStr(dir)}),\n    #"Archivos ocultos filtrados" = Table.SelectRows(Origen, each [Attributes]?[Hidden]? <> true),\n    #"Personalizado agregado" = Table.AddColumn(#"Archivos ocultos filtrados", "Relative Path", each Text.Middle(Text.Combine({Text.TrimEnd([Folder Path], "\\"), [Name]}, "\\"), Text.Length(${root}) + 1), type text),\n    #"Invocar función personalizada" = Table.AddColumn(#"Personalizado agregado", "Transformar archivo", ${inv}),\n${nl ? `    #"Archivos con errores omitidos" = Table.SelectRows(#"Invocar función personalizada", each [Transformar archivo] <> null),\n` : ""}    #"Columnas con nombre cambiado" = Table.RenameColumns(${nl ? '#"Archivos con errores omitidos"' : '#"Invocar función personalizada"'}, {{"Relative Path", "Source.Name"}}),\n    #"Se han quitado otras columnas." = Table.SelectColumns(#"Columnas con nombre cambiado", {"Source.Name", "Transformar archivo"}),\n    #"Columna de tabla expandida" = Table.ExpandTableColumn(#"Se han quitado otras columnas.", "Transformar archivo", Table.ColumnNames(${transform}(${mId(sampleQuery)})))\nin\n    #"Columna de tabla expandida"` },
      ];
    }, edit, tr("Carpeta: ") + dir));
    draw();
  }
  /* Texto o CSV > Agregar tabla mediante ejemplos (medido, notes/27 §8): contenido del archivo + rejilla de ejemplos; la primera celda escrita infere la columna y propone el resto de filas */
  async function examplesPage(m, st, encV, delV, body, foot, back, done) {
    const size = selEl("gdf-xsize", [["200", tr("Primeras 200 filas")], ["1000", tr("Primeras 1 000 filas")], ["all", tr("Todas las filas")]], { label: tr("Tamaño de muestra de archivo") });
    const enc = selEl("gdf-enc", ENCS, { label: tr("Origen de archivo") }); enc.value = encV;
    const ta = h("textarea", { id: "gdx-text", class: "gdx-text", readonly: true, "aria-label": tr("Contenido del archivo") }), grid = h("div", { class: "pq-enter gdx-grid", id: "gdx-grid" }), err = h("div", { class: "md-err", id: "gdf-err" });
    const cols = [{ name: tr("Columna 1"), ex: {} }]; let lines = [], cells = [], nrows = 1, text = null;
    const textOf = async () => { if (st.text != null) return st.text; const r = await run(`#table({"t"}, {{Text.FromBinary(File.Contents(${mStr(st.path)}), ${enc.value})}})`, 1); return String(r.rows[0][0]); };
    const split = (l) => { const o = []; let cur = "", qd = false; for (let i = 0; i < l.length; i++) { const c = l[i]; if (qd) { if (c === '"' && l[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') qd = false; else cur += c; } else if (c === '"') qd = true; else if (c === delV) { o.push(cur); cur = ""; } else cur += c; } o.push(cur); return o; };
    const lim = () => (size.value === "all" ? 1e9 : +size.value);
    const infer = () => {
      cols.forEach((c) => {
        const ks = Object.keys(c.ex).filter((k) => c.ex[k] !== ""); c.src = null; c.sug = {};
        if (!ks.length) return;
        const w = Math.max(0, ...cells.map((r) => r.length));
        for (let j = 0; j < w && c.src === null; j++) if (ks.every((k) => cells[+k] && cells[+k][j] === c.ex[k])) c.src = j;
        if (c.src !== null) cells.forEach((r, k) => { if (c.ex[k] === undefined || c.ex[k] === "") c.sug[k] = r[c.src] === undefined ? "" : r[c.src]; });
      });
      nrows = cols.some((c) => c.src !== null) ? Math.max(1, cells.length) : Math.max(1, ...cols.flatMap((c) => Object.keys(c.ex).map((k) => +k + 1)));
    };
    let sync = () => {};
    const draw = () => {
      infer();
      grid.replaceChildren(h("table", {}, h("thead", {}, h("tr", {}, h("th", { class: "rn" }), cols.map((c, i) => h("th", {}, h("input", { value: c.name, "aria-label": tr("Nombre de columna {0}", i + 1), onchange: (e) => { c.name = e.target.value.trim() || c.name; draw(); } }))),
          h("th", { class: "add", id: "gdx-addc", role: "button", title: tr("Agregar columna"), "aria-label": tr("Agregar columna"), onclick: () => { cols.push({ name: tr("Columna {0}", (cols.length + 1)), ex: {} }); draw(); } }, ico("plus", 12)))),
        h("tbody", {}, Array.from({ length: nrows }, (_, k) => h("tr", {}, h("th", { class: "rn" }, String(k + 1)), cols.map((c, i) => {
          const user = c.ex[k] !== undefined && c.ex[k] !== "", sg = !user && c.sug && c.sug[k] !== undefined;
          return h("td", { class: user ? "ex-u" : sg ? "ex-s" : "" }, h("span", { class: "gdx-i", title: user ? "Ejemplo escrito" : sg ? "Valor sugerido" : "" }, user ? ico("daxfmt", 10) : sg ? ico("idea", 10) : ""), h("input", { "data-r": k, "data-c": i, value: user ? c.ex[k] : sg ? c.sug[k] : "", "aria-label": `Fila ${k + 1}, ${c.name}`, onchange: (e) => { if (e.target.value === "") delete c.ex[k]; else c.ex[k] = e.target.value; draw(); } }));
        }), h("td", {}))))));
      sync();
    };
    const load = async () => {
      err.textContent = "";
      try { text = await textOf(); lines = text.split(/\r?\n/).filter((l) => l !== "").slice(0, lim() + 1); ta.value = lines.join("\n"); cells = lines.slice(1).map(split); } catch (e) { err.textContent = e.message; }
      draw();
    };
    [size, enc].forEach((x) => x.addEventListener("change", load));
    const used = () => cols.filter((c) => c.src !== null);
    const mq = () => { const u = used(), nc = Math.max(...lines.map((l) => split(l).length)); return `let\n    Origen = Csv.Document(${mBin(st, "text")}, [Delimiter = ${mStr(delV)}, Columns = ${nc}, Encoding = ${enc.value}, QuoteStyle = QuoteStyle.None]),\n    #"Filas omitidas" = Table.Skip(Origen, 1),\n    #"Columnas seleccionadas" = Table.SelectColumns(#"Filas omitidas", {${u.map((c) => mStr("Column" + (c.src + 1))).join(", ")}}),\n    #"Columnas con nombre cambiado" = Table.RenameColumns(#"Columnas seleccionadas", {${u.map((c) => `{${mStr("Column" + (c.src + 1))}, ${mStr(c.name)}}`).join(", ")}})\nin\n    #"Columnas con nombre cambiado"`; };
    body.replaceChildren(h("h2", { class: "gdf-h" }, tr("Agregar tabla mediante ejemplos"), h("span", { class: "gdf-help", title: tr("Agregar tabla mediante ejemplos") }, "?")), h("p", { class: "gdx-sub" }, "Extraer tabla mediante ejemplos: " + st.label),
      h("div", { class: "gdf-opts gdx-opts" }, frow(tr("Origen de archivo"), enc), frow(tr("Tamaño de muestra de archivo"), size)), h("div", { class: "gdf-row" }, h("span", { class: "gdf-l" }, tr("Contenido del archivo")), ta), err, grid);
    foot.replaceChildren(h("button", { id: "gdf-back", onclick: back }, tr("Atrás")), h("span", { class: "sp" }), h("button", { onclick: () => m.remove() }, tr("Cancelar")));
    sync = loadBtn(foot, (edit) => done([{ name: baseName(st.label), m: mq(), detect: true }], edit, "Texto o CSV: " + baseName(st.label)), () => used().length > 0);
    load();
  }
  /* JSON: página «Vista previa» con los pasos de carga (Desktop abre el editor; aquí se confirma antes de cargar) */
  function jsonPage(m, st, res, mm, body, foot, back, done, lab = "JSON") {
    body.replaceChildren(h("h2", { class: "gdf-h" }, tr("Vista previa de los datos del archivo")), h("p", { class: "gdf-path" }, h("b", {}, tr("Ruta de acceso al archivo: ")), st.label), h("div", { class: "gdf-prev" }, gridEl(res, false)));
    foot.replaceChildren(h("button", { id: "gdf-back", onclick: back }, tr("Atrás")), h("span", { class: "sp" }), h("button", { onclick: () => m.remove() }, tr("Cancelar")));
    loadBtn(foot, (edit) => done([{ name: baseName(st.label), m: mm }], edit, lab + ": " + baseName(st.label)));
  }
  const commit = (m) => async (items, edit, label) => { if (Array.isArray(items) && !items.length) return; m.remove(); await HOME.commit(items, edit, label); };

  /* ---------- Orígenes recientes (diálogo) ---------- */
  function recentDlg(mk) {
    const rc = window.HOME ? HOME.recent() : []; let pick = -1;
    const list = h("div", { class: "gdr-list", role: "listbox" }, rc.length ? rc.map((t, i) => h("label", { class: "gdr-it", role: "option" }, h("input", { type: "radio", name: "gdr", onchange: () => { pick = i; go.disabled = false; } }), t)) : [h("p", { class: "muted pad", id: "gdr-empty" }, tr("No hay orígenes recientes que mostrar."))]);
    const go = dis(h("button", { class: "primary", id: "gdr-go" }, tr("Conectar")));
    const m = mk("Orígenes recientes", [list], []); q(".md-f", m).append(h("span", { class: "sp" }), go, h("button", { id: "gdr-close", onclick: () => m.remove() }, tr("Cerrar")));
    go.onclick = () => { if (pick >= 0) { m.remove(); HOME.open(pick); } };
    return m;
  }

  /* ---------- Catálogo de OneLake ---------- */
  const ONELAKE = ["Modelos semánticos de Fabric", tr("Datamarts (versión preliminar)"), "Lakehouses", "Almacenes", "Bases de datos KQL", "SQL databases", tr("Instantáneas de almacenamiento")];

  /* ---------- Compartir / Publicar / IA ---------- */
  const NOCLOUD = tr("Binam Data es local, no usa cuentas ni se conecta a servicios de informes en la nube.");
  const dirty = { on: false };
  /* Encabezado de una hoja de Excel: textos o enteros (años, meses) distintos, con al menos un texto; en la primera fila puede faltar uno.
     Si la primera fila es un título, skip es la fila donde empieza la tabla (0: ninguna). Regla propia, sin medir en Desktop. */
  const sheetHeader = (rows) => {
    const header = (row, gaps) => {
      const cells = (row || []).filter((x) => x != null && String(x).trim() !== "");
      return cells.length > 0 && row.length - cells.length <= gaps && (gaps === 0 || cells.length > 1 || row.length === 1) &&
        cells.some((x) => typeof x === "string") && cells.every((x) => typeof x === "string" || Number.isInteger(x)) &&
        new Set(cells.map((x) => String(x).trim().toLowerCase())).size === cells.length;
    };
    const promote = header(rows[0], 1);
    return { promote, skip: promote ? 0 : Math.max(0, rows.findIndex((row, i) => i > 0 && i + 1 < rows.length && row.length > 1 && header(row, 0))) };
  };
  return { SRC, BLANK, TBLANK, blankPage, CATS, HOME_CARDS, SIDE, CLOUD, NET, LOCAL, MENU_SRC, ONELAKE, NOCLOUD, find, supported, ficha, recentDlg, dirty, sheetHeader };
})();

/* Publicar: en la carpeta compartida (equivalente local). Con cambios pide guardar antes, como Desktop (r_publish). */
ACT.publicarEnCarpeta = () => {
  if (!GDX.dirty.on) return ACT.publicarCambios();
  const m = ACT.notice("Binam Data", "¿Desea guardar los cambios?");
  const f = m.querySelector(".md-f"); f.replaceChildren(h("span", { class: "sp" }), h("button", { class: "primary", id: "pub-save", onclick: async () => { m.remove(); if (await ACT.save()) ACT.publicarCambios(); } }, tr("Guardar")), h("button", { id: "pub-cancel", onclick: () => m.remove() }, tr("Cancelar")));
};
document.addEventListener("DOMContentLoaded", () => {
  const hl = HOME.load; HOME.load = async function () { const r = await hl.apply(this, arguments); GDX.dirty.on = true; return r; };
  /* cambios sin guardar: cualquier guardado automático del informe o carga de datos los marca; Guardar los limpia */
  const sr = window.saveReport; window.saveReport = function () { GDX.dirty.on = true; return sr.apply(this, arguments); };
  const sv = ACT.save; ACT.save = async function () { const r = await sv.apply(this, arguments); if (r) GDX.dirty.on = false; return r; };
});

/* Barra «Tiene cambios pendientes en sus consultas que no se han aplicado.» (medido en Desktop, notes/27 §9): aparece al cerrar el editor con «Ahora no»;
   «Aplicar cambios» abre el diálogo Cargar y aplica; «Descartar cambios» pide «¿Quiere descartar los cambios? Ha cambiado: • consulta». */
document.addEventListener("DOMContentLoaded", () => {
  const rb = document.getElementById("ribbon"); if (!rb) return;
  const bar = h("div", { class: "pend-bar", id: "pq-pend", role: "alert", hidden: true }, h("span", { class: "pend-i", "aria-hidden": "true" }, ico("warn", 15)), h("span", { class: "pend-t" }, tr("Tiene cambios pendientes en sus consultas que no se han aplicado.")), h("span", { class: "sp" }),
    h("button", { id: "pend-apply", onclick: () => PEND.apply() }, tr("Aplicar cambios")), h("button", { id: "pend-discard", onclick: () => PEND.discard() }, tr("Descartar cambios")), h("button", { class: "pend-x", id: "pend-x", "aria-label": tr("Cerrar"), title: tr("Cerrar"), onclick: () => { bar.hidden = true; } }, ico("xmark", 13)));
  rb.after(bar);
  const sync = () => { bar.hidden = !(typeof PQ !== "undefined" && PQ.dirty && S.view !== "pq"); };
  const changed = () => { const base = new Map(((S.model && S.model.queries) || []).map((x) => [x.name, x.m])); const out = PQ.list.filter((x) => base.get(x.name) !== x.m).map((x) => x.name); base.forEach((_, n) => { if (!PQ.list.some((x) => x.name === n)) out.push(n); }); return out; };
  window.PEND = {
    sync,
    async apply() {
      const loadable = (x) => !(x.noload || (typeof isParam === "function" && isParam(x.m)));
      const rows = PQ.list.map((x) => ({ x, st: h("div", {}, loadable(x) ? tr("Cargando datos…") : tr("Esquema sincronizado")) }));
      const d = ACT.dlg("Cargar", rows.map((r) => h("div", { class: "pend-row" }, h("b", {}, r.x.name), r.st)), []);
      d.querySelector(".md-f").append(h("span", { class: "sp" }), h("button", { id: "pend-load-cancel", onclick: () => d.remove() }, tr("Cancelar")));
      try { await applyAll(false); } finally { d.remove(); sync(); }
    },
    discard() {
      const names = changed();
      const d = ACT.dlg(tr("¿Quiere descartar los cambios?"), [h("p", {}, "Ha cambiado:"), h("ul", { id: "pend-list" }, names.map((n) => h("li", {}, n)))], []);
      d.querySelector(".md-f").append(h("span", { class: "sp" }), h("button", { class: "primary", id: "pend-discard-ok", onclick: () => { d.remove(); PQ.dirty = false; loadFromModel(true); sync(); } }, "Descartar"), h("button", { id: "pend-discard-no", onclick: () => d.remove() }, tr("Cancelar")));
    },
  };
  document.addEventListener("binam:view", sync);
});
