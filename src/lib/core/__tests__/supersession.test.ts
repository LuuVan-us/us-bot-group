import { describe, expect, it } from "vitest";
import { detectSupersession, findAmendmentKeyword, khoaOverlap, type DocFacts } from "../supersession";

const base: DocFacts = {
  id: "old",
  title: "Thông báo đăng ký học phần HK2/2026-2027",
  content: "Đợt 1 từ 15/12 đến 19/12/2026.",
  event_type: "dang_ky_hoc_phan",
  term: "HK2/2026-2027",
  applies_khoa: [],
  posted_at: "2026-11-10",
  deadline: "2026-12-19",
  is_amendment: false,
};

describe("supersession", () => {
  it("finds amendment keywords without diacritics sensitivity", () => {
    expect(findAmendmentKeyword("THÔNG BÁO ĐIỀU CHỈNH lịch đăng ký")).toBe("điều chỉnh");
    expect(findAmendmentKeyword("Gia han dong hoc phi")).toBe("gia hạn");
    expect(findAmendmentKeyword("Thông báo đăng ký học phần")).toBeNull();
  });

  it("links an amendment with high confidence", () => {
    const amend: DocFacts = {
      ...base,
      id: "new",
      title: "Điều chỉnh lịch đăng ký học phần HK2/2026-2027",
      posted_at: "2026-11-25",
      deadline: "2026-12-26",
      is_amendment: true,
    };
    const r = detectSupersession(amend, [base]);
    expect(r).toHaveLength(1);
    expect(r[0]?.old_doc_id).toBe("old");
    expect(r[0]?.confidence).toBe(0.9);
    expect(r[0]?.reason).toContain("điều chỉnh");
  });

  it("links a changed deadline with medium confidence", () => {
    const later: DocFacts = { ...base, id: "new", posted_at: "2026-11-20", deadline: "2026-12-22" };
    expect(detectSupersession(later, [base])[0]?.confidence).toBe(0.6);
  });

  it("ignores different terms, unrelated cohorts and older posts", () => {
    const otherTerm: DocFacts = { ...base, id: "n1", term: "HK1/2026-2027", is_amendment: true, posted_at: "2026-11-25" };
    expect(detectSupersession(otherTerm, [base])).toHaveLength(0);
    const k25: DocFacts = { ...base, id: "a", applies_khoa: [2025] };
    const k24: DocFacts = { ...base, id: "b", applies_khoa: [2024], is_amendment: true, posted_at: "2026-11-25" };
    expect(detectSupersession(k24, [k25])).toHaveLength(0);
    const older: DocFacts = { ...base, id: "n2", is_amendment: true, posted_at: "2026-11-01" };
    expect(detectSupersession(older, [base])).toHaveLength(0);
  });

  it("treats an empty cohort list as all cohorts", () => {
    expect(khoaOverlap([], [2024])).toBe(true);
    expect(khoaOverlap([2023], [2024])).toBe(false);
  });
});
