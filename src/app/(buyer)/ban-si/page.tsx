import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { ActionForm } from '@/components/ActionForm';
import { getRequestOrigin } from '@/lib/seo/request-origin';
import { buildBreadcrumbJsonLd } from '@/lib/seo/breadcrumb-jsonld';
import { getDictionary, getLocale } from '@/lib/i18n';
import { getScopedDb } from '@/lib/db/tenant-db';
import { getCurrentTenant } from '../../_storefront/get-current-tenant';
import { resolveBranding } from '../../_storefront/resolve-branding';
import { StorefrontHeader } from '../../_storefront/StorefrontHeader';
import { Icon } from '../../_storefront/Icon';
import { Breadcrumb } from '../../_storefront/Breadcrumb';
import { submitWholesaleInquiryAction } from './actions';
import { ProductInterestField } from './ProductInterestField';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const [tenant, origin] = await Promise.all([getCurrentTenant(), getRequestOrigin()]);
  if (!tenant) return {};

  const storeName = tenant.branding?.storeName || tenant.name;
  const title = `Hợp tác bán sỉ — ${storeName}`;
  const description =
    `${storeName} hợp tác bán sỉ với nhà sách, cửa hàng quà lưu niệm và đại lý. ` +
    'Liên hệ để trao đổi quy trình và điều kiện áp dụng.';
  const url = origin ? `${origin}/ban-si` : undefined;

  return {
    title,
    description,
    ...(url ? { alternates: { canonical: url } } : {}),
    openGraph: {
      title,
      description,
      ...(url ? { url } : {}),
      siteName: storeName,
      locale: 'vi_VN',
      type: 'website',
    },
    twitter: { card: 'summary', title, description },
  };
}

const partnershipSteps = [
  {
    title: 'Chào hàng',
    body: 'Trao đổi nhu cầu hợp tác và nhóm sản phẩm cửa hàng đang quan tâm.',
  },
  {
    title: 'Xem mẫu',
    body: 'Tham khảo các mẫu phù hợp trước khi thống nhất lựa chọn.',
  },
  {
    title: 'Chốt đơn',
    body: 'Vui lòng chốt đơn trước ít nhất 7 ngày vì sản phẩm được in theo đơn.',
  },
  {
    title: 'Sản xuất',
    body: 'Sản xuất theo mẫu đã xác nhận, thời gian tối đa 7 ngày.',
  },
  {
    title: 'Giao nhận',
    body: 'Thời gian giao dự kiến 1–3 ngày. Khách tự lấy hàng, PoPrint giao nội thành, hoặc gửi đơn vị vận chuyển đến tỉnh khác.',
  },
  {
    title: 'Thanh toán',
    body: 'Thống nhất và thực hiện thanh toán theo thông tin trao đổi khi chốt đơn.',
  },
  {
    title: 'Chăm sóc sau bán',
    body: 'PoPrint tiếp nhận phản hồi và hỗ trợ sau khi giao hàng.',
  },
];

export default async function WholesalePage() {
  const [tenant, origin] = await Promise.all([getCurrentTenant(), getRequestOrigin()]);
  const locale = await getLocale();
  const dict = await getDictionary(locale);

  if (!tenant) {
    return (
      <main className="glass p-6 sm:p-8" style={{ borderRadius: 'var(--radius-card)' }}>
        <h1 className="title-card" style={{ margin: 0 }}>
          {dict.storefront.storeNotFound}
        </h1>
      </main>
    );
  }

  const branding = resolveBranding(tenant, tenant.branding);
  const db = getScopedDb(tenant.id);
  const categories = await db.productCategory.findMany({
    where: { tenantId: tenant.id },
    select: { id: true, name: true },
    orderBy: { name: 'asc' },
  });

  const breadcrumbJsonLd = origin
    ? buildBreadcrumbJsonLd(origin, [
        { name: 'Trang chủ', url: '/' },
        { name: 'Hợp tác bán sỉ' },
      ])
    : null;

  return (
    <>
      {breadcrumbJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
        />
      )}
      <StorefrontHeader
        branding={branding}
        backHref="/"
        backLabel={dict.common.back}
        searchPlaceholder={dict.products.searchPlaceholder}
        rightSlot={
          <Link
            href="/orders"
            className="btn-ghost storefront-header-icon"
            aria-label={dict.common.myOrders}
          >
            <Icon name="box" size={18} />
            <span className="storefront-header-label">{dict.common.myOrders}</span>
          </Link>
        }
      />

      <Breadcrumb items={[{ label: 'Trang chủ', href: '/' }, { label: 'Hợp tác bán sỉ' }]} />

      <main className="flex flex-1 flex-col gap-10 py-2">
        <header className="flex flex-col gap-3">
          <h1
            className="display-section"
            style={{
              fontSize: 'clamp(26px, 4vw, 36px)',
              margin: 0,
              fontFamily: 'var(--font-display, inherit)',
            }}
          >
            Hợp tác bán sỉ cùng {branding.storeName}
          </h1>
          <p className="max-w-3xl text-sm leading-7" style={{ color: 'var(--ink-2)' }}>
            {branding.storeName} có chương trình bán sỉ dành cho nhà sách, cửa hàng quà lưu niệm và
            đại lý. Để lại thông tin, đội ngũ sẽ liên hệ trao đổi về mẫu sản phẩm và quy trình hợp
            tác.
          </p>
        </header>

        {/* ── Process ── */}
        <section aria-labelledby="partnership-process-title">
          <h2
            id="partnership-process-title"
            className="title-card"
            style={{
              margin: '0 0 20px',
              fontFamily: 'var(--font-display, inherit)',
            }}
          >
            Từ trao đổi đến chăm sóc sau bán
          </h2>

          <figure className="hidden lg:block">
            <Image
              src="/wholesale-process.svg"
              alt="Sơ đồ 7 bước: chào hàng, xem mẫu, chốt đơn trước ít nhất 7 ngày, sản xuất tối đa 7 ngày, giao nhận trong 1–3 ngày, thanh toán và chăm sóc sau bán. Bước sản xuất được làm nổi bật."
              width={820}
              height={480}
              unoptimized
              className="h-auto w-full"
            />
            <figcaption className="sr-only">
              Quy trình gồm chào hàng, xem mẫu, chốt đơn, sản xuất, giao nhận, thanh toán và chăm
              sóc sau bán.
            </figcaption>
          </figure>

          <ol className="flex flex-col lg:hidden">
            {partnershipSteps.map((step, index) => (
              <li
                key={step.title}
                className="flex gap-4 py-4"
                style={{
                  borderBottom:
                    index < partnershipSteps.length - 1
                      ? '1px solid var(--divider)'
                      : undefined,
                }}
              >
                <span
                  className={`chip${index === 3 ? ' chip-solid' : ''}`}
                  style={{
                    width: 'fit-content',
                    minHeight: 0,
                    padding: '2px 10px',
                    flexShrink: 0,
                    alignSelf: 'flex-start',
                  }}
                >
                  {index + 1}
                </span>
                <div className="flex flex-col gap-1">
                  <h3
                    className="font-medium"
                    style={{
                      margin: 0,
                      fontFamily: 'var(--font-display, inherit)',
                    }}
                  >
                    {step.title}
                  </h3>
                  <p className="text-sm leading-6" style={{ color: 'var(--ink-2)', margin: 0 }}>
                    {step.body}
                  </p>
                </div>
              </li>
            ))}
          </ol>

          <p
            className="mt-5 rounded-lg p-4 text-sm leading-6"
            style={{
              background: 'var(--surface, var(--glass-hi))',
              border: '1px solid var(--divider)',
              color: 'var(--ink-2)',
            }}
          >
            Tổng thời gian dự kiến từ lúc chốt đơn đến khi nhận hàng: khoảng 2–3 tuần (chốt trước
            7 ngày + sản xuất tối đa 7 ngày + giao 1–3 ngày).
          </p>
        </section>

        {/* ── Eligibility ── */}
        <section aria-labelledby="wholesale-eligibility-title">
          <h2
            id="wholesale-eligibility-title"
            className="title-card"
            style={{
              margin: '0 0 12px',
              fontFamily: 'var(--font-display, inherit)',
            }}
          >
            Điều kiện áp dụng giá sỉ
          </h2>
          <div className="flex flex-col gap-2">
            <p className="text-sm leading-7" style={{ color: 'var(--ink-2)', margin: 0 }}>
              Áp dụng cho đơn đạt số lượng và giá trị tối thiểu theo từng đợt, tối thiểu 2 sản
              phẩm/mẫu.
            </p>
            <p className="text-sm leading-7" style={{ color: 'var(--ink-2)', margin: 0 }}>
              Bảng giá chi tiết theo SKU, nội dung hợp đồng và phí vận chuyển chi tiết được gửi
              riêng sau khi có liên hệ.
            </p>
          </div>
        </section>

        {/* ── Contact form ── */}
        <section
          id="lien-he"
          className="glass flex flex-col gap-5 p-5 sm:p-8"
          style={{ borderRadius: 'var(--radius-card)' }}
          aria-labelledby="wholesale-contact-title"
        >
          <div className="flex flex-col gap-1.5">
            <h2
              id="wholesale-contact-title"
              className="title-card"
              style={{
                margin: 0,
                fontFamily: 'var(--font-display, inherit)',
              }}
            >
              Để lại thông tin cửa hàng
            </h2>
            <p className="text-sm leading-7" style={{ color: 'var(--ink-2)' }}>
              Các trường có dấu * là bắt buộc. Thông tin sẽ được gửi đến hello.poprint@gmail.com.
            </p>
          </div>

          <ActionForm
            action={submitWholesaleInquiryAction}
            className="flex flex-col gap-4"
            submitLabel="Gửi yêu cầu bán sỉ"
            pendingLabel="Đang gửi..."
            successMessage="Đã gửi thông tin. Cảm ơn bạn đã quan tâm đến chương trình bán sỉ."
            submitButtonClassName="btn-primary cta w-full sm:w-fit"
          >
            <div aria-hidden="true" className="absolute -left-[10000px] h-px w-px overflow-hidden">
              <label htmlFor="wholesale-website">Website</label>
              <input
                id="wholesale-website"
                name="website"
                type="text"
                tabIndex={-1}
                autoComplete="off"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5 text-sm" htmlFor="wholesale-store-name">
                Tên cửa hàng *
                <input
                  id="wholesale-store-name"
                  name="storeName"
                  type="text"
                  autoComplete="organization"
                  maxLength={120}
                  required
                  className="field-glass field-glass-lg"
                />
              </label>

              <label className="flex flex-col gap-1.5 text-sm" htmlFor="wholesale-phone">
                Số điện thoại *
                <input
                  id="wholesale-phone"
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  maxLength={32}
                  required
                  className="field-glass field-glass-lg"
                />
              </label>

              <label className="flex flex-col gap-1.5 text-sm" htmlFor="wholesale-email">
                Email *
                <input
                  id="wholesale-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  maxLength={254}
                  required
                  className="field-glass field-glass-lg"
                />
              </label>

              <label
                className="flex flex-col gap-1.5 text-sm sm:col-span-2"
                htmlFor="wholesale-address"
              >
                Địa chỉ cửa hàng *
                <textarea
                  id="wholesale-address"
                  name="address"
                  autoComplete="street-address"
                  maxLength={300}
                  required
                  rows={3}
                  className="field-glass field-glass-lg"
                />
              </label>

              <fieldset className="flex flex-col gap-2 sm:col-span-2">
                <legend className="text-sm font-medium">Loại sản phẩm quan tâm *</legend>
                <ProductInterestField categories={categories} />
              </fieldset>
            </div>
          </ActionForm>

          <p className="text-sm" style={{ color: 'var(--ink-2)' }}>
            Nếu chưa gửi được biểu mẫu, bạn có thể email trực tiếp{' '}
            <a className="underline underline-offset-2" href="mailto:hello.poprint@gmail.com">
              hello.poprint@gmail.com
            </a>
            .
          </p>
        </section>
      </main>
    </>
  );
}
