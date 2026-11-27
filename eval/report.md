# Báo cáo đánh giá US BOT

> Điền số sau khi chạy `node scripts/eval.mjs <url>` và chấm cột `correct_0_1_2` trong `eval/results.csv`.

## Thiết lập

- Bộ test: N câu từ `eval/testset.csv` (đủ 7 loại), đáp án chuẩn và URL nguồn do nhóm tra tay.
- Hồ sơ hỏi: Khóa 2024, Đại trà.
- Ngày chạy: …

## Kết quả chính

| Chỉ số | US BOT | US BOT tắt kiểm tra phiên bản | ChatGPT có tìm kiếm |
| --- | --- | --- | --- |
| Trả lời đúng (điểm 2/2, %) |  |  |  |
| Trích đúng nguồn chính thống (%) |  |  |  |
| Dùng thông tin đã bị thay thế (%) |  |  |  |
| Hành vi đúng ở câu bẫy |  |  |  |
| Độ trễ trung vị (giây) |  |  | — |

## Theo loại câu hỏi

(dán bảng do `scripts/eval.mjs` in ra)

## Tính năng 1: độ chính xác phát hiện thay thế

| Bộ cặp | Số cặp | Precision | Recall |
| --- | --- | --- | --- |
| Cặp thật đã gán nhãn |  |  |  |

## Phân tích lỗi

| Nhóm lỗi | Số câu | Ví dụ | Hướng sửa |
| --- | --- | --- | --- |
| Không quét được nguồn |  |  |  |
| Tìm kiếm lấy sai văn bản |  |  |  |
| Lọc hồ sơ sai |  |  |  |
| LLM diễn giải sai |  |  |  |
| Xác định phiên bản sai |  |  |  |
| Câu hỏi mơ hồ |  |  |  |

## Hạn chế của cách đánh giá

Bộ test nhỏ; chấm điểm có phần chủ quan; baseline chạy tay vào một ngày cụ thể.
