import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  BarChart3,
  Database,
  Users,
  Sliders,
  MessageSquareText,
  ShieldAlert,
  Sparkles,
  Activity,
  Cpu,
  GitCompare,
  Scale,
  History,
  CheckCircle2,
  Settings,
  Shield,
  CornerDownLeft,
  X,
} from 'lucide-react';
import { NavItemKey } from './Sidebar';
import { ResearchRole, getActiveRole, setActiveRole } from '../api/client';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (nav: NavItemKey) => void;
}

interface CommandAction {
  id: string;
  label: string;
  description: string;
  group: 'Navigation' | 'Governance Role';
  keywords: string;
  icon: React.ComponentType<{ className?: string }>;
  onSelect: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({ open, onClose, onNavigate }) => {
  const [query, setQuery] = useState('');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const actions = useMemo<CommandAction[]>(() => {
    const navItems: Array<{
      key: NavItemKey;
      label: string;
      description: string;
      keywords: string;
      icon: React.ComponentType<{ className?: string }>;
    }> = [
      { key: 'overview', label: 'Research Overview', description: 'Executive KPIs, live registry & monitoring stream', keywords: 'dashboard home kpi summary', icon: BarChart3 },
      { key: 'synthetic_lab', label: 'Synthetic Data Lab', description: 'Deterministic ChaCha8 cohort generator', keywords: 'dataset seed generate chacha8', icon: Database },
      { key: 'customer_explorer', label: 'Customer Explorer', description: '8 financial profiles, 360 ledger & comparator', keywords: 'profiles ledger transactions csv', icon: Users },
      { key: 'feature_engineering', label: 'Feature Engineering', description: '12 behavioral signals & missing-value policies', keywords: 'signals dti ratio formula', icon: Sliders },
      { key: 'nlp_intelligence', label: 'Transaction NLP', description: 'Bilingual ID/EN classifier & batch review queue', keywords: 'nlp text tfidf linearsvc batch', icon: MessageSquareText },
      { key: 'credit_assessment', label: 'Credit Risk Decision', description: 'PD gauge, 90% Conformal CI & cutoff simulator', keywords: 'pd score gauge conformal review override', icon: ShieldAlert },
      { key: 'xai_workspace', label: 'Explainable AI (XAI)', description: 'TreeSHAP waterfall, What-If & actionable recourse', keywords: 'shap waterfall counterfactual recourse', icon: Sparkles },
      { key: 'dynamic_monitoring', label: 'Dynamic Monitoring', description: 'Append-only shocks, PSI drift & IFRS-9 ECL stress', keywords: 'psi drift ecl ifrs9 shock stress', icon: Activity },
      { key: 'model_lab', label: 'Model Research Lab', description: 'Train LightGBM, XGBoost & LogReg on Temporal OOT', keywords: 'train lightgbm xgboost logreg oot', icon: Cpu },
      { key: 'model_comparison', label: 'Model Comparison', description: 'ROC/Calibration curves, Champion promotion & LaTeX', keywords: 'compare roc calibration champion latex', icon: GitCompare },
      { key: 'fairness_validation', label: 'Fairness & Bias Audit', description: '4/5ths disparate impact, FPR/FNR & cohort Brier', keywords: 'fairness bias disparity brier', icon: Scale },
      { key: 'experiments', label: 'Experiment History', description: 'Immutable audit trail & experiment logs', keywords: 'audit logs history trail', icon: History },
      { key: 'qa_audit', label: 'QA & Audit Center', description: '48 automated oracles, SSE stream & remediation', keywords: 'qa test audit sse oracle', icon: CheckCircle2 },
      { key: 'settings', label: 'System & Ports', description: 'Service topology, health diagnostics & governance', keywords: 'settings ports health config', icon: Settings },
    ];

    const roles: ResearchRole[] = ['Senior Underwriter', 'Model Validator', 'QA Auditor'];
    const currentRole = getActiveRole();

    return [
      ...navItems.map((item) => ({
        id: `nav-${item.key}`,
        label: item.label,
        description: item.description,
        group: 'Navigation' as const,
        keywords: `${item.label} ${item.description} ${item.keywords}`.toLowerCase(),
        icon: item.icon,
        onSelect: () => {
          onNavigate(item.key);
          onClose();
        },
      })),
      ...roles.map((r) => ({
        id: `role-${r}`,
        label: `Switch Role -> ${r}`,
        description: currentRole === r ? 'Currently active governance role' : `Activate X-Research-Role: ${r}`,
        group: 'Governance Role' as const,
        keywords: `role rbac switch ${r}`.toLowerCase(),
        icon: Shield,
        onSelect: () => {
          setActiveRole(r);
          onClose();
        },
      })),
    ];
  }, [onNavigate, onClose, open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter((a) => a.keywords.includes(q));
  }, [actions, query]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIdx(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    setSelectedIdx(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIdx((prev) => (filtered.length > 0 ? (prev + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIdx((prev) => (filtered.length > 0 ? (prev - 1 + filtered.length) % filtered.length : 0));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const target = filtered[selectedIdx];
        if (target) target.onSelect();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, filtered, selectedIdx, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-start justify-center pt-[12vh] px-4"
      onClick={onClose}
      data-testid="command-palette-backdrop"
    >
      <div
        className="w-full max-w-xl bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl shadow-black/60 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        data-testid="command-palette"
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-800">
          <Search className="w-4 h-4 text-brand-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to module, run action, or switch RBAC role..."
            className="flex-1 bg-transparent text-sm text-white placeholder-slate-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800"
            aria-label="Close Command Palette"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              No matching modules or commands for "{query}".
            </div>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === selectedIdx;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setSelectedIdx(idx)}
                  onClick={item.onSelect}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors ${
                    isSelected
                      ? 'bg-brand-600/20 border border-brand-500/40 text-white'
                      : 'border border-transparent text-slate-300 hover:bg-slate-800/60'
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      isSelected ? 'bg-brand-500/25 text-brand-300' : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold truncate">{item.label}</span>
                      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                        {item.group}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 truncate mt-0.5">{item.description}</p>
                  </div>
                  {isSelected && <CornerDownLeft className="w-3.5 h-3.5 text-brand-400 shrink-0" />}
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2 border-t border-slate-800 bg-slate-950/70 flex items-center justify-between text-[10px] font-mono text-slate-500">
          <span>Arrows to navigate • Enter to select • Esc to close</span>
          <span>Ctrl+K / Cmd+K</span>
        </div>
      </div>
    </div>
  );
};
