"use client";

import { useMemo, useState } from "react";
import type { Lang } from "@/lib/lab";
import { CodePanel, Controls, Costs, LangTabs, Message, useLang, useStepper, type Line } from "./kit";

// 16 fixed points that roughly follow y = 4x + 1.
const X = [0.02, 0.08, 0.14, 0.2, 0.27, 0.33, 0.4, 0.47, 0.53, 0.6, 0.67, 0.73, 0.8, 0.87, 0.93, 1.0];
const NOISE = [0.5, -0.9, 0.4, -0.3, 1.1, -0.6, 0.2, 0.9, -1.2, 0.3, -0.4, 1.0, -0.8, 0.6, -0.5, 0.2];
const Y = X.map((x, i) => 4 * x + 1 + NOISE[i] * 0.35);

type Frame = { key: "call" | "grad" | "update" | "ret"; w: number; b: number; loss: number; msg: string };

function train(lr: number, epochs: number): Frame[] {
  const n = X.length;
  const loss = (w: number, b: number) => X.reduce((s, x, i) => s + (w * x + b - Y[i]) ** 2, 0) / n;
  let w = 0, b = 0;
  const F: Frame[] = [{ key: "call", w, b, loss: loss(w, b), msg: "Start with w = 0 and b = 0. That is a flat line at zero, so it is far from the points." }];
  let blown = false;
  for (let e = 1; e <= epochs; e++) {
    const l = loss(w, b);
    F.push({ key: "grad", w, b, loss: l, msg: `Epoch ${e}: measure how wrong the line is (loss ${fmt(l)}) and which way to move w and b.` });
    let dw = 0, db = 0;
    for (let i = 0; i < n; i++) {
      const err = w * X[i] + b - Y[i];
      dw += (2 * err * X[i]) / n;
      db += (2 * err) / n;
    }
    w -= lr * dw;
    b -= lr * db;
    const l2 = loss(w, b);
    const big = !Number.isFinite(l2) || l2 > F[0].loss * 50;
    F.push({ key: "update", w, b, loss: l2, msg: big
      ? "The steps are too big, so each one overshoots and the loss grows. Lower the learning rate."
      : `Move w and b a small step (learning rate ${lr}) against the gradient. The loss is now ${fmt(l2)}.` });
    if (big) { blown = true; break; }
  }
  const lastF = F[F.length - 1];
  F.push({ key: "ret", w: lastF.w, b: lastF.b, loss: lastF.loss, msg: blown
    ? "Training stopped because the loss exploded."
    : `Done. The line is y = ${lastF.w.toFixed(2)}x + ${lastF.b.toFixed(2)}.` });
  return F;
}
function fmt(n: number) {
  if (!Number.isFinite(n)) return "huge";
  return n >= 1000 ? n.toExponential(1) : n.toFixed(2);
}

type T = [string, string][];
const CODE: Record<Lang, (lr: string, ep: number) => T> = {
  python: (lr, ep) => [
    ["", "def train(x, y, lr, epochs):"],
    ["init", "    w, b = 0.0, 0.0"],
    ["", "    for epoch in range(epochs):"],
    ["grad", "        pred = w * x + b"],
    ["grad", "        err = pred - y"],
    ["grad", "        dw = 2 * (err * x).mean()"],
    ["grad", "        db = 2 * err.mean()"],
    ["update", "        w -= lr * dw"],
    ["update", "        b -= lr * db"],
    ["ret", "    return w, b"],
    ["", ""],
    ["call", `w, b = train(x, y, lr=${lr}, epochs=${ep})`],
  ],
  javascript: (lr, ep) => [
    ["", "function train(x, y, lr, epochs) {"],
    ["init", "  let w = 0, b = 0;"],
    ["", "  for (let e = 0; e < epochs; e++) {"],
    ["grad", "    let dw = 0, db = 0;"],
    ["grad", "    for (let i = 0; i < x.length; i++) {"],
    ["grad", "      const err = w * x[i] + b - y[i];"],
    ["grad", "      dw += 2 * err * x[i] / x.length;"],
    ["grad", "      db += 2 * err / x.length;"],
    ["grad", "    }"],
    ["update", "    w -= lr * dw;"],
    ["update", "    b -= lr * db;"],
    ["", "  }"],
    ["ret", "  return [w, b];"],
    ["", "}"],
    ["call", `const [w, b] = train(x, y, ${lr}, ${ep});`],
  ],
  cpp: (lr, ep) => [
    ["", "std::pair<double, double> train(const std::vector<double>& x,"],
    ["", "        const std::vector<double>& y, double lr, int epochs) {"],
    ["init", "    double w = 0, b = 0;"],
    ["", "    for (int e = 0; e < epochs; e++) {"],
    ["grad", "        double dw = 0, db = 0;"],
    ["grad", "        for (size_t i = 0; i < x.size(); i++) {"],
    ["grad", "            double err = w * x[i] + b - y[i];"],
    ["grad", "            dw += 2 * err * x[i] / x.size();"],
    ["grad", "            db += 2 * err / x.size();"],
    ["grad", "        }"],
    ["update", "        w -= lr * dw;"],
    ["update", "        b -= lr * db;"],
    ["", "    }"],
    ["ret", "    return {w, b};"],
    ["", "}"],
    ["call", `auto [w, b] = train(x, y, ${lr}, ${ep});`],
  ],
  rust: (lr, ep) => [
    ["", "fn train(x: &[f64], y: &[f64], lr: f64, epochs: usize) -> (f64, f64) {"],
    ["init", "    let (mut w, mut b) = (0.0, 0.0);"],
    ["", "    for _ in 0..epochs {"],
    ["grad", "        let (mut dw, mut db) = (0.0, 0.0);"],
    ["grad", "        for i in 0..x.len() {"],
    ["grad", "            let err = w * x[i] + b - y[i];"],
    ["grad", "            dw += 2.0 * err * x[i] / x.len() as f64;"],
    ["grad", "            db += 2.0 * err / x.len() as f64;"],
    ["grad", "        }"],
    ["update", "        w -= lr * dw;"],
    ["update", "        b -= lr * db;"],
    ["", "    }"],
    ["ret", "    (w, b)"],
    ["", "}"],
    ["call", `let (w, b) = train(&x, &y, ${lr}, ${ep});`],
  ],
};
const FILE: Record<Lang, string> = { python: "train.py", javascript: "train.js", cpp: "train.cpp", rust: "train.rs" };

const W = 560, H = 250, PX = 44, PB = 26;
const sx = (x: number) => PX + x * (W - PX - 14);
const sy = (y: number) => H - PB - (Math.max(-1, Math.min(y, 7)) / 7) * (H - PB - 12);

export default function FitLab() {
  const [lang, setLang] = useLang();
  const [lr, setLr] = useState(0.4);
  const [epochs, setEpochs] = useState(30);
  const F = useMemo(() => train(lr, epochs), [lr, epochs]);
  const st = useStepper(F.length, 13);
  const f = F[st.step];
  const lines: Line[] = CODE[lang](String(lr), epochs).map(([key, text]) => ({ key, text }));
  function change(fn: () => void) { st.stop(); st.go(0); fn(); }

  const cap = Math.max(F[0].loss, 1) * 1.2;
  const lw = 560, lh = 110;
  const pts = F.filter((x) => x.key === "update").map((x) => x.loss);
  pts.unshift(F[0].loss);
  const shown = F.slice(0, st.step + 1).filter((x) => x.key === "update" || x.key === "call").map((x) => x.loss);
  const lx = (i: number) => 44 + (i / Math.max(1, pts.length - 1)) * (lw - 58);
  const ly = (v: number) => lh - 18 - (Math.min(v, cap) / cap) * (lh - 30);
  const path = (arr: number[]) => arr.map((v, i) => `${lx(i).toFixed(1)},${ly(v).toFixed(1)}`).join(" ");
  const epoch = f.key === "call" ? 0 : Math.ceil(F.slice(0, st.step + 1).filter((x) => x.key === "grad").length);

  return (
    <>
      <LangTabs lang={lang} onChange={setLang} />
      <div className="lab-split">
        <CodePanel lang={lang} file={FILE[lang]} lines={lines} active={f.key}>
          <div className="lab-sliders">
            <label>Learning rate<input type="range" min={0.05} max={1} step={0.05} value={lr} onChange={(e) => change(() => setLr(parseFloat(e.target.value)))} /><output>{lr.toFixed(2)}</output></label>
            <label>Epochs<input type="range" min={5} max={60} step={1} value={epochs} onChange={(e) => change(() => setEpochs(parseInt(e.target.value, 10)))} /><output>{epochs}</output></label>
          </div>
        </CodePanel>
        <section className="lab-pane lab-vis" aria-label="Picture">
          <div className="lab-ph">
            <b>Fit</b>
            <span className="lab-legend"><i className="c-cmp" />Model<i className="c-swap" style={{ background: "var(--lab-red)" }} />Error</span>
          </div>
          <div className="lab-stage lab-chart">
            <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Line y = ${f.w.toFixed(2)}x + ${f.b.toFixed(2)} fitted to 16 points`}>
              {[0, 2, 4, 6].map((g) => <line key={g} x1={PX} x2={W - 14} y1={sy(g)} y2={sy(g)} className="grid" />)}
              <line x1={PX} x2={W - 14} y1={H - PB} y2={H - PB} className="axis" />
              <line x1={PX} x2={PX} y1={8} y2={H - PB} className="axis" />
              <svg x={PX} y={0} width={W - PX - 14} height={H - PB} viewBox={`${PX} 0 ${W - PX - 14} ${H - PB}`} overflow="hidden">
                {X.map((x, i) => <line key={`e${i}`} x1={sx(x)} x2={sx(x)} y1={sy(Y[i])} y2={sy(f.w * x + f.b)} className="err" />)}
                <line x1={sx(0)} y1={sy(f.b)} x2={sx(1)} y2={sy(f.w + f.b)} className="model" />
                {X.map((x, i) => <circle key={i} cx={sx(x)} cy={sy(Y[i])} r={4.5} className="pt" />)}
              </svg>
              <text x={W - 150} y={22} className="eq">y = {f.w.toFixed(2)}x + {f.b.toFixed(2)}</text>
            </svg>
            <svg viewBox={`0 0 ${lw} ${lh}`} role="img" aria-label="Loss over epochs" className="lossline">
              <line x1={44} x2={lw - 14} y1={lh - 18} y2={lh - 18} className="axis" />
              <line x1={44} x2={44} y1={6} y2={lh - 18} className="axis" />
              <polyline points={path(pts)} className="future" fill="none" />
              <polyline points={path(shown)} className="past" fill="none" />
              <circle cx={lx(shown.length - 1)} cy={ly(shown[shown.length - 1])} r={5} className="now" />
              <text x={50} y={16} className="axl">loss</text>
              <text x={lw - 52} y={lh - 4} className="axl">epoch</text>
            </svg>
            <div className="lab-stats"><span>Epoch <b>{epoch}</b></span><span>Loss <b className="amber">{fmt(f.loss)}</b></span><span>w <b>{f.w.toFixed(2)}</b></span><span>b <b>{f.b.toFixed(2)}</b></span></div>
          </div>
          <Message step={st.step} total={F.length}>{f.msg}</Message>
          <Controls st={st} />
        </section>
      </div>
      <Costs items={[
        { op: "Learning rate too small", big: "Slow", text: "The line moves a tiny bit each epoch, so it needs many epochs to settle." },
        { op: "Learning rate just right", big: "Smooth", text: "The loss falls quickly at first, then flattens out as the line fits the points." },
        { op: "Learning rate too big", big: "Blows up", text: "Each step overshoots the best line, so the loss grows. Try 0.9 and press play." },
      ]} />
    </>
  );
}
