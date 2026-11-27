/** Regex-based HTML extraction that runs on Workers without a DOM (pure). */
import { parseVietnameseDate } from "./dates";

const ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", hellip: "…",
  rsquo: "'", lsquo: "'", rdquo: '"', ldquo: '"',
};

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const code = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

export function stripTags(html: string): string {
  return decodeEntities(html.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}

export interface FoundLink {
  url: string;
  text: string;
}

function resolveUrl(href: string, base: string): string | null {
  try {
    const u = new URL(decodeEntities(href), base);
    u.hash = "";
    return u.toString();
  } catch {
    return null;
  }
}

const NOTICE_HINT =
  /(thong-bao|thông báo|ke-hoach|kế hoạch|huong-dan|hướng dẫn|lich|lịch|dang-ky|đăng ký|hoc-phi|học phí|hoc-bong|học bổng|tot-nghiep|tốt nghiệp|quy-dinh|quy định|ket-qua|kết quả|tuyen|danh sách|danh-sach|thoi-khoa-bieu|thời khóa biểu)/i;
const SKIP = /\.(jpg|jpeg|png|gif|svg|zip|rar|docx?|xlsx?|pdf)$|\/(tag|category|author|page|wp-content|feed)\//i;

/** Same-domain article links from a listing page. */
export function extractArticleLinks(
  html: string,
  pageUrl: string,
  linkPattern: string | null,
): FoundLink[] {
  const host = new URL(pageUrl).hostname.replace(/^www\./, "");
  const pattern = linkPattern ? new RegExp(linkPattern) : null;
  const seen = new Map<string, FoundLink>();
  const re = /<a\b[^>]*href\s*=\s*["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  for (let m = re.exec(html); m; m = re.exec(html)) {
    const url = resolveUrl(m[1] ?? "", pageUrl);
    if (!url) continue;
    const u = new URL(url);
    if (u.hostname.replace(/^www\./, "") !== host || SKIP.test(u.pathname)) continue;
    if (u.pathname === "/" || url === pageUrl) continue;
    const text = stripTags(m[2] ?? "");
    const ok = pattern
      ? pattern.test(u.pathname)
      : text.length > 20 && (NOTICE_HINT.test(text) || NOTICE_HINT.test(u.pathname) || text.length > 40);
    if (ok && !seen.has(url)) seen.set(url, { url, text });
  }
  return [...seen.values()];
}

/** <loc> URLs from a sitemap XML. */
export function extractSitemapLinks(xml: string, linkPattern: string | null): FoundLink[] {
  const pattern = linkPattern ? new RegExp(linkPattern) : null;
  const out: FoundLink[] = [];
  for (const m of xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)) {
    const url = m[1] ?? "";
    const path = new URL(url).pathname;
    if (path === "/" || (pattern && !pattern.test(path))) continue;
    out.push({ url, text: path });
  }
  return out;
}

export function extractTitle(html: string): string {
  const og = /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i.exec(html);
  const h1 = /<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(html);
  const t = /<title>([\s\S]*?)<\/title>/i.exec(html);
  const raw = stripTags(h1?.[1] ?? "") || decodeEntities(og?.[1] ?? "") || stripTags(t?.[1] ?? "");
  return raw.replace(/\s*[|–-]\s*(Trường|HCMUS|Khoa|Phòng).*$/i, "").trim().slice(0, 300);
}

/** Main readable text: prefers <article>/<main>/content blocks, strips chrome and scripts. */
export function extractMainText(html: string): string {
  let body = html
    .replace(/<(script|style|noscript|svg|iframe|form)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");
  const block =
    /<article\b[\s\S]*?<\/article>/i.exec(body)?.[0] ??
    /<main\b[\s\S]*?<\/main>/i.exec(body)?.[0] ??
    /<div[^>]+class=["'][^"']*(entry-content|post-content|item-page|article-content|content-detail|news-detail)[^"']*["'][\s\S]*$/i.exec(body)?.[0];
  if (block) body = block;
  body = body.replace(/<(nav|header|footer|aside)\b[\s\S]*?<\/\1>/gi, " ");
  const withBreaks = body.replace(/<\/(p|div|li|h[1-6]|tr|br)>|<br\s*\/?>/gi, "\n");
  return decodeEntities(withBreaks.replace(/<[^>]+>/g, " "))
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter((l) => l.length > 0)
    .join("\n")
    .slice(0, 30000);
}

export function extractPdfLinks(html: string, pageUrl: string): string[] {
  const out = new Set<string>();
  for (const m of html.matchAll(/href\s*=\s*["']([^"']+\.pdf(?:\?[^"']*)?)["']/gi)) {
    const u = resolveUrl(m[1] ?? "", pageUrl);
    if (u) out.add(u);
  }
  return [...out];
}

/** Hex sha256 using Web Crypto (Workers + Node). */
export async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Posting date: article meta → <time> → first Vietnamese date near the top of the text. */
export function extractPostedAt(html: string, mainText: string): string | null {
  const meta =
    /<meta[^>]+(?:article:published_time|datePublished|og:updated_time)["'][^>]+content=["'](\d{4}-\d{2}-\d{2})/i.exec(html) ??
    /"datePublished"\s*:\s*"(\d{4}-\d{2}-\d{2})/i.exec(html) ??
    /<time[^>]+datetime=["'](\d{4}-\d{2}-\d{2})/i.exec(html);
  if (meta?.[1]) return meta[1];
  return parseVietnameseDate(mainText.slice(0, 800)) ?? parseVietnameseDate(mainText);
}
