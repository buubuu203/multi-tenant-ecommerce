'use server';

import type { ActionResult } from '@/lib/action-result';
import { isValidVietnamesePhone } from '@/lib/validation/phone';

const INQUIRY_INBOX = 'hello.poprint@gmail.com';
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function submitWholesaleInquiryAction(
  _previousState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const readText = (name: string) => {
    const value = formData.get(name);
    return typeof value === 'string' ? value.trim() : '';
  };

  if (readText('website')) {
    return { success: false, error: 'Không thể gửi biểu mẫu. Vui lòng kiểm tra và thử lại.' };
  }

  const storeName = readText('storeName');
  const address = readText('address');
  const phone = readText('phone');
  const email = readText('email');
  const productInterest = readText('productInterest');
  const note = readText('note');
  const combinedInterest = [productInterest, note].filter(Boolean).join('. ');

  if (!storeName || !address || !phone || !email || !combinedInterest) {
    return { success: false, error: 'Vui lòng điền đầy đủ các thông tin bắt buộc.' };
  }
  if (
    storeName.length > 120 ||
    address.length > 300 ||
    phone.length > 32 ||
    email.length > 254 ||
    combinedInterest.length > 1000
  ) {
    return { success: false, error: 'Một số thông tin vượt quá độ dài cho phép.' };
  }
  if (!EMAIL_PATTERN.test(email)) {
    return { success: false, error: 'Vui lòng kiểm tra lại địa chỉ email.' };
  }

  const normalizedPhone = phone.replace(/[\s().-]/g, '');
  if (!isValidVietnamesePhone(normalizedPhone)) {
    return { success: false, error: 'Vui lòng kiểm tra lại số điện thoại.' };
  }

  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.ORDER_RECEIPT_FROM?.trim();
  if (!apiKey || !from) {
    console.error(
      'Wholesale inquiry email skipped: configure RESEND_API_KEY and ORDER_RECEIPT_FROM.',
    );
    return {
      success: false,
      error: `Chưa gửi được yêu cầu. Bạn có thể liên hệ trực tiếp ${INQUIRY_INBOX}.`,
    };
  }

  const text = [
    'Yêu cầu hợp tác bán sỉ mới',
    '',
    `Tên cửa hàng: ${storeName}`,
    `Địa chỉ: ${address}`,
    `Số điện thoại: ${phone}`,
    `Email: ${email}`,
    `Loại sản phẩm quan tâm: ${combinedInterest}`,
  ].join('\n');

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [INQUIRY_INBOX],
        reply_to: email,
        subject: 'Yêu cầu hợp tác bán sỉ mới — PoPrint',
        text,
      }),
      signal: AbortSignal.timeout(10_000),
    });

    if (!response.ok) {
      const details = (await response.text()).slice(0, 500);
      console.error(
        `Wholesale inquiry email failed: Resend returned ${response.status}: ${details}`,
      );
      return {
        success: false,
        error: `Chưa gửi được yêu cầu. Bạn có thể liên hệ trực tiếp ${INQUIRY_INBOX}.`,
      };
    }

    return { success: true, data: undefined };
  } catch (error) {
    console.error(
      'Wholesale inquiry email failed:',
      error instanceof Error ? error.message : 'Unknown error',
    );
    return {
      success: false,
      error: `Chưa gửi được yêu cầu. Bạn có thể liên hệ trực tiếp ${INQUIRY_INBOX}.`,
    };
  }
}
