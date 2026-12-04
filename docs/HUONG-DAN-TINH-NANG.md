# Hướng dẫn tính năng và luồng hoạt động của US BOT

Tài liệu này dành cho các thành viên trong nhóm. Nó giải thích **từng nút, từng màn hình** của US BOT làm gì, dữ liệu chạy qua đâu, và mỗi phần nằm ở file code nào. Đọc xong, bạn có thể mở đúng file để sửa mà không phải dò cả dự án.

Muốn xem tổng quan ngắn gọn (vấn đề, 3 tính năng đặc trưng, cách đánh giá), đọc [README.md](../README.md) trước.

---

## 1. US BOT có những "cửa" nào?

| Cửa | Ai dùng | Đường dẫn | File chính |
|---|---|---|---|
| Trang chat | Sinh viên | `/` | `src/routes/index.tsx` |
| Bot Telegram | Sinh viên | Chat với bot | `src/lib/server/bot.server.ts` |
| Trang quản trị | Nhóm quản trị | `/admin` | `src/routes/admin.tsx` → `src/routes/api/admin.ts` |
| Quét tự động | Máy (mỗi 30 phút) | GitHub Actions hoặc cron database | `.github/workflows/crawl.yml`, `src/routes/api/cron/crawl.ts` |

Cả 4 cửa dùng chung một database (Lovable Cloud, Postgres) và chung bộ xử lý ở `src/lib/server/` và `src/lib/core/`.

```mermaid
flowchart LR
  SV[Sinh viên] --> WEB["Trang chat /"]
  SV --> TG[Bot Telegram]
  QT[Quản trị viên] --> ADM["/admin"]
  CRON[Lịch 30 phút] --> API
  WEB --> ASK["/api/ask"]
  TG --> ASK
  ADM --> API["/api/admin"]
  ASK --> DB[(Database)]
  API --> DB
  API --> WEBTRUONG[Web chính thống của trường]
  API --> TG
```

---

## 2. Trang chat cho sinh viên (`/`)

| Khu vực | Làm gì | Gọi tới |
|---|---|---|
| **Ô hỏi + nút Gửi** | Gửi câu hỏi, nhận câu trả lời có trích dẫn [1], [2]… và ngày đăng | `POST /api/ask` → `ask.server.ts` |
| **Câu hỏi gợi ý** (các nút "Khi nào đăng ký học phần HK2?"…) | Bấm là hỏi luôn câu đó | như trên |
| **Hồ sơ sinh viên** (Khóa, Chương trình) | Chọn khóa và chương trình (Đại trà / CLC / Tiên tiến). Câu trả lời và Radar ưu tiên thông báo đúng hồ sơ | `src/lib/core/profile.ts` |
| **Đăng nhập** (không bắt buộc) | Gửi link đăng nhập tới `MSSV@student.hcmus.edu.vn`. Khóa được suy ra từ 2 chữ số đầu của MSSV | `src/lib/core/student.ts`, `auth.server.ts` |
| **Hạn chót sắp tới** | Các việc quan trọng còn hạn, đã bỏ thông báo bị thay thế | `/api/radar` |
| **Radar** | Danh sách thông báo mới, mục quan trọng có viền đỏ. Có nút chuyển "Chỉ khóa của tôi / Tất cả" | `GET /api/radar` |
| **Trả lời bổ sung từ quản trị** | Chỉ hiện khi đã đăng nhập: câu trả lời quản trị viên viết cho câu hỏi bot chưa trả lời được | `GET /api/my-questions` |
| **Pipeline của câu hỏi gần nhất** | Hiện từng bước bot đã làm để trả lời (xem mục 5) và thời gian xử lý | trường `trace` trong kết quả `/api/ask` |
| **Checklist thủ tục** | Với văn bản thủ tục: danh sách bước có ô tick và đếm ngược hạn chót | trường `steps` của tài liệu |

---

## 3. Bot Telegram

| Lệnh | Tác dụng |
|---|---|
| `/start` hoặc `/hoso` | Chọn khóa và chương trình. Lưu vào bảng `subscribers`, từ đó sinh viên nhận Radar |
| `/help` | Hướng dẫn ngắn |
| Gõ câu hỏi bất kỳ | Trả lời giống trang web (cùng `askQuestion`), định dạng cho Telegram |

Bot chỉ hoạt động khi quản trị viên đã bấm **Đăng ký webhook Telegram** (mục 4.6) và connector Telegram của Lovable đã bật.

---

## 4. Trang quản trị (`/admin`): từng nút làm gì

Mọi nút đều gửi `POST /api/admin` với một `action`. Server kiểm tra header `x-admin-password` khớp secret `ADMIN_PASSWORD` (`src/lib/server/admin.server.ts`). Kết quả mỗi lần bấm hiện ở ô **Kết quả thao tác gần nhất** cuối trang.

### 4.1. Ba cách quét: dùng cái nào?

| Nút | `action` | Quét những gì | Giới hạn mỗi lần bấm | Khi nào dùng |
|---|---|---|---|---|
| **Quét tất cả nguồn** | `crawl` | Trang 1 danh sách thông báo của tối đa 4 nguồn (nguồn lâu chưa quét nhất trước) | Tối đa **5 tài liệu mới mỗi nguồn** + kiểm tra lại 3 tài liệu cũ xem có bị sửa không. Sau đó chạy Radar | Cập nhật hằng ngày |
| **Quét ngay** (từng dòng nguồn) | `crawl` + `sourceId` | Như trên nhưng chỉ 1 nguồn | Tối đa 5 mới | Vừa thêm nguồn, muốn thử ngay |
| **Quét sâu** (từng dòng nguồn) | `deep_crawl` | Trang **1–4** của danh sách thông báo (đi theo phân trang) | Tối đa **12 tài liệu mới**, **không** chạy Radar | Khởi tạo dữ liệu cho nguồn mới hoặc database mới. **Bấm nhiều lần** cho đến khi kết quả báo `"new": 0` |

> Vì mỗi lần quét chỉ lấy một số tài liệu mới có hạn (để không làm quá tải web trường), một database mới cần bấm **Quét sâu** nhiều lần cho mỗi nguồn mới đủ dữ liệu.

Kết quả quét (`CrawlReport`) có dạng:

```json
{ "source": "Khoa CNTT", "fetched": 8, "new": 5, "changed": 1, "relations": 0, "skipped": 2 }
```

- `fetched`: số trang đã đọc. `new`: tài liệu mới. `changed`: tài liệu cũ có nội dung thay đổi.
- `relations`: số quan hệ "B thay thế A" mới tìm thấy. `skipped`: trang quá ngắn hoặc lỗi.
- `error`: có nghĩa là không tải được trang danh sách (web trường lỗi, đổi địa chỉ…).

### 4.2. Nguồn chính thống: Thêm nguồn và cột Bật

- **Thêm nguồn** (`save_source`): nhập
  - **Tên nguồn**, ví dụ "Phòng Đào tạo".
  - **URL trang danh sách thông báo**: trang có danh sách link bài thông báo, hoặc file `sitemap.xml`.
  - **Mẫu link** (tùy chọn, regex): chỉ lấy những link khớp mẫu, ví dụ `/tin-tuc/d/`. Để trống thì bot tự đoán link bài viết.
- **Bật** (ô tick): bỏ tick thì nguồn bị bỏ qua khi quét.
- **Quét lần cuối**: lần quét gần nhất. Quét tự động luôn chọn nguồn có thời điểm này cũ nhất.

Nguồn hiện có:

| Tên | URL danh sách | Mẫu link |
|---|---|---|
| Khoa CNTT | `https://www.fit.hcmus.edu.vn/tin-tuc/c/thong-bao-chung` | `/tin-tuc/d/` |
| Phòng Khảo thí | `https://ktdbcl.hcmus.edu.vn` | `/index.php/thong-bao/\d+` |
| Phòng Đào tạo | `https://hcmus.edu.vn/phong-dao-tao/` | (trống) |
| Phòng CTSV | `https://ctsv.hcmus.edu.vn/sitemap.xml` | (trống) |

### 4.3. Nạp 1 URL

`action: "ingest"`. Nạp đúng một trang thông báo **hoặc một file PDF** (quy chế, sổ tay…), kể cả link Google Drive. Dùng cho:
- Tài liệu không nằm trong nguồn nào (ví dụ Sổ tay sinh viên, Quy chế đào tạo).
- Web dựng bằng JavaScript mà bot không đọc được danh sách (như web CTSV).
- Bổ sung tài liệu để trả lời một câu hỏi trong mục **Câu hỏi chờ xử lý**.

Ý nghĩa `status` trả về:

| status | Nghĩa |
|---|---|
| `new` | Tài liệu mới, đã lưu |
| `changed` | Đã có từ trước nhưng nội dung thay đổi, đã cập nhật |
| `unchanged` | Đã có và không đổi (so mã băm `sha256`), không làm gì |
| `skipped` | Trang quá ngắn hoặc không đọc được, xem `reason` |

### 4.4. Câu hỏi chờ xử lý

Danh sách câu hỏi **bot chưa trả lời được trong 30 ngày qua** (`action: "pending"`), lấy từ bảng `query_logs`:

| Nhãn | status | Nghĩa |
|---|---|---|
| chưa tìm thấy | `not_found` | Không có tài liệu nào đủ liên quan, nên bot không đoán |
| khác khóa | `not_applicable` | Có tài liệu nhưng không áp dụng cho khóa/chương trình của người hỏi |
| lỗi | `error` | Lỗi hệ thống khi trả lời |

Mỗi dòng ghi thời gian, khóa và kênh hỏi (Telegram / web đã đăng nhập / web ẩn danh). Cách xử lý:

1. Tìm thông báo chính thức có câu trả lời, nạp bằng **Nạp 1 URL** để lần sau bot tự trả lời được.
2. Viết câu trả lời (kèm link nguồn) rồi bấm **Gửi trả lời** (`reply`). Câu hỏi chuyển sang `answered_by_admin`.
   - Hỏi qua Telegram: người hỏi nhận tin nhắn ngay.
   - Hỏi trên web khi đã đăng nhập: người hỏi thấy ở mục "Trả lời bổ sung từ quản trị".
   - Hỏi trên web ẩn danh: chỉ lưu lại, không gửi được cho ai.
3. Câu hỏi linh tinh, không cần trả lời: bấm **Bỏ qua** (`dismiss`), câu hỏi chuyển sang `dismissed`.

### 4.5. Quan hệ "B thay thế A" và nút Phát lại Radar

Đây là **tính năng đặc trưng số 1**. Mỗi khi nạp tài liệu, bot tìm thông báo cũ mà thông báo mới thay thế (`src/lib/core/supersession.ts`). Bot chỉ xét khi **cả** các điều kiện sau đúng:

- Cùng loại sự kiện (`event_type`, khác "khac").
- Cùng học kỳ (`term`).
- Khóa áp dụng giao nhau (danh sách rỗng = áp dụng mọi khóa).
- Thông báo mới đăng **sau** thông báo cũ.

Sau đó:
- Thông báo mới là văn bản điều chỉnh (có từ như "điều chỉnh", "gia hạn", "dời", "hủy"…) → **độ tin cậy 0,9**.
- Hoặc hạn chót hai bên khác nhau → **độ tin cậy 0,6**.

Mỗi quan hệ có dòng **lý do** giải thích vì sao. Khi trả lời, bản mới được đưa lên trước, bản cũ bị gạch kèm cảnh báo (`src/lib/core/resolve.ts`).

**Phát lại Radar** (`replay`): gửi lại tin Radar của thông báo mới cho các sinh viên đúng khóa, có ghi rõ là tin phát lại. Nút này dùng để **demo**: nó bỏ qua giờ yên lặng và không ghi vào bảng `alerts`.

### 4.6. Chạy Radar và Đăng ký webhook Telegram

- **Chạy Radar** (`radar`): gửi ngay các tin Radar còn tồn, không cần đợi lần quét tiếp theo (xem mục 6).
- **Đăng ký webhook Telegram** (`telegram_setup`): báo cho Telegram biết địa chỉ của app để bot nhận tin nhắn. Phải bấm lại **mỗi khi địa chỉ app thay đổi**, ví dụ sau khi remix hoặc publish ở địa chỉ mới.

### 4.7. Bảng Tài liệu

Hiện 60 tài liệu mới nhất, con số trong ngoặc là tổng số. Các cột lấy từ nhãn do Gemini gắn lúc nạp (`src/lib/server/ai.server.ts`):

| Cột | Ý nghĩa |
|---|---|
| Ngày đăng | Ngày đăng đọc được từ trang ("không rõ ngày" nếu trang không ghi) |
| Loại | `thong_bao`, `thu_tuc`, `quy_che`, `khac` |
| Sự kiện | `dang_ky_hoc_phan`, `hoc_phi`, `lich_thi`, `phuc_khao`, `tot_nghiep`, `hoc_bong`, `ren_luyen`, `ngoai_ngu`… |
| Học kỳ | Ví dụ `HK1/2026-2027` |
| Khóa | Khóa áp dụng, "tất cả" nếu áp dụng chung |
| Hạn | Hạn chót nếu có |

Biểu tượng ✎ trước tiêu đề nghĩa là văn bản điều chỉnh (`is_amendment`).

---

## 5. Luồng trả lời một câu hỏi

File: `src/lib/server/ask.server.ts`. Mỗi bước được ghi vào `trace` và hiện ở khung **Pipeline** trên web.

```mermaid
flowchart TD
  Q[Câu hỏi] --> C{Đã hỏi y hệt trong 6 giờ,\nchưa có dữ liệu mới?}
  C -- có --> CACHE[Trả lời lại từ bộ nhớ đệm]
  C -- không --> N[1. Chuẩn hóa, mở rộng viết tắt\n dkhp, hp, xn sv…]
  N --> G{2. Bộ lọc an toàn}
  G -- hỏi dữ liệu cá nhân / prompt injection --> R[Từ chối: refused]
  G -- hợp lệ --> S[3. Tìm kiếm toàn văn không dấu]
  S --> T{Ngưỡng liên quan}
  T -- không đủ căn cứ --> NF[not_found: không đoán,\nchỉ phòng ban cần hỏi]
  T -- đủ --> P[4. Lọc theo khóa/chương trình]
  P --> V[5. Giải quyết phiên bản:\nthay bản cũ bằng bản mới]
  V --> F[6. Kiểm tra độ mới\ncảnh báo nếu thuộc năm học trước]
  F --> AI[7. Gemini viết câu trả lời\nchỉ từ tài liệu, có trích dẫn]
  AI --> LOG[(Ghi query_logs)]
```

| Bước | File |
|---|---|
| Chuẩn hóa, viết tắt, bỏ dấu | `src/lib/core/normalize.ts` |
| Bộ lọc an toàn | `src/lib/core/guard.ts` |
| Ngưỡng liên quan, chọn đoạn PDF khớp nhất | `src/lib/core/relevance.ts` |
| Lọc theo hồ sơ | `src/lib/core/profile.ts` |
| Giải quyết phiên bản | `src/lib/core/resolve.ts` |
| Ngày tháng, năm học | `src/lib/core/dates.ts` |
| Gọi Gemini | `src/lib/server/ai.server.ts` |
| Định dạng trích dẫn, checklist, tin Telegram | `src/lib/core/format.ts` |

Mọi câu hỏi đều được ghi vào `query_logs`. Câu nào có status `not_found`, `not_applicable` hoặc `error` sẽ hiện ở **Câu hỏi chờ xử lý**.

---

## 6. Luồng nạp dữ liệu (quét)

File: `src/lib/server/crawl.server.ts`.

```mermaid
flowchart TD
  SRC[Bảng sources] --> L[Tải trang danh sách\nhoặc sitemap.xml]
  L --> LINKS[Lọc link bài theo mẫu link]
  LINKS --> Q[Hàng đợi: link mới trước,\nrồi 3 link cũ để kiểm tra thay đổi]
  Q --> P[Đọc từng trang, nghỉ 1,5 giây giữa các lần]
  P --> H{Mã băm sha256\ncó đổi không?}
  H -- không --> SKIP[unchanged]
  H -- có/mới --> PDF[Đọc tối đa 2 PDF đính kèm]
  PDF --> ANN[Gemini gắn nhãn: loại, sự kiện,\nhọc kỳ, khóa, hạn chót, các bước…]
  ANN --> SAVE[(Lưu bảng documents)]
  SAVE --> SUP[Tìm quan hệ B thay thế A\n→ bảng doc_relations]
```

Những điểm cần nhớ:
- Bot quét lịch sự: User-Agent ghi rõ dự án và nghỉ giữa các request.
- Trang không đổi thì không đọc lại PDF, không gọi Gemini, nên tiết kiệm chi phí.
- Nếu Gemini lỗi, tài liệu vẫn được lưu với nhãn mặc định `khac`.
- Phần đọc HTML (tiêu đề, nội dung chính, ngày đăng, link, phân trang) nằm ở `src/lib/core/extract.ts`. Phần đọc PDF nằm ở `src/lib/server/pdf.server.ts`.

---

## 7. Radar và bản tin "Sắp hết hạn" (tính năng đặc trưng số 2)

File: `src/lib/server/radar.server.ts`.

**Radar** chạy sau mỗi lần **Quét tất cả nguồn**, **Quét ngay**, mỗi lần quét tự động, hoặc khi bấm **Chạy Radar**:
1. Lấy thông báo đăng trong **14 ngày** gần nhất.
2. Với mỗi người đăng ký Telegram, chỉ gửi thông báo **đúng khóa/chương trình** của họ.
3. Gửi thông báo **quan trọng** trước (tối đa 5 tin mỗi lần, có nhãn "QUAN TRỌNG"), sau đó tối đa 2 tin khác.
   - Quan trọng = sự kiện thuộc nhóm đăng ký học phần, học phí, lịch thi, hủy lớp, tốt nghiệp, chuyên ngành, rèn luyện, học bổng, hoặc có từ "hạn chót", "bắt buộc"… (`src/lib/core/importance.ts`).
4. Nếu thông báo thay thế một thông báo cũ, tin nhắn ghi thêm "Thay thế thông báo ngày …".
5. Không gửi trùng (bảng `alerts`), không gửi từ **23:00 đến 06:00**. Tin bị hoãn sẽ được gửi ở lần chạy sau.

**Bản tin "Sắp hết hạn"**: mỗi ngày một lần (lần quét tự động đầu tiên sau 07:00), gửi các hạn chót quan trọng trong 3 ngày tới, đã bỏ thông báo bị thay thế.

---

## 8. Quét tự động

Có hai cách, chọn một:

| Cách | Cấu hình |
|---|---|
| GitHub Actions (`.github/workflows/crawl.yml`) | Chạy mỗi 30 phút, gọi `/api/admin` với `action: "scheduled"`. Cần 2 secret của repo GitHub: `APP_URL` (địa chỉ app đã publish) và `ADMIN_PASSWORD` (trùng secret trong Lovable). Thiếu secret thì workflow tự bỏ qua |
| Cron trong database | Gọi `/api/cron/crawl`, xác thực bằng `LOVABLE_CRON_SECRET` |

Mỗi lần chạy, bot quét **1 nguồn lâu chưa quét nhất** (tối đa 8 tài liệu mới), rồi chạy Radar và bản tin hạn chót. Một khóa (`job_locks`) bảo đảm không có 2 lần quét chạy chồng lên nhau. Với 4 nguồn, mỗi nguồn được làm mới khoảng 2 giờ một lần.

---

## 9. Các bảng trong database

| Bảng | Chứa gì |
|---|---|
| `sources` | Danh sách nguồn chính thống |
| `documents` | Tài liệu đã nạp: nội dung, nhãn AI, mã băm, cột `search` (tự sinh, dùng tìm kiếm toàn văn) |
| `doc_relations` | Quan hệ "B thay thế A": `new_doc_id`, `old_doc_id`, lý do, độ tin cậy |
| `query_logs` | Mọi câu hỏi: hồ sơ, kênh, câu trả lời, tài liệu trích dẫn, status, thời gian xử lý |
| `subscribers` | Người dùng Telegram đã chọn khóa/chương trình |
| `alerts` | Tin Radar đã gửi (chống gửi trùng) |
| `job_locks` | Khóa chống chạy chồng (quét, bản tin mỗi ngày) |

Cấu trúc bảng do Lovable quản lý (`drizzle/`). **Không sửa tay**: muốn đổi cấu trúc thì nhờ Lovable.

---

## 10. Bản đồ thư mục

```
src/
├─ routes/                 Trang và API
│  ├─ index.tsx            Trang chat sinh viên
│  ├─ admin.tsx            Trang quản trị
│  └─ api/
│     ├─ ask.ts            Hỏi đáp
│     ├─ admin.ts          Mọi nút trên trang quản trị
│     ├─ radar.ts          Danh sách Radar, hạn chót cho web
│     ├─ my-questions.ts   Câu trả lời của quản trị cho người đã đăng nhập
│     ├─ telegram.ts       Webhook nhận tin nhắn Telegram
│     └─ cron/crawl.ts     Quét tự động bằng cron database
├─ lib/
│  ├─ core/                Logic thuần, có unit test (__tests__/)
│  └─ server/              Code chạy trên server: quét, AI, Radar, Telegram
└─ components/ui/          Thành phần giao diện (shadcn/ui)
eval/                      Bộ 135 câu test và báo cáo đánh giá
scripts/eval.mjs           Script chạy đánh giá
.github/workflows/         CI (chạy test) và quét tự động
```

---

## 11. Làm việc nhóm với repo này

- Repo đang **kết nối hai chiều với Lovable**: commit lên nhánh `main` sẽ hiện trong Lovable, và sửa trong Lovable sẽ thành commit ở đây. Vì vậy:
  - Muốn thử nghiệm, tạo nhánh riêng rồi mở Pull Request. Đừng push thẳng code chưa chạy được lên `main`.
  - **Không** `push --force`, không rebase hay sửa commit đã push, vì Lovable sẽ mất lịch sử.
- **Secrets** (`ADMIN_PASSWORD`, khóa API…) nằm trong Lovable → Settings → Secrets, **không** ghi vào repo.
- Chạy trên máy:
  ```sh
  bun install
  bun run test   # unit test cho src/lib/core
  bun run dev    # chạy thử giao diện
  ```
- Mỗi lần push, CI (`.github/workflows/ci.yml`) chạy test tự động.
