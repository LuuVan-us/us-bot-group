import { describe, expect, it } from "vitest";
import { deadlineSoon, isImportant } from "../importance";
import { parseStudentEmail, studyYear } from "../student";

const today = new Date("2026-11-28T03:00:00Z");

describe("importance", () => {
  it("flags obligations and deadlines, not events", () => {
    expect(isImportant({ event_type: "hoc_phi", deadline: null, title: "Thông báo thu học phí" })).toBe(true);
    expect(isImportant({ event_type: "khac", deadline: null, title: "Lịch thi cuối kỳ HK1" })).toBe(true);
    expect(isImportant({ event_type: "khac", deadline: null, title: "Hội thảo xây dựng CV" })).toBe(false);
    expect(isImportant({ event_type: "khac", deadline: "2026-12-01", title: "Đăng ký tham quan VNG" })).toBe(true);
  });
  it("detects deadlines in the next days", () => {
    expect(deadlineSoon("2026-11-30", today)).toBe(true);
    expect(deadlineSoon("2026-12-05", today)).toBe(false);
    expect(deadlineSoon("2026-11-27", today)).toBe(false);
  });
});

describe("student email", () => {
  it("parses the school email into MSSV and cohort", () => {
    expect(parseStudentEmail(" 24120123@Student.HCMUS.edu.vn ", today)).toEqual({
      email: "24120123@student.hcmus.edu.vn",
      mssv: "24120123",
      khoa: 2024,
    });
    expect(parseStudentEmail("someone@gmail.com", today)).toBeNull();
    expect(parseStudentEmail("abc@student.hcmus.edu.vn", today)).toBeNull();
    expect(parseStudentEmail("99120123@student.hcmus.edu.vn", today)).toBeNull();
  });
  it("computes the study year", () => {
    expect(studyYear(2024, today)).toBe(3);
    expect(studyYear(2026, today)).toBe(1);
  });
});
