import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  FileSpreadsheet,
  Plus,
  RotateCcw,
  ScanLine,
  Search,
} from 'lucide-react';
import { RAW_MESSY_SHEET_ROWS } from '../data/seedData';
import type { ClusterZone, NormalizedRowPreview, RawSheetRow, SparePart } from '../types';
import { formatInr } from '../utils/format';
import { normalizeRawRow } from '../utils/normalizer';

interface MessyDataNormalizerProps {
  normalizedPartIds: string[];
  onCommitNormalizedParts: (parts: SparePart[]) => void;
  onSearchNormalized: (query: string) => void;
}

export function MessyDataNormalizer({
  normalizedPartIds,
  onCommitNormalizedParts,
  onSearchNormalized,
}: MessyDataNormalizerProps) {
  const [rawRows, setRawRows] = useState<RawSheetRow[]>(RAW_MESSY_SHEET_ROWS);
  const [customText, setCustomText] = useState('');
  const [customZone, setCustomZone] = useState<ClusterZone>('MIDC Hingna');
  const [customQty, setCustomQty] = useState(5);

  const [scanningIndex, setScanningIndex] = useState<number>(-1);
  const [isScanning, setIsScanning] = useState(false);
  const [results, setResults] = useState<Record<string, NormalizedRowPreview>>({});
  const [scanComplete, setScanComplete] = useState(false);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const handleAddCustomRow = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customText.trim();
    if (!cleaned) return;
    const newRow: RawSheetRow = {
      id: `custom-${Date.now()}`,
      rawText: cleaned,
      qty: Math.max(1, customQty),
      zoneHint: customZone,
      supplierName:
        customZone === 'MIDC Hingna'
          ? 'Vidarbha Bearings & Seals'
          : customZone === 'MIHAN'
            ? 'OrangeCity Automation'
            : 'Deccan Drives & Belts',
      sourceLabel: 'Manual paste · New',
    };
    setRawRows((prev) => [newRow, ...prev]);
    setCustomText('');
    setScanComplete(false);
  };

  const handleScanSheet = () => {
    if (isScanning || rawRows.length === 0) return;
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];

    setIsScanning(true);
    setScanComplete(false);
    setResults({});
    setScanningIndex(0);

    const committed: SparePart[] = [];

    rawRows.forEach((row, idx) => {
      const t = window.setTimeout(() => {
        setScanningIndex(idx);
        const normalized = normalizeRawRow(row, idx);
        committed.push(normalized.part);
        setResults((prev) => ({ ...prev, [row.id]: normalized }));

        if (idx === rawRows.length - 1) {
          const finishTimer = window.setTimeout(() => {
            setIsScanning(false);
            setScanningIndex(-1);
            setScanComplete(true);
            onCommitNormalizedParts(committed);
          }, 360);
          timersRef.current.push(finishTimer);
        }
      }, idx * 420);
      timersRef.current.push(t);
    });
  };

  const handleResetSheet = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    setRawRows(RAW_MESSY_SHEET_ROWS);
    setResults({});
    setIsScanning(false);
    setScanningIndex(-1);
    setScanComplete(false);
  };

  const resolvedList = Object.values(results);

  return (
    <div className="space-y-6">
      {/* Header & Scan CTA */}
      <section className="glass-surface rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[#FFF7ED]">
              AI Normalizer
            </h1>
            <p className="mt-1 text-xs text-[#BFAEA2]">
              Raw sheets → clean searchable SKUs.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleResetSheet}
              disabled={isScanning}
              className="tactile-press flex h-10 items-center gap-1.5 rounded-lg border border-[#FB923C]/24 bg-[#120E0C] px-3.5 text-xs font-medium text-[#D6C7BC] hover:text-[#FFF7ED] disabled:opacity-45"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Sheet
            </button>
            <button
              type="button"
              onClick={handleScanSheet}
              disabled={isScanning}
              className="tactile-press flex h-10 items-center gap-2 rounded-lg bg-[#F97316] px-5 text-sm font-semibold text-[#0B0908] hover:bg-[#FB923C] disabled:opacity-70 whitespace-nowrap"
            >
              <ScanLine className={`h-4 w-4 ${isScanning ? 'animate-pulse' : ''}`} />
              {isScanning ? 'Scanning Sheet...' : 'Scan Messy Sheet'}
            </button>
          </div>
        </div>

        {/* Add Custom Messy Row Form */}
        <form
          onSubmit={handleAddCustomRow}
          className="mt-5 grid grid-cols-1 gap-2.5 border-t border-[#FB923C]/14 pt-4 sm:grid-cols-[1fr_140px_96px_auto]"
        >
          <input
            type="text"
            value={customText}
            onChange={(e) => setCustomText(e.target.value)}
            placeholder='Add custom messy row, e.g. "brg 6308 zz fag" or "vblt b54"'
            className="h-10 rounded-lg border border-[#FB923C]/22 bg-[#0E0B09]/90 px-3.5 font-mono text-xs text-[#FFF7ED] placeholder:text-[#8E7C70] focus:border-[#FB923C] focus:outline-none"
          />
          <select
            value={customZone}
            onChange={(e) => setCustomZone(e.target.value as ClusterZone)}
            aria-label="Cluster zone for custom row"
            className="h-10 rounded-lg border border-[#FB923C]/22 bg-[#0E0B09]/90 px-2.5 text-xs text-[#F5EFEA] focus:border-[#FB923C] focus:outline-none"
          >
            <option value="MIDC Hingna">MIDC Hingna</option>
            <option value="MIHAN">MIHAN</option>
            <option value="Butibori">Butibori</option>
          </select>
          <input
            type="number"
            min={1}
            max={999}
            value={customQty}
            onChange={(e) => setCustomQty(Number(e.target.value))}
            aria-label="Quantity"
            className="h-10 rounded-lg border border-[#FB923C]/22 bg-[#0E0B09]/90 px-3 font-mono text-xs tabular-nums text-[#FFF7ED] focus:border-[#FB923C] focus:outline-none"
          />
          <button
            type="submit"
            className="tactile-press flex h-10 items-center justify-center gap-1.5 rounded-lg border border-[#FB923C]/35 bg-[#1A1412] px-4 text-xs font-semibold text-[#FFF7ED] hover:border-[#FB923C]/70 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5 text-[#FB923C]" />
            Add Row
          </button>
        </form>
      </section>

      {/* Post-Scan Success Callout */}
      {scanComplete && (
        <section className="glass-surface flex flex-col gap-3 rounded-2xl border-[#2DD4BF]/40 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-[#2DD4BF]" />
            <p className="text-sm text-[#FFF7ED]">
              Normalized <strong className="font-mono text-[#2DD4BF]">{resolvedList.length}</strong> messy rows and published them into live search.
              <span className="ml-2 text-xs text-[#BFAEA2] font-mono">
                ({normalizedPartIds.length} normalized SKUs currently live)
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSearchNormalized('brg 6205')}
            className="tactile-press flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[#2DD4BF] px-3.5 text-xs font-semibold text-[#0B0908] hover:bg-[#5EEAD4] whitespace-nowrap"
          >
            <Search className="h-3.5 w-3.5" />
            Search Normalized Parts
          </button>
        </section>
      )}

      {/* Dual Column Transformation View */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-2 items-start">
        {/* Left: Raw Paper/Excel Rows */}
        <div className="glass-surface rounded-2xl overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#FB923C]/16 px-5 py-3.5">
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="h-4 w-4 text-[#FB923C]" />
              <h2 className="text-sm font-semibold text-[#FFF7ED]">
                Raw Vendor Sheet Input
              </h2>
            </div>
            <span className="font-mono text-xs tabular-nums text-[#BFAEA2]">
              {rawRows.length} rows
            </span>
          </div>

          <div className="divide-y divide-[#FB923C]/12">
            {rawRows.map((row, idx) => {
              const isActiveScan = isScanning && scanningIndex === idx;
              const isDone = Boolean(results[row.id]);
              return (
                <div
                  key={row.id}
                  className={`relative overflow-hidden px-5 py-4 transition-colors ${
                    isActiveScan ? 'bg-[#FACC15]/10' : isDone ? 'bg-[#2DD4BF]/[0.04]' : ''
                  }`}
                >
                  {isActiveScan && (
                    <div
                      aria-hidden="true"
                      className="animate-scan-beam pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-[#FACC15]/25 to-transparent"
                    />
                  )}
                  <div className="relative flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-mono text-sm font-medium text-[#F5EFEA]">
                        {row.rawText}
                      </p>
                      <p className="mt-1 text-xs text-[#BFAEA2]">
                        {row.sourceLabel} · {row.supplierName} · {row.zoneHint}
                      </p>
                    </div>
                    <span className="font-mono text-xs tabular-nums text-[#FACC15] shrink-0">
                      Qty {row.qty}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Normalized Catalog Entries */}
        <div className="glass-surface rounded-2xl overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#FB923C]/16 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-[#FFF7ED]">
              Normalized Catalog Output
            </h2>
            <span className="font-mono text-xs tabular-nums text-[#2DD4BF]">
              {resolvedList.length} / {rawRows.length} parsed
            </span>
          </div>

          {resolvedList.length === 0 && !isScanning ? (
            <div className="px-6 py-16 text-center">
              <ScanLine className="mx-auto h-8 w-8 text-[#FB923C]/65" />
              <p className="mt-3 text-sm font-medium text-[#FFF7ED]">
                Ready to normalize {rawRows.length} raw vendor rows
              </p>
              <p className="mt-1 text-xs text-[#BFAEA2] max-w-sm mx-auto">
                Click <strong className="text-[#FB923C]">Scan Messy Sheet</strong> above to animate shorthand decoding and push verified SKUs live into Smart Part Finder.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#FB923C]/12">
              {rawRows.map((row) => {
                const parsed = results[row.id];
                if (!parsed) {
                  return (
                    <div
                      key={row.id}
                      className="flex items-center justify-between px-5 py-4 text-xs font-mono text-[#8E7C70]"
                    >
                      <span>Waiting for scan pass: "{row.rawText}"</span>
                      <span>Queued</span>
                    </div>
                  );
                }

                const { part, confidence, changesSummary } = parsed;
                return (
                  <div
                    key={row.id}
                    className="animate-modal-in px-5 py-4 hover:bg-[#2DD4BF]/[0.04] transition-colors"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] tabular-nums">
                          <span className="font-semibold text-[#2DD4BF]">{part.sku}</span>
                          <span aria-hidden="true" className="text-[#8E7C70]">
                            ·
                          </span>
                          <span className="text-[#FACC15]">{confidence}% confidence</span>
                        </div>
                        <p className="mt-0.5 text-sm font-semibold text-[#FFF7ED]">
                          {part.name}
                        </p>
                        <p className="mt-0.5 text-xs text-[#C7B8AC]">{part.specs}</p>
                        <p className="mt-1 text-[11px] font-mono text-[#99F6E4]">
                          {changesSummary}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-mono text-sm font-semibold tabular-nums text-[#FFF7ED]">
                          {formatInr(part.priceInr)}
                        </p>
                        <p className="font-mono text-[11px] tabular-nums text-[#BFAEA2]">
                          {part.stockQty} units · {part.etaMinutes}m
                        </p>
                        <button
                          type="button"
                          onClick={() => onSearchNormalized(part.sku)}
                          className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-[#FB923C] hover:text-[#FACC15]"
                        >
                          View in Finder
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
