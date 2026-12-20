import React, { useEffect, useState } from 'react';
import { api } from '../api/client';
import { CreditAssessment } from '../types';
import { Sparkles, BarChart3, AlertCircle, Download, FileText, Filter } from 'lucide-react';
import { ShapWaterfall } from '../components/ShapWaterfall';
import { WhatIfSimulator } from '../components/WhatIfSimulator';
import { useToast } from '../components/ToastProvider';

interface XaiWorkspacePageProps {
  initialAssessmentId?: string;
}

export const XaiWorkspacePage: React.FC<XaiWorkspacePageProps> = ({
  initialAssessmentId,
}) => {
  const { notify } = useToast();
  const [assessments, setAssessments] = useState<CreditAssessment[]>([]);
  const [selectedAssessmentId, setSelectedAssessmentId] = useState<string>(initialAssessmentId || '');
  const [shapData, setShapData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [directionFilter, setDirectionFilter] = useState<'ALL' | 'INCREASES_RISK' | 'DECREASES_RISK'>('ALL');

  useEffect(() => {
    const loadList = async () => {
      try {
        const res = await api.getAssessments();
        const list = res.assessments || [];
        setAssessments(list);

        const target = initialAssessmentId || (list.length > 0 ? list[0].id : '');
        setSelectedAssessmentId(target);
      } catch (e) {
        console.error(e);
      }
    };
    loadList();
  }, [initialAssessmentId]);

  useEffect(() => {
    if (!selectedAssessmentId) return;

    const loadShap = async () => {
      try {
        setLoading(true);
        const data = await api.getShapWorkspace(selectedAssessmentId);
        setShapData(data);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    loadShap();
  }, [selectedAssessmentId]);

  const allContributions: any[] = shapData?.waterfall_contributions || [];
  const filteredContributions =
    directionFilter === 'ALL'
      ? allContributions
      : allContributions.filter((c) => c.direction === directionFilter);

  const exportShapReport = (format: 'json' | 'md') => {
    if (!shapData) return;
    const basePct = (Math.max(0, Math.min(1, Number(shapData.base_value) || 0)) * 100).toFixed(2);
    const pdPct = (Math.max(0, Math.min(1, Number(shapData.probability_of_default) || 0)) * 100).toFixed(2);
    let content = '';
    let mime = 'application/json';
    let filename = `shap_explanation_${selectedAssessmentId.slice(0, 8)}.json`;

    if (format === 'json') {
      content = JSON.stringify(
        {
          disclaimer: 'Attribution != Causation. Synthetic academic research output only.',
          assessment_id: selectedAssessmentId,
          model_version: shapData.model_version,
          base_value: shapData.base_value,
          probability_of_default: shapData.probability_of_default,
          pd_interval_low: shapData.pd_interval_low,
          pd_interval_high: shapData.pd_interval_high,
          waterfall_contributions: allContributions,
          global_importance_rank: shapData.global_importance_rank,
        },
        null,
        2
      );
    } else {
      mime = 'text/markdown;charset=utf-8';
      filename = `shap_explanation_${selectedAssessmentId.slice(0, 8)}.md`;
      const rows = allContributions
        .map(
          (c) =>
            `| \`${c.feature}\` | ${c.value} | ${c.contribution >= 0 ? '+' : ''}${(Number(c.contribution) * 100).toFixed(2)}% | ${c.direction} |`
        )
        .join('\n');
      content = [
        `# TreeSHAP Local Attribution Report`,
        ``,
        `- **Assessment ID:** \`${selectedAssessmentId}\``,
        `- **Model Version:** \`${shapData.model_version}\``,
        `- **Base Expectation:** ${basePct}%`,
        `- **Final Probability of Default (PD):** ${pdPct}%`,
        `- **Governance Note:** Attribution != Causation. Synthetic academic prototype; non-binding credit research output.`,
        ``,
        `| Feature | Observed Value | Marginal Contribution | Direction |`,
        `|---|---:|---:|---|`,
        rows,
      ].join('\n');
    }

    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify('SHAP Report Exported', 'success', `Downloaded ${filename}`);
  };

  return (
    <div className="space-y-6">
      {/* Header Info */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-brand-400" />
            Explainable AI (XAI) Research Workspace
          </h2>
          <p className="text-xs text-slate-400 mt-1 max-w-xl">
            SHAP (SHapley Additive exPlanations) attribution laboratory. Computes game-theoretic marginal contributions
            for tree ensembles (LightGBM / XGBoost) to unpack individual decision drivers without black-box opacity.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-mono bg-slate-950 p-2.5 rounded-lg border border-slate-800 shrink-0">
          <span className="text-slate-500">Methodology:</span>
          <span className="text-brand-300 font-semibold">TreeSHAP (Lundberg et al.)</span>
        </div>
      </div>

      {/* Assessment Selector & Export Controls */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <label className="text-xs font-medium text-slate-300 shrink-0">
          Select Assessment to Explain:
        </label>
        <select
          value={selectedAssessmentId}
          onChange={(e) => setSelectedAssessmentId(e.target.value)}
          className="w-full md:w-auto flex-1 min-w-[220px] bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-brand-500 font-mono"
        >
          {assessments.map((a) => (
            <option key={a.id} value={a.id}>
              {a.id.substring(0, 8)}... | PD: {(a.probability_of_default * 100).toFixed(1)}% | {a.risk_category} ({new Date(a.assessed_at).toLocaleDateString()})
            </option>
          ))}
        </select>

        {shapData && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => exportShapReport('md')}
              data-testid="export-shap-md-btn"
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-mono inline-flex items-center gap-1.5"
            >
              <FileText className="w-3.5 h-3.5 text-brand-400" />
              Markdown
            </button>
            <button
              type="button"
              onClick={() => exportShapReport('json')}
              data-testid="export-shap-json-btn"
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-mono inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" />
              JSON
            </button>
          </div>
        )}
      </div>

      {/* SHAP Waterfall and Insights */}
      {shapData && (
        <div className="space-y-6">
          {/* Attribution Summary Strip + Direction Filter */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 font-mono text-xs">
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
              <span className="text-[10px] text-slate-500 uppercase">Base Expectation</span>
              <p className="text-lg font-extrabold text-slate-200 mt-0.5">
                {(Math.max(0, Math.min(1, Number(shapData.base_value) || 0)) * 100).toFixed(1)}%
              </p>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
              <span className="text-[10px] text-slate-500 uppercase">Net Attribution Shift</span>
              {(() => {
                const shift = (Number(shapData.probability_of_default) || 0) - (Number(shapData.base_value) || 0);
                return (
                  <p className={`text-lg font-extrabold mt-0.5 ${shift >= 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                    {shift >= 0 ? '+' : ''}
                    {(shift * 100).toFixed(1)}%
                  </p>
                );
              })()}
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
              <span className="text-[10px] text-slate-500 uppercase">Risk-Increasing Drivers</span>
              <p className="text-lg font-extrabold text-rose-400 mt-0.5">
                {allContributions.filter((c) => c.direction === 'INCREASES_RISK').length}
              </p>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
              <span className="text-[10px] text-slate-500 uppercase">Risk-Mitigating Drivers</span>
              <p className="text-lg font-extrabold text-emerald-400 mt-0.5">
                {allContributions.filter((c) => c.direction === 'DECREASES_RISK').length}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
            <span className="text-slate-400 flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-brand-400" />
              Filter Waterfall Contributions:
            </span>
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'ALL', label: `All (${allContributions.length})` },
                  {
                    id: 'INCREASES_RISK',
                    label: `Risk Increasing (${allContributions.filter((c) => c.direction === 'INCREASES_RISK').length})`,
                  },
                  {
                    id: 'DECREASES_RISK',
                    label: `Risk Mitigating (${allContributions.filter((c) => c.direction === 'DECREASES_RISK').length})`,
                  },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDirectionFilter(opt.id)}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] transition-colors ${
                    directionFilter === opt.id
                      ? 'bg-brand-600/20 border-brand-500/40 text-brand-300 font-bold'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <ShapWaterfall
            baseValue={shapData.base_value}
            finalPd={shapData.probability_of_default}
            contributions={filteredContributions}
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Global Importance Rank */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-4 flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-brand-400" />
                Global Mean |SHAP| Importance
              </h3>

              <div className="space-y-3 font-mono text-xs">
                {shapData.global_importance_rank?.map((item: any, idx: number) => {
                  const featName = Array.isArray(item) ? item[0] : item.feature;
                  const score = Array.isArray(item) ? item[1] : item.importance;
                  return (
                    <div key={idx} className="flex items-center gap-3">
                      <span className="w-4 text-slate-500 text-[10px]">{idx + 1}.</span>
                      <span className="w-48 truncate text-slate-300">{featName}</span>
                      <div className="flex-1 bg-slate-950 h-2 rounded-full overflow-hidden">
                        <div
                          className="bg-brand-500 h-full rounded-full"
                          style={{ width: `${Math.min(score * 250, 100)}%` }}
                        ></div>
                      </div>
                      <span className="w-12 text-right text-brand-300 font-bold">{score}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Scientific Explanation Policy */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col justify-between">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-3 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-400" />
                  XAI Scientific Guidance & Non-Causality
                </h3>
                <div className="space-y-2.5 text-xs text-slate-400 leading-relaxed font-sans">
                  <p>
                    <strong className="text-slate-200">1. Attribution != Causation:</strong> A high positive SHAP value
                    for <code className="text-brand-300 bg-slate-950 px-1 py-0.5 rounded">payment_burden_ratio</code> means
                    that within the model's learned tree split partitions, this customer's value pushed the score upward.
                    It does not prove that changing this single factor in isolation would guarantee non-default.
                  </p>
                  <p>
                    <strong className="text-slate-200">2. Adverse Action Notice Restriction:</strong> No denial letter
                    or adverse action justification should be mechanically synthesized from raw SHAP values without human underwriter concurrence.
                  </p>
                  <p>
                    <strong className="text-slate-200">3. True Feature Values:</strong> All values displayed above are
                    exact mathematical quantities extracted from the customer's historical 6-month transaction series.
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-[11px] text-slate-500 font-mono mt-4 space-y-1">
                <div>
                  Assessed Model: {shapData.model_version} | Base Expectation: {(Math.max(0, Math.min(1, Number(shapData.base_value) || 0)) * 100).toFixed(1)}%
                </div>
                {typeof shapData.pd_interval_high === 'number' && shapData.pd_interval_high > 0 && (
                  <div className="text-cyan-400">
                    Split Conformal 90% CI: [{(Number(shapData.pd_interval_low) * 100).toFixed(1)}% – {(Number(shapData.pd_interval_high) * 100).toFixed(1)}%]
                  </div>
                )}
              </div>
            </div>
          </div>

          <WhatIfSimulator
            initialFeatures={shapData.feature_snapshot || undefined}
            baselinePd={shapData.probability_of_default}
          />
        </div>
      )}
    </div>
  );
};
