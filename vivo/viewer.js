"use strict";
/* Visor de datos vivos (web/vivo.js lo usa; ver docs/PLAN-PPTX-VIVO.md).
   Es la propia aplicación recortada: los mismos dibujantes y el mismo lienzo, pero `fetch` contesta las consultas con lo
   guardado al exportar, así que nada sale a la red. El informe que llega es contenido no confiable.
   Se usa en tres sitios: el complemento de PowerPoint (datos en Office settings `binamData`), la página web (data.json)
   y, dentro de la app, un marco oculto que captura las respuestas del motor real (window.parent.__VIVO_HOST__).
   Cargado en la app solo define window.VIVOLIB; arranca cuando <html> lleva data-vivo. */
(() => {
const SCRIPTS = ["i18n.js", "lang/en-base.js", "lang/en-pq.js", "lang/en-visuals.js", "lang/en-model.js", "lang/en-server.js", "lang/en-desktop.js",
  "fmtval.js", "icons_fluent.js", "icons.js", "shell.js", "dialogos.js", "app.js", "charts.js", "viz.js", "m5.js", "interact.js",
  "model.js", "formats.js", "getdata.js", "params.js", "calcgroup.js", "vcalc.js", "elements.js", "spark.js", "ribbon3.js", "chrome.js", "hier.js", "meta.js", "pagefmt.js", "formats_extra.js", "datapane.js"];
/* Lista cerrada. Lo que no esté aquí se muestra como imagen: nada de R, Python, visuales propios ni mapas. */
const LIVE = new Set(["stackbar", "stackcol", "bar", "column", "pctbar", "pctcol", "line", "area", "stackarea", "pctarea", "combo", "combostack",
  "ribbon", "waterfall", "funnel", "scatter", "pie", "donut", "treemap", "gauge", "kpi", "card", "multicard", "table", "matrix", "slicer"]);
const PASSIVE = new Set(["textbox", "shape", "image", "button", "navigator"]);
/* todo lo que necesita la página del visor, además de index.html y data.json (src/sitio.rs lleva la misma lista) */
const FILES = [...SCRIPTS, "vivo/cifrado.js", "vivo/viewer.js", "style.css", "vivo/viewer.css"];
const PNG = /^data:image\/png;base64,[A-Za-z0-9+/=]+$/;

const clone = (x) => (x === undefined ? x : JSON.parse(JSON.stringify(x)));
const stable = (x) => (Array.isArray(x) ? "[" + x.map(stable).join(",") + "]" : x && typeof x === "object"
  ? "{" + Object.keys(x).filter((k) => x[k] !== undefined).sort().map((k) => JSON.stringify(k) + ":" + stable(x[k])).join(",") + "}" : JSON.stringify(x) ?? "null");
/* la petición entera (con sus filtros) es la clave; el rol se aplica al capturar y no viaja */
const keyOf = (q) => { const { as, user, ...rest } = q || {}; return stable(rest); };

function sanitizeVisual(v) {
  if (!v || typeof v !== "object") return null;
  const id = String(v.id), box = { id, x: +v.x || 0, y: +v.y || 0, w: +v.w || 1, h: +v.h || 1 };
  if (v.vivoStill || (!LIVE.has(v.type) && !PASSIVE.has(v.type))) return { ...box, type: "textbox", vivoStill: true, hidden: !!v.hidden, fields: {} };
  const out = { ...v, ...box };
  for (const k of ["script", "syncGroup", "syncClone"]) delete out[k];
  if (out.action && out.action.type !== "page") delete out.action; // ni enlaces externos ni marcadores
  out.fields = out.fields || {};
  return out;
}
/* Las páginas ocultas y de información sobre herramientas no se ven: sus datos no viajan. */
const shownPage = (p) => !p.hidden && p.size?.type !== "tooltip";
function sanitizeReport(report) {
  const out = { ...report, pages: (report?.pages || []).filter(shownPage).map((p) => ({
    ...p,
    // un objeto oculto no se dibuja, salvo que sea un segmentador: sigue filtrando
    visuals: (p.visuals || []).filter((v) => v && (!v.hidden || v.type === "slicer")).map(sanitizeVisual).filter(Boolean),
  })) };
  return scrub(out);
}
/* Nada que el visor no use: el informe puede llevar paquetes de visuales propios, filtros sin aplicar tal como venían en el
   .pbix, nombres de campos ocultos e imágenes de páginas que no viajan. */
function scrub(out) {
  for (const k of ["bookmarks", "queries", "meta", "githubPages", "hiddenFields", "mdlCards"]) delete out[k];
  if (out.pbi) {
    const { theme, baseTheme, baseThemeDefaults, resources, legacyLayout } = out.pbi;
    out.pbi = { theme, baseTheme, baseThemeDefaults, legacyLayout: legacyLayout && { baseTheme: legacyLayout.baseTheme } };
  }
  const bare = ({ unmapped, filterConfigExtra, dropped, droppedProj, ...rest }) => rest;
  out.pages = out.pages.map((p) => ({ ...p, ...(p.pbi && { pbi: bare(p.pbi) }), visuals: p.visuals.map((v) => (v.pbi ? { ...v, pbi: bare(v.pbi) } : v)) }));
  if (out.pbi?.resources) {
    const { resources, ...pbi } = out.pbi, text = JSON.stringify({ ...out, pbi });
    out.pbi = { ...pbi, resources: Object.fromEntries(Object.entries(resources).filter(([name]) => text.includes(JSON.stringify(name).slice(1, -1)))) };
  }
  return out;
}

/* index.html del visor a partir del de la app: el mismo DOM, sin sus scripts. */
function viewerIndex(index, { addin = false } = {}) {
  const office = "https://appsforoffice.microsoft.com https://ajax.aspnetcdn.com";
  const csp = `default-src 'none'; script-src 'self'${addin ? " " + office : ""}; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src ${addin ? "'none'" : "'self'"}; form-action 'none'; base-uri 'none'; object-src 'none'`;
  const body = index.slice(index.indexOf("<body"), index.lastIndexOf("</body>"))
    .replace(/<div id="startup-splash"[\s\S]*?(?=<header)/, "")
    .replace(/<script\b[^>]*><\/script>/g, "");
  const locale = /data-locale="([\w-]*)"/.exec(index)?.[1] || "";
  return `<!doctype html>
<html lang="es" data-vivo="1" data-locale="${locale}">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Binam Data</title>
<link rel="stylesheet" href="style.css">
<link rel="stylesheet" href="vivo/viewer.css">
</head>
${body}${addin ? `<script src="https://appsforoffice.microsoft.com/lib/1/hosted/office.js"></script>\n` : ""}<script src="vivo/cifrado.js"></script>
<script src="vivo/viewer.js"></script>
</body>
</html>
`;
}

window.VIVOLIB = { SCRIPTS, FILES, LIVE, PASSIVE, keyOf, sanitizeReport, shownPage, shell: viewerIndex };
if (!document.documentElement.hasAttribute("data-vivo")) return;

/* ====================== arranque del visor ====================== */
const host = (() => { try { return window.parent !== window ? window.parent.__VIVO_HOST__ : null; } catch { return null; } })();
const netFetch = window.fetch.bind(window);
/* preferencias solo en memoria: el marco de captura comparte origen con la app y no debe tocar las suyas */
const memory = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, x) => m.set(k, String(x)), removeItem: (k) => m.delete(k), clear: () => m.clear(), key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; } }; };
for (const k of ["localStorage", "sessionStorage"]) try { Object.defineProperty(window, k, { configurable: true, value: memory() }); } catch { /* se queda el del navegador */ }

/* solo lectura: nada de arrastrar, editar, menús ni atajos; los clics en los datos y los controles siguen */
for (const type of ["mousedown", "dblclick", "contextmenu", "keydown", "dragstart", "drop"]) window.addEventListener(type, (e) => {
  if (e.target.closest?.("#vivo-clave")) return; // la contraseña se escribe y se pega con normalidad
  if (type === "keydown" && ["Tab", "Enter", " ", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key) && e.target.closest?.("input,button,select")) return;
  if (type === "mousedown" && e.target.closest?.("input,select,.sl-list")) return;
  e.stopPropagation();
  if (type !== "mousedown" && type !== "keydown") e.preventDefault();
}, true);

const say = (text) => { const p = document.createElement("p"); p.id = "vivo-msg"; p.textContent = text; document.body.replaceChildren(p); };
const EN = () => window.I18N?.lang === "en" || (!window.I18N && !/^es\b/i.test(navigator.language));
const nothing = () => (EN() ? "This file does not contain a report." : "Este archivo no contiene ningún informe.");

function officeData() {
  return new Promise((ok) => window.Office.onReady(() => {
    const raw = window.Office.context?.document?.settings?.get("binamData");
    ok(typeof raw === "string" ? JSON.parse(raw) : raw || null);
  }));
}
/* Pide la contraseña hasta que el contenido se abre. No se guarda en ningún sitio. */
function unlock(box) {
  const t = (es, en) => (EN() ? en : es);
  const broken = () => { say(t("El archivo protegido no es válido.", "The protected file is not valid.")); return null; };
  try { window.CIFRADO.revisar(box); } catch { return broken(); }
  if (!window.crypto?.subtle) { say(t("Abre esta página con https para poder descifrarla.", "Open this page over https to decrypt it.")); return null; }
  const el = (tag, props) => Object.assign(document.createElement(tag), props);
  const panel = el("div", { id: "vivo-clave" });
  const input = el("input", { type: "password", id: "vivo-password", autocomplete: "off" });
  const button = el("button", { type: "button", id: "vivo-abrir", textContent: t("Abrir", "Open") });
  const status = el("p", { id: "vivo-error" });
  status.setAttribute("role", "alert");
  input.setAttribute("aria-label", t("Contraseña", "Password"));
  panel.append(el("p", { textContent: t("Este informe está protegido con contraseña.", "This report is password protected.") }), input, " ", button, status);
  document.body.append(panel);
  input.focus();
  return new Promise((ok) => {
    let busy = false;
    const open = async () => {
      if (busy || !input.value) return;
      busy = true; button.disabled = true;
      status.textContent = t("Abriendo…", "Opening…");
      try {
        const data = JSON.parse(await window.CIFRADO.abrir(box, input.value));
        panel.remove();
        ok(data);
      } catch {
        status.textContent = t("Contraseña incorrecta, o el archivo ha sido alterado.", "Wrong password, or the file has been altered.");
        busy = false; button.disabled = false;
        input.select();
      }
    };
    button.addEventListener("click", open);
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") open(); });
  });
}
/* La web publicada solo admite datos cifrados; el complemento de PowerPoint, cifrados o no, según se exportara. */
async function readData() {
  if (host) return host.data;
  if (window.__BINAM_DATA__) return window.__BINAM_DATA__;
  if (window.Office) {
    const stored = await officeData();
    return window.CIFRADO.esSobre(stored) ? unlock(stored) : stored;
  }
  const r = await netFetch("data.json");
  const box = r.ok ? await r.json() : null;
  return window.CIFRADO.esSobre(box) ? unlock(box) : null;
}

let DATA, inflight = 0;
const used = new Set(); // claves usadas desde el último reinicio (captura)
const missing = []; // claves pedidas que no viajan (para las pruebas)
const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
async function answer(url, opt) {
  const path = String(url).split("?")[0], method = opt?.method || "GET";
  if (path === "/api/model") return reply(DATA.model);
  if (path === "/api/report") return reply(method === "GET" ? DATA.report : {});
  if (path === "/api/idioma") return reply({});
  if (path !== "/api/query" || method !== "POST") return reply({ error: "no" }, 404);
  const body = JSON.parse(opt.body), key = keyOf(body);
  let hit = Object.hasOwn(DATA.cache, key) ? DATA.cache[key] : null;
  if (!hit && host) hit = DATA.cache[key] = await host.query(body);
  if (!hit) missing.push(key);
  if (!hit) return reply({ error: tr("Este dato no se guardó al exportar") }, 400);
  used.add(key);
  return hit.__error ? reply({ error: String(hit.__error) }, 400) : reply(hit);
}
window.fetch = async (url, opt) => { inflight++; try { return await answer(url, opt); } finally { inflight--; } };

const loadScript = (src) => new Promise((ok, no) => {
  const s = document.createElement("script");
  s.src = src; s.onload = ok; s.onerror = () => no(new Error(src));
  document.body.append(s);
});

async function main() {
  DATA = await readData();
  if (document.getElementById("vivo-msg")) return;
  if (!DATA || DATA.v !== 1 || !DATA.report || !Array.isArray(DATA.report.pages) || !DATA.model) return say(nothing());
  DATA.cache = DATA.cache || {};
  if (host) DATA.report = host.data.report = sanitizeReport(DATA.report);
  else DATA.report = sanitizeReport(DATA.report);
  if (!DATA.report.pages.length) return say(nothing());
  document.documentElement.dataset.locale = String(DATA.locale || "");
  window.BINAM_LANG = DATA.lang === "en" ? "en" : "es";
  window.__BINAM_NATIVE__ = undefined;
  if (DATA.now) window.BINAM_NOW = DATA.now; // los filtros de fecha relativa usan el instante de la exportación
  // el editor de consultas no viaja: la cinta (oculta) solo necesita saber que no hay nada reciente
  window.HOME = { recent: () => [], hasParams: () => false, settings() {}, open() {}, src() {} };
  window.PQ = { dirty: false };
  window.DAXV = { load: async () => {}, flush: async () => {} };
  window.CustomVisual = { wells: () => [], buttons: () => [], accepts: () => false, format() {}, draw() {}, saveObjects() {}, pick() {} }; // nunca hay código de visuales propios
  for (const s of SCRIPTS) await loadScript(s);
  const states = new Set(DATA.states || []);
  const pending = [];
  const drawn = window.drawVisual;
  window.drawVisual = function (v, body, ...rest) {
    let p;
    if (v.vivoStill) {
      const el = body.closest(".visual"), src = DATA.still?.[v.id];
      if (el && PNG.test(src || "")) { const img = document.createElement("img"); img.src = src; img.alt = ""; el.className = "visual vivo-still"; el.removeAttribute("style"); window.place(el, v, PAGE_W / COLS); el.replaceChildren(img); }
      p = Promise.resolve();
    } else p = drawn.call(this, v, body, ...rest);
    pending.push(p);
    return p;
  };
  // paneles de edición ocultos: no se dibujan (el modelo que viaja solo tiene lo que usan los objetos visuales)
  for (const f of ["renderData", "renderModel", "renderFields", "renderViz", "updateStatus"]) window[f] = () => {};
  window.saveReport = () => {};
  window.flushReport = () => Promise.resolve();
  M5.pageTip = () => false;
  document.dispatchEvent(new Event("DOMContentLoaded"));
  await new Promise((ok) => document.addEventListener("binam:startup-settled", ok, { once: true }));

  /* ---------- una selección cada vez ---------- */
  const slicers = () => page().visuals.filter((v) => v.type === "slicer");
  const sigOf = (v) => stable([v.selected || [], v.range || null]);
  let base = new Map(), last = { cross: null, sl: new Map() }, capture = !!host;
  const remember = () => { last = { cross: clone(S.cross), sl: new Map(slicers().map((v) => [v.id, clone([v.selected || [], v.range || null])])) }; };
  const setSlicer = (v, [sel, range]) => { v.selected = clone(sel); v.range = clone(range); };
  const startPage = () => {
    pbiSlicerInit(page());
    base = new Map(slicers().map((v) => [v.id, clone([v.selected || [], v.range || null])]));
    S.cross = null;
    remember();
  };
  const resetToBase = (except) => { for (const v of slicers()) if (v !== except && base.has(v.id)) setSlicer(v, base.get(v.id)); };
  const stateOf = () => {
    if (S.cross) return stable([page().id, "x", S.cross.vid, S.cross.values]);
    const changed = slicers().find((v) => sigOf(v) !== stable(base.get(v.id)));
    return changed ? stable([page().id, "s", changed.id, [changed.selected || [], changed.range || null]]) : null;
  };
  /* deja como mucho una selección: la última que se ha tocado, con un solo valor */
  function normalize() {
    const changed = slicers().find((v) => last.sl.has(v.id) && sigOf(v) !== stable(last.sl.get(v.id)));
    if (changed) {
      const [prev, prevRange] = last.sl.get(changed.id), nodes = changed.range?.h?.nodes;
      if (nodes) {
        const before = new Set((prevRange?.h?.nodes || []).map(stable)), added = nodes.filter((n) => !before.has(stable(n)));
        if (nodes.length > 1) setSlicer(changed, added.length ? hierSelection(changed, added.at(-1)) : base.get(changed.id));
      } else if ((changed.selected || []).length > 1 && !changed.range) {
        const added = changed.selected.filter((x) => !prev.includes(x));
        if (added.length === 1) changed.selected = added; else setSlicer(changed, base.get(changed.id));
      }
      S.cross = null;
      resetToBase(changed);
    } else if (S.cross && stable(S.cross) !== stable(last.cross)) {
      S.cross.values = S.cross.values.slice(-1);
      resetToBase();
    }
  }
  const rows = new Map(); // filas de cada segmentador, para las jerarquías
  function hierSelection(v, path) {
    const inc = (rows.get(v.id) || []).filter((t) => path.every((x, i) => t[i] === x)), lv = {};
    for (let k = 0; k < v.fields.groups.length; k++) lv[k] = [...new Set(inc.map((t) => t[k]))];
    return [[...new Set(Object.values(lv).flat())], { h: { nodes: [path], lv } }];
  }

  const render0 = window.renderCanvas;
  let pageId = null;
  window.renderCanvas = function (...args) {
    if (pageId !== page().id) {
      // al cambiar de página se vuelve a como estaba al exportar
      if (pageId !== null && !capture) { const old = DATA.report.pages.find((p) => p.id === pageId); for (const v of old?.visuals || []) if (v.type === "slicer" && base.has(v.id)) setSlicer(v, base.get(v.id)); }
      pageId = page().id;
      startPage();
    } else if (!capture) {
      normalize();
      const id = stateOf();
      if (id && !states.has(id)) {
        S.cross = clone(last.cross);
        for (const v of slicers()) if (last.sl.has(v.id)) setSlicer(v, last.sl.get(v.id));
        toast(tr("Esta selección no se guardó al exportar"));
      }
      remember();
    }
    pending.length = 0;
    return render0.apply(this, args);
  };

  const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
  async function settle() {
    for (let i = 0; i < 2000; i++) {
      const n = pending.length;
      await Promise.allSettled(pending);
      await sleep(10);
      if (!inflight && pending.length === n) return;
    }
  }
  if (host) S.z = 1; // la captura mide las zonas a tamaño real; el visor ajusta la página a la ventana
  async function setPage(i) { if (pageId !== null) resetToBase(); S.page = i; S.sel = null; S.cross = null; pageId = null; renderPages(); renderCanvas(); await settle(); }
  await setPage(0);
  if (!host) window.__viewer = { done: true, missing, settle, states: () => [...states], setPage };
  else {
    /* ---------- captura (solo dentro de la app) ---------- */
    const toggle = window.toggleCross;
    let record = null;
    window.toggleCross = function (v, val) { if (record) record(v, val); else return toggle.apply(this, arguments); };
    const boxes = () => new Map([...document.querySelectorAll("#canvas .visual")].map((el) => [el.dataset.id, el]));
    async function targets() {
      const out = new Map(), els = boxes(), skipped = [];
      const add = (t, el) => { const k = stable([t.kind, t.vid, t.val]); if (!out.has(k)) out.set(k, { ...t, els: [] }); if (el) out.get(k).els.push(el); };
      for (const v of page().visuals) {
        const el = els.get(v.id);
        if (!el || v.hidden || v.vivoStill || !LIVE.has(v.type)) continue;
        if (v.type === "slicer") {
          if (!v.fields.groups?.length) continue;
          if (el.querySelector(".slicer.between, .sl-date, .slicer.input")) { skipped.push(v.id); continue; }
          const q = queryFor(v); q.limit = 0;
          const r = await api("POST", "/api/query", q).catch(() => null);
          if (!r) continue;
          rows.set(v.id, r.rows);
          const depth = v.fields.groups.length;
          if (depth > 1) {
            const paths = new Map();
            for (const t of r.rows) for (let n = 1; n <= depth; n++) paths.set(stable(t.slice(0, n)), t.slice(0, n));
            const tops = [...el.querySelectorAll('.slh-row[data-lv="0"] label')], seen = [...new Set(r.rows.map((t) => t[0]))];
            for (const p of paths.values()) add({ kind: "s", vid: v.id, val: hierSelection(v, p) }, p.length === 1 ? tops[seen.indexOf(p[0])] : null);
          } else {
            const marks = [...el.querySelectorAll(".sl-items label:not(.all), .tiles .tile, .dual .none")];
            r.rows.forEach((row, i) => add({ kind: "s", vid: v.id, val: [[row[0]], v.range && el.querySelector(".slider") ? v.range : null] }, marks[i]));
          }
        } else {
          for (const node of el.querySelectorAll(".vb .mk, .vb tr, .vb td.mlab, .vb .mrc-card, .vb path, .vb rect, .vb circle, .vb .li, .vb .band, .vb [data-cat]")) {
            record = (who, val) => add({ kind: "x", vid: who.id, val }, node);
            node.dispatchEvent(new MouseEvent("click", { bubbles: true }));
            record = null;
          }
        }
      }
      return { list: [...out.values()], skipped };
    }
    /* id del estado al que lleva un objetivo (null = volver a como estaba) */
    const idOf = (t) => {
      if (t.kind === "x") return stable([page().id, "x", t.vid, [t.val]]);
      const [sel, range] = t.val;
      return stable(t.val) === stable(base.get(t.vid)) ? null : stable([page().id, "s", t.vid, [sel, range]]);
    };
    async function apply(t) {
      S.cross = null; resetToBase();
      const v = visual(t.vid);
      if (t.kind === "x") toggle(v, t.val); else { setSlicer(v, t.val); renderCanvas(); }
      await settle();
    }
    async function reset() { S.cross = null; resetToBase(); renderCanvas(); await settle(); }
    host.viewer = { setPage, targets, idOf, apply, reset, settle, used, current: () => stateOf() };
    host.ready();
  }
}
main().catch((e) => { if (host) host.fail(e); else say((EN() ? "The report could not be shown: " : "No se pudo mostrar el informe: ") + e.message); });
})();
