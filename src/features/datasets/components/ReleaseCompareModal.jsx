import React, { useState, useEffect } from "react";
import { X, ArrowRight, Loader2, AlertCircle, GitCompare } from "lucide-react";
import * as datasetsApi from "../hooks/datasetsApi";
import ChangeComparisonView from "./ChangeComparisonView";

export default function ReleaseCompareModal({
  datasetId,
  initialBaseId = null,
  initialTargetId = null,
  onClose,
}) {
  const [releases, setReleases] = useState([]);
  const [baseId, setBaseId] = useState(initialBaseId || "");
  const [targetId, setTargetId] = useState(initialTargetId || "");
  const [comparison, setComparison] = useState(null);
  const [loading, setLoading] = useState(true);
  const [diffLoading, setDiffLoading] = useState(false);
  const [error, setError] = useState(null);

  // Load available releases
  useEffect(() => {
    async function loadReleases() {
      try {
        setLoading(true);
        setError(null);
        const data = await datasetsApi.getDatasetReleases(datasetId);
        const list = Array.isArray(data) ? data : data?.results || [];
        setReleases(list);

        if (list.length >= 2) {
          // Default: base is second release (older), target is first release (newer)
          if (!baseId) setBaseId(list[1].id);
          if (!targetId) setTargetId(list[0].id);
        } else if (list.length === 1) {
          if (!baseId) setBaseId(list[0].id);
          if (!targetId) setTargetId(list[0].id);
        }
      } catch (err) {
        setError("Failed to load release history for comparison.");
      } finally {
        setLoading(false);
      }
    }
    loadReleases();
  }, [datasetId]);

  // Load diff when base or target changes
  useEffect(() => {
    if (!baseId || !targetId) return;
    if (baseId === targetId) {
      setComparison(null);
      return;
    }

    async function fetchDiff() {
      try {
        setDiffLoading(true);
        setError(null);
        const data = await datasetsApi.compareReleases(datasetId, baseId, targetId);
        setComparison(data);
      } catch (err) {
        setError(err?.response?.data?.detail || "Failed to compare selected releases.");
      } finally {
        setDiffLoading(false);
      }
    }

    fetchDiff();
  }, [datasetId, baseId, targetId]);

  const baseRelease = releases.find((r) => r.id === baseId);
  const targetRelease = releases.find((r) => r.id === targetId);

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="relative w-full max-w-4xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-primary/10 rounded-lg text-primary">
              <GitCompare className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-800">Compare Dataset Releases</h3>
              <p className="text-xs text-slate-500">
                Inspect descriptive metadata changes and file manifest differences between two releases.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200/50 transition"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Release Selector Bar */}
        <div className="px-6 py-3.5 bg-slate-100/70 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 min-w-[280px]">
            <div className="flex-1">
              <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Base Release (From)
              </label>
              <select
                value={baseId}
                onChange={(e) => setBaseId(e.target.value)}
                className="w-full text-xs font-medium rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              >
                {releases.map((r) => (
                  <option key={r.id} value={r.id}>
                    v{r.version} ({new Date(r.published_at).toLocaleDateString()}) {r.status === "withdrawn" ? "[Withdrawn]" : ""}
                  </option>
                ))}
              </select>
            </div>

            <div className="pt-4 text-slate-400">
              <ArrowRight className="w-4 h-4" />
            </div>

            <div className="flex-1">
              <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Target Release (To)
              </label>
              <select
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
                className="w-full text-xs font-medium rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              >
                {releases.map((r) => (
                  <option key={r.id} value={r.id}>
                    v{r.version} ({new Date(r.published_at).toLocaleDateString()}) {r.status === "withdrawn" ? "[Withdrawn]" : ""}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto flex-1">
          {loading && (
            <div className="flex flex-col items-center justify-center py-16 text-slate-400">
              <Loader2 className="w-8 h-8 animate-spin mb-2" />
              <p className="text-xs">Loading releases...</p>
            </div>
          )}

          {!loading && error && (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-3 text-rose-700 text-xs">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <div>
                <p className="font-semibold">Comparison failed</p>
                <p className="mt-0.5 text-rose-600">{error}</p>
              </div>
            </div>
          )}

          {!loading && !error && baseId === targetId && (
            <div className="text-center py-12 text-slate-500 text-xs">
              <p>You have selected the same release (v{baseRelease?.version || "1.0.0"}) for both base and target.</p>
              <p className="mt-1 text-slate-400">Please choose different releases above to view changes.</p>
            </div>
          )}

          {!loading && !error && diffLoading && (
            <div className="flex flex-col items-center justify-center py-16 text-slate-400">
              <Loader2 className="w-8 h-8 animate-spin mb-2" />
              <p className="text-xs">Computing diff between v{baseRelease?.version} and v{targetRelease?.version}...</p>
            </div>
          )}

          {!loading && !error && !diffLoading && comparison && (
            <ChangeComparisonView
              metadataDiff={comparison.metadata_diff}
              fileDiff={comparison.file_diff}
              baseVersion={comparison.base_release?.version || baseRelease?.version || "1.0.0"}
              targetVersion={`v${comparison.target_release?.version || targetRelease?.version || "1.0.0"}`}
            />
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-medium transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
