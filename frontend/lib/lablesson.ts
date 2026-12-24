// Types for the lesson files in data/lab. They are written by tools/lab/build.py, which runs every program for real.
export type TreeNodeV = 0 | [string, TreeNodeV, TreeNodeV, string, string?];
export type GraphValue = { t: "g"; n: string[]; e: [string, string, string?][]; on: string[]; d: string[] };
export type LabValue =
  | { t: "s"; v: string }
  | { t: "a"; v: string[] }
  | { t: "m"; v: string[][] }
  | { t: "r"; v: string[]; n: number }
  | { t: "d"; v: [string, string][]; n: number }
  | { t: "o"; k: string; v: [string, string][] }
  | { t: "c"; v: string[] }
  | { t: "ll"; v: [[string, string][], string | null][] }
  | { t: "tree"; v: TreeNodeV[] }
  | GraphValue;
// l line, m text, v changed variables, x removed ones, h highlighted cells, c outcome of a yes/no line, r returned value, s open calls, i the item a loop is at, g the values a line reads before it runs
export type LabFrame = { l: number; m: string; v?: Record<string, LabValue>; x?: string[]; h?: Record<string, string[]>; c?: 0 | 1; r?: string; s?: string[]; o?: string[]; i?: Record<string, [string, number]>; g?: [string, string][] };
export type LabLesson = {
  n: number; title: string; cat: string; slug: string; desc: string; idea: string; cost: string[];
  lang: string; code: string[]; ptr: Record<string, string[]>; in: [string, string][]; out: string; cond: Record<string, string>; f: LabFrame[];
};
