import { useState } from "react";
import { Link } from "react-router-dom";
import {
  GitBranch,
  Eye,
  CheckCircle2,
  XCircle,
  AlertCircle,
  FileText,
  Clock,
  Layers,
  Send,
  Loader2,
  Rocket,
  MessageSquare,
  ExternalLink,
} from "lucide-react";
import * as datasetsApi from "../hooks/datasetsApi";
import { useToast } from "../../../context/ToastContext";
import ChangeComparisonView from "./ChangeComparisonView";

function formatDate(dateStr) {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export default function ProposalsQueueTab({ proposals, onRefresh }) {
  const { addToast } = useToast();
  const [selectedProposal, setSelectedProposal] = useState(null);
  const [modalMode, setModalMode] = useState(null); // "detail" | "vote_approve" | "vote_reject" | "request_changes" | "publish"
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [comparison, setComparison] = useState(null);
  const [loadingComparison, setLoadingComparison] = useState(false);
  const [comparisonError, setComparisonError] = useState(null);

  const handleOpenAction = async (proposal, mode) => {
    setSelectedProposal(proposal);
    setModalMode(mode);
    setReason("");
    setComparison(null);
    setComparisonError(null);
    setLoadingComparison(true);
    try {
      const data = await datasetsApi.getProposalComparison(proposal.id);
      setComparison(data);
    } catch (err) {
      console.error("Failed to load proposal comparison in queue modal:", err);
      setComparisonError(err?.response?.data?.detail || "Could not load the computed diff comparison.");
    } finally {
      setLoadingComparison(false);
    }
  };

  const handleCloseModal = () => {
    setSelectedProposal(null);
    setModalMode(null);
    setReason("");
    setComparison(null);
    setComparisonError(null);
  };

  const handleVote = async (voteType) => {
    if (voteType === "reject" && !reason.trim()) {
      addToast("A rejection reason is required.", "error");
      return;
    }

    setSubmitting(true);
    try {
      await datasetsApi.voteOnProposal(selectedProposal.id, {
        vote: voteType,
        reason: reason.trim(),
      });
      addToast(`Vote (${voteType}) recorded successfully!`, "success");
      handleCloseModal();
      if (onRefresh) onRefresh();
    } catch (err) {
      addToast(err?.response?.data?.detail || "Failed to submit vote.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestChanges = async () => {
    if (!reason.trim()) {
      addToast("An explanation of requested changes is required.", "error");
      return;
    }

    setSubmitting(true);
    try {
      await datasetsApi.requestProposalChanges(selectedProposal.id, reason.trim());
      addToast("Changes requested and returned to submitter.", "success");
      handleCloseModal();
      if (onRefresh) onRefresh();
    } catch (err) {
      addToast(err?.response?.data?.detail || "Failed to request changes.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handlePublish = async () => {
    setSubmitting(true);
    try {
      await datasetsApi.publishProposal(selectedProposal.id);
      addToast("Proposal successfully published as a new immutable release!", "success");
      handleCloseModal();
      if (onRefresh) onRefresh();
    } catch (err) {
      addToast(err?.response?.data?.detail || "Failed to publish proposal release.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  if (!proposals || proposals.length === 0) {
    return (
      <div className="py-16 text-center text-gray-500">
        <GitBranch className="w-12 h-12 text-gray-300 mx-auto mb-3" />
        <p className="font-semibold text-navy text-sm">No Pending Dataset Proposals</p>
        <p className="text-xs text-gray-400 mt-1">All version revision proposals have been reviewed.</p>
      </div>
    );
  }

  return (
    <div className="divide-y divide-gray-100">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-xs uppercase text-gray-500 bg-gray-50/80">
            <tr>
              <th className="px-5 py-3.5 text-left font-semibold">Dataset & Version Target</th>
              <th className="px-5 py-3.5 text-left font-semibold">Change Summary</th>
              <th className="px-5 py-3.5 text-left font-semibold">Submitter</th>
              <th className="px-5 py-3.5 text-left font-semibold">Review Progress</th>
              <th className="px-5 py-3.5 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {proposals.map((prop) => {
              const changeTypeBadgeColor = {
                patch: "bg-emerald-50 text-emerald-700 border-emerald-200",
                minor: "bg-blue-50 text-blue-700 border-blue-200",
                major: "bg-purple-50 text-purple-700 border-purple-200",
              }[prop.declared_change_type || "minor"] || "bg-gray-100 text-gray-700 border-gray-200";

              return (
                <tr key={prop.id} className="hover:bg-slate-50/60 transition-colors">
                  {/* Dataset & Target */}
                  <td className="px-5 py-4">
                    <p className="font-semibold text-navy">{prop.dataset_title || "Untitled Dataset"}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-[11px] font-mono text-gray-400">
                        Base: v{prop.base_release_version || "1.0.0"}
                      </span>
                      <span className="text-gray-300">→</span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border uppercase ${changeTypeBadgeColor}`}>
                        {prop.declared_change_type || "minor"}
                      </span>
                      {prop.file_count > 0 && (
                        <span className="text-[10px] text-gray-500 font-medium bg-gray-100 px-1.5 py-0.5 rounded">
                          {prop.file_count} files
                        </span>
                      )}
                    </div>
                  </td>

                  {/* Summary */}
                  <td className="px-5 py-4 max-w-xs">
                    <p className="text-xs text-gray-700 line-clamp-2">{prop.change_summary || "No summary provided."}</p>
                    {prop.release_notes && (
                      <p className="text-[11px] text-gray-400 line-clamp-1 mt-0.5 italic">Notes: {prop.release_notes}</p>
                    )}
                  </td>

                  {/* Submitter */}
                  <td className="px-5 py-4">
                    <p className="text-xs font-medium text-gray-800">{prop.submitted_by?.name || "Submitter"}</p>
                    <p className="text-[11px] text-gray-400">{prop.submitted_by?.email || "—"}</p>
                    <p className="text-[10px] text-gray-400 mt-0.5">{formatDate(prop.submitted_at || prop.created_at)}</p>
                  </td>

                  {/* Review Progress */}
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-semibold text-emerald-600">+{prop.approve_votes || 0}</span>
                      <span className="text-gray-300">/</span>
                      <span className="font-semibold text-rose-600">-{prop.reject_votes || 0}</span>
                    </div>
                    {prop.has_voted ? (
                      <span className="inline-block mt-1 text-[10px] font-bold text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
                        Voted
                      </span>
                    ) : (
                      <span className="inline-block mt-1 text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full">
                        Awaiting Your Vote
                      </span>
                    )}
                  </td>

                  {/* Action buttons */}
                  <td className="px-5 py-4 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <Link
                        to={`/datasets/${prop.dataset_id}/proposals/${prop.id}`}
                        className="px-2.5 py-1.5 rounded-lg border border-gray-200 text-gray-600 hover:text-navy hover:bg-gray-100 text-xs font-medium transition"
                        title="Open Full Proposal Page & Diff"
                      >
                        <ExternalLink size={14} />
                      </Link>

                      <button
                        type="button"
                        onClick={() => handleOpenAction(prop, "detail")}
                        className="px-2.5 py-1.5 rounded-lg border border-gray-200 text-gray-600 hover:text-navy hover:bg-gray-100 text-xs font-medium transition"
                        title="View Quick Preview"
                      >
                        <Eye size={14} />
                      </button>

                      {prop.status === "approved" ? (
                        <button
                          type="button"
                          onClick={() => handleOpenAction(prop, "publish")}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition shadow-xs"
                        >
                          <Rocket size={13} />
                          <span>Publish Release</span>
                        </button>
                      ) : !prop.has_voted ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleOpenAction(prop, "vote_approve")}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100 text-xs font-semibold transition"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenAction(prop, "vote_reject")}
                            className="px-2.5 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 text-xs font-semibold transition"
                          >
                            Reject
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenAction(prop, "request_changes")}
                            className="px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 hover:bg-amber-100 text-xs font-semibold transition"
                          >
                            Changes
                          </button>
                        </>
                      ) : (
                        <span className="text-xs text-gray-400 font-medium">Completed</span>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Action / Detail Modal */}
      {selectedProposal && modalMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy/60 backdrop-blur-xs animate-fade-in">
          <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white rounded-3xl shadow-2xl border border-gray-100 p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold text-navy">
                  {modalMode === "detail" && "Proposal Details & Computed Diff"}
                  {modalMode === "vote_approve" && "Approve Revision Proposal"}
                  {modalMode === "vote_reject" && "Reject Revision Proposal"}
                  {modalMode === "request_changes" && "Request Changes from Submitter"}
                  {modalMode === "publish" && "Publish as Immutable Release"}
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">{selectedProposal.dataset_title}</p>
                <Link
                  to={`/datasets/${selectedProposal.dataset_id}/proposals/${selectedProposal.id}`}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:underline mt-0.5"
                >
                  <span>Open Full Proposal Page</span>
                  <ExternalLink size={11} />
                </Link>
              </div>
              <button
                type="button"
                onClick={handleCloseModal}
                className="p-1.5 rounded-xl text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition"
              >
                ✕
              </button>
            </div>

            {/* Computed Diff Preview */}
            {loadingComparison ? (
              <div className="py-6 text-center space-y-2 bg-gray-50 rounded-2xl border border-gray-100">
                <Loader2 className="w-5 h-5 animate-spin mx-auto text-navy" />
                <p className="text-xs text-gray-500 font-medium">Computing proposal diff against base release...</p>
              </div>
            ) : comparisonError ? (
              <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-700">
                <p className="font-semibold">Failed to load diff comparison</p>
                <p className="mt-0.5">{comparisonError}</p>
              </div>
            ) : comparison ? (
              <div className="max-h-72 overflow-y-auto pr-1 border border-gray-200 rounded-2xl p-4 bg-slate-50/50">
                <ChangeComparisonView
                  metadataDiff={comparison.metadata_diff}
                  fileDiff={comparison.file_diff}
                  classification={comparison.classification}
                  releaseNotes={selectedProposal.release_notes}
                  changeSummary={selectedProposal.change_summary}
                  baseVersion={selectedProposal.base_release_version || "1.0.0"}
                  targetVersion="Proposed Revision"
                />
              </div>
            ) : null}

            {/* Proposal Detail View */}
            {modalMode === "detail" && (
              <div className="space-y-3 text-xs">
                <div className="p-3 rounded-xl bg-gray-50 space-y-2">
                  <div className="flex justify-between">
                    <span className="text-gray-500">Base Release:</span>
                    <span className="font-mono font-medium">v{selectedProposal.base_release_version || "1.0.0"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Declared Change:</span>
                    <span className="font-semibold uppercase">{selectedProposal.declared_change_type}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Files Count:</span>
                    <span className="font-medium">{selectedProposal.file_count || 0}</span>
                  </div>
                </div>

                <div>
                  <p className="font-semibold text-gray-700">Change Summary:</p>
                  <p className="text-gray-600 mt-0.5 p-2.5 rounded-lg bg-gray-50 border border-gray-100">
                    {selectedProposal.change_summary || "—"}
                  </p>
                </div>

                {selectedProposal.release_notes && (
                  <div>
                    <p className="font-semibold text-gray-700">Release Notes:</p>
                    <p className="text-gray-600 mt-0.5 p-2.5 rounded-lg bg-gray-50 border border-gray-100 whitespace-pre-line">
                      {selectedProposal.release_notes}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Vote Approve */}
            {modalMode === "vote_approve" && (
              <div className="space-y-3 text-xs">
                <p className="text-gray-600">
                  Are you sure you want to approve this proposal? You may optionally provide a comment for the audit trail.
                </p>
                <textarea
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Optional approval comments..."
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs focus:outline-none focus:border-gold resize-none"
                />
              </div>
            )}

            {/* Vote Reject */}
            {modalMode === "vote_reject" && (
              <div className="space-y-3 text-xs">
                <p className="text-gray-600">
                  Please specify why this proposal is being rejected. This feedback will be sent to the submitter.
                </p>
                <textarea
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Mandatory rejection reason..."
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs focus:outline-none focus:border-red-400 resize-none"
                />
              </div>
            )}

            {/* Request Changes */}
            {modalMode === "request_changes" && (
              <div className="space-y-3 text-xs">
                <p className="text-gray-600">
                  Move this proposal back to draft status so the submitter can revise and resubmit.
                </p>
                <textarea
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Explain what needs to be changed or corrected..."
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs focus:outline-none focus:border-amber-400 resize-none"
                />
              </div>
            )}

            {/* Publish Release */}
            {modalMode === "publish" && (
              <div className="space-y-3 text-xs">
                <p className="text-gray-600">
                  This proposal has met reviewer quorum and has been approved. Publishing will mint an immutable release,
                  generate ORDP PIDs, and notify watchers and subscribers.
                </p>
              </div>
            )}

            {/* Modal Buttons */}
            <div className="pt-3 border-t border-gray-100 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={handleCloseModal}
                disabled={submitting}
                className="px-4 py-2 border border-gray-200 text-gray-700 rounded-xl text-xs font-semibold hover:bg-gray-100 transition disabled:opacity-50"
              >
                Cancel
              </button>

              {modalMode === "vote_approve" && (
                <button
                  type="button"
                  onClick={() => handleVote("approve")}
                  disabled={submitting}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold transition disabled:opacity-50 flex items-center gap-1.5"
                >
                  {submitting && <Loader2 size={13} className="animate-spin" />}
                  <span>Confirm Approval</span>
                </button>
              )}

              {modalMode === "vote_reject" && (
                <button
                  type="button"
                  onClick={() => handleVote("reject")}
                  disabled={submitting || !reason.trim()}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold transition disabled:opacity-50 flex items-center gap-1.5"
                >
                  {submitting && <Loader2 size={13} className="animate-spin" />}
                  <span>Confirm Rejection</span>
                </button>
              )}

              {modalMode === "request_changes" && (
                <button
                  type="button"
                  onClick={handleRequestChanges}
                  disabled={submitting || !reason.trim()}
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-semibold transition disabled:opacity-50 flex items-center gap-1.5"
                >
                  {submitting && <Loader2 size={13} className="animate-spin" />}
                  <span>Send Change Request</span>
                </button>
              )}

              {modalMode === "publish" && (
                <button
                  type="button"
                  onClick={handlePublish}
                  disabled={submitting}
                  className="px-4 py-2 bg-navy hover:bg-navy-light text-white rounded-xl text-xs font-semibold transition disabled:opacity-50 flex items-center gap-1.5"
                >
                  {submitting && <Loader2 size={13} className="animate-spin" />}
                  <span>Publish Release Now</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
