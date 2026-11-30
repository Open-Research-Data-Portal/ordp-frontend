import { Sparkles, Loader2, FileSearch, BrainCircuit } from "lucide-react";

export default function AiAnalysisProgress({
  filename = "your file",
  stageMessage = "Extracting data evidence & generating suggestions...",
}) {
  return (
    <div className="bg-white border border-[#E3E1DA] shadow-xl rounded-2xl p-8 sm:p-14 text-center max-w-2xl mx-auto my-8 animate-fade-in-up">
      {/* Animated icon badge */}
      <div className="relative w-20 h-20 mx-auto mb-6 flex items-center justify-center">
        <div className="absolute inset-0 rounded-full bg-purple-100 animate-ping opacity-35" />
        <div className="relative w-16 h-16 rounded-2xl bg-gradient-to-tr from-purple-600 to-indigo-500 flex items-center justify-center shadow-lg text-white">
          <BrainCircuit className="w-8 h-8 animate-pulse" />
        </div>
        <div className="absolute -top-1 -right-1 bg-gold text-white p-1 rounded-full shadow">
          <Sparkles className="w-4 h-4" />
        </div>
      </div>

      <h3 className="text-2xl font-serif font-bold text-navy mb-2">
        Analysing your file...
      </h3>
      <p className="text-sm text-gray-500 mb-6 max-w-md mx-auto">
        Using Ollama AI to inspect <span className="font-semibold text-slate-700">{filename}</span> and automatically generate metadata recommendations.
      </p>

      {/* Progress Card */}
      <div className="bg-[#FAF9F5] border border-slate-200/90 rounded-xl p-5 mb-6 text-left">
        <div className="flex items-center gap-3 text-xs font-semibold text-purple-700 mb-3">
          <Loader2 className="w-4 h-4 animate-spin text-purple-600" />
          <span>{stageMessage}</span>
        </div>

        <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden relative">
          <div className="h-full bg-gradient-to-r from-purple-600 via-indigo-500 to-gold rounded-full w-full animate-[shimmer_2s_infinite]" />
        </div>

        <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-slate-200/70 text-[11px] text-slate-500">
          <div className="flex items-center gap-1.5 font-medium text-slate-700">
            <FileSearch className="w-3.5 h-3.5 text-purple-600 shrink-0" />
            <span>Read file schema</span>
          </div>
          <div className="flex items-center gap-1.5 font-medium text-slate-700 justify-center">
            <BrainCircuit className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
            <span>Ollama reasoning</span>
          </div>
          <div className="flex items-center gap-1.5 font-medium text-slate-700 justify-end">
            <Sparkles className="w-3.5 h-3.5 text-gold shrink-0" />
            <span>Autofill preview</span>
          </div>
        </div>
      </div>

      <p className="text-xs text-slate-400">
        You can always edit or revise AI suggestions in the next step before final submission.
      </p>
    </div>
  );
}
