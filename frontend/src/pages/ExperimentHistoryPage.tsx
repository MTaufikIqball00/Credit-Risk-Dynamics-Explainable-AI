import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';
import { History, RefreshCw, Code2, Search, Download, Cpu } from 'lucide-react';
import { Modal } from '../components/Modal';
import { useToast } from '../components/ToastProvider';

export const ExperimentHistoryPage: React.FC = () => {
  const { notify } = useToast();
  const [logs, setLogs] = useState<any[]>([]);
  const [experiments, setExperiments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedLogDetails, setSelectedLogDetails] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [actionFilter, setActionFilter] = useState('ALL');

  const loadHistory = async () => {
    try {
      setLoading(true);
      const [lRes, eRes] = await Promise.all([
        api.getAuditLogs(100),
        api.getExperiments(),
      ]);
      setLogs(lRes.logs || []);
      setExperiments(eRes.experiments || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const actionTypes = useMemo(() => {
    return Array.from(new Set(logs.map((l) => String(l.action_type || 'OTHER')))).sort();
  }, [logs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return logs.filter((l) => {
      const matchAction = actionFilter === 'ALL' || l.action_type === actionFilter;
      const matchQuery =
        !q ||
        String(l.action_type || '').toLowerCase().includes(q) ||
        String(l.entity_name || '').toLowerCase().includes(q) ||
        String(l.actor || '').toLowerCase().includes(q) ||
        String(l.details || '').toLowerCase().includes(q);
      return matchAction && matchQuery;
    });
  }, [logs, searchQuery, actionFilter]);

  const exportAuditCsv = () => {
    if (filteredLogs.length === 0) {
      notify('No Events to Export', 'warning', 'Adjust search or filter criteria first.');
      return;
    }
    const header = 'Timestamp,Action Type,Entity,Actor,Details';
    const esc = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = filteredLogs.map((l) =>
      [esc(l.timestamp), esc(l.action_type), esc(l.entity_name), esc(l.actor), esc(l.details)].join(',')
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'audit_trail_events.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify('Audit Trail Exported', 'success', `Exported ${filteredLogs.length} immutable audit records.`);
  };

  return (
    <div className="space-y-6">
      {/* Header Info */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <History className="w-5 h-5 text-brand-400" />
            Experiment Reproducibility &amp; Audit Trail
          </h2>
          <p className="text-xs text-slate-400 mt-1 max-w-xl">
            Immutable log of all model training runs, hyperparameter commits, dynamic reassessments,
            and human committee decision overrides.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={exportAuditCsv}
            data-testid="export-audit-csv-btn"
            className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-mono inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            Export CSV
          </button>
          <button
            onClick={loadHistory}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-slate-200"
            title="Refresh Trail"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Model Experiments Registry Table */}
      {experiments.length > 0 && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5" data-testid="experiments-table">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-4 flex items-center gap-2">
            <Cpu className="w-4 h-4 text-cyan-400" />
            Recorded Model Training Experiments ({experiments.length})
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="pb-2.5 font-semibold">Experiment</th>
                  <th className="pb-2.5 font-semibold">Split Strategy</th>
                  <th className="pb-2.5 font-semibold">Status</th>
                  <th className="pb-2.5 font-semibold text-right">Started</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                {experiments.slice(0, 8).map((exp: any) => (
                  <tr key={exp.id} className="hover:bg-slate-800/30">
                    <td className="py-2 font-bold text-white">{exp.experiment_name || exp.id?.slice(0, 10)}</td>
                    <td className="py-2 text-cyan-300 text-[11px]">{exp.split_strategy || 'OOT_SPLIT'}</td>
                    <td className="py-2">
                      <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[10px] font-bold">
                        {exp.status || 'COMPLETED'}
                      </span>
                    </td>
                    <td className="py-2 text-right text-slate-400 text-[11px]">
                      {exp.started_at ? new Date(exp.started_at).toLocaleString() : 'N/A'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* System Audit Log Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Regulatory &amp; Underwriting Audit Events ({filteredLogs.length}/{logs.length})
          </h3>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search actor, action, details..."
              className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-600 font-mono focus:outline-none focus:border-brand-500"
            />
          </div>
        </div>

        {/* Action Filter Pills */}
        {actionTypes.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
            {['ALL', ...actionTypes].map((act) => (
              <button
                key={act}
                type="button"
                onClick={() => setActionFilter(act)}
                className={`px-2.5 py-1 rounded-lg border transition-colors ${
                  actionFilter === act
                    ? 'bg-brand-600/20 border-brand-500/40 text-brand-300 font-bold'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {act}
              </button>
            ))}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="pb-3 font-semibold">Timestamp</th>
                <th className="pb-3 font-semibold">Action Type</th>
                <th className="pb-3 font-semibold">Entity</th>
                <th className="pb-3 font-semibold">Actor</th>
                <th className="pb-3 font-semibold text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-slate-300">
              {filteredLogs.map((l) => (
                <tr key={l.id} className="hover:bg-slate-800/30">
                  <td className="py-2.5 text-slate-500 text-[11px]">
                    {new Date(l.timestamp).toLocaleString()}
                  </td>
                  <td className="py-2.5">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        l.action_type === 'DECISION_OVERRIDDEN'
                          ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                          : l.action_type === 'MODEL_TRAINED' || l.action_type === 'MODEL_PROMOTED'
                          ? 'bg-cyan-500/20 text-cyan-300'
                          : l.action_type === 'DATASET_GENERATED'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-brand-500/20 text-brand-300'
                      }`}
                    >
                      {l.action_type}
                    </span>
                  </td>
                  <td className="py-2.5 text-slate-400 font-sans text-xs">{l.entity_name}</td>
                  <td className="py-2.5 text-slate-300 font-sans text-xs">{l.actor}</td>
                  <td className="py-2.5 text-right">
                    <button
                      onClick={() => {
                        try {
                          setSelectedLogDetails(JSON.parse(l.details));
                        } catch {
                          setSelectedLogDetails({ raw: l.details });
                        }
                      }}
                      className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-sans inline-flex items-center gap-1"
                    >
                      <Code2 className="w-3 h-3 text-brand-400" />
                      Inspect JSON
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Audit Detail JSON Modal */}
      <Modal
        isOpen={!!selectedLogDetails}
        onClose={() => setSelectedLogDetails(null)}
        title="Immutable Audit Event Payload"
        subtitle="Exact JSON payload recorded during research platform operation."
      >
        <div className="bg-slate-950 p-4 rounded-lg border border-slate-800 overflow-x-auto text-xs font-mono text-emerald-400 max-h-96">
          <pre>{JSON.stringify(selectedLogDetails, null, 2)}</pre>
        </div>
      </Modal>
    </div>
  );
};
