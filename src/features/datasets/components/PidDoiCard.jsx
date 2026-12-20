import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Copy, Check, ExternalLink, HelpCircle, Shield, Bookmark, CheckCircle2, AlertCircle, Clock } from "lucide-react";

/**
 * Status badge configurations for DOI registration statuses.
 * NEVER renders an unregistered DOI as registered.
 */
const STATUS_CONFIG = {
  registered: {
    label: "Registered",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
    icon: CheckCircle2,
    description: "Externally registered and globally resolvable via DataCite DOI resolver.",
  },
  pending: {
    label: "Registration Pending",
    badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
    icon: Clock,
    description: "Outbox event queued. Registration with DataCite is currently in progress.",
  },
  failed: {
    label: "Registration Failed",
    badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
    icon: AlertCircle,
    description: "External DOI registration failed. Will be retried automatically.",
  },
  not_configured: {
    label: "Not Configured",
    badgeClass: "bg-slate-50 text-slate-600 border-slate-200",
    icon: HelpCircle,
    description: "External DOI provider is not configured or not requested.",
  },
  withdrawn: {
    label: "Withdrawn",
    badgeClass: "bg-red-50 text-red-700 border-red-200",
    icon: AlertCircle,
    description: "This identifier represents a withdrawn release or dataset.",
  },
  disabled_by_policy: {
    label: "Disabled by Policy",
    badgeClass: "bg-slate-50 text-slate-500 border-slate-200",
    icon: AlertCircle,
    description: "DOI registration is disabled for this dataset classification.",
  },
};

export default function PidDoiCard({ dataset, release = null, className = "" }) {
  const [copiedKey, setCopiedKey] = useState(null);
  const [showExplanation, setShowExplanation] = useState(false);

  const copyToClipboard = async (text, key) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch (err) {
      console.warn("Failed to copy identifier to clipboard:", err);
    }
  };

  // Dataset-level identifiers
  const conceptDoiItem = dataset?.identifiers?.find?.(i => i.scheme === "doi" && i.role === "concept");
  const conceptPid = dataset?.ordp_concept_pid || dataset?.concept_pid?.value ||
    dataset?.identifiers?.find?.(i => i.scheme === "ordp" && i.role === "concept")?.identifier_value || null;
  const conceptDoi = dataset?.doi || dataset?.concept_doi?.value ||
    (conceptDoiItem?.registration_status === "registered" ? conceptDoiItem?.identifier_value : null);
  const conceptDoiStatus = dataset?.doi_status || dataset?.concept_doi?.registration_status || conceptDoiItem?.registration_status || (conceptDoi ? "registered" : "not_configured");
  const conceptDoiUrl = dataset?.doi_url || dataset?.concept_doi?.official_doi_link ||
    (conceptDoiItem?.registration_status === "registered" ? conceptDoiItem?.official_doi_link : null) ||
    (conceptDoi ? `https://doi.org/${conceptDoi}` : null);

  // Release-level identifiers (if release provided)
  const versionDoiItem = release?.identifiers?.find?.(i => i.scheme === "doi" && i.role === "version");
  const versionPid = release?.ordp_version_pid || release?.version_pid?.value ||
    release?.identifiers?.find?.(i => i.scheme === "ordp" && i.role === "version")?.identifier_value || null;
  const versionDoi = release?.doi || release?.version_doi?.value ||
    (versionDoiItem?.registration_status === "registered" ? versionDoiItem?.identifier_value : null);
  const versionDoiStatus = release?.doi_status || release?.version_doi?.registration_status || versionDoiItem?.registration_status || (versionDoi ? "registered" : "not_configured");
  const versionDoiUrl = release?.doi_url || release?.version_doi?.official_doi_link ||
    (versionDoiItem?.registration_status === "registered" ? versionDoiItem?.official_doi_link : null) ||
    (versionDoi ? `https://doi.org/${versionDoi}` : null);

  const renderStatusBadge = (statusKey) => {
    const config = STATUS_CONFIG[statusKey] || {
      label: statusKey || "Unregistered",
      badgeClass: "bg-slate-50 text-slate-600 border-slate-200",
      icon: HelpCircle,
      description: "Identifier status is currently unverified.",
    };
    const Icon = config.icon;
    return (
      <span
        title={config.description}
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${config.badgeClass}`}
      >
        <Icon className="w-3 h-3" />
        {config.label}
      </span>
    );
  };

  return (
    <div className={`bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden ${className}`}>
      {/* Card Header */}
      <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-primary" />
          <h3 className="text-sm font-semibold text-slate-800">Persistent Identifiers (PID & DOI)</h3>
        </div>
        <button
          type="button"
          onClick={() => setShowExplanation(!showExplanation)}
          className="text-xs text-slate-500 hover:text-slate-700 flex items-center gap-1 font-medium transition-colors"
        >
          <HelpCircle className="w-3.5 h-3.5" />
          {showExplanation ? "Hide info" : "What is this?"}
        </button>
      </div>

      {/* Explanatory Panel (toggleable) */}
      {showExplanation && (
        <div className="px-5 py-3 bg-blue-50/60 border-b border-blue-100 text-xs text-slate-600 space-y-1.5 leading-relaxed">
          <p>
            <strong className="text-slate-800">ORDP Persistent Identifiers (PIDs):</strong> Permanent, internal identifiers maintained directly by AASTU ORDP. Concept PIDs represent the resource across all versions, while Version PIDs target an immutable release.
          </p>
          <p>
            <strong className="text-slate-800">Digital Object Identifiers (DOIs):</strong> Globally registered identifiers via DataCite. Unregistered DOIs are strictly kept distinct from internal PIDs until official registration completes.
          </p>
        </div>
      )}

      {/* Identifiers List */}
      <div className="p-5 space-y-4 divide-y divide-slate-100">
        {/* Concept PID */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-600 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-blue-500"></span>
              Dataset Concept PID (all versions)
            </span>
            <span className="text-[11px] font-mono text-slate-400">ORDP Internal</span>
          </div>
          {conceptPid ? (
            <div className="flex items-center justify-between gap-2 p-2 bg-slate-50 rounded-lg border border-slate-200 text-xs font-mono">
              <Link
                to={`/id/${encodeURIComponent(conceptPid)}`}
                className="text-primary hover:underline truncate"
                title={`Resolve ${conceptPid}`}
              >
                {conceptPid}
              </Link>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => copyToClipboard(conceptPid, "concept-pid")}
                  className="p-1 text-slate-400 hover:text-slate-600 rounded transition"
                  title="Copy PID"
                  aria-label="Copy Concept PID"
                >
                  {copiedKey === "concept-pid" ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
                <Link
                  to={`/id/${encodeURIComponent(conceptPid)}`}
                  className="p-1 text-slate-400 hover:text-slate-600 rounded transition"
                  title="Resolve PID"
                  aria-label="Resolve Concept PID"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-400 italic">PID will be minted upon publication.</p>
          )}
        </div>

        {/* Concept DOI */}
        <div className="pt-3 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-600 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              Dataset Concept DOI
            </span>
            {renderStatusBadge(conceptDoiStatus)}
          </div>
          {conceptDoiStatus === "registered" && conceptDoi ? (
            <div className="flex items-center justify-between gap-2 p-2 bg-slate-50 rounded-lg border border-slate-200 text-xs font-mono">
              <a
                href={conceptDoiUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-emerald-700 hover:underline truncate flex items-center gap-1"
              >
                {conceptDoi}
                <ExternalLink className="w-3 h-3 inline shrink-0" />
              </a>
              <button
                type="button"
                onClick={() => copyToClipboard(conceptDoiUrl, "concept-doi")}
                className="p-1 text-slate-400 hover:text-slate-600 rounded transition shrink-0"
                title="Copy DOI URL"
                aria-label="Copy Concept DOI URL"
              >
                {copiedKey === "concept-doi" ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          ) : (
            <div className="p-2 bg-slate-50 rounded-lg border border-dashed border-slate-200 text-xs text-slate-500 flex items-center justify-between">
              <span>{conceptDoiStatus === "pending" ? "Registration in progress via DataCite…" : "No registered DOI for this dataset."}</span>
              <span className="text-[11px] font-mono text-slate-400">doi.org</span>
            </div>
          )}
        </div>

        {/* Release Version PID & Version DOI (if release is present) */}
        {release && (
          <>
            <div className="pt-3 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-600 flex items-center gap-1.5">
                  <Bookmark className="w-3.5 h-3.5 text-blue-500" />
                  Release Version PID (v{release.version})
                </span>
                <span className="text-[11px] font-mono text-slate-400">ORDP Snapshot</span>
              </div>
              {versionPid ? (
                <div className="flex items-center justify-between gap-2 p-2 bg-slate-50 rounded-lg border border-slate-200 text-xs font-mono">
                  <Link
                    to={`/id/${encodeURIComponent(versionPid)}`}
                    className="text-primary hover:underline truncate"
                    title={`Resolve ${versionPid}`}
                  >
                    {versionPid}
                  </Link>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(versionPid, "version-pid")}
                    className="p-1 text-slate-400 hover:text-slate-600 rounded transition shrink-0"
                    title="Copy Version PID"
                    aria-label="Copy Version PID"
                  >
                    {copiedKey === "version-pid" ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              ) : (
                <p className="text-xs text-slate-400 italic">Assigned upon release publication.</p>
              )}
            </div>

            <div className="pt-3 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-600 flex items-center gap-1.5">
                  <Bookmark className="w-3.5 h-3.5 text-emerald-500" />
                  Release Version DOI (v{release.version})
                </span>
                {renderStatusBadge(versionDoiStatus)}
              </div>
              {versionDoiStatus === "registered" && versionDoi ? (
                <div className="flex items-center justify-between gap-2 p-2 bg-slate-50 rounded-lg border border-slate-200 text-xs font-mono">
                  <a
                    href={versionDoiUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-emerald-700 hover:underline truncate flex items-center gap-1"
                  >
                    {versionDoi}
                    <ExternalLink className="w-3 h-3 inline shrink-0" />
                  </a>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(versionDoiUrl, "version-doi")}
                    className="p-1 text-slate-400 hover:text-slate-600 rounded transition shrink-0"
                    title="Copy Version DOI URL"
                    aria-label="Copy Version DOI URL"
                  >
                    {copiedKey === "version-doi" ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              ) : (
                <div className="p-2 bg-slate-50 rounded-lg border border-dashed border-slate-200 text-xs text-slate-500 flex items-center justify-between">
                  <span>{versionDoiStatus === "pending" ? "Registration in progress via DataCite…" : "No registered DOI for this specific release."}</span>
                  <span className="text-[11px] font-mono text-slate-400">doi.org</span>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
