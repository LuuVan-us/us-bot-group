/** Vietnamese text normalisation helpers (pure, unit-tested). */

export const ABBREVIATIONS: Record<string, string> = {
  dkhp: "đăng ký học phần",
  hp: "học phí",
  xn: "xác nhận",
  sv: "sinh viên",
  drl: "điểm rèn luyện",
  hk: "học kỳ",
  ko: "không",
  k: "không",
  cvht: "cố vấn học tập",
  v: "vậy",
  pk: "phúc khảo",
  tn: "tốt nghiệp",
  ctsv: "công tác sinh viên",
  pdt: "phòng đào tạo",
};

/** Remove Vietnamese diacritics ("Đăng ký" → "Dang ky"). */
export function removeDiacritics(s: string): string {
  return s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D");
}

/** Lowercase, collapse whitespace and expand common student abbreviations. */
export function expandAbbreviations(question: string): string {
  const lowered = question.toLowerCase().replace(/\s+/g, " ").trim();
  return lowered.replace(/[\p{L}\p{N}]+/gu, (word) => ABBREVIATIONS[word] ?? word);
}

const STOPWORDS = new Set(
  [
    "khi", "nao", "la", "gi", "o", "dau", "cua", "cho", "toi", "minh", "em", "vay", "thi", "va",
    "co", "khong", "the", "nhu", "lam", "sao", "bao", "gio", "can", "duoc", "nhung", "cac", "mot",
    "ve", "den", "tu", "nay", "do", "ai", "nhe", "a", "oi", "hay", "phai", "muon", "bi", "truong",
  ],
);

/** Accent-free search tokens (stopwords removed, unique). */
export function searchTokens(text: string): string[] {
  const plain = removeDiacritics(text.toLowerCase());
  const tokens = plain.match(/[a-z0-9]+/g) ?? [];
  return [...new Set(tokens.filter((t) => t.length >= 2 && !STOPWORDS.has(t)))];
}

/** Build an OR tsquery string; adjacent-pair phrases boost ranking. Returns null if empty. */
export function buildTsQuery(text: string): string | null {
  const tokens = searchTokens(text);
  if (tokens.length === 0) return null;
  const parts: string[] = [...tokens];
  for (let i = 0; i + 1 < tokens.length; i++) parts.push(`(${tokens[i]} <-> ${tokens[i + 1]})`);
  return parts.join(" | ");
}
