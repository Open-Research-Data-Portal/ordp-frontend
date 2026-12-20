import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { getLicenseInfo } from "../features/datasets/utils/licensing";
import {
  Scale,
  ExternalLink,
  Download,
  Share2,
  X,
  ChevronDown,
  ChevronUp,
  Eye,
  TrendingUp,
  TrendingDown,
  Edit3,
  Pencil,
  CheckCircle2,
  History,
  Copy,
  Check,
} from "lucide-react";
import ProposeRevisionModal from "../features/datasets/components/ProposeRevisionModal";
import ChangeVisibilityModal from "../features/datasets/components/ChangeVisibilityModal";
import VersionHistoryDrawer from "../features/datasets/components/VersionHistoryDrawer";
import PidDoiCard from "../features/datasets/components/PidDoiCard";
import CitationCard from "../features/datasets/components/CitationCard";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { useOptionalToast } from "../context/ToastContext";
import { getDatasetById } from "../api/datasets";
import { getDownloadUrl, requestShareAccess, shareDatasetWith } from "../api/sharing";
import { createRequest, getCatalog } from "../api/accessControl";
import * as datasetsApi from "../features/datasets/hooks/datasetsApi";
import DashboardAwareLayout from "../layouts/DashboardAwareLayout";
import { getDatasetImage } from "../utils/datasetImage";
import { useAuth } from "../context/useAuth";
import { getDashboardPath, isAdmin } from "../utils/userRoles";
import TabularPreview from "../components/ui/TabularPreview";

const DEFAULT_REQUEST_PERMISSIONS = ["dataset.view", "dataset.download"];

// ---------------------------------------------------------------------
// DatasetViewPage — the PUBLIC read-only view a researcher lands on when
// browsing someone else's dataset from BrowseDatasetsPage.jsx (via
// src/pages/, reached by /datasets/:id or similar).
//
// This is distinct from the existing DatasetDetailPage, which shows a
// researcher THEIR OWN dataset after upload/draft, with edit/manage
// controls. This page has no edit affordances — it's what any visitor
// sees when clicking into a published dataset from the browse list.
// ---------------------------------------------------------------------

// ---------------------------------------------------------------------
// Mock data — replace with the real API response once wired up.
// Shape mirrors what the design implies the dataset-detail endpoint
// should return: header info, about text + tags, a file preview table,
// a metadata accordion, and activity stats + time-series for charts.
// ---------------------------------------------------------------------
const MOCK_DATASET = {
  title: "Addis Ababa Urban Mobility Survey 2024",
  description:
    "Comprehensive dataset tracking commuting patterns and public transit usage across the metropolitan area.",
  author: { name: "Dr. Elias Tadesse", avatarUrl: null },
  updatedLabel: "Updated 2 days ago",
  thumbnailUrl: null,
  tags: ["Transportation", "Urban Planning", "GPS Data", "Ethiopia"],
  aboutText:
    "This dataset provides a detailed snapshot of urban mobility within Addis Ababa during the year 2024. Collected through a combination of GPS tracking devices provided to volunteers and anonymized public transit tap-in/tap-out data, the survey covers major commuting routes, peak travel times, and preferred modes of transport.\n\nResearchers can utilize this data to identify transit bottlenecks, analyze the impact of new infrastructure projects, and develop predictive models for future urban planning initiatives.",
  dataFile: {
    name: "aa_mobility_raw.csv",
    sizeLabel: "15.4 MB",
    columns: ["trip_id", "start_time", "end_time", "mode", "distance_km"],
    rows: [
      ["T-001", "07:15:00", "08:02:00", "Bus", "12.4"],
      ["T-002", "07:45:00", "08:30:00", "LRT", "8.1"],
      ["T-003", "08:10:00", "09:15:00", "Minibus", "15.2"],
    ],
  },
  dataExplorer: {
    version: "2.3",
    sizeLabel: "45.2 MB",
    fileCount: 12,
    columnCount: 48,
  },
  metadataSections: [
    {
      key: "collaborators",
      label: "Collaborators",
      content: "No external collaborators listed for this dataset yet.",
    },
    {
      key: "authors",
      label: "Authors",
      content: "Dr. Elias Tadesse — AASTU, Civil Engineering.",
    },
    {
      key: "coverage",
      label: "Coverage",
      content: "Addis Ababa metropolitan area, January–December 2024.",
    },
    {
      key: "doi-citation",
      label: "DOI Citation",
      content: "DOI pending — assigned upon publication approval.",
    },
  ],
  activity: {
    views: 4289,
    viewsDeltaPct: 12,
    downloads: 1394,
    downloadsDeltaPct: 8,
    topContributors: [
      { id: 1, initials: "ET", color: "#60a5fa" },
      { id: 2, initials: "SG", color: "#f472b6" },
      { id: 3, initials: "MC", color: "#fb923c" },
    ],
  },
  viewsSeries: [
    { date: "07/27", value: 118 }, { date: "07/29", value: 160 },
    { date: "07/31", value: 170 }, { date: "08/02", value: 140 },
    { date: "08/03", value: 150 }, { date: "08/05", value: 110 },
    { date: "08/06", value: 195 }, { date: "08/08", value: 145 },
    { date: "08/09", value: 205 }, { date: "08/10", value: 150 },
    { date: "08/11", value: 130 }, { date: "08/12", value: 165 },
    { date: "08/13", value: 150 }, { date: "08/14", value: 195 },
    { date: "08/15", value: 105 }, { date: "08/17", value: 150 },
    { date: "08/18", value: 165 }, { date: "08/19", value: 190 },
    { date: "08/20", value: 155 }, { date: "08/21", value: 105 },
  ],
  downloadsSeries: [
    { date: "07/27", value: 35 }, { date: "07/29", value: 63 },
    { date: "07/31", value: 48 }, { date: "08/02", value: 48 },
    { date: "08/03", value: 44 }, { date: "08/05", value: 47 },
    { date: "08/06", value: 37 }, { date: "08/08", value: 37 },
    { date: "08/09", value: 58 }, { date: "08/10", value: 40 },
    { date: "08/11", value: 38 }, { date: "08/12", value: 69 },
    { date: "08/13", value: 58 }, { date: "08/14", value: 62 },
    { date: "08/15", value: 39 }, { date: "08/16", value: 45 },
    { date: "08/17", value: 53 }, { date: "08/18", value: 46 },
    { date: "08/19", value: 78 }, { date: "08/20", value: 41 },
    { date: "08/21", value: 39 }, { date: "08/22", value: 51 },
    { date: "08/23", value: 55 }, { date: "08/24", value: 55 },
    { date: "08/25", value: 56 }, { date: "08/26", value: 40 },
    { date: "08/27", value: 33 },
  ],
};

function formatBytes(bytes) {
  if (!bytes) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024, unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) { value /= 1024; unitIndex++; }
  return `${value.toFixed(1)} ${units[unitIndex]}`;
}

function formatRelativeDate(dateStr) {
  if (!dateStr) return "";
  const diffMs = Date.now() - new Date(dateStr).getTime();
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (days < 1) return "Updated today";
  if (days === 1) return "Updated 1 day ago";
  if (days < 30) return `Updated ${days} days ago`;
  const months = Math.floor(days / 30);
  return months < 12 ? `Updated ${months} mo ago` : `Updated ${Math.floor(months / 12)}y ago`;
}

/**
 * Maps the real /api/datasets/<id>/ response (DatasetSerializer, with
 * nested MetadataSerializer under `.metadata`) into the shape this page's
 * components expect.
 *
 * Fields the backend doesn't return yet — per-dataset Views/Downloads
 * time series, a "Data Explorer" version/column breakdown, and a
 * Collaborators/Coverage/DOI-citation metadata accordion — fall back to
 * MOCK_DATASET's values so the page still renders something reasonable.
 * Swap these out once those endpoints exist; each fallback is marked
 * below with a comment so they're easy to find later.
 */
function normalizeDataset(raw) {
  if (!raw) return null;

  const meta = raw.metadata || {};
  const files = raw.files || [];
  const primaryFile = files[0];

  const ownerId =
    raw.owner_id ??
    (typeof raw.owner === "object" ? raw.owner?.id : raw.owner) ??
    raw.user_id ??
    raw.user ??
    raw.uploader ??
    raw.created_by ??
    null;

  const ownerEmail =
    raw.owner_email ??
    (typeof raw.owner === "object" ? raw.owner?.email : null);

  const ownerUsername =
    raw.owner_username ??
    (typeof raw.owner === "object" ? raw.owner?.username : (typeof raw.owner === "string" ? raw.owner : null));

  const ownerName =
    raw.owner_name ??
    raw.author ??
    (typeof raw.owner === "object" ? (raw.owner?.full_name || raw.owner?.name) : null) ??
    "Unknown";

  return {
    ...raw,
    id: raw.id, // needed by download/share API calls
    visibility: raw.visibility,
    license: raw.license || "CC-BY-4.0",
    license_info: raw.license_info || getLicenseInfo(raw.license),
    license_rights_confirmed: Boolean(raw.license_rights_confirmed),
    license_custom_terms: raw.license_custom_terms || "",
    title: raw.title,
    owner: raw.owner,
    owner_id: ownerId,
    owner_email: ownerEmail,
    owner_username: ownerUsername,
    owner_name: ownerName,
    is_owner: Boolean(raw.is_owner),
    can_edit: Boolean(raw.can_edit),
    status: raw.status || "published",
    version: raw.version || "1.0.0",
    description: meta.description || raw.description || "",
    author: {
      name: ownerName,
      avatarUrl: null,
    },
    updatedLabel: formatRelativeDate(raw.updated_at) || "—",
    thumbnailUrl: getDatasetImage(raw),
    tags: Array.isArray(meta.keywords) && meta.keywords.length > 0 ? meta.keywords : (Array.isArray(raw.keywords) ? raw.keywords : (Array.isArray(raw.tags) ? raw.tags : [])),
    keywords: Array.isArray(meta.keywords) && meta.keywords.length > 0 ? meta.keywords : (Array.isArray(raw.keywords) ? raw.keywords : (Array.isArray(raw.tags) ? raw.tags : [])),
    aboutText: meta.description || raw.description || "No description provided.",
    coverage: meta.geographic_coverage ?? meta.coverage ?? raw.coverage ?? "",
    geographic_coverage: meta.geographic_coverage ?? meta.coverage ?? raw.coverage ?? "",
    characteristics: Array.isArray(meta.characteristics) ? meta.characteristics : (Array.isArray(raw.characteristics) ? raw.characteristics : []),
    associated_tasks: meta.associated_tasks ?? raw.associated_tasks ?? "",
    feature_type: meta.feature_type ?? raw.feature_type ?? "",
    subject_name: meta.subject_name ?? raw.subject_name ?? "",
    collaborators_note: meta.collaborators_text ?? meta.collaborators_note ?? raw.collaborators_note ?? "",
    collaborators_text: meta.collaborators_text ?? meta.collaborators_note ?? raw.collaborators_note ?? "",
    related_publication: meta.related_resources ?? meta.related_publication ?? raw.related_publication ?? "",
    related_resources: meta.related_resources ?? meta.related_publication ?? raw.related_publication ?? "",
    citation_notes: meta.citation_notes ?? raw.citation_notes ?? "",
    category: meta.category_name ?? raw.category ?? null,
    languages: Array.isArray(meta.languages) ? meta.languages : (Array.isArray(raw.languages) ? raw.languages : []),
    creators: Array.isArray(meta.creators) && meta.creators.length > 0 ? meta.creators : (Array.isArray(raw.contributors) ? raw.contributors : []),
    contributors: Array.isArray(raw.contributors) ? raw.contributors : [],
    metadata: meta,
    files: files,
    doi: raw.doi || null,
    doi_status: raw.doi_status || (raw.doi ? "registered" : "not_configured"),
    doi_url: raw.doi_url || null,
    published_release_id: raw.published_release_id ?? raw.published_release?.id ?? null,
    published_release: raw.published_release ?? null,
    ordp_concept_pid: raw.ordp_concept_pid ?? null,
    raw_dataset: raw,
    dataFile: primaryFile
      ? {
          name: primaryFile.original_filename || primaryFile.file_key || "data file",
          sizeLabel: formatBytes(primaryFile.file_size),
          columns: (primaryFile.preview_rows && typeof primaryFile.preview_rows === "object" && Array.isArray(primaryFile.preview_rows.columns) && primaryFile.preview_rows.columns.length > 0)
            ? primaryFile.preview_rows.columns
            : (Array.isArray(primaryFile.columns) && primaryFile.columns.length > 0
                ? primaryFile.columns
                : (Array.isArray(raw.data_preview?.columns) ? raw.data_preview.columns : [])),
          rows: Array.isArray(primaryFile.preview_rows) 
            ? primaryFile.preview_rows 
            : (primaryFile.preview_rows && typeof primaryFile.preview_rows === "object" && Array.isArray(primaryFile.preview_rows.rows) 
                ? primaryFile.preview_rows.rows 
                : (Array.isArray(raw.data_preview?.rows) ? raw.data_preview.rows : [])),
        }
      : (raw.data_preview && raw.data_preview.available
          ? {
              name: "data preview",
              sizeLabel: "—",
              columns: Array.isArray(raw.data_preview.columns) ? raw.data_preview.columns : [],
              rows: Array.isArray(raw.data_preview.rows) ? raw.data_preview.rows : [],
            }
          : MOCK_DATASET.dataFile),
    dataExplorer: {
      version: raw.version ? String(raw.version) : "1.0.0",
      sizeLabel: formatBytes(files.reduce((acc, f) => acc + (f.file_size || 0), 0)),
      fileCount: files.length,
      columnCount: primaryFile?.columns?.length || (raw.data_preview?.columns?.length) || 0,
    },
    metadataSections: [
      {
        key: "collaborators",
        label: "Collaborators",
        content: meta.collaborators_note || raw.collaborators_text || "No external collaborators listed for this dataset yet.",
      },
      {
        key: "authors",
        label: "Authors",
        content: Array.isArray(raw.contributors) && raw.contributors.length > 0
          ? raw.contributors.map((c) => c.name + (c.affiliation ? ` (${c.affiliation})` : "")).join(", ")
          : (raw.author || raw.owner_name || "Unknown Author"),
      },
      {
        key: "coverage",
        label: "Coverage",
        content: meta.coverage || raw.coverage || "Coverage information not specified.",
      },
      {
        key: "doi-citation",
        label: "DOI & Citation",
        content: (raw.doi || raw.ordp_concept_pid)
          ? `Persistent Identifier (PID/DOI): ${raw.doi || raw.ordp_concept_pid}`
          : "DOI pending — assigned upon publication approval.",
        pid: raw.doi || raw.ordp_concept_pid || null,
      },
    ],
    activity: (() => {
      const localViews = Number(typeof localStorage !== "undefined" ? localStorage.getItem(`ordp_views_${raw.id}`) || 0 : 0);
      const localDownloads = Number(typeof localStorage !== "undefined" ? localStorage.getItem(`ordp_downloads_${raw.id}`) || 0 : 0);
      return {
        views: (raw.view_count || raw.views || 0) + localViews,
        viewsDeltaPct: raw.views_delta_pct ?? null,
        downloads: (raw.download_count || raw.downloads || 0) + localDownloads,
        downloadsDeltaPct: raw.downloads_delta_pct ?? null,
        topContributors: [],
      };
    })(),
    viewsSeries: raw.views_series || [],
    downloadsSeries: raw.downloads_series || [],
    is_archived: raw.is_archived ?? false,
    archived_at: raw.archived_at ?? null,
    published_release_id: raw.published_release_id ?? null,
    ordp_concept_pid: raw.ordp_concept_pid ?? null,
  };
}

function TagChip({ children }) {
  return (
    <span className="inline-block rounded-full bg-gold-light px-3 py-1 text-xs font-medium text-gold">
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
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${style}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {label}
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

function TimeRangeDropdown({ value = "Last month" }) {
  // Static for now — wire to real range filtering once the API is connected.
  return (
    <button
      type="button"
      className="flex items-center gap-1 rounded-md border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-600 hover:border-gray-300"
    >
      {value}
      <ChevronDown size={14} />
    </button>
  );
}

function StatDelta({ pct }) {
  const isUp = pct >= 0;
  const Icon = isUp ? TrendingUp : TrendingDown;
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium ${isUp ? "text-emerald-600" : "text-red-500"}`}>
      <Icon size={12} />
      {Math.abs(pct)}% in the last 30 days
    </span>
  );
}

function ViewsChart({ data }) {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <LineChart data={data} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="#f1f1f1" />
        <XAxis
          dataKey="date"
          ticks={["07/27", "08/03", "08/10", "08/17"]}
          tickLine={false}
          axisLine={false}
          tick={{ fontSize: 12, fill: "#9ca3af" }}
        />
        <YAxis
          tickLine={false}
          axisLine={false}
          tick={{ fontSize: 12, fill: "#9ca3af" }}
          domain={[0, 300]}
          ticks={[0, 100, 200, 300]}
        />
        <Tooltip />
        <Line type="monotone" dataKey="value" stroke="#38bdf8" strokeWidth={2} dot={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

function DownloadsChart({ data }) {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <LineChart data={data} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="#f1f1f1" />
        <XAxis
          dataKey="date"
          ticks={["07/27", "08/03", "08/10", "08/17"]}
          tickLine={false}
          axisLine={false}
          tick={{ fontSize: 12, fill: "#9ca3af" }}
        />
        <YAxis
          tickLine={false}
          axisLine={false}
          tick={{ fontSize: 12, fill: "#9ca3af" }}
          domain={[0, 100]}
          ticks={[0, 50, 100]}
        />
        <Tooltip />
        <Line type="monotone" dataKey="value" stroke="#16a34a" strokeWidth={2} dot={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

function ShareAccessModal({ dataset, mode = "download", isOwner = false, onClose, onDownloadReady, onShared }) {
  const [email, setEmail] = useState("");
  const [purpose, setPurpose] = useState("");
  const [justification, setJustification] = useState("");
  const [durationDays, setDurationDays] = useState(30);
  const [selectedPermissions, setSelectedPermissions] = useState(DEFAULT_REQUEST_PERMISSIONS);
  const [permissionOptions, setPermissionOptions] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  const isRestricted = dataset?.visibility === "restricted";
  const isShareMode = mode === "share";
  const useV2Request = isRestricted && !isShareMode;

  // Safeguard: Owner should never submit request for their own dataset.
  // Backend allows direct download, so handle immediately.
  useEffect(() => {
    if (isOwner && !isShareMode) {
      (async () => {
        try {
          const directUrl = await getDownloadUrl(dataset.id);
          if (directUrl) {
            onDownloadReady(directUrl);
          }
        } catch (err) {
          console.warn("Direct owner download error:", err);
        }
      })();
    }
  }, [isOwner, isShareMode, dataset?.id, onDownloadReady]);

  useEffect(() => {
    if (!useV2Request) return;
    let active = true;
    getCatalog()
      .then((rows) => {
        if (!active) return;
        const opts = (Array.isArray(rows) ? rows : []).filter(
          (r) =>
            r.resource_type === "dataset" &&
            r.enforced !== false &&
            ["dataset.view", "dataset.download", "dataset.edit", "dataset.metadata.edit"].includes(r.code)
        );
        setPermissionOptions(opts.length ? opts : DEFAULT_REQUEST_PERMISSIONS.map((code) => ({ code, name: code })));
      })
      .catch(() => {
        if (active) {
          setPermissionOptions(DEFAULT_REQUEST_PERMISSIONS.map((code) => ({ code, name: code })));
        }
      });
    return () => {
      active = false;
    };
  }, [useV2Request]);

  const togglePermission = (code) => {
    setSelectedPermissions((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!purpose.trim()) return;
    if (useV2Request && justification.trim().length < 10) {
      setError("Please provide a justification of at least 10 characters.");
      return;
    }
    if (useV2Request && selectedPermissions.length === 0) {
      setError("Select at least one permission.");
      return;
    }

    // Safeguard: If owner in download mode, download directly
    if (isOwner && !isShareMode) {
      let downloadUrl;
      try {
        downloadUrl = await getDownloadUrl(dataset.id);
      } catch {
        downloadUrl = dataset?.dataFile?.fileUrl || dataset?.files?.[0]?.file || dataset?.files?.[0]?.file_url;
      }
      if (downloadUrl) {
        onDownloadReady(downloadUrl);
        return;
      }
    }

    setSubmitting(true);
    setError(null);
    try {
      if (useV2Request) {
        const text = [purpose.trim(), justification.trim()].filter(Boolean).join("\n\n");
        await createRequest({
          kind: "permission",
          resource_type: "dataset",
          resource_id: dataset.id,
          permissions: selectedPermissions,
          justification: text.length >= 10 ? text : `${text}\n\nRequested via dataset page.`,
        });
        setSubmitted(true);
        return;
      }

      const payload = {
        purpose: purpose.trim(),
        reason: purpose.trim(),
        purpose_type: "read",
        ...(isRestricted && justification.trim() ? { justification: justification.trim() } : {}),
        ...(isShareMode || isRestricted ? { requested_duration_days: Number(durationDays) || undefined } : {}),
      };
      const result = isShareMode
        ? await shareDatasetWith(dataset.id, { ...payload, email })
        : await requestShareAccess(dataset.id, payload);

      if (isShareMode) {
        onShared?.(result);
        setSubmitted(true);
        return;
      }

      // For download mode: automatically trigger download
      let downloadUrl = result?.download_url || result?.url;
      if (!downloadUrl && !isRestricted) {
        try {
          downloadUrl = await getDownloadUrl(dataset.id);
        } catch {
          downloadUrl = dataset?.dataFile?.fileUrl || dataset?.files?.[0]?.file || dataset?.files?.[0]?.file_url;
        }
      }

      if (downloadUrl) {
        onDownloadReady(downloadUrl);
        return;
      }

      setSubmitted(true);
    } catch (err) {
      console.error("Failed to submit access request:", err);
      // For public datasets, if access-request fails, fallback to direct download URL so user is never blocked
      if (!isRestricted && !isShareMode) {
        try {
          const directUrl = await getDownloadUrl(dataset.id);
          if (directUrl) {
            onDownloadReady(directUrl);
            return;
          }
        } catch {}
      }
      setError(
        err.response?.data?.detail ||
          err.response?.data?.message ||
          "Couldn't submit your request right now. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-lg">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">
            {submitted
              ? isShareMode ? "Share Sent" : "Request Sent"
              : isShareMode ? "Share Dataset"
              : isRestricted ? "Request Access" : "Download Request Form"}
          </h2>
          <button type="button" onClick={onClose} aria-label="Close" className="text-gray-400 hover:text-slate-900">
            <X size={18} />
          </button>
        </div>

        {submitted ? (
          <div className="mt-4">
            <p className="text-sm text-gray-600">
              {isShareMode
                ? "The recipient will receive a claim link. Restricted datasets may still need owner or reviewer approval."
                : "Your access request has been submitted for review. You'll be notified once a decision is made."}
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-5 w-full rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            {isShareMode && (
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
            )}

            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">
                {isShareMode
                  ? "Purpose of share"
                  : isRestricted
                  ? "Purpose of download"
                  : "Reason to download the dataset"}{" "}
                <span className="text-red-500">*</span>
              </label>
              <textarea
                required
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                rows={2}
                className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-slate-400"
                placeholder={
                  isShareMode || isRestricted
                    ? "e.g. Research, teaching, replication, or academic evaluation..."
                    : "e.g. Academic research, study, replication, or evaluation..."
                }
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
                  placeholder="Why do you need access to this restricted data?"
                />
              </div>
            )}

            {useV2Request && (
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-2">
                  Permissions requested <span className="text-red-500">*</span>
                </label>
                <div className="space-y-2">
                  {permissionOptions.map((opt) => (
                    <label key={opt.code} className="flex items-center gap-2 text-sm text-slate-700">
                      <input
                        type="checkbox"
                        checked={selectedPermissions.includes(opt.code)}
                        onChange={() => togglePermission(opt.code)}
                      />
                      <span>{opt.name || opt.code}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {(isShareMode || (isRestricted && !useV2Request)) && (
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">
                  Requested duration (days)
                </label>
                <input
                  type="number"
                  min={1}
                  value={durationDays}
                  onChange={(e) => setDurationDays(e.target.value)}
                  className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-slate-400"
                />
              </div>
            )}

            {error && <p className="text-xs text-red-500">{error}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
            >
              {submitting
                ? "Submitting..."
                : isShareMode
                ? "Share Dataset"
                : isRestricted
                ? "Submit Request"
                : "Submit Reason"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

function RevisionRequestModal({ dataset, onClose }) {
  const [reason, setReason] = useState("");
  const [additionalJustification, setAdditionalJustification] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);
  const isRestricted = dataset?.visibility === "restricted";

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!reason.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      const payload = {
        reason: reason.trim(),
        ...(isRestricted && additionalJustification.trim() ? { additional_justification: additionalJustification.trim() } : {}),
      };
      await datasetsApi.requestRevisionPermission(dataset.id, payload);
      setSuccess(true);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        err.response?.data?.message ||
        "Failed to request revision permission. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4 animate-fade-in" onClick={onClose}>
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-border animate-fade-in-up" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between pb-3 border-b border-border">
          <h2 className="text-base font-bold text-navy">
            {success ? "Request Submitted" : "Request Revision Permission"}
          </h2>
          <button type="button" onClick={onClose} className="p-1 rounded-lg text-gray-400 hover:text-navy">
            <X size={18} />
          </button>
        </div>

        {success ? (
          <div className="py-6 text-center space-y-2">
            <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
            <h3 className="text-sm font-bold text-navy">Revision Permission Requested</h3>
            <p className="text-xs text-gray-500">
              Your request has been forwarded to the dataset owner for approval.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-4 px-4 py-2 bg-navy text-white text-xs font-semibold rounded-xl"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <p className="text-xs text-gray-600 leading-relaxed">
              To propose modifications or upload revised files to &ldquo;{dataset?.title}&rdquo;, request permission from the dataset owner.
            </p>

            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                {error}
              </div>
            )}

            <div>
              <label htmlFor="rev-reason" className="block text-xs font-semibold text-gray-700 mb-1">
                Reason for Revision <span className="text-red-500">*</span>
              </label>
              <textarea
                id="rev-reason"
                required
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Explain the updates or corrections you wish to propose…"
                className="w-full text-xs rounded-xl border border-border p-3 focus:outline-none focus:border-gold resize-none"
              />
            </div>

            {isRestricted && (
              <div>
                <label htmlFor="rev-just" className="block text-xs font-semibold text-gray-700 mb-1">
                  Additional Institutional Justification <span className="text-red-500">*</span>
                </label>
                <textarea
                  id="rev-just"
                  required
                  rows={2}
                  value={additionalJustification}
                  onChange={(e) => setAdditionalJustification(e.target.value)}
                  placeholder="Restricted datasets require justification for the reviewer committee…"
                  className="w-full text-xs rounded-xl border border-border p-3 focus:outline-none focus:border-gold resize-none"
                />
              </div>
            )}

            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || !reason.trim() || (isRestricted && !additionalJustification.trim())}
                className="px-4 py-2 bg-navy text-white text-xs font-semibold rounded-xl hover:bg-navy/90 disabled:opacity-50 transition"
              >
                {submitting ? "Submitting…" : "Submit Request"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export default function DatasetViewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const { addToast } = useOptionalToast();

  const [dataset, setDataset] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expandedSections, setExpandedSections] = useState(() => new Set());
  const [detailViewOpen, setDetailViewOpen] = useState(true);

  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState(null);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [shareModalMode, setShareModalMode] = useState("download");
  const [linkCopied, setLinkCopied] = useState(false);
  const [revisionModalOpen, setRevisionModalOpen] = useState(false);
  const [editingProposal, setEditingProposal] = useState(null);
  const [proposals, setProposals] = useState([]);
  const [historyDrawerOpen, setHistoryDrawerOpen] = useState(false);
  const [copiedPidKey, setCopiedPidKey] = useState(false);
  const [copiedCitation, setCopiedCitation] = useState(false);
  const [showVisibilityModal, setShowVisibilityModal] = useState(false);

  const isTrueOwner = Boolean(
    dataset?.is_owner ||
    (user && dataset && (
      (dataset.owner && String(dataset.owner?.id || dataset.owner) === String(user.id || user.user_id || user.pk)) ||
      (dataset.owner_id && String(dataset.owner_id) === String(user.id || user.user_id || user.pk)) ||
      (dataset.owner_email && user.email && dataset.owner_email.toLowerCase() === user.email.toLowerCase()) ||
      (dataset.owner_username && user.username && dataset.owner_username.toLowerCase() === user.username.toLowerCase()) ||
      (dataset.owner_name && (user.full_name || user.username) && (
        dataset.owner_name.toLowerCase() === (user.full_name || "").toLowerCase() ||
        dataset.owner_name.toLowerCase() === (user.username || "").toLowerCase()
      ))
    ))
  );

  const isOwner = Boolean(isTrueOwner || dataset?.can_edit);

  const isCoAuthorEditor = Boolean(
    !isTrueOwner &&
    Array.isArray(dataset?.contributors) &&
    dataset.contributors.some((c) => {
      const cUserId = c.user?.id || c.user_id || c.user;
      const myId = user?.id || user?.user_id || user?.pk;
      return String(cUserId) === String(myId) && c.contributor_type === "co_author" && c.permission === "edit";
    })
  );

  const canManageVisibility = isTrueOwner || isCoAuthorEditor || isAdmin(user);

  useEffect(() => {
    let isMounted = true;

    async function fetchDataset() {
      setLoading(true);
      setError("");
      try {
        const [raw, proposalsData] = await Promise.all([
          getDatasetById(id),
          isAuthenticated ? datasetsApi.getDatasetProposals(id).catch(() => []) : Promise.resolve([]),
        ]);
        if (isMounted) {
          setDataset(normalizeDataset(raw));
          setProposals(Array.isArray(proposalsData) ? proposalsData : proposalsData?.results || []);
        }
      } catch (err) {
        console.error("Failed to load dataset:", err);
        if (isMounted) setError(
          err?.response?.status === 403
            ? "Access denied. You don't have permission to view this dataset."
            : err?.response?.status === 404
              ? "This dataset is unavailable or you don't have access to it."
              : "Couldn't load this dataset right now. Please try again shortly."
        );
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    fetchDataset();
    return () => { isMounted = false; };
  }, [id, isAuthenticated]);

  if (loading) {
    return (
      <DashboardAwareLayout>
        <div className="w-full py-4 flex-1">
          <div className="h-40 animate-pulse rounded-2xl border border-gray-200 bg-white" />
          <div className="mt-6 h-32 animate-pulse rounded-2xl border border-gray-200 bg-white" />
          <div className="mt-6 h-64 animate-pulse rounded-2xl border border-gray-200 bg-white" />
        </div>
      </DashboardAwareLayout>
    );
  }

  if (error || !dataset) {
    return (
      <DashboardAwareLayout>
        <div className="w-full py-16 text-center flex-1">
          <p className="text-sm text-gray-500">
            {error || "This dataset couldn't be found."}
          </p>
          <div className="mt-4 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-navy hover:bg-slate-50 transition"
            >
              ← Go back
            </button>
            <button
              type="button"
              onClick={() => navigate(isAuthenticated ? getDashboardPath(user) : "/datasets")}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 transition"
            >
              {isAuthenticated ? "Back to dashboard" : "Back to Datasets"}
            </button>
          </div>
        </div>
      </DashboardAwareLayout>
    );
  }

  const toggleSection = (key) => {
    setExpandedSections((prev) => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });
  };

  const expandAll = () => {
    setExpandedSections(new Set(dataset.metadataSections.map((s) => s.key)));
  };

  const handleDownload = async () => {
    // If the logged-in user is the owner, download directly — owner should NEVER see Request Access!
    // The backend already allows the owner to download directly.
    if (isOwner) {
      setDownloading(true);
      setDownloadError(null);
      try {
        const url = await getDownloadUrl(dataset.id);
        handleDownloadReady(url);
      } catch (err) {
        console.error("Failed to get download URL for owner:", err);
        const fallbackUrl = dataset?.dataFile?.fileUrl || dataset?.files?.[0]?.file || dataset?.files?.[0]?.file_url;
        if (fallbackUrl) {
          handleDownloadReady(fallbackUrl);
        } else {
          setDownloadError(err?.response?.data?.detail || "Couldn't download your dataset right now.");
        }
      } finally {
        setDownloading(false);
      }
      return;
    }

    if (dataset.visibility === "public" || dataset.visibility === "restricted") {
      setShareModalMode("download");
      setShareModalOpen(true);
      return;
    }

    setDownloading(true);
    setDownloadError(null);
    try {
      const url = await getDownloadUrl(dataset.id);
      handleDownloadReady(url);
    } catch (err) {
      console.error("Failed to get download URL:", err);
      if (err.response?.status === 403) {
        setDownloadError("Access denied. You don't have permission to download this dataset.");
      } else if (err.response?.status === 404) {
        setDownloadError("This dataset has no published file yet.");
      } else {
        setDownloadError("Couldn't start the download. Please try again.");
      }
    } finally {
      setDownloading(false);
    }
  };

  const handleDownloadReady = (url) => {
    // Track real download
    if (dataset?.id && typeof localStorage !== "undefined") {
      const current = Number(localStorage.getItem(`ordp_downloads_${dataset.id}`) || 0);
      localStorage.setItem(`ordp_downloads_${dataset.id}`, String(current + 1));
      setDataset((prev) => prev ? {
        ...prev,
        activity: { ...prev.activity, downloads: (prev.activity?.downloads || 0) + 1 }
      } : prev);
    }
    setShareModalOpen(false);
    setDownloadError(null);
    if (!url) return;
    try {
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", "");
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch {
      window.location.assign(url);
    }
  };

  const handleShare = async () => {
    if (isOwner) {
      setShareModalMode("share");
      setShareModalOpen(true);
      return;
    }

    if (dataset.visibility === "restricted") {
      setShareModalMode("download");
      setShareModalOpen(true);
      return;
    }

    if (dataset.visibility === "public") {
      setShareModalMode("share");
      setShareModalOpen(true);
      return;
    }
    // public or institutional — just copy the link
    try {
      await navigator.clipboard.writeText(window.location.href);
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy link:", err);
    }
  };

  return (
    <DashboardAwareLayout>
      <div className="w-full py-4 flex-1">
        {/* Back navigation - only displayed when page is opened without sidebar */}
        {!isAuthenticated && (
          <div className="mb-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:text-navy hover:bg-slate-50 transition shadow-2xs cursor-pointer"
            >
              ← Back
            </button>
            <button
              type="button"
              onClick={() => navigate("/datasets")}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 hover:text-navy transition-colors"
            >
              Browse All Datasets
            </button>
          </div>
        )}
      {/* Header & About Card restructured as requested:
          Left side: About datasets part + download button below it.
          Right side: Title at top, then image below it, with nothing below the image.
      */}
      <div className="rounded-2xl border border-gray-200 bg-white p-8 shadow-sm">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
          {/* Left Side: Title at top, then About dataset text & Download button below it */}
          <div className="flex flex-col justify-between h-full">
            <div>
              <div className="flex flex-wrap items-center gap-3 mb-4">
                <h1 className="text-3xl sm:text-4xl font-serif font-bold text-slate-900 leading-tight">
                  {dataset.title}
                </h1>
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
                <LicenseBadge license={dataset.license} licenseInfo={dataset.license_info} />
              </div>
              <div className="flex items-center gap-2 mb-3">
                <div className="h-7 w-7 rounded-full bg-slate-200 flex items-center justify-center text-xs font-bold text-slate-700">
                  {dataset.author.name ? dataset.author.name.slice(0, 2).toUpperCase() : "AU"}
                </div>
                <span className="text-sm font-medium text-gray-700">{dataset.author.name}</span>
                <span className="text-xs text-gray-400">· {dataset.updatedLabel}</span>
              </div>
              <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-gray-600">
                {dataset.aboutText}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {dataset.tags.map((tag) => (
                  <TagChip key={tag}>{tag}</TagChip>
                ))}
              </div>
            </div>

            <div className="mt-8">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleDownload}
                  disabled={downloading}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition disabled:opacity-50"
                >
                  <Download size={16} />
                  {downloading ? "Preparing…" : "Download Dataset"}
                </button>

                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 px-5 py-2.5 text-sm font-semibold text-slate-900 hover:border-gray-300 transition"
                >
                  <Share2 size={16} />
                  {linkCopied
                    ? "Link Copied!"
                    : dataset.visibility === "restricted"
                    ? "Request Access"
                    : "Share"}
                </button>

                {dataset && isOwner && (
                  <button
                    type="button"
                    onClick={() => navigate(`/datasets/${dataset.id}`)}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 px-5 py-2.5 text-sm font-semibold text-slate-900 hover:border-gray-300 transition"
                  >
                    <Edit3 size={16} />
                    Manage Dataset
                  </button>
                )}

                {isAuthenticated && dataset && !isOwner && (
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
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 px-5 py-2.5 text-sm font-semibold text-slate-900 hover:border-gray-300 transition"
                    title="Propose revisions to this dataset"
                  >
                    <Edit3 size={16} />
                    Propose Revision
                  </button>
                )}
              </div>
              {downloadError && (
                <p className="mt-2 text-xs text-red-500">{downloadError}</p>
              )}
              <p className="mt-3 text-xs text-slate-500 flex items-center gap-1.5">
                <Scale size={13} className="text-slate-400 shrink-0" />
                <span>
                  Licensed under <strong>{dataset.license_info?.name || dataset.license || "CC BY 4.0"}</strong>. By downloading, you agree to comply with its conditions.
                </span>
              </p>
            </div>
          </div>

          {/* Right Side: Only the image */}
          <div className="flex flex-col">
            <div className="h-64 w-full overflow-hidden rounded-xl bg-gray-100 shadow-md border border-gray-200">
              {dataset.thumbnailUrl ? (
                <img src={dataset.thumbnailUrl} alt={dataset.title} className="h-full w-full object-cover" />
              ) : (
                <div className="h-full w-full flex items-center justify-center bg-gradient-to-br from-slate-800 to-slate-950 text-white text-xs font-mono">
                  No Preview
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Active Proposals Banners for non-owner contributor/researcher */}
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
                <Edit3 size={18} />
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
                {prop.status === "changes_requested" && (
                  <p className="text-[11px] mt-0.5 opacity-80">
                    Reviewers requested changes before this proposal can be approved.
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              {(prop.status === "draft" || prop.status === "changes_requested") && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingProposal(prop);
                    setRevisionModalOpen(true);
                  }}
                  className="px-4 py-2 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-700 hover:bg-gray-100 transition"
                >
                  {prop.status === "changes_requested" ? "Edit & Resubmit" : "Edit Draft"}
                </button>
              )}
              {prop.status === "draft" && (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await datasetsApi.submitDatasetProposal(prop.id);
                      const [raw, pData] = await Promise.all([
                        getDatasetById(id),
                        datasetsApi.getDatasetProposals(id).catch(() => []),
                      ]);
                      setDataset(normalizeDataset(raw));
                      setProposals(Array.isArray(pData) ? pData : pData?.results || []);
                    } catch (err) {
                      console.error("Failed to submit proposal:", err);
                    }
                  }}
                  className="px-4 py-2 rounded-xl bg-navy hover:bg-navy-light text-white text-xs font-semibold transition"
                >
                  Submit for Review
                </button>
              )}
            </div>
          </div>
        ))}

      {/* Data preview + Data Explorer */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_260px]">
        <div className="rounded-2xl border border-gray-200 bg-white p-5 min-w-0 overflow-hidden">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-slate-900">{dataset.dataFile.name}</p>
              <p className="text-xs text-gray-400">{dataset.dataFile.sizeLabel}</p>
            </div>
            <button type="button" aria-label="Download file" className="text-gray-400 hover:text-slate-900">
              <Download size={16} />
            </button>
          </div>

          <div className="mt-4">
            <TabularPreview
              columns={dataset.dataFile.columns}
              rows={dataset.dataFile.rows}
              maxRows={10}
              maxHeight={320}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <p className="text-sm font-bold text-slate-900">Data Explorer</p>
              <button
                type="button"
                onClick={() => setHistoryDrawerOpen(true)}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-gold hover:text-gold-dark transition"
                title="View complete version history and persistent identifiers"
              >
                <History size={13} />
                <span>History</span>
              </button>
            </div>
            <p className="mt-2 text-xs font-semibold text-slate-800">
              Version {dataset.dataExplorer.version} ({dataset.dataExplorer.sizeLabel})
            </p>
            <div className="mt-3 space-y-1.5 text-xs text-gray-500">
              <p>{dataset.dataExplorer.fileCount} files</p>
              <p>{dataset.dataExplorer.columnCount} columns total</p>
            </div>
            {dataset.ordp_concept_pid && (
              <div className="mt-3 pt-3 border-t border-gray-100">
                <span className="text-[10px] font-bold uppercase text-gray-400">Concept PID</span>
                <p className="text-[11px] font-mono text-slate-700 truncate">{dataset.ordp_concept_pid}</p>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setHistoryDrawerOpen(true)}
            className="mt-4 w-full py-2 rounded-xl border border-gray-200 bg-gray-50 hover:bg-gray-100 text-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5 transition"
          >
            <History size={14} className="text-gold" />
            <span>View All Versions</span>
          </button>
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
          {dataset.metadataSections.map((section) => {
            const isOpen = expandedSections.has(section.key);
            return (
              <div key={section.key}>
                <button
                  type="button"
                  onClick={() => toggleSection(section.key)}
                  className="flex w-full items-center justify-between py-3 text-left"
                >
                  <span className="text-sm font-medium text-amber-700">{section.label}</span>
                  <ChevronDown
                    size={16}
                    className={`text-gray-400 transition-transform ${isOpen ? "rotate-180" : ""}`}
                  />
                </button>
                {isOpen && (
                  section.key === "doi-citation" ? (
                    <div className="pb-4 space-y-4 pt-1">
                      <PidDoiCard dataset={dataset} release={dataset.published_release} />
                      <CitationCard dataset={dataset} release={dataset.published_release} />
                    </div>
                  ) : (
                    <p className="pb-3 text-sm text-gray-500 whitespace-pre-line">{section.content}</p>
                  )
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Activity Overview */}
      <div className="mt-6 rounded-2xl border border-gray-200 bg-white p-5">
        <div className="flex items-center gap-2">
          <Eye size={16} className="text-slate-700" />
          <h2 className="text-sm font-bold text-slate-900">Activity Overview</h2>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-6 sm:grid-cols-3">
          <div>
            <p className="text-xs text-gray-400">Views</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">
              {dataset.activity.views.toLocaleString()}
            </p>
            <StatDelta pct={dataset.activity.viewsDeltaPct} />
          </div>
          <div>
            <p className="text-xs text-gray-400">Downloads</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">
              {dataset.activity.downloads.toLocaleString()}
            </p>
            <StatDelta pct={dataset.activity.downloadsDeltaPct} />
          </div>
        </div>

        {/* Detail View — collapsible Views + Downloads charts */}
        <div className="mt-6 border-t border-gray-100 pt-4">
          <button
            type="button"
            onClick={() => setDetailViewOpen((v) => !v)}
            className="flex w-full items-center justify-between"
          >
            <span className="text-sm font-bold text-slate-900">Detail View</span>
            {detailViewOpen ? (
              <ChevronUp size={16} className="text-gray-400" />
            ) : (
              <ChevronDown size={16} className="text-gray-400" />
            )}
          </button>

          {detailViewOpen && (
            <div className="mt-5 space-y-8">
              <div>
                <div className="flex items-center justify-between">
                  <p className="text-sm font-bold text-slate-900">Views</p>
                  <TimeRangeDropdown />
                </div>
                <ViewsChart data={dataset.viewsSeries} />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <p className="text-sm font-bold text-slate-900">Downloads</p>
                  <TimeRangeDropdown />
                </div>
                <DownloadsChart data={dataset.downloadsSeries} />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>

    {shareModalOpen && (
      <ShareAccessModal
        dataset={dataset}
        mode={shareModalMode}
        isOwner={isOwner}
        onClose={() => setShareModalOpen(false)}
        onDownloadReady={handleDownloadReady}
        onShared={() => {
          setLinkCopied(true);
          setTimeout(() => setLinkCopied(false), 2000);
        }}
      />
    )}

    {revisionModalOpen && (
      <ProposeRevisionModal
        dataset={dataset}
        existingProposal={editingProposal || undefined}
        reviewerNote={
          editingProposal?.status === "changes_requested"
            ? (editingProposal?.reviewer_note || editingProposal?.change_request_reason || null)
            : null
        }
        onClose={() => {
          setRevisionModalOpen(false);
          setEditingProposal(null);
        }}
        onSuccess={(res) => {
          setRevisionModalOpen(false);
          setEditingProposal(null);
          addToast(
            res?.status === "draft"
              ? "Revision proposal saved as draft!"
              : "Revision proposal submitted for review!",
            "success"
          );
          Promise.all([
            getDatasetById(id),
            datasetsApi.getDatasetProposals(id).catch(() => []),
          ]).then(([raw, pData]) => {
            setDataset(normalizeDataset(raw));
            setProposals(Array.isArray(pData) ? pData : pData?.results || []);
          });
        }}
      />
    )}

    {historyDrawerOpen && (
      <VersionHistoryDrawer
        dataset={dataset}
        onClose={() => setHistoryDrawerOpen(false)}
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
          getDatasetById(id).then((raw) => {
            setDataset(normalizeDataset(raw));
          });
        }}
      />
    )}
    </DashboardAwareLayout>
  );
}
