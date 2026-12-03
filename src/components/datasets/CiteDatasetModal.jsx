import { useEffect, useState } from "react";
import {
  Quote,
  X,
  Copy,
  Check,
  Download,
  ExternalLink,
  ShieldAlert,
  Scale,
  Loader2,
} from "lucide-react";
import {
  getDatasetCitation,
  logCitationExport,
  getCitationDownloadUrl,
} from "../../api/sharing";

const FORMAT_TABS = [
  { key: "apa", label: "APA" },
  { key: "ieee", label: "IEEE" },
  { key: "bibtex", label: "BibTeX" },
  { key: "ris", label: "RIS" },
];

export default function CiteDatasetModal({
  dataset,
  releaseId = null,
  releases = [],
  onClose,
}) {
  const [selectedReleaseId, setSelectedReleaseId] = useState(
    releaseId || dataset?.published_release_id || null
  );
  const [activeFormat, setActiveFormat] = useState("apa");
  const [citation, setCitation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!dataset?.id) return;
      setLoading(true);
      setError("");
      try {
        const data = await getDatasetCitation(dataset.id, selectedReleaseId);
        if (!cancelled) setCitation(data);
      } catch (err) {
        if (!cancelled) {
          setError(
            err?.response?.data?.detail ||
              "Unable to load citation details for this dataset."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [dataset?.id, selectedReleaseId]);

  const currentText = citation?.formats?.[activeFormat] || "";
  const licenseInfo = citation?.license || dataset?.license_info || {};

  async function handleCopy() {
    if (!currentText) return;
    try {
      await navigator.clipboard.writeText(currentText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      await logCitationExport(dataset.id, {
        releaseId: citation?.release_id || selectedReleaseId,
        format: activeFormat,
      }).catch(() => {});
    } catch {
      // Ignore clipboard errors in non-HTTPS contexts
    }
  }

  function handleDownloadFile() {
    if (!dataset?.id) return;
    const url = getCitationDownloadUrl(dataset.id, {
      releaseId: citation?.release_id || selectedReleaseId,
      format: activeFormat,
    });
    window.open(url, "_blank", "noopener,noreferrer");
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cite-dataset-title"
    >
      <div className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
        <div className="bg-navy px-6 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gold/20 border border-gold/40 flex items-center justify-center">
              <Quote className="w-4 h-4 text-gold" />
            </div>
            <div>
              <h2 id="cite-dataset-title" className="text-base font-bold">
                Cite this dataset
              </h2>
              <p className="text-xs text-slate-300 line-clamp-1">
                {citation?.title || dataset?.title}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close citation dialog"
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {releases.length > 0 && (
            <div className="flex items-center justify-between gap-3">
              <label
                htmlFor="citation-release-select"
                className="text-xs font-semibold text-slate-700"
              >
                Release Version
              </label>
              <select
                id="citation-release-select"
                value={selectedReleaseId || ""}
                onChange={(e) => setSelectedReleaseId(e.target.value || null)}
                className="text-xs rounded-lg border border-slate-300 px-3 py-1.5 bg-white focus:outline-none focus:border-gold"
              >
                {releases.map((rel) => (
                  <option key={rel.id} value={rel.id}>
                    v{rel.version} ({rel.status})
                  </option>
                ))}
              </select>
            </div>
          )}

          {loading ? (
            <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin" />
              Generating citation…
            </div>
          ) : error ? (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
              {error}
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-700">
                    Version {citation?.version}
                  </span>
                  <span className="text-slate-300">•</span>
                  <span className="font-mono text-slate-600">
                    {citation?.identifier_type === "doi"
                      ? `DOI: ${citation.identifier}`
                      : citation?.identifier_type === "ordp_pid"
                        ? `ORDP PID: ${citation.identifier}`
                        : `ID: ${citation?.identifier}`}
                  </span>
                </div>
                {citation?.is_doi_fallback && (
                  <span className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                    Using ORDP PID fallback (DOI pending DataCite)
                  </span>
                )}
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center gap-1.5 border-b border-slate-200">
                  {FORMAT_TABS.map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setActiveFormat(tab.key)}
                      className={`px-3 py-2 text-xs font-semibold border-b-2 transition ${
                        activeFormat === tab.key
                          ? "border-navy text-navy"
                          : "border-transparent text-slate-500 hover:text-slate-800"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <pre className="p-3.5 rounded-xl bg-slate-900 text-slate-100 text-xs font-mono whitespace-pre-wrap break-words leading-relaxed">
                  {currentText}
                </pre>

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy {activeFormat.toUpperCase()}
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadFile}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-navy text-white text-xs font-semibold hover:bg-navy/90 transition"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export {activeFormat.toUpperCase()}
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                    {licenseInfo?.is_restricted ? (
                      <ShieldAlert className="w-4 h-4 text-amber-600" />
                    ) : (
                      <Scale className="w-4 h-4 text-blue-600" />
                    )}
                    <span>
                      License & Credit Requirement:{" "}
                      {licenseInfo?.name || licenseInfo?.key || "CC BY 4.0"}
                    </span>
                  </div>
                  {licenseInfo?.url && (
                    <a
                      href={licenseInfo.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline"
                    >
                      Full license <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {licenseInfo?.credit_requirement ||
                    licenseInfo?.description ||
                    "Please cite this dataset and credit the creators when reusing it."}
                </p>
                {licenseInfo?.custom_terms && (
                  <div className="mt-2 p-2.5 rounded-lg bg-white border border-slate-200 text-xs text-slate-700">
                    <span className="font-semibold block mb-0.5">
                      Custom License Terms:
                    </span>
                    {licenseInfo.custom_terms}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
