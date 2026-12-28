import { Group, NativeSelect, Stack, TextInput } from '@mantine/core';
import { getActiveCoordinatorCities } from '@giving-day/shared';
import {
  AppAlert,
  AppButton,
  AppText,
  AppTitle,
  LoadingState,
} from '@giving-day/ui';
import { keepPreviousData } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { useListCityNotificationLogs } from '../api/generated/api';
import { useSession } from '../auth/session-provider';
import { templateLabelKey } from '../cities/message-templates-form';
import { isUuid } from '../distribution-days/format-day';
import { AppChrome } from '../layout/app-chrome';
import { CoordinatorNotificationLogTable } from '../notification-logs/coordinator-notification-log-table';
import { notificationStatusLabel } from '../notification-logs/notification-log-labels';
import {
  EMPTY_NOTIFICATION_LOG_FILTERS,
  NOTIFICATION_STATUS_FILTER_OPTIONS,
  NOTIFICATION_TEMPLATE_FILTER_OPTIONS,
  hasActiveNotificationLogFilters,
  isNotificationStatusFilter,
  isNotificationTemplateFilter,
  notificationLogListParams,
  type NotificationLogListFilters,
} from '../notification-logs/notification-log-list-query';

const PAGE_SIZE = 20;

function uuidFilterError(
  value: string,
  invalidMessage: string
): string | undefined {
  const trimmed = value.trim();
  if (trimmed.length === 0 || isUuid(trimmed)) {
    return undefined;
  }
  return invalidMessage;
}

export function CoordinatorNotificationLogsPage(): JSX.Element {
  const { cityId } = useParams();
  const navigate = useNavigate();
  const { user } = useSession();
  const { t } = useTranslation('admin');
  const { t: tCommon } = useTranslation('common');
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<NotificationLogListFilters>(
    EMPTY_NOTIFICATION_LOG_FILTERS
  );
  const validId = isUuid(cityId);
  const coordinatorCities =
    user === null ? [] : getActiveCoordinatorCities(user);
  const allowed = validId && coordinatorCities.includes(cityId ?? '');
  const listParams = useMemo(
    () => notificationLogListParams(filters, page, PAGE_SIZE),
    [filters, page]
  );

  const logsQuery = useListCityNotificationLogs(cityId ?? '', listParams, {
    query: {
      enabled: allowed,
      placeholderData: keepPreviousData,
    },
  });

  const data = logsQuery.data;
  const loading = logsQuery.isPending && data === undefined;
  const failed = !allowed || logsQuery.isError || !validId;
  const totalPages =
    data === undefined || data.pageSize === 0
      ? 1
      : Math.max(1, Math.ceil(data.total / data.pageSize));
  const filtersActive = hasActiveNotificationLogFilters(filters);
  const dayIdError = uuidFilterError(filters.dayId, t('filter_uuid_invalid'));
  const userIdError = uuidFilterError(filters.userId, t('filter_uuid_invalid'));

  const updateFilter = <K extends keyof NotificationLogListFilters>(
    key: K,
    value: NotificationLogListFilters[K]
  ): void => {
    setPage(1);
    setFilters((current) => ({ ...current, [key]: value }));
  };

  return (
    <AppChrome
      actions={
        <AppButton
          size="xs"
          variant="light"
          onClick={() => {
            void navigate('/');
          }}
        >
          {tCommon('back')}
        </AppButton>
      }
    >
      <Stack
        gap="lg"
        component="section"
        data-testid="coordinator-notification-logs-page"
      >
        {!allowed ? (
          <AppAlert
            color="red"
            title={t('notification_log_no_access_title')}
            data-testid="notification-log-no-access"
          >
            {t('notification_log_no_access')}
          </AppAlert>
        ) : failed ? (
          <AppAlert color="red" title={tCommon('error.unexpected_title')}>
            {t('notification_log_load_error')}
          </AppAlert>
        ) : loading || data === undefined ? (
          <LoadingState label={tCommon('loading')} />
        ) : (
          <>
            <div>
              <AppTitle order={1}>{t('notification_log_title')}</AppTitle>
              <AppText c="dimmed" mt="sm">
                {t('notification_log_subtitle')}
              </AppText>
            </div>

            <Stack gap="sm" data-testid="notification-log-filters">
              <Group grow preventGrowOverflow={false} align="flex-end">
                <TextInput
                  size="xs"
                  autoComplete="off"
                  label={t('filter_notification_day_id')}
                  aria-label={t('filter_notification_day_id')}
                  data-testid="filter-notification-day-id"
                  value={filters.dayId}
                  placeholder={t('filter_uuid_placeholder')}
                  error={dayIdError}
                  onChange={(event) => {
                    updateFilter('dayId', event.currentTarget.value);
                  }}
                />
                <TextInput
                  size="xs"
                  autoComplete="off"
                  label={t('filter_notification_user_id')}
                  aria-label={t('filter_notification_user_id')}
                  data-testid="filter-notification-user-id"
                  value={filters.userId}
                  placeholder={t('filter_uuid_placeholder')}
                  error={userIdError}
                  onChange={(event) => {
                    updateFilter('userId', event.currentTarget.value);
                  }}
                />
                <NativeSelect
                  size="xs"
                  label={t('filter_notification_template')}
                  aria-label={t('filter_notification_template')}
                  data-testid="filter-notification-template"
                  value={filters.templateKey}
                  data={[
                    { value: '', label: t('filter_all') },
                    ...NOTIFICATION_TEMPLATE_FILTER_OPTIONS.map((key) => ({
                      value: key,
                      label: t(templateLabelKey(key)),
                    })),
                  ]}
                  onChange={(event) => {
                    const value = event.currentTarget.value;
                    if (isNotificationTemplateFilter(value)) {
                      updateFilter('templateKey', value);
                    }
                  }}
                />
                <NativeSelect
                  size="xs"
                  label={t('filter_notification_status')}
                  aria-label={t('filter_notification_status')}
                  data-testid="filter-notification-status"
                  value={filters.status}
                  data={[
                    { value: '', label: t('filter_all') },
                    ...NOTIFICATION_STATUS_FILTER_OPTIONS.map((status) => ({
                      value: status,
                      label: notificationStatusLabel(status, t),
                    })),
                  ]}
                  onChange={(event) => {
                    const value = event.currentTarget.value;
                    if (isNotificationStatusFilter(value)) {
                      updateFilter('status', value);
                    }
                  }}
                />
              </Group>
              {filtersActive ? (
                <AppButton
                  size="xs"
                  variant="light"
                  data-testid="clear-notification-log-filters"
                  onClick={() => {
                    setPage(1);
                    setFilters(EMPTY_NOTIFICATION_LOG_FILTERS);
                  }}
                >
                  {t('filter_clear')}
                </AppButton>
              ) : null}
            </Stack>

            {data.entries.length === 0 ? (
              <AppText c="dimmed" data-testid="notification-log-empty">
                {filtersActive
                  ? t('notification_log_filter_empty')
                  : t('notification_log_empty')}
              </AppText>
            ) : (
              <CoordinatorNotificationLogTable entries={data.entries} />
            )}

            <Group
              justify="space-between"
              data-testid="notification-log-pagination"
            >
              <AppText
                size="sm"
                c="dimmed"
                data-testid="notification-log-page-label"
              >
                {t('notification_log_page_label', {
                  page: data.page,
                  totalPages,
                  total: data.total,
                })}
              </AppText>
              <Group gap="sm">
                <AppButton
                  size="xs"
                  variant="light"
                  disabled={data.page <= 1}
                  data-testid="notification-log-prev"
                  onClick={() => {
                    setPage((current) => Math.max(1, current - 1));
                  }}
                >
                  {t('notification_log_previous')}
                </AppButton>
                <AppButton
                  size="xs"
                  variant="light"
                  disabled={data.page >= totalPages}
                  data-testid="notification-log-next"
                  onClick={() => {
                    setPage((current) => current + 1);
                  }}
                >
                  {t('notification_log_next')}
                </AppButton>
              </Group>
            </Group>
          </>
        )}
      </Stack>
    </AppChrome>
  );
}
