import { Images, Lock } from 'lucide-react';
import { getPartGallery } from '../data/seedData';
import type { SparePart } from '../types';
import { formatInr } from '../utils/format';
import { PartImage } from './PartImage';

interface MatchPartCardProps {
  part: SparePart;
  confidence?: number;
  reason?: string;
  onLockPart: (part: SparePart) => void;
  onInspectPhoto?: (part: SparePart) => void;
  compact?: boolean;
}

export function MatchPartCard({
  part,
  confidence,
  reason,
  onLockPart,
  onInspectPhoto,
  compact = false,
}: MatchPartCardProps) {
  const galleryCount = part.photoGallery?.length ?? getPartGallery(part.category, part.photoUrl).length;
  const topLabel =
    typeof confidence === 'number'
      ? `${confidence}% match`
      : part.photoVerified
        ? 'Verified stock'
        : `Qty ${part.stockQty} ready`;

  const subReason = reason ?? `${part.brand} · ${part.stockQty} in stock`;

  return (
    <div
      className={`group flex flex-col gap-3.5 rounded-xl border border-[#FB923C]/14 bg-[#140F0D]/72 transition-colors hover:border-[#FB923C]/34 hover:bg-[#1B1411]/85 sm:flex-row sm:items-center ${
        compact ? 'p-3.5' : 'p-4'
      }`}
    >
      <button
        type="button"
        onClick={() => onInspectPhoto?.(part)}
        disabled={!onInspectPhoto}
        className={`relative shrink-0 overflow-hidden rounded-lg border border-[#FB923C]/22 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FB923C] ${
          compact ? 'h-16 w-22' : 'h-20 w-full sm:w-24'
        } ${onInspectPhoto ? 'cursor-pointer' : 'cursor-default'}`}
        aria-label={`View ${galleryCount} photos for ${part.name}`}
      >
        <PartImage
          src={part.photoUrl}
          alt={part.name}
          category={part.category}
          className="h-full w-full"
          imgClassName="transition-transform duration-300 group-hover:scale-105"
        />
        {galleryCount > 1 && onInspectPhoto && (
          <span className="absolute bottom-1 right-1 inline-flex items-center gap-0.5 rounded bg-[#0B0908]/85 px-1.5 py-0.5 font-mono text-[10px] text-[#FFF7ED]">
            <Images className="h-2.5 w-2.5 text-[#FACC15]" />
            {galleryCount}
          </span>
        )}
      </button>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono tabular-nums">
          <span
            className={`font-semibold ${
              typeof confidence === 'number' ? 'text-[#FACC15]' : 'text-[#2DD4BF]'
            }`}
          >
            {topLabel}
          </span>
          <span aria-hidden="true" className="text-[#8E7C70]">
            ·
          </span>
          <span className="text-[#2DD4BF]">{part.etaMinutes} min ETA</span>
        </div>

        <h3 className="mt-0.5 truncate text-[15px] font-semibold text-[#FFF7ED]">
          {part.name}
        </h3>

        <p className="mt-0.5 truncate text-xs text-[#C7B8AC]">
          {part.zone} · {part.supplierName}
        </p>

        <p className="mt-0.5 truncate text-xs text-[#A89689]">
          {subReason} ·{' '}
          <span className="font-mono font-semibold tabular-nums text-[#F5EFEA]">
            {formatInr(part.priceInr)}
          </span>
        </p>
      </div>

      <button
        type="button"
        onClick={() => onLockPart(part)}
        className="tactile-press flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#F97316] px-4 text-xs font-semibold text-[#0B0908] hover:bg-[#FB923C] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FACC15]"
      >
        <Lock className="h-3.5 w-3.5 stroke-[2.2]" />
        Lock Part
      </button>
    </div>
  );
}
