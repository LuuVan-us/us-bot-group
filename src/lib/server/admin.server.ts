/** Admin auth: requests must carry the ADMIN_PASSWORD secret (set in Lovable → Secrets). */
import { createHash, timingSafeEqual } from "node:crypto";

export function checkAdmin(request: Request): Response | null {
  const expected = process.env["ADMIN_PASSWORD"];
  if (!expected) {
    return Response.json(
      { error: "Chưa cấu hình ADMIN_PASSWORD trong Secrets của Lovable." },
      { status: 503 },
    );
  }
  const given = request.headers.get("x-admin-password") ?? "";
  const digest = (v: string) => createHash("sha256").update(v, "utf8").digest();
  if (!timingSafeEqual(digest(given), digest(expected))) {
    return Response.json({ error: "Sai mật khẩu quản trị." }, { status: 401 });
  }
  return null;
}
