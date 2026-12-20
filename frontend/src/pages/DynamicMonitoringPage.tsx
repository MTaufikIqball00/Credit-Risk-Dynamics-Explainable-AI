import React, { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useToast } from '../components/ToastProvider';
import { Activity, Play, TrendingUp, RefreshCw, BarChart2, Layers, Download, Sparkles } from 'lucide-react';
import { SyntheticCustomer } from '../types';

export const DynamicMonitoringPage: React.FC = () => {
  const { notify } = useToast();
  const [customers, setCustomers] = useState<SyntheticCustomer[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [eventType, setEventType] = useState('INCOME_DROP');
  const [magnitudePct, setMagnitudePct] = useState(35);
  const [simulating, setSimulating] = useState(false);
  const [lastReassessment, setLastReassessment] = useState<any>(null);

  const [timelineData, setTimelineData] = useState<any>(null);
  const [driftReport, setDriftReport] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Portfolio Macro Stress & IFRS-9 ECL state
  const [incomeShockPct, setIncomeShockPct] = useState(25);
  const [expenseInflationPct, setExpenseInflationPct] = useState(18);
  const [lgdPct, setLgdPct] = useState(45);
  const [baseEadIdr, setBaseEadIdr] = useState(50000000);
  const [runningStress, setRunningStress] = useState(false);
  const [stressResult, setStressResult] = useState<any>(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const [cRes, dRes] = await Promise.all([
        api.getCustomers({ limit: 100 }),
        api.getDriftReport(),
      ]);
      setCustomers(cRes.customers || []);
      setDriftReport(dRes);

      const firstId = cRes.customers && cRes.customers.length > 0 ? cRes.customers[0].id : '';
      if (!selectedCustomerId && firstId) {
        setSelectedCustomerId(firstId);
        loadTimeline(firstId);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const loadTimeline = async (custId: string) => {
    try {
      const t = await api.getMonitoringTimeline(custId);
      setTimelineData(t);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSimulate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomerId) return;

    try {
      setSimulating(true);
      const res = await api.simulateTemporalEvent({
        customer_id: selectedCustomerId,
        event_type: eventType,
        magnitude_pct: magnitudePct,
      });
      setLastReassessment(res);
      notify(
        `Shock Simulated (${eventType})`,
        'warning',
        `PD shifted to ${(res.reassessment.new_pd * 100).toFixed(1)}% (${res.severity} ALERT)`
      );
      loadTimeline(selectedCustomerId);
    } catch (err: any) {
      notify('Simulation Failed', 'error', err.message);
    } finally {
      setSimulating(false);
    }
  };

  const handleRunPortfolioStress = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setRunningStress(true);
      const res = await api.runPortfolioStress({
        income_shock_pct: incomeShockPct,
        expense_inflation_pct: expenseInflationPct,
        lgd_pct: lgdPct,
        base_ead_idr: baseEadIdr,
      });
      setStressResult(res);
      notify(
        'IFRS-9 Portfolio Stress Completed',
        'success',
        `ECL Uplift: ${res.ifrs9_ecl.ecl_delta_pct >= 0 ? '+' : ''}${res.ifrs9_ecl.ecl_delta_pct}% across ${res.portfolio_size} customers`
      );
    } catch (err: any) {
      notify('Stress Test Failed', 'error', err.message);
    } finally {
      setRunningStress(false);
    }
  };

  const applyStressPreset = (preset: {
    label: string;
    income: number;
    expense: number;
    lgd: number;
    ead: number;
  }) => {
    setIncomeShockPct(preset.income);
    setExpenseInflationPct(preset.expense);
    setLgdPct(preset.lgd);
    setBaseEadIdr(preset.ead);
    notify('Macro Preset Loaded', 'info', `${preset.label}: Income -${preset.income}%, Expense +${preset.expense}%, LGD ${preset.lgd}%`);
  };

  const exportStressReportJson = () => {
    if (!stressResult) return;
    const blob = new Blob([JSON.stringify(stressResult, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ifrs9_portfolio_stress_${incomeShockPct}inc_${expenseInflationPct}exp.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify('Stress Report Exported', 'success', 'Downloaded IFRS-9 Portfolio Stress JSON bundle.');
  };

  return (
    <div className="space-y-6">
      {/* Header Info */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Activity className="w-5 h-5 text-amber-400" />
            Dynamic Risk Monitoring & Event Reassessment
          </h2>
          <p className="text-xs text-slate-400 mt-1 max-w-xl">
            Temporal surveillance lab. Simulates life-event shocks (income cuts, expense surges, utility defaults),
            recalculates behavioral features, and triggers dynamic Bayesian risk score adjustments without artificial drifts.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-mono bg-slate-950 p-2.5 rounded-lg border border-slate-800 shrink-0">
          <span className="text-slate-500">Event Principle:</span>
          <span className="text-amber-300 font-semibold">Score changes ONLY on new data</span>
        </div>
      </div>

      {/* Temporal Simulation Panel */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-4 flex items-center gap-2">
          <Play className="w-3.5 h-3.5 text-amber-400" />
          Inject Synthetic Temporal Event
        </h3>

        <form onSubmit={handleSimulate} className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Target Customer</label>
            <select
              value={selectedCustomerId}
              onChange={(e) => {
                setSelectedCustomerId(e.target.value);
                loadTimeline(e.target.value);
              }}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500 font-mono"
            >
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.customer_code} - {c.simulation_profile}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Event Type</label>
            <select
              value={eventType}
              onChange={(e) => setEventType(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500 font-mono"
            >
              <option value="INCOME_DROP">INCOME_DROP (Payroll Reduction)</option>
              <option value="EXPENSE_SURGE">EXPENSE_SURGE (Living Cost Shock)</option>
              <option value="MISSED_UTILITY">MISSED_UTILITY (65 DPD Delinquency)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Magnitude (%)</label>
            <input
              type="number"
              min="5"
              max="90"
              value={magnitudePct}
              onChange={(e) => setMagnitudePct(parseInt(e.target.value) || 35)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500 font-mono"
            />
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={simulating || !selectedCustomerId}
              className="w-full px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center justify-center gap-2 shadow transition-all"
            >
              {simulating ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
              {simulating ? 'Reassessing Model...' : 'Simulate Shock & Reassess'}
            </button>
          </div>
        </form>

        {/* Dynamic Reassessment Result Card */}
        {lastReassessment && (
          <div className="mt-5 p-5 rounded-xl bg-slate-950 border border-amber-500/30 font-mono">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
              <span className="text-xs font-bold text-amber-300">
                Reassessment Triggered: {lastReassessment.reassessment.id}
              </span>
              <span className="text-[11px] text-slate-400">
                {lastReassessment.reassessment.trigger_reason}
              </span>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <span className="text-[10px] text-slate-500 uppercase tracking-wider">Prior PD</span>
                <p className="text-lg font-bold text-slate-300 mt-1">
                  {(lastReassessment.reassessment.prior_pd * 100).toFixed(1)}%
                </p>
                <span className="text-[10px] text-slate-500">
                  {lastReassessment.reassessment.prior_risk_category}
                </span>
              </div>

              <div>
                <span className="text-[10px] text-slate-500 uppercase tracking-wider">New Adjusted PD</span>
                <p className="text-2xl font-extrabold text-white mt-1">
                  {(lastReassessment.reassessment.new_pd * 100).toFixed(1)}%
                </p>
                <span className="text-[10px] text-amber-400 font-bold">
                  {lastReassessment.reassessment.new_risk_category}
                </span>
              </div>

              <div>
                <span className="text-[10px] text-slate-500 uppercase tracking-wider">PD Delta Shift</span>
                <p
                  className={`text-lg font-extrabold mt-1 ${
                    lastReassessment.reassessment.pd_delta > 0 ? 'text-rose-400' : 'text-emerald-400'
                  }`}
                >
                  {lastReassessment.reassessment.pd_delta > 0 ? '+' : ''}
                  {(lastReassessment.reassessment.pd_delta * 100).toFixed(1)}%
                </p>
                <span className="text-[10px] text-slate-500">Risk Delta</span>
              </div>

              <div>
                <span className="text-[10px] text-slate-500 uppercase tracking-wider">Severity Status</span>
                <p className="text-xs mt-2">
                  <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 font-bold">
                    {lastReassessment.severity} ALERT
                  </span>
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Historical PD Timeline & Events */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 lg:col-span-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-4 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-brand-400" />
            Customer Risk Score Timeline & Reassessments
          </h3>

          {/* Longitudinal PD Trajectory SVG Chart */}
          {timelineData?.assessment_timeline?.length > 0 && (
            <div className="mb-4" data-testid="pd-trajectory-chart">
              <svg viewBox="0 0 560 175" className="w-full h-44 bg-slate-950 rounded-lg border border-slate-800">
                {/* Risk tier threshold bands: 12%, 35%, 65% */}
                <rect x={44} y={150 - 0.12 * 130} width={496} height={0.12 * 130} fill="#10b981" fillOpacity="0.08" />
                <rect x={44} y={150 - 0.35 * 130} width={496} height={0.23 * 130} fill="#f59e0b" fillOpacity="0.06" />
                <rect x={44} y={150 - 0.65 * 130} width={496} height={0.3 * 130} fill="#f43f5e" fillOpacity="0.06" />
                {[0.12, 0.35, 0.65].map((th) => (
                  <g key={th}>
                    <line
                      x1={44}
                      y1={150 - th * 130}
                      x2={540}
                      y2={150 - th * 130}
                      stroke="#334155"
                      strokeDasharray="3 3"
                      strokeWidth="1"
                    />
                    <text x={38} y={153 - th * 130} textAnchor="end" fill="#64748b" fontSize="9" fontFamily="monospace">
                      {Math.round(th * 100)}%
                    </text>
                  </g>
                ))}
                <line x1={44} y1={20} x2={44} y2={150} stroke="#475569" strokeWidth="1" />
                <line x1={44} y1={150} x2={540} y2={150} stroke="#475569" strokeWidth="1" />
                {(() => {
                  const pts = timelineData.assessment_timeline;
                  const n = pts.length;
                  const coords = pts.map((item: any, idx: number) => {
                    const x = n === 1 ? 290 : 60 + (idx / (n - 1)) * 460;
                    const pd = Math.max(0, Math.min(1, Number(item.probability_of_default) || 0));
                    const y = 150 - pd * 130;
                    return { x, y, pd, idx };
                  });
                  const poly = coords.map((c: any) => `${c.x},${c.y}`).join(' ');
                  return (
                    <g>
                      {coords.length > 1 && (
                        <polyline fill="none" stroke="#f59e0b" strokeWidth="2.5" points={poly} />
                      )}
                      {coords.map((c: any) => (
                        <g key={c.idx}>
                          <circle cx={c.x} cy={c.y} r="4.5" fill="#fbbf24" stroke="#0f172a" strokeWidth="1.5" />
                          <text
                            x={c.x}
                            y={Math.max(14, c.y - 8)}
                            textAnchor="middle"
                            fill="#f8fafc"
                            fontSize="9"
                            fontFamily="monospace"
                          >
                            {(c.pd * 100).toFixed(1)}%
                          </text>
                          <text x={c.x} y={165} textAnchor="middle" fill="#94a3b8" fontSize="9" fontFamily="monospace">
                            T{c.idx + 1}
                          </text>
                        </g>
                      ))}
                    </g>
                  );
                })()}
              </svg>
            </div>
          )}

          <div className="space-y-3 font-mono text-xs">
            {timelineData?.assessment_timeline?.length > 0 ? (
              timelineData.assessment_timeline.map((item: any, idx: number) => (
                <div
                  key={item.id}
                  className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-slate-500 text-[10px]">Step {idx + 1}</span>
                    <span className="font-bold text-white">PD: {(item.probability_of_default * 100).toFixed(1)}%</span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        item.risk_category === 'LOW'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : item.risk_category === 'MODERATE'
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-rose-500/20 text-rose-300'
                      }`}
                    >
                      {item.risk_category}
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-500">
                    {new Date(item.assessed_at).toLocaleString()}
                  </span>
                </div>
              ))
            ) : (
              <div className="text-center py-8 text-slate-500 text-xs">
                No prior assessments found for this customer.
              </div>
            )}
          </div>
        </div>

        {/* Population Drift PSI Report */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-3 flex items-center gap-2">
            <BarChart2 className="w-4 h-4 text-indigo-400" />
            Data Drift (PSI)
          </h3>
          <p className="text-[11px] text-slate-400 mb-4">
            Population Stability Index tracking distribution shifts against research baseline.
          </p>

          <div className="space-y-3 font-mono text-xs">
            {driftReport?.feature_drift_metrics?.map((d: any, idx: number) => (
              <div key={idx} className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-200">{d.feature}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                      d.status === 'STABLE'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    PSI: {d.psi}
                  </span>
                </div>
                <p className="text-[10px] text-slate-500 mt-1 font-sans">{d.interpretation}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Portfolio Macro Stress Testing & IFRS-9 Expected Credit Loss (ECL) */}
      <div
        className="bg-slate-900 border border-indigo-500/30 rounded-xl p-5 space-y-5"
        data-testid="portfolio-stress-panel"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-indigo-400" />
              Portfolio Macro Stress Testing &amp; IFRS-9 Expected Credit Loss (ECL)
            </h3>
            <p className="text-[11px] text-slate-400 mt-1">
              Computes portfolio-wide Baseline vs Stressed <code className="text-indigo-300">ECL = SUM(PD_i * LGD * EAD_i)</code> non-destructively across all customers using the active Champion model.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {stressResult && (
              <button
                type="button"
                onClick={exportStressReportJson}
                data-testid="export-stress-json-btn"
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-mono inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5 text-emerald-400" />
                Export JSON
              </button>
            )}
            <span className="text-[10px] font-mono px-2.5 py-1 rounded bg-indigo-500/15 border border-indigo-500/30 text-indigo-300">
              IFRS-9 Stage Sensitivity
            </span>
          </div>
        </div>

        {/* Macro Stress Scenario Presets */}
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
          <span className="text-slate-500 flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-indigo-400" /> Macro Presets:
          </span>
          {[
            { label: 'Mild Slowdown', income: 10, expense: 8, lgd: 40, ead: 50000000 },
            { label: 'Severe Stagflation', income: 25, expense: 20, lgd: 50, ead: 50000000 },
            { label: 'Liquidity Crisis', income: 45, expense: 35, lgd: 65, ead: 75000000 },
          ].map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => applyStressPreset(p)}
              className="px-2.5 py-1 rounded-lg bg-slate-950 hover:bg-indigo-600/20 border border-slate-700 hover:border-indigo-500/40 text-slate-300 hover:text-indigo-200 transition-colors"
            >
              {p.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleRunPortfolioStress} className="grid grid-cols-1 md:grid-cols-5 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Income Shock (%)</label>
            <input
              type="number"
              min="0"
              max="80"
              value={incomeShockPct}
              onChange={(e) => setIncomeShockPct(parseFloat(e.target.value) || 0)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Expense Inflation (%)</label>
            <input
              type="number"
              min="0"
              max="100"
              value={expenseInflationPct}
              onChange={(e) => setExpenseInflationPct(parseFloat(e.target.value) || 0)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Assumed LGD (%)</label>
            <input
              type="number"
              min="5"
              max="100"
              value={lgdPct}
              onChange={(e) => setLgdPct(parseFloat(e.target.value) || 45)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Base EAD / Customer (IDR)</label>
            <input
              type="number"
              step="5000000"
              min="5000000"
              value={baseEadIdr}
              onChange={(e) => setBaseEadIdr(parseFloat(e.target.value) || 50000000)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white font-mono"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              data-testid="run-portfolio-stress-btn"
              disabled={runningStress}
              className="w-full px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center justify-center gap-2 shadow transition-all"
            >
              {runningStress ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
              {runningStress ? 'Running ECL...' : 'Run Stress & ECL'}
            </button>
          </div>
        </form>

        {stressResult && (
          <div className="space-y-4 font-mono text-xs" data-testid="portfolio-stress-result">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-[10px] text-slate-500 uppercase">Baseline ECL</span>
                <p className="text-base font-bold text-slate-200 mt-1">
                  Rp {Math.round(stressResult.ifrs9_ecl.baseline_ecl_idr).toLocaleString()}
                </p>
                <span className="text-[10px] text-slate-400">
                  Avg PD: {(stressResult.ifrs9_ecl.baseline_avg_pd * 100).toFixed(2)}%
                </span>
              </div>
              <div className="p-3.5 rounded-lg bg-slate-950 border border-rose-500/30">
                <span className="text-[10px] text-slate-500 uppercase">Stressed ECL</span>
                <p className="text-base font-bold text-rose-300 mt-1">
                  Rp {Math.round(stressResult.ifrs9_ecl.stressed_ecl_idr).toLocaleString()}
                </p>
                <span className="text-[10px] text-rose-400">
                  Avg PD: {(stressResult.ifrs9_ecl.stressed_avg_pd * 100).toFixed(2)}%
                </span>
              </div>
              <div className="p-3.5 rounded-lg bg-slate-950 border border-amber-500/30">
                <span className="text-[10px] text-slate-500 uppercase">IFRS-9 ECL Uplift</span>
                <p className="text-base font-bold text-amber-300 mt-1">
                  +Rp {Math.round(stressResult.ifrs9_ecl.ecl_delta_idr).toLocaleString()}
                </p>
                <span className="text-[10px] text-amber-400">
                  {stressResult.ifrs9_ecl.ecl_delta_pct >= 0 ? '+' : ''}
                  {stressResult.ifrs9_ecl.ecl_delta_pct}% vs Baseline
                </span>
              </div>
              <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-[10px] text-slate-500 uppercase">Tier Downgrades</span>
                <p className="text-base font-bold text-white mt-1">
                  {stressResult.ifrs9_ecl.downgraded_customers} / {stressResult.portfolio_size}
                </p>
                <span className="text-[10px] text-slate-400">Customers migrated up risk</span>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {(['LOW', 'MODERATE', 'HIGH', 'VERY_HIGH'] as const).map((tier) => (
                <div key={tier} className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-300">{tier}</span>
                  <span className="text-[11px]">
                    <span className="text-slate-400">{stressResult.tier_distribution.baseline[tier] ?? 0}</span>
                    <span className="mx-1 text-slate-600">-&gt;</span>
                    <strong className="text-amber-300">{stressResult.tier_distribution.stressed[tier] ?? 0}</strong>
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
