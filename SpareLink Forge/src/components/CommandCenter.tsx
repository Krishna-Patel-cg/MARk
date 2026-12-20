import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  MapPin,
  Phone,
  PhoneCall,
  Search,
  Truck,
} from 'lucide-react';
import { PART_IMAGES, RECENT_SAVE_CASES } from '../data/seedData';
import {
  DISPATCH_STAGES,
  type ActiveView,
  type AuthSession,
  type BreakdownAlert,
  type ClusterZone,
  type DispatchOrder,
  type SparePart,
  type SupplierNode,
} from '../types';
import { formatElapsed, formatInr } from '../utils/format';
import { fuzzySearchParts } from '../utils/fuzzyMatch';
import { ClusterRadarMap } from './ClusterRadarMap';
import { MatchPartCard } from './MatchPartCard';
import { AvatarCircle } from './AvatarCircle';
import { KeepRunningBanner } from './KeepRunningBanner';
import { sanitizePhoneForHref } from '../utils/api';

interface CommandCenterProps {
  breakdown: BreakdownAlert;
  parts: SparePart[];
  suppliers: SupplierNode[];
  dispatches: DispatchOrder[];
  selectedZone: ClusterZone | null;
  selectedSupplierId: string | null;
  onSelectCluster: (zone: ClusterZone) => void;
  onSelectSupplier: (supplier: SupplierNode) => void;
  onLockPart: (part: SparePart) => void;
  onInspectPhoto: (part: SparePart) => void;
  onNavigate: (view: ActiveView) => void;
  onOpenFinderWithQuery: (query: string) => void;
  onSimulateBreakdown: () => void;
  onCallSupplier: (supplier: SupplierNode) => void;
  authSession: AuthSession | null;
  onOpenAuth: (mode: 'login' | 'signup') => void;
}

const HOME_ZONE_TABS: ('All' | ClusterZone)[] = ['All', 'MIDC Hingna', 'MIHAN', 'Butibori'];

export function CommandCenter({
  breakdown,
  parts,
  suppliers,
  dispatches,
  selectedZone,
  selectedSupplierId,
  onSelectCluster,
  onSelectSupplier,
  onLockPart,
  onInspectPhoto,
  onNavigate,
  onOpenFinderWithQuery,
  onSimulateBreakdown,
  onCallSupplier,
  authSession,
  onOpenAuth,
}: CommandCenterProps) {
  const [now, setNow] = useState(Date.now());
  const [showAllMatches, setShowAllMatches] = useState(false);
  const [showcaseZone, setShowcaseZone] = useState<'All' | ClusterZone>('All');
  const [showcaseLimit, setShowcaseLimit] = useState(8);

  useEffect(() => {
    if (breakdown.resolved) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [breakdown.resolved]);

  const elapsedMs = breakdown.resolved
    ? (breakdown.resolvedAt ?? breakdown.startedAt) - breakdown.startedAt
    : now - breakdown.startedAt;
  const elapsedMin = Math.max(0, elapsedMs / 60000);
  const currentLossInr = breakdown.resolved
    ? (breakdown.downtimeFrozenInr ?? 0)
    : elapsedMin * breakdown.burnRatePerMin;

  const openDispatches = dispatches.filter((d) => d.stage !== 'Delivered');
  const leadDispatch = openDispatches[0] ?? dispatches[0];
  const avgEta = Math.round(
    parts.reduce((acc, p) => acc + p.etaMinutes, 0) / Math.max(1, parts.length)
  );
  const normalizedCount = parts.filter((p) => p.fromNormalizer).length;

  const allMatches = useMemo(
    () => fuzzySearchParts(parts, breakdown.suspectQuery),
    [parts, breakdown.suspectQuery]
  );
  const visibleMatches = showAllMatches ? allMatches : allMatches.slice(0, 6);

  const showcaseParts = useMemo(
    () => (showcaseZone === 'All' ? parts : parts.filter((p) => p.zone === showcaseZone)),
    [parts, showcaseZone]
  );
  const visibleShowcaseParts = showcaseParts.slice(0, showcaseLimit);

  const totalSavedInCases = RECENT_SAVE_CASES.reduce((sum, c) => sum + c.savedInr, 0);

  return (
    <div className="space-y-7 pb-8">
      {/* Effective, High-Impact Hero Section (Low Text) */}
      <section className="glass-surface relative overflow-hidden rounded-3xl border-[#FB923C]/26">
        <div className="grid grid-cols-1 lg:grid-cols-[1.06fr_0.94fr] items-stretch">
          {/* Left Typography & CTAs */}
          <div className="relative z-10 flex flex-col justify-center gap-6 px-6 py-10 sm:px-10 sm:py-12 lg:py-14">
            <p className="font-mono text-xs tracking-wide text-[#FACC15]">
              Nagpur · MIDC Hingna · MIHAN · Butibori
            </p>

            <h1 className="text-[clamp(2.35rem,4.4vw,3.9rem)] font-bold leading-[1.04] tracking-tight text-[#FFF7ED] text-balance">
              Stop Downtime <br />
              in <span className="text-[#FB923C]">Minutes.</span>
            </h1>

            <p className="max-w-md text-base text-[#C7B8AC]">
              Hyperlocal spare parts. Photo-verified stock. Express gate dispatch.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('finder')}
                className="tactile-press flex h-12 items-center gap-2 rounded-xl bg-[#F97316] px-6 text-sm font-semibold text-[#0B0908] hover:bg-[#FB923C] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FACC15]"
              >
                <Search className="h-4 w-4 stroke-[2.4]" />
                Find a Part
              </button>
              <button
                type="button"
                onClick={() => onNavigate('normalizer')}
                className="tactile-press flex h-12 items-center gap-2 rounded-xl border border-[#FB923C]/32 bg-[#140F0D]/80 px-5 text-sm font-medium text-[#FFF7ED] hover:border-[#FB923C]/65 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FB923C]"
              >
                <FileSpreadsheet className="h-4 w-4 text-[#2DD4BF]" />
                Scan Sheet
              </button>
            </div>

            <div className="mt-2 grid max-w-md grid-cols-3 gap-4 border-t border-[#FB923C]/16 pt-5">
              <div>
                <p className="font-mono text-xl sm:text-2xl font-bold tabular-nums text-[#2DD4BF]">
                  {avgEta}m
                </p>
                <p className="text-[11px] text-[#BFAEA2]">Avg ETA</p>
              </div>
              <div>
                <p className="font-mono text-xl sm:text-2xl font-bold tabular-nums text-[#FFF7ED]">
                  {parts.length}
                </p>
                <p className="text-[11px] text-[#BFAEA2]">Live SKUs</p>
              </div>
              <div>
                <p className="font-mono text-xl sm:text-2xl font-bold tabular-nums text-[#FACC15]">
                  {formatInr(totalSavedInCases)}
                </p>
                <p className="text-[11px] text-[#BFAEA2]">Saved</p>
              </div>
            </div>
          </div>

          {/* Right Edge-to-Edge Studio Visual */}
          <div className="relative min-h-[260px] lg:min-h-[440px] overflow-hidden bg-[#120E0C]">
            <img
              src={PART_IMAGES.heroForge}
              alt="SpareLink Forge precision bearings, solenoid valve, and proximity sensor"
              className="absolute inset-0 h-full w-full object-cover object-center"
              loading="eager"
              decoding="async"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0908]/80 via-transparent to-transparent lg:bg-gradient-to-r lg:from-[#1A1412] lg:via-[#1A1412]/18 lg:to-transparent"
            />
          </div>
        </div>
      </section>

      {/* Compact Live Breakdown / Saved Bar */}
      <section
        aria-live="polite"
        className={`glass-surface rounded-2xl px-5 py-4 transition-colors duration-300 ${
          breakdown.resolved ? 'border-[#2DD4BF]/40' : 'border-[#F97316]/42'
        }`}
      >
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
              {breakdown.resolved ? (
                <span className="inline-flex items-center gap-1.5 text-[#2DD4BF]">
                  <CheckCircle2 className="h-4 w-4" />
                  Locked · Frozen
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-[#FB923C]">
                  <AlertTriangle className="h-4 w-4" />
                  Live Alert
                </span>
              )}
              <span aria-hidden="true" className="text-[#8E7C70]">·</span>
              <span className="text-[#D6C7BC]">{breakdown.zone}</span>
              <span aria-hidden="true" className="text-[#8E7C70]">·</span>
              <span className="font-mono text-[#FACC15]">{breakdown.lineCode}</span>
            </div>
            <h2 className="mt-1 truncate text-base sm:text-lg font-semibold text-[#FFF7ED]">
              {breakdown.machineName}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-4 shrink-0">
            {breakdown.resolved ? (
              <>
                <div className="text-left md:text-right">
                  <p className="font-mono text-2xl font-bold tabular-nums text-[#2DD4BF]">
                    {formatInr(breakdown.savedInr ?? 0)}
                  </p>
                  <p className="font-mono text-[11px] tabular-nums text-[#BFAEA2]">
                    Saved · {breakdown.hoursReclaimed?.toFixed(1)}h gained
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('dispatch')}
                  className="tactile-press flex h-10 items-center gap-1.5 rounded-lg bg-[#2DD4BF] px-4 text-xs font-semibold text-[#0B0908] hover:bg-[#5EEAD4] whitespace-nowrap"
                >
                  Track
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </>
            ) : (
              <>
                <div className="text-left md:text-right">
                  <p className="font-mono text-2xl font-bold tabular-nums text-[#FB923C]">
                    {formatInr(currentLossInr)}
                  </p>
                  <p className="font-mono text-[11px] tabular-nums text-[#BFAEA2]">
                    {formatInr(breakdown.burnRatePerMin)}/m · {formatElapsed(elapsedMs)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenFinderWithQuery(breakdown.suspectQuery)}
                  className="tactile-press flex h-10 items-center gap-1.5 rounded-lg bg-[#F97316] px-4 text-xs font-semibold text-[#0B0908] hover:bg-[#FB923C] whitespace-nowrap"
                >
                  <Search className="h-3.5 w-3.5 stroke-[2.2]" />
                  Match &amp; Freeze
                </button>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Main 2-Column Split: Radar Map + Instant Breakdown Matches */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-[1.32fr_1fr] items-stretch">
        <ClusterRadarMap
          suppliers={suppliers}
          parts={parts}
          dispatches={dispatches}
          breakdown={breakdown}
          selectedZone={selectedZone}
          selectedSupplierId={selectedSupplierId}
          onSelectCluster={onSelectCluster}
          onSelectSupplier={onSelectSupplier}
        />

        <div className="glass-surface flex h-full flex-col rounded-2xl p-5">
          <div className="flex items-start justify-between gap-2 pb-3.5 border-b border-[#FB923C]/15">
            <div>
              <h2 className="text-base font-semibold text-[#FFF7ED] tracking-tight">
                Instant Breakdown Matches
              </h2>
              <p className="mt-0.5 font-mono text-xs text-[#FACC15]">
                "{breakdown.suspectQuery}"
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenFinderWithQuery(breakdown.suspectQuery)}
              className="text-xs font-medium text-[#FB923C] hover:text-[#FACC15] whitespace-nowrap shrink-0"
            >
              See all
            </button>
          </div>

          <div className="mt-3.5 flex-1 space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
            {visibleMatches.map(({ part, confidence, reasons }) => (
              <MatchPartCard
                key={part.id}
                part={part}
                confidence={confidence}
                reason={reasons[0]}
                onLockPart={onLockPart}
                onInspectPhoto={onInspectPhoto}
                compact
              />
            ))}
          </div>

          <div className="mt-4 pt-3.5 border-t border-[#FB923C]/15 flex items-center justify-between gap-3">
            {allMatches.length > 6 ? (
              <button
                type="button"
                onClick={() => setShowAllMatches((v) => !v)}
                className="tactile-press inline-flex items-center gap-1.5 rounded-lg border border-[#FB923C]/28 bg-[#120E0C] px-3 py-2 text-xs font-medium text-[#F5EFEA] hover:border-[#FB923C]/60"
              >
                {showAllMatches ? 'Show fewer' : `All ${allMatches.length} matches`}
              </button>
            ) : (
              <span className="font-mono text-[11px] text-[#2DD4BF]">
                {normalizedCount > 0 ? `+${normalizedCount} normalized` : 'Ready to lock'}
              </span>
            )}
            <span className="font-mono text-[11px] text-[#BFAEA2]">
              {breakdown.oemWaitHours}h OEM wait
            </span>
          </div>
        </div>
      </section>

      {/* Live Dispatch Strip */}
      {leadDispatch && (
        <section className="glass-surface-subtle rounded-2xl p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#2DD4BF]/30 bg-[#2DD4BF]/12 text-[#2DD4BF]">
                <Truck className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                  <span className="text-[#2DD4BF] font-semibold">{leadDispatch.id}</span>
                  <span aria-hidden="true" className="text-[#8E7C70]">·</span>
                  <span className="text-[#FACC15]">{leadDispatch.stage}</span>
                  <span aria-hidden="true" className="text-[#8E7C70]">·</span>
                  <span className="text-[#BFAEA2] inline-flex items-center gap-1 tabular-nums">
                    <Clock className="h-3 w-3" />
                    {leadDispatch.etaMinutes}m
                  </span>
                </div>
                <p className="mt-0.5 truncate text-sm font-semibold text-[#FFF7ED]">
                  {leadDispatch.partName}
                </p>
              </div>
            </div>

            <div className="flex flex-1 max-w-md items-center gap-1.5">
              {DISPATCH_STAGES.map((stage, i) => {
                const currentIdx = DISPATCH_STAGES.indexOf(leadDispatch.stage);
                const done = i <= currentIdx;
                return (
                  <div key={stage} className="flex-1">
                    <div
                      className={`h-1.5 rounded-full transition-all ${
                        done ? 'bg-[#2DD4BF]' : 'bg-[#FB923C]/16'
                      }`}
                    />
                    <p
                      className={`mt-1 truncate text-[10px] ${
                        done ? 'text-[#99F6E4]' : 'text-[#8E7C70]'
                      }`}
                    >
                      {stage.split(' ')[0]}
                    </p>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => onNavigate('dispatch')}
              className="tactile-press flex h-9 items-center gap-1.5 rounded-lg border border-[#2DD4BF]/35 bg-[#2DD4BF]/12 px-3.5 text-xs font-semibold text-[#99F6E4] hover:bg-[#2DD4BF]/22 whitespace-nowrap shrink-0"
            >
              Tracker
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>
      )}

      {/* Ready-to-Lock Stock Showcase */}
      <section className="glass-surface rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[#FB923C]/15 pb-4">
          <h2 className="text-xl font-semibold tracking-tight text-[#FFF7ED]">
            Ready-to-Lock Stock
          </h2>

          <div className="flex flex-wrap items-center gap-1.5">
            {HOME_ZONE_TABS.map((zone) => (
              <button
                key={zone}
                type="button"
                onClick={() => {
                  setShowcaseZone(zone);
                  setShowcaseLimit(8);
                }}
                className={`tactile-press rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                  showcaseZone === zone
                    ? 'bg-[#F97316] text-[#0B0908]'
                    : 'bg-[#120E0C] text-[#BFAEA2] hover:text-[#FFF7ED]'
                }`}
              >
                {zone === 'All' ? `All (${parts.length})` : zone}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-2">
          {visibleShowcaseParts.map((part) => (
            <MatchPartCard
              key={`showcase-${part.id}`}
              part={part}
              reason={part.sku}
              onLockPart={onLockPart}
              onInspectPhoto={onInspectPhoto}
            />
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <span className="text-xs text-[#BFAEA2] font-mono tabular-nums">
            {visibleShowcaseParts.length} / {showcaseParts.length} SKUs
          </span>
          <div className="flex items-center gap-2.5">
            {showcaseLimit < showcaseParts.length && (
              <button
                type="button"
                onClick={() => setShowcaseLimit((n) => n + 6)}
                className="tactile-press h-9 rounded-lg border border-[#FB923C]/32 bg-[#120E0C] px-4 text-xs font-semibold text-[#FFF7ED] hover:border-[#FB923C]/65"
              >
                Load More
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('finder')}
              className="tactile-press flex h-9 items-center gap-1.5 rounded-lg bg-[#2DD4BF]/14 border border-[#2DD4BF]/40 px-4 text-xs font-semibold text-[#99F6E4] hover:bg-[#2DD4BF]/24"
            >
              Part Finder
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* Compact 3-Step Flow */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <button
          type="button"
          onClick={() => onNavigate('normalizer')}
          className="tactile-press glass-surface rounded-2xl p-5 text-left hover:border-[#FACC15]/45"
        >
          <p className="font-mono text-xs text-[#FACC15]">01</p>
          <h3 className="mt-2 text-base font-semibold text-[#FFF7ED]">Scan Messy Sheets</h3>
          <p className="mt-1 text-xs text-[#BFAEA2]">Excel, paper, WhatsApp → clean SKUs.</p>
          <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#FB923C]">
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Normalizer
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            const sample = parts.find((p) => p.photoVerified);
            if (sample) onInspectPhoto(sample);
          }}
          className="tactile-press glass-surface rounded-2xl p-5 text-left hover:border-[#2DD4BF]/45"
        >
          <p className="font-mono text-xs text-[#2DD4BF]">02</p>
          <h3 className="mt-2 text-base font-semibold text-[#FFF7ED]">Photo-Proof Lock</h3>
          <p className="mt-1 text-xs text-[#BFAEA2]">Check markings before dispatch.</p>
          <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#2DD4BF]">
            <Camera className="h-3.5 w-3.5" />
            Inspect Sample
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('dispatch')}
          className="tactile-press glass-surface rounded-2xl p-5 text-left hover:border-[#FB923C]/45"
        >
          <p className="font-mono text-xs text-[#FB923C]">03</p>
          <h3 className="mt-2 text-base font-semibold text-[#FFF7ED]">5-Step Dispatch</h3>
          <p className="mt-1 text-xs text-[#BFAEA2]">Live corridor tracking to gate.</p>
          <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#FB923C]">
            <Truck className="h-3.5 w-3.5" />
            Live Tracker
          </span>
        </button>
      </section>

      {/* Supplier Directory (Minimal Text) */}
      <section className="glass-surface rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-[#FB923C]/15 pb-3.5">
          <h2 className="text-xl font-semibold tracking-tight text-[#FFF7ED]">
            Nagpur Suppliers
          </h2>
          <span className="font-mono text-xs tabular-nums text-[#2DD4BF]">
            {suppliers.length} Active
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          {suppliers.map((sup) => {
            const supParts = parts.filter((p) => p.supplierId === sup.id);
            return (
              <div
                key={sup.id}
                className="flex flex-col justify-between rounded-xl border border-[#FB923C]/16 bg-[#120E0C]/80 p-4 hover:border-[#FB923C]/38 transition-colors"
              >
                <div className="flex items-start gap-3">
                  <AvatarCircle
                    src={sup.avatarUrl}
                    name={sup.contactName}
                    sizeClass="h-12 w-12"
                    ringClass="border-2 border-[#FB923C]/40"
                    textSizeClass="text-xs"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2 text-xs font-mono tabular-nums">
                      <span className="text-[#FACC15] truncate">{sup.zone}</span>
                      <span className="text-[#2DD4BF] shrink-0">{sup.reliabilityPct}%</span>
                    </div>
                    <h3 className="mt-0.5 truncate text-base font-semibold text-[#FFF7ED]">
                      {sup.name}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#C7B8AC] truncate">{sup.contactName}</p>
                    <p className="mt-1 text-xs text-[#BFAEA2] inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3 shrink-0 text-[#FB923C]" />
                      {supParts.length} SKUs · {sup.avgResponseMin}m avg
                    </p>
                  </div>
                </div>

                <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-[#FB923C]/12 pt-3">
                  <a
                    href={`tel:${sanitizePhoneForHref(sup.phone)}`}
                    className="inline-flex items-center gap-1 font-mono text-[11px] text-[#2DD4BF] hover:underline truncate"
                  >
                    <Phone className="h-3 w-3 shrink-0 text-[#2DD4BF]" />
                    {sup.phone}
                  </a>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onCallSupplier(sup)}
                      className="tactile-press inline-flex items-center gap-1 rounded-lg bg-[#2DD4BF]/14 border border-[#2DD4BF]/40 px-2.5 py-1 text-[11px] font-semibold text-[#99F6E4] hover:bg-[#2DD4BF]/24"
                    >
                      <PhoneCall className="h-3 w-3" />
                      Call
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectSupplier(sup)}
                      className="tactile-press text-xs font-semibold text-[#FB923C] hover:text-[#FACC15]"
                    >
                      Stock
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Recent Downtime Saves Ledger */}
      <section className="glass-surface rounded-2xl overflow-hidden">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between border-b border-[#FB923C]/15 px-5 py-4">
          <h2 className="text-xl font-semibold tracking-tight text-[#FFF7ED]">
            Recent Saves
          </h2>
          <p className="font-mono text-lg font-bold tabular-nums text-[#2DD4BF]">
            {formatInr(totalSavedInCases)} saved
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#FB923C]/12 text-xs text-[#BFAEA2]">
                <th className="px-5 py-2.5 font-medium">Plant</th>
                <th className="px-5 py-2.5 font-medium">Part</th>
                <th className="px-5 py-2.5 font-medium">Query</th>
                <th className="px-5 py-2.5 font-medium text-right">OEM</th>
                <th className="px-5 py-2.5 font-medium text-right">ETA</th>
                <th className="px-5 py-2.5 font-medium text-right">Saved</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#FB923C]/10">
              {RECENT_SAVE_CASES.map((row) => (
                <tr key={row.id} className="hover:bg-[#FB923C]/[0.03] transition-colors">
                  <td className="px-5 py-3">
                    <p className="font-medium text-[#FFF7ED]">{row.plant}</p>
                    <p className="text-xs text-[#BFAEA2]">{row.zone}</p>
                  </td>
                  <td className="px-5 py-3 text-[#E6DBD2]">{row.partLabel}</td>
                  <td className="px-5 py-3 font-mono text-xs text-[#FACC15]">"{row.rawQuery}"</td>
                  <td className="px-5 py-3 text-right font-mono text-xs tabular-nums text-[#BFAEA2]">
                    {row.oemWaitHours}h
                  </td>
                  <td className="px-5 py-3 text-right font-mono text-xs tabular-nums text-[#2DD4BF]">
                    {row.localEtaMin}m
                  </td>
                  <td className="px-5 py-3 text-right font-mono text-sm font-semibold tabular-nums text-[#2DD4BF]">
                    {formatInr(row.savedInr)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Big Animated "Keep every line running." Banner Box */}
      <KeepRunningBanner
        authSession={authSession}
        onOpenAuth={onOpenAuth}
        onOpenFinder={() => onNavigate('finder')}
        onSimulateBreakdown={onSimulateBreakdown}
      />
    </div>
  );
}
