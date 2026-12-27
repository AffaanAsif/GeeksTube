import { useSyncExternalStore } from "react";

// Phones only. Tablets, laptops and desktops get the full tools. Keep in step with the same query in globals.css.
export const PHONE = "(max-width: 599px), (max-height: 500px) and (pointer: coarse)";

const watch = (changed: () => void) => {
  const m = window.matchMedia(PHONE);
  m.addEventListener("change", changed);
  return () => m.removeEventListener("change", changed);
};

// null on the server, before the screen size is known.
export const usePhone = () => useSyncExternalStore<boolean | null>(watch, () => window.matchMedia(PHONE).matches, () => null);
