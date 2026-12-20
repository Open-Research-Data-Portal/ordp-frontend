import React, { useState } from "react";
import { X, Globe, Lock, ShieldAlert, AlertTriangle, CheckCircle2, ArrowRight, Loader2 } from "lucide-react";
import { isAdmin as checkIsAdmin } from "../../../utils/userRoles";
import * as datasetsApi from "../hooks/datasetsApi";

const VISIBILITY_OPTIONS = [
  {
    key: "public",
    label: "Public",
    icon: Globe,
    badgeColor: "bg-emerald-50 text-emerald-700 border-emerald-200",
    description: "Publicly visible to all users. Files and metadata are openly accessible and can be downloaded freely.",
  },
  {
    key: "restricted",
    label: "Restricted",
    icon: ShieldAlert,
    badgeColor: "bg-amber-50 text-amber-700 border-amber-200",
    description: "Metadata is publicly discoverable, but accessing and downloading files requires an approved access request.",
  },
  {
    key: "private",
    label: "Private",
    icon: Lock,
    badgeColor: "bg-rose-50 text-rose-700 border-rose-200",
    description: "Strictly limited to the dataset owner and authorized collaborators. Hidden from general search.",
  },
];

export default function ChangeVisibilityModal({
  dataset,
  currentUser,
  onClose,
  onSuccess,
}) {
  const currentVisibility = dataset?.visibility || "public";
  const [selectedVisibility, setSelectedVisibility] = useState(currentVisibility);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [confirmStep, setConfirmStep] = useState(false);

  // Authorization calculation
  const isOwner = Boolean(
    dataset?.is_owner ||
    dataset?.raw_dataset?.is_owner ||
    (dataset?.owner && currentUser && (
      String(dataset.owner?.id ?? dataset.owner) === String(currentUser.id ?? currentUser.user_id ?? currentUser.pk) ||
      (currentUser.email && (dataset.owner?.email === currentUser.email || dataset.author?.name === currentUser.name))
    ))
  );

  const isCoAuthorEditor = Boolean(
    !isOwner &&
    Array.isArray(dataset?.contributors) &&
    dataset.contributors.some((c) => {
      const cUserId = c.user?.id ?? c.user_id ?? c.user;
      const myId = currentUser?.id ?? currentUser?.user_id ?? currentUser?.pk;
      const isMe = String(cUserId) === String(myId) || (currentUser?.email && c.user?.email === currentUser.email);
      const isCoAuthor = c.contributor_type === "co_author";
      const canEdit = c.permission === "edit";
      return isMe && isCoAuthor && canEdit;
    })
  );

  const isAdmin = Boolean(
    checkIsAdmin(currentUser) ||
    currentUser?.is_staff ||
    currentUser?.is_superuser ||
    currentUser?.role === "admin"
  );

  const canManageAny = isOwner || isCoAuthorEditor || isAdmin;

  // Public -> Private or Public -> Restricted requires owner
  const isPublicTransition = currentVisibility === "public" && selectedVisibility !== "public";
  const isDisallowedForCoauthor = isPublicTransition && !isOwner && !isAdmin;

  const isSameVisibility = selectedVisibility === currentVisibility;
  const isReasonValid = reason.trim().length >= 5;

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    if (!canManageAny) {
      setError("You do not have permission to change this dataset's visibility.");
      return;
    }
    if (isSameVisibility) {
      setError("Please select a different visibility level to apply changes.");
      return;
    }
    if (isDisallowedForCoauthor) {
      setError("Only the dataset owner can transition a public dataset to private or restricted.");
      return;
    }
    if (!isReasonValid) {
      setError("Please provide an audit reason of at least 5 characters.");
      return;
    }

    if (!confirmStep) {
      setConfirmStep(true);
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const response = await datasetsApi.changeDatasetVisibility(dataset.id, {
        visibility: selectedVisibility,
        reason: reason.trim(),
      });
      if (onSuccess) {
        onSuccess(selectedVisibility, response);
      }
      onClose();
    } catch (err) {
      const detail = err?.response?.data?.detail || err?.response?.data?.reason || err.message || "Failed to change dataset visibility.";
      setError(detail);
      setConfirmStep(false);
    } finally {
      setSubmitting(false);
    }
  };

  const getTransitionWarning = () => {
    if (isSameVisibility) return null;
    if (currentVisibility === "public" && selectedVisibility === "private") {
      return "Making this public dataset private will immediately revoke public discovery and file downloads. Only owner and authorized coauthors will have access. Reason is required and will be logged in the audit history.";
    }
    if (currentVisibility === "public" && selectedVisibility === "restricted") {
      return "Making this public dataset restricted will require users to request permission before downloading data files. Metadata will remain discoverable.";
    }
    if (selectedVisibility === "public") {
      return "Making this dataset public will expose its metadata and data files for unrestricted public access and download.";
    }
    return "Changing visibility is an operational update that immediately adjusts access rules and logs an audit record.";
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-xl rounded-2xl bg-white shadow-2xl border border-gray-100 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4 bg-slate-50">
          <div>
            <h2 className="text-base font-bold text-slate-900">Manage Dataset Visibility</h2>
            <p className="text-xs text-slate-500 mt-0.5">Control access restrictions and publication privacy</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700 transition"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5">
          {/* Current Status Banner */}
          <div className="flex items-center justify-between rounded-xl bg-slate-50 border border-slate-200 p-3.5">
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-semibold text-slate-600">Current Visibility:</span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize bg-white border shadow-xs text-slate-800">
                <span className="h-2 w-2 rounded-full bg-slate-500" />
                {currentVisibility}
              </span>
            </div>
            <span className="text-xs text-slate-500">
              Role: <strong className="text-slate-700">{isOwner ? "Owner" : isCoAuthorEditor ? "Co-Author (Editor)" : "Unauthorized"}</strong>
            </span>
          </div>

          {!canManageAny && (
            <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50/50 p-3.5 text-xs text-red-700">
              <AlertTriangle size={16} className="mt-0.5 shrink-0 text-red-600" />
              <div>
                <p className="font-semibold">Permission Denied</p>
                <p className="mt-0.5">Only the dataset owner or co-authors with edit permissions can change dataset visibility.</p>
              </div>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-700">
              <AlertTriangle size={16} className="mt-0.5 shrink-0 text-red-600" />
              <div>
                <p className="font-semibold">Failed to change visibility</p>
                <p className="mt-0.5">{error}</p>
              </div>
            </div>
          )}

          {!confirmStep ? (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-2">
                  Select New Visibility
                </label>
                <div className="grid grid-cols-1 gap-2.5">
                  {VISIBILITY_OPTIONS.map((opt) => {
                    const isSelected = selectedVisibility === opt.key;
                    const isCurrent = currentVisibility === opt.key;
                    const IconComponent = opt.icon;

                    return (
                      <div
                        key={opt.key}
                        onClick={() => setSelectedVisibility(opt.key)}
                        className={`flex items-start gap-3.5 p-3.5 rounded-xl border cursor-pointer transition ${
                          isSelected
                            ? "border-slate-900 bg-slate-50/70 shadow-xs"
                            : "border-gray-200 hover:border-gray-300 bg-white"
                        }`}
                      >
                        <div className={`p-2 rounded-lg ${isSelected ? "bg-slate-900 text-white" : "bg-gray-100 text-gray-600"}`}>
                          <IconComponent size={18} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-slate-900">{opt.label}</span>
                            {isCurrent && (
                              <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-gray-200 text-gray-700">
                                Current
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-gray-600 mt-1 leading-relaxed">{opt.description}</p>
                        </div>
                        <div className="flex items-center h-full pt-1">
                          <div
                            className={`h-4 w-4 rounded-full border flex items-center justify-center ${
                              isSelected ? "border-slate-900 bg-slate-900" : "border-gray-300"
                            }`}
                          >
                            {isSelected && <div className="h-1.5 w-1.5 rounded-full bg-white" />}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {isDisallowedForCoauthor && (
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                  <AlertTriangle size={15} className="mt-0.5 shrink-0 text-amber-600" />
                  <div>
                    <strong className="font-semibold">Owner permission required:</strong> Only the dataset owner can transition a public dataset to private or restricted.
                  </div>
                </div>
              )}

              {getTransitionWarning() && !isDisallowedForCoauthor && (
                <div className="flex items-start gap-2.5 rounded-xl border border-blue-200 bg-blue-50/60 p-3 text-xs text-blue-800">
                  <ShieldAlert size={15} className="mt-0.5 shrink-0 text-blue-600" />
                  <p>{getTransitionWarning()}</p>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-slate-700">
                    Reason for Visibility Change <span className="text-red-500">*</span>
                  </label>
                  <span className={`text-[11px] ${reason.trim().length >= 5 ? "text-emerald-600 font-medium" : "text-gray-400"}`}>
                    {reason.trim().length} chars (min 5)
                  </span>
                </div>
                <textarea
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Explain why this visibility change is necessary (e.g. data privacy review, preparation for publication, access embargo update)..."
                  className="w-full rounded-xl border border-gray-300 p-3 text-xs text-slate-900 placeholder:text-gray-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
                />
                <p className="text-[11px] text-gray-500 mt-1">
                  Required for compliance. This reason will be recorded in the dataset audit log.
                </p>
              </div>
            </div>
          ) : (
            /* Confirmation Step */
            <div className="space-y-4 py-2">
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-center">
                <AlertTriangle size={28} className="mx-auto text-amber-600 mb-2" />
                <h3 className="text-sm font-bold text-amber-900">Confirm Visibility Change</h3>
                <p className="text-xs text-amber-800 mt-1">
                  Are you sure you want to change the visibility of this dataset?
                </p>

                <div className="mt-4 flex items-center justify-center gap-3">
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold capitalize bg-white border border-gray-200 text-gray-700">
                    {currentVisibility}
                  </span>
                  <ArrowRight size={14} className="text-amber-700" />
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold capitalize bg-slate-900 text-white">
                    {selectedVisibility}
                  </span>
                </div>
              </div>

              <div className="rounded-xl bg-gray-50 border border-gray-200 p-3.5 text-xs">
                <span className="font-semibold text-gray-700 block mb-1">Audit Log Reason:</span>
                <p className="text-gray-800 italic bg-white p-2.5 rounded-lg border border-gray-200">
                  "{reason.trim()}"
                </p>
              </div>

              <div className="text-[11px] text-gray-500">
                Note: This will not create a new version release. Access permissions and download restrictions will be updated immediately.
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-gray-100 px-6 py-4 bg-gray-50">
          <button
            type="button"
            onClick={confirmStep ? () => setConfirmStep(false) : onClose}
            disabled={submitting}
            className="rounded-xl border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-gray-50 transition"
          >
            {confirmStep ? "Back" : "Cancel"}
          </button>

          {!confirmStep ? (
            <div className="flex flex-col items-end gap-1">
              <button
                type="button"
                onClick={handleSubmit}
                disabled={!canManageAny || isSameVisibility || !isReasonValid || isDisallowedForCoauthor || submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 transition"
              >
                Continue to Confirm
                <ArrowRight size={14} />
              </button>
              {isSameVisibility && (
                <span className="text-[10px] text-gray-500">Select a new visibility option above</span>
              )}
              {!isSameVisibility && !isReasonValid && (
                <span className="text-[10px] text-amber-600">Enter a reason (min 5 characters) to continue</span>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 transition"
            >
              {submitting ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  Applying Changes...
                </>
              ) : (
                <>
                  <CheckCircle2 size={14} />
                  Confirm & Apply Change
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
