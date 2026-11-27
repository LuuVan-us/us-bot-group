/** Relevance gate for search hits (pure): refuse to answer rather than guess. */
import { removeDiacritics, searchTokens } from "./normalize";

/** Share of the question's content tokens that occur in the document text (0..1). */
export function tokenCoverage(question: string, docText: string): number {
  const q = searchTokens(question);
  if (q.length === 0) return 0;
  const words = new Set(removeDiacritics(docText.toLowerCase()).match(/[a-z0-9]+/g) ?? []);
  return q.filter((t) => words.has(t)).length / q.length;
}

export const MIN_COVERAGE = 0.5;

/** A hit is usable when enough of the question's words appear in it. */
export function isRelevant(question: string, docText: string, minCoverage = MIN_COVERAGE): boolean {
  return tokenCoverage(question, docText) >= minCoverage;
}
