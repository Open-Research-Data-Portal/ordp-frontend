import { useState, useEffect } from "react";
import {
  X,
  Upload,
  FileText,
  AlertCircle,
  CheckCircle2,
  GitBranch,
  ArrowRight,
  Loader2,
  Plus,
  Trash2,
  ChevronDown,
  ChevronUp,
  RefreshCw,
} from "lucide-react";
import * as datasetsApi from "../hooks/datasetsApi";

async function calculateChunkChecksum(blob) {
  const chunkDigest = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
  return Array.from(new Uint8Array(chunkDigest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

const CHANGE_TYPES = [
  {
    value: "patch",
    label: "Patch (v*.*.X)",
    description: "Backward-compatible bug fixes, metadata tweaks, or documentation updates.",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  {
    value: "minor",
    label: "Minor (v*.X.0)",
    description: "Backward-compatible new features, added files, or expanded records.",
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
  },
  {
    value: "major",
    label: "Major (vX.0.0)",
    description: "Breaking changes: modified data schemas, deleted variables, or structural reworks.",
    badgeClass: "bg-purple-50 text-purple-700 border-purple-200",
  },
];

const CHARACTERISTIC_OPTIONS = [
  "Tabular",
  "Multivariate",
  "Sequential",
  "Time-Series",
  "Text",
  "Image",
  "Video",
  "Audio",
  "Graph",
  "Geospatial",
];

function SectionHeader({ title, expanded, onToggle, count }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className="flex w-full items-center justify-between py-2 text-left"
    >
      <div className="flex items-center gap-2">
        <span className="text-xs font-bold text-gray-700 uppercase tracking-wider">{title}</span>
        {count !== undefined && count > 0 && (
          <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700 text-[10px] font-bold">
            {count} change{count !== 1 ? "s" : ""}
          </span>
        )}
      </div>
      {expanded ? <ChevronUp size={14} className="text-gray-400" /> : <ChevronDown size={14} className="text-gray-400" />}
    </button>
  );
}

/**
 * ProposeRevisionModal
 *
 * Props:
 *   dataset          – normalized dataset object (from normalizeDataset)
 *   onClose          – called when the modal should be dismissed
 *   onSuccess        – called after a successful submit/save
 *   existingProposal – (optional) if provided, the form pre-fills from this
 *                      proposal and uses PATCH/edit instead of POST/create.
 *                      Shape: { id, declared_change_type, change_summary,
 *                               release_notes, proposed_metadata, status }
 *   reviewerNote     – (optional) reviewer's change-request note to surface
 */
export default function ProposeRevisionModal({
  dataset,
  onClose,
  onSuccess,
  existingProposal,
  initialProposedMetadata = {},
  reviewerNote,
}) {
  const isEdit = !!existingProposal;

  const pm = {
    ...(existingProposal?.proposed_metadata || {}),
    ...(initialProposedMetadata || {}),
  };
  // Normalize alias properties that could come from inline editing drafts
  if (initialProposedMetadata?.coverage !== undefined && pm.geographic_coverage === undefined) {
    pm.geographic_coverage = initialProposedMetadata.coverage;
  }
  if (initialProposedMetadata?.collaborators_note !== undefined && pm.collaborators_text === undefined) {
    pm.collaborators_text = initialProposedMetadata.collaborators_note;
  }
  if (initialProposedMetadata?.related_publication !== undefined && pm.related_resources === undefined) {
    pm.related_resources = initialProposedMetadata.related_publication;
  }

  const baseSnap = dataset.published_release?.metadata_snapshot || {};
  const baseMeta = dataset.metadata || {};

  const baseTitle = baseSnap.title || dataset.title || "";
  const baseDescription = baseSnap.description || baseMeta.description || dataset.description || dataset.aboutText || "";
  const baseKeywords = Array.isArray(baseSnap.keywords)
    ? baseSnap.keywords
    : (Array.isArray(baseMeta.keywords) ? baseMeta.keywords : (Array.isArray(dataset.keywords) ? dataset.keywords : (Array.isArray(dataset.tags) ? dataset.tags : [])));
  const baseCoverage = baseSnap.coverage?.geographic || baseMeta.geographic_coverage || dataset.coverage || "";
  const baseLanguages = Array.isArray(baseSnap.languages)
    ? baseSnap.languages
    : (Array.isArray(baseMeta.languages) ? baseMeta.languages : (Array.isArray(dataset.languages) ? dataset.languages : []));
  const baseCharacteristics = Array.isArray(baseSnap.characteristics)
    ? baseSnap.characteristics
    : (Array.isArray(baseMeta.characteristics) ? baseMeta.characteristics : (Array.isArray(dataset.characteristics) ? dataset.characteristics : []));
  const baseCollaborators = baseSnap.citation?.collaborators_text || baseMeta.collaborators_text || dataset.collaborators_note || "";
  const baseRelatedResources = baseSnap.resources?.related_resources || baseMeta.related_resources || dataset.related_publication || "";
  const baseCreators = Array.isArray(baseSnap.contributors)
    ? baseSnap.contributors
    : (Array.isArray(dataset.creators) && dataset.creators.length > 0 ? dataset.creators : (Array.isArray(dataset.contributors) ? dataset.contributors : []));

  const [step, setStep] = useState("form"); // "form" | "uploading" | "success"

  // ── Core proposal fields ───────────────────────────────────────────
  const [declaredChangeType, setDeclaredChangeType] = useState(
    existingProposal?.declared_change_type || "minor"
  );
  const [changeSummary, setChangeSummary] = useState(existingProposal?.change_summary || "");
  const [releaseNotes, setReleaseNotes] = useState(existingProposal?.release_notes || "");

  // ── Metadata fields ────────────────────────────────────────────────
  const [proposedTitle, setProposedTitle] = useState(pm.title !== undefined ? pm.title : baseTitle);
  const [proposedDescription, setProposedDescription] = useState(
    pm.description !== undefined ? pm.description : baseDescription
  );
  const [proposedKeywords, setProposedKeywords] = useState(
    Array.isArray(pm.keywords)
      ? pm.keywords
      : [...baseKeywords]
  );
  const [newKeyword, setNewKeyword] = useState("");
  const [proposedCoverage, setProposedCoverage] = useState(
    pm.geographic_coverage !== undefined ? pm.geographic_coverage : (pm.coverage !== undefined ? pm.coverage : baseCoverage)
  );
  const [proposedLanguages, setProposedLanguages] = useState(
    Array.isArray(pm.languages)
      ? pm.languages.join(", ")
      : baseLanguages.join(", ")
  );
  const [proposedCharacteristics, setProposedCharacteristics] = useState(
    Array.isArray(pm.characteristics)
      ? pm.characteristics
      : [...baseCharacteristics]
  );
  const [proposedAssociatedTasks, setProposedAssociatedTasks] = useState(
    pm.associated_tasks || dataset.associated_tasks || ""
  );
  const [proposedFeatureType, setProposedFeatureType] = useState(
    pm.feature_type || dataset.feature_type || ""
  );
  const [proposedSubjectName, setProposedSubjectName] = useState(
    pm.subject_name || dataset.subject_name || ""
  );
  const [proposedCollaboratorsNote, setProposedCollaboratorsNote] = useState(
    pm.collaborators_text !== undefined ? pm.collaborators_text : (pm.collaborators_note !== undefined ? pm.collaborators_note : baseCollaborators)
  );
  const [proposedRelatedResources, setProposedRelatedResources] = useState(
    pm.related_resources !== undefined ? pm.related_resources : baseRelatedResources
  );
  const [proposedCreators, setProposedCreators] = useState(
    Array.isArray(pm.creators)
      ? pm.creators.map((c) => ({ ...c }))
      : (Array.isArray(pm.contributors) ? pm.contributors.map((c) => ({ ...c })) : baseCreators.map((c) => ({ ...c })))
  );

  // ── UI: collapsible sections ───────────────────────────────────────
  const [expandedSections, setExpandedSections] = useState({ core: true, subject: false, creators: false, citation: false, files: false });

  function toggleSection(key) {
    setExpandedSections((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  // ── File upload ────────────────────────────────────────────────────
  const [selectedFile, setSelectedFile] = useState(null);
  const [fileAction, setFileAction] = useState("add");
  const [replaceTargetId, setReplaceTargetId] = useState(
    dataset.files?.[0]?.logical_file_id || dataset.files?.[0]?.id || ""
  );

  // ── Status ─────────────────────────────────────────────────────────
  const [loading, setLoading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [statusMessage, setStatusMessage] = useState("");
  const [error, setError] = useState(null);
  const [resultProposal, setResultProposal] = useState(null);

  // ── Keyword helpers ────────────────────────────────────────────────
  function addKeyword() {
    const kw = newKeyword.trim();
    if (!kw || proposedKeywords.includes(kw)) return;
    setProposedKeywords((prev) => [...prev, kw]);
    setNewKeyword("");
  }
  function removeKeyword(idx) {
    setProposedKeywords((prev) => prev.filter((_, i) => i !== idx));
  }

  // ── Characteristic helpers ────────────────────────────────────────
  function toggleCharacteristic(val) {
    setProposedCharacteristics((prev) =>
      prev.includes(val) ? prev.filter((c) => c !== val) : [...prev, val]
    );
  }

  // ── Creator helpers ───────────────────────────────────────────────
  function addCreator() {
    setProposedCreators((prev) => [...prev, { name: "", email: "", affiliation: "" }]);
  }
  function removeCreator(idx) {
    setProposedCreators((prev) => prev.filter((_, i) => i !== idx));
  }
  function updateCreator(idx, field, value) {
    setProposedCreators((prev) =>
      prev.map((c, i) => (i === idx ? { ...c, [field]: value } : c))
    );
  }

  // ── File handler ──────────────────────────────────────────────────
  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
    }
  };

  // ── Build proposed_metadata payload ──────────────────────────────
  function buildProposedMetadata() {
    const meta = {};

    // In edit mode (existing proposal), send all current state
    if (isEdit) {
      meta.title = proposedTitle.trim();
      meta.description = proposedDescription.trim();
      meta.keywords = proposedKeywords;
      meta.coverage = proposedCoverage.trim();
      meta.languages = proposedLanguages.split(",").map((l) => l.trim()).filter(Boolean);
      meta.characteristics = proposedCharacteristics;
      meta.collaborators_note = proposedCollaboratorsNote.trim();
      meta.related_resources = proposedRelatedResources.trim();
      const validCreators = proposedCreators.filter((c) => c.name?.trim());
      if (validCreators.length > 0) {
        meta.creators = validCreators.map((c, i) => ({
          name: c.name.trim(),
          affiliation: (c.affiliation || "").trim(),
          contributor_type: c.contributor_type || "contributor",
          order: c.order || i + 1,
        }));
      }
      return meta;
    }

    // In new proposal mode, only include fields that were ACTUALLY modified from base
    if (proposedTitle.trim() !== baseTitle.trim()) {
      meta.title = proposedTitle.trim();
    }
    if (proposedDescription.trim() !== baseDescription.trim()) {
      meta.description = proposedDescription.trim();
    }
    if (JSON.stringify(proposedKeywords) !== JSON.stringify(baseKeywords)) {
      meta.keywords = proposedKeywords;
    }
    if (proposedCoverage.trim() !== baseCoverage.trim()) {
      meta.coverage = proposedCoverage.trim();
    }
    const cleanLangs = proposedLanguages.split(",").map((l) => l.trim()).filter(Boolean);
    if (JSON.stringify(cleanLangs) !== JSON.stringify(baseLanguages)) {
      meta.languages = cleanLangs;
    }
    if (JSON.stringify([...proposedCharacteristics].sort()) !== JSON.stringify([...baseCharacteristics].sort())) {
      meta.characteristics = proposedCharacteristics;
    }
    if (proposedCollaboratorsNote.trim() !== baseCollaborators.trim()) {
      meta.collaborators_note = proposedCollaboratorsNote.trim();
    }
    if (proposedRelatedResources.trim() !== baseRelatedResources.trim()) {
      meta.related_resources = proposedRelatedResources.trim();
    }

    const validCreators = proposedCreators.filter((c) => c.name?.trim());
    const baseCreatorNames = baseCreators.map(c => (c.name || "").trim().toLowerCase()).sort();
    const currentCreatorNames = validCreators.map(c => (c.name || "").trim().toLowerCase()).sort();
    if (JSON.stringify(baseCreatorNames) !== JSON.stringify(currentCreatorNames)) {
      meta.creators = validCreators.map((c, i) => ({
        name: c.name.trim(),
        affiliation: (c.affiliation || "").trim(),
        contributor_type: c.contributor_type || "contributor",
        order: c.order || i + 1,
      }));
    }

    return meta;
  }

  const handleSubmit = async (submitForReview = true) => {
    const summary = changeSummary.trim() || (submitForReview ? "" : "Draft revision proposal");
    if (submitForReview && !summary) {
      setError("Please provide a concise change summary.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const proposedMetadata = buildProposedMetadata();
      let proposal;

      if (isEdit) {
        // PATCH existing proposal (revise_requested or edit draft)
        setStatusMessage("Updating proposal...");
        proposal = await datasetsApi.editDatasetProposal(existingProposal.id, {
          declared_change_type: declaredChangeType,
          change_summary: summary,
          release_notes: releaseNotes.trim(),
          proposed_metadata: proposedMetadata,
        });
      } else {
        // POST new proposal
        setStatusMessage("Creating revision draft proposal...");
        try {
          proposal = await datasetsApi.createDatasetProposal(dataset.id, {
            declared_change_type: declaredChangeType,
            change_summary: summary,
            release_notes: releaseNotes.trim(),
            proposed_metadata: proposedMetadata,
          });
        } catch (createErr) {
          // If conflict due to active proposal already existing, fallback to updating it
          const isConflict =
            createErr.response?.status === 409 ||
            (createErr.response?.status === 400 &&
              createErr.response?.data?.detail?.includes("already has an active proposal"));

          if (isConflict) {
            const listRes = await datasetsApi.getDatasetProposals(dataset.id);
            const proposalsList = Array.isArray(listRes) ? listRes : listRes?.results || [];
            const active = proposalsList.find((p) =>
              ["draft", "changes_requested"].includes(p.status)
            );
            if (active) {
              proposal = await datasetsApi.editDatasetProposal(active.id, {
                declared_change_type: declaredChangeType,
                change_summary: summary,
                release_notes: releaseNotes.trim(),
                proposed_metadata: proposedMetadata,
              });
            } else {
              throw new Error(
                createErr.response?.data?.detail ||
                "This dataset already has a proposal under review. You cannot create a new revision until the current proposal is resolved."
              );
            }
          } else {
            throw createErr;
          }
        }
      }

      // 2. Upload file if selected
      if (selectedFile) {
        setStatusMessage("Initializing file upload for proposal...");
        const sessionRes = await datasetsApi.initProposalUpload(dataset.id, proposal.id);
        const sessionId = sessionRes.upload_session_id;

        setStatusMessage("Preparing upload session and validating file...");
        const fileChecksum = await calculateChunkChecksum(selectedFile);
        const prep = await datasetsApi.prepareUpload(sessionId, {
          filename: selectedFile.name,
          file_size: selectedFile.size,
          file_checksum: fileChecksum,
        });

        const chunkSize = prep?.chunk_size || 5 * 1024 * 1024;
        const totalChunks = prep?.total_chunks || Math.ceil(selectedFile.size / chunkSize) || 1;

        for (let i = 0; i < totalChunks; i++) {
          const start = i * chunkSize;
          const end = Math.min(selectedFile.size, start + chunkSize);
          const chunkBlob = selectedFile.slice(start, end);

          setStatusMessage(`Uploading chunk ${i + 1} of ${totalChunks}...`);
          setUploadProgress(Math.round(((i + 1) / totalChunks) * 80));

          const checksum = await calculateChunkChecksum(chunkBlob);
          await datasetsApi.uploadChunk(sessionId, i, chunkBlob, checksum, {
            original_filename: selectedFile.name,
            total_chunks: totalChunks,
            total_size: selectedFile.size,
          });
        }

        setStatusMessage("Verifying file and updating proposal manifest...");
        await datasetsApi.completeProposalUpload(dataset.id, proposal.id, sessionId, {
          filename: selectedFile.name,
          file_type: selectedFile.name.split(".").pop() || "bin",
          action: fileAction,
          logical_file_id: fileAction === "replace" ? replaceTargetId : undefined,
        });
      }

      // 3. Submit proposal if requested
      if (submitForReview) {
        setStatusMessage("Submitting proposal for committee review...");
        // If existing proposal in changes_requested: use revise endpoint
        if (isEdit && existingProposal.status === "changes_requested") {
          const submitted = await datasetsApi.reviseRequestedProposal(existingProposal.id, {
            change_summary: changeSummary.trim(),
            release_notes: releaseNotes.trim(),
            proposed_metadata: proposedMetadata,
          });
          setResultProposal(submitted);
        } else {
          const submitted = await datasetsApi.submitDatasetProposal(proposal.id);
          setResultProposal(submitted);
        }
      } else {
        setResultProposal(proposal);
      }

      setStep("success");
    } catch (err) {
      const msg =
        err.response?.data?.detail ||
        err.response?.data?.message ||
        (typeof err.response?.data === "string" ? err.response.data : null) ||
        err.message ||
        "An unexpected error occurred while submitting the proposal.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const inputCls =
    "w-full px-3 py-2 rounded-lg border border-gray-200 bg-white text-xs focus:outline-none focus:border-gold";
  const textareaCls =
    "w-full px-3 py-2 rounded-lg border border-gray-200 bg-white text-xs focus:outline-none focus:border-gold resize-none";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy/60 backdrop-blur-xs animate-fade-in">
      <div className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-gray-100 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100 bg-gradient-to-r from-gray-50/50 via-white to-gray-50/50 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-50 border border-amber-100 flex items-center justify-center text-gold">
              {isEdit ? <RefreshCw size={20} /> : <GitBranch size={20} />}
            </div>
            <div>
              <h2 className="text-base font-bold text-navy">
                {isEdit ? "Edit & Resubmit Proposal" : "Propose Dataset Revision"}
              </h2>
              <p className="text-xs text-gray-500">
                {isEdit
                  ? "Update your proposal in response to reviewer feedback."
                  : <>Create a versioned release proposal based on <span className="font-semibold text-slate-700">v{dataset.version || "1.0.0"}</span></>}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              if (step === "success" && onSuccess) onSuccess();
              else onClose();
            }}
            className="p-2 rounded-xl text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {/* Reviewer note */}
          {reviewerNote && (
            <div className="flex items-start gap-3 p-4 rounded-2xl bg-rose-50 border border-rose-100 text-rose-800 text-xs">
              <AlertCircle size={16} className="shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Reviewer requested changes:</p>
                <p className="mt-0.5 whitespace-pre-line">{reviewerNote}</p>
              </div>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-3 p-4 rounded-2xl bg-red-50 border border-red-100 text-red-700 text-xs">
              <AlertCircle size={18} className="shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Unable to submit proposal</p>
                <p className="mt-0.5">{error}</p>
              </div>
            </div>
          )}

          {step === "success" ? (
            <div className="text-center py-8 space-y-4">
              <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 size={32} />
              </div>
              <h3 className="text-lg font-bold text-navy">
                {resultProposal?.status === "published"
                  ? "Changes Automatically Published!"
                  : isEdit
                  ? "Proposal Resubmitted!"
                  : resultProposal?.status === "draft"
                  ? "Revision Proposal Saved as Draft!"
                  : "Revision Proposal Submitted!"}
              </h3>
              <p className="text-xs text-gray-600 max-w-md mx-auto">
                {resultProposal?.status === "published"
                  ? "Your proposal was automatically approved and published as a new patch release."
                  : resultProposal?.status === "draft"
                  ? "Your proposal has been saved as a draft. You can continue editing it and submit when ready."
                  : "Your proposal has entered the reviewer queue. You will be notified once the committee reaches quorum."}
              </p>
              <div className="pt-4 flex justify-center">
                <button
                  type="button"
                  onClick={() => {
                    if (onSuccess) onSuccess();
                    else onClose();
                  }}
                  className="px-6 py-2.5 rounded-xl bg-navy text-white text-xs font-semibold hover:bg-navy-light transition shadow-sm"
                >
                  Close & Return
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* ── Change Classification ─────────────────────────── */}
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                  Semantic Change Classification <span className="text-red-500">*</span>
                </label>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {CHANGE_TYPES.map((type) => {
                    const isSelected = declaredChangeType === type.value;
                    return (
                      <button
                        key={type.value}
                        type="button"
                        onClick={() => setDeclaredChangeType(type.value)}
                        className={`text-left p-3.5 rounded-2xl border transition-all ${
                          isSelected
                            ? "border-gold bg-amber-50/40 shadow-xs ring-1 ring-gold/30"
                            : "border-gray-200 bg-white hover:border-gray-300"
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${type.badgeClass}`}>
                            {type.label}
                          </span>
                        </div>
                        <p className="text-[11px] text-gray-500 leading-relaxed">{type.description}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* ── Summary & Notes ───────────────────────────────── */}
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Change Summary <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={changeSummary}
                    onChange={(e) => setChangeSummary(e.target.value)}
                    placeholder="e.g. Added 2024 survey data, corrected column headers, updated author list"
                    className={inputCls}
                  />
                  <p className="mt-1 text-[11px] text-gray-400">
                    A brief description shown in the release history and notifications.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Release Notes (Changelog)
                  </label>
                  <textarea
                    rows={3}
                    value={releaseNotes}
                    onChange={(e) => setReleaseNotes(e.target.value)}
                    placeholder="Detailed bullet points describing methodological improvements, file alterations, or corrections..."
                    className={textareaCls}
                  />
                </div>
              </div>

              {/* ── METADATA SECTIONS ─────────────────────────────── */}
              <div className="rounded-2xl bg-gray-50/70 border border-gray-200/80 divide-y divide-gray-200/80 overflow-hidden">
                <div className="px-4 py-3 flex items-center gap-2">
                  <FileText size={14} className="text-gray-500" />
                  <span className="text-xs font-bold text-gray-700">Proposed Metadata Changes</span>
                  <span className="text-[10px] text-gray-400 ml-1">(only changed fields are sent)</span>
                </div>

                {/* Section A — Core */}
                <div className="px-4 py-2">
                  <SectionHeader
                    title="Core Metadata"
                    expanded={expandedSections.core}
                    onToggle={() => toggleSection("core")}
                  />
                  {expandedSections.core && (
                    <div className="pb-3 space-y-3">
                      <div>
                        <label className="block text-[11px] font-medium text-gray-600 mb-1">Title</label>
                        <input
                          type="text"
                          value={proposedTitle}
                          onChange={(e) => setProposedTitle(e.target.value)}
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-gray-600 mb-1">Description / Abstract</label>
                        <textarea
                          rows={3}
                          value={proposedDescription}
                          onChange={(e) => setProposedDescription(e.target.value)}
                          className={textareaCls}
                        />
                      </div>
                      {/* Keywords */}
                      <div>
                        <label className="block text-[11px] font-medium text-gray-600 mb-1">Keywords</label>
                        <div className="flex flex-wrap gap-1.5 mb-2">
                          {proposedKeywords.map((kw, idx) => (
                            <span
                              key={idx}
                              className="inline-flex items-center gap-1 bg-rose-50 text-rose-600 text-[11px] font-medium px-2 py-0.5 rounded-full border border-rose-100"
                            >
                              {kw}
                              <button
                                type="button"
                                onClick={() => removeKeyword(idx)}
                                className="text-rose-400 hover:text-rose-700"
                                aria-label={`Remove ${kw}`}
                              >
                                <X size={10} />
                              </button>
                            </span>
                          ))}
                        </div>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={newKeyword}
                            onChange={(e) => setNewKeyword(e.target.value)}
                            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addKeyword(); } }}
                            placeholder="Add keyword and press Enter"
                            className={inputCls}
                          />
                          <button
                            type="button"
                            onClick={addKeyword}
                            className="shrink-0 px-3 bg-rose-50 text-rose-500 rounded-lg border border-rose-100 hover:bg-rose-100 transition"
                            aria-label="Add keyword"
                          >
                            <Plus size={14} />
                          </button>
                        </div>
                      </div>
                      {/* Coverage */}
                      <div>
                        <label className="block text-[11px] font-medium text-gray-600 mb-1">Coverage / Scope</label>
                        <textarea
                          rows={2}
                          value={proposedCoverage}
                          onChange={(e) => setProposedCoverage(e.target.value)}
                          placeholder="e.g. Addis Ababa metropolitan area, Jan–Dec 2024"
                          className={textareaCls}
                        />
                      </div>
                      {/* Languages */}
                      <div>
                        <label className="block text-[11px] font-medium text-gray-600 mb-1">
                          Languages <span className="text-gray-400">(comma-separated)</span>
                        </label>
                        <input
                          type="text"
                          value={proposedLanguages}
                          onChange={(e) => setProposedLanguages(e.target.value)}
                          placeholder="e.g. English, Amharic, Oromo"
                          className={inputCls}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Section B — Subject & Domain */}
                <div className="px-4 py-2">
                  <SectionHeader
                    title="Subject & Domain"
                    expanded={expandedSections.subject}
                    onToggle={() => toggleSection("subject")}
                  />
                  {expandedSections.subject && (
                    <div className="pb-3 space-y-3">
                      <div>
                        <label className="block text-[11px] font-medium text-gray-600 mb-1">Subject Area</label>
                        <input
                          type="text"
                          value={proposedSubjectName}
                          onChange={(e) => setProposedSubjectName(e.target.value)}
                          placeholder="e.g. Public Health, Agriculture, Urban Planning"
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-gray-600 mb-1">Associated Tasks</label>
                        <input
                          type="text"
                          value={proposedAssociatedTasks}
                          onChange={(e) => setProposedAssociatedTasks(e.target.value)}
                          placeholder="e.g. Classification, Regression, Clustering"
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-gray-600 mb-1">Feature Type</label>
                        <input
                          type="text"
                          value={proposedFeatureType}
                          onChange={(e) => setProposedFeatureType(e.target.value)}
                          placeholder="e.g. Categorical, Numerical, Mixed"
                          className={inputCls}
                        />
                      </div>
                      {/* Characteristics checkboxes */}
                      <div>
                        <label className="block text-[11px] font-medium text-gray-600 mb-1.5">Dataset Characteristics</label>
                        <div className="flex flex-wrap gap-2">
                          {CHARACTERISTIC_OPTIONS.map((opt) => {
                            const selected = proposedCharacteristics.includes(opt);
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => toggleCharacteristic(opt)}
                                className={`text-[11px] px-2.5 py-1 rounded-lg border font-medium transition ${
                                  selected
                                    ? "bg-navy text-white border-navy"
                                    : "bg-white text-gray-600 border-gray-200 hover:border-gray-400"
                                }`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-gray-600 mb-1">Collaborators Note</label>
                        <textarea
                          rows={2}
                          value={proposedCollaboratorsNote}
                          onChange={(e) => setProposedCollaboratorsNote(e.target.value)}
                          placeholder="List any external collaborators or partner institutions"
                          className={textareaCls}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Section C — Authors / Creators */}
                <div className="px-4 py-2">
                  <SectionHeader
                    title="Authors / Creators"
                    expanded={expandedSections.creators}
                    onToggle={() => toggleSection("creators")}
                    count={proposedCreators.length}
                  />
                  {expandedSections.creators && (
                    <div className="pb-3 space-y-3">
                      {proposedCreators.map((creator, idx) => (
                        <div key={idx} className="p-3 bg-white rounded-xl border border-gray-200 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-gray-500">Author {idx + 1}</span>
                            <button
                              type="button"
                              onClick={() => removeCreator(idx)}
                              className="text-red-400 hover:text-red-600"
                              aria-label="Remove author"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                          <input
                            type="text"
                            value={creator.name || ""}
                            onChange={(e) => updateCreator(idx, "name", e.target.value)}
                            placeholder="Full Name"
                            className={inputCls}
                          />
                          <input
                            type="email"
                            value={creator.email || ""}
                            onChange={(e) => updateCreator(idx, "email", e.target.value)}
                            placeholder="Email (optional)"
                            className={inputCls}
                          />
                          <input
                            type="text"
                            value={creator.affiliation || ""}
                            onChange={(e) => updateCreator(idx, "affiliation", e.target.value)}
                            placeholder="Affiliation / Institution (optional)"
                            className={inputCls}
                          />
                          <input
                            type="text"
                            value={creator.orcid_id || ""}
                            onChange={(e) => updateCreator(idx, "orcid_id", e.target.value)}
                            placeholder="ORCID iD (optional, e.g. 0000-0001-2345-6789)"
                            className={inputCls}
                          />
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={addCreator}
                        className="flex items-center justify-center gap-1.5 w-full text-xs font-semibold text-amber-700 border border-dashed border-amber-200 rounded-xl py-2.5 hover:bg-amber-50 transition"
                      >
                        <Plus size={13} />
                        Add Author
                      </button>
                    </div>
                  )}
                </div>

                {/* Section D — Citation */}
                <div className="px-4 py-2">
                  <SectionHeader
                    title="Citation & Related Resources"
                    expanded={expandedSections.citation}
                    onToggle={() => toggleSection("citation")}
                  />
                  {expandedSections.citation && (
                    <div className="pb-3 space-y-3">
                      <div>
                        <label className="block text-[11px] font-medium text-gray-600 mb-1">Related Publication / Resource URL</label>
                        <input
                          type="text"
                          value={proposedRelatedResources}
                          onChange={(e) => setProposedRelatedResources(e.target.value)}
                          placeholder="https://doi.org/... or journal URL"
                          className={inputCls}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Section E — File Update */}
                <div className="px-4 py-2">
                  <SectionHeader
                    title="File Update"
                    expanded={expandedSections.files}
                    onToggle={() => toggleSection("files")}
                  />
                  {expandedSections.files && (
                    <div className="pb-3 space-y-3">
                      {selectedFile ? (
                        <div className="p-3 bg-white rounded-xl border border-gray-200 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-medium text-gray-800">{selectedFile.name}</span>
                            <div className="flex items-center gap-3">
                              <span className="text-[11px] text-gray-400">
                                {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                              </span>
                              <button
                                type="button"
                                onClick={() => setSelectedFile(null)}
                                className="text-[11px] text-red-500 hover:underline"
                              >
                                Clear
                              </button>
                            </div>
                          </div>
                          <div className="flex items-center gap-4 text-xs pt-2 border-t border-gray-100">
                            <label className="flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="radio"
                                name="fileAction"
                                value="add"
                                checked={fileAction === "add"}
                                onChange={() => setFileAction("add")}
                                className="accent-gold"
                              />
                              <span>Add as additional file</span>
                            </label>
                            <label className="flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="radio"
                                name="fileAction"
                                value="replace"
                                checked={fileAction === "replace"}
                                onChange={() => setFileAction("replace")}
                                className="accent-gold"
                              />
                              <span>Replace existing file</span>
                            </label>
                          </div>
                        </div>
                      ) : (
                        <label className="flex flex-col items-center justify-center p-4 border-2 border-dashed border-gray-200 hover:border-gold rounded-xl cursor-pointer bg-white transition group">
                          <Upload size={20} className="text-gray-400 group-hover:text-gold transition mb-1" />
                          <span className="text-xs text-gray-600 font-medium">Click to select new or updated file</span>
                          <span className="text-[10px] text-gray-400 mt-0.5">CSV, Excel, JSON, ZIP up to 500MB</span>
                          <input type="file" onChange={handleFileChange} className="hidden" />
                        </label>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer Actions */}
        {step !== "success" && (
          <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 flex flex-col gap-2 shrink-0">
            {error && (
              <div className="flex items-center gap-2 p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
                <AlertCircle size={15} className="shrink-0 text-red-600" />
                <span className="font-medium">{error}</span>
              </div>
            )}
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={onClose}
                disabled={loading}
                className="px-4 py-2 text-xs font-semibold text-gray-600 hover:text-gray-900 transition disabled:opacity-50"
              >
                Cancel
              </button>

              <div className="flex items-center gap-2">
                {(!isEdit || existingProposal?.status === "draft") && (
                  <button
                    type="button"
                    onClick={() => handleSubmit(false)}
                    disabled={loading}
                    className="px-4 py-2 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-700 hover:bg-gray-100 transition disabled:opacity-50"
                  >
                    {isEdit ? "Save Changes" : "Save as Draft"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleSubmit(true)}
                  disabled={loading}
                  className="flex items-center gap-2 px-5 py-2 rounded-xl bg-navy text-white text-xs font-semibold hover:bg-navy-light transition shadow-sm disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      <span>{statusMessage || "Submitting..."}</span>
                    </>
                  ) : (
                    <>
                      <span>{isEdit && existingProposal?.status !== "draft" ? "Update & Resubmit" : "Submit Proposal"}</span>
                      <ArrowRight size={14} />
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
