import { createFileRoute } from "@tanstack/react-router";

/** Web Radar feed: recent announcements relevant to a profile, newest first. */
export const Route = createFileRoute("/api/radar")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const params = new URL(request.url).searchParams;
        const khoaRaw = Number(params.get("khoa"));
        const khoa = Number.isInteger(khoaRaw) && khoaRaw > 2000 ? khoaRaw : null;
        const ct = params.get("ct") || null;
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { matchesProfile } = await import("@/lib/core/profile");
        const since = new Date(Date.now() - 45 * 86_400_000).toISOString().slice(0, 10);
        const { data: docs } = await supabaseAdmin
          .from("documents")
          .select("id, title, url, summary, deadline, posted_at, unit, applies_khoa, applies_ct")
          .gte("posted_at", since)
          .neq("event_type", "khac")
          .order("posted_at", { ascending: false })
          .limit(40);
        const items = (docs ?? []).filter((d) => matchesProfile(d, { khoa, ct })).slice(0, 12);
        const ids = items.map((d) => d.id);
        const { data: rels } = ids.length
          ? await supabaseAdmin
              .from("doc_relations")
              .select("new_doc_id, old_doc_id, confidence")
              .in("new_doc_id", ids)
              .gte("confidence", 0.6)
          : { data: [] };
        const replaces = new Set((rels ?? []).map((r) => r.new_doc_id));
        return Response.json({
          items: items.map(({ applies_khoa, applies_ct, ...d }) => ({
            ...d,
            replaces_older: replaces.has(d.id),
          })),
        });
      },
    },
  },
});
