import { Stack } from '@mantine/core';
import { AppText } from '@giving-day/ui';
import { useTranslation } from 'react-i18next';

function hasText(value: string | null | undefined): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

/**
 * Read-only coordinator view of day internal notes and add-ons from GET day.
 * Each block is omitted when empty. Never render this for volunteers.
 */
export function CoordinatorDayMeta({
  internalNotes,
  addOns,
}: {
  internalNotes?: string | null;
  addOns: string[];
}): JSX.Element | null {
  const { t } = useTranslation('admin');
  const showNotes = hasText(internalNotes);
  const showAddOns = addOns.length > 0;

  if (!showNotes && !showAddOns) {
    return null;
  }

  return (
    <Stack gap="sm" data-testid="coordinator-day-meta">
      {showNotes ? (
        <div data-testid="dashboard-internal-notes">
          <AppText fw={600}>{t('create_day_internal_notes')}</AppText>
          <AppText mt="xs">{internalNotes.trim()}</AppText>
        </div>
      ) : null}
      {showAddOns ? (
        <div data-testid="dashboard-add-ons">
          <AppText fw={600}>{t('create_day_add_ons')}</AppText>
          <AppText mt="xs">{addOns.join(', ')}</AppText>
        </div>
      ) : null}
    </Stack>
  );
}
