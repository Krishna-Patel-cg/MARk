import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Lock, Search, X } from 'lucide-react';
import type { SparePart } from '../types';
import { formatInr } from '../utils/format';
import { fuzzySearchParts } from '../utils/fuzzyMatch';
import { PartImage } from './PartImage';

interface CommandPaletteModalProps {
  open: boolean;
  parts: SparePart[];
  onClose: () => void;
  onLockPart: (part: SparePart) => void;
  onOpenFinderWithQuery: (query: string) => void;
}

const QUICK_CHIPS = ['brng 6205', 'omron', 'v belt b52', 'solenoid'];

export function CommandPaletteModal({
  open,
  parts,
  onClose,
  onLockPart,
  onOpenFinderWithQuery,
}: CommandPaletteModalProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const results = useMemo(() => fuzzySearchParts(parts, query).slice(0, 6), [parts, query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => Math.min(results.length - 1, i + 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) => Math.max(0, i - 1));
      } else if (e.key === 'Enter' && results[activeIndex]) {
        e.preventDefault();
        const picked = results[activeIndex].part;
        onClose();
        onLockPart(picked);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, results, activeIndex, onClose, onLockPart]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/68 px-4 pt-16 sm:pt-24 backdrop-blur-[3px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Quick spare part search command palette"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-surface-elevated animate-modal-in w-full max-w-xl rounded-2xl overflow-hidden shadow-2xl shadow-black/80"
      >
        <div className="flex items-center gap-3 border-b border-[#FB923C]/18 px-4 py-3.5">
          <Search className="h-5 w-5 shrink-0 text-[#FB923C]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder='Search typos or codes: "brng 6205", "omrn", "v belt b52"...'
            className="flex-1 bg-transparent font-mono text-sm text-[#FFF7ED] placeholder:text-[#8E7C70] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="tactile-press flex h-7 w-7 items-center justify-center rounded-md border border-[#FB923C]/22 text-[#BFAEA2] hover:text-[#FFF7ED]"
            aria-label="Close command search"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 border-b border-[#FB923C]/12 px-4 py-2.5">
          <span className="text-[11px] text-[#BFAEA2] mr-1">Quick try:</span>
          {QUICK_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => {
                setQuery(chip);
                setActiveIndex(0);
              }}
              className="tactile-press rounded border border-[#FB923C]/22 bg-[#120E0C] px-2 py-0.5 font-mono text-[11px] text-[#FDBA74] hover:border-[#FACC15]/50 hover:text-[#FACC15]"
            >
              {chip}
            </button>
          ))}
        </div>

        <div className="max-h-96 overflow-y-auto divide-y divide-[#FB923C]/10">
          {results.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-[#BFAEA2]">
              No fuzzy match found for "{query}".
            </div>
          ) : (
            results.map(({ part, confidence }, idx) => {
              const selected = idx === activeIndex;
              return (
                <button
                  key={part.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    onClose();
                    onLockPart(part);
                  }}
                  className={`flex w-full items-center gap-3.5 px-4 py-3 text-left transition-colors ${
                    selected ? 'bg-[#F97316]/14' : 'hover:bg-[#FB923C]/8'
                  }`}
                >
                  <PartImage
                    src={part.photoUrl}
                    alt={part.name}
                    category={part.category}
                    className="h-12 w-14 shrink-0 rounded-lg border border-[#FB923C]/20"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums">
                      <span className="font-semibold text-[#FACC15]">{confidence}%</span>
                      <span className="text-[#BFAEA2]">{part.sku}</span>
                      <span className="text-[#2DD4BF]">{part.etaMinutes}m</span>
                    </div>
                    <p className="truncate text-sm font-medium text-[#FFF7ED]">{part.name}</p>
                    <p className="truncate text-xs text-[#BFAEA2]">
                      {part.zone} · {part.supplierName}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono text-xs font-semibold tabular-nums text-[#FFF7ED]">
                      {formatInr(part.priceInr)}
                    </span>
                    <Lock className="h-3.5 w-3.5 text-[#FB923C]" />
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[#FB923C]/14 px-4 py-2.5 text-[11px] text-[#BFAEA2]">
          <span className="font-mono">↑↓ Navigate · Enter to Lock · Esc to close</span>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenFinderWithQuery(query);
            }}
            className="inline-flex items-center gap-1 font-medium text-[#FB923C] hover:text-[#FACC15]"
          >
            Open full Finder
            <ArrowRight className="h-3 w-3" />
          </button>
        </div>
      </div>
    </div>
  );
}
