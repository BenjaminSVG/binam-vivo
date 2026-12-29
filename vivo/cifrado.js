"use strict";
/* Cifrado de lo que se publica o se exporta con datos vivos. Solo WebCrypto: AES-256-GCM con clave derivada de la contraseña
   por PBKDF2-HMAC-SHA256. Lo usan la app (web/sitio.js, web/vivo.js) y el visor (web/vivo/viewer.js).
   La contraseña solo existe en memoria: no se guarda, no se registra ni se envía a ningún sitio.

   Sobre: { binam: "cifrado", v: 1, kdf, iter, cipher, salt, iv, ct }. Todo salvo `ct` va autenticado como AAD. */
(() => {
const KDF = "PBKDF2-SHA256", CIPHER = "AES-256-GCM";
/* OWASP, Password Storage Cheat Sheet: 600 000 para PBKDF2-HMAC-SHA256. El tope evita que un archivo hostil cuelgue el visor. */
const ITER = 600000, ITER_MAX = 5000000, CT_MAX = 64 << 20;
const MIN = 12;
/* sin 0/o, 1/i/l */
const ALFABETO = "23456789abcdefghjkmnpqrstuvwxyz";
const FIELDS = ["binam", "v", "kdf", "iter", "cipher", "salt", "iv", "ct"];

const utf8 = (text) => new TextEncoder().encode(text);
function b64(bytes) {
  const chunks = [];
  for (let i = 0; i < bytes.length; i += 8192) chunks.push(String.fromCharCode(...bytes.subarray(i, i + 8192)));
  return btoa(chunks.join(""));
}
const unb64 = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
const aad = (box) => utf8(JSON.stringify(FIELDS.slice(0, -1).map((k) => box[k])));

async function clave(password, salt, iter, uso) {
  const base = await crypto.subtle.importKey("raw", utf8(password.normalize("NFKC")), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations: iter }, base, { name: "AES-GCM", length: 256 }, false, [uso]);
}

/* sal e IV nuevos en cada llamada */
async function sellar(text, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const box = { binam: "cifrado", v: 1, kdf: KDF, iter: ITER, cipher: CIPHER, salt: b64(salt), iv: b64(iv) };
  const key = await clave(password, salt, ITER, "encrypt");
  box.ct = b64(new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: aad(box) }, key, utf8(text))));
  return box;
}

const esSobre = (x) => !!x && typeof x === "object" && x.binam === "cifrado";
/* Parámetros dentro de rango antes de gastar nada en derivar la clave. */
function revisar(box) {
  const B64 = /^[A-Za-z0-9+/]+={0,2}$/;
  const ok = esSobre(box) && Object.keys(box).length === FIELDS.length && FIELDS.every((k) => Object.hasOwn(box, k))
    && box.v === 1 && box.kdf === KDF && box.cipher === CIPHER
    && Number.isInteger(box.iter) && box.iter >= ITER && box.iter <= ITER_MAX
    /* base64 canónico: el último bloque no admite bits sobrantes ni relleno quitado */
    && [box.salt, box.iv, box.ct].every((s) => typeof s === "string" && s.length <= CT_MAX && B64.test(s) && s.length % 4 === 0 && btoa(atob(s.slice(-4))) === s.slice(-4))
    && unb64(box.salt).length === 16 && unb64(box.iv).length === 12;
  if (!ok) throw new Error("cifrado");
}
/* Falla igual con la contraseña mala que con datos alterados: GCM no los distingue. */
async function abrir(box, password) {
  revisar(box);
  const key = await clave(password, unb64(box.salt), box.iter, "decrypt");
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(box.iv), additionalData: aad(box) }, key, unb64(box.ct));
  return new TextDecoder().decode(plain);
}

/* 4 grupos de 5: unos 99 bits. Se descartan los bytes que sesgarían el resto. */
function generar() {
  const limit = 256 - (256 % ALFABETO.length), out = [];
  while (out.length < 20) for (const x of crypto.getRandomValues(new Uint8Array(32))) if (x < limit && out.length < 20) out.push(ALFABETO[x % ALFABETO.length]);
  return out.join("").match(/.{5}/g).join("-");
}

const COMUNES = ["password", "contraseña", "contrasena", "qwertyuiop", "qwerty", "asdfghjkl", "asdf", "123456789", "123456", "654321",
  "abcdef", "iloveyou", "admin", "binamdata", "binam", "welcome", "bienvenido", "letmein", "secreto", "secret"];
function obvia(password) {
  const s = password.normalize("NFKC").toLowerCase();
  if (new Set(s).size < 5 || /^(.{1,6})\1+.{0,2}$/.test(s)) return true;
  const steps = [...s].slice(1).filter((c, i) => Math.abs(c.charCodeAt(0) - s.charCodeAt(i)) === 1).length;
  if (steps >= s.length * 0.7) return true;
  const rest = COMUNES.reduce((r, word) => r.split(word).join(""), s);
  return rest !== s && new Set(rest.replace(/[^\p{L}\p{N}]/gu, "")).size < 6;
}
/* Por qué no vale una contraseña escrita por el usuario ("" si vale). */
function objecion(password, repetida) {
  if ([...password].length < MIN) return tr("La contraseña debe tener al menos 12 caracteres.");
  if (obvia(password)) return tr("Esa contraseña es demasiado fácil de adivinar.");
  return password === repetida ? "" : tr("Las contraseñas no coinciden.");
}

/* Los controles para elegir la contraseña, comunes al sitio web y a PowerPoint (usa h y tr de la app).
   `clave()` devuelve la contraseña o lanza un Error con el motivo. */
function campos(onchange = () => {}) {
  const generada = generar();
  const muestra = h("input", { type: "text", id: "clave-generada", readonly: true, spellcheck: false, autocomplete: "off", value: generada, size: 26, "aria-label": tr("Contraseña para abrir el informe") });
  const copiar = h("button", { type: "button", id: "clave-copiar" }, tr("Copiar"));
  copiar.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(generada); }
    catch { muestra.select(); document.execCommand("copy"); }
    copiar.textContent = tr("Copiado");
  });
  const propia = h("input", { type: "checkbox", id: "clave-manual" });
  const uno = h("input", { type: "password", id: "clave-propia", autocomplete: "new-password" });
  const dos = h("input", { type: "password", id: "clave-repetir", autocomplete: "new-password" });
  const estado = h("p", { id: "clave-estado", role: "status" });
  const automatica = h("p", {}, muestra, " ", copiar);
  const manual = h("div", {},
    h("p", {}, h("label", {}, tr("Contraseña (mínimo 12 caracteres)"), " ", uno)),
    h("p", {}, h("label", {}, tr("Repite la contraseña"), " ", dos)));
  manual.hidden = true;
  const actualizar = () => {
    automatica.hidden = propia.checked; manual.hidden = !propia.checked;
    estado.textContent = propia.checked && (uno.value || dos.value) ? objecion(uno.value, dos.value) : "";
    onchange();
  };
  for (const e of [propia, uno, dos]) e.addEventListener("input", actualizar);
  const nodo = h("fieldset", { id: "clave" },
    h("legend", {}, tr("Contraseña para abrir el informe")),
    automatica, h("p", {}, h("label", {}, propia, " ", tr("Escribir mi propia contraseña"))), manual, estado,
    h("p", {}, tr("Si pierdes la contraseña no se puede recuperar. Quien la tenga puede copiar los datos. Cambiarla no afecta a las copias ya descargadas.")));
  return {
    nodo,
    clave() {
      if (!propia.checked) return generada;
      const reason = objecion(uno.value, dos.value);
      if (reason) throw new Error(reason);
      return uno.value;
    },
    lista() { return !propia.checked || !objecion(uno.value, dos.value); },
    limpiarManual() {
      uno.value = dos.value = "";
      estado.textContent = "";
    },
  };
}

window.CIFRADO = { ITER, sellar, abrir, revisar, esSobre, generar, obvia, objecion, campos };
})();
