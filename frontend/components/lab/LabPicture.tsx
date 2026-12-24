"use client";

import type { ReactNode } from "react";
import type { GraphValue, LabFrame, LabValue, TreeNodeV } from "@/lib/lablesson";

export type VarState = Record<string, LabValue>;
type Props = { vars: VarState; before: VarState; frame: LabFrame; ptr: Record<string, string[]>; start?: [string, string][]; bars?: boolean };

const ORDER: Record<string, number> = { tree: 0, ll: 1, g: 2, m: 3, a: 4, r: 5, d: 6, c: 7, o: 8, s: 9 };
const nice = (k: string) => k.replace(/_/g, " ");

function Cells({ v, old, hot, labels, bars }: { v: string[]; old?: string[]; hot: string[]; labels: Record<number, string[]>; bars?: boolean }) {
  if (!v.length) return <p className="lv-empty">empty</p>;
  const wide = Math.max(...v.map((x) => x.length)) > 3;
  const anyLabel = Object.keys(labels).length > 0;
  const nums = v.map(Number), top = Math.max(...nums);
  const tall = bars && v.length > 2 && v.length < 13 && top > 1 && nums.every((n) => Number.isFinite(n) && n >= 0);
  return (
    <div className={`lv-cells${wide ? " wide" : ""}${v.length > 14 ? " many" : ""}`}>
      {v.map((x, i) => (
        <div key={i} className="lv-cell">
          {anyLabel && <em>{labels[i]?.join(" ") ?? ""}</em>}
          {tall && <i className={`lv-bar${hot.includes(String(i)) ? " on" : ""}`} style={{ height: `calc(6px + var(--bar) * ${(nums[i] / top).toFixed(3)})` }} />}
          <b className={hot.includes(String(i)) ? "on" : old && old.length && old[i] !== x ? "new" : ""}>{x === " " ? "␣" : x}</b>
          <small>{i}</small>
        </div>
      ))}
    </div>
  );
}

function Grid({ v, old, hot }: { v: string[][]; old?: string[][]; hot: string[] }) {
  return (
    <div className="lv-grid" style={{ gridTemplateColumns: `repeat(${v[0].length}, minmax(0, 1fr))`, maxWidth: v[0].length * 58, fontSize: v[0].length <= 6 ? 18 : v[0].length <= 9 ? 15 : 12 }}>
      {v.flatMap((row, r) => row.map((x, c) => (
        <b key={`${r},${c}`} className={hot.includes(`${r},${c}`) ? "on" : old?.[r] && old[r][c] !== x ? "new" : ""}>{x}</b>
      )))}
    </div>
  );
}

type Placed = { id: number; x: number; y: number; val: string; label: string; mark?: string; parent: number };
function Tree({ roots }: { roots: TreeNodeV[] }) {
  const out: Placed[] = [];
  let col = 0, deep = 0;
  const walk = (n: TreeNodeV, y: number, parent: number): void => {
    if (!n) return;
    const id = out.length;
    const me: Placed = { id, x: 0, y, val: n[0], label: n[3], mark: n[4], parent };
    out.push(me);
    deep = Math.max(deep, y);
    walk(n[1], y + 1, id);
    me.x = col++;
    walk(n[2], y + 1, id);
  };
  roots.forEach((r) => { walk(r, 0, -1); col += 0.6; });
  const W = Math.max(col, 3) * 62, H = (deep + 1) * 78 + 22;
  const X = (p: Placed) => p.x * 62 + 34, Y = (p: Placed) => p.y * 78 + 28;
  return (
    <svg preserveAspectRatio="xMinYMid meet" className="lv-svg" viewBox={`0 0 ${W + 10} ${H}`} style={{ maxWidth: W + 10 }} role="img" aria-label={`Tree with ${out.length} nodes`}>
      {out.filter((p) => p.parent >= 0).map((p) => <line key={p.id} x1={X(out[p.parent])} y1={Y(out[p.parent])} x2={X(p)} y2={Y(p)} />)}
      {out.map((p) => {
        const w = Math.max(44, p.val.length * 9.5 + 20);
        return (
          <g key={p.id} className={p.label ? "on" : p.mark === "red" ? "red" : ""}>
            <rect x={X(p) - w / 2} y={Y(p) - 22} width={w} height={44} rx={22} />
            <text x={X(p)} y={Y(p) + 6}>{p.val}</text>
            {(p.label || p.mark) && <text className="lb" x={X(p)} y={Y(p) + 37}>{[p.label, p.mark].filter(Boolean).join(", ")}</text>}
          </g>
        );
      })}
    </svg>
  );
}

function Graph({ g }: { g: GraphValue }) {
  const n = g.n.length, R = n > 7 ? 150 : 125, CX = 250, CY = R + 36;
  const at = new Map(g.n.map((x, i) => [x, [CX + Math.sin((i / n) * 2 * Math.PI) * R * 1.45, CY - Math.cos((i / n) * 2 * Math.PI) * R] as const]));
  const has = new Set(g.e.map(([a, b]) => `${a}|${b}`));
  const edges = g.e.filter(([a, b], i) => !has.has(`${b}|${a}`) || g.e.findIndex(([x, y]) => (x === a && y === b) || (x === b && y === a)) === i);
  return (
    <svg preserveAspectRatio="xMinYMid meet" className="lv-svg lv-graph" viewBox={`0 0 500 ${CY + R + 36}`} style={{ maxWidth: 560 }} role="img" aria-label={`Graph with ${n} points`}>
      <defs><marker id="lv-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" /></marker></defs>
      {edges.map(([a, b, w], i) => {
        const p = at.get(a), q = at.get(b);
        if (!p || !q || a === b) return null;
        const oneWay = !has.has(`${b}|${a}`), len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, cut = 26 + (Math.abs(q[0] - p[0]) / len) * Math.max(0, b.length * 4.6 - 14);
        const ex = q[0] - ((q[0] - p[0]) / len) * cut, ey = q[1] - ((q[1] - p[1]) / len) * cut;
        return (
          <g key={i}>
            <line x1={p[0]} y1={p[1]} x2={oneWay ? ex : q[0]} y2={oneWay ? ey : q[1]} markerEnd={oneWay ? "url(#lv-arrow)" : undefined} />
            {w !== undefined && <text className="w" x={(p[0] * 0.56 + q[0] * 0.44)} y={(p[1] * 0.56 + q[1] * 0.44) + 5}>{w}</text>}
          </g>
        );
      })}
      {g.n.map((x) => {
        const [cx, cy] = at.get(x)!, w = Math.max(46, x.length * 9.2 + 22);
        return (
          <g key={x} className={g.on.includes(x) ? "on" : g.d.includes(x) ? "done" : ""}>
            <rect x={cx - w / 2} y={cy - 23} width={w} height={46} rx={23} />
            <text x={cx} y={cy + 6}>{x}</text>
          </g>
        );
      })}
    </svg>
  );
}

function Chain({ v }: { v: [string, string][]; }) {
  return <>{v.map(([x, label], i) => <span key={i} className={label ? "on" : ""}><b>{x}</b>{label && <em>{label}</em>}<i>→</i></span>)}</>;
}

// Points and the line y = wx + b, for lessons that fit one.
function Fit({ xs, ys, w, b }: { xs: number[]; ys: number[]; w: number; b: number }) {
  const W = 420, H = 250, mx = Math.max(...xs) * 1.08, my = Math.max(...ys) * 1.15;
  const X = (x: number) => 30 + (x / mx) * (W - 40), Y = (y: number) => H - 24 - (y / my) * (H - 34);
  return (
    <svg preserveAspectRatio="xMinYMid meet" className="lv-svg lv-fit" viewBox={`0 0 ${W} ${H}`} style={{ maxWidth: 520 }} role="img" aria-label={`The line y = ${w}x + ${b} and ${xs.length} points`}>
      <line x1={30} y1={H - 24} x2={W - 6} y2={H - 24} /><line x1={30} y1={6} x2={30} y2={H - 24} />
      {xs.map((x, i) => <line key={i} className="gap" x1={X(x)} x2={X(x)} y1={Y(ys[i])} y2={Y(w * x + b)} />)}
      <line className="fit" x1={X(0)} y1={Y(b)} x2={X(mx)} y2={Y(w * mx + b)} />
      {xs.map((x, i) => <circle key={i} cx={X(x)} cy={Y(ys[i])} r={6} />)}
    </svg>
  );
}

export default function LabPicture({ vars, before, frame, ptr, start, bars }: Props) {
  const names = Object.keys(vars).sort((a, b) => ORDER[vars[a].t] - ORDER[vars[b].t]);
  const big: ReactNode[] = [], small: string[] = [];
  if (start) return (
    <div className="lv">
      <div className="lv-box">
        <h3>{start.length ? "Ready. This goes in" : "Ready to run"}</h3>
        {start.length > 0 && <dl className="lv-start">{start.map(([k, v]) => <div key={k + v}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
      </div>
    </div>
  );
  const pts = [vars.xs, vars.ys], wb = [vars.w, vars.b];
  if (pts[0]?.t === "a" && pts[1]?.t === "a" && wb[0]?.t === "s" && wb[1]?.t === "s") big.push(<Fit key="fit" xs={pts[0].v.map(Number)} ys={pts[1].v.map(Number)} w={Number(wb[0].v)} b={Number(wb[1].v)} />);
  const fitted = big.length > 0;
  for (const k of names) {
    const v = vars[k], old = before[k], hot = frame.h?.[k] ?? [];
    let body: ReactNode = null;
    if (fitted && (k === "xs" || k === "ys")) continue;
    if (v.t === "s") { small.push(k); continue; }
    if (v.t === "a") {
      const labels: Record<number, string[]> = {};
      for (const p of ptr[k] ?? []) {
        const pv = vars[p];
        if (pv?.t === "s" && /^-?\d+$/.test(pv.v)) { const n = Number(pv.v); if (n >= 0 && n < v.v.length) (labels[n] ??= []).push(p); }
      }
      const at = frame.i?.[k];
      if (at) (labels[at[1]] ??= []).push(at[0]);
      body = <Cells v={v.v} old={old?.t === "a" ? old.v : undefined} hot={hot.length || !at ? hot : [String(at[1])]} labels={labels} bars={bars} />;
    } else if (v.t === "m") body = <Grid v={v.v} old={old?.t === "m" ? old.v : undefined} hot={hot} />;
    else if (v.t === "tree") body = <Tree roots={v.v} />;
    else if (v.t === "g") body = <Graph g={v} />;
    else if (v.t === "ll") body = v.v.map(([chain, end], i) => (
      <div key={i} className="lv-chain"><Chain v={chain} /><small>{end === null ? "end" : `back to ${end}`}</small></div>
    ));
    else if (v.t === "d" || v.t === "o") {
      const was = new Map(old && (old.t === "d" || old.t === "o") ? old.v : []);
      body = v.v.length ? (
        <dl className="lv-pairs">{v.v.map(([a, b], i) => <div key={i} className={hot.includes(a) ? "on" : old && was.get(a) !== b ? "new" : ""}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
      ) : <p className="lv-empty">empty</p>;
      if (v.t === "d" && v.n > v.v.length) body = <>{body}<p className="lv-empty">and {v.n - v.v.length} more</p></>;
    } else if (v.t === "c") {
      const was = old?.t === "c" ? old.v : null;
      body = v.v.length ? <div className="lv-chips">{v.v.map((x) => <span key={x} className={was && !was.includes(x) ? "new" : ""}>{x}</span>)}</div> : <p className="lv-empty">empty</p>;
    } else if (v.t === "r") {
      const was = old?.t === "r" ? old.v : null;
      body = v.v.length ? <ol className="lv-rows">{v.v.map((x, i) => <li key={i} className={frame.i?.[k]?.[1] === i || hot.some((h) => h.split(",")[0] === String(i)) ? "on" : was && was[i] !== x ? "new" : ""}>{x || " "}</li>)}</ol> : <p className="lv-empty">empty</p>;
      if (v.n > v.v.length) body = <>{body}<p className="lv-empty">and {v.n - v.v.length} more</p></>;
    }
    const title = v.t === "tree" || v.t === "ll" ? "" : nice(k);
    big.push(<div key={k} className={`lv-box t-${v.t}`}>{title && <h3>{title}</h3>}{body}</div>);
  }
  return (
    <div className="lv">
      {frame.s && frame.s.length > 0 && (
        <div className="lv-box lv-stack"><h3>Calls, newest last</h3><div className="lv-calls">{frame.s.map((x, i) => <code key={i} className={i === frame.s!.length - 1 ? "on" : ""}>{x}</code>)}</div></div>
      )}
      {big}
      {small.length > 0 && (
        <dl className="lv-vals">
          {small.map((k) => {
            const v = vars[k] as { t: "s"; v: string }, o = before[k];
            return <div key={k} className={!o || o.t !== "s" || o.v !== v.v ? "new" : ""}><dt>{nice(k)}</dt><dd>{v.v}</dd></div>;
          })}
        </dl>
      )}
    </div>
  );
}
