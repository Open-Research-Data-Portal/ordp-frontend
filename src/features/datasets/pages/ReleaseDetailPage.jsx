import React, { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import {
  History,
  Download,
  GitCompare,
  AlertTriangle,
  ArrowLeft,
  FileText,
  Calendar,
  Layers,
  ShieldAlert,
  Loader2,
  CheckCircle2,
  ExternalLink,
  Shield,
  FileCode,
} from "lucide-react";
import DashboardAwareLayout from "../../../layouts/DashboardAwareLayout";
import * as datasetsApi from "../hooks/datasetsApi";
import { useAuth } from "../../../context/useAuth";
import PidDoiCard from "../components/PidDoiCard";
import CitationCard from "../components/CitationCard";
import ReleaseCompareModal from "../components/ReleaseCompareModal";

function formatBytes(bytes) {
  if (!bytes && bytes !== 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let val = bytes / 1024;
  let idx = 0;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx++;
  }
  return `${val.toFixed(1)} ${units[idx]}`;
}

export default function ReleaseDetailPage() {
  const { id: datasetId, releaseId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [release, setRelease] = useState(null);
  const [dataset, setDataset] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Compare modal state
  const [showCompareModal, setShowCompareModal] = useState(false);

  // Withdraw modal state
  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const [withdrawReason, setWithdrawReason] = useState("");
  const [withdrawing, setWithdrawing] = useState(false);
  const [withdrawError, setWithdrawError] = useState(null);

  useEffect(() => {
    async function fetchRelease() {
      try {
        setLoading(true);
        setError(null);
        const [relData, dsList] = await Promise.all([
          datasetsApi.getReleaseDetail(datasetId, releaseId),
          datasetsApi.getDatasets({ id: datasetId }).catch(() => null),
        ]);
        setRelease(relData);
        if (dsList?.results?.[0]) {
          setDataset(dsList.results[0]);
        }
      } catch (err) {
        setError(err?.response?.data?.detail || "Failed to load release details.");
      } finally {
        setLoading(false);
      }
    }
    fetchRelease();
  }, [datasetId, releaseId]);

  const handleWithdraw = async (e) => {
    e.preventDefault();
    if (!withdrawReason.trim()) {
      setWithdrawError("Please state a clear reason for withdrawing this release.");
      return;
    }
    try {
      setWithdrawing(true);
      setWithdrawError(null);
      const updated = await datasetsApi.withdrawRelease(datasetId, releaseId, withdrawReason.trim());
      setRelease(updated);
      setShowWithdrawModal(false);
    } catch (err) {
      setWithdrawError(err?.response?.data?.detail || "Failed to withdraw release.");
    } finally {
      setWithdrawing(false);
    }
  };

  const snapshot = release?.metadata_snapshot || {};
  const files = release?.files || [];
  const isWithdrawn = release?.status === "withdrawn";

  // Check if user is authorized to withdraw (owner or admin or reviewer)
  const isOwner = user && dataset && (user.id === dataset.owner?.id || user.username === dataset.owner?.username);
  const isPrivileged = user && (user.role === "admin" || user.role === "reviewer" || user.is_staff);
  const canWithdraw = (isOwner || isPrivileged) && !isWithdrawn;

  return (
    <DashboardAwareLayout>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Navigation Breadcrumb */}
        <div className="flex items-center justify-between">
          <Link
            to={`/datasets/${datasetId}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Latest Dataset
          </Link>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCompareModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 shadow-sm transition"
            >
              <GitCompare className="w-3.5 h-3.5 text-slate-500" />
              Compare Releases
            </button>
            {canWithdraw && (
              <button
                type="button"
                onClick={() => setShowWithdrawModal(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 text-xs font-medium text-rose-700 hover:bg-rose-100 transition"
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                Withdraw Release
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-24 text-slate-400">
            <Loader2 className="w-8 h-8 animate-spin mb-3 text-primary" />
            <p className="text-sm font-medium">Loading historical release snapshot...</p>
          </div>
        ) : error ? (
          <div className="p-6 bg-rose-50 border border-rose-200 rounded-2xl text-rose-800 text-sm">
            <h3 className="font-semibold text-base mb-1">Unable to load release</h3>
            <p>{error}</p>
          </div>
        ) : (
          <>
            {/* Immutability / Status Banner */}
            {isWithdrawn ? (
              <div className="p-4 bg-rose-50 border border-rose-300 rounded-2xl text-rose-800 flex items-start gap-3">
                <ShieldAlert className="w-5 h-5 text-rose-600 mt-0.5 shrink-0" />
                <div>
                  <h3 className="text-sm font-bold uppercase tracking-wider text-rose-900">
                    Release Withdrawn
                  </h3>
                  <p className="text-xs text-rose-700 mt-1">
                    This release was withdrawn on {release.withdrawn_at ? new Date(release.withdrawn_at).toLocaleDateString() : "record"}.
                  </p>
                  {release.withdrawal_reason && (
                    <p className="text-xs text-rose-800 font-medium mt-1 bg-white/60 p-2 rounded border border-rose-200">
                      Reason: {release.withdrawal_reason}
                    </p>
                  )}
                  <p className="text-[11px] text-rose-600 mt-1 italic">
                    Historical record and persistent identifiers are preserved for academic integrity.
                  </p>
                </div>
              </div>
            ) : (
              <div className="p-4 bg-slate-100 border border-slate-300 rounded-2xl text-slate-700 flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <History className="w-5 h-5 text-slate-500 mt-0.5 shrink-0" />
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Viewing Immutable Snapshot of Release v{release.version}
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Published on {new Date(release.published_at).toLocaleDateString()} by {release.published_by?.username || "AASTU ORDP"}.
                      This snapshot reflects the exact metadata and file manifest at the time of publication.
                    </p>
                  </div>
                </div>
                <Link
                  to={`/datasets/${datasetId}`}
                  className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-800 shrink-0 shadow-sm transition"
                >
                  View Current Dataset
                </Link>
              </div>
            )}

            {/* Release Header */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="px-3 py-1 rounded-full text-xs font-bold font-mono uppercase tracking-wider bg-primary/10 text-primary border border-primary/20">
                    Release v{release.version}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase tracking-wider border ${
                      isWithdrawn
                        ? "bg-rose-50 text-rose-700 border-rose-200"
                        : "bg-emerald-50 text-emerald-700 border-emerald-200"
                    }`}
                  >
                    {release.status}
                  </span>
                </div>
                <div className="flex items-center gap-4 text-xs text-slate-500 font-medium">
                  <span className="flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-slate-400" />
                    Published {new Date(release.published_at).toLocaleDateString()}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <FileCode className="w-4 h-4 text-slate-400" />
                    {files.length} {files.length === 1 ? "file" : "files"}
                  </span>
                </div>
              </div>

              <div>
                <h1 className="text-2xl font-bold text-slate-900">
                  {snapshot.title || dataset?.title || "Untitled Dataset Release"}
                </h1>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed whitespace-pre-wrap">
                  {snapshot.description || "No snapshot description recorded."}
                </p>
              </div>

              {/* Keywords */}
              {Array.isArray(snapshot.keywords) && snapshot.keywords.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-2">
                  {snapshot.keywords.map((kw, i) => (
                    <span
                      key={i}
                      className="px-2.5 py-1 bg-slate-100 rounded-md text-xs font-medium text-slate-700"
                    >
                      {kw}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Grid: Identifiers + Citation */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <PidDoiCard
                dataset={dataset}
                release={release}
              />
              <CitationCard
                dataset={dataset}
                release={release}
              />
            </div>

            {/* Frozen File Manifest */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div className="flex items-center gap-2">
                  <FileCode className="w-5 h-5 text-primary" />
                  <h3 className="text-base font-semibold text-slate-800">
                    Release File Manifest (Immutable)
                  </h3>
                </div>
                <span className="text-xs text-slate-500 font-mono">
                  {files.length} {files.length === 1 ? "file" : "files"}
                </span>
              </div>

              {files.length === 0 ? (
                <p className="text-xs text-slate-400 italic py-4">No files recorded for this release.</p>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                  {files.map((file, idx) => {
                    const downloadUrl = datasetsApi.getReleaseFileDownloadUrl(
                      datasetId,
                      releaseId,
                      file.logical_file_id
                    );
                    return (
                      <div
                        key={idx}
                        className="p-4 flex items-center justify-between gap-4 hover:bg-slate-50/70 transition"
                      >
                        <div className="min-w-0 flex items-center gap-3">
                          <span className="p-2 bg-slate-100 rounded-lg text-slate-600 shrink-0">
                            <FileText className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-800 truncate">
                              {file.filename}
                            </p>
                            <p className="text-xs text-slate-500 font-mono">
                              {formatBytes(file.file_size)} • SHA256: {file.checksum_sha256 ? `${file.checksum_sha256.substring(0, 16)}…` : "—"}
                            </p>
                          </div>
                        </div>

                        <a
                          href={downloadUrl}
                          download={file.filename}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary hover:bg-primary/90 text-white text-xs font-medium shadow-sm transition shrink-0"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Download
                        </a>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}

        {/* Release Compare Modal */}
        {showCompareModal && (
          <ReleaseCompareModal
            datasetId={datasetId}
            initialTargetId={releaseId}
            onClose={() => setShowCompareModal(false)}
          />
        )}

        {/* Withdrawal Modal */}
        {showWithdrawModal && (
          <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 space-y-4">
              <div className="flex items-center gap-3 text-rose-700">
                <ShieldAlert className="w-6 h-6" />
                <h3 className="text-base font-bold text-slate-900">Withdraw Release v{release?.version}</h3>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">
                Withdrawing marks this release as retracted for academic or methodology reasons.
                Its persistent identifier (PID/DOI) will remain registered with a prominent withdrawal notice.
              </p>

              {withdrawError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 text-xs">
                  {withdrawError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Reason for Withdrawal *
                </label>
                <textarea
                  rows={3}
                  value={withdrawReason}
                  onChange={(e) => setWithdrawReason(e.target.value)}
                  placeholder="e.g. Critical methodology flaw discovered in tabular processing..."
                  className="w-full text-xs rounded-lg border border-slate-300 p-2.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowWithdrawModal(false)}
                  disabled={withdrawing}
                  className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-medium text-slate-700 transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleWithdraw}
                  disabled={withdrawing}
                  className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-sm transition flex items-center gap-1.5"
                >
                  {withdrawing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Confirm Withdrawal
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardAwareLayout>
  );
}
