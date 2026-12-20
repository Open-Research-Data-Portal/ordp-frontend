import React, { useState } from "react";
import {
  FileText,
  FilePlus,
  FileX,
  FileCode,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  Info,
  Layers,
  ChevronDown,
  ChevronRight,
  ShieldCheck,
} from "lucide-react";

function formatBytes(bytes) {
  if (!bytes && bytes !== 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let val = bytes / 1024;
  let idx = 0;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx++;
  }
  return `${val.toFixed(1)} ${units[idx]}`;
}

function renderValue(val) {
  if (val === null || val === undefined) return <span className="text-slate-400 italic">None</span>;
  if (typeof val === "boolean") return <span>{val ? "True" : "False"}</span>;
  if (Array.isArray(val)) {
    if (val.length === 0) return <span className="text-slate-400 italic">[]</span>;
    return (
      <div className="flex flex-wrap gap-1">
        {val.map((item, idx) => (
          <span key={idx} className="px-1.5 py-0.5 bg-slate-100 rounded text-[11px] font-mono text-slate-700">
            {typeof item === "object" ? JSON.stringify(item) : String(item)}
          </span>
        ))}
      </div>
    );
  }
  if (typeof val === "object") {
    return (
      <pre className="text-[11px] font-mono text-slate-700 whitespace-pre-wrap bg-slate-50 p-1.5 rounded">
        {JSON.stringify(val, null, 2)}
      </pre>
    );
  }
  return <span className="font-mono text-xs">{String(val)}</span>;
}

export default function ChangeComparisonView({
  metadataDiff = { items: [], has_changes: false },
  fileDiff = { added: [], replaced: [], removed: [], unchanged: [], has_changes: false },
  classification = null,
  releaseNotes = "",
  changeSummary = "",
  baseVersion = "1.0.0",
  targetVersion = "Proposed",
  className = "",
}) {
  const [activeTab, setActiveTab] = useState("all"); // "all" | "metadata" | "files"
  const [showUnchangedFiles, setShowUnchangedFiles] = useState(false);

  const metaItems = metadataDiff?.items || [];
  const addedFiles = fileDiff?.added || [];
  const replacedFiles = fileDiff?.replaced || [];
  const removedFiles = fileDiff?.removed || [];
  const unchangedFiles = fileDiff?.unchanged || [];

  const totalFileChanges = addedFiles.length + replacedFiles.length + removedFiles.length;

  const minChangeType = classification?.minimum_change_type || "patch";
  const reasons = classification?.reasons || [];
  const isNoChanges = metaItems.length === 0 && totalFileChanges === 0;

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Classification Banner (SemVer minimum severity) */}
      {classification && (
        <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-slate-700" />
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                SemVer Version Classification
              </span>
            </div>
            <span
              className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider border ${
                minChangeType === "major"
                  ? "bg-rose-50 text-rose-700 border-rose-200"
                  : minChangeType === "minor"
                  ? "bg-blue-50 text-blue-700 border-blue-200"
                  : "bg-emerald-50 text-emerald-700 border-emerald-200"
              }`}
            >
              {minChangeType} release recommended
            </span>
          </div>

          <div className="text-xs text-slate-700">
            <p className="font-semibold text-slate-800 mb-1.5 flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span>Classification Analysis & Rationale:</span>
            </p>
            {reasons.length > 0 ? (
              <ul className="list-disc list-inside space-y-1 pl-1 text-slate-600">
                {reasons.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            ) : classification.explanation ? (
              <p className="text-slate-600 pl-5">{classification.explanation}</p>
            ) : (
              <p className="text-slate-500 italic pl-5">
                Automatic change classifier evaluated changes against base release v{baseVersion}.
              </p>
            )}
          </div>

          {(changeSummary || releaseNotes) && (
            <div className="pt-2 border-t border-slate-200 space-y-2 text-xs">
              {changeSummary && (
                <div>
                  <span className="font-semibold text-slate-700">Change Summary: </span>
                  <span className="text-slate-600">{changeSummary}</span>
                </div>
              )}
              {releaseNotes && (
                <div>
                  <span className="font-semibold text-slate-700">Release Notes: </span>
                  <p className="text-slate-600 mt-0.5 whitespace-pre-line bg-white p-2 rounded border border-slate-200">
                    {releaseNotes}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {isNoChanges && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
          <span>No differences detected between base release v{baseVersion} and this revision.</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab("all")}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
            activeTab === "all" ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          All Changes ({metaItems.length + totalFileChanges})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("metadata")}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
            activeTab === "metadata" ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          Metadata ({metaItems.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("files")}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
            activeTab === "files" ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          Files ({totalFileChanges})
        </button>
      </div>

      {/* Metadata Diff Section */}
      {(activeTab === "all" || activeTab === "metadata") && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold text-slate-800 flex items-center gap-2">
              <FileText className="w-4 h-4 text-slate-500" />
              Descriptive Metadata Changes
            </h4>
            <span className="text-xs text-slate-500">
              {metaItems.length} {metaItems.length === 1 ? "field changed" : "fields changed"}
            </span>
          </div>

          {metaItems.length === 0 ? (
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-500 italic">
              No descriptive metadata fields were altered.
            </div>
          ) : (
            <div className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100">
              {metaItems.map((item, idx) => (
                <div key={idx} className="p-4 space-y-2 bg-white">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                      {item.path}
                    </span>
                    <span
                      className={`text-[11px] font-semibold uppercase px-2 py-0.5 rounded-full border ${
                        item.change_type === "added"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : item.change_type === "removed"
                          ? "bg-rose-50 text-rose-700 border-rose-200"
                          : "bg-blue-50 text-blue-700 border-blue-200"
                      }`}
                    >
                      {item.change_type}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1 text-xs">
                    {/* Previous */}
                    <div className="p-2.5 bg-rose-50/50 border border-rose-100 rounded-lg space-y-1">
                      <div className="text-[11px] font-semibold text-rose-700 flex items-center gap-1">
                        <span>Base (v{baseVersion})</span>
                      </div>
                      <div className="overflow-x-auto text-slate-700">
                        {renderValue(item.previous)}
                      </div>
                    </div>

                    {/* Proposed */}
                    <div className="p-2.5 bg-emerald-50/50 border border-emerald-100 rounded-lg space-y-1">
                      <div className="text-[11px] font-semibold text-emerald-700 flex items-center gap-1">
                        <span>{targetVersion}</span>
                      </div>
                      <div className="overflow-x-auto text-slate-700">
                        {renderValue(item.proposed)}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* File Diff Section */}
      {(activeTab === "all" || activeTab === "files") && (
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold text-slate-800 flex items-center gap-2">
              <FileCode className="w-4 h-4 text-slate-500" />
              File Manifest Changes
            </h4>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-emerald-600 font-medium">+{addedFiles.length} added</span>
              <span className="text-amber-600 font-medium">↺ {replacedFiles.length} replaced</span>
              <span className="text-rose-600 font-medium">-{removedFiles.length} removed</span>
            </div>
          </div>

          {totalFileChanges === 0 && unchangedFiles.length === 0 ? (
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-500 italic">
              No files are associated with this change set.
            </div>
          ) : (
            <div className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100 bg-white">
              {/* Added Files */}
              {addedFiles.map((file, idx) => (
                <div key={`added-${idx}`} className="p-3.5 flex items-center justify-between gap-3 bg-emerald-50/30">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="p-1.5 rounded-lg bg-emerald-100 text-emerald-700 shrink-0">
                      <FilePlus className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-slate-800 truncate">{file.filename}</span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold uppercase bg-emerald-100 text-emerald-800">
                          Added
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 font-mono">
                        {formatBytes(file.file_size)} • SHA256: {file.checksum_sha256 ? `${file.checksum_sha256.substring(0, 12)}…` : "—"}
                      </p>
                    </div>
                  </div>
                </div>
              ))}

              {/* Replaced Files */}
              {replacedFiles.map((file, idx) => {
                const targetName = file.target_filename || file.proposed_filename || file.filename || "file";
                const baseName = file.base_filename || file.previous_filename || "file";
                const targetSize = file.target_size ?? file.proposed_size ?? file.file_size;
                const baseSize = file.base_size ?? file.previous_size;
                const targetChecksum = file.target_checksum || file.proposed_checksum || file.checksum_sha256;
                const baseChecksum = file.base_checksum || file.previous_checksum;

                return (
                  <div key={`replaced-${idx}`} className="p-3.5 space-y-2 bg-amber-50/30">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="p-1.5 rounded-lg bg-amber-100 text-amber-700 shrink-0">
                          <FileCode className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-slate-800 truncate">{targetName}</span>
                            <span className="px-2 py-0.5 rounded text-[10px] font-semibold uppercase bg-amber-100 text-amber-800">
                              Replaced
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500">
                            Preserves logical identifier across versions with new immutable object.
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] font-mono bg-white p-2.5 rounded border border-amber-200">
                      <div>
                        <span className="text-slate-400 font-sans">Previous: </span>
                        <span className="text-slate-700 font-semibold">{baseName}</span>
                        <span className="text-slate-500 ml-1">({formatBytes(baseSize)})</span>
                        {baseChecksum && (
                          <p className="text-[10px] text-slate-400 mt-0.5 truncate">SHA256: {baseChecksum.substring(0, 16)}…</p>
                        )}
                      </div>
                      <div>
                        <span className="text-slate-400 font-sans">New Object: </span>
                        <span className="text-slate-700 font-semibold">{targetName}</span>
                        <span className="text-slate-500 ml-1">({formatBytes(targetSize)})</span>
                        {targetChecksum && (
                          <p className="text-[10px] text-slate-400 mt-0.5 truncate">SHA256: {targetChecksum.substring(0, 16)}…</p>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Removed Files */}
              {removedFiles.map((file, idx) => (
                <div key={`removed-${idx}`} className="p-3.5 flex items-center justify-between gap-3 bg-rose-50/30">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="p-1.5 rounded-lg bg-rose-100 text-rose-700 shrink-0">
                      <FileX className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-slate-800 truncate line-through">{file.filename}</span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold uppercase bg-rose-100 text-rose-800">
                          Removed
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 font-mono">
                        {formatBytes(file.file_size)} • Excluded in this version
                        {file.checksum_sha256 ? ` • SHA256: ${file.checksum_sha256.substring(0, 12)}…` : ""}
                      </p>
                    </div>
                  </div>
                </div>
              ))}

              {/* Unchanged Files (collapsible) */}
              {unchangedFiles.length > 0 && (
                <div className="p-3 bg-slate-50">
                  <button
                    type="button"
                    onClick={() => setShowUnchangedFiles(!showUnchangedFiles)}
                    className="flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition"
                  >
                    {showUnchangedFiles ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                    <span>{showUnchangedFiles ? "Hide" : "Show"} unchanged files ({unchangedFiles.length})</span>
                  </button>

                  {showUnchangedFiles && (
                    <div className="mt-2 space-y-1.5 pt-2 border-t border-slate-200">
                      {unchangedFiles.map((file, idx) => (
                        <div key={`unchanged-${idx}`} className="flex items-center justify-between text-xs py-1.5 px-2.5 rounded bg-white border border-slate-100">
                          <div className="min-w-0 flex items-center gap-2">
                            <span className="text-slate-700 truncate">{file.filename}</span>
                            {file.checksum_sha256 && (
                              <span className="text-[10px] text-slate-400 font-mono">
                                SHA256: {file.checksum_sha256.substring(0, 8)}…
                              </span>
                            )}
                          </div>
                          <span className="text-slate-400 font-mono text-[11px] shrink-0">{formatBytes(file.file_size)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
