// Server only: reads the lesson files at build time.
import { readFile } from "node:fs/promises";
import path from "node:path";
import index from "./lab-index.json";
import { CONCEPTS } from "./labconcepts";
import type { LabLesson } from "./lablesson";

// [number, slug, description, steps]
export const LAB_INDEX = index as [number, string, string, number][];
export const LAB_SLUGS = LAB_INDEX.map((r) => r[1]);

// The four starter lessons at the top of /lab, in reading order. They come before lesson 001.
export const START: [string, string][] = [["linked-list", "Linked list"], ["sorting", "Sorting"], ["fit-a-line", "Gradient descent"], ["unit-tests", "Unit tests"]];
export const ALL_SLUGS = [...START.map((s) => s[0]), ...LAB_SLUGS];

export async function getLab(slug: string): Promise<LabLesson | null> {
  if (!ALL_SLUGS.includes(slug)) return null;
  return JSON.parse(await readFile(path.join(process.cwd(), "data", "lab", `${slug}.json`), "utf8")) as LabLesson;
}

export function neighbours(slug: string) {
  const i = ALL_SLUGS.indexOf(slug);
  const at = (k: number) => {
    if (k < 0 || k >= ALL_SLUGS.length) return null;
    return k < START.length ? { slug: START[k][0], title: START[k][1] } : { slug: ALL_SLUGS[k], title: CONCEPTS[LAB_INDEX[k - START.length][0] - 1].title };
  };
  return { prev: at(i - 1), next: at(i + 1) };
}

// The lessons closest to this one in the same topic, so every lesson is linked from several others.
export function related(n: number, count: number) {
  if (n < 1) return [];
  const cat = CONCEPTS[n - 1].cat, same = LAB_INDEX.filter((r) => CONCEPTS[r[0] - 1].cat === cat && r[0] !== n);
  const after = same.filter((r) => r[0] > n + 1), before = same.filter((r) => r[0] < n - 1).reverse();
  const ring = [...after, ...same.filter((r) => r[0] < n - 1)];
  const pick = new Map([...ring.slice(0, count - 2), ...before.slice(0, 2), ...ring].map((r) => [r[1], r[0]]));
  return [...pick].slice(0, count).map(([slug, k]) => ({ slug, title: CONCEPTS[k - 1].title }));
}
