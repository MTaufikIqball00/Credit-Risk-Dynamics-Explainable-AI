import React, { useEffect, useState } from 'react';
import { api } from '../api/client';
import {
  Users,
  CreditCard,
  Layers,
  AlertTriangle,
  TrendingDown,
  ArrowRight,
  ShieldCheck,
  RefreshCw,
  Sparkles,
  Activity,
  CheckCircle2,
  Cpu,
} from 'lucide-react';
import { NavItemKey } from '../components/Sidebar';

interface OverviewPageProps {
  onNavigate: (nav: NavItemKey) => void;
}

export const OverviewPage: React.FC<OverviewPageProps> = ({ onNavigate }) => {
  const [data, setData] = useState<any>(null);
  const [models, setModels] = useState<any[]>([]);
  const [nlpModels, setNlpModels] = useState<any[]>([]);
  const [assessments, setAssessments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadOverview = async () => {
    try {
      setLoading(true);
      const [ovRes, modRes, nlpRes, assRes] = await Promise.all([
        api.getOverview(),
        api.compareModels().catch(() => ({ comparison: [] })),
        api.getNlpModels().catch(() => ({ models: [] })),
        api.getAssessments().catch(() => ({ assessments: [] })),
      ]);
      setData(ovRes);
      setModels(modRes?.comparison || []);
      setNlpModels(nlpRes?.models || []);
      setAssessments(assRes?.assessments || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const metrics = data?.metrics || {
    total_synthetic_customers: 0,
    total_transactions: 0,
    total_datasets: 0,
    total_assessments: 0,
    default_rate_pct: 0,
    active_monitoring_alerts: 0,
  };

  const championModel = models.find((m) => m.status === 'CHAMPION') || models[0];
  const challengerModel = models.find((m) => m.status !== 'CHAMPION' && m.algorithm !== championModel?.algorithm);
  const activeNlp = nlpModels[0];

  const tierCounts = assessments.reduce(
    (acc, a) => {
      const cat = String(a.risk_category || 'MODERATE').toUpperCase();
      if (cat === 'LOW' || cat === 'MODERATE' || cat === 'HIGH' || cat === 'VERY_HIGH') {
        acc[cat] += 1;
      }
      return acc;
    },
    { LOW: 0, MODERATE: 0, HIGH: 0, VERY_HIGH: 0 } as Record<string, number>
  );
  const totalTiered = tierCounts.LOW + tierCounts.MODERATE + tierCounts.HIGH + tierCounts.VERY_HIGH;

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-brand-950 via-slate-900 to-slate-900 border border-brand-500/20 rounded-xl p-6 relative overflow-hidden">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-brand-500/10 border border-brand-500/20 text-brand-300 text-xs font-mono mb-3">
            <span className="w-1.5 h-1.5 rounded-full bg-brand-400 animate-pulse"></span>
            Research-Grade Credit Risk Architecture • v2.0
          </div>
          <h2 className="text-xl font-bold text-white tracking-tight">
            AI Dynamic Credit Risk Research &amp; Monitoring Platform
          </h2>
          <p className="text-xs text-slate-300 mt-2 leading-relaxed">
            Academic prototype orchestrating Rust Axum APIs, Python LightGBM/XGBoost/LogReg Temporal OOT modeling,
            dual bilingual TF-IDF transaction NLP, TreeSHAP + Split Conformal 90% CI explainability, and IFRS-9 dynamic stress monitoring.
          </p>

          <div className="flex flex-wrap gap-2.5 mt-4">
            <button
              onClick={() => onNavigate('credit_assessment')}
              className="px-3.5 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-500 text-white text-xs font-semibold flex items-center gap-2 transition-all shadow-sm"
            >
              Run Risk Assessment <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => onNavigate('dynamic_monitoring')}
              className="px-3.5 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/35 text-indigo-300 border border-indigo-500/30 text-xs font-semibold flex items-center gap-1.5 transition-all"
            >
              <Activity className="w-3.5 h-3.5" /> IFRS-9 Stress &amp; PSI
            </button>
            <button
              onClick={() => onNavigate('xai_workspace')}
              className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 border border-slate-700 transition-all"
            >
              <Sparkles className="w-3.5 h-3.5 text-cyan-400" /> XAI &amp; Recourse
            </button>
            <button
              onClick={() => onNavigate('synthetic_lab')}
              className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-2 border border-slate-700 transition-all"
            >
              Synthetic Data Lab
            </button>
            <button
              onClick={loadOverview}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800/60 hover:bg-slate-700/60 text-slate-400 hover:text-slate-200 text-xs border border-slate-700/50"
              title="Refresh Overview Telemetry"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Metric Cards Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <div className="bg-slate-900 border border-slate-800 hover:border-slate-700 transition-colors rounded-xl p-4">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Synthetic Customers</span>
            <Users className="w-4 h-4 text-brand-400" />
          </div>
          <div className="text-2xl font-extrabold text-white mt-2 font-mono">
            {metrics.total_synthetic_customers.toLocaleString()}
          </div>
          <p className="text-[10px] text-slate-500 mt-1">Simulated profiles</p>
        </div>

        <div className="bg-slate-900 border border-slate-800 hover:border-slate-700 transition-colors rounded-xl p-4">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Transactions</span>
            <CreditCard className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-extrabold text-white mt-2 font-mono">
            {metrics.total_transactions.toLocaleString()}
          </div>
          <p className="text-[10px] text-slate-500 mt-1">Bilingual time-series</p>
        </div>

        <div className="bg-slate-900 border border-slate-800 hover:border-slate-700 transition-colors rounded-xl p-4">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Research Datasets</span>
            <Layers className="w-4 h-4 text-indigo-400" />
          </div>
          <div className="text-2xl font-extrabold text-white mt-2 font-mono">
            {metrics.total_datasets}
          </div>
          <p className="text-[10px] text-slate-500 mt-1">Deterministic seeds</p>
        </div>

        <div className="bg-slate-900 border border-slate-800 hover:border-slate-700 transition-colors rounded-xl p-4">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Assessments</span>
            <ShieldCheck className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-2xl font-extrabold text-white mt-2 font-mono">
            {metrics.total_assessments}
          </div>
          <p className="text-[10px] text-slate-500 mt-1">PD + 90% Conformal CI</p>
        </div>

        <div className="bg-slate-900 border border-slate-800 hover:border-slate-700 transition-colors rounded-xl p-4">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Default Rate</span>
            <TrendingDown className="w-4 h-4 text-rose-400" />
          </div>
          <div className="text-2xl font-extrabold text-rose-400 mt-2 font-mono">
            {metrics.default_rate_pct}%
          </div>
          <p className="text-[10px] text-slate-500 mt-1">Ground truth distress</p>
        </div>

        <div className="bg-slate-900 border border-slate-800 hover:border-slate-700 transition-colors rounded-xl p-4">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Dynamic Alerts</span>
            <AlertTriangle className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-extrabold text-amber-400 mt-2 font-mono">
            {metrics.active_monitoring_alerts}
          </div>
          <p className="text-[10px] text-slate-500 mt-1">High severity triggers</p>
        </div>
      </div>

      {/* Portfolio Risk Tier Distribution Bar */}
      <div
        className="bg-slate-900 border border-slate-800 rounded-xl p-5"
        data-testid="overview-risk-distribution"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Evaluated Portfolio Risk Tier Distribution
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Live breakdown across {totalTiered} credit assessments (LOW &lt;12%, MODERATE 12–35%, HIGH 35–65%, VERY_HIGH &ge;65%).
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('credit_assessment')}
            className="text-xs text-brand-400 hover:text-brand-300 flex items-center gap-1 font-medium"
          >
            Open Decision Workbench <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {totalTiered > 0 ? (
          <div className="space-y-3">
            <div className="w-full h-3.5 rounded-full overflow-hidden bg-slate-950 border border-slate-800 flex">
              {[
                { key: 'LOW', color: 'bg-emerald-500' },
                { key: 'MODERATE', color: 'bg-amber-400' },
                { key: 'HIGH', color: 'bg-orange-500' },
                { key: 'VERY_HIGH', color: 'bg-rose-500' },
              ].map((t) => {
                const pct = (tierCounts[t.key] / totalTiered) * 100;
                if (pct <= 0) return null;
                return (
                  <div
                    key={t.key}
                    style={{ width: `${pct}%` }}
                    className={`${t.color} h-full transition-all duration-300`}
                    title={`${t.key}: ${tierCounts[t.key]} (${pct.toFixed(1)}%)`}
                  />
                );
              })}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono text-xs">
              {[
                { key: 'LOW', label: 'LOW Risk', dot: 'bg-emerald-500', text: 'text-emerald-300' },
                { key: 'MODERATE', label: 'MODERATE Risk', dot: 'bg-amber-400', text: 'text-amber-300' },
                { key: 'HIGH', label: 'HIGH Risk', dot: 'bg-orange-500', text: 'text-orange-300' },
                { key: 'VERY_HIGH', label: 'VERY_HIGH Risk', dot: 'bg-rose-500', text: 'text-rose-300' },
              ].map((t) => {
                const pct = ((tierCounts[t.key] / totalTiered) * 100).toFixed(1);
                return (
                  <div
                    key={t.key}
                    className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between"
                  >
                    <span className="flex items-center gap-2 text-slate-300">
                      <span className={`w-2 h-2 rounded-full ${t.dot}`} />
                      {t.label}
                    </span>
                    <span className={`font-bold ${t.text}`}>
                      {tierCounts[t.key]} ({pct}%)
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="text-xs text-slate-500 py-3 font-mono">
            No evaluated assessments yet. Run a Credit Risk Assessment to populate tier distribution.
          </div>
        )}
      </div>

      {/* Live Model Registry & Dynamic Monitoring Stream */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-4 flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5 text-brand-400" />
              Live Model Registry
            </span>
            <button
              type="button"
              onClick={() => onNavigate('model_comparison')}
              className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-mono hover:bg-emerald-500/30"
            >
              Compare
            </button>
          </h3>

          <div className="space-y-3">
            <div className="p-3 rounded-lg bg-slate-950 border border-brand-500/30 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate">
                  Champion: {championModel?.model_name || 'LightGBM'}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5 font-mono">
                  ROC-AUC: {championModel?.roc_auc != null ? Number(championModel.roc_auc).toFixed(3) : '—'} | PR-AUC:{' '}
                  {championModel?.pr_auc != null ? Number(championModel.pr_auc).toFixed(3) : '—'}
                </p>
              </div>
              <span className="text-[10px] px-2 py-1 rounded bg-brand-500/20 text-brand-300 font-mono font-bold shrink-0">
                Active
              </span>
            </div>

            {challengerModel && (
              <div className="p-3 rounded-lg bg-slate-950/60 border border-slate-800 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-slate-300 truncate">
                    Challenger: {challengerModel.model_name}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5 font-mono">
                    ROC-AUC: {Number(challengerModel.roc_auc).toFixed(3)} | Brier:{' '}
                    {Number(challengerModel.brier_score).toFixed(3)}
                  </p>
                </div>
                <span className="text-[10px] px-2 py-1 rounded bg-slate-800 text-slate-400 font-mono shrink-0">
                  Challenger
                </span>
              </div>
            )}

            <div className="p-3 rounded-lg bg-slate-950/60 border border-slate-800 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-300 truncate">
                  NLP: {activeNlp?.name || 'Hybrid Word+Char TF-IDF + LogReg'}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5 font-mono">
                  Macro F1: {activeNlp?.f1_macro != null ? `${(activeNlp.f1_macro * 100).toFixed(1)}%` : '86.6%'} | 11 Classes
                </p>
              </div>
              <span className="text-[10px] px-2 py-1 rounded bg-indigo-500/15 text-indigo-300 font-mono shrink-0">
                Dual Eval
              </span>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('qa_audit')}
              className="w-full p-2.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/25 text-emerald-300 text-xs font-medium flex items-center justify-between transition-colors"
            >
              <span className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                Autonomous QA &amp; Audit Center
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Recent Dynamic Monitoring Stream */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Live Monitoring Stream
            </h3>
            <button
              onClick={() => onNavigate('dynamic_monitoring')}
              className="text-xs text-brand-400 hover:text-brand-300 flex items-center gap-1 font-medium"
            >
              View Monitoring Lab <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-2">
            {data?.recent_monitoring_events?.length > 0 ? (
              data.recent_monitoring_events.map((evt: any) => (
                <div
                  key={evt.id}
                  className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between text-xs font-mono"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        evt.event_severity === 'CRITICAL'
                          ? 'bg-rose-500 animate-pulse'
                          : evt.event_severity === 'HIGH'
                          ? 'bg-amber-500'
                          : 'bg-brand-500'
                      }`}
                    ></span>
                    <div className="min-w-0">
                      <span className="font-semibold text-slate-200">{evt.event_type}</span>
                      <span className="text-slate-500 text-[11px] ml-2 font-sans break-words">
                        {evt.description}
                      </span>
                    </div>
                  </div>
                  <span className="text-[10px] text-slate-500 shrink-0 ml-2">
                    {new Date(evt.triggered_at).toLocaleTimeString()}
                  </span>
                </div>
              ))
            ) : (
              <div className="text-center py-8 text-slate-500 text-xs">
                No recent temporal monitoring events recorded. Run dynamic event simulations in Monitoring Lab.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
