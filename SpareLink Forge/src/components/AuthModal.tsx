import { useRef, useState } from 'react';
import { Camera, Eye, EyeOff, LogIn, ShieldCheck, UserPlus, X } from 'lucide-react';
import type { AuthSession, ClusterZone, UserRole } from '../types';
import { apiLogin, apiRegister } from '../utils/api';
import { AvatarCircle, readAvatarFile } from './AvatarCircle';

export type AuthModalMode = 'login' | 'signup';

interface AuthModalProps {
  open: boolean;
  initialMode: AuthModalMode;
  onClose: () => void;
  onSuccess: (session: AuthSession, token: string, mode: AuthModalMode) => void;
}

const ROLES: UserRole[] = [
  'Maintenance Lead',
  'Plant Supervisor',
  'Procurement Buyer',
  'Supplier Counter',
];

export function AuthModal({ open, initialMode, onClose, onSuccess }: AuthModalProps) {
  const [mode, setMode] = useState<AuthModalMode>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [plantName, setPlantName] = useState('Nagpur Precision Forge Pvt. Ltd.');
  const [zone, setZone] = useState<ClusterZone>('MIDC Hingna');
  const [role, setRole] = useState<UserRole>('Maintenance Lead');
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(undefined);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const switchMode = (next: AuthModalMode) => {
    setMode(next);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'signup') {
        const res = await apiRegister({
          fullName,
          email,
          phone,
          password,
          plantName,
          zone,
          role,
          avatarUrl,
        });
        if (!res.ok) {
          setError(res.error);
          return;
        }
        onSuccess(res.session, res.token, 'signup');
      } else {
        const res = await apiLogin({ email, password });
        if (!res.ok) {
          setError(res.error);
          return;
        }
        onSuccess(res.session, res.token, 'login');
      }
      setPassword('');
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-[3px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'login' ? 'Log in to SpareLink Forge' : 'Create SpareLink Forge account'}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-surface-elevated animate-modal-in w-full max-w-md rounded-2xl p-6 shadow-2xl shadow-black/80 space-y-5"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] text-[#FACC15]">SpareLink Forge Account</p>
            <h2 className="mt-0.5 text-xl font-semibold text-[#FFF7ED]">
              {mode === 'login' ? 'Welcome back' : 'Create your account'}
            </h2>
            <p className="mt-0.5 text-xs text-[#BFAEA2]">
              {mode === 'login'
                ? 'Log in to auto-fill your plant & dispatch gate details.'
                : 'Save your Nagpur plant profile, cluster, and shift role.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="tactile-press flex h-8 w-8 items-center justify-center rounded-lg border border-[#FB923C]/22 bg-[#120E0C] text-[#D6C7BC] hover:text-[#FFF7ED]"
            aria-label="Close login modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Switcher Tabs */}
        <div className="grid grid-cols-2 gap-1 rounded-xl border border-[#FB923C]/18 bg-[#0E0B09] p-1">
          <button
            type="button"
            onClick={() => switchMode('login')}
            className={`tactile-press flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
              mode === 'login'
                ? 'bg-[#F97316] text-[#0B0908]'
                : 'text-[#BFAEA2] hover:text-[#FFF7ED]'
            }`}
          >
            <LogIn className="h-3.5 w-3.5" />
            Log In
          </button>
          <button
            type="button"
            onClick={() => switchMode('signup')}
            className={`tactile-press flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
              mode === 'signup'
                ? 'bg-[#F97316] text-[#0B0908]'
                : 'text-[#BFAEA2] hover:text-[#FFF7ED]'
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" />
            Sign Up
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'signup' && (
            <div className="space-y-3.5">
              <div className="flex items-center gap-3.5 rounded-xl border border-[#FB923C]/18 bg-[#0E0B09]/90 p-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const url = await readAvatarFile(file);
                      setAvatarUrl(url);
                    } finally {
                      e.target.value = '';
                    }
                  }}
                  className="hidden"
                  aria-hidden="true"
                />
                <AvatarCircle
                  src={avatarUrl}
                  name={fullName || 'SpareLink Forge'}
                  sizeClass="h-12 w-12"
                  ringClass="border-2 border-[#2DD4BF]/50"
                  textSizeClass="text-sm"
                  showInitialsBadge
                />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-[#FFF7ED]">Profile photo (optional)</p>
                  <p className="text-[11px] text-[#BFAEA2]">
                    Shows as a circle with your initials badge.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="tactile-press flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[#2DD4BF]/38 bg-[#2DD4BF]/12 px-2.5 text-xs font-medium text-[#99F6E4] hover:bg-[#2DD4BF]/22"
                >
                  <Camera className="h-3.5 w-3.5" />
                  {avatarUrl ? 'Change' : 'Upload'}
                </button>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#D6C7BC] mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Rajesh Deshmukh"
                  className="h-10 w-full rounded-lg border border-[#FB923C]/24 bg-[#0E0B09] px-3 text-sm text-[#FFF7ED] placeholder:text-[#8E7C70] focus:border-[#FB923C] focus:outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#D6C7BC] mb-1">
              Work Email
            </label>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.in"
              className="h-10 w-full rounded-lg border border-[#FB923C]/24 bg-[#0E0B09] px-3 text-sm text-[#FFF7ED] placeholder:text-[#8E7C70] focus:border-[#FB923C] focus:outline-none"
            />
          </div>

          {mode === 'signup' && (
            <div>
              <label className="block text-xs font-medium text-[#D6C7BC] mb-1">
                Phone / Connect Number (optional)
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98230 00000"
                className="h-10 w-full rounded-lg border border-[#FB923C]/24 bg-[#0E0B09] px-3 font-mono text-sm text-[#2DD4BF] placeholder:text-[#8E7C70] focus:border-[#FB923C] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#D6C7BC] mb-1">
              Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={mode === 'signup' ? 6 : 1}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'signup' ? 'At least 6 characters' : 'Enter password'}
                className="h-10 w-full rounded-lg border border-[#FB923C]/24 bg-[#0E0B09] pl-3 pr-10 text-sm text-[#FFF7ED] placeholder:text-[#8E7C70] focus:border-[#FB923C] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#BFAEA2] hover:text-[#FFF7ED]"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {mode === 'signup' && (
            <>
              <div>
                <label className="block text-xs font-medium text-[#D6C7BC] mb-1">
                  Plant / Factory Name
                </label>
                <input
                  type="text"
                  value={plantName}
                  onChange={(e) => setPlantName(e.target.value)}
                  placeholder="Nagpur Precision Forge Pvt. Ltd."
                  className="h-10 w-full rounded-lg border border-[#FB923C]/24 bg-[#0E0B09] px-3 text-sm text-[#FFF7ED] placeholder:text-[#8E7C70] focus:border-[#FB923C] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#D6C7BC] mb-1">
                    Primary Cluster
                  </label>
                  <select
                    value={zone}
                    onChange={(e) => setZone(e.target.value as ClusterZone)}
                    className="h-10 w-full rounded-lg border border-[#FB923C]/24 bg-[#0E0B09] px-2.5 text-sm text-[#FFF7ED] focus:border-[#FB923C] focus:outline-none"
                  >
                    <option value="MIDC Hingna">MIDC Hingna</option>
                    <option value="MIHAN">MIHAN</option>
                    <option value="Butibori">Butibori</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#D6C7BC] mb-1">
                    Role
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="h-10 w-full rounded-lg border border-[#FB923C]/24 bg-[#0E0B09] px-2.5 text-sm text-[#FFF7ED] focus:border-[#FB923C] focus:outline-none"
                  >
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </>
          )}

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-[#F97316]/45 bg-[#F97316]/12 px-3 py-2 text-xs text-[#FED7AA]"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="tactile-press flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#F97316] text-sm font-semibold text-[#0B0908] hover:bg-[#FB923C] disabled:opacity-60"
          >
            {mode === 'login' ? (
              <>
                <LogIn className="h-4 w-4 stroke-[2.2]" />
                {submitting ? 'Logging in...' : 'Log In'}
              </>
            ) : (
              <>
                <UserPlus className="h-4 w-4 stroke-[2.2]" />
                {submitting ? 'Creating account...' : 'Create Account'}
              </>
            )}
          </button>
        </form>

        <div className="flex items-start gap-2 border-t border-[#FB923C]/14 pt-3.5 text-[11px] text-[#BFAEA2]">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2DD4BF]" />
          <p className="leading-relaxed">
            Accounts are saved securely on the backend server with salted password hashing. Switch between{' '}
            <button
              type="button"
              onClick={() => switchMode(mode === 'login' ? 'signup' : 'login')}
              className="font-semibold text-[#FB923C] hover:text-[#FACC15]"
            >
              {mode === 'login' ? 'Sign Up' : 'Log In'}
            </button>{' '}
            anytime.
          </p>
        </div>
      </div>
    </div>
  );
}
