import { Lock, MapPin, Phone, PhoneCall, Truck, X } from 'lucide-react';
import { NAGPUR_CLUSTERS } from '../data/seedData';
import type { ClusterZone, DispatchOrder, SparePart, SupplierNode } from '../types';
import { sanitizePhoneForHref } from '../utils/api';
import { formatInr } from '../utils/format';
import { PartImage } from './PartImage';
import { AvatarCircle } from './AvatarCircle';

interface ClusterDrawerProps {
  open: boolean;
  zone: ClusterZone | null;
  supplier: SupplierNode | null;
  parts: SparePart[];
  suppliers: SupplierNode[];
  dispatches: DispatchOrder[];
  onClose: () => void;
  onLockPart: (part: SparePart) => void;
  onSelectSupplier: (supplier: SupplierNode | null) => void;
  onCallSupplier: (supplier: SupplierNode) => void;
  onOpenDispatchView: () => void;
}

export function ClusterDrawer({
  open,
  zone,
  supplier,
  parts,
  suppliers,
  dispatches,
  onClose,
  onLockPart,
  onSelectSupplier,
  onCallSupplier,
  onOpenDispatchView,
}: ClusterDrawerProps) {
  if (!open || !zone) return null;

  const clusterInfo = NAGPUR_CLUSTERS[zone];
  const zoneSuppliers = suppliers.filter((s) => s.zone === zone);
  const filteredParts = parts.filter((p) =>
    supplier ? p.supplierId === supplier.id : p.zone === zone
  );
  const zoneDispatches = dispatches.filter(
    (d) => d.originZone === zone || d.destinationZone === zone
  );

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${clusterInfo.label} inventory and dispatch drawer`}
    >
      <aside
        className="glass-surface-elevated animate-panel-in-right flex h-full w-full max-w-[480px] flex-col border-l border-[#FB923C]/28 shadow-2xl shadow-black/75"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#FB923C]/18 px-5 py-4">
          <div className="flex items-start gap-3 min-w-0">
            {supplier && (
              <AvatarCircle
                src={supplier.avatarUrl}
                name={supplier.contactName}
                sizeClass="h-11 w-11 mt-0.5"
                ringClass="border-2 border-[#FB923C]/45"
                textSizeClass="text-xs"
              />
            )}
            <div className="min-w-0">
              <p className="font-mono text-[11px] text-[#FACC15]">
                {clusterInfo.code} · {clusterInfo.corridor}
              </p>
              <h2 className="mt-0.5 truncate text-lg font-semibold text-[#FFF7ED]">
                {supplier ? supplier.name : clusterInfo.label}
              </h2>
              {supplier && (
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#BFAEA2]">
                  <span className="text-[#E6DBD2]">{supplier.contactName}</span>
                  <span aria-hidden="true">·</span>
                  <a
                    href={`tel:${sanitizePhoneForHref(supplier.phone)}`}
                    className="inline-flex items-center gap-1 font-mono text-[#2DD4BF] hover:underline"
                  >
                    <Phone className="h-3 w-3 text-[#2DD4BF]" />
                    {supplier.phone}
                  </a>
                  <button
                    type="button"
                    onClick={() => onCallSupplier(supplier)}
                    className="tactile-press inline-flex items-center gap-1 rounded-md bg-[#2DD4BF] px-2 py-0.5 text-[11px] font-semibold text-[#0B0908] hover:bg-[#5EEAD4]"
                  >
                    <PhoneCall className="h-3 w-3" />
                    Call
                  </button>
                </div>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="tactile-press flex h-9 w-9 items-center justify-center rounded-lg border border-[#FB923C]/20 bg-[#120E0C] text-[#D6C7BC] hover:border-[#FB923C]/50 hover:text-[#FFF7ED] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FB923C]"
            aria-label="Close drawer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Supplier filter tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-[#FB923C]/12 px-5 py-3">
          <button
            type="button"
            onClick={() => onSelectSupplier(null)}
            className={`tactile-press rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
              !supplier
                ? 'bg-[#F97316] text-[#0B0908]'
                : 'bg-[#120E0C] text-[#BFAEA2] hover:text-[#FFF7ED]'
            }`}
          >
            All {clusterInfo.label.split(' ')[0]}
          </button>
          {zoneSuppliers.map((sup) => (
            <button
              key={sup.id}
              type="button"
              onClick={() => onSelectSupplier(sup)}
              className={`tactile-press rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                supplier?.id === sup.id
                  ? 'bg-[#F97316] text-[#0B0908]'
                  : 'bg-[#120E0C] text-[#BFAEA2] hover:text-[#FFF7ED]'
              }`}
            >
              {sup.name.split(' ')[0]}
            </button>
          ))}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6">
          {/* Stock Inventory */}
          <section>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-[#FFF7ED]">
                Live Stock Inventory
              </h3>
              <span className="font-mono text-xs tabular-nums text-[#2DD4BF]">
                {filteredParts.length} SKUs ready
              </span>
            </div>

            {filteredParts.length === 0 ? (
              <div className="rounded-xl border border-[#FB923C]/16 bg-[#120E0C]/70 p-6 text-center text-sm text-[#BFAEA2]">
                No stocked parts listed under this node right now.
              </div>
            ) : (
              <div className="divide-y divide-[#FB923C]/12 border-y border-[#FB923C]/15">
                {filteredParts.map((part) => (
                  <div
                    key={part.id}
                    className="flex items-center gap-3.5 py-3.5"
                  >
                    <PartImage
                      src={part.photoUrl}
                      alt={part.name}
                      category={part.category}
                      className="h-14 w-16 shrink-0 rounded-lg border border-[#FB923C]/20"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-[#FFF7ED]">
                        {part.name}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[#BFAEA2]">
                        {part.sku} · Qty {part.stockQty} · {part.etaMinutes} min
                      </p>
                      <div className="mt-1 flex items-center gap-2 text-[11px]">
                        <span className="font-mono font-semibold tabular-nums text-[#FFF7ED]">
                          {formatInr(part.priceInr)}
                        </span>
                        <span aria-hidden="true" className="text-[#8E7C70]">
                          ·
                        </span>
                        <span className={part.photoVerified ? 'text-[#2DD4BF]' : 'text-[#FACC15]'}>
                          {part.photoVerified ? 'Photo Verified' : 'Photo Pending'}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onLockPart(part)}
                      className="tactile-press flex h-9 shrink-0 items-center gap-1 rounded-lg bg-[#F97316] px-3 text-xs font-semibold text-[#0B0908] hover:bg-[#FB923C] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FACC15]"
                    >
                      <Lock className="h-3 w-3" />
                      Lock
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Active Dispatches in Cluster */}
          <section>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-[#FFF7ED]">
                Cluster Dispatches
              </h3>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenDispatchView();
                }}
                className="text-xs font-medium text-[#FB923C] hover:text-[#FACC15] transition-colors"
              >
                Open Tracker
              </button>
            </div>

            {zoneDispatches.length === 0 ? (
              <p className="text-xs text-[#BFAEA2]">
                No active dispatches routed through {clusterInfo.label} yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {zoneDispatches.map((d) => (
                  <div
                    key={d.id}
                    className="rounded-xl border border-[#2DD4BF]/25 bg-[#120E0C]/80 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-[#2DD4BF]">
                        {d.id}
                      </span>
                      <span className="text-xs text-[#FACC15]">{d.stage}</span>
                    </div>
                    <p className="mt-1 text-sm font-medium text-[#FFF7ED] truncate">
                      {d.partName}
                    </p>
                    <div className="mt-1.5 flex items-center gap-2 text-xs text-[#BFAEA2] font-mono tabular-nums">
                      <Truck className="h-3.5 w-3.5 text-[#2DD4BF]" />
                      <span>
                        {d.originZone} → {d.destinationZone} · {d.transitProgress}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-[#FB923C]/15 px-5 py-3 text-xs text-[#BFAEA2]">
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-[#FB923C]" />
            Avg cluster response:{' '}
            <strong className="font-mono tabular-nums text-[#FFF7ED]">
              {Math.round(
                zoneSuppliers.reduce((s, x) => s + x.avgResponseMin, 0) /
                  Math.max(1, zoneSuppliers.length)
              )}{' '}
              min
            </strong>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-medium text-[#D6C7BC] hover:text-[#FFF7ED]"
          >
            Done
          </button>
        </div>
      </aside>
    </div>
  );
}
