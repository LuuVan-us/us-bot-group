/** Question answering (RAG) with a step-by-step trace for the UI. */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { formatVnDate, isPreviousAcademicYear } from "@/lib/core/dates";
import type { ChecklistView, CitationView } from "@/lib/core/format";
import { checkGuard } from "@/lib/core/guard";
import { buildTsQuery, expandAbbreviations } from "@/lib/core/normalize";
import { matchesProfile, type Profile } from "@/lib/core/profile";
import { answerSaysNotFound, bestPassage, isRelevant } from "@/lib/core/relevance";
import { resolveVersions, type Relation } from "@/lib/core/resolve";
import { generateGroundedAnswer, type AnswerSource } from "./ai.server";

export interface TraceStep {
  step: string;
  detail: string;
}

export type AskStatus = "answered" | "not_found" | "refused" | "not_applicable" | "error";

export interface AskResult {
  status: AskStatus;
  answer: string;
  citations: CitationView[];
  checklist: ChecklistView | null;
  superseded_notes: string[];
  trace: TraceStep[];
  latency_ms: number;
}

interface DocRow {
  id: string;
  title: string;
  url: string;
  posted_at: string | null;
  unit: string | null;
  content: string;
  summary: string | null;
  applies_khoa: number[];
  applies_ct: string[];
  deadline: string | null;
  steps: unknown;
  doc_type: string;
}

const DOC_COLUMNS =
  "id, title, url, posted_at, unit, content, summary, applies_khoa, applies_ct, deadline, steps, doc_type";

const NOT_FOUND =
  "Mình chưa tìm thấy thông tin này trong nguồn chính thống mà hệ thống đang theo dõi, nên không trả lời để tránh sai. " +
  "Bạn có thể hỏi Phòng Đào tạo (pdt_khtn@hcmus.edu.vn) về học vụ, hoặc Phòng Công tác Sinh viên (congtacsinhvien@hcmus.edu.vn) về giấy tờ, học bổng, rèn luyện.";

const PROGRAM_LABEL: Record<string, string> = {
  dai_tra: "Đại trà",
  clc: "Chất lượng cao",
  tien_tien: "Tiên tiến",
};

function stepsOf(doc: DocRow): string[] {
  return Array.isArray(doc.steps) ? doc.steps.filter((s): s is string => typeof s === "string") : [];
}

async function logQuery(
  question: string,
  profile: Profile,
  result: Omit<AskResult, "latency_ms">,
  cited: string[],
  latency: number,
) {
  const { error } = await supabaseAdmin.from("query_logs").insert({
    question: question.slice(0, 1000),
    profile: { khoa: profile.khoa, ct: profile.ct },
    answer: result.answer.slice(0, 4000),
    cited_doc_ids: cited,
    status: result.status,
    latency_ms: latency,
  });
  if (error) console.error("query log failed", error);
}

export async function askQuestion(question: string, profile: Profile): Promise<AskResult> {
  const started = Date.now();
  const trace: TraceStep[] = [];
  const done = async (r: Omit<AskResult, "latency_ms" | "trace">, cited: string[] = []) => {
    const latency = Date.now() - started;
    const full = { ...r, trace };
    await logQuery(question, profile, full, cited, latency);
    return { ...full, latency_ms: latency };
  };
  const empty = { citations: [], checklist: null, superseded_notes: [] };

  // a) normalise + expand abbreviations
  const expanded = expandAbbreviations(question);
  trace.push({
    step: "Chuẩn hóa & mở rộng viết tắt",
    detail: expanded === question.toLowerCase().trim() ? "Không có viết tắt cần mở rộng" : `“${expanded}”`,
  });

  // b) guard
  const guard = checkGuard(expanded);
  if (!guard.ok) {
    trace.push({ step: "Bộ lọc an toàn", detail: `Từ chối (${guard.reason}), không tìm kiếm` });
    return done({ status: "refused", answer: guard.message, ...empty });
  }
  trace.push({ step: "Bộ lọc an toàn", detail: "Câu hỏi hợp lệ" });

  // c) full-text search
  const tsq = buildTsQuery(expanded);
  if (!tsq) {
    trace.push({ step: "Tìm kiếm", detail: "Câu hỏi không có từ khóa" });
    return done({ status: "not_found", answer: NOT_FOUND, ...empty });
  }
  const { data: hits, error: searchError } = await supabaseAdmin.rpc("search_documents", {
    q: tsq,
    lim: 12,
  });
  if (searchError) throw new Error(`Tìm kiếm lỗi: ${searchError.message}`);
  const ids = (hits ?? []).map((h) => h.id);
  trace.push({
    step: "Tìm kiếm toàn văn (không dấu)",
    detail: ids.length ? `${ids.length} kết quả` : "Không có kết quả",
  });
  if (ids.length === 0) return done({ status: "not_found", answer: NOT_FOUND, ...empty });

  const { data: rows } = await supabaseAdmin.from("documents").select(DOC_COLUMNS).in("id", ids);
  const byId = new Map<string, DocRow>((rows ?? []).map((r) => [r.id, r as unknown as DocRow]));
  const ranked = ids.filter((id) => {
    const d = byId.get(id);
    return d ? isRelevant(expanded, `${d.title} ${d.summary ?? ""} ${d.content}`) : false;
  });
  if (ranked.length === 0) {
    trace.push({ step: "Ngưỡng liên quan", detail: "Không tài liệu nào khớp đủ từ khóa → không đoán" });
    return done({ status: "not_found", answer: NOT_FOUND, ...empty });
  }
  trace.push({ step: "Ngưỡng liên quan", detail: `${ranked.length} tài liệu khớp đủ từ khóa` });

  // profile filter
  const mine = ranked.filter((id) => matchesProfile(byId.get(id) as DocRow, profile));
  const ctLabel = profile.ct ? (PROGRAM_LABEL[profile.ct] ?? profile.ct) : "mọi chương trình";
  if (mine.length === 0) {
    const other = byId.get(ranked[0] as string) as DocRow;
    trace.push({ step: "Lọc theo hồ sơ", detail: "Kết quả không áp dụng cho hồ sơ của bạn" });
    return done({
      status: "not_applicable",
      answer: `Mình tìm thấy “${other.title}” nhưng thông báo này không áp dụng cho khóa ${profile.khoa ?? "?"} / ${ctLabel}. Nếu bạn hỏi cho khóa khác, hãy đổi hồ sơ.`,
      ...empty,
    });
  }
  trace.push({
    step: "Lọc theo hồ sơ",
    detail:
      mine.length === ranked.length
        ? `Tất cả áp dụng cho khóa ${profile.khoa ?? "bất kỳ"} / ${ctLabel}`
        : `Loại ${ranked.length - mine.length} tài liệu không áp dụng cho bạn`,
  });

  // version resolution (feature 1)
  const top = mine.slice(0, 4);
  const { data: rels } = await supabaseAdmin
    .from("doc_relations")
    .select("new_doc_id, old_doc_id, confidence")
    .or(`old_doc_id.in.(${top.join(",")}),new_doc_id.in.(${top.join(",")})`);
  const relations: Relation[] = (rels ?? []).map((r) => ({ ...r, confidence: Number(r.confidence) }));
  const missing = [...new Set(relations.flatMap((r) => [r.new_doc_id, r.old_doc_id]))].filter(
    (id) => !byId.has(id),
  );
  if (missing.length > 0) {
    const { data: extra } = await supabaseAdmin.from("documents").select(DOC_COLUMNS).in("id", missing);
    for (const r of extra ?? []) byId.set(r.id, r as unknown as DocRow);
  }
  const resolved = resolveVersions(top, byId, relations).slice(0, 5);
  const primary = resolved.find((r) => !r.superseded);
  if (!primary) return done({ status: "not_found", answer: NOT_FOUND, ...empty });
  const notes: string[] = [];
  for (const r of resolved.filter((x) => x.superseded)) {
    const newer = byId.get(r.replacedBy ?? "");
    notes.push(
      `Thông báo “${r.doc.title}” (${formatVnDate(r.doc.posted_at)}) đã được thay thế bởi thông báo ngày ${formatVnDate(newer?.posted_at ?? null)}.`,
    );
  }
  trace.push({
    step: "Kiểm tra phiên bản",
    detail: notes.length ? `${notes.length} thông báo cũ đã bị thay thế → dùng bản mới nhất` : "Không có thông báo nào bị thay thế",
  });

  // freshness
  const today = new Date();
  if (primary.doc.deadline && isPreviousAcademicYear(primary.doc.posted_at, today)) {
    notes.push(`Thông báo chính đăng ngày ${formatVnDate(primary.doc.posted_at)}, thuộc năm học trước. Thông báo cho năm học này có thể chưa được đăng.`);
    trace.push({ step: "Kiểm tra độ mới", detail: "Thông báo chính thuộc năm học trước → cảnh báo" });
  } else {
    trace.push({ step: "Kiểm tra độ mới", detail: `Thông báo chính đăng ${formatVnDate(primary.doc.posted_at)}` });
  }

  // e) grounded generation
  const sources: AnswerSource[] = resolved.map((r, i) => ({
    n: i + 1,
    title: r.doc.title,
    posted_at: r.doc.posted_at,
    unit: r.doc.unit,
    superseded: r.superseded,
    // Long documents (regulation PDFs): send the passages that match the question.
    content: bestPassage(r.doc.content, expanded),
  }));
  let answer: string;
  try {
    answer = await generateGroundedAnswer(question, sources, notes);
    trace.push({ step: "Sinh câu trả lời", detail: `Gemini viết từ ${sources.length} nguồn, có trích dẫn` });
  } catch (e) {
    console.error("generate failed", e);
    const s = primary.doc.summary || primary.doc.content.slice(0, 400);
    answer = `Theo “${primary.doc.title}” (${formatVnDate(primary.doc.posted_at)}) [1]: ${s}`;
    trace.push({ step: "Sinh câu trả lời", detail: "AI lỗi → trả về tóm tắt nguồn" });
  }

  if (answerSaysNotFound(answer)) {
    trace.push({ step: "Kiểm tra câu trả lời", detail: "Nguồn tìm được không chứa thông tin cần hỏi → không hiện nguồn" });
    return done({ status: "not_found", answer: NOT_FOUND, ...empty });
  }

  const citations: CitationView[] = resolved.map((r, i) => ({
    n: i + 1,
    title: r.doc.title,
    url: r.doc.url,
    posted_at: r.doc.posted_at,
    unit: r.doc.unit,
    superseded: r.superseded,
  }));
  const steps = stepsOf(primary.doc);
  const checklist: ChecklistView | null =
    steps.length > 0 ? { title: primary.doc.title, steps, deadline: primary.doc.deadline } : null;

  return done(
    { status: "answered", answer, citations, checklist, superseded_notes: notes },
    resolved.map((r) => r.doc.id),
  );
}
