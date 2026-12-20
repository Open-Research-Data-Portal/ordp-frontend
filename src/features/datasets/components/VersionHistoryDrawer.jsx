import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  X,
  History,
  Download,
  Copy,
  Check,
  FileText,
  AlertCircle,
  ExternalLink,
  ChevronDown,
  Layers,
  ShieldAlert,
  Loader2,
  GitCompare,
} from "lucide-react";
import * as datasetsApi from "../hooks/datasetsApi";
import ReleaseCompareModal from "./ReleaseCompareModal";

function formatBytes(bytes) {
  if (!bytes) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex++;
  }
  return `${value.toFixed(1)} ${units[unitIndex]}`;
}

export default function VersionHistoryDrawer({ dataset, onClose }) {
  const [releases, setReleases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedReleaseId, setSelectedReleaseId] = useState(null);
  const [copiedPid, setCopiedPid] = useState(null);
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [compareTargetId, setCompareTargetId] = useState(null);

  useEffect(() => {
    async function loadReleases() {
      try {
        setLoading(true);
        setError(null);
        const data = await datasetsApi.getDatasetReleases(dataset.id);
        const list = Array.isArray(data) ? data : data?.results || [];
        setReleases(list);
        if (list.length > 0) {
          setSelectedReleaseId(list[0].id);
        }
      } catch (err) {
        setError("Failed to load release history for this dataset.");
      } finally {
        setLoading(false);
      }
    }
    loadReleases();
  }, [dataset.id]);

  const copyToClipboard = (text, key) => {
    navigator.clipboard.writeText(text);
    setCopiedPid(key);
    setTimeout(() => setCopiedPid(null), 2000);
  };

  const selectedRelease = releases.find((r) => r.id === selectedReleaseId);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-end bg-navy/50 backdrop-blur-xs animate-fade-in">
      <div className="relative w-full max-w-xl h-full bg-white shadow-2xl flex flex-col border-l border-gray-200">
        {/* Drawer Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100 bg-gray-50/70">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-50 border border-amber-100 flex items-center justify-center text-gold">
              <History size={20} />
            </div>
            <div>
              <h2 className="text-base font-bold text-navy">Version & Release History</h2>
              <p className="text-xs text-gray-500">Immutable versions and Persistent Identifiers (PIDs)</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition"
          >
            <X size={18} />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Concept PID Card */}
          {dataset.ordp_concept_pid && (
            <div className="p-4 rounded-2xl bg-slate-900 text-white flex items-center justify-between">
              <div>
                <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider">Concept PID</p>
                <p className="text-xs font-mono font-medium text-amber-300 mt-0.5">{dataset.ordp_concept_pid}</p>
                <p className="text-[10px] text-gray-400 mt-1">Resolves to the latest published version of this dataset.</p>
              </div>
              <button
                type="button"
                onClick={() => copyToClipboard(dataset.ordp_concept_pid, "concept")}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 transition text-white"
                title="Copy Concept PID"
              >
                {copiedPid === "concept" ? <Check size={16} className="text-emerald-400" /> : <Copy size={16} />}
              </button>
            </div>
          )}

          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-gray-400">
              <Loader2 size={24} className="animate-spin text-gold" />
              <p className="text-xs">Loading immutable releases...</p>
            </div>
          ) : error ? (
            <div className="p-4 rounded-2xl bg-red-50 text-red-700 text-xs flex items-center gap-2">
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          ) : releases.length === 0 ? (
            <div className="py-12 text-center text-gray-500 text-xs">
              No published releases found for this dataset.
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-xs font-bold uppercase tracking-wider text-gray-400">
                All Releases ({releases.length})
              </p>

              {releases.map((release) => {
                const isSelected = release.id === selectedReleaseId;
                const isWithdrawn = release.status === "withdrawn";

                return (
                  <div
                    key={release.id}
                    className={`rounded-2xl border transition-all overflow-hidden ${
                      isSelected
                        ? "border-gold bg-amber-50/20 shadow-sm"
                        : "border-gray-200 bg-white hover:border-gray-300"
                    }`}
                  >
                    {/* Release Card Header */}
                    <button
                      type="button"
                      onClick={() => setSelectedReleaseId(isSelected ? null : release.id)}
                      className="w-full text-left p-4 flex items-center justify-between"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="font-bold text-sm text-navy">v{release.version}</span>

                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                            isWithdrawn
                              ? "bg-rose-100 text-rose-700"
                              : "bg-emerald-100 text-emerald-800"
                          }`}
                        >
                          {release.status}
                        </span>

                        {release.change_type && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-gray-100 text-gray-600 uppercase">
                            {release.change_type}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-3 text-xs text-gray-400">
                        <span>
                          {release.published_at
                            ? new Date(release.published_at).toLocaleDateString()
                            : "—"}
                        </span>
                        <ChevronDown
                          size={16}
                          className={`transition-transform duration-200 ${
                            isSelected ? "rotate-180 text-gold" : "text-gray-400"
                          }`}
                        />
                      </div>
                    </button>

                    {/* Expanded Release Detail */}
                    {isSelected && (
                      <div className="px-4 pb-4 pt-1 border-t border-gray-100 space-y-4 text-xs">
                        {/* Withdrawn banner */}
                        {isWithdrawn && (
                          <div className="p-3 rounded-xl bg-rose-50 border border-rose-100 text-rose-800 flex items-start gap-2">
                            <ShieldAlert size={16} className="shrink-0 mt-0.5" />
                            <div>
                              <p className="font-bold">This release was withdrawn</p>
                              <p className="mt-0.5 text-[11px]">{release.withdrawal_reason || "No reason specified."}</p>
                            </div>
                          </div>
                        )}

                        {/* Summary & Notes */}
                        {release.change_summary && (
                          <div>
                            <p className="font-semibold text-gray-700">Summary of Changes</p>
                            <p className="text-gray-600 mt-0.5">{release.change_summary}</p>
                          </div>
                        )}

                        {release.release_notes && (
                          <div>
                            <p className="font-semibold text-gray-700">Release Notes</p>
                            <p className="text-gray-600 mt-0.5 whitespace-pre-line text-[11px]">{release.release_notes}</p>
                          </div>
                        )}

                        {/* Persistent Identifiers */}
                        {(release.ordp_version_pid || release.persistent_identifier) && (
                          <div className="p-3 rounded-xl bg-gray-50 border border-gray-200 flex items-center justify-between">
                            <div>
                              <p className="text-[10px] font-semibold text-gray-400 uppercase">Release PID</p>
                              <p className="font-mono text-[11px] font-medium text-slate-900 mt-0.5">
                                {release.ordp_version_pid || release.persistent_identifier}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => copyToClipboard(release.ordp_version_pid || release.persistent_identifier, release.id)}
                              className="p-1.5 rounded-lg text-gray-500 hover:text-navy hover:bg-gray-200 transition"
                              title="Copy PID"
                            >
                              {copiedPid === release.id ? (
                                <Check size={14} className="text-emerald-600" />
                              ) : (
                                <Copy size={14} />
                              )}
                            </button>
                          </div>
                        )}

                        {/* Files in this release */}
                        <div>
                          <p className="font-semibold text-gray-700 mb-2">
                            Release Files ({release.files?.length || 0})
                          </p>
                          <div className="space-y-1.5">
                            {release.files?.map((file) => (
                              <div
                                key={file.logical_file_id}
                                className="flex items-center justify-between p-2.5 rounded-xl bg-gray-50 border border-gray-100"
                              >
                                <div className="min-w-0 pr-2">
                                  <p className="font-medium text-slate-900 truncate">{file.filename}</p>
                                  <p className="text-[10px] text-gray-400">
                                    {formatBytes(file.file_size)} • {file.file_type?.toUpperCase()}
                                  </p>
                                </div>
                                <a
                                  href={datasetsApi.getReleaseFileDownloadUrl(
                                    dataset.id,
                                    release.id,
                                    file.logical_file_id
                                  )}
                                  download
                                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-navy text-white text-[11px] font-semibold hover:bg-navy-light transition shadow-xs shrink-0"
                                >
                                  <Download size={12} />
                                  <span>Download</span>
                                </a>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Actions for this release */}
                        <div className="pt-2 flex items-center justify-between border-t border-gray-100">
                          <button
                            type="button"
                            onClick={() => {
                              setCompareTargetId(release.id);
                              setShowCompareModal(true);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 text-[11px] font-semibold text-gray-700 transition"
                          >
                            <GitCompare size={12} />
                            Compare with other release
                          </button>

                          <Link
                            to={`/datasets/${dataset.id}/releases/${release.id}`}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-navy hover:underline"
                          >
                            <span>Open snapshot page</span>
                            <ExternalLink size={12} />
                          </Link>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Release Comparison Modal */}
        {showCompareModal && (
          <ReleaseCompareModal
            datasetId={dataset.id}
            initialTargetId={compareTargetId}
            onClose={() => setShowCompareModal(false)}
          />
        )}
      </div>
    </div>
  );
}
