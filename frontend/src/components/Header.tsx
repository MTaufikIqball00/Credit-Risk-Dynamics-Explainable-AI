import React, { useEffect, useState } from 'react';
import { Activity, Radio, Sparkles, Shield, Search, Menu } from 'lucide-react';
import {
  ConnectionMode,
  ResearchRole,
  getActiveRole,
  setActiveRole,
  subscribeActiveRole,
  subscribeConnectionMode,
} from '../api/client';

interface HeaderProps {
  pageTitle: string;
  pageSubtitle: string;
  onOpenCommandPalette?: () => void;
  onOpenMobileNav?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  pageTitle,
  pageSubtitle,
  onOpenCommandPalette,
  onOpenMobileNav,
}) => {
  const [mode, setMode] = useState<ConnectionMode>('probing');
  const [role, setRole] = useState<ResearchRole>(getActiveRole());

  useEffect(() => {
    const unsubMode = subscribeConnectionMode(setMode);
    const unsubRole = subscribeActiveRole(setRole);
    return () => {
      unsubMode();
      unsubRole();
    };
  }, []);

  const isShowcase = mode === 'showcase';

  return (
    <header className="h-14 border-b border-slate-800 bg-slate-900/60 backdrop-blur px-4 md:px-6 flex items-center justify-between shrink-0 gap-3">
      <div className="flex items-center gap-3 min-w-0">
        {onOpenMobileNav && (
          <button
            type="button"
            onClick={onOpenMobileNav}
            className="md:hidden p-1.5 rounded-lg bg-slate-800/80 border border-slate-700 text-slate-300 hover:text-white"
            aria-label="Open Navigation"
          >
            <Menu className="w-4 h-4" />
          </button>
        )}
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-white tracking-tight truncate">{pageTitle}</h2>
          <p className="text-[11px] text-slate-400 truncate">{pageSubtitle}</p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {onOpenCommandPalette && (
          <button
            type="button"
            onClick={onOpenCommandPalette}
            data-testid="command-palette-trigger"
            className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs transition-colors"
            title="Quick Navigation & Actions (Ctrl+K)"
          >
            <Search className="w-3.5 h-3.5 text-brand-400" />
            <span className="hidden xl:inline text-slate-400 text-[11px]">Jump...</span>
            <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">
              Ctrl+K
            </kbd>
          </button>
        )}
        {/* Governance Role Switcher (RBAC) */}
        <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 text-[11px] font-mono">
          <Shield className="w-3.5 h-3.5 text-brand-400 shrink-0" />
          <span className="hidden xl:inline text-slate-500">Role:</span>
          <select
            aria-label="Research Governance Role"
            data-testid="role-switcher"
            value={role}
            onChange={(e) => setActiveRole(e.target.value as ResearchRole)}
            className="bg-transparent text-slate-200 font-semibold focus:outline-none cursor-pointer"
          >
            <option value="Senior Underwriter" className="bg-slate-900">Senior Underwriter</option>
            <option value="Model Validator" className="bg-slate-900">Model Validator</option>
            <option value="QA Auditor" className="bg-slate-900">QA Auditor</option>
          </select>
        </div>

        {isShowcase ? (
          <div
            data-testid="connection-mode-badge"
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-mono"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>Portfolio Showcase (Simulated)</span>
          </div>
        ) : (
          <>
            <div
              data-testid="connection-mode-badge"
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-mono"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <span>{mode === 'probing' ? 'Connecting :8240...' : 'Live Backend :8240'}</span>
            </div>

            <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-xs font-mono">
              <Activity className="w-3.5 h-3.5 text-indigo-400" />
              <span>Python ML :8241</span>
            </div>

            <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-800 border border-slate-700 text-slate-300 text-xs font-mono">
              <Radio className="w-3 h-3 text-brand-400" />
              <span>UI Port :3240</span>
            </div>
          </>
        )}

        <div className="px-2.5 py-1 rounded bg-brand-500/20 border border-brand-500/30 text-brand-300 text-[11px] font-mono font-medium">
          SYNTHETIC ONLY
        </div>
      </div>
    </header>
  );
};
