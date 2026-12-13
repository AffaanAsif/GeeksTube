"use client";

import { useMemo, useState } from "react";
import type { Lang } from "@/lib/lab";
import { CodePanel, Controls, Costs, LangTabs, Message, useLang, useStepper, type Line } from "./kit";

type Op = { k: "append" | "prepend" | "insertAfter" | "remove"; v: number; after?: number };
type Frame = { key: string; vals: number[]; hl: number; msg: string };

const DEFAULT_OPS: Op[] = [
  { k: "append", v: 10 }, { k: "append", v: 20 }, { k: "append", v: 30 },
  { k: "prepend", v: 5 }, { k: "insertAfter", v: 15, after: 10 }, { k: "remove", v: 20 },
];
const MAX_OPS = 12;

function build(ops: Op[]): Frame[] {
  let vals: number[] = [];
  const out: Frame[] = [{ key: "init", vals: [], hl: -1, msg: "An empty list. head points to null, so there is nothing to walk through yet." }];
  ops.forEach((op, i) => {
    const key = `op${i}`;
    if (op.k === "append") {
      vals = [...vals, op.v];
      out.push({ key, vals, hl: vals.length - 1, msg: vals.length === 1
        ? `append(${op.v}): the list was empty, so the new node becomes both the head and the tail.`
        : `append(${op.v}): the old tail now points to the new node, and tail moves to it. One step, because we keep a tail pointer.` });
    } else if (op.k === "prepend") {
      vals = [op.v, ...vals];
      out.push({ key, vals, hl: 0, msg: `prepend(${op.v}): the new node points to the old head, then head moves to the new node.` });
    } else if (op.k === "insertAfter") {
      const at = vals.indexOf(op.after ?? -1);
      if (at < 0) out.push({ key, vals, hl: -1, msg: `insertAfter(${op.after}, ${op.v}): ${op.after} is not in the list, so nothing changes.` });
      else {
        vals = [...vals.slice(0, at + 1), op.v, ...vals.slice(at + 1)];
        out.push({ key, vals, hl: at + 1, msg: `insertAfter(${op.after}, ${op.v}): walk to ${op.after}, point the new node at what ${op.after} pointed to, then point ${op.after} at the new node.` });
      }
    } else {
      const at = vals.indexOf(op.v);
      if (at < 0) out.push({ key, vals, hl: -1, msg: `remove(${op.v}): ${op.v} is not in the list, so nothing changes.` });
      else {
        vals = vals.filter((_, j) => j !== at);
        out.push({ key, vals, hl: Math.max(0, at - 1), msg: at === 0
          ? `remove(${op.v}): it was the head, so head moves on to the next node.`
          : `remove(${op.v}): the node before it now skips over it and points straight to the next one.` });
      }
    }
  });
  return out;
}

function opText(lang: Lang, op: Op): string {
  const snake = lang === "python" || lang === "rust";
  const semi = lang === "python" ? "" : ";";
  if (op.k === "insertAfter") return `list.${snake ? "insert_after" : "insertAfter"}(${op.after}, ${op.v})${semi}`;
  return `list.${op.k}(${op.v})${semi}`;
}
const HEAD: Record<Lang, string> = {
  python: "list = LinkedList()",
  javascript: "const list = new LinkedList();",
  cpp: "LinkedList list;",
  rust: "let mut list = LinkedList::new();",
};
const FILE: Record<Lang, string> = { python: "linked_list.py", javascript: "linkedList.js", cpp: "linked_list.cpp", rust: "linked_list.rs" };

export default function ListLab() {
  const [lang, setLang] = useLang();
  const [ops, setOps] = useState<Op[]>(DEFAULT_OPS);
  const [val, setVal] = useState("40");
  const [after, setAfter] = useState("10");
  const frames = useMemo(() => build(ops), [ops]);
  const st = useStepper(frames.length, 5);
  const f = frames[st.step];

  const lines: Line[] = [{ key: "init", text: HEAD[lang] }, ...ops.map((op, i) => ({ key: `op${i}`, text: opText(lang, op) }))];

  function add(k: Op["k"]) {
    const v = parseInt(val, 10);
    if (!Number.isFinite(v) || ops.length >= MAX_OPS) return;
    const op: Op = k === "insertAfter" ? { k, v, after: parseInt(after, 10) || 0 } : { k, v };
    setOps([...ops, op]);
    st.stop();
    st.go(ops.length + 1);
  }
  const last = f.vals.length - 1;

  return (
    <>
      <LangTabs lang={lang} onChange={setLang} />
      <div className="lab-split">
        <CodePanel lang={lang} file={FILE[lang]} lines={lines} active={f.key}>
          <div className="lab-try">
            <span>Try your own</span>
            <input aria-label="Value" inputMode="numeric" value={val} onChange={(e) => setVal(e.target.value)} />
            <button onClick={() => add("append")}>append</button>
            <button onClick={() => add("prepend")}>prepend</button>
            <button onClick={() => add("remove")}>remove</button>
            <button onClick={() => add("insertAfter")}>insert after</button>
            <input aria-label="Insert after this value" inputMode="numeric" value={after} onChange={(e) => setAfter(e.target.value)} />
            <button className="ghost" onClick={() => { setOps(DEFAULT_OPS); st.go(0); st.stop(); }}>Reset</button>
            <button className="ghost" onClick={() => { setOps([]); st.go(0); st.stop(); }}>Clear</button>
          </div>
        </CodePanel>
        <section className="lab-pane lab-vis" aria-label="Picture">
          <div className="lab-ph"><b>Picture</b><span className="lab-tag">{f.vals.length} {f.vals.length === 1 ? "node" : "nodes"}</span></div>
          <div className="lab-stage lab-nodes" role="img" aria-label={`Linked list: ${f.vals.join(", ") || "empty"}`}>
            {f.vals.map((v, i) => (
              <div key={`${i}-${v}`} className="lab-node-wrap">
                <span className="lab-nodetag">{i === 0 ? "head" : ""}{i === 0 && i === last ? " · " : ""}{i === last ? "tail" : ""}</span>
                <div className={`lab-node${i === f.hl ? " hot" : ""}`}>{v}</div>
                <span className="lab-arrow" aria-hidden="true">→</span>
              </div>
            ))}
            <div className="lab-null">null</div>
          </div>
          <Message step={st.step} total={frames.length}>{f.msg}</Message>
          <Controls st={st} />
        </section>
      </div>
      <Costs items={[
        { op: "append(value)", big: "O(1)", text: "We keep a tail pointer, so adding at the end takes one step however long the list is." },
        { op: "prepend(value)", big: "O(1)", text: "Only the head pointer changes. The rest of the list is untouched." },
        { op: "remove(value)", big: "O(n)", text: "We may have to walk the list from the head to find the node before the one we remove." },
      ]} />
    </>
  );
}
