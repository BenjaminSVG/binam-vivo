/* DAX FORMAT / formatString engine (port of crates/dax_eval/src/format.rs; checked against corpus/eval/format_cases.json
   by tests/fmt_corpus.mjs). PBIFMT.format(value, fmt, culture) -> string. value: number | boolean | Date-like {ole:number} | string | null. */
(function (root) {
  const EN_M = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const EN_MA = EN_M.map((m) => m.slice(0, 3));
  const EN_D = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const EN_DA = EN_D.map((d) => d.slice(0, 3));
  const ES_M = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  const ES_MA = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  const ES_D = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
  const US = { name: "en-US", dec: ".", grp: ",", cur: ["$#", "($#)"], curDec: 2, dsep: "/", months: EN_M, monthsAb: EN_MA, days: EN_D, daysAb: EN_DA, first: 0, shortDate: "M/d/yyyy", longDate: "dddd, MMMM d, yyyy", mediumDate: "dd-MMM-yy", longTime: "h:mm:ss \u0001", mediumTime: "hh:mm \u0001", am: "AM", pm: "PM" };
  const L = (o) => ({ ...US, ...o });
  const LOCALES = [
    US,
    L({ name: "en-GB", cur: ["£#", "-£#"], first: 1, shortDate: "dd/MM/yyyy", longDate: "dd MMMM yyyy", longTime: "HH:mm:ss" }),
    L({ name: "es-ES", dec: ",", grp: ".", cur: ["# €", "-# €"], months: ES_M, monthsAb: ES_MA, days: ES_D, daysAb: ["do.", "lu.", "ma.", "mi.", "ju.", "vi.", "sá."], first: 1, shortDate: "dd/MM/yyyy", longDate: 'dddd, d "de" MMMM "de" yyyy', longTime: "H:mm:ss", am: "", pm: "" }),
    L({ name: "es-MX", cur: ["$#", "-$#"], months: ES_M, monthsAb: ES_MA, days: ES_D, daysAb: ["dom.", "lun.", "mar.", "mié.", "jue.", "vie.", "sáb."], shortDate: "dd/MM/yyyy", longDate: 'dddd, d "de" MMMM "de" yyyy', longTime: "hh:mm:ss \u0001", am: "a. m.", pm: "p. m." }),
    L({ name: "de-DE", dec: ",", grp: ".", cur: ["# €", "-# €"], dsep: ".", months: ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"], monthsAb: ["Jan", "Feb", "Mrz", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"], days: ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"], daysAb: ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"], first: 1, shortDate: "dd.MM.yyyy", longDate: "dddd, d. MMMM yyyy", mediumDate: "dd. MMM. yy", longTime: "HH:mm:ss", am: "", pm: "" }),
    L({ name: "fr-FR", dec: ",", grp: " ", cur: ["# €", "-# €"], months: ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"], monthsAb: ["janv", "févr", "mars", "avr", "mai", "juin", "juil", "août", "sept", "oct", "nov", "déc"], days: ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"], daysAb: ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."], first: 1, shortDate: "dd/MM/yyyy", longDate: "dddd d MMMM yyyy", longTime: "HH:mm:ss", am: "", pm: "" }),
    L({ name: "pt-BR", dec: ",", grp: ".", cur: ["R$ #", "-R$ #"], months: ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"], monthsAb: ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"], days: ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"], daysAb: ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"], shortDate: "dd/MM/yyyy", longDate: 'dddd, d "de" MMMM "de" yyyy', mediumDate: "dd/MMM/yy", longTime: "HH:mm:ss", am: "", pm: "" }),
    L({ name: "it-IT", dec: ",", grp: ".", cur: ["# €", "-# €"], months: ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"], monthsAb: ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"], days: ["domenica", "lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato"], daysAb: ["dom", "lun", "mar", "mer", "gio", "ven", "sab"], first: 1, shortDate: "dd/MM/yyyy", longDate: "dddd d MMMM yyyy", longTime: "HH:mm:ss", am: "", pm: "" }),
    L({ name: "ja-JP", cur: ["¥#", "-¥#"], curDec: 0, shortDate: "yyyy/MM/dd", longDate: 'yyyy"年"M"月"d"日"', mediumDate: "yy-MM-dd", longTime: "H:mm:ss", am: "午前", pm: "午後" }),
    L({ name: "nl-NL", dec: ",", grp: ".", cur: ["€ #", "€ -#"], dsep: "-", months: ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"], monthsAb: ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"], days: ["zondag", "maandag", "dinsdag", "woensdag", "donderdag", "vrijdag", "zaterdag"], daysAb: ["zo", "ma", "di", "wo", "do", "vr", "za"], first: 1, shortDate: "d-M-yyyy", longDate: "dddd d MMMM yyyy", longTime: "HH:mm:ss", am: "", pm: "" }),
  ];
  /* Un formato regional sin tabla propia (es-PE, es-CO, en-AU…) toma los nombres de su idioma y los separadores de la plataforma: es-CO escribe 1.234,5 y es-PE 1,234.5. */
  const derived = new Map();
  const locale = (n) => {
    n = String(n || "").trim();
    const own = LOCALES.find((l) => l.name.toLowerCase() === n.toLowerCase());
    if (own) return own;
    if (derived.has(n)) return derived.get(n);
    const base = LOCALES.find((l) => l.name.slice(0, 2) === n.slice(0, 2).toLowerCase()) || US;
    let loc = base;
    if (/^[a-z]{2,3}-/i.test(n)) {
      try {
        const parts = new Intl.NumberFormat(n, { useGrouping: "always" }).formatToParts(12345.6), get = (t) => parts.find((p) => p.type === t)?.value;
        loc = { ...base, name: n, dec: get("decimal") ?? base.dec, grp: get("group") ?? base.grp };
      } catch (e) { /* etiqueta desconocida: la tabla del idioma */ }
    }
    derived.set(n, loc);
    return loc;
  };
  const OLE = -2209161600; // unix seconds of 1899-12-30
  const daysFromCivil = (y, m, d) => { y -= m <= 2 ? 1 : 0; const era = Math.floor(y / 400), yoe = y - era * 400, doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1, doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy; return era * 146097 + doe - 719468; };
  const civil = (z) => { z += 719468; const era = Math.floor(z / 146097), doe = z - era * 146097, yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365), y = yoe + era * 400, doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100)), mp = Math.floor((5 * doy + 2) / 153), d = doy - Math.floor((153 * mp + 2) / 5) + 1, m = mp + (mp < 10 ? 3 : -9); return [y + (m <= 2 ? 1 : 0), m, d]; };
  const pad = (n, w) => String(n).padStart(w, "0");

  /* ---- numbers ---- */
  function decompose(x) {
    if (x === 0 || !isFinite(x)) return [[], 0];
    const [m, e] = Math.abs(x).toExponential(14).split("e");
    const d = m.replace(".", "").split("").map(Number);
    while (d.length && d[d.length - 1] === 0) d.pop();
    return [d, +e + 1];
  }
  function roundDec(d, e, decimals) {
    const keep = e + decimals;
    if (keep < 0) return [[], 0];
    d = d.slice();
    if (keep < d.length) {
      const up = d[keep] >= 5;
      d.length = keep;
      if (up) {
        let i = keep;
        for (;;) {
          if (i === 0) { d.unshift(1); e++; break; }
          i--;
          if (d[i] === 9) d[i] = 0; else { d[i]++; break; }
        }
      }
    }
    while (d.length && d[d.length - 1] === 0) d.pop();
    return [d, d.length ? e : 0];
  }
  function parseSection(f) {
    const c = [...f], items = [];
    let seen = false;
    for (let i = 0; i < c.length; i++) {
      const ch = c[i];
      if (ch === '"') { let s = ""; i++; while (i < c.length && c[i] !== '"') s += c[i++]; items.push({ t: "lit", v: s }); }
      else if (ch === "\\" && i + 1 < c.length) { i++; items.push({ t: "lit", v: c[i] }); }
      else if (ch === "[") { while (i < c.length && c[i] !== "]") i++; }
      else if (ch === "*") i++;
      else if (ch === "0" || ch === "#") { seen = true; items.push({ t: "dig", v: ch }); }
      else if (ch === "." && !items.some((t) => t.t === "dec")) items.push({ t: "dec" });
      else if (ch === ",") items.push({ t: "lit", v: "," });
      else if (ch === "%") items.push(seen ? { t: "pct" } : { t: "lit", v: "%" });
      else if ((ch === "E" || ch === "e") && seen && (c[i + 1] === "+" || c[i + 1] === "-") && !items.some((t) => t.t === "sci")) {
        const plus = c[i + 1] === "+"; let w = 0; i += 2;
        while (i < c.length && c[i] === "0") { w++; i++; }
        i--; items.push({ t: "sci", plus, w, lower: ch === "e" });
      } else items.push({ t: "lit", v: ch });
    }
    const s = { int: [], frac: [], sci: null, tail: [], hasDec: false, group: false, scale: 0, pct: 0, digits: seen };
    let stage = 0, lastInt = -1;
    for (let k = 0; k < items.length; k++) { if (items[k].t === "dec" || items[k].t === "sci") break; if (items[k].t === "dig") lastInt = k; }
    items.forEach((t, k) => {
      if (t.t === "dec" && stage === 0) { s.hasDec = true; stage = 1; }
      else if (t.t === "sci") { s.sci = t; stage = 2; }
      else if (t.t === "pct") { s.pct++; [s.int, s.frac, s.tail][stage].push(t); }
      else if (t.t === "lit" && t.v === "," && stage === 0 && s.int.some((x) => x.t === "dig")) { if (lastInt >= 0 && k < lastInt) s.group = true; else s.scale++; }
      else if (t.t === "lit" && t.v === "," && stage === 1 && s.frac.some((x) => x.t === "dig")) { /* ignored */ }
      else if (t.t === "dig" && stage === 2) s.tail.push(t);
      else [s.int, s.frac, s.tail][stage].push(t);
    });
    return s;
  }
  function splitSections(fmt) {
    const out = []; let cur = "", q = false, esc = false;
    for (const ch of fmt) {
      if (esc) { esc = false; cur += ch; continue; }
      if (ch === "\\") { esc = true; cur += ch; } else if (ch === '"') { q = !q; cur += ch; } else if (ch === ";" && !q) { out.push(cur); cur = ""; } else cur += ch;
    }
    out.push(cur);
    return out;
  }
  const count = (a, t) => a.filter((x) => x.t === t).length;
  function digitsOf(x, s) {
    let [d, e] = decompose(x);
    const ndec = count(s.frac, "dig");
    e += 2 * s.pct - 3 * s.scale;
    if (s.sci) {
      const nint = Math.max(1, count(s.int, "dig"));
      if (!d.length) return [[], [], 0, true];
      let exp = e - nint;
      const [rd, re] = roundDec(d, nint, ndec);
      if (re > nint) exp += re - nint;
      return [Array.from({ length: nint }, (_, i) => rd[i] || 0), rd.slice(nint), exp, false];
    }
    const [rd, re] = roundDec(d, e, ndec);
    const zero = !rd.length;
    let ip = [], fp = [];
    if (re > 0) { for (let i = 0; i < re; i++) ip.push(rd[i] || 0); fp = rd.slice(re); } else fp = [...Array(-re).fill(0), ...rd];
    return [ip, fp, 0, zero];
  }
  function emit(x, s, loc, sign, trimDecimal = false) {
    let [ip, fp, exp] = digitsOf(x, s);
    if (!s.digits) ip = [];
    const firstPh = s.int.findIndex((t) => t.t === "dig");
    const rev = []; let emitted = 0;
    const grp = s.group ? loc.grp : "";
    const push = (dg) => { if (emitted > 0 && emitted % 3 === 0 && grp) rev.push(grp); emitted++; rev.push(dg); };
    const avail = ip.slice();
    if (firstPh < 0) while (avail.length) push(String(avail.pop()));
    for (let k = s.int.length - 1; k >= 0; k--) {
      const t = s.int[k];
      if (t.t === "dig") {
        if (avail.length) push(String(avail.pop())); else if (t.v === "0") push("0");
        if (k === firstPh) while (avail.length) push(String(avail.pop()));
      } else if (t.t === "lit") rev.push(t.v); else if (t.t === "pct") rev.push("%");
    }
    let out = rev.reverse().join("");
    let lastZero = -1;
    s.frac.forEach((t, k) => { if (t.t === "dig" && t.v === "0") lastZero = k; });
    let nz = 0; fp.forEach((d, i) => { if (d) nz = i + 1; });
    if (s.hasDec && (!trimDecimal || lastZero >= 0 || nz || !count(s.frac, "dig"))) out += loc.dec;
    let fi = 0;
    s.frac.forEach((t, k) => {
      if (t.t === "dig") { const d = fp[fi] || 0; if (t.v === "0" || k <= lastZero || fi < nz) out += d; fi++; }
      else if (t.t === "lit") out += t.v; else if (t.t === "pct") out += "%";
    });
    if (s.sci) out += (s.sci.lower ? "e" : "E") + (exp < 0 ? "-" : s.sci.plus ? "+" : "") + pad(Math.abs(exp), s.sci.w);
    for (const t of s.tail) out += t.t === "lit" ? t.v : t.t === "pct" ? "%" : t.t === "dig" ? "0" : "";
    return sign + out;
  }
  function general(x, loc) {
    if (isNaN(x)) return "NaN";
    if (!isFinite(x)) return x > 0 ? "Infinity" : "-Infinity";
    if (Number.isInteger(x) && Math.abs(x) >= 1e15 && Number(x.toPrecision(15)) !== x && Math.abs(x) < 9223372036854775808) return BigInt(x).toString();
    const [d, e] = decompose(x);
    if (!d.length) return "0";
    const sign = x < 0 ? "-" : "", ds = d.join("");
    let body;
    if (e > 15 || e < -20) { const ex = e - 1; body = (ds.length > 1 ? ds[0] + loc.dec + ds.slice(1) : ds) + "E" + (ex < 0 ? "-" : "+") + pad(Math.abs(ex), 2); }
    else if (e <= 0) body = "0" + loc.dec + "0".repeat(-e) + ds;
    else if (ds.length <= e) body = ds + "0".repeat(e - ds.length);
    else body = ds.slice(0, e) + loc.dec + ds.slice(e);
    return sign + body;
  }
  function numeric(x, fmt, loc, trimDecimal = false) {
    const secs = splitSections(fmt), parsed = secs.slice(0, 3).map(parseSection);
    const empty = (i) => secs[i] === undefined || secs[i] === "";
    const probe = x < 0 && secs.length > 1 && !empty(1) ? 1 : 0;
    const isZero = x === 0 || (parsed[probe].digits && digitsOf(x, parsed[probe])[3]);
    let idx, own = false;
    if (isZero) idx = secs.length >= 3 && !empty(2) ? 2 : 0;
    else if (x < 0 && secs.length > 1 && !empty(1)) idx = 1;
    else { idx = 0; own = x < 0; }
    if (idx === 0 && secs[0] === "") return "";
    const sec = parsed[idx];
    return emit(x, sec, loc, own && !(sec.digits && isZero) ? "-" : "", trimDecimal);
  }
  function currency(x, loc) {
    const sec = parseSection("#,##0" + (loc.curDec ? "." + "0".repeat(loc.curDec) : ""));
    const zero = digitsOf(x, sec)[3];
    const body = emit(Math.abs(x), sec, loc, "");
    return (x < 0 && !zero ? loc.cur[1] : loc.cur[0]).replace("#", body);
  }
  const NAMED = (f, loc) => ({ "general number": "gn", currency: "cur", fixed: "fix", standard: "std", percent: "pct", scientific: "sci", "yes/no": "yn", "true/false": "tf", "on/off": "oo", "general date": ["c"], "long date": [loc.longDate], "medium date": [loc.mediumDate], "short date": [loc.shortDate], "long time": [loc.longTime], "medium time": [loc.mediumTime], "short time": ["HH:mm"] })[f.toLowerCase()];
  function isDateFmt(fmt) {
    const c = [...fmt];
    for (let i = 0; i < c.length; i++) {
      const ch = c[i];
      if (ch === '"') { i++; while (i < c.length && c[i] !== '"') i++; }
      else if (ch === "\\" || ch === "*") i++;
      else if (ch === "[") { while (i < c.length && c[i] !== "]") i++; }
      else if ("dDmMyYhHnNsSwWqQcC".includes(ch)) return true;
      else if ((ch === "t" || ch === "T") && c.slice(i, i + 5).join("").toLowerCase() === "ttttt") return true;
      else if ((ch === "a" || ch === "A") && /^(am\/pm|a\/p)/i.test(c.slice(i, i + 5).join(""))) return true;
    }
    return false;
  }
  function oleSecs(x) {
    if (!(x >= -657434 && x <= 2958465.99999)) throw new Error("date out of range");
    return OLE + Math.trunc(x) * 86400 + Math.round(Math.abs(x - Math.trunc(x)) * 86400);
  }
  function formatNumber(x, fmt, loc) {
    const f = fmt.trim();
    if (f === "" || f === "@") return general(x, loc);
    const n = NAMED(f, loc);
    if (n) {
      if (Array.isArray(n)) return datePattern(oleSecs(x), n[0], loc);
      return { gn: () => general(x, loc), cur: () => currency(x, loc), fix: () => numeric(x, "0.00", loc), std: () => numeric(x, "#,##0.00", loc), pct: () => numeric(x, "0.00%", loc), sci: () => numeric(x, "0.00E+00", loc), yn: () => (x ? "Yes" : "No"), tf: () => (x ? "True" : "False"), oo: () => (x ? "On" : "Off") }[n]();
    }
    return isDateFmt(fmt) ? datePattern(oleSecs(x), splitSections(fmt)[0], loc) : numeric(x, fmt, loc);
  }
  function formatDate(secs, fmt, loc) {
    const f = fmt.trim(), n = NAMED(f, loc);
    if (Array.isArray(n)) return datePattern(secs, n[0], loc);
    if (n === "yn") return "Yes"; if (n === "tf") return "True"; if (n === "oo") return "On";
    if (n) return formatNumber((secs - OLE) / 86400, fmt, loc);
    if (f === "" || f === "@") return datePattern(secs, "c", loc);
    if (!isDateFmt(fmt)) return formatNumber((secs - OLE) / 86400, fmt, loc);
    return datePattern(secs, splitSections(fmt)[0], loc);
  }

  /* ---- dates ---- */
  function datePattern(secs, fmt, loc) {
    const days = Math.floor(secs / 86400), [y, m, d] = civil(days), sod = ((secs % 86400) + 86400) % 86400;
    const hh = Math.floor(sod / 3600), mi = Math.floor((sod % 3600) / 60), ss = sod % 60;
    const dow = (((days + 4) % 7) + 7) % 7, doy = days - daysFromCivil(y, 1, 1) + 1;
    const lf = fmt.toLowerCase(), ampm = lf.includes("am/pm") || lf.includes("a/p") || fmt.includes("\u0001");
    const h = ampm ? (hh % 12 === 0 ? 12 : hh % 12) : hh;
    const c = [...fmt]; let out = "", prevHour = false;
    for (let i = 0; i < c.length; i++) {
      const ch = c[i], lc = ch.toLowerCase();
      const run = (k) => { let n = 0; while (i + n < c.length && c[i + n].toLowerCase() === lc && n < k) n++; return n; };
      const ahead = (n) => c.slice(i, i + n).join("").toLowerCase();
      if (lc === '"') { i++; while (i < c.length && c[i] !== '"') out += c[i++]; }
      else if (lc === "\\" && i + 1 < c.length) out += c[++i];
      else if (lc === "[") { while (i < c.length && c[i] !== "]") i++; }
      else if (lc === "*") i++;
      else if (lc === "\u0001") out += hh < 12 ? loc.am : loc.pm;
      else if (lc === "/") out += loc.dsep;
      else if (lc === "a" && ahead(5) === "am/pm") { const t = hh < 12 ? "AM" : "PM"; out += ch === "A" ? t : t.toLowerCase(); i += 4; }
      else if (lc === "a" && ahead(3) === "a/p") { const t = hh < 12 ? "A" : "P"; out += ch === "A" ? t : t.toLowerCase(); i += 2; }
      else if (lc === "d") { const n = run(6); out += n === 1 ? d : n === 2 ? pad(d, 2) : n === 3 ? loc.daysAb[dow] : n === 4 ? loc.days[dow] : datePattern(secs, n === 5 ? loc.shortDate : loc.longDate, loc); i += n - 1; prevHour = false; }
      else if (lc === "m") {
        const n = run(4);
        if (prevHour && n <= 2) out += n === 1 ? mi : pad(mi, 2);
        else out += n === 1 ? m : n === 2 ? pad(m, 2) : n === 3 ? loc.monthsAb[m - 1] : loc.months[m - 1];
        i += n - 1;
      }
      else if (lc === "y") { const n = run(4); out += n === 1 ? doy : n === 2 ? pad(y % 100, 2) : n === 3 ? pad(y % 100, 2) + doy : pad(y, 4); i += n - 1; prevHour = false; }
      else if (lc === "h") { const n = run(2); out += n === 1 ? h : pad(h, 2); i += n - 1; prevHour = true; }
      else if (lc === "n") { const n = run(2); out += n === 1 ? mi : pad(mi, 2); i += n - 1; prevHour = false; }
      else if (lc === "s") { const n = run(2); out += n === 1 ? ss : pad(ss, 2); i += n - 1; prevHour = false; }
      else if (lc === "w") {
        const n = run(2);
        if (n === 1) out += ((dow - loc.first + 7) % 7) + 1;
        else { const jan1 = (((daysFromCivil(y, 1, 1) + 4) % 7) + 7) % 7; out += Math.floor((doy - 1 + ((jan1 - loc.first + 7) % 7)) / 7) + 1; }
        i += n - 1; prevHour = false;
      }
      else if (lc === "q") { out += Math.floor((m - 1) / 3) + 1; prevHour = false; }
      else if (lc === "c") {
        const timeOnly = secs - OLE >= 0 && secs - OLE < 86400;
        if (!timeOnly) out += datePattern(secs, loc.shortDate, loc);
        if (sod !== 0) out += (timeOnly ? "" : " ") + datePattern(secs, loc.longTime, loc);
        prevHour = false;
      }
      else if (lc === "t" && ahead(5) === "ttttt") { out += datePattern(secs, loc.longTime, loc); i += 4; }
      else out += ch;
    }
    return out;
  }

  /* Unidades de presentación. "auto": tarjetas y valores sueltos («$318 mil»). "axis": ejes y etiquetas de datos, que saltan a la unidad siguiente
     una cifra antes: con un máximo de 640 000 Desktop escribe «$0.5 mill.» y «$0.64 mill.» (medido en Retail, notes/68 R61). */
  // en inglés salen como en Desktop en inglés (T, bn, M, K); fmt_corpus carga este archivo sin traductor
  const T = typeof tr === "function" ? tr : (s) => s;
  const SCALES = [[1e12, T(" bill.")], [1e9, T(" mil M")], [1e6, T(" mill.")], [1e3, T(" mil")]];
  const scaleFor = (units, magnitude) => (units === "auto" ? SCALES.find(([n]) => magnitude >= n) : units === "axis" ? SCALES.find(([n]) => magnitude >= (n > 1e3 ? n / 10 : n)) : SCALES.find(([n]) => n === Number(units)));

  const api = {
    locale, general: (x, c) => general(x, locale(c)), defaultCulture: "en-US",
    visual(v, fmt, culture, units, decimals, magnitude = Math.abs(v)) {
      const scale = scaleFor(units, magnitude);
      const loc = locale(culture);
      let pattern = fmt || "#,##0.##";
      const named = NAMED(pattern, loc);
      if (named === "sci" || (!named && isDateFmt(pattern))) {
        return api.format(v, pattern, culture);
      }
      if (named === "cur") pattern = loc.cur.map((section) => section.replace("#", "#,##0" + (loc.curDec ? "." + "0".repeat(loc.curDec) : ""))).join(";");
      else if (named === "gn") pattern = "#,##0.##";
      else if (named === "fix" || named === "std") pattern = named === "std" ? "#,##0.00" : "0.00";
      else if (named === "pct") pattern = "0.00%";
      else if (named) return api.format(v, pattern, culture);
      const percent = parseSection(splitSections(pattern)[0]).pct;
      if (decimals != null && Number.isInteger(+decimals) && +decimals >= 0 && +decimals <= 15) {
        pattern = splitSections(pattern).map((section) => section.replace(/"[^"]*"|\\.|\[[^\]]*\]|[0#][0#,]*(?:\.[0#]+)?/g, (part) =>
          /^[0#]/.test(part) ? part.split(".")[0] + (+decimals ? "." + "0".repeat(+decimals) : "") : part)).join(";");
      } else if (scale && !fmt) pattern = "0";
      if (!scale || percent) return numeric(v, pattern, loc, true);
      const text = numeric(v / scale[0], pattern, loc, true);
      return text.endsWith(")") ? text.slice(0, -1) + scale[1] + ")" : text + scale[1]; // «($0.2 mill.)»
    },
    /** Decimales que necesitan las marcas de un eje para ser exactas: los que pide el paso, no los de la cadena de formato («-8%», «$15.0»). */
    axisDecimals(ticks, fmt, units, magnitude) {
      const named = fmt && NAMED(fmt, US), percent = named === "pct" || (fmt && !named && parseSection(splitSections(fmt)[0]).pct);
      const scale = percent ? 0.01 : scaleFor(units, magnitude)?.[0] ?? 1;
      for (let d = 0; d <= 4; d++) if (ticks.every((t) => { const x = (t / scale) * 10 ** d; return Math.abs(x - Math.round(x)) < 1e-6 * Math.max(1, Math.abs(x)); })) return d;
      return 2;
    },
    /** Con una unidad mayor que el valor más alto hacen falta decimales («$0.64 mill.»). */
    scaleOf: (units, magnitude) => scaleFor(units, magnitude)?.[0] ?? 1,
    needsDecimals: (units, magnitude) => magnitude < (scaleFor(units, magnitude)?.[0] ?? 0),
    /** value: number | boolean | {ole} | Date | string | null */
    format(v, fmt, culture) {
      const loc = locale(culture || api.defaultCulture);
      if (v === null || v === undefined) return "";
      if (typeof v === "string") return v;
      if (typeof v === "boolean") return /^@$/.test((fmt || "").trim()) ? (v ? "True" : "False") : formatNumber(v ? -1 : 0, fmt || "", loc);
      if (v instanceof Date) return formatDate(Math.round(v.getTime() / 1000) + 0, fmt || "", loc);
      if (typeof v === "object" && "ole" in v) return formatDate(oleSecs(v.ole), fmt || "", loc);
      return formatNumber(v, fmt || "", loc);
    },
    formatDateSecs: (s, f, c) => formatDate(s, f, locale(c)),
    isDateFormat: isDateFmt,
  };
  root.PBIFMT = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
