import { Stack } from '@mantine/core';
import {
  getActiveCoordinatorCities,
  getActiveVolunteerCities,
  getUserDisplayName,
  isSuperAdmin,
} from '@giving-day/shared';
import { AppButton, AppText, AppTitle, LoadingState } from '@giving-day/ui';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useListDistributionDays } from '../api/generated/api';
import { useSession } from '../auth/session-provider';
import {
  formatDayHours,
  formatDistributionDate,
} from '../distribution-days/format-day';
import { useLanguage } from '../i18n/use-language';
import { AppChrome } from '../layout/app-chrome';

function VolunteerCityDays({ cityId }: { cityId: string }): JSX.Element {
  const { language } = useLanguage();
  const { t } = useTranslation('volunteer');
  const { t: tCommon } = useTranslation('common');
  const navigate = useNavigate();
  const query = useListDistributionDays(cityId);

  if (query.isLoading) {
    return <LoadingState label={tCommon('loading')} />;
  }

  const days = query.data?.days ?? [];

  return (
    <Stack
      gap="sm"
      component="nav"
      aria-label={t('volunteer_nav_label')}
      data-testid="volunteer-open-days"
    >
      <AppTitle order={2}>{t('open_days_title')}</AppTitle>
      {days.length === 0 ? (
        <AppText c="dimmed">{t('no_open_days')}</AppText>
      ) : (
        days.map((day) => (
          <Stack key={day.id} gap={4}>
            <AppText fw={600}>
              {formatDistributionDate(day.date, language)}
            </AppText>
            <AppText c="dimmed" size="sm">
              {formatDayHours(day.startTime, day.endTime)}
            </AppText>
            <AppButton
              size="sm"
              onClick={() => {
                void navigate(`/cities/${cityId}/days/${day.id}`);
              }}
            >
              {t('respond_cta')}
            </AppButton>
          </Stack>
        ))
      )}
    </Stack>
  );
}

function CoordinatorCityDays({ cityId }: { cityId: string }): JSX.Element {
  const { language } = useLanguage();
  const { t } = useTranslation('admin');
  const { t: tCommon } = useTranslation('common');
  const navigate = useNavigate();
  const query = useListDistributionDays(cityId);

  const days = query.data?.days ?? [];

  return (
    <Stack
      gap="sm"
      component="nav"
      aria-label={t('coordinator_nav_label')}
      data-testid="coordinator-days"
    >
      <AppButton
        size="sm"
        variant="light"
        data-testid="view-elders"
        onClick={() => {
          void navigate(`/cities/${cityId}/elders`);
        }}
      >
        {t('view_elders')}
      </AppButton>
      <AppButton
        size="sm"
        variant="light"
        data-testid="view-volunteers"
        onClick={() => {
          void navigate(`/cities/${cityId}/volunteers`);
        }}
      >
        {t('view_volunteers')}
      </AppButton>
      <AppButton
        size="sm"
        variant="light"
        data-testid="view-past-days-stats"
        onClick={() => {
          void navigate(`/cities/${cityId}/stats`);
        }}
      >
        {t('view_past_days_stats')}
      </AppButton>
      <AppButton
        size="sm"
        variant="light"
        data-testid="view-join-requests"
        onClick={() => {
          void navigate(`/cities/${cityId}/join-requests`);
        }}
      >
        {t('view_join_requests')}
      </AppButton>
      <AppButton
        size="sm"
        variant="light"
        data-testid="view-change-requests"
        onClick={() => {
          void navigate(`/cities/${cityId}/change-requests`);
        }}
      >
        {t('view_change_requests')}
      </AppButton>
      <AppButton
        size="sm"
        variant="light"
        data-testid="view-matches"
        onClick={() => {
          void navigate(`/cities/${cityId}/matches`);
        }}
      >
        {t('view_matches')}
      </AppButton>
      <AppButton
        size="sm"
        variant="light"
        data-testid="view-settings"
        onClick={() => {
          void navigate(`/cities/${cityId}/settings`);
        }}
      >
        {t('view_settings')}
      </AppButton>
      <AppButton
        size="sm"
        variant="light"
        data-testid="view-audit-log"
        onClick={() => {
          void navigate(`/cities/${cityId}/audit-log`);
        }}
      >
        {t('view_audit_log')}
      </AppButton>
      <AppButton
        size="sm"
        variant="light"
        data-testid="view-notification-logs"
        onClick={() => {
          void navigate(`/cities/${cityId}/notification-logs`);
        }}
      >
        {t('view_notification_logs')}
      </AppButton>
      <AppButton
        size="sm"
        data-testid="create-day"
        onClick={() => {
          void navigate(`/cities/${cityId}/days/new`);
        }}
      >
        {t('create_day')}
      </AppButton>
      <AppTitle order={2}>{t('open_days_title')}</AppTitle>
      {query.isLoading ? (
        <LoadingState label={tCommon('loading')} />
      ) : days.length === 0 ? (
        <AppText c="dimmed">{t('no_days')}</AppText>
      ) : (
        days.map((day) => (
          <Stack key={day.id} gap={4} data-testid="coordinator-day">
            <AppText fw={600} data-testid="coordinator-day-date">
              {formatDistributionDate(day.date, language)}
            </AppText>
            <AppText c="dimmed" size="sm">
              {formatDayHours(day.startTime, day.endTime)}
            </AppText>
            <AppButton
              size="sm"
              data-testid="view-dashboard"
              onClick={() => {
                void navigate(`/cities/${cityId}/days/${day.id}/dashboard`);
              }}
            >
              {t('view_dashboard')}
            </AppButton>
            <AppButton
              size="sm"
              variant="light"
              onClick={() => {
                void navigate(`/cities/${cityId}/days/${day.id}/responses`);
              }}
            >
              {t('view_responses')}
            </AppButton>
            <AppButton
              size="sm"
              variant="light"
              onClick={() => {
                void navigate(`/cities/${cityId}/days/${day.id}/deliveries`);
              }}
            >
              {t('view_deliveries')}
            </AppButton>
            <AppButton
              size="sm"
              variant="light"
              data-testid="view-one-time-matches"
              onClick={() => {
                void navigate(
                  `/cities/${cityId}/days/${day.id}/one-time-matches`
                );
              }}
            >
              {t('view_one_time_matches')}
            </AppButton>
          </Stack>
        ))
      )}
    </Stack>
  );
}

export function HomePage(): JSX.Element {
  const { t } = useTranslation('auth');
  const { t: tAdmin } = useTranslation('admin');
  const { user, logout } = useSession();
  const navigate = useNavigate();
  const displayName = user === null ? '' : getUserDisplayName(user);
  const volunteerCities = user === null ? [] : getActiveVolunteerCities(user);
  const coordinatorCities =
    user === null ? [] : getActiveCoordinatorCities(user);
  const canCreateCity = user !== null && isSuperAdmin(user);
  const hasCityTools =
    volunteerCities.length > 0 || coordinatorCities.length > 0 || canCreateCity;

  return (
    <AppChrome
      actions={
        <AppButton
          size="xs"
          variant="light"
          onClick={() => {
            void logout().finally(() => {
              void navigate('/login', { replace: true });
            });
          }}
        >
          {t('logout')}
        </AppButton>
      }
    >
      <Stack gap="lg" component="section" data-testid="home-page">
        <div>
          <AppTitle order={1}>{t('home_title')}</AppTitle>
          {displayName.length > 0 ? (
            <AppText mt="xs">
              {t('home_greeting', { name: displayName })}
            </AppText>
          ) : null}
          {hasCityTools ? null : (
            <AppText c="dimmed" mt="sm">
              {t('home_empty')}
            </AppText>
          )}
        </div>
        {canCreateCity ? (
          <AppButton
            data-testid="create-city"
            onClick={() => {
              void navigate('/admin/cities/new');
            }}
          >
            {tAdmin('create_city')}
          </AppButton>
        ) : null}
        {volunteerCities.map((cityId) => (
          <VolunteerCityDays key={`volunteer-${cityId}`} cityId={cityId} />
        ))}
        {coordinatorCities.map((cityId) => (
          <CoordinatorCityDays key={`coordinator-${cityId}`} cityId={cityId} />
        ))}
      </Stack>
    </AppChrome>
  );
}
