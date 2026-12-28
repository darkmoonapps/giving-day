import {
  lazy,
  Suspense,
  type ComponentType,
  type JSX,
  type LazyExoticComponent,
} from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { GuestRoute, OnboardingRoute, ProtectedRoute } from './guards';
import { RouteLoading } from './route-loading';

function lazyPage<TModule>(
  loader: () => Promise<TModule>,
  exportName: keyof TModule
): LazyExoticComponent<ComponentType> {
  return lazy(async () => {
    const module = await loader();
    const Page = module[exportName];
    if (typeof Page !== 'function') {
      throw new Error(`Missing page export: ${String(exportName)}`);
    }
    return { default: Page as ComponentType };
  });
}

const LoginPage = lazyPage(() => import('../pages/login-page'), 'LoginPage');
const OAuthCallbackPage = lazyPage(
  () => import('../pages/oauth-callback-page'),
  'OAuthCallbackPage'
);
const JoinPage = lazyPage(() => import('../pages/join-page'), 'JoinPage');
const OnboardingPage = lazyPage(
  () => import('../pages/onboarding-page'),
  'OnboardingPage'
);
const HomePage = lazyPage(() => import('../pages/home-page'), 'HomePage');
const CreateCityPage = lazyPage(
  () => import('../pages/create-city-page'),
  'CreateCityPage'
);
const CreateDistributionDayPage = lazyPage(
  () => import('../pages/create-distribution-day-page'),
  'CreateDistributionDayPage'
);
const VolunteerDayPage = lazyPage(
  () => import('../pages/volunteer-day-page'),
  'VolunteerDayPage'
);
const CoordinatorDayDashboardPage = lazyPage(
  () => import('../pages/coordinator-day-dashboard-page'),
  'CoordinatorDayDashboardPage'
);
const CoordinatorDayDetailPage = lazyPage(
  () => import('../pages/coordinator-day-detail-page'),
  'CoordinatorDayDetailPage'
);
const CoordinatorDayResponsesPage = lazyPage(
  () => import('../pages/coordinator-day-responses-page'),
  'CoordinatorDayResponsesPage'
);
const DayDeliveriesPage = lazyPage(
  () => import('../pages/day-deliveries-page'),
  'DayDeliveriesPage'
);
const CoordinatorOneTimeMatchesPage = lazyPage(
  () => import('../pages/coordinator-one-time-matches-page'),
  'CoordinatorOneTimeMatchesPage'
);
const CoordinatorMatchesPage = lazyPage(
  () => import('../pages/coordinator-matches-page'),
  'CoordinatorMatchesPage'
);
const CoordinatorEldersPage = lazyPage(
  () => import('../pages/coordinator-elders-page'),
  'CoordinatorEldersPage'
);
const CoordinatorVolunteersPage = lazyPage(
  () => import('../pages/coordinator-volunteers-page'),
  'CoordinatorVolunteersPage'
);
const CoordinatorPastDaysStatsPage = lazyPage(
  () => import('../pages/coordinator-past-days-stats-page'),
  'CoordinatorPastDaysStatsPage'
);
const CoordinatorPendingMembershipsPage = lazyPage(
  () => import('../pages/coordinator-pending-memberships-page'),
  'CoordinatorPendingMembershipsPage'
);
const CoordinatorChangeRequestsPage = lazyPage(
  () => import('../pages/coordinator-change-requests-page'),
  'CoordinatorChangeRequestsPage'
);
const CitySettingsPage = lazyPage(
  () => import('../pages/city-settings-page'),
  'CitySettingsPage'
);
const CoordinatorAuditLogPage = lazyPage(
  () => import('../pages/coordinator-audit-log-page'),
  'CoordinatorAuditLogPage'
);
const CoordinatorNotificationLogsPage = lazyPage(
  () => import('../pages/coordinator-notification-logs-page'),
  'CoordinatorNotificationLogsPage'
);

export function AppRoutes(): JSX.Element {
  return (
    <Suspense fallback={<RouteLoading />}>
      <Routes>
        <Route
          path="/login"
          element={
            <GuestRoute>
              <LoginPage />
            </GuestRoute>
          }
        />
        <Route path="/auth/callback" element={<OAuthCallbackPage />} />
        <Route path="/join/:token" element={<JoinPage />} />
        <Route
          path="/onboarding"
          element={
            <OnboardingRoute>
              <OnboardingPage />
            </OnboardingRoute>
          }
        />
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <HomePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/cities/new"
          element={
            <ProtectedRoute>
              <CreateCityPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/cities/:cityId/days/new"
          element={
            <ProtectedRoute>
              <CreateDistributionDayPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/cities/:cityId/days/:dayId"
          element={
            <ProtectedRoute>
              <VolunteerDayPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/cities/:cityId/days/:dayId/dashboard"
          element={
            <ProtectedRoute>
              <CoordinatorDayDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/cities/:cityId/days/:dayId/detail"
          element={
            <ProtectedRoute>
              <CoordinatorDayDetailPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/cities/:cityId/days/:dayId/responses"
          element={
            <ProtectedRoute>
              <CoordinatorDayResponsesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/cities/:cityId/days/:dayId/deliveries"
          element={
            <ProtectedRoute>
              <DayDeliveriesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/cities/:cityId/days/:dayId/one-time-matches"
          element={
            <ProtectedRoute>
              <CoordinatorOneTimeMatchesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/cities/:cityId/matches"
          element={
            <ProtectedRoute>
              <CoordinatorMatchesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/cities/:cityId/elders"
          element={
            <ProtectedRoute>
              <CoordinatorEldersPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/cities/:cityId/volunteers"
          element={
            <ProtectedRoute>
              <CoordinatorVolunteersPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/cities/:cityId/stats"
          element={
            <ProtectedRoute>
              <CoordinatorPastDaysStatsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/cities/:cityId/join-requests"
          element={
            <ProtectedRoute>
              <CoordinatorPendingMembershipsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/cities/:cityId/change-requests"
          element={
            <ProtectedRoute>
              <CoordinatorChangeRequestsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/cities/:cityId/settings"
          element={
            <ProtectedRoute>
              <CitySettingsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/cities/:cityId/audit-log"
          element={
            <ProtectedRoute>
              <CoordinatorAuditLogPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/cities/:cityId/notification-logs"
          element={
            <ProtectedRoute>
              <CoordinatorNotificationLogsPage />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
