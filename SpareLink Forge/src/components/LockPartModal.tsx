import { useState } from 'react';
import { Lock, ShieldCheck, X } from 'lucide-react';
import { CLUSTER_DISTANCES_KM } from '../data/seedData';
import type { AuthSession, BreakdownAlert, ClusterZone, SparePart } from '../types';
import { formatInr } from '../utils/format';
import { PartImage } from './PartImage';

interface LockPartModalProps {
  part: SparePart | null;
  breakdown: BreakdownAlert;
  authSession?: AuthSession | null;
  onClose: () => void;
  onConfirm: (payload: {
    part: SparePart;
    qty: number;
    destinationPlant: string;
    destinationZone: ClusterZone;
    urgency: 'Critical' | 'High' | 'Standard';
    note: string;
  }) => void;
}

export function LockPartModal({
  part,
  breakdown,
  authSession,
  onClose,
  onConfirm,
}: LockPartModalProps) {
  const [qty, setQty] = useState(1);
  const [destinationPlant, setDestinationPlant] = useState(
    authSession?.plantName ?? breakdown.plantName
  );
  const [destinationZone, setDestinationZone] = useState<ClusterZone>(
    authSession?.zone ?? breakdown.zone
  );
  const [urgency, setUrgency] = useState<'Critical' | 'High' | 'Standard'>(
    breakdown.resolved ? 'High' : 'Critical'
  );
  const [note, setNote] = useState('Line breakdown — gate pass pre-approved');

  if (!part) return null;

  const maxQty = Math.max(1, part.stockQty);
  const safeQty = Math.min(Math.max(1, qty), maxQty);
  const totalInr = safeQty * part.priceInr;
  const distKm = CLUSTER_DISTANCES_KM[part.zone][destinationZone];
  const hoursSaved = Math.max(1, part.oemLeadHours - part.etaMinutes / 60);
  const projectedSavings = Math.round(
    (breakdown.oemWaitHours - part.etaMinutes / 60) * 60 * breakdown.burnRatePerMin
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirm({
      part,
      qty: safeQty,
      destinationPlant: destinationPlant.trim() || breakdown.plantName,
      destinationZone,
      urgency,
      note: note.trim(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-[3px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Lock part and request dispatch for ${part.name}`}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="glass-surface-elevated animate-modal-in w-full max-w-lg rounded-2xl p-6 shadow-2xl shadow-black/75 space-y-5"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#FB923C]/16 pb-4">
          <div>
            <p className="font-mono text-[11px] text-[#FACC15]">
              {part.sku} · {part.zone} → {destinationZone} ({distKm} km)
            </p>
            <h2 className="mt-0.5 text-lg font-semibold text-[#FFF7ED]">
              Lock Part &amp; Request Dispatch
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="tactile-press flex h-8 w-8 items-center justify-center rounded-lg border border-[#FB923C]/22 bg-[#120E0C] text-[#D6C7BC] hover:text-[#FFF7ED]"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Selected Part Summary */}
        <div className="flex items-center gap-3.5 rounded-xl border border-[#FB923C]/16 bg-[#120E0C]/85 p-3.5">
          <PartImage
            src={part.photoUrl}
            alt={part.name}
            category={part.category}
            className="h-16 w-20 shrink-0 rounded-lg border border-[#FB923C]/20"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-[#FFF7ED]">{part.name}</p>
            <p className="mt-0.5 text-xs text-[#C7B8AC] truncate">{part.supplierName}</p>
            <p className="mt-1 font-mono text-xs tabular-nums text-[#2DD4BF]">
              {formatInr(part.priceInr)}/unit · {part.stockQty} available · {part.etaMinutes} min ETA
            </p>
          </div>
        </div>

        {/* Fields */}
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-[#D6C7BC] mb-1">
              Destination Plant
            </label>
            <input
              type="text"
              value={destinationPlant}
              onChange={(e) => setDestinationPlant(e.target.value)}
              className="h-10 w-full rounded-lg border border-[#FB923C]/24 bg-[#0E0B09] px-3 text-sm text-[#FFF7ED] focus:border-[#FB923C] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#D6C7BC] mb-1">
              Delivery Cluster
            </label>
            <select
              value={destinationZone}
              onChange={(e) => setDestinationZone(e.target.value as ClusterZone)}
              className="h-10 w-full rounded-lg border border-[#FB923C]/24 bg-[#0E0B09] px-3 text-sm text-[#FFF7ED] focus:border-[#FB923C] focus:outline-none"
            >
              <option value="MIDC Hingna">MIDC Hingna</option>
              <option value="MIHAN">MIHAN</option>
              <option value="Butibori">Butibori</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#D6C7BC] mb-1">
              Quantity (max {maxQty})
            </label>
            <input
              type="number"
              min={1}
              max={maxQty}
              value={safeQty}
              onChange={(e) => setQty(Number(e.target.value))}
              className="h-10 w-full rounded-lg border border-[#FB923C]/24 bg-[#0E0B09] px-3 font-mono text-sm tabular-nums text-[#FFF7ED] focus:border-[#FB923C] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#D6C7BC] mb-1">
              Urgency Tier
            </label>
            <select
              value={urgency}
              onChange={(e) => setUrgency(e.target.value as 'Critical' | 'High' | 'Standard')}
              className="h-10 w-full rounded-lg border border-[#FB923C]/24 bg-[#0E0B09] px-3 text-sm text-[#FFF7ED] focus:border-[#FB923C] focus:outline-none"
            >
              <option value="Critical">Critical (Line Down)</option>
              <option value="High">High (Degraded Output)</option>
              <option value="Standard">Standard Same-Shift</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#D6C7BC] mb-1">
            Dispatch &amp; Gate Note
          </label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Security gate, bay number, or verification note"
            className="h-10 w-full rounded-lg border border-[#FB923C]/24 bg-[#0E0B09] px-3 text-sm text-[#FFF7ED] placeholder:text-[#8E7C70] focus:border-[#FB923C] focus:outline-none"
          />
        </div>

        {/* Savings Preview */}
        <div className="flex items-center justify-between gap-3 rounded-xl border border-[#2DD4BF]/30 bg-[#2DD4BF]/10 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 shrink-0 text-[#2DD4BF]" />
            <div>
              <p className="text-xs font-medium text-[#99F6E4]">
                {breakdown.resolved
                  ? `Saves ~${hoursSaved.toFixed(1)}h vs OEM lead time`
                  : 'Freezes active downtime burn-rate counter'}
              </p>
              <p className="font-mono text-[11px] tabular-nums text-[#C7B8AC]">
                Order total: {formatInr(totalInr)} · Estimated savings: {formatInr(Math.max(0, projectedSavings))}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="tactile-press h-10 rounded-lg border border-[#FB923C]/22 px-4 text-xs font-medium text-[#D6C7BC] hover:text-[#FFF7ED]"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="tactile-press flex h-10 items-center gap-1.5 rounded-lg bg-[#F97316] px-5 text-xs font-semibold text-[#0B0908] hover:bg-[#FB923C]"
          >
            <Lock className="h-3.5 w-3.5" />
            Confirm Lock &amp; Dispatch
          </button>
        </div>
      </form>
    </div>
  );
}
