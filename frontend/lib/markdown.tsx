// A small, safe Markdown renderer for README files. It builds React elements directly (never raw HTML),
// so a README cannot inject scripts. It covers what READMEs use: headings, lists, code, links, images,
// bold, italic, quotes and tables. Anything else shows as plain text.
import type { ReactNode } from "react";

type Fix = (url: string, kind: "src" | "href") => string;

function inline(text: string, fix: Fix, key = "i"): ReactNode[] {
  // turn simple HTML images into Markdown images, drop other tags
  text = text.replace(/<img[^>]*?src=["']([^"']+)["'][^>]*?(?:alt=["']([^"']*)["'])?[^>]*>/gi, (_m, s, a) => `![${a || ""}](${s})`)
    .replace(/<br\s*\/?>/gi, "\n").replace(/<\/?[a-z][^>]*>/gi, "");
  const out: ReactNode[] = [];
  let i = 0, buf = "", n = 0;
  const flush = () => { if (buf) { out.push(buf); buf = ""; } };
  const closeBracket = (from: number) => {
    let d = 0;
    for (let j = from; j < text.length; j++) {
      if (text[j] === "[") d++;
      else if (text[j] === "]" && --d === 0) return j;
    }
    return -1;
  };
  while (i < text.length) {
    const c = text[i];
    if (c === "`") {
      const e = text.indexOf("`", i + 1);
      if (e > i) { flush(); out.push(<code key={`${key}c${n++}`}>{text.slice(i + 1, e)}</code>); i = e + 1; continue; }
    }
    if (c === "!" && text[i + 1] === "[" || c === "[") {
      const img = c === "!";
      const open = img ? i + 1 : i;
      const close = closeBracket(open);
      if (close > 0 && text[close + 1] === "(") {
        const end = text.indexOf(")", close + 2);
        if (end > 0) {
          const label = text.slice(open + 1, close);
          const url = text.slice(close + 2, end).trim().split(/\s+/)[0];
          flush();
          if (img) out.push(<img key={`${key}m${n++}`} src={fix(url, "src")} alt={label} loading="lazy" />);
          else out.push(<a key={`${key}a${n++}`} href={fix(url, "href")} target="_blank" rel="noopener noreferrer">{inline(label, fix, `${key}a${n}`)}</a>);
          i = end + 1; continue;
        }
      }
    }
    if ((c === "*" || c === "_") && text[i + 1] === c) {
      const e = text.indexOf(c + c, i + 2);
      if (e > i + 2) { flush(); out.push(<strong key={`${key}b${n++}`}>{inline(text.slice(i + 2, e), fix, `${key}b${n}`)}</strong>); i = e + 2; continue; }
    }
    if (c === "*" && text[i + 1] && text[i + 1] !== " ") {
      const e = text.indexOf("*", i + 1);
      if (e > i + 1) { flush(); out.push(<em key={`${key}e${n++}`}>{inline(text.slice(i + 1, e), fix, `${key}e${n}`)}</em>); i = e + 1; continue; }
    }
    const m = c === "h" && /^https?:\/\/[^\s<>)\]]+/.exec(text.slice(i));
    if (m) { flush(); out.push(<a key={`${key}u${n++}`} href={m[0]} target="_blank" rel="noopener noreferrer">{m[0]}</a>); i += m[0].length; continue; }
    buf += c; i++;
  }
  flush();
  return out;
}

const cells = (l: string) => l.trim().replace(/^\||\|$/g, "").split("|").map((x) => x.trim());

export function renderMarkdown(src: string, fix: Fix): ReactNode[] {
  src = src.replace(/<!--[\s\S]*?-->/g, "").replace(/\r\n?/g, "\n");
  const lines = src.split("\n");
  const out: ReactNode[] = [];
  let i = 0, k = 0;
  const key = () => `b${k++}`;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    const fence = /^\s*(```|~~~)/.exec(line);
    if (fence) {
      const code: string[] = []; i++;
      while (i < lines.length && !lines[i].trim().startsWith(fence[1])) code.push(lines[i++]);
      i++;
      out.push(<pre key={key()}><code>{code.join("\n")}</code></pre>);
      continue;
    }
    const h = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line);
    if (h) {
      const Tag = `h${Math.min(h[1].length + 1, 6)}` as "h2";
      out.push(<Tag key={key()}>{inline(h[2], fix)}</Tag>); i++; continue;
    }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) { out.push(<hr key={key()} />); i++; continue; }
    if (line.trim().startsWith(">")) {
      const q: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) q.push(lines[i++].replace(/^\s*>\s?/, ""));
      out.push(<blockquote key={key()}>{renderMarkdown(q.join("\n"), fix)}</blockquote>); continue;
    }
    if (line.includes("|") && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(lines[i + 1] ?? "")) {
      const head = cells(line); i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].includes("|") && lines[i].trim()) rows.push(cells(lines[i++]));
      out.push(
        <table key={key()}>
          <thead><tr>{head.map((c, x) => <th key={x}>{inline(c, fix)}</th>)}</tr></thead>
          <tbody>{rows.map((r, y) => <tr key={y}>{r.map((c, x) => <td key={x}>{inline(c, fix)}</td>)}</tr>)}</tbody>
        </table>,
      );
      continue;
    }
    const li = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/.exec(line);
    if (li) {
      const ordered = /\d/.test(li[2]);
      const base = li[1].length;
      const items: { text: string; depth: number }[] = [];
      while (i < lines.length) {
        const m = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/.exec(lines[i]);
        if (m) { items.push({ text: m[3], depth: Math.min(Math.floor((m[1].length - base) / 2), 3) }); i++; }
        else if (lines[i].trim() && /^\s{2,}\S/.test(lines[i]) && items.length) { items[items.length - 1].text += " " + lines[i].trim(); i++; }
        else break;
      }
      const List = ordered ? "ol" : "ul";
      out.push(
        <List key={key()}>
          {items.map((it, x) => <li key={x} style={{ marginLeft: Math.max(it.depth, 0) * 18 }}>{inline(it.text, fix)}</li>)}
        </List>,
      );
      continue;
    }
    const para: string[] = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|\s*(```|~~~)|\s*>|\s*([-*+]|\d+[.)])\s)/.test(lines[i])) para.push(lines[i++]);
    if (!para.length) { para.push(lines[i++]); }
    out.push(<p key={key()}>{inline(para.join("\n"), fix)}</p>);
  }
  return out;
}
