import { useMemo, useState } from 'react';
import { Camera, Images, Lock, Search, X } from 'lucide-react';
import { getPartGallery } from '../data/seedData';
import type { ClusterZone, PartCategory, SparePart, SupplierNode } from '../types';
import { formatInr } from '../utils/format';
import { fuzzySearchParts } from '../utils/fuzzyMatch';
import { PartImage } from './PartImage';

interface PartFinderProps {
  parts: SparePart[];
  suppliers: SupplierNode[];
  query: string;
  onQueryChange: (q: string) => void;
  onLockPart: (part: SparePart) => void;
  onOpenPhotoInspector: (part: SparePart) => void;
}

const SAMPLE_QUERIES = ['brng 6205', 'omron', 'v belt b52', 'solenoid', 'omrn prox e2e', 'VBLT-B52'];
const ZONE_FILTERS: ('All' | ClusterZone)[] = ['All', 'MIDC Hingna', 'MIHAN', 'Butibori'];
const CATEGORIES: ('All' | PartCategory)[] = [
  'All',
  'Bearings',
  'Sensors',
  'Belts & Drives',
  'Pneumatics',
  'Seals',
  'Switchgear',
];

export function PartFinder({
  parts,
  suppliers,
  query,
  onQueryChange,
  onLockPart,
  onOpenPhotoInspector,
}: PartFinderProps) {
  const [zoneFilter, setZoneFilter] = useState<'All' | ClusterZone>('All');
  const [supplierFilter, setSupplierFilter] = useState<string>('All');
  const [categoryFilter, setCategoryFilter] = useState<'All' | PartCategory>('All');
  const [photoOnly, setPhotoOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'confidence' | 'eta' | 'price'>('confidence');

  const matches = useMemo(() => {
    const base = fuzzySearchParts(parts, query);
    const filtered = base.filter(({ part }) => {
      if (zoneFilter !== 'All' && part.zone !== zoneFilter) return false;
      if (supplierFilter !== 'All' && part.supplierId !== supplierFilter) return false;
      if (categoryFilter !== 'All' && part.category !== categoryFilter) return false;
      if (photoOnly && !part.photoVerified) return false;
      return true;
    });

    return filtered.sort((a, b) => {
      if (sortBy === 'eta') return a.part.etaMinutes - b.part.etaMinutes;
      if (sortBy === 'price') return a.part.priceInr - b.part.priceInr;
      if (b.confidence !== a.confidence) return b.confidence - a.confidence;
      return a.part.etaMinutes - b.part.etaMinutes;
    });
  }, [parts, query, zoneFilter, supplierFilter, categoryFilter, photoOnly, sortBy]);

  const clearAllFilters = () => {
    onQueryChange('');
    setZoneFilter('All');
    setSupplierFilter('All');
    setCategoryFilter('All');
    setPhotoOnly(false);
  };

  return (
    <div className="space-y-6">
      {/* Header & Fuzzy Search Bar */}
      <section className="glass-surface rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[#FFF7ED]">
              Smart Part Finder
            </h1>
            <p className="mt-1 text-xs text-[#BFAEA2]">
              Fuzzy search for typos, shorthand &amp; SKUs.
            </p>
          </div>
          <p className="font-mono text-xs tabular-nums text-[#2DD4BF]">
            {matches.length} / {parts.length} SKUs
          </p>
        </div>

        {/* Inline Fuzzy Input */}
        <div className="relative mt-5">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#FB923C]" />
          <input
            type="text"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder='Try "brng 6205", "omron", "v belt b52", or "solenoid"...'
            className="h-13 w-full rounded-xl border border-[#FB923C]/32 bg-[#0E0B09]/92 pl-12 pr-24 text-sm sm:text-base text-[#FFF7ED] placeholder:text-[#8E7C70] focus:border-[#FB923C] focus:outline-none focus:ring-2 focus:ring-[#F97316]/35 font-mono"
            aria-label="Search spare parts using fuzzy shorthand matching"
          />
          {query && (
            <button
              type="button"
              onClick={() => onQueryChange('')}
              className="tactile-press absolute right-3 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 rounded-md border border-[#FB923C]/22 bg-[#1A1412] px-2.5 py-1 text-xs text-[#D6C7BC] hover:text-[#FFF7ED]"
            >
              <X className="h-3.5 w-3.5" />
              Clear
            </button>
          )}
        </div>

        {/* Quick Typo/Shorthand Test Triggers */}
        <div className="mt-3.5 flex flex-wrap items-center gap-2">
          <span className="text-xs text-[#BFAEA2]">Try shorthand:</span>
          {SAMPLE_QUERIES.map((sq) => (
            <button
              key={sq}
              type="button"
              onClick={() => onQueryChange(sq)}
              className={`tactile-press rounded-md border px-2.5 py-1 font-mono text-xs transition-colors ${
                query.toLowerCase() === sq.toLowerCase()
                  ? 'border-[#FACC15]/60 bg-[#FACC15]/14 text-[#FACC15]'
                  : 'border-[#FB923C]/20 bg-[#120E0C]/80 text-[#D6C7BC] hover:border-[#FB923C]/45 hover:text-[#FFF7ED]'
              }`}
            >
              {sq}
            </button>
          ))}
        </div>

        {/* Filter Controls */}
        <div className="mt-5 flex flex-col gap-3 border-t border-[#FB923C]/14 pt-4 lg:flex-row lg:items-center lg:justify-between">
          {/* Zone Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            {ZONE_FILTERS.map((z) => (
              <button
                key={z}
                type="button"
                onClick={() => setZoneFilter(z)}
                className={`tactile-press rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                  zoneFilter === z
                    ? 'bg-[#F97316] text-[#0B0908]'
                    : 'bg-[#120E0C] text-[#BFAEA2] hover:text-[#FFF7ED]'
                }`}
              >
                {z === 'All' ? 'All Zones' : z}
              </button>
            ))}
          </div>

          {/* Supplier / Category / Photo / Sort */}
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'All' | PartCategory)}
              aria-label="Filter by category"
              className="h-9 rounded-lg border border-[#FB923C]/22 bg-[#120E0C] px-2.5 text-xs text-[#F5EFEA] focus:border-[#FB923C] focus:outline-none"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c === 'All' ? 'All Categories' : c}
                </option>
              ))}
            </select>

            <select
              value={supplierFilter}
              onChange={(e) => setSupplierFilter(e.target.value)}
              aria-label="Filter by supplier"
              className="h-9 rounded-lg border border-[#FB923C]/22 bg-[#120E0C] px-2.5 text-xs text-[#F5EFEA] focus:border-[#FB923C] focus:outline-none max-w-[190px]"
            >
              <option value="All">All Suppliers</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'confidence' | 'eta' | 'price')}
              aria-label="Sort results"
              className="h-9 rounded-lg border border-[#FB923C]/22 bg-[#120E0C] px-2.5 text-xs text-[#F5EFEA] focus:border-[#FB923C] focus:outline-none"
            >
              <option value="confidence">Sort: Best Match</option>
              <option value="eta">Sort: Fastest ETA</option>
              <option value="price">Sort: Lowest Price</option>
            </select>

            <button
              type="button"
              onClick={() => setPhotoOnly((v) => !v)}
              className={`tactile-press flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium whitespace-nowrap ${
                photoOnly
                  ? 'border-[#2DD4BF]/55 bg-[#2DD4BF]/15 text-[#99F6E4]'
                  : 'border-[#FB923C]/22 bg-[#120E0C] text-[#BFAEA2] hover:text-[#FFF7ED]'
              }`}
            >
              <Camera className="h-3.5 w-3.5" />
              Photo Verified
            </button>
          </div>
        </div>
      </section>

      {/* Results List */}
      <section className="glass-surface rounded-2xl overflow-hidden">
        {matches.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-base font-semibold text-[#FFF7ED]">
              No parts matched "{query}" with current filters
            </p>
            <p className="mt-1.5 text-sm text-[#BFAEA2]">
              Try clearing zone/supplier filters or scanning a messy vendor sheet in the Normalizer.
            </p>
            <button
              type="button"
              onClick={clearAllFilters}
              className="tactile-press mt-4 rounded-lg bg-[#F97316] px-4 py-2 text-xs font-semibold text-[#0B0908] hover:bg-[#FB923C]"
            >
              Reset Search &amp; Filters
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[#FB923C]/14">
            {matches.map(({ part, confidence, reasons }) => (
              <article
                key={part.id}
                className="flex flex-col gap-4 p-5 transition-colors hover:bg-[#FB923C]/[0.035] lg:flex-row lg:items-center"
              >
                {/* Multi-Photo Gallery Thumbnail */}
                <button
                  type="button"
                  onClick={() => onOpenPhotoInspector(part)}
                  className="tactile-press group relative h-24 w-full shrink-0 overflow-hidden rounded-xl border border-[#FB923C]/22 sm:w-32 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FB923C]"
                  aria-label={`Inspect photos for ${part.name}`}
                >
                  <PartImage
                    src={part.photoUrl}
                    alt={part.name}
                    category={part.category}
                    className="h-full w-full"
                    imgClassName="transition-transform duration-300 group-hover:scale-105"
                  />
                  <span className="absolute bottom-1.5 right-1.5 inline-flex items-center gap-1 rounded bg-[#0B0908]/88 px-1.5 py-0.5 font-mono text-[10px] text-[#FFF7ED]">
                    <Images className="h-2.5 w-2.5 text-[#FACC15]" />
                    {(part.photoGallery?.length ?? getPartGallery(part.category, part.photoUrl).length)} photos
                  </span>
                </button>

                {/* Main Details */}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-mono tabular-nums">
                    <span className="font-semibold text-[#FACC15]">
                      {confidence}% match
                    </span>
                    <span aria-hidden="true" className="text-[#8E7C70]">
                      ·
                    </span>
                    <span className="text-[#D6C7BC]">{part.sku}</span>
                    {part.fromNormalizer && (
                      <>
                        <span aria-hidden="true" className="text-[#8E7C70]">
                          ·
                        </span>
                        <span className="text-[#2DD4BF]">Added via AI Normalizer</span>
                      </>
                    )}
                  </div>

                  <h2 className="mt-1 text-base font-semibold text-[#FFF7ED]">
                    {part.name}
                  </h2>

                  <p className="mt-0.5 text-xs text-[#C7B8AC]">
                    {part.specs}
                  </p>

                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#BFAEA2]">
                    <span>{part.brand}</span>
                    <span aria-hidden="true">·</span>
                    <span>{part.supplierName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#E6DBD2]">{part.zone}</span>
                    <span aria-hidden="true">·</span>
                    <span className={part.photoVerified ? 'text-[#2DD4BF]' : 'text-[#FACC15]'}>
                      {part.photoVerified ? 'Photo Verified' : 'Photo Pending'}
                    </span>
                  </div>

                  {query.trim() && (
                    <p className="mt-1.5 text-[11px] font-mono text-[#FDBA74]">
                      Match basis: {reasons.join(' · ')}
                    </p>
                  )}
                </div>

                {/* Price, Stock, ETA & Action */}
                <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#FB923C]/12 pt-3 lg:border-t-0 lg:pt-0 lg:flex-nowrap lg:text-right">
                  <div className="flex items-baseline gap-4 lg:flex-col lg:items-end lg:gap-0.5">
                    <p className="font-mono text-lg font-bold tabular-nums text-[#FFF7ED]">
                      {formatInr(part.priceInr)}
                    </p>
                    <p className="font-mono text-xs tabular-nums text-[#2DD4BF]">
                      {part.etaMinutes} min ETA · {part.stockQty} in stock
                    </p>
                    <p className="text-[11px] text-[#A89689] hidden lg:block">
                      OEM lead: {part.oemLeadHours}h
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onLockPart(part)}
                    className="tactile-press flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-[#F97316] px-4 text-xs font-semibold text-[#0B0908] hover:bg-[#FB923C] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FACC15]"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    Lock Part &amp; Request
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
