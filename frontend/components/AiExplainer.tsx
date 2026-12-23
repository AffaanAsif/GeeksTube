"use client";

import { Fragment, useState } from "react";
import { getExplainer, type Explainer } from "@/lib/api";
import { clock } from "@/lib/format";

// `code` in the model's text becomes a code chip.
function rich(s: string) {
  return s.split(/(`[^`]+`)/g).map((p, i) =>
    p.startsWith("`") && p.endsWith("`") && p.length > 2 ? <code key={i}>{p.slice(1, -1)}</code> : <Fragment key={i}>{p}</Fragment>,
  );
}

export default function AiExplainer({ videoId, onSeek }: { videoId: string; onSeek: (t: number) => void }) {
  const [state, setState] = useState<"idle" | "load" | "done" | "err">("idle");
  const [data, setData] = useState<Explainer | null>(null);
  const [err, setErr] = useState("");

  async function run() {
    setState("load"); setErr("");
    try { setData(await getExplainer(videoId)); setState("done"); }
    catch (e) { setErr(e instanceof Error ? e.message : "Something went wrong."); setState("err"); }
  }

  return (
    <section className="aix" aria-label="AI explainer">
      <div className="aix-head">
        <div>
          <h2>AI explainer</h2>
          <p className="sub small">A short brief of this video, so you can learn without watching all of it. Click a time to jump there.</p>
        </div>
        {state !== "done" && (
          <button className="aix-go" onClick={run} disabled={state === "load"}>
            {state === "load" ? "Writing the brief…" : state === "err" ? "Try again" : "Explain this video"}
          </button>
        )}
      </div>
      {state === "load" && <div className="aix-skel" aria-live="polite"><i /><i /><i /><i /></div>}
      {state === "err" && <p className="error" role="alert">{err}</p>}
      {state === "done" && data && (
        <div className="aix-body">
          <p className="aix-tldr">{rich(data.tldr)}</p>
          <h3>Step by step</h3>
          <ol className="aix-secs">
            {data.sections.map((s, i) => (
              <li key={i}>
                <button className="aix-t" onClick={() => onSeek(s.t)} title="Jump to this part">{clock(s.t)}</button>
                <div>
                  <b>{s.title}</b>
                  <ul>{s.points.map((p, j) => <li key={j}>{rich(p)}</li>)}</ul>
                </div>
              </li>
            ))}
          </ol>
          {data.takeaways.length > 0 && (<><h3>Remember this</h3><ul className="aix-take">{data.takeaways.map((t, i) => <li key={i}>{rich(t)}</li>)}</ul></>)}
          {data.terms.length > 0 && (<><h3>Words to know</h3><dl className="aix-terms">{data.terms.map((t, i) => <Fragment key={i}><dt>{t.term}</dt><dd>{rich(t.meaning)}</dd></Fragment>)}</dl></>)}
          <p className="sub small">Written by AI from the video's captions{data.model ? ` (${data.model})` : ""}. It can make mistakes, so check anything important in the video.</p>
        </div>
      )}
    </section>
  );
}
