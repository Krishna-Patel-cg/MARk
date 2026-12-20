import { useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ChevronRight,
  Clock,
  Pause,
  Play,
  RotateCcw,
  Truck,
} from 'lucide-react';
import { DISPATCH_STAGES, type DispatchOrder } from '../types';
import { formatInr } from '../utils/format';
import { PartImage } from './PartImage';

interface DispatchTrackerProps {
  dispatches: DispatchOrder[];
  onAdvanceStage: (dispatchId: string) => void;
  onToggleTransit: (dispatchId: string) => void;
  onCompleteTransit: (dispatchId: string) => void;
  onOpenPhotoInspector: (dispatch: DispatchOrder) => void;
  onResetDemo: () => void;
  onOpenFinder: () => void;
}

export function DispatchTracker({
  dispatches,
  onAdvanceStage,
  onToggleTransit,
  onCompleteTransit,
  onOpenPhotoInspector,
  onResetDemo,
  onOpenFinder,
}: DispatchTrackerProps) {
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="glass-surface rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[#FFF7ED]">
              Dispatch Tracker
            </h1>
            <p className="mt-1 text-xs text-[#BFAEA2]">
              5-step gate delivery tracker.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {!confirmResetOpen ? (
              <button
                type="button"
                onClick={() => setConfirmResetOpen(true)}
                className="tactile-press flex h-10 items-center gap-1.5 rounded-lg border border-[#FB923C]/28 bg-[#120E0C] px-3.5 text-xs font-medium text-[#D6C7BC] hover:border-[#F97316]/60 hover:text-[#FFF7ED]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Demo
              </button>
            ) : (
              <div className="flex items-center gap-2 rounded-lg border border-[#F97316]/50 bg-[#1A1412] px-3 py-1.5">
                <span className="text-xs text-[#FFF7ED]">Reset all saved data?</span>
                <button
                  type="button"
                  onClick={() => {
                    onResetDemo();
                    setConfirmResetOpen(false);
                  }}
                  className="tactile-press rounded bg-[#F97316] px-2.5 py-1 text-xs font-semibold text-[#0B0908] hover:bg-[#FB923C]"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmResetOpen(false)}
                  className="px-2 py-1 text-xs text-[#BFAEA2] hover:text-[#FFF7ED]"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Dispatches List */}
      {dispatches.length === 0 ? (
        <section className="glass-surface rounded-2xl p-12 text-center">
          <Truck className="mx-auto h-9 w-9 text-[#FB923C]/70" />
          <p className="mt-3 text-base font-semibold text-[#FFF7ED]">
            No active dispatches queued
          </p>
          <p className="mt-1 text-sm text-[#BFAEA2]">
            Lock any spare part from Smart Part Finder or the Nagpur Radar Map to start a 5-step tracked dispatch.
          </p>
          <button
            type="button"
            onClick={onOpenFinder}
            className="tactile-press mt-4 rounded-lg bg-[#F97316] px-4 py-2 text-xs font-semibold text-[#0B0908] hover:bg-[#FB923C]"
          >
            Open Part Finder
          </button>
        </section>
      ) : (
        <div className="space-y-5">
          {dispatches.map((order) => {
            const stageIdx = DISPATCH_STAGES.indexOf(order.stage);
            const isDelivered = order.stage === 'Delivered';
            const remainingMin = Math.max(
              0,
              Math.round(order.etaMinutes * (1 - order.transitProgress / 100))
            );
            const remainingKm = (order.distanceKm * (1 - order.transitProgress / 100)).toFixed(1);

            return (
              <article
                key={order.id}
                className="glass-surface rounded-2xl p-5 sm:p-6 space-y-5"
              >
                {/* Top Summary */}
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="flex items-start gap-4 min-w-0">
                    <PartImage
                      src={order.photoUrl}
                      alt={order.partName}
                      category={order.category}
                      className="h-20 w-24 shrink-0 rounded-xl border border-[#FB923C]/22 hidden sm:block"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-xs tabular-nums">
                        <span className="font-semibold text-[#2DD4BF]">{order.id}</span>
                        <span aria-hidden="true" className="text-[#8E7C70]">
                          ·
                        </span>
                        <span className={order.urgency === 'Critical' ? 'text-[#FB923C]' : 'text-[#FACC15]'}>
                          {order.urgency}
                        </span>
                        <span aria-hidden="true" className="text-[#8E7C70]">
                          ·
                        </span>
                        <span className="text-[#BFAEA2]">{order.sku}</span>
                        <span aria-hidden="true" className="text-[#8E7C70]">
                          ·
                        </span>
                        <span className="text-[#FFF7ED]">
                          Qty {order.qty} ({formatInr(order.totalPriceInr)})
                        </span>
                      </div>

                      <h2 className="mt-1 text-lg font-semibold text-[#FFF7ED]">
                        {order.partName}
                      </h2>

                      <p className="mt-0.5 text-xs text-[#C7B8AC]">
                        {order.supplierName} ({order.originZone}) → {order.destinationPlant} ({order.destinationZone})
                      </p>

                      <p className="mt-1 text-xs text-[#BFAEA2] font-mono tabular-nums">
                        Rider: {order.riderName} · {order.riderVehicle}
                      </p>
                    </div>
                  </div>

                  {/* Working Controls */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenPhotoInspector(order)}
                      className={`tactile-press flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium whitespace-nowrap ${
                        order.photoVerified
                          ? 'border-[#2DD4BF]/45 bg-[#2DD4BF]/12 text-[#99F6E4] hover:bg-[#2DD4BF]/20'
                          : 'border-[#FACC15]/45 bg-[#FACC15]/12 text-[#FDE047] hover:bg-[#FACC15]/20'
                      }`}
                    >
                      <Camera className="h-3.5 w-3.5" />
                      Photo Proof Inspector
                    </button>

                    <button
                      type="button"
                      onClick={() => onAdvanceStage(order.id)}
                      disabled={isDelivered}
                      className="tactile-press flex h-9 items-center gap-1.5 rounded-lg bg-[#F97316] px-3.5 text-xs font-semibold text-[#0B0908] hover:bg-[#FB923C] disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
                    >
                      {isDelivered ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Delivered
                        </>
                      ) : (
                        <>
                          Advance Stage
                          <ChevronRight className="h-3.5 w-3.5" />
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* 5-Step Pipeline */}
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5 border-y border-[#FB923C]/14 py-4">
                  {DISPATCH_STAGES.map((stage, i) => {
                    const completed = i < stageIdx || (isDelivered && i === stageIdx);
                    const active = i === stageIdx && !isDelivered;
                    const entry = order.timeline.find((t) => t.stage === stage);

                    return (
                      <div key={stage} className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-semibold border ${
                              completed
                                ? 'border-[#2DD4BF] bg-[#2DD4BF]/20 text-[#2DD4BF]'
                                : active
                                  ? 'border-[#F97316] bg-[#F97316] text-[#0B0908]'
                                  : 'border-[#FB923C]/22 bg-[#120E0C] text-[#8E7C70]'
                            }`}
                          >
                            {i + 1}
                          </span>
                          <span
                            className={`truncate text-xs font-semibold ${
                              completed
                                ? 'text-[#99F6E4]'
                                : active
                                  ? 'text-[#FFF7ED]'
                                  : 'text-[#8E7C70]'
                            }`}
                          >
                            {stage}
                          </span>
                        </div>
                        <p className="mt-1.5 pl-8 font-mono text-[10.5px] text-[#BFAEA2] truncate">
                          {entry ? entry.timestamp : 'Pending'}
                        </p>
                      </div>
                    );
                  })}
                </div>

                {/* Transit Progress Simulation */}
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex-1 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
                      <span className="inline-flex items-center gap-1.5 text-[#D6C7BC]">
                        <Truck className="h-3.5 w-3.5 text-[#2DD4BF]" />
                        Transit Progress Simulation
                      </span>
                      <span className="text-[#FACC15]">
                        {order.transitProgress}% · {remainingKm} km left ·{' '}
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {isDelivered ? 'Arrived' : `${remainingMin} min`}
                        </span>
                      </span>
                    </div>

                    <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-[#120E0C] border border-[#FB923C]/16">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#F97316] via-[#FACC15] to-[#2DD4BF] transition-[width] duration-300"
                        style={{ width: `${order.transitProgress}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleTransit(order.id)}
                      disabled={isDelivered || order.transitProgress >= 100}
                      className={`tactile-press flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium disabled:opacity-45 whitespace-nowrap ${
                        order.transitRunning
                          ? 'border-[#FACC15]/50 bg-[#FACC15]/14 text-[#FDE047]'
                          : 'border-[#2DD4BF]/40 bg-[#2DD4BF]/12 text-[#99F6E4] hover:bg-[#2DD4BF]/22'
                      }`}
                    >
                      {order.transitRunning ? (
                        <>
                          <Pause className="h-3.5 w-3.5" />
                          Pause Sim
                        </>
                      ) : (
                        <>
                          <Play className="h-3.5 w-3.5" />
                          Simulate Transit
                        </>
                      )}
                    </button>

                    {!isDelivered && (
                      <button
                        type="button"
                        onClick={() => onCompleteTransit(order.id)}
                        className="tactile-press flex h-9 items-center rounded-lg border border-[#FB923C]/22 bg-[#120E0C] px-3 text-xs text-[#D6C7BC] hover:text-[#FFF7ED] whitespace-nowrap"
                      >
                        Jump to Gate
                      </button>
                    )}
                  </div>
                </div>

                {/* Recent Audit Note */}
                {order.timeline.length > 0 && (
                  <p className="text-xs text-[#BFAEA2] border-t border-[#FB923C]/10 pt-3">
                    Latest log ({order.timeline[order.timeline.length - 1].timestamp}):{' '}
                    <span className="text-[#E6DBD2]">
                      {order.timeline[order.timeline.length - 1].note}
                    </span>
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
