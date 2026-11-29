# ADMIN_INVENTORY.md — Tenant-admin UI revamp, P0

Phạm vi đối chiếu: 12 bảng thiết kế được giao cho lượt revamp này — 10 (IA), 11 (Tổng quan),
20 (Khuyến mãi), 27 (hệ thống hướng dẫn), 28 (chuẩn bị giao + in), 29 (thanh toán/giao dịch),
30 (CSV/hàng loạt), 31 (thêm sản phẩm + media), 32 (giao diện/chân trang/Telegram),
33 (quyền riêng tư), 34 (trang Hướng dẫn), 35 (mobile 390px — xem lưu ý ở cuối file).

Mỗi route/component dưới đây đã được **đọc trực tiếp trong lượt này** (mã nguồn thật, không suy
đoán từ tên file) trừ khi ghi rõ "chưa đọc chi tiết". Board 12–19, 21–23, 26 (Orders, OrderDetail,
Catalog, Branding-identity, Banners, ProductEdit, Customers, Analytics, Shipping, Payments,
PaymentSetup, Mobile cũ) **không nằm trong 12 bảng được giao lần này** — mã của các route đó được
liệt ở Bảng B, không bị coi là "thiếu thiết kế" theo nghĩa xấu, chỉ đơn giản là ngoài phạm vi.

---

## Bảng A — Có code admin + có thiết kế (trong 12 bảng được giao), đã đối chiếu

| # | Route / Component (file) | Board | Hiện trạng đã xác minh | Lệch chính so với thiết kế |
|---|---|---|---|---|
| A1 | `/tenant-admin` — `page.tsx` (Tổng quan) | 11 | 5 ô KPI (Pending orders, Orders Nd, Order value Nd, Active products, Low stock), bộ lọc kỳ (period/from/to, GET form), "Orders by status", `TrendChart`, "Quick actions" (4 link). | (1) **Toàn bộ nhãn tiếng Anh** — chính bảng 11 tự ghi nhận lệch này. (2) **Không có** checklist "Thiết lập để mở bán" 8 bước + progress bar — tính năng mới hoàn toàn (→ Bảng C). (3) **Không có** khối "Việc cần làm" (thiếu ảnh / đơn QR chờ đối soát / sắp hết hàng) — mới (→ Bảng C). (4) "Thêm sản phẩm" là 1 trong 4 nút ngang hàng trong Quick actions, thiết kế đặt làm CTA riêng ở header. |
| A2 | `/tenant-admin/fulfillment` — `page.tsx` | 28 (phần "Hàng đợi chuẩn bị") | Route riêng (chưa là tab). 5 ô đếm theo nhóm (`FULFILLMENT_CATEGORIES`), form lọc, danh sách dạng `<details>` disclosure, mỗi đơn có blockers + 2 link in **riêng** (`?document=packing-slip`, `?document=shipping-note`). Có đoạn "What this page is not" (đúng tinh thần dải giới thiệu). | (1) Thiết kế gộp thành **tab "Cần chuẩn bị"** trong Đơn hàng (route riêng → việc của điều hướng). (2) Thiết kế có **1 nút in gộp** "Phiếu giao và đóng gói" mỗi dòng; code hiện có 2 link tới 2 trong 3 loại chứng từ hiện có — cần gộp tài liệu in trước. (3) Không có thanh chọn nhiều + in gộp nhiều đơn (thiết kế ghi "cần PO xác nhận giai đoạn sau", xem OPEN_QUESTIONS). (4) Toàn tiếng Anh. |
| A3 | `/tenant-admin/orders/[orderId]/print/*` — `page.tsx`, `DocumentChrome.tsx`, `OrderSummaryDocument.tsx`, `PackingSlipDocument.tsx`, `ShippingNoteDocument.tsx`, `PrintButton.tsx` | 28 (phần "Hai chứng từ in") | **BA** loại chứng từ hiện có: `order-summary`, `packing-slip`, `shipping-note`, chọn qua `?document=`. Đọc-chỉ, không `notFound()` khi sai loại, `PrintButton` gọi `window.print()`. help-content.ts xác nhận: không mã vận đơn, không mã vạch, không hoá đơn VAT. | Thiết kế chỉ muốn **2** chứng từ: Phiếu tóm tắt đơn (giữ) + Phiếu giao-và-đóng-gói (**gộp** packing-slip + shipping-note: mã đơn, người nhận, COD cỡ lớn, danh sách soát hàng có ô tick, trọng lượng). Route cũ `?document=packing-slip|shipping-note` phải tiếp tục chạy, trỏ về bản gộp — ràng buộc cứng của brief. Chưa xác minh riêng việc in có ép nền trắng khi admin đang dark mode (cần kiểm ở phase in). |
| A4 | `/tenant-admin/payment-operations` — `page.tsx` | 29 (phần "Giao dịch") | Route riêng. **"Cần xem lại" đã lên đầu** đúng thiết kế, 5 ô đếm trạng thái, mục "Rejected payment deliveries" (trả thiếu/trả thừa) khớp đúng khái niệm thiết kế, đoạn "What this page cannot tell you" đã nói rõ không phải đối soát ngân hàng. | (1) Chưa là tab "Giao dịch" cạnh "Phương thức" (route riêng). (2) Chưa dùng PageGuide ẩn/mở bằng ⓘ — hiện là đoạn văn tĩnh cuối trang. (3) Toàn tiếng Anh. (4) Thiếu thẻ tóm tắt "Chuyển khoản" + nút Sửa ngay trong tab này (xem A5). |
| A5 | `/tenant-admin/bank-transfer` — `page.tsx` | 29 (phần "Chuyển khoản · tóm tắt") | Trang **chỉ đọc**, đọc `TenantPaymentMethod`, dùng `isProviderConfigured` (không query Branding nữa), có nút sang `/payments` để sửa. Đã xác nhận qua test `admin-ui.test.ts`. | Thiết kế muốn thu thành **1 thẻ trong tab "Phương thức"**, không phải trang riêng — dọn route riêng này là việc của điều hướng. |
| A6 | `/tenant-admin/vouchers` + `VoucherClient.tsx` (`VoucherForm`, `VoucherRow`) | 20 | Header "Promotions" (tiếng Anh, hard-code — **không** qua dictionary, mặc dù `admin.promotions` trong `vi.json` đã là "Khuyến mãi"). Form đã có hầu hết trường thiết kế cần: loại áp dụng (code/automatic), nhãn khách thấy, loại giảm (%/₫), phạm vi (toàn đơn/sản phẩm cụ thể + product picker tìm kiếm), giá trị, tối thiểu đơn, giảm tối đa, số lần dùng tối đa, bắt đầu/kết thúc (`DateTimePicker`), bật/tắt. `isActive` đã tính đúng từ `enabled` + `startsAt` + `endsAt` + `maxUses/usedCount`. | (1) Chip chỉ có 2 trạng thái **Active/Inactive** (nhị phân) — thiết kế muốn **4**: Đang chạy / Chưa tới ngày / Hết hạn / Đã tắt. `isActive`'s logic đã tách đủ 4 điều kiện bên trong, chỉ cần tách nhãn, không cần đổi logic. (2) Không có cảnh báo "bật mà chưa tới ngày bắt đầu". (3) Không có ghi chú "Chưa hiển thị cho khách ở giai đoạn 1". (4) Toàn tiếng Anh. |
| A7 | `/tenant-admin/branding` — `page.tsx` (phần Chân trang + MXH + SEO + Telegram) | 32 | Có đủ: slogan (`tagline`), MST (`businessId`), địa chỉ, SĐT, email liên hệ, Facebook/Instagram/TikTok/Zalo URL, `ogDescription` (mô tả SEO/share — field mới, xem context brief). Khối Telegram có hướng dẫn `/newbot`→BotFather, 2 ô Bot Token/Chat ID, `<TelegramTestButton/>` chỉ hiện khi đã có cả 2 giá trị. | (1) Không có **đếm ký tự** cho `ogDescription` (thiết kế: "Đã dùng 0/160 ký tự"). (2) Không có **xem trước chân trang live**. (3) Hướng dẫn Telegram là 1 đoạn văn + link, không phải 3 thẻ bước trực quan như thiết kế. (4) Nhiều nhãn tiếng Anh (Store identity phần khác — xem B). (5) Giữ nguyên gating owner-only cho Bot Token/Chat ID theo `isOwner` — **không được phá khi làm P6**. |
| A8 | `TelegramTestButton.tsx` | 32 (bước 3 "Dán và thử") | Nút "Gửi thử" / "Đang gửi…", kết quả hiện ngay dưới nút bằng màu xanh/đỏ, gọi `sendTestTelegramNotificationAction`. | Thiết kế hiện kết quả dạng **chip** "Đã gửi lúc HH:MM" (có giờ), hiện tại chỉ có câu text không có mốc giờ. |
| A9 | `ProductMediaGallery.tsx` | 31 (phần "Ảnh và video") | Khớp rất tốt: hàng đợi có đủ trạng thái converting(HEIC)/optimizing/uploading/progress%(video)/error/canRetry/hủy(video), cảnh báo `beforeunload` khi còn file đang tải, kéo-thả để sắp xếp lại, giới hạn 8 ảnh/2 video/10 tổng, nén HEIC→JPEG rồi nén WebP phía client trước khi tải. | (1) Nhãn tiếng Anh ("Product media", "Upload media", "Converting…", "Remove media"). (2) Ảnh không có progress-bar số (chỉ video có `%`). (3) Không có vùng kéo-thả **để chọn file mới** (chỉ có nút, kéo-thả hiện tại dùng để sắp xếp lại thứ tự, không phải để thả file vào). |
| A10 | `ImportProductsForm.tsx` | 30 | 2 bước: chọn file + "Preview import" (đọc-chỉ) → bảng đếm (Create/Update/No change/Blocking) + bảng lỗi theo dòng (Row/Name/SKU/Action/Note) liệt kê **tất cả** dòng, rồi nút xác nhận nhập chỉ bật khi `preview.importable`. Đã có câu "The whole file is imported in one transaction: if any row fails, nothing is saved." | (1) Không phải **modal 4 bước** có step-indicator trực quan (1 Tải mẫu/2 Chọn file/3 Kiểm tra/4 Xác nhận) — hiện là 1 khối tuyến tính trong trang. (2) Toàn tiếng Anh. (3) Chưa thấy nút "Tải file mẫu" có ví dụ 1 sản phẩm đơn + 1 sản phẩm 2 biến thể trong chính form này (cần xác minh file mẫu thực tế ở phase CSV). (4) Bảng lỗi hiện **đã có cột Cột/Lý do** gộp trong "Note", chưa tách riêng thành 2 cột "Cột" | "Lý do và cách sửa" như thiết kế. |
| A11 | `BulkOrderStatusForm.tsx` | 30 (phần "Chọn nhiều đơn") | Thanh dính, `role="status"` đếm số đơn chọn, 2 nút (Mark fulfilled / Cancel selected, nút sau dùng `adminButtonDangerClassName`), `window.confirm()` trước khi submit, đọc số lượng qua `document` listener trên `form="bulk-orders-form"`. | (1) Thanh **luôn hiện** (hiện "No orders selected" khi 0) — thiết kế muốn thanh **chỉ hiện khi có chọn**. (2) Không có "nút mờ + dòng lý do" khi trong lựa chọn có đơn không hợp lệ (hiện dùng `window.confirm` cảnh báo chung, không chặn trước khi bấm). (3) Toàn tiếng Anh. |
| A12 | `BulkDeleteProductsForm.tsx` | 30 (phần "Xóa 3 sản phẩm đã chọn") | `ConfirmActionForm` (biến thể danger), `confirmMessage` đọc số lượng thật từ FormData, nêu rõ ảnh hưởng (xóa variants/media/stock) + chặn cả lô nếu có sản phẩm đã từng được đặt hàng. | Dùng `window.confirm()` (hộp thoại trình duyệt) chứ chưa phải **ConfirmDialog** trình bày đẹp có nút "Chuyển sang Lưu trữ" cạnh nút xóa — thiết kế muốn phương án nhẹ hơn hiển thị ngay trong dialog. `archived` đã tồn tại như 1 trạng thái sản phẩm hợp lệ (`StatusBadge`'s `STATUS_TONE` đã map `archived`→neutral) nên "Chuyển sang Lưu trữ" nhiều khả năng khả thi thuần UI, cần xác minh action tương ứng ở phase Danh mục. |
| A13 | `exports/[dataset]/route.ts` (products/orders/customers) | 30 (phần "Xác nhận trước thao tác rủi ro" + bảng IA "Xuất CSV … tối đa 5.000") | Route handler thuần, allowlist 3 dataset, auth trước khi resolve dataset (404 đồng nhất cho "sai dataset" và "không phải admin của store này"), không cache, không lưu file tạm. | Route tự nó không có UI xác nhận — xác nhận "dữ liệu cá nhân, tối đa 5.000 dòng" phải nằm ở **nút Export** nơi gọi route này (`ExportCsvButton.tsx` hoặc nút trong trang Khách hàng/Đơn hàng). `admin-ui.test.ts` xác nhận riêng đơn hàng ĐÃ có cảnh báo dữ liệu cá nhân dạng text tĩnh; **chưa xác minh** khách hàng/sản phẩm có cảnh báo tương tự — cần kiểm ở phase CSV, đừng giả định đã có. |
| A14 | `AdminNav.tsx` + `layout.tsx` (điều hướng + nút "?") | 10 | 14 mục phẳng, gom 4 nhóm (root/commerce/storefront/checkout) qua i18n dict; "Hướng dẫn" là 1 link trong **header**, cố ý **không** nằm trong sidebar (`tenant-admin-help.test.ts`: "the help link is not in the sidebar navigation"). | Thiết kế muốn **10 mục** (gộp Vận hành vào Đơn hàng, gộp Banner+Branding vào Giao diện, gộp Chuyển khoản+Vận hành TT vào Thanh toán) + "Hướng dẫn" **ghim cuối sidebar**. Mục cuối này **mâu thuẫn trực tiếp** với test hiện có — test đó phải được sửa khi làm điều hướng, không phải giữ nguyên. |
| A15 | `StatusBadge.tsx` (`StatusBadge`, `toneForStatus`) | 27 (phần "Trạng thái có định nghĩa") | Pill hiển thị nhãn làm text (không chỉ màu), mapping trạng thái→tone dùng chung toàn admin (order/payment/product lifecycle). | Là `<span>` tĩnh, **không bấm/focus được**, không có định nghĩa khi tương tác — thiết kế muốn chip "có định nghĩa, bàn phím được" (bấm/focus hiện giải thích). → P1 xây `StatusChip` mới dùng chung token màu với `StatusBadge`, không thay thế `StatusBadge` (nhiều nơi chỉ cần badge tĩnh). |
| A16 | `ConfirmActionForm.tsx` + `confirm-policy.ts` (toàn admin: banners, catalog, payments…) | 27 (phần "Xác nhận nói rõ hậu quả") | `window.confirm()` có message theo FormData thật, `confirmWhen`/`skipConfirmation` cho phép bỏ xác nhận khi không có gì để mất; dùng nhất quán ở banners/catalog/payments delete & provider-switch. | Là hộp thoại **trình duyệt gốc** (text thuần), không trình bày được "ảnh hưởng gì / hoàn tác được không / phương án nhẹ hơn" như 3 khối riêng — thiết kế muốn `ConfirmDialog` là 1 component UI thật (card + 2-3 nút). → P1 xây `ConfirmDialog` mới; `ConfirmActionForm` vẫn giữ nguyên logic xác nhận, chỉ đổi phần hiển thị ở các phase sau nếu cần. |
| A17 | `/tenant-admin/help` — `page.tsx` + `help-content.ts` | 34 (và 27's "Trang Hướng dẫn") | 15 mục, mỗi mục đủ purpose/canDo/workflow/concepts/limits, mục lục 2 cột, "Bắt đầu nhanh" 5 bước đã có (`QUICK_START`), không JS, không `<h1>`/`<main>` thừa. | (1) **Không có ô tìm kiếm**. (2) **Không nhóm theo hành trình** (Bắt đầu/Bán hàng/Cửa hàng) — hiện là 1 danh sách tuyến tính theo mục lục. (3) Thiếu đúng **5 mục** thiết kế liệt kê là "Cần viết thêm": Khuyến mãi, Quyền riêng tư, Thông báo Telegram, Chân trang và liên hệ, Tải ảnh và video. (4) Chưa có trường `use`/`notUse` (P1 bổ sung type, chưa cần điền đủ 15 mục trong P1 — xem REPORT.md). |
| A18 | `privacy/page.tsx` | 33 | Dùng dictionary (`dict.privacy.*`) — nhãn đã tiếng Việt. Có đủ: tên đơn vị chịu trách nhiệm, email liên hệ, nội dung VI/EN (≥30 ký tự, bắt buộc cả hai), lịch sử phiên bản (số bản + ngày + "đang áp dụng"). | (1) **Không có PageGuide** dùng-để/không-dùng-để. (2) **Không có "Xem trước như khách"**. (3) Nút phát hành dùng `ActionForm` thường — **không có xác nhận nào** trước khi phát hành (rủi ro thật: phát hành sai là không sửa được, chỉ phát hành bản mới). (4) Lịch sử phiên bản không có cột "Ghi chú" (thiết kế có, VD "Cập nhật liên hệ") — cần xác minh model có trường tương ứng chưa trước khi hứa hiện cột này (ghi OPEN_QUESTIONS). |

---

## Bảng B — Có code admin, KHÔNG nằm trong 12 bảng thiết kế được giao lần này

Các route/thành phần dưới đây có mã hiện có nhưng bảng thiết kế tương ứng (nếu tồn tại trên canvas)
không thuộc 12 bảng được giao cho lượt revamp này — không coi là "thiếu thiết kế" theo nghĩa cần
làm ngay, chỉ ngoài phạm vi hiện tại.

| Route / Component | Board liên quan (ngoài phạm vi) | Ghi chú |
|---|---|---|
| `/tenant-admin/orders` + `OrderDetailView.tsx`, `OrderStatusForm.tsx`, `OrderTimeline.tsx` | 12, 13 | Danh sách/chi tiết đơn hàng đầy đủ — đích đến của việc gộp tab "Cần chuẩn bị" (A2) và nơi `print?document=` thực sự được gọi. |
| `/tenant-admin/catalog` + `CreateProductForm.tsx`, `DescriptionEditor.tsx` | 14, 17 (ProductEdit), phần với 31 | `CreateProductForm.tsx` (dùng ở `/tenant-admin/products/new`) **đã có** Media (`ProductMediaGallery`) + Description (`DescriptionEditor`) ngay ở bước tạo — "chỉ tạo phần thông tin cơ bản" trong `help-content.ts`'s mục "them-san-pham" **đã lỗi thời**, cần sửa khi viết nội dung hướng dẫn. Còn thiếu ở bước tạo: SKU, tồn kho, biến thể, giảm giá (khớp đúng phần còn lại của giới hạn help-content). |
| `branding/page.tsx` (phần "Store identity", logo/favicon/design tokens) | 15 | Tách biệt khỏi phần Chân trang+Telegram (đã ở A7); đổi cùng 1 file nhưng 2 board khác nhau. |
| `banners/page.tsx` + `BannerImageUpload.tsx` + `ImageCropModal.tsx` | 16 | `ImageCropModal` dùng pan/zoom canvas riêng, chỉ phục vụ banner (tỉ lệ 16:5, không dùng cho ảnh sản phẩm). Đã có `ConfirmActionForm` trước khi xóa banner. |
| `payments/page.tsx` | 22 | Cấu hình COD/chuyển khoản(thủ công hoặc SePay)/MoMo; đã có `isProviderConfigured`, `ConfirmActionForm` khi đổi provider (`confirmWhen`). |
| PaymentSetup modal (board 23) | 23 | Không tìm thấy component modal riêng khớp tên trong code — khả năng đã gộp vào `payments/page.tsx`'s inline provider fields; không xác nhận thêm trong phạm vi lượt này. |
| `customers/page.tsx`, `customers/[customerId]/page.tsx` | 18 | Chưa đọc chi tiết lượt này. |
| `analytics/page.tsx` | 19 | Chưa đọc chi tiết lượt này; `help-content.ts`'s mục "phan-tich" mô tả khá đầy đủ nội dung hiện có. |
| `shipping/page.tsx` | 21 (**không có trong danh sách 12 bảng ở đầu brief**, nhưng P4 có nhắc "Vận chuyển: … công thức phí ước tính") | Mâu thuẫn nhỏ trong brief — ghi ở OPEN_QUESTIONS.md. |
| `/tenant-admin/platform-admin` (ngoài tenant-admin) | — | Không thuộc tenant-admin, không đụng theo đúng ràng buộc. |

---

## Bảng C — Có thiết kế (trong 12 bảng được giao), CHƯA có code — tính năng/component mới

| # | Thiết kế (board) | Mô tả | Mức độ mới |
|---|---|---|---|
| C1 | 11 | Checklist "Thiết lập để mở bán" 8 bước, tính từ dữ liệu thật, progress bar, tự ẩn khi đủ 8/8 | Hoàn toàn mới — cần hàm tính dựa trên dữ liệu đã có (banner/shipping/privacy/branding…), KHÔNG tạo field DB mới. |
| C2 | 11 | Khối "Việc cần làm" nổi bật (thiếu ảnh SP, đơn QR chờ đối soát, sắp hết hàng) với link đi tới đúng chỗ | Mới — nhiều khả năng ghép lại từ dữ liệu đã tính ở KPI hiện có (lowStockVariants, v.v.), không phải logic mới. |
| C3 | 27 | `PageGuide` — dải "Dùng để / Không dùng để", ẩn được, nhớ trạng thái theo trang, mở lại bằng nút ⓘ | Mới — **P1 làm trong lượt này**. |
| C4 | 27 | `HelpDrawer` — ngăn phải ở desktop / bottom sheet ở mobile, tìm trong help-content, Esc, focus trap | Mới — **P1 làm trong lượt này**. |
| C5 | 27 | `FieldHint` (+ biến thể lỗi: vì sao + cách sửa) | Mới — **P1 làm trong lượt này**. |
| C6 | 27 | `StatusChip` có định nghĩa, bàn phím được (nâng cấp khái niệm từ A15 `StatusBadge`) | Mới (component riêng, không sửa `StatusBadge` hiện có) — **P1 làm trong lượt này**. |
| C7 | 27 | `ConfirmDialog` — ảnh hưởng gì / hoàn tác được không / phương án nhẹ hơn (Tắt, Lưu trữ) | Mới (UI thật, không phải `window.confirm`) — **P1 làm trong lượt này**. |
| C8 | 27 | `EmptyState` dùng chung — lý do rỗng + nút làm tiếp | Mới (hiện mỗi trang tự viết đoạn text riêng: banners "No banners yet", fulfillment "Nothing in this view"…) — **P1 làm trong lượt này**. |
| C9 | 28 | Gộp 2 chứng từ in thành đúng bố cục board 28 (mã đơn lớn, người nhận, COD cỡ lớn, soát hàng có ô tick, trọng lượng) | Thay cấu trúc hiển thị của tài liệu in đã có, không phải tạo mới từ đầu — việc của phase in. |
| C10 | 28 | Thanh chọn nhiều đơn + in gộp nhiều đơn 1 lần (board tự ghi "cần PO xác nhận, hiện source chưa có") | Mới, **độ ưu tiên thấp / cần xác nhận riêng** — xem OPEN_QUESTIONS.md. |
| C11 | 30 | Modal nhập CSV 4 bước có step-indicator trực quan (thay khối tuyến tính hiện tại) | Thay cấu trúc UI của `ImportProductsForm`, logic preview/import giữ nguyên. |
| C12 | 31 | Trường "Giảm giá theo sản phẩm" ngay trong form Thêm sản phẩm (hiện chỉ có ở trang sửa sau khi tạo) | Cần xác nhận hành vi: thêm UI gọi lại action đã có sau khi tạo, hay đổi transaction tạo sản phẩm — khuyến nghị **không đổi transaction** (giữ đúng ràng buộc "không đổi logic nghiệp vụ"), chỉ điều hướng tới bước 2 sau khi tạo. Ghi OPEN_QUESTIONS. |
| C13 | 32 | Đếm ký tự cho mô tả SEO (`ogDescription`), "Đã dùng N/160 ký tự" | Mới, thuần UI (dùng `.length` của input). |
| C14 | 32 | Xem trước chân trang **live** (cập nhật theo ô đang gõ) | Mới, thuần client-side (đọc giá trị input hiện tại, không gọi server). |
| C15 | 33 | "Xem trước như khách" cho nội dung quyền riêng tư | Mới — nhiều khả năng mở nội dung đang soạn trong 1 khung xem trước tĩnh, không phải route buyer thật. |
| C16 | 33 | `ConfirmDialog` trước khi "Phát hành phiên bản vN" | Mới — thay `ActionForm` hiện tại thành có xác nhận; đây là gap an toàn thật (hiện phát hành không có bước xác nhận nào). |
| C17 | 34 | Ô tìm kiếm trong trang Hướng dẫn + nhóm theo hành trình (Bắt đầu / Bán hàng / Cửa hàng) | Mới — thuần UI, dữ liệu đã có trong `HELP_SECTIONS`. |
| C18 | 34 | 5 mục nội dung còn thiếu: Khuyến mãi, Quyền riêng tư, Thông báo Telegram, Chân trang và liên hệ, Tải ảnh và video | Nội dung mới, phải viết "chỉ dựa vào điều có trong code" theo đúng quy tắc file — việc của phase Hướng dẫn, không làm trong P1. |
| C19 | 35 | 6 màn mobile cho tính năng mới (Tổng quan rút gọn, menu drawer, Đơn hàng dạng thẻ + thanh dính đáy, bottom sheet trợ giúp, nhập CSV toàn màn hình, hàng đợi tải) | Mới hoàn toàn về layout — tái dùng đúng nội dung desktop, không đổi hành vi. |

---

## Lưu ý về board 35 ("mobile 390px")

Lần đọc canvas trước (ghi trong brief) báo board 35 **chưa tồn tại** (bộ board dừng ở 34, màn hình
mobile khi đó mang số 26). Đọc lại `project/canvas.json` **trong lượt này** xác nhận canvas **đã
được cập nhật**: board 35 giờ tồn tại, tên file `Admin-Mobile2.dc.html`, tiêu đề
`"35. Admin: mobile cho tính năng mới"` — **khác** `Admin-Mobile.dc.html` (`"26. Admin: mobile"`,
vẫn còn, không đổi số).

Kết luận dùng cho lượt này: **board 35 = `Admin-Mobile2.dc.html`**, đã đọc toàn văn. Nội dung của nó
đúng với tên "mobile cho tính năng mới": 6 khung màn hình 390px — Tổng quan rút gọn, Menu drawer,
Đơn hàng (thẻ + thanh chọn dính đáy), bottom sheet Trợ giúp, Nhập CSV bước 3 toàn màn hình, Thêm sản
phẩm/hàng đợi tải — tức là mobile cho **các tính năng P1–P6 tạo ra**, không phải mobile cho các màn
hình cũ (Tổng quan/Đơn hàng/Danh mục gốc), những màn đó vẫn được tư liệu ở board 26
(`Admin-Mobile.dc.html`, KHÔNG nằm trong 12 bảng được giao).

Vì brief's P7 liệt "Đối chiếu bảng mobile 390px cho: Tổng quan, menu drawer, Đơn hàng dạng thẻ +
thanh chọn dính đáy, bottom sheet trợ giúp, nhập CSV toàn màn hình, hàng đợi tải" — danh sách này
**khớp chính xác 1:1** với 6 khung của board 35 (`Admin-Mobile2.dc.html`), kể cả "Tổng quan" và
"menu drawer" — hai mục này tưởng như thuộc board 26 (mobile cũ) nhưng thực ra board 35 **có vẽ lại
Tổng quan và Menu drawer theo layout gọn hơn**. Vậy board 35 một mình đã đủ phục vụ toàn bộ
checklist mobile ở P7; board 26 không cần đọc thêm trong lượt revamp này. (Đã đọc cả hai board để
xác nhận điều này.)

---

## Việc cần đọc lại trước khi làm phase tương ứng (không làm ở P1)

- `VoucherClient.tsx` field-level đã đọc đủ cho P6 (Bảng A6 đã ghi chi tiết).
- `customers/`, `analytics/`, `shipping/`, `payments/` (phần provider config) — **chưa đọc chi
  tiết** trong lượt này (ngoài phạm vi 12 bảng, chỉ liệt ở Bảng B); đọc kỹ trước khi sửa ở P4/P6 nếu
  phase đó cần đụng tới.
- `privacy-mutations.ts` / schema — cần xác nhận có trường "ghi chú thay đổi" cho mỗi phiên bản
  trước khi hứa hiển thị cột đó (xem Bảng A18, OPEN_QUESTIONS.md).
