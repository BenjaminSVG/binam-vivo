"use strict";
/* Binam Data visuals: the shared visual contract, per-type field wells, format schema, queries and the Visualizaciones pane.
   Contract of every visual: { id, type, x, y, w, h, fields:{<well>:[...]}, format:{<section>:{<prop>:value}}, filters:[], interactions:{mode} }.
   `format` only stores what the user changed; defaults come from the schema (fo()). Renderers live in viz.js.
   Loaded after app.js, which provides state (S), helpers (h, svg, api, fmt, axis...) and the canvas. */

const PALETTES = {
  default: ["#2f80ed", "#1b3a8c", "#f2994a", "#7b3fa0", "#eb5a9b", "#27ae9a", "#d4a900", "#c8453c"],
  calida: ["#dc2626", "#f97316", "#f59e0b", "#eab308", "#be123c", "#c2410c", "#b45309", "#a16207"],
  fria: ["#2563eb", "#0891b2", "#0d9488", "#4f46e5", "#0284c7", "#7c3aed", "#059669", "#1d4ed8"],
  gris: ["#334155", "#64748b", "#94a3b8", "#475569", "#cbd5e1", "#1e293b", "#6b7280", "#9ca3af"],
  pastel: ["#8ab4f8", "#a7c7e7", "#f7c59f", "#c3a6dc", "#f4a6c6", "#9fd8cb", "#e6d58a", "#e5a29c"],
};
const PALNAMES = [["default", "Predeterminada"], ["calida", "Cálida"], ["fria", "Fría"], ["gris", "Gris"], ["pastel", "Pastel"]];
const NUMFMT = [["auto", "Automático"], ["int", "Entero"], ["dec2", "2 decimales"], ["pct", "Porcentaje"], ["eur", "Euros (€)"], ["compact", "Compacto"]];
const UNITS = [["auto", "Automático"], ["none", "Ninguna"], ["k", "Miles"], ["m", "Millones"], ["b", "Miles de millones"]];
const UNIT = { k: [1e3, tr(" mil")], m: [1e6, tr(" mill.")], b: [1e9, tr(" mil M")] };

/* ---------- types, wells ([key, label, max, kind col|val, "legacy"]) ----------
   Orden y nombres medidos en Desktop 2.161 (notes/68 R143-R147). «legacy»: pozo que Desktop no tiene; solo se ve si un informe guardado trae campos en él. */
const TD = {};
const wl = (key, label, max, kind, legacy) => [key, label, max, kind, legacy];
const cartW = (hz) => [wl("groups", hz ? "Eje Y" : "Eje X", 4, "col"), wl("values", hz ? "Eje X" : "Eje Y", 8, "val"), wl("series", "Leyenda", 1, "col"), wl("smallmult", "Múltiplos pequeños", 1, "col"), wl("tooltips", "Información sobre herramientas", 4, "val")];
const pieW = [wl("groups", "Leyenda", 4, "col"), wl("values", "Valores", 1, "val"), wl("tooltips", "Información sobre herramientas", 4, "val")];
const roundW = [pieW[0], pieW[1], wl("series", "Detalles", 1, "col"), pieW[2]];
const lineW = [...cartW(0).slice(0, 2), wl("y2", "Eje Y secundario", 4, "val"), ...cartW(0).slice(2)];
const mapW = [wl("groups", "Ubicación", 1, "col"), wl("series", "Leyenda", 1, "col"), wl("lat", "Latitud", 1, "val"), wl("lon", "Longitud", 1, "val"), wl("values", "Tamaño de burbuja", 1, "val"), wl("tooltips", "Información sobre herramientas", 4, "val")];
const azureW = [mapW[0], mapW[2], mapW[3], mapW[1], wl("values", "Tamaño", 1, "val"), mapW[5], wl("pathId", "Id. de ruta de acceso", 1, "col"), wl("pointOrder", "Orden de puntos", 1, "col")];
const fillW = [wl("groups", "Ubicación", 1, "col"), wl("series", "Leyenda", 1, "col"), wl("values", "Saturación de color", 1, "val"), wl("tooltips", "Información sobre herramientas", 4, "val")];
const choroW = [fillW[0], fillW[1], mapW[2], mapW[3], wl("values", "Saturación de color", 1, "val", "legacy"), fillW[3]];
/* `limit` protege el DOM, no resume: un gráfico que suma sus filas (porcentaje, acumulado, apilado) queda mal si la consulta llega recortada */
function T(id, icon, label, size, limit, wells) { TD[id] = { id, icon, label, size, limit, wells }; }
T("stackbar", "stackbar", "Gráfico de barras apiladas", [8, 8], 1000, cartW(1));
T("stackcol", "stackcol", "Gráfico de columnas apiladas", [9, 8], 1000, cartW(0));
T("bar", "bar", "Gráfico de barras agrupadas", [8, 8], 1000, cartW(1));
T("column", "column", "Gráfico de columnas agrupadas", [9, 8], 1000, cartW(0));
T("pctbar", "pctbar", "Gráfico de barras 100 % apiladas", [8, 8], 1000, cartW(1));
T("pctcol", "pctcol", "Gráfico de columnas 100 % apiladas", [9, 8], 1000, cartW(0));
T("line", "line", "Gráfico de líneas", [10, 8], 3500, lineW);
T("area", "area", "Gráfico de áreas", [10, 8], 3500, lineW);
T("pctarea", "stackarea", "Gráfico de áreas 100 % apiladas", [10, 8], 3500, cartW(0));
T("stackarea", "stackarea", "Gráfico de áreas apiladas", [10, 8], 3500, cartW(0));
T("combostack", "combostack", tr("Gráfico de líneas y columnas apiladas"), [10, 8], 1000, [wl("groups", "Eje X", 4, "col"), wl("values", "Eje Y de columna", 8, "val"), wl("y2", "Eje Y de línea", 4, "val"), wl("series", "Leyenda de columna", 1, "col"), wl("smallmult", "Múltiplos pequeños", 1, "col"), wl("tooltips", "Información sobre herramientas", 4, "val")]);
T("combo", "combo", tr("Gráfico de líneas y columnas agrupadas"), [10, 8], 1000, TD.combostack.wells);
T("ribbon", "ribbon", "Gráfico de cintas", [10, 8], 1000, [wl("groups", "Eje X", 4, "col"), wl("values", "Eje Y", 8, "val"), wl("series", "Leyenda", 1, "col"), wl("smallmult", "Múltiplos pequeños", 1, "col"), wl("tooltips", "Información sobre herramientas", 4, "val")]);
T("waterfall", "waterfall", "Gráfico de cascada", [10, 8], 1000, [wl("groups", "Categoría", 4, "col"), wl("breakdown", "Desglose", 1, "col"), wl("values", "Eje Y", 1, "val"), wl("tooltips", "Información sobre herramientas", 4, "val")]);
T("funnel", "funnel", "Embudo", [8, 8], 1000, [wl("groups", "Categoría", 4, "col"), ...pieW.slice(1)]);
T("scatter", "scatter", "Gráfico de dispersión", [9, 8], 3500, [wl("groups", "Valores", 1, "col"), wl("x", "Eje X", 1, "val"), wl("y", "Eje Y", 1, "val"), wl("series", "Leyenda", 1, "col"), wl("size", "Tamaño", 1, "val"), wl("play", "Eje de reproducción", 1, "col"), wl("tooltips", "Información sobre herramientas", 4, "val")]);
T("pie", "pie", "Gráfico circular", [7, 8], 1000, roundW);
T("donut", "donut", "Gráfico de anillos", [7, 8], 1000, roundW);
T("treemap", "treemap", "Treemap", [9, 8], 1000, [wl("groups", "Categoría", 4, "col"), wl("series", "Detalles", 1, "col"), wl("values", "Valores", 1, "val"), wl("tooltips", "Información sobre herramientas", 4, "val")]);
T("gauge", "gauge", "Medidor", [6, 6], 1, [wl("values", "Valor", 1, "val"), wl("minimum", "Valor mínimo", 1, "val"), wl("maximum", "Valor máximo", 1, "val"), wl("target", "Valor de destino", 1, "val"), wl("tooltips", "Información sobre herramientas", 4, "val")]);
const cardW = (max) => [wl("values", "Valor", max, "val"), wl("groups", "Categorías", 1, "col"), wl("tooltips", "Información sobre herramientas", 4, "val"), wl("trend", "Eje de tendencia (versión preliminar)", 1, "col")];
T("card", "card", "Tarjeta", [4, 4], 1, cardW(1));
T("multicard", "multicard", "Tarjeta de varias filas", [8, 8], 1000, [wl("groups", "Categoría", 1, "col"), wl("values", "Campos", 6, "val")]);
T("kpi", "kpi", "KPI", [5, 5], 10000, [wl("values", "Valor", 1, "val"), wl("groups", "Eje de tendencia", 1, "col"), wl("target", "Destino", 1, "val")]);
T("slicer", "slicer", "Segmentación de datos", [4, 6], 2000, [wl("groups", "Campo", 8, "col")]);
T("table", "tablevis", "Tabla", [10, 8], 1000, [wl("groups", "Columnas", 12, "col"), wl("values", "Valores", 8, "val")]);
T("matrix", "matrix", "Matriz", [12, 9], 1000, [wl("groups", "Filas", 4, "col"), wl("series", "Columnas", 1, "col"), wl("values", "Valores", 6, "val")]);
for (const [id, label, w] of [["map", "Mapa", mapW], ["filledmap", "Mapa coroplético", choroW], ["shapemap", "Mapa de formas", fillW], ["azuremap", tr("Mapa de Azure"), azureW]]) T(id, id, label, [10, 8], 3500, w);
const MAPS = new Set(["map", "filledmap", "shapemap", "azuremap", "arcgis"]);
const memoW = [wl("groups", "Categoría", 1, "col"), wl("values", "Valores", 4, "val")];
T("keyinf", "keyinf", "Elementos influyentes clave", [9, 8], 40, [wl("values", "Analizar", 1, "val"), wl("groups", "Explicar por", 4, "col"), wl("expandBy", "Expandir por", 4, "col")]);
T("decomp", "decomp", "Esquema jerárquico", [10, 8], 40, [wl("values", "Analizar", 1, "val"), wl("groups", "Explicar por", 4, "col"), wl("tooltips", "Información sobre herramientas", 4, "val")]);
T("smart", "smart", "Narrativa", [9, 5], 1000, memoW.map((w) => [...w.slice(0, 4), "legacy"]));
T("qa", "qa", "Preguntas y respuestas", [9, 7], 200, memoW);
T("goals", "kpi", "Goals (versión preliminar)", [10, 6], 1000, [wl("groups", "Meta", 1, "col", "legacy"), wl("values", "Valor", 1, "val", "legacy"), wl("target", "Objetivo", 1, "val", "legacy")]);
T("gantt", "stackbar", "Diagrama de Gantt (versión preliminar)", [10, 8], 1000, [
  wl("groups", "Tarea o hito", 1, "col"), wl("startDate", "Iniciar", 1, "col"), wl("endDate", "Fin", 1, "col"), wl("values", "Progreso", 1, "val"),
  wl("category", "Categoría", 1, "col"), wl("columns", "Columnas", 4, "col"), wl("tooltips", "Información sobre herramientas", 4, "val"),
]);
T("textbox", "textbox", "Cuadro de texto", [300 / 64, 300 / 32], 0, []); // 300x300 px del lienzo (1280/20 = 64 px por columna, 32 px por fila) // sin campos de datos; se dibuja en interact.js (DRAW.textbox)
const PLACEHOLDER = new Set(["paginated", "powerapps", "automate"]);
for (const [id, label, ic, w] of [["rvis", "Objeto visual de script de R", "rvis", [wl("values", "Valores", 12, "any")]], ["pyvis", "Objeto visual de Python", "pyvis", [wl("values", "Valores", 12, "any")]], ["paginated", "Informe paginado", "paginated", [wl("groups", "Parámetros", 12, "col"), wl("values", "Valores", 12, "val", "legacy")]], ["powerapps", "Power Apps", "powerapps", [wl("groups", "Power Apps Data", 12, "col"), wl("values", "Valores", 12, "val", "legacy")]], ["automate", "Power Automate", "automate", [wl("groups", "Power Automate data", 12, "col"), wl("values", "Valores", 12, "val", "legacy")]]]) T(id, ic, label, [9, 7], 40, w);
T("arcgis", "map", "ArcGIS Maps", [9, 7], 3500, [wl("groups", "Location", 1, "col"), wl("lat", "Latitude (Y)", 1, "val"), wl("lon", "Longitude (X)", 1, "val"), wl("values", "Size", 1, "val"), wl("color", "Color", 1, "val"), wl("time", "Time", 1, "col"), wl("tooltips", "Tooltips", 4, "val"), wl("join", "Join layer", 1, "col"), wl("similar", "Find similar", 1, "col")]);
// gallery entries that create another type with a preset: id -> [base type, format patch]
const VARIANT = { btnslicer: ["slicer", { slicer: { style: "tiles" } }, "advancedSlicerVisual"], inpslicer: ["slicer", { slicer: { style: "input" } }, "textSlicer"], lstslicer: ["slicer", { slicer: { style: "list", selectAll: true } }, "listSlicer"] };
const GRID = ["stackbar", "stackcol", "bar", "column", "pctbar", "pctcol", "line", "area", "stackarea", "pctarea", "combostack", "combo", "ribbon", "waterfall", "funnel", "scatter", "pie", "donut", "treemap", "map", "filledmap", "shapemap", "azuremap", "gauge", "card", "multicard", "kpi", "slicer", "table", "matrix", "rvis", "pyvis", "keyinf", "decomp", "smart", "qa", "goals", "paginated", "powerapps", "automate", "arcgis", "gantt"];
// Orden de lectura de la galería de Desktop 2.160.1151.0 (lab/paneles.md).
const GALLERY = [["stackbar"], ["stackcol"], ["bar"], ["column"], ["pctbar"], ["pctcol"],
  ["line"], ["area"], ["stackarea"], ["pctarea"], ["combostack", "Gráfico de columnas apiladas y de líneas"], ["combo", "Gráfico de columnas agrupadas y de líneas"],
  ["ribbon"], ["waterfall"], ["funnel"], ["scatter"], ["pie"], ["donut"],
  ["treemap"], ["map"], ["filledmap"], ["shapemap"], ["azuremap", "Azure Maps"], ["gauge"],
  ["card"], ["kpi"], ["slicer"], ["table"], ["matrix"], ["rvis"],
  ["pyvis"], ["keyinf"], ["decomp"], ["smart"], ["goals"], ["gantt"],
  ["paginated"], ["btnslicer", "Segmentación de botones", "slicer"], ["lstslicer", "Segmentación de lista", "slicer"], ["inpslicer", "Segmentación de entrada", "slicer"], ["image"], ["arcgis"],
  ["powerapps"], ["automate"], ["moreviz", "Obtener más objetos visuales", "plus"]];
TYPES.splice(0, TYPES.length, ...GRID.map((id) => [id, TD[id].icon, TD[id].label]));
// segmentaciones de botones y de lista: son el tipo «slicer» con otro `visualType` y sus pozos se llaman distinto
const listW = [wl("groups", "Valor", 8, "col"), wl("tooltips", "Información sobre herramientas", 4, "val")];
const NEW_SLICERS = { advancedSlicerVisual: [listW[0], wl("label", "Etiqueta de resaltado", 1, "val"), listW[1]], listSlicer: listW, listSlicerVisual: listW };
const wellsOf = (t, v) => t?.startsWith("custom:") ? (v ? CustomVisual.wells(v) : []) : (t === "slicer" && NEW_SLICERS[v?.pbi?.visualType]) || (t === "multicard" && v?.pbi?.visualType === "cardVisual" && cardW(6)) || (TD[t] || TD.column).wells;
/* la tarjeta nueva de Desktop (cardVisual): con «Categorías» es una tarjeta por valor («multicard»); sus otros pozos solo existen en cardVisual */
function cardShape(v) {
  const f = v.fields;
  if (v.type === "card" && (f.groups.length || f.tooltips?.length || f.trend?.length)) {
    v.pbi = v.pbi?.visualType === "cardVisual" ? v.pbi : { ...v.pbi, visualType: "cardVisual", objects: v.pbi?.objects || { value: [{ properties: {} }] } };
    if (f.groups.length) v.type = "multicard";
  } else if (v.type === "multicard" && v.pbi?.visualType === "cardVisual" && !f.groups.length && f.values.length <= 1) v.type = "card";
}
const wellDef = (t, key, v) => wellsOf(t, v).find((w) => w[0] === key);
const CARTESIAN = new Set(["stackbar", "stackcol", "bar", "column", "pctbar", "pctcol", "line", "area", "stackarea", "pctarea", "combostack", "combo"]);
/* visuales que resaltan la parte seleccionada sobre el valor completo (segunda consulta). Líneas, áreas, dispersión y el resto se filtran, como la línea medida en Desktop. */
const HL_TYPES = new Set(["stackbar", "stackcol", "bar", "column", "pctbar", "pctcol", "combostack", "combo", "ribbon", "waterfall", "funnel", "pie", "donut", "treemap"]);
const CHART_TYPES = new Set([...CARTESIAN, "ribbon", "waterfall", "funnel", "scatter", "pie", "donut", "treemap", "gauge", "kpi", "card", "multicard", "map", "filledmap", "shapemap", "azuremap", "keyinf", "decomp", "smart", "qa", "goals"]);

/* ---------- format schema ---------- */
const P = {
  b: (k, l, d) => ({ k, l, t: "b", d }),
  c: (k, l, d) => ({ k, l, t: "c", d }),
  n: (k, l, d, min, max, step = 1) => ({ k, l, t: "n", d, min, max, step }),
  s: (k, l, d, o) => ({ k, l, t: "s", d, o }),
  x: (k, l, d) => ({ k, l, t: "x", d, w: 1 }),
};
const sec = (id, label, props, o = {}) => ({ id, label, props, ...o });
/* rótulo de un valor en blanco como categoría, serie o tarjeta (las celdas de tabla van vacías) */
const bl = (x) => (x == null ? "(En blanco)" : String(x));
const INK = "#605e5c", DARK = "#252423";
const POS4 = [["top", "Arriba"], ["bottom", "Abajo"], ["left", "Izquierda"], ["right", "Derecha"]];
const sNum = () => sec("numbers", "Formato de número", [P.s("num", "Formato", "auto", NUMFMT), P.s("units", "Unidades de presentación", "auto", UNITS), P.s("decimals", "Decimales", "auto", [["auto", "Automático"], ["0", "0"], ["1", "1"], ["2", "2"], ["3", "3"], ["4", "4"]]), P.x("fmtstr", "Cadena de formato (DAX FORMAT)", "")]);
const sLegend = (pos = "bottom") => sec("legend", "Leyenda", [P.b("show", "Mostrar", true), P.s("position", "Posición", pos, POS4), P.n("fontSize", "Tamaño de texto", 11, 8, 24), P.c("color", "Color", INK)]);
const sAxis = (id, label, val, showT = false) => sec(id, label, [P.b("show", "Mostrar", true), P.n("fontSize", "Tamaño de texto", 11, 8, 24), P.c("color", "Color", INK),
  ...(val ? [P.n("start", "Inicio", "", null, null, "any"), P.n("end", "Fin", "", null, null, "any"), P.s("units", "Unidades de presentación", "auto", UNITS)] : []),
  P.b("showTitle", "Título", showT), P.x("titleText", "Texto del título", "")]);
const sGrid = () => sec("grid", "Líneas de cuadrícula", [P.b("show", "Mostrar", true), P.c("color", "Color", "#e8e6e4"), P.n("width", "Ancho", 1, 0.5, 4, 0.5)]);
const sLabels = (show = false, extra = []) => sec("labels", "Etiquetas de datos", [P.b("show", "Mostrar", show), P.n("fontSize", "Tamaño de texto", 11, 8, 24), P.c("color", "Color", DARK), ...extra]);
const sColors = (vary = true) => sec("colors", "Colores de datos", [P.s("palette", "Paleta", "default", PALNAMES), ...(vary ? [P.b("vary", "Color por punto (categoría)", false)] : [])], { dyn: true });
const sBars = () => sec("bars", "Barras", [P.n("gap", "Espacio entre categorías (%)", 25, 0, 80)]);
const sLines = () => sec("lines", "Líneas", [P.n("width", "Ancho de línea", 2, 1, 6, 0.5), P.s("markers", "Marcadores", "auto", [["auto", "Automático"], ["on", tr("Sí")], ["off", "No"]])]);
const sShade = (t) => sec("shade", "Sombrear área", [P.b("show", "Mostrar", t !== "line"), P.n("transparency", "Transparencia (%)", t === "line" ? 60 : t === "area" ? 78 : 45, 0, 100)]);
const sSeriesLabels = () => sec("serieslabels", "Etiquetas de serie", [P.b("show", "Mostrar", false), P.n("fontSize", "Tamaño de texto", 11, 8, 24)]);
const sLayout = (matrix) => sec("layout", "Presentación", [...(matrix ? [P.s("mode", "Diseño de filas", "auto", [["auto", "Automático"], ["compact", "Compacto"], ["tabular", "Tabular"]])] : [P.n("pad", "Relleno de fila", 0, 0, 30)]), P.b("wrap", "Ajustar texto", false)]);
const sTip = () => sec("tooltip", "Información sobre herramientas", [P.b("show", "Mostrar", true)]);
const sCallout = () => sec("callout", "Valor de llamada", [P.n("size", "Tamaño de texto (0 = automático)", 0, 0, 96), P.c("color", "Color", DARK), P.b("label", "Etiqueta de categoría", true), P.n("labelSize", "Tamaño de la etiqueta", 12, 8, 24), P.c("labelColor", "Color de la etiqueta", INK)]);
const sSmall = () => sec("small", "Múltiplos pequeños", [P.n("rows", "Filas", 2, 1, 6), P.n("cols", "Columnas", 2, 1, 6), P.b("titles", "Títulos de los paneles", true), P.n("titleSize", "Tamaño del título", 10, 8, 20), P.b("sameScale", "Escala común del eje", true)]);
const sZoom = () => sec("zoom", "Control deslizante de zoom", [P.b("show", "Mostrar", false), P.n("from", "Inicio (%)", 0, 0, 100), P.n("to", "Fin (%)", 100, 0, 100), P.c("color", "Color", "#2f80ed")]);
const sTotal = () => sec("total", "Total de etiquetas", [P.b("show", "Mostrar", false), P.n("fontSize", "Tamaño de texto", 11, 8, 24), P.c("color", "Color", DARK), P.b("bold", "Negrita", true)]);
const COLT = ["column", "stackcol", "pctcol", "bar", "stackbar", "pctbar"]; // columnas/barras: orden de secciones medido en Desktop 2.159
const sPlot = () => sec("plotarea", "Fondo de área de trazado", [P.b("show", "Mostrar", false), P.c("color", "Color", "#f3f2f1"), P.n("transparency", "Transparencia (%)", 0, 0, 100)]);
const sPresets = () => sec("presets", "Valores preestablecidos de estilo", [], { dis: "Estilos preestablecidos: aún no disponible" });
const sHdrIcons = () => sec("headicons", "Iconos de encabezado", [P.b("show", "Mostrar", true)]);
const sAlt = () => sec("alt", "Texto alternativo", [{ ...P.x("text", "Texto alternativo", ""), area: 1, ph: "Escriba la descripción que leerá el lector de pantalla al seleccionar el objeto visual" }]);
/* Mapa (burbujas), valores por defecto medidos en Desktop 2.160 (notes/41 §B): estilo Carretera (Aéreo, Oscuro, Claro, Escala de grises), «Mostrar etiquetas» activado,
   «Ampliar automáticamente» activado, botones de zoom y lazo desactivados, leyenda activada abajo a la izquierda. Coroplético y de formas: formato sin medir, comparten la sección. */
const POS_MAP = [["top", "Arriba"], ["bottom", "Abajo"], ["left", "Izquierda"], ["right", "Derecha"], ["topleft", "Superior izquierda"], ["topright", "Superior derecha"], ["bottomleft", "Inferior izquierda"], ["bottomright", "Inferior derecha"]];
const sMapCommon = () => [sec("mapopts", "Opciones de mapa", [P.s("style", "Estilo", "road", [["aerial", "Aéreo"], ["dark", "Oscuro"], ["light", "Claro"], ["gray", "Escala de grises"], ["road", "Carretera"]]), P.b("labels", "Mostrar etiquetas", true), P.b("borders", "Fronteras de países", true), P.c("borderColor", "Color de las fronteras", "#b9b7b5"), P.b("regions", "Divisiones de primer nivel", true), P.b("grid", "Cuadrícula de coordenadas", false)]),
  sec("mapctl", "Controles de mapa", [P.b("auto", "Ampliar automáticamente", true), P.b("zoom", "Botones de zoom", false), P.b("lasso", "Botón del lazo", false), P.b("pan", "Zoom y desplazamiento con ratón", true)]),
  sec("legend", "Leyenda", [P.b("show", "Mostrar", true), P.s("position", "Posición", "bottomleft", POS_MAP), P.n("fontSize", "Tamaño de texto", 11, 8, 24), P.c("color", "Color", INK)])];
const sTable = (label) => sec("tbl", label, [P.n("fontSize", "Tamaño de texto", 12, 8, 24), P.c("headerBg", "Fondo del encabezado", "#ffffff"), P.c("headerColor", "Color del encabezado", DARK), P.b("stripe", "Filas alternas", false), P.b("lines", "Líneas de cuadrícula", true), P.b("totals", "Totales", true), P.b("rowSub", "Subtotales de fila", true), P.b("colSub", "Subtotales de columnas", true), P.b("dataBars", "Barras de datos", false), P.c("barColor", "Color de las barras de datos", "#2f80ed"), P.b("spark", "Minigráficos (último campo de columnas = eje X)", false), P.c("sparkColor", "Color del minigráfico", "#1b3a8c")]);

function visualSections(t) {
  const hz = ["bar", "stackbar", "pctbar"].includes(t), pct = t === "pctbar" || t === "pctcol" || t === "pctarea";
  if (CARTESIAN.has(t)) {
    const lineish = ["line", "area", "stackarea", "pctarea", "combo", "combostack"].includes(t), combo = t === "combo" || t === "combostack";
    return [sLegend(), sAxis("xAxis", "Eje X", hz, true), sAxis("yAxis", "Eje Y", !hz, true), ...(combo || t === "line" || t === "area" ? [sAxis("y2Axis", "Eje Y secundario", true, true)] : []), ...(lineish && !combo ? [sShade(t), sSeriesLabels()] : []), sGrid(), sLabels(false, [P.s("position", "Posición", "auto", [["auto", "Automática"], ["outside", "Fuera"], ["inside", "Dentro"], ["center", "Centro"]])]),
      ...(hz || ["column", "stackcol", "pctcol", "combo", "combostack"].includes(t) ? [sBars()] : []), ...(lineish ? [sLines()] : []), sColors(!lineish || combo), ...(pct ? [] : [sNum()]), sTip(), sSmall(), sZoom(), ...(["stackcol", "stackbar", "stackarea", "combostack"].includes(t) ? [sTotal()] : []), sPlot()].map((s) => (pct && s.id === (hz ? "xAxis" : "yAxis") ? { ...s, props: s.props.filter((p) => p.k !== "units") } : s));
  }
  switch (t) {
    case "ribbon": return [sLegend(), sAxis("xAxis", "Eje X", false, true), sAxis("yAxis", "Eje Y", true, true), sGrid(), sLabels(), sColors(false), sNum(), sTip(), sSmall()];
    case "waterfall": return [sLegend(), sAxis("xAxis", "Eje X", false, true), sAxis("yAxis", "Eje Y", true, true), sGrid(), sLabels(false), sec("colors", "Colores de datos", [P.c("up", "Aumento", "#3da35d"), P.c("down", "Disminución", "#d64550"), P.c("total", "Total", "#2f80ed"), P.b("showTotal", "Mostrar total", true)]), sNum(), sTip()];
    case "funnel": return [sec("catlabels", "Etiquetas de categoría", [P.b("show", "Mostrar", true)]), sLabels(true, [P.b("conv", "Mostrar % del primero", true)]), sColors(), sNum(), sTip()];
    case "pie": case "donut":
      return [sLegend("right"), sec("labels", "Etiquetas de detalle", [P.b("show", "Mostrar", true), P.s("content", "Contenido", "valpct", [["val", "Valor"], ["pct", "Porcentaje del total"], ["cat", "Categoría"], ["catpct", "Categoría, porcentaje"], ["catval", "Categoría, valor"], ["valpct", "Valor, porcentaje"]]), P.s("position", "Posición", "outside", [["outside", "Fuera"], ["inside", "Dentro"]]), P.n("fontSize", "Tamaño de texto", 11, 8, 24), P.c("color", "Color", DARK)]),
        ...(t === "donut" ? [sec("slices", "Segmentos", [P.n("inner", "Radio interno (%)", 58, 10, 90)])] : []), sColors(false), sNum(), sTip()];
    case "treemap": return [sLegend("right"), sLabels(false), sColors(false), sNum(), sTip()];
    case "scatter": return [sLegend("right"), sAxis("xAxis", "Eje X", true, true), sAxis("yAxis", "Eje Y", true, true), sGrid(), sLabels(false), sec("bubbles", "Burbujas", [P.n("size", "Tamaño máximo", 18, 6, 40), P.n("opacity", "Opacidad (%)", 70, 10, 100)]), sColors(), sNum(), sTip()];
    case "gauge": return [sec("gauge", "Eje del medidor", [P.n("min", "Mínimo", "", null, null, "any"), P.n("max", "Máximo", "", null, null, "any"), P.n("target", "Destino fijo", "", null, null, "any")]), sec("colors", "Colores", [P.c("fill", "Relleno", "#2f80ed"), P.c("track", "Pista", "#e1dfdd"), P.c("targetColor", "Destino", DARK)]), sec("labels", "Etiquetas de datos", [P.b("show", "Mostrar", true), P.n("fontSize", "Tamaño de texto", 12, 8, 36), P.c("color", "Color", DARK)]), sNum(), sTip()];
    case "kpi": return [sec("kpi", "Indicador", [P.s("good", "Dirección buena", "high", [["high", "Alta es buena"], ["low", "Baja es buena"]]), P.b("trend", "Gráfico de tendencia", true), P.s("trendStyle", "Estilo del gráfico de tendencia", "area", [["area", "Área"], ["line", "Línea"], ["bars", "Columnas"]]), P.b("goal", "Mostrar objetivo", true), P.b("variance", "Mostrar variación respecto al objetivo", true), P.b("axisLbl", "Mostrar el eje de tendencia (primer y último valor)", false), P.c("goodColor", "Color bueno", "#3da35d"), P.c("badColor", "Color malo", "#d64550")]), sCallout(), sNum()];
    case "card": return [sCallout(), sNum()];
    case "multicard": return [sec("cards", "Tarjetas", [P.n("titleSize", "Tamaño del título", 14, 8, 32), P.n("labelSize", "Tamaño de la etiqueta", 11, 8, 24), P.n("valueSize", "Tamaño del valor", 14, 8, 32), P.c("color", "Color del valor", DARK)]), sCallout(), sNum()];
    case "table": return [sTable("Cuadrícula"), sLayout(false), sNum()];
    case "matrix": return [sTable("Cuadrícula"), sLayout(true), sNum()];
  case "slicer": return [sec("slicer", "Configuración del segmentador", [P.s("style", "Estilo", "list", [["list", "Lista"], ["dropdown", "Desplegable"], ["between", "Entre (intervalo)"], ["slider", "Control deslizante"], ["tiles", "Mosaicos"], ["input", "Entrada (cuadro de texto)"]]), P.s("orient", "Orientación", "v", [["v", "Vertical"], ["h", "Horizontal"]]), P.b("search", "Cuadro de búsqueda", false), P.b("single", "Selección única", false), P.b("selectAll", "Seleccionar todo", false), P.n("fontSize", "Tamaño de texto", 12, 8, 24), P.c("color", "Color", DARK)]),
    sec("slhdr", "Encabezado de segmentación", [P.b("show", "Mostrar", false), P.x("text", "Texto", ""), P.n("size", "Tamaño de texto", 12, 8, 36), P.c("color", "Color", DARK)]),
    sec("slhier", "Jerarquía", [P.n("indent", "Sangría de diseño escalonado (px)", 15, 0, 60)])];
    case "map": case "azuremap": case "arcgis": return [...sMapCommon(), sec("bubbles", "Burbujas", [P.s("scale", "Escala de rango", "auto", [["auto", "Automático"]]), P.n("size", "Tamaño máximo", 28, 6, 80), P.n("min", "Tamaño mínimo", 4, 1, 20), P.n("opacity", "Opacidad (%)", 65, 10, 100)]), sec("catlabels", "Etiquetas de categoría", [P.b("show", "Mostrar", false)]), sColors(), sNum(), sTip()];
    case "filledmap": case "shapemap": return [...sMapCommon(), sec("scale", "Colores de datos", [P.c("low", "Color del mínimo", "#d6e6fb"), P.c("mid", "Color del centro (divergente)", "#ffffff"), P.c("high", "Color del máximo", "#1b3a8c"), P.b("diverge", "Divergente", false), P.n("min", "Valor mínimo", "", null, null, "any"), P.n("max", "Valor máximo", "", null, null, "any")]), sec("labels", "Etiquetas de datos", [P.b("show", "Mostrar", false), P.n("fontSize", "Tamaño de texto", 9, 6, 18), P.c("color", "Color", DARK)]), sNum(), sTip()];
    case "keyinf": return [sec("kinf", "Influenciadores", [P.n("rows", "Máx. de influenciadores", 8, 3, 20), P.b("chart", "Gráfico del influenciador seleccionado", true), P.c("up", "Color de aumento", "#3da35d"), P.c("down", "Color de disminución", "#d64550"), P.n("fontSize", "Tamaño de texto", 12, 8, 24)]), sNum()];
    case "decomp": return [sec("tree", "Nodos", [P.n("max", "Máx. de nodos por nivel", 7, 3, 15), P.c("bar", "Color de la barra", "#2f80ed"), P.c("sel", "Color del nodo seleccionado", "#f2c811"), P.n("fontSize", "Tamaño de texto", 12, 8, 24), P.s("order", "Orden", "desc", [["desc", "Valor: descendente"], ["asc", "Valor: ascendente"]])]), sNum()];
    case "smart": return [sec("text", "Texto", [P.n("fontSize", "Tamaño de texto", 14, 8, 36), P.c("color", "Color", DARK), P.c("hi", "Color de los valores resaltados", "#1b3a8c"), P.b("bold", "Valores en negrita", true), P.b("trend", "Incluir tendencia", true)]), sNum()];
    case "qa": return [sec("qabox", "Cuadro de preguntas", [P.b("suggest", "Preguntas sugeridas", true), P.x("placeholder", "Texto de ayuda", tr("Haz una pregunta sobre tus datos")), P.n("fontSize", "Tamaño de texto", 13, 8, 24), P.c("color", "Color", DARK)]), sNum()];
    case "gantt": return [sec("schedule", "Barras de tareas", [P.c("fill", "Color", "#2f80ed")]), sTip()];
    case "goals": return [sec("goals", "Estado", [P.s("good", "Dirección buena", "high", [["high", "Alta es buena"], ["low", "Baja es buena"]]), P.n("risk", "Umbral de riesgo (% del objetivo)", 90, 0, 100), P.c("onTrack", "Color de En curso", "#3da35d"), P.c("atRisk", "Color de En riesgo", "#f2a60c"), P.c("behind", "Color de Retrasado", "#d64550"), P.n("fontSize", "Tamaño de texto", 12, 8, 24)]), sNum()];
    default: return [];
  }
}
const GENERAL = [
  sec("pos", "Propiedades", [P.n("x", "Posición X (columna)", 0, 0, 19), P.n("y", "Posición Y (fila)", 0, 0, 200), P.n("w", "Ancho (columnas)", 4, 2, 20), P.n("h", "Alto (filas)", 4, 2, 60), P.b("lockAspect", "Bloquear la relación de aspecto", false)], { st: "r" }),
  sec("title", "Título", [P.b("show", "Mostrar", true), { ...P.x("text", "Texto del título", ""), fx: "text" }, P.x("subtitle", "Subtítulo", ""), { ...P.c("color", "Color", "#3b3a39"), fx: "color" }, { ...P.c("bg", "Color de fondo", ""), fx: "bg" }, P.n("size", "Tamaño de texto", 12, 8, 32), P.b("bold", "Negrita", true), P.s("align", "Alineación", "left", [["left", "Izquierda"], ["center", "Centro"], ["right", "Derecha"]])]),
  sec("background", "Fondo",[P.b("show", "Mostrar", true), P.c("color", "Color", "#ffffff"), P.n("transparency", "Transparencia (%)", 0, 0, 100)]),
  sec("border", "Borde",[P.b("show", "Mostrar", true), P.c("color", "Color", "#e1dfdd"), P.n("radius", "Radio de esquina", 0, 0, 24)]),
  sec("shadow", "Sombra", [P.b("show", "Mostrar", false)]),
  sec("interactions", "Interacciones", [P.s("mode", "Al seleccionar en otro visual", "highlight", [["highlight", "Resaltar (si el visual lo admite)"], ["filter", "Filtrar"], ["none", "Ignorar"]])], { st: "o" }),
  sHdrIcons(), sAlt(), sTip(),
];
const gsec = (id) => GENERAL.find((s) => s.id === id);
/* orden medido en Desktop 2.159 (notes/32-panel-formato-medido.md). D = sección medida cuyo efecto aún no existe en Binam Data (cabecera gris, no abre) */
const fmtDis = (id, label) => sec(id, label, [], { dis: "Opción de Desktop aún no disponible en Binam Data" });
const fmtSub = (s, fid, label, keys, extra = {}) => ({ ...s, fid, label, props: s.props.filter((p) => keys.includes(p.k)), ...extra });
const lineFamily = (by, t) => {
  const lines = by("lines");
  return [sPresets(), by("xAxis"), by("yAxis"), ...(t === "stackarea" || t === "pctarea" ? [] : [by("y2Axis") || fmtDis("y2Axis", "Eje Y secundario")]), by("legend"), by("small"), by("grid"), by("zoom"),
    { ...fmtSub(lines, "lines", "Líneas", ["width"]), with: [by("colors")] }, by("shade") || fmtDis("shade", "Sombrear área"), fmtSub(lines, "markers", "Marcadores", ["markers"]),
    by("labels"), by("serieslabels") || fmtDis("serieslabels", "Etiquetas de serie"), ...(by("total") ? [by("total")] : []), by("plotarea")];
};
const MEASURED = {
  line: lineFamily, area: lineFamily, stackarea: lineFamily, pctarea: lineFamily,
  combo: (by, t) => [sPresets(), by("xAxis"), by("yAxis"), by("y2Axis"), by("legend"), by("small"), by("grid"), by("zoom"), { ...by("bars"), label: tr("Columnas"), with: [by("colors")] }, by("lines") ? fmtSub(by("lines"), "lines", "Líneas", ["width", "markers"]) : null, by("labels"), ...(by("total") ? [by("total")] : []), by("plotarea")].filter(Boolean),
  ribbon: (by) => [sPresets(), by("xAxis"), by("yAxis"), by("legend"), by("small"), by("grid"), fmtDis("zoom", "Control deslizante de zoom"), { ...fmtDis("bars", "Columnas") }, fmtDis("ribbons", "Cintas"), by("labels"), fmtDis("total", "Total de etiquetas"), fmtDis("plotarea", "Fondo de área de trazado")],
  waterfall: (by, t, v) => [sPresets(), by("xAxis"), by("yAxis"), by("legend"), by("grid"), { ...by("colors"), label: tr("Columnas"), props: by("colors").props.filter((p) => p.k !== "showTotal" || !v?.fields.breakdown?.length) }, fmtDis("breakdown", "Desglose"), by("labels"), fmtDis("plotarea", "Fondo de área de trazado")],
  funnel: (by) => [sPresets(), by("colors") && { ...by("colors"), label: tr("Colores") }, fmtSub(by("labels"), "labels", "Etiquetas de datos", ["show", "fontSize", "color"]), by("catlabels"), fmtSub(by("labels"), "conv", tr("Etiquetas de tasa de conversión"), ["conv"])].filter(Boolean),
  scatter: (by) => [sPresets(), by("xAxis"), by("yAxis"), by("legend"), by("grid"), by("zoom") || fmtDis("zoom", "Control deslizante de zoom"), { ...by("bubbles"), label: tr("Marcadores"), with: [by("colors")] }, { ...by("labels"), label: tr("Etiqueta de categoría") }, fmtDis("plotarea", "Fondo de área de trazado")],
  pie: (by, t) => [sPresets(), by("legend"), { ...(t === "donut" ? by("slices") : by("colors")), label: tr("Segmentos"), with: t === "donut" ? [by("colors")] : [] }, { ...by("labels"), label: tr("Etiquetas de detalles") }, fmtDis("rotation", "Rotación"), ...(t === "donut" ? [fmtDis("center", "Valor central")] : [])],
  treemap: (by) => [sPresets(), by("legend"), { ...by("colors"), label: tr("Colores") }, fmtDis("layout", "Presentación"), fmtSub(by("labels"), "labels", "Etiquetas de datos", ["show", "fontSize", "color"]), fmtDis("catlabels", "Etiquetas de categoría")],
  gauge: (by) => [sPresets(), by("gauge") && { ...by("gauge"), label: tr("Eje medidor") }, by("colors"), by("labels"), fmtDis("targetlabel", "Etiqueta objetivo"), fmtDis("callout", "Valor de globo")].filter(Boolean),
};
MEASURED.donut = MEASURED.pie;
/* KPI, tarjeta, tabla, matriz, segmentador y mapas: orden medido en Desktop 2.159 (notes/32); lo que no tiene efecto en Binam Data queda como cabecera gris */
const mapFam = (by, t) => [sPresets(), { ...by("mapopts"), label: tr("Configuración del mapa"), with: [by("mapctl")] }, by("legend"),
  t === "filledmap" || t === "shapemap" ? { ...by("scale"), label: tr("Colores"), with: [by("labels")] } : { ...by("bubbles"), label: tr("Burbujas"), with: [{ ...by("colors"), label: tr("Colores") }] }, ...(t === "filledmap" || t === "shapemap" ? [] : [by("catlabels")])];
MEASURED.map = MEASURED.azuremap = MEASURED.filledmap = MEASURED.shapemap = MEASURED.arcgis = mapFam;
MEASURED.kpi = (by) => [sPresets(), fmtSub(by("callout"), "callout", "Valor de globo", ["size", "color", "label", "labelSize", "labelColor"]), fmtSub(by("kpi"), "kicons", "Iconos", ["good", "goodColor", "badColor"]), fmtSub(by("kpi"), "ktrend", "Eje de tendencia", ["trend", "trendStyle", "axisLbl"]),
  fmtSub(by("kpi"), "kgoal", "Etiqueta objetivo", ["goal", "variance"]), fmtDis("kdate", "Fecha")];
MEASURED.card = (by) => [sPresets(), fmtDis("multicat", "Diseño de varias categorías"), fmtDis("catheader", "Encabezado de categoría"), fmtDis("multilayout", "Diseño de múltiples tarjetas"), fmtDis("cards", "Tarjetas"), { ...by("callout"), label: tr("Llamada") }, fmtDis("image", "Imagen"), fmtDis("reflayout", "Diseño de etiquetas de referencia"), fmtDis("reflabels", "Etiquetas de referencia"), fmtDis("trendchart", "Gráfico de Tendencias (versión preliminar)")];
MEASURED.multicard = (by, t, v) => [sPresets(), fmtDis("multicat", "Diseño de varias categorías"), fmtDis("catheader", "Encabezado de categoría"), sCardLayout(), by("cards"), v?.pbi?.visualType === "cardVisual" ? { ...by("callout"), label: tr("Llamada") } : fmtDis("callout", "Llamada"), fmtDis("image", "Imagen"), fmtDis("reflayout", "Diseño de etiquetas de referencia"), fmtDis("reflabels", "Etiquetas de referencia"), fmtDis("trendchart", "Gráfico de Tendencias (versión preliminar)")];
const sCardLayout = () => sec("cardlayout", "Diseño de múltiples tarjetas", [P.n("cellPadding", "Espaciado", 0, 0, 60), P.n("maxTiles", "Máximo de tarjetas", 12, 1, 100)]);
const sMatrixGrid = () => sec("matrixgrid", "Cuadrícula", [
  ...["Horizontal", "Vertical"].flatMap((axis) => [
    P.b("grid" + axis, tr("Cuadrícula ") + axis.toLowerCase(), axis === "Horizontal"),
    P.c("grid" + axis + "Color", "Color " + axis.toLowerCase(), "#e8e6e4"),
    P.n("grid" + axis + "Weight", "Grosor " + axis.toLowerCase(), 1, 0, 8),
  ]),
  P.n("rowPadding", "Relleno de fila", 0, 0, 30),
]);
const tblSub = (by, fid, label, keys) => fmtSub(by("tbl"), fid, label, keys);
MEASURED.table = (by) => [sPresets(), by("layout"), tblSub(by, "grid", "Cuadrícula", ["lines"]), tblSub(by, "values", "Valores", ["fontSize", "stripe"]), tblSub(by, "colhdr", "Encabezados de columna", ["headerBg", "headerColor"]), tblSub(by, "totals", "Totales", ["totals"]),
  fmtDis("specific", "Columna específica"), tblSub(by, "cells", tr("Elementos de celda"), ["dataBars", "barColor"]), fmtDis("urlicon", "Icono de URL"), fmtDis("imgsize", "Tamaño de la imagen"), tblSub(by, "spark", "Minigráficos", ["spark", "sparkColor"]), fmtDis("a11y", "Accesibilidad")];
MEASURED.matrix = (by) => [sPresets(), by("layout"), sMatrixGrid(), fmtDis("blankrows", "Filas en blanco"), tblSub(by, "values", "Valores", ["fontSize", "stripe"]), tblSub(by, "colhdr", "Encabezados de columna", ["headerBg", "headerColor"]), fmtDis("rowhdr", "Encabezados de fila"),
  tblSub(by, "colsub", "Subtotales de columnas", ["colSub"]), tblSub(by, "rowsub", "Subtotales de fila", ["rowSub"]), fmtDis("colgt", "Total general de columna"), tblSub(by, "rowgt", tr("Total general de fila"), ["totals"]), fmtDis("specific", "Columna específica"), tblSub(by, "cells", tr("Elementos de celda"), ["dataBars", "barColor"]),
  fmtDis("urlicon", "Icono de URL"), fmtDis("imgsize", "Tamaño de la imagen"), tblSub(by, "spark", "Minigráficos", ["spark", "sparkColor"])];
/* Estilos medidos en Desktop 2.159 (notes/33 §5): campo de fecha = 9 estilos (nace «Selector de fecha»); 2 o más campos (jerarquía) = solo Lista vertical y Menú desplegable + sección Jerarquía (sangría 15 px). Texto y número: no medido, se conservan los estilos propios. */
const SL_DATE = [["list", "Lista vertical"], ["tiles", "Mosaico"], ["between", "Entre"], ["before", "Anterior a"], ["after", "Posterior a"], ["dropdown", "Menú desplegable"], ["relDate", "Fecha relativa"], ["relTime", "Hora relativa"], ["datepicker", "Selector de fecha"]];
const SL_HIER = [["list", "Lista vertical"], ["dropdown", "Menú desplegable"]];
const SL_OTHER = [["list", "Lista vertical"], ["tiles", "Mosaico"], ["between", "Entre"], ["dropdown", "Menú desplegable"], ["slider", "Control deslizante"], ["input", "Entrada (cuadro de texto)"]];
const slHier = (v) => !!v && (v.fields.groups || []).length >= 2;
const slIsDate = (v) => { const g = v && v.fields.groups && v.fields.groups[0]; return !!g && !slHier(v) && g.column != null && colType(g.table, g.column) === "date"; };
MEASURED.slicer = (by, t, v) => { const b = by("slicer"), o = slHier(v) ? SL_HIER : slIsDate(v) ? SL_DATE : SL_OTHER, style = fo(v, "slicer", "style"), only = { tiles: ["style", "single"], list: null, dropdown: ["style", "single", "selectAll"] }[style], props = b.props.filter((p) => !["fontSize", "color"].includes(p.k) && (only === null || (only || ["style"]).includes(p.k))).map((p) => (p.k === "style" ? { ...p, o } : p));
  return [sPresets(), { ...b, label: tr("Configuración de la segmentación"), props }, by("slhdr"),
    fmtSub(b, "slvalues", "Valores", ["fontSize", "color"]), ...(slHier(v) ? [by("slhier")] : []), fmtDis("slicon", "Icono de selección")]; };
/* R149 y R150 (Desktop 2.161): secciones de cada visual con Formato propio; las que Binam Data no dibuja quedan en gris */
const disList = (id, labels) => labels.map((l, i) => fmtDis(id + i, l));
for (const [t, own, labels] of [
  ["keyinf", "kinf", [tr("Análisis"), tr("Colores visuales de burbuja"), tr("Gráfico")]],
  ["decomp", "tree", [tr("Análisis"), "Árbol", "Barras", "Etiquetas de categoría", "Valores", "Encabezados", "Formato condicional"]],
  ["goals", "goals", [tr("Cuadro de mandos conectado"), tr("Tarjeta de resultados"), "Encabezado", "Encabezados de columna", "Goals", tr("Panel de detalles")]],
  ["gantt", "schedule", ["Presentación", "Eje", "Columnas", "Filas", "Jerarquía", tr("Línea de referencia")]],
  ["paginated", null, [tr("Barra de herramientas"), "Exportar", tr("Aplicar filtros de forma automática")]],
  ["automate", null, ["Button text", "Fill"]],
]) MEASURED[t] = (by) => [...(own ? [by(own)] : []), ...disList(t, labels)];
const SL_NEW = { // [secciones, la que aloja tamaño y color del texto]
  advancedSlicerVisual: [[tr("Diseño con varios botones"), "Llamada", "Imagen", "Icono de selección", "Botones", "Buscar", tr("Mostrar primero los seleccionados")], "Llamada"],
  listSlicer: [["Presentación", "Llamada", "Imagen", "Icono de selección", "Elementos", "Buscar", tr("Mostrar primero los seleccionados"), "Menú desplegable", tr("Botón desplegable"), tr("Selección de la selección"), tr("Cuadro de selección")], "Elementos"],
  textSlicer: [["Filtros", tr("Operador de filtro"), tr("Botón para aplicar"), tr("Cuadro de entrada")], tr("Cuadro de entrada")],
};
SL_NEW.listSlicerVisual = SL_NEW.listSlicer;
const slClassic = MEASURED.slicer;
MEASURED.slicer = (by, t, v) => {
  const own = SL_NEW[v?.pbi?.visualType], out = slClassic(by, t, v);
  if (!own) return out;
  const [labels, host] = own;
  return [out[0], out[1], ...labels.map((l, i) => (l === host ? fmtSub(by("slicer"), "slvalues", l, ["fontSize", "color"]) : fmtDis("slnew" + i, l)))];
};
/* pestaña «Objeto visual»: columnas/barras con el orden medido; el resto conserva su orden propio (por medir) sin número ni tooltip, que van a «General» */
function fmtVisual(t, v) {
  if (t.startsWith("custom:")) return CustomVisual.format(v);
  const raw = visualSections(t), by = (id) => raw.find((s) => s.id === id);
  if (MEASURED[t]) return MEASURED[t](by, t, v);
  if (!COLT.includes(t)) return raw.filter((s) => s.id !== "numbers" && s.id !== "tooltip");
  const lab = by("labels"), tot = by("total");
  return [sPresets(), by("xAxis"), by("yAxis"), by("legend"), by("small"), by("grid"), by("zoom"),
    { ...by("bars"), label: ["bar", "stackbar", "pctbar"].includes(t) ? "Barras" : "Columnas", with: [by("colors")] },
    lab, ...(tot ? [tot] : []), by("plotarea")];
}
/* pestaña «General»: lista común de Desktop 2.159 */
function fmtGeneral(t) {
  const num = visualSections(t).find((s) => s.id === "numbers");
  return [{ ...gsec("pos"), with: [gsec("interactions")] }, gsec("title"), fmtDis("actionbuttons", "Botones de acción"), { ...sec("effects", "Efectos", []), with: [gsec("background"), gsec("border"), gsec("shadow")] },
    num ? { ...num, label: tr("Formato de datos") } : sec("dataformat", "Formato de datos", [], { dis: tr("Este visual no tiene formato de datos") }), gsec("headicons"), gsec("tooltip"), gsec("alt")];
}
const LST = [["solid", "Continuo"], ["dashed", "Discontinuo"], ["dotted", "Punteado"]];
const ANALYTICS = [
  ["a_const", tr("Línea constante"), [P.b("show", "Mostrar", false), P.n("value", "Valor", "", null, null, "any"), P.c("color", "Color", "#d64550"), P.s("style", "Estilo", "dashed", [["solid", "Continuo"], ["dashed", "Discontinuo"], ["dotted", "Punteado"]]), P.n("width", "Ancho", 1.5, 0.5, 4, 0.5), P.b("label", "Etiqueta de datos", true)]],
  ["a_min", "Mínimo", [P.b("show", "Mostrar", false), P.c("color", "Color", "#7b3fa0"), P.s("style", "Estilo", "dotted", [["solid", "Continuo"], ["dashed", "Discontinuo"], ["dotted", "Punteado"]]), P.b("label", "Etiqueta de datos", true)]],
  ["a_max", "Máximo", [P.b("show", "Mostrar", false), P.c("color", "Color", "#27ae9a"), P.s("style", "Estilo", "dotted", [["solid", "Continuo"], ["dashed", "Discontinuo"], ["dotted", "Punteado"]]), P.b("label", "Etiqueta de datos", true)]],
  ["a_avg", "Promedio", [P.b("show", "Mostrar", false), P.c("color", "Color", "#c08a00"), P.s("style", "Estilo", "dashed", [["solid", "Continuo"], ["dashed", "Discontinuo"], ["dotted", "Punteado"]]), P.n("width", "Ancho", 1.5, 0.5, 4, 0.5), P.b("label", "Etiqueta de datos", true)]],
  ["a_med", "Mediana", [P.b("show", "Mostrar", false), P.c("color", "Color", "#0f6cbd"), P.s("style", "Estilo", "dashed", [["solid", "Continuo"], ["dashed", "Discontinuo"], ["dotted", "Punteado"]]), P.b("label", "Etiqueta de datos", true)]],
  ["a_pct", tr("Línea de percentil"), [P.b("show", "Mostrar", false), P.n("p", "Percentil", 90, 0, 100), P.c("color", "Color", "#a4262c"), P.s("style", "Estilo", "dashed", LST), P.b("label", "Etiqueta de datos", true)]],
  ["a_trend", tr("Línea de tendencia"), [P.b("show", "Mostrar", false), P.c("color", "Color", "#6b6b6b"), P.s("style", "Estilo", "solid", LST), P.n("width", "Ancho", 1.5, 0.5, 4, 0.5), P.b("label", "Etiqueta de datos (pendiente)", true)]],
  ["a_fc", tr("Previsión"), [P.b("show", "Mostrar", false), P.n("points", "Longitud de la previsión (puntos)", 3, 1, 24), P.n("conf", "Intervalo de confianza (%)", 95, 50, 99), P.c("color", "Color", "#7b3fa0"), P.n("opacity", "Transparencia de la banda (%)", 70, 0, 100)]],
  ["a_err", tr("Barras de error"), [P.b("show", "Mostrar", false), P.s("mode", "Tipo", "pct", [["pct", "Porcentaje"], ["abs", "Valor fijo"], ["sd", "Desviación estándar"]]), P.n("value", "Valor", 10, 0, null, "any"), P.c("color", "Color", "#3b3a39"), P.n("width", "Ancho", 1.2, 0.5, 4, 0.5)]],
  ["a_anom", tr("Buscar anomalías"), [P.b("show", "Mostrar", false), P.n("sens", "Sensibilidad (desviaciones estándar)", 2, 1, 4, 0.1), P.c("color", "Color", "#d64550")]],
].map(([id, l, p]) => sec(id, l, p));
const SCAT_AN = ["a_avg", "a_med", "a_trend"];
const ANALYTICS_SC = [...ANALYTICS.filter((s) => SCAT_AN.includes(s.id)), sec("a_sym", "Sombreado de simetría", [P.b("show", "Mostrar", false), P.c("color", "Color", "#2f80ed"), P.n("opacity", "Opacidad (%)", 12, 0, 60), P.b("line", "Línea de simetría (x = y)", true)])];
/* análisis que cada gráfico dibuja: en apilados y 100 % los estadísticos por serie no caen sobre el eje, así que solo queda la línea constante */
const AN_STAT = ["a_const", "a_min", "a_max", "a_avg", "a_med", "a_pct", "a_err"];
const AN_BY = { line: null, area: null, column: [...AN_STAT, "a_trend"], combo: [...AN_STAT, "a_trend"], bar: AN_STAT };
const analyticsSections = (t) => (CARTESIAN.has(t) ? ANALYTICS.filter((s) => (AN_BY[t] === undefined ? s.id === "a_const" : !AN_BY[t] || AN_BY[t].includes(s.id))) : t === "scatter" ? ANALYTICS_SC : []);

const DEFS = {};
function defaultsOf(t) {
  if (DEFS[t]) return DEFS[t];
  const o = {};
  for (const s of [...visualSections(t), ...GENERAL, ...(CARTESIAN.has(t) ? ANALYTICS : analyticsSections(t))]) if (!s.st) o[s.id] = Object.fromEntries(s.props.map((p) => [p.k, p.d]));
  return (DEFS[t] = o);
}
/* format value with schema default */
/* ThemeDataColor de PBIR/Layout (selector de color de Desktop): ColorId 0 = blanco, 1 = negro, 2..9 = dataColors 1..8 del tema del informe;
   Percent > 0 aclara hacia el blanco, < 0 oscurece hacia el negro (en fracción: 0.4 = 40 %; el Layout legado lo guarda así). */
function pbiThemeColor(id, percent) {
  let list = [];
  try { list = JSON.parse(S.report?.pbi?.theme?.text || "{}").dataColors || []; } catch { list = []; }
  if (!list.length) list = themeColors() || [];
  const base = id === 0 ? "#FFFFFF" : id === 1 ? "#000000" : list[id - 2];
  const m = /^#?([0-9a-f]{6})$/i.exec(base || "");
  if (!m) return undefined;
  const n = parseInt(m[1], 16), k = Math.max(-1, Math.min(1, Number(percent) || 0));
  const mix = (c) => Math.round(k >= 0 ? c + (255 - c) * k : c * (1 + k)).toString(16).padStart(2, "0");
  return "#" + mix(n >> 16) + mix((n >> 8) & 255) + mix(n & 255);
}
function pbiLiteral(value) {
  const theme = value?.expr?.ThemeDataColor;
  if (theme && typeof theme.ColorId === "number") return pbiThemeColor(theme.ColorId, theme.Percent);
  if (value?.solid) {
    const color = pbiLiteral(value.solid.color);
    return typeof color === "string" && /^#[\da-f]{3,8}$/i.test(color) ? color : undefined;
  }
  const raw = value?.expr?.Literal?.Value;
  if (typeof raw !== "string") return undefined;
  if (raw.startsWith("'") && raw.endsWith("'")) return raw.slice(1, -1).replace(/''/g, "'");
  if (raw === "true" || raw === "false") return raw === "true";
  return /^-?\d+(?:\.\d+)?[DML]?$/i.test(raw) ? parseFloat(raw) : undefined;
}
function pbiProps(v, name, container = false, state = "default") {
  const rows = v.pbi?.[container ? "container" : "objects"]?.[name];
  if (!Array.isArray(rows)) return undefined;
  // Desktop guarda el estado por defecto en varias filas (una sin selector con «show» y otra con selector {id:"default"} con el resto): se combinan y manda la del selector
  const hit = rows.filter((r) => r?.selector?.id === state || (r && !r.selector && state === "default"));
  if (hit.length < 2) return hit[0]?.properties;
  return Object.assign({}, ...hit.sort((a, b) => (a.selector ? 1 : 0) - (b.selector ? 1 : 0)).map((r) => r.properties));
}
// muestra F guarda cardVisual sin objetos y Desktop muestra el valor encima de la categoría.
const pbiCardLayout = (v) => v.pbi?.visualType === "cardVisual" && (v.type === "multicard" ||
  ["value", "calloutValue", "label", "accentBar", "fillCustom", "outline", "shapeCustomRectangle", "padding", "cardImage", "image", "referenceLabel", "divider"]
    .some((name) => !!pbiProps(v, name)));
const pbiFontPx = (points) => typeof points === "number" ? Math.round(points * 4 / 3) : undefined;
const importedThemes = new WeakMap();
const reportBaseTheme = (report) => report && report.theme == null ? report.pbi?.baseThemeDefaults : undefined;
const fluentReport = () => /^Fluent2(?:-|$)/i.test(S.report?.pbi?.baseTheme?.name ?? "");
function pbiThemeSection(key) {
  const report = S.report, active = report?.themeCustom;
  if (active?.json?.[key]) return active.json[key];
  const saved = report?.pbi?.theme;
  const base = reportBaseTheme(report)?.[key];
  if (typeof saved?.text !== "string" || !active || active.n !== saved.mapped?.n) return base;
  if (!importedThemes.has(saved)) {
    try { importedThemes.set(saved, JSON.parse(saved.text.replace(/^\uFEFF/, ""))); }
    catch { importedThemes.set(saved, undefined); }
  }
  return importedThemes.get(saved)?.[key] ?? base;
}
function pbiSetting(v, object, key, container = false, state = "default") {
  const value = pbiLiteral(pbiProps(v, object, container, state)?.[key]);
  if (value !== undefined || !v.pbi?.visualType) return value;
  const styles = pbiThemeSection("visualStyles");
  for (const name of [v.pbi.visualType, "*"]) {
    const rows = styles?.[name]?.["*"]?.[object];
    const themed = Array.isArray(rows) ? rows.find((r) => r?.$id === state || (r && !r.$id && state === "default"))?.[key] : undefined;
    if (themed?.solid) {
      const color = themed.solid.color;
      if (typeof color === "string" && /^#[\da-f]{3,8}$/i.test(color)) return color;
    } else if (["number", "boolean", "string"].includes(typeof themed)) return themed;
  }
  return undefined;
}
function pbiFontFamily(value) {
  return typeof value === "string" ? value
    .replace(/\b(?:wf_standard-font|wf_segoe-ui)_light\b/gi, '"Segoe UI Light"')
    .replace(/\b(?:wf_standard-font|wf_segoe-ui)\b/gi, '"Segoe UI"') : undefined;
}
function pbiFormat(v, section, key) {
  if (!v.pbi?.visualType) return undefined;
  if (section === "headicons" && key === "show") return pbiSetting(v, "visualHeader", "show", true);
  const get = (obj, name) => pbiSetting(v, obj, name);
  if (section === "small" && ["rows", "cols"].includes(key)) {
    const count = get("smallMultiplesLayout", key === "rows" ? "rowCount" : "columnCount");
    if (Number.isInteger(count) && count > 0) return Math.min(count, 20);
  }
  if (section === "tooltip") {
    const setting = (name) => pbiSetting(v, "visualTooltip", name, true);
    if (key === "show") return setting("show");
    if (key === "page" && setting("type") === "ReportPage") {
      const section = setting("section");
      return section && S.report?.pages.find((p) => p.pbi?.name === section || p.id === section)?.id;
    }
  }
  if (section === "slicer") {
    if (key === "style") {
      if (v.pbi.visualType === "textSlicer") return "input";
      const mode = String(get("data", "mode") || "").toLowerCase();
      const modes = { basic: "list", list: "list", dropdown: "dropdown", between: "between", tile: "tiles", tiles: "tiles", slider: "slider", before: "before", after: "after", relativedate: "relDate", relativetime: "relTime" };
      return Object.hasOwn(modes, mode) ? modes[mode] : v.pbi.visualType === "advancedSlicerVisual" ? "tiles" : undefined;
    }
    if (key === "single") return get("selection", "singleSelect");
    if (key === "selectAll") return get("selection", "selectAllCheckboxEnabled");
    if (key === "fontSize") return pbiFontPx(get("items", "textSize") ?? get("text", "fontSize"));
    if (key === "color") return get("items", "fontColor") ?? get("text", "fontColor");
  }
  if (section === "slhdr") {
    if (key === "size") return pbiFontPx(get("header", "textSize"));
    return get("header", key === "color" ? "fontColor" : key);
  }
  if (section === "gauge") return get("axis", key);
  // Desktop guarda cada línea de referencia con un selector propio ({id:"1"}), que pbiProps no mira
  if (section === "a_const") {
    const name = { color: "lineColor", label: "dataLabelShow" }[key] || key;
    return pbiLiteral(v.pbi.objects?.y1AxisReferenceLine?.[0]?.properties?.[name]) ?? get("y1AxisReferenceLine", name);
  }
  if (section === "bars" && key === "gap") return get("categoryAxis", "innerPadding");
  if (section === "catlabels" && key === "show" && v.type === "funnel") return get("categoryAxis", "show");
  if (section === "tree" && key === "max") return get("tree", "effectiveBarsPerLevel");
  if (section === "cardlayout") return get("layout", key);
  if (section === "matrixgrid") return get("grid", key);
  if (section === "tbl") {
    if (key === "rowSub") return get("subTotals", "rowSubtotals");
    if (key === "colSub") return get("subTotals", "columnSubtotals");
    if (key === "fontSize") return pbiFontPx(get("values", "fontSize"));
    if (key === "headerBg") return get("columnHeaders", "backColor");
    if (key === "headerColor") return get("columnHeaders", "fontColor");
  }
  if (section === "callout") {
    const keys = { size: ["value", "fontSize"], color: ["value", "fontColor"], label: ["label", "show"], labelSize: ["label", "fontSize"], labelColor: ["label", "fontColor"] };
    const value = keys[key] && get(...keys[key]);
    return key === "size" || key === "labelSize" ? pbiFontPx(value) : value;
  }
  const axis = { xAxis: "categoryAxis", yAxis: "valueAxis", y2Axis: "secondaryValueAxis" }[section];
  if (axis) {
    const object = ["bar", "stackbar", "pctbar"].includes(v.type) && section !== "y2Axis" ? (section === "xAxis" ? "valueAxis" : "categoryAxis") : axis;
    const keys = { showTitle: "showAxisTitle", color: "labelColor", titleText: "titleText", titleColor: "titleColor", units: "labelDisplayUnits", decimals: "labelPrecision" };
    if (key === "fontSize") return pbiFontPx(get(object, "fontSize"));
    return get(object, keys[key] || key);
  }
  if (section === "labels" || section === "legend") {
    if (section === "labels" && key === "position" && v.type === "stackbar" && v.pbi.visualType === "barChart") {
      const pos = String(get("labels", "labelPosition") || "").toLowerCase();
      return { outsideend: "outside", insideend: "inside", insidecenter: "center" }[pos] ?? "outside";
    }
    if (section === "labels" && key === "content") {
      // Sin labelStyle guardado, un anillo importado muestra «valor (porcentaje)» (medido en Desktop 2.160 sobre muestra A: «42 (23.2%)»)
      return { "percent of total": "pct", "data value": "val", category: "cat", "category, data value": "catval", both: "catval", "category, percent of total": "catpct", "data value, percent of total": "valpct" }[String(get("labels", "labelStyle")).toLowerCase()] ?? (v.type === "donut" ? "valpct" : undefined);
    }
    if (key === "color") return get(section, "labelColor") ?? get(section, "color");
    if (key === "fontSize") return pbiFontPx(get(section, "fontSize"));
    return get(section, { units: "labelDisplayUnits", decimals: "labelPrecision" }[key] || key);
  }
  if (section === "lines" && key === "width") return get("lineStyles", "strokeWidth");
  if (section === "grid") {
    const keys = { color: "gridlineColor", style: "gridlineStyle", show: "gridlineShow" };
    return keys[key] && get("valueAxis", keys[key]);
  }
  if (section === "border") return pbiSetting(v, "border", key, true);
  if (section === "background" && ["button", "navigator", "shape"].includes(v.type)) {
    return pbiLiteral(pbiProps(v, "background", true)?.[key]) ?? (key === "show" ? false : undefined);
  }
  if (section === "tbl") {
    const importedTable = v.pbi?.visualType === "tableEx";
    if (key === "headerBg") return get("columnHeaders", "backColor") ?? (importedTable ? "#E2E8F0" : undefined);
    if (key === "headerColor") return get("columnHeaders", "fontColor");
    if (key === "fontSize") return pbiFontPx(get("values", "fontSize"));
    if (key === "fontFamily") return get("values", "fontFamily");
    if (key === "stripe" && (importedTable || get("values", "backColorSecondary"))) return true;
    if (key === "rowAlt") return get("values", "backColorSecondary");
  }
  return undefined;
}
function fo(v, s, k) {
  const o = v.format && v.format[s];
  if (o && o[k] !== undefined) return o[k];
  const imported = pbiFormat(v, s, k);
  if (imported !== undefined) return imported;
  if (s === "slhdr" && k === "show") { const t = v.pbi?.visualType; return t === "slicer" || ((!t || t === "advancedSlicerVisual") && !vtitle(v) && !(t && v.format?.title?.show === false)); } // sin título propio, Desktop encabeza con el nombre del campo
  if (k === "show" && s === "legend" && v.type === "treemap") return false; // Desktop no la dibuja por defecto (notes/68 R135): el interruptor dice lo mismo
  if (v.pbi?.visualType && k === "show" && (s === "border" || s === "shadow")) return false; // Desktop no los dibuja si el informe no los activa
  if (v.pbi?.visualType && S.report?.pbi?.legacyLayout && !S.report.pbi.legacyLayout.baseTheme) {
    if (k === "show" && ["background", "border", "shadow"].includes(s)) return false;
    if (s === "title" && k === "bold") return false;
    if (s === "title" && k === "color") return "#666666";
    if (s === "border" && k === "radius") return 0;
  }
  if (k === "show" && (s === "background" && pbiCardLayout(v) || ["background", "border"].includes(s) && v.pbi?.visualType === "advancedSlicerVisual")) return false; // Desktop los deja sin fondo propio: el interruptor debe decir lo mismo
  const d = defaultsOf(v.type)[s];
  const extra = s === "cardlayout" ? sCardLayout() : s === "matrixgrid" ? sMatrixGrid() : null;
  return d ? d[k] : extra?.props.find((p) => p.k === k)?.d;
}
function webUrl(target) {
  if (typeof target !== "string" || !/^https?:\/\//i.test(target.trim())) return null;
  try { return new URL(target.trim()).href; } catch { return null; }
}
const crossMode = (v) => { const src = S.cross && S.cross.page === S.page && page().visuals.find((x) => x.id === S.cross.vid); return (src && src.interactions && src.interactions.to && src.interactions.to[v.id]) || (v.interactions && v.interactions.mode) || (S.report.queryReduction ? "none" : "highlight"); };
const hlOn = (v) => HL_TYPES.has(v.type) && !(v.type === "waterfall" && v.fields.breakdown?.length) && crossMode(v) === "highlight";

/* make a (possibly legacy) visual follow the contract; idempotent */
function norm(v) {
  const f = (v.fields = v.fields || {});
  for (const k of ["groups", "series", "values"]) f[k] = f[k] || [];
  for (const [k] of wellsOf(v.type, v)) f[k] = f[k] || [];
  cardShape(v);
  const fm = (v.format = v.format && typeof v.format === "object" ? v.format : {});
  if (typeof fm.labels === "boolean") fm.labels = { show: fm.labels };
  if (typeof fm.palette === "string") { fm.colors = { ...fm.colors, palette: fm.palette }; delete fm.palette; }
  if (typeof fm.num === "string") { fm.numbers = { ...fm.numbers, num: fm.num }; delete fm.num; }
  if (v.title != null) { if (fm.title?.text == null) fm.title = { ...fm.title, text: v.title }; delete v.title; }
  if (!Array.isArray(v.filters)) v.filters = [];
  if (!v.interactions || typeof v.interactions !== "object") v.interactions = {};
  if (v.type === "button" && v.pbi?.visualType === "actionButton" && !v.action) {
    const link = pbiProps(v, "visualLink", true);
    const actions = { Back: "back", PageNavigation: "page", Bookmark: "bookmark", WebUrl: "url", ClearAllSlicers: "clear", ApplyAllSlicers: "applyall" };
    const rawType = pbiLiteral(link?.type);
    const type = Object.hasOwn(actions, rawType) ? actions[rawType] : undefined;
    if (type && pbiLiteral(link.show) !== false) {
      const raw = pbiLiteral(link[{ page: "navigationSection", bookmark: "bookmark", url: "webUrl" }[type]]);
      const items = type === "page" ? S.report?.pages : type === "bookmark" ? S.report?.bookmarks : undefined;
      const target = items?.find((item) => item.id === raw || item.pbi?.name === raw)?.id ?? raw;
      v.action = { type, target };
    }
  }
  // jerarquía importada con varios niveles activos: Desktop la abre expandida hasta el último
  if (!v.drill && v.pbi?.visualType && f.groups.length > 1 && CARTESIAN.has(v.type)) {
    const last = f.groups.findLastIndex((x) => x.pbi?.active === true || x.pbi?.proj?.active === true);
    if (last > 0) v.drill = { level: last, path: [], mode: false, exp: true };
  }
  if (v.type === "scatter" && f.values.length && !(f.x && f.x.length)) { f.x = f.values.slice(0, 1); f.y = f.values.slice(1, 2); f.size = f.values.slice(2, 3); f.values = []; }
  return v;
}
const vtitle = (v) => { const t = fo(norm(v), "title", "text"); return !t || t === "Nuevo visual" ? "" : t; }; // «Nuevo visual»: marcador que guardaban las versiones anteriores
/** Nombre del visual en listas y paneles: su título, el automático o el tipo. */
const vname = (v) => { const a = autoTitle(v); return vtitle(v) || [a.title, a.by].filter(Boolean).join(" ") || (v.type === "textbox" ? "Cuadro de texto" : TD[v.type]?.label) || v.type; };
function setTitle(v, t) { norm(v); v.format.title = { ...v.format.title, text: t }; }
const ser = (v) => (v.fields.series = v.fields.series || []);

/** Color propio de una categoría guardado por Desktop (`dataPoint` con `selector.data`): manda aunque haya una sola serie. */
function pointColor(v, name) {
  for (const point of v.pbi?.objects?.dataPoint || []) {
    const lit = point?.selector?.data?.[0]?.scopeId?.Comparison?.Right?.Literal;
    if (!lit || String(pbiLiteral({ expr: { Literal: lit } })) !== String(name)) continue;
    const fill = pbiLiteral(point.properties?.fill);
    if (typeof fill === "string" && /^#[\da-f]{6}$/i.test(fill)) return fill;
  }
  return undefined;
}
function color(v, i, name) {
  const bn = v.format && v.format.colors && v.format.colors.byName;
  if (name != null && bn && bn[name]) return bn[name];
  const points = v.pbi?.objects?.dataPoint;
  if (Array.isArray(points)) {
    // color por categoría (selector.data[].scopeId.Comparison = columna igual a un literal) o por serie (selector.metadata)
    const byCategory = (point) => { const lit = point?.selector?.data?.[0]?.scopeId?.Comparison?.Right?.Literal; return lit && name != null && String(pbiLiteral({ expr: { Literal: lit } })) === String(name); };
    const match = points.find((point) => byCategory(point) || (typeof point?.selector?.metadata === "string" &&
      (point.selector.metadata === name || point.selector.metadata.endsWith("." + name))));
    const fill = pbiLiteral(match?.properties?.fill ?? match?.properties?.defaultColor ?? pbiProps(v, "dataPoint")?.defaultColor ?? pbiProps(v, "dataPoint")?.fill);
    if (typeof fill === "string" && /^#[\da-f]{6}$/i.test(fill)) return fill;
  }
  const pal = fo(v, "colors", "palette");
  if (!pal || pal === "default") { const tc = themeColors(); if (tc) return tc[i % tc.length]; } // «Predeterminada» = colores de datos del tema del informe
  return (PALETTES[pal] || PALETTES.default)[i % 8];
}
// colores de datos del tema activo (null con el tema Predeterminado: se conserva la paleta propia, de 8 colores)
// temas heredados que el Layout solo nombra (`theme: "Concourse"`); colores medidos en Desktop con la muestra Retail (notes/68 R59)
const LEGACY_THEMES = { Concourse: ["#2DA2BF", "#DA1F28", "#EB641B", "#39639D", "#474B78", "#7D3C4A", "#2D5DBF", "#DA6E1F", "#EBC61B"] };
function themeColors() {
  const r = typeof S !== "undefined" && S.report; if (!r) return null;
  const t = r.themeCustom || (r.theme ? (window.THEMES_UI || [])[r.theme] : null);
  const c = t ? (t.all || t.c) : reportBaseTheme(r)?.dataColors?.filter?.((color) => /^#[\da-f]{6}$/i.test(color));
  const legacy = r.pbi?.legacyLayout;
  if (!t && legacy && !legacy.baseTheme && !legacy.customTheme && r.theme == null)
    return LEGACY_THEMES[legacy.theme] || ["#01B8AA", "#374649", "#FD625E", "#F2C80F", "#5F6B6D", "#8AD4EB", "#FE9666", "#A66999"];
  if (c && c.length) return c;
  // tema base CYxx declarado sin sus colores (así escribe Binam Data el .pbix): los de Desktop (notes/68 R156)
  return !t && /^CY\d\d/.test(r.pbi?.baseTheme?.name ?? legacy?.baseTheme?.name ?? "") ? CY_COLORS : null;
}
const CY_COLORS = ["#118DFF", "#12239E", "#E66C37", "#6B007B", "#E044A7", "#744EC2", "#D9B300", "#D64550"];
const hexA = (hex, a) => { const m = /^#?([0-9a-f]{6})$/i.exec(hex || ""); if (!m) return hex; const n = parseInt(m[1], 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
const inkOn = (hex) => { const m = /^#?([0-9a-f]{6})$/i.exec(hex || ""); if (!m) return DARK; const n = parseInt(m[1], 16); return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 150 ? DARK : "#ffffff"; };

/* format string of a model field (Propiedades > Formato): measure by name, column through "Suma de X" style labels */
function modelFmtString(label, field) {
  const mt = typeof S !== "undefined" && S.model && S.model.meta; if (!mt || (!label && !field)) return null;
  let f = mt.measures?.[field?.name || label]?.fmt;
  if (!f && field?.table && field.column && !/^(?:count|distinctcount|var|stdev)/i.test(field.agg || "")) f = mt.cols?.[`${field.table}[${field.column}]`]?.fmt;
  if (!f && !field && mt.cols) { const m = /^.+? de (.+)$/.exec(label), nm = m ? m[1] : label, k = /^(Recuento|Varianza)/.test(label) ? null : Object.keys(mt.cols).find((x) => x.endsWith(`[${nm}]`) && mt.cols[x].fmt); f = k && mt.cols[k].fmt; }
  if (!f) return null;
  if (f.s) return f.s;
  const d = f.d ?? 2, z = d > 0 ? "." + "0".repeat(d) : "";
  return { int: "#,0", dec: "#,0" + z, cur: "Currency", pct: "0" + z + "%" }[f.t] || null;
}
const visualCulture = () => NUM_LOC; // Desktop: formato regional de Windows, aunque el modelo tenga otra referencia cultural
const visualUnits = (units, fallback) => units == null || units === "auto" ? fallback : UNIT[units]?.[0] ?? (units === "none" ? 1 : String(units) === "0" ? "auto" : units);
function pbiFieldMatches(field, reference) {
  if (!field || typeof reference !== "string") return false;
  return field.type === "measure" ? reference === field.name || reference.endsWith("." + field.name) :
    reference === `${field.table}.${field.column}`;
}
function pbiTableOrder(v) {
  const sort = v.pbi?.qextra?.sortDefinition?.sort?.[0];
  const fields = [...v.fields.groups, ...v.fields.values];
  // el orden por una columna agregada («Suma de X») llega como Aggregation sobre la columna
  const field = sort?.field?.Measure ?? sort?.field?.Column ?? sort?.field?.Aggregation?.Expression?.Column;
  if (!field || !["Ascending", "Descending"].includes(sort.direction)) return undefined;
  const col = fields.findIndex((f) => (f.type === "measure") === !!sort.field.Measure &&
    pbiFieldMatches(f, field.Expression?.SourceRef?.Entity + "." + field.Property));
  return col < 0 ? undefined : { col, desc: sort.direction === "Descending" };
}
function fv(v, x, label = "", field) {
  if (x === null || x === undefined) return "";
  if (typeof x !== "number") return displayDate(x, modelFmtString(label, field));
  const fs_ = fo(v, "numbers", "fmtstr") || (!fo(v, "numbers", "num") || fo(v, "numbers", "num") === "auto" ? (/^%T[GCR] /.test(label) ? "0.00%" : modelFmtString(label, field)) : "");
  if (fs_) {
    try {
      const units = fo(v, "numbers", "units"), decimals = fo(v, "numbers", "decimals");
      return UNIT[units] || (decimals != null && decimals !== "auto") ? PBIFMT.visual(x, fs_, visualCulture(), visualUnits(units, 1), decimals) : PBIFMT.format(x, fs_, visualCulture());
    } catch (e) { /* invalid format: fall through to default */ }
  }
  const o = (k) => fo(v, "numbers", k), u = UNIT[o("units")], dec = o("decimals") === "auto" || o("decimals") == null ? null : +o("decimals");
  const loc = (n, d, mx) => nloc(n, { useGrouping: "always", ...(d == null ? { maximumFractionDigits: mx ?? (Number.isInteger(n) ? 0 : 2) } : { minimumFractionDigits: d, maximumFractionDigits: d }) });
  if (u && o("num") !== "pct" && o("num") !== "compact") { // la unidad escala la cifra sin quitar el formato elegido (un porcentaje no se escala)
    const n = x / u[0];
    if (o("num") === "eur") return nloc(n, { style: "currency", currency: "EUR", maximumFractionDigits: dec ?? 1, minimumFractionDigits: dec ?? 1 }) + u[1];
    return loc(o("num") === "int" ? Math.round(n) : n, o("num") === "int" ? 0 : dec ?? (o("num") === "dec2" ? 2 : 1)) + u[1];
  }
  switch (o("num")) {
    case "int": return loc(Math.round(x), 0);
    case "dec2": return loc(x, dec ?? 2);
    case "pct": return loc(x * 100, dec, 1) + " %";
    case "eur": return nloc(x, { style: "currency", currency: "EUR", maximumFractionDigits: dec ?? 0, minimumFractionDigits: dec ?? 0 });
    case "compact": return new Intl.NumberFormat(NUM_LOC, { notation: "compact", maximumFractionDigits: dec ?? 1 }).format(x);
    default:
      if (v.pbi?.visualType && (v.type === "table" || v.type === "matrix") && S.model?.meta?.measures?.[field?.name || label]?.nativeDataType === 8) {
        return PBIFMT.visual(x, "#,0.00", visualCulture(), 1, dec);
      }
      if ((v.type === "table" || v.type === "matrix") && (v.pbi?.visualType || !/%/.test(label))) return loc(x, dec);
      return dec != null ? (/%/.test(label) ? loc(x * 100, dec) + " %" : loc(x, dec)) : fmt(x, label);
  }
}
/* formato dinámico de un grupo de cálculo en tooltips y etiquetas (medido en Desktop 2.159, notes/25 §4): el tooltip usa la cadena tal cual;
   las etiquetas la combinan con las unidades de presentación automáticas («9,6 mill.»; con % se multiplica por 100 y el % va tras la unidad); el eje no cambia */
const DYN_UNITS = [[1e9, tr(" mil mill.")], [1e6, tr(" mill.")], [1e3, tr(" mil")]];
function fvd(v, x, label, f, how, magnitude, field) { // magnitude: valor absoluto más alto del visual; todas sus etiquetas comparten unidad
  const base = () => fv(v, x, label, field);
  if (!f && how === "lab" && typeof x === "number" && (v.pbi?.visualType || ((fo(v, "numbers", "num") || "auto") === "auto" && !/%/.test(label)))) {
    const fluent = fluentReport();
    const units = fo(v, "labels", "units") ?? fo(v, "numbers", "units");
    // circular y anillo no tienen eje que salte a millones antes: Desktop escribe «$712K».
    // Barras Fluent2: «$288K» con máximo de 288 mil y «$0.45M» con 450 mil (PDF de Desktop); el corte exacto entre ambos no está medido
    const autoUnits = !magnitude ? "auto" : magnitude < 1e4 && !fluent ? 1 : fluent && v.pbi?.visualType && magnitude >= 1e5 && ((v.type === "pie" || v.type === "donut") && magnitude < 1e6 || /bar|col/.test(v.type) && magnitude <= 4e5) ? 1e3 : "axis";
    const unit = visualUnits(units, autoUnits);
    const field = v.fields.values.length === 1 ? v.fields.values[0] : undefined;
    const format = fo(v, "numbers", "fmtstr") || modelFmtString(label, field);
    let dec = fo(v, "labels", "decimals") ?? fo(v, "numbers", "decimals");
    if (dec == null || dec === "auto") dec = magnitude && PBIFMT.needsDecimals(unit, magnitude) ? 2 : !format && (fluent || !v.pbi?.visualType) && (magnitude ?? Math.abs(x)) >= 1e3 && unit !== 1 ? 1 : undefined;
    // con dos cifras enteras en la unidad, Fluent2 escribe un decimal («$20.7K», pero «$288K»)
    if (dec === undefined && fluent && v.pbi?.visualType && magnitude && !/%/.test(format || "")) {
      const scale = PBIFMT.scaleOf(unit, magnitude);
      if (scale > 1 && magnitude / scale >= 10 && magnitude / scale < 100) dec = 1;
    }
    return PBIFMT.visual(x, format, visualCulture(), unit, dec, magnitude);
  }
  if (!f || typeof x !== "number" || !window.dfv) return base();
  const full = window.dfv(x, f);
  if (full == null) return base();
  if (how !== "lab") return full;
  const u = fo(v, "numbers", "units"); if (u === "none") return full;
  const pct = /%/.test(String(f).replace(/"[^"]*"/g, "")), y = pct ? x * 100 : x;
  const un = UNIT[u] ? [UNIT[u][0], UNIT[u][1]] : DYN_UNITS.find((k) => Math.abs(y) >= k[0]);
  if (!un) return full;
  return nloc(y / un[0], { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + un[1] + (pct ? "%" : "");
}
const cgCol = (f) => !!f && !!(typeof S !== "undefined" && S.model && S.model.calcgroups || []).some((g) => g.table === f.table && g.column === f.column);
/* axis tick text: compact by default, or fixed units */
// los ejes de Desktop escriben «-8%» aunque la medida tenga «0.00 %»
function axisLabels(v, sec_, scale, label, field) {
  const pattern = (fo(v, "numbers", "fmtstr") || modelFmtString(label, field))?.replace(/\s+%/g, "%"), magnitude = Math.max(Math.abs(scale.lo), Math.abs(scale.hi));
  // por debajo de 10 000 Desktop no pasa a miles: «500, 1,000», «200», «1132» (notes/68 R10 y R106)
  // el eje salta a millones más tarde que las etiquetas: Desktop escribe «160 mil» y «340 mil», pero «0.8 mill.» (notes/68 R129)
  // con marcas de mil en mil o más, sí: «0 mil, 1 mil, 2 mil, 3 mil» (medido 2026-12-26, Desktop 2.161)
  const step = Math.abs((scale.ticks[1] ?? 0) - (scale.ticks[0] ?? 0));
  // Fluent2: con marcas de cien mil en cien mil, el eje de líneas ya va en millones («$0.0M», «$0.1M»)
  const bigStep = step >= 1e5 && v.pbi?.visualType === "lineChart" && fluentReport();
  const units = visualUnits(fo(v, sec_, "units"), magnitude < 1e4 ? (step >= 1e3 ? 1e3 : 1) : magnitude >= 1e5 && magnitude < 5e5 && !bigStep ? 1e3 : "axis");
  const decimals = fo(v, sec_, "decimals") ?? PBIFMT.axisDecimals(scale.ticks, pattern, units, magnitude);
  return scale.ticks.map((t) => PBIFMT.visual(t, pattern, visualCulture(), units, decimals, magnitude));
}

/* ---------- queries ---------- */
/* líneas y áreas con «Eje Y secundario» se consultan y dibujan como un combinado */
const dualAxis = (v) => ["combo", "combostack"].includes(v.type) || (["line", "area"].includes(v.type) && !!v.fields.y2?.length);
const specOf = (list) => (list || []).map((f) => (f.type === "param" ? { param: f.table } : f.type === "measure" ? { name: f.name } : { agg: f.agg, table: f.table, column: f.column, label: `${aggLabel(f.agg)} de ${f.column}` }));
function ready(v) {
  const f = v.fields, g = f.groups.length, vl = f.values.length;
  switch (v.type) {
    case "card": case "gauge": return vl > 0;
    case "kpi": return vl > 0;
    case "multicard": return vl > 0;
    case "slicer": case "map": case "filledmap": case "shapemap": case "azuremap": return g > 0;
    case "rvis": case "pyvis": return true;
    case "arcgis": return g > 0 || !!(f.lat?.length && f.lon?.length);
    case "paginated": case "powerapps": case "automate": return true;
    case "gantt": return g > 0 && f.startDate.length > 0; // sin Fin son hitos (notes/68 R165)
    case "scatter": return !!(f.x?.length && f.y?.length);
    case "table": return g + vl > 0;
    case "combo": case "combostack": return g > 0 && vl + (f.y2?.length || 0) > 0;
    default: return g > 0 && vl > 0;
  }
}
// Filas de un gráfico que cruza la categoría con una leyenda o con múltiplos pequeños: una por combinación, no una por categoría.
// El tope evita que un campo de muchos valores bloquee la ventana; al superarlo se avisa.
const GRID_ROWS = 10000;
const isGrid = (v, groups) => (CARTESIAN.has(v.type) || ["ribbon", "treemap", "matrix"].includes(v.type) || MAPS.has(v.type)) && groups.length > 1 && !!(v.fields.series?.length || v.fields.smallmult?.length);
// el servidor corta por filas: la última categoría puede quedar a medias, así que no se dibuja
function wholeCategories(r) {
  if (!r.truncated || !r.rows.length) return r;
  const last = r.rows[r.rows.length - 1][0], n = r.rows.findIndex((x) => x[0] === last);
  return n > 0 ? { ...r, rows: r.rows.slice(0, n), fmts: r.fmts && r.fmts.slice(0, n) } : r;
}
function queryFor(v, order, noCross) {
  norm(v);
  const f = v.fields, t = v.type, pick = (a) => (f[a] || []).map((x) => [x.table, x.column]), g = window.M5 ? M5.dg(v, pick("groups")) : pick("groups"), s = pick("series"), G1 = window.M5 ? M5.nG(v) : 1;
  const vals = specOf(f.values), tips = specOf(f.tooltips), one = (a) => specOf((f[a] || []).slice(0, 1));
  let groups = [], measures = vals;
  if (t === "table") groups = g;
  else if (t === "matrix") groups = g.concat(s.slice(0, 1));
  else if (dualAxis(v)) { groups = pick("smallmult").slice(0, 1).concat(g.slice(0, G1)); measures = vals.slice(0, 8).concat(specOf(f.y2.slice(0, 4)), tips); }
  else if (CARTESIAN.has(t) || t === "ribbon") { groups = pick("smallmult").slice(0, 1).concat(g.slice(0, G1), s.slice(0, 1)); measures = (s.length ? vals.slice(0, 1) : vals.slice(0, 8)).concat(tips); }
  else if (t === "waterfall") { groups = g.slice(0, G1); measures = vals.slice(0, 1).concat(tips); }
  else if (t === "pie" || t === "donut" || t === "funnel") { groups = g.slice(0, G1).concat(t === "funnel" ? [] : s.slice(0, 1)); measures = vals.slice(0, 1).concat(tips); }
  else if (t === "treemap") { groups = g.slice(0, G1).concat(s.slice(0, 1)); measures = vals.slice(0, 1).concat(tips); }
  else if (t === "scatter") { groups = g.slice(0, G1).concat(s.slice(0, 1)); measures = [...one("x"), ...one("y"), ...one("size"), ...tips]; }
  else if (t === "gantt") {
    // una barra por tarea: de la primera fecha de Iniciar a la última de Fin (notes/68 R165)
    const date = (well, agg) => (f[well] || []).slice(0, 1).map((x) => ({ agg, table: x.table, column: x.column, label: x.column }));
    groups = g.slice(0, 1).concat(pick("category").slice(0, 1), pick("columns")); measures = [...date("startDate", "min"), ...date("endDate", "max"), ...vals.slice(0, 1), ...tips];
  }
  else if (t === "goals") { groups = g.slice(0, 1); measures = vals.slice(0, 1).concat(one("target")); }
  else if (t === "keyinf") { groups = g.slice(0, 1); measures = vals.slice(0, 1); }
  else if (t === "smart" || t === "qa") { groups = g.slice(0, 1); measures = vals.slice(0, 4); }
  else if (t === "kpi") { groups = g.slice(0, G1); measures = vals.slice(0, 1).concat(one("target")); }
  else if (t === "gauge") measures = vals.slice(0, 1).concat(one("target"), one("minimum"), one("maximum"), tips);
  else if (t === "multicard") { groups = g.slice(0, G1); measures = vals.slice(0, 6); }
  else if (t === "slicer") { groups = g.slice(0, 8); measures = specOf((f.label || []).slice(0, 1)).concat(tips); }
  else if (t === "card") { groups = []; measures = vals.slice(0, 1); }
  else if (MAPS.has(t)) { groups = g.slice(0, 1).concat(s.slice(0, 1), pick("pathId").slice(0, 1), pick("pointOrder").slice(0, 1)); measures = vals.slice(0, 1).concat(one("lat"), one("lon"), tips); }
  // A row represents a category/series pair. Cutting that list before ranking changes the totals.
  const grid = isGrid(v, groups) || !!(f.pathId?.length || f.pointOrder?.length);
  const q = { groups, measures, filters: filtersFor(v, noCross), limit: grid ? GRID_ROWS : CARTESIAN.has(t) && !/^(?:line|.*area)$/.test(t) ? 1000 : TD[t].limit };
  if (t === "slicer") q.param_raw = true; // el segmentador de un parámetro de campos lista las etiquetas, no los campos que representa
  /* el menú guarda { col: 0 = categoría, 1 = valor }: aquí se traduce a la columna real, que se desplaza con múltiplos pequeños, jerarquía expandida y leyenda */
  const sm = CARTESIAN.has(t) && f.smallmult?.length ? 1 : 0;
  if (order && CHART_TYPES.has(t)) {
    if (!order.col) q.order = groups.length > sm ? { ...order, col: sm } : undefined;
    else if (!sortsByTotal(v)) q.order = { ...order, col: groups.length };
  } else if (order) q.order = order;
  else if (t === "table") {
    const saved = v._o || pbiTableOrder(v);
    if (saved) q.order = saved;
  }
  else if (["bar", "stackbar", "pctbar", "column", "stackcol", "pctcol", "line", "area", "pie", "donut", "treemap"].includes(t) && (v.pbi?.qextra?.sortDefinition?.sort?.[0]?.field?.Measure || v.pbi?.qextra?.sortDefinition?.sort?.[0]?.field?.Column || v.pbi?.qextra?.sortDefinition?.sort?.[0]?.field?.Aggregation) && groups.length === 1 && !s.length) { const o = pbiTableOrder(v); if (o) q.order = o; } // columnas importadas: orden guardado del informe (p. ej. Inpatient Count descendente)
  else if (t === "funnel" && v.pbi?.visualType === "funnel") q.order = pbiTableOrder(v) ?? { col: 0, desc: false };
  else if (v.pbi?.visualType && ["bar", "stackbar", "pctbar", "column", "stackcol", "pctcol", "pie", "donut", "treemap"].includes(t)) return q; // reabierto sin orden guardado: Desktop va por categoría (notes/68 R119, R133)
  else if ((["bar", "stackbar", "pctbar", "pie", "donut", "funnel", "treemap", "map", "filledmap", "shapemap", "azuremap", "arcgis"].includes(t) || (["column", "stackcol", "pctcol"].includes(t) && textGroup(f.groups[0]))) && vals.length && !(s.length && t !== "treemap")) q.order = { col: groups.length, desc: true };
  return q;
}
// las columnas sobre números y fechas tienen eje continuo y siguen el orden de la categoría; las de texto van por valor (notes/68 R119)
const textGroup = (g) => !!g && (S.model?.tables || []).find((t) => t.name === g.table)?.columns.find((c) => c.name === g.column)?.dtype === "text";
const isEmpty = (v) => !ready(norm(v));
/* silueta gris propia de cada tipo en un visual vacío (dibujo propio; notes/68 R142) */
function silhouette(t) {
  const s = svg("svg", { viewBox: "0 0 100 60", class: "silhouette", "data-shape": t, fill: "#c8c6c4" });
  const rect = (x, y, w, h_, o = 1) => s.append(svg("rect", { x, y, width: w, height: h_, "fill-opacity": o }));
  const path = (d, o = 1) => s.append(svg("path", { d, "fill-opacity": o }));
  if (["bar", "stackbar", "pctbar", "gantt", "funnel"].includes(t)) [60, 80, 45, 70].forEach((w, i) => rect(t === "funnel" ? 50 - w / 2 : t === "gantt" ? i * 9 + 4 : 4, 4 + i * 14, t === "gantt" ? w / 2 : w, 10));
  else if (["pie", "donut"].includes(t)) { path("M50 30 V2 A28 28 0 1 1 22 30 Z"); path("M50 30 H22 A28 28 0 0 1 50 2 Z", 0.5); if (t === "donut") s.append(svg("circle", { cx: 50, cy: 30, r: 13, fill: "#fff" })); }
  else if (t === "gauge") path("M15 52 A35 35 0 0 1 85 52 H72 A22 22 0 0 0 28 52 Z");
  else if (["line", "area", "stackarea", "pctarea", "kpi"].includes(t)) path("M4 48 L22 30 L40 38 L60 14 L78 26 L96 8 V56 H4 Z", 0.7);
  else if (["table", "matrix", "slicer", "multicard", "goals", "paginated"].includes(t)) for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) rect(4 + j * 32, 4 + i * 11, 28, 8, i ? 0.5 : 1);
  else if (t === "treemap") { rect(4, 4, 52, 52); rect(58, 4, 38, 30, 0.7); rect(58, 36, 38, 20, 0.5); }
  else if (["scatter", "map", "filledmap", "shapemap", "azuremap", "arcgis"].includes(t)) [[18, 40, 7], [35, 20, 4], [52, 34, 9], [70, 14, 5], [82, 42, 6]].forEach(([cx, cy, r]) => s.append(svg("circle", { cx, cy, r })));
  else if (t === "card") rect(20, 20, 60, 18);
  else [30, 45, 25, 52, 38].forEach((h_, i) => rect(8 + i * 18, 56 - h_, 12, h_));
  return s;
}

/* con leyenda, ordenar por valor significa ordenar por el total de cada categoría (segunda consulta), no por cada par categoría/serie */
/* visuales donde el orden del eje se nota: el treemap ordena por tamaño, y mapas, dispersión e indicadores no tienen eje ordenable */
const SORTABLE = new Set([...CARTESIAN, "ribbon", "waterfall", "funnel", "pie", "donut", "multicard", "goals", "smart"]);
const sortsByTotal = (v) => !dualAxis(v) && (CARTESIAN.has(v.type) || v.type === "ribbon") && v.fields.series?.length > 0;
const DRAW = {};
async function drawVisual(v, body, token, order) {
  norm(v);
  body.className = "vb" + (CHART_TYPES.has(v.type) ? " chart" : "");
  if (v.type?.startsWith("custom:")) {
    return CustomVisual.draw(v, body, token);
  }
  if (v.type === "textbox") { DRAW.textbox(v, body); EL.textRuns(v, body.firstElementChild); return; }
  if (v.type === "rvis" || v.type === "pyvis") { SCRIPTVIS.draw(v, body); return; } // funcional: nunca consulta ni ejecuta al dibujar (ver SCRIPTVIS al final)
  if (PLACEHOLDER.has(v.type)) { await EL.drawElement(v, body, token); return; }
  if (v.pbi?.visualType && (v.type === "pctbar" || v.type === "stackbar") && !(v.fields.groups || []).length && !(v.fields.series || []).length && (v.fields.values || []).length) return drawProgressBar(v, body, token); // barra de progreso: solo medidas, sin categoria
  if (isEmpty(v) && drawSlicerShell(v, body)) return;
  if (isEmpty(v)) { body.append(h("div", { class: "vempty" }, h("p", { class: "muted" }, ["smart", "goals"].includes(v.type) ? tr("Este objeto visual no tiene pozos de campos") : tr("Seleccione o arrastre campos para rellenar este objeto visual")), silhouette(v.type))); return; }
  let r, hr = null, cut = 0;
  const hl = hlOn(v) && S.cross && S.cross.page === S.page && S.cross.vid !== v.id;
  try {
    const request = queryFor(v, order, hl);
    // porcentajes y totales salen de TODAS las filas: el tope del tipo solo limita lo que se dibuja
    const cap = ["pie", "donut", "waterfall", "slicer"].includes(v.type) ? request.limit : 0;
    if (cap) request.limit = 0;
    const comboSeries = dualAxis(v) && v.fields.series.length && v.fields.values.length;
    const comboBars = (base) => { const f = v.fields.series[0]; return api("POST", "/api/query", { ...base, groups: [...base.groups, [f.table, f.column]], measures: specOf(v.fields.values.slice(0, 1)), order: undefined, limit: GRID_ROWS }); };
    const data = api("POST", "/api/query", request);
    const saved = !order && CARTESIAN.has(v.type) && v.fields.series.length && request.groups.length === 2 &&
      v.pbi?.qextra?.sortDefinition?.sort?.[0]?.field?.Measure && pbiTableOrder(v);
    const picked = order || v._o || v.sort, byTotal = picked?.col && sortsByTotal(v) ? picked : saved && saved.col === v.fields.groups.length ? saved : null;
    if (byTotal) {
      const sm = CARTESIAN.has(v.type) && v.fields.smallmult.length ? 1 : 0, groups = request.groups.slice(sm, -1);
      const [result, ranked] = await Promise.all([data, api("POST", "/api/query", { ...request, groups, order: { col: groups.length, desc: byTotal.desc }, limit: 0 })]);
      r = { ...result, categoryOrder: (window.M5 ? M5.merge(v, ranked) : ranked).rows.map(row => row[0]) };
    } else if (comboSeries) {
      const [result, bars] = await Promise.all([data, comboBars(request)]);
      r = { ...result, comboBars: (request.order ? bars : wholeCategories(bars)).rows };
      cut = bars.truncated;
    } else if (v.type === "waterfall" && v.fields.breakdown.length) {
      const b = v.fields.breakdown[0], detail = api("POST", "/api/query", { ...request, groups: [...request.groups, [b.table, b.column]], measures: request.measures.slice(0, 1), order: undefined, limit: 0 });
      const [result, parts] = await Promise.all([data, detail]);
      r = { ...result, breakdown: (window.M5 ? M5.merge(v, parts) : parts).rows };
    } else r = await data;
    if (isGrid(v, request.groups) && r.truncated) { cut = r.truncated; if (!request.order) r = wholeCategories(r); }
    if (hl) {
      const crossed = queryFor(v, order);
      if (cap) crossed.limit = 0;
      hr = await api("POST", "/api/query", crossed);
      if (comboSeries) hr.comboBars = (await comboBars(crossed)).rows;
    }
    if (window.M5) { r = M5.merge(v, r); if (hr) hr = M5.merge(v, hr); }
    if (cap) { r = { ...r, cap }; if (r.rows.length > cap && v.type !== "slicer") cut = r.rows.length - cap; }
  } catch (e) { if (token === S.tick) body.replaceChildren(h("div", { class: "err" }, e.message)); return; }
  if (token !== S.tick) return;
  body.replaceChildren();
  const f = DRAW[v.type];
  if (v._asTable) {
    const top = h("div", { class: body.className + " astable-v" }), low = h("div", { class: "astable-t" });
    body.className = "vb astable";
    body.append(top, low);
    M5.plain(v, low, r.cap ? { ...r, rows: r.rows.slice(0, r.cap) } : r);
    body = top;
  }
  try { await f(v, body, r, token, hr); if (window.M5) M5.after(v, body, r); trimPad(body); if (cut) body.append(h("p", { class: "muted cutnote", role: "status" }, tr("Demasiados valores: no se muestran todos. Filtra los datos para verlos completos."))); } catch (e) { console.warn(e); body.replaceChildren(h("div", { class: "err" }, e.message)); }
  if (token === S.tick && S.sel === v.id && S.vtab === "format" && S.fsub === "visual" && S.fopen.has("visual:colors") && v._names && JSON.stringify(v._names) !== v._namesShown && !$("#vizpane").contains(document.activeElement)) renderViz();
}

// si lo único que sobra es relleno inferior, se quita en vez de enseñar una barra (notes/68 R63)
function trimPad(body) {
  const over = body.scrollHeight - body.clientHeight;
  if (over > 0 && over <= parseFloat(getComputedStyle(body).paddingBottom)) body.style.paddingBottom = "0px";
}

/* Barra apilada de solo medidas (muestra A: barra de progreso «1 - x» y «x»): una unica barra con un tramo por medida, del color y la transparencia de su dataPoint */
async function drawProgressBar(v, body, token) {
  const names = v.fields.values.map((f) => f.name || f.column);
  let r;
  try { r = await api("POST", "/api/query", { ...queryFor({ ...v, type: "card", fields: { groups: [], series: [], values: v.fields.values } }), measures: specOf(v.fields.values) }); } catch (e) { if (token === S.tick) body.replaceChildren(h("div", { class: "err" }, e.message)); return; }
  if (token !== S.tick) return;
  const row = r.rows?.[0] || [], vals = names.map((_, i) => (typeof row[i] === "number" ? Math.max(0, row[i]) : 0)), sum = vals.reduce((a, b) => a + b, 0) || 1;
  const segs = names.map((n, i) => {
    const pt = (v.pbi.objects?.dataPoint || []).find((p) => String(p?.selector?.metadata || "").endsWith("." + n))?.properties;
    const color = pbiLiteral(pt?.fill) || themeColors()?.[i] || "#0A6CFD", alpha = 1 - (pbiLiteral(pt?.fillTransparency) || 0) / 100;
    return h("i", { class: "pg-seg", title: n, style: `flex:${vals[i] / sum} 1 0;background:${hexA(color, alpha)}` });
  });
  v._names = [];
  body.replaceChildren(h("div", { class: "pg-bar" }, segs));
}

/* Título automático de Desktop para un gráfico importado sin texto guardado: «A y B por C» (medido en muestra A, notes/53 fila 10) */
const AUTO_TITLE = new Set([...CARTESIAN, "scatter", "ribbon", "waterfall", "funnel", "treemap", "pie", "donut", "gauge", "kpi"]);
/* Título automático de un visual creado aquí: «Total Ventas» y debajo «por Categoría» (Desktop 2.161, notes/68 R46). Tablas, matrices, tarjetas y segmentaciones no llevan. */
const TITLED = new Set([...AUTO_TITLE, "gauge", "kpi", ...MAPS]);
function autoTitle(v) {
  if (v.pbi?.visualType && v.pbi.visualType !== "cardVisual") {
    if (!fluentReport() || !AUTO_TITLE.has(v.type)) return { title: pbiAutoTitle(v), by: "" };
    if (!fo(v, "title", "show")) return { title: "", by: "" };
  }
  if (!TITLED.has(v.type)) return { title: "", by: "" };
  const name = (f) => f.alias || (f.type === "agg" ? `${aggLabel(f.agg)} de ${f.column}` : f.name || f.column), names = (l) => [...new Set((l || []).map(name).filter(Boolean))];
  const join = (a) => (a.length > 1 ? a.slice(0, -1).join(", ") + " y " + a.at(-1) : a[0] || ""), f = v.fields || {};
  const groups = window.M5 && M5.hasHier(v) ? M5.dg(v, f.groups).slice(0, M5.nG(v)) : f.groups;
  const values = join(names([...(f.x || []), ...(f.y || []), ...(f.size || []), ...(f.values || []), ...(f.y2 || []), ...(v.type === "gauge" ? [...(f.minimum || []), ...(f.maximum || []), ...(f.target || [])] : [])])), by = join(names([...(groups || []), ...(f.series || []), ...(f.breakdown || [])]));
  return values && by ? { title: values, by: tr("por ") + by } : { title: values || by, by: "" };
}
function pbiAutoTitle(v) {
  if (!v.pbi?.visualType || !AUTO_TITLE.has(v.type) || v.format?.title?.show === false || pbiLiteral(pbiProps(v, "title", true)?.show) === false) return "";
  const nm = (l) => (l || []).map((f) => f.alias || (f.type === "agg" && f.pbi?.nativeQueryRef) || f.name || f.column).filter(Boolean), join = (a) => (a.length > 1 ? a.slice(0, -1).join(", ") + " y " + a[a.length - 1] : a[0] || "");
  const groups = window.M5 && M5.hasHier(v) ? M5.dg(v, v.fields.groups).slice(0, M5.nG(v)) : v.fields?.groups;
  if (v.type === "gauge") return join(nm([v.fields?.values, v.fields?.minimum, v.fields?.maximum, v.fields?.target].flatMap((l) => l || [])));
  const vals = v.type === "scatter" ? [v.fields.x, v.fields.y, v.fields.size].flatMap(nm) : nm(v.fields?.values);
  const by = [...new Set([...nm(groups), ...nm(v.fields?.series)])];
  return vals.length && by.length ? join(vals) + tr(" por ") + join(by) : "";
}
function pbiShadow(v, object, container, show) {
  const get = (key) => pbiSetting(v, object, key, container);
  if (!(show ?? get("show"))) return "";
  const glow = object === "glow", preset = String(get("preset") ?? (glow ? "Center" : "Bottom")).toLowerCase();
  const distance = get("distance") ?? 2, blur = Math.max(0, get("blur") ?? 10);
  const x = preset.includes("left") ? -distance : preset.includes("right") ? distance : 0;
  const y = preset.includes("top") ? -distance : preset.includes("bottom") ? distance : 0;
  const alpha = Math.max(0, Math.min(1, 1 - (get("transparency") ?? 72) / 100));
  return `${String(get("position")).toLowerCase() === "inner" ? "inset " : ""}${x}px ${y}px ${blur}px ${hexA(get("color") ?? "#000000", alpha)}`;
}

/* shell of a visual on the canvas: title, background, border, shadow from its format */
function styleVisual(el, v) {
  norm(v);
  const vh = $(".vh", el), own = !v.pbi?.visualType || v.pbi.visualType === "cardVisual", auto = autoTitle(v), txt = own ? vtitle(v) : fo(v, "title", "text");
  const modernCard = pbiCardLayout(v);
  const imported = !!v.pbi?.visualType, cart = imported && CARTESIAN.has(v.type);
  const textClasses = imported ? pbiThemeSection("textClasses") : undefined;
  el.style.fontFamily = pbiFontFamily(textClasses?.label?.fontFace) || "";
  el.classList.toggle("pbi-cart", cart);
  el.classList.toggle("pbi-no-title-gap", modernCard || cart || (imported && ["textbox", "slicer", "shape", "button", "navigator"].includes(v.type)));
  if (imported) {
    const body = $(".vb", el);
    for (const edge of ["top", "right", "bottom", "left"]) {
      const value = pbiSetting(v, "padding", edge, true);
      const legacyImage = v.type === "image" && S.report.pbi?.legacyLayout && !S.report.pbi.legacyLayout.baseTheme;
      body.style.setProperty("padding-" + edge, typeof value === "number" && value >= 0 ? value + "px" : legacyImage ? "6px" : "");
    }
  }
  vh.textContent = fo(v, "title", "show") || !v.pbi?.visualType ? txt || auto.title : "";
  vh.classList.toggle("empty", !(fo(v, "title", "show") && (txt || auto.title)));
  const title = pbiProps(v, "title", true), pbiSize = pbiLiteral(title?.fontSize), titleSize = fo(v, "title", "size");
  Object.assign(vh.style, { color: fo(v, "title", "color"), fontSize: (titleSize === pbiSize ? pbiSize * 4 / 3 : titleSize) + "px",
    fontWeight: fo(v, "title", "bold") ? 600 : 400, textAlign: fo(v, "title", "align"),
    fontFamily: pbiFontFamily(pbiLiteral(title?.fontFamily) ?? textClasses?.title?.fontFace) || "", background: fo(v, "title", "bg") || "" });
  el.querySelector(".pbi-title-extras")?.remove();
  if (fo(v, "title", "show")) {
    const sub = pbiProps(v, "subTitle", true), divider = pbiProps(v, "divider", true);
    const subtitle = v.format.title?.subtitle ?? (pbiLiteral(sub?.text) || (txt || v.format.title?.fx?.text ? "" : auto.by));
    const showSubtitle = subtitle && (v.format.title?.subtitle != null || pbiLiteral(sub?.show) !== false);
    const lineOn = pbiLiteral(divider?.show) === true;
    if (showSubtitle || lineOn) {
      const extras = h("div", { class: "pbi-title-extras" });
      if (showSubtitle) {
        const node = h("div", { class: "pbi-subtitle" }, subtitle);
        cardTextStyle(node, sub);
        extras.append(node);
      }
      if (lineOn) {
        const line = h("div", { class: "pbi-title-divider" });
        line.style.borderTop = (pbiLiteral(divider.width) ?? 1) + "px solid";
        line.style.borderColor = pbiLiteral(divider.color) || "#d2d0ce";
        extras.append(line);
      }
      vh.after(extras);
    }
  }
  if (window.M5 && M5.titleFx) M5.titleFx(el, v); // fx: título dinámico («Valor de campo») y colores por formato condicional
  // imagen y forma importadas: sin el blanco y el borde por defecto del contenedor; solo lo que el informe guarda en visualContainerObjects (Desktop los deja transparentes)
  const bare = !!v.pbi?.visualType && (["image", "shape", "navigator", "button"].includes(v.type) ||
    v.pbi.visualType === "advancedSlicerVisual"), bareOn = (o) => pbiLiteral(pbiProps(v, o, true)?.show) === true;
  Object.assign(el.style, {
    background: bare && !bareOn("background") && !v.format.background ? "transparent" : fo(v, "background", "show") && (!modernCard || v.format.background?.show || pbiProps(v, "background", true)?.show) ? hexA(fo(v, "background", "color"), 1 - fo(v, "background", "transparency") / 100) : "transparent",
    borderColor: bare && !bareOn("border") && !v.format.border ? "transparent" : fo(v, "border", "show") && !(modernCard && pbiLiteral(pbiProps(v, "outline")?.show) === false) ? fo(v, "border", "color") : "transparent", borderRadius: (v.format.border?.radius ?? pbiFormat(v, "border", "radius") ?? (v.pbi?.visualType ? (S.report?.pbi?.legacyLayout && !S.report.pbi.legacyLayout.baseTheme ? 0 : 6) : fo(v, "border", "radius"))) + "px",
    boxShadow: [pbiShadow(v, "dropShadow", true, v.format.shadow?.show ?? (pbiSetting(v, "dropShadow", "show", true) ?? fo(v, "shadow", "show"))), pbiShadow(v, "glow", true)].filter(Boolean).join(", "),
  });
  if (!modernCard && v.type !== "shape" && v.pbi?.visualType !== "advancedSlicerVisual") EL.applyCustomFill(v, el);
  if (imported) EL.applyContainerImage(v, el);
  el.classList.toggle("noicons", fo(v, "headicons", "show") === false); // Iconos de encabezado
  const alt = fo(v, "alt", "text"); // Texto alternativo
  if (alt) el.setAttribute("aria-label", alt); else el.removeAttribute("aria-label");
}
function redrawVisual(v) {
  TIP.redraw();
  const el = $(`.visual[data-id="${v.id}"]`);
  if (!el) return renderCanvas();
  styleVisual(el, v);
  const body = $(".vb", el);
  body.replaceChildren();
  drawVisual(v, body, S.tick);
}

/* ---------- adding visuals and fields ---------- */
/* Medido en Desktop 2.159: Nuevo objeto visual y Cuadro de texto nacen de 300x300 en (100,100) de un lienzo de 1280x720.
   Binam Data coloca en celdas (columna = PAGE_W/COLS = 64 px, fila = ROW_H = 32 px, admiten fracciones): 1 px del lienzo = 1/64 columna en horizontal y 1/32 fila en vertical. */
const NEW_BOX_PX = { x: 100, y: 100, w: 300, h: 300 };
const boxCells = (b) => ({ x: b.x / (PAGE_W / COLS), y: b.y / ROW_H, w: b.w / (PAGE_W / COLS), h: b.h / ROW_H });
/* Un campo marcado sin visual seleccionado, o un tipo de la galería, crea un visual de 280x280 px: el primero en (10,10) y el siguiente en (10,290)
   (medido en Desktop 2.161 con un lienzo de 1920x1080, notes/68 R38). Se busca el primer hueco libre de esa cuadrícula, por columnas. */
function freeSlot(p) {
  window.PGF?.sync();
  const side = 280, taken = p.visuals.filter((v) => !v.hidden).map((v) => ({ l: v.x * (PAGE_W / COLS), t: v.y * ROW_H, r: (v.x + v.w) * (PAGE_W / COLS), b: (v.y + v.h) * ROW_H }));
  for (let x = 10; x + side <= PAGE_W; x += side)
    for (let y = 10; y + side <= PAGE_MIN_H; y += side)
      if (!taken.some((q) => x + 1 < q.r && x + side - 1 > q.l && y + 1 < q.b && y + side - 1 > q.t)) return { x, y, w: side, h: side };
  // página llena: en cascada, para que el nuevo no tape exactamente a otro (sin medir en Desktop)
  let d = 10;
  while (taken.some((q) => Math.abs(q.l - d) < 1 && Math.abs(q.t - d) < 1) && d + 20 + side <= PAGE_MIN_H) d += 20;
  return { x: d, y: d, w: side, h: side };
}
function addVisual(type, box, custom) {
  const p = page(), bc = boxCells(box === true || type === "textbox" ? NEW_BOX_PX : freeSlot(p));
  const v = { id: uid(), type, ...bc, fields: {}, format: type === "textbox" ? { title: { show: false }, background: { show: false }, border: { show: false } } : { title: {} }, filters: [], interactions: {} };
  if (type === "textbox") v.html = "";
  if (custom) { v.customVisualHash = custom.hash; v.format.title.text = custom.name; }
  if (type === "rvis" || type === "pyvis") v._svNew = true; // al dibujarlo por primera vez sale «Habilitar objetos visuales de script» (no se guarda: lleva _)
  norm(v);
  p.visuals.push(v); S.sel = v.id; saveReport(); renderCanvas(); renderViz();
  return v;
}
const isValField = (f) => f.kind === "measure" || f.type === "number" || (window.isParamCol && isParamCol(f));
const mkItem = (kind, f) => (kind === "any" ? (f.kind === "measure" ? { type: "measure", name: f.name } : { table: f.table, column: f.column }) : kind === "val" ? (window.isParamCol && isParamCol(f) ? { type: "param", table: f.table, column: f.column, name: f.table } : f.kind === "measure" ? { type: "measure", name: f.name } : { type: "agg", agg: defaultAggOf(f), table: f.table, column: f.column }) : { table: f.table, column: f.column });
function place_field(vis, key, f, max) {
  const list = (vis.fields[key] = vis.fields[key] || []), d = wellDef(vis.type, key, vis);
  if (list.length >= max) list.shift();
  const item = mkItem(d ? d[3] : "col", f);
  if ((key === "lat" || key === "lon") && item.type === "agg") item.agg = "AVERAGE"; // sumar coordenadas no da un lugar
  list.push(item);
}
function wellFor(vis, f) {
  const wells = wellsOf(vis.type, vis).filter((w) => !w[4] && !(f.kind === "measure" && (w[0] === "lat" || w[0] === "lon")) && (!vis.type.startsWith("custom:") || CustomVisual.accepts(vis, w[0], f))), val = wells.filter((w) => w[3] === "val"), col = wells.filter((w) => w[3] === "col"), any = wells.filter((w) => w[3] === "any"); // «any»: pozo que admite columnas y medidas sin agregar (objetos visuales de script)
  const order = any.length ? any : f.kind === "measure" ? val : isValField(f) ? val.concat(col) : col.concat(f.kind === "measure" ? [] : []);
  if (!order.length) return null;
  return order.find((w) => (vis.fields[w[0]] || []).length < w[2]) || order[0];
}
function addField(f, vis) {
  vis = vis || (S.sel && visual(S.sel)) || addVisual(f.kind === "measure" || f.type === "number" ? "card" : "table");
  norm(vis);
  const w = wellFor(vis, f);
  if (!w) return toast(tr("Este visual no admite ese campo"), true);
  place_field(vis, w[0], f, w[2]);
  S.sel = vis.id; saveReport(); renderCanvas(); renderViz();
}
/* change the type keeping what fits: items of wells that no longer exist move to a free well of the same kind */
function retype(v, t) {
  norm(v);
  const old = wellsOf(v.type, v), nw = wellsOf(t), keep = new Set(nw.map((w) => w[0])), orphans = [];
  for (const [k, , , kind] of old) if (!keep.has(k)) for (const it of v.fields[k] || []) orphans.push([kind, it]);
  v.type = t;
  for (const [k] of old) if (!keep.has(k)) delete v.fields[k];
  for (const [k, , max] of nw) { v.fields[k] = (v.fields[k] || []).slice(0, max); }
  for (const [kind, it] of orphans) { const w = nw.find((x) => x[3] === kind && v.fields[x[0]].length < x[2]); if (w) v.fields[w[0]].push(it); }
  norm(v);
}

/* ---------- visualizations pane: Compilar visual / Formato / Analítica ---------- */
const VTABS = [["build", "matrix", "Compilar visual"], ["format", "palette", "Formato"], ["analytics", "gauge", "Analítica"], ["theme", "swatch", "Tema"]];
const vtabLabel = (k, v) => (k === "format" ? (v ? "Formato visual" : "Formato de página") : VTABS.find((t) => t[0] === k)[2]);
S.fopen = new Set(); // Desktop starts every format section collapsed
S.fsub = "visual";

// pozo «Obtención de detalles» de la página (sin visual seleccionado)
function drillWell() {
  const p = page(), list = IX.dtFields(p);
  return h("div", { class: "well", "data-well": "drillthrough", ondragover: (e) => e.preventDefault(), ondrop: (e) => {
    e.preventDefault();
    let f; try { f = JSON.parse(e.dataTransfer.getData("text/plain")); } catch { return; }
    if (f.kind === "measure" || !f.column) return toast(tr("Esta área solo admite columnas"), true);
    if (p.drillthrough) IX.dtAddField(p, f.table, f.column); else { p.drillthrough = { table: f.table, column: f.column }; saveReport(); }
    renderViz();
  } }, h("h4", {}, tr("Obtención de detalles")), list.length ? list.map((f) => h("div", { class: "chip" }, h("span", { title: f.table }, f.column),
    h("button", { title: tr("Quitar"), "aria-label": tr("Quitar"), onclick: () => { if (list.length > 1) IX.dtRemoveField(p, f.table, f.column); else { delete p.drillthrough; saveReport(); } renderViz(); } }, "×"))) : h("span", { class: "muted ph" }, tr("Agregar campos de datos aquí")));
}
function renderViz() {
  if (window.M5) M5.onSel();
  const box = $("#vizpane"), v = S.sel && visual(S.sel);
  if (v && v.type === "textbox" && S.vtab !== "format") S.vtab = "format"; // un cuadro de texto no tiene campos de datos ni analítica
  box.replaceChildren();
  box.append(h("div", { class: "vlabel" }, tr(vtabLabel(S.vtab, v))),
    h("div", { class: "vtabs", role: "tablist" }, VTABS.map(([k, i, n]) => h("button", { class: "vt" + (S.vtab === k ? " on" : ""), role: "tab", title: tr(n), "aria-label": tr(n), "aria-selected": S.vtab === k ? "true" : "false", onclick: () => { S.vtab = k; renderViz(); } }, ico(i, 22)))));
  if (v) norm(v);
  if (S.vtab === "analytics") return renderAnalytics(box, v);
  if (S.vtab === "theme" && window.PGF) return PGF.themePane(box);
  if (S.vtab === "format") return renderFormat(box, v);
  box.append(h("div", { class: "vgrid" },
    GALLERY.map(([type, label, icon]) => {
      const def = TD[type], name = tr(label || def.label), variant = VARIANT[type];
      const active = v?.type === "slicer" && ["advancedSlicerVisual", "listSlicer", "listSlicerVisual", "textSlicer"].includes(v.pbi?.visualType)
        ? variant?.[2] === v.pbi.visualType : v?.type === type;
      return h("button", { class: "vi" + (active ? " on" : ""), title: name, "aria-label": name, "data-type": type,
        onclick: () => {
          if (type === "moreviz") return window.openMoreViz && openMoreViz();
          const base = variant?.[0] || type;
          const nv = v || addVisual(base);
          if (nv.type !== base) retype(nv, base);
          if (type === "card" && nv.pbi?.visualType !== "cardVisual") {
            nv.pbi = { visualType: "cardVisual", objects: { value: [{ properties: {} }] } };
          }
          if (variant) {
            if (variant[2] || ["advancedSlicerVisual", "listSlicer", "listSlicerVisual", "textSlicer"].includes(nv.pbi?.visualType)) nv.pbi = { ...nv.pbi, visualType: variant[2] || "slicer" };
            nv.format.slicer = { ...nv.format.slicer, ...variant[1].slicer };
          }
          saveReport();
          renderCanvas();
          renderViz();
        },
      }, ico(icon || def.icon, 24));
    }), CustomVisual.buttons()));
  if (!v) { box.append(h("p", { class: "muted pad" }, tr("Selecciona un visual del lienzo para editar sus campos, o elige un tipo para añadir uno nuevo.")), drillWell()); return; }
  const redo = () => { saveReport(); redrawVisual(v); renderViz(); };
  const dropInto = (key, max, kind) => (e) => {
    e.preventDefault();
    try {
      const f = JSON.parse(e.dataTransfer.getData("text/plain"));
      if (v.type.startsWith("custom:") && !CustomVisual.accepts(v, key, f)) return toast(tr("El tipo de campo no coincide con el rol."), true);
      if (kind === "any" ? false : kind === "val" ? !isValField(f) : f.kind === "measure") return toast(kind === "val" ? tr("Esta área solo admite medidas y campos numéricos") : tr("Esta área solo admite columnas"), true);
      place_field(v, key, f, max); redo();
    } catch { /* not a field */ }
  };
  const dropColumn = (e) => {
    e.preventDefault();
    try { const f = JSON.parse(e.dataTransfer.getData("text/plain")), w = wellFor(v, f); if (w) { place_field(v, w[0], f, w[2]); redo(); } } catch { /* no es un campo */ }
  };
  // columna numérica de una tabla: «No resumir» la deja como grupo; una agregación, como valor
  const columnAgg = (f, key, i) => h("select", { "aria-label": tr("Agregación"), onchange: (e) => {
    const agg = e.target.value, next = agg === "NONE" ? { table: f.table, column: f.column } : { type: "agg", agg, table: f.table, column: f.column }, to = agg === "NONE" ? "groups" : "values";
    if (f.alias) next.alias = f.alias;
    if (to === key) v.fields[key][i] = next; else { v.fields[key].splice(i, 1); v.fields[to].push(next); }
    redo();
  } }, [["NONE", "No resumir"], ...aggWellFor(f).map((a) => [a, aggLabel(a)])].map(([a, t]) => h("option", { value: a, selected: a === (f.agg || "NONE") }, tr(t))));
  for (const [key, title, max, kind, legacy] of wellsOf(v.type, v)) {
    const list = v.fields[key] || [];
    if (legacy && !list.length) continue;
    /* La tabla de Desktop tiene un solo pozo, «Columnas» (notes/68 R53). Aquí el informe sigue guardando aparte lo que agrupa y lo que se agrega:
       el segundo grupo va pegado al primero, sin título, y el campo soltado acaba en el que le toca. */
    const one = v.type === "table", tail = one && key === "values";
    if (tail && !list.length) continue;
    box.append(h("div", { class: "well" + (tail ? " joined" : ""), "data-well": key, ondragover: (e) => e.preventDefault(), ondrop: one ? dropColumn : dropInto(key, max, kind) }, tail ? null : h("h4", {}, v.type.startsWith("custom:") ? title : tr(title)),
      list.length ? list.map((f, i) => h("div", { class: "chip" }, h("span", { title: f.table || "" }, f.alias || f.name || f.column),
        one && f.table && f.type !== "param" && colType(f.table, f.column) === "number" && !f.hier ? columnAgg(f, key, i)
          : f.type === "agg" ? h("select", { "aria-label": tr("Agregación"), onchange: (e) => { f.agg = e.target.value; saveReport(); redrawVisual(v); } }, aggWellFor(f).map((a) => h("option", { value: a, selected: a === f.agg }, tr(aggLabel(a))))) : null,
        list.length > 1 ? h("button", { class: "mv", title: tr("Mover antes"), "aria-label": tr("Mover antes"), disabled: i === 0, onclick: () => { [list[i - 1], list[i]] = [list[i], list[i - 1]]; redo(); } }, "↑") : null,
        list.length > 1 ? h("button", { class: "mv", title: tr("Mover después"), "aria-label": tr("Mover después"), disabled: i === list.length - 1, onclick: () => { [list[i + 1], list[i]] = [list[i], list[i + 1]]; redo(); } }, "↓") : null,
        h("button", { title: tr("Quitar"), "aria-label": tr("Quitar"), onclick: () => { list.splice(i, 1); redo(); } }, "×"))) : one && v.fields.values?.length ? null : h("span", { class: "muted ph" }, tr("Agregar campos de datos aquí"))));
  }
  box.append(h("button", { class: "danger wide", onclick: () => deleteVisual(v.id) }, tr("Eliminar visual")));
}

/* ---- format controls ---- */
function aspectLocked(v) {
  return (v.lockAspect ?? pbiSetting(v, "lockAspect", "show", true) ?? pbiSetting(v, "general", "keepAspectRatio", true)) === true;
}
function getv(v, s, p) {
  if (s.id.startsWith("cv_object_")) return v.format?.[s.id]?.[p.k] ?? p.d;
  return s.st === "r" ? p.k === "lockAspect" ? aspectLocked(v) : v[p.k] : s.st === "o" ? (v[s.id] && v[s.id][p.k]) ?? p.d : fo(v, s.id, p.k);
}
function setv(v, s, p, x) {
  if (s.st === "r") {
    if (aspectLocked(v) && (p.k === "w" || p.k === "h")) {
      const scale = Number(x) / v[p.k];
      if (!Number.isFinite(scale) || scale <= 0) return;
      const bounded = Math.min(scale, (COLS - v.x) / v.w);
      if (bounded > 0) { v.w *= bounded; v.h *= bounded; }
    } else v[p.k] = x;
  }
  else if (s.st === "o") v[s.id] = { ...v[s.id], [p.k]: x };
  else v.format[s.id] = { ...v.format[s.id], [p.k]: x };
}
const SHELL_SECS = new Set(["title", "background", "border", "shadow", "headicons", "alt"]);
function applyFormat(v, s) {
  if (s.id.startsWith("cv_object_")) CustomVisual.saveObjects(v);
  saveReport();
  if (s.st === "r") { renderCanvas(); return; }
  if (SHELL_SECS.has(s.id)) { const el = $(`.visual[data-id="${v.id}"]`); if (el) styleVisual(el, v); return; }
  if (s.id === "interactions") { renderCanvas(); return; }
  redrawVisual(v);
}
function control(v, s, p) {
  const n = control0(v, s, p);
  if (p.fx && s.id === "title" && window.M5 && M5.fxBtn) n.append(M5.fxBtn(v, p.fx));
  return n;
}
function control0(v, s, p) {
  const cur = s.id === "title" && p.k === "text" && !vtitle(v) ? [autoTitle(v).title, autoTitle(v).by].filter(Boolean).join(" ") : getv(v, s, p), set = (x) => { setv(v, s, p, x); applyFormat(v, s); };
  const label = s.id.startsWith("cv_object_") ? p.l : tr(p.l);
  const lab = h("label", { class: "pl" }, label);
  const aria = { "aria-label": `${s.id.startsWith("cv_object_") ? s.label : tr(s.label)}: ${label}`, "data-fmt": `${s.id}.${p.k}` };
  switch (p.t) {
    case "b": return h("div", { class: "prow" }, lab, h("label", { class: "sw" }, h("input", { type: "checkbox", checked: !!cur, ...aria, onchange: (e) => set(e.target.checked) }), h("span", { class: "sl" }), h("em", {}, cur ? tr("Sí") : "No")));
    case "c": return h("div", { class: "prow" }, lab, h("input", { type: "color", class: "pc" + (/^#[0-9a-f]{6}$/i.test(cur) ? "" : " none"), value: /^#[0-9a-f]{6}$/i.test(cur) ? cur : "#000000", ...aria, onchange: (e) => set(e.target.value) }));
    case "n": return h("div", { class: "prow" }, lab, h("input", { type: "number", class: "pn", value: cur === undefined || cur === null ? "" : cur, min: p.min ?? false, max: p.max ?? false, step: p.step ?? 1, ...aria, onchange: (e) => set(e.target.value === "" ? "" : +e.target.value) }));
    case "s": return h("div", { class: "prow" }, lab, h("select", { class: "ps", ...aria, onchange: (e) => set(e.target.value) }, p.o.map(([k, n]) => h("option", { value: k, selected: String(k) === String(cur) }, s.id.startsWith("cv_object_") ? n : tr(n)))));
    default: if (p.area) return h("div", { class: "prow wide" }, lab, h("textarea", { class: "px pa", rows: 3, placeholder: s.id.startsWith("cv_object_") ? p.ph || "" : tr(p.ph || ""), ...aria, oninput: (e) => set(e.target.value) }, cur ?? ""));
      return h("div", { class: "prow wide" }, lab, h("input", { type: "text", class: "px", value: cur ?? "", ...aria, oninput: (e) => set(e.target.value) }));
  }
}
// Desktop 2.161 no pone interruptor en la cabecera de estas secciones: «Mostrar» va dentro (notes/68 R78)
const INNER_SHOW = new Set(["xAxis", "yAxis", "grid", "plotarea"]);
const secText = (s) => [s.id.startsWith("cv_object_") ? s.label : tr(s.label), ...s.props.map((p) => s.id.startsWith("cv_object_") ? p.l : tr(p.l)), ...(s.with || []).map(secText)].join(" ");
function section(v, tab, s, nested) {
  const label = s.id.startsWith("cv_object_") ? s.label : tr(s.label);
  if (s.dis) return h("div", { class: "fsec2", "data-q": label }, h("div", { class: "fhead off", role: "button", tabindex: -1, "aria-disabled": "true", "data-dis": s.id, title: s.id.startsWith("cv_object_") ? s.dis : tr(s.dis) }, h("span", { class: "fch" }, ico("chevR", 11)), h("span", { class: "ft" }, label)));
  const key = tab + ":" + (s.fid || s.id), open = S.fopen.has(key), master = INNER_SHOW.has(s.id) ? undefined : s.props.find((p) => p.k === "show" && p.t === "b");
  const head = h("div", { class: "fhead" + (open ? " open" : ""), role: "button", tabindex: 0, "aria-expanded": open ? "true" : "false", "data-sec": s.fid || s.id, onclick: (e) => { if (e.target.closest(".sw")) return; open ? S.fopen.delete(key) : S.fopen.add(key); renderViz(); }, onkeydown: (e) => { if (e.key === "Enter") e.currentTarget.click(); } },
    h("span", { class: "fch" }, ico("chevR", 11)), h("span", { class: "ft", title: label }, label),
    master ? h("label", { class: "sw", title: tr("Activar o desactivar") }, h("input", { type: "checkbox", checked: !!getv(v, s, master), "data-fmt": `${s.id}.show`,  "aria-label": tr("{0}: mostrar", label), onchange: (e) => { setv(v, s, master, e.target.checked); applyFormat(v, s); renderViz(); } }), h("span", { class: "sl" })) : null);
  const out = h("div", { class: "fsec2", "data-q": nested ? null : secText(s) }, head);
  if (open) out.append(h("div", { class: "fbody" }, s.props.filter((p) => p !== master).map((p) => control(v, s, p)), s.dyn ? dynColors(v) : null, window.M5 && M5.secExtra(v, s.fid || s.id), (s.with || []).map((c) => section(v, tab, c, true))));
  return out;
}
/* one color picker per series / category seen in the last render */
function dynColors(v) {
  const names = (v._names || []).slice(0, 12);
  v._namesShown = JSON.stringify(v._names || []);
  if (!names.length) return null;
  return h("div", { class: "dyn" }, names.map((n, i) => h("div", { class: "prow" }, h("label", { class: "pl", title: n }, String(n)),
    h("input", { type: "color", class: "pc", value: color(v, i, n), "aria-label": tr("Color de {0}", n), "data-color-for": n, onchange: (e) => { v.format.colors = { ...v.format.colors, byName: { ...(v.format.colors && v.format.colors.byName), [n]: e.target.value } }; saveReport(); redrawVisual(v); } }))));
}
// search box under the pane tabs (as in Desktop): hides the sections whose title does not match
function fmtSearch(box) {
  const apply = () => { const q = (S.fq || "").toLowerCase(); box.querySelectorAll(".fmt > .fsec2").forEach((e) => (e.hidden = !!q && !(e.dataset.q || e.querySelector(".ft").textContent).toLowerCase().includes(q))); };
  const inp = h("input", { placeholder: tr("Buscar"), "aria-label": tr("Buscar en el formato"), value: S.fq || "", oninput: (e) => { S.fq = e.target.value; apply(); } });
  queueMicrotask(apply);
  return h("div", { class: "searchbox fq" }, ico("search", 15), inp);
}
const PAGE_SECS = ["Configuración del lienzo", "Fondo del lienzo", "Papel tapiz", "Panel de filtros", "Tarjetas de filtro"];
function pageSections() {
  const open = S.fopen.has("page:info"), head = (label, dis) => h("div", { class: "fhead" + (dis ? " off" : "") + (!dis && open ? " open" : ""), role: "button", tabindex: dis ? -1 : 0, "aria-expanded": dis ? null : open ? "true" : "false", "aria-disabled": dis ? "true" : null, "data-sec": dis ? null : "pageinfo", title: dis ? tr("{0} (aún no disponible)", tr(label)) : null,
    onclick: dis ? null : () => { open ? S.fopen.delete("page:info") : S.fopen.add("page:info"); renderViz(); } }, h("span", { class: "fch" }, ico("chevR", 11)), h("span", { class: "ft" }, tr(label)));
  const info = h("div", { class: "fsec2" }, head(tr("Información de la página"), false), open && window.M5 ? h("div", { class: "fbody" }, M5.pageFmt()) : null);
  return h("div", { class: "fmt" }, info, PAGE_SECS.map((n) => (window.PGF && PGF.SEC[n] ? PGF.section(n) : h("div", { class: "fsec2" }, head(n, true)))));
}
function renderFormat(box, v) {
  if (!v) { box.append(fmtSearch(box), pageSections()); return; }
  const sub = S.fsub, secs = sub === "visual" ? fmtVisual(v.type, v) : fmtGeneral(v.type);
  box.append(fmtSearch(box), h("div", { class: "fsubs" }, [["visual", "Objeto visual"], ["general", "General"]].map(([k, n]) => h("button", { class: k === sub ? "on" : "", "data-sub": k, onclick: () => { S.fsub = k; renderViz(); } }, tr(n)))),
    h("div", { class: "fmt" }, secs.length ? secs.map((s) => section(v, sub, s)) : h("p", { class: "muted" }, tr("Este tipo de visual no tiene opciones de formato propias.")),
      sub === "visual" && window.M5 ? M5.extraFmt(v) : null,
      sub === "visual" && v.type === "slicer" && (v.selected?.length || v.range) ? h("button", { onclick: () => { v.selected = []; v.range = null; saveReport(); renderCanvas(); } }, tr("Borrar selección")) : null));
}
function renderAnalytics(box, v) {
  if (!v) { box.append(h("p", { class: "muted pad" }, tr("Selecciona un visual para añadir líneas de análisis."))); return; }
  const secs = analyticsSections(v.type);
  box.append(h("div", { class: "fmt" }, secs.length ? [h("p", { class: "muted sub" }, tr("Líneas de referencia sobre la primera serie de cada medida.")), ...secs.map((s) => section(v, "analytics", s))] : h("p", { class: "muted" }, tr("Este tipo de visual no admite líneas de análisis."))));
}

/* ---------- Objetos visuales de script de R y Python (rvis / pyvis) ----------
   Textos medidos en Desktop 2.160 (notes/46 §3). Contrato del servidor: notes/45-scripting.md (POST /api/scripting/visual).
   Seguridad (difiere de Desktop, que ejecuta al refrescar): NUNCA se ejecuta al dibujar, abrir un proyecto ni cambiar filtros/campos; solo con el botón «Ejecutar script».
   «Habilitar» vale para esta sesión del navegador (variable en memoria); la política del servidor solo se cambia en Opciones con su confirmación: aquí jamás.
   Todo texto del servidor se pinta con textContent. El script se guarda con el visual (v.script); la imagen y el estado (v._sv) no se guardan. */
const SCRIPTVIS = (() => {
  const LANG = { rvis: { id: "r", name: "R", enable: "script R", page: "Script de R", title: tr("Editor de script R"), notEnabled: tr("Los objetos visuales de script R no están habilitados.") },
    pyvis: { id: "python", name: "Python", enable: tr("script de Python"), page: "Creación de scripts de Python", title: tr("Editor de scripts de Python"), notEnabled: tr("Los objetos visuales de script de Python no están habilitados.") } };
  const MAX_ROWS = 150000, MAX_TEXT = 4000;
  const EMPTY = tr("Arrastre campos al área Valores del panel de visualización para iniciar el scripting.");
  const sess = { enabled: false };
  if (!document.getElementById("sv-css")) {
    const css = document.createElement("style"); css.id = "sv-css";
    css.textContent = `.sv{display:flex;flex-direction:column;height:100%;min-height:0;font-size:12px}.sv-img{flex:1;min-height:40px;overflow:auto;display:flex;flex-direction:column;align-items:center;justify-content:center;position:relative}
.sv-img img{max-width:100%;max-height:100%;object-fit:contain}.sv-img .sv-note{color:#605e5c;text-align:center;padding:6px}.sv-img .err,.sv-img .sv-warn{padding:6px;text-align:left;white-space:pre-wrap;word-break:break-word;max-width:100%}
.sv-warn{color:#8a5a00;background:#fff4ce}.sv-stale{position:absolute;top:2px;right:2px;background:#fff4ce;color:#8a5a00;padding:1px 6px;border:1px solid #d6a600;font-size:11px}
.sv-det{width:100%;font-size:11px}.sv-det pre{margin:2px 0;white-space:pre-wrap;word-break:break-word;font-family:Consolas,monospace;max-height:90px;overflow:auto}
.sv-panel{flex:none;border-top:1px solid #c8c6c4;display:flex;flex-direction:column;max-height:55%}.sv-bar{display:flex;align-items:center;background:#252423;color:#fff;padding:0 4px 0 8px;height:26px}.sv-bar b{flex:1;font-weight:600;font-size:12px}
.sv-bar button{background:transparent;border:0;color:#fff;width:26px;height:24px;cursor:pointer;font-size:13px}.sv-bar button:disabled{opacity:.4;cursor:not-allowed}.sv-bar button:hover:not(:disabled){background:#484644}
.sv-body{background:#f3f2f1;padding:4px;display:flex;min-height:0}.sv-body textarea{flex:1;min-height:70px;resize:vertical;font-family:Consolas,"Courier New",monospace;font-size:12px;white-space:pre;tab-size:4}.sv-empty{flex:1;text-align:center;color:#605e5c;padding:14px 8px}`;
    document.head.append(css);
  }
  const st = (v) => (v._sv ||= { img: null, err: null, stdout: "", stderr: "", warn: false, running: false, key: null, collapsed: false, trusted: false });
  // campos del visual: el pozo «Valores» (también los de proyectos antiguos, que los tenían en «groups»)
  const items = (v) => { norm(v); if (v.fields.groups.length) { v.fields.values = [...v.fields.groups, ...v.fields.values]; v.fields.groups = []; } return v.fields.values; };
  const keyOf = (v) => JSON.stringify([items(v), filtersFor(v), v.script || ""]);
  const trunc = (s) => { s = String(s ?? ""); return s.length > MAX_TEXT ? s.slice(0, MAX_TEXT) + "\n… (recortado)" : s; };

  function modal(title, text, buttons) { // devuelve el texto del botón pulsado o null (X / Escape)
    return new Promise((res) => {
      document.querySelectorAll(".sv-modal").forEach((x) => x.remove());
      const done = (r) => { m.remove(); res(r); };
      const m = h("div", { class: "mdl-modal sv-modal", role: "dialog", "aria-modal": "true", "aria-label": title },
        h("div", { class: "md-box" }, h("div", { class: "md-h" }, h("b", {}, title), h("button", { class: "md-x", "aria-label": tr("Cerrar"), onclick: () => done(null) }, "✕")),
          h("div", { class: "md-b" }, h("p", {}, text)),
          h("div", { class: "md-f" }, h("span", { class: "sp" }), buttons.map((b, i) => h("button", { class: i === 0 ? "primary" : "", onclick: () => done(b) }, b)))));
      m.addEventListener("keydown", (e) => { if (e.key === "Escape") done(null); });
      document.body.append(m); m.querySelector(".md-f button").focus();
    });
  }
  async function askEnable(v) {
    const L = LANG[v.type];
    const r = await modal(tr("Habilitar objetos visuales de script"), `Debe habilitar objetos visuales de script para empezar a crear ${L.enable}. Los objetos visuales de script pueden ejecutar código de script que puede contener riesgos en cuestiones de seguridad o privacidad.`, ["Habilitar", "Cancelar"]);
    if (r !== "Habilitar") return false;
    sess.enabled = true; // solo esta sesión del navegador
    await checkPolicy(v);
    return true;
  }
  async function policy(v) {
    try { const r = await fetch("/api/scripting/settings"); const j = await r.json(); return !!(j && j[LANG[v.type].id] && j[LANG[v.type].id].enabled); } catch { return false; }
  }
  async function checkPolicy(v) { const s = st(v); s.warn = !(await policy(v)); refreshAll(); return !s.warn; }
  const findV = (id) => { for (const p of S.report.pages) for (const u of p.visuals) if (u.id === id) return u; return null; };
  const refreshAll = () => { for (const el of document.querySelectorAll(".sv[data-sv]")) { const v = findV(el.dataset.sv); if (v) paint(v); } };

  async function dataset(v) {
    const it = items(v), groups = it.filter((f) => f.type !== "measure" && f.column).map((f) => [f.table, f.column]), measures = it.filter((f) => f.type === "measure").map((f) => ({ name: f.name }));
    if (!groups.length && !measures.length) throw new Error(tr("Arrastra campos al área Valores antes de ejecutar el script."));
    const r = await api("POST", "/api/query", { groups, measures, filters: filtersFor(v), limit: MAX_ROWS + 1 });
    if (r.rows.length > MAX_ROWS) throw new Error(tr("El conjunto de datos sobrepasa el límite de 150 000 filas. Quita campos o aplica filtros."));
    return { columns: r.columns, rows: r.rows };
  }
  async function run(v) {
    const s = st(v), L = LANG[v.type];
    if (s.running) return;
    if (!sess.enabled) { if (!(await askEnable(v))) { s.err = null; paint(v); return; } if (s.warn) { paint(v); return; } } // recién habilitado con la política del servidor apagada: solo el aviso, sin enviar nada
    if (v.script && !s.trusted) { // script que viene del proyecto: aviso de ejecución de código antes de la primera ejecución en la sesión
      if ((await modal("Ejecutar script", `Este script procede del proyecto y se ejecutará como código de ${L.name} con tus permisos: puede leer archivos, usar la red y modificar datos. Ejecútalo solo si confías en su origen.`, ["Ejecutar", "Cancelar"])) !== "Ejecutar") return;
      s.trusted = true;
    }
    s.running = true; s.err = null; paint(v);
    try {
      const key = keyOf(v), ds = await dataset(v), box = s.view && s.view.img;
      const w = Math.max(1, Math.min(4096, Math.round((box && box.clientWidth) || 400))), hh = Math.max(1, Math.min(4096, Math.round((box && box.clientHeight) || 300)));
      const resp = await fetch("/api/scripting/visual", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ language: L.id, script: v.script || "", dataset: ds, width: w, height: hh, confirm_run: true }) });
      const j = await resp.json().catch(() => ({}));
      s.stdout = j.stdout || ""; s.stderr = j.stderr || "";
      if (!resp.ok || j.ok === false) {
        s.err = j.error || resp.statusText || tr("Error al ejecutar el script.");
        if (resp.status === 403) s.warn = !(await policy(v));
      } else if (!j.image_png_base64) s.err = tr("El script no generó ninguna imagen: llama a plt.show() (Python) o dibuja con plot() (R).");
      else { s.img = "data:image/png;base64," + j.image_png_base64; s.key = key; s.warn = false; s.millis = j.millis; }
    } catch (e) { s.err = e.message; }
    s.running = false; paint(v);
  }

  function paint(v) {
    const s = st(v), w = s.view; if (!w || !w.root.isConnected) return;
    const L = LANG[v.type], img = w.img, stale = !!s.img && s.key !== keyOf(v);
    img.replaceChildren();
    if (!sess.enabled) img.append(h("div", { class: "err", "data-sv-err": "off" }, L.notEnabled));
    else {
      if (s.err) img.append(h("div", { class: "err", "data-sv-err": "run" }, trunc(s.err)));
      else if (s.img) img.append(h("img", { src: s.img, alt: tr("Resultado del script de ") + L.name }));
      else if (!s.running) img.append(h("div", { class: "sv-note" }, items(v).length ? tr("Pulsa «Ejecutar script» para generar el objeto visual.") : tr("Sin datos: añade campos al área Valores.")));
      if (s.running) img.append(h("div", { class: "sv-note" }, "Ejecutando…"));
      if (stale && !s.err) img.append(h("div", { class: "sv-stale", "data-sv-stale": "1" }, tr("desactualizado: ejecuta de nuevo")));
      if (s.warn) img.append(h("div", { class: "sv-warn", "data-sv-warn": "1" }, tr("La ejecución de scripts de {0} está desactivada: actívala en Opciones ", L.name), h("button", { class: "link", onclick: () => openOptions(v) }, `(Opciones > ${L.page})`)));
      if (s.stdout || s.stderr) img.append(h("details", { class: "sv-det" }, h("summary", {}, tr("Salida del script")), s.stdout ? h("pre", { "data-sv-out": "stdout" }, trunc(s.stdout)) : null, s.stderr ? h("pre", { "data-sv-out": "stderr" }, trunc(s.stderr)) : null));
    }
    w.run.disabled = s.running;
    w.min.setAttribute("aria-label", s.collapsed ? tr("Expandir o contraer el botón de alternancia") : tr("Minimizar el panel de scripts")); w.min.title = w.min.getAttribute("aria-label"); w.min.textContent = s.collapsed ? "⌃" : "⌄";
    w.body.style.display = s.collapsed ? "none" : "";
    const empty = !items(v).length && !(v.script || "").trim();
    w.ta.style.display = empty ? "none" : ""; w.empty.style.display = empty ? "" : "none";
  }
  function openOptions(v) { try { if (window.ACT && ACT.options) ACT.options(LANG[v.type].page); } catch { /* sin Opciones */ } }
  async function optionsBox(v) {
    const L = LANG[v.type]; let home = "";
    try { const j = await (await fetch("/api/scripting/settings")).json(); home = (j[L.id] && j[L.id].home) || ""; } catch { /* sin datos */ }
    const m = h("div", { class: "mdl-modal sv-modal", role: "dialog", "aria-modal": "true", "aria-label": tr("Opciones de script") },
      h("div", { class: "md-box" }, h("div", { class: "md-h" }, h("b", {}, tr("Opciones de script")), h("button", { class: "md-x", "aria-label": tr("Cerrar"), onclick: () => m.remove() }, "✕")),
        h("div", { class: "md-b" }, h("p", {}, tr("Directorio actual de {0}: ", L.name), h("code", { "data-sv-home": "1" }, home || tr("no configurado (se detecta automáticamente)"))), h("p", {}, h("button", { class: "link", "data-sv-open-opts": "1", onclick: () => { m.remove(); openOptions(v); } }, `Abrir Opciones > ${L.page}`))),
        h("div", { class: "md-f" }, h("span", { class: "sp" }), h("button", { class: "primary", onclick: () => m.remove() }, tr("Cerrar")))));
    m.addEventListener("keydown", (e) => { if (e.key === "Escape") m.remove(); });
    document.querySelectorAll(".sv-modal").forEach((x) => x.remove()); document.body.append(m);
  }
  function draw(v, body) {
    const s = st(v), L = LANG[v.type]; v._names = []; items(v);
    const btn = (label, glyph, on, dis) => h("button", { type: "button", "aria-label": label, title: dis ? label + tr(": no disponible en Binam Data") : label, disabled: !!dis, onclick: on }, glyph);
    const ta = h("textarea", { "aria-label": tr("Script de ") + L.name, spellcheck: "false", placeholder: tr("Escribe aquí el script. Los campos del área Valores llegan en el dataframe «dataset»."), oninput: (e) => { v.script = e.target.value; s.trusted = true; saveReport(); paint(v); } }, v.script || "");
    const w = { img: h("div", { class: "sv-img" }), ta, empty: h("div", { class: "sv-empty" }, EMPTY) };
    w.min = btn(tr("Minimizar el panel de scripts"), "⌄", () => { s.collapsed = !s.collapsed; paint(v); });
    w.run = btn("Ejecutar script", "▶", () => run(v));
    w.body = h("div", { class: "sv-body" }, ta, w.empty);
    w.root = h("div", { class: "sv", "data-sv": v.id, "data-sv-type": v.type }, w.img,
      h("div", { class: "sv-panel" }, h("div", { class: "sv-bar" }, h("b", {}, L.title), w.min, btn("Editar script en IDE externo", "↗", null, true), btn("Opciones de script", "⚙", () => optionsBox(v)), w.run), w.body));
    s.view = w; body.append(w.root); paint(v);
    if (v._svNew) { delete v._svNew; if (!sess.enabled) askEnable(v).then(() => paint(v)); }
  }
  return { draw, sess };
})();
