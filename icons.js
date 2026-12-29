"use strict";
/* Binam Data icons: original inline SVG glyphs on a 24x24 grid (no external assets). Classes: a blue, b amber, c green, fa/fb/fc filled, fk ink fill. */

const ICON = {
  // title bar and generic
  save: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>',
  undo: '<path d="M8 5 4 9l4 4"/><path d="M4 9h9a6 6 0 0 1 0 12h-3"/>',
  redo: '<path d="m16 5 4 4-4 4"/><path d="M20 9h-9a6 6 0 0 0 0 12h3"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8"/>',
  user: '<circle cx="12" cy="9" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/>',
  caret: '<path d="m7 10 5 5 5-5"/>',
  more: '<circle cx="6" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="18" cy="12" r="1.6"/>',
  caretUp: '<path d="m7 14 5-5 5 5"/>',
  chevR: '<path d="m9 6 6 6-6 6"/>',
  dblR: '<path d="m6 6 6 6-6 6M13 6l6 6-6 6"/>',
  dblL: '<path d="m18 6-6 6 6 6M11 6l-6 6 6 6"/>',
  search: '<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  // ribbon
  paste: '<rect x="5" y="5" width="14" height="16" rx="1.5"/><path class="a" d="M9 5V3h6v2"/><path d="M8 11h8M8 15h8"/>',
  cut: '<circle cx="7" cy="17" r="2.5"/><circle cx="17" cy="17" r="2.5"/><path d="M8.5 15 17 4M15.5 15 7 4"/>',
  copy: '<rect x="8" y="8" width="11" height="12" rx="1.5"/><path d="M5 16V5a1 1 0 0 1 1-1h9"/>',
  brush: '<rect x="4" y="3" width="13" height="5" rx="1"/><path d="M17 5.5h3v5H11v3"/><rect class="b" x="9" y="13.5" width="4" height="7" rx="1"/>',
  db: '<ellipse class="a" cx="12" cy="6" rx="7" ry="3"/><path class="a" d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6"/><path class="a" d="M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3"/>',
  excel: '<rect class="c" x="4" y="4" width="16" height="16" rx="1.5"/><path class="c" d="m9 9 6 6M15 9l-6 6"/>',
  export: '<path d="M12 15V4M8 8l4-4 4 4M5 13v7h14v-7"/>',
  spot: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/><circle cx="12" cy="12" r="3"/>',
  sort: '<path d="M8 4v16M4.5 16.500 8 20l3.500-3.500M13 6h7M13 11h5M13 16h3"/>',
  answer: '<path d="M4 5h16v11H11l-4 4v-4H4z"/><path d="m9 10.500 2 2 4-4"/>',
  table: '<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M3 9h18M3 14h18M9 4v16M15 4v16"/>',
  enter: '<rect x="3" y="4" width="14" height="14" rx="1"/><path d="M3 9h14M3 13.5h14M8 4v14"/><path class="b" d="m13 21 7-7 2 2-7 7-3 1z"/>',
  recent: '<circle cx="12" cy="12" r="8.5"/><path class="a" d="M12 7v5l3 2"/>',
  transform: '<rect x="3" y="4" width="14" height="14" rx="1"/><path d="M3 9h14M3 13.5h14M8 4v14"/><path class="b" d="m13 21 7-7 2 2-7 7-3 1z"/>',
  refresh: '<path class="c" d="M19 9a8 8 0 0 0-14-1M5 15a8 8 0 0 0 14 1"/><path class="c" d="M19 3v6h-6M5 21v-6h6"/>',
  newvisual: '<path d="M4 20V11h4v9zM10 20V5h4v15z"/><path class="c" d="M18 13v7M14.5 16.5h7"/>',
  textbox: '<rect class="a" x="3" y="5" width="18" height="14" rx="1"/><path d="m8.5 16 3.5-8 3.5 8M9.7 13.5h4.6"/>',
  morevisuals: '<path d="M4 20V11h4v9zM10 20V6h4v14z"/><path class="a" d="m17 11 3 3-3 3"/>',
  calc: '<rect x="5" y="3" width="14" height="18" rx="1.5"/><path class="a" d="M8 6.5h8v3H8z"/><path d="M8.5 13.5h.01M12 13.5h.01M15.5 13.5h.01M8.5 17h.01M12 17h.01M15.5 17h.01" stroke-width="2.2"/>',
  bolt: '<path class="b" d="M13 3 5 14h6l-1 7 8-11h-6z"/>',
  publish: '<path d="M7 18a4 4 0 0 1-.5-8A6 6 0 0 1 18 9a4.5 4.5 0 0 1 0 9"/><path class="a" d="M12 21v-8M9 15l3-3 3 3"/>',
  newcol: '<rect x="3" y="4" width="14" height="16" rx="1"/><path d="M3 9h14M10 4v16"/><path class="c" d="M20 8v7M16.5 11.5h7"/>',
  newtable: '<rect x="3" y="4" width="14" height="14" rx="1"/><path d="M3 9h14M3 13.5h14M8 4v14"/><path class="c" d="M20 15v7M16.5 18.5h7"/>',
  relations: '<rect x="3" y="4" width="7" height="6" rx="1"/><rect x="14" y="14" width="7" height="6" rx="1"/><path class="a" d="M10 7h4a2 2 0 0 1 2 2v5"/>',
  fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/><rect class="a" x="8" y="8" width="8" height="8"/>',
  grid: '<path d="M4 4h16v16H4zM4 9.3h16M4 14.7h16M9.3 4v16M14.7 4v16"/>',
  panes: '<rect x="3" y="4" width="18" height="16" rx="1"/><path class="a" d="M15 4v16M9.5 4v16"/>',
  filter: '<path d="M4 5h16l-6 8v6l-4-2v-4z"/>',
  info: '<circle cx="12" cy="12" r="9"/><path class="a" d="M12 11v6M12 7.5v.01" stroke-width="2"/>',
  newpage: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/><path class="c" d="M12 11v6M9 14h6"/>',
  trash: '<path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13"/><path class="a" d="M10 11v6M14 11v6"/>',
  palette: '<path d="M12 3a9 9 0 1 0 0 18c1.5 0 2-1 1.5-2-.6-1.2 0-2.5 1.5-2.5H17a4 4 0 0 0 4-4c0-5-4-9.5-9-9.5z"/><path class="b" d="M8 11h.01M12 8h.01M16 10h.01" stroke-width="2.2"/>',
  gauge: '<path d="M4 17a8 8 0 1 1 16 0"/><path class="b" d="m12 17 4-6"/>',
  image: '<rect x="3" y="5" width="18" height="14" rx="1"/><path class="a" d="m4 17 5-5 4 4 3-3 4 4"/><circle cx="16" cy="9" r="1.5"/>',
  shapes: '<rect x="3" y="11" width="9" height="9" rx="1"/><circle class="a" cx="16" cy="8" r="5"/>',
  button: '<rect x="3" y="7" width="18" height="10" rx="5"/><path class="a" d="M8 12h8"/>',
  folder: '<path d="M3 6h6l2 2h10v11H3z"/>',
  share: '<path d="M12 15V4M8 8l4-4 4 4"/><path d="M5 12v8h14v-8"/>',
  // left navigation
  report: '<path d="M5 20V11h3.5v9M10.3 20V5h3.5v15M15.5 20v-6H19v6"/>',
  model: '<rect x="3" y="4" width="7" height="5" rx="1"/><rect x="14" y="4" width="7" height="5" rx="1"/><rect x="8.5" y="15" width="7" height="5" rx="1"/><path d="M6.5 9v3h11V9M12 12v3"/>',
  dax: '<path d="M6 3h9l4 4v14H6z"/><text x="12.5" y="16" text-anchor="middle" class="fk" font-size="6.5" font-weight="700" font-family="Segoe UI,sans-serif">DAX</text>',
  tmdl: '<path d="M6 3h9l4 4v14H6z"/><text x="12.5" y="16" text-anchor="middle" class="fk" font-size="5" font-weight="700" font-family="Segoe UI,sans-serif">TMDL</text>',
  // field list
  calccol: '<path d="M10 20H4V4h15v6M4 9h15M10 4v16"/><path class="c" d="M21 13h-7l3.5 4-3.5 4h7"/>',
  calctable: '<path d="M10 19H4V4h16v6M4 9h16M9 9v10"/><path class="c" d="M12 12h9v9h-9zM14 15h5M14 18h1M18 18h1"/>',
  sigma: '<path d="M17 5H7l6 7-6 7h10"/>',
  abc: '<text x="12" y="16" text-anchor="middle" class="fk" font-size="10" font-weight="600" font-family="Segoe UI,sans-serif">Aa</text>',
  cal: '<rect x="4" y="5" width="16" height="15" rx="1"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  // visual types
  bar: '<rect class="fa" x="5" y="5" width="12" height="3.2"/><rect class="fa" x="5" y="10.4" width="8" height="3.2"/><rect class="fa" x="5" y="15.8" width="14" height="3.2"/>',
  column: '<rect class="fa" x="5" y="11" width="3.6" height="8"/><rect class="fa" x="10.2" y="5" width="3.6" height="14"/><rect class="fa" x="15.4" y="9" width="3.6" height="10"/>',
  stackcol: '<rect class="fa" x="5" y="12" width="4" height="7"/><rect class="fb" x="5" y="7" width="4" height="5"/><rect class="fa" x="10" y="9" width="4" height="10"/><rect class="fb" x="10" y="4" width="4" height="5"/><rect class="fa" x="15" y="13" width="4" height="6"/><rect class="fb" x="15" y="10" width="4" height="3"/>',
  line: '<path class="a" d="M4 17 9 11l4 3 7-8" stroke-width="2"/><path d="M4 20h16"/>',
  area: '<path class="fa" opacity=".35" d="M4 19v-7l5-4 4 3 7-5v13z"/><path class="a" d="M4 12l5-4 4 3 7-5" stroke-width="2"/>',
  donut: '<circle class="a" cx="12" cy="12" r="7" stroke-width="4"/><circle class="b" cx="12" cy="12" r="7" stroke-width="4" stroke-dasharray="13 44"/>',
  scatter: '<path d="M4 4v16h16"/><circle class="fa" cx="8" cy="15" r="2"/><circle class="fb" cx="12" cy="9" r="2.4"/><circle class="fc" cx="17" cy="13" r="1.8"/>',
  matrix: '<rect x="3" y="4" width="18" height="16"/><path class="fa" opacity=".3" d="M3 4h18v5H3z"/><path d="M3 9h18M3 14.5h18M9 4v16"/>',
  tablevis: '<rect x="3" y="4" width="18" height="16"/><path class="fa" opacity=".3" d="M3 4h18v5H3z"/><path d="M3 9h18M3 14.5h18M12 9v11"/>',
  card: '<rect x="3" y="6" width="18" height="12" rx="1.5"/><text x="12" y="15" text-anchor="middle" class="fk" font-size="7.5" font-weight="700" font-family="Segoe UI,sans-serif">123</text>',
  slicer: '<rect x="4" y="4" width="16" height="16" rx="1.5"/><path class="a" d="M7 9h2M12 9h5M7 13h2M12 13h5M7 17h2M12 17h5"/>',
  combo: '<rect class="fa" x="5" y="12" width="3.4" height="7"/><rect class="fa" x="10.3" y="9" width="3.4" height="10"/><rect class="fa" x="15.6" y="13" width="3.4" height="6"/><path class="b" d="m5 8 6-3 4 3 4-4" stroke-width="1.8"/>',
  waterfall: '<rect class="fa" x="4" y="6" width="3.6" height="13"/><rect class="fc" x="9" y="6" width="3.6" height="5"/><rect class="fb" x="14" y="11" width="3.6" height="4"/><rect class="fa" x="19" y="9" width="2" height="10" opacity=".5"/>',
  funnel: '<path class="fa" d="M4 5h16v3H4zM6 10h12v3H6zM9 15h6v4H9z" opacity=".8"/>',
  treemap: '<rect class="a" x="3" y="4" width="11" height="16"/><rect class="b" x="14" y="4" width="7" height="8"/><rect class="c" x="14" y="12" width="7" height="8"/>',
  pie: '<circle class="a" cx="12" cy="12" r="8"/><path class="b" d="M12 12V4a8 8 0 0 1 8 8z" fill="#f2c811" stroke="none"/>',
  kpi: '<rect x="3" y="5" width="18" height="14" rx="1.5"/><path class="c" d="m6 15 4-4 3 2 5-5"/>',

  stackbar: '<rect class="fa" x="5" y="5" width="8" height="3.2"/><rect class="fb" x="13" y="5" width="5" height="3.2"/><rect class="fa" x="5" y="10.4" width="5" height="3.2"/><rect class="fb" x="10" y="10.4" width="8" height="3.2"/><rect class="fa" x="5" y="15.8" width="10" height="3.2"/><rect class="fb" x="15" y="15.8" width="4" height="3.2"/>',
  pctbar: '<rect class="fa" x="4" y="5" width="9" height="3.2"/><rect class="fb" x="13" y="5" width="7" height="3.2"/><rect class="fa" x="4" y="10.4" width="6" height="3.2"/><rect class="fb" x="10" y="10.4" width="10" height="3.2"/><rect class="fa" x="4" y="15.8" width="12" height="3.2"/><rect class="fb" x="16" y="15.8" width="4" height="3.2"/>',
  pctcol: '<rect class="fa" x="4" y="11" width="4" height="8"/><rect class="fb" x="4" y="4" width="4" height="7"/><rect class="fa" x="10" y="8" width="4" height="11"/><rect class="fb" x="10" y="4" width="4" height="4"/><rect class="fa" x="16" y="13" width="4" height="6"/><rect class="fb" x="16" y="4" width="4" height="9"/>',
  stackarea: '<path class="fa" opacity=".4" d="M4 19v-6l5-3 4 2 7-4v11z"/><path class="fb" opacity=".6" d="M4 19v-3l5-2 4 2 7-3v6z"/><path class="a" d="M4 10l5-3 4 2 7-4" stroke-width="1.6"/>',
  combostack: '<rect class="fa" x="5" y="13" width="3.6" height="6"/><rect class="fb" x="5" y="9" width="3.6" height="4"/><rect class="fa" x="10.2" y="11" width="3.6" height="8"/><rect class="fb" x="10.2" y="7" width="3.6" height="4"/><rect class="fa" x="15.4" y="14" width="3.6" height="5"/><rect class="fb" x="15.4" y="11" width="3.6" height="3"/><path class="c" d="m5 6 6-2 4 3 4-3" stroke-width="1.8"/>',
  ribbon: '<rect class="fa" x="4" y="13" width="3" height="6"/><rect class="fb" x="4" y="7" width="3" height="6"/><rect class="fa" x="10.5" y="9" width="3" height="10"/><rect class="fb" x="10.5" y="5" width="3" height="4"/><rect class="fa" x="17" y="7" width="3" height="12"/><rect class="fb" x="17" y="4" width="3" height="3"/><path class="fa" opacity=".4" d="M7 13c2 0 1.5-4 3.5-4v10c-2 0-1.5-6-3.5-6z"/>',
  multicard: '<rect x="3" y="4" width="18" height="6" rx="1"/><rect x="3" y="14" width="18" height="6" rx="1"/><path class="a" d="M6 7h5M6 17h5"/>',
  filledmap: '<path d="M4 7l5-2 6 2 5-2v12l-5 2-6-2-5 2z"/><path class="fa" opacity=".35" d="M9 5l6 2v12l-6-2z"/>',
  shapemap: '<path d="M5 8l4-4 6 2 4 5-3 7-6 1-5-5z"/><path class="a" d="M9 4v6l6 2"/>',
  azuremap: '<path d="M12 3l5 9-5 9-5-9z"/><path class="a" d="M12 3v18M7 12h10"/>',
  rvis: '<text x="12" y="18" text-anchor="middle" class="fa" font-size="17" font-weight="700" font-family="Segoe UI,sans-serif">R</text>',
  pyvis: '<text x="12" y="17" text-anchor="middle" class="fa" font-size="12" font-weight="700" font-family="Segoe UI,sans-serif">Py</text>',
  keyinf: '<path d="M4 6h5M4 12h5M4 18h5"/><circle class="a" cx="14" cy="6" r="1.8"/><circle class="a" cx="14" cy="12" r="1.8"/><circle class="a" cx="14" cy="18" r="1.8"/><path class="a" d="M16 6h4M16 12h4M16 18h4"/>',
  decomp: '<rect x="3" y="9" width="5" height="6" rx="1"/><rect x="14" y="4" width="6" height="4" rx="1"/><rect x="14" y="16" width="6" height="4" rx="1"/><path class="a" d="M8 12h3V6h3M11 12v6h3"/>',
  qa: '<path d="M4 5h16v11H11l-4 4v-4H4z"/><path class="a" d="M10 9.5a2 2 0 1 1 3 1.7c-.7.4-1 .8-1 1.5M12 14.5v.01"/>',
  smart: '<path d="M5 4h14v16H5z"/><path class="a" d="M8 8h8M8 12h8M8 16h5"/>',
  paginated: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/><path class="a" d="M9 12h6M9 16h6"/>',
  map: '<path d="M12 21s-6-5.5-6-10a6 6 0 0 1 12 0c0 4.5-6 10-6 10z"/><circle class="a" cx="12" cy="11" r="2.2"/>',
  // ribbon (Desktop parity)
  indent: '<path d="M4 5h16M4 19h16M12 9h8M12 14h8"/><path class="a" d="m4 9 4 3-4 3z"/>',
  comment: '<path d="M4 5h16M4 10h8M4 15h8M4 20h16"/><path class="c" d="m14 9 6 6M20 9l-6 6"/>',
  abbox: '<rect x="3" y="6" width="18" height="12" rx="1"/><path class="a" d="M8 9v6M16 9v6"/><path d="M10 12h4"/>',
  book: '<path d="M6 3h12v18H6z"/><path class="a" d="M6 17h12M10 8h4"/>',
  video: '<rect x="3" y="5" width="14" height="14" rx="1"/><path class="a" d="m17 10 4-2v8l-4-2"/>',
  learn: '<path d="m2 9 10-5 10 5-10 5z"/><path class="a" d="M6 11.5V16c3 2.5 9 2.5 12 0v-4.5M22 9v6"/>',
  help: '<circle class="a" cx="12" cy="12" r="9"/><path class="a" d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7M12 17v.01"/>',
  blog: '<rect x="4" y="3" width="16" height="18" rx="1"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  people: '<circle cx="8" cy="8" r="2.5"/><circle cx="16" cy="8" r="2.5"/><circle cx="12" cy="13" r="2.5"/><path d="M3 19a5 5 0 0 1 5-4M21 19a5 5 0 0 0-5-4M7 21a5 5 0 0 1 10 0"/>',
  code: '<path class="a" d="m9 7-5 5 5 5M15 7l5 5-5 5M13.5 5l-3 14"/>',
  idea: '<path d="M4 4h14v10H11l-4 4v-4H4z"/><circle class="b" cx="18" cy="16" r="3.5"/>',
  tools: '<rect x="3" y="8" width="18" height="12" rx="1"/><path d="M9 8V5h6v3M3 13h18"/><path class="a" d="M12 11v4"/>',
  samples: '<rect x="4" y="3" width="10" height="16" rx="1"/><path class="a" d="M7 15v-4M10 15V8M13 15v-2"/><path d="M14 8h6v13H8"/>',
  consult: '<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0"/><circle class="a" cx="17" cy="8" r="2"/><path class="a" d="M17 14a5 5 0 0 1 4 5"/>',
  pause: '<rect x="4" y="9" width="4" height="11"/><rect x="10" y="4" width="4" height="16"/><path class="a" d="M17 7v10M21 7v10"/>',
  powerapps: '<path class="a" d="m12 3 8 8-8 8-8-8z"/><path class="a" d="m12 8 3 3-3 3-3-3z"/>',
  automate: '<path class="a" d="M4 6h8l8 6-8 6H4l8-6z"/>',
  spark: '<path d="M3 18 9 11l4 4 8-9"/><path class="a" d="M3 21h18"/>',
  narrative: '<path d="M5 3h10l4 4v14H5z"/><path class="a" d="M8 9h8M8 13h8M8 17h5"/>',
  hierarchy: '<rect class="a" x="3" y="9" width="6" height="6" rx="1"/><rect class="a" x="15" y="3" width="6" height="5" rx="1"/><rect class="a" x="15" y="16" width="6" height="5" rx="1"/><path d="M9 12h3V5.5h3M12 12v7h3"/>',
  mobile: '<rect x="8" y="3" width="8" height="18" rx="1.5"/><path d="M11 18h2"/>',
  bookmark: '<path d="M7 3h10v18l-5-4-5 4z"/>',
  selection: '<rect class="b" x="8" y="3" width="13" height="10" rx="1"/><path d="m4 9 5 12 2-5 5-1z"/>',
  syncslicer: '<path class="c" d="M5 9a7 7 0 0 1 12-2M19 15a7 7 0 0 1-12 2"/><path d="M4 18h8l-3-4M20 6h-8l3 4"/>',
  perf: '<rect x="4" y="3" width="10" height="16" rx="1"/><path d="M7 8h4M7 12h4"/><circle class="a" cx="17" cy="16" r="5"/><path class="a" d="M17 13v3l2 1"/>',
  pageview: '<rect x="4" y="3" width="16" height="4"/><path d="M4 7v14h16V7M4 14h16"/>',
  quickpresets: '<rect x="5" y="3" width="12" height="16" rx="1"/><path class="b" d="m17 4 1 2 2 1-2 1-1 2-1-2-2-1 2-1z"/>',
  applyslicer: '<rect x="3" y="5" width="18" height="12" rx="1"/><path class="a" d="M7 10h6"/><path d="m14 14 2 6 2-3 3-1z"/>',
  swatch: '<rect x="3" y="3" width="18" height="18" rx="2"/><path class="a" d="M7 17v-4M11 17V9M15 17v-6"/>',
  pagesize: '<rect x="4" y="5" width="16" height="12" rx="1"/><path class="a" d="M4 20h16M4 3v2M20 3v2"/>',
  pagebg: '<path d="M6 3h8l4 4v14H6z"/><path class="b" d="m9 15 4-4 3 3-4 4z"/>',
  wallpaper: '<rect x="4" y="4" width="16" height="14" rx="1"/><path class="a" d="m6 15 4-4 3 3 2-2 3 3"/>',
  roles: '<circle cx="10" cy="8" r="3"/><path d="M4 20a6 6 0 0 1 11-3"/><circle class="a" cx="17" cy="16" r="3"/><path class="a" d="m19 18 3 3"/>',
  viewas: '<circle cx="10" cy="8" r="3"/><path d="M4 20a6 6 0 0 1 12 0"/><circle class="a" cx="18" cy="15" r="2.5"/>',
  param: '<rect class="a" x="3" y="4" width="14" height="14" rx="1"/><path class="a" d="M3 9h14M3 13.5h14M8 4v14"/><path class="b" d="M18 14a3 3 0 1 1 3 3v2"/>',
  qna2: '<path d="M4 4h16v11H11l-4 4v-4H4z"/><circle class="a" cx="17" cy="16" r="3"/>',
  lang: '<path d="M4 18 8 6l4 12M5.5 14h5"/><path class="a" d="M14 7h7M17.5 5v2c0 3-1.5 5-3.5 6M16 9c0 2 2 4 4.5 5"/>',
  bigA: '<path d="m5 20 7-16 7 16M8 14h8"/>',
  tag: '<path d="M3 12V4h8l9 9-8 8z"/><circle cx="7.5" cy="8.5" r="1.3"/>',
  calchange: '<rect x="4" y="5" width="16" height="15" rx="1"/><path d="M4 10h16M8 3v4M16 3v4"/><path class="a" d="m10 15 2 2 3-3"/>',
  fxvisual: '<rect x="4" y="3" width="14" height="18" rx="1"/><path class="b" d="M8 9v6M7 11h3M13 12h4M14 10l3 4M17 10l-3 4"/>',
  calcgroup: '<rect x="4" y="3" width="16" height="18" rx="1"/><path class="a" d="M8 8h8M8 12h8M8 16h8"/>',
  upload: '<path d="M12 16V5M7 9l5-5 5 5M4 20h16"/>',
  copilot: '<path class="a" d="M5 8c0-3 3-5 7-5s7 2 7 5v8c0 3-3 5-7 5s-7-2-7-5z"/><path class="c" d="M9 10v3M15 10v3"/>',
  lockfile: '<rect x="5" y="10" width="14" height="10" rx="1"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><path class="a" d="M12 14v3"/>',
  playbtn: '<path class="c" d="M7 5v14l11-7z"/>',
  chevD: '<path d="m6 9 6 6 6-6"/>',
  chk: '<path d="m5 12 5 5 9-10"/>',
  xmark: '<path d="M6 6l12 12M18 6 6 18"/>',
  desk: '<rect x="3" y="4" width="18" height="12" rx="1"/><path d="M8 20h8M12 16v4"/>',
  phone: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>',
  home: '<path d="m4 11 8-7 8 7M6 10v10h12V10"/>',
  // parity glyphs (own drawings, 24 grid): web globe, DAX ribbon, dialogs
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17"/><path d="M12 3.5c-4.8 4.8-4.8 12.2 0 17"/><path d="M12 3.5c4.8 4.8 4.8 12.2 0 17"/>',
  cmt: '<path d="M4 5h16v11H11l-4 4v-4H4z"/><path class="a" d="M8 9h8M8 12.5h5"/>',
  cmtoff: '<path d="M4 5h16v11H11l-4 4v-4H4z"/><path class="a" d="m13.5 8 5 5M18.5 8l-5 5"/>',
  daxfmt: '<path d="m14 4 6 6-9.5 9.5H9l-3 1 1-3z"/><path class="a" d="M5 21h14"/>',
  swap: '<path d="M7 4 3 8l4 4"/><path d="M3 8h13a5 5 0 0 1 0 10h-4"/><path d="m17 12 4 4-4 4"/><path d="M21 16H8a5 5 0 0 1 0-10h4"/>',
  cmdpal: '<path d="m7 6 5 6-5 6"/><path d="M13 18h7" stroke-width="2.2"/>',
  // second parity batch (own drawings, 24 grid): zoom minus, eyes, warn, interactions, drill arrows, intellisense badges
  minus: '<path d="M5 12h14"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M4 4l16 16"/><path d="M10.6 6.1A9.8 9.8 0 0 1 12 6c6 0 9.5 6 9.5 6a17 17 0 0 1-3 3.9M6.6 6.9A16.6 16.6 0 0 0 2.5 12s3.5 6 9.5 6c1.1 0 2.1-.2 3-.5"/><circle cx="12" cy="12" r="3"/>',
  warn: '<path d="M12 4 21.5 19.5h-19z"/><path class="a" d="M12 10v4"/><circle cx="12" cy="16.6" r="1" class="fk"/>',
  hl: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" class="fk"/>',
  blk: '<circle cx="12" cy="12" r="8.5"/><path d="m6.5 6.5 11 11"/>',
  dn: '<path d="M12 4v11"/><path d="m6 11 6 6 6-6"/>',
  dd: '<path d="m6 8.5 6 6 6-6"/><path d="m6 14.5 6 6 6-6"/>',
  fx: '<text x="12" y="15.5" text-anchor="middle" font-size="10" font-style="italic" font-weight="700" font-family="Segoe UI,sans-serif" class="fk">fx</text>',
  kw: '<text x="12" y="15.5" text-anchor="middle" font-size="10" font-weight="700" font-family="Segoe UI,sans-serif" class="fk">K</text>',
  pi: '<text x="12" y="15.5" text-anchor="middle" font-size="10" font-weight="700" font-family="Segoe UI,sans-serif" class="fk">π</text>',
  dia: '<path d="M12 3.5 20.5 12 12 20.5 3.5 12z"/>',
  tri: '<path d="M12 4 21 19.5H3z"/>',
  dot: '<circle cx="12" cy="12" r="5.5" class="fk"/>',
};

/* ico("save", 20) -> <span class="ico-s"><svg class="ic">…</svg></span> */
function ico(name, size, cls = "") {
  const s = document.createElement("span");
  s.className = "ico-s " + cls;
  if (size) s.style.fontSize = size + "px";
  const fl = typeof FLUENT_MAP !== "undefined" && FLUENT_MAP[name]; // Fluent (MIT) glyph when mapped, else the original line icon
  s.innerHTML = fl
    ? '<svg class="ic fl' + (fl[1] ? " t" + fl[1] : "") + '" viewBox="0 0 20 20" aria-hidden="true" focusable="false">' + FLUENT_PATHS[fl[0]].map((d) => '<path d="' + d + '"/>').join("") + "</svg>"
    : '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + (ICON[name] || "") + "</svg>";
  return s;
}

const FILE_ICON_LABEL = {
  binam: "Proyecto Binam Data", theme: "Tema JSON", pbix: "Archivo PBIX",
  pbit: "Plantilla PBIT", pbip: "Proyecto PBIP", pbids: "Origen PBIDS",
  pbiviz: "Objeto visual PBIVIZ", bim: "Modelo BIM", tmdl: "Modelo TMDL",
  csv: "Texto delimitado", xlsx: "Hoja de cálculo", json: "Archivo JSON",
};
const SOURCE_FILE_ICON = { "Libro de Excel": "xlsx", "Texto o CSV": "csv", JSON: "json" };

function fileIcon(format, size, decorative = false) {
  if (!Object.hasOwn(FILE_ICON_LABEL, format)) return null;
  return h("img", {
    class: "file-icon", src: "/brand/files/" + format + ".svg",
    width: size, height: size, alt: decorative ? "" : FILE_ICON_LABEL[format],
  });
}

function fileIconForName(name, size, project = false) {
  const ext = /\.([^./\\]+)$/.exec(name.toLowerCase())?.[1];
  const format = /\.(?:binam|openbi)(?:\.json)?$/i.test(name) || (ext === "json" && project)
    ? "binam" : ["tsv", "txt"].includes(ext) ? "csv" : ["xls", "xlsm"].includes(ext) ? "xlsx" : ext;
  return fileIcon(format, size);
}
