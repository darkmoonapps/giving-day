import { Group, Modal, Stack } from '@mantine/core';
import { AppAlert, AppBadge, AppButton, AppText } from '@giving-day/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  getGetCityPastDistributionDaysStatsQueryKey,
  getGetDistributionDayDashboardQueryKey,
  getGetDistributionDayQueryKey,
  getListDistributionDaysQueryKey,
  useCloseDistributionDay,
} from '../api/generated/api';
import { useLanguage } from '../i18n/use-language';
import {
  closeDayErrorKind,
  formatClosedAt,
  isCloseableDayStatus,
  isClosedDayStatus,
} from './close-distribution-day';

export function CloseDistributionDayControls({
  cityId,
  dayId,
  status,
  closedAt,
}: {
  cityId: string;
  dayId: string;
  status: string;
  closedAt: string | null;
}): JSX.Element | null {
  const { t } = useTranslation('admin');
  const { language } = useLanguage();
  const queryClient = useQueryClient();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const closeable = isCloseableDayStatus(status);
  const closed = isClosedDayStatus(status);

  const closeMutation = useCloseDistributionDay({
    mutation: {
      onSuccess: (updated) => {
        queryClient.setQueryData(
          getGetDistributionDayQueryKey(cityId, dayId),
          updated
        );
        void queryClient.invalidateQueries({
          queryKey: getGetDistributionDayQueryKey(cityId, dayId),
        });
        void queryClient.invalidateQueries({
          queryKey: getGetDistributionDayDashboardQueryKey(cityId, dayId),
        });
        void queryClient.invalidateQueries({
          queryKey: getListDistributionDaysQueryKey(cityId),
        });
        void queryClient.invalidateQueries({
          queryKey: getGetCityPastDistributionDaysStatsQueryKey(cityId),
        });
        setConfirmOpen(false);
      },
    },
  });

  if (!closeable && !closed) {
    return null;
  }

  const errorKind =
    closeMutation.isError && closeMutation.error !== null
      ? closeDayErrorKind(closeMutation.error)
      : null;
  const errorMessage =
    errorKind === 'already_closed'
      ? t('close_day_already_closed')
      : errorKind === 'cannot_close'
        ? t('close_day_cannot_close')
        : errorKind === 'generic'
          ? t('close_day_error')
          : null;

  const closeConfirmModal = (): void => {
    if (closeMutation.isPending) {
      return;
    }
    setConfirmOpen(false);
  };

  return (
    <Stack gap="sm" data-testid="close-day-controls">
      {closed ? (
        <Group gap="sm" wrap="wrap">
          <AppBadge
            color="gray"
            variant="light"
            data-testid="day-closed-badge"
            aria-label={t('close_day_closed_badge')}
          >
            {t('close_day_closed_badge')}
          </AppBadge>
          {closedAt !== null ? (
            <AppText
              c="dimmed"
              size="sm"
              data-testid="day-closed-at"
              aria-label={t('close_day_closed_at', {
                when: formatClosedAt(closedAt, language),
              })}
            >
              {t('close_day_closed_at', {
                when: formatClosedAt(closedAt, language),
              })}
            </AppText>
          ) : null}
        </Group>
      ) : (
        <AppButton
          color="red"
          variant="light"
          data-testid="close-day-button"
          aria-label={t('close_day_button')}
          onClick={() => {
            closeMutation.reset();
            setConfirmOpen(true);
          }}
        >
          {t('close_day_button')}
        </AppButton>
      )}

      {errorMessage !== null && !confirmOpen ? (
        <AppAlert color="red" data-testid="close-day-error">
          {errorMessage}
        </AppAlert>
      ) : null}

      <Modal
        opened={confirmOpen}
        onClose={closeConfirmModal}
        title={t('close_day_confirm_title')}
        data-testid="close-day-confirm-modal"
        transitionProps={{ duration: 0 }}
        closeOnClickOutside={!closeMutation.isPending}
        closeOnEscape={!closeMutation.isPending}
      >
        <Stack gap="sm">
          <AppText data-testid="close-day-confirm-body">
            {t('close_day_confirm_body')}
          </AppText>
          {errorMessage !== null ? (
            <AppAlert color="red" data-testid="close-day-confirm-error">
              {errorMessage}
            </AppAlert>
          ) : null}
          <Group justify="flex-end" gap="sm">
            <AppButton
              variant="light"
              data-testid="close-day-cancel"
              disabled={closeMutation.isPending}
              onClick={closeConfirmModal}
            >
              {t('close_day_cancel')}
            </AppButton>
            <AppButton
              color="red"
              data-testid="close-day-confirm"
              loading={closeMutation.isPending}
              aria-label={t('close_day_confirm')}
              onClick={() => {
                closeMutation.mutate({ cityId, dayId });
              }}
            >
              {closeMutation.isPending
                ? t('close_day_closing')
                : t('close_day_confirm')}
            </AppButton>
          </Group>
        </Stack>
      </Modal>
    </Stack>
  );
}
