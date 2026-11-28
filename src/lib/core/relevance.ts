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

/**
 * The parts of a long document (e.g. a regulation PDF) that best match the question,
 * kept in reading order, up to `maxLen` characters. Short documents are returned whole.
 */
export function bestPassage(content: string, question: string, maxLen = 3500, windowLen = 900): string {
  if (content.length <= maxLen) return content;
  const q = searchTokens(question);
  const windows: { i: number; text: string; score: number }[] = [];
  for (let start = 0, i = 0; start < content.length; start += windowLen, i++) {
    const text = content.slice(start, start + windowLen);
    const words = new Set(removeDiacritics(text.toLowerCase()).match(/[a-z0-9]+/g) ?? []);
    const score = q.filter((t) => words.has(t)).length + (i === 0 ? 0.5 : 0);
    windows.push({ i, text, score });
  }
  const keep = Math.max(1, Math.floor(maxLen / windowLen));
  const chosen = [...windows].sort((a, b) => b.score - a.score || a.i - b.i).slice(0, keep);
  return chosen
    .sort((a, b) => a.i - b.i)
    .map((w) => w.text.trim())
    .join("\n…\n");
}
