import { useEffect, useRef, useState } from 'react';
import { Camera, FileSpreadsheet, Home, LogIn, LogOut, Radio, Search, Truck } from 'lucide-react';
import type { ActiveView, AuthSession } from '../types';
import { getUserInitials } from '../utils/auth';
import { AvatarCircle, readAvatarFile } from './AvatarCircle';

interface HeaderProps {
  activeView: ActiveView;
  onNavigate: (view: ActiveView) => void;
  openDispatchCount: number;
  onOpenCommandPalette: () => void;
  authSession: AuthSession | null;
  onOpenAuth: (mode: 'login' | 'signup') => void;
  onLogout: () => void;
  onUpdateAvatar: (avatarUrl: string) => void;
}

const NAV_ITEMS: {
  id: ActiveView;
  label: string;
  shortLabel: string;
  icon: typeof Home;
}[] = [
  { id: 'command', label: 'Home', shortLabel: 'Home', icon: Home },
  { id: 'finder', label: 'Part Finder', shortLabel: 'Finder', icon: Search },
  { id: 'normalizer', label: 'Normalizer', shortLabel: 'Normalizer', icon: FileSpreadsheet },
  { id: 'dispatch', label: 'Dispatch Tracker', shortLabel: 'Dispatch', icon: Truck },
  { id: 'live', label: 'Live & Data', shortLabel: 'Live', icon: Radio },
];

export function Header({
  activeView,
  onNavigate,
  openDispatchCount,
  onOpenCommandPalette,
  authSession,
  onOpenAuth,
  onLogout,
  onUpdateAvatar,
}: HeaderProps) {
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!profileMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', handleClickOutside);
    return () => window.removeEventListener('mousedown', handleClickOutside);
  }, [profileMenuOpen]);

  const handleAvatarSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readAvatarFile(file);
      onUpdateAvatar(dataUrl);
    } finally {
      e.target.value = '';
    }
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[#FB923C]/22 bg-[#0B0908]/88 backdrop-blur-xl shadow-lg shadow-black/40">
      <div className="mx-auto flex h-18 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6">
        {/* Brand */}
        <button
          type="button"
          onClick={() => onNavigate('command')}
          className="tactile-press flex items-center gap-2.5 whitespace-nowrap shrink-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FB923C] rounded-xl py-1"
          aria-label="Go to SpareLink Forge Home"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F97316]/16 border border-[#FB923C]/40 shadow-[0_0_16px_rgba(249,115,22,0.18)]">
            <svg
              width="19"
              height="19"
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <path
                d="M12 2.5L20 7.1V16.9L12 21.5L4 16.9V7.1L12 2.5Z"
                stroke="#FB923C"
                strokeWidth="1.9"
                strokeLinejoin="round"
              />
              <circle cx="12" cy="12" r="3.4" stroke="#2DD4BF" strokeWidth="1.8" />
              <path d="M12 2.5V8.6M20 7.1L14.9 10.2M4 16.9L9.1 13.8" stroke="#FACC15" strokeWidth="1.4" strokeLinecap="round" />
            </svg>
          </span>
          <span className="text-[17px] font-bold tracking-tight text-[#FFF7ED]">
            SpareLink <span className="text-[#FB923C]">Forge</span>
          </span>
        </button>

        {/* Center Boxed Navigation Links */}
        <nav
          aria-label="Primary sections"
          className="hidden lg:flex items-center gap-2"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeView === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`tactile-press group relative flex h-10 items-center gap-2 rounded-xl border px-4 text-sm font-semibold whitespace-nowrap shrink-0 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FB923C] ${
                  active
                    ? 'border-[#FB923C] bg-gradient-to-b from-[#F97316]/28 to-[#F97316]/12 text-[#FFF7ED] shadow-[0_0_20px_rgba(249,115,22,0.24)]'
                    : 'border-[#FB923C]/24 bg-[#16110F]/88 text-[#D6C7BC] hover:border-[#FB923C]/60 hover:bg-[#231B17] hover:text-[#FFF7ED]'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 transition-colors ${
                    active ? 'text-[#FACC15]' : 'text-[#FB923C] group-hover:text-[#FACC15]'
                  }`}
                />
                <span>{item.label}</span>
                {item.id === 'dispatch' && openDispatchCount > 0 && (
                  <span className="ml-0.5 rounded-md border border-[#2DD4BF]/40 bg-[#2DD4BF]/15 px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none tabular-nums text-[#2DD4BF]">
                    {openDispatchCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Right Actions */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenCommandPalette}
            className="tactile-press flex h-9 items-center gap-2 rounded-lg border border-[#FB923C]/22 bg-[#1A1412]/80 px-2.5 sm:px-3 text-xs font-medium text-[#D6C7BC] hover:border-[#FB923C]/45 hover:text-[#FFF7ED] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FB923C]"
            aria-label="Open quick part search"
          >
            <Search className="h-3.5 w-3.5 text-[#FB923C]" />
            <span className="hidden sm:inline">Search</span>
            <kbd className="hidden md:inline font-mono text-[11px] text-[#BFAEA2] border-l border-[#FB923C]/20 pl-2">
              Ctrl+K
            </kbd>
          </button>

          {authSession ? (
            <div className="relative" ref={profileRef}>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarSelected}
                className="hidden"
                aria-hidden="true"
              />
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                className="tactile-press group relative flex h-10 w-10 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2DD4BF]"
                aria-expanded={profileMenuOpen}
                aria-label={`Open account menu for ${authSession.fullName}`}
                title={`${authSession.fullName} (${getUserInitials(authSession.fullName)})`}
              >
                <AvatarCircle
                  src={authSession.avatarUrl}
                  name={authSession.fullName}
                  sizeClass="h-10 w-10"
                  ringClass="border-2 border-[#2DD4BF]/55 group-hover:border-[#2DD4BF]"
                  textSizeClass="text-xs"
                  showInitialsBadge
                />
              </button>

              {profileMenuOpen && (
                <div className="glass-surface-elevated animate-modal-in absolute right-0 top-12 z-50 w-68 rounded-xl p-4 shadow-2xl shadow-black/70 space-y-3">
                  <div className="flex items-center gap-3 border-b border-[#FB923C]/15 pb-3">
                    <AvatarCircle
                      src={authSession.avatarUrl}
                      name={authSession.fullName}
                      sizeClass="h-12 w-12"
                      ringClass="border-2 border-[#2DD4BF]/55"
                      textSizeClass="text-sm"
                      showInitialsBadge
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-[#FFF7ED] truncate">
                        {authSession.fullName}
                      </p>
                      <p className="text-xs text-[#BFAEA2] truncate">{authSession.email}</p>
                      <p className="mt-1 font-mono text-[11px] text-[#2DD4BF] truncate">
                        {authSession.role} · {authSession.zone}
                      </p>
                    </div>
                  </div>

                  <p className="text-[11px] text-[#C7B8AC] truncate">
                    {authSession.plantName}
                  </p>

                  <div className="grid grid-cols-1 gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="tactile-press flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-[#2DD4BF]/38 bg-[#2DD4BF]/12 text-xs font-medium text-[#99F6E4] hover:bg-[#2DD4BF]/22"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      {authSession.avatarUrl ? 'Change Profile Photo' : 'Upload Profile Photo'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        onLogout();
                      }}
                      className="tactile-press flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-[#FB923C]/26 bg-[#120E0C] text-xs font-medium text-[#FED7AA] hover:border-[#F97316]/60 hover:text-[#FFF7ED]"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Log Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="tactile-press flex h-9 items-center gap-1.5 rounded-lg bg-[#F97316] px-3.5 text-xs font-semibold text-[#0B0908] hover:bg-[#FB923C] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FACC15]"
            >
              <LogIn className="h-3.5 w-3.5 stroke-[2.2]" />
              <span>Log In</span>
            </button>
          )}
        </div>
      </div>

      {/* Compact Boxed Mobile Navigation Row */}
      <nav
        aria-label="Mobile sections"
        className="flex lg:hidden items-center justify-around gap-1.5 border-t border-[#FB923C]/16 px-2.5 py-2 overflow-x-auto"
      >
        {NAV_ITEMS.map((item) => {
          const active = activeView === item.id;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`tactile-press flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-all ${
                active
                  ? 'border-[#FB923C] bg-[#F97316]/22 text-[#FFF7ED] shadow-[0_0_14px_rgba(249,115,22,0.2)]'
                  : 'border-[#FB923C]/22 bg-[#16110F]/88 text-[#D6C7BC] hover:border-[#FB923C]/50 hover:text-[#FFF7ED]'
              }`}
            >
              <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-[#FACC15]' : 'text-[#FB923C]'}`} />
              <span>{item.shortLabel}</span>
              {item.id === 'dispatch' && openDispatchCount > 0 && (
                <span className="font-mono text-[10px] font-bold text-[#2DD4BF]">
                  {openDispatchCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
