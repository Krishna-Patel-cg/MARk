import { Crosshair, MapPin } from 'lucide-react';
import { NAGPUR_CLUSTERS, PART_IMAGES } from '../data/seedData';
import type { BreakdownAlert, ClusterZone, DispatchOrder, SparePart, SupplierNode } from '../types';

interface ClusterRadarMapProps {
  suppliers: SupplierNode[];
  parts: SparePart[];
  dispatches: DispatchOrder[];
  breakdown: BreakdownAlert;
  selectedZone: ClusterZone | null;
  selectedSupplierId: string | null;
  onSelectCluster: (zone: ClusterZone) => void;
  onSelectSupplier: (supplier: SupplierNode) => void;
}

const CORRIDORS: {
  from: ClusterZone;
  to: ClusterZone;
  dist: string;
  mx: number;
  my: number;
}[] = [
  { from: 'MIDC Hingna', to: 'MIHAN', dist: '14.2 km', mx: 326, my: 152 },
  { from: 'MIHAN', to: 'Butibori', dist: '15.8 km', mx: 616, my: 180 },
  { from: 'MIDC Hingna', to: 'Butibori', dist: '26.5 km', mx: 376, my: 306 },
];

export function ClusterRadarMap({
  suppliers,
  parts,
  dispatches,
  breakdown,
  selectedZone,
  selectedSupplierId,
  onSelectCluster,
  onSelectSupplier,
}: ClusterRadarMapProps) {
  const clusterZones: ClusterZone[] = ['MIDC Hingna', 'MIHAN', 'Butibori'];
  const activeDispatches = dispatches.filter((d) => d.stage !== 'Delivered');

  return (
    <div className="glass-surface flex h-full flex-col rounded-2xl p-5 overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base font-semibold text-[#FFF7ED] tracking-tight">
            Cluster Radar
          </h2>
          <p className="mt-0.5 text-xs text-[#BFAEA2]">
            Tap any zone or supplier node to inspect live stock.
          </p>
        </div>
        <div className="flex items-center gap-3 text-[11px] font-mono text-[#D6C7BC]">
          <span className="flex items-center gap-1.5 rounded-md border border-[#FACC15]/28 bg-[#140F0D]/80 px-2 py-1">
            <span className="h-2 w-2 rounded-full bg-[#FACC15]" />
            Alert
          </span>
          <span className="flex items-center gap-1.5 rounded-md border border-[#2DD4BF]/28 bg-[#140F0D]/80 px-2 py-1">
            <span className="h-2 w-2 rounded-full bg-[#2DD4BF]" />
            Active Route
          </span>
        </div>
      </div>

      {/* Interactive Tactical Satellite Radar Viewport */}
      <div className="relative flex-1 min-h-[360px] rounded-2xl border border-[#FB923C]/28 bg-[#0B0908] overflow-hidden shadow-inner shadow-black/80">
        {/* High-impact tactical satellite map backdrop */}
        <img
          src={PART_IMAGES.radarBackdrop}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-88"
        />

        {/* Atmospheric dark vignette so nodes & pills pop crisply */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_46%,rgba(11,9,8,0.12)_0%,rgba(11,9,8,0.52)_72%,rgba(11,9,8,0.82)_100%)]"
        />

        <svg
          viewBox="0 0 800 450"
          className="relative z-10 h-full w-full block"
          role="img"
          aria-label="Interactive tactical map of MIDC Hingna, MIHAN, and Butibori industrial clusters in Nagpur"
        >
          <defs>
            <linearGradient id="sweepGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="rgba(250, 204, 21, 0)" />
              <stop offset="100%" stopColor="rgba(250, 204, 21, 0.2)" />
            </linearGradient>
            <radialGradient id="zoneAlertGrad" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(249, 115, 22, 0.36)" />
              <stop offset="65%" stopColor="rgba(249, 115, 22, 0.12)" />
              <stop offset="100%" stopColor="rgba(249, 115, 22, 0)" />
            </radialGradient>
            <radialGradient id="zoneMintGrad" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(45, 212, 191, 0.24)" />
              <stop offset="65%" stopColor="rgba(45, 212, 191, 0.08)" />
              <stop offset="100%" stopColor="rgba(45, 212, 191, 0)" />
            </radialGradient>
          </defs>

          {/* Subtle Concentric Radar Range Rings */}
          {[108, 208, 308].map((r, i) => (
            <circle
              key={r}
              cx="400"
              cy="225"
              r={r}
              fill="none"
              stroke="rgba(251, 146, 60, 0.16)"
              strokeDasharray={i % 2 === 1 ? '4 8' : undefined}
              strokeWidth="1"
            />
          ))}

          {/* Range Labels placed in open top-right area away from clusters */}
          {[
            { x: 696, y: 120, label: '16 km' },
            { x: 742, y: 164, label: '24 km' },
          ].map((ring) => (
            <text
              key={ring.label}
              x={ring.x}
              y={ring.y}
              fill="rgba(245, 239, 234, 0.42)"
              fontSize="9.5"
              fontFamily="JetBrains Mono, monospace"
            >
              {ring.label}
            </text>
          ))}

          {/* Rotating Radar Sweep Wedge */}
          <g className="animate-radar-sweep" style={{ transformOrigin: '400px 225px' }}>
            <path
              d="M 400 225 L 400 -130 A 355 355 0 0 1 650 -25 Z"
              fill="url(#sweepGrad)"
              opacity="0.4"
            />
            <line
              x1="400"
              y1="225"
              x2="650"
              y2="-25"
              stroke="rgba(250, 204, 21, 0.38)"
              strokeWidth="1.2"
            />
          </g>

          {/* Corridor Highway Connections */}
          {CORRIDORS.map((c) => {
            const a = NAGPUR_CLUSTERS[c.from];
            const b = NAGPUR_CLUSTERS[c.to];
            return (
              <line
                key={`${c.from}-${c.to}`}
                x1={a.cx}
                y1={a.cy}
                x2={b.cx}
                y2={b.cy}
                stroke="rgba(251, 146, 60, 0.42)"
                strokeWidth="1.5"
                strokeDasharray="6 6"
              />
            );
          })}

          {/* Active Dispatch Route Arcs */}
          {activeDispatches.map((order) => {
            const from = NAGPUR_CLUSTERS[order.originZone];
            const to = NAGPUR_CLUSTERS[order.destinationZone];
            if (order.originZone === order.destinationZone) {
              return (
                <circle
                  key={order.id}
                  cx={from.cx}
                  cy={from.cy}
                  r={from.ringRadius + 9}
                  fill="none"
                  stroke="#2DD4BF"
                  strokeWidth="2"
                  strokeDasharray="7 5"
                  opacity="0.82"
                />
              );
            }
            const midX = (from.cx + to.cx) / 2;
            const midY = (from.cy + to.cy) / 2 - 22;
            return (
              <path
                key={order.id}
                d={`M ${from.cx} ${from.cy} Q ${midX} ${midY} ${to.cx} ${to.cy}`}
                fill="none"
                stroke="#2DD4BF"
                strokeWidth="2.4"
                strokeDasharray="8 6"
                opacity="0.95"
              />
            );
          })}

          {/* Corridor Distance Pill Badges (crisp dark backing, zero overlap) */}
          {CORRIDORS.map((c) => (
            <g key={`pill-${c.from}-${c.to}`} transform={`translate(${c.mx}, ${c.my})`}>
              <rect
                x="-30"
                y="-11"
                width="60"
                height="21"
                rx="6"
                fill="rgba(11, 9, 8, 0.9)"
                stroke="rgba(251, 146, 60, 0.35)"
                strokeWidth="1"
              />
              <text
                x="0"
                y="3.5"
                textAnchor="middle"
                fill="#FED7AA"
                fontSize="10"
                fontWeight="600"
                fontFamily="JetBrains Mono, monospace"
              >
                {c.dist}
              </text>
            </g>
          ))}

          {/* Top-Left Coordinates Pill */}
          <g transform="translate(18, 16)">
            <rect
              x="0"
              y="0"
              width="258"
              height="24"
              rx="6"
              fill="rgba(11, 9, 8, 0.86)"
              stroke="rgba(251, 146, 60, 0.28)"
              strokeWidth="1"
            />
            <text
              x="10"
              y="15.5"
              fill="#E6DBD2"
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
            >
              21.1458° N · 79.0882° E · NAGPUR
            </text>
          </g>

          {/* Bottom-Left Corridor Reference Pill (away from Butibori) */}
          <g transform="translate(18, 412)">
            <rect
              x="0"
              y="0"
              width="210"
              height="22"
              rx="6"
              fill="rgba(11, 9, 8, 0.84)"
              stroke="rgba(45, 212, 191, 0.25)"
              strokeWidth="1"
            />
            <text
              x="10"
              y="14.5"
              fill="#99F6E4"
              fontSize="9.5"
              fontFamily="JetBrains Mono, monospace"
            >
              NH-44 · OUTER RING CORRIDOR
            </text>
          </g>

          {/* Cluster Zone Enclosures (clickable) */}
          {clusterZones.map((zone) => {
            const cfg = NAGPUR_CLUSTERS[zone];
            const isSelected = selectedZone === zone;
            const isBreakdownZone = breakdown.zone === zone && !breakdown.resolved;
            const zoneParts = parts.filter((p) => p.zone === zone);
            const totalUnits = zoneParts.reduce((sum, p) => sum + p.stockQty, 0);

            const titleY = cfg.cy - cfg.ringRadius - 18;
            const statY = cfg.cy + cfg.ringRadius + 18;
            const statText = `${zoneParts.length} SKUs · ${totalUnits} units${isBreakdownZone ? ' · ALERT' : ''}`;
            const statWidth = isBreakdownZone ? 168 : 126;

            return (
              <g
                key={zone}
                role="button"
                tabIndex={0}
                aria-label={`Inspect ${cfg.label} cluster with ${totalUnits} units in stock`}
                onClick={() => onSelectCluster(zone)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectCluster(zone);
                  }
                }}
                className="cursor-pointer focus:outline-none"
              >
                <circle
                  cx={cfg.cx}
                  cy={cfg.cy}
                  r={cfg.ringRadius}
                  fill={isBreakdownZone ? 'url(#zoneAlertGrad)' : 'url(#zoneMintGrad)'}
                  stroke={
                    isSelected
                      ? '#FACC15'
                      : isBreakdownZone
                        ? '#FB923C'
                        : 'rgba(45, 212, 191, 0.72)'
                  }
                  strokeWidth={isSelected ? 2.5 : 1.7}
                />

                {isBreakdownZone && (
                  <circle
                    cx={cfg.cx}
                    cy={cfg.cy}
                    r={cfg.ringRadius * 0.62}
                    fill="none"
                    stroke="#FACC15"
                    strokeWidth="1.6"
                    className="animate-radar-ping"
                  />
                )}

                {/* Crisp Pill Header Badge */}
                <g transform={`translate(${cfg.cx}, ${titleY})`}>
                  <rect
                    x="-62"
                    y="-12"
                    width="124"
                    height="24"
                    rx="7"
                    fill={isBreakdownZone ? 'rgba(28, 16, 10, 0.94)' : 'rgba(11, 9, 8, 0.92)'}
                    stroke={
                      isSelected
                        ? '#FACC15'
                        : isBreakdownZone
                          ? 'rgba(249, 115, 22, 0.75)'
                          : 'rgba(45, 212, 191, 0.5)'
                    }
                    strokeWidth="1.2"
                  />
                  <text
                    x="0"
                    y="4.5"
                    textAnchor="middle"
                    fill={isSelected ? '#FACC15' : '#FFF7ED'}
                    fontSize="12"
                    fontWeight="700"
                    fontFamily="Plus Jakarta Sans, sans-serif"
                  >
                    {cfg.label}
                  </text>
                </g>

                {/* Crisp Pill Stock Summary Badge */}
                <g transform={`translate(${cfg.cx}, ${statY})`}>
                  <rect
                    x={-statWidth / 2}
                    y="-10"
                    width={statWidth}
                    height="21"
                    rx="6"
                    fill="rgba(11, 9, 8, 0.92)"
                    stroke={
                      isBreakdownZone ? 'rgba(249, 115, 22, 0.6)' : 'rgba(45, 212, 191, 0.35)'
                    }
                    strokeWidth="1"
                  />
                  <text
                    x="0"
                    y="3.8"
                    textAnchor="middle"
                    fill={isBreakdownZone ? '#FDBA74' : '#99F6E4'}
                    fontSize="10"
                    fontWeight="600"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {statText}
                  </text>
                </g>
              </g>
            );
          })}

          {/* Individual Supplier Pins */}
          {suppliers.map((sup) => {
            const isSelected = selectedSupplierId === sup.id;
            const supStock = parts
              .filter((p) => p.supplierId === sup.id)
              .reduce((acc, p) => acc + p.stockQty, 0);
            const shortName = sup.name.split(' ')[0];
            const pillW = Math.max(58, shortName.length * 6.8 + 14);

            return (
              <g
                key={sup.id}
                role="button"
                tabIndex={0}
                aria-label={`Open supplier ${sup.name}, ${supStock} units stocked`}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectSupplier(sup);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    e.stopPropagation();
                    onSelectSupplier(sup);
                  }
                }}
                className="cursor-pointer focus:outline-none"
              >
                {isSelected && (
                  <circle
                    cx={sup.x}
                    cy={sup.y}
                    r="16"
                    fill="none"
                    stroke="#FACC15"
                    strokeWidth="2"
                    className="animate-radar-ping"
                  />
                )}
                <circle
                  cx={sup.x}
                  cy={sup.y}
                  r={sup.isClusterHub ? 10 : 8.5}
                  fill={isSelected ? '#FACC15' : '#0B0908'}
                  stroke={isSelected ? '#FFF7ED' : '#2DD4BF'}
                  strokeWidth="2.4"
                />
                <circle
                  cx={sup.x}
                  cy={sup.y}
                  r="3.2"
                  fill={isSelected ? '#0B0908' : '#FB923C'}
                />

                {/* High-contrast supplier tag */}
                <g transform={`translate(${sup.x}, ${sup.y - 20})`}>
                  <rect
                    x={-pillW / 2}
                    y="-8.5"
                    width={pillW}
                    height="16.5"
                    rx="4"
                    fill="rgba(11, 9, 8, 0.9)"
                    stroke={isSelected ? '#FACC15' : 'rgba(255, 247, 237, 0.18)'}
                    strokeWidth="0.9"
                  />
                  <text
                    x="0"
                    y="3"
                    textAnchor="middle"
                    fill="#FFF7ED"
                    fontSize="9.5"
                    fontWeight="600"
                    fontFamily="Plus Jakarta Sans, sans-serif"
                  >
                    {shortName}
                  </text>
                </g>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Quick Cluster Selector Buttons */}
      <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        {clusterZones.map((zone) => {
          const cfg = NAGPUR_CLUSTERS[zone];
          const count = parts.filter((p) => p.zone === zone).length;
          const active = selectedZone === zone;
          const hasAlert = breakdown.zone === zone && !breakdown.resolved;

          return (
            <button
              key={zone}
              type="button"
              onClick={() => onSelectCluster(zone)}
              className={`tactile-press flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FB923C] ${
                active
                  ? 'border-[#FACC15]/60 bg-[#FACC15]/10 text-[#FFF7ED]'
                  : hasAlert
                    ? 'border-[#F97316]/50 bg-[#F97316]/12 text-[#FFF7ED]'
                    : 'border-[#FB923C]/20 bg-[#120E0C]/85 text-[#E6DBD2] hover:border-[#FB923C]/48'
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <MapPin
                    className={`h-3.5 w-3.5 shrink-0 ${
                      hasAlert ? 'text-[#FB923C]' : 'text-[#2DD4BF]'
                    }`}
                  />
                  <span className="truncate text-xs font-semibold">{cfg.label}</span>
                </div>
                <p className="mt-0.5 truncate text-[11px] font-mono tabular-nums text-[#BFAEA2]">
                  {count} SKUs {hasAlert ? '· Breakdown' : '· Ready'}
                </p>
              </div>
              <Crosshair className="h-3.5 w-3.5 shrink-0 text-[#BFAEA2]" />
            </button>
          );
        })}
      </div>
    </div>
  );
}
