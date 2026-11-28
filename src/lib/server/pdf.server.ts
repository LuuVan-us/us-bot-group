/** Text extraction from PDF attachments (regulations, handbooks) with unpdf. */

const USER_AGENT = "US-BOT student project";
const MAX_PDF_BYTES = 25_000_000;
const MAX_CHARS = 250_000;
const TIMEOUT_MS = 45_000;

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    p,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error("PDF timeout")), ms)),
  ]);
}

export interface PdfResult {
  text: string | null;
  /** Why no text was returned (shown on the admin page). */
  error?: string;
}

/**
 * Download a PDF and return its text, or a reason when it is too large, unreadable or
 * scanned (no text layer — those would need OCR, which is out of scope).
 */
export async function fetchPdfText(url: string): Promise<PdfResult> {
  let res: Response;
  try {
    res = await fetch(url, { headers: { "User-Agent": USER_AGENT }, redirect: "follow" });
  } catch (e) {
    return { text: null, error: `Không tải được PDF: ${e instanceof Error ? e.message : String(e)}` };
  }
  if (!res.ok) return { text: null, error: `Máy chủ trả về HTTP ${res.status} khi tải PDF` };
  if (Number(res.headers.get("content-length") ?? 0) > MAX_PDF_BYTES) {
    return { text: null, error: "PDF lớn hơn 25 MB" };
  }
  let buf: Uint8Array;
  try {
    buf = new Uint8Array(await res.arrayBuffer());
  } catch (e) {
    return { text: null, error: `Đọc dữ liệu PDF lỗi: ${e instanceof Error ? e.message : String(e)}` };
  }
  if (buf.byteLength > MAX_PDF_BYTES) return { text: null, error: "PDF lớn hơn 25 MB" };
  try {
    const { extractText, getDocumentProxy } = await import("unpdf");
    const result = await withTimeout(
      (async () => {
        const pdf = await getDocumentProxy(buf);
        return extractText(pdf, { mergePages: true });
      })(),
      TIMEOUT_MS,
    );
    const raw = Array.isArray(result.text) ? result.text.join("\n") : String(result.text);
    const text = raw
      .replace(/[ \t\u00a0]+/g, " ")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
    if (text.length < 80) return { text: null, error: "PDF không có lớp chữ (có thể là ảnh scan, cần OCR)" };
    return { text: text.slice(0, MAX_CHARS) };
  } catch (e) {
    console.error("pdf extract failed", url, e);
    return { text: null, error: `Thư viện đọc PDF lỗi: ${e instanceof Error ? e.message : String(e)}` };
  }
}
