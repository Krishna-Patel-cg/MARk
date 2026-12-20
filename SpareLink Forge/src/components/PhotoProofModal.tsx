import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { getPartGallery } from '../data/seedData';
import type { PartCategory, ProductPhoto } from '../types';
import { PartImage } from './PartImage';

export interface PhotoInspectorTarget {
  title: string;
  sku: string;
  category: PartCategory;
  supplierName: string;
  photoUrl?: string;
  photoGallery?: ProductPhoto[];
  photoVerified: boolean;
  photoCaption?: string;
  photoBatchCode?: string;
  photoChecklist?: string[];
  dispatchId?: string;
}

interface PhotoProofModalProps {
  target: PhotoInspectorTarget | null;
  onClose: () => void;
  onApproveDispatchPhoto?: (dispatchId: string) => void;
}

export function PhotoProofModal({
  target,
  onClose,
  onApproveDispatchPhoto,
}: PhotoProofModalProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [zoomed, setZoomed] = useState(false);

  const gallery: ProductPhoto[] = target
    ? target.photoGallery && target.photoGallery.length > 0
      ? target.photoGallery
      : getPartGallery(target.category, target.photoUrl)
    : [];

  useEffect(() => {
    setActiveIndex(0);
    setZoomed(false);
  }, [target?.sku]);

  useEffect(() => {
    if (!target) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' && gallery.length > 1) {
        setActiveIndex((i) => (i + 1) % gallery.length);
        setZoomed(false);
      }
      if (e.key === 'ArrowLeft' && gallery.length > 1) {
        setActiveIndex((i) => (i - 1 + gallery.length) % gallery.length);
        setZoomed(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [target, gallery.length, onClose]);

  if (!target) return null;

  const currentPhoto = gallery[activeIndex] ?? gallery[0];
  const checklist = target.photoChecklist ?? [
    'Marking matches SKU',
    'Condition & seal intact',
    'Sealed for dispatch',
  ];

  const goPrev = () => {
    setActiveIndex((i) => (i - 1 + gallery.length) % gallery.length);
    setZoomed(false);
  };

  const goNext = () => {
    setActiveIndex((i) => (i + 1) % gallery.length);
    setZoomed(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-[3px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Product photo gallery for ${target.title}`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-surface-elevated animate-modal-in w-full max-w-2xl rounded-2xl overflow-hidden shadow-2xl shadow-black/80"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#FB923C]/16 px-5 py-3.5">
          <div className="min-w-0">
            <p className="font-mono text-[11px] text-[#FACC15] truncate">
              {target.sku} · {target.photoBatchCode ?? 'SLF-VERIFIED'} · {target.supplierName}
            </p>
            <h2 className="mt-0.5 truncate text-lg font-semibold text-[#FFF7ED]">
              {target.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="tactile-press flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#FB923C]/22 bg-[#120E0C] text-[#D6C7BC] hover:text-[#FFF7ED]"
            aria-label="Close photo inspector"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Main Image Stage with Carousel Arrows */}
        <div className="relative bg-[#0B0908]">
          <div className="relative h-72 sm:h-88 w-full overflow-hidden">
            <PartImage
              key={`${target.sku}-${activeIndex}`}
              src={currentPhoto?.url}
              alt={`${target.title} — ${currentPhoto?.label ?? 'Inspection photo'}`}
              category={target.category}
              className="h-full w-full"
              imgClassName={`transition-transform duration-300 ${
                zoomed ? 'scale-150 cursor-zoom-out' : 'scale-100 cursor-zoom-in'
              }`}
            />

            {/* Top-left angle label & counter */}
            <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-2 rounded-lg border border-[#FB923C]/28 bg-[#0B0908]/82 px-2.5 py-1 font-mono text-[11px] text-[#FFF7ED]">
              <span className="text-[#FACC15]">
                {activeIndex + 1}/{gallery.length}
              </span>
              <span aria-hidden="true" className="text-[#8E7C70]">·</span>
              <span>{currentPhoto?.label}</span>
            </div>

            {/* Prev / Next buttons */}
            {gallery.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="Previous product photo"
                  className="tactile-press absolute left-3 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full border border-[#FB923C]/35 bg-[#0B0908]/80 text-[#FFF7ED] hover:border-[#FB923C] hover:bg-[#1A1412]"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  aria-label="Next product photo"
                  className="tactile-press absolute right-3 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full border border-[#FB923C]/35 bg-[#0B0908]/80 text-[#FFF7ED] hover:border-[#FB923C] hover:bg-[#1A1412]"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </>
            )}

            {/* Zoom button */}
            <button
              type="button"
              onClick={() => setZoomed((z) => !z)}
              className="tactile-press absolute bottom-3 right-3 flex h-9 items-center gap-1.5 rounded-lg border border-[#FB923C]/35 bg-[#0B0908]/85 px-3 text-xs font-medium text-[#FFF7ED] hover:border-[#FB923C]"
            >
              {zoomed ? <ZoomOut className="h-3.5 w-3.5" /> : <ZoomIn className="h-3.5 w-3.5" />}
              {zoomed ? 'Reset' : '1.5×'}
            </button>
          </div>

          {/* Clickable Multi-Image Thumbnail Strip */}
          {gallery.length > 1 && (
            <div className="flex items-center gap-2.5 overflow-x-auto border-t border-[#FB923C]/14 bg-[#120E0C]/95 px-4 py-3">
              {gallery.map((photo, idx) => {
                const active = idx === activeIndex;
                return (
                  <button
                    key={`${photo.url}-${idx}`}
                    type="button"
                    onClick={() => {
                      setActiveIndex(idx);
                      setZoomed(false);
                    }}
                    className={`tactile-press group relative shrink-0 overflow-hidden rounded-lg border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FACC15] ${
                      active
                        ? 'border-[#F97316] ring-1 ring-[#F97316]'
                        : 'border-[#FB923C]/20 opacity-65 hover:opacity-100 hover:border-[#FB923C]/50'
                    }`}
                    aria-label={`View ${photo.label}`}
                  >
                    <PartImage
                      src={photo.url}
                      alt={photo.label}
                      category={target.category}
                      className="h-14 w-20"
                    />
                    <span className="block bg-[#0B0908]/90 px-1.5 py-0.5 text-[10px] font-mono text-[#E6DBD2] truncate max-w-[80px]">
                      {photo.label}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Checklist & Footer */}
        <div className="p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-[#E6DBD2]">{target.photoCaption ?? target.title}</p>
            <span
              className={`inline-flex items-center gap-1.5 font-mono text-xs font-semibold ${
                target.photoVerified ? 'text-[#2DD4BF]' : 'text-[#FACC15]'
              }`}
            >
              <ShieldCheck className="h-4 w-4" />
              {target.photoVerified ? 'Verified' : 'Pending'}
            </span>
          </div>

          <ul className="grid grid-cols-1 sm:grid-cols-3 gap-2 border-t border-[#FB923C]/14 pt-3">
            {checklist.map((item) => (
              <li key={item} className="flex items-center gap-1.5 text-[11px] text-[#C7B8AC]">
                <CheckCircle2
                  className={`h-3.5 w-3.5 shrink-0 ${
                    target.photoVerified ? 'text-[#2DD4BF]' : 'text-[#8E7C70]'
                  }`}
                />
                <span className="truncate">{item}</span>
              </li>
            ))}
          </ul>

          <div className="flex items-center justify-end gap-2.5 border-t border-[#FB923C]/14 pt-3.5">
            <button
              type="button"
              onClick={onClose}
              className="tactile-press h-9 rounded-lg border border-[#FB923C]/24 px-4 text-xs font-medium text-[#D6C7BC] hover:text-[#FFF7ED]"
            >
              Close
            </button>
            {target.dispatchId && !target.photoVerified && onApproveDispatchPhoto && (
              <button
                type="button"
                onClick={() => {
                  onApproveDispatchPhoto(target.dispatchId!);
                  onClose();
                }}
                className="tactile-press flex h-9 items-center gap-1.5 rounded-lg bg-[#2DD4BF] px-4 text-xs font-semibold text-[#0B0908] hover:bg-[#5EEAD4]"
              >
                <ShieldCheck className="h-4 w-4" />
                Approve Photo
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
