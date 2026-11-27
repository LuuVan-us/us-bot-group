/**
 * Version resolution for retrieval (feature 1 at answer time). Pure.
 * Given ranked search hits and the stored supersession relations, put the newest
 * version of each announcement first and keep replaced ones as flagged context.
 */

export interface Relation {
  new_doc_id: string;
  old_doc_id: string;
  confidence: number;
}

export interface ResolvedDoc<T> {
  doc: T;
  superseded: boolean;
  /** Id of the newest doc that replaces this one (only when superseded). */
  replacedBy: string | null;
  /** Ids of older docs this one replaces (direct or indirect). */
  replaces: string[];
}

export const MIN_RELATION_CONFIDENCE = 0.6;

/** Follow "old → new" links to the newest doc; guards against cycles. */
export function newestVersion(id: string, relations: Relation[]): string {
  const next = new Map<string, string>();
  for (const r of relations) {
    if (r.confidence < MIN_RELATION_CONFIDENCE) continue;
    const cur = next.get(r.old_doc_id);
    // Prefer the strongest link when several newer docs claim the same old one.
    if (!cur) next.set(r.old_doc_id, r.new_doc_id);
  }
  let cur = id;
  const seen = new Set<string>([cur]);
  for (let n = next.get(cur); n && !seen.has(n); n = next.get(cur)) {
    seen.add(n);
    cur = n;
  }
  return cur;
}

/** All ids that `id` replaces, transitively. */
export function replacedIds(id: string, relations: Relation[]): string[] {
  const out: string[] = [];
  const stack = [id];
  const seen = new Set<string>([id]);
  while (stack.length > 0) {
    const cur = stack.pop() as string;
    for (const r of relations) {
      if (r.confidence < MIN_RELATION_CONFIDENCE || r.new_doc_id !== cur) continue;
      if (seen.has(r.old_doc_id)) continue;
      seen.add(r.old_doc_id);
      out.push(r.old_doc_id);
      stack.push(r.old_doc_id);
    }
  }
  return out;
}

/**
 * Order: for each hit (in rank order) its newest version first, then the replaced
 * versions as flagged context. Each doc appears once. Docs missing from `byId` are skipped.
 */
export function resolveVersions<T extends { id: string }>(
  rankedIds: string[],
  byId: Map<string, T>,
  relations: Relation[],
): ResolvedDoc<T>[] {
  const out: ResolvedDoc<T>[] = [];
  const placed = new Set<string>();
  const push = (id: string, superseded: boolean, replacedBy: string | null) => {
    const doc = byId.get(id);
    if (!doc || placed.has(id)) return;
    placed.add(id);
    out.push({ doc, superseded, replacedBy, replaces: superseded ? [] : replacedIds(id, relations) });
  };
  for (const id of rankedIds) {
    const newest = newestVersion(id, relations);
    push(newest, false, null);
    for (const old of replacedIds(newest, relations)) push(old, true, newest);
  }
  return out;
}
