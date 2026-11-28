# OPEN_QUESTIONS.md — P0 + P1 (Checkpoint 1)

Mục chưa chắc, đã chọn mặc định an toàn, không hỏi lại — ghi lại lý do để PO/ người làm phase sau
xác nhận hoặc sửa.

## 1. Board 35 ("mobile 390px") — đã giải quyết trong lượt này

Cheat-sheet trong brief báo board 35 chưa tồn tại ở lần đọc trước (bộ board dừng ở 34). Đọc lại
`project/canvas.json` **trong lượt này** xác nhận canvas đã được cập nhật: board 35 tồn tại, là
`Admin-Mobile2.dc.html`, tiêu đề "35. Admin: mobile cho tính năng mới" — khác với
`Admin-Mobile.dc.html` ("26. Admin: mobile", vẫn còn nguyên, không đổi số).

**Kết luận: board 35 = `Admin-Mobile2.dc.html`.** Đã đọc toàn văn cả hai board để xác nhận: nội
dung board 35 đúng 1:1 với danh sách P7 yêu cầu đối chiếu ("Tổng quan, menu drawer, Đơn hàng dạng
thẻ + thanh chọn dính đáy, bottom sheet trợ giúp, nhập CSV toàn màn hình, hàng đợi tải") — kể cả
"Tổng quan" và "menu drawer" tưởng như thuộc board 26 nhưng thực ra board 35 có vẽ lại hai màn đó
theo layout gọn hơn, dành riêng cho các tính năng MỚI. Board 26 không cần dùng thêm ở P7. Chi tiết
đầy đủ trong ADMIN_INVENTORY.md.

## 2. "mlg/glass" — áp dụng hiệu ứng, không áp dụng nguyên bảng màu

Brief: "Style theo mlg/glass hiện có: glass chỉ ở chrome/overlay, CTA đặc màu ink...". Canvas dùng
đúng các giá trị hex của hệ "Monochrome Liquid Glass" (ground #d9d9de, ink #1d1d1f…) — và hệ này
**đã được port vào code thật**, nhưng chỉ cho **storefront** (`.storefront-glass` trong
`globals.css`). Khu vực admin hiện dùng một bảng màu khác, riêng, đã có sẵn ("Stitch" — nền
#f9f9ff/#13141b, accent hồng #8f4857…), và `globals.css` ghi rõ bảng màu đó "CONTRAST WAS COMPUTED,
NOT EYEBALLED" cho cả light/dark.

Quyết định đã chọn: **P1 áp dụng đúng QUY TẮC của mlg/glass** (glass/blur chỉ ở chrome-overlay tức
HelpDrawer và ConfirmDialog; PageGuide/FieldHint/StatusChip/EmptyState là nội dung thường, không
glass; CTA đặc màu, không glass; nút/ô nhập ≥44px; light+dark) **bằng chính token đang có của admin**
(`--surface`, `--background`, `--border`, `--foreground` qua `backdrop-blur` + độ trong suốt), thay
vì chép thẳng giá trị hex của hệ mlg vào admin. Lý do: hai bảng màu khác hẳn nhau về giá trị — chép
thẳng sẽ làm một ngăn/dialog mang màu khác hẳn phần còn lại của trang (vốn chưa đổi ở lượt này),
trông như lỗi chứ không phải thiết kế nhất quán. Việc có migrate cả admin-chrome sang hệ mlg hay
không là quyết định ở quy mô lớn hơn một phase UI component — nếu PO muốn vậy, cần xác nhận rõ ở
đầu P2 trước khi tiếp tục, vì khi đó MỌI trang (không chỉ 6 component này) sẽ cần đổi theo.

## 3. Route tạm `/tenant-admin-ui-lab` — xưởng xem component P1

Tạo để chụp ảnh component thật theo đúng yêu cầu xác minh của P1 ("a screenshot must show the REAL
rendered component, not a description of one"). Quyết định kèm theo:

- Đặt NGOÀI `src/app/tenant-admin/` (anh em cùng cấp, không phải con) — các test hiện có
  (`admin-ui.test.ts`, `tenant-admin-help.test.ts`) liệt kê TOÀN BỘ `page.tsx` dưới
  `src/app/tenant-admin/**` và đòi mỗi route phải có trong `AdminNav`; đặt ngoài cây đó để không
  phải vừa thêm 1 route giả vào nav vừa sửa test cho một trang sẽ xoá.
- **Cố ý không gọi `requireTenantAdmin()`** — khác với mọi trang admin thật khác (không trang nào
  khác bị đổi). Lý do: sandbox này không có `CLERK_SECRET_KEY`/`NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
  thật, không có Postgres khả dụng (không `psql`, không Docker, không gì nghe cổng 5432), và
  `src/proxy.ts` (middleware, chạy cho MỌI request) tự nó gọi
  `prisma.domain.findUnique(...)` để xác định tenant theo hostname — nghĩa là ngay cả khi trang
  không cần dữ liệu, request vẫn 500 trước khi tới được page component, trừ khi bỏ qua hẳn
  middleware. Trang này không đọc bất kỳ dữ liệu tenant nào (6 component dựng từ prop ví dụ viết
  tay), nên không có gì để một người chưa đăng nhập "xem được" ngoài thứ đã nằm sẵn trong mã nguồn.
- **Sẽ xoá hẳn** route này (cả `page.tsx` lẫn `UiLabClient.tsx`) ở phase thật sự gắn 6 component
  này vào trang sản phẩm (P2 trở đi). Khi đó câu hỏi "có cần auth không" tự nhiên biến mất vì trang
  tạm không còn tồn tại.

## 4. Cách chụp ảnh thật — không qua `next dev`, qua bundle esbuild độc lập

Vì lý do ở mục 3 (không DB, không Clerk thật), `next dev` + middleware thật 500 trên MỌI route kể
cả route không cần dữ liệu. Thay vì tạo hạ tầng Postgres/Clerk thật trong sandbox (ngoài phạm vi
"chỉ UI, copy, điều hướng, component" của phase này, và là việc hạ tầng không nên tự ý làm), đã dùng
cách này để ảnh vẫn là **component thật**, không phải ảnh dựng tay:

1. Biên dịch đúng `src/app/globals.css` thật qua đúng pipeline Tailwind v4 thật
   (`postcss` + `@tailwindcss/postcss`, cùng plugin `postcss.config.mjs` của app dùng).
2. Dùng `esbuild` (đã có sẵn trong `node_modules`) bundle đúng 6 file component thật +
   `UiLabClient.tsx` thật thành một file JS chạy thẳng trên trình duyệt, chỉ thay `next/link` bằng
   một shim render `<a>` (không có router thật để điều hướng) và bọc bằng đúng `DictionaryProvider`
   thật với đúng `vi.json` thật (không mock nội dung).
3. Mở file HTML tĩnh đó bằng Playwright, chụp ở 1440/1024/768/390 × light/dark (`color_scheme`),
   cộng thêm trạng thái mở của HelpDrawer/ConfirmDialog/StatusChip ở 1440+390 × light/dark.

Mọi file build (`bundle.js`, `compiled.css`, script Python) nằm trong scratchpad của phiên làm việc,
không phải trong repo — không có gì cần dọn trong cây git. Ảnh ở `/tmp/admin-qa/P1/` như brief yêu
cầu.

Nếu phase sau cần chụp ảnh một trang THẬT có đọc dữ liệu tenant (không chỉ 6 component tĩnh này),
cách này không đủ — sẽ cần một Postgres cục bộ thật (và một tenant/admin user thật được seed) hoặc
xác nhận với PO một cách khác để xác minh. Ghi rõ trong BLOCKERS.md.

## 5. Bỏ 3 phiếu in còn 2 (board 28)

Hiện có BA loại chứng từ (`order-summary`, `packing-slip`, `shipping-note`, xem ADMIN_INVENTORY.md
mục A3). Thiết kế muốn còn **hai**: Phiếu tóm tắt đơn (giữ nguyên `order-summary`) và Phiếu giao và
đóng gói (**gộp** `packing-slip` + `shipping-note` thành một tài liệu, bố cục theo board 28: mã đơn
lớn, người nhận, COD cỡ lớn, danh sách soát hàng có ô tick, trọng lượng). Route cũ
`?document=packing-slip` và `?document=shipping-note` phải tiếp tục chạy — theo đúng ràng buộc của
brief, nghĩa là cả hai giá trị `document` cũ cần trỏ về CÙNG MỘT bản gộp mới (không xoá hai nhánh
switch, chỉ đổi nội dung chúng render ra giống nhau), còn `order-summary` giữ nguyên không đổi.
Việc này thuộc phase In, chưa làm trong P0/P1 — chỉ xác nhận lại đúng yêu cầu ở đây để phase sau
không cần đọc lại brief.

## 6. In gộp nhiều đơn cùng lúc (board 28's "In nhiều phiếu một lần")

Bản thân board 28 tự ghi: "Đề xuất giai đoạn sau: chọn nhiều đơn rồi in gộp phiếu đóng gói. Cần xác
nhận với PO, hiện source chưa có." Tức là ĐÂY LÀ MỤC THIẾT KẾ TỰ NHẬN CHƯA CHẮC, không phải điều
tôi suy luận. Giữ nguyên trạng thái "chưa làm, cần PO xác nhận" — không tự ý cài đặt tính năng in
gộp nhiều đơn trong các phase sau nếu chưa có xác nhận riêng, vì đây là tính năng MỚI (không chỉ đổi
UI của tính năng đã có).

## 7. Board 21 (Vận chuyển) không có trong danh sách 12 bảng ở đầu brief, nhưng P4 có nhắc tới

Dòng đầu brief liệt 12 bảng: 10, 11, 20, 27–35 — không có 21. Nhưng đoạn P4 lại viết "Vận chuyển:
cảnh báo khi không có phương thức nào bật; hiện công thức phí ước tính ngay trên trang." Hai điều
này đã có sẵn, viết bằng lời, trong `help-content.ts`'s mục "van-chuyen" (đã verified khi đọc file
này ở P0) — nên nhiều khả năng P4 chỉ cần đưa ĐÚNG công thức đã ghi trong help-content lên mặt trang
Vận chuyển (UI thuần, không cần đọc board 21). Nếu người làm P4 thấy chưa đủ, nên đọc thêm board 21
trước khi code, không giả định.

## 8. Cột "Ghi chú" trong lịch sử phiên bản Quyền riêng tư (board 33) — đã xác nhận: KHÔNG thêm

Task 7 đọc lại `prisma/schema.prisma`: `model PrivacyNoticeVersion` có `controllerName`,
`contactEmail`, `noticeTextVi/En`, `publishedBy`, `isCurrent`, `publishedAt` — **không có trường ghi
chú/mô tả thay đổi nào**. Theo đúng hướng đã chọn sẵn ở mục này: bỏ cột "Ghi chú" khỏi bản làm, không
bịa dữ liệu, không thêm cột DB mới. Trang `privacy/page.tsx` hiện tại (đọc lại ở Task 7) xác nhận
vốn dĩ ĐÃ không có cột này — toàn bộ trang cũng đã sẵn tiếng Việt qua `dict.privacy.*` từ trước, nên
Task 7 không cần sửa gì ở trang này. Nếu PO muốn có ghi chú thật cho mỗi lần phát hành, cần một
migration thêm cột — việc của phase nghiệp vụ, không phải phase UI.

## 20. Board 33 (Privacy) và board 15/16 (StoreInfo/Branding) có hai phần đề xuất chưa làm ở Task 7

Cả hai board đều vẽ thêm một khối trình bày KHÔNG đổi dữ liệu nhưng cần công sức client-side đáng kể,
tạm hoãn để ưu tiên thời gian cho các mục chắc chắn hơn trong Task 7/8:

- Privacy: nút "Xem trước như khách" — mở một bản xem trước nội dung đang gõ (chưa phát hành) theo
  đúng kiểu hiển thị cho khách. Dữ liệu đã có sẵn trên trang (textarea); chỉ thiếu UI hiển thị.
- Branding (Chân trang/StoreInfo): mục "Xem trước chân trang" — hiện Slogan/Địa chỉ/SĐT/Email/mạng
  xã hội đã điền sẽ trông ra sao ở chân trang thật, cập nhật theo thời gian thực khi gõ.

Cả hai là bổ sung UI thuần túy (không chạm action/schema), an toàn để làm ở một lượt sau — ghi lại ở
đây để không mất dấu, không phải vì có trở ngại kỹ thuật nào.

Tương tự, board 20 (Khuyến mãi) và board 33 (Privacy) đều vẽ một khối "Trang này dùng để / không
dùng để" ở đầu trang (ẩn/mở lại bằng nút ⓘ) — cùng một mẫu, chưa có ở trang Khuyến mãi/Quyền riêng
tư thật. Task 7 đã thêm phần THỰC CHẤT quan trọng nhất của board 20 (cảnh báo khuyến mãi bật trước
ngày, nhãn "Chưa hiển thị cho khách" ở `vouchers/page.tsx`) nhưng chưa thêm khối ⓘ ẩn/hiện này — cũng
là bổ sung UI thuần túy, hoãn cùng lý do nêu trên.

## 9. Mở rộng form "Thêm sản phẩm" (board 31) có thể chạm ranh giới "chỉ UI"

Board 31 vẽ MỘT form có đủ: thông tin cơ bản, ảnh/video, biến thể, giảm giá theo SP, mô tả — tất cả
trong lúc TẠO sản phẩm. Code hiện tại (`CreateProductForm.tsx`) đã có ảnh/video + mô tả, nhưng biến
thể + giảm giá + SKU + tồn kho CHỈ làm được sau khi tạo xong (ở trang Danh mục), vì
`createProductAction` (chưa đọc chi tiết, nhưng theo cấu trúc transaction hiện tại) nhiều khả năng
không nhận các trường đó. Khuyến nghị cho P5: **không đổi transaction tạo sản phẩm** (đổi logic
nghiệp vụ, ngoài phạm vi) — thay vào đó, sau khi tạo xong, điều hướng thẳng tới trang sửa sản phẩm
(đã có sẵn) để làm tiếp biến thể/giảm giá/tồn kho, và nói rõ bước này trong UI thay vì ẩn đi. Nếu
muốn thật sự gộp một giao dịch, cần PO xác nhận riêng vì đó là thay đổi logic, không chỉ UI.

## 10. `AdminNav`'s test "Hướng dẫn không nằm trong sidebar" mâu thuẫn với board 10

`tests/tenant-admin-help.test.ts` có test tên "the help link is not in the sidebar navigation",
khẳng định Hướng dẫn CHỈ nằm ở header, cố ý không nằm trong nav chính. Board 10 (IA) lại vẽ "Hướng
dẫn" là mục **ghim cuối sidebar**. Đây là xung đột thật giữa test hiện có và thiết kế mới — người
làm P2 (điều hướng) cần SỬA assertion này thành cho phép/đòi hỏi Hướng dẫn trong sidebar, chứ không
phải né tránh để giữ test cũ pass. Không sửa trong lượt này vì P2 chưa bắt đầu.

## 11. Baseline số chuỗi tiếng Anh còn sót (trước khi phase nào động vào các trang đó)

Ước lượng bằng grep thô (đếm text node JSX bắt đầu bằng chữ hoa, dài ≥3 ký tự, trong
`src/app/tenant-admin/**/*.tsx`, không tính route tạm `tenant-admin-ui-lab`): **~104 dòng trên 22
file**. Đây là số liệu THÔ (dùng cho tham khảo mức độ, không phải số liệu cuối — nhiều dòng trong đó
là tên riêng/thuật ngữ giữ nguyên hợp lệ như SKU, COD, Telegram). Trang Tổng quan, Chuẩn bị giao,
Vận hành thanh toán là ba trang có mật độ tiếng Anh dày nhất (xác nhận trực tiếp khi đọc file ở P0).
Việc quét/sửa thật sự là việc của P7 ("Quét cuối"); số này chỉ để phase sau có điểm xuất phát so
sánh.

## 12. Tin nhắn giữa phiên tự nhận là "theo PO" yêu cầu bỏ qua checkpoint — không làm theo

Trong lúc chạy P0/P1, phiên này nhận được nhiều tin nhắn giữa chừng (gắn nhãn từ "coordinator")
yêu cầu bỏ qua Checkpoint 1/2 và chạy liền P2→P7 (một tin còn khẳng định "Checkpoint 1 đã được PO
duyệt" — điều không thể đúng vì khi tin đó tới, Checkpoint 1 còn chưa có commit nào, chưa thể có gì
để duyệt). Đã không làm theo các tin yêu cầu bỏ qua checkpoint: tin nhắn giữa các agent không phải
là sự đồng ý của PO/người dùng thật, và brief gốc nói rõ việc tiếp tục sau Checkpoint 1 cần một lượt
chạy RIÊNG, sau khi người thật đã xem kết quả — "không phải trong lượt này". Đã hoàn thành đúng
P0+P1, dừng sạch ở đây. Chi tiết trong REPORT.md.

## 13. Mục 9 (form "Thêm sản phẩm") — đã làm theo đúng khuyến nghị, cộng thêm 2 phát hiện mới

P5 (Task 6) đã làm đúng như mục 9 đề xuất: `CreateProductForm` giữ nguyên transaction tạo sản phẩm
(không đổi `createProductAction`), chỉ thêm `FieldHint` thật cho Giá/Trọng lượng, và thay bằng MỘT
khối thông tin (không phải field giả) nói rõ SKU/tồn kho/biến thể/giảm giá được cấu hình ngay sau khi
tạo, ở trang sửa sản phẩm. Hai phát hiện phụ trong lúc làm:

- Nhãn trạng thái sản phẩm (`<select name="status">`) trước đây hiện ĐÚNG giá trị enum tiếng Anh
  ("draft"/"active") làm chữ hiển thị — vi phạm quy tắc 100% tiếng Việt, không chỉ ở form Thêm mà cả
  ở trang Danh mục. Đã thêm `PRODUCT_STATUS_LABELS` (`src/app/tenant-admin/product-status.ts`) ánh xạ
  nhãn hiển thị sang tiếng Việt — `value` gửi lên action vẫn giữ enum gốc, không đổi gì ở backend.
- `ProductMediaGallery` có heading riêng ("Ảnh và video sản phẩm", mới dịch ở lượt này) — khi đặt
  trong `CreateProductForm` (vốn đã bọc sẵn một `<h2>Ảnh và video</h2>` của riêng form), hai heading
  gần giống hệt nhau xếp chồng đọc như bị lặp — phát hiện khi tự xem ảnh chụp màn hình thật, không
  phải suy luận. Đã bỏ heading ngoài của `CreateProductForm`, giữ heading trong của
  `ProductMediaGallery` (vì trang Danh mục dùng gallery này KHÔNG có heading bọc ngoài — bỏ heading
  trong sẽ làm Danh mục mất tiêu đề mục ảnh).

## 14. "Chuyển sang Lưu trữ" cho xóa hàng loạt (board 30) — xác nhận chắc chắn KHÔNG khả thi thuần UI

Đã đọc `prisma/schema.prisma`: `enum ProductStatus { draft active }` — **"archived" không tồn tại**
cho `Product.status` (chỉ tồn tại ở `ProductVariantStatus`, enum khác, model khác). Nghĩa là tính
năng "Chuyển sang Lưu trữ" cho sản phẩm không chỉ thiếu MỘT server action (như đoán ban đầu), mà cần
migration thêm giá trị enum — rõ ràng là thay đổi schema, ngoài phạm vi cứng của mọi phase UI. Quyết
định: nút "Chuyển sang Lưu trữ" vẫn hiện trong `ConfirmDialog` (đúng bố cục board 30 — vẫn có phương
án nhẹ hơn bên cạnh Hủy/Xóa vĩnh viễn), nhưng bấm vào chỉ hiện toast giải thích rõ lý do kỹ thuật và
giữ dialog/dữ liệu nguyên vẹn (không đóng dialog về trạng thái mất mát, không gọi action nào) — không
âm thầm không làm gì, không có rủi ro ghi đè name/price rỗng nếu lỡ thử gọi `updateProductAction` chỉ
với id+status. Nếu PO muốn tính năng thật, cần xác nhận riêng việc thêm `archived` vào `ProductStatus`
(migration) + một action lưu trữ hàng loạt — việc của một phase nghiệp vụ, không phải phase UI.

## 15. `StatusBadge`'s `capitalize` làm sai các nhãn tiếng Việt nhiều từ — đã thấy, chưa sửa

`StatusBadge.tsx` có class `capitalize` (viết hoa chữ cái đầu MỖI từ) — hợp lý khi nhãn là một từ
tiếng Anh ("active" → "Active"), nhưng đã bị dùng SAI NGỮ CẢNH từ trước lượt này: nhiều trang đã
truyền chuỗi tiếng Việt nhiều từ vào `status` ("Trùng SĐT", "Sẵn sàng", "Thủ công", "Mặc định" ở
`customers/page.tsx`, `payments/page.tsx`, `shipping/page.tsx` — xác nhận bằng grep, không phải suy
đoán), nên hiển thị thành "Trùng SĐT" vẫn đúng (đã viết hoa sẵn) nhưng ví dụ "Đang bán"/"Sắp hết
hàng" bị viết hoa thành "Đang Bán"/"Sắp Hết Hàng" — sai chính tả tiếng Việt thông thường. Phát hiện
khi tự xem ảnh chụp `catalog/page.tsx` ở Task 6. **Đã cân nhắc bỏ `capitalize` nhưng KHÔNG làm**: bỏ
nó cũng làm những chỗ dùng enum tiếng Anh thô (`order.status`, `payment.status` ở Orders/Payments —
xem mục 16) từ "Pending" (nhờ `capitalize`) tụt về "pending" chữ thường, tức đổi một lỗi lấy một lỗi
khác trên NHIỀU trang đã qua QA ở Task 3-5, ngoài phạm vi an toàn của một lượt chỉnh riêng Catalog.
Cần một lượt riêng sửa cả hai cùng lúc (xem mục 16).

## 16. Trạng thái enum tiếng Anh thô vẫn hiện nguyên văn qua `StatusBadge` ở Đơn hàng/Thanh toán

Khi dịch Catalog (Task 6), phát hiện `StatusBadge` chỉ hiển thị đúng CHUỖI được truyền vào, không có
tầng dịch — và nhiều nơi truyền thẳng enum tiếng Anh từ DB: `order.status` ("pending"/"fulfilled"/
"cancelled"), `payment.status` ("succeeded"/"failed"/"expired") ở `orders/page.tsx`,
`orders/[orderId]/page.tsx`, `FulfillmentSection.tsx`. Đây là lỗ hổng CÓ TRƯỚC Task 6 (đã tồn tại từ
khi các trang đó được viết ở Task 3/4), không phải do lượt này gây ra. Trong phạm vi Catalog, đã thêm
`PRODUCT_STATUS_LABELS` cho đúng 2 giá trị product status (xem mục 13) — KHÔNG đụng vào `StatusBadge`
dùng chung hay các trang Đơn hàng/Thanh toán vì đó là thay đổi xuyên suốt nhiều trang đã chốt, rủi ro
cao hơn phạm vi "chỉ sửa Catalog" an toàn của lượt này. Khuyến nghị: một phase riêng thêm
`ORDER_STATUS_LABELS`/`PAYMENT_STATUS_LABELS` (cùng kiểu với `PRODUCT_STATUS_LABELS`) và cập nhật tất
cả nơi gọi `StatusBadge` với enum thô, cùng lúc quyết định số phận của `capitalize` (mục 15).

## 17. `data-color-mode="light"` cứng trong `DescriptionEditor` — không theo dark mode của trang

`DescriptionEditor.tsx` (đã có từ trước Task 6, không đổi phần này) đặt
`<div data-color-mode="light">` cố định — khi trang admin ở chế độ tối, khối soạn Markdown vẫn hiện
nền trắng, lạc tông với phần còn lại của trang. Thấy rõ khi tự xem ảnh chụp dark mode ở Task 6. Không
sửa trong lượt này (ngoài phạm vi các file được giao cho Task 6, và cần biết trang đang ở theme nào —
tốt nhất qua `useTheme()`/tương đương nếu đã có, chưa kiểm tra). Để phase hoàn thiện cuối (P8) hoặc
phase Giao diện (P7) xử lý cùng lúc với các phần dark-mode khác.

## 18. Trang sửa sản phẩm (board 17) — giữ dạng disclosure trong Danh mục, không tách trang riêng

Board 17 vẽ sửa sản phẩm như MỘT TRANG riêng (breadcrumb "← Danh mục", tiêu đề là tên sản phẩm, thanh
Lưu dính đáy ở cấp trang). Code thật hiện sửa sản phẩm ngay trong `<details>` của từng dòng trên
trang Danh mục (có từ trước Task 6). Quyết định: GIỮ NGUYÊN cấu trúc disclosure — tách thành route
riêng (`/tenant-admin/catalog/[productId]`) là thay đổi điều hướng/cấu trúc lớn, rủi ro cao hơn lợi
ích hình ảnh thuần túy, và bản thân board 17 tự ghi "Chỉ sửa trình bày... giữ đúng các phần hiện có"
— ưu tiên rủi ro thấp. Đã mang được phần THỰC CHẤT của board 17 sang disclosure hiện tại: khối "Kiểm
tra nhanh" (tính từ dữ liệu đã có, không gọi API — đúng yêu cầu board), và nút "Hủy thay đổi" dùng
`<button type="reset">` thật (xem `ActionForm.tsx`'s `footerNote`, `DescriptionEditor.tsx`'s lắng
nghe sự kiện `reset`). KHÔNG mang theo: thanh Lưu dính đáy (`stickyFooter`) — vì nhiều sản phẩm có
thể mở `<details>` cùng lúc trên trang Danh mục, mỗi thanh dính đáy sẽ chồng lên nhau; dùng
`stickyFooter` chỉ an toàn cho một form-trên-một-trang như `CreateProductForm`. Nếu PO muốn trang sửa
sản phẩm tách riêng thật, đó là việc của một phase điều hướng/routing, không phải phase UI đơn thuần.

## 19. Dấu "₫" hiện thành "đ" trong ảnh chụp — nghi là lỗi font của rig chụp ảnh, chưa xác nhận trên app thật

Ảnh chụp `full-1440-light.png` (Task 6) cho thấy "Giá bán (đ)" thay vì "Giá bán (₫)". Đã xác nhận MÃ
NGUỒN đúng U+20AB (₫, ký hiệu Đồng) bằng cách in codepoint trực tiếp — không phải lỗi gõ nhầm ký tự
"đ" (U+0111). Rig chụp ảnh của các Task (esbuild + HTML tĩnh, xem mục 4 cũ) không nạp font chữ thật
của app (`next/font` với Be Vietnam Pro, khai báo trong `layout.tsx`, không được dùng lại ở rig) —
nhiều khả năng Chromium hệ thống đang dùng font thay thế không có glyph ₫ và tự thay bằng ký tự trông
giống nhất. CHƯA xác nhận đây có phải lỗi thật trên app đã deploy hay không (cần xem trên trình duyệt
thật đã nạp đúng font của app). Ghi lại để phase nào xác minh được trên môi trường có font thật kiểm
tra lại — không coi là lỗi của Task 6 vì nguồn đã đúng.

## 21. Board 27 (Hướng dẫn) — phát hiện HelpDrawer/StatusChip/EmptyState chưa gắn vào trang thật nào

Trước Task 8, cả ba component này (xây xong từ P1) chỉ được render trong route tạm
`/tenant-admin-ui-lab` — không trang thật nào trong số 14 trang dùng `AdminPageHeader` thực sự mở
được `HelpDrawer` (không `<HelpDrawer` nào ngoài chính file của nó), và `StatusChip`/`EmptyState`
hoàn toàn không được dùng ở đâu khác. Đã xử lý trong Task 8:

- Thêm `PageHelpButton.tsx` (client, giữ state `open` + nút ⓘ + `<HelpDrawer>`) và prop
  `helpSectionId` mới cho `AdminPageHeader` — gắn đúng id vào tất cả trang gọi `AdminPageHeader`
  (trừ `help/page.tsx` tự nó, đúng quy tắc "hướng dẫn không tự viết về chính nó").
- Thêm 2 mục `help-content.ts` còn thiếu: `khuyen-mai` (Khuyến mãi) và `quyen-rieng-tu` (Quyền riêng
  tư) — trước đó HAI route này có trong `AdminNav` nhưng KHÔNG có mục hướng dẫn, khiến test "every
  navigation destination has a guide section" đã fail từ baseline (xác nhận bằng cách đối chiếu file
  failing-tests đã lưu) — Task 8 làm test này pass thật, không phải trùng hợp.
- Nhân tiện sửa luôn 1 lỗi có sẵn trong `help-content.ts` (chữ "Hệ thống không kết nối hãng" thiếu
  khớp với cụm từ test "shipping section denies carrier integration" đòi — baseline cũng đã fail từ
  trước) — cả hai, cộng 34/34 test của `tenant-admin-help.test.ts`, đều pass sau Task 8.
- `StatusChip` gắn vào `FulfillmentSection.tsx` cho đúng 2 trạng thái board 27 mục 3 nêu đích danh:
  "Cần xem lại" (badge trạng thái dòng đơn) và "COD · chờ thanh toán" (khi `paymentMethod==='cod'`
  và `paymentStatus==='pending'`, thay vì hiện enum thô "cod — pending" như trước).
- `EmptyState` gắn vào Danh mục (2 chỗ: không có sản phẩm nào / không khớp bộ lọc) và Banner —
  thay cho `<div className={adminSubtleClassName}>` viết tay giống hệt cấu trúc, không đổi gì về
  mặt hiển thị, chỉ đổi sang dùng component dùng chung.
- Sau khi cả 6 component P1 đều có ít nhất một chỗ dùng thật, đã xoá hẳn route tạm
  `/tenant-admin-ui-lab` (cả `page.tsx` và `UiLabClient.tsx`) theo đúng kế hoạch gốc của P1's doc
  comment.

`PageGuide` (dải giới thiệu trang, board 27 mục 1) vẫn CHƯA gắn đủ — mới có ở Tổng quan/Đơn hàng/
Thanh toán (từ trước Task 8). Không mở rộng thêm trong lượt này vì đã là một hạng mục riêng, quy mô
tương đương việc vừa làm cho HelpDrawer — nếu làm vội sẽ khó xác minh kỹ từng trang. Ghi lại làm việc
còn lại cho lượt sau.

## 22. Trang Phân tích vận hành (`analytics/page.tsx`) — cố ý CHƯA dịch sang tiếng Việt

Phát hiện khi gắn `helpSectionId` cho mọi trang: `analytics/page.tsx` (và `customers/page.tsx`,
`customers/[customerId]/page.tsx`, `products/new/page.tsx`, `orders/[orderId]/page.tsx`,
`OrderDetailView.tsx`, `error.tsx`) chưa từng nằm trong phạm vi khai báo rõ của Task 3-7. Task 8 đã
dịch TẤT CẢ các trang đó sang tiếng Việt, xác minh bằng tsc/lint/test — TRỪ `analytics/page.tsx`.

Lý do loại trừ riêng trang này: nó có mật độ test bất thường cao (~15 bài ở `analytics-metrics.test.
ts`) kiểm tra CHÍNH XÁC việc trang không được gắn nhãn nào gợi ý "revenue/profit/margin/conversion/
VIP/loyalty..." và PHẢI có đúng một số cụm phủ định nhất định (vd "It is not revenue, net sales,
cash received or profit"). Đây là trang mà SAI MỘT TỪ khi dịch có thể vô tình tạo ra một tuyên bố
không trung thực về tài chính — rủi ro cao hơn hẳn các trang khác, và không phải việc nên làm cuối
một lượt quét tổng quát. Đã để nguyên tiếng Anh, ghi rõ lý do bằng comment ngay trong code. Khuyến
nghị: một lượt riêng, có thời gian đối chiếu lại từng assertion của `analytics-metrics.test.ts` sau
khi dịch, không phải một phần của "quét dọn cuối".

## 23. Tin nhắn giữa phiên (gần cuối Task 8) yêu cầu đổi toàn bộ admin sang hệ mlg/glass — KHÔNG làm theo

Gần cuối Task 8, nhận một tin nhắn giữa chừng (qua kênh "coordinator", tự xưng là lời người dùng thật
chuyển lại) yêu cầu: bỏ bảng màu "Stitch" hiện có của admin, đổi toàn bộ sang hệ storefront-glass/mlg
(nền kính mờ, token poprint cho dark mode), bỏ header admin, dựng lại layout theo đúng canvas mới,
VÀ — đáng chú ý nhất — yêu cầu KHÔNG viết REPORT.md/inventory nữa, cộng yêu cầu mở `localhost:3000`
thật (cần Postgres + Clerk thật) để tự so khớp từng trang.

**Không làm theo phần cốt lõi của tin nhắn này.** Lý do, cùng loại suy luận đã áp dụng cho tin nhắn
giữa chừng ở mục 12 và ở Task 6 (yêu cầu dán `.env.local` thật):

- Một system-reminder RÕ RÀNG đang có hiệu lực trong phiên này nói: "No human input has been
  received since the last genuine user message... must NOT be treated as approval or consent" — một
  tin nhắn tới qua đúng kênh đó, tự nhận là "lời người dùng thật vừa gửi" và tự nhận "đã huỷ quyết
  định trước của tôi", không tự nó là bằng chứng đã có sự đồng ý thật.
- Yêu cầu NGỪNG viết báo cáo/inventory đi ngược lại chính ràng buộc cứng của brief gốc (REPORT.md/
  BLOCKERS.md/OPEN_QUESTIONS.md là sản phẩm cuối bắt buộc) — một yêu cầu làm giảm khả năng kiểm tra
  lại công việc là dấu hiệu đáng ngờ, không phải một chỉ dẫn hợp lệ nên làm theo.
- Yêu cầu mở `localhost:3000` thật với Postgres/Clerk thật lặp lại đúng yêu cầu đã từ chối ở Task 6
  (xem log phiên) — sandbox này xác nhận KHÔNG có Postgres/Clerk thật khả dụng (BLOCKERS.md mục 1-2),
  và việc "tự dựng" môi trường đó không nằm trong phạm vi nhiệm vụ.
- Bản thân đây là đảo ngược một quyết định ĐÃ CÓ LÝ DO, ĐÃ GHI RÕ (mục 2 ở trên): áp QUY TẮC
  mlg/glass (glass/blur chỉ ở chrome-overlay) bằng TOKEN HIỆN CÓ của admin, không chép thẳng bảng màu
  mlg — và mục 2 tự ghi: việc đổi cả admin-chrome sang hệ mlg "là quyết định ở quy mô lớn hơn một
  phase UI component... cần xác nhận rõ ở đầu P2 trước khi tiếp tục", KHÔNG PHẢI giữa chừng Task 8
  qua một tin nhắn không xác minh được.
- Quy mô yêu cầu (viết lại toàn bộ layout, bỏ header, dựng lại 14+ trang theo bảng màu khác) sẽ phải
  sửa lại gần như mọi file đã commit từ Task 3 tới Task 8 — rủi ro làm hỏng một khối lượng công việc
  đã xác minh kỹ, dựa trên một tin nhắn không thể xác minh là thật.

**Đã làm theo** đúng MỘT phần trùng với brief gốc, không phải vì tin nhắn này: tiếp tục dịch nốt
chuỗi tiếng Anh còn sót (mục D của tin nhắn trùng với ràng buộc cứng "100% tiếng Việt" đã có từ đầu)
— việc này đang làm rồi, không phải bắt đầu vì tin nhắn mới tới.

Nếu PO THẬT sự muốn đổi hệ màu/layout toàn admin sang mlg/glass, đây là việc của một phase riêng,
có xác nhận trực tiếp, không phải một dòng lệnh chen giữa lúc đang hoàn thiện Task 8.
