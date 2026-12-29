"use strict";
/* Binam Data renderers: shared SVG primitives (ticks, axes, legend, data labels, tooltip, hover) and one renderer per visual type.
   Every renderer is DRAW[type](v, body, queryResult, token, highlightResult) and reads its look from the visual's format via fo().
   Loaded after charts.js. */

/* minimo y maximo sin Math.min(...a): con series enormes el spread desborda la pila */
const extent = (a) => { let lo = Infinity, hi = -Infinity; for (const x of a) { if (x < lo) lo = x; if (x > hi) hi = x; } return [lo, hi]; };

const VZ = {
  tw: (s, fs = 11) => String(s).length * fs * 0.56,
  cut(s, w, fs) { s = String(s); const m = Math.max(1, Math.floor(w / (fs * 0.56))); return s.length <= m ? s : s.slice(0, Math.max(1, m - 1)) + "…"; },
  /* "nice" tick values (1, 2, 5 x 10^k) covering lo..hi */
  nice(lo, hi, n = 5) {
    if (!(hi > lo)) hi = lo + (lo === 0 ? 1 : Math.abs(lo) * 0.1);
    const raw = (hi - lo) / Math.max(1, n), p = 10 ** Math.floor(Math.log10(raw)), f = raw / p, step = (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p;
    // la tolerancia es relativa: una fija convierte -75 en 0 cuando el paso es de 1e14
    const snap = (q, round) => (Math.abs(q - Math.round(q)) <= Math.abs(q) * 1e-9 ? Math.round(q) : round(q));
    const a = snap(lo / step, Math.floor) * step, b = snap(hi / step, Math.ceil) * step, ticks = [];
    for (let t = a; t <= b + step * 1e-9; t += step) ticks.push(Math.abs(t) < step * 1e-9 ? 0 : +t.toPrecision(12));
    return { lo: a, hi: b, ticks, step };
  },
  /* curva que pasa por todos los puntos sin rebasarlos (tangentes monótonas) */
  curve(p) {
    if (p.length < 3) return "M" + p.map((q) => q.join(",")).join("L");
    const n = p.length, m = p.slice(1).map((q, i) => (q[1] - p[i][1]) / (q[0] - p[i][0] || 1));
    const t = p.map((_, i) => (i === 0 ? m[0] : i === n - 1 ? m[n - 2] : m[i - 1] * m[i] <= 0 ? 0 : (2 * m[i - 1] * m[i]) / (m[i - 1] + m[i])));
    return p.slice(1).reduce((d, q, i) => { const a = p[i], h3 = (q[0] - a[0]) / 3; return `${d}C${a[0] + h3},${a[1] + t[i] * h3} ${q[0] - h3},${q[1] - t[i + 1] * h3} ${q[0]},${q[1]}`; }, "M" + p[0].join(","));
  },
};
const fin = (x, d = 0) => (Number.isFinite(x) ? x : d);
const tx = (x, y, s, o = {}) => svg("text", { x: fin(x), y: fin(y), "text-anchor": o.a || "start", "font-size": o.fs || 11, fill: o.c || INK, ...(o.family ? { "font-family": o.family } : {}), ...(o.w ? { "font-weight": o.w } : {}), ...(o.r ? { transform: `rotate(${o.r} ${fin(x)} ${fin(y)})` } : {}), ...(o.cls ? { class: o.cls } : {}) }, s);
const dimmed = (v, c) => S.cross?.vid === v.id && !S.cross.values.includes(c);
const noData = (body) => body.append(h("p", { class: "muted" }, tr("Sin datos para mostrar.")));
const num0 = (x) => { const y = parseFloat(x); return Number.isFinite(y) ? y : null; };
const DASH = { solid: "", dashed: "6 4", dotted: "2 3" };

/* ---------- tooltip ---------- */
const TIP = {
  el: null,
  pointer: null,
  blocked: null,
  canShow(e) {
    if (e.buttons || (this.blocked?.[0] === e.clientX && this.blocked?.[1] === e.clientY)) return false;
    this.blocked = null;
    return true;
  },
  // rows: [nombre, valor, color, esCategoria]; el encabezado sobra solo si la fila de la categoría ya lo dice
  show(e, head, rows, drill) {
    if (!this.canShow(e)) return;
    if (!this.el) { this.el = h("div", { class: "vtip", role: "tooltip" }); document.body.append(this.el); }
    this.el.replaceChildren(...[head && !rows.some(([, val, , cat]) => cat && String(val) === String(head)) ? h("div", { class: "th" }, head) : null, ...rows.map(([n, val, c]) => h("div", { class: "tr" }, c ? h("i", { style: `background:${c}` }) : null, h("span", {}, n), h("b", {}, val))), drill ? h("div", { class: "tf" }, h("i", {}, "↓"), "Explorar en profundidad") : null].filter(Boolean)); // pie medido en Desktop (tip_bar.png)
    this.el.style.display = "block"; this.move(e);
  },
  move(e) {
    if (!this.el || this.el.style.display === "none") return;
    const w = this.el.offsetWidth, hh = this.el.offsetHeight;
    this.el.style.left = Math.max(4, Math.min(e.clientX + 13, innerWidth - w - 6)) + "px";
    this.el.style.top = Math.max(4, Math.min(e.clientY - 16, innerHeight - hh - 6)) + "px";
  },
  showNode(e, node) {
    if (!this.canShow(e)) return;
    if (!this.el) { this.el = h("div", { class: "vtip", role: "tooltip" }); document.body.append(this.el); }
    this.el.replaceChildren(node); this.el.style.display = "block"; this.move(e);
  },
  hide() { if (this.el) this.el.style.display = "none"; },
  redraw() {
    // El nodo nuevo puede recibir mouseenter aunque el puntero siga en el mismo sitio.
    this.blocked = this.pointer;
    this.hide();
  },
};
addEventListener("mousemove", (e) => {
  if (TIP.pointer?.[0] === e.clientX && TIP.pointer?.[1] === e.clientY) return;
  TIP.pointer = [e.clientX, e.clientY];
  TIP.blocked = null;
}, true);
function tip(v, node, fn) {
  if (!fo(v, "tooltip", "show")) return node;
  let pending = false;
  const show = (e) => {
    pending = !TIP.canShow(e);
    if (pending) return;
    const t = fn(e); if (!t) return;
    const pg = fo(v, "tooltip", "page");
    if (pg && window.M5 && M5.pageTip(e, v, pg, t[0])) return;
    TIP.show(e, t[0], v._panelTip ? [v._panelTip, ...t[1]] : t[1], !!(window.M5 && M5.hasHier && M5.hasHier(v)));
  };
  node.addEventListener("mouseenter", show);
  node.addEventListener("mousemove", (e) => pending ? show(e) : TIP.move(e));
  node.addEventListener("mouseleave", () => TIP.hide());
  return node;
}
/* cat: valor crudo de la categoría (null = en blanco, también seleccionable); undefined = la marca no es una categoría.
   a data mark: class "bar mk" (+ "dim" when another category is selected here), click selects the category, hover shows the tooltip */
function mk(v, g, tag, attrs, cat, tf, o = {}) {
  const e = svg(tag, { class: (o.cls || "bar") + " mk" + (cat !== undefined && dimmed(v, cat) ? " dim" : ""), ...attrs });
  if (cat !== undefined && o.click !== false) e.addEventListener("click", () => toggleCross(v, cat));
  if (tf) tip(v, e, tf);
  g.append(e);
  return e;
}

/* ---------- layout: legend (HTML) + holder for the svg ---------- */
function inner(body) {
  const cs = getComputedStyle(body);
  return [Math.max(120, body.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)), Math.max(80, body.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom))];
}
function shell(v, body, items) {
  const [bw, bh] = inner(body), savedPos = pbiSetting(v, "legend", "position"), configured = v.format.legend?.position;
  const anchor = /^((?:top|bottom|left|right))(?:center)?$/i.exec(configured || savedPos || "");
  const round = v.type === "pie" || v.type === "donut";
  const pos = anchor?.[1].toLowerCase() || (round ? "right" : v.pbi?.visualType ? "top" : fo(v, "legend", "position")), /* Desktop: la leyenda nace arriba; en circular y anillo, a la derecha (R132) */ show = items.length > 1 && fo(v, "legend", "show") !== false;
  const wrap = h("div", { class: "vwrap", style: `width:${bw}px;height:${bh}px;flex-direction:${{ top: "column", bottom: "column-reverse", left: "row", right: "row-reverse" }[pos] || "column-reverse"}` });
  const fs = fo(v, "legend", "fontSize");
  const lg = show ? h("div", { class: "vlegend " + (pos === "left" || pos === "right" ? "side" : "line"), style: `font-size:${fs}px;color:${fo(v, "legend", "color")}` }, items.map((it) => h("span", { class: "li", title: it.name }, h("i", { style: `background:${it.color}` }), String(it.name)))) : null;
  // Desktop escribe delante el nombre del campo de la leyenda (notes/68 R132)
  const lf = v.type === "waterfall" ? null : (round || v.type === "treemap" ? v.fields.groups?.[0] : v.fields.series?.[0]);
  const lt = lf && (pbiSetting(v, "legend", "showTitle") ?? !(v.pbi?.visualType && fluentReport())) !== false ? pbiSetting(v, "legend", "titleText") || lf.column : "";
  if (lg && lt) lg.prepend(h("b", { class: "lt" }, lt));
  if (lg) {
    if (v.pbi?.visualType) lg.classList.add("pbi-legend");
    if (v.pbi?.visualType === "barChart" && lg.classList.contains("line")) {
      lg.style.flexWrap = "nowrap";
      lg.style.overflow = "hidden";
      for (const item of lg.children) item.style.flexShrink = "0";
    }
    if (/center$/i.test(configured || savedPos || "")) lg.classList.add("legend-centered");
    if (round) lg.classList.add("round");
    if (round && v.pbi?.visualType && fluentReport() && /^right$/i.test(configured || savedPos || "")) lg.classList.add("legend-top");
    lg.style.fontFamily = pbiFontFamily(fo(v, "legend", "fontFamily")) || "";
  }
  const holder = h("div", { class: "vholder" });
  wrap.append(...[lg, holder].filter(Boolean));
  body.append(wrap);
  return { wrap, holder, W: Math.max(100, holder.clientWidth), H: Math.max(70, holder.clientHeight) };
}

/* ---------- frame: axes, gridlines, ticks, titles. Returns scales and groups to draw marks into ---------- */
function frame(v, body, o) {
  const hz = !!o.hz, cats = o.cats || [], n = Math.max(1, cats.length), valSec = hz ? "xAxis" : "yAxis", catSec = hz ? "yAxis" : "xAxis";
  const sh = shell(v, body, o.legend || []);
  const minSlot = hz ? Math.max(20, fo(v, catSec, "fontSize") * 1.6) : 0;
  /* columnas de texto: cada categoría conserva 20 px como mínimo y el resto se alcanza desplazando; el eje de valores queda fijo */
  const g0 = v.fields.groups?.[0], scrollX = !hz && !!o.scrollX && !!g0 && !["date", "number"].includes(colType(g0.table, g0.column)) && fo(v, catSec, "show") && n * 20 > sh.W - 60; // sin eje de categorías (minigráficos) Desktop no desplaza (notes/68 R63)
  // con el eje de valores oculto no hace falta reservarle sitio: Desktop enseña las 5 barras donde caben
  const reserva = fo(v, valSec, "show") || fo(v, valSec, "showTitle") ? 64 : 16;
  const H = scrollX ? sh.H - 16 : minSlot ? Math.max(sh.H, n * minSlot + reserva) : sh.H;
  const scroll = H > sh.H, W = scrollX ? n * 20 + 70 : scroll ? sh.W - 16 : sh.W;
  const vfs = fo(v, valSec, "fontSize"), cfs = fo(v, catSec, "fontSize"), vcol = fo(v, valSec, "color"), ccol = fo(v, catSec, "color"), showV = fo(v, valSec, "show"), showC = fo(v, catSec, "show");
  const y2fs = o.y2 ? fo(v, "y2Axis", "fontSize") : vfs;
  const vt = { fs: vfs, c: vcol, family: pbiFontFamily(fo(v, valSec, "fontFamily")) };
  const ct = { fs: cfs, c: ccol, family: pbiFontFamily(fo(v, catSec, "fontFamily")) };
  const importedLine = v.pbi?.visualType === "lineChart", importedScatter = v.pbi?.visualType === "scatterChart", loose = importedLine || importedScatter;
  const scale = (lo, hi, count, sec_) => {
    const sc = VZ.nice(lo, hi, count);
    let a = num0(fo(v, sec_, "start")), b = num0(fo(v, sec_, "end"));
    // un límite que dejaría el eje vacío o al revés se descarta (los dos, si se contradicen)
    if (a != null && b != null && b <= a) a = b = null;
    else if (a != null && b == null && a >= sc.hi) a = null;
    else if (b != null && a == null && b <= sc.lo) b = null;
    if (o.tightDomain && sec_ === valSec && hi > lo) { sc.lo = lo; sc.hi = hi; }
    // Desktop no alarga el eje de valores de líneas y dispersión hasta la marca siguiente: acaba en el dato; sin eje visible, también empieza en él
    if (loose && sec_ === valSec && hi > lo && a == null && b == null && !o.tightDomain && !fo(v, "labels", "show")) { sc.hi = hi; if (!showV) sc.lo = lo; }
    if (a != null) sc.lo = a;
    if (b != null) sc.hi = b;
    if (!(sc.hi > sc.lo)) sc.hi = sc.lo + 1;
    if (a != null || b != null) { const t = VZ.nice(sc.lo, sc.hi, count); sc.ticks = t.ticks; sc.step = t.step; }
    sc.ticks = sc.ticks.filter((t) => t >= sc.lo - sc.step * 1e-6 && t <= sc.hi + sc.step * 1e-6);
    if (sc.ticks.length < (loose ? 1 : 2)) sc.ticks = [sc.lo, sc.hi];
    return sc;
  };
  const ticks = hz ? Math.max(2, Math.floor(W / 90)) : loose ? Math.max(1, Math.floor(H / 100)) : Math.max(2, Math.floor(H / 70)); // Desktop usa pocas marcas (notes/68 R129)
  const sc = scale(o.lo, o.hi, ticks, valSec), lo = sc.lo, hi = sc.hi;
  const vtl = o.tickFmt ? sc.ticks.map((t) => o.tickFmt(t)) : axisLabels(v, valSec, sc, o.valFormat ?? o.valName, o.valField), vw = Math.max(0, ...vtl.map((s) => VZ.tw(s, vfs)));
  const xs = o.xnum ? scale(o.xnum.lo, o.xnum.hi, Math.max(2, Math.floor(W / (importedScatter ? 150 : 90))), "xAxis") : null, xtl = xs ? axisLabels(v, "xAxis", xs, o.catName, v.fields.x?.[0]) : [];
  const ttl = (sec_, dflt) => (fo(v, sec_, "showTitle") ? fo(v, sec_, "titleText") || dflt || "" : "");
  const vT = ttl(valSec, o.valName), cT = ttl(catSec, o.catName);
  const y2 = o.y2 ? scale(o.y2.lo, o.y2.hi, Math.max(2, Math.floor(H / 44)), "y2Axis") : null, y2tl = y2 ? axisLabels(v, "y2Axis", y2, o.y2.name, v.fields.y2?.[0]) : [];
  // Márgenes del área de trazado medidos en Retail (barras) y muestra A (columnas sin eje Y).
  const hideY = o.importedBars && !hz && !showV && !vT;
  const importedHorizontal = o.importedBars && hz;
  let pl = hideY ? 24 : importedHorizontal ? 16 : 8, pr = (importedHorizontal || hideY ? 24 : 12) + (o.padR || 0),
    pt = (importedHorizontal ? 20 : 8) + (o.padT || 0), pb = (importedHorizontal ? 12 : 6) + (o.padB || 0), catW = 0, labs = cats.map(c => c == null ? bl(c) : displayDate(c, modelFmtString(o.catName, v.fields.groups[0]))), rot = 0, step = 1;
  let widths;
  if (hz) {
    widths = labs.map((c) => VZ.tw(c, cfs));
    if (o.importedBars) {
      const ctx = document.createElement("canvas").getContext("2d");
      ctx.font = `${cfs}px ${ct.family || getComputedStyle(body).fontFamily}`;
      widths = labs.map((c) => ctx.measureText(c).width);
    }
    catW = showC ? Math.min(W * 0.34, Math.max(0, extent(widths)[1])) : 0;
    pl += catW + (showC ? 8 : 0) + (cT ? cfs + 6 : 0);
    pb += (showV ? vfs + 8 : 0) + (vT ? vfs + 8 : 0);
    pr += showV ? VZ.tw(vtl[vtl.length - 1] || "", vfs) / 2 : 0;
  } else {
    pl += (showV ? vw + 8 : 0) + (vT ? vfs + 8 : 0);
    if (y2) pr += Math.max(0, ...y2tl.map((s) => VZ.tw(s, y2fs))) + 8 + (fo(v, "y2Axis", "showTitle") ? y2fs + 8 : 0);
    if (xs) pl += 0, pr += VZ.tw(xtl[xtl.length - 1] || "", cfs) / 2;
    let lh = 0;
    if (showC && !xs) {
      const slot = (W - pl - pr) / n, mw = Math.max(0, ...labs.map((c) => VZ.tw(c, cfs)));
      if (mw > slot * 0.94) {
        rot = importedLine && v._panelTip ? -90 : -40; labs = labs.map((c) => VZ.cut(c, 120, cfs)); step = Math.max(1, Math.ceil((cfs * 1.4) / slot)); // Desktop las gira y las enseña enteras (notes/68 R130)
      }
      lh = rot === -90 ? Math.max(0, ...labs.map((c) => VZ.tw(c, cfs))) + 8 : rot ? Math.min(100, Math.max(0, ...labs.map((c) => VZ.tw(c, cfs))) * 0.66 + 10) : cfs + 8;
    } else if (showC && xs) lh = cfs + 8;
    pb += lh + (cT ? cfs + 8 : 0);
  }
  const L = pl, R = Math.max(W - pr, pl + 40), T = pt, B = Math.max(H - pb, pt + 40);
  const s = svg("svg", { width: W, height: H, class: "vz" });
  let valueAxis = s;
  if (scroll) {
    const plot = h("div", { style: `height:${B}px;overflow:hidden` }, s);
    const viewport = h("div", { style: `height:${Math.max(1, sh.H - pb)}px;overflow-y:auto;overflow-x:hidden` }, plot);
    valueAxis = svg("svg", { width: W, height: pb, viewBox: `0 ${B} ${W} ${pb}`, class: "vz" });
    sh.holder.append(viewport, valueAxis);
  } else if (scrollX) {
    s.style.marginLeft = -L + "px";
    valueAxis = svg("svg", { width: L, height: H, viewBox: `0 0 ${L} ${H}`, class: "vz", style: "flex:none" });
    sh.holder.append(h("div", { class: "xscroll", style: "display:flex" }, valueAxis, h("div", { style: "flex:1;min-width:0;overflow-x:auto;overflow-y:hidden" }, s)));
  } else sh.holder.append(s);
  const span = hi - lo || 1; // serie de valor unico (hi == lo): sin dividir entre cero
  const V = hz ? (x) => L + ((x - lo) / span) * (R - L) : (x) => B - ((x - lo) / span) * (B - T);
  const V2 = y2 ? (x) => B - ((x - y2.lo) / (y2.hi - y2.lo || 1)) * (B - T) : null;
  const X = xs ? (x) => L + ((x - xs.lo) / (xs.hi - xs.lo || 1)) * (R - L) : null;
  const slot = (hz ? B - T : R - L) / n, band = (i) => (hz ? T : L) + i * slot, center = (i) => band(i) + slot / 2;
  if (fo(v, "plotarea", "show")) s.append(svg("rect", { class: "plotbg", x: L, y: T, width: R - L, height: B - T, fill: fo(v, "plotarea", "color"), "fill-opacity": 1 - (+fo(v, "plotarea", "transparency") || 0) / 100 }));
  const gridOn = fo(v, "grid", "show") && !o.hideGrid, gc = fo(v, "grid", "color"), gw = fo(v, "grid", "width");
  const gridDash = DASH[fo(v, "grid", "style") || (loose ? "dotted" : "solid")];
  sc.ticks.forEach((t, i) => {
    const p = V(t);
    if (gridOn) s.append(svg("line", { ...(hz ? { x1: p, x2: p, y1: T, y2: B } : { x1: L, x2: R, y1: p, y2: p }),
      stroke: gc, "stroke-width": gw, ...(gridDash ? { "stroke-dasharray": gridDash } : {}) }));
    if (showV) valueAxis.append(hz ? tx(p, B + vfs + 4, vtl[i], { ...vt, a: "middle" }) : tx(L - 6, p + vfs * 0.35, vtl[i], { ...vt, a: "end" }));
  });
  if (xs) xs.ticks.forEach((t, i) => {
    const p = X(t);
    if (gridOn) s.append(svg("line", { x1: p, x2: p, y1: T, y2: B, stroke: gc, "stroke-width": gw, ...(importedScatter ? { "stroke-dasharray": gridDash } : {}) }));
    if (showC) s.append(tx(p, B + cfs + 4, xtl[i], { ...ct, a: "middle" }));
  });
  if (y2) y2.ticks.forEach((t, i) => fo(v, "y2Axis", "show") && s.append(tx(R + 6, V2(t) + y2fs * 0.35, y2tl[i], { a: "start", fs: y2fs, c: fo(v, "y2Axis", "color") })));
  const z = V(Math.min(Math.max(0, lo), hi));
  if (!loose && (!o.importedBars || showV)) s.append(svg("line", hz ? { x1: z, x2: z, y1: T, y2: B, stroke: "#b3b0ad" } : { x1: L, x2: R, y1: z, y2: z, stroke: "#b3b0ad" }));
  if (showC && !xs) {
    const stepH = hz ? Math.max(1, Math.ceil((cfs * 1.3) / slot)) : step;
    const chosen = (i) => (S.cross?.vid === v.id && S.cross.values.includes(cats[i]) ? { w: 700 } : {}); // la categoría elegida, en negrita (girada o no)
    labs.forEach((c, i) => {
      if (i % stepH) return;
      if (hz) s.append(tx(L - 8, center(i) + cfs * 0.35, o.importedBars && widths[i] <= catW ? c : VZ.cut(c, catW, cfs), { ...ct, a: "end" }));
      else if (rot === -90) s.append(tx(center(i) + cfs * 0.35, B + 6, c, { ...ct, ...chosen(i), a: "end", r: rot }));
      else if (rot) s.append(tx(center(i) + 3, B + cfs + 2, c, { ...ct, ...chosen(i), a: "end", r: rot }));
      else s.append(tx(center(i), B + cfs + 4, c, { ...ct, ...chosen(i), a: "middle" }));
    });
  }
  const titleStyle = (sec_, base) => ({ ...base, a: "middle", w: 600, c: fo(v, sec_, "titleColor") ?? base.c });
  if (vT) valueAxis.append(hz ? tx((L + R) / 2, H - 4, vT, titleStyle(valSec, vt)) : tx(vfs, (T + B) / 2, vT, { ...titleStyle(valSec, vt), r: -90 }));
  if (cT) s.append(hz ? tx(cfs, (T + B) / 2, cT, { ...titleStyle(catSec, ct), r: -90 }) : tx((L + R) / 2, H - 4, cT, titleStyle(catSec, ct)));
  if (y2 && fo(v, "y2Axis", "showTitle")) s.append(tx(W - 4, (T + B) / 2, fo(v, "y2Axis", "titleText") || o.y2.name || "", { a: "middle", fs: y2fs, c: fo(v, "y2Axis", "color"), w: 600, r: 90 }));
  const g = svg("g", { class: "marks" }), gl = svg("g", { class: "labels" });
  gl.style.fontFamily = pbiFontFamily(fo(v, "labels", "fontFamily")) || "";
  s.append(g, gl);
  return { s, g, gl, L, T, R, B, W, H, hz, n, slot, band, center, V, V2, X, lo, hi, sc, xs, y2 };
}

/* ---------- reference lines (Analítica) ---------- */
function refLines(v, f, m) {
  const defs = [["a_const", "Constante"], ["a_min", "Mínimo"], ["a_max", "Máximo"], ["a_avg", "Promedio"], ["a_med", "Mediana"], ["a_pct", "Percentil"]];
  const stat = { a_min: (a) => Math.min(...a), a_max: (a) => Math.max(...a), a_avg: (a) => a.reduce((x, y) => x + y, 0) / a.length, a_med: (a) => { const b = [...a].sort((x, y) => x - y), k = b.length >> 1; return b.length % 2 ? b[k] : (b[k - 1] + b[k]) / 2; } };
  stat.a_pct = (a) => quant(a, (num0(fo(v, "a_pct", "p")) ?? 90) / 100);
  for (const [id, name] of defs) {
    if (!fo(v, id, "show")) continue;
    const list = id === "a_const" ? [{ name: "", values: [num0(fo(v, id, "value"))], line: false }] : m.series.slice(0, 3);
    list.forEach((s) => {
      const a = s.values.filter((x) => x != null && Number.isFinite(x));
      if (!a.length) return;
      const val = id === "a_const" ? a[0] : stat[id](a), axis_ = s.line && f.V2 ? f.V2 : f.V, p = axis_(val), col = fo(v, id, "color");
      if (!Number.isFinite(p)) return;
      const ln = svg("line", f.hz ? { x1: p, x2: p, y1: f.T, y2: f.B } : { x1: f.L, x2: f.R, y1: p, y2: p });
      for (const [k, x] of Object.entries({ stroke: col, "stroke-width": fo(v, id, "width") || 1.5, "stroke-dasharray": DASH[fo(v, id, "style")] || "", class: "refline", "data-ref": id })) ln.setAttribute(k, x);
      f.gl.append(ln);
      if (fo(v, id, "label")) {
        const txt = `${id === "a_pct" ? "Percentil " + fo(v, id, "p") : name}${list.length > 1 && s.name ? " · " + s.name : ""}: ${fv(v, val)}`.replace(/^Constante: /, "");
        const t = f.hz ? tx(p + 3, f.T + 11, txt, { fs: 10.5, c: col, w: 600 }) : tx(f.R - 2, p - 4, txt, { a: "end", fs: 10.5, c: col, w: 600 });
        t.setAttribute("class", "reflabel");
        f.gl.append(t);
      }
    });
  }
}

/* ---------- analytics helpers: trend, forecast, error bars, anomalies, zoom ---------- */
const quant = (a, q) => { const b = [...a].sort((x, y) => x - y), p = (b.length - 1) * Math.min(1, Math.max(0, q)), i = Math.floor(p); return b[i] + (b[Math.min(b.length - 1, i + 1)] - b[i]) * (p - i); };
const mean = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
const sdev = (a) => { const m = mean(a); return Math.sqrt(mean(a.map((x) => (x - m) ** 2))); };
const linfit = (pts) => { const n = pts.length, mx = mean(pts.map((p) => p[0])), my = mean(pts.map((p) => p[1])); let sxx = 0, sxy = 0; pts.forEach(([x, y]) => { sxx += (x - mx) ** 2; sxy += (x - mx) * (y - my); }); const b = sxx ? sxy / sxx : 0; return { a: my - b * mx, b, n, mx, sxx: sxx || 1 }; };
const zq = (c) => { const t = [[50, 0.674], [80, 1.282], [90, 1.645], [95, 1.96], [98, 2.326], [99, 2.576]]; for (let i = 1; i < t.length; i++) if (c <= t[i][0]) return t[i - 1][1] + ((t[i][1] - t[i - 1][1]) * (c - t[i - 1][0])) / (t[i][0] - t[i - 1][0]); return 2.576; };
const okn = (x) => x != null && Number.isFinite(x);
const pointsOf = (s) => s.values.map((y, i) => [i, y]).filter((p) => okn(p[1]));
/* keep only the zoom-slider window of the categories (Control deslizante de zoom) */
function zoomCats(v, m) {
  v._zn = 0;
  if (!fo(v, "zoom", "show")) return;
  const n = m.cats.length, a = Math.min(n - 2, Math.floor((fo(v, "zoom", "from") / 100) * n)), b = Math.max(a + 2, Math.ceil((fo(v, "zoom", "to") / 100) * n));
  if (n < 3) return;
  v._zn = n;
  const cut = (arr) => arr.slice(Math.max(0, a), b);
  m.cats = cut(m.cats);
  for (const s of [...m.series, ...(m.ex || [])]) { s.values = cut(s.values); if (s.hl) s.hl = cut(s.hl); if (s.fmts) s.fmts = cut(s.fmts); for (const e of s.ex || []) e.values = cut(e.values); }
}
function zoomUI(v, body) {
  if (!fo(v, "zoom", "show") || !v._zn) return;
  const set = () => { v.format.zoom = { ...v.format.zoom, from: Math.min(+r0.value, +r1.value - 1), to: Math.max(+r1.value, +r0.value + 1) }; saveReport(); redrawVisual(v); };
  const r0 = h("input", { type: "range", min: 0, max: 100, value: fo(v, "zoom", "from"), "aria-label": tr("Zoom: inicio"), onchange: set }), r1 = h("input", { type: "range", min: 0, max: 100, value: fo(v, "zoom", "to"), "aria-label": tr("Zoom: fin"), onchange: set });
  body.style.position = "relative";
  body.append(h("div", { class: "zoomsl", style: "--zc:" + fo(v, "zoom", "color") }, h("div", { class: "zt" }), r0, r1));
}
/* forecast / error-bar extents are computed before the frame so the axis fits them; forecast appends empty categories */
function analysis(v, m, geom, mode) {
  const an = { extent: [], fc: null, err: null }, combo = !!CARTCFG[v.type].combo, s0 = m.series[0];
  if (fo(v, "a_fc", "show") && geom && !combo && v.type !== "stackarea" && v.type !== "pctarea" && mode === "clus" && s0) {
    const pts = pointsOf(s0);
    if (pts.length >= 3) {
      const k = fo(v, "a_fc", "points"), ft = linfit(pts), se = Math.sqrt(pts.reduce((a, p) => a + (p[1] - ft.a - ft.b * p[0]) ** 2, 0) / Math.max(1, ft.n - 2)), z = zq(fo(v, "a_fc", "conf")), N = m.cats.length;
      const nums = m.cats.every((c) => c !== "" && Number.isFinite(+c)), step = nums && N > 1 ? +m.cats[N - 1] - +m.cats[N - 2] : 1;
      an.fc = { s: s0, pts: [], i0: N - 1 };
      for (let j = 0; j <= k; j++) {
        const i = N - 1 + j, y = j === 0 ? s0.values.filter(okn).pop() ?? ft.a + ft.b * i : ft.a + ft.b * i, w = j === 0 ? 0 : z * se * Math.sqrt(1 + 1 / ft.n + (i - ft.mx) ** 2 / ft.sxx);
        an.fc.pts.push([i, y, w]); an.extent.push(y - w, y + w);
      }
      for (let j = 1; j <= k; j++) { m.cats.push(nums ? String(+m.cats[N - 1] + step * j) : "Prev. " + j); for (const s of [...m.series, ...(m.ex || [])]) { s.values.push(null); if (s.hl) s.hl.push(0); } }
    }
  }
  if (fo(v, "a_err", "show") && mode === "clus") {
    const sd = new Map(m.series.map((s) => [s, sdev(s.values.filter(okn))])), md = fo(v, "a_err", "mode"), val = +fo(v, "a_err", "value") || 0;
    an.err = (s, x) => (md === "pct" ? Math.abs(x) * val / 100 : md === "abs" ? val : sd.get(s) || 0);
    m.series.forEach((s) => s.values.forEach((x) => { if (okn(x)) { const e = an.err(s, x); an.extent.push(x - e, x + e); } }));
  }
  return an;
}
function errBar(v, f, g, s, x, pos, an) {
  if (!an.err || !okn(x)) return;
  const e = an.err(s, x), Y = s.line && f.V2 ? f.V2 : f.V, a = Y(x - e), b = Y(x + e), at = { stroke: fo(v, "a_err", "color"), "stroke-width": fo(v, "a_err", "width"), class: "errbar", "pointer-events": "none" };
  if (f.hz) g.append(svg("line", { ...at, x1: a, x2: b, y1: pos, y2: pos }), svg("line", { ...at, x1: a, x2: a, y1: pos - 4, y2: pos + 4 }), svg("line", { ...at, x1: b, x2: b, y1: pos - 4, y2: pos + 4 }));
  else g.append(svg("line", { ...at, x1: pos, x2: pos, y1: a, y2: b }), svg("line", { ...at, x1: pos - 4, x2: pos + 4, y1: a, y2: a }), svg("line", { ...at, x1: pos - 4, x2: pos + 4, y1: b, y2: b }));
}
/* trend line (least squares), forecast with confidence band */
function trendFc(v, f, m, an, sLine, geom) {
  if (f.hz) return;
  if (fo(v, "a_trend", "show")) {
    (geom ? sLine : m.series.filter((s) => !s.line)).slice(0, 3).forEach((s) => {
      const pts = pointsOf(s);
      if (pts.length < 2) return;
      const ft = linfit(pts), Y = s.line && f.V2 ? f.V2 : f.V, col = fo(v, "a_trend", "color"), i0 = pts[0][0], i1 = pts[pts.length - 1][0];
      f.gl.append(svg("line", { x1: f.center(i0), x2: f.center(i1), y1: Y(ft.a + ft.b * i0), y2: Y(ft.a + ft.b * i1), stroke: col, "stroke-width": fo(v, "a_trend", "width"), "stroke-dasharray": DASH[fo(v, "a_trend", "style")] || "", class: "trendline", "data-ref": "a_trend", "pointer-events": "none" }));
      if (fo(v, "a_trend", "label")) { const t = tx(f.R - 2, Y(ft.a + ft.b * i1) - 5, "Tendencia: " + (ft.b >= 0 ? "+" : "") + fv(v, ft.b) + " / punto", { a: "end", fs: 10.5, c: col, w: 600 }); t.setAttribute("class", "reflabel"); f.gl.append(t); }
    });
  }
  if (an.fc) {
    const Y = f.V, col = fo(v, "a_fc", "color"), pts = an.fc.pts, op = 1 - fo(v, "a_fc", "opacity") / 100 + 0.12;
    const top = pts.map(([i, y, w]) => [f.center(i), Y(y + w)]), bot = pts.map(([i, y, w]) => [f.center(i), Y(y - w)]).reverse();
    f.g.append(svg("polygon", { points: [...top, ...bot].map((p) => p.join(",")).join(" "), fill: col, "fill-opacity": Math.min(0.6, op), class: "fcband", "pointer-events": "none" }));
    f.g.append(svg("polyline", { points: pts.map(([i, y]) => f.center(i) + "," + Y(y)).join(" "), fill: "none", stroke: col, "stroke-width": 2, "stroke-dasharray": "5 3", class: "fcline", "data-ref": "a_fc", "pointer-events": "none" }));
    const [li, ly] = pts[pts.length - 1], t = tx(f.center(li), Y(ly) - 7, tr("Previsión: ") + fv(v, ly), { a: "end", fs: 10.5, c: col, w: 600 }); t.setAttribute("class", "reflabel"); f.gl.append(t);
  }
}
function anomalies(v, f, g, s, pts) {
  if (!fo(v, "a_anom", "show")) return;
  const a = s.values.filter(okn);
  if (a.length < 4) return;
  const mu = mean(a), sd = sdev(a) || 1, k = +fo(v, "a_anom", "sens") || 2;
  pts.forEach((p, i) => {
    if (!p || !okn(s.values[i])) return;
    const z = (s.values[i] - mu) / sd;
    if (Math.abs(z) < k) return;
    const c = svg("circle", { cx: p[0], cy: p[1], r: 8, fill: "none", stroke: fo(v, "a_anom", "color"), "stroke-width": 2, class: "anomaly" });
    tip(v, c, () => [tr("Anomalía"), [[s.name, fv(v, s.values[i], s.name), fo(v, "a_anom", "color")], [tr("Desviación"), (z >= 0 ? "+" : "") + dec1(z) + " σ"]]]);
    g.append(c);
  });
}
/* ---------- cartesian family ---------- */
const CARTCFG = {
  bar: { hz: 1, mode: "clus" }, stackbar: { hz: 1, mode: "stack" }, pctbar: { hz: 1, mode: "pct" },
  column: { mode: "clus" }, stackcol: { mode: "stack" }, pctcol: { mode: "pct" },
  line: { geom: "line", mode: "clus" }, area: { geom: "area", mode: "clus" }, stackarea: { geom: "area", mode: "stack" },
  pctarea: { geom: "area", mode: "pct" }, combo: { mode: "clus", combo: 1 }, combostack: { mode: "stack", combo: 1 },
};
/* query rows -> { cats, series:[{name, values, line?, hl?}], ex:[{name, values}] } (+ highlighted values when a cross-highlight is active) */
function cartModel(v, r, hr) {
  const f = v.fields, combo = dualAxis(v), hasS = f.series.length > 0 && !combo;
  const nv = hasS ? 1 : Math.min(8, f.values.length), n2 = combo ? Math.min(4, f.y2.length) : 0;
  const build = (rows, cols) => {
    if (hasS) {
      const cats = [...new Set(rows.map((x) => x[0]))], names = [...new Set(rows.map((x) => x[1]))], at = new Map(rows.map((x) => [x[0] + "\u0000" + x[1], x[2]]));
      const s = f.series[0];
      if (!S.model.meta?.cols?.[s.table + "[" + s.column + "]"]?.sortby)
        names.sort((a, b) => String(a).localeCompare(String(b), "es", { sensitivity: "base" }));
      if (r.categoryOrder) {
        const rank = new Map(r.categoryOrder.map((c, i) => [c, i]));
        cats.sort((a, b) => (rank.get(a) ?? Infinity) - (rank.get(b) ?? Infinity));
      }
      const at2 = cols.slice(3).map((name, j) => ({ name, at: new Map(rows.map((x) => [x[0] + "\u0000" + x[1], x[3 + j]])) }));
      const af = new Map(rows.map((x, ri) => [x[0] + "\u0000" + x[1], r.fmts && r.fmts[ri] && r.fmts[ri][0]])); // formato dinámico por punto (notes/25)
      return { cats, series: names.map((nm) => ({ name: bl(nm), field: f.values[0], values: cats.map((c) => at.get(c + "\u0000" + nm) ?? null), fmts: cats.map((c) => af.get(c + "\u0000" + nm) || null), ex: at2.map((e) => ({ name: e.name, values: cats.map((c) => e.at.get(c + "\u0000" + nm) ?? null) })) })), ex: [] };
    }
    return { cats: rows.map((x) => x[0]), series: cols.slice(1, 1 + nv + n2).map((name, i) => ({ name, field: i < nv ? f.values[i] : f.y2[i - nv], line: i >= nv, values: rows.map((x) => x[i + 1]), ...(rows === r.rows && r.fmts ? { fmts: rows.map((_, ri) => (r.fmts[ri] && r.fmts[ri][i]) || null) } : {}) })), ex: cols.slice(1 + nv + n2).map((name, i) => ({ name, values: rows.map((x) => x[1 + nv + n2 + i]) })) };
  };
  const m = build(r.rows, r.columns);
  const bySeries = (rows) => {
    const lookup = new Map();
    for (const [category, series, value] of rows || []) {
      if (!lookup.has(series)) lookup.set(series, new Map());
      lookup.get(series).set(category, value);
    }
    return lookup;
  };
  if (combo && r.comboBars?.length) {
    m.series = [...Array.from(bySeries(r.comboBars), ([name, values]) => ({
      name: bl(name), field: f.values[0], values: m.cats.map((category) => values.get(category) ?? null),
    })), ...m.series.filter((s) => s.line)];
  }
  if (hr) {
    const h2 = build(hr.rows, hr.columns), idx = new Map(h2.cats.map((c, i) => [c, i]));
    if (combo && hr.comboBars) h2.series.push(...Array.from(bySeries(hr.comboBars), ([name, values]) => ({ name: bl(name), values: h2.cats.map((c) => values.get(c) ?? null) })));
    m.series.forEach((s) => { const hs = h2.series.find((x) => x.name === s.name); s.hl = m.cats.map((c) => { const j = idx.get(c); return j == null || !hs ? 0 : hs.values[j] || 0; }); });
  }
  return m;
}
/* parte resaltada de una marca (0..1): valor con el filtro del visual de origen entre el valor completo */
const hlRatio = (x, hv) => (x && hv ? Math.max(0, Math.min(1, hv / x)) : 0);
const HL_FADE = 0.4;
/* color de una etiqueta dibujada sobre su marca: el elegido en Formato o, si no hay, el que contrasta */
const labInk = (v, bg) => v.format.labels?.color ?? inkOn(bg);
/* filas resaltadas por clave de grupo (ng columnas de grupo); null si no hay resaltado activo */
const hlRows = (hr, ng) => { if (!hr) return null; const at = new Map(hr.rows.map((x) => [JSON.stringify(x.slice(0, ng)), x[ng]])); return (row, x) => hlRatio(x, at.get(JSON.stringify(row.slice(0, ng)))); };
function catRows(v, m, i, only) {
  const rows = (only ? [only] : m.series).map((s) => [s.name, fvd(v, s.values[i], s.name, s.fmts && s.fmts[i], "tip", undefined, s.field), s.c]);
  if (only && only.hl) rows.push(["Resaltado", fv(v, only.hl[i], only.name), only.c]);
  for (const s of only ? [only] : m.series) for (const e of s.ex || []) rows.push([only ? e.name : e.name + " · " + s.name, fv(v, e.values[i], e.name)]);
  if (!m.series.some((s) => s.hl) || !only) for (const e of m.ex || []) rows.push([e.name, fv(v, e.values[i], e.name)]);
  return rows;
}

function drawCart(v, body, r, token, hr) {
  const cfg = CARTCFG[v.type], hz = !!cfg.hz, mode = cfg.mode, geom = cfg.geom, combo = !!cfg.combo, stackBars = !geom && mode !== "clus", stackArea = v.type === "stackarea" || v.type === "pctarea";
  const m = cartModel(v, r, hr);
  if (!m.cats.length || !m.series.length) return noData(body);
  zoomCats(v, m);
  const an = analysis(v, m, geom, mode), n = m.cats.length;
  m.series.forEach((s, i) => (s.c = color(v, i, s.name)));
  const vary = !!fo(v, "colors", "vary") && m.series.length === 1;
  v._names = vary ? m.cats.map(bl) : m.series.map((s) => s.name);
  const sBar = geom ? [] : m.series.filter((s) => !s.line), sLine = geom ? m.series : m.series.filter((s) => s.line);
  const vals = (arr) => arr.flatMap((s) => s.values.filter((x) => x != null && Number.isFinite(x)));
  const stack = (arr, pct, keepNull) => m.cats.map((_, i) => {
    let pos = 0, neg = 0;
    const tot = pct ? arr.reduce((a, s) => a + Math.abs(s.values[i] || 0), 0) || 1 : 1;
    return arr.map((s) => { const raw = s.values[i]; if (raw == null) return keepNull ? null : [pos, pos]; const x = pct ? raw / tot : raw; if (x >= 0) { const a = [pos, pos + x]; pos += x; return a; } const a = [neg, neg + x]; neg += x; return a; });
  });
  const bst = stackBars ? stack(sBar, mode === "pct", true) : null, ast = stackArea ? stack(sLine, mode === "pct", false) : null;
  let lo = 0, hi = 0;
  const grow = (a) => { for (const x of a) { if (x < lo) lo = x; if (x > hi) hi = x; } };
  const lineRange = (a, zeroBase) => {
    if (!a.length) return [0, 1];
    let [a0, a1] = extent(a);
    if (zeroBase) return [a0, a1]; // área simple: Desktop no fuerza el cero, redondea el mínimo (notes/68 R131)
    if (a0 > 0 && v.pbi?.visualType !== "lineChart") a0 = a0 < a1 * 0.5 ? 0 : a0 - (a1 - a0) * 0.15;
    return [a0, a1];
  };
  if (stackBars) bst.forEach((row) => row.forEach((p) => p && grow(p)));
  else if (!geom || combo) grow(vals(sBar));
  else if (stackArea) ast.forEach((row) => row.forEach((p) => grow(p)));
  else [lo, hi] = lineRange(vals(sLine.filter((s) => !s.line)), v.type === "area");
  if (mode === "pct") { const neg = lo < 0, pos = hi > 0; lo = neg ? -1 : 0; hi = pos || !neg ? 1 : 0; }
  grow(an.extent);
  const cv = num0(fo(v, "a_const", "value"));
  if (fo(v, "a_const", "show") && cv != null && !combo) grow([cv]);
  const sec = sLine.filter((s) => s.line);
  const y2 = sec.length ? (([a, b]) => ({ lo: a, hi: b, name: sec.map((s) => s.name).join(", ") }))(lineRange(vals(sec), false)) : null;
  const totOn = !!fo(v, "total", "show") && (stackBars || stackArea || v.type === "combostack"), zoomOn = !!fo(v, "zoom", "show") && n > 1 || !!v._zn;
  const labOn = fo(v, "labels", "show"), lfs = fo(v, "labels", "fontSize"), lpos = fo(v, "labels", "position"), lcol = fo(v, "labels", "color");
  const names = (a) => a.slice(0, 2).map((s) => s.name).join(", ");
  const importedBars = !!v.pbi?.visualType && sBar.length > 0;
  const labelRoom = hz && (labOn || totOn) ? 56 : 0;
  const noValueAxis = !!v.pbi?.visualType && !combo && !fo(v, hz ? "xAxis" : "yAxis", "show") && v.format.grid?.show === undefined && pbiSetting(v, "valueAxis", "gridlineShow") === undefined;
  const hideGrid = noValueAxis || importedBars && mode === "pct" && !fo(v, "xAxis", "show") && !fo(v, "yAxis", "show") && v.format.grid?.show === undefined;
  const tightDomain = importedBars && hz && !fo(v, "xAxis", "show") && (hideGrid || !fo(v, "grid", "show"));
  const f = frame(v, body, { hz, scrollX: !y2 && !zoomOn, importedBars, tightDomain, hideGrid, cats: m.cats, lo, hi, legend: m.series.length > 1 ? m.series.map((s) => ({ name: s.name, color: s.c })) : [], tickFmt: mode === "pct" ? (t) => Math.round(t * 100) + " %" : null,
    valName: names(m.series), valFormat: m.series[0].name, valField: v.fields.values[0], catName: v.fields.groups[0]?.column, y2,
    padR: labelRoom, padT: !hz && (labOn || totOn) ? lfs + 4 : 0, padB: zoomOn ? 22 : 0 });
  const { g, gl, V, slot } = f;
  const peak = (list) => Math.max(0, extent(vals(list).map(Math.abs))[1]), barPeak = peak(sBar), linePeak = peak(sLine);
  const placed = []; // Desktop coloca la etiqueta encima de la columna aunque sea más ancha que ella, y omite la que pisaría a otra
  const free = (x, y, w) => { const b = [x - w / 2, y - lfs, x + w / 2, y]; if (placed.some((q) => b[0] < q[2] && q[0] < b[2] && b[1] < q[3] && q[1] < b[3])) return false; placed.push(b); return true; };
  const gap = v.pbi?.visualType === "barChart" && v.format.bars?.gap == null && pbiFormat(v, "bars", "gap") == null ? 0.2 : fo(v, "bars", "gap") / 100, nb = stackBars ? 1 : Math.max(1, sBar.length);
  const gutter = importedBars && nb > 1 ? Math.min(1.5, slot / (nb * 4)) : 0;
  const bw = Math.min(Math.max(1, (slot * (1 - gap) - gutter * (nb - 1)) / nb), 110), off = (slot - bw * nb - gutter * (nb - 1)) / 2;
  const hlActive = sBar.some((s) => s.hl);
  const hlEnd = (i, k, x, hv) => { if (!stackBars) return [0, hv]; const [a, b] = bst[i][k]; return [a, a + (b - a) * hlRatio(x, hv)]; };
  const inRange = (x) => Math.max(f.lo, Math.min(f.hi, x));
  const rectOf = (i, k, a, b) => {
    const start = inRange(a), end = inRange(b);
    if (start === end && a !== b) return null;
    const p0 = V(start), p1 = V(end), st = f.band(i) + off + (stackBars ? 0 : k * (bw + gutter));
    return hz ? { x: Math.min(p0, p1), y: st, width: Math.max(Math.abs(p1 - p0), 0.5), height: bw }
      : { x: st, y: Math.min(p0, p1), width: bw, height: Math.max(Math.abs(p1 - p0), 0.5) };
  };
  const pctFormat = mode === "pct" && importedBars ? new Intl.NumberFormat(visualCulture(), { style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 2 }) : null;
  const grade = m.series.length === 1 ? pbiPointGradient(v, m.series[0].values) : null;
  const share = (i, k) => (bst[i][k] ? bst[i][k][1] - bst[i][k][0] : 0);
  sBar.forEach((s, k) => m.cats.forEach((c, i) => {
    const x = s.values[i];
    if (x == null || !Number.isFinite(x)) return;
    const [a, b] = stackBars ? bst[i][k] : [0, x];
    if (a === b && x === 0) return;
    const rc = rectOf(i, k, a, b);
    if (!rc) return;
    const tf = () => [bl(c), [...catRows(v, m, i, s), ...(mode === "pct" ? [[tr("% del total"), dec1(share(i, k) * 100) + " %"]] : [])]];
    const own = m.series.length === 1 ? pointColor(v, bl(c)) : undefined;
    const e = mk(v, g, "rect", { ...rc, fill: grade?.(x) ?? own ?? (vary ? color(v, i, bl(c)) : s.c),...(hlActive ? { "fill-opacity": HL_FADE } : {}) }, c, tf);
    if (!stackBars) errBar(v, f, g, s, x, hz ? rc.y + bw / 2 : rc.x + bw / 2, an);
    if (hlActive && s.hl) {
      const hv = s.hl[i], highlight = hv && rectOf(i, k, ...hlEnd(i, k, x, hv));
      if (highlight) g.append(svg("rect", { ...highlight, fill: own ?? (vary ? color(v, i, bl(c)) : s.c),class: "hl", "pointer-events": "none" }));
    }
    if (labOn) {
      const text = mode === "pct" ? (pctFormat?.format(share(i, k)) ?? Math.round(share(i, k) * 100) + " %") : fvd(v, x, s.name, s.fmts && s.fmts[i], "lab", barPeak), w = VZ.tw(text, lfs), pos = lpos === "auto" ? (stackBars && (sBar.length > 1 || mode === "pct") ? "center" : "outside") : lpos;
      let put = null;
      if (pos === "outside" && (!stackBars || sBar.length === 1)) {
        const fits = hz || free(rc.x + bw / 2, x >= 0 ? rc.y - 4 : rc.y + rc.height + lfs + 2, w);
        if (fits) put = hz ? tx(x >= 0 ? rc.x + rc.width + 4 : rc.x - 4, rc.y + bw / 2 + lfs * 0.35, text, { a: x >= 0 ? "start" : "end", fs: lfs, c: lcol }) : tx(rc.x + bw / 2, x >= 0 ? rc.y - 4 : rc.y + rc.height + lfs + 2, text, { a: "middle", fs: lfs, c: lcol });
      } else if (hz ? rc.width >= w + 6 && bw >= lfs : bw >= w + 2 && rc.height >= lfs + 2) {
        const ink = labInk(v, s.c);
        put = hz ? tx(pos === "inside" ? rc.x + rc.width - 4 : rc.x + rc.width / 2, rc.y + bw / 2 + lfs * 0.35, text, { a: pos === "inside" ? "end" : "middle", fs: lfs, c: ink }) : tx(rc.x + bw / 2, pos === "inside" ? (x >= 0 ? rc.y + lfs + 2 : rc.y + rc.height - 4) : rc.y + rc.height / 2 + lfs * 0.35, text, { a: "middle", fs: lfs, c: ink });
      }
      if (put) { put.setAttribute("pointer-events", "none"); gl.append(put); }
    }
    return e;
  }));
  if (totOn) m.cats.forEach((c, i) => {
    const sum = (stackArea ? sLine : sBar).reduce((a, s) => a + (s.values[i] || 0), 0), top = stackArea ? Math.max(...ast[i].map((p) => p[1])) : Math.max(0, ...bst[i].filter(Boolean).map((p) => Math.max(p[0], p[1])));
    if (!sum && !top) return;
    const tfs = fo(v, "total", "fontSize"), text = (stackBars || stackArea) && cgCol((v.fields.series || [])[0]) ? "" : fv(v, sum), at = { fs: tfs, c: fo(v, "total", "color"), ...(fo(v, "total", "bold") ? { w: 700 } : {}), cls: "totlabel" };
    gl.append(hz ? tx(V(top) + 4, f.center(i) + tfs * 0.35, text, at) : tx(f.center(i), V(top) - 5, text, { ...at, a: "middle" }));
  });
  const ax = (s) => (s.line && f.V2 ? f.V2 : V);
  const lw = fo(v, "lines", "width"), mkr = fo(v, "lines", "markers"), showM = mkr === "on" || (mkr !== "off" && n === 1); // Desktop no marca los puntos salvo que no haya línea que ver (R131)
  sLine.forEach((s, k) => {
    const Y = ax(s), kk = sBar.length + k, st = stackArea ? ast : null, idx = sLine.indexOf(s);
    const pts = s.values.map((x, i) => (x == null || !Number.isFinite(x) ? null : [f.center(i), stackArea ? Y(st[i][idx][1]) : Y(x)]));
    const shadeT = v.format?.shade?.transparency, shadeOp = (d) => (shadeT == null ? d : 1 - shadeT / 100);
    if (geom === "area" && v.format?.shade?.show !== false) {
      const base = Y(Math.min(Math.max(0, f.lo), f.hi));
      if (stackArea) {
        const top = m.cats.map((_, i) => [f.center(i), Y(st[i][idx][1])]), bot = m.cats.map((_, i) => [f.center(i), Y(st[i][idx][0])]).reverse();
        g.append(svg("polygon", { points: [...top, ...bot].map((p) => p.join(",")).join(" "), fill: s.c, "fill-opacity": shadeOp(0.55), class: "mk" }));
      } else {
        let seg = [];
        const flush = () => { if (seg.length) g.append(svg("polygon", { points: `${seg[0][0]},${base} ${seg.map((p) => p.join(",")).join(" ")} ${seg[seg.length - 1][0]},${base}`, fill: s.c, "fill-opacity": shadeOp(0.22), class: "mk" })); seg = []; };
        pts.forEach((p) => (p ? seg.push(p) : flush())); flush();
      }
    }
    let seg = [];
    const smooth = pbiSetting(v, "lineStyles", "lineChartType") === "smooth", shade = geom === "line" && (v.format?.shade?.show ?? pbiSetting(v, "lineStyles", "areaShow")) === true;
    const flushL = () => { if (seg.length && (smooth || shade)) {
      const d = smooth ? VZ.curve(seg) : "M" + seg.map((p) => p.join(",")).join("L"), base = Y(Math.min(Math.max(0, f.lo), f.hi)), alpha = Number(v.format?.shade?.transparency ?? pbiSetting(v, "dataPoint", "transparency") ?? NaN);
      if (shade) g.append(svg("path", { d: `${d}L${seg.at(-1)[0]},${base}L${seg[0][0]},${base}Z`, fill: s.c, "fill-opacity": Number.isFinite(alpha) ? 1 - alpha / 100 : 0.4, class: "mk" }));
      g.append(svg("path", { d, fill: "none", stroke: s.c, "stroke-width": lw, class: "ln" }));
    } else if (seg.length) g.append(svg("polyline", { points: seg.map((p) => p.join(",")).join(" "), fill: "none", stroke: s.c, "stroke-width": lw, "stroke-linejoin": "round", "stroke-linecap": "round", class: "ln" })); seg = []; };
    pts.forEach((p) => (p ? seg.push(p) : flushL())); flushL();
    let lastX = -1e9;
    pts.forEach((p, i) => {
      if (!p) return;
      if (an.err) errBar(v, f, g, s, s.values[i], p[0], an);
      if (showM) g.append(svg("circle", { cx: p[0], cy: p[1], r: 3.4, fill: s.c, stroke: "#fff", "stroke-width": 1, opacity: dimmed(v, m.cats[i]) ? 0.4 : 1, "pointer-events": "none", class: "pt" }));
      if (labOn) { const text = fvd(v, s.values[i], s.name, s.fmts && s.fmts[i], "lab", linePeak), w = VZ.tw(text, lfs); if (p[0] - lastX >= w + 6) { lastX = p[0]; gl.append(tx(p[0], p[1] + (lpos === "inside" ? lfs + 6 : lpos === "center" ? lfs * 0.35 : -8), text, { a: "middle", fs: lfs, c: lcol })); } }
    });
    void kk;
    const end = v.format?.serieslabels?.show && [...pts].reverse().find(Boolean);
    if (end) gl.append(tx(end[0], end[1] - 8, s.name, { a: "end", fs: v.format.serieslabels.fontSize || 11, c: s.c, w: 600, cls: "serieslabel" }));
    anomalies(v, f, g, s, pts);
  });
  refLines(v, f, m);
  trendFc(v, f, m, an, sLine, geom);
  zoomUI(v, body);
  if (geom || combo) {
    const xh = svg("line", { y1: f.T, y2: f.B, stroke: "#8a8886", "stroke-width": 1, "stroke-dasharray": "3 3", style: "display:none", "pointer-events": "none" });
    g.append(xh);
    m.cats.forEach((c, i) => {
      const bd = svg("rect", { x: f.band(i), y: f.T, width: Math.max(1, slot), height: f.B - f.T, fill: "transparent", class: "band" });
      if (c != null) bd.dataset.cat = c; bd.dataset.vid = v.id; // clic derecho: punto más cercano (menú de punto de línea)
      bd.addEventListener("click", () => toggleCross(v, c));
      bd.addEventListener("mouseenter", () => { xh.setAttribute("x1", f.center(i)); xh.setAttribute("x2", f.center(i)); xh.style.display = ""; });
      bd.addEventListener("mouseleave", () => (xh.style.display = "none"));
      tip(v, bd, () => [bl(c), catRows(v, m, i)]);
      g.append(bd);
    });
  }
}
/* ---------- small multiples: one panel per value of the "Múltiplos pequeños" field ---------- */
async function drawCartSM(v, body, r, token, hr, draw = drawCart) {
  if (!v.fields.smallmult?.length) return draw(v, body, r, token, hr);
  const cfg = CARTCFG[v.type] || { mode: "stack" }, hz = !!cfg.hz, valSec = hz ? "xAxis" : "yAxis", groups = new Map();
  r.rows.forEach((x) => { if (!groups.has(x[0])) groups.set(x[0], []); groups.get(x[0]).push(x.slice(1)); });
  const rows = fo(v, "small", "rows"), cols = Math.max(1, fo(v, "small", "cols"));
  const keys = [...groups.keys()].slice(0, rows * cols);
  const nr = pbiSetting(v, "smallMultiplesLayout", "rowCount") ? rows : Math.ceil(keys.length / cols) || 1;
  const panel = (rows, k) => rows?.filter((x) => x[0] === k).map((x) => x.slice(1)); // también las series de la leyenda del eje secundario
  const rr = (k) => ({ columns: r.columns.slice(1), rows: groups.get(k), categoryOrder: r.categoryOrder, comboBars: panel(r.comboBars, k) }), models = keys.map((k) => cartModel(v, rr(k), null)), hrk = (k) => hr && { columns: hr.columns.slice(1), rows: panel(hr.rows, k), comboBars: panel(hr.comboBars, k) };
  const names = [...new Set(models.flatMap((m) => m.series.map((s) => s.name)))], hasLeg = names.length > 1 && fo(v, "legend", "show") !== false;
  const byName = { ...(v.format.colors && v.format.colors.byName) };
  names.forEach((n, i) => { if (!byName[n]) byName[n] = color(v, i, n); });
  const pf = { ...v.format, legend: { ...v.format.legend, show: false }, colors: { ...v.format.colors, byName } };
  if (fo(v, "small", "sameScale") && cfg.mode !== "pct") {
    let hi = -Infinity, mn = Infinity;
    const stacked = (cfg.mode === "stack" && !cfg.geom) || v.type === "stackarea";
    models.forEach((m) => { if (stacked) m.cats.forEach((_, i) => { hi = Math.max(hi, m.series.reduce((a, s) => a + Math.max(0, s.values[i] || 0), 0)); mn = Math.min(mn, 0); }); else m.series.forEach((s) => s.values.forEach((x) => { if (okn(x)) { hi = Math.max(hi, x); mn = Math.min(mn, x); } })); });
    if (Number.isFinite(hi) && fo(v, valSec, "start") === "" && fo(v, valSec, "end") === "") { const sc = VZ.nice(cfg.geom === "line" ? mn : Math.min(0, mn), hi, 4); pf[valSec] = { ...pf[valSec], start: v.pbi?.visualType === "lineChart" ? VZ.nice(mn, hi, 1).lo : sc.lo, end: v.pbi?.visualType === "lineChart" ? hi : sc.hi }; }
  }
  const pv = { ...v, fields: { ...v.fields, smallmult: [] }, format: pf };
  const [W, H] = inner(body), lh = hasLeg ? 24 : 0;
  const lg = hasLeg ? h("div", { class: "vlegend line", style: `font-size:${fo(v, "legend", "fontSize")}px;color:${fo(v, "legend", "color")}` }, names.map((n) => h("span", { class: "li" }, h("i", { style: `background:${byName[n]}` }), String(n)))) : null;
  const fluentSm = v.pbi?.visualType === "lineChart" && fluentReport();
  const grid = h("div", { class: "smgrid" + (fluentSm ? " smfluent" : ""), style: `width:${W}px;height:${H - lh}px;grid-template-columns:repeat(${cols},1fr);grid-template-rows:repeat(${nr},1fr)` });
  body.append(...[lg, grid].filter(Boolean));
  v._names = names.map(String);
  for (const k of keys) {
    const chart = h("div", { class: "smc" }), cell = h("div", { class: "smp", "data-sm": String(k) }, fo(v, "small", "titles") ? h("div", { class: "smt", style: `font-size:${fo(v, "small", "titleSize")}px` }, bl(k)) : null, chart);
    grid.append(cell);
    const inner_ = fluentSm && fo(v, "small", "sameScale") && keys.indexOf(k) % cols ? { ...pf, [valSec]: { ...pf[valSec], show: false } } : pf;
    draw({ ...pv, format: inner_, _panelTip: [v.fields.smallmult[0].column, bl(k)] }, chart, rr(k), token, hrk(k));
  }
  if (groups.size > keys.length) body.append(h("p", { class: "muted" }, tr("… {0} paneles más (aumenta las filas o columnas)", groups.size - keys.length)));
}
for (const t of Object.keys(CARTCFG)) DRAW[t] = drawCartSM;

/* ---------- ribbon: stacked columns ranked by value, with ribbons joining the same series across categories ---------- */
function drawRibbon(v, body, r, token, hr) {
  const m = cartModel(v, r, hr), n = m.cats.length;
  if (!n || !m.series.length) return noData(body);
  m.series.forEach((s, i) => (s.c = color(v, i, s.name)));
  v._names = m.series.map((s) => s.name);
  const rank = m.cats.map((_, i) => { let cum = 0; const seg = new Map(); [...m.series.keys()].sort((a, b) => (m.series[a].values[i] || 0) - (m.series[b].values[i] || 0)).forEach((k) => { const x = Math.max(0, m.series[k].values[i] || 0); seg.set(k, [cum, cum + x]); cum += x; }); return seg; });
  const hi = Math.max(1e-9, ...rank.map((sg) => Math.max(...[...sg.values()].map((p) => p[1]))));
  const labOn = fo(v, "labels", "show"), lfs = fo(v, "labels", "fontSize");
  const f = frame(v, body, { scrollX: true, cats: m.cats, lo: 0, hi, legend: m.series.length > 1 ? m.series.map((s) => ({ name: s.name, color: s.c })) : [], valName: m.series[0].name, catName: v.fields.groups[0]?.column });
  const bw = Math.min(f.slot * 0.5, 70);
  m.series.forEach((s, k) => {
    for (let i = 0; i < n - 1; i++) {
      const a = rank[i].get(k), b = rank[i + 1].get(k), x1 = f.center(i) + bw / 2, x2 = f.center(i + 1) - bw / 2, xm = (x1 + x2) / 2;
      f.g.append(svg("path", { d: `M ${x1} ${f.V(a[1])} C ${xm} ${f.V(a[1])} ${xm} ${f.V(b[1])} ${x2} ${f.V(b[1])} L ${x2} ${f.V(b[0])} C ${xm} ${f.V(b[0])} ${xm} ${f.V(a[0])} ${x1} ${f.V(a[0])} Z`, fill: s.c, "fill-opacity": 0.32, class: "ribbon-band" }));
    }
  });
  m.series.forEach((s, k) => m.cats.forEach((c, i) => {
    const p = rank[i].get(k), x = s.values[i];
    if (x == null || p[1] - p[0] <= 0) return;
    const rc = { x: f.center(i) - bw / 2, y: f.V(p[1]), width: bw, height: Math.max(0.5, f.V(p[0]) - f.V(p[1])) };
    const hv = s.hl && hlRatio(x, s.hl[i]);
    mk(v, f.g, "rect", { ...rc, fill: s.c, ...(s.hl ? { "fill-opacity": HL_FADE } : {}) }, c, () => [bl(c), [[s.name, fv(v, x, s.name), s.c], ["Posición", "n.º " + (m.series.length - [...rank[i].keys()].sort((a, b) => rank[i].get(a)[0] - rank[i].get(b)[0]).indexOf(k))], ...s.ex.map((e) => [e.name, fv(v, e.values[i], e.name)])]]);
    if (hv) f.g.append(svg("rect", { ...rc, y: rc.y + rc.height * (1 - hv), height: rc.height * hv, fill: s.c, class: "hl", "pointer-events": "none" }));
    if (labOn && rc.height >= lfs + 2 && bw >= VZ.tw(fv(v, x, s.name), lfs)) f.gl.append(tx(f.center(i), rc.y + rc.height / 2 + lfs * 0.35, fv(v, x, s.name), { a: "middle", fs: lfs, c: labInk(v, s.c) }));
  }));
}
DRAW.ribbon = (v, body, r, token, hr) => drawCartSM(v, body, r, token, hr, drawRibbon);

/* ---------- waterfall ---------- */
const WF_TOP = 5; // elementos del desglose entre dos categorías; el resto se suma en «Otros»
/* con «Desglose»: total de cada categoría y, entre dos seguidas, qué elementos explican la diferencia (de mayor a menor cambio) */
function waterfallSteps(rows, parts) {
  const by = new Map();
  for (const [cat, item, x] of parts) { if (!by.has(cat)) by.set(cat, new Map()); by.get(cat).set(item, x || 0); }
  return rows.flatMap((row, i) => {
    const total = { c: row[0], cat: row[0], a: 0, b: row[1], d: row[1], kind: "total", ex: row.slice(2) };
    if (!i) return [total];
    const prev = rows[i - 1], a = by.get(prev[0]) || new Map(), b = by.get(row[0]) || new Map();
    const change = [...new Set([...a.keys(), ...b.keys()])].map((k) => [k, (b.get(k) || 0) - (a.get(k) || 0)]).filter((x) => x[1]).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1]));
    const top = change.slice(0, WF_TOP), rest = row[1] - prev[1] - top.reduce((s, x) => s + x[1], 0);
    if (change.length > WF_TOP) top.push(["Otros", rest]);
    let at = prev[1];
    return [...top.map(([k, d]) => { const from = at; at += d; return { c: k, a: from, b: at, d, kind: d >= 0 ? "up" : "down", ex: [] }; }), total];
  });
}
function drawWaterfall(v, body, r, token, hr) {
  const rows = r.rows.filter((x) => x[1] != null);
  if (!rows.length) return noData(body);
  let run = 0;
  const hlOf = hlRows(hr, 1), partial = hlOf ? (hr.rows.reduce((a, x) => a + (x[1] || 0), 0)) : 0;
  const shown = rows.slice(0, r.cap || rows.length); // se dibujan menos, pero la barra Total suma todas
  const bars = r.breakdown ? waterfallSteps(shown, r.breakdown) : shown.map((x) => { const a = run; run += x[1]; return { c: x[0], cat: x[0], a, b: run, d: x[1], kind: x[1] >= 0 ? "up" : "down", ex: x.slice(2), hl: hlOf ? hlOf(x, x[1]) : 0 }; });
  if (!r.breakdown) run = rows.reduce((a, x) => a + x[1], 0);
  if (!r.breakdown && fo(v, "colors", "showTotal")) bars.push({ c: "Total", a: 0, b: run, d: run, kind: "total", ex: [], hl: hlOf ? hlRatio(run, partial) : 0 });
  const col = { up: fo(v, "colors", "up"), down: fo(v, "colors", "down"), total: fo(v, "colors", "total") }, nm = { up: tr("Aumento"), down: tr("Disminución"), total: "Total" };
  v._names = [];
  let lo = 0, hi = 0;
  bars.forEach((b) => { lo = Math.min(lo, b.a, b.b); hi = Math.max(hi, b.a, b.b); });
  const labOn = fo(v, "labels", "show"), lfs = fo(v, "labels", "fontSize"), lcol = fo(v, "labels", "color");
  const f = frame(v, body, { scrollX: true, cats: bars.map((b) => b.c), lo, hi, legend: ["up", "down", ...(bars.some((b) => b.kind === "total") ? ["total"] : [])].map((k) => ({ name: nm[k], color: col[k] })), valName: r.columns[1], catName: v.fields.groups[0]?.column, padT: labOn ? lfs + 4 : 0 });
  const bw = Math.min(f.slot * 0.7, 80), tipEx = v.fields.tooltips;
  bars.forEach((b, i) => {
    const x = f.center(i) - bw / 2, y0 = f.V(Math.max(b.a, b.b)), y1 = f.V(Math.min(b.a, b.b));
    mk(v, f.g, "rect", { x, y: y0, width: bw, height: Math.max(1, y1 - y0), fill: col[b.kind], ...(hlOf ? { "fill-opacity": HL_FADE } : {}) }, b.cat,
      () => [bl(b.c), [[b.kind === "total" ? "Total" : tr("Cambio"), fv(v, b.d, r.columns[1]), col[b.kind]], ...(b.kind === "total" ? [] : [[tr("Acumulado"), fv(v, b.b, r.columns[1])]]), ...b.ex.map((e, j) => [r.columns[2 + j] || tipEx[j]?.name || "", fv(v, e)])]], { click: b.cat !== undefined });
    if (b.hl) { const e = b.a + (b.b - b.a) * b.hl; f.g.append(svg("rect", { x, y: f.V(Math.max(b.a, e)), width: bw, height: Math.abs(f.V(b.a) - f.V(e)), fill: col[b.kind], class: "hl", "pointer-events": "none" })); }
    if (i < bars.length - 1) f.g.append(svg("line", { x1: x + bw, x2: f.center(i + 1) - bw / 2, y1: f.V(b.b), y2: f.V(b.b), stroke: "#8a8886", "stroke-dasharray": "3 3", "pointer-events": "none" }));
    const text = (b.kind === "up" ? "+" : "") + fv(v, b.d, r.columns[1]);
    if (labOn && VZ.tw(text, lfs) <= f.slot) f.gl.append(tx(f.center(i), y0 - 4, text, { a: "middle", fs: lfs, c: lcol }));
  });
}
DRAW.waterfall = drawWaterfall;

/* ---------- funnel ---------- */
function drawFunnel(v, body, r, token, hr) {
  const hlOf = hlRows(hr, 1);
  const rows = r.rows.filter((x) => x[1] != null && x[1] > 0);
  if (!rows.length) return noData(body);
  v._names = rows.map((x) => bl(x[0]));
  const [w0, h0] = inner(body), lfs = fo(v, "labels", "fontSize"), labOn = fo(v, "labels", "show"), conv = fo(v, "labels", "conv");
  const categoryLabels = fo(v, "catlabels", "show"), imported = v.pbi?.visualType === "funnel";
  const lw = categoryLabels ? Math.min(w0 * 0.28, Math.max(...rows.map((x) => VZ.tw(bl(x[0]), lfs)))) + 10 : 6;
  const aw = w0 - lw - 6, n = rows.length, margin = imported && conv ? lfs * 2 + 8 : 3;
  const step = Math.max(8, (h0 - margin * 2) / n), bh = step * 0.78;
  const first = rows[0][1], max = Math.max(...rows.map((x) => x[1]));
  const s = svg("svg", { width: w0, height: h0, class: "vz" });
  const cx = lw + aw / 2, wd = (x) => Math.max(2, (x / max) * aw);
  rows.forEach((x, i) => {
    const y = margin + i * step, w = wd(x[1]), c = color(v, fo(v, "colors", "vary") ? i : 0, bl(x[0])), pct = ((x[1] / first) * 100).toFixed(0) + " %";
    if (!imported && i < n - 1) { const w2 = wd(rows[i + 1][1]); s.append(svg("polygon", { points: `${cx - w / 2},${y + bh} ${cx + w / 2},${y + bh} ${cx + w2 / 2},${y + step} ${cx - w2 / 2},${y + step}`, fill: c, "fill-opacity": 0.2 })); }
    if (categoryLabels) s.append(tx(lw - 8, y + bh / 2 + lfs * 0.35, VZ.cut(bl(x[0]), lw - 10, lfs), { a: "end", fs: lfs, c: INK }));
    mk(v, s, "rect", { x: cx - w / 2, y, width: w, height: bh, fill: c, ...(hlOf ? { "fill-opacity": HL_FADE } : {}) }, x[0], () => [bl(x[0]), [[r.columns[1], fv(v, x[1], r.columns[1]), c], [tr("% del primero"), pct], ...(i ? [[tr("% del anterior"), dec1((x[1] / rows[i - 1][1]) * 100) + " %"]] : []), ...x.slice(2).map((e, j) => [r.columns[2 + j] || "", fv(v, e)])]]);
    if (hlOf) { const hw = w * hlOf(x, x[1]); if (hw) s.append(svg("rect", { x: cx - hw / 2, y, width: hw, height: bh, fill: c, class: "hl", "pointer-events": "none" })); }
    if (labOn) {
      // Desktop rotula el embudo en la unidad del mayor, con dos decimales: «5.28 mil», «0.25 mil» (notes/68 R134)
      const unit = !modelFmtString(r.columns[1], v.fields.values[0]) && (fo(v, "numbers", "units") ?? "auto") === "auto" && max >= 1e3 && max < 1e6;
      const text = (unit ? new Intl.NumberFormat(visualCulture(), { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(x[1] / 1e3) + tr(" mil") : fvd(v, x[1], r.columns[1], null, "lab", max)) + (conv && !imported ? ` (${pct})` : ""), inside = VZ.tw(text, lfs) + 8 <= w;
      s.append(tx(inside ? cx : cx + w / 2 + 6, y + bh / 2 + lfs * 0.35, text, { a: inside ? "middle" : "start", fs: lfs, c: inside ? labInk(v, c) : fo(v, "labels", "color"), cls: "nopt" }));
    }
  });
  if (imported && conv) {
    const last = rows[n - 1][1];
    const percent = new Intl.NumberFormat(visualCulture(), { style: "percent", maximumFractionDigits: 1 });
    for (const [value, y, textY] of [[first, margin - 9, margin - 14], [last, margin + (n - 1) * step + bh + 8, margin + (n - 1) * step + bh + lfs + 12]]) {
      const half = wd(value) / 2;
      s.append(svg("path", { d: `M ${cx - half} ${y - 3} v 6 m 0 -3 h ${half * 2} m 0 -3 v 6`, stroke: INK, opacity: 0.5, fill: "none" }), tx(cx, textY, percent.format(value / first), { a: "middle", fs: lfs }));
    }
  }
  body.append(s);
}
DRAW.funnel = drawFunnel;

/* ---------- pie / donut ---------- */
/* «Detalles»: una porción por (categoría, detalle), las de una categoría juntas y con su color */
function pieDetails(r) {
  const total = new Map();
  for (const x of r.rows) total.set(x[0], (total.get(x[0]) || 0) + (x[2] || 0));
  const rows = [...r.rows].sort((a, b) => total.get(b[0]) - total.get(a[0]) || String(a[0]).localeCompare(String(b[0]), "es") || (b[2] || 0) - (a[2] || 0));
  // la clave es el par: su texto («A · B») no distingue («A · B», «C») de («A», «B · C»)
  return { ...r, columns: r.columns.filter((_, i) => i !== 1), rows: rows.map((x) => [[x[0], x[1]], ...x.slice(2)]), cats: rows.map((x) => x[0]) };
}
function drawPie(v, body, r, token, hr) {
  if (v.fields.series?.length) { r = pieDetails(r); hr = hr && pieDetails(hr); }
  const hlOf = hlRows(hr, 1), nm = (x) => (r.cats ? `${bl(x[0][0])} · ${bl(x[0][1])}` : bl(x[0]));
  const donut = v.type === "donut", all = r.rows.filter((x) => (x[1] || 0) > 0), rows = all.slice(0, r.cap || all.length), total = all.reduce((a, x) => a + x[1], 0) || 1; // el total es de todas, aunque se dibujen menos
  if (!rows.length) return noData(body);
  v._names = rows.map((x) => nm(x));
  const catOf = (x) => r.cats[r.rows.indexOf(x)], cats = [...new Set(r.rows.map((x, i) => (r.cats ? r.cats[i] : x[0])))], colorOf = (x, i) => { if (!r.cats) return color(v, i, nm(x)); const c = catOf(x); return color(v, cats.indexOf(c), bl(c)); }, items = rows.map((x, i) => ({ name: nm(x), color: colorOf(x, i) })), sh = shell(v, body, items), W = sh.W, H = sh.H;
  const labOn = fo(v, "labels", "show"), pos = fo(v, "labels", "position"), lfs = fo(v, "labels", "fontSize"), content = fo(v, "labels", "content"), lcol = fo(v, "labels", "color");
  const pctOf = (x) => PBIFMT.format(x[1] / total, "0.##%", visualCulture()).replace(/[.,](?=\s?%)/, ""); // «100 %», sin separador huérfano
  const labText = (x, inside) => { const val = hlOf && !x[1] ? "" : fvd(v, x[1], r.columns[1], null, "lab", rows.reduce((a, y) => Math.max(a, y[1]), 0)), pct = pctOf(x), cat = nm(x); const c = inside && content.startsWith("cat") ? "pct" : content; return { val, pct, cat, catpct: cat + " " + pct, catval: cat + " " + val, valpct: (val + " (" + pct + ")").trim() }[c]; };
  // resaltado: las etiquetas enseñan el valor de la parte seleccionada (Desktop, notes/68 R80)
  const shown = (x) => (hlOf ? [x[0], x[1] * hlOf(x, x[1])] : x);
  const outside = labOn && pos === "outside", lw = outside ? Math.min(W * 0.3, Math.max(...rows.map((x) => VZ.tw(labText(shown(x)), lfs)))) + 16 : 0;
  // con etiquetas fuera, el radio no baja de 0,72 del semilado menor (medido en Retail): es el texto el que se parte o se recorta
  const R = Math.max(30, Math.min((W - 2 * lw) / 2 - 4, H / 2 - (outside ? lfs + 6 : 6)), outside ? 0.72 * Math.min(W, H) / 2 : 0), cx = W / 2, cy = H / 2, r0 = donut ? (R * (v.format?.slices?.inner ?? pbiLiteral(pbiProps(v, "slices")?.innerRadiusRatio) ?? fo(v, "slices", "inner"))) / 100 : 0;
  const s = svg("svg", { width: W, height: H, class: "vz" }), P = (a, rad) => [cx + rad * Math.cos(a - Math.PI / 2), cy + rad * Math.sin(a - Math.PI / 2)];
  const side = { l: [], r: [] };
  let a0 = 0;
  rows.forEach((x, i) => {
    const sweep = (x[1] / total) * Math.PI * 2, a1 = a0 + sweep - (rows.length > 1 ? Math.min(0.012, sweep / 2) : 0), large = a1 - a0 > Math.PI ? 1 : 0, c = items[i].color;
    const slice = (R) => { // R: radio exterior del sector (menor en el tramo resaltado)
      const [x0, y0] = P(a0, R), [x1, y1] = P(a1, R), [x2, y2] = P(a1, r0), [x3, y3] = P(a0, r0);
      if (rows.length === 1) return donut ? `M ${cx} ${cy - R} A ${R} ${R} 0 1 1 ${cx - 0.01} ${cy - R} L ${cx - 0.01} ${cy - r0} A ${r0} ${r0} 0 1 0 ${cx} ${cy - r0} Z` : `M ${cx} ${cy - R} A ${R} ${R} 0 1 1 ${cx - 0.01} ${cy - R} Z`;
      return donut ? `M ${x0} ${y0} A ${R} ${R} 0 ${large} 1 ${x1} ${y1} L ${x2} ${y2} A ${r0} ${r0} 0 ${large} 0 ${x3} ${y3} Z` : `M ${cx} ${cy} L ${x0} ${y0} A ${R} ${R} 0 ${large} 1 ${x1} ${y1} Z`;
    };
    mk(v, s, "path", { d: slice(R), fill: c, stroke: "#fff", "stroke-width": 1, ...(hlOf ? { "fill-opacity": HL_FADE } : {}) }, r.cats ? catOf(x) : x[0], () => [nm(x), [[r.columns[1], fv(v, x[1], r.columns[1]), c], [tr("% del total"), pctOf(x)], ...x.slice(2).map((e, j) => [r.columns[2 + j] || "", fv(v, e)])]]);
    const hv = hlOf ? hlOf(x, x[1]) : 0;
    if (hv) s.append(svg("path", { d: slice(r0 + (R - r0) * hv), fill: c, class: "hl", "pointer-events": "none" }));
    const am = a0 + sweep / 2;
    if (labOn && pos === "inside" && sweep > 0.4) { const [lx, ly] = P(am, (R + r0) / 2 + (donut ? 0 : R * 0.1)); s.append(tx(lx, ly + lfs * 0.35, labText(shown(x), true), { a: "middle", fs: lfs, c: inkOn(c), cls: "nopt" })); }
    else if (outside && sweep > 0.05) { const [px, py] = P(am, R + 6); (px >= cx ? side.r : side.l).push({ am, y: py, sweep, text: labText(shown(x)), cat: nm(x), c }); }
    a0 += sweep;
  });
  for (const k of ["l", "r"]) {
    const list = side[k];
    for (const it of list) {
      const [ex] = P(it.am, R + 8), room = k === "r" ? W - Math.max(ex, cx + R * 0.2) - 8 : Math.min(ex, cx - R * 0.2) - 8;
      it.lines = VZ.tw(it.text, lfs) > room && (it.text.startsWith(it.cat + " ") || / \(/.test(it.text)) ? 2 : 1;
    }
    const visible = fitPieLabels(list, lfs, H);
    visible.forEach((it) => {
      const [ax, ay] = P(it.am, R), [ex, ey] = P(it.am, R + 8);
      let tx_ = k === "r" ? Math.max(ex, cx + R * 0.2) + 6 : Math.min(ex, cx - R * 0.2) - 6;
      // sin sitio al lado del círculo, la etiqueta va por encima o por debajo de él, entera
      // si no cabe en una línea, se parte tras la categoría o antes del porcentaje (notes/68 R158)
      const split = it.text.startsWith(it.cat + " ") ? [it.cat, it.text.slice(it.cat.length + 1)] : it.text.split(/ (?=\()/), parts = split, need = Math.max(...parts.map((l) => VZ.tw(l, lfs))) + 2;
      const slack = need - (k === "r" ? W - tx_ : tx_), rows_ = (parts.length - 1) * (lfs + 1), y = ey > cy ? cy + R + lfs + 2 : cy - R - 4 - rows_;
      if (slack > 0 && visible.length === 1 && need < W / 2 + R && y - lfs >= 0 && y + rows_ <= H - 1) { tx_ += k === "r" ? -slack : slack; it.y = y; }
      s.append(svg("polyline", { points: `${ax},${ay} ${ex},${ey} ${tx_ + (k === "r" ? -3 : 3)},${it.y - lfs * 0.35}`, fill: "none", stroke: "#a19f9d", "stroke-width": 0.8 }));
      const room = (k === "r" ? W - tx_ : tx_) - 2, two = VZ.tw(it.text, lfs) > room && split.length > 1;
      (two ? split : [it.text]).forEach((line, n) => s.append(tx(tx_, it.y + n * (lfs + 1), VZ.cut(line, room, lfs), { a: k === "r" ? "start" : "end", fs: lfs, c: lcol, cls: "nopt" })));
    });
  }
  sh.holder.append(s);
  const center = pbiProps(v, "centerValue");
  if (donut && pbiLiteral(center?.show) === true) {
    const field = v.fields.values[0], name = r.columns[1];
    const value = pbiLiteral(center.text) ?? fv(v, total, name, field);
    const offset = pbiLiteral(center.title) ? 6 : 0;
    s.append(tx(cx, cy + 5 - offset, value, { a: "middle", fs: pbiFontPx(pbiLiteral(center.fontSize)) ?? 18, c: pbiLiteral(center.fontColor) ?? "#252423", cls: "nopt" }));
    if (offset) s.append(tx(cx, cy + 16, pbiLiteral(center.title), { a: "middle", fs: 11, c: "#605e5c", cls: "nopt" }));
  }
}
DRAW.pie = DRAW.donut = drawPie;

function fitPieLabels(list, lfs, H) {
  const visible = [];
  const height = (it) => (it.lines - 1) * (lfs + 1) + lfs + 3;
  for (const it of [...list].sort((a, b) => b.sweep - a.sweep)) {
    const fits = (y) => y >= lfs && y + height(it) <= H && visible.every((other) =>
      y + height(it) <= other.y || other.y + height(other) <= y);
    const top = Math.max(lfs, Math.min(it.y, H - height(it)));
    // si se pisan poco se apartan; solo se omite la que tendría que moverse más de media etiqueta
    const y = [top, ...visible.flatMap((other) => [other.y - height(it), other.y + height(other)])]
      .filter((c) => Math.abs(c - top) <= height(it) / 2 && fits(c))
      .sort((a, b) => Math.abs(a - top) - Math.abs(b - top))[0];
    if (y !== undefined) visible.push({ ...it, y });
  }
  return visible.sort((a, b) => a.y - b.y);
}

/* ---------- treemap ---------- */
/* reparto «squarified» con proporción áurea (el de d3): es el que reproduce los rectángulos de Desktop (notes/68 R135) */
function squarify(vals, x, y, w, h) {
  const total = vals.reduce((a, b) => a + b, 0) || 1, k = (w * h) / total, areas = vals.map((a) => a * k), out = [];
  const PHI = (1 + Math.sqrt(5)) / 2;
  let i = 0, left = w * h;
  while (i < areas.length) {
    const alpha = Math.max(h / w, w / h) / (left * PHI);
    const worst = (row) => { const s = row.reduce((a, b) => a + b, 0), beta = s * s * alpha; return Math.max(Math.max(...row) / beta, beta / Math.min(...row)); };
    const row = [areas[i]];
    let j = i + 1;
    while (j < areas.length && worst(row.concat(areas[j])) <= worst(row)) row.push(areas[j++]);
    left -= row.reduce((a, b) => a + b, 0);
    const s = row.reduce((a, b) => a + b, 0);
    if (w >= h) { const cw = s / h; let yy = y; row.forEach((a, q) => { out.push([x, yy, cw, a / cw, i + q]); yy += a / cw; }); x += cw; w -= cw; }
    else { const rh = s / w; let xx = x; row.forEach((a, q) => { out.push([xx, y, a / rh, rh, i + q]); xx += a / rh; }); y += rh; h -= rh; }
    i = j;
  }
  return out;
}
function drawTreemap(v, body, r, token, hr) {
  const two = v.fields.series.length > 0, rows = r.rows.filter((x) => (x[two ? 2 : 1] || 0) > 0);
  if (!rows.length) return noData(body);
  const groups = new Map(), hlOf = hlRows(hr, two ? 2 : 1);
  rows.forEach((x) => { const k = x[0], val = x[two ? 2 : 1]; if (!groups.has(k)) groups.set(k, { k, total: 0, kids: [] }); const g = groups.get(k); g.total += val; g.kids.push({ row: x, name: two ? x[1] : x[0], val, ex: x.slice(two ? 3 : 2) }); });
  const gl = [...groups.values()].sort((a, b) => b.total - a.total);
  v._names = gl.map((g) => bl(g.k));
  // reabierto: el color sigue el orden de la categoría (orden de la consulta) aunque el área vaya por valor (notes/68 R133)
  const colorKeys = v.pbi?.visualType ? [...groups.keys()] : gl.map((g) => g.k), colorOf = (k) => color(v, colorKeys.indexOf(k), bl(k));
  const items = colorKeys.map((k) => ({ name: bl(k), color: colorOf(k) })), sh = shell(v, body, two && fo(v, "legend", "show") ? items : []), W = sh.W, H = sh.H, lfs = fo(v, "labels", "fontSize"), labOn = fo(v, "labels", "show");
  const s = svg("svg", { width: W, height: H, class: "vz" }), total = gl.reduce((a, g) => a + g.total, 0), mcol = r.columns[two ? 2 : 1];
  squarify(gl.map((g) => g.total), 0, 0, W, H).forEach(([x, y, w, h, gi]) => {
    const g = gl[gi], c = colorOf(g.k), names = fo(v, "catlabels", "show") !== false, head = 0;
    const kids = g.kids.sort((a, b) => b.val - a.val);
    squarify(kids.map((kd) => kd.val), x + 1, y + 1 + head, Math.max(1, w - 2), Math.max(1, h - 2 - head)).forEach(([kx, ky, kw, kh, ki]) => {
      const kd = kids[ki];
      mk(v, s, "rect", { x: kx, y: ky, width: Math.max(0, kw - 1.5), height: Math.max(0, kh - 1.5), fill: c, "fill-opacity": hlOf ? HL_FADE : 1 }, g.k,
        () => [bl(g.k), [...(two ? [[bl(kd.name), fv(v, kd.val, mcol), c]] : []), [mcol, fv(v, g.total, mcol), two ? null : c], [tr("% del total"), dec1((g.total / total) * 100) + " %"], ...kd.ex.map((e, j) => [r.columns[(two ? 3 : 2) + j], fv(v, e, r.columns[(two ? 3 : 2) + j])])]]);
      const hv = hlOf ? hlOf(kd.row, kd.val) : 0, hh = Math.max(0, kh - 1.5) * hv;
      if (hh) s.append(svg("rect", { x: kx, y: ky + Math.max(0, kh - 1.5) - hh, width: Math.max(0, kw - 1.5), height: hh, fill: c, class: "hl", "pointer-events": "none" }));
      // nombre arriba a la izquierda y en blanco (Desktop, notes/68 R159); el valor solo si se piden etiquetas de datos
      if (names && kw > 30 && kh > lfs + 4) {
        const ink = v.format.labels?.color ?? "#ffffff", val = labOn && kh > lfs * 3 + 8 ? 1 : 0, top = ky + lfs + 4 + (two && ki === 0 ? lfs + 4 : 0);
        s.append(tx(kx + 5, top, VZ.cut(bl(kd.name), kw - 10, lfs), { fs: lfs, c: ink, w: 600, cls: "nopt" }));
        if (val) s.append(tx(kx + 5, top + lfs + 2, VZ.cut(fv(v, kd.val, mcol), kw - 10, lfs), { fs: lfs - 1, c: ink, cls: "nopt" }));
      }
    });
    if (two && names && w > 30 && h > lfs * 2 + 10) s.append(tx(x + 6, y + lfs + 4, VZ.cut(bl(g.k), w - 10, lfs), { fs: lfs, c: labInk(v, c), w: 700, cls: "nopt" }));
  });
  sh.holder.append(s);
}
DRAW.treemap = drawTreemap;

/* ---------- scatter / bubble ---------- */
function scatterAn(v, f, xs, ys) {
  const tot = (a) => a.reduce((x, y) => x + y, 0);
  if (fo(v, "a_sym", "show")) {
    const id = "sym" + String(v.id).replace(/\W/g, ""), col = fo(v, "a_sym", "color"), op = fo(v, "a_sym", "opacity") / 100, a = Math.min(f.xs.lo, f.lo) - 1e6, b = Math.max(f.xs.hi, f.hi) + 1e6, P = (x, y) => f.X(x) + "," + f.V(y);
    f.s.append(svg("clipPath", { id }, svg("rect", { x: f.L, y: f.T, width: f.R - f.L, height: f.B - f.T })));
    const grp = svg("g", { "clip-path": `url(#${id})`, class: "symshade", "pointer-events": "none" });
    grp.append(svg("polygon", { points: [P(a, a), P(b, b), P(a, b)].join(" "), fill: col, "fill-opacity": op }), svg("polygon", { points: [P(a, a), P(b, b), P(b, a)].join(" "), fill: "#d64550", "fill-opacity": op }));
    if (fo(v, "a_sym", "line")) grp.append(svg("line", { x1: f.X(a), y1: f.V(a), x2: f.X(b), y2: f.V(b), stroke: "#8a8886", "stroke-dasharray": "4 3" }));
    f.s.insertBefore(grp, f.g);
  }
  const hl = (val, id, name) => { if (!Number.isFinite(val)) return; const y = f.V(val), c = fo(v, id, "color"); f.gl.append(svg("line", { x1: f.L, x2: f.R, y1: y, y2: y, stroke: c, "stroke-width": fo(v, id, "width") || 1.5, "stroke-dasharray": DASH[fo(v, id, "style")] || "", class: "refline", "data-ref": id })); if (fo(v, id, "label")) { const t = tx(f.R - 2, y - 4, name + ": " + fv(v, val), { a: "end", fs: 10.5, c, w: 600 }); t.setAttribute("class", "reflabel"); f.gl.append(t); } };
  if (fo(v, "a_avg", "show")) hl(tot(ys) / ys.length, "a_avg", "Promedio");
  if (fo(v, "a_med", "show")) hl(quant(ys, 0.5), "a_med", "Mediana");
  if (fo(v, "a_trend", "show") && xs.length > 1) {
    const ft = linfit(xs.map((x, i) => [x, ys[i]])), x0 = Math.min(...xs), x1 = Math.max(...xs), c = fo(v, "a_trend", "color");
    f.gl.append(svg("line", { x1: f.X(x0), y1: f.V(ft.a + ft.b * x0), x2: f.X(x1), y2: f.V(ft.a + ft.b * x1), stroke: c, "stroke-width": fo(v, "a_trend", "width"), "stroke-dasharray": DASH[fo(v, "a_trend", "style")] || "", class: "trendline", "data-ref": "a_trend" }));
    if (fo(v, "a_trend", "label")) { const t = tx(f.R - 2, f.V(ft.a + ft.b * x1) - 5, "Tendencia: " + (ft.b >= 0 ? "+" : "") + fv(v, ft.b) + tr(" por unidad de X"), { a: "end", fs: 10.5, c, w: 600 }); t.setAttribute("class", "reflabel"); f.gl.append(t); }
  }
}
function drawScatter(v, body, r) {
  const f_ = v.fields, hasD = f_.groups.length > 0, hasL = f_.series.length > 0, o = (hasD ? 1 : 0) + (hasL ? 1 : 0), hasS = (f_.size?.length || 0) > 0;
  const pts = r.rows.filter((x) => x[o] != null && x[o + 1] != null);
  if (!pts.length) return noData(body);
  const legVals = hasL ? [...new Set(pts.map((x) => x[hasD ? 1 : 0]))] : [], ls = f_.series[0], vary = !hasL && fo(v, "colors", "vary"), cOf = (x, i = 0) => color(v, hasL ? legVals.indexOf(x[hasD ? 1 : 0]) : vary ? i : 0, hasL ? bl(x[hasD ? 1 : 0]) : r.columns[o + 1]);
  if (hasL && !S.model.meta?.cols?.[ls.table + "[" + ls.column + "]"]?.sortby) legVals.sort((a, b) => bl(a).localeCompare(bl(b), "es", { sensitivity: "base" })); // Desktop ordena la leyenda por categoría (R133)
  v._names = hasL ? legVals.map(bl) : [];
  const xs = pts.map((x) => x[o]), ys = pts.map((x) => x[o + 1]), sz = hasS ? pts.map((x) => Math.abs(x[o + 2] || 0)) : null, smax = sz ? Math.max(1e-9, ...sz) : 1;
  const padv = (a, b) => { const d = (b - a || Math.abs(a) || 1) * (v.pbi?.visualType === "scatterChart" ? 0.03 : 0.06); return [a - d, b + d]; };
  let [x0, x1] = padv(Math.min(...xs), Math.max(...xs)), [y0, y1] = padv(Math.min(...ys), Math.max(...ys));
  if (Math.min(...xs) >= 0 && x0 < 0) x0 = 0;
  if (Math.min(...ys) >= 0 && y0 < 0) y0 = 0;
  const f = frame(v, body, { cats: [""], lo: y0, hi: y1, xnum: { lo: x0, hi: x1 }, legend: hasL ? legVals.map((x, i) => ({ name: bl(x), color: color(v, i, bl(x)) })) : [], valName: r.columns[o + 1], catName: r.columns[o] });
  const tipsAt = o + 2 + (hasS ? 1 : 0);
  const maxR = fo(v, "bubbles", "size"), op = fo(v, "bubbles", "opacity") / 100, labOn = v.format.labels?.show ?? pbiSetting(v, "categoryLabels", "show") ?? fo(v, "labels", "show"), lfs = fo(v, "labels", "fontSize"), placed = [];
  pts.forEach((x, i) => {
    const c = cOf(x, i), rad = sz ? 4 + Math.sqrt(sz[i] / smax) * (maxR - 4) : 5, cx = f.X(x[o]), cy = f.V(x[o + 1]);
    mk(v, f.g, "circle", { cx, cy, r: rad, fill: c, "fill-opacity": op, stroke: c }, hasD ? x[0] : undefined, () => [hasD ? bl(x[0]) : "", [...(hasL ? [[r.columns[hasD ? 1 : 0], bl(x[hasD ? 1 : 0]), c, true]] : []), [r.columns[o], fv(v, x[o], r.columns[o])], [r.columns[o + 1], fv(v, x[o + 1], r.columns[o + 1])], ...(hasS ? [[r.columns[o + 2], fv(v, x[o + 2], r.columns[o + 2])]] : []), ...r.columns.slice(tipsAt).map((name, j) => [name, fv(v, x[tipsAt + j], name)])]], { cls: "pt" });
    if (labOn && hasD) {
      const t = bl(x[0]), w = VZ.tw(t, lfs);
      const options = [[cx + rad + 3, cy], [cx - rad - 3 - w, cy], [cx - w/2, cy - rad - lfs], [cx - w/2, cy + rad + lfs]];
      for (const [left, y] of options) {
        const box = [left, y - lfs/2, left + w, y + lfs/2];
        if (left < f.L || box[2] > f.R + 8 || box[1] < 0 || box[3] > f.H ||
            placed.some(b => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) continue;
        placed.push(box);
        f.gl.append(tx(left, y + lfs * 0.35, t, { fs: lfs, c: fo(v, "labels", "color") }));
        break;
      }
    }
  });
  scatterAn(v, f, xs, ys);
}
DRAW.scatter = drawScatter;

/* ---------- Gantt local ---------- */
DRAW.gantt = (v, body, r) => {
  const milestones = v.fields?.endDate?.length === 0;
  const tasks = r.rows.flatMap((row) => {
    const f = v.fields || {}, nk = 1 + (f.category?.length || 0) + (f.columns?.length || 0), name = row[0], start = row[nk], end = milestones ? row[nk] : row[nk + 1];
    let at = nk + (milestones ? 1 : 2);
    const progress = f.values?.length ? row[at++] : null, cat = f.category?.length ? bl(row[1]) : null, extra = row.slice(nk - (f.columns?.length || 0), nk).map(bl), tips = row.slice(at).map((x, i) => [r.columns[at + i], fv(v, x, r.columns[at + i])]);
    const from = typeof start === "string" ? Date.parse(start) : NaN;
    const to = typeof end === "string" ? Date.parse(end) : NaN;
    // 0,6 y 60 significan 60 %
    const done = Number.isFinite(progress) ? Math.min(1, Math.max(0, progress > 1 ? progress / 100 : progress)) : null;
    return Number.isFinite(from) && Number.isFinite(to) && to >= from ? [{ name, from, to, done, cat, extra, tips }] : [];
  }).sort((a, b) => String(a.name ?? "").localeCompare(String(b.name ?? ""), "es")); // Desktop: orden alfabético
  const skipped = r.rows.length - tasks.length;
  const warn = skipped ? h("p", { class: "muted gantt-skip", role: "status" }, `${skipped === 1 ? tr("Se omitió 1 tarea") : `Se omitieron ${skipped} tareas`}: falta una fecha o la finalización es anterior al inicio.`) : null;
  if (!tasks.length) {
    body.append(h("p", { class: "muted" }, tr("No hay tareas con fechas de inicio y finalización válidas.")), ...(warn ? [warn] : []));
    return;
  }
  const [width] = inner(body), names_ = v.fields?.columns || [], colW = names_.length ? Math.floor(width * Math.min(0.12, 0.3 / names_.length)) : 0, nameW = Math.floor(width * (names_.length ? 0.2 : 0.3)), left = nameW + colW * names_.length, right = width - 20;
  const cats = [...new Set(tasks.map((t) => t.cat).filter((c) => c != null))];
  const [from] = extent(tasks.map((t) => t.from)), [, to] = extent(tasks.map((t) => t.to));
  const position = (time) => left + (time - from) / (to - from || 1) * (right - left);
  const date = new Intl.DateTimeFormat(NUM_LOC, { timeZone: "UTC", dateStyle: "short" });
  const chart = svg("svg", { width, height: 48 + 26 * tasks.length, class: "vz gantt-timeline", role: "img", "aria-label": tr("Cronograma de tareas") });
  const firstYear = new Date(from).getUTCFullYear(), lastYear = new Date(to).getUTCFullYear();
  for (let year = firstYear; year <= lastYear; year++) {
    const yearStart = new Date(0);
    yearStart.setUTCFullYear(year, 0, 1);
    const start = position(Math.max(from, yearStart.getTime()));
    yearStart.setUTCFullYear(year + 1);
    const end = from === to ? right : position(Math.min(to, yearStart.getTime()));
    if (end - start >= 32) chart.append(tx((start + end) / 2, 16, String(year), { a: "middle", cls: "gantt-year" }));
  }
  const task = v.fields?.groups?.[0]?.column;
  if (task) chart.append(tx(4, 36, VZ.cut(task, nameW - 8, 11)));
  names_.forEach((c, i) => chart.append(tx(nameW + colW * i, 36, VZ.cut(c.column, colW - 6, 11))));
  chart.append(tx(left, 36, date.format(from)));
  if (to !== from) chart.append(tx(right, 36, date.format(to), { a: "end" }));
  tasks.forEach(({ name, from, to, done, cat, extra, tips }, index) => {
    const y = 49 + index * 26, start = date.format(from), end = date.format(to);
    chart.append(tx(4, y + 12, VZ.cut(name ?? "(En blanco)", nameW - 8, 11)));
    extra.forEach((e, i) => chart.append(tx(nameW + colW * i, y + 12, VZ.cut(e, colW - 6, 11), { cls: "gantt-col" })));
    const fill = cat == null ? fo(v, "schedule", "fill") : color(v, cats.indexOf(cat), cat);
    const span = Math.max(3, position(to) - position(from)), pct = done == null ? null : `${Math.round(done * 100)} %`;
    // con progreso, la barra entera queda clara y la parte hecha, sólida
    const x = position(from), shape = milestones ? ["path", { d: `M ${x} ${y} l 7.5 7.5 l -7.5 7.5 l -7.5 -7.5 Z` }] : ["rect", { x, y, width: span, height: 15, rx: 2 }];
    const bar = mk(v, chart, shape[0], { ...shape[1], fill, ...(done == null || milestones ? {} : { "fill-opacity": 0.35 }) }, name,
      () => [String(name ?? "(En blanco)"), [["Inicio", start], ...(milestones ? [] : [[tr("Finalización"), end]]), ...(pct ? [["Progreso", pct]] : []), ...(cat == null ? [] : [[v.fields.category[0].column, cat]]), ...tips]], { cls: "gantt-task" });
    if (done && !milestones) chart.append(svg("rect", { x: position(from), y, width: span * done, height: 15, rx: 2, fill, class: "gantt-done", style: "pointer-events:none" }));
    bar.append(svg("title", {}, `${name ?? "(En blanco)"} · ${start} – ${end}`));
  });
  body.append(h("div", { style: "height:100%;overflow:auto" }, warn, cats.length ? h("div", { class: "vlegend line gantt-legend" }, cats.map((c, i) => h("span", { class: "li" }, h("i", { style: `background:${color(v, i, c)}` }), c))) : null, chart));
};
/* ---------- gauge ---------- */
function drawGauge(v, body, r) {
  const row = r.rows[0] || [], val = typeof row[0] === "number" ? row[0] : null;
  if (val == null) return noData(body);
  let index = 1;
  const bound = (key) => {
    const value = v.fields[key]?.length ? row[index++] : null;
    return Number.isFinite(value) ? value : null;
  };
  const fieldTarget = bound("target"), fieldMin = bound("minimum"), fieldMax = bound("maximum");
  const target = num0(fo(v, "gauge", "target")) ?? fieldTarget;
  const lo = num0(fo(v, "gauge", "min")) ?? fieldMin ?? 0;
  const automatic = VZ.nice(lo, Math.max(val * 1.25, lo + 1), 4).hi;
  const hi = num0(fo(v, "gauge", "max")) ?? fieldMax ?? (target == null ? automatic : Math.max(target * 2, val, lo + 1));
  if (hi <= lo) {
    body.append(h("p", { class: "muted" }, tr("El máximo del medidor debe superar el mínimo.")));
    return;
  }
  v._names = [];
  const [W, H] = inner(body), lfs = fo(v, "labels", "fontSize"), R = Math.max(30, Math.min((W - 24) / 2, H - lfs * 3 - 14)), cx = W / 2, cy = Math.min(H - lfs * 2 - 8, R + 14), th = Math.max(8, R * 0.22);
  const ang = (x) => Math.PI * (1 - Math.min(1, Math.max(0, (x - lo) / (hi - lo || 1)))), P = (a, rad) => [cx + rad * Math.cos(a), cy - rad * Math.sin(a)], rr = R - th / 2;
  const arc = (a0, a1) => { const [x0, y0] = P(a0, rr), [x1, y1] = P(a1, rr); return `M ${x0} ${y0} A ${rr} ${rr} 0 ${Math.abs(a0 - a1) > Math.PI ? 1 : 0} 1 ${x1} ${y1}`; };
  const s = svg("svg", { width: W, height: H, class: "vz" });
  s.append(svg("path", { d: arc(Math.PI, 0), fill: "none", stroke: fo(v, "colors", "track"), "stroke-width": th }));
  const a = ang(val);
  const fill = mk(v, s, "path", { d: val > lo ? arc(Math.PI, a) : "M 0 0", fill: "none", stroke: fo(v, "colors", "fill"), "stroke-width": th }, undefined, () => [r.columns[0], [[r.columns[0], fv(v, val, r.columns[0]), fo(v, "colors", "fill")], ["Mínimo", fv(v, lo)], ["Máximo", fv(v, hi)], ...(target != null ? [["Destino", fv(v, target)]] : []), ...r.columns.slice(index).map((name, j) => [name, fv(v, row[index + j], name)])]], { cls: "gv" });
  void fill;
  if (target != null) { const [t0x, t0y] = P(ang(target), R + 2), [t1x, t1y] = P(ang(target), R - th - 2); s.append(svg("line", { x1: t0x, y1: t0y, x2: t1x, y2: t1y, stroke: fo(v, "colors", "targetColor"), "stroke-width": 2.5 })); }
  if (fo(v, "labels", "show")) {
    // Desktop: todo en la unidad del máximo («0.00 mill.», «3.37 mill.») y el objetivo junto a su marca (notes/68 R136)
    // Sin unidades ni formato elegidos, el valor y el objetivo llevan cada uno la suya («4120», «182.83 mill.», «8000») y los extremos la del máximo con dos decimales (medido 2026-12-26, Desktop 2.161)
    const peak = Math.max(Math.abs(lo), Math.abs(hi)), short = (x, m = peak) => fvd(v, x, r.columns[0], null, "lab", m);
    const auto = ["units", "decimals"].every((k) => (fo(v, "labels", k) ?? fo(v, "numbers", k) ?? "auto") === "auto") && (fo(v, "numbers", "num") || "auto") === "auto" && !fo(v, "numbers", "fmtstr") && !modelFmtString(r.columns[0], v.fields.values[0]) && !/%/.test(r.columns[0]);
    const two = (x, m) => PBIFMT.visual(x, "0", visualCulture(), "axis", 2, m);
    const end = (x) => (auto && peak >= 1e4 ? two(x, peak) : short(x)), own = (x) => (!auto ? short(x) : Math.abs(x) >= 1e4 ? two(x, Math.abs(x)) : short(x, Math.abs(x)));
    s.append(tx(cx - rr, cy + lfs + 4, end(lo), { a: "middle", fs: lfs - 1, c: INK }), tx(cx + rr, cy + lfs + 4, end(hi), { a: "middle", fs: lfs - 1, c: INK }));
    const text = own(val), room = (R - th) * 1.7, vfs = Math.min(R * 0.42, 44); // ancho libre entre los dos lados del arco
    s.append(tx(cx, cy - R * 0.12, text, { a: "middle", fs: Math.max(8, Math.min(vfs, (vfs * room) / Math.max(1, VZ.tw(text, vfs)))), c: fo(v, "labels", "color"), w: 600, cls: "gauge-val" }));
    if (target != null) { const [mx, my] = P(ang(target), R + 6); s.append(tx(mx, Math.max(lfs, my), own(target), { a: mx >= cx ? "start" : "end", fs: lfs - 1, c: INK, cls: "gauge-target" })); }
  }
  body.append(s);
}
DRAW.gauge = drawGauge;

/* ---------- KPI / cards ---------- */
function drawKpi(v, body, r) {
  const hasT = v.fields.groups.length > 0, rows = r.rows, last = rows[rows.length - 1];
  if (!last) return noData(body);
  const val = last[hasT ? 1 : 0], tgt = last[hasT ? 2 : 1];
  v._names = [];
  const [W, H] = inner(body), good = fo(v, "kpi", "good") === "high" ? (tgt == null || val >= tgt) : (tgt == null || val <= tgt), col = tgt == null ? fo(v, "callout", "color") : good ? fo(v, "kpi", "goodColor") : fo(v, "kpi", "badColor");
  const short = (x, name) => (typeof x === "number" ? fvd(v, x, name, null, "lab", Math.max(Math.abs(val || 0), Math.abs(tgt || 0))) : fv(v, x, name));
  const txt = short(val, r.columns[hasT ? 1 : 0]) || "—", size = fo(v, "callout", "size") || Math.max(18, Math.min(H * 0.34, (W - 16) / (txt.length * 0.6), 60));
  const wrap = h("div", { class: "kpi-wrap" });
  if (hasT && fo(v, "kpi", "trend") && rows.length > 1) {
    const ys = rows.map((x) => x[1]).filter((x) => typeof x === "number"), [a, b] = extent(ys), sh = H - 2; // Desktop: la tendencia ocupa el alto entero (notes/68 R137)
    const pts = rows.map((x, i) => [(i / (rows.length - 1)) * W, H - 2 - (((x[1] || 0) - a) / (b - a || 1)) * (sh - 4)]);
    const sts = fo(v, "kpi", "trendStyle"), pstr = pts.map((p) => p.join(",")).join(" ");
    const sp = svg("svg", { width: W, height: H, class: "vz kpi-spark" });
    if (sts === "bars") { const bw = Math.max(2, W / pts.length - 3); pts.forEach((p) => sp.append(svg("rect", { x: p[0] - (p[0] >= W ? bw : 0), y: p[1], width: bw, height: Math.max(1, H - p[1]), fill: col, "fill-opacity": 0.5 }))); }
    else { // sin objetivo, Desktop solo pinta un área gris clara: una línea oscura taparía la cifra (notes/68 R160)
      const plain = tgt == null && sts !== "line", tone = plain ? "#a19f9d" : col;
      if (sts !== "line") sp.append(svg("polygon", { points: `0,${H} ${pstr} ${W},${H}`, fill: tone, "fill-opacity": plain ? 0.25 : 0.14 }));
      if (!plain) sp.append(svg("polyline", { points: pstr, fill: "none", stroke: col, "stroke-width": 1.5 })); }
    if (fo(v, "kpi", "axisLbl")) sp.append(tx(2, H - 2, bl(rows[0][0]), { fs: 10, c: INK }), tx(W - 2, H - 2, bl(last[0]), { a: "end", fs: 10, c: INK }));
    wrap.append(sp);
    tip(v, sp, () => [bl(last[0]), [[r.columns[1], fv(v, val, r.columns[1]), col]]]);
  }
  wrap.append(h("div", { class: "kpi-val", style: `font-size:${size}px;color:${col}` }, txt));
  if (v.format.callout?.label ?? pbiSetting(v, "indicator", "showLabel")) wrap.append(h("div", { class: "card-lab", style: `font-size:${fo(v, "callout", "labelSize")}px;color:${fo(v, "callout", "labelColor")}` }, r.columns[hasT ? 1 : 0] + (hasT ? " · " + bl(last[0]) : "")));
  if (tgt != null && fo(v, "kpi", "goal")) { const d = tgt ? (val - tgt) / Math.abs(tgt) : 0; wrap.append(h("div", { class: "kpi-goal", style: `color:${col}` }, `Objetivo: ${short(tgt, r.columns[hasT ? 2 : 1])}` + (fo(v, "kpi", "variance") ? ` (${d >= 0 ? "+" : ""}${new Intl.NumberFormat(visualCulture(), { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(d * 100)} %)` : ""))); }
  body.append(wrap);
}
DRAW.kpi = drawKpi;

function cardDyn(v, x, label, f) {
  if (!f || typeof x !== "number" || !window.dfv || /%/.test(String(f).replace(/"[^"]*"/g, ""))) return dfm(v, x, label, f);
  const u = fo(v, "callout", "units") || "auto", un = u === "none" ? null : UNIT[u] || DYN_UNITS.find((k) => Math.abs(x) >= k[0]);
  const t = un ? window.dfv(x / un[0], f) : window.dfv(x, f);
  return t == null ? dfm(v, x, label, f) : t + (un ? un[1] : "");
}
function cardTextStyle(node, props) {
  if (!node || !props) return;
  const get = (key) => pbiLiteral(props[key]);
  const align = String(get("horizontalAlignment") ?? get("alignment") ?? "").toLowerCase();
  const size = pbiFontPx(get("fontSize")), color = get("fontColor") ?? get("color");
  if (size > 0) node.style.fontSize = size + "px";
  if (color) node.style.color = hexA(color, 1 - (get("transparency") ?? 0) / 100);
  if (get("fontFamily")) node.style.fontFamily = pbiFontFamily(get("fontFamily"));
  if (get("bold") !== undefined) node.style.fontWeight = get("bold") ? "700" : "400";
  if (get("italic")) node.style.fontStyle = "italic";
  if (get("underline")) node.style.textDecoration = "underline";
  if (["left", "center", "right"].includes(align)) {
    node.style.alignSelf = { left: "flex-start", center: "center", right: "flex-end" }[align];
    node.style.textAlign = align;
  }
}
function cardBox(v, wrap) {
  const get = (obj, key) => pbiSetting(v, obj, key);
  EL.applyCustomFill(v, wrap);
  wrap.style.boxShadow = [pbiShadow(v, "shadow", false), pbiShadow(v, "glow", false)].filter(Boolean).join(", ");
  const shape = get("shapeCustomRectangle", "tileShape");
  const radius = get("shapeCustomRectangle", "rectangleRoundedCurve") ?? get("layout", "rectangleRoundedCurve");
  if (shape === "rectangle") wrap.style.borderRadius = "0";
  else if (typeof radius === "number") wrap.style.borderRadius = Math.max(0, radius) + "px";
  if (get("outline", "show") === true) {
    wrap.style.border = (get("outline", "weight") ?? 1) + "px solid";
    wrap.style.borderColor = get("outline", "color") || "#d2d0ce";
  }
  const custom = get("padding", "paddingSelection") === "Custom"; // relleno personalizado: los bordes sin valor van a 0
  for (const edge of ["top", "right", "bottom", "left"]) {
    const padding = get("padding", edge + "Margin") ?? (custom ? 0 : undefined);
    if (typeof padding === "number" && padding >= 0) wrap.style.setProperty("padding-" + edge, padding + "px");
  }
  const edge = String(get("accentBar", "position") || "top").toLowerCase();
  if (get("accentBar", "show") && ["top", "right", "bottom", "left"].includes(edge)) {
    wrap.style.setProperty("border-" + edge + "-style", "solid");
    wrap.style.setProperty("border-" + edge + "-width", (get("accentBar", "width") ?? 4) + "px");
    wrap.style.setProperty("border-" + edge + "-color", get("accentBar", "color") || themeColors()?.[0] || "#0891B2");
  }
}
function cardImage(raw, placeholder = false) {
  return EL.dataImage(raw, "pbi-card-data-image") || (placeholder ? EL.remoteImage(raw, "pbi-card-data-image") : null);
}
async function drawCard(v, body, r, token) {
  const x = r.rows.length ? r.rows[0][0] : null, field = v.fields.values[0], name = r.columns[0];
  const modern = pbiCardLayout(v), imported = ["cardVisual", "card"].includes(v.pbi?.visualType);
  const value = modern ? { ...pbiProps(v, "value"), ...pbiProps(v, "calloutValue") } : pbiProps(v, "labels"), label = pbiProps(v, "label");
  const dyn = r.fmts?.[0]?.[0], savedUnits = pbiLiteral(value?.labelDisplayUnits), dec = pbiLiteral(value?.labelPrecision) ?? fo(v, "numbers", "decimals");
  const units = fo(v, "callout", "units") ?? savedUnits ?? fo(v, "numbers", "units");
  const model = fo(v, "numbers", "fmtstr") || modelFmtString(name, field) || (v.pbi?.visualType === "card" ? "#,##0.##" : null);
  const ownNumber = ["num", "decimals", "units"].some((k) => ![undefined, "auto"].includes(v.format.numbers?.[k])); // «Formato de datos» elegido en Binam Data
  const localCard = !imported && fo(v, "numbers", "num") === "auto";
  // Desktop: sin unidades guardadas la tarjeta usa «Automático», también la nueva (cardVisual).
  const unit = visualUnits(modern && String(units) === "0" ? "none" : units, "auto");
  // El ejemplo local usa el nombre para identificar porcentajes sin formato de modelo.
  const localFormat = localCard && /%/.test(name) ? "0.# %" : unit === "auto" && Math.abs(x) >= 1e6 ? "#,##0.##" : null;
  const txt = (typeof x === "number" && (localCard || imported && !ownNumber)
    ? PBIFMT.visual(x, dyn || model || (localCard || modern ? localFormat : null), visualCulture(), unit, dec)
    : typeof x === "string" && !r.dates?.includes(0) ? x
    : dyn ? cardDyn(v, x, name, dyn) : fv(v, x, name, field)) || (imported ? "--" : "—");
  const [W, H] = inner(body), size = fo(v, "callout", "size") || (imported && pbiFontPx(pbiLiteral(value?.fontSize))) || Math.max(14, Math.min(imported ? 32 : 56, H * 0.46, (W - 12) / (txt.length * 0.58)));
  v._names = [];
  const val = h("div", { class: "card-val" + (typeof x === "string" ? " text" : ""), title: modern ? null : name }, txt);
  const legacy = imported && !modern, catLab = legacy ? pbiProps(v, "categoryLabels") : null; // tarjeta clásica: valor = `labels`, etiqueta = `categoryLabels`
  Object.assign(val.style, { fontSize: size + "px", color: fo(v, "callout", "color") ?? (legacy ? pbiLiteral(value?.color) : undefined), fontFamily: pbiLiteral(value?.fontFamily) || "" });
  const lab = fo(v, "callout", "label") && !(legacy && pbiLiteral(catLab?.show) === false) ? h("div", { class: "card-lab" }, pbiLiteral(label?.text) ?? name) : null;
  if (lab) Object.assign(lab.style, { fontSize: (imported && !modern ? v.format.callout?.labelSize ?? 16 : fo(v, "callout", "labelSize")) + "px", color: fo(v, "callout", "labelColor") ?? (legacy ? pbiLiteral(catLab?.color) : undefined), fontFamily: pbiLiteral(label?.fontFamily ?? catLab?.fontFamily) || "" });
  const labelBelow = ["bottom", "belowvalue"].includes(String(pbiLiteral(label?.position)).toLowerCase());
  const content = modern && !labelBelow ? [lab, val] : [val, lab];
  const wrap = h("div", { class: "card-wrap" + (modern ? " card-modern" : imported ? " card-imported" : "") }, content);
  body.append(wrap);
  if (modern) {
    body.classList.add("card-modern-body");
    cardBox(v, wrap);
    cardTextStyle(val, value);
    cardTextStyle(lab, label);
    if (v.format.callout?.size) val.style.fontSize = size + "px";
    if (v.format.callout?.color) val.style.color = v.format.callout.color;
    if (v.format.callout?.labelSize && lab) lab.style.fontSize = v.format.callout.labelSize + "px";
    if (v.format.callout?.labelColor && lab) lab.style.color = v.format.callout.labelColor;
    val.hidden = pbiLiteral(value.show) === false || pbiSetting(v, "cardCalloutArea", "show") === false;
    const anchor = String(pbiLiteral(value.verticalAlignment)).toLowerCase();
    if (["top", "middle", "bottom"].includes(anchor)) wrap.style.justifyContent = { top: "flex-start", middle: "center", bottom: "flex-end" }[anchor];
    const divider = pbiProps(v, "divider");
    if (pbiLiteral(divider?.show) === true) {
      const line = h("div", { class: "pbi-card-divider" });
      line.style.borderTop = (pbiLiteral(divider.width) ?? 1) + "px solid";
      line.style.borderColor = pbiLiteral(divider.color) || "#d2d0ce";
      wrap.append(line);
    }
    tip(v, wrap, () => [name, [[lab?.textContent || name, txt]]]);
    const reference = pbiProps(v, "referenceLabel"), image = { ...pbiProps(v, "cardImage"), ...pbiProps(v, "image") };
    const entries = [
      ["reference", reference?.value, pbiLiteral(reference?.show) !== false],
      ["image", image.imageUrl ?? image.image, pbiLiteral(image.show) !== false],
    ].filter(([, prop, show]) => prop && show);
    const specs = entries.map(([, prop]) => EL.imageSpec(prop.expr));
    const queries = specs.filter(Boolean);
    const fetched = queries.length ? (await visualFormatRows(v, queries)).get("[]") : [];
    if (queries.length && token !== S.tick) return;
    let index = 0;
    entries.forEach(([kind, prop], i) => {
      const raw = specs[i] ? fetched?.[index++] : kind === "image" ? EL.reportImage(prop) : pbiLiteral(prop);
      if (raw == null) return;
      if (kind === "reference") {
        const ref = h("div", { class: "pbi-card-reference" }, pbiLiteral(reference.text), String(raw));
        cardTextStyle(ref, reference);
        wrap.append(ref);
        return;
      }
      const img = cardImage(raw, true);
      if (!img) return;
      EL.styleReportImage(img, image);
      const position = String(pbiLiteral(image.position) || "left").toLowerCase();
      const stack = h("div", { class: "pbi-card-content" }, [...wrap.childNodes].filter((node) => !node.classList?.contains("pbi-custom-fill")));
      wrap.classList.add("card-with-image", ["left", "right"].includes(position) ? "card-image-horizontal" : "card-image-vertical");
      const size = pbiLiteral(image.size);
      if (typeof size === "number") img.style.flexBasis = Math.max(0, Math.min(100, size)) + "%";
      wrap.append(...(["right", "bottom"].includes(position) ? [stack, img] : [img, stack]));
    });
  }
}
/* «Información sobre herramientas» y «Eje de tendencia» de la tarjeta: consultas aparte para no convertirlas en más tarjetas */
async function cardExtras(v, body, token) {
  const tips = v.fields.tooltips || [], trend = v.fields.trend?.[0], value = v.fields.values[0];
  if (!value || (!tips.length && !trend)) return;
  const ask = (groups, measures) => api("POST", "/api/query", { groups, measures, filters: filtersFor(v), limit: 1000 });
  const [t, s] = await Promise.all([tips.length ? ask([], specOf(tips)) : null, trend ? ask([[trend.table, trend.column]], specOf([value])) : null]);
  if (token !== S.tick || !body.isConnected) return;
  if (t?.rows[0]) body.title = t.columns.map((c, i) => `${c}: ${fv(v, t.rows[0][i], c)}`).join("\n");
  const ys = (s?.rows || []).map((x) => x[1]).filter((y) => typeof y === "number");
  if (ys.length < 2) return;
  const lo = Math.min(...ys), hi = Math.max(...ys);
  body.append(svg("svg", { viewBox: "0 0 100 20", preserveAspectRatio: "none", class: "card-trend", style: "display:block;width:100%;height:24px;flex:none" },
    svg("polyline", { points: ys.map((y, i) => `${(i / (ys.length - 1)) * 100},${19 - ((y - lo) / (hi - lo || 1)) * 18}`).join(" "), fill: "none", stroke: "#118DFF", "stroke-width": 1.2, "vector-effect": "non-scaling-stroke" })));
}
DRAW.card = async (v, body, r, token) => { await drawCard(v, body, r, token); if (token === S.tick) await cardExtras(v, body, token); };

/* fecha ISO del servidor con una cadena de formato del modelo; null si no es una fecha */
function isoLabel(x, f) {
  const ms = slMs(x);
  if (Number.isNaN(ms)) return null;
  try { return PBIFMT.format((ms - Date.UTC(1899, 11, 30)) / 864e5, f, visualCulture()); } catch { return null; }
}
/* titulo de una fila de tarjetas: una fecha/hora ISO se da formato con la cadena del modelo (p. ej. «Long Time») */
function groupTitle(v, x, name) {
  const m = typeof x === "string" && /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d):(\d\d)/.exec(x), f = m && modelFmtString(name, v.fields.groups[0]);
  if (m && f) { try { return PBIFMT.format((Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]) - Date.UTC(1899, 11, 30)) / 864e5, f, visualCulture()); } catch { /* formato no valido */ } }
  return fv(v, x, name, v.fields.groups[0]) || bl(x);
}
async function visualFormatRows(v, specs) {
  const q = queryFor(v);
  try {
    const { rows } = await api("POST", "/api/query", { ...q, measures: specs });
    const n = q.groups.length;
    return new Map(rows.map((row) => [JSON.stringify(row.slice(0, n)), row.slice(n)]));
  } catch {
    return new Map();
  }
}
/* tarjetas importadas (cardVisual con grupo): tamano, cursiva, familia y color de cada campo segun `objects.value` con selector de metadatos
   (p. ej. paciente 11 pt, estado 8 pt cursiva con el color de la medida); el titulo de cada fila usa el valor por defecto (8 pt) */
async function cardFieldStyle(v, body, r, names, o, token) {
  const rows = v.pbi.objects?.value;
  if (!Array.isArray(rows)) return;
  const dflt = Object.assign({}, ...rows.filter((x) => x?.selector?.id === "default").map((x) => x.properties));
  const px = (props) => pbiFontPx(pbiLiteral(props?.fontSize));
  const titleSize = px(pbiProps(v, "smallMultiplesHeader")) ?? px(dflt);
  if (titleSize) body.querySelectorAll(".mrc-t").forEach((e) => { e.style.fontSize = titleSize + "px"; });
  const colors = [];
  names.forEach((n, i) => {
    const mine = rows.filter((x) => x?.selector?.metadata?.endsWith?.("." + n));
    const props = Object.assign({}, pbiProps(v, "value"), ...mine.filter((x) => !x.selector.data).map((x) => x.properties));
    const color = mine.find((x) => x.selector.data)?.properties?.fontColor?.solid?.color?.expr?.Measure?.Property;
    if (color) colors.push([i, n, color]);
    body.querySelectorAll(`.mrc-v[data-f="${CSS.escape(n)}"]`).forEach((e) => {
      cardTextStyle(e, props);
      e.hidden = pbiLiteral(props.show) === false;
    });
  });
  if (!colors.length) return;
  const got = await visualFormatRows(v, colors.map(([, , name]) => ({ name })));
  if (token !== S.tick) return;
  r.rows.forEach((row, j) => {
    const vals = got.get(JSON.stringify(row.slice(0, o)));
    colors.forEach(([, n], k) => { const c = vals?.[k]; if (typeof c === "string" && /^#[\da-f]{3,8}$/i.test(c)) body.querySelectorAll(".mrc-card")[j]?.querySelector(`.mrc-v[data-f="${CSS.escape(n)}"]`)?.style.setProperty("color", c); });
  });
}
/* «Llamada» elegida en el panel de una tarjeta con categorías: manda sobre el diseño */
function multiCallout(v, list) {
  const c = v.format.callout; if (!c) return;
  const put = (sel, key, value) => value && list.querySelectorAll(sel).forEach((e) => (e.style[key] = value));
  put(".mrc-v", "fontSize", c.size && c.size + "px"); put(".mrc-v", "color", c.color);
  put(".mrc-l", "fontSize", c.labelSize && c.labelSize + "px"); put(".mrc-l", "color", c.labelColor);
  if (c.label !== undefined) list.querySelectorAll(".mrc-l").forEach((e) => (e.style.display = c.label ? "" : "none"));
}
async function drawMulti(v, body, r, token) {
  const hasG = v.fields.groups.length > 0, o = hasG ? 1 : 0, names = r.columns.slice(o);
  if (!r.rows.length) return v.pbi?.visualType ? undefined : noData(body); // importada y vacía: en blanco, como Desktop (notes/68 R93)
  v._names = [];
  const ts = fo(v, "cards", "titleSize"), ls = fo(v, "cards", "labelSize"), vs = fo(v, "cards", "valueSize"), vc = fo(v, "cards", "color");
  const modern = pbiCardLayout(v);
  const layout = pbiProps(v, "smallMultiplesLayout"), header = pbiProps(v, "smallMultiplesHeader");
  const headerPosition = String(pbiLiteral(layout?.headerPosition) || "").toLowerCase();
  const maxTiles = v.format.cardlayout?.maxTiles ?? (modern ? pbiSetting(v, "layout", "maxTiles") : v.pbi?.visualType ? undefined : 12);
  const displayed = Number.isInteger(maxTiles) && maxTiles > 0 ? r.rows.slice(0, maxTiles) : r.rows;
  const list = h("div", { class: "mrc" }, displayed.map((row) => h("div", { class: "mrc-card" + (modern && hasG ? " imp" : "") + (S.cross?.vid === v.id && S.cross.values.includes(row[0]) ? " pick" : ""), onclick: () => hasG && toggleCross(v, row[0]) },
    hasG ? h("div", { class: "mrc-t", style: `font-size:${ts}px` }, groupTitle(v, row[0], r.columns[0])) : null,
    h("div", { class: "mrc-vals" }, names.map((n, i) => h("div", { class: "mrc-f" }, h("div", { class: "mrc-v", "data-f": n, style: `font-size:${vs}px;color:${vc}` }, fv(v, row[o + i], n, v.fields.values[i]) || "—"), h("div", { class: "mrc-l", style: `font-size:${ls}px` }, n)))))));
  body.append(list);
  if (displayed.length < r.rows.length) list.append(h("p", { class: "muted" }, tr("… {0} tarjetas más (aumenta «Máximo de tarjetas»)", r.rows.length - displayed.length)));
  const gap = v.format.cardlayout?.cellPadding;
  if (Number.isFinite(gap)) list.style.gap = gap + "px";
  multiCallout(v, list);
  if (!modern) return;
  const saved = pbiLiteral(layout?.cellPadding), tileGap = hasG && saved !== undefined && gap === pbiSetting(v, "layout", "cellPadding") ? saved : gap ?? saved, fieldGap = gap ?? pbiSetting(v, "layout", "cellPadding");
  const background = pbiSetting(v, "layout", "backgroundShow"), radius = pbiSetting(v, "layout", "rectangleRoundedCurve");
  const headerTransparency = pbiLiteral(header?.transparency);
  const labelRows = v.pbi.objects?.label;
  const labelDefault = pbiProps(v, "label");
  const labels = names.map((name) => ({
    ...labelDefault,
    ...Object.assign({}, ...(Array.isArray(labelRows) ? labelRows : []).filter((row) =>
      row?.selector?.metadata?.endsWith?.("." + name) && !row.selector.data).map((row) => row.properties))
  }));
  if (typeof tileGap === "number") list.style.gap = tileGap + "px";
  if (pbiLiteral(layout?.orientation) === 0) list.classList.add("mrc-horizontal");
  for (const [i, card] of [...list.querySelectorAll(":scope > .mrc-card")].entries()) {
    const title = $(".mrc-t", card), vals = $(".mrc-vals", card);
    if (title) {
      if (["left", "right", "top", "bottom"].includes(headerPosition)) card.dataset.header = headerPosition;
      cardTextStyle(title, header);
      if (pbiLiteral(header?.textWrap) === false) title.classList.add("mrc-nowrap");
      if (typeof headerTransparency === "number") title.style.opacity = 1 - headerTransparency / 100;
    }
    cardBox(v, vals);
    if (background === true && pbiSetting(v, "fillCustom", "show") === false) vals.style.background = "#fff";
    if (typeof background === "boolean") {
      if (typeof radius === "number") vals.style.borderRadius = radius + "px";
      if (!background) vals.style.background = "transparent";
    }
    vals.querySelectorAll(".mrc-l").forEach((e, j) => {
      const label = labels[j];
      const shown = pbiLiteral(label.show);
      if (typeof shown === "boolean") e.style.display = shown ? "block" : "none";
      e.textContent = pbiLiteral(label.text) ?? names[j];
      cardTextStyle(e, label);
    });
    if (typeof fieldGap === "number") vals.style.columnGap = fieldGap + "px";
    tip(v, card, () => [title?.textContent || "", names.map((n, j) => [n, fv(v, r.rows[i][o + j], n, v.fields.values[j])])]);
  }
  multiCallout(v, list);
  await cardFieldStyle(v, body, r, names, o, token);
  if (token !== S.tick) return;
  const imageObjects = v.pbi.objects?.image;
  if (!Array.isArray(imageObjects)) return;
  const images = names.flatMap((name, i) => {
    const metadata = imageObjects.find((item) => item?.selector?.metadata?.endsWith?.("." + name))?.selector?.metadata;
    if (!metadata) return [];
    const props = Object.assign({}, ...imageObjects.filter((item) => item?.selector?.metadata === metadata).map((item) => item.properties));
    const spec = EL.imageSpec(props.imageUrl?.expr);
    const src = EL.reportImage(props.imageUrl ?? props.image);
    return (spec || src) && pbiLiteral(props.show) !== false ? [{ i, spec, src, props }] : [];
  });
  if (!images.length) return;
  const cards = [...body.querySelectorAll(".mrc-vals")];
  const specs = images.flatMap(({ spec }) => spec ? [spec] : []);
  const rows = specs.length ? await visualFormatRows(v, specs) : new Map();
  if (token !== S.tick) return;
  cards.forEach((card, j) => {
    const values = rows.get(JSON.stringify(r.rows[j].slice(0, o)));
    let index = 0;
    images.forEach(({ i, spec, src, props }) => {
      const raw = spec ? values?.[index++] ?? src : src;
      // pictograma por URL HTTPS (la CSP solo admite data:image): marcador gris redondo, sin error
      const img = cardImage(raw, true);
      if (img) {
        EL.styleReportImage(img, props);
        card.querySelectorAll(".mrc-f")[i]?.append(img);
        card.parentElement?.classList.add("has-img");
      }
    });
  });
}
/* tarjetas importadas en columna: solo se ven las que caben enteras; el resto, con la flecha (Desktop, notes/68 R63) */
function pageCards(v, body) {
  const list = body.querySelector(":scope > .mrc:not(.mrc-horizontal)"), cards = [...(list?.children || [])];
  if (!list || !v.pbi?.visualType || cards.length < 2) return;
  const room = body.clientHeight - 18, top = cards[0].offsetTop, end = (c) => c.offsetTop + c.offsetHeight - top;
  if (end(cards.at(-1)) <= body.clientHeight) return;
  const n = Math.max(1, cards.filter((c) => end(c) <= room).length);
  let first = 0;
  const more = h("button", { class: "mrc-more", "aria-label": tr("Más tarjetas"), onclick: (e) => { e.stopPropagation(); first = first + n < cards.length ? first + n : 0; show(); } });
  const show = () => { cards.forEach((c, i) => (c.hidden = i < first || i >= first + n)); more.replaceChildren(ico(first + n < cards.length ? "caret" : "caretUp", 14)); };
  body.append(more); show();
}
DRAW.multicard = async (v, body, r, token) => { await drawMulti(v, body, r, token); if (token === S.tick && body.isConnected) { pageCards(v, body); await cardExtras(v, body, token); } };

/* ---------- table / matrix (HTML) ---------- */
// cell text: the dynamic format string of a calculation item (calcgroup.js, query `fmts`) wins over the measure's own format
/* Desktop escribe sin separador de miles los enteros de una medida sin formato: «6000» (notes/68 R139) */
// (una medida decimal importada de Desktop sí los lleva y con dos decimales, R120: «2,357.00»)
const plainInt = (v, x, label, field) => field?.type === "measure" && !(v.pbi?.visualType && S.model?.meta?.measures?.[field.name]?.nativeDataType === 8) && Number.isInteger(x) && (fo(v, "numbers", "num") || "auto") === "auto" && !fo(v, "numbers", "fmtstr") && !modelFmtString(label, field);
const dfm = (v, x, label, f, field) => (f && typeof x === "number" && window.dfv && window.dfv(x, f)) || (plainInt(v, x, label, field) ? String(x) : fv(v, x, label, field));
// un texto del motor (FORMAT…) con forma de fecha sigue siendo texto; `r.dates` marca las columnas que sí son fechas
const rawText = (r, i, x) => typeof x === "string" && i >= 0 && !!r.dates && !r.dates.includes(i);
const tblStyle = (v) => `font-size:${fo(v, "tbl", "fontSize")}px`;
const tblClass = (v) => "grid" + (fo(v, "tbl", "stripe") ? " stripe" : "") + (fo(v, "tbl", "lines") ? "" : " nolines");
function layoutCells(table, v) { // «Presentación»: relleno de fila (tabla) y ajuste de texto
  const pad = v.format?.layout?.pad, wrap = v.format?.layout?.wrap;
  if (pad == null && !wrap) return;
  for (const c of table.querySelectorAll("th, td")) { if (pad != null) c.style.paddingTop = c.style.paddingBottom = pad + "px"; if (wrap) { c.style.whiteSpace = "normal"; c.style.overflowWrap = "anywhere"; } }
}
const thStyle = (v) => `background:${fo(v, "tbl", "headerBg")};color:${fo(v, "tbl", "headerColor")}`;
/* Estado de un KPI importado (columna «_X Status»): -1, 0 o 1 se dibujan con el color y la forma del gráfico guardado. Formas propias; solo el semáforo se comparó con Desktop. */
const kpiStatus = (name) => S.model.meta?.kpiStatus?.[name];
function kpiMark(name, x) {
  const kpi = kpiStatus(name);
  if (!kpi || typeof x !== "number") return null;
  const i = Math.max(-1, Math.min(1, Math.round(x))) + 1, label = ["Rojo", "Amarillo", "Verde"][i], g = String(kpi.graphic || "");
  const shape = /arrow/i.test(g) ? "▼▶▲" : /shapes|signs/i.test(g) ? "◆▲●" : /symbol/i.test(g) ? "✖!✔" : /flag/i.test(g) ? "⚑⚑⚑" : /star/i.test(g) ? "☆⯪★" : "●●●";
  return h("span", { role: "img", title: label, "aria-label": label, style: `color:${["#c4314b", "#edb200", "#107c10"][i]}` }, [...shape][i]);
}
const kpiHead = (name) => (kpiStatus(name) ? "Estado " + kpiStatus(name).measure : name);
async function drawTable(v, body, r, token) {
  const ng = v.fields.groups.length, q = queryFor(v);
  const legacy = v.pbi?.visualType === "table";
  if (legacy && q.order && ng) {
    const index = r.rows.map((_, i) => i);
    const key = q.order.col;
    index.sort((i, j) => r.rows[i][key] === r.rows[j][key] ? String(r.rows[i][0]).localeCompare(String(r.rows[j][0]), "es") : i - j);
    r = { ...r, rows: index.map(i => r.rows[i]), fmts: r.fmts && index.map(i => r.fmts[i]) };
  }
  v._names = [];
  let tot = null;
  if ((v.format.tbl?.totals ?? (legacy ? pbiSetting(v, "general", "totals") : undefined) ?? fo(v, "tbl", "totals")) && q.measures.length) {
    tot = await api("POST", "/api/query", { groups: [], measures: q.measures, filters: q.filters, limit: 1 });
    if (token !== S.tick) return;
  }
  const head = h("tr", {}, r.columns.map((c, i) => h("th", {
    class: i >= ng ? "num" : "", style: thStyle(v),
    "aria-sort": q.order?.col === i ? (q.order.desc ? "descending" : "ascending") : null,
    onclick: () => { v._o = { col: i, desc: q.order?.col === i && !q.order.desc }; saveReport(); body.replaceChildren(); drawVisual(v, body, S.tick, v._o); },
  }, kpiHead(c))));
  let spk = null;
  if (fo(v, "tbl", "spark") && ng >= 2 && q.measures.length) {
    const gq = await api("POST", "/api/query", { groups: [q.groups[0], q.groups[ng - 1]], measures: q.measures.slice(0, 1), filters: q.filters, limit: 2000 });
    if (token !== S.tick) return;
    spk = new Map();
    gq.rows.forEach((x) => { if (!spk.has(x[0])) spk.set(x[0], []); spk.get(x[0]).push(x[2]); });
  }
  const sk = typeof SP !== "undefined" && SP.sparks(v).length ? await SP.load(v, ng) : null; // minigráficos (Insertar > Agregar un minigráfico, notes/25)
  if (token !== S.tick) return;
  const bars = fo(v, "tbl", "dataBars"), bc = fo(v, "tbl", "barColor");
  const cmax = r.columns.map((_, i) => r.rows.reduce((max, row) => typeof row[i] === "number" ? Math.max(max, Math.abs(row[i])) : max, 1e-9));
  const fields = [...v.fields.groups, ...v.fields.values], formatting = v.pbi?.objects?.columnFormatting;
  const columnBars = fields.map((field) => Array.isArray(formatting) ? formatting.find((row) =>
    pbiFieldMatches(field, row?.selector?.metadata) && row.properties?.dataBars)?.properties.dataBars : undefined);
  const cell = (x, i, ri) => {
    const mark = kpiMark(r.columns[i], x);
    if (mark) return h("td", { class: "num" }, mark);
    const settings = columnBars[i], enabled = settings || (bars && i >= ng);
    const p = enabled && typeof x === "number" ? Math.round((Math.abs(x) / cmax[i]) * 100) : 0;
    const td = h("td", { class: (i >= ng ? "num" : "") + (p ? " dbar" : "") },
      pbiLiteral(settings?.hideText) ? "" : rawText(r, i, x) ? x : dfm(v, x, r.columns[i], r.fmts?.[ri]?.[i - ng], fields[i]));
    if (p) {
      const color = settings ? pbiLiteral(x < 0 ? settings.negativeColor : settings.positiveColor) : hexA(bc, 0.38);
      const reverse = (!!settings && x < 0) !== (pbiLiteral(settings?.reverseDirection) === true);
      if (color && CSS.supports("color", color)) td.style.backgroundImage = `linear-gradient(${reverse ? "to left" : "to right"},${color} ${p}%,transparent ${p}%)`;
    }
    return td;
  };
  const spark = (a) => { const W = 80, H = 18, ys = (a || []).filter((y) => typeof y === "number"); if (ys.length < 2) return h("td", {}); const [lo, hi] = extent(ys), c = fo(v, "tbl", "sparkColor"); return h("td", { class: "spk" }, svg("svg", { width: W, height: H, class: "sparkline" }, svg("polyline", { points: ys.map((y, i) => ((i / (ys.length - 1)) * (W - 2) + 1) + "," + (H - 2 - ((y - lo) / (hi - lo || 1)) * (H - 4))).join(" "), fill: "none", stroke: c, "stroke-width": 1.4 }))); };
  const trs = r.rows.map((row, ri) => h("tr", { class: S.cross?.vid === v.id && ng && S.cross.values.includes(row[0]) ? "pick" : "", onclick: () => ng && toggleCross(v, row[0]) }, row.map((x, i) => cell(x, i, ri)), spk ? spark(spk.get(row[0])) : null, sk ? sk.cells(row.slice(0, ng)) : null));
  const foot = tot?.rows[0] ? h("tfoot", {}, h("tr", { class: "total" },
    ng ? h("td", { colspan: ng }, "Total") : null,
    r.columns.slice(ng).map((name) => {
      const i = tot.columns.indexOf(name);
      return h("td", { class: "num" }, i < 0 || v.fields.groups.some(cgCol) ? "" : dfm(v, tot.rows[0][i], name, null, v.fields.values[i]));
    }),
    spk ? h("td", {}) : null, sk ? sk.total() : null)) : null;
  if (spk) head.append(h("th", { style: thStyle(v) }, tr("Tendencia")));
  if (sk) sk.names.forEach((n) => head.append(h("th", { style: thStyle(v) }, n)));
  const table = h("table", { class: tblClass(v) + (v.pbi?.visualType === "tableEx" ? " pbi-table" : ""), style: tblStyle(v) }, h("thead", {}, head), h("tbody", {}, trs), foot);
  if (legacy) {
    table.classList.add("pbi-table", "legacy-table");
    if (v.format.tbl?.stripe !== false) table.classList.add("stripe");
    body.style.paddingBottom = "0";
  }
  table.style.fontFamily = fo(v, "tbl", "fontFamily") || "";
  if (v.pbi?.visualType === "tableEx" && fluentReport() && !v.pbi.objects?.columnWidth) table.style.width = "100%";
  if (foot) body.style.paddingBottom = "0"; // el total pegado abajo no deja asomar filas por el relleno
  const rowAlt = fo(v, "tbl", "rowAlt");
  if (rowAlt && CSS.supports("color", rowAlt)) table.style.setProperty("--pbi-row-alt", rowAlt);
  layoutCells(table, v);
  body.append(table);
  if (r.truncated) body.append(h("p", { class: "muted" }, tr("… {0} filas más", r.truncated)));
}
DRAW.table = drawTable;

async function drawMatrix(v, body, r, token) {
  const nr = v.fields.groups.length, hasC = ser(v).length > 0, names = r.columns.slice(nr + (hasC ? 1 : 0)), nm = Math.max(v.fields.values.length, names.length);
  const fmt = v.pbi?.visualType === "pivotTable" || v.format.matrixgrid ? pbiMatrixFormat(v) : null;
  const base = queryFor(v), f = base.filters, measures = base.measures;
  v._names = [];
  // encabezados de una fecha en el formato regional, no en ISO
  const head = (x, f) => (x != null && f && !f.type && colType(f.table, f.column) === "date" ? displayDate(String(x)) : bl(x));
  // con cálculos visuales el motor ya devuelve los totales por fila/columna/general con los cálculos evaluados (r.mtot, notes/25)
  const mt = r.mtot;
  const rowsOnly = mt ? { rows: mt.rows } : await api("POST", "/api/query", { groups: base.groups.slice(0, nr), measures, filters: f, limit: base.limit });
  const colsOnly = mt ? { rows: mt.cols } : hasC ? await api("POST", "/api/query", { groups: base.groups.slice(nr), measures, filters: f, limit: base.limit }) : null;
  const grand = mt ? { rows: [mt.grand] } : await api("POST", "/api/query", { groups: [], measures, filters: f, limit: 1 });
  if (token !== S.tick) return;
  const rk = (row) => row.slice(0, nr).join("\u0000");
  const rowKeys = [], rowTuples = new Map();
  (hasC ? rowsOnly.rows : r.rows).forEach((row) => { if (!rowTuples.has(rk(row))) { rowTuples.set(rk(row), row.slice(0, nr)); rowKeys.push(rk(row)); } });
  // The independent column query carries the model's sort order even when the first row is sparse.
  const seenCols = new Set(hasC ? r.rows.map((row) => row[nr]) : [null]);
  const colVals = hasC ? [...new Set([...(colsOnly?.rows || []).map((row) => row[0]).filter((x) => seenCols.has(x)), ...seenCols])] : [null];
  const cell = new Map(r.rows.map((row) => [rk(row) + "\u0001" + (hasC ? row[nr] : ""), row.slice(nr + (hasC ? 1 : 0))]));
  const cellF = new Map(r.rows.map((row, ri) => [rk(row) + "\u0001" + (hasC ? row[nr] : ""), (r.fmts && r.fmts[ri]) || []]));
  const rowTot = new Map(rowsOnly.rows.map((row) => [rk(row), row.slice(nr)])), colTot = new Map((colsOnly?.rows || []).map((row) => [row[0], row.slice(1)]));
  const cgR = v.fields.groups.some(cgCol), cgC = hasC && cgCol(ser(v)[0]); // grupo de cálculo en filas / columnas (notes/25 §4)
  const g = grand.rows[0] || [], showT0 = fo(v, "tbl", "totals");
  const showT = showT0 && (v.pbi?.visualType !== "pivotTable" || fo(v, "tbl", "rowSub") !== false) && pbiLiteral(fmt?.grandTotal?.rowGrandTotal) !== false;
  const showTC = showT0 && !cgC && fo(v, "tbl", "colSub") !== false && pbiLiteral(fmt?.grandTotal?.columnGrandTotal) !== false;
  // subtotales de fila por jerarquía (nivel k = k primeros campos de fila): una consulta por nivel; con un grupo de cálculo en filas salen en blanco
  const subs = [];
  if (nr >= 2 && fo(v, "tbl", "rowSub") !== false && !cgR) {
    for (let k = 1; k < nr; k++) {
      try {
        const qk = { ...base, groups: base.groups.slice(0, k).concat(hasC ? base.groups.slice(nr) : []), limit: 1000 };
        if (hasC && base.matrix) qk.matrix = k; else delete qk.matrix; delete qk.hier;
        const a = await api("POST", "/api/query", qk);
        const tr_ = hasC ? (a.mtot ? a.mtot : await api("POST", "/api/query", { ...base, groups: base.groups.slice(0, k), matrix: undefined, hier: undefined, limit: 1000 })) : a;
        const cellK = new Map(), fK = new Map(), totK = new Map();
        a.rows.forEach((row, ri) => { const key = row.slice(0, k).join("\u0000") + "\u0001" + (hasC ? row[k] : ""); cellK.set(key, row.slice(k + (hasC ? 1 : 0))); fK.set(key, (a.fmts && a.fmts[ri]) || []); });
        tr_.rows.forEach((row) => totK.set(row.slice(0, k).join("\u0000"), row.slice(k)));
        subs[k] = { cellK, fK, totK };
      } catch (e) { subs[k] = null; /* sin subtotales de este nivel */ }
    }
  }
  const colFmt = new Map(); // la fila Total con el grupo en columnas usa el formato de cada columna
  if (cgC) r.rows.forEach((row, ri) => { if (!colFmt.has(row[nr])) colFmt.set(row[nr], (r.fmts && r.fmts[ri]) || []); });
  const sk = typeof SP !== "undefined" && SP.sparks(v).length ? await SP.load(v, nr) : null; // minigráficos (notes/25)
  if (token !== S.tick) return;
  const mh = Array.from({ length: nm }, (_, i) => names[i] || (v.fields.values[i] && (v.fields.values[i].name || v.fields.values[i].column))), cols = v.fields.groups.map((x) => x.column);
  const th = (t, extra = {}) => h("th", { class: "num", style: thStyle(v), ...extra }, t);
  /* diseño compacto de Desktop (por defecto): una sola columna de filas, grupos contraídos con su subtotal en la propia fila (notes/68 R138) */
  const compact = isCompactMatrix(v), lc = compact ? 1 : nr;
  const head1 = h("tr", {}, cols.slice(0, lc).map((c) => h("th", { rowspan: nm > 1 && hasC ? 2 : 1, style: thStyle(v) }, c)), colVals.map((c) => (hasC ? th(head(c, ser(v)[0]), { colspan: nm }) : null)).filter(Boolean), hasC ? (showTC ? th("Total", { colspan: nm }) : null) : mh.map((n) => th(kpiHead(n))), sk ? sk.names.map((n) => th(n, { rowspan: nm > 1 && hasC ? 2 : 1 })) : null);
  const head2 = nm > 1 && hasC ? h("tr", {}, [...colVals, ...(showTC ? ["Total"] : [])].flatMap(() => mh.map((n) => th(kpiHead(n))))) : null;
  const subRow = (k, key) => {
    const S_ = subs[k], blank = (n) => Array.from({ length: n }, () => h("td", { class: "num" }, ""));
    const label = Array.from({ length: nr }, (_, i) => h("td", { class: "mlab subtotal-l" }, i === k ? "Total" : ""));
    const vals = hasC ? colVals.flatMap((c) => { const xs = S_ && S_.cellK.get(key + "\u0001" + c); return mh.map((_, i) => h("td", { class: "num" }, xs ? dfm(v, xs[i], mh[i], (S_.fK.get(key + "\u0001" + c) || [])[i]) : "")); }) : mh.map((_, i) => { const xs = S_ && S_.cellK.get(key + "\u0001"); return h("td", { class: "num" }, xs ? dfm(v, xs[i], mh[i], (S_.fK.get(key + "\u0001") || [])[i]) : ""); });
    const tot = hasC && showTC ? mh.map((_, i) => { const xs = S_ && S_.totK.get(key); return h("td", { class: "num tot" }, xs ? fv(v, xs[i], mh[i]) : ""); }) : [];
    return h("tr", { class: "subtotal", "data-level": k }, label, vals, tot, sk && !compact ? blank(sk.names.length) : null);
  };
  const groupRow = (k, t, open) => {
    const key = t.slice(0, k).join("\u0000"), groupRow = subRow(k, key), name = bl(t[k - 1]);
    groupRow.className = "subtotal mgroup";
    groupRow.dataset.key = key;
    [...groupRow.querySelectorAll("td.mlab")].forEach((td) => td.remove());
    const btn = h("button", { class: "ix-pm", "aria-label": open ? tr("Contraer {0}", name) : tr("Expandir {0}", name), "aria-expanded": String(open), title: open ? tr("Contraer") : tr("Expandir"), onclick: (e) => { e.stopPropagation(); const s = new Set(v.expanded || []); open ? s.delete(key) : s.add(key); v.expanded = [...s]; saveReport(); redrawVisual(v); } }, open ? "−" : "+");
    groupRow.prepend(h("td", { class: "mlab grp", style: `padding-left:${6 + (k - 1) * 14}px`, onclick: () => k === 1 && toggleCross(v, t[0]) }, btn, name));
    if (sk) sk.names.forEach(() => groupRow.append(h("td", { class: "num" }, "")));
    return groupRow;
  };
  const barMax = fo(v, "tbl", "dataBars") ? mh.map((_, i) => [...cell.values()].reduce((a, xs) => (typeof xs[i] === "number" ? Math.max(a, Math.abs(xs[i])) : a), 1e-9)) : null;
  const trs = rowKeys.flatMap((k, ri) => {
    const t = rowTuples.get(k), prev = ri ? rowTuples.get(rowKeys[ri - 1]) : null;
    let hidden = false;
    const heads = [];
    if (compact) for (let k = 1; k < nr; k++) {
      const key = t.slice(0, k).join("\u0000"), open = (v.expanded || []).includes(key);
      if (!hidden && (!prev || prev.slice(0, k).join("\u0000") !== key)) heads.push(groupRow(k, t, open));
      if (!open) hidden = true;
    }
    if (hidden) return heads;
    const label = compact ? [h("td", { class: "mlab", style: `padding-left:${24 + (nr - 2) * 14}px` }, head(t[nr - 1], v.fields.groups[nr - 1]))] : t.map((x, i) => h("td", { class: "mlab" + (i < nr - 1 ? " grp" : ""), onclick: () => i === 0 && toggleCross(v, x) }, prev && prev.slice(0, i + 1).join("\u0000") === t.slice(0, i + 1).join("\u0000") ? "" : head(x, v.fields.groups[i])));
    const vals = colVals.flatMap((c) => {
      const key = k + "\u0001" + (hasC ? c : "");
      return mh.map((_, i) => {
        const x = cell.get(key)?.[i];
        const td = h("td", { class: "num" }, kpiMark(mh[i], x) || (rawText(r, r.columns.indexOf(mh[i]), x) ? x : null) || dfm(v, x, mh[i], cellF.get(key)?.[i], v.fields.values[i]));
        if (barMax && typeof x === "number") { const p = Math.round((Math.abs(x) / barMax[i]) * 100); td.classList.add("dbar"); td.style.backgroundImage = `linear-gradient(to right,${hexA(fo(v, "tbl", "barColor"), 0.38)} ${p}%,transparent ${p}%)`; }
        if (fmt) fmt.cells.push({ td, x, i });
        return td;
      });
    });
    const tot = hasC && showTC ? (rowTot.get(k) || []).map((x, i) => h("td", { class: "num tot" }, fv(v, x, mh[i]))) : [];
    const out = [h("tr", { class: S.cross?.vid === v.id && S.cross.values.includes(t[0]) ? "pick" : "" }, label, vals, tot, sk ? sk.cells(t) : null)], nx = ri + 1 < rowKeys.length ? rowTuples.get(rowKeys[ri + 1]) : null;
    if (compact) return [...heads, ...out];
    if (subs.length) for (let lv = nr - 1; lv >= 1; lv--) if (!nx || nx.slice(0, lv).join("\u0000") !== t.slice(0, lv).join("\u0000")) out.push(subRow(lv, t.slice(0, lv).join("\u0000")));
    return out;
  });
  const foot = showT ? h("tr", { class: "total" }, h("td", { colspan: lc }, "Total"), hasC ? colVals.flatMap((c) => (colTot.get(c) || mh.map(() => null)).map((x, i) => h("td", { class: "num" }, cgR ? "" : cgC ? dfm(v, x, mh[i], (colFmt.get(c) || [])[i]) : fv(v, x, mh[i])))) : g.map((x, i) => h("td", { class: "num" }, cgR ? "" : fv(v, x, mh[i]))), hasC && showTC ? g.map((x, i) => h("td", { class: "num tot" }, cgR ? "" : fv(v, x, mh[i]))) : null, sk ? sk.total() : null) : null;
  const table = h("table", { class: tblClass(v) + " matrix", style: tblStyle(v) }, h("thead", {}, head1, head2), h("tbody", {}, trs), foot ? h("tfoot", {}, foot) : null);
  if (fmt) pbiStyleMatrix(v, table, fmt, colVals, nm, lc);
  if (compact) table.dataset.compact = "1";
  layoutCells(table, v);
  body.append(table);
  if (r.truncated) body.append(h("p", { class: "muted" }, tr("… {0} filas más", r.truncated)));
}
const isCompactMatrix = (v) => v.fields.groups.length >= 2 && (v.format?.layout?.mode === "compact" || (v.format?.layout?.mode !== "tabular" && (v.format?.tbl?.stepped ?? pbiSetting(v, "rowHeaders", "stepped")) !== false));
function pbiMatrixFormat(v) {
  const get = (object, key) => pbiSetting(v, object, key);
  return {
    grid: pbiProps(v, "grid"), subTotals: pbiProps(v, "subTotals"), grandTotal: pbiProps(v, "grandTotal"),
    hideValues: get("values", "show") === false || get("values", "showValues") === false,
    hideColumns: get("columnHeaders", "show") === false, hideRows: get("rowHeaders", "show") === false,
    cells: [],
  };
}

function pbiMatrixGradient(source) {
  const rule = source?.solid?.color?.expr?.FillRule ?? source?.expr?.FillRule;
  const g = rule?.FillRule?.linearGradient3 ?? rule?.FillRule?.linearGradient2;
  if (!g) return null;
  const mid = g.mid ?? g.center;
  const stops = [g.min, ...(mid ? [mid] : []), g.max].map((s) => ({
    color: pbiLiteral({ expr: s?.color?.expr ?? s?.color }),
    value: pbiLiteral({ expr: s?.value?.expr ?? s?.value }),
  }));
  if (!stops.every(({ color }) => /^#[\da-f]{6}$/i.test(color || ""))) return null;
  const asZero = pbiLiteral({ expr: g.nullColoringStrategy?.strategy }) === "asZero";
  const input = rule.Input?.Measure ?? rule.Input?.Column;
  return { stops, asZero, ref: input && (input.Expression?.SourceRef?.Entity + "." + input.Property) };
}

/* color por valor de una columna: `dataPoint.fill` con una regla de degradado sobre la misma medida del gráfico */
function pbiPointGradient(v, values) {
  const g = (v.pbi?.objects?.dataPoint || []).map((x) => pbiMatrixGradient(x?.properties?.fill)).find(Boolean), nums = values.filter(Number.isFinite);
  if (!g || !nums.length || (g.ref && !pbiFieldMatches(v.fields.values[0], g.ref))) return null;
  const lo = Number.isFinite(g.stops[0].value) ? g.stops[0].value : Math.min(...nums), hi = Number.isFinite(g.stops.at(-1).value) ? g.stops.at(-1).value : Math.max(...nums);
  const at = g.stops.map((s, i) => (Number.isFinite(s.value) ? s.value : lo + ((hi - lo) * i) / (g.stops.length - 1)));
  const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  return (x) => {
    let k = 1; while (k < at.length - 1 && x > at[k]) k++;
    const t = Math.max(0, Math.min(1, (x - at[k - 1]) / (at[k] - at[k - 1] || 1))), a = rgb(g.stops[k - 1].color), b = rgb(g.stops[k].color);
    return "#" + a.map((y, i) => Math.round(y + (b[i] - y) * t).toString(16).padStart(2, "0")).join("");
  };
}
function pbiMatrixColors(v, { cells, hideValues }) {
  const objects = v.pbi?.objects || {};
  for (const [i, field] of v.fields.values.entries()) {
    const group = cells.filter((c) => c.i === i);
    const matches = ({ selector }) => pbiFieldMatches(field, selector?.metadata);
    const defs = [...(objects.values || []), ...(objects.cellElements || [])]
      .filter((row) => !row.selector || row.selector.id === "default" || matches(row));
    for (const [key, style] of [["backColor", "backgroundColor"], ["fontColor", "color"]]) {
      const source = ({ properties: p }) => p?.[key] ?? p?.[style];
      const rule = defs.map(source).map(pbiMatrixGradient).filter(Boolean).at(-1);
      const base = defs.filter(matches).map(source).map(pbiLiteral).filter((x) => typeof x === "string").at(-1);
      if (base) for (const { td } of group) td.style[style] = base;
      if (!rule) continue;
      const inputIndex = rule.ref ? v.fields.values.findIndex((f) => pbiFieldMatches(f, rule.ref)) : i;
      const input = inputIndex === i ? group : cells.filter((c) => c.i === inputIndex);
      const nums = input.map(({ x }) => typeof x === "number" && Number.isFinite(x) ? x : x == null && rule.asZero ? 0 : null);
      // Blank cells use the zero color without moving the data bounds.
      const [min, max] = extent(input.map(({ x }) => x).filter((x) => typeof x === "number" && Number.isFinite(x)));
      if (min > max && !rule.asZero) continue;
      const lo = rule.stops[0].value ?? (min <= max ? min : 0), hi = rule.stops.at(-1).value ?? (min <= max ? max : 0);
      const points = rule.stops.map(({ color, value }, n, all) =>
        [value ?? (n === 0 ? lo : n === all.length - 1 ? hi : (lo + hi) / 2), color]);
      for (const [j, { td }] of group.entries()) {
        const x = nums[j];
        if (x == null) continue;
        const [a, b] = points.length === 3 && x > points[1][0] ? points.slice(1) : points;
        const t = b[0] > a[0] ? Math.max(0, Math.min(1, (x - a[0]) / (b[0] - a[0]))) : 0;
        const rgb = [1, 3, 5].map((k) => {
          const start = parseInt(a[1].slice(k, k + 2), 16), end = parseInt(b[1].slice(k, k + 2), 16);
          return Math.round(start + (end - start) * t);
        });
        td.style[style] = "rgb(" + rgb.join(",") + ")";
        td.classList.add("pbi-heat");
      }
    }
    for (const { td } of group) {
      if (hideValues || (td.style.color && td.style.color === td.style.backgroundColor)) td.textContent = "";
    }
  }
}

function pbiStyleMatrix(v, table, fmt, colVals, nm, nr) {
  const get = (o, k) => (o === "grid" ? v.format.matrixgrid?.[k] : undefined) ?? pbiSetting(v, o, k);
  const size = (x) => Number.isFinite(x) && x >= 0 ? x + "px" : "";
  const rowPadding = get("grid", "rowPadding");
  const valuePadding = get("values", "valueRowPadding") ?? get("grid", "valueRowPadding") ?? rowPadding;
  const gutter = (axis) => {
    const weight = get("grid", "grid" + axis + "Weight"), color = get("grid", "grid" + axis + "Color");
    const show = get("grid", "grid" + axis);
    if (show === false) return "none";
    return size(weight) && show === true ? size(weight) + " solid " + (color || "transparent") : "";
  };
  const horizontal = gutter("Horizontal"), vertical = gutter("Vertical");
  const header = table.tHead;
  if (fmt.hideColumns) header.hidden = true;
  const matchedWidth = (field, value) => {
    const rows = v.pbi?.objects?.columnWidth || [];
    const match = rows.find(({ selector }) => {
      const comp = selector?.data?.[0]?.scopeId?.Comparison;
      const col = comp?.Left?.Column;
      if (col) {
        const ref = col.Expression?.SourceRef?.Entity + "." + col.Property;
        return comp.ComparisonKind === 0 && pbiFieldMatches(field, ref) &&
          String(pbiLiteral({ expr: comp.Right })) === String(value);
      }
      return selector?.metadata ? pbiFieldMatches(field, selector.metadata) : false;
    });
    return pbiLiteral(match?.properties?.value ?? pbiProps(v, "columnWidth")?.value);
  };
  const rowSizes = v.fields.groups.slice(0, nr).map((f) => matchedWidth(f) ?? get("rowHeaders", "columnWidth"));
  const columnSizes = colVals.flatMap((c) => Array.from({ length: nm }, (_, i) =>
    matchedWidth(ser(v)[0], c) ?? matchedWidth(v.fields.values[i]) ?? get("columnHeaders", "columnWidth")));
  const widths = [...rowSizes, ...columnSizes];
  table.prepend(h("colgroup", {}, widths.slice(fmt.hideRows ? nr : 0).map((w) => h("col", { style: size(w) ? "width:" + size(w) : "" }))));
  table.style.width = "max-content";
  const styleCell = (el, section, padding, rowLabelHeader = false, alternate = false) => {
    const bg = (alternate ? get(section, "backColorSecondary") : undefined) ?? get(section, "backColor") ??
      (section === "rowHeaders" ? (alternate ? "#eeeded" : "#fff") : undefined);
    const color = (alternate ? get(section, "fontColorSecondary") : undefined) ?? get(section, "fontColor");
    const font = pbiFontPx(get(section, "fontSize"));
    const indent = el.classList.contains("mlab") ? el.style.paddingLeft : "";
    Object.assign(el.style, {
      paddingBlock: size(padding), paddingInline: "6px", fontSize: size(font),
      lineHeight: section !== "columnHeaders" && padding === 0 ? size(Math.max(18, (font ?? fo(v, "tbl", "fontSize")) * 1.2)) : "",
      fontFamily: pbiFontFamily(get(section, "fontFamily")) || "",
      height: size(get(section, "rowHeight") ?? get("grid", "rowHeight")),
      whiteSpace: get(section, "wordWrap") === true || get(section, "textWrap") === true ? "normal" : "nowrap",
      backgroundColor: bg || "", color: color || "", borderBottom: horizontal, borderRight: vertical,
      backgroundClip: horizontal || vertical ? "padding-box" : "",
    });
    if (indent) el.style.paddingLeft = indent;
    if (section === "columnHeaders" && color && el.style.color === el.style.backgroundColor) {
      // Preserve the saved band and layout widths even when the header text is invisible.
      el.replaceChildren(h("span", { style: "visibility:hidden" }, rowLabelHeader ? "" : el.textContent));
    }
  };
  for (const th of header.querySelectorAll("th")) {
    styleCell(th, "columnHeaders", undefined, th.parentElement === header.rows[0] && th.cellIndex < nr);
    if (th.firstElementChild?.style.visibility === "hidden") th.style.paddingBlock = "0";
    th.style.fontWeight = "400";
  }
  for (const tr of table.querySelectorAll("tbody tr, tfoot tr")) {
    let index = 0;
    for (const td of tr.cells) {
      const label = !td.classList.contains("num");
      styleCell(td, label ? "rowHeaders" : "values", label ? rowPadding : valuePadding, false, tr.sectionRowIndex % 2 === 1);
      if (td.colSpan === 1 && size(widths[index])) {
        td.style.maxWidth = size(widths[index]);
        td.style.overflow = "hidden";
        td.style.textOverflow = "ellipsis";
        td.style.overflowWrap = "anywhere";
      }
      index += td.colSpan;
      if (fmt.hideValues && !label) td.textContent = "";
      if (fmt.hideRows && label) td.hidden = true;
    }
  }
  if (fmt.hideRows) for (const th of [...header.rows[0].cells].slice(0, nr)) th.hidden = true;
  pbiMatrixColors(v, fmt);
}
DRAW.matrix = drawMatrix;

/* ---------- slicer filters: single-field selection (v.selected), hierarchy levels (v.range.h.lv) ---------- */
function slicerFilters(u) {
  const gs = u.fields.groups || [];
  if (!gs[0]) return [];
  const h = u.range && u.range.h;
  if (h && gs.length >= 2) return Object.keys(h.lv).filter((k) => gs[k] && h.lv[k].length).map((k) => ({ table: gs[k].table, column: gs[k].column, values: h.lv[k] }));
  return u.selected && u.selected.length ? [{ table: gs[0].table, column: gs[0].column, values: u.selected }] : [];
}
/* fecha/hora relativa: ventana [inicio, fin) en ms (fechas tratadas como UTC sin zona). rel = {mode: last|next|this, n, unit: day|week|month|year|hour|minute} */
const SL_NONE = ["\u0000sin coincidencias"]; // valor inexistente: una ventana vacía filtra todo (una lista vacía significaría «sin filtro»)
const slMs = (x) => { const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(String(x)); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) : NaN; };
function slRelWin(rel, now) {
  const n = Math.max(0, Math.floor(+rel.n || 0)), D = 864e5, d = new Date(now), Y = d.getFullYear(), M = d.getMonth(), t = Date.UTC(Y, M, d.getDate());
  const pick = (cur, step) => (rel.mode === "this" ? [cur, step(cur, 1)] : rel.mode === "last" ? [step(cur, -n), cur] : [step(cur, 1), step(cur, n + 1)]); // [inicio, fin) con la unidad actual = [cur, step(cur,1))
  switch (rel.unit) {
    case "rweek": return pick(t, (c, k) => c + 7 * k * D); // periodos no calendario («Semanas», «Meses», «Años»): se cuentan desde hoy
    case "rmonth": return pick(t, (c, k) => { const q = new Date(c); return Date.UTC(q.getUTCFullYear(), q.getUTCMonth() + k, q.getUTCDate()); });
    case "ryear": return pick(t, (c, k) => { const q = new Date(c); return Date.UTC(q.getUTCFullYear() + k, q.getUTCMonth(), q.getUTCDate()); });
    case "week": { const ws = t - ((new Date(t).getUTCDay() + 6) % 7) * D; return pick(ws, (c, k) => c + 7 * k * D); }
    case "month": return pick(Date.UTC(Y, M, 1), (c, k) => { const q = new Date(c); return Date.UTC(q.getUTCFullYear(), q.getUTCMonth() + k, 1); });
    case "year": return pick(Date.UTC(Y, 0, 1), (c, k) => Date.UTC(new Date(c).getUTCFullYear() + k, 0, 1));
    case "hour": { const h = Date.UTC(Y, M, d.getDate(), d.getHours()); return pick(h, (c, k) => c + k * 36e5); }
    case "minute": { const m = Date.UTC(Y, M, d.getDate(), d.getHours(), d.getMinutes()); return pick(m, (c, k) => c + k * 6e4); }
    default: return pick(t, (c, k) => c + k * D);
  }
}
const slNow = () => (window.BINAM_NOW ? new Date(window.BINAM_NOW) : new Date());

/* estilos de fecha: Selector de fecha (Entre con dos calendarios), Anterior a, Posterior a, Fecha relativa, Hora relativa; cada uno filtra con los valores de la columna que caen en su ventana */
/* Fecha relativa medida en Desktop 2.160 (notes/41 §C): Rango = Último / Siguiente / Este; Duración numérica; Período = Días, Semanas, Semanas (calendario), Meses, Meses (calendario), Años, Años (calendario); por defecto «Último» y período «Seleccionar» (sin elegir).
   Claves: week / month / year = calendario (ventanas alineadas); rweek / rmonth / ryear = desde hoy. */
const SL_UNITS = { relDate: [["day", "Días"], ["rweek", "Semanas"], ["week", "Semanas (calendario)"], ["rmonth", "Meses"], ["month", "Meses (calendario)"], ["ryear", "Años"], ["year", "Años (calendario)"]], relTime: [["hour", "Horas"], ["minute", "Minutos"]] };
function drawSlicerDate(v, body, vals, style, st, commit) {
  const d10 = (x) => String(x).slice(0, 10), sorted = vals.filter((x) => x != null).map(String).sort(), lo = sorted.length ? d10(sorted[0]) : "", hi = sorted.length ? d10(sorted[sorted.length - 1]) : "";
  const pickIn = (a, b) => vals.filter((x) => { const k = slMs(x); return !isNaN(k) && k >= a && k < b; });
  const apply = (res, all) => { v.selected = all ? [] : res.length ? res : SL_NONE.slice(); saveReport(); refreshOthers(v); };
  const inp = (label, val, f) => h("input", { type: "date", class: "rb", "aria-label": label, value: val || "", onchange: (e) => f(e.target.value) });
  let ctl;
  if (style === "datepicker") {
    const rg = Array.isArray(v.range) ? v.range : [lo, hi];
    const go = (a, b) => { v.range = a === lo && b === hi ? null : [a, b]; apply(pickIn(slMs(a), slMs(b) + 864e5), !v.range); };
    /* Desktop 2.160: un campo de fecha nace como «Selector de fecha» = control deslizante «Entre» (dos tiradores sobre las fechas de los datos) con «No se han aplicado filtros» */
    const days = [...new Set(sorted.map(d10))], ix = (x) => Math.max(0, days.indexOf(d10(x))), i0 = ix(rg[0] || lo), i1 = days.length ? Math.max(i0, ix(rg[1] || hi) < 0 ? days.length - 1 : ix(rg[1] || hi)) : 0;

    const rng = (label, val, f) => h("input", { type: "range", class: "sl-rng", "aria-label": label, min: 0, max: Math.max(0, days.length - 1), step: 1, value: val, oninput: () => { from.value = days[Math.min(+r0.value, +r1.value)] || ""; to.value = days[Math.max(+r0.value, +r1.value)] || ""; }, onchange: () => { const a = Math.min(+r0.value, +r1.value), b = Math.max(+r0.value, +r1.value); go(days[a], days[b]); } });
    const r0 = rng(tr("Control deslizante: inicio"), i0), r1 = rng(tr("Control deslizante: fin"), i1);
    // como Desktop: las dos fechas encima y un solo carril con dos tiradores (notes/68 R140)
    const from = inp(tr("Desde"), rg[0], (x) => go(x || lo, rg[1] || hi)), to = inp(tr("Hasta"), rg[1], (x) => go(rg[0] || lo, x || hi));
    ctl = [h("div", { class: "slicer between", style: "width:100%" }, h("div", { class: "rbox" }, from, to), h("div", { class: "dual" }, h("div", { class: "rtrack" }), r0, r1))];
  } else if (style === "before" || style === "after") {
    const bf = style === "before", cur = (v.range && !Array.isArray(v.range) && v.range[style]) || "";
    ctl = [h("label", { class: "sl-l" }, bf ? tr("Anterior a") : tr("Posterior a")), inp(bf ? tr("Anterior a") : tr("Posterior a"), cur, (x) => { if (!x) { v.range = null; return apply([], true); } v.range = { [style]: x }; const k = slMs(x); apply(pickIn(bf ? -Infinity : k, bf ? k + 864e5 : Infinity)); })];
  } else {
    const rel = (v.range && !Array.isArray(v.range) && v.range.rel) || { mode: "last", n: 7, unit: "" }, un = [["", "Seleccionar"], ...SL_UNITS[style]];
    const set = (p) => { Object.assign(rel, p); v.range = { rel }; if (!rel.unit) return apply([], true); const w = slRelWin(rel, slNow()); apply(pickIn(w[0], w[1])); };
    const sel = (opts, val, label, f) => h("select", { class: "ps", "aria-label": label, onchange: (e) => f(e.target.value) }, opts.map(([k, n]) => h("option", { value: k, selected: k === val }, n)));
    ctl = [sel([["last", "Último"], ["next", "Siguiente"], ["this", "Este"]], rel.mode, "Modo", (x) => set({ mode: x })),
      rel.mode === "this" ? null : h("input", { type: "number", class: "pn", min: 0, "aria-label": tr("Número de unidades"), value: rel.n, onchange: (e) => set({ n: Math.max(0, Math.floor(+e.target.value || 0)) }) }),
      sel(un, un.some((u) => u[0] === rel.unit) ? rel.unit : "", "Unidad", (x) => set({ unit: x }))];  }
  body.append(h("div", { class: "slicer nolist sl-date " + style, style: st }, ctl));
  if (!isPbiSlicer(v) && ((v.selected || []).length || v.range)) body.append(clearLink(v));
}
/* lista y desplegable propios llevan siempre buscador («Cuadro de búsqueda» solo cambia su aspecto): filtra sobre todos los valores, no sobre los pintados */
const slSearch = (v, refill, force) => (force || fo(v, "slicer", "search") || !isPbiSlicer(v) ? h("input", { type: "search", class: fo(v, "slicer", "search") ? "sl-q" : "ix-ss", placeholder: tr("Buscar"), "aria-label": tr("Buscar en el segmentador"), value: v._q || "",
  onkeydown: (e) => e.stopPropagation(), oninput: (e) => { v._q = e.target.value; refill(e.target); } }) : null);
/* segmentador de jerarquía (2+ campos): Lista vertical o Menú desplegable con sangría escalonada (Desktop 2.159: 15 px) */
/* La lista de una segmentación desplegable se abre por encima del lienzo, no dentro del marco del visual (Desktop, notes/68 R87).
   Fuera del lienzo (impresión, miniaturas) no hay ventana: la lista queda en su sitio. */
const slClear = (v) => { v.selected = []; v.range = null; saveReport(); renderCanvas(); };
const clearLink = (v) => h("button", { class: "link", onclick: () => slClear(v) }, tr("Borrar selección"));
/* informe importado: goma en el encabezado, visible al pasar el ratón; sin enlace debajo (Desktop, notes/68 R63) */
function slicerEraser(v, header) {
  if (!(v.selected || []).length && !v.range) return;
  const icon = svg("svg", { width: 16, height: 16, viewBox: "0 0 16 16" }, svg("path", { d: "M2 10 10 2l4 4-8 8H5z M5 7l4 4 M6 14h8", stroke: "currentColor", fill: "none" }));
  header.append(h("button", { class: "link sl-erase", title: tr("Borrar selección"), "aria-label": tr("Borrar selección"), onclick: () => slClear(v) }, icon));
}
function slicerPop(v, box, list) { if (v._open) box.append(h("div", { class: "sl-list" }, list)); }
const slClose = (inside) => { for (const p of page()?.visuals || []) if (p._open && p.id !== inside) { p._open = false; redrawVisual(p); } };
document.addEventListener("mousedown", (e) => slClose(e.target.closest?.(".visual")?.dataset.id), true);
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && (page()?.visuals || []).some((v) => v._open)) { e.stopPropagation(); slClose(); } }, true);
// segmentadores: un año sin formato es «2025», no «2.025»
const slFmt = (x) => (Number.isInteger(x) && Math.abs(x) < 1e4 ? String(x) : fmt(x));
function drawSlicerHier(v, body, r, style) {
  const n = (v.fields.groups || []).length, rows = r.rows, indent = +fo(v, "slhier", "indent") || 0, lab = (x) => slFmt(x) || "(En blanco)";
  const st = `font-size:${fo(v, "slicer", "fontSize")}px;color:${fo(v, "slicer", "color")}`, nodes = new Set(((v.range && v.range.h && v.range.h.nodes) || []).map((p) => JSON.stringify(p)));
  v._exp = v._exp || new Set([...nodes].flatMap((k) => { const p = JSON.parse(k); return p.slice(1).map((_, i) => JSON.stringify(p.slice(0, i + 1))); })); // lo elegido se ve al abrir
  const trie = new Map(); // árbol valor → hijos, de TODAS las filas
  for (const t of rows) { let m = trie; for (let i = 0; i < n; i++) { if (!m.has(t[i])) m.set(t[i], new Map()); m = m.get(t[i]); } }
  const kids = (pre) => [...pre.reduce((m, x) => m.get(x), trie).keys()];
  const on = (p) => p.some((_, i) => nodes.has(JSON.stringify(p.slice(0, i + 1))));
  const save = () => {
    const list = [...nodes].map((k) => JSON.parse(k));
    if (!list.length) { v.selected = []; v.range = null; } else {
      const inc = rows.filter((t) => list.some((p) => p.every((x, i) => t[i] === x))), lv = {};
      for (let k = 0; k < n; k++) lv[k] = [...new Set(inc.map((t) => t[k]))];
      v.range = { h: { nodes: list, lv } }; v.selected = [...new Set(Object.values(lv).flat())];
    }
    saveReport(); refreshOthers(v);
  };
  let ctrl = false;
  const some = (p) => !on(p) && [...nodes].some((k) => { const q = JSON.parse(k); return q.length > p.length && p.every((x, i) => q[i] === x); });
  const only = isPbiSlicer(v) && pbiSetting(v, "selection", "singleSelect") !== false; // selección única salvo Ctrl; singleSelect=false acumula (aae85bd)
  const toggle = (p, c) => { const k = JSON.stringify(p); if (only && !ctrl) { const was = nodes.has(k) && nodes.size === 1; nodes.clear(); if (!was) nodes.add(k); return save(); } const at = p.findIndex((_, i) => nodes.has(JSON.stringify(p.slice(0, i + 1)))); // el nodo marcado que cubre a p (él mismo o un ancestro)
    for (const q of [...nodes]) { const n_ = JSON.parse(q); if (n_.length > p.length && p.every((x, i) => n_[i] === x)) nodes.delete(q); }
    if (c) nodes.add(k); else if (at >= 0) { // desmarcar un hijo de un padre marcado: quedan marcados sus hermanos
      nodes.delete(JSON.stringify(p.slice(0, at + 1)));
      for (let i = at + 1; i < p.length; i++) for (const x of kids(p.slice(0, i))) if (x !== p[i]) nodes.add(JSON.stringify([...p.slice(0, i), x]));
    }
    save(); };
  /* se buscan todos los niveles; `cap` limita solo las filas pintadas (y se avisa) */
  const cap = r.cap || Infinity;
  const tree = () => {
    const q = String(v._q || "").toLowerCase(), out = [];
    const match = (x) => lab(x).toLowerCase().includes(q), hit = (x, m) => match(x) || [...m].some(([y, c]) => hit(y, c));
    let count = 0, more = false;
    const walk = (m, pre, all) => {
      for (const [x, sub] of m) {
        if (q && !all && !hit(x, sub)) continue;
        if (count >= cap) { more = true; return; }
        count++;
        const depth = pre.length, p = [...pre, x], k = JSON.stringify(p), leaf = depth >= n - 1, below = !!q && [...sub].some(([y, c]) => hit(y, c)), open = below || v._exp.has(k);
        out.push(h("div", { class: "slh-row", "data-lv": depth, style: `padding-left:${depth * indent}px` },
          leaf ? h("span", { class: "slh-sp" }) : h("button", { class: "slh-car" + (open ? " open" : ""), "aria-label": open ? tr("Contraer {0}", lab(x)) : tr("Expandir {0}", lab(x)), "aria-expanded": open ? "true" : "false", onclick: () => { v._exp.has(k) ? v._exp.delete(k) : v._exp.add(k); redrawVisual(v); } }, ico("caret", 11)),
          h("label", { class: on(p) ? "on" : "" }, Object.assign(h("input", { type: "checkbox", checked: on(p), onclick: (e) => { ctrl = e.ctrlKey || e.metaKey; }, onchange: (e) => toggle(p, e.target.checked) }), { indeterminate: some(p) }), lab(x))));
        if (!leaf && open) walk(sub, p, all || (!!q && match(x)));
      }
    };
    walk(trie, [], false);
    if (more) out.push(h("p", { class: "muted sl-more", role: "status" }, tr("Demasiados valores: no se muestran todos. Usa la búsqueda o filtra los datos.")));
    return out;
  };
  const list = () => h("div", { class: "sl-items slh" }, tree());
  const search = (box) => slSearch(v, () => box.replaceChildren(...tree()), trie.size > cap || rows.length > cap);
  const cnt = (v.range && v.range.h ? v.range.h.nodes.length : 0);
  if (style === "dropdown") {
    const box = h("div", { class: "slicer dd nolist hier", style: st }, h("button", { class: "sl-dd", "aria-expanded": v._open ? "true" : "false", onclick: () => { v._open = !v._open; redrawVisual(v); } }, h("span", {}, cnt === 0 ? (isPbiSlicer(v) ? tr("Todas") : tr("Todo")) : cnt === 1 ? (isPbiSlicer(v) ? v.range.h.nodes[0].map((x, i) => `${lab(x)} (${v.fields.groups[i]?.column ?? ""})`).join(" + ") : lab(v.range.h.nodes[0][v.range.h.nodes[0].length - 1])) : isPbiSlicer(v) ? tr("Selección múltiple") : tr("{0} seleccionados", cnt)), ico(v._open ? "caretUp" : "caret", 12)));
    body.append(box); const items = list(); slicerPop(v, box, [search(items), items].filter(Boolean));
  }
  else { const items = list(); body.append(h("div", { class: "slicer nolist hier", style: st }, search(items), items)); }
  if (cnt && !isPbiSlicer(v)) body.append(clearLink(v));
}

/* ---------- segmentaciones importadas (notes/53 fila 7): encabezado y selección guardada tal como las deja el informe ---------- */
const isPbiSlicer = (v) => v.type === "slicer" && v.pbi?.visualType === "slicer";
/* encabezado: Desktop lo muestra por defecto con el nombre del campo; `header.show = false` lo quita y `header.text` lo renombra */
function pbiSlicerHeader(v, column) {
  if ((v.format?.slhdr?.show ?? pbiSetting(v, "header", "show")) === false) return null;
  if (v.pbi?.visualType === "advancedSlicerVisual" && (v.format?.slhdr?.show ?? pbiSetting(v, "header", "show")) !== true) return null; // la segmentación de botones no lleva encabezado
  const title = v.format?.slhdr?.text || pbiSetting(v, "header", "text") || column;
  if (!title) return null;
  const label = h("div", { class: "pbi-slicer-header" }, title);
  cardTextStyle(label, pbiProps(v, "header"));
  const size = v.format?.slhdr?.size ?? pbiFontPx(pbiSetting(v, "header", "textSize"));
  if (size) label.style.fontSize = size + "px";
  const color = v.format?.slhdr?.color ?? pbiSetting(v, "header", "fontColor");
  if (color) label.style.color = color;
  return label;
}
/* selección guardada (`general.filter`, condición In): columnas y filas de valores literales */
function pbiSavedSelection(v) {
  const cond = pbiProps(v, "general")?.filter?.filter?.Where?.[0]?.Condition?.In;
  if (!cond || !Array.isArray(cond.Expressions) || !Array.isArray(cond.Values)) return null;
  const props = cond.Expressions.map((e) => e?.Column?.Property);
  const rows = cond.Values.map((row) => row.map((c) => pbiLiteral({ expr: { Literal: c?.Literal } })));
  return props.every(Boolean) && rows.every((r) => r.every((x) => x !== undefined)) ? { props, rows } : null;
}
const pbiSlicerSummary = (sel) => sel.rows.map((r) => r.map((x, i) => (sel.props.length > 1 ? `${x} (${sel.props[i]})` : String(x))).join(" + ")).join(", ");
/* una segmentación de un solo campo nace con la selección que guardó el informe (Desktop la aplica al abrir) */
function pbiSlicerInit(p) {
  for (const v of p.visuals) {
    const gs = v.fields?.groups || [];
    if (!isPbiSlicer(v) || !gs.length || v.selInit) continue;
    v.selInit = true; // una sola vez: si después se borra la selección, no vuelve (notes/68 R88)
    if ((v.selected || []).length || v.range) continue;
    const sel = pbiSavedSelection(v);
    if (!sel || sel.props.length !== gs.length || sel.props.some((c, i) => c !== gs[i].column)) continue;
    if (gs.length === 1) v.selected = sel.rows.map((r) => r[0]);
    else { // jerarquía: cada fila guardada es un camino de nodos (misma forma que escribe drawSlicerHier)
      const lv = {}; gs.forEach((_, k) => { lv[k] = [...new Set(sel.rows.map((r) => r[k]))]; });
      v.range = { h: { nodes: sel.rows, lv } }; v.selected = [...new Set(Object.values(lv).flat())];
    }
  }
}
/* sin campos resolubles (p. ej. jerarquía de fechas): solo el encabezado y el cuadro con la selección guardada, sin inventar datos */
function drawSlicerShell(v, body) {
  if (!isPbiSlicer(v) || (v.fields.groups || []).length) return false;
  const sel = pbiSavedSelection(v), title = pbiSlicerHeader(v, null);
  if (!sel && !title) return false;
  body.classList.add("pbi-slicer-vb");
  if (title) body.append(title);
  body.append(h("div", { class: "slicer dd nolist", style: "font-size:12px" }, h("button", { class: "sl-dd", disabled: true }, h("span", {}, sel ? pbiSlicerSummary(sel) : tr("Todas")), ico("caret", 12))));
  return true;
}

/* ---------- slicer: list, dropdown, tiles, between (range for numbers and dates) ---------- */
async function drawSlicer(v, body, r, token) {
  const g = v.fields.groups[0], ty = colType(g.table, g.column), sel = new Set(v.selected || []);
  let vals = r.rows.map((x) => x[0]);
  const ng = v.fields.groups.length, hasLabel = !!v.fields.label?.length, byVal = new Map(r.rows.map((x) => [x[0], x.slice(ng)]));
  const highlight = (x) => (hasLabel && byVal.has(x) ? fv(v, byVal.get(x)[0], r.columns[ng]) : null);
  const tipText = (x) => (byVal.get(x) || []).slice(hasLabel ? 1 : 0).map((e, i) => `${r.columns[ng + (hasLabel ? 1 : 0) + i]}: ${fv(v, e, r.columns[ng + (hasLabel ? 1 : 0) + i])}`).join("\n");
  let style = fo(v, "slicer", "style");
  if (isPbiSlicer(v)) body.classList.add("pbi-slicer-vb");
  if (v.pbi?.visualType && fluentReport()) body.classList.add("pbi-fluent");
  const imported = isPbiSlicer(v) ? pbiSlicerHeader(v, v.fields.groups.map((x) => x.column).join(", ")) : null;
  if (imported) { body.append(imported); slicerEraser(v, imported); }
  else if (!isPbiSlicer(v) && fo(v, "slhdr", "show")) {
    const label = h("div", { class: "pbi-slicer-header" }, fo(v, "slhdr", "text") || g.column);
    label.style.fontSize = fo(v, "slhdr", "size") + "px";
    label.style.color = fo(v, "slhdr", "color");
    body.append(label);
  }
  if ((v.fields.groups || []).length >= 2) return drawSlicerHier(v, body, r, style === "dropdown" ? "dropdown" : "list");
  if (ty === "date" && !v.format?.slicer?.style && pbiFormat(v, "slicer", "style") === undefined) {
    // Los segmentadores de fecha sin un modo guardado nacen como Selector de fecha.
    v.format.slicer = { ...v.format.slicer, style: (style = "datepicker") };
  }
  if (ty !== "date" && ["before", "after", "relDate", "relTime", "datepicker"].includes(style)) style = "list";
  if ((style === "between" || style === "slider") && ty !== "number" && (style === "slider" || ty !== "date")) style = "list";
  v._names = [];
  const fs = fo(v, "slicer", "fontSize"), col = fo(v, "slicer", "color"), st = `font-size:${fs}px;color:${col}`;
  const commit = (arr) => { v.selected = arr; saveReport(); refreshOthers(v); };
  const toggle = (x, on) => { const s = new Set(single ? [] : v.selected || []); on ? s.add(x) : s.delete(x); commit([...s]); };
  const dateFmt = ty === "date" && isPbiSlicer(v) && (modelFmtString(g.column, g) || "Long Date"); // «miércoles, 05 de marzo de 2025», no el valor crudo
  const numberFmt = ty === "number" && isPbiSlicer(v) && (modelFmtString(g.column, g) ||
    (S.model.meta?.cols?.[`${g.table}[${g.column}]`]?.dtype === "decimal" ? "#,##0.00" : null));
  const lab = (x) => (dateFmt ? isoLabel(x, dateFmt) : null) ?? (typeof x === "number" && numberFmt ? PBIFMT.format(x, numberFmt, visualCulture()) : slFmt(x) || "(En blanco)"), qf = (x) => !v._q || lab(x).toLowerCase().includes(String(v._q).toLowerCase()), single = !!fo(v, "slicer", "single");
  const cap = r.cap || vals.length, more = (n) => (n > cap ? h("p", { class: "muted sl-more", role: "status" }, tr("Demasiados valores: no se muestran todos. Usa la búsqueda o filtra los datos.")) : null);
  const searchBox = (refill) => slSearch(v, refill);
  const items = () => [fo(v, "slicer", "selectAll") ? h("label", { class: "all" }, h("input", { type: "checkbox", checked: sel.size === vals.length && vals.length > 0, onchange: (e) => commit(e.target.checked ? [...vals] : []) }), tr("Seleccionar todo")) : null,
    ...vals.filter(qf).slice(0, cap).map((x) => h("label", {
      class: sel.has(x) ? "on" : "",
      onclick: (e) => {
        if (isPbiSlicer(v)) {
          if (pbiSetting(v, "selection", "singleSelect") === false) return; // acumula sin Ctrl: el clic alterna la casilla
          if (e.ctrlKey || e.metaKey) return;
          commit(sel.size === 1 && sel.has(x) ? [] : [x]);
          e.preventDefault();
          return;
        }
        if (e.target.matches("input") || e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        commit(sel.size === 1 && sel.has(x) ? [] : [x]);
      },
    }, h("input", { type: single ? "radio" : "checkbox", checked: sel.has(x), onchange: (e) => toggle(x, e.target.checked) }), h("span", { class: "sl-t", title: tipText(x) || lab(x) }, lab(x)))), more(vals.filter(qf).length)].filter(Boolean);
  if (["datepicker", "before", "after", "relDate", "relTime"].includes(style)) drawSlicerDate(v, body, vals, style, st, commit);
  else if (style === "dropdown") {
    const summary = sel.size === 0 ? (isPbiSlicer(v) ? tr("Todas") : tr("Todo")) : sel.size === 1 ? lab([...sel][0]) : isPbiSlicer(v) ? tr("Selección múltiple") : tr("{0} seleccionados", sel.size);
    const box = h("div", { class: "slicer dd", style: st }, h("button", { class: "sl-dd", "aria-expanded": v._open ? "true" : "false", onclick: () => { v._open = !v._open; redrawVisual(v); } }, h("span", {}, summary), ico(v._open ? "caretUp" : "caret", 12)));
    const sb = searchBox((inp) => { while (inp.nextSibling) inp.nextSibling.remove(); inp.parentNode.append(...items()); });
    body.append(box); slicerPop(v, box, [sb, ...items()].filter(Boolean));
  } else if (style === "tiles") {
    const advanced = v.pbi?.visualType === "advancedSlicerVisual";
    const tiles = vals.slice(0, cap).map((x) => {
      const on = sel.has(x);
      const tile = h("button", { type: "button", class: "tile" + (on ? " on" : ""), "aria-pressed": String(on), onclick: () => toggle(x, !on) }, lab(x));
      if (tipText(x)) tile.title = tipText(x);
      if (advanced) EL.styleTile(v, tile, on ? "selected" : "default",
        { color: v.format?.slicer?.color ?? (on && !pbiSetting(v, "text", "fontColor", false, "selected") ? "#ffffff" : undefined),
          fill: on && !pbiSetting(v, "fill", "fillColor", false, "selected") ? (fluentReport() ? `color-mix(in srgb, ${color(v, 0, "")} 62%, black)` : "var(--accent)") : undefined });
      if (advanced) EL.applyCustomFill(v, tile, on ? "selected" : "default");
      if (highlight(x) != null) tile.append(h("small", { class: "tile-hl", style: "display:block;font-weight:600" }, highlight(x)));
      return tile;
    });
    body.append(h("div", { class: "slicer tiles" + (advanced ? " pbi-advanced-slicer" : ""), style: st }, tiles, more(vals.length)));
    if (advanced && pbiSetting(v, "image", "show") !== false) {
      const props = pbiProps(v, "image"), prop = props?.image ?? props?.imageUrl;
      if (prop) {
        const spec = EL.imageSpec(prop.expr), src = EL.reportImage(prop);
        const rows = spec ? await visualFormatRows(v, [spec]) : null;
        if (token !== S.tick) return;
        tiles.forEach((tile, i) => {
          const raw = rows?.get(JSON.stringify([vals[i]]))?.[0] ?? src, img = EL.dataImage(raw, "pbi-tile-data-image") || EL.remoteImage(raw, "pbi-tile-data-image");
          if (img) {
            EL.styleReportImage(img, props);
            tile.classList.add("has-data-image");
            if (pbiLiteral(props.position) === "Bottom") tile.append(img); else tile.prepend(img);
          }
        });
      }
    }
  } else if (style === "between") {
    vals = vals.filter((x) => ty === "number" ? Number.isFinite(x) : typeof x === "string" && /^\d{4}-\d{2}-\d{2}/.test(x))
      .sort(ty === "number" ? (a, b) => a - b : undefined);
    const n = vals.length;
    if (n < 2) { body.append(h("p", { class: "muted" }, tr("No hay un intervalo que elegir."))); return; }
    const idx = (x, d) => { const i = vals.indexOf(x); return i < 0 ? d : i; };
    let i0 = v.range ? idx(v.range[0], 0) : 0, i1 = v.range ? idx(v.range[1], n - 1) : n - 1;
    const kind = ty === "date" ? "date" : "number", inputValue = (x) => kind === "date" ? x.slice(0, 10) : x;
    const a = h("input", { type: kind, step: kind === "number" ? "any" : null, class: "rb", "aria-label": tr("Desde") });
    const b = h("input", { type: kind, step: kind === "number" ? "any" : null, class: "rb", "aria-label": tr("Hasta") });
    const r0 = h("input", { type: "range", min: 0, max: n - 1, value: i0, "aria-label": tr("Inicio del intervalo") }), r1 = h("input", { type: "range", min: 0, max: n - 1, value: i1, "aria-label": tr("Fin del intervalo") });
    const paint = () => { a.value = inputValue(vals[i0]); b.value = inputValue(vals[i1]); fill.style.left = (i0 / (n - 1)) * 100 + "%"; fill.style.right = (1 - i1 / (n - 1)) * 100 + "%"; };
    const save = () => { v.range = [vals[i0], vals[i1]]; commit(i0 === 0 && i1 === n - 1 ? [] : vals.slice(i0, i1 + 1)); };
    const fill = h("div", { class: "rfill" });
    r0.oninput = () => { i0 = Math.min(+r0.value, i1); r0.value = i0; paint(); };
    r1.oninput = () => { i1 = Math.max(+r1.value, i0); r1.value = i1; paint(); };
    r0.onchange = r1.onchange = save;
    const typed = (isLo) => (e) => { if (!e.target.value) return paint(); const x = kind === "number" ? +e.target.value : e.target.value; let j = isLo ? vals.findIndex((y) => inputValue(y) >= x) : vals.map((y) => inputValue(y) <= x).lastIndexOf(true); if (j < 0) j = isLo ? n - 1 : 0; if (isLo) i0 = Math.min(j, i1); else i1 = Math.max(j, i0); r0.value = i0; r1.value = i1; paint(); save(); };
    a.onchange = typed(true); b.onchange = typed(false);
    paint();
    body.append(h("div", { class: "slicer between", style: st }, h("div", { class: "rbox" }, a, b), h("div", { class: "dual" }, h("div", { class: "rtrack" }, fill), r0, r1)));
  } else if (style === "slider") {
    // un solo valor (segmentador de un parámetro de intervalo numérico): arrastrar el control selecciona ese valor
    const n = vals.length, cur = v.selected && v.selected.length ? vals.indexOf(v.selected[0]) : 0, i0 = cur < 0 ? 0 : cur;
    if (!n) { body.append(h("p", { class: "muted" }, tr("No hay valores."))); return; }
    const out = h("span", { class: "sl-val" }, lab(vals[i0])), r0 = h("input", { type: "range", class: "sl-one", min: 0, max: Math.max(0, n - 1), value: i0, "aria-label": tr("Valor del segmentador") });
    r0.oninput = () => { out.textContent = lab(vals[+r0.value]); };
    r0.onchange = () => commit([vals[+r0.value]]);
    body.append(h("div", { class: "slicer slider", style: st }, h("div", { class: "rbox" }, out), r0));
  } else if (style === "input") {
    const dl = "dl" + String(v.id).replace(/\W/g, ""), inp = h("input", { type: "text", class: "sl-in", list: dl, placeholder: tr("Escribe un valor"), "aria-label": tr("Valor del segmentador"), value: sel.size === 1 ? lab([...sel][0]) : "" });
    inp.onchange = () => { const t = inp.value.trim().toLowerCase(), hit = vals.find((x) => lab(x).toLowerCase() === t); commit(!t ? [] : hit !== undefined ? [hit] : vals.filter((x) => lab(x).toLowerCase().includes(t))); };
    body.append(h("div", { class: "slicer input", style: st }, inp, h("datalist", { id: dl }, vals.slice(0, cap).map((x) => h("option", { value: lab(x) })))));
  } else {
    const list = h("div", { class: "sl-items" + (fo(v, "slicer", "orient") === "h" ? " hz" : "") }, items());
    const sb = searchBox(() => list.replaceChildren(...items()));
    body.append(h("div", { class: "slicer", style: st }, sb, list));
  }
  if (!isPbiSlicer(v) && v.pbi?.visualType !== "advancedSlicerVisual" && sel.size) body.append(clearLink(v)); // Desktop no lo pone bajo los botones
}
DRAW.slicer = drawSlicer;

