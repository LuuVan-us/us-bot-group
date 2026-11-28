import { describe, expect, it } from "vitest";
import { extractPaginationLinks, isPdfUrl, pdfTitleFromUrl } from "../extract";
import { bestPassage } from "../relevance";

describe("pdf helpers", () => {
  it("detects PDF URLs and builds readable titles", () => {
    expect(isPdfUrl("https://hcmus.edu.vn/files/Quy-che_dao-tao.PDF?v=2")).toBe(true);
    expect(isPdfUrl("https://hcmus.edu.vn/tin-tuc/pdf-moi")).toBe(false);
    expect(pdfTitleFromUrl("https://x.vn/a/Quy%20ch%E1%BA%BF_%C4%91%C3%A0o-t%E1%BA%A1o.pdf")).toBe("Quy chế đào tạo");
  });
});

describe("pagination", () => {
  const listing = `
    <a href="/thong-bao?page=2">2</a>
    <a href="/thong-bao?page=3">3</a>
    <a href="/thong-bao?page=9">9</a>
    <a href="/thong-bao?page=2">»</a>
    <a href="https://other.vn/thong-bao?page=2">2</a>
    <a href="/tin-tuc/d/12-thong-bao">Thông báo 12</a>`;
  it("finds next listing pages on the same host, in order", () => {
    expect(extractPaginationLinks(listing, "https://hcmus.edu.vn/thong-bao", 3)).toEqual([
      "https://hcmus.edu.vn/thong-bao?page=2",
      "https://hcmus.edu.vn/thong-bao?page=3",
    ]);
  });
  it("supports /page/N style links", () => {
    const wp = `<a href="https://fit.hcmus.edu.vn/category/thong-bao/page/2/">2</a>`;
    expect(extractPaginationLinks(wp, "https://fit.hcmus.edu.vn/category/thong-bao/", 2)).toEqual([
      "https://fit.hcmus.edu.vn/category/thong-bao/page/2/",
    ]);
  });
});

describe("bestPassage", () => {
  it("returns short documents whole", () => {
    expect(bestPassage("ngắn", "câu hỏi")).toBe("ngắn");
  });
  it("picks the passage about the question from a long document", () => {
    const filler = "Điều khoản chung về tổ chức đào tạo. ".repeat(60);
    const target = "Sinh viên bị cảnh báo học vụ khi điểm trung bình học kỳ dưới 1,0. ";
    const doc = filler + target + filler + filler;
    const out = bestPassage(doc, "khi nào bị cảnh báo học vụ", 1000, 500);
    expect(out).toContain("cảnh báo học vụ");
    expect(out.length).toBeLessThanOrEqual(1100);
  });
});

import { driveDownloadUrl } from "../extract";

describe("google drive links", () => {
  it("turns view links into direct downloads", () => {
    expect(driveDownloadUrl("https://drive.google.com/file/d/1EOFcWznTNobeRN_BEQhC0P-WwqvW6R1y/view")).toBe(
      "https://drive.google.com/uc?export=download&id=1EOFcWznTNobeRN_BEQhC0P-WwqvW6R1y",
    );
    expect(driveDownloadUrl("https://drive.google.com/open?id=1EOFcWznTNobeRN_BEQhC0P")).toBe(
      "https://drive.google.com/uc?export=download&id=1EOFcWznTNobeRN_BEQhC0P",
    );
    expect(driveDownloadUrl("https://hcmus.edu.vn/a.pdf")).toBeNull();
  });
});

import { sanitizeText } from "../extract";

describe("sanitizeText", () => {
  it("drops NUL, control characters and lone surrogates but keeps Vietnamese and newlines", () => {
    expect(sanitizeText("Quy\u0000 chế\u0007 đào tạo\n\tĐiều 1")).toBe("Quy chế đào tạo\n\tĐiều 1");
    expect(sanitizeText("a\uD800b")).toBe("ab");
    expect(sanitizeText("emoji 😀 ok")).toBe("emoji 😀 ok");
  });
});
