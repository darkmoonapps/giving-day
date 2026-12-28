import { Anchor, Progress, SimpleGrid, Stack, Table } from '@mantine/core';
import { getActiveCoordinatorCities } from '@giving-day/shared';
import {
  AppAlert,
  AppButton,
  AppText,
  AppTitle,
  LoadingState,
  SEMANTIC_COLORS,
} from '@giving-day/ui';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  useGetDistributionDay,
  useGetDistributionDayDashboard,
  useListDayDeliveries,
  useListDayParticipations,
  type DayDeliveriesResponseDto,
  type DayParticipationCoordinatorRowDto,
  type DeliveryResponseDto,
  type DeliveryVolunteerDto,
} from '../api/generated/api';
import { StatCard } from '../components/stat-card';
import { CloseDistributionDayControls } from '../distribution-days/close-distribution-day-controls';
import { CoordinatorDayDetailsForm } from '../distribution-days/coordinator-day-details-form';
import { CoordinatorDayMeta } from '../distribution-days/coordinator-day-meta';
import { isEditableDayStatus } from '../distribution-days/day-details-form';
import {
  deliveryProgressFromCounts,
  progressPercent,
} from '../distribution-days/delivery-progress';
import {
  formatDayHours,
  formatDistributionDate,
  isUuid,
} from '../distribution-days/format-day';
import { notDeliveredReasonI18nKey } from '../distribution-days/not-delivered-reason';
import { useDistributionDaySse } from '../distribution-days/use-distribution-day-sse';
import { useLanguage } from '../i18n/use-language';
import { AppChrome } from '../layout/app-chrome';
import { useSession } from '../auth/session-provider';

function personName(
  firstName: string | null,
  lastName: string | null,
  fallback: string
): string {
  const name = [firstName, lastName]
    .filter(
      (part): part is string => typeof part === 'string' && part.length > 0
    )
    .join(' ');
  return name.length > 0 ? name : fallback;
}

function byStatus(
  responses: DayParticipationCoordinatorRowDto[],
  status: DayParticipationCoordinatorRowDto['responseStatus']
): DayParticipationCoordinatorRowDto[] {
  return responses.filter((row) => row.responseStatus === status);
}

function isCoordinatorDeliveries(
  value: DayDeliveriesResponseDto
): value is DayDeliveriesResponseDto & {
  assignableVolunteers: DeliveryVolunteerDto[];
  unassignedCount: number;
} {
  return (
    Array.isArray(value.assignableVolunteers) &&
    typeof value.unassignedCount === 'number'
  );
}

function coordinatorDayDeliveries(
  payload: DayDeliveriesResponseDto | undefined
): DeliveryResponseDto[] {
  if (payload === undefined) {
    return [];
  }
  if (!isCoordinatorDeliveries(payload)) {
    return [];
  }
  return payload.deliveries;
}

export function CoordinatorDayDashboardPage(): JSX.Element {
  const { cityId, dayId } = useParams();
  const navigate = useNavigate();
  const { user } = useSession();
  const { language } = useLanguage();
  const { t } = useTranslation('admin');
  const { t: tCommon } = useTranslation('common');
  const validIds = isUuid(cityId) && isUuid(dayId);
  const coordinatorCities =
    user === null ? [] : getActiveCoordinatorCities(user);
  const allowed =
    validIds && cityId !== undefined && coordinatorCities.includes(cityId);

  const dashboardQuery = useGetDistributionDayDashboard(
    cityId ?? '',
    dayId ?? '',
    { query: { enabled: allowed } }
  );
  const dayQuery = useGetDistributionDay(cityId ?? '', dayId ?? '', {
    query: { enabled: allowed },
  });
  const responsesQuery = useListDayParticipations(cityId ?? '', dayId ?? '', {
    query: { enabled: allowed },
  });
  const deliveriesQuery = useListDayDeliveries(cityId ?? '', dayId ?? '', {
    query: { enabled: allowed },
  });
  const liveState = useDistributionDaySse(cityId, dayId, allowed);

  const dashboard = dashboardQuery.data;
  const responses = responsesQuery.data?.responses ?? [];
  const deliveries = coordinatorDayDeliveries(deliveriesQuery.data);
  const notDeliveredRows = deliveries.filter(
    (delivery) => delivery.status === 'not_delivered'
  );
  const loading =
    dashboardQuery.isLoading ||
    responsesQuery.isLoading ||
    dashboard === undefined;
  const failed =
    !allowed || dashboardQuery.isError || responsesQuery.isError || !validIds;

  const confirmed = byStatus(responses, 'confirmed');
  const pending = byStatus(responses, 'no_response');
  const declined = byStatus(responses, 'declined');
  const progress =
    dashboard === undefined
      ? null
      : deliveryProgressFromCounts(dashboard.deliveries);

  const deliveriesPath = `/cities/${cityId}/days/${dayId}/deliveries`;
  const needsVolunteerPath = `${deliveriesPath}?needsVolunteer=1`;
  const dayDetailPath = `/cities/${cityId}/days/${dayId}/detail`;
  const responsesPath = `/cities/${cityId}/days/${dayId}/responses`;
  const oneTimeMatchesPath = `/cities/${cityId}/days/${dayId}/one-time-matches`;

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
        data-testid="coordinator-dashboard-page"
      >
        {!allowed ? (
          <AppAlert
            color="red"
            title={t('dashboard_no_access_title')}
            data-testid="dashboard-no-access"
          >
            {t('dashboard_no_access')}
          </AppAlert>
        ) : failed ? (
          <AppAlert color="red" title={tCommon('error.unexpected_title')}>
            {t('dashboard_load_error')}
          </AppAlert>
        ) : loading || dashboard === undefined || progress === null ? (
          <LoadingState label={tCommon('loading')} />
        ) : (
          <>
            <div>
              <AppTitle order={1}>{t('dashboard_title')}</AppTitle>
              <AppText mt="xs">
                {formatDistributionDate(dashboard.date, language)}
              </AppText>
              <AppText c="dimmed">
                {formatDayHours(
                  dayQuery.data?.startTime ?? dashboard.startTime,
                  dayQuery.data?.endTime ?? dashboard.endTime
                )}
              </AppText>
              <AppText c="dimmed" mt="sm">
                {t('dashboard_subtitle')}
              </AppText>
              <AppText
                c="dimmed"
                size="sm"
                mt="xs"
                data-testid="dashboard-live-status"
                aria-live="polite"
              >
                {liveState === 'live'
                  ? t('dashboard_live')
                  : liveState === 'reconnecting'
                    ? t('dashboard_live_reconnecting')
                    : t('dashboard_live_connecting')}
              </AppText>
            </div>

            {dayQuery.isError ? (
              <AppAlert color="red" title={tCommon('error.unexpected_title')}>
                {t('day_details_load_error')}
              </AppAlert>
            ) : dayQuery.isLoading || dayQuery.data === undefined ? (
              <LoadingState label={tCommon('loading')} />
            ) : cityId !== undefined && dayId !== undefined ? (
              <>
                <CloseDistributionDayControls
                  cityId={cityId}
                  dayId={dayId}
                  status={dayQuery.data.status}
                  closedAt={dayQuery.data.closedAt}
                />
                <CoordinatorDayDetailsForm
                  key={dayId}
                  cityId={cityId}
                  dayId={dayId}
                  day={dayQuery.data}
                />
                {!isEditableDayStatus(dayQuery.data.status) ? (
                  <CoordinatorDayMeta
                    internalNotes={dayQuery.data.internalNotes}
                    addOns={dayQuery.data.addOns}
                  />
                ) : null}
              </>
            ) : null}

            <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="sm">
              <StatCard
                testId="dashboard-stat-volunteers"
                label={t('overview_volunteers')}
                value={dashboard.volunteers.total}
              />
              <StatCard
                testId="dashboard-stat-confirmed"
                label={t('status_confirmed')}
                value={dashboard.volunteers.confirmed}
                color="wisteria"
              />
              <StatCard
                testId="dashboard-stat-pending"
                label={t('status_no_response')}
                value={dashboard.volunteers.pending}
                color="yellow"
              />
              <StatCard
                testId="dashboard-stat-declined"
                label={t('status_declined')}
                value={dashboard.volunteers.declined}
                color="red"
              />
              <StatCard
                testId="dashboard-stat-unassigned"
                label={t('needs_volunteer')}
                value={dashboard.unassignedElders.length}
                color="yellow"
              />
              <StatCard
                testId="dashboard-stat-picked"
                label={t('delivery_status_picked')}
                value={dashboard.deliveries.picked}
                color="wisteria"
              />
              <StatCard
                testId="dashboard-stat-delivered"
                label={t('delivery_status_delivered')}
                value={dashboard.deliveries.delivered}
                color={SEMANTIC_COLORS.delivered}
              />
              <StatCard
                testId="dashboard-stat-not-delivered"
                label={t('delivery_status_not_delivered')}
                value={dashboard.deliveries.notDelivered}
                color="red"
              />
            </SimpleGrid>

            <DeliveryProgressPanel
              totalActive={progress.totalActive}
              picked={progress.picked}
              finalized={progress.finalized}
            />

            <Stack gap="xs">
              <AppButton
                data-testid="dashboard-view-day-detail"
                onClick={() => {
                  void navigate(dayDetailPath);
                }}
              >
                {t('view_day_detail')}
              </AppButton>
              <AppButton
                variant="light"
                data-testid="dashboard-needs-volunteer-link"
                onClick={() => {
                  void navigate(needsVolunteerPath);
                }}
              >
                {t('view_needs_volunteer')}
              </AppButton>
              <AppButton
                variant="light"
                data-testid="dashboard-view-responses"
                onClick={() => {
                  void navigate(responsesPath);
                }}
              >
                {t('view_responses')}
              </AppButton>
              <AppButton
                variant="light"
                data-testid="dashboard-view-deliveries"
                onClick={() => {
                  void navigate(deliveriesPath);
                }}
              >
                {t('view_deliveries')}
              </AppButton>
              <AppButton
                variant="light"
                data-testid="dashboard-view-one-time-matches"
                onClick={() => {
                  void navigate(oneTimeMatchesPath);
                }}
              >
                {t('view_one_time_matches')}
              </AppButton>
            </Stack>

            <Stack gap="sm" data-testid="dashboard-unassigned-elders">
              <AppTitle order={2}>{t('unassigned_section')}</AppTitle>
              {dashboard.unassignedElders.length === 0 ? (
                <AppText c="dimmed">{t('unassigned_empty')}</AppText>
              ) : (
                <Table highlightOnHover>
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th>{t('elder_column')}</Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {dashboard.unassignedElders.map((elder) => (
                      <Table.Tr key={elder.elderId}>
                        <Table.Td>
                          <Anchor
                            component={Link}
                            to={`/cities/${cityId}/elders?elderId=${elder.elderId}`}
                            data-testid={`elder-link-${elder.elderId}`}
                          >
                            {elder.fullName.length > 0
                              ? elder.fullName
                              : t('unnamed_elder')}
                          </Anchor>
                        </Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              )}
            </Stack>

            <NotDeliveredNotesSection
              cityId={cityId ?? ''}
              dayId={dayId ?? ''}
              deliveriesPath={deliveriesPath}
              loading={deliveriesQuery.isLoading}
              failed={deliveriesQuery.isError}
              rows={notDeliveredRows}
            />

            <ResponseList
              testId="dashboard-confirmed-list"
              title={t('confirmed_section')}
              empty={t('confirmed_empty')}
              rows={confirmed}
              cityId={cityId ?? ''}
              dayId={dayId ?? ''}
              unnamed={t('unnamed_volunteer')}
              showReason={false}
              noReason={t('no_reason')}
              reasonLabel={t('reason_column')}
              volunteerLabel={t('volunteer_column')}
            />
            <ResponseList
              testId="dashboard-pending-list"
              title={t('pending_section')}
              empty={t('pending_empty')}
              rows={pending}
              cityId={cityId ?? ''}
              dayId={dayId ?? ''}
              unnamed={t('unnamed_volunteer')}
              showReason={false}
              noReason={t('no_reason')}
              reasonLabel={t('reason_column')}
              volunteerLabel={t('volunteer_column')}
            />
            <ResponseList
              testId="dashboard-declined-list"
              title={t('declined_section')}
              empty={t('declined_empty')}
              rows={declined}
              cityId={cityId ?? ''}
              dayId={dayId ?? ''}
              unnamed={t('unnamed_volunteer')}
              showReason
              noReason={t('no_reason')}
              reasonLabel={t('reason_column')}
              volunteerLabel={t('volunteer_column')}
            />
          </>
        )}
      </Stack>
    </AppChrome>
  );
}

function DeliveryProgressPanel({
  totalActive,
  picked,
  finalized,
}: {
  totalActive: number;
  picked: number;
  finalized: number;
}): JSX.Element {
  const { t } = useTranslation('admin');
  const pickedPct = progressPercent(picked, totalActive);
  const finalizedPct = progressPercent(finalized, totalActive);

  return (
    <Stack gap="sm" data-testid="dashboard-delivery-progress">
      <AppTitle order={2}>{t('delivery_progress_section')}</AppTitle>
      <Stack gap="xs">
        <AppText>
          {t('delivery_progress_picked_label')}:{' '}
          <span data-testid="dashboard-progress-picked-count">
            {t('delivery_progress_count', {
              count: picked,
              total: totalActive,
            })}
          </span>
        </AppText>
        <Progress
          value={pickedPct}
          color="wisteria"
          size="lg"
          radius="sm"
          aria-label={t('delivery_progress_picked_aria', {
            count: picked,
            total: totalActive,
          })}
          data-testid="dashboard-progress-picked"
        />
      </Stack>
      <Stack gap="xs">
        <AppText>
          {t('delivery_progress_finalized_label')}:{' '}
          <span data-testid="dashboard-progress-finalized-count">
            {t('delivery_progress_count', {
              count: finalized,
              total: totalActive,
            })}
          </span>
        </AppText>
        <Progress
          value={finalizedPct}
          color={SEMANTIC_COLORS.delivered}
          size="lg"
          radius="sm"
          aria-label={t('delivery_progress_finalized_aria', {
            count: finalized,
            total: totalActive,
          })}
          data-testid="dashboard-progress-finalized"
        />
      </Stack>
    </Stack>
  );
}

function NotDeliveredNotesSection({
  cityId,
  dayId,
  deliveriesPath,
  loading,
  failed,
  rows,
}: {
  cityId: string;
  dayId: string;
  deliveriesPath: string;
  loading: boolean;
  failed: boolean;
  rows: DeliveryResponseDto[];
}): JSX.Element {
  const { t } = useTranslation('admin');
  const { t: tCommon } = useTranslation('common');

  return (
    <Stack gap="sm" data-testid="dashboard-not-delivered-notes">
      <AppTitle order={2}>{t('not_delivered_notes_section')}</AppTitle>
      {failed ? (
        <AppAlert color="red" title={tCommon('error.unexpected_title')}>
          {t('not_delivered_notes_load_error')}
        </AppAlert>
      ) : loading ? (
        <LoadingState label={tCommon('loading')} />
      ) : rows.length === 0 ? (
        <Stack gap="xs">
          <AppText c="dimmed" data-testid="dashboard-not-delivered-empty">
            {t('not_delivered_notes_empty')}
          </AppText>
          <Anchor
            component={Link}
            to={deliveriesPath}
            data-testid="dashboard-not-delivered-open-deliveries"
          >
            {t('not_delivered_notes_open_deliveries')}
          </Anchor>
        </Stack>
      ) : (
        <Table highlightOnHover>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>{t('elder_column')}</Table.Th>
              <Table.Th>{t('volunteer_column')}</Table.Th>
              <Table.Th>{t('reason_column')}</Table.Th>
              <Table.Th>{t('not_delivered_note_column')}</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {rows.map((delivery) => {
              const reasonKey = notDeliveredReasonI18nKey(
                delivery.notDeliveredReason
              );
              const volunteer = delivery.volunteer ?? null;
              return (
                <Table.Tr
                  key={delivery.id}
                  data-testid={`not-delivered-row-${delivery.id}`}
                >
                  <Table.Td>
                    <Anchor
                      component={Link}
                      to={`/cities/${cityId}/elders?elderId=${delivery.elder.id}`}
                      data-testid={`not-delivered-elder-${delivery.elder.id}`}
                    >
                      {delivery.elder.fullName.length > 0
                        ? delivery.elder.fullName
                        : t('unnamed_elder')}
                    </Anchor>
                  </Table.Td>
                  <Table.Td>
                    <Anchor
                      component={Link}
                      to={`/cities/${cityId}/days/${dayId}/deliveries`}
                      data-testid={
                        volunteer === null
                          ? `not-delivered-volunteer-missing-${delivery.id}`
                          : `not-delivered-volunteer-${volunteer.id}`
                      }
                    >
                      {volunteer === null
                        ? t('unnamed_volunteer')
                        : personName(
                            volunteer.firstName,
                            volunteer.lastName,
                            t('unnamed_volunteer')
                          )}
                    </Anchor>
                  </Table.Td>
                  <Table.Td data-testid={`not-delivered-reason-${delivery.id}`}>
                    {reasonKey === null ? t('no_reason') : t(reasonKey)}
                  </Table.Td>
                  <Table.Td data-testid={`not-delivered-note-${delivery.id}`}>
                    {delivery.note !== null &&
                    delivery.note !== undefined &&
                    delivery.note.length > 0
                      ? delivery.note
                      : t('no_reason')}
                  </Table.Td>
                </Table.Tr>
              );
            })}
          </Table.Tbody>
        </Table>
      )}
    </Stack>
  );
}

function ResponseList({
  testId,
  title,
  empty,
  rows,
  cityId,
  dayId,
  unnamed,
  showReason,
  noReason,
  reasonLabel,
  volunteerLabel,
}: {
  testId: string;
  title: string;
  empty: string;
  rows: DayParticipationCoordinatorRowDto[];
  cityId: string;
  dayId: string;
  unnamed: string;
  showReason: boolean;
  noReason: string;
  reasonLabel: string;
  volunteerLabel: string;
}): JSX.Element {
  return (
    <Stack gap="sm" data-testid={testId}>
      <AppTitle order={2}>{title}</AppTitle>
      {rows.length === 0 ? (
        <AppText c="dimmed">{empty}</AppText>
      ) : (
        <Table highlightOnHover>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>{volunteerLabel}</Table.Th>
              {showReason ? <Table.Th>{reasonLabel}</Table.Th> : null}
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {rows.map((row) => (
              <Table.Tr key={row.volunteerId}>
                <Table.Td>
                  <Anchor
                    component={Link}
                    to={`/cities/${cityId}/days/${dayId}/responses`}
                    data-testid={`volunteer-link-${row.volunteerId}`}
                  >
                    {personName(row.firstName, row.lastName, unnamed)}
                  </Anchor>
                </Table.Td>
                {showReason ? (
                  <Table.Td data-testid="dashboard-cancel-reason">
                    {row.cancelReason !== null && row.cancelReason.length > 0
                      ? row.cancelReason
                      : noReason}
                  </Table.Td>
                ) : null}
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      )}
    </Stack>
  );
}
