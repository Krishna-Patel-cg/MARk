import { useCallback, useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary,
  type MapMouseEvent,
} from '@vis.gl/react-google-maps';
import {
  Check,
  Crosshair,
  Database,
  Download,
  Edit3,
  KeyRound,
  LocateFixed,
  Lock,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  PhoneCall,
  Radio,
  RefreshCw,
  Search,
  ShieldCheck,
  StopCircle,
  Users,
} from 'lucide-react';
import type {
  AdminOverviewPayload,
  AuthSession,
  CallLogEntry,
  LiveLocationEntry,
  SupplierNode,
} from '../types';
import {
  apiAdminClaim,
  apiAdminExportBlob,
  apiAdminOverview,
  apiAdminStatus,
  apiAdminUnlock,
  apiFetchCalls,
  apiFetchLocations,
  apiShareLocation,
  apiStopLocation,
  apiUpdateSupplier,
  sanitizePhoneForHref,
  sanitizePhoneForWhatsapp,
} from '../utils/api';
import { AvatarCircle } from './AvatarCircle';

interface NearbyPlacePin {
  id: string;
  name: string;
  address: string;
  phone?: string;
  lat: number;
  lng: number;
}

interface LiveAndDataViewProps {
  suppliers: SupplierNode[];
  onSupplierUpdated: (updated: SupplierNode) => void;
  authSession: AuthSession | null;
  authToken: string | null;
  adminToken: string | null;
  onAdminTokenChange: (token: string | null) => void;
  onCallSupplier: (supplier: SupplierNode) => void;
  recentCalls: CallLogEntry[];
  onCallsRefreshed: (calls: CallLogEntry[]) => void;
}

type TabId = 'map' | 'suppliers' | 'users';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string) || '';
const NAGPUR_CENTER = { lat: 21.1458, lng: 79.0882 };

function MapPanHelper({ target }: { target: { lat: number; lng: number } | null }) {
  const map = useMap();
  useEffect(() => {
    if (map && target) {
      map.panTo(target);
    }
  }, [map, target]);
  return null;
}

function NearbySupplierSearchControl({
  onResults,
  onError,
}: {
  onResults: (places: NearbyPlacePin[]) => void;
  onError: (msg: string | null) => void;
}) {
  const placesLib = useMapsLibrary('places');
  const [query, setQuery] = useState('industrial bearings supplier Nagpur MIDC');
  const [loading, setLoading] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!placesLib || !query.trim()) return;
    setLoading(true);
    onError(null);
    try {
      const { Place } = placesLib;
      const result = await Place.searchByText({
        textQuery: query.trim(),
        fields: ['displayName', 'formattedAddress', 'location', 'nationalPhoneNumber'],
        locationBias: {
          center: NAGPUR_CENTER,
          radius: 30000,
        },
        maxResultCount: 8,
      });

      type PlaceLike = {
        id?: string;
        displayName?: string | null;
        formattedAddress?: string | null;
        nationalPhoneNumber?: string | null;
        location?: { lat: () => number; lng: () => number } | null;
      };
      const rawPlaces = (result.places ?? []) as PlaceLike[];
      const pins: NearbyPlacePin[] = rawPlaces
        .filter((p) => Boolean(p.location))
        .map((p, idx) => ({
          id: p.id || `place-${idx}`,
          name: p.displayName || 'Industrial Supplier',
          address: p.formattedAddress || 'Nagpur Industrial Belt',
          phone: p.nationalPhoneNumber || undefined,
          lat: p.location!.lat(),
          lng: p.location!.lng(),
        }));
      onResults(pins);
      if (pins.length === 0) {
        onError('No matching suppliers returned for that search.');
      }
    } catch (err) {
      const text = err instanceof Error ? err.message : '';
      if (text.includes('RESOURCE_EXHAUSTED') || text.includes('429')) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        onError('Map search quota reached. Try again later.');
      } else {
        onError('Unable to load nearby supplier pins right now. Check your connection.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSearch} className="flex flex-col gap-2 sm:flex-row">
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#FB923C]" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search real suppliers near Nagpur MIDC..."
          className="h-10 w-full rounded-xl border border-[#FB923C]/26 bg-[#0E0B09] pl-9 pr-3 text-xs sm:text-sm text-[#FFF7ED] placeholder:text-[#8E7C70] focus:border-[#FB923C] focus:outline-none"
        />
      </div>
      <button
        type="submit"
        disabled={loading || !placesLib}
        className="tactile-press flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#F97316] px-4 text-xs font-semibold text-[#0B0908] hover:bg-[#FB923C] disabled:opacity-55 whitespace-nowrap"
      >
        <Navigation className="h-3.5 w-3.5" />
        {loading ? 'Searching...' : 'Find Nearby'}
      </button>
    </form>
  );
}

export function LiveAndDataView({
  suppliers,
  onSupplierUpdated,
  authSession,
  authToken,
  adminToken,
  onAdminTokenChange,
  onCallSupplier,
  recentCalls,
  onCallsRefreshed,
}: LiveAndDataViewProps) {
  const [tab, setTab] = useState<TabId>('map');

  // ── Live Location State (explicit opt-in & revocable) ──────────────────────
  const [locations, setLocations] = useState<LiveLocationEntry[]>([]);
  const [sharing, setSharing] = useState(false);
  const [hasSharedPin, setHasSharedPin] = useState(false);
  const [pickOnMap, setPickOnMap] = useState(false);
  const [myCoords, setMyCoords] = useState<{ lat: number; lng: number; accuracyM?: number } | null>(null);
  const [panTarget, setPanTarget] = useState<{ lat: number; lng: number } | null>(null);
  const [manualLat, setManualLat] = useState('21.1458');
  const [manualLng, setManualLng] = useState('79.0882');
  const [shareStatusMsg, setShareStatusMsg] = useState<string | null>(null);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [mapError, setMapError] = useState<string | null>(null);
  const [nearbyPins, setNearbyPins] = useState<NearbyPlacePin[]>([]);
  const [selectedPin, setSelectedPin] = useState<
    | { kind: 'loc'; item: LiveLocationEntry }
    | { kind: 'place'; item: NearbyPlacePin }
    | null
  >(null);
  const watchIdRef = useRef<number | null>(null);
  const deviceKeyRef = useRef<string>(`dev-${Math.random().toString(36).slice(2, 10)}`);

  // ── Supplier Edit State ────────────────────────────────────────────────────
  const [editingSupId, setEditingSupId] = useState<string | null>(null);
  const [editPhone, setEditPhone] = useState('');
  const [editContact, setEditContact] = useState('');
  const [supMsg, setSupMsg] = useState<string | null>(null);

  // ── Admin All-User-Data State ──────────────────────────────────────────────
  const [adminStatus, setAdminStatus] = useState<{ configured: boolean; source: string }>({
    configured: false,
    source: 'none',
  });
  const [passcodeInput, setPasscodeInput] = useState('');
  const [adminError, setAdminError] = useState<string | null>(null);
  const [adminLoading, setAdminLoading] = useState(false);
  const [overview, setOverview] = useState<AdminOverviewPayload | null>(null);
  const [userFilter, setUserFilter] = useState('');

  const loadLocationsAndCalls = useCallback(async () => {
    const [locs, calls] = await Promise.all([
      apiFetchLocations(adminToken || authToken),
      apiFetchCalls(adminToken || authToken),
    ]);
    setLocations(locs);
    onCallsRefreshed(calls);
  }, [adminToken, authToken, onCallsRefreshed]);

  useEffect(() => {
    loadLocationsAndCalls();
  }, [loadLocationsAndCalls]);

  useEffect(() => {
    apiAdminStatus().then(setAdminStatus).catch(() => {});
  }, []);

  useEffect(() => {
    if (!adminToken) {
      setOverview(null);
      return;
    }
    apiAdminOverview(adminToken).then((data) => {
      if (data) setOverview(data);
      else onAdminTokenChange(null);
    });
  }, [adminToken, onAdminTokenChange]);

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  const broadcastCoords = useCallback(
    async (
      lat: number,
      lng: number,
      label: string,
      accuracyM?: number
    ) => {
      setMyCoords({ lat, lng, accuracyM });
      setManualLat(lat.toFixed(5));
      setManualLng(lng.toFixed(5));
      setPanTarget({ lat, lng });
      const saved = await apiShareLocation(
        {
          lat,
          lng,
          accuracyM,
          zone: authSession?.zone || 'MIDC Hingna',
          userName: authSession?.fullName,
          deviceKey: deviceKeyRef.current,
          label,
        },
        authToken
      );
      if (saved) {
        setHasSharedPin(true);
        setLocations((prev) => {
          const others = prev.filter((l) => l.userId !== saved.userId);
          return [saved, ...others];
        });
        setSelectedPin({ kind: 'loc', item: saved });
        setShareStatusMsg(
          `Shared pin synced (${lat.toFixed(5)}, ${lng.toFixed(5)}) — ${label}.`
        );
        setGeoError(null);
      } else {
        setGeoError('Could not sync location to backend. Please try again.');
      }
    },
    [authSession?.fullName, authSession?.zone, authToken]
  );

  const handleStartSharing = () => {
    setGeoError(null);
    setShareStatusMsg(null);
    if (!navigator.geolocation) {
      setPickOnMap(true);
      setGeoError(
        'Browser GPS is unavailable in this preview — click anywhere on the map or enter coordinates below to share your live location immediately.'
      );
      return;
    }
    setSharing(true);
    try {
      watchIdRef.current = navigator.geolocation.watchPosition(
        async (pos) => {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          const accuracyM = Math.round(pos.coords.accuracy);
          await broadcastCoords(lat, lng, 'Live GPS Active', accuracyM);
        },
        (err) => {
          const msg = (err.message || '').toLowerCase();
          const blocked =
            err.code === err.PERMISSION_DENIED ||
            msg.includes('permissions policy') ||
            msg.includes('disabled');
          setSharing(false);
          if (watchIdRef.current !== null) {
            navigator.geolocation.clearWatch(watchIdRef.current);
            watchIdRef.current = null;
          }
          if (blocked) {
            setPickOnMap(true);
            setGeoError(
              'Browser GPS is blocked inside this embedded preview — click anywhere on the map or enter coordinates below to share your live location immediately.'
            );
          } else {
            setPickOnMap(true);
            setGeoError(
              `${err.message || 'Location lookup failed.'} Click anywhere on the map or enter coordinates below to share your pin.`
            );
          }
        },
        { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 }
      );
    } catch {
      setSharing(false);
      setPickOnMap(true);
      setGeoError(
        'Browser GPS is blocked inside this embedded preview — click anywhere on the map or enter coordinates below to share your live location immediately.'
      );
    }
  };

  const handleMapClick = async (event: MapMouseEvent) => {
    if (!pickOnMap || !event.detail.latLng) return;
    const { lat, lng } = event.detail.latLng;
    setPickOnMap(false);
    await broadcastCoords(lat, lng, 'Pinned on Map');
  };

  const handleManualShare = async (e: React.FormEvent) => {
    e.preventDefault();
    const lat = Number(manualLat.trim());
    const lng = Number(manualLng.trim());
    if (
      !Number.isFinite(lat) ||
      lat < -90 ||
      lat > 90 ||
      !Number.isFinite(lng) ||
      lng < -180 ||
      lng > 180
    ) {
      setGeoError('Enter valid coordinates: latitude -90 to 90, longitude -180 to 180.');
      return;
    }
    setPickOnMap(false);
    await broadcastCoords(lat, lng, 'Manual Coordinate Pin');
  };

  const handleStopSharing = async () => {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setSharing(false);
    setHasSharedPin(false);
    setPickOnMap(false);
    setShareStatusMsg(null);
    setMyCoords(null);
    setSelectedPin(null);
    await apiStopLocation(deviceKeyRef.current, authToken);
    loadLocationsAndCalls();
  };

  const handleSaveSupplier = async (sup: SupplierNode) => {
    setSupMsg(null);
    const res = await apiUpdateSupplier(
      sup.id,
      { phone: editPhone, contactName: editContact },
      adminToken || authToken
    );
    if (!res.ok) {
      setSupMsg(res.error);
      return;
    }
    onSupplierUpdated(res.supplier);
    setEditingSupId(null);
    setSupMsg(`Updated connect number for ${res.supplier.name}.`);
  };

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminError(null);
    setAdminLoading(true);
    try {
      const res = adminStatus.configured
        ? await apiAdminUnlock(passcodeInput)
        : await apiAdminClaim(passcodeInput);
      if (!res.ok) {
        setAdminError(res.error);
        return;
      }
      onAdminTokenChange(res.token);
      setAdminStatus({ configured: true, source: adminStatus.source === 'env' ? 'env' : 'claimed' });
      setPasscodeInput('');
      const data = await apiAdminOverview(res.token);
      if (data) setOverview(data);
    } finally {
      setAdminLoading(false);
    }
  };

  const handleExport = async (format: 'json' | 'csv') => {
    if (!adminToken) return;
    const blob = await apiAdminExportBlob(adminToken, format);
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = format === 'csv' ? 'sparelink-forge-users.csv' : 'sparelink-forge-all-data.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredUsers = (overview?.users ?? []).filter((u) => {
    const q = userFilter.trim().toLowerCase();
    if (!q) return true;
    return (
      u.fullName.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      (u.phone || '').toLowerCase().includes(q) ||
      u.zone.toLowerCase().includes(q) ||
      u.plantName.toLowerCase().includes(q)
    );
  });

  const formatShortTime = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Header Strip + Sub-Tabs */}
      <div className="glass-surface rounded-2xl p-5 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="inline-flex items-center gap-1.5 font-mono text-xs text-[#2DD4BF]">
            <Radio className="h-3.5 w-3.5" />
            Backend Connected · Express API
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#FFF7ED]">
            Live Location, Calling &amp; User Data
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {([
            { id: 'map', label: 'Live Map', icon: MapPin },
            { id: 'suppliers', label: 'Supplier Calling', icon: Phone },
            { id: 'users', label: 'All User Data', icon: Database },
          ] as const).map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`tactile-press flex h-10 items-center gap-2 rounded-xl border px-4 text-xs sm:text-sm font-semibold whitespace-nowrap ${
                  active
                    ? 'border-[#FB923C] bg-[#F97316]/24 text-[#FFF7ED] shadow-[0_0_16px_rgba(249,115,22,0.2)]'
                    : 'border-[#FB923C]/22 bg-[#140F0D] text-[#D6C7BC] hover:border-[#FB923C]/55 hover:text-[#FFF7ED]'
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? 'text-[#FACC15]' : 'text-[#FB923C]'}`} />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* ── TAB 1: Live Location Map (Google Maps Platform) ──────────────────── */}
      {tab === 'map' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.5fr_0.9fr]">
          <section className="glass-surface rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#FFF7ED]">
                  Live GPS Tracking Map
                </h2>
                <p className="text-xs text-[#BFAEA2]">
                  Opt-in real-time GPS pins &amp; nearby Nagpur industrial suppliers.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {sharing || hasSharedPin ? (
                  <button
                    type="button"
                    onClick={handleStopSharing}
                    className="tactile-press flex h-9 items-center gap-1.5 rounded-xl bg-red-500 px-3.5 text-xs font-semibold text-white hover:bg-red-400"
                  >
                    <StopCircle className="h-3.5 w-3.5" />
                    Stop Sharing
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleStartSharing}
                    className="tactile-press flex h-9 items-center gap-1.5 rounded-xl bg-[#2DD4BF] px-3.5 text-xs font-semibold text-[#0B0908] hover:bg-[#5EEAD4]"
                  >
                    <LocateFixed className="h-3.5 w-3.5" />
                    Share Live Location
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setPickOnMap((prev) => !prev);
                    setShareStatusMsg(null);
                  }}
                  className={`tactile-press flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold ${
                    pickOnMap
                      ? 'border-[#FACC15] bg-[#FACC15]/20 text-[#FEF08A]'
                      : 'border-[#FB923C]/30 bg-[#140F0D] text-[#E6DBD2] hover:border-[#FB923C]/60'
                  }`}
                >
                  <Crosshair className="h-3.5 w-3.5" />
                  {pickOnMap ? 'Click Map to Pin...' : 'Drop Pin on Map'}
                </button>
                <button
                  type="button"
                  onClick={loadLocationsAndCalls}
                  className="tactile-press flex h-9 w-9 items-center justify-center rounded-xl border border-[#FB923C]/28 bg-[#120E0C] text-[#D6C7BC] hover:text-[#FFF7ED]"
                  aria-label="Refresh live locations"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {pickOnMap && (
              <p className="rounded-xl border border-[#FACC15]/45 bg-[#FACC15]/12 px-3 py-2 text-xs text-[#FEF08A]">
                Pin mode active — click anywhere on the map below to drop and broadcast your live location pin.
              </p>
            )}
            {shareStatusMsg && (
              <p className="rounded-xl border border-[#2DD4BF]/40 bg-[#2DD4BF]/12 px-3 py-2 text-xs text-[#99F6E4]">
                {shareStatusMsg}
              </p>
            )}
            {geoError && (
              <p className="rounded-xl border border-[#F97316]/45 bg-[#F97316]/12 px-3 py-2 text-xs text-[#FED7AA]">
                {geoError}
              </p>
            )}
            {mapError && (
              <p className="rounded-xl border border-[#FACC15]/40 bg-[#FACC15]/10 px-3 py-2 text-xs text-[#FEF08A]">
                {mapError}
              </p>
            )}

            {/* Inline Manual Coordinate Broadcast (works even when iframe blocks GPS) */}
            <form
              onSubmit={handleManualShare}
              className="flex flex-wrap items-center gap-2 rounded-xl border border-[#FB923C]/18 bg-[#120E0C] p-2.5"
            >
              <span className="px-1 text-[11px] font-medium text-[#BFAEA2] whitespace-nowrap">
                Manual Coordinates:
              </span>
              <input
                type="number"
                step="any"
                value={manualLat}
                onChange={(e) => setManualLat(e.target.value)}
                placeholder="Latitude"
                aria-label="Latitude"
                className="h-8 w-28 rounded-lg border border-[#FB923C]/22 bg-[#0B0908] px-2.5 font-mono text-xs text-[#FFF7ED] focus:border-[#2DD4BF] focus:outline-none"
              />
              <input
                type="number"
                step="any"
                value={manualLng}
                onChange={(e) => setManualLng(e.target.value)}
                placeholder="Longitude"
                aria-label="Longitude"
                className="h-8 w-28 rounded-lg border border-[#FB923C]/22 bg-[#0B0908] px-2.5 font-mono text-xs text-[#FFF7ED] focus:border-[#2DD4BF] focus:outline-none"
              />
              <button
                type="submit"
                className="tactile-press flex h-8 items-center gap-1.5 rounded-lg border border-[#2DD4BF]/40 bg-[#2DD4BF]/15 px-3 text-xs font-semibold text-[#99F6E4] hover:bg-[#2DD4BF]/25"
              >
                <MapPin className="h-3 w-3" />
                Share Pin
              </button>
            </form>

            {MAPS_API_KEY ? (
              <APIProvider apiKey={MAPS_API_KEY} language="en" region="IN">
                <NearbySupplierSearchControl
                  onResults={setNearbyPins}
                  onError={setMapError}
                />

                <div
                  className={`h-[460px] w-full overflow-hidden rounded-2xl border bg-[#0B0908] ${
                    pickOnMap ? 'border-[#FACC15] ring-2 ring-[#FACC15]/30' : 'border-[#FB923C]/28'
                  }`}
                >
                  <GoogleMap
                    mapId="DEMO_MAP_ID"
                    defaultCenter={myCoords ?? NAGPUR_CENTER}
                    defaultZoom={11}
                    gestureHandling="greedy"
                    internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                    onClick={handleMapClick}
                    style={{ width: '100%', height: '100%', cursor: pickOnMap ? 'crosshair' : undefined }}
                  >
                    <MapPanHelper target={panTarget} />
                    {locations.map((loc) => (
                      <AdvancedMarker
                        key={loc.id}
                        position={{ lat: loc.lat, lng: loc.lng }}
                        title={`${loc.userName} (${loc.zone})`}
                        onClick={() => setSelectedPin({ kind: 'loc', item: loc })}
                      >
                        <Pin
                          background="#2DD4BF"
                          borderColor="#0B0908"
                          glyphColor="#0B0908"
                        />
                      </AdvancedMarker>
                    ))}

                    {nearbyPins.map((place) => (
                      <AdvancedMarker
                        key={place.id}
                        position={{ lat: place.lat, lng: place.lng }}
                        title={place.name}
                        onClick={() => setSelectedPin({ kind: 'place', item: place })}
                      >
                        <Pin
                          background="#F97316"
                          borderColor="#0B0908"
                          glyphColor="#0B0908"
                        />
                      </AdvancedMarker>
                    ))}

                    {selectedPin && (
                      <InfoWindow
                        position={{
                          lat: selectedPin.item.lat,
                          lng: selectedPin.item.lng,
                        }}
                        onCloseClick={() => setSelectedPin(null)}
                      >
                        {selectedPin.kind === 'loc' ? (
                          <div className="p-1 text-[#0B0908] max-w-[220px]">
                            <p className="text-sm font-bold">{selectedPin.item.userName}</p>
                            <p className="text-xs">{selectedPin.item.zone} · {selectedPin.item.role}</p>
                            <p className="mt-1 font-mono text-[11px]">
                              {selectedPin.item.lat.toFixed(5)}, {selectedPin.item.lng.toFixed(5)}
                            </p>
                          </div>
                        ) : (
                          <div className="p-1 text-[#0B0908] max-w-[240px] space-y-1">
                            <p className="text-sm font-bold">{selectedPin.item.name}</p>
                            <p className="text-xs">{selectedPin.item.address}</p>
                            {selectedPin.item.phone && (
                              <a
                                href={`tel:${sanitizePhoneForHref(selectedPin.item.phone)}`}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-[#C2410C] underline"
                              >
                                <Phone className="h-3 w-3" />
                                {selectedPin.item.phone}
                              </a>
                            )}
                          </div>
                        )}
                      </InfoWindow>
                    )}
                  </GoogleMap>
                </div>
              </APIProvider>
            ) : (
              <div className="flex h-[420px] flex-col items-center justify-center rounded-2xl border border-[#FB923C]/24 bg-[#120E0C] p-6 text-center">
                <MapPin className="h-8 w-8 text-[#FB923C] mb-2" />
                <p className="text-sm font-semibold text-[#FFF7ED]">
                  Live map key not configured yet
                </p>
                <p className="mt-1 max-w-sm text-xs text-[#BFAEA2]">
                  Your live GPS coordinates can still be shared and stored on the backend using the button above.
                </p>
              </div>
            )}
          </section>

          {/* Right Live Feed Column */}
          <aside className="glass-surface rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#FB923C]/16 pb-3">
              <h2 className="text-base font-semibold text-[#FFF7ED]">
                Active Live Locations
              </h2>
              <span className="font-mono text-xs text-[#2DD4BF]">
                {locations.length} live
              </span>
            </div>

            {myCoords && (
              <div className="rounded-xl border border-[#2DD4BF]/38 bg-[#2DD4BF]/10 p-3.5 text-xs">
                <p className="font-semibold text-[#99F6E4]">Your Live GPS Fix</p>
                <p className="mt-1 font-mono tabular-nums text-[#FFF7ED]">
                  {myCoords.lat.toFixed(6)}, {myCoords.lng.toFixed(6)}
                </p>
                {typeof myCoords.accuracyM === 'number' && (
                  <p className="mt-0.5 text-[11px] text-[#99F6E4]">
                    Accuracy ±{myCoords.accuracyM} m · Synced to backend
                  </p>
                )}
              </div>
            )}

            {locations.length === 0 ? (
              <p className="rounded-xl border border-[#FB923C]/16 bg-[#120E0C] p-4 text-xs text-[#BFAEA2]">
                No live GPS pins active yet. Click <strong>Share Live Location</strong> to broadcast your real coordinates with revocable consent.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1">
                {locations.map((loc) => (
                  <button
                    key={loc.id}
                    type="button"
                    onClick={() => setSelectedPin({ kind: 'loc', item: loc })}
                    className="tactile-press w-full rounded-xl border border-[#FB923C]/18 bg-[#120E0C] p-3 text-left hover:border-[#2DD4BF]/50"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold text-[#FFF7ED]">
                        {loc.userName}
                      </span>
                      <span className="font-mono text-[10px] text-[#2DD4BF]">LIVE</span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#BFAEA2]">{loc.zone} · {loc.role}</p>
                    <p className="mt-1 font-mono text-[11px] text-[#FACC15]">
                      {loc.lat.toFixed(5)}, {loc.lng.toFixed(5)}
                    </p>
                  </button>
                ))}
              </div>
            )}

            {nearbyPins.length > 0 && (
              <div className="space-y-2 pt-3 border-t border-[#FB923C]/14">
                <h3 className="text-xs font-semibold text-[#FACC15]">
                  Nearby Search Results ({nearbyPins.length})
                </h3>
                <div className="space-y-2 max-h-[240px] overflow-y-auto pr-1">
                  {nearbyPins.map((place) => (
                    <div
                      key={place.id}
                      className="rounded-xl border border-[#FB923C]/16 bg-[#120E0C] p-3 space-y-1"
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedPin({ kind: 'place', item: place })}
                        className="text-left text-xs font-semibold text-[#FFF7ED] hover:text-[#FB923C]"
                      >
                        {place.name}
                      </button>
                      <p className="text-[11px] text-[#BFAEA2] line-clamp-2">{place.address}</p>
                      {place.phone && (
                        <a
                          href={`tel:${sanitizePhoneForHref(place.phone)}`}
                          className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#2DD4BF] hover:underline"
                        >
                          <Phone className="h-3 w-3" />
                          {place.phone}
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* ── TAB 2: Supplier Connect Numbers & Calling ────────────────────────── */}
      {tab === 'suppliers' && (
        <div className="space-y-6">
          {supMsg && (
            <p className="rounded-xl border border-[#2DD4BF]/35 bg-[#2DD4BF]/10 px-4 py-2.5 text-xs text-[#99F6E4]">
              {supMsg}
            </p>
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {suppliers.map((sup) => {
              const isEditing = editingSupId === sup.id;
              return (
                <div
                  key={sup.id}
                  className="glass-surface rounded-2xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5">
                    <AvatarCircle
                      src={sup.avatarUrl}
                      name={sup.contactName}
                      sizeClass="h-14 w-14"
                      ringClass="border-2 border-[#FB923C]/50"
                      textSizeClass="text-sm"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-[11px] text-[#FACC15]">{sup.zone}</p>
                      <h3 className="truncate text-base font-semibold text-[#FFF7ED]">
                        {sup.name}
                      </h3>
                      <p className="text-xs text-[#C7B8AC] truncate">{sup.contactName}</p>
                      <p className="mt-1 text-[11px] text-[#BFAEA2] truncate">{sup.sector}</p>
                    </div>
                  </div>

                  {isEditing ? (
                    <div className="space-y-2 rounded-xl border border-[#FB923C]/24 bg-[#0E0B09] p-3">
                      <input
                        type="text"
                        value={editContact}
                        onChange={(e) => setEditContact(e.target.value)}
                        placeholder="Contact name"
                        className="h-9 w-full rounded-lg border border-[#FB923C]/22 bg-[#16110F] px-2.5 text-xs text-[#FFF7ED]"
                      />
                      <input
                        type="text"
                        value={editPhone}
                        onChange={(e) => setEditPhone(e.target.value)}
                        placeholder="+91 98230 00000"
                        className="h-9 w-full rounded-lg border border-[#FB923C]/22 bg-[#16110F] px-2.5 font-mono text-xs text-[#2DD4BF]"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleSaveSupplier(sup)}
                          className="tactile-press flex h-8 flex-1 items-center justify-center gap-1 rounded-lg bg-[#2DD4BF] text-xs font-semibold text-[#0B0908]"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingSupId(null)}
                          className="tactile-press flex h-8 flex-1 items-center justify-center rounded-lg border border-[#FB923C]/25 text-xs text-[#D6C7BC]"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between rounded-xl border border-[#2DD4BF]/25 bg-[#0E0B09] px-3.5 py-2.5">
                      <a
                        href={`tel:${sanitizePhoneForHref(sup.phone)}`}
                        className="font-mono text-sm font-bold text-[#2DD4BF] hover:underline"
                      >
                        {sup.phone}
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSupId(sup.id);
                          setEditPhone(sup.phone);
                          setEditContact(sup.contactName);
                          setSupMsg(null);
                        }}
                        className="tactile-press inline-flex items-center gap-1 text-[11px] font-medium text-[#BFAEA2] hover:text-[#FB923C]"
                      >
                        <Edit3 className="h-3 w-3" />
                        Edit
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => onCallSupplier(sup)}
                      className="tactile-press flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#F97316] text-xs font-semibold text-[#0B0908] hover:bg-[#FB923C]"
                    >
                      <PhoneCall className="h-3.5 w-3.5 stroke-[2.2]" />
                      Call Now
                    </button>
                    <a
                      href={`https://wa.me/${sanitizePhoneForWhatsapp(sup.phone)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="tactile-press flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#2DD4BF]/40 bg-[#2DD4BF]/12 text-xs font-semibold text-[#99F6E4] hover:bg-[#2DD4BF]/22"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      WhatsApp
                    </a>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Call History */}
          <section className="glass-surface rounded-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#FB923C]/16 px-5 py-4">
              <h2 className="text-base font-semibold text-[#FFF7ED]">Recent Call History</h2>
              <span className="font-mono text-xs text-[#2DD4BF]">{recentCalls.length} logged</span>
            </div>
            {recentCalls.length === 0 ? (
              <p className="p-5 text-xs text-[#BFAEA2]">
                Place a call with any supplier above (and log in to view your call history synced from the backend).
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[580px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#FB923C]/12 text-[#BFAEA2]">
                      <th className="px-5 py-2.5 font-medium">Supplier</th>
                      <th className="px-5 py-2.5 font-medium">Number</th>
                      <th className="px-5 py-2.5 font-medium">Caller</th>
                      <th className="px-5 py-2.5 font-medium">Status</th>
                      <th className="px-5 py-2.5 font-medium text-right">Duration</th>
                      <th className="px-5 py-2.5 font-medium text-right">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#FB923C]/10">
                    {recentCalls.map((c) => (
                      <tr key={c.id}>
                        <td className="px-5 py-3 font-medium text-[#FFF7ED]">{c.supplierName}</td>
                        <td className="px-5 py-3 font-mono text-[#2DD4BF]">{c.phone}</td>
                        <td className="px-5 py-3 text-[#D6C7BC]">{c.callerName}</td>
                        <td className="px-5 py-3 text-[#FACC15]">{c.status}</td>
                        <td className="px-5 py-3 text-right font-mono tabular-nums text-[#FFF7ED]">
                          {c.durationSec}s
                        </td>
                        <td className="px-5 py-3 text-right font-mono text-[#BFAEA2]">
                          {formatShortTime(c.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* ── TAB 3: All User Data (Protected Backend Admin Directory) ─────────── */}
      {tab === 'users' && (
        <div className="space-y-6">
          {!adminToken || !overview ? (
            <section className="glass-surface mx-auto max-w-md rounded-2xl p-6 space-y-4">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#FACC15]/38 bg-[#FACC15]/12 text-[#FACC15]">
                  {adminStatus.configured ? <Lock className="h-5 w-5" /> : <KeyRound className="h-5 w-5" />}
                </span>
                <div>
                  <h2 className="text-lg font-semibold text-[#FFF7ED]">
                    {adminStatus.configured ? 'Unlock All User Data' : 'Set Admin Passcode'}
                  </h2>
                  <p className="text-xs text-[#BFAEA2]">
                    {adminStatus.configured
                      ? 'Enter the server admin passcode to inspect and export all records.'
                      : 'First-time setup: create a passcode (6+ chars) to protect user data.'}
                  </p>
                </div>
              </div>

              <form onSubmit={handleAdminSubmit} className="space-y-3">
                <input
                  type="password"
                  required
                  minLength={6}
                  value={passcodeInput}
                  onChange={(e) => setPasscodeInput(e.target.value)}
                  placeholder={adminStatus.configured ? 'Enter admin passcode' : 'Create admin passcode (min 6 chars)'}
                  className="h-11 w-full rounded-xl border border-[#FB923C]/28 bg-[#0E0B09] px-3.5 text-sm text-[#FFF7ED] placeholder:text-[#8E7C70] focus:border-[#FB923C] focus:outline-none"
                />
                {adminError && (
                  <p className="rounded-lg border border-[#F97316]/45 bg-[#F97316]/12 px-3 py-2 text-xs text-[#FED7AA]">
                    {adminError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={adminLoading}
                  className="tactile-press flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#F97316] text-sm font-semibold text-[#0B0908] hover:bg-[#FB923C] disabled:opacity-60"
                >
                  <ShieldCheck className="h-4 w-4 stroke-[2.2]" />
                  {adminLoading
                    ? 'Verifying...'
                    : adminStatus.configured
                      ? 'Unlock User Directory'
                      : 'Claim & Open User Directory'}
                </button>
              </form>
            </section>
          ) : (
            <div className="space-y-6">
              {/* Summary Strip + Export Controls */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                {[
                  { label: 'Users', value: overview.summary.totalUsers, tone: 'text-[#2DD4BF]' },
                  { label: 'Live GPS', value: overview.summary.activeLocations, tone: 'text-[#FACC15]' },
                  { label: 'Calls', value: overview.summary.totalCalls, tone: 'text-[#FB923C]' },
                  { label: 'Suppliers', value: overview.summary.totalSuppliers, tone: 'text-[#FFF7ED]' },
                  { label: 'Dispatches', value: overview.summary.totalDispatches, tone: 'text-[#99F6E4]' },
                ].map((stat) => (
                  <div key={stat.label} className="glass-surface rounded-2xl p-4">
                    <p className="text-[11px] text-[#BFAEA2]">{stat.label}</p>
                    <p className={`mt-1 font-mono text-2xl font-bold tabular-nums ${stat.tone}`}>
                      {stat.value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="relative flex-1 min-w-[220px] max-w-sm">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#FB923C]" />
                  <input
                    type="text"
                    value={userFilter}
                    onChange={(e) => setUserFilter(e.target.value)}
                    placeholder="Filter users by name, email, phone, zone..."
                    className="h-10 w-full rounded-xl border border-[#FB923C]/24 bg-[#0E0B09] pl-9 pr-3 text-xs text-[#FFF7ED] placeholder:text-[#8E7C70] focus:border-[#FB923C] focus:outline-none"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleExport('csv')}
                    className="tactile-press flex h-10 items-center gap-1.5 rounded-xl border border-[#2DD4BF]/40 bg-[#2DD4BF]/12 px-3.5 text-xs font-semibold text-[#99F6E4] hover:bg-[#2DD4BF]/22"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export Users CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExport('json')}
                    className="tactile-press flex h-10 items-center gap-1.5 rounded-xl bg-[#F97316] px-3.5 text-xs font-semibold text-[#0B0908] hover:bg-[#FB923C]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export All JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => onAdminTokenChange(null)}
                    className="tactile-press flex h-10 items-center gap-1.5 rounded-xl border border-[#FB923C]/25 bg-[#140F0D] px-3 text-xs text-[#D6C7BC] hover:text-[#FFF7ED]"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    Lock
                  </button>
                </div>
              </div>

              {/* All Registered Users Table */}
              <section className="glass-surface rounded-2xl overflow-hidden">
                <div className="flex items-center justify-between border-b border-[#FB923C]/16 px-5 py-4">
                  <h2 className="inline-flex items-center gap-2 text-base font-semibold text-[#FFF7ED]">
                    <Users className="h-4 w-4 text-[#2DD4BF]" />
                    All Registered Users
                  </h2>
                  <span className="font-mono text-xs text-[#2DD4BF]">
                    {filteredUsers.length} records
                  </span>
                </div>

                {filteredUsers.length === 0 ? (
                  <p className="p-6 text-xs text-[#BFAEA2]">
                    No registered users found yet. Sign up from the header to see records appear live here.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[820px] text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#FB923C]/12 text-[#BFAEA2]">
                          <th className="px-5 py-3 font-medium">User</th>
                          <th className="px-5 py-3 font-medium">Email &amp; Phone</th>
                          <th className="px-5 py-3 font-medium">Plant / Zone</th>
                          <th className="px-5 py-3 font-medium">Role</th>
                          <th className="px-5 py-3 font-medium">Last GPS</th>
                          <th className="px-5 py-3 font-medium text-right">Last Login</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#FB923C]/10">
                        {filteredUsers.map((u) => (
                          <tr key={u.id} className="hover:bg-[#FB923C]/[0.03]">
                            <td className="px-5 py-3">
                              <div className="flex items-center gap-2.5">
                                <AvatarCircle
                                  src={u.avatarUrl}
                                  name={u.fullName}
                                  sizeClass="h-8 w-8"
                                  ringClass="border border-[#2DD4BF]/45"
                                  textSizeClass="text-[10px]"
                                />
                                <span className="font-semibold text-[#FFF7ED]">{u.fullName}</span>
                              </div>
                            </td>
                            <td className="px-5 py-3">
                              <p className="text-[#E6DBD2]">{u.email}</p>
                              {u.phone && (
                                <a
                                  href={`tel:${sanitizePhoneForHref(u.phone)}`}
                                  className="font-mono text-[11px] text-[#2DD4BF] hover:underline"
                                >
                                  {u.phone}
                                </a>
                              )}
                            </td>
                            <td className="px-5 py-3">
                              <p className="text-[#E6DBD2]">{u.plantName}</p>
                              <p className="font-mono text-[11px] text-[#FACC15]">{u.zone}</p>
                            </td>
                            <td className="px-5 py-3 text-[#D6C7BC]">{u.role}</td>
                            <td className="px-5 py-3 font-mono text-[11px] text-[#99F6E4]">
                              {u.lastLocation
                                ? `${u.lastLocation.lat.toFixed(4)}, ${u.lastLocation.lng.toFixed(4)}`
                                : '—'}
                            </td>
                            <td className="px-5 py-3 text-right font-mono text-[#BFAEA2]">
                              {formatShortTime(u.lastLoginAt)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {/* Backend Call Logs */}
              <section className="glass-surface rounded-2xl overflow-hidden">
                <div className="flex items-center justify-between border-b border-[#FB923C]/16 px-5 py-4">
                  <h2 className="text-base font-semibold text-[#FFF7ED]">All Call Logs</h2>
                  <span className="font-mono text-xs text-[#FB923C]">{overview.calls.length} calls</span>
                </div>
                {overview.calls.length === 0 ? (
                  <p className="p-5 text-xs text-[#BFAEA2]">No calls logged yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[680px] text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#FB923C]/12 text-[#BFAEA2]">
                          <th className="px-5 py-2.5 font-medium">Supplier</th>
                          <th className="px-5 py-2.5 font-medium">Phone</th>
                          <th className="px-5 py-2.5 font-medium">Caller</th>
                          <th className="px-5 py-2.5 font-medium">Status</th>
                          <th className="px-5 py-2.5 font-medium">Note</th>
                          <th className="px-5 py-2.5 font-medium text-right">Duration</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#FB923C]/10">
                        {overview.calls.map((c) => (
                          <tr key={c.id}>
                            <td className="px-5 py-2.5 font-medium text-[#FFF7ED]">{c.supplierName}</td>
                            <td className="px-5 py-2.5 font-mono text-[#2DD4BF]">{c.phone}</td>
                            <td className="px-5 py-2.5 text-[#D6C7BC]">{c.callerName}</td>
                            <td className="px-5 py-2.5 text-[#FACC15]">{c.status}</td>
                            <td className="px-5 py-2.5 text-[#BFAEA2]">{c.note || '—'}</td>
                            <td className="px-5 py-2.5 text-right font-mono text-[#FFF7ED]">{c.durationSec}s</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
