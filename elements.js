"use strict";
/* Binam Data: Insertar > Formas e Imagen, Ver > Vista de página (menú). Medido en Desktop 2.159 (notes/23-medicion-final.md):
   - Formas: galería con 3 secciones (Rectángulos 6, Formas básicas 12, Flechas de bloque 6). Insertar crea una forma azul pizarra de ~355 px
     en la esquina superior izquierda y abre «Formato de forma» (Valores preestablecidos, Forma, Rotación, Estilo, Acción).
   - Imagen: sin diálogo; inserta un marcador gris «Seleccionar imagen en el panel de formato en Estilo» (Estilo > Imagen: Origen
     «Cargar imagen», Examinar…, Ajuste «Ajustar» por defecto, Transparencia %).
   - Vista de página: Ajustar a la página / Ajustar al ancho / Tamaño real.
   La forma y la imagen son visuales sin campos (`shape`, `image`) que se guardan con el informe. Cargado después de vcalc.js. */

const EL = (() => {
  const P = (d) => `<path d="${d}"/>`;
  const SHAPES = [
    [tr("Rectángulos"), [
      ["rect", "Rectángulo", `<rect x="0" y="0" width="100" height="100"/>`],
      ["rrect", "Rectángulo redondeado", `<rect x="0" y="0" width="100" height="100" rx="16" ry="16"/>`],
      ["snip1", tr("Rectángulo con una esquina cortada"), P("M0 0H78L100 22V100H0Z")],
      ["snip2", tr("Rectángulo con esquinas superiores cortadas"), P("M22 0H78L100 22V100H0V22Z")],
      ["round1", tr("Rectángulo con una esquina redondeada"), P("M0 0H70A30 30 0 0 1 100 30V100H0Z")],
      ["round2", tr("Rectángulo con esquinas superiores redondeadas"), P("M30 0H70A30 30 0 0 1 100 30V100H0V30A30 30 0 0 1 30 0Z")]]],
    [tr("Formas básicas"), [
      ["ellipse", "Elipse", `<ellipse cx="50" cy="50" rx="50" ry="50"/>`],
      ["pill", tr("Píldora"), `<rect x="0" y="20" width="100" height="60" rx="30" ry="30"/>`],
      ["triangle", tr("Triángulo"), P("M50 0L100 100H0Z")],
      ["rtriangle", tr("Triángulo rectángulo"), P("M0 0L100 100H0Z")],
      ["parallelogram", "Paralelogramo", P("M25 0H100L75 100H0Z")],
      ["trapezoid", "Trapecio", P("M20 0H80L100 100H0Z")],
      ["pentagon", tr("Pentágono"), P("M50 0L100 38L81 100H19L0 38Z")],
      ["hexagon", tr("Hexágono"), P("M25 0H75L100 50L75 100H25L0 50Z")],
      ["octagon", tr("Octágono"), P("M30 0H70L100 30V70L70 100H30L0 70V30Z")],
      ["heart", tr("Corazón"), P("M50 92C-20 42 14 0 50 28C86 0 120 42 50 92Z")],
      ["bubble", "Bocadillo", P("M0 0H100V75H40L20 100V75H0Z")],
      ["line", "Línea", `<line x1="0" y1="100" x2="100" y2="0"/>`]]],
    [tr("Flechas de bloque"), [
      ["arrowr", "Flecha derecha", P("M0 30H60V0L100 50L60 100V70H0Z")],
      ["arrowl", "Flecha izquierda", P("M100 30H40V0L0 50L40 100V70H100Z")],
      ["arrowu", "Flecha arriba", P("M30 100V40H0L50 0L100 40H70V100Z")],
      ["arrowd", "Flecha abajo", P("M30 0V60H0L50 100L100 60H70V0Z")],
      ["arrowp", tr("Flecha pentágono"), P("M0 0H70L100 50L70 100H0Z")],
      ["chevron", tr("Cheurón"), P("M0 0H65L100 50L65 100H0L35 50Z")]]],
  ];
  const FLAT = SHAPES.flatMap(([, l]) => l);
  // fill/stroke/width come from the project file (untrusted): only a plain colour and a number may reach the markup (no attribute injection)
  const safeColor = (c, d) => (typeof c === "string" && /^(#[0-9a-f]{3,8}|[a-z]{3,24}|(rgb|hsl)a?\([0-9\s.,%]+\))$/i.test(c.trim()) ? c.trim() : d);
  const svgOf = (k, fill, line, w) => {
    const s = FLAT.find((x) => x[0] === k) || FLAT[0];
    const isLine = s[0] === "line";
    fill = safeColor(fill, "#44546A");
    line = safeColor(line, fill);
    w = w != null && Number.isFinite(+w) ? Math.max(0, +w) : isLine ? 3 : 0;
    return `<svg viewBox="0 0 100 100" preserveAspectRatio="none" width="100%" height="100%" aria-label="${s[1]}" role="img"><g fill="${isLine ? "none" : fill}" stroke="${line}" stroke-width="${w}">${s[2].replace("/>", ' vector-effect="non-scaling-stroke"/>')}</g></svg>`;
  };

  T("shape", "textbox", "Forma", [6, 11], 0, []);
  T("image", "image", "Imagen", [6, 6], 0, []);
  PLACEHOLDER.add("shape"); PLACEHOLDER.add("image");

  function pbiShape(v) {
    const type = pbiLiteral(pbiProps(v, "shape")?.tileShape);
    const types = { rectangle: "rect", roundedRectangle: "rrect", rectangleRounded: "rrect", ellipse: "ellipse", oval: "ellipse", line: "line",
      arrow: "arrowr", rightArrow: "arrowr", leftArrow: "arrowl", upArrow: "arrowu", downArrow: "arrowd" };
    if (!Object.hasOwn(types, type)) return null;
    const shape = types[type];
    const fill = { ...pbiProps(v, "fill"), ...pbiProps(v, "fillCustom") }, outline = pbiProps(v, "outline");
    const opacity = Math.min(1, Math.max(0, 1 - (Number(pbiLiteral(fill?.transparency)) || 0) / 100));
    // sin fillColor guardado Desktop usa el primer color del tema; un color condicional (expresión) que no se puede resolver aquí no se inventa: transparente
    const color = pbiLiteral(fill?.fillColor) ?? (fill?.fillColor ? null : pbiThemeColor(2, 0));
    const stroke = pbiLiteral(outline?.lineColor) || safeColor(color, "#44546A");
    return { shape, fill: pbiLiteral(fill?.show) === false || color === null ? "transparent" : hexA(safeColor(color, "#44546A"), opacity),
      stroke, strokeWidth: pbiLiteral(outline?.show) === false ? 0 : pbiLiteral(outline?.weight) ?? (shape === "line" ? 3 : 0),
      rotation: pbiLiteral(pbiProps(v, "rotation")?.angle) };
  }
  /* Color condicional de una forma (fill.fillColor = Conditional.Cases[{Condition.Comparison{ComparisonKind, Left.Measure, Right.Literal}, Value.Literal '#hex'}]):
     se evalúa la medida con los filtros de la página y gana el primer caso que se cumple; ComparisonKind: 0 =, 1 >, 2 >=, 3 <, 4 <=. Si ningún caso se cumple (medida en blanco) Desktop usa el color por defecto del tema (notes/68 R93). */
  const CMP = [(a, b) => a === b, (a, b) => a > b, (a, b) => a >= b, (a, b) => a < b, (a, b) => a <= b];
  async function condFill(v) {
    const cases = pbiProps(v, "fill")?.fillColor?.solid?.color?.expr?.Conditional?.Cases;
    if (!Array.isArray(cases)) return null;
    const cache = new Map();
    for (const c of cases) {
      const cmp = c?.Condition?.Comparison, name = cmp?.Left?.Measure?.Property, kind = cmp?.ComparisonKind;
      const limit = pbiLiteral({ expr: { Literal: cmp?.Right?.Literal } }), color = pbiLiteral({ expr: { Literal: c?.Value?.Literal } });
      if (!name || !Number.isInteger(kind) || !CMP[kind] || typeof limit !== "number" || !/^#[\da-f]{6}$/i.test(color || "")) continue;
      if (!cache.has(name)) {
        const tmp = { id: v.id, _pg: pageOf(v), type: "card", fields: { groups: [], series: [], values: [{ name, type: "measure" }] }, format: {}, filters: [], interactions: {} };
        try { const r = await api("POST", "/api/query", queryFor(tmp)); cache.set(name, r.rows?.[0]?.[0]); } catch { cache.set(name, undefined); }
      }
      const x = cache.get(name);
      if (typeof x === "number" && CMP[kind](x, limit)) return color;
    }
    return null;
  }
  DRAW.shape = (v, body) => {
    body.className = "vb shape-vb";
    const raw = pbiShape(v);
    body.innerHTML = svgOf(v.shape || raw?.shape || "rect", v.fill || raw?.fill || "#44546A", v.stroke || raw?.stroke, v.strokeWidth ?? raw?.strokeWidth);
    body.firstChild.style.fillOpacity = String(1 - (v.transparency || 0) / 100);
    if (raw?.shape === "line" && !v.shape) { // la línea de Desktop nace horizontal
      const line = body.querySelector("line");
      for (const [k, x] of [["y1", 50], ["y2", 50]]) line?.setAttribute(k, x);
    }
    const rotation = Number(v.rotation ?? raw?.rotation);
    body.firstChild.style.transform = rotation ? `rotate(${rotation}deg)` : "";
    const custom = customFill(v);
    if (raw && !v.fill && !custom.hidden && custom.src) {
      const root = body.firstChild, group = root.querySelector("g[fill]");
      if (group && group.getAttribute("fill") !== "none") {
        const id = "pbi-fill-" + uid();
        const pattern = svg("pattern", { id, width: 100, height: 100, patternUnits: "userSpaceOnUse" },
          svg("image", { href: custom.src, width: 100, height: 100, opacity: custom.alpha, preserveAspectRatio: "none" }));
        root.prepend(svg("defs", {}, pattern));
        group.setAttribute("fill", `url(#${id})`);
      }
    } else if (raw && !v.fill && !custom.hidden && !pbiProps(v, "fillCustom")?.fillColor && pbiProps(v, "fill")?.fillColor?.solid?.color?.expr?.Conditional) {
      const g = body.querySelector("g[fill]"), alpha = Math.min(1, Math.max(0, 1 - (Number(pbiLiteral(pbiProps(v, "fill")?.transparency)) || 0) / 100));
      return condFill(v).then((c) => { if (g?.isConnected) g.setAttribute("fill", hexA(c || themeColors()?.[0] || "#2F80ED", alpha)); }).catch(() => {});
    }
  };

  function styleTile(v, el, state, overrides = {}) {
    const set = (obj, key) => pbiSetting(v, obj, key, false, state) ?? pbiSetting(v, obj, key);
    const fill = overrides.fill ?? set("fill", "fillColor");
    const alpha = Math.max(0, Math.min(1, 1 - (Number(set("fill", "transparency")) || 0) / 100));
    const color = overrides.color ?? set("text", "fontColor");
    const line = set("outline", "lineColor");
    if (set("fill", "show") === false && overrides.fill == null) el.style.background = "transparent";
    else if (fill) el.style.background = hexA(fill, alpha);
    if (color) el.style.color = color;
    if (line && set("outline", "show") !== false) el.style.border = `${Number(set("outline", "weight")) || 1}px solid ${line}`;
    if (set("outline", "show") === false) el.style.border = "0";
    const size = pbiFontPx(set("text", "fontSize")), family = set("text", "fontFamily");
    if (size) el.style.fontSize = size + "px";
    if (family) el.style.fontFamily = family;
    // Hover only sets properties present in that state. It must preserve the selected style.
    if (state === "default") {
      const hoverFill = pbiSetting(v, "fill", "fillColor", false, "hover");
      const hoverColor = pbiSetting(v, "text", "fontColor", false, "hover");
      if (hoverFill && overrides.fill == null) el.style.setProperty("--pbi-hover-fill", hoverFill);
      if (hoverColor && overrides.color == null) el.style.setProperty("--pbi-hover-color", hoverColor);
    }
  }

  async function drawElement(v, body, token) {
    if (v.type === "button" && v.pbi?.visualType === "actionButton") {
      const get = (obj, key) => pbiSetting(v, obj, key);
      const btn = v.btn ?? (get("icon", "show") === false ? "blank" : get("icon", "shapeType"));
      const text = v.text ?? (get("text", "show") === false ? "" : get("text", "text"));
      await DRAW.button({ ...v, btn, text }, body, null, token);
      body.classList.add("pbi-action-button");
      // sin fillColor guardado y con relleno activo, Desktop pinta el boton de blanco (no el gris del boton de Binam Data)
      const noColor = !get("fill", "fillColor") && get("fill", "show") !== false;
      styleTile(v, body, "default", { fill: v.fill ?? (noColor ? "#FFFFFF" : undefined), color: v.color });
      const round = get("shape", "roundEdge");
      if (typeof round === "number") body.style.borderRadius = Math.min(round, 999) + "px";
      const icon = body.querySelector("svg");
      if ((btn === "blank" || !btn) && !v.buttonStyle?.default?.icon) icon?.remove();
      else if (icon) {
        const size = pbiFontPx(get("icon", "iconSize"));
        if (size) icon.style.width = icon.style.height = size + "px";
        const color = v.color ?? get("icon", "lineColor"), weight = get("icon", "lineWeight");
        if (color) icon.style.color = color;
        if (typeof weight === "number") {
          const path = icon.querySelector("path");
          path.setAttribute("stroke-width", weight);
          path.setAttribute("vector-effect", "non-scaling-stroke");
        }
      }
      const label = body.querySelector(".btn-t");
      if (label) label.style.fontSize = "inherit";
      return;
    }
    await DRAW[v.type](v, body, null, token);
    if (v.type !== "navigator" || !["pageNavigator", "bookmarkNavigator"].includes(v.pbi?.visualType)) return;
    body.classList.add("pbi-page-navigator");
    if (pbiLiteral(pbiProps(v, "layout")?.orientation) === 1) body.classList.add("v"); // orientation 1D = vertical (muestra A: menu lateral de 7 paginas)
    for (const button of body.querySelectorAll(".nav-b")) {
      const selected = button.classList.contains("on"), nav = v.nav || {};
      styleTile(v, button, selected ? "selected" : "default", selected ? {
        fill: nav.sel ?? pbiSetting(v, "fill", "fillColor", false, "selected") ?? "#0078D4",
        color: nav.selColor ?? pbiSetting(v, "text", "fontColor", false, "selected") ?? "#FFFFFF",
      } : { fill: nav.fill, color: nav.color });
    }
  }
  /* Texto dinámico de un cuadro de texto: el fragmento apunta a `objects.values` y ese objeto a una medida (notes/68 R62) */
  function runMeasure(v, value) {
    const id = value?.selector?.id, row = (v.pbi?.objects?.values || []).find((x) => x?.selector?.id === id);
    const find = (x) => (x && typeof x === "object" ? (typeof x.Measure?.Property === "string" ? x.Measure.Property : Object.values(x).map(find).find(Boolean)) : undefined);
    return id === undefined ? undefined : find(row?.properties?.expr);
  }
  async function dynamicRuns(v, list) {
    if (!list.length) return;
    try {
      const { rows } = await api("POST", "/api/query", { groups: [], measures: list.map(([, name]) => ({ name })), filters: filtersFor(v), limit: 1 });
      list.forEach(([span], i) => { span.textContent = String(rows[0]?.[i] ?? ""); });
    } catch { /* la medida no se puede calcular: el fragmento queda vacío */ }
  }
  function textRuns(v, el) {
    const paragraphs = pbiProps(v, "general")?.paragraphs;
    if (!el || !Array.isArray(paragraphs) || !paragraphs.length) return;
    const lines = paragraphs.map((p) => Array.isArray(p.textRuns) ? p.textRuns : []);
    // The imported HTML is plain. If the editor saved formatted HTML, that version wins.
    if (el.querySelector("span, b, strong, em, i, u, a, [style]") ||
      el.textContent !== lines.map((runs) => runs.map((run) => (typeof run.value === "object" ? "" : run.value ?? "")).join("")).join("")) return;
    const dynamic = [], padding = pbiProps(v, "padding", true);
    el.classList.add("imp");
    for (const edge of ["top", "right", "bottom", "left"]) {
      const value = pbiLiteral(padding?.[edge]);
      if (typeof value === "number" && value >= 0) el.style.setProperty("padding-" + edge, value + "px");
    }
    el.replaceChildren(...lines.map((runs, i) => {
      const p = h("p", { class: "pbi-paragraph" });
      p.style.textAlign = paragraphs[i].horizontalTextAlignment || "";
      for (const run of runs) {
        const measure = run.value && typeof run.value === "object" && runMeasure(v, run.value);
        const span = h("span", measure ? { class: "dynval" } : {}, typeof run.value === "object" ? "" : String(run.value ?? ""));
        if (measure) dynamic.push([span, measure]);
        const s = run.textStyle || {};
        Object.assign(span.style, { fontFamily: s.fontFamily === "Heading" ? "Segoe UI Light, Segoe UI, sans-serif" : s.fontFamily || "", fontSize: s.fontSize || "",
          fontWeight: s.fontWeight || (s.fontFamily === "Segoe UI Semibold" ? "600" : ""), fontStyle: s.fontStyle || "",
          textDecoration: s.textDecoration || "", color: s.color || "" });
        p.append(span);
      }
      return p;
    }));
    // un renglón que sobresale unos píxeles se recorta, como en Desktop; la barra solo sale si falta una línea entera
    const fit = () => { el.style.overflow = el.scrollHeight - el.clientHeight > 14 ? "auto" : "hidden"; };
    fit();
    return dynamicRuns(v, dynamic).then(fit);
  }

  /* Solo data:image. Mapas de bits y SVG en base64, y SVG como texto (utf8 / charset): en un <img> el SVG no ejecuta scripts y la URI se pone por atributo, nunca por innerHTML. */
  const SAFE_IMG = /^(data:image\/(png|jpe?g|gif|webp|bmp|svg\+xml);base64,[A-Za-z0-9+/=]+|data:image\/svg\+xml(;charset=[A-Za-z0-9-]+|;utf8)?,[\s\S]{1,4000000})$/;
  const safeImageSrc = (src) => typeof src === "string" && src.length <= 5600000 && SAFE_IMG.test(src);
  function imageSpec(expr) {
    const name = expr?.Measure?.Property;
    if (typeof name === "string" && name) return { name };
    const agg = expr?.Aggregation, column = agg?.Expression?.Column;
    const table = column?.Expression?.SourceRef?.Entity, property = column?.Property;
    if (agg?.Function === 3 && typeof table === "string" && typeof property === "string") {
      return { agg: "MIN", table, column: property, label: property };
    }
  }
  /* Imagen por https: la pide el servidor con las reglas de red (interruptor y origen aprobado); mientras tanto, o sin permiso, un marcador gris. */
  const remote = new Map();
  const slow = new Set(); // servidores que no contestan: no se insiste con cada imagen
  let chain = Promise.resolve();
  const askImage = async (url) => {
    const host = /^https:\/\/[^/?#]+/i.exec(url)[0], t = performance.now();
    if (slow.has(host)) return null;
    try { const r = await api("POST", "/api/network/image", { url }); if (safeImageSrc(r?.src)) return r.src; } catch { /* sin red */ }
    if (performance.now() - t > 3000) slow.add(host);
    return null;
  };
  const fetchImage = (url) => {
    if (!remote.has(url)) remote.set(url, (chain = chain.then(() => askImage(url))));
    return remote.get(url);
  };
  function forgetImages() { remote.clear(); slow.clear(); }
  function remoteImage(url, cls, style) {
    if (typeof url !== "string" || !/^https:\/\//i.test(url)) return null;
    const ph = h("span", { class: cls + " ph", title: tr("Imagen externa no cargada: la red está desactivada") }); // sin red no se descarga (notes/68 R62)
    fetchImage(url).then((src) => {
      if (!src) return;
      const img = dataImage(src, cls);
      img.style.cssText = ph.style.cssText;
      style?.(img);
      ph.replaceWith(img);
    });
    return ph;
  }
  function dataImage(src, cls) {
    return safeImageSrc(src) ? h("img", { src, class: cls, alt: "", decoding: "async" }) : null;
  }
  function reportImage(prop) {
    const url = prop?.image?.url ?? prop;
    const key = url?.expr?.ResourcePackageItem?.ItemName;
    const mime = /\.(png|jpe?g|gif|webp|bmp|svg)$/i.exec(key || "")?.[1]?.toLowerCase();
    const resources = S.report?.pbi?.resources;
    if (mime && resources && Object.hasOwn(resources, key)) {
      const data = resources[key], kind = ({ jpg: "jpeg", svg: "svg+xml" })[mime] || mime;
      if (typeof data === "string" && data.length <= 5599950) return `data:image/${kind};base64,${data}`;
    }
    return pbiLiteral(url);
  }
  function customFill(v, state = "default") {
    const get = (key) => pbiSetting(v, "fillCustom", key, false, state);
    const props = pbiProps(v, "fillCustom", false, state);
    const image = reportImage(props?.image ?? props?.fillImage ?? props?.imageUrl);
    return { hidden: get("show") === false, color: get("fillColor"), src: safeImageSrc(image) ? image : undefined,
      alpha: Math.min(1, Math.max(0, 1 - (Number(get("transparency")) || 0) / 100)) };
  }
  function applyCustomFill(v, el, state) {
    const fill = customFill(v, state);
    el.querySelector(":scope > .pbi-custom-fill:not(.pbi-container-image)")?.remove();
    const layer = !fill.hidden && dataImage(fill.src, "pbi-custom-fill");
    if (layer) {
      layer.style.opacity = String(fill.alpha);
      el.prepend(layer);
    }
    el.classList.toggle("pbi-has-custom-fill", !!layer);
    if (fill.hidden) el.style.backgroundColor = "transparent";
    else if (fill.color) el.style.backgroundColor = hexA(fill.color, fill.alpha);
  }
  function styleReportImage(img, props) {
    const get = (key) => pbiLiteral(props?.[key]);
    const fit = { Fit: "contain", Fill: "cover", Normal: "none" };
    img.style.objectFit = Object.hasOwn(fit, get("enhancedFit")) ? fit[get("enhancedFit")] : "";
    const transparency = get("transparency");
    if (typeof transparency === "number") img.style.opacity = String(Math.max(0, Math.min(1, 1 - transparency / 100)));
    const padding = get("padding");
    if (typeof padding === "number" && padding >= 0) img.style.padding = padding + "px";
  }
  function applyContainerImage(v, el) {
    el.querySelector(":scope > .pbi-container-image")?.remove();
    const props = pbiProps(v, "image", true);
    if (pbiLiteral(props?.show) === false) return;
    const img = dataImage(reportImage(props?.image ?? props?.imageUrl), "pbi-custom-fill pbi-container-image");
    if (img) {
      styleReportImage(img, props);
      el.prepend(img);
    }
  }
  const FITS = [["Ajustar", "contain"], ["Rellenar", "cover"], ["Estirar", "fill"], ["Normal", "none"]];
  DRAW.image = (v, body) => {
    body.className = "vb image-vb";
    const pick = () => { const f = h("input", { type: "file", accept: "image/*" }); f.onchange = () => { const file = f.files[0]; if (!file) return; if (file.size > 4e6) return toast(tr("La imagen supera 4 MB"), true); const r = new FileReader(); r.onload = () => { v.src = String(r.result); saveReport(); redrawVisual(v); }; r.readAsDataURL(file); }; f.click(); };
    const ctl = h("div", { class: "img-ctl" },
      h("button", { type: "button", "aria-label": tr("Examinar imagen"), onclick: pick }, "Examinar…"),
      h("select", { "aria-label": tr("Ajuste de imagen"), onchange: (e) => { v.fit = e.target.value; saveReport(); redrawVisual(v); } }, FITS.map(([t, k]) => h("option", { value: k, selected: (v.fit || "contain") === k }, t))));
    if (safeImageSrc(v.src)) {
      const img = document.createElement("img");
      img.setAttribute("src", v.src); img.setAttribute("alt", String(v.alt || "Imagen"));
      const fit = ["contain", "cover", "fill", "none", "scale-down"].includes(v.fit) ? v.fit : "contain", op = Math.min(1, Math.max(0, 1 - (+v.transparency || 0) / 100));
      img.setAttribute("style", `width:100%;height:100%;object-fit:${fit};opacity:${op}`); // valores de lista cerrada y número: sin texto libre
      body.classList.add("has-img"); body.append(img);
    }
    else body.append(h("div", { class: "img-ph" }, h("p", {}, tr("Seleccionar imagen en el panel de formato en Estilo")), h("span", { class: "img-ic" }, "🖼")));
    body.append(ctl);
  };

  const insert = (type, set) => { setView("report"); const v = addVisual(type); Object.assign(v, set || {}); saveReport(); redrawVisual(v); return v; };
  const menuAt = (m) => {
    document.querySelectorAll(".mdl-menu").forEach((x) => x.remove());
    const r = (window.event?.target?.closest?.(".rbtn") || document.body).getBoundingClientRect();
    m.style.left = r.left + "px"; m.style.top = r.bottom + "px"; document.body.append(m);
    setTimeout(() => document.addEventListener("click", () => m.remove(), { once: true }), 0);
  };
  ACT.shapes = () => {
    const m = h("div", { class: "mdl-menu shapes-menu", role: "menu", "aria-label": tr("Formas") }, SHAPES.map(([t, l]) => h("div", { class: "shp-sec" }, h("h4", {}, t),
      h("div", { class: "shp-grid" }, l.map(([k, name, d]) => h("button", { type: "button", "data-shape": k, title: name, "aria-label": name, onclick: () => { m.remove(); insert("shape", { shape: k }); } })
        ))))); // el icono se rellena abajo
    m.querySelectorAll("button[data-shape]").forEach((b) => { b.innerHTML = svgOf(b.dataset.shape, "none", "currentColor", 1.2).replace('width="100%" height="100%"', 'width="22" height="22"'); });
    menuAt(m);
  };
  ACT.image = () => insert("image");
  const fitWidth = () => { const w = $("#canvaswrap"); if (w && w.clientWidth) { S.z = clampZ((w.clientWidth - 32) / PAGE_W); applyZoom(); } };
  ACT.fit = () => { const m = h("div", { class: "mdl-menu", role: "menu" }, [["Ajustar a la página", () => fitZoom()], [tr("Ajustar al ancho"), fitWidth], [tr("Tamaño real"), () => setZoom(100)]].map(([t, fn]) => h("button", { type: "button", onclick: () => { m.remove(); fn(); } }, t))); menuAt(m); };
  return { SHAPES, svgOf, fitWidth, pbiShape, textRuns, drawElement, styleTile, imageSpec, dataImage, remoteImage, forgetImages, reportImage, applyCustomFill, applyContainerImage, styleReportImage };
})();
