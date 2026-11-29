import type { Metadata } from 'next';
import Link from 'next/link';
import { requireTenantAdmin } from '@/lib/auth/require-tenant-admin';
import {
  listCustomers,
  CUSTOMER_PAGE_SIZE,
  CUSTOMER_SORTS,
  CUSTOMER_SORT_LABEL,
  DEFAULT_CUSTOMER_SORT,
  isCustomerSort,
} from '@/lib/customer-queries';
import { AdminPageHeader } from '../AdminPageHeader';
import { StatusChip } from '../StatusChip';
import { formatVnd } from '../format';
import { ExportCsvButton } from '../ExportCsvButton';
import { Pagination } from '../Pagination';
import {
  adminPageClassName,
  adminPanelClassName,
  adminPanelTitleClassName,
  adminSubtleClassName,
  adminInputClassName,
  adminButtonSecondaryClassName,
} from '../styles';

// Renders names, phone numbers and email addresses: never cached.
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Khách hàng' };
export const revalidate = 0;

function formatDate(value: Date | null): string {
  if (!value) return '—';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(value.getDate())}/${pad(value.getMonth() + 1)}/${value.getFullYear()}`;
}

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string; page?: string; sort?: string }>;
}) {
  const { tenantId } = await requireTenantAdmin();
  const params = await searchParams;
  const rawPage = Number(params.page ?? '1');
  const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1;

  // An unknown or malformed sort falls back to the default rather than
  // erroring or widening the query — it never reaches SQL.
  const sort = isCustomerSort(params.sort) ? params.sort : DEFAULT_CUSTOMER_SORT;

  const { rows, totalCount } = await listCustomers(tenantId, { search: params.search, page, sort });

  return (
    <div className={adminPageClassName}>
      <AdminPageHeader
        eyebrow="Kinh doanh · Khách hàng"
        title="Khách hàng"
        helpSectionId="khach-hang"
        actions={
          <ExportCsvButton
            dataset="customers"
            label="khách hàng"
            confirmMessage="Xuất CSV khách hàng? File chứa tên, số điện thoại và email của khách và không còn được bảo vệ bởi đăng nhập cửa hàng sau khi tải về."
          />
        }
      />

      {/* Board 10 (Admin-Customers): one card — search, a note on how to
          act, the table, and its own pagination — rather than a search
          bar, four KPI tiles and an expand-per-row list above it. */}
      <section aria-labelledby="customers-list" className={adminPanelClassName}>
        {/* One GET form for both search and sort — submitting either
            drops `page`, landing back on page 1, same as every other
            admin filter form. Sort sits beside the card's own title
            (compact: a small select, not its own row), search below it. */}
        <form method="get" className="flex flex-col gap-3" aria-label="Tìm và sắp xếp khách hàng">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="customers-list" className={`${adminPanelTitleClassName} text-base`}>
              Danh sách{totalCount > 0 ? ` · ${totalCount}` : ''}
            </h2>
            <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
              Sắp xếp theo
              <select name="sort" defaultValue={sort} className={`${adminInputClassName} py-1`}>
                {CUSTOMER_SORTS.map((option) => (
                  <option key={option} value={option}>
                    {CUSTOMER_SORT_LABEL[option]}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs sm:max-w-sm">
              <span className="sr-only">Tìm kiếm</span>
              <input
                name="search"
                defaultValue={params.search ?? ''}
                placeholder="Tên, số điện thoại hoặc email"
                className={`w-full ${adminInputClassName}`}
              />
            </label>
            <button type="submit" className={`${adminButtonSecondaryClassName} min-h-11 lg:min-h-9`}>
              Tìm
            </button>
            {params.search && (
              <Link
                href="/tenant-admin/customers"
                className="text-xs font-medium text-muted-foreground underline transition-colors hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
              >
                Xóa tìm kiếm
              </Link>
            )}
          </div>
        </form>
        <p className="text-xs text-muted-foreground">Bấm một dòng để mở chi tiết khách.</p>

        {rows.length === 0 ? (
          <div className={adminSubtleClassName}>
            <p className={adminPanelTitleClassName}>
              {params.search ? 'Không có khách hàng khớp với tìm kiếm này' : 'Chưa có khách hàng nào'}
            </p>
            <p className="text-xs text-muted-foreground">
              {params.search
                ? 'Thử số điện thoại, địa chỉ email, hoặc một phần tên.'
                : 'Khách hàng sẽ xuất hiện ở đây ngay khi họ đặt đơn đầu tiên.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[42rem] text-sm">
              <caption className="sr-only">Danh sách khách hàng</caption>
              <thead>
                <tr className="border-b border-border text-left text-xs tracking-wide text-muted-foreground uppercase">
                  <th scope="col" className="py-2 pr-3 font-medium">
                    Khách
                  </th>
                  <th scope="col" className="py-2 pr-3 font-medium">
                    Email
                  </th>
                  <th scope="col" className="py-2 pr-3 font-medium whitespace-nowrap">
                    Điện thoại
                  </th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">
                    Đơn
                  </th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">
                    Tổng chi
                  </th>
                  <th scope="col" className="py-2 font-medium whitespace-nowrap">
                    Đơn gần nhất
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((customer) => (
                  <tr key={customer.id} className="relative transition-colors hover:bg-surface-muted/60">
                    <td className="max-w-[12rem] py-3 pr-3 align-middle">
                      {/* Stretched link: the whole row opens the
                          customer's detail page, not just this cell —
                          "Bấm một dòng để mở chi tiết khách" above. */}
                      <Link
                        href={`/tenant-admin/customers/${customer.id}`}
                        aria-label={`Mở chi tiết khách ${customer.name}`}
                        className="absolute inset-0 z-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
                      />
                      <span className="relative block truncate font-medium">{customer.name}</span>
                      {customer.possibleDuplicatePhone && (
                        <span className="relative z-10 mt-1 block w-fit">
                          <StatusChip
                            label="Trùng SĐT"
                            tone="warning"
                            definition="Một khách hàng khác trong cửa hàng này có cùng số điện thoại. Hai khách vẫn được giữ riêng vì mỗi người có địa chỉ email riêng — cửa hàng này không gộp hồ sơ khách hàng."
                          />
                        </span>
                      )}
                    </td>
                    <td className="max-w-[14rem] truncate py-3 pr-3 align-middle text-xs text-muted-foreground">
                      {customer.email}
                    </td>
                    <td className="py-3 pr-3 align-middle text-xs whitespace-nowrap text-muted-foreground">
                      {customer.phone}
                    </td>
                    <td className="py-3 pr-3 text-right align-middle tabular-nums">
                      {customer.orderCount}
                    </td>
                    <td className="money py-3 pr-3 text-right align-middle font-semibold whitespace-nowrap">
                      {formatVnd(customer.orderValue)}
                    </td>
                    <td className="py-3 align-middle text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                      {formatDate(customer.lastOrderAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          basePath="/tenant-admin/customers"
          searchParams={params}
          page={page}
          pageSize={CUSTOMER_PAGE_SIZE}
          totalCount={totalCount}
          showRange
        />
      </section>
    </div>
  );
}
