import { createFileRoute } from "@tanstack/react-router";

/**
 * Scheduled crawl (called by a database cron job with LOVABLE_CRON_SECRET).
 * Each run handles the stalest source only, so a run stays short; with a run every
 * 30 minutes each of 4 sources is refreshed every 2 hours. Then Radar sends alerts.
 */
export const Route = createFileRoute("/api/cron/crawl")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { authenticateCronRequest } = await import("@/integrations/supabase/cron-auth");
        const denied = await authenticateCronRequest(request);
        if (denied) return denied;
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: locked } = await supabaseAdmin.rpc("try_lock", {
          lock_name: "crawl",
          seconds: 600,
        });
        if (!locked) return Response.json({ skipped: "another crawl is running" });
        const { crawlAll } = await import("@/lib/server/crawl.server");
        const { runRadar, runDeadlineDigest } = await import("@/lib/server/radar.server");
        try {
          const reports = await crawlAll({ limit: 1, maxNew: 8 });
          const radar = await runRadar();
          const digest = await runDeadlineDigest();
          return Response.json({ reports, radar, digest });
        } finally {
          await supabaseAdmin.from("job_locks").delete().eq("name", "crawl");
        }
      },
    },
  },
});
