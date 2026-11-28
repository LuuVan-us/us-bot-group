/** Which announcements a student must not miss (pure). */
import { daysUntil } from "./dates";
import { removeDiacritics } from "./normalize";

/** Event types that carry obligations with deadlines. */
export const IMPORTANT_EVENTS = new Set([
  "dang_ky_hoc_phan",
  "hoc_phi",
  "lich_thi",
  "huy_lop",
  "tot_nghiep",
  "chuyen_nganh",
  "ren_luyen",
  "hoc_bong",
]);

const IMPORTANT_WORDS = [
  "han chot",
  "het han",
  "dang ky hoc phan",
  "hoc phi",
  "lich thi",
  "phuc khao",
  "huy lop",
  "canh bao hoc vu",
  "xet tot nghiep",
  "bat buoc",
];

export interface ImportanceInput {
  event_type: string | null;
  deadline: string | null;
  title: string;
}

/** Important = an obligation-type event, or a title that announces a deadline/duty. */
export function isImportant(doc: ImportanceInput): boolean {
  if (doc.event_type && IMPORTANT_EVENTS.has(doc.event_type)) return true;
  const t = removeDiacritics(doc.title.toLowerCase());
  return IMPORTANT_WORDS.some((w) => t.includes(w)) || (doc.deadline !== null && /dang ky|nop/.test(t));
}

/** Deadline within the next `days` days (today included). */
export function deadlineSoon(deadline: string | null, today: Date, days = 3): boolean {
  if (!deadline) return false;
  const d = daysUntil(deadline, today);
  return d >= 0 && d <= days;
}
