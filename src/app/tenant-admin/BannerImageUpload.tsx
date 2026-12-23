"use client";

import { useRef, useState } from "react";
import { showToast } from "@/components/Toast";
import { compressImageInBrowser } from "@/lib/images/client-compress";

// Client-side-only pre-check, mirroring blob-storage.ts's BANNER_MIME_TYPES
// — an early, friendly rejection before spending effort opening the crop
// UI. This is NOT the security boundary: the compressed output still goes
// through the upload route's server-side validation regardless of what
// happens here.
const ACCEPTED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
// 10MB at SELECTION time — the server (blob-storage.ts's
// MAX_BANNER_IMAGE_BYTES) still caps at 4MB, a Vercel Functions platform
// limit that cannot be raised. The gap is closed by compressing the
// CROPPED output client-side (compressImageInBrowser) before it uploads —
// see uploadCroppedBlob below. Compression never re-crops; it only
// resizes/re-encodes within the aspect ratio the crop step already fixed.
const MAX_INPUT_BYTES = 10 * 1024 * 1024;

// Same imperative "upload immediately, hidden field carries the URL"
// pattern as BrandingUploadControls.tsx's logo/favicon uploads — the
// surrounding ActionForm never sees a raw File, only the resulting Blob
// URL, submitted alongside the banner's other fields. Reused for both the
// desktop (required) and mobile (optional) image slots via `variant`/
// `fieldName` — both slots use the same crop ratio; only their output
// width and whether an empty result is valid differ.
//
export function BannerImageUpload({
  fieldName,
  variant,
  initialUrl,
  label,
  helpText,
  required = false,
  removable = false,
}: {
  fieldName: string;
  variant: "desktop" | "mobile";
  initialUrl?: string;
  label: string;
  helpText: string;
  required?: boolean;
  removable?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState(initialUrl ?? "");
  const [optimizing, setOptimizing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function uploadImage(source: Blob) {
    setError(null);
    setOptimizing(true);
    const compressed = await compressImageInBrowser(
      source instanceof File ? source : new File([source], "banner-image", { type: source.type || "image/jpeg" }),
    );
    setOptimizing(false);
    if (!compressed.ok) {
      setError(compressed.error);
      return;
    }

    setUploading(true);
    try {
      const response = await fetch(`/tenant-admin/banners/upload?variant=${variant}`, {
        method: "POST",
        headers: { "Content-Type": compressed.file.type },
        body: compressed.file,
      });
      const result = (await response.json()) as
        | { success: true; data: { url: string } }
        | { success: false; error: string };
      if (!response.ok || !result.success) {
        setError(result.success ? "Tải banner thất bại, vui lòng thử lại." : result.error);
        return;
      }
      setUrl(result.data.url);
      showToast(`Đã tải ${label} — bấm Lưu để áp dụng.`, "success");
    } catch (uploadError) {
      console.error("Banner image upload failed:", uploadError);
      setError("Tải banner thất bại. Kiểm tra kết nối mạng rồi thử lại.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <input type="hidden" name={fieldName} value={url} />
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- deliberate: no image-optimization infra, see ProductList.tsx
        <img
          src={url}
          alt=""
          className="w-full rounded-md border border-border object-contain bg-black"
          style={{ aspectRatio: "16 / 5" }}
        />
      ) : (
        <div
          className="flex w-full items-center justify-center rounded-md border border-dashed border-border text-xs text-muted-foreground"
          style={{ aspectRatio: "16 / 5" }}
        >
          Chưa có ảnh
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading || optimizing}
          className="w-fit rounded-md border border-border px-2.5 py-1.5 text-xs transition-colors hover:bg-surface-muted disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
        >
          {optimizing ? "Đang tối ưu ảnh…" : uploading ? "Đang tải lên…" : url ? "Thay ảnh" : "Tải lên"}
        </button>
        {removable && url && (
          <button
            type="button"
            onClick={() => {
              setUrl("");
              showToast(`Đã bỏ ${label} — bấm Lưu để áp dụng.`, "success");
            }}
            className="w-fit rounded-md border border-border px-2.5 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-surface-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
          >
            Bỏ ảnh
          </button>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (!file) return;
          setError(null);
          if (!ACCEPTED_MIME_TYPES.has(file.type)) {
            setError("Định dạng ảnh không được hỗ trợ. Dùng JPG, PNG hoặc WebP.");
            return;
          }
          if (file.size > MAX_INPUT_BYTES) {
            setError("Ảnh vượt 10MB, vui lòng chọn ảnh nhỏ hơn.");
            return;
          }
          void uploadImage(file);
        }}
      />
      <p className="text-xs text-muted-foreground">{helpText}</p>
      {error && (
        <p role="alert" className="text-xs text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
      {required && !url && <p className="text-xs text-red-600 dark:text-red-400">Chưa chọn ảnh desktop. Cần có ảnh để thêm banner.</p>}
    </div>
  );
}
