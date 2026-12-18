import { getScopedDb } from '../db/tenant-db';
import { getDictionary, type Locale } from '../i18n';
import type { Dictionary } from '../i18n/dictionaries';

type ReceiptCopy = Dictionary['orderReceipt'];

type ReceiptItem = {
  productName: string;
  variantLabel: string | null;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
};

type OrderReceiptContent = {
  storeName: string;
  storeLogoUrl?: string | null;
  primaryColor?: string | null;
  isTest?: boolean;
  orderReference: string;
  customerName: string;
  paymentMethodLabel: string;
  shippingMethodLabel: string | null;
  shippingAddress: string;
  items: ReceiptItem[];
  subtotal: number;
  shippingAmount: number;
  voucherDiscount: number;
  total: number;
};

export type OrderReceiptEmail = {
  subject: string;
  html: string;
  text: string;
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatVnd(amount: number, locale: Locale): string {
  const numberLocale = locale === 'vi' ? 'vi-VN' : 'en-US';
  return `${amount.toLocaleString(numberLocale)} ₫`;
}

function getEmailLogoUrl(value: string | null | undefined): string | null {
  if (!value) return null;

  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? escapeHtml(url.toString()) : null;
  } catch {
    return null;
  }
}

function getEmailBrandColor(value: string | null | undefined): string {
  return value && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value) ? value : '#202124';
}

function buildVariantLabel(
  optionValues: { variantOptionValueTenant: { value: string } }[],
): string | null {
  if (optionValues.length === 0) return null;
  return optionValues.map((option) => option.variantOptionValueTenant.value).join(', ');
}

export function buildOrderReceiptEmail(
  content: OrderReceiptContent,
  copy: ReceiptCopy,
  locale: Locale,
): OrderReceiptEmail {
  const storeName = content.storeName || copy.storeFallback;
  const orderReference = content.orderReference;
  const values = {
    storeName,
    orderReference,
    customerName: content.customerName,
  };
  const format = (template: string) =>
    template.replace(
      /\{(storeName|orderReference|customerName)\}/g,
      (_, key: keyof typeof values) => values[key],
    );
  const money = (amount: number) => formatVnd(amount, locale);
  const brandColor = getEmailBrandColor(content.primaryColor);
  const logoUrl = getEmailLogoUrl(content.storeLogoUrl);
  const testNotice =
    locale === 'vi'
      ? '[TEST] Email từ môi trường thử nghiệm, được gửi đến địa chỉ email trong đơn hàng.'
      : '[TEST] Sent from a test environment to the email address on the order.';
  const testBannerHtml = content.isTest
    ? `<tr><td style="padding:12px 28px;background:#fff7ed;border-bottom:1px solid #fed7aa;color:#9a3412;font-size:13px;font-weight:700">${escapeHtml(testNotice)}</td></tr>`
    : '';
  const logoHtml = logoUrl
    ? `<img src="${logoUrl}" alt="${escapeHtml(storeName)}" width="52" height="52" style="display:block;width:52px;height:52px;object-fit:contain;border:1px solid #ececf0;border-radius:12px;background:#fff">`
    : `<div style="width:52px;height:52px;border-radius:12px;background:${brandColor};color:#fff;font-size:22px;font-weight:700;line-height:52px;text-align:center">${escapeHtml(storeName.slice(0, 1).toUpperCase())}</div>`;

  const rowsHtml = content.items
    .map((item) => {
      const variant = item.variantLabel
        ? `<br><span style="color:#6b7280;font-size:12px">${escapeHtml(item.variantLabel)}</span>`
        : '';
      return `<tr>
        <td style="padding:13px 10px;border-bottom:1px solid #ececf0;color:#202124">${escapeHtml(item.productName)}${variant}</td>
        <td style="padding:13px 6px;border-bottom:1px solid #ececf0;text-align:center;color:#4b5563">${item.quantity}</td>
        <td style="padding:13px 6px;border-bottom:1px solid #ececf0;text-align:right;white-space:nowrap;color:#4b5563">${money(item.unitPrice)}</td>
        <td style="padding:13px 10px;border-bottom:1px solid #ececf0;text-align:right;white-space:nowrap;color:#202124;font-weight:600">${money(item.lineTotal)}</td>
    </tr>`;
    })
    .join('');

  const summaryHtml = [
    `<tr><td style="padding:7px 0;color:#4b5563">${escapeHtml(copy.subtotal)}</td><td style="padding:7px 0;text-align:right;color:#202124">${money(content.subtotal)}</td></tr>`,
    `<tr><td style="padding:7px 0;color:#4b5563">${escapeHtml(copy.shippingEstimate)}</td><td style="padding:7px 0;text-align:right;color:#202124">${money(content.shippingAmount)}</td></tr>`,
    ...(content.voucherDiscount > 0
      ? [
          `<tr><td style="padding:7px 0;color:#15803d">${escapeHtml(copy.discount)}</td><td style="padding:7px 0;text-align:right;color:#15803d">−${money(content.voucherDiscount)}</td></tr>`,
        ]
      : []),
    `<tr><td style="padding:14px 0 4px;border-top:1px solid #dfe1e6;font-size:16px;font-weight:700;color:#202124">${escapeHtml(copy.total)}</td><td style="padding:14px 0 4px;border-top:1px solid #dfe1e6;text-align:right;font-size:20px;font-weight:700;color:${brandColor}">${money(content.total)}</td></tr>`,
  ].join('');

  const subject = `${content.isTest ? '[TEST] ' : ''}${format(copy.subject)}`;
  const html = `<!doctype html>
<html lang="${locale}" xmlns="http://www.w3.org/1999/xhtml">
    <body style="margin:0;padding:0;background:#f3f4f6;font-family:Arial,Helvetica,sans-serif;color:#202124;line-height:1.55">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;background:#f3f4f6">
        <tr><td align="center" style="padding:28px 12px">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:640px;border:1px solid #e5e7eb;border-radius:16px;background:#fff;overflow:hidden">
            <tr><td style="height:5px;background:${brandColor};font-size:0;line-height:0">&nbsp;</td></tr>
            ${testBannerHtml}
            <tr><td style="padding:24px 28px 20px">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td width="64" valign="middle" style="width:64px">${logoHtml}</td>
                  <td valign="middle" style="padding-left:12px">
                    <p style="margin:0;color:#202124;font-size:17px;font-weight:700">${escapeHtml(storeName)}</p>
                    <p style="margin:3px 0 0;color:#6b7280;font-size:12px">${escapeHtml(copy.orderNumber)} ${escapeHtml(orderReference)}</p>
                  </td>
                </tr>
              </table>
            </td></tr>
            <tr><td style="padding:0 28px 20px">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;border-radius:12px;background:#f8f9fb">
                <tr><td style="padding:18px 20px">
                  <p style="margin:0 0 4px;color:${brandColor};font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase">${escapeHtml(copy.status)}</p>
                  <p style="margin:0;color:#202124;font-size:17px;font-weight:700">${escapeHtml(copy.pendingStatus)}</p>
                </td></tr>
              </table>
            </td></tr>
            <tr><td style="padding:0 28px 20px">
              <h1 style="margin:0 0 10px;color:#202124;font-size:22px;line-height:1.3">${escapeHtml(format(copy.title))}</h1>
              <p style="margin:0 0 8px;color:#374151">${escapeHtml(format(copy.greeting))}</p>
              <p style="margin:0;color:#4b5563">${escapeHtml(copy.intro)}</p>
            </td></tr>
            <tr><td style="padding:0 28px 8px">
              <h2 style="margin:0 0 10px;color:#202124;font-size:16px">${escapeHtml(copy.items)}</h2>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;border-collapse:collapse;font-size:13px">
                <thead><tr style="background:#f8f9fb">
                  <th scope="col" style="padding:10px;text-align:left;color:#6b7280;font-size:11px;font-weight:600;text-transform:uppercase">${escapeHtml(copy.product)}</th>
                  <th scope="col" style="padding:10px 6px;text-align:center;color:#6b7280;font-size:11px;font-weight:600;text-transform:uppercase">${escapeHtml(copy.quantity)}</th>
                  <th scope="col" style="padding:10px 6px;text-align:right;color:#6b7280;font-size:11px;font-weight:600;text-transform:uppercase">${escapeHtml(copy.unitPrice)}</th>
                  <th scope="col" style="padding:10px;text-align:right;color:#6b7280;font-size:11px;font-weight:600;text-transform:uppercase">${escapeHtml(copy.lineTotal)}</th>
                </tr></thead>
                <tbody>${rowsHtml}</tbody>
              </table>
            </td></tr>
            <tr><td align="right" style="padding:8px 28px 22px">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:340px;border-collapse:collapse;font-size:14px"><tbody>${summaryHtml}</tbody></table>
            </td></tr>
            <tr><td style="padding:0 28px 22px">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;border-top:1px solid #ececf0">
                <tr><td style="padding:16px 0 0">
                  <p style="margin:0 0 5px;color:#6b7280;font-size:12px;font-weight:700;text-transform:uppercase">${escapeHtml(copy.paymentMethod)}</p>
                  <p style="margin:0;color:#202124;font-size:14px">${escapeHtml(content.paymentMethodLabel)}</p>
                  ${content.shippingMethodLabel ? `<p style="margin:12px 0 5px;color:#6b7280;font-size:12px;font-weight:700;text-transform:uppercase">${escapeHtml(copy.shippingMethod)}</p><p style="margin:0;color:#202124;font-size:14px">${escapeHtml(content.shippingMethodLabel)}</p>` : ''}
                  <p style="margin:12px 0 5px;color:#6b7280;font-size:12px;font-weight:700;text-transform:uppercase">${escapeHtml(copy.shippingAddress)}</p>
                  <p style="margin:0;color:#202124;font-size:14px">${escapeHtml(content.shippingAddress)}</p>
                </td></tr>
              </table>
            </td></tr>
            <tr><td style="padding:18px 28px;background:#f8f9fb">
              <p style="margin:0 0 8px;color:#6b7280;font-size:12px">${escapeHtml(copy.shippingDisclaimer)}</p>
              <p style="margin:0 0 12px;color:#6b7280;font-size:12px">${escapeHtml(copy.notTaxInvoice)}</p>
              <p style="margin:0;color:#374151;font-size:13px">${escapeHtml(format(copy.signoff))}</p>
            </td></tr>
          </table>
        </td></tr>
      </table>
    </body>
</html>`;

  const itemLines = content.items.map((item) =>
    [
      `- ${item.productName}${item.variantLabel ? ` (${item.variantLabel})` : ''}`,
      `  ${copy.quantity}: ${item.quantity} · ${copy.unitPrice}: ${money(item.unitPrice)} · ${copy.lineTotal}: ${money(item.lineTotal)}`,
    ].join('\n'),
  );
  const summaryLines = [
    `${copy.subtotal}: ${money(content.subtotal)}`,
    `${copy.shippingEstimate}: ${money(content.shippingAmount)}`,
    ...(content.voucherDiscount > 0
      ? [`${copy.discount}: −${money(content.voucherDiscount)}`]
      : []),
    `${copy.total}: ${money(content.total)}`,
  ];
  const text = [
    ...(content.isTest ? [testNotice, ''] : []),
    format(copy.title),
    '',
    format(copy.greeting),
    copy.intro,
    `${copy.orderNumber}: ${orderReference}`,
    `${copy.status}: ${copy.pendingStatus}`,
    '',
    copy.items,
    ...itemLines,
    '',
    ...summaryLines,
    '',
    `${copy.paymentMethod}: ${content.paymentMethodLabel}`,
    ...(content.shippingMethodLabel
      ? [`${copy.shippingMethod}: ${content.shippingMethodLabel}`]
      : []),
    `${copy.shippingAddress}: ${content.shippingAddress}`,
    copy.shippingDisclaimer,
    copy.notTaxInvoice,
    '',
    format(copy.signoff),
  ].join('\n');

  return { subject, html, text };
}

function paymentMethodLabel(
  method: string,
  dictionary: Awaited<ReturnType<typeof getDictionary>>,
): string {
  switch (method) {
    case 'cod':
      return dictionary.payment.cod;
    case 'momo':
      return dictionary.payment.momo;
    case 'bank_transfer':
      return dictionary.payment.bankTransfer;
    default:
      return method;
  }
}

export async function notifyCustomerOrderReceipt(input: {
  tenantId: string;
  orderId: string;
  locale: Locale;
}): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.ORDER_RECEIPT_FROM?.trim();
  if (!apiKey || !from) {
    console.warn('Order receipt email skipped: configure RESEND_API_KEY and ORDER_RECEIPT_FROM.');
    return;
  }

  try {
    const db = getScopedDb(input.tenantId);
    const [branding, order, dictionary] = await Promise.all([
      db.branding.findUnique({
        where: { tenantId: input.tenantId },
        select: { storeName: true, logoUrl: true, primaryColor: true },
      }),
      db.order.findUnique({
        where: { id: input.orderId, tenantId: input.tenantId },
        include: {
          customer: { select: { name: true, email: true } },
          items: {
            include: {
              productVariant: {
                include: {
                  product: { select: { name: true } },
                  optionValues: {
                    include: { variantOptionValueTenant: { select: { value: true } } },
                  },
                },
              },
            },
          },
        },
      }),
      getDictionary(input.locale),
    ]);
    if (!order) {
      console.error(
        `Order receipt email skipped: order ${input.orderId} was not found for tenant ${input.tenantId}.`,
      );
      return;
    }

    const items = order.items.map((item) => ({
      productName: item.productVariant.product.name,
      variantLabel: buildVariantLabel(item.productVariant.optionValues),
      quantity: item.quantity,
      unitPrice: item.price,
      lineTotal: item.price * item.quantity,
    }));
    const subtotal = order.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const total = subtotal + order.shippingAmount - order.voucherDiscount;
    const receipt = buildOrderReceiptEmail(
      {
        storeName: branding?.storeName ?? '',
        storeLogoUrl: branding?.logoUrl,
        primaryColor: branding?.primaryColor,
        isTest: process.env.VERCEL_ENV !== 'production',
        orderReference: `#${order.id.slice(0, 8).toUpperCase()}`,
        customerName: order.customer.name,
        paymentMethodLabel: paymentMethodLabel(order.paymentMethod, dictionary),
        shippingMethodLabel: order.shippingMethodName,
        shippingAddress: [
          order.shippingAddress,
          order.shippingWard,
          order.shippingDistrict,
          order.shippingCity,
        ]
          .filter((part) => part.trim().length > 0)
          .join(', '),
        items,
        subtotal,
        shippingAmount: order.shippingAmount,
        voucherDiscount: order.voucherDiscount,
        total,
      },
      dictionary.orderReceipt,
      input.locale,
    );

    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [order.customer.email],
        reply_to: process.env.ORDER_RECEIPT_REPLY_TO?.trim() || 'hello.poprint@gmail.com',
        subject: receipt.subject,
        html: receipt.html,
        text: receipt.text,
      }),
      signal: AbortSignal.timeout(10_000),
    });

    if (!response.ok) {
      const error = (await response.text()).slice(0, 500);
      console.error(
        `Order receipt email failed for order ${order.id}: Resend returned ${response.status}: ${error}`,
      );
    }
  } catch (error) {
    console.error(
      `Order receipt email failed for order ${input.orderId}:`,
      error instanceof Error ? error.message : 'Unknown error',
    );
  }
}
