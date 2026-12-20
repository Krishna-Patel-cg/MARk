import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  MessageCircle,
  Phone,
  PhoneCall,
  PhoneOff,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { CallLogEntry, SupplierNode } from '../types';
import {
  apiLogCall,
  sanitizePhoneForHref,
  sanitizePhoneForWhatsapp,
} from '../utils/api';
import { AvatarCircle } from './AvatarCircle';

interface CallSupplierModalProps {
  supplier: SupplierNode | null;
  authToken: string | null;
  callerName: string;
  onClose: () => void;
  onCallLogged?: (call: CallLogEntry) => void;
}

type CallState = 'idle' | 'ringing' | 'connected' | 'ended';

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function CallSupplierModal({
  supplier,
  authToken,
  callerName,
  onClose,
  onCallLogged,
}: CallSupplierModalProps) {
  const [callState, setCallState] = useState<CallState>('idle');
  const [durationSec, setDurationSec] = useState(0);
  const [muted, setMuted] = useState(false);
  const [copied, setCopied] = useState(false);
  const [note, setNote] = useState('');
  const [loggedMsg, setLoggedMsg] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);
  const ringRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    setCallState('idle');
    setDurationSec(0);
    setNote('');
    setLoggedMsg(null);
    setCopied(false);
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (ringRef.current) window.clearTimeout(ringRef.current);
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, [supplier?.id]);

  if (!supplier) return null;

  const cleanHref = sanitizePhoneForHref(supplier.phone);
  const cleanWa = sanitizePhoneForWhatsapp(supplier.phone);

  const playSubtleTone = (freq: number, ms: number) => {
    if (muted) return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = audioCtxRef.current ?? new AudioCtx();
      audioCtxRef.current = ctx;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.value = 0.04;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      window.setTimeout(() => {
        osc.stop();
        osc.disconnect();
      }, ms);
    } catch {
      // browser audio autoplay blocked; ignore
    }
  };

  const handleStartCall = () => {
    setLoggedMsg(null);
    setDurationSec(0);
    setCallState('ringing');
    playSubtleTone(440, 260);
    ringRef.current = window.setTimeout(() => {
      setCallState('connected');
      playSubtleTone(660, 140);
      timerRef.current = window.setInterval(() => {
        setDurationSec((s) => s + 1);
      }, 1000);
    }, 1800);
  };

  const handleEndCall = async () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (ringRef.current) {
      window.clearTimeout(ringRef.current);
      ringRef.current = null;
    }
    const finalStatus: CallLogEntry['status'] =
      callState === 'connected' ? 'Connected' : 'Missed';
    const finalSec = callState === 'connected' ? Math.max(1, durationSec) : 0;
    setCallState('ended');

    const saved = await apiLogCall(
      {
        supplierId: supplier.id,
        supplierName: supplier.name,
        phone: supplier.phone,
        callerName,
        status: finalStatus,
        durationSec: finalSec,
        note: note.trim() || undefined,
      },
      authToken
    );
    if (saved) {
      setLoggedMsg(`Call logged (${finalStatus}${finalSec > 0 ? ` · ${formatDuration(finalSec)}` : ''})`);
      onCallLogged?.(saved);
    }
  };

  const handleCopyNumber = async () => {
    try {
      await navigator.clipboard.writeText(supplier.phone);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleExternalAction = async (status: 'Dialer Opened' | 'WhatsApp Opened') => {
    const saved = await apiLogCall(
      {
        supplierId: supplier.id,
        supplierName: supplier.name,
        phone: supplier.phone,
        callerName,
        status,
        durationSec: 0,
        note: note.trim() || undefined,
      },
      authToken
    );
    if (saved) {
      setLoggedMsg(`Logged: ${status}`);
      onCallLogged?.(saved);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-[3px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Call ${supplier.name}`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-surface-elevated animate-modal-in w-full max-w-md rounded-2xl p-6 shadow-2xl shadow-black/80 space-y-5"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <AvatarCircle
              src={supplier.avatarUrl}
              name={supplier.contactName}
              sizeClass="h-14 w-14"
              ringClass={`border-2 ${
                callState === 'connected'
                  ? 'border-[#2DD4BF] shadow-[0_0_20px_rgba(45,212,191,0.4)]'
                  : callState === 'ringing'
                    ? 'border-[#FACC15] animate-pulse'
                    : 'border-[#FB923C]/50'
              }`}
              textSizeClass="text-base"
            />
            <div className="min-w-0">
              <p className="font-mono text-[11px] text-[#FACC15]">{supplier.zone}</p>
              <h2 className="truncate text-lg font-semibold text-[#FFF7ED]">{supplier.name}</h2>
              <p className="text-xs text-[#C7B8AC] truncate">{supplier.contactName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="tactile-press flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#FB923C]/22 bg-[#120E0C] text-[#D6C7BC] hover:text-[#FFF7ED]"
            aria-label="Close call dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Connect Number Bar */}
        <div className="flex items-center justify-between gap-3 rounded-xl border border-[#2DD4BF]/30 bg-[#0E0B09] px-4 py-3">
          <div>
            <p className="text-[11px] text-[#BFAEA2]">Supplier Connect Number</p>
            <p className="font-mono text-lg font-bold tracking-wide text-[#2DD4BF]">
              {supplier.phone}
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyNumber}
            className="tactile-press flex h-9 items-center gap-1.5 rounded-lg border border-[#FB923C]/28 bg-[#1A1412] px-3 text-xs font-medium text-[#FFF7ED] hover:border-[#FB923C]/60"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#2DD4BF]" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-[#FB923C]" />
                Copy
              </>
            )}
          </button>
        </div>

        {/* Live Call Status Box */}
        <div className="rounded-xl border border-[#FB923C]/18 bg-[#120E0C]/90 px-4 py-4 text-center">
          {callState === 'idle' && (
            <p className="text-xs text-[#C7B8AC]">
              Start an in-app call log, open your phone dialer, or message on WhatsApp.
            </p>
          )}
          {callState === 'ringing' && (
            <div className="space-y-1">
              <p className="font-mono text-sm font-semibold text-[#FACC15] animate-pulse">
                Dialing {supplier.contactName}...
              </p>
              <p className="text-[11px] text-[#BFAEA2]">Connecting over Nagpur Dispatch Desk</p>
            </div>
          )}
          {callState === 'connected' && (
            <div className="space-y-1">
              <p className="font-mono text-xs uppercase tracking-wider text-[#2DD4BF]">
                Connected Live
              </p>
              <p className="font-mono text-3xl font-bold tabular-nums text-[#FFF7ED]">
                {formatDuration(durationSec)}
              </p>
            </div>
          )}
          {callState === 'ended' && (
            <p className="font-mono text-sm text-[#99F6E4]">
              {loggedMsg || 'Call ended & saved to backend.'}
            </p>
          )}
        </div>

        {/* Optional Note */}
        <div>
          <label className="block text-xs font-medium text-[#D6C7BC] mb-1">
            Quick Call Note (optional)
          </label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Confirming 6205-2RS qty 2 ready at gate"
            className="h-10 w-full rounded-lg border border-[#FB923C]/24 bg-[#0E0B09] px-3 text-xs text-[#FFF7ED] placeholder:text-[#8E7C70] focus:border-[#FB923C] focus:outline-none"
          />
        </div>

        {/* Call Controls */}
        <div className="flex items-center gap-2.5">
          {callState === 'ringing' || callState === 'connected' ? (
            <>
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                className="tactile-press flex h-11 w-12 shrink-0 items-center justify-center rounded-xl border border-[#FB923C]/28 bg-[#1A1412] text-[#FFF7ED]"
                aria-label={muted ? 'Unmute call tone' : 'Mute call tone'}
              >
                {muted ? <VolumeX className="h-4 w-4 text-[#FB923C]" /> : <Volume2 className="h-4 w-4 text-[#2DD4BF]" />}
              </button>
              <button
                type="button"
                onClick={handleEndCall}
                className="tactile-press flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-red-500 text-sm font-semibold text-white hover:bg-red-400"
              >
                <PhoneOff className="h-4 w-4" />
                End &amp; Log Call
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={handleStartCall}
              className="tactile-press flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#2DD4BF] text-sm font-semibold text-[#0B0908] hover:bg-[#5EEAD4]"
            >
              <PhoneCall className="h-4 w-4 stroke-[2.2]" />
              {callState === 'ended' ? 'Call Again' : 'Start Live Call'}
            </button>
          )}
        </div>

        {/* Direct Phone Dialer & WhatsApp Links */}
        <div className="grid grid-cols-2 gap-2.5 pt-1 border-t border-[#FB923C]/14">
          <a
            href={`tel:${cleanHref}`}
            onClick={() => handleExternalAction('Dialer Opened')}
            className="tactile-press flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#F97316] text-xs font-semibold text-[#0B0908] hover:bg-[#FB923C]"
          >
            <Phone className="h-3.5 w-3.5 stroke-[2.3]" />
            Phone Dialer
          </a>
          <a
            href={`https://wa.me/${cleanWa}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => handleExternalAction('WhatsApp Opened')}
            className="tactile-press flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#2DD4BF]/45 bg-[#2DD4BF]/12 text-xs font-semibold text-[#99F6E4] hover:bg-[#2DD4BF]/22"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            WhatsApp
          </a>
        </div>

        {loggedMsg && callState !== 'ended' && (
          <p className="text-center font-mono text-[11px] text-[#2DD4BF]">{loggedMsg}</p>
        )}
      </div>
    </div>
  );
}
