import { describe, expect, it } from "vitest";
import { buildTsQuery, expandAbbreviations, removeDiacritics, searchTokens } from "../normalize";

describe("normalize", () => {
  it("expands student abbreviations", () => {
    expect(expandAbbreviations("hạn đóng hp khi nào v")).toBe("hạn đóng học phí khi nào vậy");
    expect(expandAbbreviations("xin giấy XN SV ở đâu")).toBe("xin giấy xác nhận sinh viên ở đâu");
  });
  it("removes Vietnamese diacritics", () => {
    expect(removeDiacritics("Đăng ký học phần")).toBe("Dang ky hoc phan");
  });
  it("drops stopwords and keeps accent-free tokens", () => {
    expect(searchTokens("Khi nào đăng ký học phần?")).toEqual(["dang", "ky", "hoc", "phan"]);
  });
  it("builds an OR tsquery with adjacent phrases", () => {
    expect(buildTsQuery("phúc khảo")).toBe("phuc | khao | (phuc <-> khao)");
    expect(buildTsQuery("khi nào vậy")).toBeNull();
  });
});
