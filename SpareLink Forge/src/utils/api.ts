import type {
  AdminOverviewPayload,
  AuthSession,
  CallLogEntry,
  ClusterZone,
  LiveLocationEntry,
  SupplierNode,
  UserRole,
} from '../types';

export function sanitizePhoneForHref(phone: string): string {
  return phone.replace(/[^0-9+]/g, '');
}

export function sanitizePhoneForWhatsapp(phone: string): string {
  return phone.replace(/[^0-9]/g, '');
}

function authHeaders(token?: string | null): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

export async function apiRegister(input: {
  fullName: string;
  email: string;
  phone?: string;
  password: string;
  plantName: string;
  zone: ClusterZone;
  role: UserRole;
  avatarUrl?: string;
}): Promise<{ ok: true; token: string; session: AuthSession } | { ok: false; error: string }> {
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return { ok: false, error: data?.error || 'Could not create account.' };
  }
  return { ok: true, token: data.token, session: data.session };
}

export async function apiLogin(input: {
  email: string;
  password: string;
}): Promise<{ ok: true; token: string; session: AuthSession } | { ok: false; error: string }> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return { ok: false, error: data?.error || 'Login failed.' };
  }
  return { ok: true, token: data.token, session: data.session };
}

export async function apiLogout(token: string | null): Promise<void> {
  if (!token) return;
  await fetch('/api/auth/logout', {
    method: 'POST',
    headers: authHeaders(token),
  }).catch(() => {});
}

export async function apiUpdateProfile(
  token: string,
  patch: { avatarUrl?: string; phone?: string; plantName?: string }
): Promise<AuthSession | null> {
  const res = await fetch('/api/auth/profile', {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify(patch),
  });
  if (!res.ok) return null;
  const data = await res.json().catch(() => ({}));
  return data?.session ?? null;
}

export async function apiFetchSuppliers(): Promise<SupplierNode[]> {
  const res = await fetch('/api/suppliers');
  if (!res.ok) return [];
  const data = await res.json().catch(() => ({}));
  return Array.isArray(data?.suppliers) ? data.suppliers : [];
}

export async function apiUpdateSupplier(
  supplierId: string,
  patch: { phone: string; contactName?: string },
  token: string | null
): Promise<{ ok: true; supplier: SupplierNode } | { ok: false; error: string }> {
  const res = await fetch(`/api/suppliers/${encodeURIComponent(supplierId)}`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify(patch),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) return { ok: false, error: data?.error || 'Could not update supplier.' };
  return { ok: true, supplier: data.supplier };
}

export async function apiLogCall(
  input: {
    supplierId: string;
    supplierName: string;
    phone: string;
    callerName?: string;
    status: CallLogEntry['status'];
    durationSec: number;
    note?: string;
  },
  token: string | null
): Promise<CallLogEntry | null> {
  const res = await fetch('/api/calls', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(input),
  });
  if (!res.ok) return null;
  const data = await res.json().catch(() => ({}));
  return data?.call ?? null;
}

export async function apiFetchCalls(token: string | null): Promise<CallLogEntry[]> {
  const res = await fetch('/api/calls', { headers: authHeaders(token) });
  if (!res.ok) return [];
  const data = await res.json().catch(() => ({}));
  return Array.isArray(data?.calls) ? data.calls : [];
}

export async function apiFetchLocations(token: string | null): Promise<LiveLocationEntry[]> {
  const res = await fetch('/api/locations', { headers: authHeaders(token) });
  if (!res.ok) return [];
  const data = await res.json().catch(() => ({}));
  return Array.isArray(data?.locations) ? data.locations : [];
}

export async function apiShareLocation(
  input: {
    lat: number;
    lng: number;
    accuracyM?: number;
    zone?: ClusterZone;
    label?: string;
    deviceKey?: string;
    userName?: string;
  },
  token: string | null
): Promise<LiveLocationEntry | null> {
  const res = await fetch('/api/locations', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(input),
  });
  if (!res.ok) return null;
  const data = await res.json().catch(() => ({}));
  return data?.location ?? null;
}

export async function apiStopLocation(
  deviceKey: string,
  token: string | null
): Promise<void> {
  await fetch('/api/locations/me', {
    method: 'DELETE',
    headers: authHeaders(token),
    body: JSON.stringify({ deviceKey }),
  }).catch(() => {});
}

export async function apiSyncDispatch(payload: {
  id: string;
  sku: string;
  partName: string;
  supplierName: string;
  destinationPlant: string;
  destinationZone: ClusterZone;
  stage: string;
  totalPriceInr: number;
}): Promise<void> {
  await fetch('/api/dispatches', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  }).catch(() => {});
}

export async function apiAdminStatus(): Promise<{
  configured: boolean;
  source: 'env' | 'claimed' | 'none';
}> {
  const res = await fetch('/api/admin/status');
  if (!res.ok) return { configured: false, source: 'none' };
  const data = await res.json().catch(() => ({}));
  return {
    configured: Boolean(data?.configured),
    source: data?.source || 'none',
  };
}

export async function apiAdminClaim(
  passcode: string
): Promise<{ ok: true; token: string } | { ok: false; error: string }> {
  const res = await fetch('/api/admin/claim', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ passcode }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) return { ok: false, error: data?.error || 'Could not save passcode.' };
  return { ok: true, token: data.token };
}

export async function apiAdminUnlock(
  passcode: string
): Promise<{ ok: true; token: string } | { ok: false; error: string }> {
  const res = await fetch('/api/admin/unlock', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ passcode }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) return { ok: false, error: data?.error || 'Incorrect passcode.' };
  return { ok: true, token: data.token };
}

export async function apiAdminOverview(
  adminToken: string
): Promise<AdminOverviewPayload | null> {
  const res = await fetch('/api/admin/overview', {
    headers: authHeaders(adminToken),
  });
  if (!res.ok) return null;
  return (await res.json().catch(() => null)) as AdminOverviewPayload | null;
}

export async function apiAdminExportBlob(
  adminToken: string,
  format: 'json' | 'csv'
): Promise<Blob | null> {
  const res = await fetch(`/api/admin/export?format=${format}`, {
    headers: authHeaders(adminToken),
  });
  if (!res.ok) return null;
  return await res.blob();
}
