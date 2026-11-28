import { createFileRoute } from "@tanstack/react-router";

/** A signed-in student's recent questions, including answers added later by the admin. */
export const Route = createFileRoute("/api/my-questions")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { studentFromRequest } = await import("@/lib/server/auth.server");
        const student = await studentFromRequest(request).catch(() => null);
        if (!student) return Response.json({ error: "Cần đăng nhập bằng email sinh viên" }, { status: 401 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data } = await supabaseAdmin
          .from("query_logs")
          .select("id, question, answer, status, created_at")
          .eq("profile->>user_id", student.user_id)
          .order("created_at", { ascending: false })
          .limit(20);
        return Response.json({ items: data ?? [] });
      },
    },
  },
});
