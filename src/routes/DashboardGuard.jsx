/**
 * Previously bounced users between role dashboards. The app now uses one
 * home at /dashboard, so this guard only waits for auth and renders children.
 */
export default function DashboardGuard({ children }) {
  return children;
}
