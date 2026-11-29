// Shared by the Catalog and Orders sections (both display VND prices).
export function formatVnd(price: number): string {
  return `${price.toLocaleString("vi-VN")} ₫`;
}

// Shared by the orders list and the order detail view.
export function formatOrderDateTime(value: Date): string {
  return new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(value);
}
