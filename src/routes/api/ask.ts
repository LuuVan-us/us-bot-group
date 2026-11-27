import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/ask")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const body = (await request.json().catch(() => null)) as {
          question?: unknown;
          khoa?: unknown;
          ct?: unknown;
        } | null;
        const question = typeof body?.question === "string" ? body.question.trim() : "";
        if (question.length < 2 || question.length > 500) {
          return Response.json({ error: "Câu hỏi cần từ 2 đến 500 ký tự." }, { status: 400 });
        }
        const khoa = typeof body?.khoa === "number" ? body.khoa : null;
        const ct = typeof body?.ct === "string" ? body.ct : null;
        const { askQuestion } = await import("@/lib/server/ask.server");
        try {
          return Response.json(await askQuestion(question, { khoa, ct }));
        } catch (e) {
          console.error("ask failed", e);
          return Response.json({ error: "Hệ thống đang lỗi, bạn thử lại sau nhé." }, { status: 500 });
        }
      },
    },
  },
});
