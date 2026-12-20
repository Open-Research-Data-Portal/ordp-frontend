import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bell,
  CheckCircle2,
  XCircle,
  Loader2,
  Clock,
  ExternalLink,
  Trash2,
  CheckCheck,
  Search,
  ShieldCheck,
  FileText,
  Info,
  AlertCircle,
  Download,
  Archive,
  Tag,
  Merge,
  Edit3,
  Eye,
  ChevronDown,
  ChevronUp,
  ArrowRight,
  GitBranch,
  AlertTriangle,
} from "lucide-react";
import DashboardShell from "../components/dashboard/DashboardShell";
import { decideAccessRequestAsOwner } from "../api/sharing";
import { useAuth } from "../context/useAuth";
import { useToast } from "../context/ToastContext";
import {
  fetchNotificationHistory,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotificationItem,
  getNotificationActionTitle,
  getDatasetIdFromNotification,
} from "../api/notifications";

function getIconForType(type) {
  const t = String(type || "").toLowerCase();
  switch (true) {
    case t.includes("changes_requested"):
      return <AlertTriangle className="w-5 h-5 text-amber-600" />;
    case t.includes("new_version") || t.includes("version") || t.includes("release"):
      return <GitBranch className="w-5 h-5 text-emerald-600" />;
    case t.includes("category_approv") || (t.includes("category") && t.includes("approv")):
      return <CheckCircle2 className="w-5 h-5 text-emerald-600" />;
    case t.includes("category_reject") || (t.includes("category") && t.includes("reject")):
      return <AlertCircle className="w-5 h-5 text-red-600" />;
    case t.includes("category_merge") || (t.includes("category") && t.includes("merge")):
      return <Merge className="w-5 h-5 text-gold" />;
    case t.includes("category"):
      return <Tag className="w-5 h-5 text-teal-600" />;
    case t.includes("download"):
      return <Download className="w-5 h-5 text-sky-600" />;
    case t.includes("archive"):
      return <Archive className="w-5 h-5 text-amber-600" />;
    case t.includes("modif") || t.includes("revision") || t.includes("edit"):
      return <Edit3 className="w-5 h-5 text-indigo-600" />;
    case t.includes("review") || t.includes("assign"):
      return <ShieldCheck className="w-5 h-5 text-violet-600" />;
    case t.includes("approved") || t === "success":
      return <CheckCircle2 className="w-5 h-5 text-emerald-600" />;
    case t.includes("reject") || t.includes("danger") || t.includes("error"):
      return <AlertCircle className="w-5 h-5 text-red-600" />;
    case t.includes("dataset") || t.includes("upload"):
      return <FileText className="w-5 h-5 text-blue-600" />;
    default:
      return <Info className="w-5 h-5 text-gold-dark" />;
  }
}

function formatRelativeTime(dateStr) {
  if (!dateStr) return "";
  try {
    const diffMs = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diffMs / (1000 * 60));
    if (mins < 1) return "Just now";
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days === 1) return "Yesterday";
    if (days < 30) return `${days}d ago`;
    return new Date(dateStr).toLocaleDateString();
  } catch {
    return "";
  }
}

export default function NotificationsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedNotifId, setExpandedNotifId] = useState(null);

  const loadNotifications = async (silent = false) => {
    if (!user) return;
    if (!silent) setLoading(true);
    try {
      const list = await fetchNotificationHistory(user);
      setNotifications(list);
    } catch (err) {
      console.error("Failed to load notifications history:", err);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications(false);

    const handleUpdate = (e) => {
      const detail = e?.detail;
      if (detail?.notificationId) {
        setNotifications((prev) =>
          prev.map((n) => (String(n.id) === String(detail.notificationId) ? { ...n, is_read: true } : n))
        );
      } else if (detail?.all) {
        setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      } else {
        loadNotifications(true);
      }
    };

    window.addEventListener("ordp:notifications-updated", handleUpdate);
    return () => {
      window.removeEventListener("ordp:notifications-updated", handleUpdate);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.is_read).length,
    [notifications]
  );

  async function handleMarkRead(id) {
    // Instant optimistic update — no reload needed
    setNotifications((prev) =>
      prev.map((n) => (String(n.id) === String(id) ? { ...n, is_read: true } : n))
    );
    await markNotificationAsRead(user, id);
  }

  async function handleMarkAllRead() {
    // Instant optimistic update — zero latency
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    await markAllNotificationsAsRead(user, notifications);
    addToast("All notifications marked as read", "success");
  }

  async function handleDelete(id) {
    setNotifications((prev) => prev.filter((n) => String(n.id) !== String(id)));
    await deleteNotificationItem(user, id);
    addToast("Notification removed", "info");
  }

  function handleActionClick(notification) {
    if (!notification.is_read) {
      handleMarkRead(notification.id);
    }
    if (notification.request_id) {
      if (String(notification.link_path || "").includes("review-queue")) {
        navigate(notification.link_path);
      } else {
        navigate(`/sharing/access-requests/${notification.request_id}/decision`);
      }
      return;
    }
    if (
      String(notification.type || notification.notification_type || "").includes("access_request") &&
      notification.link_path &&
      !notification.link_path.startsWith("/api/")
    ) {
      navigate(notification.link_path);
      return;
    }
    const datasetId = getDatasetIdFromNotification(notification);
    if (datasetId) {
      navigate(`/datasets/${datasetId}`);
    } else if (notification.link_path && !notification.link_path.startsWith("/api/")) {
      navigate(notification.link_path);
    }
  }

  return (
    <DashboardShell title="Notifications" subtitle="Stay informed with real-time updates and review alerts">
      <div className="max-w-5xl mx-auto space-y-5 animate-fade-in-up">
        {/* Header toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-gold-light/40 flex items-center justify-center text-gold-dark shrink-0">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-lg sm:text-xl font-serif font-bold text-navy">Notifications</h1>
                {unreadCount > 0 && (
                  <span className="bg-red-500 text-white text-[11px] font-bold px-2 py-0.5 rounded-full">
                    {unreadCount} new
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Category decisions, peer reviews, dataset lifecycle notices, and administrative announcements.
              </p>
            </div>
          </div>

          
        </div>

        {/* Notifications list */}
        <div className="space-y-3">
          {loading ? (
            <div className="bg-white border border-slate-200/80 rounded-2xl p-10 text-center text-sm text-slate-500">
              Loading notification history…
            </div>
          ) : notifications.length === 0 ? (
            <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-10 text-center">
              <div className="w-12 h-12 mx-auto rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-2.5">
                <Bell className="w-6 h-6" />
              </div>
              <p className="text-base font-semibold text-navy">No notifications found</p>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                Notifications for your account activity, dataset updates, category decisions, and review tasks will appear here.
              </p>
            </div>
          ) : (
            notifications.map((n) => {
              const isExpanded = expandedNotifId === n.id;
              const isCategory =
                n.type?.includes("category") ||
                n.title?.toLowerCase().includes("category") ||
                n.message?.toLowerCase().includes("category");

              return (
                <div
                  key={n.id}
                  className={`group rounded-2xl border transition-all duration-200 ${
                    n.is_read
                      ? "bg-white border-slate-200/80 hover:border-slate-300 shadow-2xs"
                      : "bg-[#FDFBF7] border-gold/40 shadow-xs hover:border-gold"
                  }`}
                >
                  <div className="p-4 sm:p-4.5 flex items-start gap-3.5">
                    <div className="w-9 h-9 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center shrink-0 mt-0.5 shadow-2xs">
                      {getIconForType(n.type)}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-sm sm:text-base leading-snug font-bold text-navy">
                            {getNotificationActionTitle(n)}
                          </h2>
                          {isCategory && (
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                                n.type.includes("approv")
                                  ? "bg-emerald-100 text-emerald-800"
                                  : n.type.includes("reject")
                                  ? "bg-red-100 text-red-800"
                                  : n.type.includes("merge")
                                  ? "bg-amber-100 text-amber-800"
                                  : "bg-teal-100 text-teal-800"
                              }`}
                            >
                              {n.type.includes("approv")
                                ? "Approved"
                                : n.type.includes("reject")
                                ? "Rejected"
                                : n.type.includes("merge")
                                ? "Merged"
                                : "Category Update"}
                            </span>
                          )}
                          {!n.is_read && (
                            <span className="w-2 h-2 rounded-full bg-gold shrink-0" />
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-[11px] text-slate-400 font-mono flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {formatRelativeTime(n.created_at)}
                          </span>

                          <button
                            type="button"
                            onClick={() => {
                              const isAccessRequest =
                                String(n.type || n.notification_type || "").includes("access_request") ||
                                Boolean(n.request_id);
                              if (isAccessRequest) {
                                handleActionClick(n);
                              } else {
                                setExpandedNotifId(isExpanded ? null : n.id);
                              }
                            }}
                            className={`inline-flex items-center gap-1 border rounded-lg px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                              isExpanded
                                ? "bg-gold text-white border-gold shadow-xs"
                                : "border-gold/60 text-navy hover:bg-gold-light/40 hover:border-gold"
                            }`}
                          >
                            <Eye className="w-3 h-3" />
                            See
                            {isExpanded ? (
                              <ChevronUp className="w-3 h-3" />
                            ) : (
                              <ChevronDown className="w-3 h-3" />
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Brief preview line if not expanded */}
                      {!isExpanded && (
                        <p className="text-xs text-slate-600 mt-1.5 leading-relaxed line-clamp-1">
                          {n.message}
                        </p>
                      )}

                      {/* Expanded dropdown box */}
                      {isExpanded && (
                        <div className="mt-3 pt-3 border-t border-slate-100 bg-[#FAF9F5] rounded-xl p-3.5 space-y-3 animate-fade-in">
                          <div>
                            <p className="text-[10px] uppercase font-bold text-gray-400 mb-1">
                              Notification Details
                            </p>
                            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                              {n.message}
                            </p>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-200/60 text-[11px] text-slate-500">
                            <div>
                              <span className="font-semibold text-gray-400 uppercase text-[9px] block">Type</span>
                              <span className="font-mono text-slate-700">{n.type || "General"}</span>
                            </div>
                            <div>
                              <span className="font-semibold text-gray-400 uppercase text-[9px] block">Date Received</span>
                              <span className="text-slate-700">
                                {n.created_at ? new Date(n.created_at).toLocaleString() : "Recently"}
                              </span>
                            </div>
                            <div>
                              <span className="font-semibold text-gray-400 uppercase text-[9px] block">Status</span>
                              <span className={n.is_read ? "text-slate-500" : "text-amber-700 font-semibold"}>
                                {n.is_read ? "Read" : "Unread"}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center justify-between pt-2">
                            <div className="flex items-center gap-2">
                              {!n.is_read && (
                                <button
                                  type="button"
                                  onClick={() => handleMarkRead(n.id)}
                                  className="text-xs font-semibold text-slate-600 hover:text-navy bg-white border border-slate-200 px-3 py-1.5 rounded-lg transition cursor-pointer"
                                >
                                  Mark as read
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleDelete(n.id)}
                                className="text-slate-400 hover:text-red-600 p-1.5 rounded-lg hover:bg-red-50 transition cursor-pointer"
                                title="Delete notification"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            {(() => {
                              const isAccessReq = Boolean(
                                n.request_id ||
                                n.type?.includes("access_request") ||
                                n.type?.includes("restricted") ||
                                n.message?.toLowerCase().includes("access request") ||
                                n.title?.toLowerCase().includes("access request") ||
                                n.title?.toLowerCase().includes("access requested")
                              );

                              if (isAccessReq) {
                                if (n.access_decision) {
                                  return (
                                    <span className={`text-xs font-semibold px-2.5 py-1 rounded-lg ${
                                      n.access_decision === "approved"
                                        ? "text-emerald-700 bg-emerald-50 border border-emerald-200"
                                        : "text-red-700 bg-red-50 border border-red-200"
                                    }`}>
                                      {n.access_decision === "approved" ? "Access Granted (Sent to Reviewers)" : "Access Rejected"}
                                    </span>
                                  );
                                }
                                return (
                                  <div className="flex flex-wrap items-center gap-2">
                                    <button
                                      type="button"
                                      disabled={actionBusyId === (n.request_id || n.id)}
                                      onClick={() => handleAccessDecision(n, "approved")}
                                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs hover:shadow transition cursor-pointer disabled:opacity-50"
                                    >
                                      {actionBusyId === (n.request_id || n.id) ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                      ) : (
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                      )}
                                      Grant Access
                                    </button>
                                    <button
                                      type="button"
                                      disabled={actionBusyId === (n.request_id || n.id)}
                                      onClick={() => handleAccessDecision(n, "rejected")}
                                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold shadow-xs hover:shadow transition cursor-pointer disabled:opacity-50"
                                    >
                                      <XCircle className="w-3.5 h-3.5" />
                                      Reject
                                    </button>
                                    {n.request_id && (
                                      <button
                                        type="button"
                                        onClick={() => handleActionClick(n)}
                                        className="text-xs font-semibold text-slate-500 hover:text-navy px-2 py-1 transition cursor-pointer"
                                      >
                                        Details &rarr;
                                      </button>
                                    )}
                                  </div>
                                );
                              }

                              const datasetId = getDatasetIdFromNotification(n);
                              if (datasetId) {
                                return (
                                  <button
                                    type="button"
                                    onClick={() => handleActionClick(n)}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-navy hover:bg-navy-light text-white text-xs font-semibold shadow-xs hover:shadow transition cursor-pointer"
                                  >
                                    View Dataset
                                    <ArrowRight className="w-3.5 h-3.5 text-gold" />
                                  </button>
                                );
                              }

                              return null;
                            })()}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </DashboardShell>
  );
}
