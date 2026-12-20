import type { AuthSession, ClusterZone, StoredUserAccount, UserRole } from '../types';
import { formatTimeNow } from './format';

const USERS_KEY = 'sparelink_forge_users_v1';
const SESSION_KEY = 'sparelink_forge_session_v1';

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function generateSalt(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return toHex(bytes.buffer);
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return toHex(digest);
}

function readUsers(): StoredUserAccount[] {
  try {
    const raw = window.localStorage.getItem(USERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredUserAccount[]) : [];
  } catch {
    return [];
  }
}

function writeUsers(users: StoredUserAccount[]): void {
  try {
    window.localStorage.setItem(USERS_KEY, JSON.stringify(users));
  } catch {
    // ignore storage errors
  }
}

export function loadAuthSession(): AuthSession | null {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (parsed && parsed.userId && parsed.email) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function saveAuthSession(session: AuthSession | null): void {
  try {
    if (session) {
      window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } else {
      window.localStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // ignore
  }
}

export async function registerLocalAccount(input: {
  fullName: string;
  email: string;
  password: string;
  plantName: string;
  zone: ClusterZone;
  role: UserRole;
  avatarUrl?: string;
}): Promise<{ ok: true; session: AuthSession } | { ok: false; error: string }> {
  const fullName = input.fullName.trim();
  const email = input.email.trim().toLowerCase();
  const plantName = input.plantName.trim() || 'Nagpur Precision Forge Pvt. Ltd.';

  if (fullName.length < 2) {
    return { ok: false, error: 'Please enter your full name.' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: 'Please enter a valid work email address.' };
  }
  if (input.password.length < 6) {
    return { ok: false, error: 'Password must be at least 6 characters.' };
  }

  const users = readUsers();
  if (users.some((u) => u.email === email)) {
    return { ok: false, error: 'An account with this email already exists. Please log in.' };
  }

  const salt = generateSalt();
  const passwordHash = await hashPassword(input.password, salt);

  const account: StoredUserAccount = {
    id: `usr-${Date.now()}`,
    fullName,
    email,
    plantName,
    zone: input.zone,
    role: input.role,
    avatarUrl: input.avatarUrl,
    salt,
    passwordHash,
    createdAt: formatTimeNow(),
  };

  writeUsers([...users, account]);

  const session: AuthSession = {
    userId: account.id,
    fullName: account.fullName,
    email: account.email,
    plantName: account.plantName,
    zone: account.zone,
    role: account.role,
    avatarUrl: account.avatarUrl,
    loggedInAt: formatTimeNow(),
  };
  saveAuthSession(session);

  return { ok: true, session };
}

export async function loginLocalAccount(input: {
  email: string;
  password: string;
}): Promise<{ ok: true; session: AuthSession } | { ok: false; error: string }> {
  const email = input.email.trim().toLowerCase();
  if (!email || !input.password) {
    return { ok: false, error: 'Please enter both email and password.' };
  }

  const users = readUsers();
  const account = users.find((u) => u.email === email);
  if (!account) {
    return { ok: false, error: 'No account found for this email. Try signing up first.' };
  }

  const candidateHash = await hashPassword(input.password, account.salt);
  if (candidateHash !== account.passwordHash) {
    return { ok: false, error: 'Incorrect password. Please try again.' };
  }

  const session: AuthSession = {
    userId: account.id,
    fullName: account.fullName,
    email: account.email,
    plantName: account.plantName,
    zone: account.zone,
    role: account.role,
    avatarUrl: account.avatarUrl,
    loggedInAt: formatTimeNow(),
  };
  saveAuthSession(session);

  return { ok: true, session };
}

export function updateAccountAvatar(userId: string, avatarUrl: string): AuthSession | null {
  const users = readUsers();
  const nextUsers = users.map((u) => (u.id === userId ? { ...u, avatarUrl } : u));
  writeUsers(nextUsers);

  const session = loadAuthSession();
  if (!session || session.userId !== userId) return session;
  const nextSession: AuthSession = { ...session, avatarUrl };
  saveAuthSession(nextSession);
  return nextSession;
}

export function logoutLocalAccount(): void {
  saveAuthSession(null);
}

export function getUserInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SF';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
