import React, { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { Shield, ArrowRight, Loader2, AlertCircle, ExternalLink, Bookmark } from "lucide-react";
import * as datasetsApi from "../hooks/datasetsApi";

export default function PidResolverPage() {
  const params = useParams();
  const pid = params["*"] || params.pid;
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [target, setTarget] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function resolve() {
      try {
        setLoading(true);
        setError(null);
        const data = await datasetsApi.resolvePid(pid);
        setTarget(data);
        
        // Auto-redirect to destination if landing_page_url is provided or derive path
        const resType = data?.target_type || data?.resource_type;
        if (resType === "release" && data?.dataset_id && data?.release_id) {
          navigate(`/datasets/${data.dataset_id}/releases/${data.release_id}`, { replace: true });
        } else if (resType === "dataset" && data?.dataset_id) {
          navigate(`/datasets/${data.dataset_id}`, { replace: true });
        } else if (data?.landing_page_url && data.landing_page_url.startsWith("/")) {
          navigate(data.landing_page_url, { replace: true });
        }
      } catch (err) {
        setError(err?.response?.data?.detail || "The requested persistent identifier could not be resolved.");
      } finally {
        setLoading(false);
      }
    }

    if (pid) {
      resolve();
    }
  }, [pid, navigate]);

  return (
    <div className="min-h-screen bg-[#F5F5F3] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-xl border border-slate-200 p-8 text-center space-y-6">
        <div className="mx-auto w-12 h-12 bg-primary/10 text-primary rounded-xl flex items-center justify-center">
          <Shield className="w-6 h-6" />
        </div>

        <div className="space-y-1">
          <h2 className="text-xl font-bold text-slate-900">AASTU Persistent Identifier Resolver</h2>
          <p className="text-xs font-mono text-slate-500 break-all">{pid}</p>
        </div>

        {loading && (
          <div className="py-8 flex flex-col items-center justify-center text-slate-400">
            <Loader2 className="w-8 h-8 animate-spin mb-3 text-primary" />
            <p className="text-xs font-medium text-slate-600">Resolving identifier against ORDP registry...</p>
          </div>
        )}

        {!loading && error && (
          <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs text-left flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-rose-600 mt-0.5 shrink-0" />
            <div>
              <p className="font-semibold">Resolution Failed</p>
              <p className="mt-0.5 text-rose-600">{error}</p>
              <div className="mt-4">
                <Link
                  to="/datasets"
                  className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                >
                  Browse all public datasets <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        )}

        {!loading && !error && target && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-left space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-emerald-800 uppercase tracking-wider">
                Target Found
              </span>
              <span className="text-xs font-mono text-emerald-700 bg-white px-2 py-0.5 rounded border border-emerald-200">
                {target.target_type || "Resource"}
              </span>
            </div>

            <p className="text-sm font-semibold text-slate-900">
              {target.title || "Dataset Resource"}
            </p>

            <div className="pt-2">
              <Link
                to={target.landing_page_url || `/datasets/${target.dataset_id}`}
                className="inline-flex items-center justify-center w-full gap-2 px-4 py-2.5 bg-primary hover:bg-primary/90 text-white rounded-lg text-xs font-semibold shadow-sm transition"
              >
                Proceed to Resource <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
