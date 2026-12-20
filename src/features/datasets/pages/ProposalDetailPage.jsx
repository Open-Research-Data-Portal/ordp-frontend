import React, { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import {
  FileText,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ArrowLeft,
  Send,
  Trash2,
  RotateCcw,
  Check,
  X,
  MessageSquare,
  ShieldCheck,
  Layers,
  Loader2,
  Calendar,
  User,
  GitBranch,
  Rocket,
  AlertTriangle,
} from "lucide-react";
import DashboardAwareLayout from "../../../layouts/DashboardAwareLayout";
import * as datasetsApi from "../hooks/datasetsApi";
import { useAuth } from "../../../context/useAuth";
import ChangeComparisonView from "../components/ChangeComparisonView";

const STATUS_CONFIG = {
  draft: { label: "Draft", badge: "bg-slate-100 text-slate-700 border-slate-300" },
  submitted: { label: "Submitted for Review", badge: "bg-blue-50 text-blue-700 border-blue-200" },
  under_review: { label: "Under Review", badge: "bg-indigo-50 text-indigo-700 border-indigo-200" },
  changes_requested: { label: "Changes Requested", badge: "bg-amber-50 text-amber-700 border-amber-200" },
  approved: { label: "Approved", badge: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  published: { label: "Published", badge: "bg-emerald-100 text-emerald-800 border-emerald-300" },
  rejected: { label: "Rejected", badge: "bg-rose-50 text-rose-700 border-rose-200" },
  cancelled: { label: "Cancelled", badge: "bg-slate-100 text-slate-500 border-slate-200" },
  superseded: { label: "Superseded", badge: "bg-slate-100 text-slate-500 border-slate-200" },
};

export default function ProposalDetailPage() {
  const { id: datasetId, proposalId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [proposal, setProposal] = useState(null);
  const [comparison, setComparison] = useState(null);
  const [loading, setLoading] = useState(true);
  const [comparisonLoading, setComparisonLoading] = useState(false);
  const [comparisonError, setComparisonError] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState(null);
  const [actionMessage, setActionMessage] = useState(null);

  // Modals / forms
  const [showVoteModal, setShowVoteModal] = useState(false);
  const [voteChoice, setVoteChoice] = useState("approve"); // "approve" | "reject"
  const [voteReason, setVoteReason] = useState("");

  const [showRequestChangesModal, setShowRequestChangesModal] = useState(false);
  const [changeRequestReason, setChangeRequestReason] = useState("");

  const [showPublishModal, setShowPublishModal] = useState(false);
  const [finalChangeType, setFinalChangeType] = useState("patch");

  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState("");

  const [showTieBreakModal, setShowTieBreakModal] = useState(false);
  const [tieBreakDecision, setTieBreakDecision] = useState("approved");
  const [tieBreakReason, setTieBreakReason] = useState("");

  const fetchComparison = async (pId) => {
    try {
      setComparisonLoading(true);
      setComparisonError(null);
      const compData = await datasetsApi.getProposalComparison(pId);
      setComparison(compData);
      if (compData?.classification?.minimum_change_type) {
        setFinalChangeType(compData.classification.minimum_change_type);
      }
    } catch (err) {
      console.error("Proposal comparison load error:", err);
      setComparisonError(
        err?.response?.data?.detail || "Failed to load the computed proposal diff comparison."
      );
    } finally {
      setComparisonLoading(false);
    }
  };

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);
      const propData = await datasetsApi.getProposalDetail(proposalId);
      setProposal(propData);
      await fetchComparison(proposalId);
    } catch (err) {
      setError(err?.response?.data?.detail || "Failed to load proposal details.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [proposalId]);

  // Submitter Actions
  const handleSubmitForReview = async () => {
    try {
      setActionLoading(true);
      setActionMessage(null);
      await datasetsApi.submitDatasetProposal(proposalId);
      await loadData();
      setActionMessage({ type: "success", text: "Proposal submitted for review." });
    } catch (err) {
      setActionMessage({ type: "error", text: err?.response?.data?.detail || "Failed to submit proposal." });
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancelProposal = async () => {
    try {
      setActionLoading(true);
      setActionMessage(null);
      await datasetsApi.cancelDatasetProposal(proposalId, cancelReason);
      setShowCancelModal(false);
      await loadData();
      setActionMessage({ type: "success", text: "Proposal cancelled." });
    } catch (err) {
      setActionMessage({ type: "error", text: err?.response?.data?.detail || "Failed to cancel proposal." });
    } finally {
      setActionLoading(false);
    }
  };

  const handleResubmit = async () => {
    try {
      setActionLoading(true);
      setActionMessage(null);
      await datasetsApi.resubmitProposal(proposalId);
      await loadData();
      setActionMessage({ type: "success", text: "Proposal resubmitted for review." });
    } catch (err) {
      setActionMessage({ type: "error", text: err?.response?.data?.detail || "Failed to resubmit proposal." });
    } finally {
      setActionLoading(false);
    }
  };

  const handleRebase = async () => {
    try {
      setActionLoading(true);
      setActionMessage(null);
      await datasetsApi.rebaseStaleProposal(proposalId);
      await loadData();
      setActionMessage({ type: "success", text: "Proposal successfully rebased onto latest published release." });
    } catch (err) {
      setActionMessage({ type: "error", text: err?.response?.data?.detail || "Failed to rebase proposal." });
    } finally {
      setActionLoading(false);
    }
  };

  // Reviewer Actions
  const handleVote = async () => {
    try {
      setActionLoading(true);
      setActionMessage(null);
      await datasetsApi.voteOnProposal(proposalId, { vote: voteChoice, reason: voteReason });
      setShowVoteModal(false);
      setVoteReason("");
      await loadData();
      setActionMessage({ type: "success", text: `Vote '${voteChoice}' recorded.` });
    } catch (err) {
      setActionMessage({ type: "error", text: err?.response?.data?.detail || "Failed to record vote." });
    } finally {
      setActionLoading(false);
    }
  };

  const handleRequestChanges = async () => {
    if (!changeRequestReason.trim()) {
      setActionMessage({ type: "error", text: "Please enter reasons for requesting changes." });
      return;
    }
    try {
      setActionLoading(true);
      setActionMessage(null);
      await datasetsApi.requestProposalChanges(proposalId, changeRequestReason.trim());
      setShowRequestChangesModal(false);
      setChangeRequestReason("");
      await loadData();
      setActionMessage({ type: "success", text: "Changes requested from author." });
    } catch (err) {
      setActionMessage({ type: "error", text: err?.response?.data?.detail || "Failed to request changes." });
    } finally {
      setActionLoading(false);
    }
  };

  const handlePublish = async () => {
    try {
      setActionLoading(true);
      setActionMessage(null);
      const newRelease = await datasetsApi.publishProposal(proposalId, { final_change_type: finalChangeType });
      setShowPublishModal(false);
      setActionMessage({ type: "success", text: `Release v${newRelease.version} published successfully!` });
      setTimeout(() => {
        navigate(`/datasets/${datasetId}/releases/${newRelease.id}`);
      }, 1500);
    } catch (err) {
      setActionMessage({ type: "error", text: err?.response?.data?.detail || "Failed to publish release." });
    } finally {
      setActionLoading(false);
    }
  };

  const handleResolveTie = async () => {
    if (!tieBreakReason.trim()) {
      setActionMessage({ type: "error", text: "A documented rationale is required to resolve a tied vote." });
      return;
    }
    try {
      setActionLoading(true);
      setActionMessage(null);
      await datasetsApi.resolveProposalTie(proposalId, {
        decision: tieBreakDecision,
        reason: tieBreakReason.trim(),
      });
      setShowTieBreakModal(false);
      await loadData();
      setActionMessage({ type: "success", text: `Voting tie resolved: proposal ${tieBreakDecision}.` });
    } catch (err) {
      setActionMessage({ type: "error", text: err?.response?.data?.detail || "Failed to resolve voting tie." });
    } finally {
      setActionLoading(false);
    }
  };

  const isSubmitter = user && proposal && (user.id === proposal.submitted_by?.id || user.username === proposal.submitted_by?.username);
  const isReviewerOrAdmin = user && (user.role === "reviewer" || user.role === "admin" || user.is_staff || user.profile?.roles?.some(r => ["reviewer", "admin"].includes(r.role)));
  const isAdmin = user && (user.role === "admin" || user.is_staff || user.profile?.roles?.some(r => r.role === "admin"));
  const approvalsCount = proposal?.votes?.filter(v => v.vote === "approve")?.length || 0;
  const rejectionsCount = proposal?.votes?.filter(v => v.vote === "reject")?.length || 0;
  const isVotingTied = approvalsCount > 0 && approvalsCount === rejectionsCount && ["pending_review", "submitted", "under_review"].includes(proposal?.status);
  const statusCfg = STATUS_CONFIG[proposal?.status] || { label: proposal?.status || "Unknown", badge: "bg-slate-100 text-slate-700 border-slate-300" };

  return (
    <DashboardAwareLayout>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Breadcrumb */}
        <div className="flex items-center justify-between">
          <Link
            to={`/datasets/${datasetId}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Dataset
          </Link>

          <span className="text-xs text-slate-400 font-mono">
            ID: {proposalId}
          </span>
        </div>

        {/* Action feedback toast */}
        {actionMessage && (
          <div
            className={`p-4 rounded-xl border flex items-center justify-between text-xs font-medium ${
              actionMessage.type === "success"
                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                : "bg-rose-50 text-rose-800 border-rose-200"
            }`}
          >
            <span>{actionMessage.text}</span>
            <button
              type="button"
              onClick={() => setActionMessage(null)}
              className="p-1 hover:opacity-70"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {loading ? (
          <div className="flex flex-col items-center justify-center py-24 text-slate-400">
            <Loader2 className="w-8 h-8 animate-spin mb-3 text-primary" />
            <p className="text-sm font-medium">Loading revision proposal...</p>
          </div>
        ) : error ? (
          <div className="p-6 bg-rose-50 border border-rose-200 rounded-2xl text-rose-800 text-sm">
            <h3 className="font-semibold text-base mb-1">Unable to load proposal</h3>
            <p>{error}</p>
          </div>
        ) : proposal ? (
          <>
            {/* Stale Warning Banner */}
            {proposal?.is_stale && (
              <div className="p-4 bg-amber-50 border border-amber-300 rounded-2xl text-amber-900 flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-amber-600 mt-0.5 shrink-0" />
                  <div>
                    <h4 className="text-sm font-bold">Proposal is Stale</h4>
                    <p className="text-xs text-amber-800 mt-0.5">
                      A newer dataset release has been published since this proposal was created on base release v{proposal.base_release_version || "1.0.0"}.
                      Rebase to synchronize your proposed changes with the latest published snapshot.
                    </p>
                  </div>
                </div>
                {isSubmitter && (
                  <button
                    type="button"
                    onClick={handleRebase}
                    disabled={actionLoading}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shadow-sm transition shrink-0"
                  >
                    {actionLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <RotateCcw className="w-3.5 h-3.5" />
                    Rebase Proposal
                  </button>
                )}
              </div>
            )}

            {/* Proposal Header Card */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider border ${statusCfg.badge}`}>
                    {statusCfg.label}
                  </span>
                  <span className="px-3 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200 flex items-center gap-1.5">
                    <GitBranch className="w-3.5 h-3.5 text-slate-500" />
                    Base Release: v{proposal.base_release_version || "1.0.0"}
                  </span>
                </div>

                <div className="flex items-center gap-4 text-xs text-slate-500 font-medium">
                  <span className="flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-slate-400" />
                    {proposal.submitted_by?.username || "Author"}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    Created {new Date(proposal.created_at).toLocaleDateString()}
                  </span>
                </div>
              </div>

              <div>
                <h1 className="text-2xl font-bold text-slate-900">
                  {proposal.dataset_title || "Dataset Revision Proposal"}
                </h1>
                {proposal.change_summary && (
                  <div className="mt-3 p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-700 space-y-1">
                    <span className="font-semibold text-slate-900 block">Change Summary:</span>
                    <p className="leading-relaxed">{proposal.change_summary}</p>
                  </div>
                )}
                {proposal.release_notes && (
                  <div className="mt-2 p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-700 space-y-1">
                    <span className="font-semibold text-slate-900 block">Release Notes:</span>
                    <p className="leading-relaxed whitespace-pre-wrap">{proposal.release_notes}</p>
                  </div>
                )}
              </div>

              {/* Action Toolbar */}
              <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span>Declared change type: </span>
                  <span className="font-semibold uppercase text-slate-800">
                    {proposal.declared_change_type || "Auto-detected"}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {/* Submitter actions */}
                  {isSubmitter && (proposal.status === "draft" || proposal.status === "changes_requested") && (
                    <Link
                      to={`/datasets/${datasetId}/proposals/${proposalId}/edit`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-100 text-xs font-semibold text-slate-700 transition"
                    >
                      <Layers className="w-3.5 h-3.5" />
                      Edit in Workspace
                    </Link>
                  )}

                  {isSubmitter && proposal.status === "draft" && (
                    <>
                      <button
                        type="button"
                        onClick={() => setShowCancelModal(true)}
                        disabled={actionLoading}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-100 text-xs font-medium text-slate-700 transition"
                      >
                        Cancel Proposal
                      </button>
                      <button
                        type="button"
                        onClick={handleSubmitForReview}
                        disabled={actionLoading}
                        className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-primary hover:bg-primary/90 text-white text-xs font-semibold shadow-sm transition"
                      >
                        {actionLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                        Submit for Review
                      </button>
                    </>
                  )}

                  {isSubmitter && proposal.status === "changes_requested" && (
                    <button
                      type="button"
                      onClick={handleResubmit}
                      disabled={actionLoading}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shadow-sm transition"
                    >
                      {actionLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RotateCcw className="w-3.5 h-3.5" />}
                      Resubmit Revised Changes
                    </button>
                  )}

                  {/* Reviewer / Admin actions */}
                  {isReviewerOrAdmin && (proposal.status === "submitted" || proposal.status === "under_review") && (
                    <>
                      <button
                        type="button"
                        onClick={() => setShowRequestChangesModal(true)}
                        disabled={actionLoading}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-medium transition"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        Request Changes
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setVoteChoice("approve");
                          setShowVoteModal(true);
                        }}
                        disabled={actionLoading}
                        className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Vote on Proposal
                      </button>
                    </>
                  )}

                  {isReviewerOrAdmin && proposal.status === "approved" && (
                    <button
                      type="button"
                      onClick={() => setShowPublishModal(true)}
                      disabled={actionLoading}
                      className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md transition"
                    >
                      <Rocket className="w-4 h-4" />
                      Publish New Release
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Change Comparison (Metadata & Files) */}
            {comparisonLoading ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm text-center space-y-3">
                <Loader2 className="w-6 h-6 animate-spin mx-auto text-primary" />
                <p className="text-xs text-slate-600 font-medium">
                  Computing version diff and SemVer classification against base release...
                </p>
              </div>
            ) : comparisonError ? (
              <div className="bg-white rounded-2xl border border-rose-200 p-6 shadow-sm">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                    <div>
                      <h4 className="text-sm font-bold text-rose-900">Diff Comparison Error</h4>
                      <p className="text-xs text-rose-700 mt-1">{comparisonError}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => fetchComparison(proposalId)}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shrink-0 transition"
                  >
                    Retry Loading Diff
                  </button>
                </div>
              </div>
            ) : comparison ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <div className="flex items-center gap-2">
                    <Layers className="w-5 h-5 text-primary" />
                    <h3 className="text-base font-semibold text-slate-800">
                      Proposed Changes vs Base Release v{proposal.base_release_version || "1.0.0"}
                    </h3>
                  </div>
                  <span className="text-xs text-slate-500">
                    Status: <strong className="text-slate-800 uppercase">{proposal.status}</strong>
                  </span>
                </div>

                <ChangeComparisonView
                  metadataDiff={comparison.metadata_diff}
                  fileDiff={comparison.file_diff}
                  classification={comparison.classification}
                  releaseNotes={proposal.release_notes}
                  changeSummary={proposal.change_summary}
                  baseVersion={proposal.base_release_version || "1.0.0"}
                  targetVersion="Proposed Revision"
                />
              </div>
            ) : (
              <div className="p-6 bg-slate-50 border border-slate-200 rounded-2xl text-center text-xs text-slate-500">
                Diff comparison is being computed or unavailable.
              </div>
            )}

            {/* Voting / Review Quorum Panel */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-primary" />
                  <h3 className="text-base font-semibold text-slate-800">Review & Voting Activity</h3>
                </div>
                <div className="text-xs text-slate-500">
                  {proposal.votes?.length || 0} {proposal.votes?.length === 1 ? "vote cast" : "votes cast"}
                </div>
              </div>

              {/* Voting Tie Alert & Resolution */}
              {isVotingTied && (
                <div className="p-4 bg-amber-50 border border-amber-300 rounded-xl flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
                    <div>
                      <h4 className="text-xs font-bold text-amber-900">Voting Tie Reached</h4>
                      <p className="text-xs text-amber-800 mt-0.5">
                        Voting has reached a tie ({approvalsCount} approve, {rejectionsCount} reject). An administrative tie-break resolution with rationale is required to proceed.
                      </p>
                    </div>
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => setShowTieBreakModal(true)}
                      className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-sm transition shrink-0"
                    >
                      Resolve Tie
                    </button>
                  )}
                </div>
              )}

              {proposal.votes && proposal.votes.length > 0 ? (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                  {proposal.votes.map((v, i) => (
                    <div key={i} className="p-3.5 flex items-start justify-between gap-3 text-xs bg-white">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              v.vote === "approve"
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-rose-100 text-rose-800"
                            }`}
                          >
                            {v.vote}
                          </span>
                          <span className="font-semibold text-slate-800">
                            {v.reviewer_name || v.reviewer?.username || "Reviewer"}
                          </span>
                          <span className="text-slate-400">
                            {new Date(v.created_at).toLocaleDateString()}
                          </span>
                        </div>
                        {v.reason && <p className="text-slate-600 pl-1">{v.reason}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400 italic py-2">
                  No votes have been recorded for this proposal yet.
                </p>
              )}
            </div>
          </>
        ) : null}

        {/* Voting Modal */}
        {showVoteModal && (
          <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 space-y-4">
              <h3 className="text-base font-bold text-slate-900">Cast Reviewer Vote</h3>

              {comparison && (
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-700">Proposal Diff Summary</span>
                    <span className="font-bold uppercase text-[10px] px-2 py-0.5 rounded bg-white border text-slate-800">
                      {comparison.classification?.minimum_change_type || "patch"} Recommended
                    </span>
                  </div>
                  <p className="text-slate-600">
                    {comparison.metadata_diff?.changed_count || 0} metadata fields modified • {
                      (comparison.file_diff?.added?.length || 0) +
                      (comparison.file_diff?.replaced?.length || 0) +
                      (comparison.file_diff?.removed?.length || 0)
                    } file changes
                  </p>
                </div>
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setVoteChoice("approve")}
                  className={`flex-1 py-2 rounded-lg text-xs font-bold border transition ${
                    voteChoice === "approve"
                      ? "bg-emerald-600 text-white border-emerald-600"
                      : "bg-slate-50 text-slate-700 border-slate-300"
                  }`}
                >
                  Approve Proposal
                </button>
                <button
                  type="button"
                  onClick={() => setVoteChoice("reject")}
                  className={`flex-1 py-2 rounded-lg text-xs font-bold border transition ${
                    voteChoice === "reject"
                      ? "bg-rose-600 text-white border-rose-600"
                      : "bg-slate-50 text-slate-700 border-slate-300"
                  }`}
                >
                  Reject Proposal
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Reason or Feedback (Optional)
                </label>
                <textarea
                  rows={3}
                  value={voteReason}
                  onChange={(e) => setVoteReason(e.target.value)}
                  placeholder="Review comments or rationale..."
                  className="w-full text-xs rounded-lg border border-slate-300 p-2.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowVoteModal(false)}
                  disabled={actionLoading}
                  className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleVote}
                  disabled={actionLoading}
                  className="px-4 py-2 rounded-lg bg-primary hover:bg-primary/90 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  {actionLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Submit Vote
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Request Changes Modal */}
        {showRequestChangesModal && (
          <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 space-y-4">
              <h3 className="text-base font-bold text-slate-900">Request Changes from Author</h3>
              <p className="text-xs text-slate-600">
                This will move the proposal to "Changes Requested" and notify the author to update files or metadata.
              </p>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Requested Changes *
                </label>
                <textarea
                  rows={4}
                  value={changeRequestReason}
                  onChange={(e) => setChangeRequestReason(e.target.value)}
                  placeholder="Detail the corrections or additional files needed before approval..."
                  className="w-full text-xs rounded-lg border border-slate-300 p-2.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowRequestChangesModal(false)}
                  disabled={actionLoading}
                  className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleRequestChanges}
                  disabled={actionLoading}
                  className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  {actionLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Send Request
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Publish Modal */}
        {showPublishModal && (
          <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 space-y-4">
              <div className="flex items-center gap-2 text-emerald-700">
                <Rocket className="w-5 h-5" />
                <h3 className="text-base font-bold text-slate-900">Publish Approved Release</h3>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Publishing will create an immutable snapshot release and trigger persistent identifier registration (PID/DOI).
              </p>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Final SemVer Change Type
                </label>
                <select
                  value={finalChangeType}
                  onChange={(e) => setFinalChangeType(e.target.value)}
                  className="w-full text-xs font-medium rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                >
                  <option value="patch">Patch (Meaning-preserving metadata or correction)</option>
                  <option value="minor">Minor (Backward-compatible file additions or features)</option>
                  <option value="major">Major (Breaking changes, file removals, semantic changes)</option>
                </select>
                <p className="text-[11px] text-slate-400 mt-1">
                  Recommended minimum: {comparison?.classification?.minimum_change_type || "patch"}
                </p>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPublishModal(false)}
                  disabled={actionLoading}
                  className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handlePublish}
                  disabled={actionLoading}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm"
                >
                  {actionLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Confirm & Publish
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Cancel Modal */}
        {showCancelModal && (
          <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 space-y-4">
              <h3 className="text-base font-bold text-slate-900">Cancel Revision Proposal</h3>
              <p className="text-xs text-slate-600">
                Are you sure you want to cancel this draft proposal? This action cannot be undone.
              </p>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Reason for Cancellation (Optional)
                </label>
                <textarea
                  rows={2}
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Optional reason..."
                  className="w-full text-xs rounded-lg border border-slate-300 p-2 text-slate-800"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCancelModal(false)}
                  disabled={actionLoading}
                  className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-medium text-slate-700"
                >
                  Keep Proposal
                </button>
                <button
                  type="button"
                  onClick={handleCancelProposal}
                  disabled={actionLoading}
                  className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm"
                >
                  {actionLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Confirm Cancel
                </button>
              </div>
            </div>
          </div>
        )}
        {/* Tie Break Modal */}
        {showTieBreakModal && (
          <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 space-y-4">
              <div className="flex items-center gap-2 text-amber-700">
                <AlertTriangle className="w-5 h-5" />
                <h3 className="text-base font-bold text-slate-900">Resolve Voting Tie</h3>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                As an administrator, you may resolve this voting deadlock. Your decision and documented rationale will be recorded in the immutable proposal audit trail.
              </p>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tie-Break Determination *
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setTieBreakDecision("approved")}
                    className={`flex-1 py-2 rounded-lg text-xs font-bold border transition ${
                      tieBreakDecision === "approved"
                        ? "bg-emerald-600 text-white border-emerald-600"
                        : "bg-slate-50 text-slate-700 border-slate-300"
                    }`}
                  >
                    Approve Proposal
                  </button>
                  <button
                    type="button"
                    onClick={() => setTieBreakDecision("rejected")}
                    className={`flex-1 py-2 rounded-lg text-xs font-bold border transition ${
                      tieBreakDecision === "rejected"
                        ? "bg-rose-600 text-white border-rose-600"
                        : "bg-slate-50 text-slate-700 border-slate-300"
                    }`}
                  >
                    Reject Proposal
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Documented Rationale *
                </label>
                <textarea
                  rows={3}
                  value={tieBreakReason}
                  onChange={(e) => setTieBreakReason(e.target.value)}
                  placeholder="Explain the administrative justification for breaking the tie..."
                  className="w-full text-xs rounded-lg border border-slate-300 p-2.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowTieBreakModal(false)}
                  disabled={actionLoading}
                  className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleResolveTie}
                  disabled={actionLoading}
                  className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm"
                >
                  {actionLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Record Tie Resolution
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardAwareLayout>
  );
}
