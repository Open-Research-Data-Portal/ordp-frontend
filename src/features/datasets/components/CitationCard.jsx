import React, { useState } from "react";
import { Quote, Copy, Check, Download, BookOpen } from "lucide-react";

export default function CitationCard({ dataset, release = null, className = "" }) {
  const [format, setFormat] = useState("apa");
  const [copied, setCopied] = useState(false);

  // Derive fields from release snapshot or dataset
  const title = release?.metadata_snapshot?.title || dataset?.title || "Untitled Dataset";
  
  // Creators / Authors
  let authorString = "AASTU Researcher";
  const creators = release?.metadata_snapshot?.creators || dataset?.metadata?.creators || dataset?.contributors || [];
  if (Array.isArray(creators) && creators.length > 0) {
    authorString = creators
      .map((c) => (typeof c === "string" ? c : c.name || `${c.first_name || ""} ${c.last_name || ""}`.trim()))
      .filter(Boolean)
      .join(", ");
  } else if (dataset?.owner) {
    authorString = `${dataset.owner.first_name || ""} ${dataset.owner.last_name || ""}`.trim() || dataset.owner.username || "AASTU Researcher";
  }

  // Publication Year
  const pubDate = release?.published_at || dataset?.published_at || dataset?.created_at;
  const year = pubDate ? new Date(pubDate).getFullYear() : new Date().getFullYear();

  // Version
  const version = release?.version || dataset?.published_release?.version || "1.0.0";

  // Persistent Identifier URL (Strictly use DOI URL if registered; otherwise ORDP PID URL)
  const registeredVersionDoiItem = release?.identifiers?.find?.(i => i.scheme === "doi" && i.role === "version" && i.registration_status === "registered");
  const registeredConceptDoiItem = dataset?.identifiers?.find?.(i => i.scheme === "doi" && i.role === "concept" && i.registration_status === "registered");
  const registeredDoi = (release?.doi_status === "registered" && release?.doi) || 
                        (dataset?.doi_status === "registered" && dataset?.doi) ||
                        registeredVersionDoiItem?.identifier_value ||
                        registeredConceptDoiItem?.identifier_value;
  const registeredDoiUrl = (release?.doi_status === "registered" && release?.doi_url) ||
                           (dataset?.doi_status === "registered" && dataset?.doi_url) ||
                           registeredVersionDoiItem?.official_doi_link ||
                           registeredConceptDoiItem?.official_doi_link ||
                           (registeredDoi ? `https://doi.org/${registeredDoi}` : null);
  const pid = release?.ordp_version_pid || dataset?.ordp_concept_pid ||
              release?.identifiers?.find?.(i => i.scheme === "ordp" && i.role === "version")?.identifier_value ||
              dataset?.identifiers?.find?.(i => i.scheme === "ordp" && i.role === "concept")?.identifier_value;

  const idText = registeredDoiUrl
    ? registeredDoiUrl
    : pid
    ? `https://ordp.aastu.edu.et/id/${pid}`
    : "AASTU Open Research Data Portal";

  // Format citations
  let citationText = "";
  if (format === "apa") {
    citationText = `${authorString} (${year}). ${title} (Version ${version}) [Data set]. AASTU Open Research Data Portal. ${idText}`;
  } else if (format === "harvard") {
    citationText = `${authorString}, ${year}. ${title}, version ${version}, AASTU Open Research Data Portal, available at: ${idText}.`;
  } else if (format === "bibtex") {
    const bibKey = `ordp_${(authorString.split(" ")[0] || "dataset").toLowerCase()}_${year}`;
    citationText = `@misc{${bibKey},
  author       = {${authorString}},
  title        = {{${title}}},
  year         = {${year}},
  version      = {${version}},
  publisher    = {AASTU Open Research Data Portal},
  howpublished = {\\url{${idText}}}
}`;
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(citationText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.warn("Could not copy citation:", err);
    }
  };

  const handleDownloadBibtex = () => {
    const bibKey = `ordp_${(authorString.split(" ")[0] || "dataset").toLowerCase()}_${year}`;
    const bibContent = `@misc{${bibKey},
  author       = {${authorString}},
  title        = {{${title}}},
  year         = {${year}},
  version      = {${version}},
  publisher    = {AASTU Open Research Data Portal},
  howpublished = {\\url{${idText}}}
}`;
    const blob = new Blob([bibContent], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${bibKey}.bib`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className={`bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden ${className}`}>
      {/* Header */}
      <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Quote className="w-4 h-4 text-primary" />
          <h3 className="text-sm font-semibold text-slate-800">Cite this {release ? "Release" : "Dataset"}</h3>
        </div>
        <div className="flex items-center gap-1.5 bg-slate-200/60 p-0.5 rounded-lg text-xs font-medium">
          <button
            type="button"
            onClick={() => setFormat("apa")}
            className={`px-2.5 py-1 rounded-md transition ${format === "apa" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
          >
            APA
          </button>
          <button
            type="button"
            onClick={() => setFormat("harvard")}
            className={`px-2.5 py-1 rounded-md transition ${format === "harvard" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
          >
            Harvard
          </button>
          <button
            type="button"
            onClick={() => setFormat("bibtex")}
            className={`px-2.5 py-1 rounded-md transition ${format === "bibtex" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
          >
            BibTeX
          </button>
        </div>
      </div>

      {/* Citation Box */}
      <div className="p-5 space-y-3">
        <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs font-mono text-slate-800 whitespace-pre-wrap leading-relaxed select-all">
          {citationText}
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-between pt-1">
          <span className="text-[11px] text-slate-400">
            Version-specific academic citation snapshot
          </span>
          <div className="flex items-center gap-2">
            {format === "bibtex" && (
              <button
                type="button"
                onClick={handleDownloadBibtex}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 transition"
                title="Download .bib file"
              >
                <Download className="w-3.5 h-3.5" />
                Download .bib
              </button>
            )}
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-primary hover:bg-primary/90 text-white text-xs font-medium transition shadow-sm"
              title="Copy citation to clipboard"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-white" />
                  Copied!
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy Citation
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
