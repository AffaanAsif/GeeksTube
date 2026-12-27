"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import PhoneNote from "@/components/PhoneNote";
import PracticePanel from "@/components/PracticePanel";
import { usePhone } from "@/lib/usePhone";

function Practice() {
  const sp = useSearchParams();
  const router = useRouter();
  const v = sp.get("v") ?? "";
  const topic = (sp.get("topic") ?? "").trim();
  const [input, setInput] = useState(topic);

  return (
    <div className="quiz">
      <div className="section-head"><h2>Practice coding</h2><span>Write code, run it, and get it checked</span></div>
      <form onSubmit={(e) => { e.preventDefault(); if (input.trim().length >= 2) router.push(`/practice?topic=${encodeURIComponent(input.trim())}`); }}
            style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
        <input aria-label="Practice topic" className="pill" style={{ minWidth: 260 }} value={input} onChange={(e) => setInput(e.target.value)}
               placeholder="A topic, for example Python loops" />
        <button className="pill on" type="submit">Find problems</button>
      </form>
      {!v && topic.length < 2 && <p className="sub">Type a topic, or open Practice from any video, to get problems with tests.</p>}
      {(v || topic.length >= 2) && <PracticePanel key={v || topic} videoId={v || undefined} topic={v ? undefined : topic} />}
    </div>
  );
}

export default function PracticePage() {
  const phone = usePhone();
  if (phone === null) return null;
  if (phone) return <PhoneNote what="The code editor" back={["/", "Go to home"]} />;
  return <Suspense fallback={null}><Practice /></Suspense>;
}
