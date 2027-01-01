'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { TenantProductMedia } from './get-tenant-products';
import { Icon } from './Icon';
import { useDictionary } from '@/lib/i18n/use-dictionary';

export function ImageLightbox({
  media,
  initialIndex,
  onClose,
}: {
  media: TenantProductMedia[];
  initialIndex: number;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(initialIndex);
  const [scale, setScale] = useState(1);
  const [translate, setTranslate] = useState({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);
  const lastPinchDist = useRef<number | null>(null);
  const lastTouchCenter = useRef<{ x: number; y: number } | null>(null);
  const dict = useDictionary();
  const labels = dict.lightbox as Record<string, string>;

  const current = media[index];
  const imageOnly = media.filter((m) => m.type === 'image');
  const imageIndex = imageOnly.findIndex((m) => m.id === current?.id);

  const resetZoom = useCallback(() => {
    setScale(1);
    setTranslate({ x: 0, y: 0 });
  }, []);

  const go = useCallback(
    (delta: number) => {
      const nextIdx = imageOnly.findIndex(
        (_, i) => i === (imageIndex + delta + imageOnly.length) % imageOnly.length,
      );
      const globalIdx = media.findIndex((m) => m.id === imageOnly[nextIdx]?.id);
      if (globalIdx >= 0) {
        setIndex(globalIdx);
        resetZoom();
      }
    },
    [imageIndex, imageOnly, media, resetZoom],
  );

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') go(-1);
      if (e.key === 'ArrowRight') go(1);
    }
    document.addEventListener('keydown', handleKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.body.style.overflow = '';
    };
  }, [onClose, go]);

  function handleTouchStart(e: React.TouchEvent) {
    if (e.touches.length === 2) {
      const dx = e.touches[1].clientX - e.touches[0].clientX;
      const dy = e.touches[1].clientY - e.touches[0].clientY;
      lastPinchDist.current = Math.hypot(dx, dy);
      lastTouchCenter.current = {
        x: (e.touches[0].clientX + e.touches[1].clientX) / 2,
        y: (e.touches[0].clientY + e.touches[1].clientY) / 2,
      };
    }
  }

  function handleTouchMove(e: React.TouchEvent) {
    if (e.touches.length === 2 && lastPinchDist.current != null) {
      e.preventDefault();
      const dx = e.touches[1].clientX - e.touches[0].clientX;
      const dy = e.touches[1].clientY - e.touches[0].clientY;
      const dist = Math.hypot(dx, dy);
      const ratio = dist / lastPinchDist.current;
      setScale((s) => Math.min(5, Math.max(1, s * ratio)));
      lastPinchDist.current = dist;

      const center = {
        x: (e.touches[0].clientX + e.touches[1].clientX) / 2,
        y: (e.touches[0].clientY + e.touches[1].clientY) / 2,
      };
      if (lastTouchCenter.current) {
        setTranslate((t) => ({
          x: t.x + center.x - lastTouchCenter.current!.x,
          y: t.y + center.y - lastTouchCenter.current!.y,
        }));
      }
      lastTouchCenter.current = center;
    } else if (e.touches.length === 1 && scale > 1) {
      e.preventDefault();
    }
  }

  function handleTouchEnd() {
    lastPinchDist.current = null;
    lastTouchCenter.current = null;
    if (scale <= 1.05) resetZoom();
  }

  function handleDoubleClick() {
    if (scale > 1) {
      resetZoom();
    } else {
      setScale(2.5);
    }
  }

  if (!current || current.type !== 'image') return null;

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-50 flex flex-col"
      style={{ background: 'rgba(0,0,0,0.92)', touchAction: 'none' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex items-center justify-between p-3" style={{ color: '#fff' }}>
        <span className="text-sm font-medium">
          {imageIndex + 1} / {imageOnly.length}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setScale((s) => Math.min(5, s + 0.5))}
            className="flex size-10 items-center justify-center rounded-full transition-colors hover:bg-white/10"
            aria-label={labels.zoomIn}
          >
            <Icon name="plus" size={18} style={{ color: '#fff' }} />
          </button>
          <button
            type="button"
            onClick={() => {
              setScale((s) => Math.max(1, s - 0.5));
              if (scale <= 1.5) resetZoom();
            }}
            className="flex size-10 items-center justify-center rounded-full transition-colors hover:bg-white/10"
            aria-label={labels.zoomOut}
          >
            −
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex size-10 items-center justify-center rounded-full transition-colors hover:bg-white/10"
            aria-label={labels.close}
          >
            <Icon name="x" size={18} style={{ color: '#fff' }} />
          </button>
        </div>
      </div>

      <div
        className="relative flex flex-1 items-center justify-center overflow-hidden"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onDoubleClick={handleDoubleClick}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        {imageOnly.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              className="absolute left-3 z-10 flex size-11 items-center justify-center rounded-full transition-colors hover:bg-white/10"
              style={{ color: '#fff' }}
            >
              <Icon name="chevron" size={20} style={{ transform: 'rotate(180deg)' }} />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              className="absolute right-3 z-10 flex size-11 items-center justify-center rounded-full transition-colors hover:bg-white/10"
              style={{ color: '#fff' }}
            >
              <Icon name="chevron" size={20} />
            </button>
          </>
        )}
        {/* eslint-disable-next-line @next/next/no-img-element -- deliberate: lightbox zoom needs native img */}
        <img
          src={current.url}
          alt=""
          draggable={false}
          className="max-h-full max-w-full select-none object-contain"
          style={{
            transform: `translate(${translate.x}px, ${translate.y}px) scale(${scale})`,
            transition: scale === 1 ? 'transform 200ms ease' : 'none',
            cursor: scale > 1 ? 'grab' : 'zoom-in',
          }}
        />
      </div>

      {scale <= 1 && (
        <p className="pb-4 text-center text-xs" style={{ color: 'rgba(255,255,255,0.5)' }}>
          {labels.pinchToZoom}
        </p>
      )}
    </div>
  );
}
