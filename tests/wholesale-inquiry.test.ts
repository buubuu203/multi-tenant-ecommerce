import { test } from 'node:test';
import assert from 'node:assert/strict';
import { submitWholesaleInquiryAction } from '../src/app/(buyer)/ban-si/actions';

function makeFormData(overrides: Record<string, string> = {}): FormData {
  const values = {
    storeName: 'Nhà sách Mây',
    address: '12 Nguyễn Huệ, Quận 1, TP. Hồ Chí Minh',
    phone: '0912 345 678',
    email: 'buyer@example.com',
    productInterest: 'Đồ decor và quà lưu niệm',
    ...overrides,
  };
  const formData = new FormData();
  for (const [name, value] of Object.entries(values)) {
    formData.set(name, value);
  }
  return formData;
}

function restoreEnvironmentVariable(name: string, value: string | undefined) {
  if (value === undefined) {
    delete process.env[name];
  } else {
    process.env[name] = value;
  }
}

test('wholesale inquiry validates contact details before calling the email provider', async () => {
  const originalFetch = globalThis.fetch;
  let fetchCalled = false;
  globalThis.fetch = async () => {
    fetchCalled = true;
    return new Response(null, { status: 200 });
  };

  try {
    const result = await submitWholesaleInquiryAction(
      null,
      makeFormData({ email: 'not-an-email' }),
    );

    assert.deepEqual(result, {
      success: false,
      error: 'Vui lòng kiểm tra lại địa chỉ email.',
    });
    assert.equal(fetchCalled, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('wholesale inquiry uses the configured Resend sender and routes to PoPrint', async () => {
  const originalFetch = globalThis.fetch;
  const originalApiKey = process.env.RESEND_API_KEY;
  const originalFrom = process.env.ORDER_RECEIPT_FROM;
  const capturedRequest: {
    url?: string;
    body?: Record<string, unknown>;
  } = {};
  process.env.RESEND_API_KEY = 'test-key';
  process.env.ORDER_RECEIPT_FROM = 'PoPrint <don-hang@mail.poprint.store>';
  globalThis.fetch = async (input, init) => {
    capturedRequest.url = String(input);
    capturedRequest.body = JSON.parse(String(init?.body)) as Record<string, unknown>;
    return new Response(null, { status: 200 });
  };

  try {
    const result = await submitWholesaleInquiryAction(null, makeFormData());

    assert.deepEqual(result, { success: true, data: undefined });
    assert.equal(capturedRequest.url, 'https://api.resend.com/emails');
    assert.deepEqual(capturedRequest.body?.to, ['hello.poprint@gmail.com']);
    assert.equal(capturedRequest.body?.reply_to, 'buyer@example.com');
    assert.match(String(capturedRequest.body?.text), /Nhà sách Mây/);
    assert.match(String(capturedRequest.body?.text), /Đồ decor và quà lưu niệm/);
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnvironmentVariable('RESEND_API_KEY', originalApiKey);
    restoreEnvironmentVariable('ORDER_RECEIPT_FROM', originalFrom);
  }
});

test('wholesale inquiry reports provider failures instead of claiming success', async () => {
  const originalFetch = globalThis.fetch;
  const originalError = console.error;
  const originalApiKey = process.env.RESEND_API_KEY;
  const originalFrom = process.env.ORDER_RECEIPT_FROM;
  let errorLogged = false;
  process.env.RESEND_API_KEY = 'test-key';
  process.env.ORDER_RECEIPT_FROM = 'PoPrint <don-hang@mail.poprint.store>';
  globalThis.fetch = async () => new Response('provider rejected request', { status: 500 });
  console.error = () => {
    errorLogged = true;
  };

  try {
    const result = await submitWholesaleInquiryAction(null, makeFormData());

    assert.deepEqual(result, {
      success: false,
      error: 'Chưa gửi được yêu cầu. Bạn có thể liên hệ trực tiếp hello.poprint@gmail.com.',
    });
    assert.equal(errorLogged, true);
  } finally {
    globalThis.fetch = originalFetch;
    console.error = originalError;
    restoreEnvironmentVariable('RESEND_API_KEY', originalApiKey);
    restoreEnvironmentVariable('ORDER_RECEIPT_FROM', originalFrom);
  }
});

test('wholesale page presents all seven steps and no detailed monetary amounts', async () => {
  const { readFileSync } = await import('node:fs');
  const { resolve } = await import('node:path');
  const page = readFileSync(
    resolve(process.cwd(), 'src/app/(buyer)/ban-si/page.tsx'),
    'utf8',
  ).replace(/\s+/g, ' ');
  const diagram = readFileSync(resolve(process.cwd(), 'public/wholesale-process.svg'), 'utf8');

  for (const step of [
    'Chào hàng',
    'Xem mẫu',
    'Chốt đơn',
    'Sản xuất',
    'Giao nhận',
    'Thanh toán',
    'Chăm sóc sau bán',
  ]) {
    assert.match(page, new RegExp(`title: '${step}'`));
  }
  assert.match(page, /tối thiểu 2 sản phẩm\/mẫu/);
  assert.match(page, /tối đa 7 ngày/);
  assert.match(page, /1–3 ngày/);
  assert.doesNotMatch(page, /(?:₫|VNĐ|VND)\s*\d|\d[\d,.]*\s*(?:₫|VNĐ|VND)/i);
  assert.match(page, /gửi đơn vị vận chuyển đến tỉnh khác/i);
  assert.match(diagram, /Chăm sóc sau bán/);
  assert.doesNotMatch(diagram, /COD|công nợ|Đổi hàng lỗi|@import|https:\/\//i);
});
