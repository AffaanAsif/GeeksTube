// A video page is only worth indexing when it carries information beyond a title and a thumbnail:
// a full course, outcomes, a bridge sentence or community evidence from public threads.
export function videoIsRich(v: { course?: boolean; outcomes?: string[] | null; evidence?: unknown[] | null; bridge?: string | null }): boolean {
  return !!v.course || (v.outcomes?.length ?? 0) > 0 || (v.evidence?.length ?? 0) > 0 || !!v.bridge;
}
