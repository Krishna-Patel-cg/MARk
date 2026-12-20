import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, AlertTriangle, X } from 'lucide-react';
import { AuthModal, type AuthModalMode } from './components/AuthModal';
import { BubbleFlowCanvas } from './components/BubbleFlowCanvas';
import { CallSupplierModal } from './components/CallSupplierModal';
import { ClickBurstLayer } from './components/ClickBurstLayer';
import { ClusterDrawer } from './components/ClusterDrawer';
import { CommandCenter } from './components/CommandCenter';
import { CommandPaletteModal } from './components/CommandPaletteModal';
import { DispatchTracker } from './components/DispatchTracker';
import { FaqSection } from './components/FaqSection';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { LiveAndDataView } from './components/LiveAndDataView';
import { LockPartModal } from './components/LockPartModal';
import { MessyDataNormalizer } from './components/MessyDataNormalizer';
import { PartFinder } from './components/PartFinder';
import { PhotoProofModal, type PhotoInspectorTarget } from './components/PhotoProofModal';
import {
  CLUSTER_DISTANCES_KM,
  getPartGallery,
  INITIAL_BREAKDOWN,
  RIDER_POOL,
  SEED_DISPATCHES,
  SEED_PARTS,
  SEED_SUPPLIERS,
  SIMULATED_BREAKDOWNS,
  SUPPLIER_AVATARS,
} from './data/seedData';
import {
  DISPATCH_STAGES,
  type ActiveView,
  type AuthSession,
  type BreakdownAlert,
  type BubbleConfig,
  type CallLogEntry,
  type ClusterZone,
  type DispatchOrder,
  type SparePart,
  type SupplierNode,
} from './types';
import {
  apiFetchSuppliers,
  apiLogout,
  apiSyncDispatch,
  apiUpdateProfile,
} from './utils/api';
import { formatInr, formatTimeNow } from './utils/format';

const STORAGE_KEY = 'sparelink_forge_state_v1';

interface PersistedState {
  parts: SparePart[];
  dispatches: DispatchOrder[];
  breakdown: BreakdownAlert;
  bubbleConfig: BubbleConfig;
  simCursor: number;
}

const DEFAULT_BUBBLE_CONFIG: BubbleConfig = {
  enabled: true,
  density: 30,
  speed: 1.0,
};

function loadInitialState(): PersistedState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (
        Array.isArray(parsed.parts) &&
        parsed.parts.length > 0 &&
        Array.isArray(parsed.dispatches) &&
        parsed.breakdown
      ) {
        return {
          parts: parsed.parts,
          dispatches: parsed.dispatches.map((d) => ({ ...d, transitRunning: false })),
          breakdown: parsed.breakdown,
          bubbleConfig: DEFAULT_BUBBLE_CONFIG,
          simCursor: typeof parsed.simCursor === 'number' ? parsed.simCursor : 0,
        };
      }
    }
  } catch {
    // ignore corrupt storage
  }
  return {
    parts: SEED_PARTS,
    dispatches: SEED_DISPATCHES,
    breakdown: INITIAL_BREAKDOWN,
    bubbleConfig: DEFAULT_BUBBLE_CONFIG,
    simCursor: 0,
  };
}

interface ToastMessage {
  id: number;
  tone: 'mint' | 'copper';
  text: string;
}

export default function App() {
  const [persisted, setPersisted] = useState<PersistedState>(() => loadInitialState());
  const { parts, dispatches, breakdown, simCursor } = persisted;

  const [activeView, setActiveView] = useState<ActiveView>('command');
  const [finderQuery, setFinderQuery] = useState('');
  const [paletteOpen, setPaletteOpen] = useState(false);

  // Cluster Radar Drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedZone, setSelectedZone] = useState<ClusterZone | null>(null);
  const [selectedSupplier, setSelectedSupplier] = useState<SupplierNode | null>(null);

  // Modals & Backend State (tokens strictly in JS memory, never in localStorage)
  const [suppliers, setSuppliers] = useState<SupplierNode[]>(SEED_SUPPLIERS);
  const [recentCalls, setRecentCalls] = useState<CallLogEntry[]>([]);
  const [lockTarget, setLockTarget] = useState<SparePart | null>(null);
  const [callTarget, setCallTarget] = useState<SupplierNode | null>(null);
  const [photoTarget, setPhotoTarget] = useState<PhotoInspectorTarget | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>('login');
  const [authSession, setAuthSession] = useState<AuthSession | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    apiFetchSuppliers().then((list) => {
      if (list.length > 0) {
        setSuppliers(
          list.map((s) => ({
            ...s,
            avatarUrl: SUPPLIER_AVATARS[s.id] ?? s.avatarUrl,
          }))
        );
      }
    }).catch(() => {});
  }, []);

  useEffect(() => {
    const onQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  const handleOpenAuth = (mode: AuthModalMode) => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  };

  const handleAuthSuccess = (session: AuthSession, token: string, mode: AuthModalMode) => {
    setAuthSession(session);
    setAuthToken(token);
    pushToast(
      'mint',
      mode === 'signup'
        ? `Account saved on server! Welcome, ${session.fullName} (${session.zone}).`
        : `Welcome back, ${session.fullName}. Connected to backend.`
    );
  };

  const handleLogout = () => {
    apiLogout(authToken);
    setAuthToken(null);
    setAuthSession(null);
    pushToast('copper', 'Logged out cleanly.');
  };

  const handleUpdateAvatar = async (avatarUrl: string) => {
    if (!authSession || !authToken) return;
    const next = await apiUpdateProfile(authToken, { avatarUrl });
    if (next) {
      setAuthSession(next);
      pushToast('mint', 'Profile photo saved on server.');
    }
  };

  // Transient notification banner
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const pushToast = useCallback((tone: 'mint' | 'copper', text: string) => {
    const id = Date.now();
    setToast({ id, tone, text });
    window.setTimeout(() => {
      setToast((prev) => (prev && prev.id === id ? null : prev));
    }, 4200);
  }, []);

  // Persist to localStorage whenever core state updates
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(persisted));
    } catch {
      // ignore quota errors
    }
  }, [persisted]);

  // Global Ctrl+K / Cmd+K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Live Transit Progress Simulation loop
  const anyRunning = dispatches.some((d) => d.transitRunning && d.stage !== 'Delivered');
  useEffect(() => {
    if (!anyRunning) return;
    const id = window.setInterval(() => {
      setPersisted((prev) => ({
        ...prev,
        dispatches: prev.dispatches.map((order) => {
          if (!order.transitRunning || order.stage === 'Delivered') return order;
          const nextProgress = Math.min(100, order.transitProgress + 4);
          if (nextProgress >= 100) {
            const hasDelivered = order.timeline.some((t) => t.stage === 'Delivered');
            return {
              ...order,
              transitProgress: 100,
              transitRunning: false,
              stage: 'Delivered',
              timeline: hasDelivered
                ? order.timeline
                : [
                    ...order.timeline,
                    {
                      stage: 'Delivered',
                      timestamp: formatTimeNow(),
                      note: `Received at ${order.destinationPlant} gate by shift supervisor`,
                    },
                  ],
            };
          }
          const stageIdx = DISPATCH_STAGES.indexOf(order.stage);
          const shouldPromoteDispatched = stageIdx < 3 && nextProgress >= 48;
          return {
            ...order,
            transitProgress: nextProgress,
            stage: shouldPromoteDispatched ? 'Dispatched' : order.stage,
            timeline: shouldPromoteDispatched
              ? [
                  ...order.timeline,
                  {
                    stage: 'Dispatched',
                    timestamp: formatTimeNow(),
                    note: `Rider ${order.riderName} cleared ${order.originZone} exit corridor`,
                  },
                ]
              : order.timeline,
          };
        }),
      }));
    }, 350);
    return () => window.clearInterval(id);
  }, [anyRunning]);

  const handleSelectCluster = (zone: ClusterZone) => {
    setSelectedZone(zone);
    setSelectedSupplier(null);
    setDrawerOpen(true);
  };

  const handleSelectSupplier = (supplier: SupplierNode) => {
    setSelectedZone(supplier.zone);
    setSelectedSupplier(supplier);
    setDrawerOpen(true);
  };

  const handleSimulateBreakdown = () => {
    const preset = SIMULATED_BREAKDOWNS[simCursor % SIMULATED_BREAKDOWNS.length];
    const nextAlert: BreakdownAlert = {
      ...preset,
      id: `brk-${Date.now()}`,
      startedAt: Date.now() - 1000 * 60 * 3, // start with 3 min elapsed
      resolved: false,
    };
    setPersisted((prev) => ({
      ...prev,
      breakdown: nextAlert,
      simCursor: prev.simCursor + 1,
    }));
    setActiveView('command');
    setSelectedZone(nextAlert.zone);
    pushToast(
      'copper',
      `New breakdown injected in ${nextAlert.zone}: ${nextAlert.machineName} (${formatInr(nextAlert.burnRatePerMin)}/min)`
    );
  };

  const handleOpenFinderWithQuery = (q: string) => {
    setFinderQuery(q);
    setActiveView('finder');
  };

  const handleConfirmLock = ({
    part,
    qty,
    destinationPlant,
    destinationZone,
    urgency,
    note,
  }: {
    part: SparePart;
    qty: number;
    destinationPlant: string;
    destinationZone: ClusterZone;
    urgency: 'Critical' | 'High' | 'Standard';
    note: string;
  }) => {
    const nowTime = formatTimeNow();
    const rider = RIDER_POOL[dispatches.length % RIDER_POOL.length];
    const supplier = suppliers.find((s) => s.id === part.supplierId);
    const distKm = CLUSTER_DISTANCES_KM[part.zone][destinationZone];
    const orderId = `DSP-2026-${420 + dispatches.length}`;

    const newDispatch: DispatchOrder = {
      id: orderId,
      partId: part.id,
      sku: part.sku,
      partName: part.name,
      brand: part.brand,
      category: part.category,
      qty,
      unitPriceInr: part.priceInr,
      totalPriceInr: qty * part.priceInr,
      originZone: part.zone,
      supplierName: part.supplierName,
      supplierContact: supplier?.phone ?? '+91 98230 00112',
      destinationPlant,
      destinationZone,
      distanceKm: distKm,
      etaMinutes: part.etaMinutes,
      riderName: rider.name,
      riderVehicle: rider.vehicle,
      stage: 'Requested',
      transitProgress: 8,
      transitRunning: false,
      photoUrl: part.photoUrl,
      photoVerified: part.photoVerified,
      photoBatchCode: part.photoBatchCode,
      photoCaption: part.photoCaption,
      photoChecklist: part.photoChecklist,
      urgency,
      createdAt: nowTime,
      note,
      timeline: [
        {
          stage: 'Requested',
          timestamp: nowTime,
          note: note || `Emergency lock confirmed for ${destinationPlant}`,
        },
      ],
    };

    setPersisted((prev) => {
      const updatedParts = prev.parts.map((p) =>
        p.id === part.id ? { ...p, stockQty: Math.max(0, p.stockQty - qty) } : p
      );

      let nextBreakdown = prev.breakdown;
      if (!prev.breakdown.resolved) {
        const elapsedMin = Math.max(0, (Date.now() - prev.breakdown.startedAt) / 60000);
        const frozenLoss = Math.round(elapsedMin * prev.breakdown.burnRatePerMin);
        const hoursReclaimed = Math.max(1, prev.breakdown.oemWaitHours - part.etaMinutes / 60);
        const savedInr = Math.max(
          0,
          Math.round(hoursReclaimed * 60 * prev.breakdown.burnRatePerMin - frozenLoss)
        );
        nextBreakdown = {
          ...prev.breakdown,
          resolved: true,
          resolvedAt: Date.now(),
          lockedPartId: part.id,
          lockedPartName: part.name,
          downtimeFrozenInr: frozenLoss,
          hoursReclaimed,
          savedInr,
        };
      }

      return {
        ...prev,
        parts: updatedParts,
        dispatches: [newDispatch, ...prev.dispatches],
        breakdown: nextBreakdown,
      };
    });

    apiSyncDispatch({
      id: orderId,
      sku: part.sku,
      partName: part.name,
      supplierName: part.supplierName,
      destinationPlant,
      destinationZone,
      stage: 'Requested',
      totalPriceInr: qty * part.priceInr,
    });

    setLockTarget(null);
    setDrawerOpen(false);
    setActiveView('dispatch');
    pushToast(
      'mint',
      `Locked ${part.sku} · Dispatch ${orderId} created (${part.etaMinutes} min ETA)`
    );
  };

  const handleCommitNormalizedParts = (incoming: SparePart[]) => {
    setPersisted((prev) => {
      const existingSkus = new Set(prev.parts.map((p) => p.sku));
      const fresh = incoming.filter((p) => !existingSkus.has(p.sku));
      const updated = prev.parts.map((p) => {
        const match = incoming.find((inc) => inc.sku === p.sku);
        return match ? { ...p, stockQty: p.stockQty + match.stockQty, fromNormalizer: true } : p;
      });
      return {
        ...prev,
        parts: [...fresh, ...updated],
      };
    });
    pushToast(
      'mint',
      `${incoming.length} normalized catalog entries pushed live to Smart Part Finder.`
    );
  };

  const handleAdvanceStage = (dispatchId: string) => {
    const STAGE_NOTES: Record<string, string> = {
      Confirmed: 'Supplier confirmed bin pull & reservation lock',
      'Photo Verified': 'Batch stamping & dimensions approved via Photo Proof Inspector',
      Dispatched: 'Sealed dispatch pouch handed over to express Nagpur courier',
      Delivered: 'Part received at factory gate & logged by maintenance supervisor',
    };

    setPersisted((prev) => ({
      ...prev,
      dispatches: prev.dispatches.map((order) => {
        if (order.id !== dispatchId) return order;
        const idx = DISPATCH_STAGES.indexOf(order.stage);
        if (idx >= DISPATCH_STAGES.length - 1) return order;
        const nextStage = DISPATCH_STAGES[idx + 1];
        const nextProgress =
          nextStage === 'Confirmed'
            ? Math.max(order.transitProgress, 20)
            : nextStage === 'Photo Verified'
              ? Math.max(order.transitProgress, 35)
              : nextStage === 'Dispatched'
                ? Math.max(order.transitProgress, 62)
                : 100;

        return {
          ...order,
          stage: nextStage,
          photoVerified: nextStage === 'Photo Verified' || idx >= 1 ? true : order.photoVerified,
          transitProgress: nextProgress,
          transitRunning: nextStage === 'Delivered' ? false : order.transitRunning,
          timeline: [
            ...order.timeline,
            {
              stage: nextStage,
              timestamp: formatTimeNow(),
              note: STAGE_NOTES[nextStage] ?? `Stage updated to ${nextStage}`,
            },
          ],
        };
      }),
    }));
  };

  const handleApproveDispatchPhoto = (dispatchId: string) => {
    setPersisted((prev) => ({
      ...prev,
      dispatches: prev.dispatches.map((order) => {
        if (order.id !== dispatchId) return order;
        const idx = DISPATCH_STAGES.indexOf(order.stage);
        const promote = idx < 2;
        return {
          ...order,
          photoVerified: true,
          stage: promote ? 'Photo Verified' : order.stage,
          transitProgress: promote ? Math.max(order.transitProgress, 35) : order.transitProgress,
          timeline: promote
            ? [
                ...order.timeline,
                {
                  stage: 'Photo Verified',
                  timestamp: formatTimeNow(),
                  note: 'Photo proof inspected & verified manually by plant engineer',
                },
              ]
            : order.timeline,
        };
      }),
    }));
    pushToast('mint', 'Photo proof verified and approved for dispatch.');
  };

  const handleToggleTransit = (dispatchId: string) => {
    setPersisted((prev) => ({
      ...prev,
      dispatches: prev.dispatches.map((order) => {
        if (order.id !== dispatchId || order.stage === 'Delivered') return order;
        return { ...order, transitRunning: !order.transitRunning };
      }),
    }));
  };

  const handleCompleteTransit = (dispatchId: string) => {
    setPersisted((prev) => ({
      ...prev,
      dispatches: prev.dispatches.map((order) => {
        if (order.id !== dispatchId) return order;
        const missingDelivered = !order.timeline.some((t) => t.stage === 'Delivered');
        return {
          ...order,
          stage: 'Delivered',
          photoVerified: true,
          transitProgress: 100,
          transitRunning: false,
          timeline: missingDelivered
            ? [
                ...order.timeline,
                {
                  stage: 'Delivered',
                  timestamp: formatTimeNow(),
                  note: `Arrived at ${order.destinationPlant} security gate`,
                },
              ]
            : order.timeline,
        };
      }),
    }));
    pushToast('mint', 'Transit completed — part arrived at factory gate.');
  };

  const handleResetDemo = () => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    setPersisted({
      parts: SEED_PARTS,
      dispatches: SEED_DISPATCHES,
      breakdown: {
        ...INITIAL_BREAKDOWN,
        startedAt: Date.now() - 1000 * 60 * 14,
      },
      bubbleConfig: DEFAULT_BUBBLE_CONFIG,
      simCursor: 0,
    });
    setFinderQuery('');
    setSelectedZone(null);
    setSelectedSupplier(null);
    setDrawerOpen(false);
    pushToast('copper', 'Demo state cleared and restored to initial Nagpur snapshot.');
  };

  const openDispatchCount = dispatches.filter((d) => d.stage !== 'Delivered').length;
  const normalizedPartIds = parts.filter((p) => p.fromNormalizer).map((p) => p.id);

  return (
    <div className="relative min-h-screen flex flex-col text-[#F5EFEA]">
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Mandatory Ambient Top-to-Bottom Flowing Bubbles (permanently active behind UI) */}
      <BubbleFlowCanvas config={DEFAULT_BUBBLE_CONFIG} />

      {/* Mandatory Global Click Ripple & Radial Burst Engine */}
      <ClickBurstLayer />

      {/* Persistent Top Header */}
      <div className="relative z-30">
        <Header
          activeView={activeView}
          onNavigate={setActiveView}
          openDispatchCount={openDispatchCount}
          onOpenCommandPalette={() => setPaletteOpen(true)}
          authSession={authSession}
          onOpenAuth={handleOpenAuth}
          onLogout={handleLogout}
          onUpdateAvatar={handleUpdateAvatar}
        />
      </div>

      {/* Transient Toast Banner */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-md animate-modal-in">
          <div
            className={`glass-surface-elevated flex items-center gap-3 rounded-xl px-4 py-3 text-xs font-medium shadow-2xl shadow-black/70 ${
              toast.tone === 'mint'
                ? 'border-[#2DD4BF]/45 text-[#99F6E4]'
                : 'border-[#F97316]/50 text-[#FED7AA]'
            }`}
          >
            {toast.tone === 'mint' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2DD4BF]" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0 text-[#FB923C]" />
            )}
            <span className="leading-snug">{toast.text}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="ml-1 text-[#BFAEA2] hover:text-[#FFF7ED]"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content Container */}
      <main className="relative z-10 mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 sm:py-7">
        {activeView === 'command' && (
          <CommandCenter
            breakdown={breakdown}
            parts={parts}
            suppliers={suppliers}
            dispatches={dispatches}
            selectedZone={selectedZone}
            selectedSupplierId={selectedSupplier?.id ?? null}
            onSelectCluster={handleSelectCluster}
            onSelectSupplier={handleSelectSupplier}
            onLockPart={setLockTarget}
            onInspectPhoto={(part) =>
              setPhotoTarget({
                title: part.name,
                sku: part.sku,
                category: part.category,
                supplierName: part.supplierName,
                photoUrl: part.photoUrl,
                photoGallery: part.photoGallery ?? getPartGallery(part.category, part.photoUrl),
                photoVerified: part.photoVerified,
                photoCaption: part.photoCaption,
                photoBatchCode: part.photoBatchCode,
                photoChecklist: part.photoChecklist,
              })
            }
            onNavigate={setActiveView}
            onOpenFinderWithQuery={handleOpenFinderWithQuery}
            onSimulateBreakdown={handleSimulateBreakdown}
            onCallSupplier={setCallTarget}
            authSession={authSession}
            onOpenAuth={handleOpenAuth}
          />
        )}

        {activeView === 'finder' && (
          <PartFinder
            parts={parts}
            suppliers={suppliers}
            query={finderQuery}
            onQueryChange={setFinderQuery}
            onLockPart={setLockTarget}
            onOpenPhotoInspector={(part) =>
              setPhotoTarget({
                title: part.name,
                sku: part.sku,
                category: part.category,
                supplierName: part.supplierName,
                photoUrl: part.photoUrl,
                photoGallery: part.photoGallery ?? getPartGallery(part.category, part.photoUrl),
                photoVerified: part.photoVerified,
                photoCaption: part.photoCaption,
                photoBatchCode: part.photoBatchCode,
                photoChecklist: part.photoChecklist,
              })
            }
          />
        )}

        {activeView === 'normalizer' && (
          <MessyDataNormalizer
            normalizedPartIds={normalizedPartIds}
            onCommitNormalizedParts={handleCommitNormalizedParts}
            onSearchNormalized={handleOpenFinderWithQuery}
          />
        )}

        {activeView === 'dispatch' && (
          <DispatchTracker
            dispatches={dispatches}
            onAdvanceStage={handleAdvanceStage}
            onToggleTransit={handleToggleTransit}
            onCompleteTransit={handleCompleteTransit}
            onOpenPhotoInspector={(dispatch) =>
              setPhotoTarget({
                title: dispatch.partName,
                sku: dispatch.sku,
                category: dispatch.category,
                supplierName: dispatch.supplierName,
                photoUrl: dispatch.photoUrl,
                photoGallery: dispatch.photoGallery ?? getPartGallery(dispatch.category, dispatch.photoUrl),
                photoVerified: dispatch.photoVerified,
                photoCaption: dispatch.photoCaption,
                photoBatchCode: dispatch.photoBatchCode,
                photoChecklist: dispatch.photoChecklist,
                dispatchId: dispatch.id,
              })
            }
            onResetDemo={handleResetDemo}
            onOpenFinder={() => setActiveView('finder')}
          />
        )}
        {activeView === 'live' && (
          <LiveAndDataView
            suppliers={suppliers}
            onSupplierUpdated={(updated) => {
              setSuppliers((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
              pushToast('mint', `Updated connect number for ${updated.name}.`);
            }}
            authSession={authSession}
            authToken={authToken}
            adminToken={adminToken}
            onAdminTokenChange={setAdminToken}
            onCallSupplier={setCallTarget}
            recentCalls={recentCalls}
            onCallsRefreshed={setRecentCalls}
          />
        )}
      </main>

      {/* FAQ Section Above Footer */}
      <FaqSection />

      {/* Multi-Column Footer */}
      <Footer
        onNavigate={setActiveView}
        onSelectCluster={handleSelectCluster}
        onOpenCommandPalette={() => setPaletteOpen(true)}
        onOpenAuth={handleOpenAuth}
        onSimulateBreakdown={handleSimulateBreakdown}
      />

      {/* Cluster Radar Slide-Over Drawer */}
      <ClusterDrawer
        open={drawerOpen}
        zone={selectedZone}
        supplier={selectedSupplier}
        parts={parts}
        suppliers={suppliers}
        dispatches={dispatches}
        onClose={() => setDrawerOpen(false)}
        onLockPart={(part) => {
          setDrawerOpen(false);
          setLockTarget(part);
        }}
        onSelectSupplier={setSelectedSupplier}
        onCallSupplier={setCallTarget}
        onOpenDispatchView={() => setActiveView('dispatch')}
      />

      {/* Global Ctrl+K Command Palette */}
      <CommandPaletteModal
        open={paletteOpen}
        parts={parts}
        onClose={() => setPaletteOpen(false)}
        onLockPart={setLockTarget}
        onOpenFinderWithQuery={handleOpenFinderWithQuery}
      />

      {/* Lock Part & Request Modal */}
      <LockPartModal
        key={`${lockTarget?.id ?? 'none'}-${authSession?.userId ?? 'anon'}`}
        part={lockTarget}
        breakdown={breakdown}
        authSession={authSession}
        onClose={() => setLockTarget(null)}
        onConfirm={handleConfirmLock}
      />

      {/* Local Sign Up / Login Modal */}
      <AuthModal
        key={`${authModalMode}-${authModalOpen ? 'open' : 'closed'}`}
        open={authModalOpen}
        initialMode={authModalMode}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={handleAuthSuccess}
      />

      {/* Live Call Supplier Modal */}
      <CallSupplierModal
        supplier={callTarget}
        authToken={authToken}
        callerName={authSession?.fullName || 'Guest Engineer'}
        onClose={() => setCallTarget(null)}
        onCallLogged={(call) => setRecentCalls((prev) => [call, ...prev])}
      />

      {/* Photo Proof Inspector Modal */}
      <PhotoProofModal
        target={photoTarget}
        onClose={() => setPhotoTarget(null)}
        onApproveDispatchPhoto={handleApproveDispatchPhoto}
      />
    </div>
  );
}
