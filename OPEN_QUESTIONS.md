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

## 8. Cột "Ghi chú" trong lịch sử phiên bản Quyền riêng tư (board 33)

Thiết kế vẽ bảng lịch sử có cột Ghi chú (vd "Cập nhật liên hệ"). Code hiện tại
(`listPrivacyNoticeVersions`) — **chưa kiểm tra** model `PrivacyNoticeVersion` có trường tương ứng
hay không. Trước khi P6 hứa hiển thị cột này, cần xác nhận trường đó tồn tại (không được thêm cột
DB mới — ngoài phạm vi "không đổi schema"). Nếu không có sẵn, bỏ cột này khỏi bản làm, không bịa dữ
liệu.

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
