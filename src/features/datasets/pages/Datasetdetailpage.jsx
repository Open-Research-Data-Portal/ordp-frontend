import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { getLicenseInfo } from "../utils/licensing";
import {
  Scale,
  ExternalLink,
  Download,
  Share2,
  ChevronDown,
  Pencil,
  Check,
  X,
  Plus,
  Trash2,
  User,
  HardDrive,
  Archive,
  Loader2,
  GitBranch,
  History,
  RotateCcw,
  Sparkles,
  Copy,
} from "lucide-react";
import ProposeRevisionModal from "../components/ProposeRevisionModal";
import ChangeVisibilityModal from "../components/ChangeVisibilityModal";
import VersionHistoryDrawer from "../components/VersionHistoryDrawer";
import PidDoiCard from "../components/PidDoiCard";
import CitationCard from "../components/CitationCard";
import TopBar from "../../../layouts/TopBar";
import { useAuth } from "../../../context/useAuth";
import { useToast } from "../../../context/ToastContext";
import { getDashboardPath, isAdmin } from "../../../utils/userRoles";
import * as datasetsApi from "../hooks/datasetsApi";
import { getDownloadUrl, shareDatasetWith } from "../../../api/sharing";
import TabularPreview from "../../../components/ui/TabularPreview";
import { getDatasetImage } from "../../../utils/datasetImage";

// ---------------------------------------------------------------------
// DatasetDetailPage — the OWNER'S view of their own dataset.
//
// Layout mirrors the public DatasetViewPage (header with title/tags/
// download/share, file + details panel, Metadata accordion). Editing is
// layered on top via pencil triggers + an edit-mode toggle.
//
// API integration follows the same pattern as DatasetViewPage's
// normalizeDataset(): the raw DatasetSerializer response nests most
// descriptive fields under `.metadata` (MetadataSerializer), so reads
// and writes both go through that shape. Fields marked FIXME below are
// guesses at field names — confirm against the real serializer and
// adjust normalizeDataset/buildPatch together if they differ.
// ---------------------------------------------------------------------

function formatRelativeDate(dateStr) {
  if (!dateStr) return "—";
  const diffMs = Date.now() - new Date(dateStr).getTime();
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (days < 1) return "Updated today";
  if (days === 1) return "Updated 1 day ago";
  if (days < 30) return `Updated ${days} days ago`;
  const months = Math.floor(days / 30);
  return months < 12 ? `Updated ${months} mo ago` : `Updated ${Math.floor(months / 12)}y ago`;
}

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

// ---------------------------------------------------------------------
// Data File Previews (Tabular CSV & Image)
// ---------------------------------------------------------------------


// eslint-disable-next-line no-unused-vars
function ImagePreview({ url, filename, fileType }) {
  const [zoomed, setZoomed] = useState(false);
  return (
    <div className="p-4 bg-gray-900/5 border-t border-gray-100 flex flex-col items-center justify-center">
      {url ? (
        <div
          className={`relative max-h-96 max-w-full overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm transition-transform cursor-pointer ${zoomed ? "scale-110" : ""}`}
          onClick={() => setZoomed(!zoomed)}
        >
          <img src={url} alt={filename || "Image Preview"} className="h-auto max-h-96 w-auto object-contain mx-auto" />
        </div>
      ) : (
        <div className="h-32 w-full flex items-center justify-center bg-gray-100 rounded-lg text-gray-400 text-xs font-mono">
          Image preview unavailable
        </div>
      )}
      <div className="mt-2.5 flex items-center gap-3 text-xs text-gray-500 font-medium">
        <span>Image File ({String(fileType || "IMAGE").toUpperCase()})</span>
        <span>·</span>
        <button
          type="button"
          onClick={() => setZoomed(!zoomed)}
          className="text-amber-800 hover:underline font-semibold"
        >
          {zoomed ? "Reset Zoom" : "Click image to expand view"}
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------
// Raw API -> UI shape. Keep this the single place that knows how the
// backend nests fields, same role as DatasetViewPage's normalizeDataset.
// ---------------------------------------------------------------------
function normalizeFile(f) {
  if (!f) return {};
  const pr = f.preview_rows;
  let columns = (Array.isArray(f.columns) && f.columns.length > 0) ? f.columns : [];
  let rows = [];

  if (pr && typeof pr === "object" && !Array.isArray(pr)) {
    if (Array.isArray(pr.columns) && pr.columns.length > 0) {
      columns = pr.columns;
    }
    if (Array.isArray(pr.rows)) {
      rows = pr.rows;
    }
  } else if (Array.isArray(pr)) {
    rows = pr;
  }

  const origName = f.original_filename || f.filename || f.file_key || "";
  return {
    id: f.id || Math.random().toString(),
    filename: origName || (f.file_type ? `data_file.${f.file_type}` : "data file"),
    file_type:
      f.file_type ||
      (origName ? origName.split(".").pop()?.toUpperCase() : "CSV"),
    file_size: f.file_size || 0,
    download_url: f.download_url || f.file_key || null,
    columns,
    preview_rows: rows,
    item_count: f.item_count ?? f.row_count ?? null,
    column_count: f.column_count ?? (Array.isArray(columns) ? columns.length : null),
    has_missing_values: f.has_missing_values ?? null,
  };
}

function normalizeDataset(raw) {
  if (!raw) return null;
  const meta = raw.metadata || {};
  const files = Array.isArray(raw.files) ? raw.files.map(normalizeFile) : [];

  const rawContributors = Array.isArray(raw.contributors) ? raw.contributors : [];
  const metaCreators = Array.isArray(meta.creators) ? meta.creators : [];

  return {
    id: raw.id,
    title: raw.title || "Untitled Dataset",
    visibility: raw.visibility || "public",
    status: raw.status || "published",
    owner: raw.owner,
    is_owner: raw.is_owner ?? false,
    owner_name: raw.author || raw.owner_name || null,
    updated_at: raw.updated_at || raw.created_at || new Date().toISOString(),
    thumbnail_url: getDatasetImage(raw),

    description: meta.description ?? raw.description ?? "",
    keywords: Array.isArray(meta.keywords) && meta.keywords.length > 0
      ? meta.keywords
      : Array.isArray(raw.keywords) && raw.keywords.length > 0
      ? raw.keywords
      : Array.isArray(raw.tags)
      ? raw.tags
      : [],

    category: meta.category_name ?? raw.category ?? null,
    category_id: meta.category ?? null,
    languages: Array.isArray(meta.languages) ? meta.languages : (Array.isArray(raw.languages) ? raw.languages : []),

    subject_name: meta.subject_name ?? raw.subject_name ?? "",
    associated_tasks: meta.associated_tasks ?? raw.associated_tasks ?? "",
    feature_type: meta.feature_type ?? raw.feature_type ?? "",
    characteristics: Array.isArray(meta.characteristics) ? meta.characteristics : (Array.isArray(raw.characteristics) ? raw.characteristics : []),
    has_header: meta.has_header ?? raw.has_header ?? null,
    has_missing_values: meta.has_missing_values ?? raw.has_missing_values ?? null,
    instances_represent: meta.instances_represent ?? raw.instances_represent ?? "",
    collection_method: meta.collection_method ?? raw.collection_method ?? "",
    recommended_data_splits: meta.recommended_data_splits ?? raw.recommended_data_splits ?? "",
    sensitive_data_disclosure: meta.sensitive_data_disclosure ?? raw.sensitive_data_disclosure ?? "",
    data_preprocessing: meta.data_preprocessing ?? raw.data_preprocessing ?? "",

    creators: metaCreators.length > 0 ? metaCreators : rawContributors,
    contributors: rawContributors,

    collaborators_note: meta.collaborators_text ?? meta.collaborators_note ?? raw.collaborators_note ?? "",
    collaborators_text: meta.collaborators_text ?? meta.collaborators_note ?? raw.collaborators_note ?? "",
    coverage: meta.geographic_coverage ?? meta.coverage ?? raw.coverage ?? "",
    geographic_coverage: meta.geographic_coverage ?? meta.coverage ?? raw.coverage ?? "",
    temporal_coverage: meta.temporal_coverage ?? raw.temporal_coverage ?? "",
    sponsor_or_grant: meta.sponsor_or_grant ?? raw.sponsor_or_grant ?? "",
    doi_citation: meta.doi_citation ?? raw.doi_citation ?? "",

    doi: raw.doi || null,
    doi_status: raw.doi_status || (raw.doi ? "registered" : "not_configured"),
    doi_url: raw.doi_url || null,
    ordp_concept_pid: raw.ordp_concept_pid ?? null,
    published_release_id: raw.published_release_id ?? raw.published_release?.id ?? null,
    published_release: raw.published_release ?? null,
    version: raw.version || "1.0.0",
    related_publication: meta.related_resources ?? meta.related_publication ?? raw.related_publication ?? "",
    related_resources: meta.related_resources ?? meta.related_publication ?? raw.related_publication ?? "",
    citation_notes: meta.citation_notes ?? raw.citation_notes ?? "",

    files,
    is_archived: raw.is_archived ?? false,
    archived_at: raw.archived_at ?? null,
    has_active_proposal: Boolean(raw.has_active_proposal),
    raw,
    metadata: meta,
  };
}

// ---------------------------------------------------------------------
// UI draft -> API patch. `title` lives top-level on the dataset record;
// everything else editable here is read from `.metadata` in
// normalizeDataset above, so it's written back the same way. If your
// backend actually flattens these onto the dataset record instead of
// nesting under metadata, drop the `metadata: {...}` wrapper below.
// ---------------------------------------------------------------------
function buildPatch(section, draft) {
  switch (section) {
    case "header": {
      const patch = {};
      if (draft.title !== undefined) patch.title = draft.title;
      if (draft.description !== undefined) patch.description = draft.description;
      return patch;
    }
    case "keywords":
      return { keywords: Array.isArray(draft.keywords) ? draft.keywords : [] };
    case "core": {
      const patch = {};
      if (draft.has_missing_values !== undefined) patch.has_missing_values = !!draft.has_missing_values;
      if (draft.has_header !== undefined) patch.has_header = !!draft.has_header;
      return patch;
    }
    case "creators":
      return {};
    case "collaborators":
      return { collaborators_text: draft.collaborators_note ?? "" };
    case "coverage":
      return { geographic_coverage: draft.coverage ?? "" };
    case "doi": {
      const patch = {};
      if (draft.related_publication !== undefined) patch.related_resources = draft.related_publication;
      if (draft.citation_notes !== undefined) patch.citation_notes = draft.citation_notes;
      return patch;
    }
    default:
      return draft;
  }
}

const inputClass =
  "w-full px-3 py-2 border border-gray-200 rounded-md text-sm bg-white focus:outline-none focus:border-slate-900";

function EditTrigger({ onClick, label }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="text-amber-700 hover:text-amber-900 transition-colors"
    >
      <Pencil className="w-3.5 h-3.5" />
    </button>
  );
}

function EditActions({ onSave, onCancel, saving, isPublished = false }) {
  return (
    <div className="flex items-center gap-2 mt-3">
      <button
        type="button"
        onClick={onSave}
        disabled={saving}
        className="flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-md px-4 py-2 text-xs font-semibold transition-colors disabled:opacity-60"
      >
        <Check className="w-3.5 h-3.5" />
        {saving ? "Saving…" : isPublished ? "Propose Revision" : "Save"}
      </button>
      <button
        type="button"
        onClick={onCancel}
        disabled={saving}
        className="flex items-center gap-1.5 text-gray-500 hover:text-slate-900 rounded-md px-3 py-2 text-xs font-semibold transition-colors"
      >
        <X className="w-3.5 h-3.5" />
        Cancel
      </button>
    </div>
  );
}

function TagChip({ children }) {
  return (
    <span className="inline-block rounded-full bg-rose-50 px-3 py-1 text-xs font-medium text-rose-500">
      {children}
    </span>
  );
}

function VisibilityBadge({ visibility }) {
  const styles = {
    public: "bg-emerald-50 text-emerald-700 border-emerald-200",
    institutional: "bg-blue-50 text-blue-700 border-blue-200",
    restricted: "bg-amber-50 text-amber-700 border-amber-200",
    private: "bg-rose-50 text-rose-700 border-rose-200",
  };
  const labels = {
    public: "Public",
    institutional: "Institutional",
    restricted: "Restricted",
    private: "Private",
  };
  const style = styles[visibility] || "bg-gray-50 text-gray-600 border-gray-200";
  const label = labels[visibility] || visibility || "Unknown";
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${style}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {label}
    </span>
  );
}

function StatusBadge({ status }) {
  if (!status) return null;
  return (
    <span className="inline-flex items-center rounded-full border border-gray-200 bg-gray-50 px-2.5 py-1 text-xs font-semibold capitalize text-gray-600">
      {String(status).replace("_", " ")}
    </span>
  );
}

function LicenseBadge({ license, licenseInfo }) {
  const info = licenseInfo || getLicenseInfo(license);
  return (
    <a
      href={info.url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 hover:bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 transition"
      title={`${info.full_name || info.name} — ${info.description}`}
    >
      <Scale size={13} className="text-slate-500" />
      <span>{info.short_name || info.name || license || "CC BY 4.0"}</span>
      <ExternalLink size={11} className="text-slate-400" />
    </a>
  );
}

function ShareDatasetModal({ dataset, onClose, onShared }) {
  const [email, setEmail] = useState("");
  const [purpose, setPurpose] = useState("");
  const [justification, setJustification] = useState("");
  const [durationDays, setDurationDays] = useState(30);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const isRestricted = dataset?.visibility === "restricted";

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const result = await shareDatasetWith(dataset.id, {
        email,
        purpose,
        purpose_type: "read",
        justification: isRestricted ? justification : "",
        requested_duration_days: Number(durationDays) || undefined,
      });
      onShared(result);
    } catch (err) {
      setError(err?.response?.data?.detail || "Failed to share this dataset.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-lg">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">Share Dataset</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="text-gray-400 hover:text-slate-900">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">
              Recipient AASTU email <span className="text-red-500">*</span>
            </label>
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-slate-400"
              placeholder="recipient@aastu.edu.et"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">
              Purpose <span className="text-red-500">*</span>
            </label>
            <textarea
              required
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              rows={2}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-slate-400"
              placeholder="Research, teaching, replication, or academic evaluation..."
            />
          </div>

          {isRestricted && (
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">
                Restricted access justification <span className="text-red-500">*</span>
              </label>
              <textarea
                required
                value={justification}
                onChange={(e) => setJustification(e.target.value)}
                rows={2}
                className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-slate-400"
                placeholder="Why should this recipient access restricted data?"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Requested duration (days)</label>
            <input
              type="number"
              min={1}
              value={durationDays}
              onChange={(e) => setDurationDays(e.target.value)}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-slate-400"
            />
          </div>

          {error && <p className="text-xs text-red-500">{error}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {submitting ? "Sharing..." : "Share Dataset"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function DatasetDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { addToast } = useToast();

  const [dataset, setDataset] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [editMode, setEditMode] = useState(false);
  const [editingSection, setEditingSection] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [draft, setDraft] = useState({});

  const [expandedSections, setExpandedSections] = useState(() => new Set());

  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState(null);
  const [linkCopied, setLinkCopied] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [openedFiles, setOpenedFiles] = useState({});
  const [openingFileId, setOpeningFileId] = useState(null);
  const [fileOpenError, setFileOpenError] = useState(null);

  // Archival Request Modal state (5 form fields)
  const [showArchiveModal, setShowArchiveModal] = useState(false);
  const [archiveCategory, setArchiveCategory] = useState("superseded");
  const [archiveReason, setArchiveReason] = useState("");
  const [preservationPlan, setPreservationPlan] = useState("");
  const [impactLevel, setImpactLevel] = useState("no_impact");
  const [contactEmail, setContactEmail] = useState("");
  const [archiveConfirmed, setArchiveConfirmed] = useState(false);
  const [submittingArchive, setSubmittingArchive] = useState(false);
  const [isArchivingRequested, setIsArchivingRequested] = useState(false);
  const [showUnarchiveModal, setShowUnarchiveModal] = useState(false);
  const [unarchiveIntendedUse, setUnarchiveIntendedUse] = useState("research");
  const [unarchiveReason, setUnarchiveReason] = useState("");
  const [submittingUnarchive, setSubmittingUnarchive] = useState(false);
  const [isUnarchivingRequested, setIsUnarchivingRequested] = useState(false);

  // V2 Proposals & Releases
  const [proposals, setProposals] = useState([]);
  const [releases, setReleases] = useState([]);
  const [showRevisionModal, setShowRevisionModal] = useState(false);
  const [editingProposal, setEditingProposal] = useState(null); // for pre-filling edit modal
  const [pendingProposalMetadata, setPendingProposalMetadata] = useState({});
  const [showHistoryDrawer, setShowHistoryDrawer] = useState(false);
  const [showVisibilityModal, setShowVisibilityModal] = useState(false);
  const [rebasingId, setRebasingId] = useState(null);
  const [copiedDoi, setCopiedDoi] = useState(false);
  const [copiedCitation, setCopiedCitation] = useState(false);

  // 3rd-party revision permission request
  const [showRevPermModal, setShowRevPermModal] = useState(false);
  const [revPermReason, setRevPermReason] = useState("");
  const [revPermSubmitting, setRevPermSubmitting] = useState(false);

  const loadData = async (isMountedRef) => {
    setLoading(true);
    setError(null);
    try {
      const [raw, proposalsData, releasesData] = await Promise.all([
        datasetsApi.getDatasetDetail(id),
        datasetsApi.getDatasetProposals(id).catch(() => []),
        datasetsApi.getDatasetReleases(id).catch(() => []),
      ]);
      if (isMountedRef?.current !== false) {
        setDataset(normalizeDataset(raw));
        setProposals(Array.isArray(proposalsData) ? proposalsData : proposalsData?.results || []);
        setReleases(Array.isArray(releasesData) ? releasesData : releasesData?.results || []);
      }
    } catch (err) {
      console.error("Dataset detail load error:", err);
      if (isMountedRef?.current !== false) {
        setError(err.response?.data?.detail || err.message || "Failed to load this dataset.");
      }
    } finally {
      if (isMountedRef?.current !== false) setLoading(false);
    }
  };

  useEffect(() => {
    const isMountedRef = { current: true };
    loadData(isMountedRef);
    return () => {
      isMountedRef.current = false;
    };
  }, [id]);

  const handleRebase = async (proposalId) => {
    setRebasingId(proposalId);
    try {
      await datasetsApi.rebaseStaleProposal(proposalId);
      addToast("Proposal rebased onto the latest published release!", "success");
      await loadData();
    } catch (err) {
      addToast(err?.response?.data?.detail || "Failed to rebase proposal.", "error");
    } finally {
      setRebasingId(null);
    }
  };

  const isOwner = Boolean(
    dataset?.is_owner ||
    (dataset?.owner && user && String(dataset.owner?.id || dataset.owner) === String(user.id || user.user_id || user.pk))
  );

  const isCoAuthorEditor = Boolean(
    !isOwner &&
    Array.isArray(dataset?.contributors) &&
    dataset.contributors.some((c) => {
      const cUserId = c.user?.id || c.user_id || c.user;
      const myId = user?.id || user?.user_id || user?.pk;
      return String(cUserId) === String(myId) && c.contributor_type === "co_author" && c.permission === "edit";
    })
  );

  const canManageVisibility = isOwner || isCoAuthorEditor || isAdmin(user);
  const isApproved = dataset?.status === "approved" || dataset?.status === "published";
  const isPublished = Boolean(dataset?.published_release_id || dataset?.status === "published");
  const files = dataset?.files || [];

  async function handleOpenFile(file) {
    if (!file?.id) return;
    setOpeningFileId(file.id);
    setFileOpenError(null);
    try {
      const opened = await datasetsApi.viewDatasetFile(id, file.id);
      setOpenedFiles((current) => ({ ...current, [file.id]: opened }));
    } catch (err) {
      setFileOpenError(err.response?.data?.detail || "You do not have permission to open this file.");
    } finally {
      setOpeningFileId(null);
    }
  }

  async function handleArchiveSubmit(e) {
    e.preventDefault();
    if (!archiveReason.trim() || !preservationPlan.trim() || !contactEmail.trim() || !archiveConfirmed) return;
    setSubmittingArchive(true);
    try {
      const fullReason = `[Impact: ${impactLevel}] [Preservation: ${preservationPlan.trim()}] [Contact: ${contactEmail.trim()}] ${archiveReason.trim()}`;
      await datasetsApi.requestDatasetArchive(id, {
        reasonCategory: archiveCategory,
        reason: fullReason,
      });
      addToast(
        "Archival request submitted successfully! Sent to review committee for approval.",
        "success"
      );
      setShowArchiveModal(false);
      setArchiveReason("");
      setPreservationPlan("");
      setIsArchivingRequested(true);
    } catch (err) {
      console.error("Archive request error:", err);
      addToast(err?.response?.data?.detail || "Failed to submit archival request.", "error");
    } finally {
      setSubmittingArchive(false);
    }
  }
  async function handleUnarchiveSubmit(e) {
    e.preventDefault();
    if (!unarchiveReason.trim()) return;
    setSubmittingUnarchive(true);
    try {
      await datasetsApi.requestDatasetUnarchive(id, {
        intendedUse: unarchiveIntendedUse,
        reason: unarchiveReason.trim(),
      });
      addToast(
        "Unarchive request submitted successfully! Sent to admin for review.",
        "success"
      );
      setShowUnarchiveModal(false);
      setUnarchiveReason("");
      setIsUnarchivingRequested(true);
    } catch (err) {
      console.error("Unarchive request error:", err);
      addToast(err?.response?.data?.detail || "Failed to submit unarchive request.", "error");
    } finally {
      setSubmittingUnarchive(false);
    }
  }


  function startEditing(section, initialDraft) {
    setSaveError(null);
    setDraft(initialDraft);
    setEditingSection(section);
  }

  function cancelEditing() {
    setEditingSection(null);
    setDraft({});
    setSaveError(null);
  }

  async function saveSection(section, sectionDraft) {
    const mergedChanges = { ...draft, ...sectionDraft };

    if (isPublished) {
      addToast(
        "Published datasets require a revision proposal for metadata changes. Opening revision proposal...",
        "info"
      );
      setPendingProposalMetadata(mergedChanges);
      const existing = proposals.find((p) =>
        ["draft", "changes_requested"].includes(p.status)
      );
      setEditingProposal(existing || null);
      setShowRevisionModal(true);
      return;
    }

    setSaving(true);
    setSaveError(null);
    try {
      const patch = buildPatch(section, sectionDraft);
      const updated = await datasetsApi.updateDataset(id, patch);

      setDataset((prev) => {
        // If the API returns the full raw record (has its own `.metadata`),
        // re-normalize it so we stay in sync with whatever the backend
        // actually persisted, rather than trusting our optimistic patch.
        if (updated && (updated.metadata || updated.title)) {
          return normalizeDataset(updated);
        }
        // Otherwise fall back to an optimistic merge of the normalized
        // draft values the user just edited.
        return { ...prev, ...sectionDraft };
      });
      addToast("Changes saved successfully!", "success");
      setEditingSection(null);
      setDraft({});
    } catch (err) {
      if (err.response?.status === 409 && err.response?.data?.proposal_required_fields) {
        addToast(
          "Published datasets require a new version proposal for this change. Opening revision proposal...",
          "warning"
        );
        setPendingProposalMetadata(mergedChanges);
        const existing = proposals.find((p) =>
          ["draft", "changes_requested"].includes(p.status)
        );
        setEditingProposal(existing || null);
        setShowRevisionModal(true);
      } else {
        setSaveError(err.response?.data?.detail || "Failed to save changes.");
      }
    } finally {
      setSaving(false);
    }
  }

  const toggleSection = (key) => {
    setExpandedSections((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const expandAll = () => {
    setExpandedSections(new Set(["authors", "collaborators", "coverage", "doi"]));
  };

  async function handleDownload() {
    setDownloading(true);
    setDownloadError(null);
    try {
      const url = await getDownloadUrl(id);
      window.location.assign(url);
    } catch (err) {
      console.error("Failed to get download URL:", err);
      setDownloadError(err.response?.data?.detail || "Couldn't start the download. Please try again.");
    } finally {
      setDownloading(false);
    }
  }

  async function handleShare() {
    if (dataset.visibility === "private") {
      addToast("Private datasets cannot be shared.", "error");
      return;
    }
    if (dataset.visibility === "public" || dataset.visibility === "restricted") {
      setShowShareModal(true);
      return;
    }
    try {
      await navigator.clipboard.writeText(window.location.href);
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy link:", err);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F5F5F3] flex flex-col">
        <TopBar />
        <div className="w-full px-6 lg:px-10 py-8 flex-1">
          <div className="h-40 animate-pulse rounded-2xl border border-gray-200 bg-white" />
          <div className="mt-6 h-32 animate-pulse rounded-2xl border border-gray-200 bg-white" />
          <div className="mt-6 h-64 animate-pulse rounded-2xl border border-gray-200 bg-white" />
        </div>
      </div>
    );
  }

  if (error || !dataset) {
    return (
      <div className="min-h-screen bg-[#F5F5F3] flex flex-col">
        <TopBar />
        <div className="w-full px-6 lg:px-10 py-16 text-center flex-1">
          <p className="text-sm text-gray-500">{error || "This dataset couldn't be found."}</p>
          <button
            type="button"
            onClick={() => navigate(getDashboardPath(user))}
            className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Back to dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F5F3] flex flex-col">
      <TopBar />
      <div className="w-full px-6 lg:px-10 py-8 flex-1">
        <nav className="flex items-center gap-2 text-xs text-gray-500 mb-2" aria-label="Breadcrumb">
          <Link to="/my-datasets" className="hover:text-slate-900 transition-colors">
            My Datasets
          </Link>
          <span>/</span>
          <span className="text-slate-900 font-medium truncate max-w-[200px] sm:max-w-md">
            {dataset.title}
          </span>
        </nav>
        <div className="mb-4 flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={() => navigate(getDashboardPath(user))}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-slate-900 transition-colors"
          >
            ← Back to dashboard
          </button>
          <button
            type="button"
            onClick={() => navigate("/my-datasets")}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-slate-900 transition-colors"
          >
            ← Back to My Datasets
          </button>
        </div>

        {/* Header */}
        <div className="rounded-2xl border border-gray-200 bg-white p-8 shadow-sm">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
            <div className="flex flex-col justify-between h-full">
              <div>
                <div className="flex items-start justify-between gap-3">
                  {editingSection === "header" ? (
                    <div className="w-full">
                      <label className="block text-xs font-semibold text-gray-500 mb-1">Title</label>
                      <input
                        type="text"
                        value={draft.title ?? ""}
                        onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
                        className={`${inputClass} mb-3 text-lg font-serif font-bold`}
                      />
                      <label className="block text-xs font-semibold text-gray-500 mb-1">Description</label>
                      <textarea
                        value={draft.description ?? ""}
                        onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
                        rows={4}
                        className={`${inputClass} resize-y`}
                      />
                      {saveError && <p className="text-red-500 text-xs mt-2">{saveError}</p>}
                      <EditActions
                        isPublished={isPublished}
                        saving={saving}
                        onCancel={cancelEditing}
                        onSave={() =>
                          saveSection("header", { title: draft.title, description: draft.description })
                        }
                      />
                    </div>
                  ) : (
                    <>
                      <div className="flex-1">
                        <div className="flex flex-wrap items-center gap-3 mb-3">
                          <h1 className="text-3xl sm:text-4xl font-serif font-bold text-slate-900 leading-tight">
                            {dataset.title}
                          </h1>
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
                            v{dataset.version}
                          </span>
                          <div className="inline-flex items-center gap-1.5">
                            <VisibilityBadge visibility={dataset.visibility} />
                            {canManageVisibility && (
                              <button
                                type="button"
                                onClick={() => setShowVisibilityModal(true)}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 transition"
                                title="Change dataset visibility"
                              >
                                <Pencil size={11} />
                                <span>Change</span>
                              </button>
                            )}
                          </div>
                          <StatusBadge status={dataset.status} />
                          <LicenseBadge license={dataset.license} licenseInfo={dataset.license_info} />

                          {(dataset.doi || dataset.ordp_concept_pid) && (
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-mono bg-slate-50 border border-slate-200 text-slate-500 font-normal">
                              <span className="text-[10px] uppercase font-medium text-slate-400">
                                {dataset.doi?.startsWith("10.") ? "DOI" : "PID"}
                              </span>
                              <span className="text-slate-500 font-normal">{dataset.doi || dataset.ordp_concept_pid}</span>
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard.writeText(dataset.doi || dataset.ordp_concept_pid);
                                  setCopiedDoi(true);
                                  setTimeout(() => setCopiedDoi(false), 2000);
                                }}
                                className="ml-0.5 text-slate-400 hover:text-slate-700 transition"
                                title="Copy Identifier"
                              >
                                {copiedDoi ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                              </button>
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-2 mb-3">
                          <div className="h-7 w-7 rounded-full bg-slate-200 flex items-center justify-center text-xs font-bold text-slate-700">
                            {(dataset.owner_name || user?.username || "U").slice(0, 2).toUpperCase()}
                          </div>
                          <span className="text-sm font-medium text-gray-700">
                            {dataset.owner_name || "You"}
                          </span>
                          <span className="text-xs text-gray-400">
                            · {formatRelativeDate(dataset.updated_at)}
                          </span>
                        </div>
                        <p className="whitespace-pre-line text-sm leading-relaxed text-gray-600">
                          {dataset.description || "No description provided."}
                        </p>
                      </div>
                      {isOwner && editMode && (
                        <EditTrigger
                          label="Edit title and description"
                          onClick={() =>
                            startEditing("header", {
                              title: dataset.title,
                              description: dataset.description,
                            })
                          }
                        />
                      )}
                    </>
                  )}
                </div>

                <div className="mt-4">
                  {editingSection === "keywords" ? (
                    <div>
                      <div className="flex flex-wrap gap-2 mb-3">
                        {(draft.keywords || []).map((keyword, index) => (
                          <span
                            key={`${keyword}-${index}`}
                            className="flex items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1 text-xs font-medium text-rose-500"
                          >
                            {keyword}
                            <button
                              type="button"
                              onClick={() =>
                                setDraft((d) => ({
                                  ...d,
                                  keywords: d.keywords.filter((_, idx) => idx !== index),
                                }))
                              }
                              aria-label={`Remove ${keyword}`}
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={draft.newKeyword || ""}
                          onChange={(e) => setDraft((d) => ({ ...d, newKeyword: e.target.value }))}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && draft.newKeyword?.trim()) {
                              e.preventDefault();
                              setDraft((d) => ({
                                ...d,
                                keywords: [...(d.keywords || []), d.newKeyword.trim()],
                                newKeyword: "",
                              }));
                            }
                          }}
                          placeholder="Add keyword"
                          className={inputClass}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!draft.newKeyword?.trim()) return;
                            setDraft((d) => ({
                              ...d,
                              keywords: [...(d.keywords || []), d.newKeyword.trim()],
                              newKeyword: "",
                            }));
                          }}
                          className="shrink-0 bg-rose-50 text-rose-500 rounded-md px-3 hover:bg-rose-100 transition-colors"
                          aria-label="Add keyword"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                      {saveError && <p className="text-red-500 text-xs mt-2">{saveError}</p>}
                      <EditActions
                        isPublished={isPublished}
                        saving={saving}
                        onCancel={cancelEditing}
                        onSave={() => saveSection("keywords", { keywords: draft.keywords })}
                      />
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      {(dataset.keywords || []).map((tag) => (
                        <TagChip key={tag}>{tag}</TagChip>
                      ))}
                      {(!dataset.keywords || dataset.keywords.length === 0) && (
                        <span className="text-xs text-gray-400">No keywords listed</span>
                      )}
                      {isOwner && editMode && (
                        <EditTrigger
                          label="Edit keywords"
                          onClick={() =>
                            startEditing("keywords", {
                              keywords: dataset.keywords ? [...dataset.keywords] : [],
                              newKeyword: "",
                            })
                          }
                        />
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-8">
                {isApproved ? (
                  <div className="flex items-center gap-3 flex-wrap">
                    <button
                      type="button"
                      onClick={handleDownload}
                      disabled={downloading}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition disabled:opacity-50"
                    >
                      <Download size={16} />
                      {downloading ? "Preparing…" : "Download Dataset"}
                    </button>
                    {isApproved && !isOwner && (
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => {
                            const existing = proposals.find((p) =>
                              ["draft", "changes_requested"].includes(p.status)
                            );
                            if (existing) {
                              navigate(`/datasets/${id}/proposals/${existing.id}/edit`);
                            } else {
                              navigate(`/datasets/${id}/proposals/new`);
                            }
                          }}
                          className="inline-flex items-center justify-center gap-2 rounded-xl bg-gold hover:bg-gold-dark text-white px-5 py-2.5 text-sm font-semibold transition shadow-xs"
                        >
                          <GitBranch size={16} />
                          <span>Propose Revision</span>
                        </button>
                        {dataset.has_active_proposal && (
                          <span
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200"
                            title="Another revision proposal for this dataset is currently awaiting review by the committee."
                          >
                            <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                            <span>Active Review in Progress</span>
                          </span>
                        )}
                      </div>
                    )}
                    {isOwner && (
                      <button
                        type="button"
                        onClick={async () => {
                          if (editMode) {
                            if (editingSection && Object.keys(draft).length > 0) {
                              await saveSection(editingSection, draft);
                            } else {
                              cancelEditing();
                            }
                            setEditMode(false);
                          } else {
                            setEditMode(true);
                          }
                        }}
                        className={`inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition shadow-xs ${
                          editMode
                            ? "bg-slate-900 text-white hover:bg-slate-800"
                            : "bg-amber-100 text-amber-900 hover:bg-amber-200 border border-amber-300"
                        }`}
                      >
                        <Pencil size={15} />
                        <span>{editMode ? "Done Editing" : "Edit Dataset"}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowHistoryDrawer(true)}
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 px-5 py-2.5 text-sm font-semibold text-slate-900 hover:border-gray-300 transition"
                    >
                      <History size={16} />
                      <span>Releases ({releases.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleShare}
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 px-5 py-2.5 text-sm font-semibold text-slate-900 hover:border-gray-300 transition"
                    >
                      <Share2 size={16} />
                      {linkCopied ? "Link Copied!" : "Share"}
                    </button>
                    {isOwner && (
                      <button
                        type="button"
                        onClick={() => {
                          if (dataset.is_archived) {
                            setShowUnarchiveModal(true);
                            return;
                          }
                          if (!contactEmail && user?.email) setContactEmail(user.email);
                          setShowArchiveModal(true);
                        }}
                        disabled={dataset.is_archived ? isUnarchivingRequested : isArchivingRequested}
                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-5 py-2.5 text-sm font-semibold text-amber-900 hover:bg-amber-100 transition shadow-2xs disabled:opacity-60"
                      >
                        <Archive size={16} />
                        {dataset.is_archived ? (isUnarchivingRequested ? "Unarchival Requested" : "Unarchive Dataset") : (isArchivingRequested ? "Archival Requested" : "Archive Dataset")}
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {isOwner && dataset?.status === "draft" && (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-amber-50 border border-amber-200 rounded-2xl">
                        <div>
                          <p className="text-xs font-bold text-amber-900">Draft Dataset</p>
                          <p className="text-xs text-amber-800 mt-0.5">
                            This dataset is saved as a draft and has not been submitted for committee review yet.
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <Link
                            to={`/datasets/contribute?draft=${id}`}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-amber-300 text-amber-900 text-xs font-semibold hover:bg-amber-100 transition shadow-2xs"
                          >
                            <Pencil size={13} />
                            <span>Continue Editing / Upload</span>
                          </Link>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await datasetsApi.submitDataset(id, true);
                                addToast("Dataset submitted for review successfully!", "success");
                                await loadData();
                              } catch (err) {
                                addToast(
                                  err?.response?.data?.detail || "Failed to submit dataset. Please make sure files, category, and language are attached.",
                                  "error"
                                );
                              }
                            }}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-navy hover:bg-navy-light text-white text-xs font-semibold transition shadow-2xs"
                          >
                            <Send size={13} />
                            <span>Submit for Review</span>
                          </button>
                        </div>
                      </div>
                    )}
                    <p className="text-xs text-gray-500">
                      Download, sharing, and archiving will be available once this dataset is approved.
                    </p>
                  </div>
                )}
                {downloadError && <p className="mt-2 text-xs text-red-500">{downloadError}</p>}
                {isOwner && editMode && (
                  <div className="mt-3 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                    <span className="font-bold">ℹ️ Edit mode active:</span> Click the pencil icon next to title, description, keywords, or details below to modify fields. {isPublished ? 'Clicking "Propose Revision" will initiate a revision proposal with your changes.' : 'Click "Save" to save draft changes.'}
                  </div>
                )}
                {!isOwner && isApproved && (
                  <button
                    type="button"
                    onClick={() => setShowRevPermModal(true)}
                    className="mt-3 text-xs font-semibold text-blue-700 hover:text-blue-900 transition-colors flex items-center gap-1.5"
                  >
                    <GitBranch size={13} />
                    Request permission to propose a revision
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-col">
              <div className="h-64 w-full overflow-hidden rounded-xl bg-gray-100 shadow-md border border-gray-200">
                {dataset.thumbnail_url ? (
                  <img
                    src={dataset.thumbnail_url}
                    alt={dataset.title}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="h-full w-full flex items-center justify-center bg-gradient-to-br from-slate-800 to-slate-950 text-white text-xs font-mono">
                    No Preview
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Active Proposals Banners */}
        {dataset.has_active_proposal && !isOwner && !proposals.some((p) => p.status === "pending_review") && (
          <div className="mt-4 p-4 rounded-2xl border border-blue-200 bg-blue-50/70 text-blue-900 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <GitBranch size={18} className="text-blue-700 shrink-0" />
              <div>
                <span className="font-bold text-xs uppercase tracking-wider">Committee Review in Progress</span>
                <p className="text-xs text-blue-800 mt-0.5">
                  A revision proposal is currently awaiting decision by the review committee. You can still prepare and save a private draft revision; submissions will open once review concludes.
                </p>
              </div>
            </div>
          </div>
        )}
        {proposals
          .filter((p) => ["draft", "pending_review", "changes_requested", "stale"].includes(p.status))
          .map((prop) => (
            <div
              key={prop.id}
              className={`mt-4 p-5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                prop.status === "stale"
                  ? "bg-amber-50/70 border-amber-200 text-amber-900"
                  : prop.status === "changes_requested"
                  ? "bg-rose-50/70 border-rose-200 text-rose-900"
                  : prop.status === "pending_review"
                  ? "bg-blue-50/70 border-blue-200 text-blue-900"
                  : "bg-gray-50 border-gray-200 text-gray-800"
              }`}
            >
              <div className="flex items-start gap-3">
                <div className="mt-0.5">
                  <GitBranch size={18} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-xs uppercase tracking-wider">
                      Proposal: {prop.declared_change_type || "revision"}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full uppercase bg-white/70">
                      {prop.status.replace("_", " ")}
                    </span>
                  </div>
                  <p className="text-xs mt-1 font-medium">{prop.change_summary || "Revision proposal in progress."}</p>
                  {prop.status === "stale" && (
                    <p className="text-[11px] mt-0.5 opacity-80">
                      A newer release was published since this proposal was drafted. Rebase to update against the current release.
                    </p>
                  )}
                  {prop.status === "changes_requested" && (
                    <p className="text-[11px] mt-0.5 opacity-80">
                      Reviewers requested revisions before this proposal can be approved.
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                {prop.status === "stale" && (
                  <button
                    type="button"
                    disabled={rebasingId === prop.id}
                    onClick={() => handleRebase(prop.id)}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-800 hover:bg-amber-900 text-white text-xs font-semibold transition disabled:opacity-50"
                  >
                    {rebasingId === prop.id ? <Loader2 size={13} className="animate-spin" /> : <RotateCcw size={13} />}
                    <span>Rebase Proposal</span>
                  </button>
                )}
                {prop.status === "changes_requested" && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingProposal(prop);
                      setShowRevisionModal(true);
                    }}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold transition"
                  >
                    <Sparkles size={13} />
                    <span>Edit & Resubmit</span>
                  </button>
                )}
                {prop.status === "draft" && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingProposal(prop);
                        setShowRevisionModal(true);
                      }}
                      className="px-4 py-2 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-700 hover:bg-gray-100 transition"
                    >
                      Edit Draft
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await datasetsApi.submitDatasetProposal(prop.id);
                          addToast("Proposal submitted for review!", "success");
                          loadData();
                        } catch (err) {
                          addToast(err?.response?.data?.detail || "Failed to submit proposal", "error");
                        }
                      }}
                      className="px-4 py-2 rounded-xl bg-navy hover:bg-navy-light text-white text-xs font-semibold transition"
                    >
                      Submit for Review
                    </button>
                  </>
                )}
                <Link
                  to={`/datasets/${id}/proposals/${prop.id}`}
                  className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition shadow-2xs"
                >
                  View Details & Diff
                </Link>
              </div>
            </div>
          ))}

        {/* Files + Dataset Details */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_260px]">
          <div className="rounded-2xl border border-gray-200 bg-white p-5 space-y-6 min-w-0 overflow-hidden">
            <p className="text-sm font-bold text-slate-900">data file</p>
            {files.length === 0 ? (
              <p className="text-sm text-gray-400">No files uploaded yet.</p>
            ) : (
              files.map((f, idx) => {
                const fType = (f.file_type || "").toLowerCase();
                const isImage = ["jpg", "jpeg", "png", "gif", "webp", "svg"].includes(fType);
                const isTabular = ["csv", "xlsx", "xls", "tsv", "json", "parquet", "sqlite"].includes(fType) || (f.preview_rows && f.preview_rows.length > 0);

                return (
                  <div key={f.id || idx} className="border border-gray-100 rounded-xl overflow-hidden bg-gray-50/50 min-w-0">
                    <div className="p-4 flex items-center justify-between gap-4 border-b border-gray-100 bg-white">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-9 h-9 rounded-lg bg-gray-50 border border-gray-200 flex items-center justify-center shrink-0">
                          <HardDrive className="w-4 h-4 text-amber-700" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {f.filename || `File ${idx + 1}`}
                          </p>
                          <p className="text-xs text-gray-500">
                            {formatBytes(f.file_size)}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleOpenFile(f)}
                        disabled={openingFileId === f.id}
                        className="shrink-0 rounded-lg border border-amber-200 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-50 disabled:opacity-60"
                      >
                        {openingFileId === f.id ? "Opening…" : "Open file"}
                      </button>
                      {f.download_url ? (
                        <a
                          href={f.download_url}
                          className="shrink-0 text-gray-400 hover:text-slate-900 transition-colors"
                          title="Download file"
                          aria-label="Download file"
                        >
                          <Download size={16} />
                        </a>
                      ) : null}
                    </div>

                    {/* Content View Based on Data Type */}
                    {fileOpenError ? (
                      <p className="p-4 text-xs text-red-600">{fileOpenError}</p>
                    ) : openedFiles[f.id]?.preview?.available && isTabular ? (
                      <div className="p-4">
                        <TabularPreview
                          columns={openedFiles[f.id].preview.columns}
                          rows={openedFiles[f.id].preview.rows}
                          maxRows={10}
                          maxHeight={320}
                        />
                      </div>
                    ) : openedFiles[f.id]?.file_url && isImage ? (
                      <div className="p-4 flex flex-col items-center justify-center bg-gray-900/5">
                        <div className="max-h-96 max-w-full overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">
                          <img src={openedFiles[f.id].file_url} alt={f.filename} className="h-auto max-h-96 w-auto object-contain mx-auto" />
                        </div>
                        <p className="text-xs text-gray-500 mt-2">Image Preview ({f.file_type?.toUpperCase() || "IMAGE"})</p>
                      </div>
                    ) : (
                      <div className="p-6 text-center text-xs text-gray-400">
                        Select “Open file” to view this file using your assigned permission.
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Dataset Details (editable core metadata) */}
          <div className="rounded-2xl border border-gray-200 bg-white p-5">
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm font-bold text-slate-900">Dataset Details</p>
              {isOwner && editMode && editingSection !== "core" && (
                <EditTrigger
                  label="Edit dataset details"
                  onClick={() =>
                    startEditing("core", {
                      characteristics: (dataset.characteristics || []).join(", "),
                      subject_name: dataset.subject_name || "",
                      associated_tasks: dataset.associated_tasks || "",
                      feature_type: dataset.feature_type || "",
                      item_count: files[0]?.item_count ?? "",
                      column_count: files[0]?.column_count ?? "",
                      has_missing_values: !!(dataset.has_missing_values ?? files[0]?.has_missing_values),
                    })
                  }
                />
              )}
            </div>

            {editingSection === "core" ? (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-500 mb-1">Subject Area</label>
                  <input
                    type="text"
                    value={draft.subject_name ?? ""}
                    onChange={(e) => setDraft((d) => ({ ...d, subject_name: e.target.value }))}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 mb-1">Associated Tasks</label>
                  <input
                    type="text"
                    value={draft.associated_tasks ?? ""}
                    onChange={(e) => setDraft((d) => ({ ...d, associated_tasks: e.target.value }))}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 mb-1">Feature Type</label>
                  <input
                    type="text"
                    value={draft.feature_type ?? ""}
                    onChange={(e) => setDraft((d) => ({ ...d, feature_type: e.target.value }))}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 mb-1">
                    Dataset Characteristics
                  </label>
                  <input
                    type="text"
                    value={draft.characteristics ?? ""}
                    onChange={(e) => setDraft((d) => ({ ...d, characteristics: e.target.value }))}
                    placeholder="Comma-separated, e.g. Tabular, Multivariate"
                    className={inputClass}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-500 mb-1"># Instances</label>
                    <input
                      type="number"
                      value={draft.item_count ?? ""}
                      onChange={(e) => setDraft((d) => ({ ...d, item_count: e.target.value }))}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-500 mb-1"># Features</label>
                    <input
                      type="number"
                      value={draft.column_count ?? ""}
                      onChange={(e) => setDraft((d) => ({ ...d, column_count: e.target.value }))}
                      className={inputClass}
                    />
                  </div>
                </div>
                <label className="flex items-center gap-2 text-sm text-slate-900">
                  <input
                    type="checkbox"
                    checked={!!draft.has_missing_values}
                    onChange={(e) => setDraft((d) => ({ ...d, has_missing_values: e.target.checked }))}
                  />
                  Has Missing Values
                </label>
                {saveError && <p className="text-red-500 text-xs">{saveError}</p>}
                <EditActions isPublished={isPublished} saving={saving} onCancel={cancelEditing} onSave={() => saveSection("core", draft)} />
              </div>
            ) : (
              <div className="space-y-2.5 text-xs text-gray-600">
                <p>
                  <span className="font-semibold text-slate-800">Subject Area:</span> {dataset.subject_name || "—"}
                </p>
                <p>
                  <span className="font-semibold text-slate-800">Associated Tasks:</span>{" "}
                  {dataset.associated_tasks || "—"}
                </p>
                <p>
                  <span className="font-semibold text-slate-800">Feature Type:</span> {dataset.feature_type || "—"}
                </p>
                <p>
                  <span className="font-semibold text-slate-800">Characteristics:</span>{" "}
                  {(dataset.characteristics || []).join(", ") || "—"}
                </p>
                <p>
                  <span className="font-semibold text-slate-800"># Instances:</span> {files[0]?.item_count ?? "—"}
                </p>
                <p>
                  <span className="font-semibold text-slate-800"># Features:</span> {files[0]?.column_count ?? "—"}
                </p>
                <p>
                  <span className="font-semibold text-slate-800">Missing Values:</span>{" "}
                  {(dataset.has_missing_values ?? files[0]?.has_missing_values) ? "Yes" : "No"}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Metadata accordion */}
        <div className="mt-6 rounded-2xl border border-gray-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Metadata</h2>
            <button
              type="button"
              onClick={expandAll}
              className="rounded-md border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-600 hover:border-gray-300"
            >
              Expand All
            </button>
          </div>

          <div className="mt-3 divide-y divide-gray-100">
            {/* Authors (Creators) */}
            <div>
              <button
                type="button"
                onClick={() => toggleSection("authors")}
                className="flex w-full items-center justify-between py-3 text-left"
              >
                <span className="text-sm font-medium text-amber-700">Authors</span>
                <ChevronDown
                  size={16}
                  className={`text-gray-400 transition-transform ${
                    expandedSections.has("authors") ? "rotate-180" : ""
                  }`}
                />
              </button>
              {expandedSections.has("authors") && (
                <div className="pb-4">
                  {editingSection === "authors" ? (
                    <div className="flex flex-col gap-3">
                      {(draft.creators || []).map((creator, index) => (
                        <div key={index} className="border border-gray-200 rounded-md p-3 flex flex-col gap-2">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-gray-500">Author {index + 1}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setDraft((d) => ({
                                  ...d,
                                  creators: d.creators.filter((_, idx) => idx !== index),
                                }))
                              }
                              aria-label="Remove author"
                              className="text-red-500 hover:opacity-70"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <input
                            type="text"
                            value={creator.name || ""}
                            onChange={(e) =>
                              setDraft((d) => ({
                                ...d,
                                creators: d.creators.map((item, idx) =>
                                  idx === index ? { ...item, name: e.target.value } : item
                                ),
                              }))
                            }
                            placeholder="Name"
                            className={inputClass}
                          />
                          <input
                            type="email"
                            value={creator.email || ""}
                            onChange={(e) =>
                              setDraft((d) => ({
                                ...d,
                                creators: d.creators.map((item, idx) =>
                                  idx === index ? { ...item, email: e.target.value } : item
                                ),
                              }))
                            }
                            placeholder="Email"
                            className={inputClass}
                          />
                          <input
                            type="text"
                            value={creator.affiliation || ""}
                            onChange={(e) =>
                              setDraft((d) => ({
                                ...d,
                                creators: d.creators.map((item, idx) =>
                                  idx === index ? { ...item, affiliation: e.target.value } : item
                                ),
                              }))
                            }
                            placeholder="Affiliation (optional)"
                            className={inputClass}
                          />
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((d) => ({
                            ...d,
                            creators: [...(d.creators || []), { name: "", email: "", affiliation: "" }],
                          }))
                        }
                        className="flex items-center justify-center gap-1.5 text-xs font-semibold text-amber-700 border border-dashed border-amber-200 rounded-md py-2 hover:bg-amber-50 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add author
                      </button>
                      {saveError && <p className="text-red-500 text-xs">{saveError}</p>}
                      <EditActions
                        isPublished={isPublished}
                        saving={saving}
                        onCancel={cancelEditing}
                        onSave={() => saveSection("creators", { creators: draft.creators })}
                      />
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1">
                        {(dataset.creators || []).map((creator, index) => (
                          <div key={index} className="mb-2 last:mb-0">
                            <p className="text-sm font-semibold text-slate-900">{creator.name}</p>
                            <p className="text-xs text-gray-500 flex items-center gap-1.5">
                              <User className="w-3 h-3" />
                              {creator.email}
                            </p>
                            {creator.affiliation && (
                              <p className="text-xs text-gray-500 ml-5">{creator.affiliation}</p>
                            )}
                          </div>
                        ))}
                        {(!dataset.creators || dataset.creators.length === 0) && (
                          <p className="text-sm text-gray-400">No authors listed</p>
                        )}
                      </div>
                      {isOwner && editMode && (
                        <EditTrigger
                          label="Edit authors"
                          onClick={() =>
                            startEditing("authors", {
                              creators: dataset.creators ? dataset.creators.map((c) => ({ ...c })) : [],
                            })
                          }
                        />
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Collaborators */}
            <div>
              <button
                type="button"
                onClick={() => toggleSection("collaborators")}
                className="flex w-full items-center justify-between py-3 text-left"
              >
                <span className="text-sm font-medium text-amber-700">Collaborators</span>
                <ChevronDown
                  size={16}
                  className={`text-gray-400 transition-transform ${
                    expandedSections.has("collaborators") ? "rotate-180" : ""
                  }`}
                />
              </button>
              {expandedSections.has("collaborators") && (
                <div className="pb-4">
                  {editingSection === "collaborators" ? (
                    <div>
                      <textarea
                        value={draft.collaborators_note ?? ""}
                        onChange={(e) => setDraft((d) => ({ ...d, collaborators_note: e.target.value }))}
                        rows={2}
                        placeholder="List any external collaborators"
                        className={`${inputClass} resize-y`}
                      />
                      {saveError && <p className="text-red-500 text-xs mt-2">{saveError}</p>}
                      <EditActions
                        isPublished={isPublished}
                        saving={saving}
                        onCancel={cancelEditing}
                        onSave={() => saveSection("collaborators", { collaborators_note: draft.collaborators_note })}
                      />
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-sm text-gray-500 flex-1">
                        {dataset.collaborators_note || "No external collaborators listed for this dataset yet."}
                      </p>
                      {isOwner && editMode && (
                        <EditTrigger
                          label="Edit collaborators"
                          onClick={() =>
                            startEditing("collaborators", {
                              collaborators_note: dataset.collaborators_note || "",
                            })
                          }
                        />
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Coverage */}
            <div>
              <button
                type="button"
                onClick={() => toggleSection("coverage")}
                className="flex w-full items-center justify-between py-3 text-left"
              >
                <span className="text-sm font-medium text-amber-700">Coverage</span>
                <ChevronDown
                  size={16}
                  className={`text-gray-400 transition-transform ${
                    expandedSections.has("coverage") ? "rotate-180" : ""
                  }`}
                />
              </button>
              {expandedSections.has("coverage") && (
                <div className="pb-4">
                  {editingSection === "coverage" ? (
                    <div>
                      <textarea
                        value={draft.coverage ?? ""}
                        onChange={(e) => setDraft((d) => ({ ...d, coverage: e.target.value }))}
                        rows={2}
                        placeholder="e.g. Addis Ababa metropolitan area, Jan–Dec 2024"
                        className={`${inputClass} resize-y`}
                      />
                      {saveError && <p className="text-red-500 text-xs mt-2">{saveError}</p>}
                      <EditActions
                        isPublished={isPublished}
                        saving={saving}
                        onCancel={cancelEditing}
                        onSave={() => saveSection("coverage", { coverage: draft.coverage })}
                      />
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-sm text-gray-500 flex-1">{dataset.coverage || "Not specified."}</p>
                      {isOwner && editMode && (
                        <EditTrigger
                          label="Edit coverage"
                          onClick={() => startEditing("coverage", { coverage: dataset.coverage || "" })}
                        />
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* DOI Citation */}
            <div>
              <button
                type="button"
                onClick={() => toggleSection("doi")}
                className="flex w-full items-center justify-between py-3 text-left"
              >
                <span className="text-sm font-medium text-amber-700">DOI Citation</span>
                <ChevronDown
                  size={16}
                  className={`text-gray-400 transition-transform ${
                    expandedSections.has("doi") ? "rotate-180" : ""
                  }`}
                />
              </button>
              {expandedSections.has("doi") && (
                <div className="pb-4">
                  {editingSection === "doi" ? (
                    <div>
                      <label className="block text-xs font-semibold text-gray-500 mb-1">
                        Related Publication (URL)
                      </label>
                      <input
                        type="text"
                        value={draft.related_publication ?? ""}
                        onChange={(e) => setDraft((d) => ({ ...d, related_publication: e.target.value }))}
                        className={`${inputClass} mb-3`}
                      />
                      <label className="block text-xs font-semibold text-gray-500 mb-1">Citation Notes</label>
                      <textarea
                        value={draft.citation_notes ?? ""}
                        onChange={(e) => setDraft((d) => ({ ...d, citation_notes: e.target.value }))}
                        rows={2}
                        className={`${inputClass} resize-y`}
                      />
                      {saveError && <p className="text-red-500 text-xs mt-2">{saveError}</p>}
                      <EditActions
                        isPublished={isPublished}
                        saving={saving}
                        onCancel={cancelEditing}
                        onSave={() =>
                          saveSection("doi", {
                            related_publication: draft.related_publication,
                            citation_notes: draft.citation_notes,
                          })
                        }
                      />
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {/* Integrated PID/DOI Card & Citation Card */}
                      <PidDoiCard dataset={dataset} release={dataset.published_release} />
                      <CitationCard dataset={dataset} release={dataset.published_release} />

                      {dataset.related_publication && (
                        <div className="text-sm text-gray-600">
                          <span className="font-semibold text-slate-700">Related Publication: </span>
                          <a
                            href={dataset.related_publication}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[#2C5AAE] hover:underline"
                          >
                            {dataset.related_publication}
                          </a>
                        </div>
                      )}
                      {dataset.citation_notes && (
                        <p className="text-xs text-gray-500 italic">{dataset.citation_notes}</p>
                      )}

                      {isOwner && editMode && (
                        <div className="pt-2">
                          <EditTrigger
                            label="Edit citation details"
                            onClick={() =>
                              startEditing("doi", {
                                related_publication: dataset.related_publication || "",
                                citation_notes: dataset.citation_notes || "",
                              })
                            }
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Archival Request Form Modal */}
      {showArchiveModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-fade-in">
          <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full p-6 sm:p-8 animate-fade-in-up max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-gray-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700 shrink-0">
                  <Archive className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Request Dataset Archival</h3>
                  <p className="text-xs text-gray-500">Complete the 5 archival specification fields below to submit an archival request.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowArchiveModal(false)}
                className="text-gray-400 hover:text-gray-600 p-1.5 rounded-lg transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleArchiveSubmit} className="mt-5 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* 1. Archival Category */}
                <div>
                  <label className="block text-xs font-bold text-slate-900 uppercase tracking-wider mb-1.5">
                    1. Archival Category <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={archiveCategory}
                    onChange={(e) => setArchiveCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm bg-white focus:outline-none focus:border-slate-900"
                  >
                    <option value="superseded">Superseded by a Newer Dataset</option>
                    <option value="outdated">Outdated Data / Methodology</option>
                    <option value="duplicate">Duplicate Dataset Submission</option>
                    <option value="privacy_or_sensitive">Ethical, Privacy, or Sensitive Data</option>
                    <option value="low_quality">Low Quality / Sample Error</option>
                    <option value="no_longer_relevant">No Longer Relevant</option>
                    <option value="other">Other Administrative Reason</option>
                  </select>
                </div>

                {/* 2. Impact Assessment */}
                <div>
                  <label className="block text-xs font-bold text-slate-900 uppercase tracking-wider mb-1.5">
                    2. Research Impact Assessment <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={impactLevel}
                    onChange={(e) => setImpactLevel(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm bg-white focus:outline-none focus:border-slate-900"
                  >
                    <option value="no_impact">No Active Citations / No Impact</option>
                    <option value="low_impact">Low Impact (Historical Reference Only)</option>
                    <option value="moderate_impact">Moderate Impact (Active Research Usage)</option>
                    <option value="high_impact">High Impact (Requires Redirection Notice)</option>
                  </select>
                </div>
              </div>

              {/* 3. Detailed Archival Reason */}
              <div>
                <label className="block text-xs font-bold text-slate-900 uppercase tracking-wider mb-1.5">
                  3. Detailed Archival Justification <span className="text-red-500">*</span>
                </label>
                <textarea
                  required
                  rows={3}
                  value={archiveReason}
                  onChange={(e) => setArchiveReason(e.target.value)}
                  placeholder="Describe the detailed rationale for archiving this dataset..."
                  className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm bg-white focus:outline-none focus:border-slate-900"
                />
              </div>

              {/* 4. Data Preservation Plan */}
              <div>
                <label className="block text-xs font-bold text-slate-900 uppercase tracking-wider mb-1.5">
                  4. Data Preservation & Backup Storage Plan <span className="text-red-500">*</span>
                </label>
                <textarea
                  required
                  rows={2}
                  value={preservationPlan}
                  onChange={(e) => setPreservationPlan(e.target.value)}
                  placeholder="Specify where the raw files or future dataset versions are preserved (e.g., Institutional Cold Storage Server, Version 2 repository link, DOI mirror)..."
                  className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm bg-white focus:outline-none focus:border-slate-900"
                />
              </div>

              {/* 5. Contact Email */}
              <div>
                <label className="block text-xs font-bold text-slate-900 uppercase tracking-wider mb-1.5">
                  5. Contact Email for Inquiries <span className="text-red-500">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="email@institution.edu"
                  className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm bg-white focus:outline-none focus:border-slate-900"
                />
              </div>

              {/* Confirmation Checkbox */}
              <div className="flex items-start gap-2.5 pt-2">
                <input
                  type="checkbox"
                  id="confirmArchival"
                  required
                  checked={archiveConfirmed}
                  onChange={(e) => setArchiveConfirmed(e.target.checked)}
                  className="mt-1 rounded border-gray-300 text-slate-900 focus:ring-slate-900"
                />
                <label htmlFor="confirmArchival" className="text-xs text-gray-700 leading-relaxed">
                  I confirm that all 5 archival specifications above are complete and accurate for this dataset request.
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setShowArchiveModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-gray-500 hover:text-slate-900 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingArchive || !archiveReason.trim() || !preservationPlan.trim() || !contactEmail.trim() || !archiveConfirmed}
                  className="inline-flex items-center gap-2 px-6 py-2.5 bg-amber-700 hover:bg-amber-800 text-white rounded-xl text-xs font-semibold shadow-sm transition disabled:opacity-50"
                >
                  {submittingArchive ? <Loader2 className="w-4 h-4 animate-spin" /> : <Archive className="w-4 h-4" />}
                  Submit Archival Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Unarchive Request Form Modal */}
      {showUnarchiveModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-fade-in">
          <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full p-6 sm:p-8 animate-fade-in-up max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-gray-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700 shrink-0">
                  <Archive className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Request Dataset Restoration (Unarchive)</h3>
                  <p className="text-xs text-gray-500">Provide your intended use and reason for restoring this archived dataset.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowUnarchiveModal(false)}
                className="text-gray-400 hover:text-gray-600 p-1.5 rounded-lg transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUnarchiveSubmit} className="mt-5 space-y-5">
              <div>
                <label className="block text-xs font-bold text-slate-900 uppercase tracking-wider mb-1.5">
                  Intended Use <span className="text-red-500">*</span>
                </label>
                <select
                  value={unarchiveIntendedUse}
                  onChange={(e) => setUnarchiveIntendedUse(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm bg-white focus:outline-none focus:border-slate-900"
                >
                  <option value="research">Research</option>
                  <option value="audit">Audit</option>
                  <option value="verification">Verification</option>
                  <option value="legal">Legal</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-900 uppercase tracking-wider mb-1.5">
                  Reason for Restoration <span className="text-red-500">*</span>
                </label>
                <textarea
                  required
                  rows={3}
                  value={unarchiveReason}
                  onChange={(e) => setUnarchiveReason(e.target.value)}
                  placeholder="Explain why this dataset needs to be unarchived and made accessible again..."
                  className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm bg-white focus:outline-none focus:border-slate-900"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setShowUnarchiveModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-gray-500 hover:text-slate-900 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingUnarchive || !unarchiveReason.trim()}
                  className="inline-flex items-center gap-2 px-6 py-2.5 bg-amber-700 hover:bg-amber-800 text-white rounded-xl text-xs font-semibold shadow-sm transition disabled:opacity-50"
                >
                  {submittingUnarchive ? <Loader2 className="w-4 h-4 animate-spin" /> : <Archive className="w-4 h-4" />}
                  Submit Unarchive Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showShareModal && (
        <ShareDatasetModal
          dataset={dataset}
          onClose={() => setShowShareModal(false)}
          onShared={(result) => {
            setShowShareModal(false);
            setLinkCopied(true);
            setTimeout(() => setLinkCopied(false), 2000);
            addToast(
              result?.status === "approved"
                ? "Share link sent. The recipient can claim access from their email."
                : "Share request submitted for approval.",
              "success"
            );
          }}
        />
      )}

      {showRevisionModal && (
        <ProposeRevisionModal
          dataset={dataset}
          onClose={() => {
            setShowRevisionModal(false);
            setEditingProposal(null);
            setPendingProposalMetadata({});
          }}
          existingProposal={editingProposal || undefined}
          initialProposedMetadata={pendingProposalMetadata}
          reviewerNote={
            editingProposal?.status === "changes_requested"
              ? (editingProposal?.reviewer_note || editingProposal?.change_request_reason || null)
              : null
          }
          onSuccess={(res) => {
            setShowRevisionModal(false);
            setEditingProposal(null);
            setPendingProposalMetadata({});
            setEditingSection(null);
            setDraft({});
            addToast(
              res?.status === "draft"
                ? "Revision proposal saved as draft!"
                : "Revision proposal submitted for review!",
              "success"
            );
            loadData();
          }}
        />
      )}

      {showHistoryDrawer && (
        <VersionHistoryDrawer
          dataset={dataset}
          onClose={() => setShowHistoryDrawer(false)}
        />
      )}

      {showVisibilityModal && (
        <ChangeVisibilityModal
          dataset={dataset}
          currentUser={user}
          onClose={() => setShowVisibilityModal(false)}
          onSuccess={(newVisibility) => {
            setDataset((prev) => ({ ...prev, visibility: newVisibility }));
            addToast(`Dataset visibility successfully updated to ${newVisibility}!`, "success");
            loadData();
          }}
        />
      )}

      {/* Request Revision Permission Modal (Path D: 3rd party requests edit access) */}
      {showRevPermModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600">
                  <GitBranch size={16} />
                </div>
                <h2 className="text-base font-bold text-slate-900">Request Revision Permission</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowRevPermModal(false)}
                className="text-gray-400 hover:text-gray-700"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            <p className="text-xs text-gray-500">
              Send the dataset owner a request to let you propose a versioned revision. The owner will decide whether to approve or decline your request.
            </p>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Reason for revision <span className="text-red-500">*</span>
              </label>
              <textarea
                rows={4}
                value={revPermReason}
                onChange={(e) => setRevPermReason(e.target.value)}
                placeholder="Describe the changes you would like to propose and why they are needed..."
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs focus:outline-none focus:border-blue-400 resize-none"
              />
            </div>
            <div className="flex items-center justify-end gap-3 pt-2 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setShowRevPermModal(false)}
                className="px-4 py-2 text-xs font-semibold text-gray-500 hover:text-slate-900 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={revPermSubmitting || !revPermReason.trim()}
                onClick={async () => {
                  setRevPermSubmitting(true);
                  try {
                    await datasetsApi.requestRevisionPermission(dataset.id, { reason: revPermReason.trim() });
                    addToast("Revision request sent to the dataset owner!", "success");
                    setShowRevPermModal(false);
                    setRevPermReason("");
                  } catch (err) {
                    addToast(err?.response?.data?.detail || "Failed to send revision request.", "error");
                  } finally {
                    setRevPermSubmitting(false);
                  }
                }}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold transition disabled:opacity-50"
              >
                {revPermSubmitting ? <Loader2 size={13} className="animate-spin" /> : <GitBranch size={13} />}
                Send Request
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
