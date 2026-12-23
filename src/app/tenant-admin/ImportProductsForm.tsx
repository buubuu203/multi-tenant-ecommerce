'use client';

import { useId, useRef, useState } from 'react';
import type { ActionResult } from '@/lib/action-result';
import type { ImportOutcomeView, ImportPreview, PreviewRow } from '@/lib/product-csv-preview-types';
import { PREVIEW_DISPLAY_LIMIT } from '@/lib/product-csv-preview-types';
import { useDictionary } from '@/lib/i18n/use-dictionary';

/**
 * Four-step CSV import — board 30.
 *
 * The underlying flow is unchanged from before this pass (validate first,
 * confirm second — see the two function doc comments below for why): this
 * only adds a visual step indicator over the same state machine, and
 * changes WHAT the "Kiểm tra" step shows: every blocking error listed at
 * once (not behind a collapsed disclosure), split into Dòng/Cột/Lý do và
 * cách sửa, "chưa ghi gì vào hệ thống" stated plainly, and the Nhập button
 * disabled whenever any row blocks.
 *
 * Step A sends the file to a read-only server action that parses,
 * validates and classifies it without writing anything. Step B sends the
 * SAME FILE AGAIN to the unchanged import action.
 *
 * Why re-upload rather than hand the preview back to the server: the
 * preview object lives in the browser and is therefore untrusted. Nothing
 * in it is authority — not the counts, not the classifications. The import
 * re-reads and re-validates every row from the file itself. The only thing
 * carried across is the previewed file's fingerprint, which the server
 * recomputes purely to detect that the file changed in between.
 */

type Phase =
  | { kind: 'idle' }
  | { kind: 'selected' }
  | { kind: 'previewing' }
  | { kind: 'previewFailed'; error: string }
  | { kind: 'previewReady'; preview: ImportPreview }
  | { kind: 'importing'; preview: ImportPreview }
  | { kind: 'imported'; summary: ImportOutcomeView }
  | { kind: 'importFailed'; preview: ImportPreview; error: string };

const ACTION_LABEL: Record<PreviewRow['action'], string> = {
  create: 'Tạo mới',
  update: 'Cập nhật',
  unchanged: 'Không đổi',
  conflict: 'Xung đột — chặn nhập',
  duplicate: 'Trùng sản phẩm — chặn nhập',
  invalid: 'Không hợp lệ — chặn nhập',
};

// Word + shape, never colour alone.
const ACTION_STYLE: Record<PreviewRow['action'], string> = {
  create:
    'border-green-300 bg-green-50 text-green-800 dark:border-green-800 dark:bg-green-950 dark:text-green-400',
  update:
    'border-blue-300 bg-blue-50 text-blue-800 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-300',
  unchanged: 'border-border bg-surface-muted text-muted-foreground',
  conflict:
    'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-400',
  duplicate:
    'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-400',
  invalid:
    'border-red-300 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-400',
};

/**
 * A sample file matching board 30's own note ("mẫu CSV là một phần của
 * sản phẩm — ví dụ 1 sản phẩm đơn và 1 sản phẩm 2 biến thể"): one simple
 * product (no product_key) and one two-variant product (shared
 * product_key, differing option_name/option_value) — real columns from
 * product-csv-contract.ts's V2 header, same shape as
 * docs/catalog-csv-import.md's own example.
 */
const SAMPLE_CSV = [
  'sku,name,price,weight_grams,status,product_key,option_name,option_value,option2_name,option2_value,on_hand,inventory_mode',
  'PP-WALL-W,Giá treo tường 3D,180000,320,active,,,,,,20,set_on_hand',
  'PP-FRAME-M,Khung ảnh in 3D,220000,250,active,FRAME-1,Size,M,,,15,set_on_hand',
  'PP-FRAME-L,Khung ảnh in 3D,220000,280,active,FRAME-1,Size,L,,,10,set_on_hand',
].join('\n');

function downloadSampleCsv() {
  const blob = new Blob([SAMPLE_CSV], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'mau-nhap-san-pham.csv';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * A best-effort DISPLAY hint only — board 30 asks the error table to show
 * "Cột" (column) separately from "Lý do và cách sửa" (reason), but the
 * validator (product-csv-contract.ts) reports a single prose message, not
 * a structured column name, and adding one there would be a business-logic
 * change, not a UI one. This just reads the column names the message
 * ALREADY names in prose (every real message does — "SKU đã tồn tại",
 * "Tên sản phẩm đã có", …), so nothing here is invented or authoritative.
 */
function guessColumn(row: PreviewRow): string {
  const text = `${row.message ?? ''} ${row.changes.map((c) => c.field).join(' ')}`.toLowerCase();
  if (text.includes('sku')) return 'sku';
  if (text.includes('tên') || text.includes('name')) return 'name';
  if (text.includes('giảm giá') || text.includes('discount')) return 'discount';
  if (text.includes('giá') || text.includes('price')) return 'price';
  if (text.includes('trọng lượng') || text.includes('weight')) return 'weight_grams';
  if (text.includes('tùy chọn') || text.includes('option')) return 'option_name';
  if (text.includes('product_key')) return 'product_key';
  return '—';
}

function confirmLabel(preview: ImportPreview): string {
  const { create, update } = preview.counts;
  if (create > 0 && update > 0) return `Nhập ${create} mới và cập nhật ${update}`;
  if (update > 0) return `Áp dụng ${update} cập nhật`;
  return `Nhập ${create} sản phẩm`;
}

const STEPS = ['Tải file mẫu', 'Chọn file', 'Kiểm tra', 'Xác nhận'] as const;

function currentStepIndex(phase: Phase): number {
  switch (phase.kind) {
    case 'idle':
      return 0;
    case 'selected':
      return 1;
    case 'previewing':
    case 'previewFailed':
    case 'previewReady':
      return 2;
    case 'importing':
    case 'imported':
    case 'importFailed':
      return 3;
  }
}

function StepIndicator({ phase }: { phase: Phase }) {
  const active = currentStepIndex(phase);
  return (
    <ol className="flex flex-wrap gap-3" aria-label="Các bước nhập CSV">
      {STEPS.map((label, index) => (
        <li key={label} className="flex items-center gap-2 text-xs">
          <span
            aria-current={index === active ? 'step' : undefined}
            className={`flex size-6 shrink-0 items-center justify-center rounded-full font-semibold ${
              index <= active
                ? 'bg-foreground text-background'
                : 'border border-border text-muted-foreground'
            }`}
          >
            {index + 1}
          </span>
          <span className={index === active ? 'font-medium' : 'text-muted-foreground'}>{label}</span>
        </li>
      ))}
    </ol>
  );
}

export function ImportProductsForm({
  previewAction,
  importAction,
}: {
  previewAction: (
    prevState: ActionResult<ImportPreview> | null,
    formData: FormData,
  ) => Promise<ActionResult<ImportPreview>>;
  importAction: (
    prevState: ActionResult<ImportOutcomeView> | null,
    formData: FormData,
  ) => Promise<ActionResult<ImportOutcomeView>>;
}) {
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const [file, setFile] = useState<File | null>(null);
  const dict = useDictionary();
  const inputRef = useRef<HTMLInputElement>(null);
  const summaryId = useId();
  const tableId = useId();

  const busy = phase.kind === 'previewing' || phase.kind === 'importing';

  function reset() {
    setFile(null);
    setPhase({ kind: 'idle' });
    if (inputRef.current) inputRef.current.value = '';
  }

  async function runPreview() {
    if (!file) return;
    setPhase({ kind: 'previewing' });
    const data = new FormData();
    data.set('file', file);
    const result = await previewAction(null, data);
    if (!result.success) {
      setPhase({ kind: 'previewFailed', error: result.error });
      return;
    }
    setPhase({ kind: 'previewReady', preview: result.data });
  }

  async function runImport(preview: ImportPreview) {
    if (!file) return;
    setPhase({ kind: 'importing', preview });
    const data = new FormData();
    // The file itself, again — the server re-validates from these bytes.
    data.set('file', file);
    // Integrity only: lets the server reject a file swapped after preview.
    data.set('previewFingerprint', preview.fingerprint);
    const result = await importAction(null, data);
    if (!result.success) {
      setPhase({ kind: 'importFailed', preview, error: result.error });
      return;
    }
    setPhase({ kind: 'imported', summary: result.data });
  }

  const preview =
    phase.kind === 'previewReady' || phase.kind === 'importing' || phase.kind === 'importFailed'
      ? phase.preview
      : null;
  const blockingCount = preview
    ? preview.counts.invalid + preview.counts.conflict + preview.counts.duplicate
    : 0;

  return (
    <div className="flex flex-col gap-4">
      <StepIndicator phase={phase} />

      {/* Steps 1+2 — board 30 shows the sample download and the file
          picker on the same screen; the step indicator above is what
          actually advances. */}
      {phase.kind !== 'imported' && (
        <div className="flex flex-col gap-2">
          <div className="flex flex-col gap-2 rounded-lg border border-dashed border-border p-4 text-sm">
            <p className="font-medium">Kéo file CSV vào đây hoặc chọn từ máy</p>
            <p className="text-xs text-muted-foreground">
              Tối đa 1 MB · 500 dòng · tên cột đúng theo file mẫu
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={downloadSampleCsv}
                className="w-fit rounded-md border border-border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-surface-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
              >
                Tải file mẫu
              </button>
              <label
                className="w-fit cursor-pointer rounded-md border border-border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-surface-muted"
                htmlFor={`${summaryId}-file`}
              >
                Chọn file CSV
                <input
                  id={`${summaryId}-file`}
                  ref={inputRef}
                  type="file"
                  accept=".csv,text/csv"
                  disabled={busy}
                  className="sr-only"
                  onChange={(event) => {
                    const chosen = event.target.files?.[0] ?? null;
                    setFile(chosen);
                    setPhase(chosen ? { kind: 'selected' } : { kind: 'idle' });
                  }}
                />
              </label>
              {file && <span className="text-xs text-muted-foreground">{file.name}</span>}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg bg-surface-muted p-3 text-xs">
              <p className="font-semibold">Một sản phẩm</p>
              <p className="mt-1 text-muted-foreground">
                Mỗi dòng một sản phẩm. Có SKU thì cập nhật, chưa có thì tạo mới.
              </p>
            </div>
            <div className="rounded-lg bg-surface-muted p-3 text-xs">
              <p className="font-semibold">Nhiều biến thể (Shopee / TikTok)</p>
              <p className="mt-1 text-muted-foreground">
                Các dòng cùng <code className="font-mono">product_key</code> gộp thành một sản phẩm;
                mỗi dòng một biến thể qua <code className="font-mono">option_name/option_value</code>.
                Thêm trục thứ hai bằng <code className="font-mono">option2_*</code>.{' '}
                <strong>
                  Chỉ tạo sản phẩm mới — không thêm biến thể vào sản phẩm đã có sẵn.
                </strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void runPreview()}
              disabled={!file || busy}
              className="w-fit rounded-md border border-border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-surface-muted disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
            >
              {phase.kind === 'previewing' ? 'Đang kiểm tra…' : 'Kiểm tra file'}
            </button>
            {file && (
              <button
                type="button"
                onClick={reset}
                disabled={busy}
                className="w-fit rounded-md px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
              >
                Chọn file khác
              </button>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            Chưa ghi gì vào hệ thống cho tới khi bạn xác nhận. Kiểm tra chỉ xác thực file.
          </p>
          <p className="text-xs text-muted-foreground">{dict.products.weightImportHint}</p>
        </div>
      )}

      {phase.kind === 'previewing' && (
        <p role="status" className="text-sm text-muted-foreground">
          Đang kiểm tra file…
        </p>
      )}

      {phase.kind === 'previewFailed' && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {phase.error}
        </p>
      )}

      {preview && (
        <section
          aria-labelledby={summaryId}
          className="flex flex-col gap-3 border-t border-border pt-3"
        >
          <h4 id={summaryId} className="text-sm font-semibold tracking-tight">
            Kết quả kiểm tra · chưa ghi gì vào hệ thống
          </h4>

          <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs sm:grid-cols-5">
            <div>
              <dt className="text-muted-foreground">Dòng trong file</dt>
              <dd className="font-medium tabular-nums">{preview.totalRows}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Tạo mới</dt>
              <dd className="font-medium tabular-nums">{preview.counts.create}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Cập nhật</dt>
              <dd className="font-medium tabular-nums">{preview.counts.update}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Không đổi</dt>
              <dd className="font-medium tabular-nums">{preview.counts.unchanged}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Lỗi · chặn nhập</dt>
              <dd className="font-medium tabular-nums text-red-600 dark:text-red-400">
                {blockingCount}
              </dd>
            </div>
          </dl>

          {/* The import has no update path, so saying so is more honest than
              rendering two permanently-zero counters. */}
          <p className="text-xs text-muted-foreground">
            {preview.format === 'v1-minimal'
              ? 'File này dùng định dạng đơn giản name,price,weight_grams, không có SKU nên chỉ tạo được sản phẩm mới.'
              : 'Các dòng được khớp với sản phẩm hiện có qua SKU. SKU mới sẽ tạo; SKU đã có sẽ cập nhật. Các dòng chung product_key gộp thành một sản phẩm nhiều biến thể — xem hướng dẫn nhập CSV.'}
            {preview.inventoryChanges > 0
              ? ` Có ${preview.inventoryChanges} thay đổi tồn kho.`
              : ''}
          </p>

          <p className="text-xs text-muted-foreground">
            Nhập theo kiểu tất cả hoặc không gì cả: cả file nằm trong một giao dịch, một dòng lỗi là
            không có gì được ghi.
          </p>

          {blockingCount > 0 && (
            <div className="flex flex-col gap-2">
              <p role="alert" className="text-xs text-red-700 dark:text-red-400">
                Còn {blockingCount} dòng lỗi nên cả file đang bị chặn. Liệt kê toàn bộ bên dưới — sửa
                xong hết mới nhập được.
              </p>
              {/* Board 30: every blocking error listed AT ONCE, not behind a
                  disclosure — this is exactly the moment an operator needs
                  to see everything without a click. */}
              <div className="overflow-x-auto rounded-md border border-red-300 dark:border-red-900">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-red-300 bg-red-50 dark:border-red-900 dark:bg-red-950">
                      <th scope="col" className="py-1.5 pr-2 pl-2 font-medium">
                        Dòng
                      </th>
                      <th scope="col" className="py-1.5 pr-2 font-medium">
                        Cột
                      </th>
                      <th scope="col" className="py-1.5 pr-2 font-medium">
                        Lý do và cách sửa
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.rows
                      .filter((row) => ['conflict', 'duplicate', 'invalid'].includes(row.action))
                      .map((row) => (
                        <tr key={row.rowNumber} className="border-b border-border last:border-0">
                          <td className="py-1.5 pr-2 pl-2 align-top tabular-nums">{row.rowNumber}</td>
                          <td className="py-1.5 pr-2 align-top font-mono">{guessColumn(row)}</td>
                          <td className="py-1.5 pr-2 align-top break-words text-muted-foreground">
                            {row.message ?? ACTION_LABEL[row.action]}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <details className="group rounded-md border border-border">
            <summary className="cursor-pointer list-none px-3 py-2 text-xs font-medium marker:content-none">
              <span className="inline-flex items-center gap-1.5">
                <span className="text-muted-foreground transition-transform group-open:rotate-90">
                  ›
                </span>
                Chi tiết từng dòng
              </span>
            </summary>
            <div id={tableId} className="overflow-x-auto px-3 pb-3">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border">
                    <th scope="col" className="py-1.5 pr-2 font-medium">
                      Dòng
                    </th>
                    <th scope="col" className="py-1.5 pr-2 font-medium">
                      Tên
                    </th>
                    <th scope="col" className="py-1.5 pr-2 font-medium">
                      SKU
                    </th>
                    <th scope="col" className="py-1.5 pr-2 font-medium">
                      Thao tác
                    </th>
                    <th scope="col" className="py-1.5 font-medium">
                      Ghi chú
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {preview.rows.map((row) => (
                    <tr key={row.rowNumber} className="border-b border-border last:border-0">
                      <td className="py-1.5 pr-2 align-top tabular-nums">{row.rowNumber}</td>
                      <td className="py-1.5 pr-2 align-top break-words">{row.name || '—'}</td>
                      <td className="py-1.5 pr-2 align-top break-all">{row.sku ?? '—'}</td>
                      <td className="py-1.5 pr-2 align-top">
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 font-medium whitespace-nowrap ${ACTION_STYLE[row.action]}`}
                        >
                          {ACTION_LABEL[row.action]}
                        </span>
                      </td>
                      <td className="py-1.5 align-top break-words text-muted-foreground">
                        {row.changes.length > 0
                          ? row.changes.map((c) => `${c.field}: ${c.from} → ${c.to}`).join('; ')
                          : (row.message ?? '—')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {preview.truncated && (
                <p className="mt-2 text-xs text-muted-foreground">
                  Hiện {PREVIEW_DISPLAY_LIMIT} dòng đầu trên tổng {preview.totalRows}. Các số đếm ở
                  trên đã tính đủ mọi dòng.
                </p>
              )}
            </div>
          </details>

          {!preview.importable ? (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              Không có dòng nào trong file này nhập được. Sửa các lỗi ở trên rồi kiểm tra lại.
            </p>
          ) : (
            <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
              <button
                type="button"
                onClick={() => void runImport(preview)}
                disabled={busy}
                className="w-fit rounded-md bg-foreground px-3.5 py-1.5 text-sm font-medium text-background transition-opacity hover:opacity-90 disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
              >
                {phase.kind === 'importing' ? 'Đang nhập…' : confirmLabel(preview)}
              </button>
              <button
                type="button"
                onClick={reset}
                disabled={busy}
                className="w-fit rounded-md border border-border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-surface-muted disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
              >
                Chọn file khác
              </button>
            </div>
          )}
        </section>
      )}

      {phase.kind === 'importing' && (
        <p role="status" className="text-sm text-muted-foreground">
          Đang nhập…
        </p>
      )}

      {phase.kind === 'importFailed' && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {phase.error}
        </p>
      )}

      {phase.kind === 'imported' && (
        <div role="status" className="flex flex-col gap-2 border-t border-border pt-3 text-sm">
          <p>
            Đã nhập thành công: {phase.summary.created} tạo mới, {phase.summary.updated} cập nhật,{' '}
            {phase.summary.unchanged} không đổi
            {phase.summary.inventoryChanged > 0
              ? `, ${phase.summary.inventoryChanged} thay đổi tồn kho`
              : ''}
            .
          </p>

          <button
            type="button"
            onClick={reset}
            className="w-fit rounded-md border border-border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-surface-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
          >
            Nhập file khác
          </button>
        </div>
      )}
    </div>
  );
}
