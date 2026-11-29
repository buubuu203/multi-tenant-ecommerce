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

---

# Task 3 → Task 6 — chạy liên tục theo đúng brief gốc (không dừng ở checkpoint)

Khác với P0/P1 ở trên (cố ý dừng chờ PO sau Checkpoint 1), lượt làm việc này nhận brief gốc nói rõ
"checkpoint-free continuous scope... from the start" — tức Task 3 trở đi chạy liên tục, không dừng
hỏi giữa chừng, tự chọn mặc định an toàn khi không chắc (ghi vào OPEN_QUESTIONS.md) và tự revert sau
2 lần thử fail (ghi vào BLOCKERS.md nếu xảy ra — chưa phase nào phải revert). Task 3, 4, 5 đã commit
xong trước khi phần tóm tắt này được viết (`faaae4f`, `0a23b4d`, `963bf49`); phần dưới đây tóm lại
kết quả của chúng từ ảnh/log đã có sẵn trên đĩa (không làm lại, không tự xác minh lại — theo đúng chỉ
dẫn không re-verify việc đã commit), rồi đi sâu vào Task 6 — phần việc thật sự thực hiện trong lượt
viết báo cáo này.

## Task 3 — Điều hướng (board 10) — PASS

10 mục nav + Hướng dẫn ghim cuối, các route cũ gộp vào tab + redirect, test nav sửa lại cho khớp cấu
trúc mới. Ảnh thật: `/tmp/admin-qa/task3/full-{1440,390}-{light,dark}.png`,
`nav-drawer-390-{light,dark}.png` (drawer mobile mở thật). `tsc`/lint sạch, test không phát sinh fail
mới so với baseline tại thời điểm đó.

## Task 4 — Tổng quan + Đơn hàng + In (board 11, 28) — PASS

Checklist 8 bước, tab trạng thái có đếm số, 2 phiếu in (gộp packing-slip + shipping-note theo đúng
mục 5/OPEN_QUESTIONS.md), thanh bulk-action ẩn/hiện theo lựa chọn hợp lệ. Ảnh thật:
`/tmp/admin-qa/task4/full-{1440,390}-{light,dark}.png`, `bulk-bar-{hidden,one-selected,
invalid-selected}-1440-light.png`, `bulk-bar-reason-text.png`.

## Task 5 — Thanh toán + Vận chuyển (board 29, 21-23) — PASS

"Đã bật"/"Sẵn sàng" tách bạch rõ nghĩa, `ConfirmDialog` thật cho chuyển đổi Thủ công ↔ SePay (không
còn `window.confirm()`), sắp lại thứ tự tab Giao dịch, cảnh báo + công thức phí vận chuyển hiện ngay
trên trang. Ảnh thật: `/tmp/admin-qa/task5/full-{1440,390}-{light,dark}.png`,
`confirmdialog-bank-transfer-{light,dark}.png` (dialog thật, không phải mô tả).

## Task 6 — Danh mục + Thêm sản phẩm + CSV (board 30, 31, 14, 17)

### Bảng PASS/FAIL theo board

| Board | Nội dung | Kết quả | Ảnh |
|---|---|---|---|
| 31 — Admin-ProductCreate | FieldHint thật cho Giá/Trọng lượng; khối thông tin (không phải field giả) cho SKU/tồn kho/biến thể/giảm giá, trỏ sang trang sửa sau khi tạo; thanh Lưu không dính đáy do form một-trang (đã thử, không cần sticky vì trang ngắn) | PASS | `full-1440-light.png`, `full-1440-dark.png` (phần CreateProductForm) |
| 30 — Admin-CSV | 4 bước (Tải mẫu → Chọn file → Kiểm tra → Xác nhận), bảng lỗi Dòng/Cột/Lý do luôn hiện (không ẩn sau disclosure) khi có dòng chặn, nhãn nút nêu rõ số lượng tạo/cập nhật | PASS | `import-preview-errors-1440-light.png` |
| 30 — menu "Thêm" | Gộp Thêm sản phẩm/Nhập CSV/Xuất CSV/Thêm phân loại vào một menu (giữ nguyên nút "Thêm sản phẩm" độc lập làm CTA chính — đúng "một primary" đã kiểm bằng test) | PASS | `add-menu-open-1440-light.png` |
| 30 — xóa hàng loạt | `ConfirmDialog` thật thay `window.confirm()`, có "Chuyển sang Lưu trữ" làm phương án nhẹ hơn — xác nhận ĐÃ KHÔNG khả thi nối với mutation thật (xem OPEN_QUESTIONS.md mục 14: "archived" không tồn tại trong `ProductStatus`), nên bấm vào chỉ hiện toast giải thích trung thực thay vì giả vờ hoặc âm thầm bỏ qua | PASS (giới hạn đã ghi rõ) | `confirm-dialog-1440-light.png`, `confirm-dialog-archive-toast-1440-light.png` |
| 30 — bộ lọc nhanh | Chip Tất cả/Đang bán/Bản nháp/Thiếu ảnh · N (thay Status `<select>`), thanh bulk chỉ hiện khi có chọn (CSS `:has()`, không JS) | PASS | `full-1440-light.png`, `catalog-bulk-bar-visible-1440-light.png` |
| 30 — "Thêm ảnh" tại dòng | Link nhảy thẳng vào mục ảnh của đúng sản phẩm đó, tự mở `<details>` đang đóng (HTML "details revealing algorithm", không JS) | PASS (xác minh bằng đọc code theo đặc tả HTML; rig tĩnh không mô phỏng điều hướng theo hash) | — |
| 14 — Admin-Catalog | Toàn bộ trang dịch sang tiếng Việt; "Quản lý phân loại" đặt cạnh bộ lọc phân loại | PASS | `full-1440-{light,dark}.png`, `full-390-{light,dark}.png` |
| 17 — Admin-ProductEdit | "Kiểm tra nhanh" tính từ dữ liệu sẵn có (không gọi API); "Hủy thay đổi" dùng `<button type="reset">` thật, kể cả với ô Mô tả (Markdown, đã thêm lắng nghe sự kiện `reset`); KHÔNG tách thành trang riêng — giữ disclosure hiện có (xem mục 18, lý do: nhiều sản phẩm có thể mở cùng lúc, sticky-footer sẽ chồng nhau) | PASS (một phần, đã ghi rõ lý do) | `full-1440-light.png` (thẻ "Kiểm tra nhanh" ở sản phẩm thứ 2, đang mở) |

### Lệch so với thiết kế — đã biết, lý do (chi tiết đầy đủ ở OPEN_QUESTIONS.md mục 13-19)

- Trang sửa sản phẩm vẫn là disclosure trong Danh mục, không tách trang riêng có breadcrumb (mục 18).
- "Chuyển sang Lưu trữ" không gọi mutation thật — `archived` không tồn tại trong `ProductStatus`
  (mục 14).
- `StatusBadge`'s `capitalize` làm sai chính tả nhãn tiếng Việt nhiều từ ("Đang Bán") — đã thấy, cố ý
  chưa sửa vì ảnh hưởng xuyên nhiều trang đã chốt ở Task 3-5 (mục 15-16).
- `DescriptionEditor` chưa theo dark mode (mục 17) — có từ trước Task 6, chỉ phát hiện ở lượt này.
- Dấu ₫ hiện như "đ" trong ảnh chụp — nghi lỗi font của RIG chụp ảnh (không nạp `next/font`), đã xác
  nhận mã nguồn đúng U+20AB (mục 19).

### Phát hiện và tự sửa thêm trong lúc tự xem ảnh chụp (không chỉ đọc code)

- `CreateProductForm` có 2 heading "Ảnh và video" xếp chồng gần như trùng nhau sau khi dịch
  `ProductMediaGallery` sang tiếng Việt — bỏ heading thừa (mục 13).
- Dòng sản phẩm trên Danh mục vỡ bố cục ở 390px (tên sản phẩm bị cắt còn 1 chữ cái) khi thêm link
  "Thêm ảnh" + badge trạng thái vào hàng vốn đã chật — sửa bằng `flex-wrap` + `basis-full` cho khối
  tên/mô tả, xác nhận lại bằng ảnh chụp sau khi sửa (`full-390-light.png`).
- `PRODUCT_STATUSES` chỉ có `['draft','active']` nhưng `<select>` hiển thị đúng chữ tiếng Anh làm
  nhãn — thêm `PRODUCT_STATUS_LABELS` (value gửi đi vẫn là enum gốc, không đổi backend).

### Xác minh (tsc / lint / test)

- `tsc --noEmit`: 0 lỗi (đã tự generate lại Next.js route types bằng `next typegen` — gap môi trường
  có từ trước, không phải do Task 6, xem BLOCKERS.md).
- `npm run lint`: 0 lỗi mới, đúng 1 cảnh báo cũ (biến `toDatetimeLocalValue` chưa dùng, có từ trước
  Task 6 — xác nhận bằng `git show HEAD:...`).
- `npm test`: suite đầy đủ không chạy hết nổi trong sandbox này ở cả 2 lần thử (dừng cùng một điểm,
  ~40% số file — xem BLOCKERS.md mục 5, phát hiện MỚI ở Task 6, không phải do code Task 6). Đã xác
  minh đầy đủ bằng cách khác: chạy riêng từng file test có khả năng bị ảnh hưởng
  (`admin-ui.test.ts`, `storefront-buying-flow.test.ts`, `product-csv-preview.test.ts`,
  `payment-reconciliation.test.ts`) — **0 test fail mới**, và so khớp tên 2 lần chạy toàn-suite-đến-
  điểm-dừng với baseline cuối Task 5: khớp 100% trừ đúng 1 test đã tự sửa thành PASS ("media commits
  on upload, so it has no Save of its own").

### Cách chụp ảnh — rig riêng cho Task 6, không dùng lại rig P1

Trang Danh mục (`catalog/page.tsx`) là Server Component gọi Prisma thật — không thể mount trực tiếp
vào rig tĩnh như 6 component P1. Đã dựng rig mới (`task6-screens/`, cùng cách làm với `OPEN_QUESTIONS.
md` mục 4: esbuild + Tailwind thật + Playwright thật, không qua `next dev`): mount thẳng
`CreateProductForm`/`ImportProductsForm`/`BulkDeleteProductsForm` thật (action thật bị chặn qua một
esbuild plugin nhỏ đổi hướng `./actions` sang stub không-làm-gì — form không bao giờ thật sự submit
trong một ảnh chụp tĩnh, nên thân hàm không bao giờ chạy), cộng một khối tái dựng CHÍNH XÁC markup
thật của header/chip/dòng sản phẩm Danh mục (copy nguyên văn class + cấu trúc, không viết lại) vì
bản thân trang không mount được. Toàn bộ ảnh ở `/tmp/admin-qa/task6/`.

## Task 7 — Khuyến mãi + Giao diện + Quyền riêng tư (board 20, 32, 15, 16, 33)

### Bảng PASS/FAIL theo board

| Board | Nội dung | Kết quả |
|---|---|---|
| 20 — Admin-Promotions | Toàn bộ `VoucherClient.tsx`/`vouchers/page.tsx` dịch sang tiếng Việt; trạng thái mỗi khuyến mãi nêu rõ LÝ DO (Đang chạy/Đã lên lịch — chưa tới ngày bắt đầu/Hết hạn/Đã dùng hết lượt/Đã tắt) thay vì chỉ "Active"/"Inactive" chung chung; hiện khoảng ngày chạy ngay trong tóm tắt; nhãn "Chưa hiển thị cho khách" theo đúng ghi chú thiết kế. `voucher-mutations.ts`'s ~20 thông báo lỗi cũng dịch hết (0 test phụ thuộc, xác nhận bằng grep trước khi sửa) | PASS |
| 32 — Admin-Banners | `BannersSection.tsx`/`BannerImageUpload.tsx` dịch toàn bộ; cảnh báo trùng thứ tự hiển thị giữa các banner (tính từ dữ liệu đã tải, không gọi API) theo đúng phương án dự phòng thiết kế tự đề xuất khi chưa làm kéo-thả | PASS (kéo-thả thật chưa làm — xem OPEN_QUESTIONS mục 20) |
| 15/16 — Admin-Branding / Admin-StoreInfo | `branding/page.tsx`/`BrandingUploadControls.tsx` dịch toàn bộ (2 assertion trong `admin-ui.test.ts` cập nhật theo); `tokenMessage` đổi từ dò chuỗi (`includes('uploaded')`) sang cờ `{ok}` tường minh — tránh vỡ khi dịch; thêm `stickyFooter` cho form Lưu thương hiệu (an toàn vì chỉ có một form này trên trang, không như danh sách sản phẩm Task 6) | PASS (khối "Xem trước chân trang" và "Thông tin cửa hàng" mới — cả hai board tự ghi "Đề xuất" — chưa làm, xem OPEN_QUESTIONS mục 9/20) |
| 33 — Admin-Privacy | Đọc lại toàn bộ `privacy/page.tsx` — đã sẵn 100% tiếng Việt qua `dict.privacy.*` từ trước, không cần sửa. Cột "Ghi chú" xác nhận chắc chắn không có trường tương ứng trong `PrivacyNoticeVersion` — đóng OPEN_QUESTIONS mục 8 (không thêm cột, không bịa dữ liệu) | PASS (không cần sửa) |

### Xác minh (tsc / lint / test)

`tsc --noEmit`: 0 lỗi. `npm run lint`: 0 lỗi mới (2 lỗi `react/no-unescaped-entities` tự phát sinh
khi viết tiếng Việt có dấu ngoặc kép, tự sửa bằng `&ldquo;`/`&rdquo;` trước khi commit). Test: chạy
riêng `tests/admin-ui.test.ts` (toàn bộ suite vẫn không chạy hết nổi trong sandbox này, xem
BLOCKERS.md mục 5) — đúng 3 fail cũ của baseline (nav/shipping/customer-detail, không liên quan Task
7), **0 fail mới**. `vouchers/*`, `voucher-mutations.ts`, `BannerImageUpload.tsx` không có test nào
tham chiếu (xác nhận bằng grep trước khi sửa tự do).

### Ảnh chụp thật (rig riêng `task7-screens/`, cùng cách làm Task 6)

`VoucherForm` + 4 `VoucherRow` (đủ 4 trạng thái: Đang chạy/Đã lên lịch — chưa tới ngày bắt đầu/Hết
hạn, cộng khối "Áp dụng cho") mount trực tiếp — action thật bị chặn qua stub `./actions` như Task 6.
`BannersSection` là Server Component gọi `listBanners()` thật nên không mount được trực tiếp (giống
`catalog/page.tsx`) — tái dựng markup thật của nó (2 banner cùng thứ tự 0, xác nhận cảnh báo "Trùng
thứ tự" hiện đúng). Đã tự xem cả 1440 light và dark trước khi ghi PASS ở bảng trên — không chỉ đọc
code. Ảnh ở `/tmp/admin-qa/task7/full-{1440,390}-{light,dark}.png`.

Nhân tiện xác nhận bằng mắt: cảnh báo trùng thứ tự hiện thành "Trùng Thứ Tự Với Banner Khác" (viết
hoa từng chữ) — đúng như đã ghi ở OPEN_QUESTIONS mục 15 (`capitalize` của `StatusBadge` áp cho nhãn
tiếng Việt nhiều từ), không phải lỗi mới, cố ý chưa sửa vì lý do đã nêu ở đó.

## Task 8 — Hướng dẫn + Mobile + Hoàn thiện (board 27, 34, 35)

### Bảng PASS/FAIL theo board

| Board | Nội dung | Kết quả | Ảnh |
|---|---|---|---|
| 27, mục 1 (dải giới thiệu trang) | `PageGuide` đã có sẵn ở Tổng quan/Đơn hàng/Thanh toán (trước Task 8) — KHÔNG mở rộng thêm, quy mô tương đương việc vừa làm cho HelpDrawer, cần lượt riêng (OPEN_QUESTIONS mục 21) | FAIL một phần (đã ghi rõ) | — |
| 27, mục 2 (gợi ý cạnh ô nhập) | `FieldHint` đã có từ Task 6 | PASS (từ trước) | `/tmp/admin-qa/task6/` |
| 27, mục 3 (trạng thái có định nghĩa) | `StatusChip` gắn vào `FulfillmentSection.tsx`: "Cần xem lại" và "COD · chờ thanh toán" (khi `paymentMethod==='cod'` và `paymentStatus==='pending'`, thay enum thô "cod — pending") | PASS | `/tmp/admin-qa/task8/full-{1440,390}-{light,dark}.png` |
| 27, mục 4 (xác nhận nói rõ hậu quả) | `ConfirmDialog` đã có từ Task 5/6 | PASS (từ trước) | `/tmp/admin-qa/task6,7/` |
| 27, mục 5 (trạng thái rỗng có việc tiếp theo) | `EmptyState` gắn vào Danh mục (2 chỗ) và Banner, thay `<div className={adminSubtleClassName}>` viết tay cùng cấu trúc | PASS | ảnh trên |
| 27, mục 6 (checklist Tổng quan) | Sửa `getOnboardingChecklist` cho khớp đúng 8 mục board 27 liệt kê (trước đó cũng 8 mục nhưng khác bộ: thiếu Telegram, thừa một bước sản phẩm tách rời khỏi "có ảnh") | PASS | — |
| 27, mục 7 (ngăn trợ giúp theo ngữ cảnh) | `HelpDrawer` xây xong từ P1 nhưng CHƯA từng gắn vào trang thật — thêm `PageHelpButton` + prop `helpSectionId` cho mọi `AdminPageHeader`; thêm 2 mục `help-content.ts` còn thiếu (Khuyến mãi, Quyền riêng tư) | PASS | `/tmp/admin-qa/task8/help-drawer-{1440,390}-light.png` (desktop: panel phải; mobile: bottom sheet — cùng một component, đã tự xem cả hai) |
| 34/35 (mobile) | Xem mục Mobile bên dưới | PASS | nhiều thư mục |

### Hướng dẫn (board 27) — chi tiết

`tenant-admin-help.test.ts`: 34/34 pass sau Task 8 (32/34 trước đó — 2 fail từ baseline do thiếu 2
mục help-content và một câu chữ không khớp cụm test đòi; cả hai đã sửa thật). Đã xoá hẳn route tạm
`/tenant-admin-ui-lab` sau khi xác nhận cả 6 component P1 (PageGuide, HelpDrawer, FieldHint,
StatusChip, ConfirmDialog, EmptyState) đều có ít nhất một chỗ dùng thật ngoài route đó.

### Mobile (board 34/35)

Ảnh 390px đã chụp và tự xem cho: Task 6 (phát hiện + tự sửa một lỗi vỡ bố cục dòng sản phẩm khi
thêm link "Thêm ảnh" vào hàng vốn đã chật), Task 7 (sạch), Task 8's `AdminPageHeader`/`StatusChip`/
`EmptyState`/`HelpDrawer` (sạch — `HelpDrawer` tự đổi từ panel bên phải sang bottom sheet đúng
breakpoint `lg`, đã tự xem ảnh xác nhận chứ không chỉ đọc code). Không chụp lại các trang Task 3-5
đã tự chụp và xác nhận trong chính lượt làm việc của các task đó.

### Quét dọn cuối (Hoàn thiện)

Phát hiện và dịch thêm các trang/thành phần KHÔNG nằm trong phạm vi khai báo rõ của Task 3-7 (tìm
thấy khi gắn `helpSectionId` vào mọi `AdminPageHeader`, và khi quét rộng chuỗi tiếng Anh còn sót):

- `products/new/page.tsx`, `orders/[orderId]/page.tsx`, `customers/page.tsx`, `OrderDetailView.tsx`
  (dùng chung giữa trang đơn hàng độc lập VÀ panel chi tiết bên cạnh danh sách đơn — trước Task 8
  chỉ phần "In chứng từ" được dịch, phần còn lại — Thao tác, Người nhận, Sản phẩm, Thanh toán, Lịch
  sử, giới hạn hệ thống — vẫn tiếng Anh), `error.tsx` (màn lỗi của toàn bộ `/tenant-admin/*`, chưa
  từng được ai chạm tới).
- `customers/[customerId]/page.tsx` đã sẵn dùng `dict.customerDetail.*` — chỉ thêm `helpSectionId`.
- CỐ Ý loại trừ `analytics/page.tsx` — xem OPEN_QUESTIONS mục 22 (mật độ test honesty-wording quá
  cao, rủi ro dịch sai một từ cao hơn lợi ích của việc dịch trong một lượt quét tổng quát).
- Mọi câu honesty-sensitive (COD, "đã hoàn tất ≠ đã gửi hàng", "thành công ≠ tiền đã về ngân hàng"…)
  được viết lại cẩn thận giữ đúng nghĩa phủ định gốc, không rút gọn thành câu khẳng định mạnh hơn
  thực tế.

### Xác minh (tsc / lint / test) — toàn bộ Task 8

`tsc --noEmit`: 0 lỗi (kể cả sau khi xoá `/tenant-admin-ui-lab` — đã chạy lại `next typegen` vì
`.next/types/validator.ts` còn tham chiếu route cũ). `npm run lint` toàn repo: đúng 3 lỗi cũ của
baseline, 11 cảnh báo (giảm từ 13 — mất cảnh báo riêng của route đã xoá, không phải lỗi mới). Test:
chạy có chủ đích từng nhóm file liên quan mỗi thay đổi (`admin-ui.test.ts`, `tenant-admin-help.test.
ts`, `customer-operations.test.ts`, `customer-sorting.test.ts`, `fulfillment-queue.test.ts`,
`carrier-capability.test.ts`, `returns-refunds-capability.test.ts`, `order-print.test.ts`,
`storefront-buying-flow.test.ts`, `analytics-metrics.test.ts`) và so khớp TOÀN BỘ tên test fail với
baseline Task 6 bằng `comm -23` — **0 fail mới trên mọi lượt**, cộng 2 fail cũ nay đã sửa thật.
