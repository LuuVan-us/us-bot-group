import { describe, expect, it } from "vitest";
import { extractArticleLinks, extractMainText, extractPdfLinks, extractPostedAt, extractTitle } from "../extract";

const listing = `<html><body><nav><a href="/">Trang chủ</a></nav>
<a href="/tin-tuc/d/123-thong-bao-dang-ky-hoc-phan">Thông báo đăng ký học phần học kỳ 2 năm học 2026-2027</a>
<a href="https://other.edu.vn/tin-tuc/d/9">Thông báo của trường khác rất dài để vượt ngưỡng</a>
<a href="/tag/x">Thẻ</a></body></html>`;

const detail = `<html><head><title>Điều chỉnh lịch thi | Trường ĐH KHTN</title></head><body>
<header>menu</header><article><h1>Điều chỉnh lịch thi cuối kỳ</h1>
<p>TP.HCM, ngày 25 tháng 11 năm 2026</p><p>Nội dung &amp; chi tiết.</p>
<a href="/files/lich-thi.pdf">Tải lịch thi</a><script>var x=1</script></article><footer>bản quyền</footer></body></html>`;

describe("extract", () => {
  it("keeps same-domain notice links matching the pattern", () => {
    const links = extractArticleLinks(listing, "https://www.fit.hcmus.edu.vn/tin-tuc/c/thong-bao-chung", "/tin-tuc/d/");
    expect(links.map((l) => l.url)).toEqual(["https://www.fit.hcmus.edu.vn/tin-tuc/d/123-thong-bao-dang-ky-hoc-phan"]);
  });
  it("extracts title, main text, date and PDFs", () => {
    expect(extractTitle(detail)).toBe("Điều chỉnh lịch thi cuối kỳ");
    const text = extractMainText(detail);
    expect(text).toContain("Nội dung & chi tiết.");
    expect(text).not.toContain("var x");
    expect(text).not.toContain("bản quyền");
    expect(extractPostedAt(detail, text)).toBe("2026-11-25");
    expect(extractPdfLinks(detail, "https://hcmus.edu.vn/a/b")).toEqual(["https://hcmus.edu.vn/files/lich-thi.pdf"]);
  });
});
