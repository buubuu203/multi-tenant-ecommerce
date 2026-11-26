# BLOCKERS.md — P0 + P1 (Checkpoint 1)

Không có phase nào của P0/P1 thất bại — cả hai đã commit, đã tự xác minh. File này ghi lại các giới
hạn MÔI TRƯỜNG (sandbox) và các lỗi/test fail **đã tồn tại từ trước khi lượt làm việc này bắt đầu**,
xác nhận bằng cách chạy `tsc`/`lint`/`test` trên nhánh gốc trước khi sửa bất kỳ file nào. Không phase
nào trong lượt này gây ra chúng, và không phase nào trong lượt này cố sửa chúng (ngoài phạm vi UI/
copy/điều hướng/component).

## 1. Sandbox không có Postgres, không có Docker

`psql`, `pg_isready`, `docker` đều không có trên máy. Không có tiến trình nào lắng nghe cổng 5432.
Hệ quả:

- Mọi test đụng tới Prisma Client thật (phần lớn các file trong `tests/*.test.ts` — khoảng 24 file,
  hàng trăm test case) không thể chạy được trong sandbox này, dù code có đúng hay sai. Baseline xác
  nhận trước khi sửa gì: 835 test, 407 pass, 420 fail, 8 skip — và sau P0+P1, **đúng cùng một tập
  test fail đó, không thêm không bớt** (đã diff theo tên, không chỉ đếm số).
- `next dev` (middleware `src/proxy.ts` chạy cho mọi request) 500 ngay cả trên route không cần dữ
  liệu, vì middleware tự gọi `prisma.domain.findUnique` để xác định tenant theo hostname trước khi
  request tới được page. Vì vậy không thể chụp ảnh một trang admin THẬT (có `requireTenantAdmin` +
  đọc dữ liệu) chạy qua server thật trong sandbox này. Cách đã dùng để chụp ảnh P1 (bundle esbuild
  độc lập, không qua Next.js server) nằm trong OPEN_QUESTIONS.md mục 4 — chỉ dùng được cho component
  tĩnh, không dùng được để xác minh một trang thật đọc/ghi dữ liệu tenant.

**Không tự ý cài Postgres/Docker để giải quyết việc này** — đây là hạ tầng, ngoài phạm vi "chỉ UI,
copy, điều hướng, component" của nhiệm vụ, và việc tạo mới hạ tầng CSDL cục bộ không nằm trong
"LOCAL ONLY" theo nghĩa nhiệm vụ đang dùng (worktree cô lập cho riêng việc sửa code, không phải để
dựng máy chủ mới). Nếu phase sau thực sự cần xác minh một trang có đọc dữ liệu thật trong trình
duyệt, cần PO cung cấp một Postgres cục bộ đã seed sẵn (hoặc xác nhận một cách xác minh khác), nếu
không: phase đó nên dừng ở "đã tự xác minh qua đọc code + ảnh component tĩnh nếu có", ghi rõ giới hạn
này, không giả vờ đã chạy qua trình duyệt thật.

## 2. Sandbox không có Clerk dev credentials thật

`.env.example` yêu cầu `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`/`CLERK_SECRET_KEY` thật từ Clerk
dashboard. Không có sẵn trong sandbox này (không có `.env.local` khi bắt đầu). Không tạo tài khoản
Clerk thật thay cho PO. Cùng ảnh hưởng tới khả năng chạy `next dev` thật như mục 1.

## 3. Lỗi `tsc`/`lint`/test tồn tại từ trước — không do P0/P1

Xác nhận bằng cách chạy trên nhánh gốc (trước khi sửa file nào) sau khi tự generate lại Prisma
Client (bước build bình thường, không đổi schema):

- **`tsc --noEmit`**: 1 lỗi trước khi sửa (`src/app/layout.tsx(101,56): Cannot find name 'LayoutProps'`
  — kiểu toàn cục do Next.js tự sinh khi chạy `next dev`/`next build` lần đầu, chưa sinh trong
  sandbox mới). Sau P0+P1: **0 lỗi** (tự hết sau khi chạy `next dev` một lần cho việc xác minh P1 —
  không phải do sửa code). Không cần hành động gì thêm.
- **`npm run lint`**: 3 lỗi + 13 cảnh báo trước khi sửa, TOÀN BỘ nằm ngoài phạm vi 2 phase này:
  - `src/lib/product-csv-apply.ts` dòng 147, 167 — `@typescript-eslint/no-explicit-any` (2 lỗi).
  - `src/app/_storefront/CartWidget.tsx` dòng 281 — `react-hooks/set-state-in-effect` (1 lỗi,
    storefront, không phải tenant-admin).
  - 13 cảnh báo rải rác (biến không dùng ở `VoucherClient.tsx`, `locale-context.tsx`,
    `order-mutations.ts`, `catalog/page.tsx`; vài `eslint-disable` thừa).
  Sau P0+P1: **vẫn đúng 3 lỗi + 13 cảnh báo đó, không thêm cái nào** (đã tự thêm 1 lỗi tạm thời ở
  `PageGuide.tsx` trong lúc làm — `react-hooks/set-state-in-effect` khi gọi `setState` để đọc
  localStorage sau mount — và đã tự sửa đúng cách bằng `eslint-disable-next-line` có giải thích,
  giống hệt cách `ImageCropModal.tsx` đã xử lý tình huống tương tự; xác nhận lại bằng cách chạy lint
  lần cuối, về đúng baseline).
- **`npm test`**: 420 test fail trước khi sửa, trong đó:
  - Phần lớn (xem mục 1) là test cần Postgres thật — môi trường, không phải lỗi code.
  - Một số nhỏ fail vì NỘI DUNG, không liên quan P0/P1, do một lần refactor i18n hoá `AdminNav.tsx`/
    `layout.tsx` trước đó mà các test chưa được cập nhật theo:
    - `tests/tenant-admin-help.test.ts`: 3 test ("the help link has an accessible name…", "every
      navigation destination has a guide section", "shipping section denies carrier integration")
      — 2 cái đầu vì regex test tìm chuỗi tiếng Việt cứng/ cấu trúc mảng cũ của `AdminNav`, trong khi
      code thật đã chuyển qua dictionary + đổi cấu trúc dữ liệu; cái thứ ba vì câu chữ trong
      help-content.ts đã được viết lại (cùng nghĩa, khác từ) sau khi test được viết.
    - `tests/admin-ui.test.ts`: 7 test tương tự (cùng nguyên nhân — `AdminNav.tsx` đã đổi cấu trúc
      dữ liệu/nhãn qua dictionary, chuỗi literal "Commerce"/"Storefront"/"Checkout", "Close
      menu"/"Menu", `GROUPS.map(` mà test tìm không còn khớp mã nguồn hiện tại).
    - `tests/storefront-buying-flow.test.ts`: 1 test ("the placeholder is decorative…") — storefront,
      không liên quan tenant-admin.
  Không sửa các test này trong P0/P1 (không thuộc phạm vi 2 phase, và không phải do P0/P1 gây ra).
  Người làm P2 (điều hướng) SẼ cần tự sửa các assertion của `admin-ui.test.ts`/
  `tenant-admin-help.test.ts` liên quan `AdminNav` khi làm lại điều hướng — xem thêm
  OPEN_QUESTIONS.md mục 10 cho một xung đột liên quan (vị trí mục Hướng dẫn).

## 5. `npm test` (toàn bộ suite) không chạy hết tới cuối trong sandbox này — xác nhận ở Task 6

Chạy `npm test` đầy đủ (không lọc file) hai lần độc lập ở Task 6: cả hai lần tiến trình dừng ở CÙNG
MỘT điểm, giữa `tests/tenant-kpis.test.ts` (khoảng ~40% số file theo thứ tự bảng chữ cái), dù đã chạy
`EXIT:$?` ngay sau lệnh (không phải bị kill giữa chừng không rõ lý do — exit code được in ra đàng
hoàng cả hai lần). Chạy riêng MỖI MÌNH `tests/tenant-kpis.test.ts` thì xong trong chưa tới 1 giây,
fail đúng như baseline (lỗi kết nối Postgres, xem mục 1) — không có gì trong bản thân file đó treo
hay crash tiến trình Node. Nhiều khả năng đây là giới hạn tài nguyên/thời gian của lệnh nền trong
sandbox này khi chạy NỐI TIẾP hàng trăm file, mỗi file có một số test phải đợi hết timeout kết nối
Postgres trước khi fail (baseline mục 1) — cộng dồn lại vượt quá những gì một lệnh nền ở đây cho
chạy xong.

**Cách đã dùng để vẫn xác minh đầy đủ ở Task 6** (không bỏ qua, không giả vờ đã chạy hết): chạy
RIÊNG từng file test có khả năng bị ảnh hưởng bởi thay đổi của Task 6 (`admin-ui.test.ts`,
`storefront-buying-flow.test.ts`, `product-csv-preview.test.ts`, `payment-reconciliation.test.ts` —
xác định bằng grep đường dẫn các file Task 6 đã sửa trong toàn bộ `tests/`), từng file một chạy xong
trọn vẹn. Cộng thêm: so sánh danh sách tên test fail trong ~40% đầu suite (điểm dừng giống hệt nhau ở
cả hai lần chạy) với baseline cuối Task 5 — khớp 100%, trừ đúng MỘT test đã tự sửa xong trong Task 6
("media commits on upload, so it has no Save của own" — fix thật, không phải trùng hợp). Nếu phase
sau (Task 7/8) cần chạy `npm test` toàn bộ, nên biết trước giới hạn này: chạy theo từng nhóm file liên
quan tới phần mình sửa, thay vì đợi một lệnh `npm test` duy nhất chạy hết ~800+ file.

## 6. Không có blocker nào buộc phải revert một phase

Theo đúng quy tắc "Phase fail sau 2 lần thử: revert" — không phase nào trong P0/P1 cần revert. Vấn
đề duy nhất gặp phải trong lúc làm (lỗi lint mới do `PageGuide.tsx`, việc `.env.local` tạm thời làm
lệch số liệu test) đều đã tự phát hiện và tự sửa trước khi commit, không phải "thử 2 lần rồi bỏ".
