import { AppText } from '@giving-day/ui';
import { Stack, Table } from '@mantine/core';
import type { NotificationLogEntry } from '@giving-day/shared';
import { useTranslation } from 'react-i18next';
import { useLanguage } from '../i18n/use-language';
import {
  formatNotificationSentAt,
  notificationRecipientName,
  notificationStatusLabel,
  notificationTemplateLabel,
} from './notification-log-labels';

export function CoordinatorNotificationLogTable({
  entries,
}: {
  entries: readonly NotificationLogEntry[];
}): JSX.Element {
  const { language } = useLanguage();
  const { t } = useTranslation('admin');
  const unnamed = t('unnamed_volunteer');

  return (
    <Table.ScrollContainer minWidth={860}>
      <Table striped highlightOnHover data-testid="notification-log-table">
        <Table.Thead>
          <Table.Tr>
            <Table.Th>{t('notification_log_column_sent_at')}</Table.Th>
            <Table.Th>{t('notification_log_column_recipient')}</Table.Th>
            <Table.Th>{t('notification_log_column_template')}</Table.Th>
            <Table.Th>{t('notification_log_column_status')}</Table.Th>
            <Table.Th>{t('notification_log_column_day')}</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {entries.map((entry) => {
            const showError =
              entry.status === 'failed' &&
              entry.error !== null &&
              entry.error.length > 0;

            return (
              <Table.Tr
                key={entry.id}
                data-testid={`notification-log-row-${entry.id}`}
              >
                <Table.Td data-testid={`notification-log-sent-at-${entry.id}`}>
                  {formatNotificationSentAt(entry.sentAt, language)}
                </Table.Td>
                <Table.Td
                  data-testid={`notification-log-recipient-${entry.id}`}
                >
                  {notificationRecipientName(
                    entry.recipient.firstName,
                    entry.recipient.lastName,
                    unnamed
                  )}
                </Table.Td>
                <Table.Td data-testid={`notification-log-template-${entry.id}`}>
                  {notificationTemplateLabel(entry.templateKey, t)}
                </Table.Td>
                <Table.Td data-testid={`notification-log-status-${entry.id}`}>
                  <Stack gap={2}>
                    <AppText size="sm">
                      {notificationStatusLabel(entry.status, t)}
                    </AppText>
                    {showError ? (
                      <AppText
                        size="xs"
                        c="dimmed"
                        data-testid={`notification-log-error-${entry.id}`}
                      >
                        {entry.error}
                      </AppText>
                    ) : null}
                  </Stack>
                </Table.Td>
                <Table.Td data-testid={`notification-log-day-${entry.id}`}>
                  {entry.dayId === null ? (
                    <AppText c="dimmed" size="sm">
                      {t('notification_log_day_none')}
                    </AppText>
                  ) : (
                    <AppText size="sm" ff="monospace">
                      {entry.dayId}
                    </AppText>
                  )}
                </Table.Td>
              </Table.Tr>
            );
          })}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  );
}
