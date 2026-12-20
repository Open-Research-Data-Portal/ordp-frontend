import React, { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import {
  FileText,
  Upload,
  Trash2,
  RefreshCw,
  ArrowLeft,
  Save,
  Send,
  AlertCircle,
  CheckCircle2,
  Info,
  GitBranch,
  Layers,
  Plus,
  X,
  FileCheck,
  AlertTriangle,
  Loader2,
  HelpCircle,
  Clock,
  Sparkles,
} from "lucide-react";
import DashboardAwareLayout from "../../../layouts/DashboardAwareLayout";
import * as datasetsApi from "../hooks/datasetsApi";
import { useAuth } from "../../../context/useAuth";

const CHANGE_TYPES = [
  {
    type: "patch",
    label: "PATCH (vX.Y.Z+1)",
    desc: "Backward-compatible corrections: text, formatting, typos, metadata additions that do not alter scientific validity.",
    color: "emerald",
  },
  {
    type: "minor",
    label: "MINOR (vX.Y+1.0)",
    desc: "Backward-compatible functional additions: adding data files, adding contributors/funding, expanding keywords/coverage.",
    color: "blue",
  },
  {
    type: "major",
    label: "MAJOR (vX+1.0.0)",
    desc: "Breaking changes: removing/replacing data files with schema changes, removing credited contributors, modifying methodology.",
    color: "amber",
  },
];

async function calculateChunkChecksum(blob) {
  const buffer = await blob.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

export default function ProposalWorkspacePage() {
  const { id: datasetId, proposalId } = useParams();
  const isEdit = Boolean(proposalId);
  const navigate = useNavigate();
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  const [dataset, setDataset] = useState(null);
  const [baseRelease, setBaseRelease] = useState(null);
  const [categories, setCategories] = useState([]);
  const [existingProposal, setExistingProposal] = useState(null);

  // Active Wizard Tab
  const [activeTab, setActiveTab] = useState("metadata"); // "metadata" | "files" | "classification"

  // Proposal Metadata State
  const [metadata, setMetadata] = useState({
    title: "",
    category_id: "",
    description: "",
    keywords: [],
    languages: [],
    characteristics: [],
    geographic_coverage: "",
    temporal_coverage: "",
    collection_method: "",
    data_preprocessing: "",
    instances_represent: "",
    recommended_data_splits: "",
    sensitive_data_disclosure: "",
    has_header: null,
    has_missing_values: null,
    creator_affiliation: "",
    contributors: [],
    sponsor_or_grant: "",
    collaborators_text: "",
    citation_notes: "",
    doi_citation: "",
  });

  // Tag inputs
  const [keywordInput, setKeywordInput] = useState("");
  const [langInput, setLangInput] = useState("");
  const [charInput, setCharInput] = useState("");

  // Manifest files state
  const [baseFiles, setBaseFiles] = useState([]);
  const [proposalFiles, setProposalFiles] = useState([]);
  const [fileUploadQueue, setFileUploadQueue] = useState([]);
  const [uploadProgress, setUploadProgress] = useState(null);

  // Proposal submission & notes
  const [changeSummary, setChangeSummary] = useState("");
  const [releaseNotes, setReleaseNotes] = useState("");
  const [declaredChangeType, setDeclaredChangeType] = useState("patch");
  const [calculatedMinType, setCalculatedMinType] = useState("patch");

  // Conflict / Rebase State
  const [isStale, setIsStale] = useState(false);
  const [rebasing, setRebasing] = useState(false);
  const hasExternalActiveProposal = Boolean(
    dataset?.has_active_proposal && (!existingProposal || existingProposal.status !== "pending_review")
  );

  useEffect(() => {
    loadData();
  }, [datasetId, proposalId]);

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const [dsData, catData] = await Promise.all([
        datasetsApi.getDatasetById(datasetId),
        datasetsApi.listCategories(),
      ]);
      setDataset(dsData);
      setCategories(Array.isArray(catData) ? catData : catData?.results || []);

      if (isEdit) {
        const propData = await datasetsApi.getProposalDetail(proposalId);
        setExistingProposal(propData);
        setBaseRelease(propData.base_release);
        setChangeSummary(propData.change_summary || "");
        setReleaseNotes(propData.release_notes || "");
        setDeclaredChangeType(propData.declared_change_type || "patch");
        setCalculatedMinType(propData.computed_min_change_type || "patch");
        setIsStale(Boolean(propData.is_stale || propData.status === "stale"));

        // Base snapshot
        const baseSnap = propData.base_release?.metadata_snapshot || {};
        const proposedMeta = propData.proposed_metadata || {};

        setMetadata({
          title: proposedMeta.title ?? baseSnap.title ?? dsData.title ?? "",
          category_id: proposedMeta["category.id"] ?? proposedMeta.category_id ?? baseSnap.category?.id ?? "",
          description: proposedMeta.description ?? baseSnap.description ?? "",
          keywords: proposedMeta.keywords ?? baseSnap.keywords ?? [],
          languages: proposedMeta.languages ?? baseSnap.languages ?? [],
          characteristics: proposedMeta.characteristics ?? baseSnap.characteristics ?? [],
          geographic_coverage: proposedMeta["coverage.geographic"] ?? baseSnap.coverage?.geographic ?? "",
          temporal_coverage: proposedMeta["coverage.temporal"] ?? baseSnap.coverage?.temporal ?? "",
          collection_method: proposedMeta["methodology.collection_method"] ?? baseSnap.methodology?.collection_method ?? "",
          data_preprocessing: proposedMeta["methodology.data_preprocessing"] ?? baseSnap.methodology?.data_preprocessing ?? "",
          instances_represent: proposedMeta["methodology.instances_represent"] ?? baseSnap.methodology?.instances_represent ?? "",
          recommended_data_splits: proposedMeta["methodology.recommended_data_splits"] ?? baseSnap.methodology?.recommended_data_splits ?? "",
          sensitive_data_disclosure: proposedMeta["methodology.sensitive_data_disclosure"] ?? baseSnap.methodology?.sensitive_data_disclosure ?? "",
          has_header: proposedMeta["methodology.has_header"] ?? baseSnap.methodology?.has_header ?? null,
          has_missing_values: proposedMeta["methodology.has_missing_values"] ?? baseSnap.methodology?.has_missing_values ?? null,
          creator_affiliation: proposedMeta["creator.affiliation"] ?? baseSnap.creator?.affiliation ?? "",
          contributors: proposedMeta.contributors ?? baseSnap.contributors ?? [],
          sponsor_or_grant: proposedMeta["citation.sponsor_or_grant"] ?? baseSnap.citation?.sponsor_or_grant ?? "",
          collaborators_text: proposedMeta["citation.collaborators_text"] ?? baseSnap.citation?.collaborators_text ?? "",
          citation_notes: proposedMeta["citation.citation_notes"] ?? baseSnap.citation?.citation_notes ?? "",
          doi_citation: proposedMeta["citation.doi_citation"] ?? baseSnap.citation?.doi_citation ?? "",
        });

        setBaseFiles(propData.base_release?.files || []);
        setProposalFiles(propData.files || []);
      } else {
        // Creating new proposal from published release
        const pubRelease = dsData.published_release;
        if (!pubRelease) {
          throw new Error("This dataset has no published release to revise.");
        }
        setBaseRelease(pubRelease);
        const snap = pubRelease.metadata_snapshot || {};
        setMetadata({
          title: snap.title || dsData.title || "",
          category_id: snap.category?.id || dsData.category?.id || "",
          description: snap.description || dsData.description || "",
          keywords: snap.keywords || [],
          languages: snap.languages || [],
          characteristics: snap.characteristics || [],
          geographic_coverage: snap.coverage?.geographic || "",
          temporal_coverage: snap.coverage?.temporal || "",
          collection_method: snap.methodology?.collection_method || "",
          data_preprocessing: snap.methodology?.data_preprocessing || "",
          instances_represent: snap.methodology?.instances_represent || "",
          recommended_data_splits: snap.methodology?.recommended_data_splits || "",
          sensitive_data_disclosure: snap.methodology?.sensitive_data_disclosure || "",
          has_header: snap.methodology?.has_header ?? null,
          has_missing_values: snap.methodology?.has_missing_values ?? null,
          creator_affiliation: snap.creator?.affiliation || "",
          contributors: snap.contributors || [],
          sponsor_or_grant: snap.citation?.sponsor_or_grant || "",
          collaborators_text: snap.citation?.collaborators_text || "",
          citation_notes: snap.citation?.citation_notes || "",
          doi_citation: snap.citation?.doi_citation || "",
        });
        setBaseFiles(pubRelease.files || []);
        setProposalFiles(pubRelease.files || []);
      }
    } catch (err) {
      setError(err?.response?.data?.detail || err.message || "Failed to load workspace.");
    } finally {
      setLoading(false);
    }
  }

  // Handle rebase
  async function handleRebase() {
    setRebasing(true);
    setError(null);
    try {
      await datasetsApi.rebaseStaleProposal(proposalId);
      setSuccessMsg("Proposal successfully rebased onto the latest published release.");
      setIsStale(false);
      await loadData();
    } catch (err) {
      setError(err?.response?.data?.detail || "Failed to rebase proposal.");
    } finally {
      setRebasing(false);
    }
  }

  // Calculate live changes & min type estimate
  useEffect(() => {
    if (!baseRelease) return;
    const baseSnap = baseRelease.metadata_snapshot || {};
    let minRank = 0; // 0=patch, 1=minor, 2=major

    // Methodology check
    if (
      metadata.collection_method !== (baseSnap.methodology?.collection_method || "") ||
      metadata.data_preprocessing !== (baseSnap.methodology?.data_preprocessing || "") ||
      metadata.instances_represent !== (baseSnap.methodology?.instances_represent || "") ||
      metadata.recommended_data_splits !== (baseSnap.methodology?.recommended_data_splits || "") ||
      metadata.sensitive_data_disclosure !== (baseSnap.methodology?.sensitive_data_disclosure || "") ||
      metadata.has_header !== (baseSnap.methodology?.has_header ?? null) ||
      metadata.has_missing_values !== (baseSnap.methodology?.has_missing_values ?? null)
    ) {
      minRank = Math.max(minRank, 2);
    }

    // Title / Category / Coverage
    if (
      metadata.title !== (baseSnap.title || dataset?.title || "") ||
      metadata.category_id !== (baseSnap.category?.id || "") ||
      metadata.geographic_coverage !== (baseSnap.coverage?.geographic || "") ||
      metadata.temporal_coverage !== (baseSnap.coverage?.temporal || "")
    ) {
      minRank = Math.max(minRank, 2);
    }

    // Contributors
    const baseContribNames = new Set((baseSnap.contributors || []).map((c) => (c.name || "").trim().toLowerCase()));
    const propContribNames = new Set((metadata.contributors || []).map((c) => (c.name || "").trim().toLowerCase()));
    let removedContrib = false;
    for (const name of baseContribNames) {
      if (!propContribNames.has(name)) removedContrib = true;
    }
    let addedContrib = false;
    for (const name of propContribNames) {
      if (!baseContribNames.has(name)) addedContrib = true;
    }
    if (removedContrib) minRank = Math.max(minRank, 2);
    else if (addedContrib) minRank = Math.max(minRank, 1);

    // Funding / Sponsorship
    const baseGrant = (baseSnap.citation?.sponsor_or_grant || "").trim();
    const propGrant = (metadata.sponsor_or_grant || "").trim();
    if (!baseGrant && propGrant) minRank = Math.max(minRank, 1);
    else if (baseGrant && !propGrant) minRank = Math.max(minRank, 2);

    // Keywords / languages / characteristics
    const baseKeywords = new Set(baseSnap.keywords || []);
    const propKeywords = new Set(metadata.keywords || []);
    if ([...propKeywords].some((k) => !baseKeywords.has(k))) minRank = Math.max(minRank, 1);
    if ([...baseKeywords].some((k) => !propKeywords.has(k))) minRank = Math.max(minRank, 2);

    // Files count diff
    const baseFileIds = new Set(baseFiles.map((f) => String(f.logical_file_id)));
    const propFileIds = new Set(proposalFiles.map((f) => String(f.logical_file_id)));
    if ([...baseFileIds].some((id) => !propFileIds.has(id))) minRank = Math.max(minRank, 2); // removal
    if ([...propFileIds].some((id) => !baseFileIds.has(id))) minRank = Math.max(minRank, 1); // addition

    const calculated = minRank === 2 ? "major" : minRank === 1 ? "minor" : "patch";
    setCalculatedMinType(calculated);

    // Adjust declared if below minimum
    const rankMap = { patch: 0, minor: 1, major: 2 };
    if (rankMap[declaredChangeType] < minRank) {
      setDeclaredChangeType(calculated);
    }
  }, [metadata, baseFiles, proposalFiles, baseRelease]);

  // Build proposed_metadata payload
  function buildProposedMetadata() {
    const payload = {};
    if (metadata.title) payload.title = metadata.title.trim();
    if (metadata.category_id) {
      const cat = categories.find((c) => String(c.id) === String(metadata.category_id));
      if (cat) {
        payload.category = { id: cat.id, name: cat.name, description: cat.description || "" };
      }
    }
    if (metadata.description !== undefined) payload.description = metadata.description.trim();
    payload.keywords = metadata.keywords;
    payload.languages = metadata.languages;
    payload.characteristics = metadata.characteristics;
    payload["coverage.geographic"] = metadata.geographic_coverage.trim();
    payload["coverage.temporal"] = metadata.temporal_coverage.trim();
    payload["methodology.collection_method"] = metadata.collection_method.trim();
    payload["methodology.data_preprocessing"] = metadata.data_preprocessing.trim();
    payload["methodology.instances_represent"] = metadata.instances_represent.trim();
    payload["methodology.recommended_data_splits"] = metadata.recommended_data_splits.trim();
    payload["methodology.sensitive_data_disclosure"] = metadata.sensitive_data_disclosure.trim();
    if (metadata.has_header !== null) payload["methodology.has_header"] = Boolean(metadata.has_header);
    if (metadata.has_missing_values !== null) payload["methodology.has_missing_values"] = Boolean(metadata.has_missing_values);
    if (metadata.creator_affiliation) payload["creator.affiliation"] = metadata.creator_affiliation.trim();
    if (metadata.contributors?.length) payload.contributors = metadata.contributors;
    if (metadata.sponsor_or_grant) payload["citation.sponsor_or_grant"] = metadata.sponsor_or_grant.trim();
    if (metadata.collaborators_text) payload["citation.collaborators_text"] = metadata.collaborators_text.trim();
    if (metadata.citation_notes) payload["citation.citation_notes"] = metadata.citation_notes.trim();
    if (metadata.doi_citation) payload["citation.doi_citation"] = metadata.doi_citation.trim();
    return payload;
  }

  // File upload handler
  async function handleFileUpload(file, action = "add", targetLogicalId = null) {
    if (!file) return;
    setSubmitting(true);
    setUploadProgress({ filename: file.name, percent: 0, status: "Preparing upload..." });

    try {
      let targetProposalId = proposalId;
      if (!targetProposalId) {
        // Save initial proposal draft first
        const initRes = await datasetsApi.createDatasetProposal(datasetId, {
          proposed_metadata: buildProposedMetadata(),
          declared_change_type: declaredChangeType,
          change_summary: changeSummary.trim() || "Initial draft revision",
          release_notes: releaseNotes.trim(),
        });
        targetProposalId = initRes.id;
        navigate(`/datasets/${datasetId}/proposals/${targetProposalId}/edit`, { replace: true });
      }

      setUploadProgress({ filename: file.name, percent: 10, status: "Initializing session..." });
      const sessionRes = await datasetsApi.initProposalUpload(datasetId, targetProposalId);
      const sessionId = sessionRes.upload_session_id;

      setUploadProgress({ filename: file.name, percent: 15, status: "Preparing upload session..." });
      const fileChecksum = await calculateChunkChecksum(file);
      const prep = await datasetsApi.prepareUpload(sessionId, {
        filename: file.name,
        file_size: file.size,
        file_checksum: fileChecksum,
      });

      const chunkSize = prep?.chunk_size || 5 * 1024 * 1024;
      const totalChunks = prep?.total_chunks || Math.ceil(file.size / chunkSize) || 1;

      for (let i = 0; i < totalChunks; i++) {
        const start = i * chunkSize;
        const end = Math.min(file.size, start + chunkSize);
        const chunkBlob = file.slice(start, end);

        const pct = Math.round(20 + ((i + 1) / totalChunks) * 70);
        setUploadProgress({ filename: file.name, percent: pct, status: `Uploading chunk ${i + 1} of ${totalChunks}...` });

        const checksum = await calculateChunkChecksum(chunkBlob);
        await datasetsApi.uploadChunk(sessionId, i, chunkBlob, checksum, {
          original_filename: file.name,
          total_chunks: totalChunks,
          total_size: file.size,
        });
      }

      setUploadProgress({ filename: file.name, percent: 95, status: "Verifying checksum and updating manifest..." });
      const completed = await datasetsApi.completeProposalUpload(datasetId, targetProposalId, sessionId, {
        filename: file.name,
        file_type: file.name.split(".").pop() || "bin",
        action,
        logical_file_id: targetLogicalId || undefined,
      });

      setProposalFiles(completed.files || []);
      setSuccessMsg(`File "${file.name}" successfully attached to proposal manifest.`);
    } catch (err) {
      setError(err?.response?.data?.detail || err.message || "File upload failed.");
    } finally {
      setSubmitting(false);
      setUploadProgress(null);
    }
  }

  // Remove file from proposal
  async function handleRemoveFile(logicalFileId) {
    if (!confirm("Are you sure you want to remove this file from the revision manifest?")) return;
    if (proposalId) {
      setSubmitting(true);
      try {
        await datasetsApi.removeProposalFile(datasetId, proposalId, logicalFileId);
        setProposalFiles((prev) => prev.filter((f) => String(f.logical_file_id) !== String(logicalFileId)));
        setSuccessMsg("File removed from proposal manifest.");
      } catch (err) {
        setError(err?.response?.data?.detail || "Failed to remove file.");
      } finally {
        setSubmitting(false);
      }
    } else {
      setProposalFiles((prev) => prev.filter((f) => String(f.logical_file_id) !== String(logicalFileId)));
    }
  }

  // Save draft or Submit
  async function handleSaveOrSubmit(submit = false) {
    if (submit && !changeSummary.trim()) {
      setError("A Change Summary is required before submitting for committee review.");
      setActiveTab("classification");
      return;
    }

    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const payload = {
        proposed_metadata: buildProposedMetadata(),
        declared_change_type: declaredChangeType,
        change_summary: changeSummary.trim(),
        release_notes: releaseNotes.trim(),
      };

      let currentPropId = proposalId;
      if (isEdit) {
        await datasetsApi.editDatasetProposal(proposalId, payload);
      } else {
        const created = await datasetsApi.createDatasetProposal(datasetId, payload);
        currentPropId = created.id;
      }

      if (submit) {
        if (isEdit && existingProposal?.status === "changes_requested") {
          await datasetsApi.reviseRequestedProposal(currentPropId, payload);
        } else {
          await datasetsApi.submitDatasetProposal(currentPropId);
        }
        navigate(`/datasets/${datasetId}/proposals/${currentPropId}`);
      } else {
        setSuccessMsg("Draft revision proposal saved successfully.");
        if (!isEdit) {
          navigate(`/datasets/${datasetId}/proposals/${currentPropId}/edit`, { replace: true });
        }
      }
    } catch (err) {
      setError(err?.response?.data?.detail || err.message || "Failed to save proposal.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <DashboardAwareLayout>
        <div className="min-h-[500px] flex items-center justify-center">
          <div className="flex items-center gap-3 text-slate-500">
            <Loader2 className="w-6 h-6 animate-spin text-[#006699]" />
            <span className="text-sm font-medium">Loading proposal workspace...</span>
          </div>
        </div>
      </DashboardAwareLayout>
    );
  }

  return (
    <DashboardAwareLayout>
      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* Back Link */}
        <div className="mb-6">
          <Link
            to={`/datasets/${datasetId}`}
            className="inline-flex items-center gap-2 text-sm text-slate-600 hover:text-slate-900 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Dataset
          </Link>
        </div>

        {/* Stale Banner */}
        {isStale && (
          <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 mt-0.5 shrink-0" />
              <div>
                <h4 className="text-sm font-semibold text-amber-900">Proposal is Stale</h4>
                <p className="text-xs text-amber-700 mt-0.5">
                  A newer release of this dataset has been published since this proposal was drafted.
                  You must rebase your changes onto the current release before continuing.
                </p>
              </div>
            </div>
            <button
              onClick={handleRebase}
              disabled={rebasing}
              className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-lg flex items-center gap-2 shrink-0 transition-colors"
            >
              {rebasing ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
              Rebase on Current Release
            </button>
          </div>
        )}

        {/* Active Proposal Advisory Banner */}
        {hasExternalActiveProposal && (
          <div className="mb-6 p-4 bg-blue-50 border border-blue-200 text-blue-900 rounded-2xl flex items-start gap-3">
            <Info className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
            <div className="flex-1">
              <strong className="block text-sm font-semibold">Active Review in Progress</strong>
              <p className="text-xs text-blue-800 mt-0.5 leading-relaxed">
                Another revision proposal for this dataset is currently undergoing review by the committee. You can work on and safely save your draft revision now. Submission for committee review will open once the active review concludes.
              </p>
            </div>
          </div>
        )}

        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-200">
          <div>
            <div className="flex items-center gap-3">
              <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                {isEdit ? "Editing Revision Proposal" : "New Revision Proposal"}
              </span>
              <span className="text-xs text-slate-500">
                Base Release: <strong className="font-mono text-slate-800">v{baseRelease?.version}</strong>
              </span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900 mt-1">
              Revision Workspace: {dataset?.title}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => handleSaveOrSubmit(false)}
              disabled={submitting}
              className="px-4 py-2.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-medium rounded-xl flex items-center gap-2 shadow-sm transition-colors cursor-pointer"
            >
              <Save className="w-4 h-4 text-slate-500" />
              Save Draft
            </button>
            <button
              onClick={() => handleSaveOrSubmit(true)}
              disabled={submitting || isStale || hasExternalActiveProposal}
              title={hasExternalActiveProposal ? "Submission is paused while another proposal is actively under review. Save Draft is enabled." : ""}
              className="px-5 py-2.5 bg-[#006699] hover:bg-[#005580] disabled:bg-slate-300 text-white text-sm font-semibold rounded-xl flex items-center gap-2 shadow-sm transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              Submit for Review
            </button>
          </div>
        </div>

        {/* Alerts */}
        {error && (
          <div className="mt-6 p-4 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-sm flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
            <p className="flex-1">{error}</p>
            <button onClick={() => setError(null)} className="text-rose-500 hover:text-rose-700">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {successMsg && (
          <div className="mt-6 p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-sm flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <p className="flex-1">{successMsg}</p>
            <button onClick={() => setSuccessMsg(null)} className="text-emerald-500 hover:text-emerald-700">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Main 2-column layout */}
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Left Column: Form Tabs */}
          <div className="lg:col-span-3 space-y-6">
            {/* Tabs Header */}
            <div className="flex border-b border-slate-200">
              <button
                onClick={() => setActiveTab("metadata")}
                className={`pb-3 px-4 text-sm font-semibold flex items-center gap-2 border-b-2 transition-colors ${
                  activeTab === "metadata"
                    ? "border-[#006699] text-[#006699]"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <FileText className="w-4 h-4" />
                1. Metadata & Attribution
              </button>
              <button
                onClick={() => setActiveTab("files")}
                className={`pb-3 px-4 text-sm font-semibold flex items-center gap-2 border-b-2 transition-colors ${
                  activeTab === "files"
                    ? "border-[#006699] text-[#006699]"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <Layers className="w-4 h-4" />
                2. Files & Manifest ({proposalFiles.length})
              </button>
              <button
                onClick={() => setActiveTab("classification")}
                className={`pb-3 px-4 text-sm font-semibold flex items-center gap-2 border-b-2 transition-colors ${
                  activeTab === "classification"
                    ? "border-[#006699] text-[#006699]"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <GitBranch className="w-4 h-4" />
                3. SemVer Classification & Notes
              </button>
            </div>

            {/* TAB 1: METADATA */}
            {activeTab === "metadata" && (
              <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-6">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">Descriptive Metadata</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Changes to Group A metadata will be validated against the base release snapshot.
                  </p>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wide mb-1">
                      Dataset Title <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={metadata.title}
                      onChange={(e) => setMetadata({ ...metadata, title: e.target.value })}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#006699] outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wide mb-1">
                        Category
                      </label>
                      <select
                        value={metadata.category_id}
                        onChange={(e) => setMetadata({ ...metadata, category_id: e.target.value })}
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#006699] outline-none"
                      >
                        <option value="">Select category...</option>
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wide mb-1">
                        Primary Creator Affiliation
                      </label>
                      <input
                        type="text"
                        value={metadata.creator_affiliation}
                        onChange={(e) => setMetadata({ ...metadata, creator_affiliation: e.target.value })}
                        placeholder="e.g. Department of Software Engineering, AASTU"
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#006699] outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wide mb-1">
                      Description & Abstract
                    </label>
                    <textarea
                      rows={4}
                      value={metadata.description}
                      onChange={(e) => setMetadata({ ...metadata, description: e.target.value })}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#006699] outline-none"
                    />
                  </div>

                  {/* Keywords */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wide mb-1">
                      Keywords
                    </label>
                    <div className="flex flex-wrap gap-2 mb-2">
                      {metadata.keywords.map((kw, i) => (
                        <span
                          key={i}
                          className="inline-flex items-center gap-1.5 px-3 py-1 bg-slate-100 text-slate-700 text-xs font-medium rounded-full"
                        >
                          {kw}
                          <button
                            type="button"
                            onClick={() =>
                              setMetadata({
                                ...metadata,
                                keywords: metadata.keywords.filter((_, idx) => idx !== i),
                              })
                            }
                            className="text-slate-400 hover:text-slate-600"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </span>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={keywordInput}
                        onChange={(e) => setKeywordInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            if (keywordInput.trim() && !metadata.keywords.includes(keywordInput.trim())) {
                              setMetadata({ ...metadata, keywords: [...metadata.keywords, keywordInput.trim()] });
                              setKeywordInput("");
                            }
                          }
                        }}
                        placeholder="Type keyword and press Enter..."
                        className="flex-1 px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#006699] outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (keywordInput.trim() && !metadata.keywords.includes(keywordInput.trim())) {
                            setMetadata({ ...metadata, keywords: [...metadata.keywords, keywordInput.trim()] });
                            setKeywordInput("");
                          }
                        }}
                        className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl"
                      >
                        Add
                      </button>
                    </div>
                  </div>

                  {/* Methodology */}
                  <div className="pt-6 border-t border-slate-200">
                    <h4 className="text-sm font-semibold text-slate-900 mb-1">
                      Methodology & Scientific Rigor
                    </h4>
                    <p className="text-xs text-slate-500 mb-4">
                      Changes here alter scientific validity and trigger MAJOR classification.
                    </p>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Collection Method
                        </label>
                        <input
                          type="text"
                          value={metadata.collection_method}
                          onChange={(e) => setMetadata({ ...metadata, collection_method: e.target.value })}
                          className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-xl outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Data Preprocessing
                        </label>
                        <input
                          type="text"
                          value={metadata.data_preprocessing}
                          onChange={(e) => setMetadata({ ...metadata, data_preprocessing: e.target.value })}
                          className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-xl outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Instances Represent
                        </label>
                        <input
                          type="text"
                          value={metadata.instances_represent}
                          onChange={(e) => setMetadata({ ...metadata, instances_represent: e.target.value })}
                          className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-xl outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Recommended Data Splits
                        </label>
                        <input
                          type="text"
                          value={metadata.recommended_data_splits}
                          onChange={(e) => setMetadata({ ...metadata, recommended_data_splits: e.target.value })}
                          className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-xl outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Citation & Funding */}
                  <div className="pt-6 border-t border-slate-200">
                    <h4 className="text-sm font-semibold text-slate-900 mb-1">
                      Funding & Academic Attribution
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Sponsor / Grant Acknowledgment
                        </label>
                        <input
                          type="text"
                          value={metadata.sponsor_or_grant}
                          onChange={(e) => setMetadata({ ...metadata, sponsor_or_grant: e.target.value })}
                          placeholder="e.g. AASTU Research Grant 2026/G-04"
                          className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-xl outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Collaborators
                        </label>
                        <input
                          type="text"
                          value={metadata.collaborators_text}
                          onChange={(e) => setMetadata({ ...metadata, collaborators_text: e.target.value })}
                          className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-xl outline-none"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: FILES */}
            {activeTab === "files" && (
              <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-6">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">File Manifest Management</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Add new data files, replace files with corrected versions, or remove obsolete files.
                  </p>
                </div>

                {/* Upload progress */}
                {uploadProgress && (
                  <div className="p-4 bg-blue-50 border border-blue-200 rounded-xl">
                    <div className="flex items-center justify-between text-xs font-medium text-blue-900 mb-1">
                      <span>{uploadProgress.status}</span>
                      <span>{uploadProgress.percent}%</span>
                    </div>
                    <div className="w-full h-2 bg-blue-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#006699] transition-all duration-300"
                        style={{ width: `${uploadProgress.percent}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Add New File Zone */}
                <div className="p-6 border-2 border-dashed border-slate-300 hover:border-[#006699] rounded-2xl bg-slate-50/50 text-center transition-colors">
                  <Upload className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                  <p className="text-sm font-medium text-slate-700">Upload additional file to this revision</p>
                  <p className="text-xs text-slate-500 mt-0.5 mb-4">
                    Files are uploaded in verified chunks and assigned immutable SHA-256 checksums
                  </p>
                  <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 bg-[#006699] hover:bg-[#005580] text-white text-xs font-semibold rounded-xl transition-colors">
                    <Plus className="w-4 h-4" />
                    Browse File
                    <input
                      type="file"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleFileUpload(file, "add");
                      }}
                    />
                  </label>
                </div>

                {/* File List Table */}
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                      <tr>
                        <th className="px-4 py-3">Filename</th>
                        <th className="px-4 py-3">Type</th>
                        <th className="px-4 py-3">Size</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {proposalFiles.map((f) => {
                        const isBase = baseFiles.some((bf) => String(bf.logical_file_id) === String(f.logical_file_id));
                        return (
                          <tr key={f.logical_file_id} className="hover:bg-slate-50/50">
                            <td className="px-4 py-3.5 font-medium text-slate-900 flex items-center gap-2">
                              <FileCheck className="w-4 h-4 text-slate-400" />
                              {f.filename || f.original_filename}
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-500 uppercase">{f.file_type}</td>
                            <td className="px-4 py-3 text-xs text-slate-500 font-mono">
                              {f.file_size ? `${(f.file_size / (1024 * 1024)).toFixed(2)} MB` : "—"}
                            </td>
                            <td className="px-4 py-3 text-xs">
                              {isBase ? (
                                <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-medium">
                                  Base Release
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-medium border border-emerald-200">
                                  Added in Revision
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center gap-2">
                                <label className="cursor-pointer text-xs font-medium text-[#006699] hover:underline">
                                  Replace
                                  <input
                                    type="file"
                                    className="hidden"
                                    onChange={(e) => {
                                      const file = e.target.files?.[0];
                                      if (file) handleFileUpload(file, "replace", f.logical_file_id);
                                    }}
                                  />
                                </label>
                                <span className="text-slate-300">|</span>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveFile(f.logical_file_id)}
                                  className="text-xs font-medium text-rose-600 hover:underline"
                                >
                                  Remove
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB 3: CLASSIFICATION & NOTES */}
            {activeTab === "classification" && (
              <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-6">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    SemVer Classification & Release Justification
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Explain the changes made in this revision and select the appropriate SemVer bump.
                  </p>
                </div>

                {/* Change Summary */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wide mb-1">
                    Change Summary (Mandatory for Reviewers) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={changeSummary}
                    onChange={(e) => setChangeSummary(e.target.value)}
                    placeholder="e.g. Corrected LiDAR sensor dataset calibration and updated author affiliation."
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#006699] outline-none"
                  />
                  <p className="text-xs text-slate-500 mt-1">
                    One-line summary shown in version history drawers and reviewer voting queues.
                  </p>
                </div>

                {/* Release Notes */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wide mb-1">
                    Detailed Release Notes (Markdown supported)
                  </label>
                  <textarea
                    rows={4}
                    value={releaseNotes}
                    onChange={(e) => setReleaseNotes(e.target.value)}
                    placeholder="Document methodological details, file additions, column changes, or instructions for researchers..."
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#006699] outline-none"
                  />
                </div>

                {/* Change Type Radio Selection */}
                <div className="pt-6 border-t border-slate-200">
                  <div className="flex items-center justify-between mb-4">
                    <label className="text-xs font-semibold text-slate-700 uppercase tracking-wide">
                      Select Declared Change Type
                    </label>
                    <span className="px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      Calculated Minimum: {calculatedMinType.toUpperCase()}
                    </span>
                  </div>

                  <div className="space-y-3">
                    {CHANGE_TYPES.map(({ type, label, desc }) => {
                      const rankMap = { patch: 0, minor: 1, major: 2 };
                      const isDisabled = rankMap[type] < rankMap[calculatedMinType];

                      return (
                        <label
                          key={type}
                          className={`flex items-start gap-4 p-4 border rounded-xl cursor-pointer transition-all ${
                            declaredChangeType === type
                              ? "border-[#006699] bg-[#006699]/5 ring-1 ring-[#006699]"
                              : isDisabled
                              ? "border-slate-200 bg-slate-50 opacity-60 cursor-not-allowed"
                              : "border-slate-200 hover:border-slate-300 bg-white"
                          }`}
                        >
                          <input
                            type="radio"
                            name="changeType"
                            value={type}
                            disabled={isDisabled}
                            checked={declaredChangeType === type}
                            onChange={(e) => setDeclaredChangeType(e.target.value)}
                            className="mt-1 text-[#006699] focus:ring-[#006699]"
                          />
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-semibold text-slate-900">{label}</span>
                              {isDisabled && (
                                <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-rose-100 text-rose-700">
                                  Below Minimum
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-500 mt-0.5">{desc}</p>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Revision Summary & Next Steps */}
          <div className="space-y-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
              <h4 className="text-sm font-semibold text-slate-900">Revision Summary</h4>

              <div className="space-y-3 text-xs">
                <div className="flex justify-between py-2 border-b border-slate-100">
                  <span className="text-slate-500">Base Release</span>
                  <span className="font-mono font-bold text-slate-800">v{baseRelease?.version}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-slate-100">
                  <span className="text-slate-500">Target SemVer</span>
                  <span className="font-mono font-bold text-[#006699]">
                    {declaredChangeType === "major"
                      ? `v${(baseRelease?.major || 1) + 1}.0.0`
                      : declaredChangeType === "minor"
                      ? `v${baseRelease?.major || 1}.${(baseRelease?.minor || 0) + 1}.0`
                      : `v${baseRelease?.major || 1}.${baseRelease?.minor || 0}.${(baseRelease?.patch || 0) + 1}`}
                  </span>
                </div>
                <div className="flex justify-between py-2 border-b border-slate-100">
                  <span className="text-slate-500">Files in Manifest</span>
                  <span className="font-semibold text-slate-800">{proposalFiles.length} files</span>
                </div>
                <div className="flex justify-between py-2 border-b border-slate-100">
                  <span className="text-slate-500">Review Required</span>
                  <span className="font-semibold text-emerald-700">Yes (Committee Quorum)</span>
                </div>
              </div>

              <div className="pt-2">
                <button
                  onClick={() => handleSaveOrSubmit(true)}
                  disabled={submitting || isStale || hasExternalActiveProposal}
                  title={hasExternalActiveProposal ? "Submission is paused while another proposal is actively under review. Save Draft is enabled." : ""}
                  className="w-full py-2.5 bg-[#006699] hover:bg-[#005580] disabled:bg-slate-300 text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  <Send className="w-4 h-4" />
                  Submit for Review
                </button>
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-2 text-xs text-slate-600">
              <div className="flex items-center gap-2 font-semibold text-slate-800">
                <Info className="w-4 h-4 text-[#006699]" />
                ORDP Versioning Rules
              </div>
              <ul className="list-disc pl-4 space-y-1 text-slate-500">
                <li>Published releases are strictly immutable.</li>
                <li>Revision proposals require committee approval to publish.</li>
                <li>PIDs are minted automatically when a release goes live.</li>
                <li>External DOIs remain disabled until institutional confirmation.</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </DashboardAwareLayout>
  );
}
