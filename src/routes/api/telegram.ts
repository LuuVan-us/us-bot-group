import { createFileRoute } from "@tanstack/react-router";

/** Telegram webhook. Verified with the secret token registered by the admin setup action. */
export const Route = createFileRoute("/api/telegram")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { webhookSecret, telegramConfigured } = await import("@/lib/server/telegram.server");
        if (!telegramConfigured()) return new Response("not configured", { status: 503 });
        const given = request.headers.get("x-telegram-bot-api-secret-token");
        if (given !== (await webhookSecret())) return new Response("forbidden", { status: 403 });
        const update = await request.json().catch(() => null);
        if (update) {
          const { handleTelegramUpdate } = await import("@/lib/server/bot.server");
          await handleTelegramUpdate(update);
        }
        return new Response("ok");
      },
    },
  },
});
