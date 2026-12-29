"use strict";
/* Binam Data formato de página y tema (parte A de notes/33-informe-medido.md, medido en Desktop 2.159).
   - Tamaño de página por página: page.size = { type, w, h, va } (va = "top" | "mid"); se refleja en page.pbi.width/height, que es lo que lee el
     exportador PBIR (binam-data-convert). Sin dato: 1280x720, alineación Medio (compatibilidad con proyectos guardados). Página nueva: 1920x1080.
     La celda horizontal mide siempre 64 px (PX_X del conversor), de modo que COLS = ancho / 64 (admite fracciones) y PAGE_W / PAGE_MIN_H son dinámicos.
   - Fondo del lienzo y papel tapiz: page.bg / page.wp = { color, img, name, fit, transp } (fit: fit | stretch | fill; transp 0-100).
   - Panel «Tema» (cuarta pestaña del panel Visualizaciones) con las 7 secciones medidas; descargar/importar JSON del tema.
   Lo no medido se marca «no medido» y no se inventa. Cargado después de chrome.js; todo corre al hacer clic. */

const PGF = (() => {
  const CELL = 64, MAXIMG = 4 * 1024 * 1024;
  const TYPES = [
    { k: "16:9", n: "16:9", def: [1920, 1080], s: [[1280, 720, "HD"], [1920, 1080, "Full HD"], [2560, 1440, "QHD"], [3840, 2160, "4K UHD"]] },
    { k: "4:3", n: "4:3", def: [960, 720], s: [[800, 600, "SVGA"], [960, 720, "Estándar"], [1024, 768, "XGA"], [1440, 1080, "HD"], [1600, 1200, "UXGA"], [2048, 1536, "QXGA"]] },
    { k: "letter", n: "Carta", def: [816, 1056], s: [[816, 1056, ""]] },
    { k: "tooltip", n: "Información sobre herramientas", def: [400, 300], s: [[320, 240, tr("objeto visual único")], [400, 300, "varios objetos visuales"], [600, 450, "mini informe"]] },
    { k: "custom", n: "Personalizado", s: [] },
  ];
  const FITS = [["fit", "Ajustar"], ["stretch", "Ampliar"], ["fill", "Rellenar"]];
  const HEX = /^#[0-9a-f]{6}$/i, IMG = /^data:image\/(png|jpe?g|gif|webp|bmp|svg\+xml);base64,[A-Za-z0-9+/=]+$/;
  const typeOf = (w, h) => (TYPES.find((t) => t.s.some((x) => x[0] === w && x[1] === h)) || TYPES[4]).k;
  const clampW = (x) => Math.min(9999, Math.max(100, Math.round(+x) || 0)); // medido: un ancho de 1 se corrige a 100; 4 dígitos
  const clampH = (x) => Math.min(9999, Math.max(1, Math.round(+x) || 0)); // medido: el alto aceptó 50 y 1 (mínimo no concluyente)
  const prepared = new WeakSet();
  const fitOverrides = new WeakSet();

  function prepare() {
    for (const p of S.report?.pages || []) {
      if (prepared.has(p)) continue;
      prepared.add(p);
      const extra = p.pbi?.extra;
      if (p.hidden == null && (extra?.visibility === "HiddenInViewMode" || p.pbi?.hidden)) p.hidden = true;
      if (p.tooltip == null && (extra?.type === "Tooltip" || p.size?.type === "tooltip")) p.tooltip = true;
      const binding = extra?.pageBinding;
      if (p.drillthrough !== undefined || binding?.type !== "Drillthrough" || !Array.isArray(binding.parameters)) continue;
      const fields = binding.parameters.flatMap((parameter) => {
        const col = parameter?.fieldExpr?.Column, table = col?.Expression?.SourceRef?.Entity;
        return typeof table === "string" && typeof col.Property === "string" ? [{ table, column: col.Property }] : [];
      });
      if (fields.length) p.drillthrough = { ...fields[0], fields };
    }
  }
  function persist() {
    for (const p of S.report?.pages || []) {
      if (p.drillthrough === undefined && prepared.has(p) && p.pbi?.extra?.pageBinding?.type === "Drillthrough") p.drillthrough = null;
      if (p.hidden == null) continue;
      if (p.hidden) {
        const pb = (p.pbi ||= {});
        (pb.extra ||= {}).visibility = "HiddenInViewMode";
        pb.hidden = true;
      } else if (p.pbi) {
        delete p.pbi.hidden;
        if (p.pbi.extra?.visibility === "HiddenInViewMode") delete p.pbi.extra.visibility;
      }
    }
  }
  const visibleInReading = (p) => !p.hidden && size(p).type !== "tooltip";
  const fitToPage = () => fitOverrides.add(page());
  function displayZoom(w, width) {
    if (fitOverrides.has(page())) return;
    switch (page().pbi?.displayOption) {
      case "ActualSize": return 1;
      case "FitToWidth": return w ? clampZ((w - 32) / width) : undefined;
    }
  }

  function size(p) {
    const s = p.size;
    if (s && s.w > 0 && s.h > 0) return { type: s.type || typeOf(s.w, s.h), w: s.w, h: s.h, va: s.va === "top" ? "top" : "mid" };
    const b = p.pbi;
    if (b && b.width > 0 && b.height > 0) {
      const w = Math.round(b.width), h = Math.round(b.height);
      const alignment = b.objects?.displayArea?.[0]?.properties?.verticalAlignment?.expr?.Literal?.Value;
      return { type: b.extra?.type === "Tooltip" ? "tooltip" : typeOf(w, h), w, h, va: alignment === "'Top'" ? "top" : "mid" };
    }
    return { type: "16:9", w: 1280, h: 720, va: "mid" };
  }
  function sync() { prepare(); const s = size(page()); PAGE_W = s.w; PAGE_MIN_H = s.h; COLS = s.w / CELL; }
  function newPage() {
    const ui = (S.report.themeCustom || {}).ui || {}, w = ui.pageW > 0 ? clampW(ui.pageW) : 1920, h = ui.pageH > 0 ? clampH(ui.pageH) : 1080;
    return { size: { type: typeOf(w, h), w, h, va: "mid" }, pbi: { width: w, height: h } };
  }
  function setSize(patch) {
    const p = page(), prev = size(p), s = { ...prev, ...patch };
    p.size = { type: s.type, w: s.w, h: s.h, va: s.va };
    p.pbi = { ...(p.pbi || {}), width: s.w, height: s.h };
    if (s.type !== prev.type) {
      fitOverrides.delete(p);
      if (s.type === "tooltip") {
        p.tooltip = true;
        p.pbi.displayOption = "ActualSize";
      } else if (prev.type === "tooltip" && p.pbi.displayOption === "ActualSize") {
        p.pbi.displayOption = "FitToPage";
      }
    }
    saveReport(); renderCanvas(); renderViz();
  }

  /* ---------- pintado: fondo del lienzo, papel tapiz, alineación vertical ---------- */
  const mix = (c, pct) => `color-mix(in srgb, ${c} ${pct}%, transparent)`;
  // «Ajustar» estira el papel tapiz (notes/33). «Ampliar» también: el patrón
  // de 200×100 ocupa el área completa en la captura a.png de notes/35.
  const stretchedImage = "100% 100%";
  function paint() {
    if (!S.report || !S.report.pages[S.page]) return;
    const p = page(), cv = $("#canvas"), wrap = $("#canvaswrap"); if (!cv || !wrap) return;
    const bg = p.bg || {}, wp = p.wp || {}, t = S.report.themeCustom || (window.THEMES_UI || [])[S.report.theme || 0] || {}, ui = (S.report.themeCustom || {}).ui || {};
    const base = S.report.themeCustom ? undefined : reportBaseTheme(S.report);
    const pageStyle = base?.visualStyles?.page?.["*"];
    const baseBg = pageStyle?.background?.[0], baseWp = pageStyle?.outspace?.[0];
    const canvasColor = baseBg?.color?.solid?.color ?? base?.background;
    const wallpaperColor = baseWp?.color?.solid?.color;
    const tr = Math.min(100, Math.max(0, +(bg.transp ?? baseBg?.transparency) || 0)), col = HEX.test(bg.color) ? bg.color : HEX.test(canvasColor) ? canvasColor : t.bg || "#ffffff";
    cv.style.backgroundColor = tr ? mix(col, 100 - tr) : col;
    cv.style.fontFamily = ui.textFont || ""; cv.style.color = HEX.test(ui.textColor) ? ui.textColor : "";
    let el = cv.querySelector(":scope > .pgbg");
    if (bg.img && IMG.test(bg.img)) {
      if (!el) { el = h("div", { class: "pgbg" }); cv.prepend(el); }
      el.style.backgroundImage = `url("${bg.img}")`;
      el.style.backgroundSize = stretchedImage;
      el.style.opacity = (100 - tr) / 100;
    } else if (el) el.remove();
    const wt = Math.min(100, Math.max(0, +(wp.transp ?? baseWp?.transparency) || 0)), wc = HEX.test(wp.color) ? wp.color : HEX.test(wallpaperColor) ? wallpaperColor : "";
    wrap.style.backgroundColor = wt ? mix(wc || "var(--bg)", 100 - wt) : wc;
    const guide = $("#emptypage");
    if (guide) {
      const rgb = (hex) => (HEX.test(hex) ? hex : "#ffffff").slice(1).match(/../g).map((channel) => parseInt(channel, 16) / 255);
      const blend = (top, bottom, transparency) => top.map((channel, i) => channel * (1 - transparency / 100) + bottom[i] * transparency / 100);
      const shellColor = getComputedStyle(wrap).getPropertyValue("--bg").trim();
      const paper = blend(rgb(wc || shellColor), rgb(shellColor), wt);
      const channels = blend(rgb(col), paper, tr).map((c) => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
      const luminance = 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
      guide.style.setProperty("--page-guide-ink", luminance > 0.179 ? "#000000" : "#ffffff");
    }
    // Older conversions keep an unsupported cover shape as a raw PBIR object.
    // Paint full-page rectangles at the back, between the image and the visuals.
    cv.querySelector(":scope > .pgscrim")?.remove();
    const { w, h: height } = size(p);
    const skipped = Array.isArray(p.pbi?.skipped) ? p.pbi.skipped : [];
    const cover = skipped.find((s) => s.raw?.visual?.visualType === "shape" &&
      s.x === 0 && s.y === 0 && s.w === w && s.h === height &&
      p.visuals.every((v) => (v.pbi?.z ?? Infinity) >= s.z));
    const shape = cover && EL.pbiShape({ pbi: { objects: cover.raw.visual.objects } });
    if (shape?.shape === "rect") {
      const scrim = h("div", { class: "pgscrim" });
      scrim.style.backgroundColor = shape.fill;
      if (el?.isConnected) el.after(scrim); else cv.prepend(scrim);
    }
    const ov = mix("var(--bg)", wt);
    wrap.style.backgroundImage = wp.img && IMG.test(wp.img) ? `${wt ? `linear-gradient(${ov},${ov}),` : ""}url("${wp.img}")` : "";
    wrap.style.backgroundSize = stretchedImage;
    wrap.style.backgroundRepeat = "no-repeat"; wrap.style.backgroundPosition = "center";
    valign();
  }
  function valign() {
    const wrap = $("#canvaswrap"), box = $("#pagebox"); if (!wrap || !box || !S.report) return;
    const va = size(page()).va;
    wrap.classList.toggle("va-top", va === "top"); wrap.classList.toggle("va-mid", va !== "top");
    box.style.marginTop = va === "top" ? "0px" : Math.max(0, (wrap.clientHeight - 32 - box.offsetHeight) / 2) + "px";
  }

  /* ---------- controles del panel Formato de página ---------- */
  const lab = (t) => h("label", { class: "pl" }, tr(t));
  const rowSel = (l, fmt, opts, val, set, dis) => h("div", { class: "prow" }, lab(l), h("select", { class: "ps", "aria-label": tr(l), "data-fmt": fmt, disabled: !!dis, onchange: (e) => set(e.target.value) }, opts.map(([k, n]) => h("option", { value: k, selected: String(k) === String(val) }, tr(n)))));
  const rowNum = (l, fmt, val, set, min, max) => h("div", { class: "prow" }, lab(l), h("input", { type: "number", class: "pn", value: val, min, max, step: 1, "aria-label": tr(l), "data-fmt": fmt, onchange: (e) => set(e.target.value) }));
  const rowCol = (l, fmt, val, set) => h("div", { class: "prow" }, lab(l), h("input", { type: "color", class: "pc", value: HEX.test(val) ? val : "#000000", "aria-label": tr(l), "data-fmt": fmt, onchange: (e) => set(e.target.value) }));
  const rowTxt = (l, fmt, val, set) => h("div", { class: "prow wide" }, lab(l), h("input", { type: "text", class: "px", value: val ?? "", "aria-label": tr(l), "data-fmt": fmt, onchange: (e) => set(e.target.value) }));
  const note = (t) => h("p", { class: "muted", style: "font-size:11px;margin:2px 0 6px" }, t);
  const nm = (t) => note(t + tr(": no medido"));
  function pickImage(done) {
    const f = h("input", { type: "file", accept: "image/*", onchange: () => {
      const file = f.files[0]; if (!file) return;
      if (file.size > MAXIMG) return toast(tr("La imagen supera el máximo de 4 MB"), true);
      const r = new FileReader();
      r.onload = () => { const u = String(r.result); if (!IMG.test(u)) return toast(tr("Formato de imagen no admitido"), true); done(u, file.name); };
      r.readAsDataURL(file);
    } });
    f.click();
  }
  /* Valores por defecto medidos en Desktop 2.160 (notes/41 §C): Fondo del lienzo #FAFAFA con transparencia 14 (leída por UIA, sin confirmar con el JSON); Papel tapiz #E6E6E6 con 0.
     Se muestran en el panel; al editar cualquier propiedad se guardan completos (sin tocar, el pintado no cambia y los proyectos guardados siguen igual). */
  const BGDEF = { bg: { color: "#fafafa", transp: 14 }, wp: { color: "#e6e6e6", transp: 0 } };
  function bgBody(key, defColor) { // key: "bg" (Fondo del lienzo) | "wp" (Papel tapiz)
    const p = page(), o = p[key] || {}, up = (patch) => { p[key] = { ...BGDEF[key], ...(p[key] || {}), ...patch }; saveReport(); paint(); renderViz(); };
    return [
      rowCol("Color", `page.${key}.color`, o.color || defColor, (x) => up({ color: x })),
      h("div", { class: "prow" }, lab("Imagen"),
        h("button", { class: "ps", "data-fmt": `page.${key}.img`, "aria-label": tr("Examinar"), onclick: () => pickImage((u, n) => up({ img: u, name: n })) }, tr("Examinar…")),
        o.img ? h("button", { class: "ps", "data-fmt": `page.${key}.clear`, "aria-label": tr("Quitar imagen"), onclick: () => up({ img: null, name: null }) }, tr("Quitar")) : null),
      o.img ? note(o.name || "imagen") : null,
      rowSel(tr("Ajuste de imagen"), `page.${key}.fit`, FITS, o.fit || "fit", (x) => up({ fit: x }), !o.img),
      o.img && o.fit === "fill" ? nm(tr("Geometría de «Rellenar»")) : null,
      rowNum("Transparencia (%)", `page.${key}.transp`, o.transp ?? BGDEF[key].transp, (x) => up({ transp: Math.min(100, Math.max(0, Math.round(+x) || 0)) }), 0, 100),
    ];
  }
  const SECS = {
    "Configuración del lienzo": { id: "canvas", body: () => {
      const s = size(page()), ty = TYPES.find((t) => t.k === s.type) || TYPES[4];
      return [
        rowSel("Tipo", "page.size.type", TYPES.map((t) => [t.k, t.n]), s.type, (k) => { if (k === "custom") return setSize({ type: "custom" }); const t = TYPES.find((x) => x.k === k); setSize({ type: k, w: t.def[0], h: t.def[1] }); }),
        s.type === "custom"
          ? [rowNum(tr("Ancho (px)"), "page.size.w", s.w, (x) => setSize({ type: "custom", w: clampW(x) }), 100, 9999), rowNum(tr("Alto (px)"), "page.size.h", s.h, (x) => setSize({ type: "custom", h: clampH(x) }), 1, 9999)]
          : rowSel("Tamaño", "page.size.size", (ty.s.some(([w, hh]) => w === s.w && hh === s.h) ? ty.s : [...ty.s, [s.w, s.h]]).map(([w, hh, n]) => [`${w}x${hh}`, `${w}x${hh}${n ? " (" + n + ")" : ""}`]), `${s.w}x${s.h}`, (v) => { const [w, hh] = v.split("x").map(Number); setSize({ w, h: hh }); }),
        rowSel(tr("Alineación vertical"), "page.size.va", [["top", tr("Superior")], ["mid", tr("Medio")]], s.va, (v) => setSize({ va: v })),
        h("button", { class: "ps", "data-fmt": "page.size.reset", onclick: () => setSize({ type: "16:9", w: 1920, h: 1080, va: "mid" }) }, tr("Restablecer valores predeterminados")),
      ];
    } },
    "Fondo del lienzo": { id: "bg", tip: tr("Área debajo de los objetos visuales"), body: () => bgBody("bg", "#fafafa") },
    "Papel tapiz": { id: "wp", tip: tr("Área detrás del lienzo"), body: () => bgBody("wp", "#e6e6e6") },
  };
  function section(name) {
    const sp = SECS[name], key = "page:" + name, open = S.fopen.has(key);
    return h("div", { class: "fsec2", "data-q": tr(name) },
      h("div", { class: "fhead" + (open ? " open" : ""), role: "button", tabindex: 0, "aria-expanded": open ? "true" : "false", "data-sec": "page-" + sp.id, title: sp.tip || null,
        onclick: () => { open ? S.fopen.delete(key) : S.fopen.add(key); renderViz(); }, onkeydown: (e) => { if (e.key === "Enter") e.currentTarget.click(); } },
      h("span", { class: "fch" }, ico("chevR", 11)), h("span", { class: "ft" }, tr(name))),
      open ? h("div", { class: "fbody" }, sp.body().flat()) : null);
  }
  function openSec(name) { // botones de la cinta Diseño: abren esa sección del panel Formato de página
    if (S.view !== "report") setView("report");
    S.sel = null; S.vtab = "format"; S.fopen.add("page:" + name);
    $("#pane-viz")?.classList.remove("collapsed");
    renderCanvas(); renderViz(); applyZoom();
  }

  /* ---------- panel Tema ---------- */
  const baseIdx = () => S.report.theme || 0;
  function ensureCustom() {
    const r = S.report;
    if (!r.themeCustom) { const b = window.THEMES_UI[baseIdx()]; r.themeCustom = { n: "Personalizado", bg: b.bg, c: b.c.slice(), all: (b.all || b.c).slice(), base: baseIdx() }; }
    return r.themeCustom;
  }
  const tcur = () => S.report.themeCustom || window.THEMES_UI[baseIdx()];
  const tui = () => (S.report.themeCustom || {}).ui || {};
  const setUi = (k, v) => { const t = ensureCustom(); t.ui = { ...(t.ui || {}), [k]: v }; saveReport(); renderCanvas(); };
  const tsec = (name, body) => {
    const key = "theme:" + name, open = S.fopen.has(key);
    return h("div", { class: "fsec2", "data-q": tr(name) },
      h("div", { class: "fhead" + (open ? " open" : ""), role: "button", tabindex: 0, "aria-expanded": open ? "true" : "false", "data-sec": "theme-" + name,
        onclick: () => { open ? S.fopen.delete(key) : S.fopen.add(key); renderViz(); }, onkeydown: (e) => { if (e.key === "Enter") e.currentTarget.click(); } },
      h("span", { class: "fch" }, ico("chevR", 11)), h("span", { class: "ft" }, tr(name))),
      open ? h("div", { class: "fbody" }, body().flat()) : null);
  };
  const uiTxt = (l, k, def) => rowTxt(l, "theme." + k, tui()[k] ?? def, (x) => setUi(k, x));
  const uiNum = (l, k, def, min, max) => rowNum(l, "theme." + k, tui()[k] ?? def, (x) => setUi(k, x === "" ? undefined : Math.min(max, Math.max(min, +x))), min, max);
  const uiCol = (l, k, def) => rowCol(l, "theme." + k, tui()[k] ?? def, (x) => setUi(k, x));
  /* clases de texto del tema (JSON público: textClasses.<clase>.{fontFace,fontSize,color}); viven en themeCustom.json.textClasses y XF.theme / Descargar tema las exportan tal cual */
  const TCLASSES = [["callout", "Tarjetas y KPI (callout)"], ["title", "Título (title)"], ["header", "Encabezados (header)"], ["label", "Etiquetas (label)"]];
  const tcGet = (cn, k) => { const t = S.report.themeCustom; return t && t.json && t.json.textClasses && t.json.textClasses[cn] ? t.json.textClasses[cn][k] : undefined; };
  const tcSet = (cn, k, val) => {
    const t = ensureCustom(); t.json = t.json || {};
    const all = (t.json.textClasses = { ...(t.json.textClasses || {}) }), cls = { ...(all[cn] || {}) };
    if (val === "" || val === undefined || (typeof val === "number" && !(val > 0))) delete cls[k]; else cls[k] = val;
    if (Object.keys(cls).length) all[cn] = cls; else delete all[cn];
    if (!Object.keys(all).length) delete t.json.textClasses;
    saveReport(); renderCanvas();
  };
  const tcRows = () => TCLASSES.flatMap(([cn, nmc]) => [h("div", { class: "ft2", style: "font-weight:600;margin:6px 0 2px", "data-tc": cn }, nmc),
    rowTxt("Fuente", "theme.tc." + cn + ".fontFace", tcGet(cn, "fontFace") ?? "", (x) => tcSet(cn, "fontFace", x.trim())),
    rowNum("Tamaño", "theme.tc." + cn + ".fontSize", tcGet(cn, "fontSize") ?? "", (x) => tcSet(cn, "fontSize", x === "" ? "" : Math.min(99, Math.max(1, +x))), 1, 99),
    rowCol("Color", "theme.tc." + cn + ".color", tcGet(cn, "color") || "#252423", (x) => tcSet(cn, "color", x))]);
  function themePane(box) {
    const r = S.report, t = tcur(), all = t.all || t.c;
    box.append(h("div", { class: "fmt", "data-themepane": "1" },
      tsec(tr("Configuración del tema"), () => [
        rowTxt(tr("Nombre del tema personalizado"), "theme.name", t.n, (x) => { ensureCustom().n = x || "Personalizado"; saveReport(); }),
        rowSel("Tema base", "theme.base", window.THEMES_UI.map((b, i) => [i, b.n]), r.themeCustom && r.themeCustom.base != null ? r.themeCustom.base : baseIdx(), (i) => { ACT.theme(i); renderViz(); }),
        h("div", { class: "prow" }, lab("Guardar selección de tema base en tema personalizado"), h("label", { class: "sw" }, h("input", { type: "checkbox", checked: !!tui().saveBase, "data-fmt": "theme.saveBase", "aria-label": tr("Guardar selección de tema base en tema personalizado"), onchange: (e) => setUi("saveBase", e.target.checked) }), h("span", { class: "sl" }), h("em", {}, tui().saveBase ? "Sí" : "No"))),
        nm(tr("Efecto del interruptor y aviso «Actualización del tema base»")),
      ]),
      tsec("Colores", () => [
        h("div", { class: "prow" }, lab(tr("Paleta de colores")), h("span", { "data-fmt": "theme.palette" }, r.themeCustom ? "Personalizado" : t.n)),
        h("div", { class: "ft2", style: "font-weight:600;margin:6px 0 2px" }, tr("Colores de datos")),
        all.slice(0, 32).map((c, i) => rowCol("Color " + (i + 1), "theme.color" + (i + 1), c, (x) => { const tc = ensureCustom(), a = tc.all || tc.c; a[i] = x; tc.all = a; tc.c = a.slice(0, 5); saveReport(); renderCanvas(); })),
        nm("Colores estructurales"), nm(tr("Tendencia de las opiniones")), nm("Colores divergentes"),
        h("button", { class: "ps", "data-fmt": "theme.reset", onclick: () => { ACT.theme(r.themeCustom && r.themeCustom.base != null ? r.themeCustom.base : baseIdx()); renderViz(); } }, tr("Restablecer al tema base")),
      ]),
      tsec("Texto", () => [
        h("div", { class: "ft2", style: "font-weight:600;margin:2px 0" }, "General"),
        uiTxt("Fuente", "textFont", "Segoe UI"), uiNum("Tamaño", "textSize", 10.5, 1, 99), uiCol("Color", "textColor", "#252423"),
        ...tcRows(), note("Se guardan en textClasses del tema (importar/descargar); su efecto en cada objeto visual: no medido"),
      ]),
      tsec("Propiedades visuales", () => [
        h("div", { class: "ft2", style: "font-weight:600;margin:2px 0" }, "Fondo"),
        uiCol("Color", "vbgColor", "#ffffff"), uiNum("Transparencia (%)", "vbgTransp", 0, 0, 100),
        note("Se guarda en el tema; su aplicación a cada objeto visual: no medido"), nm(tr("Resto de propiedades visuales")),
      ]),
      tsec("Página", () => [
        h("div", { class: "ft2", style: "font-weight:600;margin:2px 0" }, tr("Configuración del lienzo")),
        uiNum(tr("Ancho (px)"), "pageW", 1920, 100, 9999), uiNum(tr("Alto (px)"), "pageH", 1080, 1, 9999),
        note(tr("Tamaño de las páginas nuevas (medido: 1920 px de ancho por defecto)")), nm(tr("Resto de la sección Página")),
      ]),
      tsec("Panel de filtros", () => [
        h("div", { class: "ft2", style: "font-weight:600;margin:2px 0" }, "Texto"),
        uiTxt("Fuente", "fpFont", "Segoe UI"), uiNum("Tamaño", "fpSize", 12, 1, 99), nm(tr("Resto de la sección Panel de filtros")),
      ]),
      tsec("Tarjetas de filtro", () => [nm(tr("Contenido de Tarjetas de filtro"))]),
      h("div", { class: "prow" }, h("button", { class: "ps", "data-fmt": "theme.download", onclick: () => ACT.themesave() }, fileIcon("theme", 16, true), " Descargar tema"), h("button", { class: "ps", "data-fmt": "theme.import", onclick: () => ACT.themeload() }, fileIcon("theme", 16, true), " Importar tema")),
    ));
  }

  /* ---------- JSON del tema: solo lo medido (name, dataColors, visualStyles, icons, minimum, maximum) ---------- */
  const PASS = ["visualStyles", "icons", "minimum", "maximum", "textClasses"];
  function themeJson() {
    const t = tcur(), o = { name: t.n, dataColors: t.all || t.c };
    for (const k of PASS) if (t.json && t.json[k] !== undefined) o[k] = t.json[k];
    return o;
  }
  Object.assign(ACT, {
    themesave: () => saveFile("Tema.json", "application/json", JSON.stringify(themeJson(), null, 2)),
    themeload: () => {
      const f = h("input", { type: "file", accept: ".json", onchange: async () => {
        try {
          const j = JSON.parse(await f.files[0].text());
          if (!Array.isArray(j.dataColors) || j.dataColors.length < 2) throw new Error(tr("El tema no tiene dataColors."));
          const c = j.dataColors.slice(0, 5); while (c.length < 5) c.push(c[0]);
          const tc = { n: j.name || "Personalizado", bg: HEX.test(j.background) ? j.background : "#fff", c, all: j.dataColors.filter((x) => HEX.test(x)), json: {} };
          if (tc.all.length < 2) delete tc.all;
          for (const k of PASS) if (j[k] !== undefined) tc.json[k] = j[k];
          S.report.themeCustom = tc; saveReport(); renderCanvas(); renderViz(); toast(tr("Tema importado"));
          document.querySelectorAll(".thm[data-i]").forEach((b) => b.classList.remove("on"));
        } catch (e) { toast(e.message, true); }
      } });
      f.click();
    },
    pgsize: () => openSec("Configuración del lienzo"), pgbg: () => openSec("Fondo del lienzo"), pgwp: () => openSec("Papel tapiz"),
    themepane: () => { if (S.view !== "report") setView("report"); S.vtab = "theme"; $("#pane-viz")?.classList.remove("collapsed"); renderViz(); applyZoom(); },
  });
  window.addEventListener("resize", () => valign());
  const renderTabs = window.renderPages;
  window.renderPages = function () {
    prepare();
    renderTabs();
    for (const tab of document.querySelectorAll("#pagebar .pg[data-i]")) {
      const p = S.report.pages[Number(tab.dataset.i)];
      tab.hidden = !!(S.reading && p && !visibleInReading(p));
    }
  };
  const reading = ACT.reading;
  ACT.reading = () => {
    prepare();
    if (!S.reading && !visibleInReading(page())) {
      const pages = S.report.pages;
      const home = pages.findIndex((p) => p.id === S.report.home && visibleInReading(p));
      const first = home >= 0 ? home : pages.findIndex(visibleInReading);
      if (first >= 0) { S.page = first; S.cross = null; }
    }
    reading();
    renderPages();
  };
  $("#pagebar").addEventListener("mousedown", (e) => {
    if (S.reading && e.target.closest(".pg[data-i]")) e.stopPropagation();
  }, true);
  return { sync, size, newPage, paint, valign, persist, displayZoom, fitToPage, section, SEC: SECS, themePane, themeJson, TYPES, typeOf };
})();
window.PGF = PGF; // const global no cuelga de window: app.js, charts.js y chrome.js lo consultan como window.PGF
