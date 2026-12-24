import type { ReactNode } from "react";

export type Lang = "python" | "javascript" | "cpp" | "rust";

const KW: Record<Lang, string> = {
  python: "def return for in if elif else import as assert class not and or None True False while lambda",
  javascript: "function return for let const if else of class new null true false while this var",
  cpp: "int void bool return for if else auto const class struct new nullptr true false while using namespace double size_t char",
  rust: "fn let mut return for in if else impl struct pub self Some None true false while use bool usize f64 i32",
};
const RE_PY = /(#.*)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(\b\d+(?:\.\d+)?\b)|([A-Za-z_]\w*)(\()?|(\s+|.)/g;
const RE_C = /(\/\/.*)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(\b\d+(?:\.\d+)?\b)|([A-Za-z_]\w*)(\()?|(\s+|.)/g;

// Tiny syntax colouring: enough to make the code readable, not a full parser.
export function hl(text: string, lang: Lang): ReactNode[] {
  const kw = new Set(KW[lang].split(" "));
  const out: ReactNode[] = [];
  let i = 0;
  for (const m of text.matchAll(lang === "python" ? RE_PY : RE_C)) {
    const [all, com, str, num, id, paren] = m;
    let cls = "";
    if (com) cls = "lab-c";
    else if (str) cls = "lab-s";
    else if (num) cls = "lab-n";
    else if (id) cls = kw.has(id) ? "lab-k" : paren ? "lab-f" : "";
    out.push(cls ? <span key={i++} className={cls}>{all}</span> : all);
  }
  return out;
}
