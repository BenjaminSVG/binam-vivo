"use strict";
/* Binam Data chrome: contextual ribbon tabs, dialogs (Obtener datos, Opciones, Acerca de, Guardar como, Publicar, Temas, Introducir datos),
   honest "no disponible" dialogs, TMDL view and persisted options. Loaded last; everything runs at click time. */

(() => {
/* ---------- modal helper (same look as the model dialogs) ---------- */
function dlg(title, body, foot, cls = "") {
  document.querySelectorAll(".mdl-modal").forEach((x) => x.remove());
  const m = h("div", { class: "mdl-modal", role: "dialog", "aria-modal": "true", "aria-label": tr(title) },
    h("div", { class: "md-box " + cls }, h("div", { class: "md-h" }, h("b", {}, tr(title)), h("button", { class: "md-x", "aria-label": tr("Cerrar"), onclick: () => m.remove() }, ico("xmark", 14))),
      h("div", { class: "md-b" }, body), h("div", { class: "md-f" }, foot)));
  m.addEventListener("keydown", (e) => { if (e.key === "Escape") m.remove(); });
  document.body.append(m);
  (m.querySelector("input,textarea,select,button.primary") || m.querySelector(".md-x")).focus();
  return m;
}
const closeBtn = (m, t = tr("Cerrar")) => h("button", { class: "primary", onclick: () => m.remove() }, tr(t));
ACT.notice = (title, ...paras) => info(title, ...paras.filter(Boolean));
ACT.dlg = (...a) => dlg(...a);
function info(title, ...paras) { const m = dlg(title, paras.map((p) => h("p", {}, tr(p))), []); m.querySelector(".md-f").append(h("span", { class: "sp" }), closeBtn(m, tr("Aceptar"))); return m; }

/* ---------- persisted options ---------- */
const OPT_DEF = { grid: false, statusbar: true, ribbonMin: false, ribbonCompact: false, csvSep: ",", theme: 0,
  // Opciones > Editor de Power Query (Desktop 2.160, notes/46 §1): cuatro marcadas, dos desmarcadas
  pqQueryPanel: true, pqFormulaBar: true, pqMonoPreview: false, pqWhitespace: true, pqIntellisense: true };
const OPT = (() => { let o = {}; try { o = JSON.parse(localStorage.getItem("binam.options") || "{}"); } catch { /* storage blocked */ } return { ...OPT_DEF, ...o }; })();
window.OPT = OPT;
function saveOpt(o = OPT) { try { localStorage.setItem("binam.options", JSON.stringify(o)); return true; } catch { return false; } }
window.saveOpt = saveOpt; window.applyOpt = (...a) => applyOpt(...a);
function applyOpt() {
  $(".statusbar").hidden = !OPT.statusbar;
  $("#ribbon").classList.toggle("min", !!OPT.ribbonMin);
  if (typeof MST !== "undefined" && MST.ctx && $("#ribbon").classList.contains("compact") !== !!OPT.ribbonCompact) mountMenu(MST.ctx, $("#menutabs"), $("#ribbon"), MST);
  // Editor de Power Query: las casillas de Opciones escriben en PQ.opts (pq.js) y se aplican al instante
  try {
    if (typeof PQ !== "undefined" && PQ.opts) {
      PQ.opts.settings = !!OPT.pqQueryPanel; PQ.opts.formula = !!OPT.pqFormulaBar; PQ.opts.mono = !!OPT.pqMonoPreview;
      PQ.opts.ws = !!OPT.pqWhitespace; PQ.opts.intellisense = OPT.pqIntellisense !== false;
      if (typeof layout === "function") layout();
      if (typeof pqRender === "function") pqRender();
    }
  } catch { /* el editor de Power Query aún no está montado */ }
}

/* ---------- honest dialogs for what Binam Data cannot do ---------- */
const CLOUD = /publicar|onelake|dataverse|confidencialidad|power\s*apps|power\s*automate|preparaci[oó]n de datos|compartir|comunidad|sql server|paginado|preguntas y respuestas|esquema ling|lenguaje|servicios de/i;
ACT.na = (label) => {
  const l = String(label || "").replace(/\s+/g, " ");
  if (/^or[ií]genes recientes$/i.test(l)) return ddMenu("recent");
  if (/^m[aá]s objetos visuales$/i.test(l)) return ddMenu("morevisuals");
  info(l, /preparaci[oó]n/i.test(l) ? tr("Esta función usa servicios de IA en la nube de Microsoft. Binam Data es local, no usa cuentas ni envía datos, así que no está disponible.") :
    CLOUD.test(l) ? CLOUD_MSG :
      tr("«{0}» es una función local que Binam Data aún no ha implementado.", tr(l)));
};
/* Iniciar sesión / Cuenta: perfil local (solo un nombre en este equipo). Firma las publicaciones en la carpeta compartida. */
const PERFIL = "binam.perfil";
window.localProfile = () => { try { return localStorage.getItem(PERFIL) || ""; } catch { return ""; } };
const githubEndpoint = "/api/sitio/github/";
let githubProfile;
function showProfile() {
  const button = $("#btn-signin");
  if (button) button.textContent = (githubProfile?.disponible ? githubProfile.usuario : window.localProfile()) || tr("Iniciar sesión");
}
function editLocalProfile() {
  const name = h("input", { id: "perfil-nombre", class: "gdf-in", maxlength: 80, value: window.localProfile(), "aria-label": tr("Tu nombre") });
  const m = dlg(tr("Perfil local"), [h("p", {}, tr("Este nombre se guarda en este equipo y firma tus publicaciones en carpetas compartidas.")), h("label", { class: "gdf-row" }, tr("Tu nombre"), name)], []);
  const save = (v) => { try { localStorage.setItem(PERFIL, v); } catch { return toast(tr("No se pudieron guardar las opciones en este equipo."), true); } showProfile(); m.remove(); };
  m.querySelector(".md-f").append(h("button", { id: "perfil-salir", onclick: () => save("") }, tr("Borrar nombre")), h("span", { class: "sp" }), h("button", { class: "primary", id: "perfil-ok", onclick: () => save(name.value.trim()) }, tr("Aceptar")), h("button", { onclick: () => m.remove() }, tr("Cancelar")));
}
async function refreshGitHubProfile() {
  githubProfile = await api("GET", githubEndpoint + "estado");
  showProfile();
}
ACT.signin = async () => {
  try {
    await refreshGitHubProfile();
  } catch {
    return editLocalProfile();
  }
  if (!githubProfile.disponible) return editLocalProfile();
  const content = h("div", {});
  const status = h("p", { role: "status" });
  const profile = h("button", { id: "gh-perfil", onclick: () => { m.remove(); editLocalProfile(); } }, tr("Perfil local"));
  const m = dlg("Cuenta de GitHub", [content, status], [profile]);
  const foot = m.querySelector(".md-f");
  const action = h("button", { class: "primary" });
  foot.append(h("span", { class: "sp" }), action, closeBtn(m));
  const update = () => {
    const { usuario, red } = githubProfile;
    content.textContent = usuario || "";
    action.textContent = tr(usuario ? "Cerrar sesión" : "Iniciar sesión");
    action.disabled = !usuario && !red;
    status.textContent = !usuario && !red ? tr("Activa las conexiones de red en Configuración > Seguridad.") : "";
  };
  action.onclick = async () => {
    action.disabled = true;
    profile.disabled = true;
    status.textContent = "";
    try {
      if (githubProfile.usuario) {
        await api("POST", githubEndpoint + "salir");
      } else {
        let state = await api("POST", githubEndpoint + "iniciar");
        content.replaceChildren(
          h("p", {}, tr("Introduce este código en GitHub.")),
          h("p", {}, h("strong", {}, state.codigo)),
          h("a", { href: "https://github.com/login/device", target: "_blank", rel: "noopener noreferrer" }, tr("Abrir GitHub")),
        );
        status.textContent = tr("Esperando la autorización de GitHub…");
        while (m.isConnected && !state.usuario) {
          await new Promise((resolve) => setTimeout(resolve, state.espera_ms));
          if (!m.isConnected) return;
          state = await api("POST", githubEndpoint + "consultar");
        }
        if (!state.usuario) return;
      }
      await refreshGitHubProfile();
      update();
    } catch (error) {
      update();
      status.textContent = tr(error.engineError || error.message);
    } finally {
      profile.disabled = false;
    }
  };
  update();
};
document.addEventListener("DOMContentLoaded", () => {
  showProfile();
  refreshGitHubProfile().catch(() => {});
});

/* Herramientas externas: en Binam Data son los clientes MCP (docs/GUIA-CONECTOR.md). Aquí solo se muestran las órdenes; no se ejecuta nada. */
ACT.exttools = () => {
  const exe = "$env:LOCALAPPDATA\\Programs\\Binam Data\\binam-data-mcp.exe";
  const row = (label, cmd) => h("div", { class: "ext-row" }, h("label", {}, label), h("div", { style: "display:flex;gap:6px" }, h("input", { class: "gdf-in", readonly: true, "aria-label": label, value: cmd, style: "flex:1;font-family:Consolas,monospace", onfocus: (e) => e.target.select() }),
    h("button", { onclick: () => navigator.clipboard.writeText(cmd).then(() => toast(tr("Copiado")), () => toast(tr("No se pudo copiar"), true)) }, tr("Copiar"))));
  const m = dlg(tr("Herramientas externas"), [h("p", {}, tr("Binam Data se conecta con asistentes y otras herramientas mediante MCP. Ejecuta una de estas órdenes en PowerShell y pide al asistente que use «connect_window» para trabajar en esta ventana.")),
    row("Claude Code", `claude mcp add --scope user binam-data -- "${exe}"`), row("Codex", `codex mcp add binam-data -- "${exe}"`), row(tr("Asistente de configuración"), `& "${exe}" --configurar`),
    h("p", { class: "muted" }, tr("La ruta es la de la instalación para tu usuario. Las herramientas externas de Power BI Desktop no funcionan con Binam Data."))], [], "wide");
  m.querySelector(".md-f").append(h("span", { class: "sp" }), closeBtn(m));
};

/* ---------- Acerca de ---------- */
ACT.about = () => {
  const opener = document.activeElement;
  const currentVersion = $('meta[name="binam-version"]')?.content;
  const version = h("b", {}, currentVersion ? "Binam Data Analysis " + currentVersion : "Binam Data Analysis");
  const m = dlg(tr("Acerca de Binam Data Analysis"), [h("p", {}, version), h("p", {}, tr("Aplicación de escritorio de código abierto (MIT), con motor DAX y Binam Queries (M) propios.")), h("p", { class: "muted" }, tr("Sin telemetría. Power BI es una marca de Microsoft; Binam Data no está afiliado.")), h("p", { class: "muted" }, tr("Tampoco está afiliado a Anthropic ni a otros proveedores de IA, ni respaldado por ellos."))], []);
  fetch("/legal/build").then((response) => {
    if (!response.ok) throw new Error(tr("Información de compilación no disponible"));
    return response.json();
  }).then(({ version: number, build }) => {
    version.textContent = "Binam Data Analysis " + number + (build ? " · " + tr("Compilación {0}", build) : "");
  }).catch(() => {});
  const accept = closeBtn(m, tr("Aceptar"));
  const restoreFocus = () => { if (opener?.isConnected) opener.focus(); };
  accept.addEventListener("click", restoreFocus);
  m.querySelector(".md-x").addEventListener("click", restoreFocus);
  m.addEventListener("keydown", (e) => { if (e.key === "Escape") restoreFocus(); });
  m.querySelector(".md-f").append(h("button", { onclick: ACT.legal }, tr("Licencias y aviso legal")), h("button", { onclick: ACT.privacy }, tr("Privacidad")), h("span", { class: "sp" }), accept);
  accept.focus();
};

// El checkbox nativo conserva checked, change y Espacio. El rol expone su estado como interruptor.
window.optionSwitch = (label, input) => {
  input.setAttribute("role", "switch");
  input.setAttribute("aria-label", label);
  input.classList.add("op-switch-input");
  return h("label", { class: "op-row op-switch" }, h("span", {}, label),
    h("span", { class: "op-switch-control" }, input,
      h("span", { class: "op-switch-state", "aria-hidden": "true" },
        h("span", { class: "off" }, tr("Desactivado")), h("span", { class: "on" }, tr("Activado")))));
};

/* ---------- Guardar como ---------- */
ACT.saveas = () => {
  if (NAT() && window.PBFILE) return PBFILE.saveAsNative(); // Desktop: cuadro nativo con los tipos .pbix / .pbit / .pbip / .binam
  const name = h("input", { id: "sa-name", value: (S.report?.title || $("#projname").value || "Informe").replace(/[^\w\- áéíóúñÁÉÍÓÚÑ]/g, ""), style: "width:100%" });
  const m = dlg(tr("Guardar como"), [h("p", {}, tr("El proyecto se guarda en un archivo .binam (modelo, consultas M e informe).")), h("label", {}, tr("Nombre de archivo")), name], []);
  m.querySelector(".md-f").append(h("span", { class: "sp" }), h("button", { class: "primary", id: "sa-ok", onclick: async () => {
    try {
      const j = await api("GET", "/api/project"), n = name.value.trim() || "proyecto";
      S.report.title = n; $("#projname").value = n; saveReport();
      await saveFile(n + ".binam", "application/json", JSON.stringify(j)); m.remove();
    } catch (e) { toast(e.message, true); }
  } }, tr("Guardar")), h("button", { id: "sa-pbip", title: tr("Modelo TMDL e informe PBIR en una carpeta nueva"), onclick: async () => {
    m.style.display = "none"; // the path dialog (z-index 80) would open behind this modal (z-index 1000) and could not be clicked
    const r = await askPath(tr("Guardar como PBIP"), tr("Carpeta de destino"), "C:\\proyectos\\Ventas", () => ({ el: h("small", { class: "muted" }, tr("Se crean .pbip, .SemanticModel y .Report; no se sobrescribe nada existente. Los datos no se exportan.")), get: () => null }));
    m.style.display = "";
    if (!r || !r.path) return;
    try {
      await saveReport();
      if (!await PROT.exportar()) return;
      const x = await api("POST", "/api/export_pbip", { dir: r.path });
      const w = (x.diagnostics || []).filter((d) => d.severity === "warning").length;
      m.remove(); toast(w ? `PBIP guardado (${w} aviso(s)): ${x.pbip}` : `PBIP guardado: ${x.pbip}`, !!w);
    } catch (e) { toast(e.message, true); }
  } }, tr("Guardar como PBIP…")), h("button", { id: "sa-pbix", title: tr("Archivo de informe: modelo con datos, relaciones, medidas e informe"), onclick: () => PBFILE.saveTyped("pbix", m) }, tr("Guardar como .pbix…")), h("button", { id: "sa-pbit", title: tr("Plantilla de informe: modelo, consultas de Binam Queries e informe, sin datos"), onclick: () => PBFILE.saveTyped("pbit", m) }, tr("Guardar como plantilla (.pbit)…")), h("button", { onclick: () => m.remove() }, tr("Cancelar")));
};

/* ---------- Introducir datos ---------- */
ACT.enter = () => {
  const nm = h("input", { id: "en-name", value: tr("Tabla") + (S.model.tables.length + 1), style: "width:100%" });
  const sep = h("select", { id: "en-sep" }, [[",", tr("Coma")], [";", tr("Punto y coma")], ["\t", tr("Tabulación")]].map(([v, t]) => h("option", { value: v, selected: v === OPT.csvSep }, t)));
  const ta = h("textarea", { id: "en-text", rows: 10, style: "width:100%;font-family:Consolas,monospace", placeholder: "Columna1,Columna2\n1,a\n2,b" });
  const err = h("div", { class: "md-err" });
  const m = dlg(tr("Crear tabla"), [h("label", {}, tr("Nombre")), nm, h("label", {}, tr("Delimitador")), sep, h("label", {}, tr("Datos (primera fila = encabezados)")), ta, err], []);
  m.querySelector(".md-f").append(h("span", { class: "sp" }), h("button", { class: "primary", id: "en-ok", onclick: async () => {
    const q = (x) => (/[",\n]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x), d = sep.value;
    const csv = ta.value.trim().split(/\r?\n/).map((l) => (d === "," ? l : l.split(d).map(q).join(","))).join("\n");
    if (!csv || !nm.value.trim()) { err.textContent = tr("Escribe un nombre y al menos la fila de encabezados."); return; }
    try { S.model = await api("POST", "/api/import/csv?name=" + encodeURIComponent(nm.value.trim()) + "&culture=" + encodeURIComponent(navigator.language || "en-US"), csv); S.dataTable = nm.value.trim(); renderAll(); m.remove(); toast(tr("Tabla creada")); } catch (e) { err.textContent = e.message; }
  } }, tr("Cargar")), h("button", { onclick: () => m.remove() }, tr("Cancelar")));
};

/* ---------- Obtener datos (ventana nueva de Desktop 2.159, notes/08-inicio-medido.md §2) ---------- */
const CLOUD_MSG = tr("Requiere una conexión a un servicio en la nube que Binam Data no incluye (Fabric o Power Platform). Binam Data es local y no usa cuentas.");
const GD = GDX.SRC, GD_CATS = GDX.CATS, GD_HOME = GDX.HOME_CARDS, GD_SIDE = GDX.SIDE; // orígenes medidos en getdata.js
/* búsqueda difusa: sin acentos ni mayúsculas, subcadena o ventana a distancia de edición pequeña (misma inicial) */
const gdNorm = (s) => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
function gdLev(a, b) {
  let p = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; }
  return p[b.length];
}
function gdMatch(name, query) {
  const n = gdNorm(name), s = gdNorm(query).trim();
  if (!s || n.includes(s)) return true;
  const th = s.length <= 3 ? 0 : s.length <= 6 ? 1 : 2;
  if (!th) return false;
  for (let L = s.length - 1; L <= s.length + 1; L++) for (let i = 0; i + L <= n.length; i++) if (n[i] === s[0] && gdLev(n.substr(i, L), s) <= th) return true;
  return false;
}
function gdHl(name, query) {
  const n = gdNorm(name), s = gdNorm(query).trim(), k = s ? n.indexOf(s) : -1;
  return k < 0 ? name : [name.slice(0, k), h("mark", {}, name.slice(k, k + s.length)), name.slice(k + s.length)];
}
function getData(cat = "", direct = "") {
  let page = GD_CATS.includes(cat) && cat ? "Nuevo" : "Inicio", c = GD_CATS.includes(cat) ? cat : "Todo", rtab = "Recientes";
  const q = h("input", { id: "gd-q", placeholder: tr("Buscar"), "aria-label": tr("Buscar un origen de datos"), style: "width:100%" });
  const side = h("div", { class: "gd-side", role: "tablist" }), main = h("div", { class: "gd-main" });
  const find = (n) => GD.find((r) => r[1] === n);
  // icono por nombre para los orígenes habituales (getdata.js asigna «db» a casi todos); el resto conserva su icono
  const GD_ICO = { "XML": "qext", "JSON": "qfunc", "Parquet": "qtable", "Página web": "globe", "API web": "globe", "Flujos de datos": "automate",
    "Flujos de datos (heredado)": "automate", "Script de Python": "qPy", "Script de R": "qR", "Consulta en blanco": "newpage",
    "Tabla en blanco": "table", "Lista de SharePoint": "folder", "Lista de SharePoint Online": "folder", "Carpeta de SharePoint": "folder",
    "OData": "qfiles", "Datos de ejemplo": "samples", "Entrada de datos": "enter", "Libro de Excel": "excel" };
  const gdIco = (r) => fileIcon(SOURCE_FILE_ICON[r[1]], 24, true) || ico(GD_ICO[r[1]] || r[2], 24);
  // Desktop: un clic en el origen abre su ficha «Conectarse a un origen de datos» (no hay botón Conectar en esta ventana)
  const tile = (r, cls, s = "") => h("button", { class: cls, "data-n": r[1], title: tr(r[1]), onclick: () => (r[4] === "blank" || r[4] === "tblank" ? nav(r[1]) : openFicha(r)) }, gdIco(r), h("span", { class: "gd-n" }, gdHl(tr(r[1]), s), r[5] ? h("em", { class: "gd-pv" }, tr(r[5])) : null), h("span", { class: "gd-c" }, tr(r[0])));
  const tabs = () => h("div", { class: "gd-tabs", role: "tablist" }, ["Recientes", "Favoritos"].map((t) => h("button", { class: "gd-tab" + (t === rtab ? " on" : ""), role: "tab", onclick: () => { rtab = t; draw(); } }, tr(t))));
  const recents = () => { const rc = window.HOME ? HOME.recent() : []; return rtab === "Favoritos" || !rc.length ? [h("p", { class: "muted pad", id: "gd-norecent" }, tr("Aún no hay datos recientes."))] : rc.map((t, i) => h("button", { class: "gd-rc", onclick: () => { m.remove(); HOME.open(i); } }, ico("recent", 20), h("span", { class: "gd-n" }, t))); };
  const more = (id, to) => h("button", { class: "ghost link gd-vm", id, onclick: () => nav(to) }, tr("Ver más →"));
  const sec = (t, link) => h("div", { class: "gd-sh" }, h("h3", {}, tr(t)), link);
  let nextGo = null;
  const draw = () => {
    nextGo = null;
    const s = q.value.trim(); if (s) page = "Nuevo";
    side.replaceChildren(...GD_SIDE.map((x) => h("button", { class: "gd-sb" + (x === page ? " on" : ""), role: "tab", "data-p": x, onclick: () => nav(x) }, tr(x))));
    const body = [];
    if (page === "Inicio") {
      body.push(h("h2", {}, tr("Elegir origen de datos")), q, sec(tr("Nuevos orígenes"), more("gd-more", "Nuevo")), h("div", { class: "gd-grid" }, GD_HOME.map((n) => tile(find(n), "gd-card"))),
        sec(tr("Datos recientes (vista previa)"), more("gd-more-rec", "Datos recientes")), h("div", { class: "gd-box" }, tabs(), h("div", { class: "gd-rec" }, recents())),
        sec("Catálogo de OneLake", more("gd-more-ol", "Catálogo de OneLake")), h("div", { class: "gd-box gd-ol" }, h("p", { class: "muted pad" }, tr("Requiere iniciar sesión: {0}", CLOUD_MSG))));
    } else if (page === "Nuevo") {
      const items = GD.filter((r) => (c === "Todo" || r[0] === c) && (!s || (gdMatch(r[1], s) || gdMatch(tr(r[1]), s))));
      body.push(h("h2", {}, tr("Nuevo origen")), q, h("div", { class: "gd-cats" }, GD_CATS.map((x) => h("button", { class: "gd-cat" + (x === c ? " on" : ""), "data-cat": x, onclick: () => { c = x; draw(); } }, tr(x)))),
        h("div", { class: "gd-grid gd-list", id: "gd-list" }, items.length ? items.map((r) => tile(r, "gd-it", s)) : [h("p", { class: "muted pad" }, tr("Ningún origen coincide con la búsqueda."))]));
    } else if (page === "Datos recientes") body.push(h("h2", {}, tr("Datos recientes")), tabs(), h("div", { class: "gd-rec" }, recents()));
    else if (page === "Tabla en blanco" || page === "Consulta en blanco") { const pg = GDX.blankPage(page, m); body.push(pg.el); nextGo = pg.go; }
    else body.push(h("h2", {}, tr("Catálogo de OneLake")), h("p", { class: "muted pad" }, CLOUD_MSG));
    main.replaceChildren(...body);
    gnext.hidden = !nextGo; gnext.onclick = nextGo;
    if (s && document.activeElement !== q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
  };
  function nav(x) {
    page = x; q.value = ""; draw();
  }
  let saved = null;
  function openFicha(r) {
    const mb = m.querySelector(".md-b"), mf = m.querySelector(".md-f");
    if (!saved) saved = [[...mb.childNodes], [...mf.childNodes]];
    GDX.ficha(m, r, () => { mb.replaceChildren(...saved[0]); mf.replaceChildren(...saved[1]); saved = null; page = "Inicio"; q.value = ""; draw(); });
  }
  q.addEventListener("input", () => { if (!q.value.trim() && page === "Nuevo" && !cat) page = "Inicio"; draw(); });
  const m = dlg(tr("Obtener datos (Binam Queries)"), [h("div", { class: "gd2" }, side, main)], [], "wide gdbox");
  const gnext = h("button", { class: "primary", id: "gdf-next", hidden: true }, "Siguiente");
  m.querySelector(".md-f").append(h("span", { class: "sp" }), h("button", { id: "gd-cancel", onclick: () => m.remove() }, tr("Cancelar")), gnext);
  draw(); q.focus();
  if (direct === "Catálogo de OneLake" || direct === "Consulta en blanco" || direct === "Tabla en blanco") nav(direct); else if (direct) { const r = find(direct); if (r) openFicha(r); }
}
ACT.getdata = (c) => getData(GD_CATS.includes(c) ? c : "", GD_CATS.includes(c) ? "" : c || "");
ACT.csv = () => getData("Todo");

/* ---------- Opciones y configuración ---------- */
const NOTE = (t) => ({ t: "note", label: t });
const OPTS = {
  GLOBAL: {
    General: [{ t: "check", k: "ribbonMin", label: tr("Iniciar con la cinta de opciones contraída") }, { t: "check", k: "ribbonCompact", label: tr("Usar la cinta de opciones simplificada (una sola línea)") }, { t: "check", k: "statusbar", label: tr("Mostrar la barra de estado") }, { t: "check", k: "grid", label: tr("Mostrar líneas de cuadrícula al abrir") }, { t: "lang" }],
    "Carga de datos": [{ t: "check", k: "autoDate", label: tr("Fecha y hora automáticas: habilitar para los archivos nuevos") }, { t: "select", k: "csvSep", label: tr("Delimitador predeterminado al introducir datos"), opts: [[",", tr("Coma")], [";", tr("Punto y coma")], ["\t", tr("Tabulación")]] }, NOTE(tr("Los tipos de columna se detectan siempre a partir de los valores cargados."))],
    // Opciones medidas en Desktop 2.160 (notes/46 §1): «Editor de Power Query», «DirectQuery», «Script de R», «Creación de scripts de Python»
    "Editor de Binam Queries": [
      { t: "h", label: tr("Diseño") },
      { t: "check", k: "pqQueryPanel", label: tr("Mostrar el panel de configuración de consulta") },
      { t: "check", k: "pqFormulaBar", label: tr("Mostrar la barra de fórmulas") },
      { t: "h", label: tr("Vista previa de datos") },
      { t: "check", k: "pqMonoPreview", label: tr("Mostrar el contenido de la vista previa con una fuente monoespaciada") },
      { t: "check", k: "pqWhitespace", label: tr("Mostrar los caracteres de espacio en blanco y nueva línea") },
      { t: "h", label: tr("Fórmula") },
      { t: "check", k: "pqIntellisense", label: tr("Habilite M Intellisense en la barra de fórmulas, el editor avanzado y el cuadro de diálogo de columna personalizada. (Editor de Binam Queries heredado)") },
    ],
    DirectQuery: [
      NOTE(tr("Binam Data recupera en vivo las tablas DirectQuery de SQL Server con topes (no es el motor de Desktop). Los ajustes de abajo se guardan en el servidor local.")),
    ],
    // Las páginas de scripts las dibuja options_script.js (contrato /api/scripting/*); aquí solo va el botón de la lista
    "Script de R": [NOTE(tr("Los ajustes de scripts de R se cargan desde el servidor local de Binam Data."))],
    "Creación de scripts de Python": [NOTE(tr("Los ajustes de scripts de Python se cargan desde el servidor local de Binam Data."))],
    Seguridad: [NOTE(tr("Las URL de ayuda se abren en una pestaña nueva sin referrer."))],
    Privacidad: [NOTE(tr("Binam Data no recopila telemetría.")), { t: "btn", label: tr("Leer la política de privacidad…"), act: () => ACT.privacy() }],
    "Configuración regional": [{ t: "lang" }, NOTE(tr("Los números usan el formato regional de Windows ({0}); cámbialo en Configuración de Windows > Hora e idioma > Idioma y región y reinicia Binam Data.", NUM_LOC))],
    Actualizaciones: [],
    "Uso y datos de diagnóstico": [NOTE(tr("No se recopila ningún dato de uso ni de diagnóstico."))],
  },
  "ARCHIVO ACTUAL": {
    "Carga de datos ": [{ t: "check", k: "autoDateFile", label: tr("Fecha y hora automáticas para el archivo actual (tablas LocalDateTable ocultas)") }, NOTE(tr("Las consultas se actualizan al pulsar Actualizar o Cerrar y aplicar."))],
    "Configuración de página": [NOTE(tr("Tamaño de página: 16:9 (1280 × 720 px)."))],
    "Configuración de informes": [NOTE(tr("Las interacciones entre visuales se configuran por visual (Formato > Editar interacciones)."))],
    "Seguridad ": [NOTE(tr("Los roles de seguridad a nivel de fila se definen en Modelado > Administrar roles y se prueban con Ver como."))],
  },
};
function optionsDialog(first = "General") {
  let cur = first;
  // Borrador: las casillas no tocan OPT hasta Aceptar; Cancelar, Escape y × lo descartan.
  const draft = { ...OPT };
  let language = I18N.preference;
  const left = h("div", { class: "op-l" }), right = h("div", { class: "op-r" });
  const draw = () => {
    left.replaceChildren(...Object.entries(OPTS).flatMap(([g, cs]) => [h("div", { class: "op-g" }, tr(g)), ...Object.keys(cs).map((c) => h("button", {
      class: "op-c" + (c === cur ? " on" : ""), "data-c": c,
      onclick: () => { cur = c; draw(); left.querySelector(".op-c.on").focus(); },
    }, tr(c.trim())))]));
    const spec = Object.values(OPTS).map((cs) => cs[cur]).find(Boolean) || [];
    right.replaceChildren(h("h2", {}, tr(cur.trim())), ...spec.map((s) => s.t === "check" ? optionSwitch(tr(s.label), h("input", { type: "checkbox", "data-k": s.k, checked: !!draft[s.k], onchange: (e) => (draft[s.k] = e.target.checked) }))
      : s.t === "select" ? h("label", { class: "op-row" }, tr(s.label), h("select", { "data-k": s.k, onchange: (e) => (draft[s.k] = e.target.value) }, s.opts.map(([v, t]) => h("option", { value: v, selected: draft[s.k] === v }, tr(t)))))
        : s.t === "h" ? h("h3", { style: "margin:14px 0 2px" }, tr(s.label))
          : s.t === "lang" ? h("div", {}, h("label", { class: "op-row" }, tr("Idioma de la interfaz"), h("select", { id: "op-lang", onchange: (e) => (language = e.target.value) }, [["system", tr("Valor predeterminado del sistema")], ["es", "Español"], ["en", "English"]].map(([v, t]) => h("option", { value: v, selected: language === v }, t)))), h("p", { class: "muted" }, tr("Se aplicará al reiniciar Binam Data.")))
          : s.t === "btn" ? h("button", { onclick: s.act }, tr(s.label)) : h("p", { class: "muted" }, tr(s.label))));
    if (cur === "Actualizaciones") VERSION.opciones(right);
  };
  const m = dlg("Opciones", [h("div", { class: "op" }, left, right)], [], "wide opbox");
  m.querySelector(".md-f").append(h("span", { class: "sp" }), h("button", { class: "primary", id: "op-ok", onclick: (e) => accept(e.currentTarget) }, tr("Aceptar")), h("button", { onclick: () => m.remove() }, tr("Cancelar")));
  // Ajustes del servidor o del modelo que también esperan a Aceptar (hier.js, dq.js): clave -> función que guarda y lanza si falla.
  m.pending = new Map();
  async function accept(ok) {
    ok.disabled = true;
    try {
      for (const commit of m.pending.values()) await commit();
      const next = { ...OPT, ...draft };
      delete next.autoDateFile; // vive en el modelo, no en las preferencias
      const gridChanged = !!next.grid !== !!OPT.grid;
      if (!saveOpt(next)) throw new Error(tr("No se pudieron guardar las opciones en este equipo."));
      Object.assign(OPT, next);
      if (language !== I18N.preference) I18N.set(language);
      applyOpt();
      if (gridChanged) {
        $("#canvas").classList.toggle("grid", S.grid = !!OPT.grid);
        document.querySelectorAll('.rbtn[data-act="grid"] .cbx').forEach((c) => c.classList.toggle("on", S.grid));
      }
      m.remove(); toast(tr("Opciones guardadas"));
    } catch (err) { ok.disabled = false; toast(err.message, true); }
  }
  draw();
}
ACT.options = (c) => optionsDialog(c || "General");

/* ---------- Temas ---------- */
const THEMES = [
  { n: "Predeterminado", bg: "#fff", c: ["#2f80ed", "#1b3a8c", "#f2994a", "#27ae9a", "#c8453c"] },
  { n: "Oscuro", bg: "#2b2b2b", c: ["#3a7ed8", "#7a5bd6", "#e0527f", "#f2a03d", "#27ae9a"] },
  { n: "Gris", bg: "#fff", c: ["#605e5c", "#8a8886", "#a19f9d", "#c8c6c4", "#323130"] },
  { n: "Vivo", bg: "#fff", c: ["#4f81e0", "#7a5bd6", "#e0527f", "#f2a03d", "#27ae9a"] },
  { n: "Noche", bg: "#252423", c: ["#3a7ed8", "#e0527f", "#f2a03d", "#27ae9a", "#7a5bd6"] },
  { n: "Pastel", bg: "#fff", c: ["#e0527f", "#7bc27a", "#4f81e0", "#f2c811", "#9b8bd6"] },
  { n: "Arena", bg: "#f6f1e6", c: ["#c08a00", "#27ae9a", "#4f81e0", "#c8453c", "#7a5bd6"] },
];
window.THEMES_UI = THEMES;
function applyTheme() {
  const t = S.report && (S.report.themeCustom || THEMES[S.report.theme || 0]); if (!t) return;
  const cv = $("#canvas"); if (!cv) return;
  t.c.forEach((c, i) => cv.style.setProperty("--c" + (i + 1), c));
  cv.style.background = t.bg; window.PGF && PGF.paint();
}
function setTheme(i) { S.report.theme = i; delete S.report.themeCustom; saveReport(); applyTheme(); renderCanvas(); syncThemeBtns(); }
const syncThemeBtns = () => document.querySelectorAll(".thm[data-i]").forEach((b) => b.classList.toggle("on", !S.report.themeCustom && +b.dataset.i === (S.report.theme || 0)));
ACT.theme = (i) => setTheme(+i);
ACT.themegal = () => {
  const m = dlg("Temas", [h("div", { class: "th-grid" }, THEMES.map((t, i) => h("button", { class: "th-it", "data-i": i, onclick: () => { setTheme(i); m.remove(); } }, themeSw(t, i), h("span", {}, tr(t.n)))))], []);
  m.querySelector(".md-f").append(h("span", { class: "sp" }), closeBtn(m, tr("Cancelar")));
};
ACT.themesave = () => { const t = S.report.themeCustom || THEMES[S.report.theme || 0]; saveFile("tema.json", "application/json", JSON.stringify({ name: t.n, dataColors: t.all || t.c, background: t.bg }, null, 2)); };
ACT.themeload = () => {
  const f = h("input", { type: "file", accept: ".json", onchange: async () => {
    try { const j = JSON.parse(await f.files[0].text()); if (!Array.isArray(j.dataColors) || j.dataColors.length < 2) throw new Error(tr("El tema no tiene dataColors.")); const c = j.dataColors.slice(0, 5); while (c.length < 5) c.push(c[0]); S.report.themeCustom = { n: j.name || "Personalizado", bg: j.background || "#fff", c, all: j.dataColors.filter((x) => /^#[0-9a-f]{6}$/i.test(x)) }; if (S.report.themeCustom.all.length < 2) delete S.report.themeCustom.all; saveReport(); applyTheme(); renderCanvas(); syncThemeBtns(); toast(tr("Tema importado")); } catch (e) { toast(e.message, true); }
  } });
  f.click();
};
const themeSw = (t, i) => h("span", { class: "thm", style: "background:" + t.bg, "data-i": i }, h("i", {}, "Aa"), h("b", {}, t.c.slice(0, 4).map((c) => h("u", { style: "background:" + c }))));

/* ---------- ribbon actions that map onto interact.js / app functions ---------- */
const IXA = (n, ...a) => window.IX && IX.act[n] && IX.act[n](...a);
const selV = () => (S.sel ? visual(S.sel) : null);
function popmenu(items) {
  document.querySelectorAll(".mdl-menu").forEach((x) => x.remove());
  const r = (window.event?.target?.closest?.(".rbtn") || document.body).getBoundingClientRect();
  const m = h("div", { class: "mdl-menu", style: `left:${r.left}px;top:${r.bottom}px` }, items.map(([t, fn]) => h("button", { onclick: () => { m.remove(); fn(); } }, t)));
  document.body.append(m);
  setTimeout(() => document.addEventListener("click", () => m.remove(), { once: true }), 0);
}
Object.assign(ACT, {
  cpfmt: () => { if (S.view === "report") IX.brushToggle(); },
  copy: () => { if (S.view === "report" && S.sel) IXA("copy"); IX.syncClip(); }, cut: () => { if (S.view === "report" && S.sel) { IXA("copy"); IXA("del"); } IX.syncClip(); }, paste: () => { if (S.view === "report" && IX.clip) IXA("paste"); IX.syncClip(); },
  front: () => IXA("front"), back: () => IXA("back"), lock: () => IXA("lock"), group: () => IXA("group"), ungroup: () => IXA("ungroup"),
  align: () => popmenu([[tr("Alinear a la izquierda"), "l"], [tr("Centrar"), "c"], [tr("Alinear a la derecha"), "r"], [tr("Alinear en la parte superior"), "t"], [tr("Alinear en el medio"), "m"], [tr("Alinear en la parte inferior"), "b"]].map(([t, k]) => [t, () => IXA("align", k)])),
  dist: () => popmenu([[tr("Distribuir horizontalmente"), "h"], [tr("Distribuir verticalmente"), "v"]].map(([t, k]) => [t, () => IXA("dist", k)])),
  fmtpane: () => { const p = $("#pane-viz"); p.classList.remove("collapsed"); S.vtab = "format"; renderViz(); applyZoom(); },
  // Formato > Texto alternativo: abre Formato del visual > General con la sección «Texto alternativo» desplegada
  alttext: () => { if (!selV()) return; $("#pane-viz").classList.remove("collapsed"); S.vtab = "format"; S.fsub = "general"; S.fopen.add("general:alt"); renderViz(); applyZoom(); const t = $("#pane-viz [data-fmt^=\"alt\"]"); if (t) t.focus(); },
  astable: () => { const v = selV(); if (v) M5.drill(v, "table"); },
  exportdata: () => { const v = selV(); if (v) IXA("export", v); },
  focusmode: () => { if (S.sel) IXA("focus", S.sel); },
  spotlight: () => { if (S.sel) IXA("spot", S.sel); },
  textbox: () => { setView("report"); const v = addVisual("textbox"); IX.editText(v.id); },
  optpreset: () => {
    const on = !!S.report.queryReduction, set = (v) => () => {
      if (v) S.report.queryReduction = true; else delete S.report.queryReduction; // ribbon3.js pone el botón Aplicar en cada segmentación
      saveReport(); renderCanvas();
    };
    popmenu([[tr("Interactividad (predeterminado)") + (on ? "" : " ✓"), set(false)], [tr("Reducir consultas") + (on ? " ✓" : ""), set(true)]]);
  },
  refreshvis: () => { renderCanvas(); toast(tr("Objetos visuales actualizados")); },
  // Herramientas de columna > Ordenar por columna: columnas de la tabla + «Ninguna»; el motor rechaza claves que no son 1:1 con la columna
  sortby: () => {
    const { table, column: c } = selectedColumn(), t = tableOf(table); if (!t || !c) return;
    const cur = ((((S.model.meta || {}).cols || {})[t.name + "[" + c + "]"]) || {}).sortby || "";
    popmenu([["Ninguna" + (cur ? "" : " ✓"), () => colSortBy(t.name, c, "")], ...t.columns.filter((x) => x.name !== c).map((x) => [x.name + (x.name === cur ? " ✓" : ""), () => colSortBy(t.name, c, x.name)])]);
  },
  // Herramientas de columna > Resumen (agregación por defecto, propiedad summarize); textos de Desktop, orden y opciones «no medido» en pantalla
  summarize: () => {
    const { table: t, column: c } = selectedColumn(); if (!t || !c) return;
    const cur = ((((S.model.meta || {}).cols || {})[t + "[" + c + "]"]) || {}).summarize || "";
    popmenu(SUMM_OPTS.slice(1).map(([v, l]) => [l + (cur === v ? " ✓" : ""), () => colSummarize(t, c, v)]));
  },
  dtab: (t) => { S.dtab = t; document.querySelectorAll("#dtabs button").forEach((x) => x.classList.toggle("on", x.dataset.dtab === t)); renderFields(); },
});

/* ---------- Inicio: menús ▾ (Obtener datos, Transformar datos, Actualizar, Orígenes recientes) y Actualizar con estado ---------- */
let ddAnchor = null;
document.addEventListener("click", (e) => {
  const b = e.target.closest(".rbtn");
  ddAnchor = b;
  if (!b || !/^(getdata|view:pq|refresh|onelake)$/.test(b.dataset.act)) return;
  const dd = !!b.querySelector(".lb > .ico-s"); // botón con ▾: Obtener datos abre su menú con cualquier clic (medido); los demás, solo con la flecha
  if (!e.target.closest(".lb > .ico-s") && !(dd && b.dataset.act === "getdata")) return;
  e.stopPropagation(); e.preventDefault();
  ddMenu(b.dataset.act === "getdata" ? "getdata" : b.dataset.act === "onelake" ? "onelake" : b.dataset.act === "refresh" ? "refresh" : "transform");
}, true);
function stMsg(t, bad = false) {
  let el = $("#st-msg");
  if (!el) { el = h("span", { id: "st-msg", role: "status", "aria-live": "polite" }); $("#st-left").after(el); }
  el.textContent = t; el.classList.toggle("bad", bad); el.hidden = !t;
  clearTimeout(stMsg.t); if (t) stMsg.t = setTimeout(() => { el.textContent = ""; el.hidden = true; }, bad ? 12000 : 6000);
}
async function refreshModel(all) {
  const n = ((S.model && S.model.queries) || []).length;
  if (!n && !Object.keys((S.model && S.model.load) || {}).length) { stMsg(tr("No hay consultas que actualizar")); toast(tr("No hay consultas que actualizar")); if (all) renderCanvas(); return; }
  stMsg(n === 1 ? tr("Actualizando {0} consulta…", n) : tr("Actualizando {0} consultas…", n));
  try {
    S.model = await api("POST", "/api/refresh"); renderAll(); if (all) renderCanvas();
    const kept = [...(S.model.refreshWarnings || []), ...loadNotes(S.model)];
    const copy = FMT.copyNote(S.model.queries); if (copy) kept.push(copy);
    if (kept.length) { stMsg(tr("Actualización con avisos: {0}", kept.join(" · ")), true); toast(kept.join("\n"), true); return; }
    const t = new Date().toLocaleTimeString(I18N.lang, { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    stMsg(n === 1 ? tr("Actualización completada ({0} consulta) a las {1}", n, t) : tr("Actualización completada ({0} consultas) a las {1}", n, t)); toast(tr("Consultas actualizadas"));
  } catch (e) { stMsg(tr("Error al actualizar: {0}", e.message), true); toast(tr("Error al actualizar: {0}", e.message), true); }
}
function ddMenu(kind) {
  document.querySelectorAll(".mdl-menu").forEach((x) => x.remove());
  const src = (n) => () => window.HOME && HOME.src(n);
  const recent = (window.HOME ? HOME.recent() : []);
  const items = {
    // medido en Desktop 2.159 (notes/27): cabeceras, ✓ de la experiencia nueva, 10 orígenes comunes, enlace a aplicaciones de plantilla y Más…
    getdata: [["#Obtener datos (versión preliminar)"], [tr("✓ Nueva experiencia de Binam Queries"), () => {}, tr("Binam Data solo incluye la experiencia nueva")], ["#Orígenes de datos comunes"],
      ...["Libro de Excel", "Modelos semánticos", "Flujos de datos", "Dataverse", "SQL Server", "Analysis Services", "Texto o CSV", "Web", "Fuente OData"].map((t) => [tr(t), () => getData("", GDX.MENU_SRC[t])]), ["Consulta en blanco", () => getData("", "Consulta en blanco")],
      ["-"], [tr("Aplicaciones de plantilla de informe ↗"), () => info(tr("Aplicaciones de plantilla de informe"), CLOUD_MSG)], ["-"], ["Más…", () => getData()]],
    onelake: [["#Catálogo de OneLake"], ...GDX.ONELAKE.map((t) => [t, () => getData("", "Catálogo de OneLake")])],
    // textos medidos en Desktop 2.159 (notes/08-inicio-medido.md §3); "Editar parámetros" se activa con parámetros (Desktop los desactiva sin ellos), "Editar variables" no tiene equivalente
    transform: [["Transformar datos", () => setView("pq")], ["Configuración de origen de datos", () => HOME.settings()], [tr("Editar parámetros"), HOME.hasParams() ? () => HOME.params() : null], [tr("Editar variables"), null]],
    refresh: [[tr("Esquema y datos"), () => refreshModel(true)], [tr("Esquema"), () => refreshModel(false)], ["Datos", () => refreshModel(true)], ["#Propio de Binam Data"], [tr("Programar actualización…"), () => programarActualizacion()]],
    recent: [...recent.map((t, i) => [t, () => HOME.open(i)]), ["Más…", () => GDX.recentDlg(dlg)]],
    morevisuals: [[tr("De AppSource"), null, CLOUD_MSG], [tr("De mis archivos"), () => pickViz()]],
  }[kind];
  const r = (ddAnchor || document.body).getBoundingClientRect();
  const m = h("div", { class: "mdl-menu", role: "menu", "data-menu": kind, style: `left:${r.left}px;top:${r.bottom}px` }, items.map(([t, fn, tip]) => (t === "-" ? h("hr", {}) : t[0] === "#" ? h("div", { class: "mdl-mh" }, tr(t.slice(1))) : h("button", { role: "menuitem", disabled: !fn, title: tip ? tr(tip) : "", onclick: () => { m.remove(); fn(); } }, kind === "recent" && t !== "Más…" ? t : tr(t)))));
  document.body.append(m);
  setTimeout(() => document.addEventListener("click", () => m.remove(), { once: true }), 0);
}
ACT.refresh = () => refreshModel(false);
ACT.onelake = () => getData("", "Catálogo de OneLake");
function pickViz() { CustomVisual.pick(); }

/* ---------- contextual tabs ---------- */
const FMT_TAB = () => [
  G("Interacciones", R("Editar\ninteracciones", "selection", "editint", "big")),
  G("Organizar", R("Traer al\nfrente", "pagebg", "front", "big"), R("Enviar al\nfondo", "wallpaper", "back", "big"), R("Alinear", "pagesize", "align", "big dd"), R("Distribuir", "pageview", "dist", "big dd"), R("Agrupar", "newpage2", "group", "big"), R("Desagrupar", "newpage2", "ungroup", "big"), R("Bloquear", "lockfile", "lock", "big")),
  G("Propiedades", R("Dar formato al\nobjeto visual", "palette", "fmtpane", "big"), R("Panel de\nselección", "selection", "pane2:sel", "big"), R("Texto\nalternativo", "textbox", "alttext", "big")),
];
const DET_TAB = () => [
  G("Datos", R("Mostrar como\ntabla", "tablevis", "astable", "big"), R("Exportar\ndatos", "upload", "exportdata", "big"), R("Ver\nregistros", "table", "seerecords", "big")),
  G("Detalles", R("Modo de\nenfoque", "fit", "focusmode", "big"), R("Resaltar", "spark", "spotlight", "big"), R("Actualizar\nvisual", "refresh", "refreshvis", "big")),
];
const selectedColumn = () => {
  if (S.view === "report") return S.reportField || {};
  if (S.view === "model") return MDL.sel?.k === "col" ? { table: MDL.sel.t, column: MDL.sel.c } : {};
  return { table: S.dataTable, column: S.dataCol };
};
const selectedMeasure = () => S.view === "report" ? S.reportField?.name : S.cmeas;
const colName = () => h("div", { class: "rname" }, ico("tag", 16), h("label", {}, tr("Nombre")), h("input", { readonly: true, "aria-label": tr("Nombre de la columna"), value: selectedColumn().column || "" }));
const colTypeBox = () => { const { table, column } = selectedColumn(), t = tableOf(table)?.columns.find((c) => c.name === column); return h("div", { class: "rname" }, h("label", {}, tr("Tipo de datos")), h("input", { readonly: true, "aria-label": tr("Tipo de datos"), value: { number: "Número decimal", text: "Texto", date: "Fecha", bool: "Verdadero/Falso" }[t?.type] || "" })); };
const COL_DATE_FORMATS = [
  ["General Date", "Fecha general"], ["Short Date", "Fecha corta"], ["Long Date", "Fecha larga"],
  ["Short Time", "Hora corta"], ["Long Time", "Hora larga"], ["dd/mm/yyyy", "dd/mm/yyyy"],
  ["yyyy-mm-dd hh:nn:ss", "aaaa-mm-dd hh:mm:ss"], ["yyyy-mm-dd", "aaaa-mm-dd"], ["yyyy-mm", "aaaa-mm"],
  ['dtr(" de ")mmmmtr(" de ")yyyy', tr("14 de marzo de 2001")], ["dd/mmm/yyyy", "dd/mmm/aaaa"], ["dd/mm/yy", "dd/mm/aa"],
  ["d/mm/yy", "d/mm/aa"], ["d/m/yy", "d/m/aa"], ["dd-mm-yy", "dd-mm-aa"],
  ['mmmmtr(" de ")yyyy', tr("marzo de 2001")], ['dtr(" de ")mmmm', tr("14 de marzo")],
];
function colFormatBox() {
  const { table, column } = selectedColumn(), field = { table, column };
  const type = colInfo(field)?.type, id = `${table}[${column}]`;
  const getFormat = () => S.model.meta?.cols?.[id]?.fmt || {};
  const current = getFormat();
  const numeric = type === "number", date = type === "date";
  const formats = numeric ? [["", "General"], ["int", "Número entero"], ["dec", "Número decimal"], ["cur", "Moneda"], ["pct", "Porcentaje"]] :
    date ? [["", "Predeterminado"], ...COL_DATE_FORMATS] : [["", type === "bool" ? "Verdadero/Falso" : "Texto"]];
  const chosen = numeric ? current.t || (current.s ? "custom" : "") : current.s || "";
  if (!formats.some(([value]) => value === chosen)) formats.push([chosen, current.s]);
  const commit = async (fmt) => { await MDL.setMeta("cols", id, { fmt }); renderAll(); };
  const groups = (f) => f.grouped ?? (f.s?.includes(",") ?? true);
  const number = (kind, options = {}) => {
    const live = getFormat(), { digits = live.d ?? null, grouped = groups(live) } = options;
    const d = kind === "int" ? 0 : digits;
    const z = d === null ? (kind === "cur" || kind === "pct" ? ".00" : ".##") : d ? "." + "0".repeat(d) : "";
    const base = (grouped ? "#,0" : "0") + z;
    return { t: kind, d, s: kind === "cur" ? '"$"' + base : kind === "pct" ? base + "%" : base, grouped };
  };
  const digits = current.d ?? null, grouped = groups(current);
  const btn = (label, text, action, on = false) => h("button", { type: "button", "aria-label": label, title: label, disabled: !numeric, "aria-pressed": String(on), onclick: action }, text);
  return h("div", { class: "rstack" },
    h("select", { "aria-label": tr("Formato de columna"), disabled: !numeric && !date, onchange: (e) => {
      const value = e.target.value;
      commit(!value ? undefined : date ? { s: value } : number(value));
    } }, formats.map(([value, label]) => h("option", { value, selected: value === chosen }, label))),
    h("div", { class: "rstack-row" },
      btn("Moneda", "$", () => commit(number(getFormat().t === "cur" ? "dec" : "cur")), chosen === "cur"),
      btn("Porcentaje", "%", () => commit(number(getFormat().t === "pct" ? "dec" : "pct")), chosen === "pct"),
      btn(tr("Separador de millares"), "1 000", () => {
        const live = getFormat(); commit(number(live.t || "dec", { grouped: !groups(live) }));
      }, grouped && numeric),
      h("input", { type: "number", min: 0, max: 15, placeholder: "Auto", "aria-label": tr("Posiciones decimales"), value: digits ?? "",
        disabled: !numeric, style: "width:4.5em", onchange: (e) => {
          const kind = getFormat().t;
          if (e.target.checkValidity()) commit(number(kind === "int" ? "dec" : kind || "dec", { digits: e.target.value === "" ? null : +e.target.value }));
        } })));
}
const colCategory = () => {
  const { table, column } = selectedColumn(), type = colInfo({ table, column })?.type;
  return MET.catsFor(type).length > 1 ? MET.catField(table, column, type, MET.catOf(table, column), "ribbon-cat") : null;
};
const COL_TAB = () => [G("Estructura", colName, colTypeBox), G("Formato", colFormatBox),
  G("Propiedades", R("Resumen", "calc", "summarize", "big dd"), colCategory),
  G("Ordenar", R("Ordenar por\ncolumna", "table", "sortby", "big dd")), relaciones(),
  G("Cálculos", R("Nueva\nmedida", "calc", "newmeasure", "big"), R("Medida\nrápida", "bolt", "qm", "big"), R("Nueva\ncolumna", "newcol", "newcol", "big"), R("Nueva\ntabla", "newtable", "newtable", "big"))];
const MEA_TAB = () => [G("Estructura", () => h("div", { class: "rname" }, ico("tag", 16), h("label", {}, tr("Nombre")), h("input", { readonly: true, "aria-label": tr("Nombre de la medida"), value: selectedMeasure() || "" })),
  () => h("div", { class: "rname" }, h("label", {}, tr("Tabla de inicio")), h("input", { readonly: true, "aria-label": tr("Tabla de inicio"), value: S.model.measures.find((m) => m.name === selectedMeasure())?.home || "" }))), relaciones(),
  G("Cálculos", R("Nueva\nmedida", "calc", "newmeasure", "big"), R("Medida\nrápida", "bolt", "qm", "big")), G("Formato", R("Formato", "abc", "meafmt", "big dd"))];
CTXX = (ctx) => {
  const sel = S.view === "report" && S.sel && selV();
  const tabs = ctx === "report" && sel ? [["Formato", FMT_TAB], ...(sel.type === "textbox" ? [] : [["Datos y detalles", DET_TAB]])] : [];
  if (colInfo(selectedColumn()) && (ctx !== "report" || S.reportField?.kind === "column")) {
    tabs.push(["Herramientas de columna", COL_TAB]);
  }
  if ((ctx === "report" || ctx === "model") && S.model?.measures.some((m) => m.name === selectedMeasure())) {
    tabs.push(["Herramientas de medida", MEA_TAB]);
  }
  return tabs;
};
ACT.selectDataField = (f) => {
  const measure = f.kind === "measure" && S.model.measures.find((m) => m.name === f.name);
  if (S.view === "report") {
    S.reportField = f;
    S.fieldSel = measure ? measure.home : f.table;
    MST.tab = measure ? "Herramientas de medida" : "Herramientas de columna";
    setMenu(S.view);
  } else if (S.view === "data" && f.kind === "column") {
    S.dataTable = f.table;
    S.dataCol = f.column;
    MST.tab = "Herramientas de columna";
    setMenu(S.view);
    renderFields();
    renderData();
  } else if (S.view === "model") {
    S.cmeas = measure ? measure.name : null;
    const table = measure ? measure.home : f.table;
    if (tableOf(table)) MDL.select({ k: measure ? "meas" : "col", t: table, c: measure ? f.name : f.column });
  }
};
let ctxKey = "", pendKey = "";
function refreshCtx() {
  if (!S.report || !S.model || !MST.ctx) return;
  const { table, column } = selectedColumn();
  const k = JSON.stringify([S.view, S.sel, table, column, S.cmeas]);
  if (k === ctxKey) { pendKey = k; return; }
  if (k !== pendKey) { pendKey = k; return; } // selection must be stable for two polls (renders flicker S.sel)
  ctxKey = k; setMenu(S.view);
}
setInterval(refreshCtx, 200);
document.addEventListener("binam:view", () => { ctxKey = ""; });
// column header in the table view / measure in the field list select the matching tool tab
document.addEventListener("click", (e) => {
  const th = e.target.closest("#datapreview th");
  if (th && S.view === "data") {
    S.dataCol = th.textContent.trim();
    document.querySelectorAll("#datapreview th").forEach((x) => x.classList.toggle("on", x === th));
    MST.tab = "Herramientas de columna";
    setMenu(S.view);
  }
  if (e.target.closest("#mdl-diagram")) S.cmeas = null;
  if (S.reportField && e.target.closest("#canvaswrap")) { S.reportField = null; setMenu(S.view); }
}, true);
document.addEventListener("binam:view", (e) => { if (e.detail !== "data") S.dataCol = null; if (e.detail !== "model") S.cmeas = null; if (e.detail !== "report") S.reportField = null; });

/* ---------- TMDL view ---------- */
const TQ = (n) => (/^[\p{L}_][\p{L}\p{N}_]*$/u.test(n) ? n : "'" + n.replace(/'/g, "''") + "'");
const TT = { number: "double", int64: "int64", decimal: "double", currency: "decimal", percentage: "double", date: "dateTime", datetime: "dateTime", time: "dateTime", datetimezone: "dateTime", text: "string", bool: "boolean" };
// sin `only`, el modelo entero; las tablas automáticas de fecha no se escriben
const autoDate = (n) => /^(LocalDateTable|DateTableTemplate)_/i.test(n);
function toTmdl(model, only) {
  const out = [], mt = model.meta || {}, syn = (o) => (o && o.syn && o.syn.length ? ["\t\tannotation OpenBI_Synonyms = " + o.syn.join(", ")] : []); // Desktop keeps synonyms in the culture's linguistic metadata (not measured)
  for (const t of model.tables.filter((x) => (only ? x.name === only : !autoDate(x.name)))) {
    const ti = (mt.tables || {})[t.name] || {};
    out.push("table " + TQ(t.name));
    if (ti.date) out.push("\tdataCategory: Time");
    out.push(...(ti.syn && ti.syn.length ? ["\tannotation OpenBI_Synonyms = " + ti.syn.join(", ")] : []), "");
    for (const c of t.columns) {
      const ci = (mt.cols || {})[`${t.name}[${c.name}]`] || {};
      out.push("\tcolumn " + TQ(c.name), "\t\tdataType: " + (TT[c.dtype || c.type] || "string"));
      if (ti.date === c.name) out.push("\t\tisKey");
      if (ci.cat) out.push("\t\tdataCategory: " + ci.cat);
      out.push("\t\tsummarizeBy: " + (c.type === "number" ? "sum" : "none"), "\t\tsourceColumn: " + c.name);
      if (ci.folder) out.push("\t\tdisplayFolder: " + ci.folder);
      out.push(...syn(ci), "");
    }
    for (const m of model.measures.filter((x) => x.home === t.name)) {
      const ex = m.expression.trim(), mi = (mt.measures || {})[m.name] || {};
      out.push(/\n/.test(ex) ? "\tmeasure " + TQ(m.name) + " =" : "\tmeasure " + TQ(m.name) + " = " + ex);
      if (/\n/.test(ex)) out.push(...ex.split("\n").map((l) => "\t\t\t" + l.trimEnd()));
      if (mi.folder) out.push("\t\tdisplayFolder: " + mi.folder);
      out.push(...syn(mi), "");
    }
  }
  model.relationships.filter((r) => !only && !autoDate(r.from[0]) && !autoDate(r.to[0])).forEach((r, i) => {
    out.push("relationship rel" + (i + 1), "\tfromColumn: " + TQ(r.from[0]) + "." + TQ(r.from[1]), "\ttoColumn: " + TQ(r.to[0]) + "." + TQ(r.to[1]));
    if (r.both) out.push("\tcrossFilteringBehavior: bothDirections");
    if (!r.active) out.push("\tisActive: false");
    out.push("");
  });
  return out.join("\n").replace(/\s+$/, "") + "\n";
}
const unq = (s) => { s = s.trim(); return s[0] === "'" ? s.slice(1, -1).replace(/''/g, "'") : s; };
const refOf = (s) => { const m = s.trim().match(/^('(?:[^']|'')+'|[^.]+)\.(.+)$/); return m ? [unq(m[1]), unq(m[2])] : null; };
// parse the script into the objects Binam Data can apply (measures, relationships) and a list of problems
function parseTmdl(src) {
  const lines = src.split(/\r?\n/), res = { measures: [], rels: [], problems: [], tables: new Set() };
  let table = null, i = 0;
  const ind = (l) => l.match(/^\t*/)[0].length;
  while (i < lines.length) {
    const l = lines[i], t = l.trim(), n = i + 1; i++;
    if (!t || t.startsWith("///") || t.startsWith("//")) continue;
    if (ind(l) === 0) {
      let m;
      if ((m = t.match(/^(?:createOrReplace|create)$/))) continue;
      if ((m = t.match(/^table\s+(.+)$/))) { table = unq(m[1]); res.tables.add(table); continue; }
      if ((m = t.match(/^relationship\s+(.+)$/))) {
        const r = { from: null, to: null, both: false, active: true, line: n };
        while (i < lines.length && (!lines[i].trim() || ind(lines[i]) > 0)) { const p = lines[i].trim(); i++; let q; if ((q = p.match(/^fromColumn:\s*(.+)$/))) r.from = refOf(q[1]); else if ((q = p.match(/^toColumn:\s*(.+)$/))) r.to = refOf(q[1]); else if (/^crossFilteringBehavior:\s*bothDirections/.test(p)) r.both = true; else if (/^isActive:\s*false/.test(p)) r.active = false; }
        if (!r.from || !r.to) res.problems.push(`Línea ${n}: la relación necesita fromColumn y toColumn con formato Tabla.Columna.`); else res.rels.push(r);
        continue;
      }
      table = null; res.problems.push(`Línea ${n}: objeto no reconocido «${t.split(/\s/)[0]}».`); continue;
    }
    let m;
    if (ind(l) === 1 && (m = t.match(/^measure\s+((?:'(?:[^']|'')+'|[^=\s]+)(?:\s+[^=]*?)?)\s*=\s*(.*)$/))) {
      let ex = m[2];
      if (!ex) { const b = []; while (i < lines.length && (!lines[i].trim() || ind(lines[i]) > 1)) { b.push(lines[i].replace(/^\t{3}/, "")); i++; } ex = b.join("\n").trim(); }
      else while (i < lines.length && ind(lines[i]) > 2 && !/^\s*\w+:/.test(lines[i])) { ex += "\n" + lines[i].trim(); i++; }
      if (!table) res.problems.push(`Línea ${n}: la medida debe estar dentro de una tabla.`); else res.measures.push({ name: unq(m[1].trim()), home: table, expression: ex, line: n });
      while (i < lines.length && ind(lines[i]) > 1) i++;
      continue;
    }
    if (ind(l) === 1 && /^(column|partition|hierarchy)\s/.test(t)) res.cols = (res.cols || 0) + 1;
  }
  return res;
}
async function applyTmdl(dry) {
  const src = $("#tmdl-text").value, p = parseTmdl(src), log = [], bad = [...p.problems];
  const mm = S.model.measures, tbl = (n) => S.model.tables.some((t) => t.name === n);
  for (const t of p.tables) if (!tbl(t)) bad.push(`Tabla «${t}»: crear tablas desde TMDL no está soportado; usa Binam Queries o Nueva tabla.`);
  for (const m of p.measures) {
    if (!tbl(m.home)) continue;
    const cur = mm.find((x) => x.name === m.name);
    if (cur && cur.home === m.home && cur.expression.trim() === m.expression.trim()) continue;
    try { const v = await api("POST", "/api/measures/validate", { name: m.name, home: m.home, expression: m.expression }); if (!v.ok) { bad.push(`Medida «${m.name}» (línea ${m.line}): ${v.error}`); continue; } } catch (e) { bad.push(e.message); continue; }
    log.push({ k: "m", txt: (cur ? "Reemplazar" : "Crear") + " medida " + m.name, run: () => api("POST", "/api/measures", { name: m.name, home: m.home, expression: m.expression }) });
  }
  for (const r of p.rels) {
    const ok = (c) => S.model.tables.find((t) => t.name === c[0])?.columns.some((x) => x.name === c[1]);
    if (!ok(r.from) || !ok(r.to)) { bad.push(`Relación (línea ${r.line}): columna inexistente.`); continue; }
    if (S.model.relationships.some((x) => x.from.join() === r.from.join() && x.to.join() === r.to.join())) continue;
    log.push({ k: "r", txt: `Crear relación ${r.from.join("[")}] → ${r.to.join("[")}]`, run: () => api("POST", "/api/relationships", { from: r.from, to: r.to, both: r.both, active: r.active }) });
  }
  const out = $("#tmdl-out"), prob = $("#tmdl-prob");
  prob.textContent = tr("Problemas (") + bad.length + ")";
  if (dry || bad.length) {
    out.textContent = (dry ? tr("Vista previa de cambios:\n") : tr("No se aplicó nada:\n")) + (log.map((l) => " + " + l.txt).join("\n") || (bad.length ? "" : tr(" (sin cambios)"))) + (bad.length ? "\n\nProblemas:\n" + bad.map((b) => " ! " + b).join("\n") : "");
    tmdlTab("out"); return;
  }
  try { for (const l of log) S.model = await l.run(); renderAll(); $("#tmdl-text").value = toTmdl(S.model); out.textContent = log.length ? "Aplicado:\n" + log.map((l) => " + " + l.txt).join("\n") : tr("Sin cambios."); toast(tr("TMDL aplicado")); } catch (e) { out.textContent = "Error: " + e.message; }
  tmdlTab("out");
}
function tmdlTab(t) { document.querySelectorAll(".tm-bt").forEach((b) => b.classList.toggle("on", b.dataset.t === t)); $("#tmdl-prob-box").hidden = t !== "prob"; $("#tmdl-out").hidden = t !== "out"; }
function tmdlGutter() { const ta = $("#tmdl-text"), n = ta.value.split("\n").length; $("#tmdl-gut").textContent = Array.from({ length: n }, (_, i) => i + 1).join("\n"); $("#tmdl-gut").scrollTop = ta.scrollTop; }
// bienvenida propia con un ejemplo comentado: hasta que haya algo que aplicar, Aplicar y Vista previa están desactivados (R82)
const TMDL_WELCOME = [tr("// Vista TMDL: define o cambia objetos del modelo con un script."), "// Haz doble clic en una tabla de Datos > Modelo para generar su script; en «Tablas», el del modelo entero.", "//", tr("// Ejemplo (quita las barras para usarlo):"), "//", "// createOrReplace", "//", "// table Ventas", "//     measure 'Total' = SUM(Ventas[Cantidad])", ""].join("\n");
function tmdlSet(text) { $("#tmdl-text").value = text; tmdlGutter(); tmdlProblems(); }
function tmdlProblems() { const empty = !$("#tmdl-text").value.split(/\r?\n/).some((l) => l.trim() && !l.trim().startsWith("//")); $("#tmdl-apply").disabled = $("#tmdl-prev").disabled = empty;
  const p = parseTmdl($("#tmdl-text").value); $("#tmdl-prob").textContent = tr("Problemas ({0})", p.problems.length); $("#tmdl-prob-box").textContent = p.problems.join("\n") || tr("Sin problemas."); }
function buildTmdl() {
  const v = h("section", { id: "view-tmdl", class: "view" },
    h("div", { class: "tm-bar" }, h("button", { id: "tmdl-apply", class: "tm-b", onclick: () => ACT.tmdlapply() }, ico("upload", 14), tr("Aplicar")), h("button", { id: "tmdl-prev", class: "tm-b", onclick: () => ACT.tmdlprev() }, tr("Vista previa"))),
    h("div", { class: "tm-ed" }, h("pre", { id: "tmdl-gut", class: "tm-gut", "aria-hidden": "true" }, "1"), h("textarea", { id: "tmdl-text", class: "tm-ta", spellcheck: false, "aria-label": tr("Script TMDL"), wrap: "off", oninput: () => { tmdlGutter(); tmdlProblems(); }, onscroll: () => tmdlGutter(),
      onkeydown: (e) => { if (e.key === "Tab") { e.preventDefault(); document.execCommand("insertText", false, "\t"); } } })),
    h("div", { class: "tm-bot" }, h("div", { class: "tm-bts" }, h("button", { class: "tm-bt on", "data-t": "prob", id: "tmdl-prob", onclick: () => tmdlTab("prob") }, tr("Problemas (0)")), h("button", { class: "tm-bt", "data-t": "out", onclick: () => tmdlTab("out") }, tr("Salida"))),
      h("pre", { id: "tmdl-prob-box", class: "tm-pre" }, tr("Sin problemas.")), h("pre", { id: "tmdl-out", class: "tm-pre", hidden: true })),
    h("div", { class: "tm-tabs" }, h("button", { class: "tm-sc on" }, "Script 1"), h("button", { class: "tm-sc add", "aria-label": tr("Nuevo script"), onclick: () => tmdlSet(TMDL_WELCOME) }, ico("plus", 13))));
  $("main").append(v);
}
Object.assign(ACT, {
  tmdlapply: () => applyTmdl(false), tmdlprev: () => applyTmdl(true),
  tmdlreload: (only) => tmdlSet(toTmdl(S.model, only)),
  tmdlfmt: () => { const ta = $("#tmdl-text"); ta.value = ta.value.split(/\r?\n/).map((l) => l.replace(/\s+$/, "").replace(/^( {4}|  )+/, (s) => "\t".repeat(Math.floor(s.length / (s.startsWith("    ") ? 4 : 2))))).join("\n").replace(/\n{3,}/g, "\n\n"); tmdlGutter(); },
  tmdlfind: () => findIn("#tmdl-text", () => { tmdlGutter(); tmdlProblems(); }),
  daxfind: () => findIn("#dax-editor", (ta) => ta.dispatchEvent(new Event("input"))),
});
function findIn(sel, changed) {
    const f = h("input", { id: "fd-q", placeholder: tr("Buscar") }), r = h("input", { id: "fd-r", placeholder: tr("Reemplazar por") }), ta = $(sel), out = h("div", { class: "muted" });
    const next = () => { const i = ta.value.indexOf(f.value, ta.selectionEnd); const j = i < 0 ? ta.value.indexOf(f.value) : i; if (!f.value || j < 0) { out.textContent = tr("No se encontró."); return false; } ta.focus(); ta.setSelectionRange(j, j + f.value.length); out.textContent = ""; return true; };
    const m = dlg(tr("Buscar y reemplazar"), [f, r, out], []);
    m.querySelector(".md-f").append(h("button", { id: "fd-next", onclick: next }, tr("Buscar siguiente")), h("button", { id: "fd-all", onclick: () => { if (f.value) { ta.value = ta.value.split(f.value).join(r.value); changed(ta); out.textContent = tr("Reemplazado."); } } }, tr("Reemplazar todo")), h("span", { class: "sp" }), closeBtn(m));
}
MENU.tmdl = { tabs: ["Archivo", "Inicio", "Ayuda"], def: "Inicio", panels: {
  Archivo: archivo, Ayuda: ayuda,
  Inicio: () => [G("Portapapeles", R("Pegar", "paste", "tmdlpaste", "big"), [R("Cortar", "cut", "tmdlcut", ""), R("Copia", "copy", "tmdlcopy", "")]),
    G("Edición", R("Formato", "indent", "tmdlfmt", "big"), R("Buscar", "search", "tmdlfind", "big"), R("Reemplazar", "lang", "tmdlfind", "big"), R("Paleta de\ncomandos", "abbox", "cmdpal", "big"))],
} };
Object.assign(ACT, {
  tmdlcopy: () => { const t = $("#tmdl-text"); navigator.clipboard?.writeText(t.value.slice(t.selectionStart, t.selectionEnd)); },
  tmdlcut: () => { const t = $("#tmdl-text"); navigator.clipboard?.writeText(t.value.slice(t.selectionStart, t.selectionEnd)); t.focus(); document.execCommand("delete"); },
  tmdlpaste: async () => { try { const x = await navigator.clipboard.readText(); $("#tmdl-text").focus(); document.execCommand("insertText", false, x); } catch { info("Pegar", tr("El navegador no permitió leer el portapapeles. Usa Ctrl+V dentro del editor.")); } },
});
CTX_OF.tmdl = "tmdl";
let beforeTmdl;
document.addEventListener("binam:view", (e) => {
  if (e.detail === "tmdl") {
    beforeTmdl ??= S.dtab;
    ACT.dtab("model");
  } else if (beforeTmdl != null || e.detail !== "model" && e.detail !== "dax" && S.dtab !== "tables") {
    ACT.dtab(e.detail === "report" || e.detail === "data" ? "tables" : beforeTmdl);
    beforeTmdl = null;
  }
  if (e.detail === "tmdl" && !$("#tmdl-text").dataset.init) { tmdlSet(TMDL_WELCOME); $("#tmdl-text").dataset.init = "1"; } });

/* ---------- controles que antes solo avisaban ---------- */
ACT.morevisuals = () => ddMenu("morevisuals");

// Paleta de comandos: las órdenes de la cinta que está a la vista, filtrables; Intro ejecuta la primera
ACT.cmdpal = () => {
  const all = [...document.querySelectorAll("#ribbon .rbtn")].filter((b) => b.dataset.act !== "cmdpal");
  const q = h("input", { id: "pal-q", placeholder: tr("Buscar"), "aria-label": tr("Buscar un comando") }), list = h("div", { class: "pal-list", style: "display:flex;flex-direction:column;max-height:50vh;overflow:auto" });
  const draw = () => list.replaceChildren(...all.filter((b) => b.getAttribute("aria-label").toLowerCase().includes(q.value.trim().toLowerCase())).map((b) => h("button", { class: "pal-it", onclick: (e) => { e.stopPropagation(); m.remove(); b.click(); } }, b.getAttribute("aria-label"))));
  q.addEventListener("input", draw); q.addEventListener("keydown", (e) => { if (e.key === "Enter") list.querySelector("button")?.click(); });
  const m = dlg(tr("Paleta de comandos"), [q, list], []); draw(); q.focus();
};

const daxSel = () => { const t = $("#dax-editor"); return t.value.slice(t.selectionStart, t.selectionEnd); };
Object.assign(ACT, {
  daxcopy: () => navigator.clipboard?.writeText(daxSel()),
  daxcut: () => { navigator.clipboard?.writeText(daxSel()); $("#dax-editor").focus(); document.execCommand("delete"); },
  daxpaste: async () => { try { const x = await navigator.clipboard.readText(); $("#dax-editor").focus(); document.execCommand("insertText", false, x); } catch { info("Pegar", tr("El navegador no permitió leer el portapapeles. Usa Ctrl+V dentro del editor.")); } },
});

/* Confidencialidad: etiqueta guardada en el informe (report.sensitivity), visible en la barra de estado y en PDF, PowerPoint e imágenes. No cifra ni restringe. */
const LABELS = ["Público", "General", "Confidencial", "Altamente confidencial"];
function showLabel() {
  let el = $("#st-sens");
  if (!el) { el = h("span", { id: "st-sens" }); $("#st-left").after(el); }
  const t = S.report?.sensitivity || ""; el.textContent = t ? tr("Confidencialidad: {0}", tr(t)) : ""; el.hidden = !t;
}
/* Lenguaje: el mismo ajuste que Opciones; se aplica al reiniciar para no perder cambios */
ACT.langmenu = () => popmenu([["es", "Español"], ["en", "English"]].map(([v, t]) => [t + (I18N.lang === v ? " ✓" : ""), () => { I18N.set(v); ACT.notice(tr("Idioma de la interfaz"), tr("Se aplicará al reiniciar Binam Data.")); }]));
ACT.sensitivity = () => {
  const cur = S.report.sensitivity || "";
  popmenu([...[["", "Sin etiqueta"], ...LABELS.map((l) => [l, l])].map(([v, l]) => [tr(l) + (cur === v ? " ✓" : ""), () => { if (v) S.report.sensitivity = v; else delete S.report.sensitivity; saveReport(); showLabel(); }]),
    [tr(PROT.etiqueta()).replace("\n", " "), () => ACT.proteger()]]);
};

/* Actualización automática de página: cada N segundos vuelve a ejecutar las consultas y redibuja (report.pages[].autoRefresh) */
let lastAuto = Date.now();
setInterval(() => {
  const s = S.report && !S.paused && S.view === "report" && page()?.autoRefresh;
  if (!s || Date.now() - lastAuto < s * 1000 || document.querySelector(".mdl-modal")) return;
  lastAuto = Date.now(); refreshModel(true);
}, 1000);
ACT.pagerefresh = () => {
  const n = h("input", { id: "pr-secs", type: "number", min: 0, max: 86400, value: page().autoRefresh || 0, "aria-label": tr("Segundos entre actualizaciones") });
  const m = dlg(tr("Actualización automática de página"), [h("p", {}, tr("Vuelve a ejecutar las consultas y redibuja esta página a intervalos fijos mientras está a la vista. 0 la desactiva.")), h("label", { class: "gdf-row" }, tr("Segundos entre actualizaciones"), n)], []);
  m.querySelector(".md-f").append(h("span", { class: "sp" }), h("button", { class: "primary", id: "pr-ok", onclick: () => { const v = Math.max(0, Math.round(+n.value || 0)); if (v) page().autoRefresh = v; else delete page().autoRefresh; lastAuto = Date.now(); saveReport(); m.remove(); } }, tr("Aceptar")), h("button", { onclick: () => m.remove() }, tr("Cancelar")));
};

/* Pausar objetos visuales: mientras está en pausa no se vuelve a consultar ni redibujar; al reanudar se dibuja todo */
ACT.pausevis = () => {
  S.paused = !S.paused;
  document.body.classList.toggle("vis-paused", S.paused);
  toast(S.paused ? tr("Objetos visuales en pausa") : tr("Objetos visuales reanudados"));
  if (!S.paused) renderCanvas();
};

/* Formato de la medida seleccionada (meta.measures[nombre].fmt, el mismo que usan los objetos visuales) */
ACT.meafmt = () => {
  const name = selectedMeasure(); if (!name) return;
  const cur = S.model.meta?.measures?.[name]?.fmt?.t || "";
  popmenu([["", "General"], ["int", "Número entero"], ["dec", "Número decimal"], ["cur", "Moneda"], ["pct", "Porcentaje"]].map(([t, l]) => [tr(l) + (cur === t ? " ✓" : ""), async () => { await MDL.setMeta("measures", name, { fmt: t ? { t, d: t === "int" ? 0 : 2 } : undefined }); renderAll(); }]));
};
document.addEventListener("DOMContentLoaded", () => {
  const rc = window.renderCanvas; window.renderCanvas = function () { showLabel(); if (S.paused && $("#canvas .visual")) return; return rc.apply(this, arguments); };
  const rv = window.redrawVisual; window.redrawVisual = function () { if (S.paused) return; return rv.apply(this, arguments); };
});

/* ---------- boot ---------- */
document.addEventListener("DOMContentLoaded", () => {
  buildTmdl(); applyOpt();
  $("#leftnav [data-view=tmdl]")?.classList.remove("dis");
  $("#leftnav [data-view=tmdl]")?.removeAttribute("aria-disabled");
  // wrap renderCanvas so the theme survives re-renders and new pages
  const rc = window.renderCanvas; window.renderCanvas = function () { const r = rc.apply(this, arguments); applyTheme(); return r; };
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") document.querySelectorAll(".mdl-menu,.mdl-modal").forEach((x) => x.remove()); });
  loadedOpt();
});
function loadedOpt() { S.grid = !!OPT.grid; const t = setInterval(() => { if (S.report) { clearInterval(t); applyTheme(); syncThemeBtns(); $("#canvas").classList.toggle("grid", S.grid); } }, 150); }
})();

/* ---------- barra de título como Desktop (notes/53 fila 9): «Guardado por última vez: Hoy a las 3:58 p. m.» ----------
   app.js escribe «Guardado por última vez: HH:MM» tras cada guardado en el servidor; aquí se reescribe con el formato de Desktop. */
(() => {
  const el = document.querySelector("#savedat"); if (!el) return;
  const fmt = (d) => tr("Guardado por última vez: Hoy a las ") + d.toLocaleTimeString(I18N.lang === "en" ? "en-US" : "es-ES", { hour: "numeric", minute: "2-digit", hour12: true });
  let busy = false;
  new MutationObserver(() => { if (busy || !/^Guardado por última vez: \d{1,2}:\d{2}$/.test(el.textContent)) return; busy = true; el.textContent = fmt(new Date()); busy = false; }).observe(el, { childList: true, characterData: true, subtree: true });
  window.titleSavedLabel = fmt;
})();

/* ---------- abrir en la página activa guardada (notes/53 fila 1) ----------
   Campo que lee la interfaz: report.activePage (id, nombre o índice de la página; también se acepta report.activePageName). Si el servidor no lo entrega,
   no cambia nada: se abre en la primera página como hasta ahora. Solo se aplica una vez, al cargar. */
(() => {
  const loadAll0 = window.loadAll; if (typeof loadAll0 !== "function") return;
  let done = false;
  window.loadAll = async function () {
    const r = await loadAll0.apply(this, arguments);
    if (done || !S.report) return r; done = true;
    const ap = S.report.activePage ?? S.report.activePageName, pages = S.report.pages || [];
    const i = ap == null ? -1 : typeof ap === "number" ? ap : pages.findIndex((p) => p.id === ap || p.name === ap);
    if (i > 0 && pages[i] && S.page !== i) { S.page = i; S.sel = S.cross = null; renderAll(); }
    return r;
  };
})();
