// Python runner (Pyodide) for the practice terminal. After it starts, the network is switched off.
importScripts("https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js");
let py = null, out = "", err = "";
const BLOCK = [
  "import sys",
  "for _m in ['socket','ssl','urllib.request','http.client','http.server','ftplib','smtplib','poplib','imaplib','telnetlib','xmlrpc.client','webbrowser','micropip','pyodide.http']:",
  "    sys.modules[_m] = None",
  "del _m",
].join("\n");
self.onmessage = async (e) => {
  const { id, code } = e.data;
  out = ""; err = "";
  try {
    if (!py) {
      py = await loadPyodide();
      py.runPython(BLOCK);
      importScripts("/term/lock.js");
      py.setStdout({ batched: (s) => { out += s + "\n"; } });
      py.setStderr({ batched: (s) => { err += s + "\n"; } });
      py.setStdin({ stdin: () => undefined });
    }
    const r = await py.runPythonAsync(code);
    if (r !== undefined && r !== null) { const rep = py.globals.get("repr"); out += rep(r) + "\n"; rep.destroy && rep.destroy(); }
    if (r && r.destroy) r.destroy();
  } catch (ex) { err += String((ex && ex.message) || ex).split("\n").filter(Boolean).slice(-3).join("\n") + "\n"; }
  self.postMessage({ id, out, err });
};
