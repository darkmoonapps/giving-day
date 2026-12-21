import { Stack, Table } from '@mantine/core';
import { getActiveCoordinatorCities } from '@giving-day/shared';
import {
  AppAlert,
  AppButton,
  AppText,
  AppTitle,
  LoadingState,
} from '@giving-day/ui';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import {
  useGetDistributionDay,
  useListDayDeliveries,
  useListDayParticipations,
  type DayParticipationCoordinatorRowDto,
  type DeliveryResponseDto,
} from '../api/generated/api';
import { useSession } from '../auth/session-provider';
import {
  buildElderCoverageRows,
  personDisplayName,
  type ElderCoverageConfirmation,
  type ElderCoverageRow,
} from '../distribution-days/elder-coverage';
import {
  formatDayHours,
  formatDistributionDate,
  isUuid,
} from '../distribution-days/format-day';
import { useLanguage } from '../i18n/use-language';
import { AppChrome } from '../layout/app-chrome';

function responseStatusLabel(
  status: DayParticipationCoordinatorRowDto['responseStatus'],
  t: TFunction<'admin'>
): string {
  if (status === 'confirmed') {
    return t('status_confirmed');
  }
  if (status === 'declined') {
    return t('status_declined');
  }
  return t('status_no_response');
}

function confirmationLabel(
  confirmation: ElderCoverageConfirmation,
  t: TFunction<'admin'>
): string {
  if (confirmation === 'none') {
    return t('coverage_confirmation_none');
  }
  return responseStatusLabel(confirmation, t);
}

function coverageDeliveryStatusLabel(
  status: DeliveryResponseDto['status'],
  t: TFunction<'admin'>
): string {
  if (status === 'unassigned') {
    return t('needs_volunteer');
  }
  if (status === 'assigned') {
    return t('delivery_status_assigned');
  }
  if (status === 'picked') {
    return t('delivery_status_picked');
  }
  if (status === 'delivered') {
    return t('delivery_status_delivered');
  }
  if (status === 'not_delivered') {
    return t('delivery_status_not_delivered');
  }
  return t('delivery_status_cancelled');
}

function assignedVolunteerLabel(
  row: ElderCoverageRow,
  t: TFunction<'admin'>
): string {
  if (row.volunteerId === null) {
    return t('needs_volunteer');
  }
  return personDisplayName(
    row.volunteerFirstName,
    row.volunteerLastName,
    t('unnamed_volunteer')
  );
}

export function CoordinatorDayDetailPage(): JSX.Element {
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

  const dayQuery = useGetDistributionDay(cityId ?? '', dayId ?? '', {
    query: { enabled: allowed },
  });
  const responsesQuery = useListDayParticipations(cityId ?? '', dayId ?? '', {
    query: { enabled: allowed },
  });
  const deliveriesQuery = useListDayDeliveries(cityId ?? '', dayId ?? '', {
    query: { enabled: allowed },
  });

  const day = dayQuery.data;
  const responses = responsesQuery.data?.responses ?? [];
  const deliveries = deliveriesQuery.data?.deliveries ?? [];
  const coverageRows = buildElderCoverageRows(deliveries, responses);
  const loading =
    dayQuery.isLoading ||
    responsesQuery.isLoading ||
    deliveriesQuery.isLoading ||
    day === undefined;
  const failed =
    !allowed ||
    dayQuery.isError ||
    responsesQuery.isError ||
    deliveriesQuery.isError ||
    !validIds;

  return (
    <AppChrome
      actions={
        <AppButton
          size="xs"
          variant="light"
          onClick={() => {
            void navigate(`/cities/${cityId}/days/${dayId}/dashboard`);
          }}
        >
          {tCommon('back')}
        </AppButton>
      }
    >
      <Stack
        gap="lg"
        component="section"
        data-testid="coordinator-day-detail-page"
      >
        {!allowed ? (
          <AppAlert
            color="red"
            title={t('day_detail_no_access_title')}
            data-testid="day-detail-no-access"
          >
            {t('day_detail_no_access')}
          </AppAlert>
        ) : failed ? (
          <AppAlert color="red" title={tCommon('error.unexpected_title')}>
            {t('day_detail_load_error')}
          </AppAlert>
        ) : loading ? (
          <LoadingState label={tCommon('loading')} />
        ) : (
          <>
            <div>
              <AppTitle order={1}>{t('day_detail_title')}</AppTitle>
              <AppText mt="xs">
                {formatDistributionDate(day.date, language)}
              </AppText>
              <AppText c="dimmed">
                {formatDayHours(day.startTime, day.endTime)}
              </AppText>
              <AppText c="dimmed" mt="sm">
                {t('day_detail_subtitle')}
              </AppText>
            </div>

            <Stack gap="sm" data-testid="day-detail-participants">
              <AppTitle order={2}>
                {t('day_detail_participants_section')}
              </AppTitle>
              {responses.length === 0 ? (
                <AppText c="dimmed">
                  {t('day_detail_participants_empty')}
                </AppText>
              ) : (
                <Table.ScrollContainer minWidth={480}>
                  <Table
                    highlightOnHover
                    data-testid="day-detail-participants-table"
                  >
                    <Table.Thead>
                      <Table.Tr>
                        <Table.Th>{t('volunteer_column')}</Table.Th>
                        <Table.Th>{t('status_column')}</Table.Th>
                        <Table.Th>{t('reason_column')}</Table.Th>
                      </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody>
                      {responses.map((row) => (
                        <Table.Tr
                          key={row.volunteerId}
                          data-testid={`day-detail-participant-${row.volunteerId}`}
                          data-response-status={row.responseStatus}
                        >
                          <Table.Td>
                            {personDisplayName(
                              row.firstName,
                              row.lastName,
                              t('unnamed_volunteer')
                            )}
                          </Table.Td>
                          <Table.Td>
                            {responseStatusLabel(row.responseStatus, t)}
                          </Table.Td>
                          <Table.Td
                            data-testid={
                              row.responseStatus === 'declined'
                                ? `day-detail-cancel-reason-${row.volunteerId}`
                                : undefined
                            }
                          >
                            {row.responseStatus === 'declined' &&
                            row.cancelReason !== null &&
                            row.cancelReason.length > 0
                              ? row.cancelReason
                              : t('no_reason')}
                          </Table.Td>
                        </Table.Tr>
                      ))}
                    </Table.Tbody>
                  </Table>
                </Table.ScrollContainer>
              )}
            </Stack>

            <Stack gap="sm" data-testid="day-detail-elder-coverage">
              <AppTitle order={2}>{t('day_detail_coverage_section')}</AppTitle>
              {coverageRows.length === 0 ? (
                <AppText c="dimmed">{t('day_detail_coverage_empty')}</AppText>
              ) : (
                <Table.ScrollContainer minWidth={560}>
                  <Table
                    highlightOnHover
                    data-testid="day-detail-coverage-table"
                  >
                    <Table.Thead>
                      <Table.Tr>
                        <Table.Th>{t('elder_column')}</Table.Th>
                        <Table.Th>{t('coverage_volunteer_column')}</Table.Th>
                        <Table.Th>{t('coverage_confirmation_column')}</Table.Th>
                        <Table.Th>{t('coverage_delivery_column')}</Table.Th>
                      </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody>
                      {coverageRows.map((row) => (
                        <Table.Tr
                          key={row.deliveryId}
                          data-testid={`day-detail-coverage-${row.elderId}`}
                          data-delivery-status={row.deliveryStatus}
                          data-confirmation={row.confirmation}
                        >
                          <Table.Td>
                            {row.elderName.length > 0
                              ? row.elderName
                              : t('unnamed_elder')}
                          </Table.Td>
                          <Table.Td>{assignedVolunteerLabel(row, t)}</Table.Td>
                          <Table.Td>
                            {confirmationLabel(row.confirmation, t)}
                          </Table.Td>
                          <Table.Td>
                            {coverageDeliveryStatusLabel(row.deliveryStatus, t)}
                          </Table.Td>
                        </Table.Tr>
                      ))}
                    </Table.Tbody>
                  </Table>
                </Table.ScrollContainer>
              )}
            </Stack>
          </>
        )}
      </Stack>
    </AppChrome>
  );
}
