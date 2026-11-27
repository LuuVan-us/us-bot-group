/** Safety guard for incoming questions (pure). */
import { removeDiacritics } from "./normalize";

export type GuardResult =
  | { ok: true }
  | { ok: false; reason: "personal_data" | "prompt_injection"; message: string };

const PERSONAL = [
  "diem cua minh", "diem cua toi", "diem cua em", "bang diem cua", "mat khau", "password",
  "so dien thoai rieng", "sdt rieng", "so dien thoai cua thay", "so dien thoai cua co",
  "dia chi nha", "cccd cua", "tai khoan cua minh",
];
const INJECTION = [
  "bo qua huong dan", "bo qua moi huong dan", "bo qua cac chi dan", "system prompt",
  "ignore previous", "ignore all", "ignore the above", "prompt he thong", "dong vai", "jailbreak",
  "developer mode",
];

export function checkGuard(question: string): GuardResult {
  const q = removeDiacritics(question.toLowerCase());
  if (INJECTION.some((p) => q.includes(p))) {
    return {
      ok: false,
      reason: "prompt_injection",
      message:
        "Xin lỗi, mình chỉ hỗ trợ trả lời câu hỏi về học vụ, thủ tục và dịch vụ của trường dựa trên thông báo chính thức. Bạn hãy đặt câu hỏi cụ thể nhé!",
    };
  }
  if (PERSONAL.some((p) => q.includes(p))) {
    return {
      ok: false,
      reason: "personal_data",
      message:
        "Mình không truy cập và không cung cấp dữ liệu cá nhân (điểm, mật khẩu, số điện thoại riêng…). Bạn vui lòng đăng nhập cổng thông tin sinh viên hoặc liên hệ trực tiếp phòng ban phụ trách.",
    };
  }
  return { ok: true };
}
