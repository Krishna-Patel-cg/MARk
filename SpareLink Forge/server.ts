import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

const DATA_DIR = path.resolve(__dirname, 'server-data');
const DB_PATH = path.resolve(DATA_DIR, 'db.json');
if (!DB_PATH.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid database file path.');
}

const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days
const ADMIN_TTL_MS = 1000 * 60 * 60 * 4; // 4 hours

type ClusterZone = 'MIDC Hingna' | 'Butibori' | 'MIHAN';
type UserRole =
  | 'Maintenance Lead'
  | 'Plant Supervisor'
  | 'Procurement Buyer'
  | 'Supplier Counter';

interface ServerUser {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  plantName: string;
  zone: ClusterZone;
  role: UserRole;
  avatarUrl?: string;
  salt: string;
  passwordHash: string;
  createdAt: string;
  lastLoginAt: string;
  lastLocation?: {
    lat: number;
    lng: number;
    accuracyM?: number;
    updatedAt: string;
  };
}

interface ServerSession {
  tokenHash: string;
  userId: string;
  kind: 'user' | 'admin';
  createdAt: number;
  expiresAt: number;
}

interface ServerSupplier {
  id: string;
  name: string;
  zone: ClusterZone;
  sector: string;
  contactName: string;
  phone: string;
  avgResponseMin: number;
  reliabilityPct: number;
  x: number;
  y: number;
  isClusterHub?: boolean;
  avatarUrl?: string;
}

interface ServerCallLog {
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

interface ServerLiveLocation {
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

interface ServerDispatchRecord {
  id: string;
  sku: string;
  partName: string;
  supplierName: string;
  destinationPlant: string;
  destinationZone: ClusterZone;
  stage: string;
  totalPriceInr: number;
  createdAt: string;
}

interface DatabaseSchema {
  adminCredential?: {
    salt: string;
    hash: string;
    claimedAt: string;
  };
  users: ServerUser[];
  sessions: ServerSession[];
  suppliers: ServerSupplier[];
  calls: ServerCallLog[];
  locations: ServerLiveLocation[];
  dispatches: ServerDispatchRecord[];
}

const VALID_ZONES = new Set<ClusterZone>(['MIDC Hingna', 'Butibori', 'MIHAN']);
const VALID_ROLES = new Set<UserRole>([
  'Maintenance Lead',
  'Plant Supervisor',
  'Procurement Buyer',
  'Supplier Counter',
]);

const INITIAL_SUPPLIERS: ServerSupplier[] = [
  {
    id: 'sup-vidarbha',
    name: 'Vidarbha Bearings & Seals',
    zone: 'MIDC Hingna',
    sector: 'Plot C-42, Hingna MIDC',
    contactName: 'Rajesh Deshmukh',
    phone: '+91 98230 41208',
    avgResponseMin: 18,
    reliabilityPct: 98,
    x: 156,
    y: 222,
    isClusterHub: true,
    avatarUrl: '/src/assets/images/supplier_rajesh_1797784030971.jpg',
  },
  {
    id: 'sup-kaveri',
    name: 'Kaveri Pneumatics Co.',
    zone: 'MIDC Hingna',
    sector: 'Plot G-19, Electronic Zone',
    contactName: 'Sandeep Kulkarni',
    phone: '+91 94221 77430',
    avgResponseMin: 24,
    reliabilityPct: 96,
    x: 228,
    y: 256,
    avatarUrl: '/src/assets/images/supplier_sandeep_1797784030697.jpg',
  },
  {
    id: 'sup-deccan',
    name: 'Deccan Drives & Belts',
    zone: 'Butibori',
    sector: 'Plot A-108, Butibori Phase II',
    contactName: 'Prakash Wankhede',
    phone: '+91 98501 66312',
    avgResponseMin: 34,
    reliabilityPct: 97,
    x: 562,
    y: 304,
    isClusterHub: true,
    avatarUrl: '/src/assets/images/supplier_prakash_1797784031380.jpg',
  },
  {
    id: 'sup-mahagenco',
    name: 'Wardha Industrial Electricals',
    zone: 'Butibori',
    sector: 'Plot D-14, Butibori Phase I',
    contactName: 'Anil Gawande',
    phone: '+91 97654 22891',
    avgResponseMin: 39,
    reliabilityPct: 94,
    x: 636,
    y: 344,
    avatarUrl: '/src/assets/images/supplier_anil_1797784031152.jpg',
  },
  {
    id: 'sup-orange',
    name: 'OrangeCity Automation',
    zone: 'MIHAN',
    sector: 'Sector 6, MIHAN Logistics Park',
    contactName: 'Meera Joshi',
    phone: '+91 99224 55109',
    avgResponseMin: 22,
    reliabilityPct: 99,
    x: 432,
    y: 100,
    isClusterHub: true,
    avatarUrl: '/src/assets/images/supplier_meera_1797784030038.jpg',
  },
  {
    id: 'sup-nagpur-hyd',
    name: 'Apex Motion & Control',
    zone: 'MIHAN',
    sector: 'Block B-7, Khapri Yard',
    contactName: 'Vivek Bisen',
    phone: '+91 98229 88403',
    avgResponseMin: 29,
    reliabilityPct: 95,
    x: 498,
    y: 132,
    avatarUrl: '/src/assets/images/supplier_vivek_1797784033257.jpg',
  },
];

function nowIso(): string {
  return new Date().toISOString();
}

function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

function hashSecret(secret: string, salt: string): string {
  return crypto.scryptSync(secret, salt, 64).toString('hex');
}

function verifySecret(secret: string, salt: string, expectedHex: string): boolean {
  const actual = Buffer.from(hashSecret(secret, salt), 'hex');
  const expected = Buffer.from(expectedHex, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function ensureDb(): DatabaseSchema {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    const seed: DatabaseSchema = {
      users: [],
      sessions: [],
      suppliers: INITIAL_SUPPLIERS,
      calls: [],
      locations: [],
      dispatches: [],
    };
    writeDb(seed);
    return seed;
  }
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    return {
      adminCredential: parsed.adminCredential,
      users: Array.isArray(parsed.users) ? parsed.users : [],
      sessions: Array.isArray(parsed.sessions)
        ? parsed.sessions.filter((s) => s && s.expiresAt > Date.now())
        : [],
      suppliers:
        Array.isArray(parsed.suppliers) && parsed.suppliers.length > 0
          ? parsed.suppliers
          : INITIAL_SUPPLIERS,
      calls: Array.isArray(parsed.calls) ? parsed.calls : [],
      locations: Array.isArray(parsed.locations) ? parsed.locations : [],
      dispatches: Array.isArray(parsed.dispatches) ? parsed.dispatches : [],
    };
  } catch {
    const fallback: DatabaseSchema = {
      users: [],
      sessions: [],
      suppliers: INITIAL_SUPPLIERS,
      calls: [],
      locations: [],
      dispatches: [],
    };
    writeDb(fallback);
    return fallback;
  }
}

function writeDb(db: DatabaseSchema): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = path.resolve(DATA_DIR, `db.${process.pid}.${Date.now()}.tmp`);
  if (!tmpPath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid temp file path.');
  }
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_PATH);
}

function cleanString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function cleanPhone(value: unknown): string {
  if (typeof value !== 'string') return '';
  const stripped = value.replace(/[^0-9+\-\s()]/g, '').trim();
  return stripped.slice(0, 24);
}

function isValidAvatar(value: unknown): string | undefined {
  if (typeof value !== 'string' || !value) return undefined;
  if (value.startsWith('data:image/jpeg;base64,') || value.startsWith('data:image/png;base64,') || value.startsWith('data:image/webp;base64,')) {
    if (value.length <= 240_000) return value;
  }
  if (value.startsWith('/src/assets/') || value.startsWith('/assets/')) {
    return value;
  }
  return undefined;
}

function sanitizeUser(u: ServerUser) {
  return {
    id: u.id,
    fullName: u.fullName,
    email: u.email,
    phone: u.phone || undefined,
    plantName: u.plantName,
    zone: u.zone,
    role: u.role,
    avatarUrl: u.avatarUrl,
    createdAt: u.createdAt,
    lastLoginAt: u.lastLoginAt,
    lastLocation: u.lastLocation,
  };
}

function getBearerToken(req: express.Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length >= 20 ? token : null;
}

function findSessionUser(db: DatabaseSchema, req: express.Request): ServerUser | null {
  const token = getBearerToken(req);
  if (!token) return null;
  const tHash = hashToken(token);
  const now = Date.now();
  const sess = db.sessions.find(
    (s) => s.kind === 'user' && s.tokenHash === tHash && s.expiresAt > now
  );
  if (!sess) return null;
  return db.users.find((u) => u.id === sess.userId) ?? null;
}

function hasValidAdminSession(db: DatabaseSchema, req: express.Request): boolean {
  const token = getBearerToken(req);
  if (!token) return false;
  const tHash = hashToken(token);
  const now = Date.now();
  return db.sessions.some(
    (s) => s.kind === 'admin' && s.tokenHash === tHash && s.expiresAt > now
  );
}

function createSession(db: DatabaseSchema, userId: string, kind: 'user' | 'admin'): string {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const now = Date.now();
  db.sessions = db.sessions.filter((s) => s.expiresAt > now);
  db.sessions.push({
    tokenHash: hashToken(rawToken),
    userId,
    kind,
    createdAt: now,
    expiresAt: now + (kind === 'admin' ? ADMIN_TTL_MS : SESSION_TTL_MS),
  });
  return rawToken;
}

function csvCell(value: unknown): string {
  const raw = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replaceAll('"', '""')}"`;
}

function getEnvAdminPasscode(): string {
  return (process.env.ADMIN_PASSCODE || '').trim();
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '512kb' }));
  app.use('/src/assets', express.static(path.resolve(__dirname, 'src/assets')));

  // Health check
  app.get('/api/health', (_req, res) => {
    const db = ensureDb();
    res.json({
      ok: true,
      usersCount: db.users.length,
      suppliersCount: db.suppliers.length,
      callsCount: db.calls.length,
      activeLocationsCount: db.locations.filter((l) => l.active).length,
      timestamp: nowIso(),
    });
  });

  // ── Auth Routes ────────────────────────────────────────────────────────────
  app.post('/api/auth/register', (req, res) => {
    const fullName = cleanString(req.body?.fullName, 80);
    const email = cleanString(req.body?.email, 120).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const phone = cleanPhone(req.body?.phone);
    const plantName =
      cleanString(req.body?.plantName, 120) || 'Nagpur Precision Forge Pvt. Ltd.';
    const rawZone = cleanString(req.body?.zone, 30) as ClusterZone;
    const zone: ClusterZone = VALID_ZONES.has(rawZone) ? rawZone : 'MIDC Hingna';
    const rawRole = cleanString(req.body?.role, 40) as UserRole;
    const role: UserRole = VALID_ROLES.has(rawRole) ? rawRole : 'Maintenance Lead';
    const avatarUrl = isValidAvatar(req.body?.avatarUrl);

    if (fullName.length < 2) {
      res.status(400).json({ error: 'Please enter your full name.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid work email address.' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
      return;
    }

    const db = ensureDb();
    if (db.users.some((u) => u.email === email)) {
      res.status(409).json({ error: 'An account with this email already exists. Please log in.' });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = hashSecret(password, salt);
    const ts = nowIso();
    const user: ServerUser = {
      id: `usr-${crypto.randomUUID().slice(0, 8)}`,
      fullName,
      email,
      phone,
      plantName,
      zone,
      role,
      avatarUrl,
      salt,
      passwordHash,
      createdAt: ts,
      lastLoginAt: ts,
    };

    db.users.push(user);
    const token = createSession(db, user.id, 'user');
    writeDb(db);

    res.status(201).json({
      token,
      session: {
        userId: user.id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone || undefined,
        plantName: user.plantName,
        zone: user.zone,
        role: user.role,
        avatarUrl: user.avatarUrl,
        loggedInAt: ts,
      },
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const email = cleanString(req.body?.email, 120).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Please enter both email and password.' });
      return;
    }

    const db = ensureDb();
    const user = db.users.find((u) => u.email === email);
    if (!user || !verifySecret(password, user.salt, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const ts = nowIso();
    user.lastLoginAt = ts;
    const token = createSession(db, user.id, 'user');
    writeDb(db);

    res.json({
      token,
      session: {
        userId: user.id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone || undefined,
        plantName: user.plantName,
        zone: user.zone,
        role: user.role,
        avatarUrl: user.avatarUrl,
        loggedInAt: ts,
      },
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    const token = getBearerToken(req);
    if (token) {
      const db = ensureDb();
      const tHash = hashToken(token);
      db.sessions = db.sessions.filter((s) => s.tokenHash !== tHash);
      writeDb(db);
    }
    res.json({ ok: true });
  });

  app.get('/api/auth/me', (req, res) => {
    const db = ensureDb();
    const user = findSessionUser(db, req);
    if (!user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    res.json({ user: sanitizeUser(user) });
  });

  app.patch('/api/auth/profile', (req, res) => {
    const db = ensureDb();
    const user = findSessionUser(db, req);
    if (!user) {
      res.status(401).json({ error: 'Please log in to update your profile.' });
      return;
    }

    const avatarUrl = isValidAvatar(req.body?.avatarUrl);
    if (avatarUrl) user.avatarUrl = avatarUrl;
    if (typeof req.body?.phone === 'string') {
      user.phone = cleanPhone(req.body.phone);
    }
    if (typeof req.body?.plantName === 'string' && req.body.plantName.trim()) {
      user.plantName = cleanString(req.body.plantName, 120);
    }

    writeDb(db);
    res.json({
      session: {
        userId: user.id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone || undefined,
        plantName: user.plantName,
        zone: user.zone,
        role: user.role,
        avatarUrl: user.avatarUrl,
        loggedInAt: user.lastLoginAt,
      },
    });
  });

  // ── Supplier Connect Directory ─────────────────────────────────────────────
  app.get('/api/suppliers', (_req, res) => {
    const db = ensureDb();
    res.json({ suppliers: db.suppliers });
  });

  app.patch('/api/suppliers/:id', (req, res) => {
    const db = ensureDb();
    const isAdmin = hasValidAdminSession(db, req);
    const user = findSessionUser(db, req);
    if (!isAdmin && !user) {
      res.status(401).json({ error: 'Please log in to update supplier connect details.' });
      return;
    }

    const supId = cleanString(req.params.id, 60);
    const sup = db.suppliers.find((s) => s.id === supId);
    if (!sup) {
      res.status(404).json({ error: 'Supplier not found.' });
      return;
    }

    const phone = cleanPhone(req.body?.phone);
    if (phone.length < 7) {
      res.status(400).json({ error: 'Enter a valid connect phone number.' });
      return;
    }
    sup.phone = phone;
    if (typeof req.body?.contactName === 'string' && req.body.contactName.trim()) {
      sup.contactName = cleanString(req.body.contactName, 80);
    }

    writeDb(db);
    res.json({ supplier: sup });
  });

  // ── Calling Logs ───────────────────────────────────────────────────────────
  app.get('/api/calls', (req, res) => {
    const db = ensureDb();
    const isAdmin = hasValidAdminSession(db, req);
    const user = findSessionUser(db, req);
    if (isAdmin) {
      res.json({ calls: db.calls.slice(0, 100) });
      return;
    }
    if (!user) {
      res.json({ calls: [] });
      return;
    }
    res.json({
      calls: db.calls.filter((c) => c.callerUserId === user.id).slice(0, 50),
    });
  });

  app.post('/api/calls', (req, res) => {
    const db = ensureDb();
    const user = findSessionUser(db, req);

    const supplierId = cleanString(req.body?.supplierId, 60);
    const supplierName = cleanString(req.body?.supplierName, 120);
    const phone = cleanPhone(req.body?.phone);
    const rawStatus = cleanString(req.body?.status, 30);
    const allowedStatuses = new Set(['Connected', 'Dialer Opened', 'WhatsApp Opened', 'Missed']);
    const status = (allowedStatuses.has(rawStatus) ? rawStatus : 'Connected') as ServerCallLog['status'];
    const rawDuration = Number(req.body?.durationSec);
    const durationSec = Number.isFinite(rawDuration)
      ? Math.max(0, Math.min(86400, Math.round(rawDuration)))
      : 0;
    const note = cleanString(req.body?.note, 240);

    if (!supplierName || phone.length < 7) {
      res.status(400).json({ error: 'Supplier name and valid phone number are required.' });
      return;
    }

    const entry: ServerCallLog = {
      id: `call-${crypto.randomUUID().slice(0, 8)}`,
      supplierId: supplierId || 'external',
      supplierName,
      phone,
      callerUserId: user?.id,
      callerName: user?.fullName || cleanString(req.body?.callerName, 80) || 'Guest Engineer',
      status,
      durationSec,
      note: note || undefined,
      createdAt: nowIso(),
    };

    db.calls.unshift(entry);
    db.calls = db.calls.slice(0, 300);
    writeDb(db);

    res.status(201).json({ call: entry });
  });

  // ── Live Location Tracking (Explicit Opt-In) ───────────────────────────────
  app.get('/api/locations', (req, res) => {
    const db = ensureDb();
    const isAdmin = hasValidAdminSession(db, req);
    const user = findSessionUser(db, req);
    if (!isAdmin && !user) {
      // Public preview shows only active anonymous/cluster counts without personal user details
      res.json({
        locations: db.locations.filter((l) => l.active).map((l) => ({
          id: l.id,
          userId: 'shared',
          userName: l.zone + ' Field Check-in',
          role: l.role,
          zone: l.zone,
          plantName: l.plantName,
          lat: l.lat,
          lng: l.lng,
          accuracyM: l.accuracyM,
          label: l.label,
          active: l.active,
          updatedAt: l.updatedAt,
        })),
      });
      return;
    }
    res.json({ locations: db.locations.filter((l) => l.active) });
  });

  app.post('/api/locations', (req, res) => {
    const db = ensureDb();
    const user = findSessionUser(db, req);

    const lat = Number(req.body?.lat);
    const lng = Number(req.body?.lng);
    const accuracyRaw = Number(req.body?.accuracyM);
    const accuracyM = Number.isFinite(accuracyRaw) ? Math.max(0, Math.round(accuracyRaw)) : undefined;

    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
      res.status(400).json({ error: 'Valid latitude and longitude coordinates are required.' });
      return;
    }

    const userId = user?.id || cleanString(req.body?.deviceKey, 48) || `guest-${crypto.randomUUID().slice(0, 6)}`;
    const zoneRaw = cleanString(req.body?.zone, 30) as ClusterZone;
    const zone: ClusterZone = user?.zone || (VALID_ZONES.has(zoneRaw) ? zoneRaw : 'MIDC Hingna');
    const ts = nowIso();

    const existing = db.locations.find((l) => l.userId === userId);
    const payload: ServerLiveLocation = {
      id: existing?.id || `loc-${crypto.randomUUID().slice(0, 8)}`,
      userId,
      userName: user?.fullName || cleanString(req.body?.userName, 80) || 'Field Operator',
      role: user?.role || 'Live Device',
      zone,
      plantName: user?.plantName || cleanString(req.body?.plantName, 120) || 'Nagpur Industrial Belt',
      lat,
      lng,
      accuracyM,
      label: cleanString(req.body?.label, 120) || 'Live GPS Shared',
      active: true,
      updatedAt: ts,
    };

    if (existing) {
      Object.assign(existing, payload);
    } else {
      db.locations.unshift(payload);
    }

    if (user) {
      user.lastLocation = { lat, lng, accuracyM, updatedAt: ts };
    }

    writeDb(db);
    res.json({ location: payload });
  });

  app.delete('/api/locations/me', (req, res) => {
    const db = ensureDb();
    const user = findSessionUser(db, req);
    const deviceKey = cleanString(req.body?.deviceKey || req.query?.deviceKey, 48);
    const targetId = user?.id || deviceKey;
    if (!targetId) {
      res.status(400).json({ error: 'Missing active location identifier.' });
      return;
    }

    let changed = false;
    for (const loc of db.locations) {
      if (loc.userId === targetId && loc.active) {
        loc.active = false;
        loc.updatedAt = nowIso();
        changed = true;
      }
    }
    if (changed) writeDb(db);
    res.json({ ok: true });
  });

  // ── Dispatch Sync ──────────────────────────────────────────────────────────
  app.post('/api/dispatches', (req, res) => {
    const id = cleanString(req.body?.id, 40);
    const sku = cleanString(req.body?.sku, 60);
    const partName = cleanString(req.body?.partName, 140);
    const supplierName = cleanString(req.body?.supplierName, 120);
    const destinationPlant = cleanString(req.body?.destinationPlant, 120);
    const rawZone = cleanString(req.body?.destinationZone, 30) as ClusterZone;
    const destinationZone: ClusterZone = VALID_ZONES.has(rawZone) ? rawZone : 'MIDC Hingna';
    const stage = cleanString(req.body?.stage, 30) || 'Requested';
    const totalPriceInr = Number(req.body?.totalPriceInr);

    if (!id || !sku || !partName) {
      res.status(400).json({ error: 'Invalid dispatch payload.' });
      return;
    }

    const db = ensureDb();
    const existing = db.dispatches.find((d) => d.id === id);
    const record: ServerDispatchRecord = {
      id,
      sku,
      partName,
      supplierName: supplierName || 'Nagpur Supplier',
      destinationPlant: destinationPlant || 'Nagpur Plant',
      destinationZone,
      stage,
      totalPriceInr: Number.isFinite(totalPriceInr) ? Math.max(0, totalPriceInr) : 0,
      createdAt: existing?.createdAt || nowIso(),
    };
    if (existing) {
      Object.assign(existing, record);
    } else {
      db.dispatches.unshift(record);
    }
    db.dispatches = db.dispatches.slice(0, 200);
    writeDb(db);
    res.status(201).json({ dispatch: record });
  });

  // ── Admin Protection (First-Run Claim OR ADMIN_PASSCODE env override) ──────
  app.get('/api/admin/status', (_req, res) => {
    const db = ensureDb();
    const envPass = getEnvAdminPasscode();
    const source = envPass ? 'env' : db.adminCredential ? 'claimed' : 'none';
    res.json({
      configured: source !== 'none',
      source,
    });
  });

  app.post('/api/admin/claim', (req, res) => {
    const db = ensureDb();
    if (getEnvAdminPasscode()) {
      res.status(409).json({ error: 'Admin passcode is already managed via server environment.' });
      return;
    }
    if (db.adminCredential) {
      res.status(409).json({ error: 'Admin passcode has already been claimed. Please unlock instead.' });
      return;
    }
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode.length < 6 || passcode.length > 128) {
      res.status(400).json({ error: 'Choose an admin passcode of at least 6 characters.' });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    db.adminCredential = {
      salt,
      hash: hashSecret(passcode, salt),
      claimedAt: nowIso(),
    };
    const token = createSession(db, 'admin', 'admin');
    writeDb(db);

    res.status(201).json({ token, source: 'claimed' });
  });

  app.post('/api/admin/unlock', (req, res) => {
    const db = ensureDb();
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (!passcode) {
      res.status(400).json({ error: 'Please enter the admin passcode.' });
      return;
    }

    const envPass = getEnvAdminPasscode();
    let valid = false;
    if (envPass) {
      valid = timingSafeStringEqual(passcode, envPass);
    } else if (db.adminCredential) {
      valid = verifySecret(passcode, db.adminCredential.salt, db.adminCredential.hash);
    } else {
      res.status(409).json({ error: 'No admin passcode configured yet. Set one first.' });
      return;
    }

    if (!valid) {
      res.status(401).json({ error: 'Incorrect admin passcode.' });
      return;
    }

    const token = createSession(db, 'admin', 'admin');
    writeDb(db);
    res.json({ token });
  });

  app.get('/api/admin/overview', (req, res) => {
    const db = ensureDb();
    if (!hasValidAdminSession(db, req)) {
      res.status(401).json({ error: 'Admin authentication required.' });
      return;
    }

    const sanitizedUsers = db.users.map(sanitizeUser);
    res.json({
      summary: {
        totalUsers: sanitizedUsers.length,
        activeLocations: db.locations.filter((l) => l.active).length,
        totalCalls: db.calls.length,
        totalSuppliers: db.suppliers.length,
        totalDispatches: db.dispatches.length,
      },
      users: sanitizedUsers,
      calls: db.calls,
      locations: db.locations,
      suppliers: db.suppliers,
      dispatches: db.dispatches,
    });
  });

  app.get('/api/admin/export', (req, res) => {
    const db = ensureDb();
    if (!hasValidAdminSession(db, req)) {
      res.status(401).json({ error: 'Admin authentication required.' });
      return;
    }

    const format = cleanString(req.query.format, 10).toLowerCase();
    const sanitizedUsers = db.users.map(sanitizeUser);

    if (format === 'csv') {
      const headers = [
        'ID',
        'Full Name',
        'Email',
        'Phone',
        'Plant Name',
        'Zone',
        'Role',
        'Created At',
        'Last Login',
        'Last Lat',
        'Last Lng',
      ];
      const rows = sanitizedUsers.map((u) => [
        csvCell(u.id),
        csvCell(u.fullName),
        csvCell(u.email),
        csvCell(u.phone || ''),
        csvCell(u.plantName),
        csvCell(u.zone),
        csvCell(u.role),
        csvCell(u.createdAt),
        csvCell(u.lastLoginAt),
        csvCell(u.lastLocation?.lat ?? ''),
        csvCell(u.lastLocation?.lng ?? ''),
      ]);
      const csv = [headers.map(csvCell).join(','), ...rows.map((r) => r.join(','))].join('\n');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="sparelink-forge-users.csv"');
      res.send(csv);
      return;
    }

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="sparelink-forge-all-data.json"');
    res.send(
      JSON.stringify(
        {
          exportedAt: nowIso(),
          users: sanitizedUsers,
          suppliers: db.suppliers,
          calls: db.calls,
          locations: db.locations,
          dispatches: db.dispatches,
        },
        null,
        2
      )
    );
  });

  // ── Vite Dev Middleware / Static Production Assets ─────────────────────────
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SpareLink Forge server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
