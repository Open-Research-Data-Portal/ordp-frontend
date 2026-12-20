import { Navigate, Route, Routes, useSearchParams } from "react-router-dom";

import LandingPage from "../pages/LandingPage.jsx";
import LoginPage from "../features/accounts/pages/Login.jsx";
import RegisterPage from "../features/accounts/pages/RegisterPage.jsx";
import VerifyEmailPage from "../features/accounts/pages/VerifyEmailPage.jsx";
import EmailVerifyConfirmPage from "../features/accounts/pages/EmailVerifyConfirmPage.jsx";
import ForgotPasswordPage from "../features/accounts/pages/ForgotPassword.jsx";
import CheckEmailPage from "../features/accounts/pages/CheckEmail.jsx";
import ResetPasswordPage from "../features/accounts/pages/ResetPassword.jsx";
import ProfilePage from "../features/accounts/pages/ProfilePage.jsx";
import ChangePasswordPage from "../features/accounts/pages/ChangePasswordPage.jsx";
import ResearchInterestsOnboardingPage from "../features/accounts/pages/ResearchInterestsOnboardingPage.jsx";

import DashboardRouter from "../pages/Dashboard/DashboardRouter.jsx";

import ContributeDatasetPage from "../features/datasets/pages/ContributeDatasetPage.jsx";
import DatasetManagementPage from "../features/datasets/pages/DatasetManagementPage.jsx";
import SubmissionSuccessPage from "../features/datasets/pages/SubmissionSuccessPage.jsx";
import DatasetListPage from "../features/datasets/pages/DatasetListPage.jsx";
import ResearcherDashboardPage from "../features/datasets/pages/ResearcherDashboardPage.jsx";
import AdminDashboardPage from "../features/datasets/pages/AdminDashboardPage.jsx";
import AdminAuditLogPage from "../features/datasets/pages/AdminAuditLogPage.jsx";
import UserAuditLogPage from "../pages/UserAuditLogPage.jsx";
import AdminDeletionRequestsPage from "../features/datasets/pages/AdminDeletionRequestsPage.jsx";
import ReviewerDashboardPage from "../features/datasets/pages/ReviewerDashboardPage.jsx";
import ReviewerQueuePage from "../features/datasets/pages/ReviewerQueuePage.jsx";
import ReviewerArchiveRequestsPage from "../features/datasets/pages/ReviewerArchiveRequestsPage.jsx";
import AdminArchivedDatasetsPage from "../features/datasets/pages/AdminArchivedDatasetsPage.jsx";
import UserArchivedDatasetsPage from "../features/datasets/pages/UserArchivedDatasetsPage.jsx";
import AdminSettingsPage from "../features/datasets/pages/AdminSettingsPage.jsx";
import ReviewDatasetPage from "../features/datasets/pages/ReviewDatasetPage.jsx";
import DatasetDetailPage from "../features/datasets/pages/Datasetdetailpage.jsx";
import ReleaseDetailPage from "../features/datasets/pages/ReleaseDetailPage.jsx";
import ProposalDetailPage from "../features/datasets/pages/ProposalDetailPage.jsx";
import ProposalWorkspacePage from "../features/datasets/pages/ProposalWorkspacePage.jsx";
import PidResolverPage from "../features/datasets/pages/PidResolverPage.jsx";
import BrowseDatasetsPage from "../pages/BrowseDatasetsPage.jsx";
import DiscoverDatasetsPage from "../pages/DiscoverDatasetsPage.jsx";
import DatasetViewPage from "../pages/DatasetViewPage";
import BookmarksPage from "../features/datasets/pages/BookmarksPage";
import NotificationsPage from "../pages/NotificationsPage";
import ClaimAccessPage from "../pages/ClaimAccessPage.jsx";
import AcceptInvitationPage from "../pages/AcceptInvitationPage.jsx";
import OwnerAccessDecisionPage from "../pages/OwnerAccessDecisionPage.jsx";
import HelpSupportPage from "../pages/HelpSupportPage.jsx";
import AccessManagementPage from "../pages/AccessManagementPage.jsx";
import SharedAccessPage from "../pages/SharedAccessPage.jsx";
import MyAccessPage from "../pages/MyAccessPage.jsx";

import { useAuth } from "../context/useAuth";
import { getDashboardPath, isAdmin, isProfileComplete } from "../utils/userRoles";
import DashboardGuard from "./DashboardGuard.jsx";

function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F5F3] text-sm text-slate-500">
        Loading…
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

function AdminRoute({ children }) {
  const { user, isAuthenticated, loading } = useAuth();

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center bg-[#F5F5F3] text-sm text-slate-500">Loadingâ€¦</div>;
  }
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (!isAdmin(user)) return <Navigate to={getDashboardPath(user)} replace />;
  return children;
}

// Same as ProtectedRoute, plus a profile-completion check. Used for every
// route that leads into the dataset-upload wizard, so it can't be reached
// by direct URL, back button, or bookmark while the profile is incomplete —
// only the button-hiding on the dashboard isn't enough on its own.
function ProfileCompleteRoute({ children }) {
  const { user, isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F5F3] text-sm text-slate-500">
        Loading…
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (!isProfileComplete(user)) {
    return <Navigate to="/researcher-dashboard?incomplete=1" replace />;
  }

  return children;
}

function VerifyEmailRoute() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");

  if (token) return <EmailVerifyConfirmPage />;
  return <VerifyEmailPage />;
}

export default function AppRoutes() {
  return (
    <Routes>
      {/* Public Auth & Activation */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/verify-email" element={<VerifyEmailRoute />} />
      <Route path="/verify-email/:token" element={<EmailVerifyConfirmPage />} />
      <Route path="/verify-email/confirm" element={<EmailVerifyConfirmPage />} />
      <Route path="/verify-email/confirm/:token" element={<EmailVerifyConfirmPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/check-email" element={<CheckEmailPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
      <Route path="/set-password" element={<ResetPasswordPage />} />
      <Route path="/set-password/:token" element={<ResetPasswordPage />} />
      <Route path="/activate" element={<ResetPasswordPage />} />
      <Route path="/activate/:token" element={<ResetPasswordPage />} />

      {/* Sharing & Access Claims */}
      <Route path="/claim-access/:token" element={<ClaimAccessPage />} />
      <Route path="/sharing/claim-access/:token" element={<ClaimAccessPage />} />
      <Route path="/invitations/:token" element={<AcceptInvitationPage />} />
      <Route path="/sharing/invitations/:token" element={<AcceptInvitationPage />} />

      {/* Access Requests & Owner Decision */}
      <Route path="/sharing/access-requests/:id" element={<OwnerAccessDecisionPage />} />
      <Route path="/sharing/access-requests/:id/decision" element={<OwnerAccessDecisionPage />} />
      <Route path="/sharing/access-requests/:id/owner-decision" element={<OwnerAccessDecisionPage />} />
      <Route path="/access-requests/:id" element={<OwnerAccessDecisionPage />} />
      <Route path="/access-requests/:id/decision" element={<OwnerAccessDecisionPage />} />
      <Route path="/access-requests/:id/owner-decision" element={<OwnerAccessDecisionPage />} />
      <Route path="/access-requests/decision/:id" element={<OwnerAccessDecisionPage />} />

      {/* Public dataset browsing and Persistent Identifiers */}
      <Route path="/id/*" element={<PidResolverPage />} />
      <Route path="/datasets" element={<BrowseDatasetsPage />} />
      <Route path="/datasets/discover-more" element={<DiscoverDatasetsPage />} />
      <Route path="/datasets/:id" element={<DatasetViewPage />} />
      <Route path="/datasets/:id/releases/:releaseId" element={<ReleaseDetailPage />} />
      <Route path="/datasets/:id/proposals/new" element={
        <ProtectedRoute><ProposalWorkspacePage /></ProtectedRoute>
      } />
      <Route path="/datasets/:id/proposals/:proposalId/edit" element={
        <ProtectedRoute><ProposalWorkspacePage /></ProtectedRoute>
      } />
      <Route path="/datasets/:id/proposals/:proposalId" element={
        <ProtectedRoute><ProposalDetailPage /></ProtectedRoute>
      } />

      {/* Protected */}
      <Route path="/research-interests-onboarding" element={
        <ProtectedRoute><ResearchInterestsOnboardingPage /></ProtectedRoute>
      } />
      <Route path="/dashboard" element={
        <ProtectedRoute><DashboardRouter /></ProtectedRoute>
      } />
      {/* /user-dashboard no longer exists as its own page — redirect any
          old links/bookmarks straight to the single dashboard. */}
      <Route path="/user-dashboard" element={<Navigate to="/researcher-dashboard" replace />} />
      <Route path="/researcher-dashboard" element={
        <ProtectedRoute>
          <DashboardGuard expectedDashboard="/researcher-dashboard">
            <ResearcherDashboardPage />
          </DashboardGuard>
        </ProtectedRoute>
      } />
      <Route path="/reviewer-dashboard" element={
        <ProtectedRoute><ReviewerDashboardPage /></ProtectedRoute>
      } />
      <Route path="/reviewer/dashboard" element={<Navigate to="/reviewer-dashboard" replace />} />
      <Route path="/reviewer/review-queue" element={
        <ProtectedRoute><ReviewerQueuePage /></ProtectedRoute>
      } />
      <Route path="/reviewer/queue" element={<Navigate to="/reviewer/review-queue" replace />} />
      <Route path="/reviewer-queue" element={<Navigate to="/reviewer/review-queue" replace />} />
      <Route path="/reviewer/review/:id" element={
        <ProtectedRoute><ReviewDatasetPage /></ProtectedRoute>
      } />
      <Route path="/reviewer/archive-requests" element={
        <ProtectedRoute><ReviewerArchiveRequestsPage /></ProtectedRoute>
      } />
      <Route path="/archived-datasets" element={
        <ProtectedRoute><UserArchivedDatasetsPage /></ProtectedRoute>
      } />
      <Route path="/my-archive" element={
        <ProtectedRoute><UserArchivedDatasetsPage /></ProtectedRoute>
      } />
      <Route path="/admin/archived-datasets" element={
        <AdminRoute><AdminArchivedDatasetsPage /></AdminRoute>
      } />
      <Route path="/admin-dashboard" element={
        <AdminRoute><AdminDashboardPage /></AdminRoute>
      } />
      <Route path="/access-management" element={<ProtectedRoute><AccessManagementPage /></ProtectedRoute>} />
      <Route path="/audit-log" element={<ProtectedRoute><UserAuditLogPage /></ProtectedRoute>} />
      <Route path="/access-management/requests/:requestId" element={<ProtectedRoute><AccessManagementPage /></ProtectedRoute>} />
      <Route path="/my-access" element={<ProtectedRoute><MyAccessPage /></ProtectedRoute>} />
      <Route path="/shared-with-me" element={<ProtectedRoute><SharedAccessPage /></ProtectedRoute>} />
      {/* Dedicated admin sub-pages. These MUST stay registered — previously
          /admin/audit-log was linked from the sidebar but had no route, so it
          fell through to the catch-all and kicked admins back to /login. */}
      <Route path="/admin/audit-log" element={
        <AdminRoute><AdminAuditLogPage /></AdminRoute>
      } />
      <Route path="/admin/deletion-requests" element={
        <AdminRoute><AdminDeletionRequestsPage /></AdminRoute>
      } />
      <Route path="/admin/settings" element={
        <AdminRoute><AdminSettingsPage /></AdminRoute>
      } />
      <Route path="/profile" element={
        <ProtectedRoute><ProfilePage /></ProtectedRoute>
      } />
      <Route path="/change-password" element={
        <ProtectedRoute><ChangePasswordPage /></ProtectedRoute>
      } />
      <Route path="/my-datasets" element={
        <ProtectedRoute><DatasetListPage /></ProtectedRoute>
      } />
      <Route path="/my-datasets/:id" element={
        <ProtectedRoute><DatasetDetailPage /></ProtectedRoute>
      } />
      <Route path="/projects" element={
        <ProtectedRoute><DatasetManagementPage /></ProtectedRoute>
      } />
      <Route path="/submissions" element={
        <ProtectedRoute><DatasetManagementPage /></ProtectedRoute>
      } />
      <Route path="/submissions/new" element={
        <ProtectedRoute><DatasetManagementPage /></ProtectedRoute>
      } />
      <Route path="/datasets/contribute" element={
        <ProfileCompleteRoute><ContributeDatasetPage /></ProfileCompleteRoute>
      } />
      <Route path="/datasets/contribute/success" element={
        <ProtectedRoute><SubmissionSuccessPage /></ProtectedRoute>
      } />
      <Route path="/bookmarks" element={
        <ProtectedRoute><BookmarksPage /></ProtectedRoute>
      } />
      <Route path="/notifications" element={
        <ProtectedRoute><NotificationsPage /></ProtectedRoute>
      } />
      <Route path="/support" element={<HelpSupportPage />} />
      <Route path="/help" element={<HelpSupportPage />} />

      {/* Catch-all — kept last on purpose */}
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}
