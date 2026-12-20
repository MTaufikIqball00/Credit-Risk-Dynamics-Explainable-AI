import React, { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useToast } from '../components/ToastProvider';
import { Scale, ShieldCheck, AlertTriangle, Info, CheckCircle2, Play, RefreshCw, Download, FileText } from 'lucide-react';
import { exportFairnessCsv, exportFairnessLatex } from '../utils/researchExport';

export const FairnessValidationPage: React.FC = () => {
  const { notify } = useToast();
  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [evaluatingAll, setEvaluatingAll] = useState(false);

  const loadFairness = async () => {
    try {
      setLoading(true);
      const res = await api.getFairnessReport();
      setReport(res);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFairness();
  }, []);

  const handleEvaluateAll = async () => {
    try {
      setEvaluatingAll(true);
      const res = await api.evaluateAllFairnessCohorts();
      setReport(res);
      notify('Fairness Cohorts Evaluated', 'success', 'All 3 synthetic research cohorts audited.');
    } catch (e: any) {
      notify('Cohort Evaluation Failed', 'error', e.message);
    } finally {
      setEvaluatingAll(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Info */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Scale className="w-5 h-5 text-indigo-400" />
            Fairness & Research Bias Validation
          </h2>
          <p className="text-xs text-slate-400 mt-1 max-w-xl">
            Statistical parity and equalized opportunity auditing across synthetic research cohorts.
            Protected attributes are strictly quarantined from the scoring pipeline and evaluated solely in post-hoc audits.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="flex items-center gap-2 text-xs font-mono bg-slate-950 p-2.5 rounded-lg border border-slate-800">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span className="text-slate-400">4/5ths Rule:</span>
            <span className="text-emerald-300 font-semibold">
              {report?.parity_audit?.four_fifths_rule_status === 'DISPARITY_DETECTED'
                ? 'Disparity Detected'
                : 'Compliant in Simulation'}
            </span>
          </div>
          <button
            type="button"
            data-testid="evaluate-all-cohorts-btn"
            disabled={evaluatingAll}
            onClick={handleEvaluateAll}
            className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 shadow transition-all"
          >
            {evaluatingAll ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
            {evaluatingAll ? 'Scoring Cohorts...' : 'Evaluate All Cohorts Now'}
          </button>
          <button
            type="button"
            data-testid="export-fairness-latex-btn"
            disabled={!report?.cohort_metrics}
            onClick={() =>
              exportFairnessLatex(
                report.cohort_metrics || [],
                report.parity_audit,
                report.evaluated_model || 'LightGBM-Research-v2.0'
              )
            }
            className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-mono flex items-center gap-1.5 disabled:opacity-40"
          >
            <FileText className="w-3.5 h-3.5 text-indigo-400" />
            LaTeX
          </button>
          <button
            type="button"
            data-testid="export-fairness-csv-btn"
            disabled={!report?.cohort_metrics}
            onClick={() => exportFairnessCsv(report.cohort_metrics || [])}
            className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-mono flex items-center gap-1.5 disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            CSV
          </button>
        </div>
      </div>

      {/* Fallback Benchmark Transparency Notice */}
      {report?.is_fallback && (
        <div
          className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs flex flex-wrap items-center justify-between gap-3"
          data-testid="fairness-fallback-banner"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-amber-300">
                Reference Fallback Benchmark Shown ({report.assessed_cohorts_count ?? 0}/3 cohorts scored)
              </span>
              <p className="text-[11px] text-amber-200/80 mt-0.5">
                {report.fallback_reason ||
                  'All 3 synthetic cohorts require persisted assessments to compute live model disparity metrics.'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Cohort Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {report?.cohort_metrics?.map((c: any, idx: number) => {
          const passesFourFifths = c.disparate_impact_ratio >= 0.80;
          return (
            <div key={idx} className="bg-slate-900 border border-slate-800 rounded-xl p-5">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold text-white">{c.cohort}</span>
                <span className="text-[10px] font-mono text-slate-500">N={c.sample_size}</span>
              </div>

              <div className="space-y-2.5 font-mono text-xs mt-4">
                <div className="flex justify-between p-2 rounded bg-slate-950 border border-slate-800">
                  <span className="text-slate-500">Approval Rate:</span>
                  <strong className="text-white">{(c.approval_rate * 100).toFixed(1)}%</strong>
                </div>

                <div className="flex justify-between p-2 rounded bg-slate-950 border border-slate-800">
                  <span className="text-slate-500">Disparate Impact:</span>
                  <strong className={passesFourFifths ? 'text-emerald-400' : 'text-rose-400'}>
                    {c.disparate_impact_ratio} {passesFourFifths ? '(Pass)' : '(Fail)'}
                  </strong>
                </div>

                <div className="flex justify-between p-2 rounded bg-slate-950 border border-slate-800">
                  <span className="text-slate-500">False Positive Rate:</span>
                  <strong className="text-amber-400">{(c.false_positive_rate * 100).toFixed(1)}%</strong>
                </div>

                <div className="flex justify-between p-2 rounded bg-slate-950 border border-slate-800">
                  <span className="text-slate-500">False Negative Rate:</span>
                  <strong className="text-rose-400">{(c.false_negative_rate * 100).toFixed(1)}%</strong>
                </div>

                <div className="flex justify-between p-2 rounded bg-slate-950 border border-slate-800">
                  <span className="text-slate-500">Brier Score:</span>
                  <strong className="text-purple-300">{c.brier_calibration_score}</strong>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Disparity Summary */}
      {report?.parity_audit && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-4 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            Parity Audit Summary
          </h3>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 font-mono text-xs">
            <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
              <span className="text-slate-500 text-[10px]">Min Disparate Impact</span>
              <p className="text-lg font-bold text-emerald-400 mt-1">
                {report.parity_audit.min_disparate_impact_ratio}
              </p>
              <span className="text-[10px] text-slate-500">&gt;= 0.80 threshold</span>
            </div>

            <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
              <span className="text-slate-500 text-[10px]">Max FPR Disparity</span>
              <p className="text-lg font-bold text-white mt-1">
                {(report.parity_audit.max_fpr_disparity * 100).toFixed(2)}%
              </p>
              <span className="text-[10px] text-slate-500">False alarm delta</span>
            </div>

            <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
              <span className="text-slate-500 text-[10px]">Max FNR Disparity</span>
              <p className="text-lg font-bold text-white mt-1">
                {(report.parity_audit.max_fnr_disparity * 100).toFixed(2)}%
              </p>
              <span className="text-[10px] text-slate-500">Missed default delta</span>
            </div>

            <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
              <span className="text-slate-500 text-[10px]">Equal Opportunity Gap</span>
              <p className="text-lg font-bold text-cyan-400 mt-1">
                {(report.parity_audit.equal_opportunity_difference * 100).toFixed(2)}%
              </p>
              <span className="text-[10px] text-slate-500">TPR difference</span>
            </div>
          </div>
        </div>
      )}

      {/* Research Limitations & Academic Caveats */}
      <div className="bg-slate-900 border border-amber-500/20 rounded-xl p-5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-amber-400 mb-3 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-400" />
          Mandatory Research Limitations & Non-Generalizability Notice
        </h3>

        <div className="space-y-2 text-xs text-slate-400 leading-relaxed font-sans">
          {report?.research_limitations?.map((item: string, i: number) => (
            <div key={i} className="flex items-start gap-2">
              <span className="text-amber-400 font-bold shrink-0">{i + 1}.</span>
              <p>{item}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
