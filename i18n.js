/* Interfaz en español e inglés. El texto español es la clave: tr("Hola {0}", nombre). */
(() => {
  const key = "binam.lang", valid = ["es", "en", "system"];
  const native = window.__BINAM_NATIVE__;
  let preference = native?.uiLang ?? "system";
  let saved = null;
  try { saved = localStorage.getItem(key); } catch { /* almacenamiento bloqueado */ }
  if (window.BINAM_LANG) preference = window.BINAM_LANG; // visor de datos vivos: el idioma de quien exportó
  else if (valid.includes(saved)) preference = saved;
  // Las pruebas automatizadas existentes corren en español salvo que pidan otro idioma.
  else if (navigator.webdriver) preference = "es";
  const locale = document.documentElement.dataset.locale || navigator.language || "es";
  const lang = preference === "system" ? (/^es\b/i.test(locale) ? "es" : "en") : preference;
  document.documentElement.lang = lang;

  const dict = Object.create(null);
  // el espacio final de la clave separa lo que se pega detrás («Today at 9:48»): se conserva aunque la traducción lo pierda
  const lookup = (text) => {
    const v = lang === "en" && dict[text];
    return v ? (/\s$/.test(text) && !/\s$/.test(v) ? v + text.match(/\s+$/)[0] : v) : text;
  };
  window.tr = (text, ...args) => lookup(text).replace(/\{(\d+)\}/g, (m, i) => (i < args.length ? args[i] : m));
  window.I18N = {
    lang,
    get preference() { return preference; },
    add: (entries) => Object.assign(dict, entries),
    // Se aplica al reiniciar: recargar ahora podría perder cambios de la pantalla.
    set(value) {
      if (!valid.includes(value)) return;
      preference = value;
      try { localStorage.setItem(key, value); } catch { /* almacenamiento bloqueado */ }
      if (native?.uiLang) {
        native.uiLang = value;
        window.ipc.postMessage(JSON.stringify({ op: "uiLang", value }));
      }
    },
  };

  // Solo el HTML fijo, antes de que se pinte ningún dato del usuario.
  document.addEventListener("DOMContentLoaded", () => {
    if (lang !== "en") return;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node; (node = walker.nextNode());) {
      const text = node.nodeValue.trim();
      if (text && dict[text] && !node.parentElement.closest("script")) node.nodeValue = node.nodeValue.replace(text, () => dict[text]);
    }
    for (const el of document.body.querySelectorAll("[title],[aria-label],[placeholder]"))
      for (const name of ["title", "aria-label", "placeholder"]) {
        const text = el.getAttribute(name);
        if (text && dict[text]) el.setAttribute(name, dict[text]);
      }
  });
})();
