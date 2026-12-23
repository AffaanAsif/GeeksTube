// Server only: reads the lesson files at build time.
import { readFile } from "node:fs/promises";
import path from "node:path";
import index from "./lab-index.json";
import { CONCEPTS } from "./labconcepts";
import type { LabLesson } from "./lablesson";

// [number, slug, description, steps]
export const LAB_INDEX = index as [number, string, string, number][];
export const LAB_SLUGS = LAB_INDEX.map((r) => r[1]);

export async function getLab(slug: string): Promise<LabLesson | null> {
  if (!LAB_SLUGS.includes(slug)) return null;
  return JSON.parse(await readFile(path.join(process.cwd(), "data", "lab", `${slug}.json`), "utf8")) as LabLesson;
}

export function neighbours(slug: string) {
  const i = LAB_SLUGS.indexOf(slug);
  const at = (k: number) => (LAB_INDEX[k] ? { slug: LAB_INDEX[k][1], title: CONCEPTS[LAB_INDEX[k][0] - 1].title } : null);
  return { prev: at(i - 1), next: at(i + 1) };
}
