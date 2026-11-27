/** Radar (feature 2): push new, relevant announcements to Telegram subscribers. */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { isQuietHours } from "@/lib/core/dates";
import { formatRadarAlert } from "@/lib/core/format";
import { matchesProfile } from "@/lib/core/profile";
import { sendMessage, telegramConfigured } from "./telegram.server";

export interface RadarReport {
  sent: number;
  skipped: number;
  quiet: boolean;
  error?: string;
}

interface AlertDoc {
  id: string;
  title: string;
  url: string;
  summary: string | null;
  deadline: string | null;
  posted_at: string | null;
  unit: string | null;
  applies_khoa: number[];
  applies_ct: string[];
}

const DOC_COLUMNS = "id, title, url, summary, deadline, posted_at, unit, applies_khoa, applies_ct";
/** Only recent announcements are pushed, so the first crawl does not flood subscribers. */
const RECENT_DAYS = 14;
const MAX_PER_SUBSCRIBER = 5;

async function replacedPostedAt(docId: string): Promise<string | null> {
  const { data: rel } = await supabaseAdmin
    .from("doc_relations")
    .select("old_doc_id, confidence")
    .eq("new_doc_id", docId)
    .gte("confidence", 0.6)
    .order("confidence", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!rel) return null;
  const { data: old } = await supabaseAdmin
    .from("documents")
    .select("posted_at")
    .eq("id", rel.old_doc_id)
    .maybeSingle();
  return old?.posted_at ?? null;
}

/**
 * Send every recent doc that a subscriber has not been alerted about yet.
 * Idempotent (alerts table), and quiet hours simply postpone delivery to a later run.
 */
export async function runRadar(now = new Date()): Promise<RadarReport> {
  const report: RadarReport = { sent: 0, skipped: 0, quiet: isQuietHours(now) };
  if (!telegramConfigured()) return { ...report, error: "Telegram chưa được kết nối" };
  if (report.quiet) return report;

  const since = new Date(now.getTime() - RECENT_DAYS * 86_400_000).toISOString().slice(0, 10);
  const { data: docs } = await supabaseAdmin
    .from("documents")
    .select(DOC_COLUMNS)
    .gte("posted_at", since)
    .neq("event_type", "khac")
    .order("posted_at", { ascending: true })
    .limit(50);
  const { data: subs } = await supabaseAdmin.from("subscribers").select("telegram_chat_id, khoa, ct");
  if (!docs?.length || !subs?.length) return report;

  const { data: sentRows } = await supabaseAdmin
    .from("alerts")
    .select("doc_id, chat_id")
    .in(
      "doc_id",
      docs.map((d) => d.id),
    );
  const already = new Set((sentRows ?? []).map((a) => `${a.doc_id}:${a.chat_id}`));
  const replacedCache = new Map<string, string | null>();

  for (const sub of subs) {
    let count = 0;
    for (const d of docs as unknown as AlertDoc[]) {
      if (count >= MAX_PER_SUBSCRIBER) break;
      if (already.has(`${d.id}:${sub.telegram_chat_id}`)) continue;
      if (!matchesProfile(d, { khoa: sub.khoa, ct: sub.ct })) continue;
      if (!replacedCache.has(d.id)) replacedCache.set(d.id, await replacedPostedAt(d.id));
      const text = formatRadarAlert(
        { ...d, replacesPostedAt: replacedCache.get(d.id) ?? null, replayOf: null },
        now,
      );
      try {
        await sendMessage(sub.telegram_chat_id, text);
        await supabaseAdmin
          .from("alerts")
          .upsert(
            { doc_id: d.id, chat_id: sub.telegram_chat_id },
            { onConflict: "doc_id,chat_id", ignoreDuplicates: true },
          );
        report.sent++;
        count++;
      } catch (e) {
        console.error("radar send failed", sub.telegram_chat_id, e);
        report.skipped++;
      }
    }
  }
  return report;
}

/**
 * Demo helper: re-send the alert for the newer doc of a real relation, clearly labelled
 * as a replay. Ignores quiet hours and does not touch the alerts table.
 */
export async function replayRelation(relationId: string, now = new Date()): Promise<RadarReport> {
  const report: RadarReport = { sent: 0, skipped: 0, quiet: false };
  if (!telegramConfigured()) return { ...report, error: "Telegram chưa được kết nối" };
  const { data: rel } = await supabaseAdmin
    .from("doc_relations")
    .select("new_doc_id, old_doc_id")
    .eq("id", relationId)
    .maybeSingle();
  if (!rel) return { ...report, error: "Không tìm thấy quan hệ" };
  const { data: pair } = await supabaseAdmin
    .from("documents")
    .select(DOC_COLUMNS)
    .in("id", [rel.new_doc_id, rel.old_doc_id]);
  const doc = (pair ?? []).find((p) => p.id === rel.new_doc_id) as unknown as AlertDoc | undefined;
  const old = (pair ?? []).find((p) => p.id === rel.old_doc_id);
  if (!doc) return { ...report, error: "Không tìm thấy tài liệu" };
  const { data: subs } = await supabaseAdmin.from("subscribers").select("telegram_chat_id, khoa, ct");
  const text = formatRadarAlert(
    {
      ...doc,
      replacesPostedAt: old?.posted_at ?? null,
      replayOf: doc.posted_at ?? now.toISOString().slice(0, 10),
    },
    now,
  );
  for (const sub of subs ?? []) {
    if (!matchesProfile(doc, { khoa: sub.khoa, ct: sub.ct })) {
      report.skipped++;
      continue;
    }
    try {
      await sendMessage(sub.telegram_chat_id, text);
      report.sent++;
    } catch (e) {
      console.error("replay send failed", e);
      report.skipped++;
    }
  }
  return report;
}
