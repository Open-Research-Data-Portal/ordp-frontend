import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import DashboardShell from "../../components/dashboard/DashboardShell";
import { ProfileSavedNotice } from "../../components/dashboard/dashboardUi";
import { useAuth } from "../../context/useAuth";
import { isAdmin, isReviewer } from "../../utils/userRoles";
import ResearcherDashboardPage from "../../features/datasets/pages/ResearcherDashboardPage";
import ReviewerDashboardPage from "../../features/datasets/pages/ReviewerDashboardPage";
import AdminDashboardPage from "../../features/datasets/pages/AdminDashboardPage";

/**
 * Single home with tabs. Roles stay; the person picks My work / Review / Admin
 * on one page instead of switching dashboards.
 */
export default function UnifiedDashboardPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const showReviewer = isReviewer(user) || isAdmin(user);
  const showAdmin = isAdmin(user);

  const adminSubTab = searchParams.get("tab");
  const viewParam = searchParams.get("view");

  const activeView = useMemo(() => {
    if (viewParam === "work" || viewParam === "review" || viewParam === "admin") {
      if (viewParam === "review" && !showReviewer) return "work";
      if (viewParam === "admin" && !showAdmin) return "work";
      return viewParam;
    }
    if (showAdmin && (adminSubTab === "users" || adminSubTab === "datasets" || adminSubTab === "audit")) {
      return "admin";
    }
    return "work";
  }, [viewParam, adminSubTab, showReviewer, showAdmin]);

  const views = useMemo(() => {
    const list = [{ id: "work", label: "My work" }];
    if (showReviewer) list.push({ id: "review", label: "Review" });
    if (showAdmin) list.push({ id: "admin", label: "Admin" });
    return list;
  }, [showReviewer, showAdmin]);

  function selectView(nextView) {
    const next = new URLSearchParams();
    if (nextView === "work") {
      // Default home: no view param.
    } else if (nextView === "review") {
      next.set("view", "review");
    } else if (nextView === "admin") {
      next.set("view", "admin");
      if (adminSubTab === "users" || adminSubTab === "datasets" || adminSubTab === "audit") {
        next.set("tab", adminSubTab);
      }
    }
    setSearchParams(next, { replace: true });
  }

  const subtitle =
    activeView === "admin"
      ? "Administration"
      : activeView === "review"
        ? "Review queue and metrics"
        : "Datasets, activity, and recommendations";

  const showTabs = views.length > 1;

  return (
    <DashboardShell title="Dashboard" subtitle={subtitle}>
      <ProfileSavedNotice />

      {showTabs && (
        <div
          className="mb-6 flex flex-wrap gap-2 border-b border-border pb-3"
          role="tablist"
          aria-label="Dashboard sections"
        >
          {views.map((view) => {
            const selected = activeView === view.id;
            return (
              <button
                key={view.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => selectView(view.id)}
                className={[
                  "rounded-xl px-4 py-2 text-sm font-semibold transition cursor-pointer",
                  selected
                    ? "bg-navy text-white shadow-xs"
                    : "bg-white text-slate-600 border border-border hover:bg-slate-50 hover:text-navy",
                ].join(" ")}
              >
                {view.label}
              </button>
            );
          })}
        </div>
      )}

      {activeView === "work" && (
        <section id="my-work" role="tabpanel">
          <ResearcherDashboardPage embedded />
        </section>
      )}

      {activeView === "review" && showReviewer && (
        <section id="review-work" role="tabpanel">
          <ReviewerDashboardPage embedded />
        </section>
      )}

      {activeView === "admin" && showAdmin && (
        <section id="admin-work" role="tabpanel">
          <AdminDashboardPage embedded />
        </section>
      )}
    </DashboardShell>
  );
}
