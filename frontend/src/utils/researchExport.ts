export function triggerBlobDownload(filename: string, mimeType: string, content: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function escapeLatex(text: string): string {
  return String(text)
    .replace(/\\/g, '\\textbackslash{}')
    .replace(/_/g, '\\_')
    .replace(/%/g, '\\%')
    .replace(/&/g, '\\&')
    .replace(/#/g, '\\#');
}

export function exportModelComparisonLatex(models: any[]): void {
  const rows = models.map((m) => {
    const split = escapeLatex(m.split_strategy || 'OOT_M1_4_vs_M5_6');
    return `${escapeLatex(m.model_name || m.algorithm)} & ${escapeLatex(m.status || 'CHALLENGER')} & ${Number(m.roc_auc || 0).toFixed(4)} & ${Number(m.pr_auc || 0).toFixed(4)} & ${Number(m.f1_score || 0).toFixed(4)} & ${Number(m.brier_score || 0).toFixed(4)} & ${Number(m.log_loss || 0).toFixed(4)} & ${Number(m.inference_latency_ms || 0).toFixed(1)} \\\\ % ${split}`;
  });

  const tex = [
    '% Requires \\usepackage{booktabs} in preamble',
    '\\begin{table}[htbp]',
    '\\centering',
    '\\caption{Synthetic Credit Risk Model Benchmark Comparison (Discrimination, Calibration \\& Latency)}',
    '\\label{tab:credit_risk_model_comparison}',
    '\\begin{tabular}{llrrrrrr}',
    '\\toprule',
    'Model Version & Role & ROC-AUC & PR-AUC & F1-Score & Brier & Log Loss & Latency (ms) \\\\',
    '\\midrule',
    ...rows,
    '\\bottomrule',
    '\\end{tabular}',
    '\\end{table}',
    '',
  ].join('\n');

  triggerBlobDownload('model_comparison_table.tex', 'application/x-tex;charset=utf-8', tex);
}

export function exportModelComparisonCsv(models: any[]): void {
  const header = 'model_name,algorithm,status,roc_auc,pr_auc,f1_score,precision,recall,brier_score,log_loss,inference_latency_ms,shap_compatibility';
  const rows = models.map((m) =>
    [
      `"${String(m.model_name || m.algorithm).replace(/"/g, '""')}"`,
      m.algorithm,
      m.status,
      m.roc_auc,
      m.pr_auc,
      m.f1_score,
      m.precision,
      m.recall,
      m.brier_score,
      m.log_loss,
      m.inference_latency_ms,
      `"${String(m.shap_compatibility || '').replace(/"/g, '""')}"`,
    ].join(',')
  );
  triggerBlobDownload('model_comparison_benchmark.csv', 'text/csv;charset=utf-8', [header, ...rows].join('\n'));
}

export function exportFairnessLatex(cohorts: any[], parityAudit: any, evaluatedModel: string): void {
  const rows = cohorts.map((c) => {
    const ar = ((Number(c.approval_rate) || 0) * 100).toFixed(1);
    const fpr = ((Number(c.false_positive_rate) || 0) * 100).toFixed(1);
    const fnr = ((Number(c.false_negative_rate) || 0) * 100).toFixed(1);
    const brier = Number(c.brier_calibration_score ?? c.brier_score ?? 0).toFixed(4);
    const di = Number(c.disparate_impact_ratio ?? 1).toFixed(4);
    return `${escapeLatex(c.cohort)} & ${c.sample_size} & ${ar}\\% & ${di} & ${fpr}\\% & ${fnr}\\% & ${brier} \\\\`;
  });

  const tex = [
    '% Requires \\usepackage{booktabs} in preamble',
    '\\begin{table}[htbp]',
    '\\centering',
    `\\caption{Synthetic Cohort Fairness \\& Calibration Audit (${escapeLatex(evaluatedModel)} --- Min DI: ${Number(parityAudit?.min_disparate_impact_ratio || 1).toFixed(4)})}`,
    '\\label{tab:fairness_cohort_audit}',
    '\\begin{tabular}{lrrrrrr}',
    '\\toprule',
    'Cohort & $N$ & Approval Rate & Disparate Impact & FPR & FNR & Brier Score \\\\',
    '\\midrule',
    ...rows,
    '\\bottomrule',
    '\\end{tabular}',
    '\\end{table}',
    '',
  ].join('\n');

  triggerBlobDownload('fairness_cohort_audit.tex', 'application/x-tex;charset=utf-8', tex);
}

export function exportFairnessCsv(cohorts: any[]): void {
  const header = 'cohort,sample_size,approval_rate,disparate_impact_ratio,false_positive_rate,false_negative_rate,brier_calibration_score';
  const rows = cohorts.map((c) =>
    [
      `"${String(c.cohort).replace(/"/g, '""')}"`,
      c.sample_size,
      c.approval_rate,
      c.disparate_impact_ratio,
      c.false_positive_rate,
      c.false_negative_rate,
      c.brier_calibration_score ?? c.brier_score ?? 0,
    ].join(',')
  );
  triggerBlobDownload('fairness_cohort_audit.csv', 'text/csv;charset=utf-8', [header, ...rows].join('\n'));
}
