// JavaScript runner for the practice terminal. It has no network: see lock.js and the headers in next.config.mjs.
importScripts("/term/lock.js");
let out = "", err = "";
const show = (x) => { if (typeof x === "string") return x; if (typeof x === "function") return String(x); try { const j = JSON.stringify(x); if (j === undefined) return String(x); return j.length > 70 && typeof x === "object" ? JSON.stringify(x, null, 1) : j; } catch (e) { return String(x); } };
const fmt = (a) => a.map(show).join(" ");
console.log = (...a) => { out += fmt(a) + "\n"; };
console.info = console.log;
console.error = (...a) => { err += fmt(a) + "\n"; };
console.warn = console.error;
self.onmessage = async (e) => {
  const { id, code } = e.data;
  out = ""; err = "";
  try {
    let r = (0, eval)(code.replace(/^\s*(let|const)\s+/gm, "var "));
    if (r && typeof r.then === "function") r = await r;
    if (r !== undefined) out += (typeof r === "string" ? JSON.stringify(r) : show(r)) + "\n";
  } catch (ex) { err += String((ex && ex.name ? ex.name + ": " + ex.message : ex)) + "\n"; }
  self.postMessage({ id, out, err });
};
