/* Ventanas de confirmar y pedir un texto propias, en lugar de confirm() y prompt() del navegador. */
(() => {
  function open(message, { ok = "Aceptar", danger = false, value = null } = {}) {
    return new Promise((resolve) => {
      const text = value === null ? null : h("input", { type: "text", value, spellcheck: false, "aria-label": message });
      const cancel = h("button", { type: "button", class: "bd-no", onclick: () => dlg.close() }, tr("Cancelar"));
      const accept = h("button", { type: "submit", class: "bd-si " + (danger ? "bd-danger" : "primary") }, tr(ok));
      const dlg = h("dialog", { class: "bd-dlg", "aria-label": message },
        h("form", { onsubmit: (e) => { e.preventDefault(); dlg.close("si"); } },
          h("div", { class: "bd-body" },
            h("span", { class: "bd-ico" + (danger ? " bd-danger" : ""), "aria-hidden": "true" }, danger ? "!" : "?"),
            h("div", { class: "bd-main" }, h("p", {}, message), text)),
          h("div", { class: "bd-foot" }, accept, cancel)));
      // los atajos del programa (Supr, Ctrl+Z…) no deben actuar mientras se pregunta
      dlg.addEventListener("keydown", (e) => e.stopPropagation());
      dlg.addEventListener("close", () => {
        const yes = dlg.returnValue === "si";
        dlg.remove();
        resolve(text ? (yes ? text.value : null) : yes);
      }, { once: true });
      document.body.append(dlg);
      dlg.showModal();
      // en un borrado, Intro no debe eliminar sin querer
      if (text) text.select(); else (danger ? cancel : accept).focus();
    });
  }
  window.DLG = {
    confirm: (message, options) => open(message, options),
    prompt: (message, value = "") => open(message, { value }),
  };
})();
