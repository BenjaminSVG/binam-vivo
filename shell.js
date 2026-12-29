"use strict";
/* Binam Data shell: menu tabs and ribbons per view, left navigation, collapsible panes, status bar and zoom controls.
   Loaded before app.js; everything that touches app state runs at click time. */

const ACT = {}; // ribbon / title bar actions by name; app.js and the views add more

/* ---------- ribbon spec helpers ---------- */
// R(label, icon, action, flags): flags "big" (large button), "dd" (caret), "tip:text". No action = disabled with tooltip.
const R = (label, i, act, o = "") => ({ label, i, act, big: /\bbig\b/.test(o), cb: /chkbox/.test(o), dd: /\bdd\b/.test(o), tip: (o.match(/tip:(.*)$/) || [])[1] });
const G = (name, ...items) => ({ name, items });
const D = (label, i, o = "big") => R(label, i, null, o);

function rbtn(b) {
  const label = tr(b.act === "proteger" && window.PROT ? PROT.etiqueta() : b.label), flat = label.replace(/\n/g, " ");
  const lines = label.split("\n");
  return h("button", { class: "rbtn " + (b.big ? "big" : "small"), "data-act": b.act || "na:" + b.label.replace(/\n/g, " "), "aria-label": flat, "data-i": b.i,
    title: b.tip ? tr(b.tip) : flat },
  b.cb ? h("span", { class: "cbx" + ((b.act === "grid" && S.grid) || (b.act === "snap" && S.snap) || (b.act === "pagelock" && S.report && page().lockObjects) ? " on" : "") }, ico("chk", 11)) : ico(b.i, b.big ? 32 : 16), h("span", { class: "lb" }, lines.flatMap((t, k) => (k ? [h("br"), " ", t] : [t])), b.dd ? ico("caret", 9) : null));
}
function rgroup(g) {
  const items = g.items.map((it) => (typeof it === "function" ? it() : Array.isArray(it) ? h("div", { class: "rstack" }, it.map(rbtn)) : rbtn(it)));
  return h("div", { class: "rgroup", "data-g": g.name }, h("div", { class: "rg-items" }, items), h("div", { class: "rg-name" }, tr(g.name)));
}

const portap = () => G("Portapapeles", R("Pegar", "paste", "paste", "big"), [R("Cortar", "cut", "cut", ""), R("Copia", "copy", "copy", ""), R("Copiar formato", "brush", "cpfmt", "tip:¿Le gusta el formato de algún elemento del documento? Use Copiar formato para aplicar ese aspecto al contenido. 1. Seleccione el contenido con el formato que le guste. 2. En la pestaña Inicio, elija Copiar formato. 3. Seleccione el elemento al que quiera aplicar el formato.")]);
const datos = () => G("Datos", R("Obtener\ndatos", "db", "getdata", "big dd"),
  [R("Libro de Excel", "excel", "getdata:Libro de Excel", ""), R("Catálogo de OneLake", "db", "onelake", "dd"), R("SQL Server", "db", "getdata:Base de datos de SQL Server", "")], [R("Introducir datos", "enter", "enter", ""), R("Dataverse", "db", "getdata:Dataverse", ""), D("Orígenes recientes", "recent", "dd")]);
let CTXX = () => []; // contextual tabs for a context: [[name, panelFn]] (chrome.js)
const consultas = () => G("Consultas", R("Transformar\ndatos", "transform", "view:pq", "big dd tip:Abrir Binam Queries"), R("Actualizar", "refresh", "refresh", "big dd tip:Actualizar las consultas de Binam Queries"));
const insertar = () => G("Insertar", R("Nuevo objeto\nvisual", "newvisual", "newvisual", "big"), R("Cuadro de\ntexto", "textbox", "textbox", "big"), R("Más objetos\nvisuales", "morevisuals", "morevisuals", "big dd"));
const calculos = () => G("Cálculos", R("Nuevo cálculo\nvisual", "fxvisual", "vcalc", "big"), R("Nueva\nmedida", "calc", "newmeasure", "big"), R("Medida\nrápida", "bolt", "qm", "big"));
const proteger = () => R("Proteger con\ncontraseña", "lockfile", "proteger", "big");
const confid = () => G("Confidencialidad", R("Confidencialidad", "lockfile", "sensitivity", "big dd"));
const compartir = () => G("Compartir", R("Publicar", "publish", "publish", "big"),
  R("Carpeta\ncompartida", "share", "menuCompartido", "big dd tip:Compartir el informe en una carpeta que ya se sincroniza"));
const copilot = () => G("AI Chat", R("Preparación de datos\npara IA", "quickpresets", "prepia", "big"), R("AI Chat", "copilot", "copilot", "big"));
const relaciones = () => G("Relaciones", R("Administrar\nrelaciones", "relations", "relations", "big"));
const calc4 = () => G("Cálculos", R("Nueva\nmedida", "calc", "newmeasure", "big"), R("Medida\nrápida", "bolt", "qm", "big"), R("Nueva\ncolumna", "newcol", "newcol", "big"), R("Nueva\ntabla", "newtable", "newtable", "big"));
const calc5 = () => { const g = calc4(); g.items.unshift(R("Nuevo cálculo\nvisual", "fxvisual", "vcalc", "big")); return g; };
const parametros = () => G("Parámetros", R("Parámetro\nnuevo", "param", "newparam", "big dd tip:Agregue parámetros a objetos visuales y expresiones DAX para que actúen como variables. Los lectores de informes pueden usar segmentación de datos para ajustar las entradas y ver resultados diferentes."));
const seguridad = () => G("Seguridad", R("Administrar\nroles", "roles", "roles", "big"), R("Ver\ncomo", "viewas", "viewas", "big"));
const qna = () => G("Preguntas y respuestas", R("Configuración de Preguntas y\nrespuestas", "qna2", "qnaconfig", "big"), R("Lenguaje", "lang", "langmenu", "big dd"), R("Esquema\nlingüístico", "bigA", "lingschema", "big"));
const url = (u) => "url:" + u;
const link = (label, i, u, tip) => R(label, i, url(u), "big tip:" + tip);
const archivo = () => [G("Proyecto", R("Inicio", "home", "startscreen", "big tip:Volver a la pantalla de inicio"), R("Cerrar\ninforme", "folder", "closereport", "big tip:Cerrar el informe y volver a la pantalla de inicio"), R("Abrir…", "folder", "open", "big"), R("Abrir informe\ncompartido", "people", "abrirCompartido", "big tip:Abrir un informe compartido desde su carpeta"), R("Abrir proyecto\nde informe…", "folder", "pbip", "big tip:Abrir un proyecto PBIP, una plantilla PBIT, TMDL o model.bim con sus datos (función propia de Binam Data)"), R("Guardar", "save", "save", "big tip:Guardar y descargar el proyecto"), R("Guardar\ncomo", "save", "saveas", "big"), proteger(), R("Cargar\nejemplo", "db", "sample", "big tip:Cargar el proyecto de ejemplo"), R("Descargar\nproyecto", "share", "save", "big"), R("Publicar", "publish", "publish", "big")),
  G("Datos", R("Obtener\ndatos", "db", "getdata", "big"), R("Introducir\ndatos", "enter", "enter", "big")),
  // medido en Desktop 2.160 (notes/41 A): Exportar solo ofrece «Plantilla de Power BI» y «Exportar a PDF»; las extensiones propias de Binam Data van en su submenú
  G("Exportar", R("Plantilla de\ninforme", "share", "exportpbit", "big tip:Guarda una plantilla .pbit (modelo, consultas de Binam Queries e informe, sin datos)"), R("Exportar a\nPDF", "report", "pdf", "big tip:Genera un PDF con todas las páginas"), R("Exportar a\nPowerPoint", "report", "pptx", "big tip:Genera una presentación .pptx con una diapositiva por página"), R("Extensiones de\nBinam Data", "report", "obxext", "big dd tip:Funciones adicionales de Binam Data")),
  G("Opciones", R("Opciones y\nconfiguración", "gear", "options", "big dd"), R("Privacidad", "lockfile", "privacy", "big"))];
const ayuda = () => [G("Información", R("Acerca\nde", "info", "about", "big"), R("Licencias y\naviso legal", "book", "legal", "big"), R("Privacidad", "lockfile", "privacy", "big"), R(tr("Informar de\nun error"), "help", "errorReport", "big")),
  G("Ayuda", link("Aprendizaje\nguiado", "learn", "https://learn.microsoft.com/es-es/training/powerplatform/power-bi", "Aprendizaje guiado"), link("Vídeos de\naprendizaje", "video", "https://www.youtube.com/@MicrosoftPowerBI", "Vídeos de aprendizaje"), link("Documentación", "book", "https://learn.microsoft.com/es-es/power-bi/", "Documentación de Microsoft"), link("Soporte\ntécnico", "help", "https://support.fabric.microsoft.com/", "Soporte técnico")),
  G("Comunidad", link("Blog de\nMicrosoft Fabric", "blog", "https://powerbi.microsoft.com/es-es/blog/", "Blog de Microsoft Fabric"), link("Comunidad", "people", "https://community.fabric.microsoft.com/powerbi", "Comunidad de Microsoft Fabric"), link("Guía para\ndesarrolladores", "code", "https://learn.microsoft.com/es-es/power-bi/developer/", "Guía para desarrolladores"), link("Enviar una\nidea", "idea", "https://ideas.fabric.microsoft.com/", "Enviar una idea"), R("Herramientas\nexternas", "tools", "exttools", "big")),
  G("Recursos", R("Ejemplos", "samples", "sample", "big"), link("Servicios de\nconsultoría", "consult", "https://powerbi.microsoft.com/es-es/partners/", "Servicios de consultoría"))];
const tableName = () => h("div", { class: "rname" }, ico("tag", 16), h("label", {}, tr("Nombre")), h("input", { id: "tbl-name", readonly: true, "aria-label": tr("Nombre de la tabla"), value: S.dataTable || "" }));
const themeBtn = (i) => { const t = window.THEMES_UI[i]; return h("button", { class: "thm", "data-i": i, "data-act": "theme:" + i, title: tr(t.n), "aria-label": tr("Tema {0}", tr(t.n)), style: "background:" + t.bg }, h("i", {}, "Aa"), h("b", {}, t.c.slice(0, 4).map((c) => h("u", { style: "background:" + c })))); };
const tema = (bg, bars) => () => h("span", { class: "thm", style: "background:" + bg }, h("i", {}, "Aa"), h("b", {}, bars.map((c) => h("u", { style: "background:" + c }))));

/* ctx -> { tabs, panels } ; panels[tab]() returns the groups */
const MENU = {
  report: { tabs: ["Archivo", "Inicio", "Insertar", "Modelado", "Diseño", "Ver", "Optimizar", "Ayuda"], def: "Inicio", panels: {
    Archivo: archivo, Ayuda: ayuda,
    Inicio: () => [portap(), datos(), consultas(), insertar(), calculos(), confid(), compartir(), copilot()],
    Insertar: () => [G("Páginas", R("Nueva\npágina", "newpage2", "newpage", "big dd")),
      G("Elementos visuales", R("Nuevo objeto\nvisual", "newvisual", "newvisual", "big"), R("Más objetos\nvisuales", "morevisuals", "morevisuals", "big dd")),
      G("Objetos visuales de IA", R("Elementos influyentes\nclave", "keyinf", "add:keyinf", "big"), R("Esquema\njerárquico", "decomp", "add:decomp", "big"), R("Narrativa", "narrative", "add:smart", "big")),
      G("Power Platform", D("Informe\npaginado", "paginated"), D("Power\nApps", "powerapps"), D("Power\nAutomate", "automate")),
      G("Elementos", R("Cuadro de\ntexto", "textbox", "textbox", "big"), R("Botones", "button", "buttons", "big dd"), R("Formas", "shapes", "shapes", "big dd"), R("Imagen", "image", "image", "big")),
      G("Minigráficos", R("Agregar un\nminigráfico", "spark", "spark", "big"))],
    Modelado: () => [relaciones(), calc5(), G("Calendarios", R("Marcar como tabla\nde fechas", "cal", "markdate", "big")), G("Actualización de página", R("Detección de\ncambios", "calchange", "pagerefresh", "big")), parametros(), seguridad(), qna()],
    Diseño: () => [G("Temas", ...[0, 1, 2, 3, 4, 5].map((i) => () => themeBtn(i)),
        R("Galería de temas", "swatch", "themegal", "big"), [R("Personalización del tema", "palette", "themepane", ""), R("Descargar tema", "save", "themesave", ""), R("Importar tema", "folder", "themeload", "")]),
      G("Personalizar la página", R("Tamaño de la\npágina", "pagesize", "pgsize", "big dd"), R("Fondo del\nlienzo", "pagebg", "pgbg", "big dd"), R("Papel\ntapiz", "wallpaper", "pgwp", "big")),
      G("Ayuda", link("Cómo crear un\ntema", "book", "https://learn.microsoft.com/es-es/power-bi/create-reports/desktop-report-themes", "Cómo crear un tema"))],
    Ver: () => [G("Ajustar al área", R("Vista de\npágina", "pageview", "fit", "big dd tip:Ajustar la página al área")),
      G("Móvil", R("Diseño para\nmóviles", "mobile", "mobile", "big")),
      G("Opciones de página", [R("Líneas de cuadrícula", "chk", "grid", "chkbox"), R("Ajustar a la cuadrícula", "chk", "snap", "chkbox"), R("Bloquear objetos", "chk", "pagelock", "chkbox")]),
      G("Mostrar paneles", R("Filtros", "filter", "pane:filters", "big"), R("Marcadores", "bookmark", "pane2:bm", "big"), R("Selección", "selection", "pane2:sel", "big"), R("Analizador de\nrendimiento", "perf", "pane2:perf", "big"), R("Sincronización de\nsegmentaciones", "syncslicer", "pane2:sync", "big"))],
    Optimizar: () => [G("Consultas", R("Pausar objetos\nvisuales", "pause", "pausevis", "big"), R("Actualizar objetos\nvisuales", "refresh", "refreshvis", "big")),
      G("Informe", R("Ajustes preestablecidos de\noptimización", "quickpresets", "optpreset", "big dd")),
      G("Revisión", R("Analizador de\nrendimiento", "perf", "pane2:perf", "big")),
      G("Aplicar", D("Botón Aplicar todas las\nsegmentaciones", "applyslicer"))],
  } },
  table: { tabs: ["Archivo", "Inicio", "Ayuda", "Herramientas de tablas"], def: "Herramientas de tablas", ctxTab: "Herramientas de tablas", panels: {
    Archivo: archivo, Ayuda: ayuda,
    Inicio: () => [portap(), datos(), consultas(), relaciones(), calc4()],
    "Herramientas de tablas": () => [G("Estructura", tableName), relaciones(), G("Cálculos", R("Nueva\nmedida", "calc", "newmeasure", "big"), R("Medida\nrápida", "bolt", "qm", "big"), R("Nueva\ncolumna", "newcol", "newcol", "big"), R("Nueva\ntabla", "newtable", "newtable", "big")), G("Calendarios", R("Marcar como tabla\nde fechas", "cal", "markdate", "big"))],
  } },
  model: { tabs: ["Archivo", "Inicio", "Ayuda"], def: "Inicio", panels: {
    Archivo: archivo, Ayuda: ayuda,
    Inicio: () => [portap(), datos(), G("Consultas", [R("Transformar datos", "transform", "view:pq", "dd tip:Abrir Binam Queries"), R("Actualizar", "refresh", "refresh", "dd tip:Actualizar las consultas de Binam Queries")]), relaciones(),
      G("Cálculos", R("Nueva\nmedida", "calc", "newmeasure", "big"), R("Nueva\ncolumna", "newcol", "newcol", "big"), R("Nueva\ntabla", "newtable", "newtable", "big"), R("Grupo de\ncálculo", "calcgroup", "newcalcgroup", "big")), parametros(),
      G("Seguridad", [R("Administrar roles", "roles", "roles", ""), R("Ver como", "viewas", "viewas", "")]), G("Preguntas y respuestas", [R("Configuración de Preguntas y respuestas", "qna2", "qnaconfig", ""), R("Lenguaje", "lang", "langmenu", "dd"), R("Esquema lingüístico", "bigA", "lingschema", "")])],
  } },
  dax: { tabs: ["Archivo", "Inicio", "Ayuda"], def: "Inicio", panels: {
    Archivo: archivo, Ayuda: ayuda,
    Inicio: () => [G("Portapapeles", R("Pegar", "paste", "daxpaste", "big"), [R("Cortar", "cut", "daxcut", ""), R("Copia", "copy", "daxcopy", "")]),
      G("Edición", R("Formato", "daxfmt", "daxfmt", "big"), R("Comentario", "cmt", "daxcm", "big"), R("Quitar marca de\ncomentario", "cmtoff", "daxuncm", "big"), R("Buscar", "search", "daxfind", "big"), R("Reemplazar", "swap", "daxfind", "big"), R("Paleta de\ncomandos", "cmdpal", "cmdpal", "big")),
      G("AI Chat", R("AI Chat", "copilot", "copilot", "big"))],
  } },
  pq: { tabs: ["Archivo", "Inicio", "Transformar", "Agregar columna", "Vista", "Herramientas", "Ayuda"], def: "Inicio", panels: {
    Archivo: () => [G("Cerrar", R("Cerrar y\naplicar", "save", "pqcmd:apply", "big")), G("Consulta", R("Importar\nCSV / JSON", "db", "pqcmd:import", "big"))],
    Ayuda: ayuda,
    Inicio: () => [G("Cerrar", R("Cerrar y\naplicar", "save", "pqcmd:apply", "big dd")),
      G("Nueva consulta", R("Nuevo\norigen", "db", "pqcmd:import", "big dd tip:Importar un CSV o JSON"), D("Orígenes\nrecientes", "recent", "big dd"), D("Especificar\ndatos", "enter")),
      G("Orígenes de datos", D("Configuración de\norigen de datos", "gear")), G("Parámetros", D("Administrar\nparámetros", "gear", "big dd")),
      G("Consulta", R("Actualizar\nvista previa", "refresh", "pqcmd:run", "big dd"), [D("Propiedades", "info", ""), R("Editor avanzado", "textbox", "pqcmd:editor", ""), D("Administrar", "table", "dd")]),
      G("Transformar", R("Usar primera fila\ncomo encabezado", "table", "pqcmd:Usar primera fila como encabezado", "big"), R("Quitar\nduplicados", "table", "pqcmd:Quitar duplicados", "big"))],
    Transformar: () => [G("Tabla", R("Usar primera fila\ncomo encabezado", "table", "pqcmd:Usar primera fila como encabezado", "big"), R("Quitar\nduplicados", "table", "pqcmd:Quitar duplicados", "big"), R("Primeras\n100 filas", "table", "pqcmd:Primeras 100 filas", "big"), R("Detectar\ntipos", "table", "pqcmd:Detectar tipos", "big")),
      G("Columna (elige una en la lista)", R("Quitar\ncolumna", "trash", "pqcmd:Quitar columna", "big"), R("Ordenar\nascendente", "table", "pqcmd:Ordenar ↑", "big"), R("Ordenar\ndescendente", "table", "pqcmd:Ordenar ↓", "big"), R("Quitar\nvacíos", "filter", "pqcmd:Quitar vacíos", "big"), R("Mayúsculas", "textbox", "pqcmd:Mayúsculas", "big")),
      G("Tipo de datos", R("Texto", "textbox", "pqcmd:Texto", "big"), R("Número", "calc", "pqcmd:Número", "big"), R("Fecha", "cal", "pqcmd:Fecha", "big"))],
    "Agregar columna": () => [G("General", D("Columna desde\nejemplos", "newcol", "big dd"), D("Columna\npersonalizada", "newcol"), D("Columna\ncondicional", "newcol"))],
    Vista: () => [G("Diseño", D("Configuración\nde consulta", "panes"), D("Barra de\nfórmulas", "textbox"))],
    Herramientas: () => [G("Diagnóstico", D("Perfil de\ncolumna", "gauge"))],
  } },
};

/* mount a tab row + ribbon for a context; st = { tab } remembered per mount */
function mountMenu(ctx, tabsEl, ribEl, st) {
  const m = MENU[ctx], xt = CTXX(ctx), xp = Object.fromEntries(xt), tabs = [...m.tabs, ...xt.map((x) => x[0])];
  if (!tabs.includes(st.tab)) st.tab = m.def;
  tabsEl.replaceChildren(...tabs.map((t) => h("button", { class: "mt" + (t === st.tab ? " on" : "") + (t === m.ctxTab || xp[t] ? " ctx" : ""), role: "tab", "data-tab": t, onclick: () => { st.tab = t; mountMenu(ctx, tabsEl, ribEl, st); } }, tr(t))));
  ribEl.replaceChildren(h("div", { class: "rtab on", "data-tab": st.tab }, (m.panels[st.tab] || xp[st.tab])().map(rgroup)),
    h("button", { class: "rib-toggle", title: tr("Contraer o expandir la cinta de opciones"), "aria-label": tr("Contraer la cinta"), onclick: () => ribEl.classList.toggle("min") }, ico("caretUp", 12)));
  syncPaneBtns(); fitRibbon(ribEl);
  if (ribEl.id === "ribbon") fitCompact(ribEl);
}
// like Desktop on narrow windows: icon-only small buttons, then icon-only everywhere in Portapapeles-style groups
function fitRibbon(ribEl) {
  ribEl.classList.remove("c0", "c1", "c2", "c3", "c4");
  for (const c of ["c0", "c1", "c2", "c3", "c4"]) { const t = ribEl.querySelector(".rtab"); if (!t || t.scrollWidth <= t.clientWidth + 1) break; ribEl.classList.add(c); }
}
window.addEventListener("resize", () => { const r = $("#ribbon"); if (isCompact()) { clearTimeout(fitCompact.t); fitCompact.t = setTimeout(() => MST.ctx && mountMenu(MST.ctx, $("#menutabs"), r, MST), 120); } else fitRibbon(r); });
/* Cinta simplificada (Opciones > General): una sola línea como Power BI Desktop 2.160 (notes/53 fila 8): sin rótulos de grupo, botones pequeños solo con icono
   y, lo que no cabe, en el menú «…». Los botones conservan su data-act, así que todo sigue funcionando; la cinta clásica sigue siendo la predeterminada. */
const isCompact = () => !!(window.OPT && window.OPT.ribbonCompact);
function fitCompact(ribEl) {
  const on = isCompact();
  ribEl.classList.toggle("compact", on); document.body.classList.toggle("rib-compact", on);
  document.querySelectorAll(".rmore-pop").forEach((x) => x.remove());
  const tab = ribEl.querySelector(".rtab"); if (!on || !tab) return;
  ribEl.classList.remove("c1", "c2", "c3", "c4");
  const more = h("button", { class: "rbtn rmore-btn", "aria-label": tr("Más opciones"), title: tr("Más opciones"), "aria-haspopup": "menu", "aria-expanded": "false" }, ico("more", 20)), pop = h("div", { class: "rmore-pop", role: "menu", hidden: true });
  tab.append(more);
  const last = () => { const gs = [...tab.querySelectorAll(".rgroup")]; for (let i = gs.length - 1; i >= 0; i--) { const b = gs[i].querySelectorAll(".rbtn"); if (b.length) return b[b.length - 1]; } return null; };
  let moved = 0;
  while (tab.scrollWidth > tab.clientWidth + 1) {
    const b = last(); if (!b) break;
    const stack = b.parentElement.classList.contains("rstack") ? b.parentElement : null;
    pop.prepend(b); moved++;
    if (stack && !stack.children.length) stack.remove();
    // los grupos que se quedan sin botones desaparecen
    tab.querySelectorAll(".rgroup").forEach((x) => { if (!x.querySelector(".rbtn, select, input")) x.remove(); });
    if (moved > 60) break;
  }
  if (!moved) { more.remove(); return; }
  document.body.append(pop);
  more.onclick = (e) => { e.stopPropagation(); const r = more.getBoundingClientRect(); pop.hidden = !pop.hidden; more.setAttribute("aria-expanded", String(!pop.hidden)); pop.style.top = r.bottom + 2 + "px"; pop.style.right = Math.max(4, innerWidth - r.right) + "px"; };
  pop.addEventListener("click", () => { pop.hidden = true; more.setAttribute("aria-expanded", "false"); });
  document.addEventListener("click", (e) => { if (!pop.contains(e.target) && !more.contains(e.target)) { pop.hidden = true; more.setAttribute("aria-expanded", "false"); } });
}
// pane toggles in Ver look pressed while their pane is open (like Desktop)
function syncPaneBtns() {
  document.querySelectorAll('.rbtn[data-act^="pane"]').forEach((b) => {
    const [kind, id] = b.dataset.act.split(":"), el = document.querySelector("#pane-" + id);
    b.classList.toggle("on", !!el && (kind === "pane" ? !el.classList.contains("collapsed") : !el.classList.contains("off")));
  });
}
const MST = { tab: "Inicio" };
const CTX_OF = { report: "report", data: "table", model: "model", dax: "dax" };
function setMenu(view) {
  const ctx = CTX_OF[view]; if (!ctx) return;
  if (MST.ctx !== ctx) { MST.ctx = ctx; MST.tab = MENU[ctx].def; }
  mountMenu(ctx, $("#menutabs"), $("#ribbon"), MST);
}

/* ---------- status bar ---------- */
function updateStatus() {
  const e = $("#st-left"); if (!e || !S.report) return;
  const t = S.model && S.model.tables.find((x) => x.name === S.dataTable);
  e.textContent = { report: tr("Página {0} de {1}", S.page + 1, S.report.pages.length), data: t ? tr("Tabla: {0} ({1} filas)", t.name, nloc(t.rows)) : "", model: S.model ? tr("{0} tablas", MDL.shown().length) : "", dax: tr("1 consulta de 1"), pq: tr("PREPARADA") }[S.view] || "";
  const n = $("#tbl-name"); if (n) n.value = S.dataTable || "";
  const l = $("#st-land"); if (l) {
    l.style.display = !S.report.home ? "none" : "";
    l.textContent = S.view === "report" ? (S.report.pages.find(p => p.id === S.report.home) || S.report.pages[0])?.name || "" : "";
  }
  if (l) {
    l.dataset.prefix = tr("Página de aterrizaje del informe: ");
    l.hidden = !l.textContent;
  }
}

/* ---------- actions that only need app functions ---------- */
Object.assign(ACT, {
  csv: () => $("#file-csv").click(),
  view: (v) => setView(v),
  newvisual: () => { setView("report"); addVisual("column", true); },
  add: (t) => { setView("report"); addVisual(t); },
  newmeasure: () => { setView("model"); mdlTab(true); S.measure = { name: "", home: S.model.tables[0]?.name || "", expression: "", isNew: true }; renderMeasures(); },
  relations: () => { setView("model"); mdlTab(true); },
  newpage: () => { setView("report"); addPage(); },
  delpage: () => { setView("report"); deletePage(); },
  pane2: (id) => { setView("report"); document.querySelector("#pane-" + id)?.classList.toggle("off"); applyZoom(); syncPaneBtns(); },
  fit: () => fitZoom(),
  z100: () => setZoom(100),
  snap: () => { S.snap = !S.snap; if (S.report) { S.report.view = { ...(S.report.view || {}), snap: !!S.snap }; saveReport(); } document.querySelectorAll('.rbtn[data-act="snap"] .cbx').forEach((c) => c.classList.toggle("on", !!S.snap)); },
  grid: () => { S.grid = !S.grid; if (S.report) { S.report.view = { ...(S.report.view || {}), grid: !!S.grid }; saveReport(); } $("#canvas").classList.toggle("grid", S.grid); document.querySelectorAll('.rbtn[data-act="grid"] .cbx').forEach((c) => c.classList.toggle("on", S.grid)); },
  pagelock: () => { setView("report"); const pg = page(); pg.lockObjects = !pg.lockObjects; pg.visuals.forEach((v) => (v.locked = pg.lockObjects)); saveReport(); renderCanvas(); document.querySelectorAll('.rbtn[data-act="pagelock"] .cbx').forEach((c) => c.classList.toggle("on", pg.lockObjects)); },
  url: (u) => window.open(u, "_blank", "noopener"),
  pane: (id) => { setView("report"); $("#pane-" + id).classList.toggle("collapsed"); applyZoom(); syncPaneBtns(); },
  refresh: async () => { toast(tr("Actualizando…")); try { S.model = await api("POST", "/api/refresh"); renderAll(); const kept = [...(S.model.refreshWarnings || []), ...loadNotes(S.model), FMT.copyNote(S.model.queries)].filter(Boolean); toast(kept.length ? kept.join("\n") : "Consultas actualizadas", kept.length > 0); } catch (e) { toast(e.message, true); } },
  pqcmd: (c) => window.PQAPI && window.PQAPI.cmd(c),
});

document.addEventListener("DOMContentLoaded", () => {
  // icons for static placeholders
  document.querySelectorAll("[data-ico]").forEach((e) => e.prepend(ico(e.dataset.ico, e.classList.contains("tbi") || e.classList.contains("chev") ? 16 : 0)));
  document.querySelectorAll(".ptab [data-ico]").forEach((e) => (e.style.fontSize = "14px"));

  // left navigation
  const NAV = [["report", "report", "Vista de informe"], ["data", "table", "Vista de tabla"], ["model", "model", "Vista de modelo"], ["dax", "dax", "Vista de consultas DAX"], ["tmdl", "tmdl", "Vista TMDL"], ["pq", "transform", "Binam Queries"]];
  $("#leftnav").replaceChildren(...NAV.map(([v, i, t]) => h("button", { class: "navbtn" + (v === "report" ? " on" : "") + "" + (v === "pq" ? " sep" : ""), "data-view": v, "aria-label": tr(t), title: tr(t), onclick: () => setView(v) }, ico(i, 22))));

  setMenu("report");

  // delegated actions (ribbon, title bar, share)
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]");
    if (!b || b.getAttribute("aria-disabled") === "true") return;
    const i = b.dataset.act.indexOf(":"), name = i < 0 ? b.dataset.act : b.dataset.act.slice(0, i), arg = i < 0 ? undefined : b.dataset.act.slice(i + 1);
    if (ACT[name]) ACT[name](arg);
  });

  // panes: collapse with the chevron, expand with the vertical tab
  document.querySelectorAll(".rpane .chev").forEach((c) => c.addEventListener("click", () => { c.closest(".rpane").classList.add("collapsed"); applyZoom(); syncPaneBtns(); }));
  document.querySelectorAll(".rpane .ptab").forEach((c) => c.addEventListener("click", () => { c.closest(".rpane").classList.remove("collapsed"); applyZoom(); syncPaneBtns(); }));
  document.querySelectorAll("#dtabs button").forEach((b) => b.addEventListener("click", () => { S.dtab = b.dataset.dtab; document.querySelectorAll("#dtabs button").forEach((x) => x.classList.toggle("on", x === b)); renderFields(); }));

  // zoom
  $("#zoom").addEventListener("input", (e) => setZoom(+e.target.value));
  $("#zoom-in").addEventListener("click", () => setZoom(Math.round(curZoom() * 100) + 10));
  $("#zoom-out").addEventListener("click", () => setZoom(Math.round(curZoom() * 100) - 10));
  $("#zoomfit").addEventListener("click", () => fitZoom());

  document.addEventListener("binam:view", (e) => { document.body.className = "v-" + e.detail; setMenu(e.detail); updateStatus(); applyZoom(); });
});
