/** Resolve the signed-in student from a Supabase access token (optional login). */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { parseStudentEmail, type StudentIdentity } from "@/lib/core/student";

export interface SignedInStudent extends StudentIdentity {
  user_id: string;
}

export async function studentFromRequest(request: Request): Promise<SignedInStudent | null> {
  const header = request.headers.get("authorization") ?? "";
  const token = /^Bearer\s+(.+)$/i.exec(header)?.[1];
  if (!token) return null;
  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data.user?.email) return null;
  const id = parseStudentEmail(data.user.email);
  return id ? { ...id, user_id: data.user.id } : null;
}
