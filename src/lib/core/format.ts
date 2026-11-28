/** Plain-text / Telegram-HTML formatting of answers and radar alerts (pure). */
import { daysUntil, formatVnDate } from "./dates";

export interface CitationView {
  n: number;
  title: string;
  url: string;
  posted_at: string | null;
  unit: string | null;
  superseded: boolean;
}

export interface ChecklistView {
  title: string;
  steps: string[];
  deadline: string | null;
}

export function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function safeUrl(url: string): string | null {
  return /^https?:\/\//i.test(url) ? url.replace(/"/g, "%22") : null;
}

/** "còn 5 ngày" / "hôm nay là hạn chót" / "đã quá hạn 2 ngày". */
export function countdownText(deadline: string, today: Date): string {
  const d = daysUntil(deadline, today);
  if (d > 0) return `còn ${d} ngày`;
  if (d === 0) return "hôm nay là hạn chót";
  return `đã quá hạn ${-d} ngày`;
}

/** Telegram HTML message for an answer. */
export function formatAnswerForTelegram(
  answer: string,
  citations: CitationView[],
  checklist: ChecklistView | null,
  notes: string[],
  today: Date,
): string {
  const parts: string[] = [escapeHtml(answer)];
  for (const n of notes) parts.push(`⚠️ ${escapeHtml(n)}`);
  if (checklist && checklist.steps.length > 0) {
    const lines = checklist.steps.map((s, i) => `${i + 1}. ${escapeHtml(s)}`);
    const due = checklist.deadline
      ? `\nHạn chót ${formatVnDate(checklist.deadline)} (${countdownText(checklist.deadline, today)})`
      : "";
    parts.push(`<b>Checklist: ${escapeHtml(checklist.title)}</b>\n${lines.join("\n")}${due}`);
  }
  if (citations.length > 0) {
    const lines = citations.map((c) => {
      const url = safeUrl(c.url);
      const title = escapeHtml(c.title);
      const link = url ? `<a href="${url}">${title}</a>` : title;
      const old = c.superseded ? " — <i>đã bị thay thế</i>" : "";
      return `[${c.n}] ${link} (${formatVnDate(c.posted_at)})${old}`;
    });
    parts.push(`<b>Nguồn</b>\n${lines.join("\n")}`);
  }
  return parts.join("\n\n");
}

export interface AlertView {
  title: string;
  url: string;
  summary: string | null;
  deadline: string | null;
  posted_at: string | null;
  unit: string | null;
  replacesPostedAt: string | null;
  replayOf: string | null;
  important?: boolean;
}

/** Telegram HTML message for a Radar alert. */
export function formatRadarAlert(a: AlertView, today: Date): string {
  const head = a.replayOf
    ? `<i>[Phát lại sự kiện thật ngày ${formatVnDate(a.replayOf)}]</i>\n`
    : "";
  const tag = a.important ? "❗ QUAN TRỌNG · " : "";
  const lines = [`${head}<b>${tag}Radar US BOT: ${escapeHtml(a.title)}</b>`];
  if (a.summary) lines.push(escapeHtml(a.summary));
  if (a.replacesPostedAt)
    lines.push(`⚠️ Thay thế thông báo ngày ${formatVnDate(a.replacesPostedAt)}.`);
  if (a.deadline)
    lines.push(`Hạn chót: ${formatVnDate(a.deadline)} (${countdownText(a.deadline, today)})`);
  const url = safeUrl(a.url);
  const src = `${escapeHtml(a.unit ?? "Nguồn")} · ${formatVnDate(a.posted_at)}`;
  lines.push(url ? `<a href="${url}">${src}</a>` : src);
  return lines.join("\n");
}

export interface DigestItem {
  title: string;
  url: string;
  deadline: string;
}

/** Daily "deadlines soon" message for one student. */
export function formatDeadlineDigest(items: DigestItem[], today: Date): string {
  const lines = items.map((it) => {
    const url = safeUrl(it.url);
    const title = escapeHtml(it.title);
    const link = url ? `<a href="${url}">${title}</a>` : title;
    return `• ${link}\n  Hạn ${formatVnDate(it.deadline)} (${countdownText(it.deadline, today)})`;
  });
  return `<b>⏰ Sắp hết hạn</b>\n${lines.join("\n")}\n\nGõ câu hỏi nếu bạn cần biết cách thực hiện.`;
}
