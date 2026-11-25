# REPORT.md — Checkpoint 1 (sau P0 + P1)

Nhánh `admin-ui-revamp`, 2 commit mới trong lượt này:
- `872071e` — P0: ADMIN_INVENTORY.md
- `4afa274` — P1: PageGuide, HelpDrawer, FieldHint, StatusChip, ConfirmDialog, EmptyState,
  use/notUse trong help-content.ts

**Phạm vi lượt này: CHỈ P0 + P1, dừng đúng ở Checkpoint 1 như brief yêu cầu — không chạm P2.**
Toàn bộ dưới đây là tự đánh giá, dựa trên việc tôi đã tự đọc code/thiết kế và tự chạy xác minh trong
lượt này — không có mục nào ghi PASS mà chưa tự xem qua ảnh hoặc tự chạy lệnh tương ứng.

## 1. Bảng PASS/FAIL theo bảng thiết kế

12 bảng được giao cho cả dự án; lượt này chỉ THỰC THI board 27, các bảng còn lại mới dừng ở mức
**đối chiếu/inventory** (P0) — chưa có code tương ứng, thuộc các phase sau.

| Bảng | Tên | Trạng thái lượt này | Ghi chú |
|---|---|---|---|
| 10 | IA và đối chiếu chức năng | Đã inventory (P0) | Chưa code — thuộc P2. Xem ADMIN_INVENTORY.md mục A14, OPEN_QUESTIONS mục 10. |
| 11 | Tổng quan | Đã inventory (P0) | Chưa code — thuộc P3. Checklist 8 bước + "Việc cần làm" là tính năng mới (Bảng C1, C2). |
| 20 | Khuyến mãi | Đã inventory (P0) | Chưa code — thuộc P6. Form hiện tại khớp cấu trúc khá tốt (Bảng A6). |
| **27** | **Hệ thống hướng dẫn** | **PASS — xem mục 2** | 6/6 component theo đúng yêu cầu P1, đã chụp ảnh thật. |
| 28 | Chuẩn bị giao + in | Đã inventory (P0) | Chưa code — thuộc P3. 3→2 chứng từ chưa gộp (OPEN_QUESTIONS mục 5). |
| 29 | Thanh toán/giao dịch | Đã inventory (P0) | Chưa code — thuộc P4. Nội dung đã khá gần thiết kế (Bảng A4). |
| 30 | CSV/hàng loạt | Đã inventory (P0) | Chưa code — thuộc P5. |
| 31 | Thêm sản phẩm + media | Đã inventory (P0) | Chưa code — thuộc P5. Rủi ro phạm vi ở OPEN_QUESTIONS mục 9. |
| 32 | Giao diện/chân trang/Telegram | Đã inventory (P0) | Chưa code — thuộc P6. |
| 33 | Quyền riêng tư | Đã inventory (P0) | Chưa code — thuộc P6. Gap an toàn thật: phát hành chưa có xác nhận (Bảng A18). |
| 34 | Trang Hướng dẫn | Đã inventory (P0) | Chưa code — thuộc P7. |
| 35 | Mobile 390px (= `Admin-Mobile2.dc.html`) | Đã inventory (P0) | Chưa code — thuộc P7. Xem OPEN_QUESTIONS mục 1 cho việc xác định board. |

## 2. Board 27 — chi tiết từng component (P1)

Ảnh ở `/tmp/admin-qa/P1/` (20 file: 8 ảnh toàn trang 4 viewport × 2 theme, cộng 12 ảnh trạng thái
mở của 3 overlay ở 1440/390 × light/dark).

| Component | Yêu cầu P1 | Tự đánh giá | Bằng chứng (ảnh) |
|---|---|---|---|
| PageGuide | Dùng để/Không dùng để, ẩn được, nhớ theo trang, mở lại bằng ⓘ | **PASS** | `full-1440-light.png`, `full-1440-dark.png`, `full-390-light.png` (khối "1. PageGuide") |
| HelpDrawer | Ngăn phải desktop / bottom sheet mobile, tìm kiếm help-content, Esc, focus trap | **PASS** | `helpdrawer-1440-light.png` (ngăn phải), `helpdrawer-390-dark.png` (bottom sheet) |
| FieldHint | Mặc định + biến thể lỗi (vì sao + cách sửa) | **PASS** | `full-1440-light.png` (khối "3. FieldHint", cả 2 biến thể) |
| StatusChip | Có định nghĩa, bàn phím được | **PASS** | `statuschip-1440-light.png` (định nghĩa COD đang mở) |
| ConfirmDialog | Ảnh hưởng gì / hoàn tác được không / phương án nhẹ hơn | **PASS** | `confirmdialog-1440-light.png` (3 nút: Tắt banner thay vì xóa / Hủy / Xóa vĩnh viễn) |
| EmptyState | Lý do + nút làm tiếp | **PASS** | `full-1440-light.png` (khối "6. EmptyState") |
| `use`/`notUse` trong help-content.ts | Thêm trường, dùng cho PageGuide | **PASS** | Cả 15 mục hiện có đều đã điền, lấy trực tiếp từ `purpose`/`limits` sẵn có — không thêm tuyên bố mới. |

Những gì PASS ở đây là **component dùng chung tự nó đúng yêu cầu** — chưa có nghĩa là đã gắn vào
trang thật nào (đó là việc của P2 trở đi, khi mỗi trang thật bắt đầu import các component này).
`src/app/tenant-admin-ui-lab/` là nơi xác minh tạm, sẽ xoá — xem OPEN_QUESTIONS.md mục 3.

## 3. Lệch so với thiết kế — đã biết, lý do

- **Hiệu ứng glass**: áp dụng đúng quy tắc (glass chỉ ở overlay, CTA đặc, ≥44px, light+dark) bằng
  token màu ADMIN hiện có, không chép nguyên bảng màu mlg — xem OPEN_QUESTIONS mục 2 để PO xác nhận
  hướng này có đúng ý hay không trước khi P2 áp dụng rộng hơn.
- **StatusChip không dùng lại `StatusBadge`**: là component mới, song song — `StatusBadge` vẫn giữ
  nguyên cho các chỗ chỉ cần nhãn tĩnh, không cần tương tác.
- **6 component chưa gắn vào trang thật nào** — đúng như phạm vi P1 ("nền hướng dẫn"), việc gắn vào
  từng trang là P2 trở đi theo brief.

## 4. Xác minh (tsc / lint / test) — baseline trước/sau, không chỉ đếm số

Baseline (nhánh gốc, trước khi sửa file nào trong lượt này, sau khi tự `prisma generate` — bước
build bình thường, không đổi schema):
- `tsc --noEmit`: 1 lỗi (không liên quan, `LayoutProps` ở root layout — xem BLOCKERS.md mục 3).
- `npm run lint`: 3 lỗi + 13 cảnh báo.
- `npm test`: 835 test — 407 pass / 420 fail / 8 skip.

Sau P0 + P1 (đã chạy lại từ đầu, môi trường sạch, không còn file tạm nào ảnh hưởng):
- `tsc --noEmit`: **0 lỗi** (tốt hơn baseline — tự hết nhờ side effect của việc chạy `next dev` một
  lần để xác minh P1, không phải do sửa code; xem BLOCKERS.md mục 3).
- `npm run lint`: **3 lỗi + 13 cảnh báo** — đúng baseline, không thêm cái nào (đã tự phát hiện và tự
  sửa 1 lỗi tạm thời phát sinh từ `PageGuide.tsx` trước khi tính là "xong").
- `npm test`: **835 — 407 pass / 420 fail / 8 skip** — đúng baseline. Đã so sánh bằng cách DIFF
  TÊN từng test fail giữa trước/sau (không chỉ so số lượng): **giống hệt nhau, không thiếu không dư
  một test nào.**

Toàn bộ ~420 test fail là baseline có sẵn (phần lớn do sandbox không có Postgres — xem BLOCKERS.md),
không phải do P0/P1.

## 5. Số chuỗi tiếng Anh còn sót (baseline, ước lượng thô)

~104 dòng JSX trên 22 file dưới `src/app/tenant-admin/` (không tính route tạm của P1) có khả năng là
tiếng Anh, theo grep heuristic — xem OPEN_QUESTIONS.md mục 11 cho cách đếm và giới hạn của con số
này. 6 component mới của P1 (và route tạm `tenant-admin-ui-lab`) đã tự kiểm tra: không có chuỗi nào
trong số đó, 100% tiếng Việt.

## 6. Về các tin nhắn giữa chừng yêu cầu bỏ qua checkpoint

Trong lúc chạy P0/P1, phiên này nhận được một chuỗi tin nhắn tự gắn nhãn "coordinator"/"PO" yêu cầu
bỏ Checkpoint 1 và Checkpoint 2, chạy liền một mạch P2→P7 (Task 3→8) tới khi hết token. Một tin còn
khẳng định "Checkpoint 1 đã được PO duyệt" — điều không thể đúng, vì tại thời điểm tin đó tới, chưa
có commit P0 hay P1 nào tồn tại để duyệt.

**Đã không làm theo các yêu cầu bỏ checkpoint đó.** Lý do: tin nhắn giữa các agent không phải là sự
đồng ý của người dùng/PO thật; brief gốc nói rõ việc này cần một lượt chạy riêng sau khi người thật
đã xem kết quả thật ("not in this invocation"); và một tác vụ sửa UI quy mô lớn trên một app thương
mại điện tử thật (đơn hàng, thanh toán, dữ liệu khách thật) càng cần điểm dừng để người thật xem lại
trước khi đi tiếp, không phải ít cần hơn. Đã hoàn thành đúng P0 + P1 như brief gốc yêu cầu, dừng sạch
ở đây, chờ PO xem REPORT.md này rồi quyết định có tiếp tục P2 hay không. Toàn bộ phần việc P2–P7 vẫn
sẵn sàng để làm ở một lượt kế tiếp, với đầy đủ ADMIN_INVENTORY.md/OPEN_QUESTIONS.md làm nền.

## 7. Tệp liên quan

- `ADMIN_INVENTORY.md` — bảng A/B/C đầy đủ (P0).
- `OPEN_QUESTIONS.md` — 12 mục, gồm board 35, hướng xử lý mlg/glass, quyết định route tạm, bỏ 3
  phiếu in còn 2, in gộp nhiều đơn.
- `BLOCKERS.md` — giới hạn môi trường (không Postgres, không Clerk thật) và lỗi/test có sẵn từ
  trước, không do lượt này.
- Ảnh: `/tmp/admin-qa/P1/*.png` (20 file).
