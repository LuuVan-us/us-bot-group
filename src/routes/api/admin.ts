import { createFileRoute } from "@tanstack/react-router";

type AdminBody = {
  action?: string;
  sourceId?: string;
  url?: string;
  relationId?: string;
  source?: {
    id?: string;
    name?: string;
    unit?: string;
    list_url?: string;
    base_url?: string;
    link_pattern?: string | null;
    enabled?: boolean;
  };
};

/** Admin actions, protected by the ADMIN_PASSWORD secret (header x-admin-password). */
export const Route = createFileRoute("/api/admin")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { checkAdmin } = await import("@/lib/server/admin.server");
        const denied = checkAdmin(request);
        if (denied) return denied;
        const body = ((await request.json().catch(() => null)) ?? {}) as AdminBody;
        try {
          switch (body.action) {
            case "ping":
              return Response.json({ ok: true });
            case "crawl": {
              const { crawlAll } = await import("@/lib/server/crawl.server");
              const { runRadar } = await import("@/lib/server/radar.server");
              const reports = await crawlAll(
                body.sourceId ? { sourceId: body.sourceId, limit: 1, maxNew: 5 } : { limit: 4, maxNew: 5 },
              );
              const radar = await runRadar();
              return Response.json({ reports, radar });
            }
            case "deep_crawl": {
              if (!body.sourceId) return Response.json({ error: "Thiếu sourceId" }, { status: 400 });
              const { crawlAll } = await import("@/lib/server/crawl.server");
              const reports = await crawlAll({ sourceId: body.sourceId, limit: 1, maxNew: 12, pages: 4 });
              return Response.json({ reports });
            }
            case "ingest": {
              if (!body.url || !/^https?:\/\//.test(body.url)) {
                return Response.json({ error: "URL không hợp lệ" }, { status: 400 });
              }
              const { ingestPage } = await import("@/lib/server/crawl.server");
              return Response.json({ result: await ingestPage(body.url, null) });
            }
            case "radar": {
              const { runRadar } = await import("@/lib/server/radar.server");
              return Response.json({ radar: await runRadar() });
            }
            case "replay": {
              if (!body.relationId) return Response.json({ error: "Thiếu relationId" }, { status: 400 });
              const { replayRelation } = await import("@/lib/server/radar.server");
              return Response.json({ radar: await replayRelation(body.relationId) });
            }
            case "telegram_setup": {
              const { webhookSecret } = await import("@/lib/server/telegram.server");
              const { setupTelegram } = await import("@/lib/server/bot.server");
              const origin = new URL(request.url).origin;
              return Response.json({ webhook: await setupTelegram(origin, await webhookSecret()) });
            }
            case "save_source": {
              const s = body.source;
              if (!s?.name || !s.list_url || !/^https?:\/\//.test(s.list_url)) {
                return Response.json({ error: "Thiếu tên hoặc URL nguồn" }, { status: 400 });
              }
              const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
              const row = {
                name: s.name,
                unit: s.unit || s.name,
                list_url: s.list_url,
                base_url: s.base_url || new URL(s.list_url).origin,
                link_pattern: s.link_pattern || null,
                enabled: s.enabled ?? true,
              };
              const q = s.id
                ? supabaseAdmin.from("sources").update(row).eq("id", s.id)
                : supabaseAdmin.from("sources").insert(row);
              const { error } = await q;
              if (error) return Response.json({ error: error.message }, { status: 400 });
              return Response.json({ ok: true });
            }
            default:
              return Response.json({ error: "Hành động không hợp lệ" }, { status: 400 });
          }
        } catch (e) {
          console.error("admin action failed", body.action, e);
          return Response.json({ error: e instanceof Error ? e.message : "Lỗi" }, { status: 500 });
        }
      },
    },
  },
});
