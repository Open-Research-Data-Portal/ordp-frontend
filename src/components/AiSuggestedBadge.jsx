import { Sparkles, Info } from "lucide-react";

export default function AiSuggestedBadge({
  className = "",
  text = "AI suggested",
  evidence = "",
  tooltip = "",
}) {
  const reason = evidence || tooltip || "Automatically suggested from file evidence";

  return (
    <span
      className={`group relative inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-purple-50 text-purple-700 border border-purple-200/80 shadow-xs cursor-help transition-colors hover:bg-purple-100 ${className}`}
      title={reason}
    >
      <Sparkles className="w-3 h-3 text-purple-600 shrink-0" />
      <span>{text}</span>
      {evidence && (
        <span className="hidden md:inline-block max-w-[180px] truncate text-[10px] text-purple-600 font-normal italic border-l border-purple-200 pl-1.5 ml-0.5">
          {evidence}
        </span>
      )}
      {/* Tooltip bubble on hover */}
      <span className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 hidden group-hover:flex items-center gap-1 z-30 px-2.5 py-1 text-[11px] font-medium text-white bg-slate-800 rounded-md shadow-lg whitespace-nowrap">
        <Info className="w-3 h-3 text-purple-300 shrink-0" />
        <span>{reason}</span>
      </span>
    </span>
  );
}
