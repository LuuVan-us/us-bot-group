/** Student identity from the school email (pure). */

export const STUDENT_EMAIL_DOMAIN = "student.hcmus.edu.vn";

export interface StudentIdentity {
  email: string;
  mssv: string;
  /** Cohort year (khóa), e.g. 2024 for MSSV 24xxxxxx. */
  khoa: number;
}

/**
 * Parse "MSSV@student.hcmus.edu.vn". The first two digits of the MSSV are the
 * admission year. Returns null for any other address.
 */
export function parseStudentEmail(raw: string, now = new Date()): StudentIdentity | null {
  const email = raw.trim().toLowerCase();
  const m = /^(\d{8,10})@student\.hcmus\.edu\.vn$/.exec(email);
  if (!m) return null;
  const mssv = m[1] as string;
  const khoa = 2000 + Number(mssv.slice(0, 2));
  if (khoa < 2010 || khoa > now.getUTCFullYear() + 1) return null;
  return { email, mssv, khoa };
}

/** "năm 1", "năm 2"… for a cohort in the current academic year (from August). */
export function studyYear(khoa: number, now = new Date()): number {
  const startYear = now.getUTCMonth() >= 7 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
  return Math.max(1, startYear - khoa + 1);
}
