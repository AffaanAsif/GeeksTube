"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

/** A horizontal row of cards with left and right arrow buttons (shown only when there is more to scroll). */
export default function ScrollRow({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [left, setLeft] = useState(false);
  const [right, setRight] = useState(false);

  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setLeft(el.scrollLeft > 4);
    setRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    update();
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [update, children]);

  const go = (dir: -1 | 1) => {
    const el = ref.current;
    if (el) el.scrollBy({ left: dir * Math.max(240, el.clientWidth * 0.8), behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  return (
    <div className="row-wrap">
      {left && <button type="button" className="row-arrow row-left" aria-label="Scroll left" onClick={() => go(-1)}>&#8249;</button>}
      <div className="shelf-row" ref={ref} onScroll={update}>{children}</div>
      {right && <button type="button" className="row-arrow row-right" aria-label="Scroll right" onClick={() => go(1)}>&#8250;</button>}
    </div>
  );
}
