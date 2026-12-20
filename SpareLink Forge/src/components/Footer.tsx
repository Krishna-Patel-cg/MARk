import { MapPin, Mail, Phone } from 'lucide-react';
import type { ActiveView, ClusterZone } from '../types';

interface FooterProps {
  onNavigate: (view: ActiveView) => void;
  onSelectCluster: (zone: ClusterZone) => void;
  onOpenCommandPalette: () => void;
  onOpenAuth: (mode: 'login' | 'signup') => void;
  onSimulateBreakdown: () => void;
}

export function Footer({
  onNavigate,
  onSelectCluster,
  onOpenCommandPalette,
  onOpenAuth,
  onSimulateBreakdown,
}: FooterProps) {
  return (
    <footer className="relative z-10 mt-10 border-t border-[#FB923C]/18 bg-[#0E0B09]/85 backdrop-blur-xl">
      <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {/* Brand */}
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => onNavigate('command')}
              className="flex items-center gap-2.5 text-left"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F97316]/16 border border-[#FB923C]/35">
                <svg
                  width="18"
                  height="18"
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
                </svg>
              </span>
              <span className="text-base font-semibold tracking-tight text-[#FFF7ED]">
                SpareLink <span className="text-[#FB923C]">Forge</span>
              </span>
            </button>
            <p className="text-xs text-[#BFAEA2] max-w-[240px] leading-relaxed">
              Emergency spare-part discovery &amp; dispatch across Nagpur industrial zones.
            </p>
            <p className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#2DD4BF]">
              <MapPin className="h-3.5 w-3.5" />
              Hingna · MIHAN · Butibori
            </p>
          </div>

          {/* Platform Links */}
          <div>
            <h3 className="text-xs font-semibold text-[#FFF7ED] tracking-wide mb-3">
              Platform
            </h3>
            <ul className="space-y-2 text-xs text-[#BFAEA2]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('command')}
                  className="hover:text-[#FB923C] transition-colors"
                >
                  Home
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('finder')}
                  className="hover:text-[#FB923C] transition-colors"
                >
                  Smart Part Finder
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('normalizer')}
                  className="hover:text-[#FB923C] transition-colors"
                >
                  AI Normalizer
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('dispatch')}
                  className="hover:text-[#FB923C] transition-colors"
                >
                  Dispatch Tracker
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('live')}
                  className="hover:text-[#2DD4BF] transition-colors"
                >
                  Live Map &amp; Calling
                </button>
              </li>
            </ul>
          </div>

          {/* Nagpur Clusters */}
          <div>
            <h3 className="text-xs font-semibold text-[#FFF7ED] tracking-wide mb-3">
              Clusters
            </h3>
            <ul className="space-y-2 text-xs text-[#BFAEA2]">
              {(['MIDC Hingna', 'MIHAN', 'Butibori'] as ClusterZone[]).map((zone) => (
                <li key={zone}>
                  <button
                    type="button"
                    onClick={() => onSelectCluster(zone)}
                    className="hover:text-[#2DD4BF] transition-colors"
                  >
                    {zone} Stock
                  </button>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  onClick={onSimulateBreakdown}
                  className="hover:text-[#FACC15] transition-colors"
                >
                  Simulate Breakdown
                </button>
              </li>
            </ul>
          </div>

          {/* Dispatch Desk & Account */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-[#FFF7ED] tracking-wide mb-3">
              Dispatch Desk
            </h3>
            <p className="flex items-center gap-2 font-mono text-xs text-[#D6C7BC]">
              <Phone className="h-3.5 w-3.5 text-[#2DD4BF]" />
              +91 712 248 9100
            </p>
            <p className="flex items-center gap-2 text-xs text-[#BFAEA2]">
              <Mail className="h-3.5 w-3.5 text-[#FB923C]" />
              dispatch@sparelinkforge.in
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2 text-xs">
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="font-medium text-[#FFF7ED] hover:text-[#FB923C]"
              >
                Log In
              </button>
              <span aria-hidden="true" className="text-[#8E7C70]">·</span>
              <button
                type="button"
                onClick={() => onOpenAuth('signup')}
                className="font-medium text-[#2DD4BF] hover:text-[#5EEAD4]"
              >
                Sign Up
              </button>
              <span aria-hidden="true" className="text-[#8E7C70]">·</span>
              <button
                type="button"
                onClick={onOpenCommandPalette}
                className="font-mono text-[#FACC15] hover:text-[#FFF7ED]"
              >
                Ctrl+K
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Copyright Row */}
        <div className="mt-8 flex flex-col gap-2 border-t border-[#FB923C]/12 pt-5 sm:flex-row sm:items-center sm:justify-between text-[11px] text-[#A89689]">
          <p>© 2026 SpareLink Forge · Nagpur, Maharashtra</p>
          <p className="font-mono">24×7 Emergency Parts Dispatch</p>
        </div>
      </div>
    </footer>
  );
}
