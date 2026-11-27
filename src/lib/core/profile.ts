/** Student profile matching (pure). */
export type Program = "dai_tra" | "clc" | "tien_tien";
export const PROGRAMS: { value: Program; label: string }[] = [
  { value: "dai_tra", label: "Đại trà" },
  { value: "clc", label: "Chất lượng cao" },
  { value: "tien_tien", label: "Tiên tiến" },
];
export const COHORTS = [2023, 2024, 2025, 2026];

export interface Profile {
  khoa: number | null;
  ct: string | null;
}

/** Empty arrays mean "applies to everyone"; a missing profile field matches anything. */
export function matchesProfile(
  doc: { applies_khoa: number[]; applies_ct: string[] },
  p: Profile,
): boolean {
  const khoaOk = doc.applies_khoa.length === 0 || p.khoa === null || doc.applies_khoa.includes(p.khoa);
  const ctOk = doc.applies_ct.length === 0 || p.ct === null || doc.applies_ct.includes(p.ct);
  return khoaOk && ctOk;
}
