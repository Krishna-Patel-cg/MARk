export type ClusterZone = 'MIDC Hingna' | 'Butibori' | 'MIHAN';

export type PartCategory =
  | 'Bearings'
  | 'Sensors'
  | 'Belts & Drives'
  | 'Pneumatics'
  | 'Seals'
  | 'Switchgear';

export type DispatchStage =
  | 'Requested'
  | 'Confirmed'
  | 'Photo Verified'
  | 'Dispatched'
  | 'Delivered';

export const DISPATCH_STAGES: DispatchStage[] = [
  'Requested',
  'Confirmed',
  'Photo Verified',
  'Dispatched',
  'Delivered',
];

export type ActiveView = 'command' | 'finder' | 'normalizer' | 'dispatch' | 'live';

export interface ProductPhoto {
  url: string;
  label: string;
}

export interface SparePart {
  id: string;
  sku: string;
  name: string;
  brand: string;
  category: PartCategory;
  specs: string;
  keywords: string[];
  zone: ClusterZone;
  supplierId: string;
  supplierName: string;
  stockQty: number;
  priceInr: number;
  etaMinutes: number;
  oemLeadHours: number;
  photoUrl?: string;
  photoGallery?: ProductPhoto[];
  photoVerified: boolean;
  photoCaption?: string;
  photoBatchCode?: string;
  photoChecklist?: string[];
  fromNormalizer?: boolean;
  rawVendorText?: string;
  normalizedAt?: string;
}

export interface SupplierNode {
  id: string;
  name: string;
  zone: ClusterZone;
  sector: string;
  contactName: string;
  phone: string;
  avgResponseMin: number;
  reliabilityPct: number;
  x: number; // SVG radar coordinates (0..800)
  y: number; // SVG radar coordinates (0..460)
  isClusterHub?: boolean;
  avatarUrl?: string;
}

export interface BreakdownAlert {
  id: string;
  plantName: string;
  zone: ClusterZone;
  machineName: string;
  lineCode: string;
  suspectQuery: string;
  description: string;
  burnRatePerMin: number; // ₹/min
  oemWaitHours: number;
  startedAt: number; // epoch ms
  resolved: boolean;
  resolvedAt?: number;
  lockedPartId?: string;
  lockedPartName?: string;
  savedInr?: number;
  hoursReclaimed?: number;
  downtimeFrozenInr?: number;
}

export interface DispatchTimelineEntry {
  stage: DispatchStage;
  timestamp: string;
  note: string;
}

export interface DispatchOrder {
  id: string;
  partId: string;
  sku: string;
  partName: string;
  brand: string;
  category: PartCategory;
  qty: number;
  unitPriceInr: number;
  totalPriceInr: number;
  originZone: ClusterZone;
  supplierName: string;
  supplierContact: string;
  destinationPlant: string;
  destinationZone: ClusterZone;
  distanceKm: number;
  etaMinutes: number;
  riderName: string;
  riderVehicle: string;
  stage: DispatchStage;
  transitProgress: number; // 0..100
  transitRunning: boolean;
  photoUrl?: string;
  photoGallery?: ProductPhoto[];
  photoVerified: boolean;
  photoBatchCode?: string;
  photoCaption?: string;
  photoChecklist?: string[];
  photoInspectedBy?: string;
  urgency: 'Critical' | 'High' | 'Standard';
  timeline: DispatchTimelineEntry[];
  createdAt: string;
  note?: string;
}

export interface RawSheetRow {
  id: string;
  rawText: string;
  qty: number;
  zoneHint: ClusterZone;
  supplierName: string;
  sourceLabel: string;
}

export interface NormalizedRowPreview {
  id: string;
  rawText: string;
  part: SparePart;
  confidence: number;
  changesSummary: string;
}

export interface BubbleConfig {
  enabled: boolean;
  density: number; // 14..56
  speed: number; // 0.5..2.0
}

export interface FuzzyMatchResult {
  part: SparePart;
  confidence: number;
  reasons: string[];
}

export type UserRole =
  | 'Maintenance Lead'
  | 'Plant Supervisor'
  | 'Procurement Buyer'
  | 'Supplier Counter';

export interface StoredUserAccount {
  id: string;
  fullName: string;
  email: string;
  plantName: string;
  zone: ClusterZone;
  role: UserRole;
  avatarUrl?: string;
  salt: string;
  passwordHash: string;
  createdAt: string;
}

export interface AuthSession {
  userId: string;
  fullName: string;
  email: string;
  phone?: string;
  plantName: string;
  zone: ClusterZone;
  role: UserRole;
  avatarUrl?: string;
  loggedInAt: string;
}

export interface LiveLocationEntry {
  id: string;
  userId: string;
  userName: string;
  role: string;
  zone: ClusterZone;
  plantName: string;
  lat: number;
  lng: number;
  accuracyM?: number;
  label?: string;
  active: boolean;
  updatedAt: string;
}

export interface CallLogEntry {
  id: string;
  supplierId: string;
  supplierName: string;
  phone: string;
  callerUserId?: string;
  callerName: string;
  status: 'Connected' | 'Dialer Opened' | 'WhatsApp Opened' | 'Missed';
  durationSec: number;
  note?: string;
  createdAt: string;
}

export interface UserRecord {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
  plantName: string;
  zone: ClusterZone;
  role: UserRole;
  avatarUrl?: string;
  createdAt: string;
  lastLoginAt: string;
  lastLocation?: {
    lat: number;
    lng: number;
    accuracyM?: number;
    updatedAt: string;
  };
}

export interface AdminOverviewPayload {
  summary: {
    totalUsers: number;
    activeLocations: number;
    totalCalls: number;
    totalSuppliers: number;
    totalDispatches: number;
  };
  users: UserRecord[];
  calls: CallLogEntry[];
  locations: LiveLocationEntry[];
  suppliers: SupplierNode[];
  dispatches: Array<{
    id: string;
    sku: string;
    partName: string;
    supplierName: string;
    destinationPlant: string;
    destinationZone: ClusterZone;
    stage: DispatchStage;
    totalPriceInr: number;
    createdAt: string;
  }>;
}
