import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getDictionary } from '../src/lib/i18n';
import { buildOrderReceiptEmail } from '../src/lib/notifications/order-receipt';

const receipt = {
  storeName: 'PoPrint <Store>',
  orderReference: '#1234ABCD',
  customerName: 'A & B',
  paymentMethodLabel: 'Thanh toán khi nhận hàng',
  shippingMethodLabel: 'Giao hàng tiêu chuẩn',
  shippingAddress: '1 Main St, Phường 1, TP. Hồ Chí Minh',
  items: [
    {
      productName: 'Cable clip <small>',
      variantLabel: 'Đen & trắng',
      quantity: 2,
      unitPrice: 19_000,
      lineTotal: 38_000,
    },
  ],
  subtotal: 38_000,
  shippingAmount: 20_000,
  voucherDiscount: 5_000,
  total: 53_000,
};

test('Vietnamese receipt contains the order summary and is not presented as a VAT invoice', async () => {
  const dictionary = await getDictionary('vi');
  const email = buildOrderReceiptEmail(receipt, dictionary.orderReceipt, 'vi');

  assert.match(email.subject, /#1234ABCD/);
  assert.match(email.html, /38\.000 ₫/);
  assert.match(email.html, /20\.000 ₫/);
  assert.match(email.html, /5\.000 ₫/);
  assert.match(email.html, /53\.000 ₫/);
  assert.match(email.html, /không phải hóa đơn VAT/);
  assert.match(email.html, /Cable clip &lt;small&gt;/);
  assert.match(email.html, /PoPrint &lt;Store&gt;/);
  assert.doesNotMatch(email.html, /Cable clip <small>/);
});

test('English receipt is localized and includes estimated-shipping and pending-status language', async () => {
  const dictionary = await getDictionary('en');
  const email = buildOrderReceiptEmail(
    { ...receipt, paymentMethodLabel: 'Cash on delivery' },
    dictionary.orderReceipt,
    'en',
  );

  assert.match(email.subject, /Order #1234ABCD confirmed/);
  assert.match(email.text, /Pending processing/);
  assert.match(email.text, /Estimated shipping/);
  assert.match(email.text, /carrier's actual fee may differ/);
  assert.match(email.text, /not a VAT invoice/);
  assert.match(email.text, /Cash on delivery/);
  assert.doesNotMatch(email.subject, /^\[TEST\]/);
  assert.doesNotMatch(email.html, /\[TEST\]/);
});

test('receipt HTML uses the tenant logo and a validated brand color', async () => {
  const dictionary = await getDictionary('vi');
  const email = buildOrderReceiptEmail(
    {
      ...receipt,
      storeLogoUrl: 'https://cdn.example.com/logo.png?width=52&fit=cover',
      primaryColor: '#5c2d91',
    },
    dictionary.orderReceipt,
    'vi',
  );

  assert.match(email.html, /src="https:\/\/cdn\.example\.com\/logo\.png\?width=52&amp;fit=cover"/);
  assert.match(email.html, /alt="PoPrint &lt;Store&gt;"/);
  assert.match(email.html, /background:#5c2d91/);
});

test('test receipt emails are marked in the subject, HTML, and plain text', async () => {
  const dictionary = await getDictionary('en');
  const email = buildOrderReceiptEmail({ ...receipt, isTest: true }, dictionary.orderReceipt, 'en');

  assert.match(email.subject, /^\[TEST\]/);
  assert.match(
    email.html,
    /\[TEST\] Sent from a test environment to the email address on the order\./,
  );
  assert.match(
    email.text,
    /^\[TEST\] Sent from a test environment to the email address on the order\./,
  );
});

test('receipt omits non-HTTPS logos and falls back from invalid brand colors', async () => {
  const dictionary = await getDictionary('vi');
  const email = buildOrderReceiptEmail(
    { ...receipt, storeLogoUrl: 'http://cdn.example.com/logo.png', primaryColor: 'red' },
    dictionary.orderReceipt,
    'vi',
  );

  assert.doesNotMatch(email.html, /cdn\.example\.com\/logo\.png/);
  assert.match(email.html, /background:#202124/);
});
