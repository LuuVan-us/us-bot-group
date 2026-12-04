# US BOT · Trợ lý học vụ GenAI cho sinh viên HCMUS

![CI](https://github.com/nhbthy-dev/us-bot/actions/workflows/ci.yml/badge.svg)

US BOT trả lời câu hỏi về học vụ, thủ tục và dịch vụ của Trường ĐH Khoa học Tự nhiên (ĐHQG-HCM) **chỉ từ trang web chính thống mà hệ thống tự quét**, luôn kèm trích dẫn và ngày đăng. Phạm vi thử nghiệm: sinh viên Khoa CNTT.

> Thành viên mới: đọc [docs/HUONG-DAN-TINH-NANG.md](docs/HUONG-DAN-TINH-NANG.md) để hiểu từng nút, từng luồng hoạt động và file code tương ứng.

## Vấn đề

Thông báo học vụ nằm rải rác ở nhiều trang (Phòng Đào tạo, Khoa, Khảo thí, CTSV) và **thường bị điều chỉnh**: dời lịch, gia hạn, hủy lớp. Sinh viên đọc nhầm bản cũ là lỡ hạn. Chatbot thông thường (kể cả ChatGPT có tìm kiếm web) không biết thông báo nào đã bị thay thế, và không bao giờ tự báo trước.

## 3 tính năng đặc trưng

| Tính năng | Cách hoạt động | Code |
| --- | --- | --- |
| **1. Nhận biết thông báo bị thay thế** | Mỗi thông báo được Gemini gắn nhãn (loại sự kiện, học kỳ, khóa áp dụng, hạn chót, có phải văn bản điều chỉnh). Luật giải thích được: cùng sự kiện + cùng học kỳ + khóa giao nhau + đăng sau + (văn bản điều chỉnh → độ tin cậy 0,9 · hạn chót khác → 0,6). Khi trả lời, bản mới nhất được đưa lên trước, bản cũ bị gạch và có cảnh báo đỏ. | `src/lib/core/supersession.ts`, `src/lib/core/resolve.ts` |
| **2. Radar báo trước** | Sau mỗi lần quét, thông báo mới được gửi qua Telegram **chỉ cho sinh viên đúng khóa/chương trình**, kèm dòng "Thay thế thông báo ngày …". Không gửi trùng, không gửi 23:00–06:00. | `src/lib/server/radar.server.ts` |
| **3. Thủ tục thành checklist** | Văn bản thủ tục được tách thành các bước ngay lúc nạp. Web hiển thị checklist có ô tick và đếm ngược hạn chót, Telegram hiển thị danh sách đánh số. | `src/lib/server/ai.server.ts`, `src/routes/index.tsx` |

## Kiến trúc

```mermaid
flowchart LR
  subgraph Nap[Nạp dữ liệu · cron mỗi 30 phút]
    S[sources: trang chính thống] --> C[Quét & đọc HTML/PDF]
    C --> A[Gemini gắn nhãn có cấu trúc]
    A --> R[Luật phát hiện thay thế]
  end
  R --> DB[(Lovable Cloud · Postgres\nfull-text không dấu)]
  DB --> Q[/api/ask: an toàn → tìm kiếm → lọc hồ sơ → phiên bản → Gemini có trích dẫn/]
  Q --> W[Web chat]
  Q --> T[Telegram bot]
  DB --> RD[Radar] --> T
```

Luồng trả lời (`src/lib/server/ask.server.ts`), mỗi bước hiện ở khung **Pipeline** trên web:

1. Chuẩn hóa, mở rộng viết tắt (`dkhp`, `hp`, `xn sv`…), hỗ trợ gõ không dấu.
2. Bộ lọc an toàn: từ chối câu hỏi đòi dữ liệu cá nhân và prompt injection.
3. Tìm kiếm toàn văn không dấu, rồi ngưỡng liên quan: không đủ căn cứ thì nói "chưa tìm thấy" và chỉ đúng phòng ban, **không đoán**.
4. Lọc theo khóa/chương trình của người hỏi.
5. Giải quyết phiên bản: thay bản cũ bằng bản mới nhất.
6. Kiểm tra độ mới (cảnh báo thông báo của năm học trước).
7. Gemini viết câu trả lời chỉ từ tài liệu được cung cấp; nội dung web được coi là dữ liệu, không phải lệnh.

## Dữ liệu luôn mới thế nào

- Danh sách nguồn nằm trong bảng `sources`, **không có file tĩnh nào được nạp sẵn**.
- Cron gọi `/api/cron/crawl` mỗi 30 phút, mỗi lần quét nguồn lâu chưa quét nhất, nên mỗi nguồn được làm mới khoảng 2 giờ một lần.
- Trang không đổi (so `sha256`) thì bỏ qua; trang mới hoặc bị sửa thì gắn nhãn lại và tìm quan hệ thay thế.
- Quét lịch sự: User-Agent ghi rõ dự án, nghỉ 1,5 giây giữa các request, tối đa 5–15 trang mới mỗi lần.
- **Đọc cả file PDF đính kèm** (quy chế, sổ tay, hướng dẫn): tối đa 2 file mỗi trang, chỉ tải lại khi trang gốc thay đổi. Khi trả lời, hệ thống chọn đoạn trong PDF khớp nhất với câu hỏi.
- **Quét sâu** (trang admin) đọc thêm trang 2–4 của danh sách thông báo, dùng một lần khi khởi tạo dữ liệu.

## Không bỏ lỡ thông báo quan trọng

- Thông báo về đăng ký học phần, học phí, lịch thi, hủy lớp, tốt nghiệp, chuyên ngành, rèn luyện, học bổng, hoặc có hạn chót, được đánh dấu **quan trọng** (`src/lib/core/importance.ts`). Radar gửi chúng trước, có nhãn "QUAN TRỌNG"; thông báo sự kiện khác tối đa 2 tin mỗi lần.
- Mỗi sáng (lần chạy đầu tiên sau 07:00) bot gửi bản tin **"Sắp hết hạn"**: các hạn chót trong 3 ngày tới, đã loại thông báo bị thay thế.
- Web có khung **Hạn chót sắp tới**.

## Hồ sơ sinh viên và đăng nhập

- Đăng nhập không bắt buộc, bằng link gửi tới email `MSSV@student.hcmus.edu.vn`; khóa được suy ra từ 2 chữ số đầu của MSSV.
- Câu trả lời **ưu tiên** thông báo cho khóa của bạn, nhưng vẫn trả lời câu hỏi về khóa khác (ví dụ sinh viên năm 2 hỏi về tốt nghiệp) kèm lưu ý "dành cho khóa …". Radar có nút chuyển "Chỉ khóa của tôi / Tất cả".

## Câu hỏi chưa trả lời được

Trang admin có mục **Câu hỏi chờ xử lý**. Quản trị viên nạp thêm nguồn rồi trả lời; người hỏi qua Telegram nhận tin nhắn, người đã đăng nhập thấy câu trả lời trên web. Câu hỏi giống hệt trong 6 giờ được trả lời lại từ bộ nhớ đệm (khi chưa có dữ liệu mới) để nhanh hơn.

## Quét tự động

Workflow `.github/workflows/crawl.yml` chạy mỗi 30 phút, gọi `/api/admin` (hành động `scheduled`). Cần 2 secret của repo: `APP_URL` và `ADMIN_PASSWORD`. Có thể thay bằng cron trong database gọi `/api/cron/crawl`.

## Thêm một nguồn mới

Vào `/admin` → **Thêm nguồn**: nhập tên, URL trang danh sách thông báo và (tùy chọn) mẫu link dạng regex, ví dụ `/tin-tuc/d/`. Trang dựng bằng JavaScript (như web CTSV) thì dùng **Nạp 1 URL**; ô này nhận cả link file PDF.

## Đánh giá

```sh
node scripts/eval.mjs https://<địa-chỉ-app> --limit 40 --khoa 2024 --ct dai_tra
```

Bộ test 135 câu (`eval/testset.csv`) gồm 7 loại: tra cứu, thời gian/phiên bản, thủ tục, cá nhân hóa, nhiều bước, văn nói/viết tắt, câu bẫy phải từ chối. Script ghi `eval/results.csv` và in bảng theo loại câu. Báo cáo so sánh với baseline (ChatGPT có tìm kiếm, bản tắt kiểm tra phiên bản) nằm ở `eval/report.md`.

## Chạy và phát triển

- Test: `bun install && bun run test`
- Dev: `bun run dev`
- Secrets cần có (Lovable → Settings → Secrets): `ADMIN_PASSWORD`. Telegram dùng connector Telegram của Lovable.

Công nghệ: TanStack Start (React) · Lovable Cloud (Postgres) · Lovable AI Gateway (Gemini) · Telegram Bot API · Vitest · GitHub Actions. Phần khung ban đầu được dựng bằng Lovable; logic phát hiện thay thế, giải quyết phiên bản, Radar, bộ test và đánh giá do nhóm thiết kế.

## Hạn chế và hướng phát triển

- Chưa đọc được Zalo OA, Facebook và PDF dạng ảnh scan (cần OCR).
- Web CTSV dựng bằng JavaScript nên phải nạp từng URL.
- Luật phát hiện thay thế dựa trên nhãn do AI gắn; nhãn sai thì quan hệ sai. Trang admin cho phép xem lý do từng quan hệ.
- Chưa có đăng nhập bằng email trường; hiện mới phục vụ Khoa CNTT. Mở rộng sang khoa khác chỉ cần thêm nguồn.
