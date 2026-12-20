import React from 'react';
import {
  BarChart3,
  Database,
  Users,
  MessageSquareText,
  ShieldAlert,
  Sparkles,
  Activity,
  Cpu,
  GitCompare,
  Scale,
  History,
  Settings,
  Flame,
  CheckCircle2,
  Sliders,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from 'lucide-react';

export type NavItemKey =
  | 'overview'
  | 'synthetic_lab'
  | 'customer_explorer'
  | 'feature_engineering'
  | 'nlp_intelligence'
  | 'credit_assessment'
  | 'xai_workspace'
  | 'dynamic_monitoring'
  | 'model_lab'
  | 'model_comparison'
  | 'fairness_validation'
  | 'experiments'
  | 'qa_audit'
  | 'settings';

interface SidebarProps {
  currentNav: NavItemKey;
  onSelectNav: (key: NavItemKey) => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

interface NavGroup {
  label: string;
  items: Array<{
    key: NavItemKey;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string;
  }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Portfolio & Data',
    items: [
      { key: 'overview', label: 'Research Overview', icon: BarChart3, badge: 'Live' },
      { key: 'synthetic_lab', label: 'Synthetic Data Lab', icon: Database, badge: 'ChaCha8' },
      { key: 'customer_explorer', label: 'Customer Explorer', icon: Users, badge: '8 Profiles' },
      { key: 'feature_engineering', label: 'Feature Engineering', icon: Sliders, badge: '12 Signals' },
    ],
  },
  {
    label: 'Risk, NLP & XAI',
    items: [
      { key: 'nlp_intelligence', label: 'Transaction NLP', icon: MessageSquareText, badge: 'ID / EN' },
      { key: 'credit_assessment', label: 'Credit Risk Decision', icon: ShieldAlert, badge: 'PD + CI' },
      { key: 'xai_workspace', label: 'Explainable AI (XAI)', icon: Sparkles, badge: 'SHAP' },
      { key: 'dynamic_monitoring', label: 'Dynamic Monitoring', icon: Activity, badge: 'ECL & PSI' },
    ],
  },
  {
    label: 'Modeling & Governance',
    items: [
      { key: 'model_lab', label: 'Model Research Lab', icon: Cpu, badge: 'OOT' },
      { key: 'model_comparison', label: 'Model Comparison', icon: GitCompare, badge: 'Metrics' },
      { key: 'fairness_validation', label: 'Fairness & Bias Audit', icon: Scale, badge: '4/5ths' },
      { key: 'experiments', label: 'Experiment History', icon: History },
      { key: 'qa_audit', label: 'QA & Audit Center', icon: CheckCircle2, badge: 'SSE' },
      { key: 'settings', label: 'System & Ports', icon: Settings },
    ],
  },
];

export const Sidebar: React.FC<SidebarProps> = ({
  currentNav,
  onSelectNav,
  collapsed = false,
  onToggleCollapse,
  mobileOpen = false,
  onCloseMobile,
}) => {
  const handlePick = (key: NavItemKey) => {
    onSelectNav(key);
    onCloseMobile?.();
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/70 backdrop-blur-xs md:hidden"
          onClick={onCloseMobile}
        />
      )}
      <aside
        className={`${
          collapsed ? 'md:w-[74px]' : 'md:w-64'
        } fixed md:static inset-y-0 left-0 z-40 w-64 bg-slate-900 border-r border-slate-800 flex flex-col shrink-0 select-none transition-all duration-200 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        <div className="p-3.5 border-b border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-tr from-brand-600 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-brand-500/20 shrink-0">
              <Flame className="w-5 h-5 text-white" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <h1 className="font-bold text-sm tracking-tight text-white leading-tight truncate">
                  AI Credit Risk
                </h1>
                <p className="text-[10px] text-slate-400 font-mono uppercase tracking-wider truncate">
                  Research Platform v2
                </p>
              </div>
            )}
          </div>

          {onToggleCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              data-testid="sidebar-collapse-btn"
              title={collapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
              className="hidden md:flex p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors shrink-0"
            >
              {collapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
          )}

          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              className="md:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              aria-label="Close Navigation"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <nav className="flex-1 px-2 py-2.5 space-y-4 overflow-y-auto">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="space-y-1">
              {!collapsed && (
                <div className="px-2.5 pb-1 text-[10px] uppercase font-mono tracking-wider text-slate-500 font-semibold">
                  {group.label}
                </div>
              )}
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = currentNav === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    title={collapsed ? item.label : undefined}
                    onClick={() => handlePick(item.key)}
                    className={`w-full flex items-center ${
                      collapsed ? 'justify-center px-2' : 'gap-2.5 px-2.5'
                    } py-2 rounded-lg text-xs font-medium transition-all ${
                      isActive
                        ? 'bg-brand-600/20 text-brand-400 border border-brand-500/30 shadow-sm'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 border border-transparent'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-brand-400' : 'text-slate-400'
                      }`}
                    />
                    {!collapsed && (
                      <>
                        <span className="truncate flex-1 text-left">{item.label}</span>
                        {item.badge && (
                          <span
                            className={`text-[9px] px-1.5 py-0.5 rounded font-mono ${
                              isActive
                                ? 'bg-brand-500/20 text-brand-300'
                                : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        {!collapsed && (
          <div className="p-3 border-t border-slate-800 bg-slate-950/60">
            <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-300 text-[11px] leading-relaxed">
              <p className="font-semibold flex items-center gap-1.5 text-amber-400">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse"></span>
                Academic Prototype
              </p>
              <p className="text-[10px] text-amber-400/80 mt-1">
                Synthetic datasets only. No binding real credit decisions.
              </p>
            </div>
          </div>
        )}
      </aside>
    </>
  );
};
