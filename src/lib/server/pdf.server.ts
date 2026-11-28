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

/**
 * Download a PDF and return its text, or null when it is too large, unreadable or
 * scanned (no text layer — those would need OCR, which is out of scope).
 */
export async function fetchPdfText(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { headers: { "User-Agent": USER_AGENT }, redirect: "follow" });
    if (!res.ok) return null;
    if (Number(res.headers.get("content-length") ?? 0) > MAX_PDF_BYTES) return null;
    const buf = new Uint8Array(await res.arrayBuffer());
    if (buf.byteLength > MAX_PDF_BYTES) return null;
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
      .replace(/[ \t ]+/g, " ")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
    return text.length >= 80 ? text.slice(0, MAX_CHARS) : null;
  } catch (e) {
    console.error("pdf extract failed", url, e);
    return null;
  }
}
