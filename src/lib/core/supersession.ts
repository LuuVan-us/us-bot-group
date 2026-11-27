/**
 * Rule-based supersession detection (feature 1). Pure and explainable:
 * every relation carries a human-readable reason listing the matched fields.
 */
import { removeDiacritics } from "./normalize";

export interface DocFacts {
  id: string;
  title: string;
  content: string;
  event_type: string;
  term: string | null;
  applies_khoa: number[];
  posted_at: string | null;
  deadline: string | null;
  is_amendment: boolean;
}

export interface RelationCandidate {
  old_doc_id: string;
  reason: string;
  confidence: number;
}

export const AMENDMENT_KEYWORDS = [
  "điều chỉnh", "gia hạn", "dời", "thay đổi", "bổ sung", "hủy", "huỷ", "thay thế", "đính chính", "lùi",
];

/** First amendment keyword found in the text (accent-insensitive), or null. */
export function findAmendmentKeyword(text: string): string | null {
  const plain = ` ${removeDiacritics(text.toLowerCase())} `;
  for (const kw of AMENDMENT_KEYWORDS) {
    const k = removeDiacritics(kw);
    if (new RegExp(`[^a-z]${k}[^a-z]`).test(plain)) return kw;
  }
  return null;
}

/** Empty list means "all cohorts", so it overlaps everything. */
export function khoaOverlap(a: number[], b: number[]): boolean {
  if (a.length === 0 || b.length === 0) return true;
  return a.some((k) => b.includes(k));
}

export function isCandidate(newDoc: DocFacts, old: DocFacts): boolean {
  if (old.id === newDoc.id) return false;
  if (newDoc.event_type === "khac" || old.event_type !== newDoc.event_type) return false;
  if (!newDoc.term || old.term !== newDoc.term) return false;
  if (!khoaOverlap(newDoc.applies_khoa, old.applies_khoa)) return false;
  if (!newDoc.posted_at || !old.posted_at) return false;
  return old.posted_at < newDoc.posted_at;
}

export function detectSupersession(newDoc: DocFacts, others: DocFacts[]): RelationCandidate[] {
  const out: RelationCandidate[] = [];
  const keyword = findAmendmentKeyword(`${newDoc.title} ${newDoc.content.slice(0, 3000)}`);
  for (const old of others) {
    if (!isCandidate(newDoc, old)) continue;
    const khoa =
      newDoc.applies_khoa.length === 0 || old.applies_khoa.length === 0
        ? "khóa: áp dụng chung"
        : `khóa trùng: ${newDoc.applies_khoa.filter((k) => old.applies_khoa.includes(k)).join(", ")}`;
    const matched = `cùng sự kiện "${newDoc.event_type}", cùng học kỳ "${newDoc.term}", ${khoa}, đăng sau (${old.posted_at} → ${newDoc.posted_at})`;
    if (newDoc.is_amendment) {
      out.push({
        old_doc_id: old.id,
        reason: `${matched}; thông báo mới là văn bản điều chỉnh${keyword ? ` (từ khóa: "${keyword}")` : ""}`,
        confidence: 0.9,
      });
    } else if (newDoc.deadline && old.deadline && newDoc.deadline !== old.deadline) {
      out.push({
        old_doc_id: old.id,
        reason: `${matched}; hạn chót khác nhau (${old.deadline} → ${newDoc.deadline})`,
        confidence: 0.6,
      });
    }
  }
  return out;
}
