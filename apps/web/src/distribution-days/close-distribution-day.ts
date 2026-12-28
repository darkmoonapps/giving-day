import { DistributionDayResponseDtoStatus } from '../api/generated/api';
import { ApiError } from '../api/mutator';

/** Matches API `CLOSEABLE_STATUSES` for POST .../close. */
const CLOSEABLE_STATUSES = new Set<DistributionDayResponseDtoStatus>([
  DistributionDayResponseDtoStatus.published,
  DistributionDayResponseDtoStatus.in_progress,
]);

export function isCloseableDayStatus(
  status: DistributionDayResponseDtoStatus
): boolean {
  return CLOSEABLE_STATUSES.has(status);
}

export function isClosedDayStatus(
  status: DistributionDayResponseDtoStatus
): boolean {
  return status === DistributionDayResponseDtoStatus.closed;
}

export function formatClosedAt(iso: string, language: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }

  return new Intl.DateTimeFormat(language === 'he' ? 'he-IL' : 'en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export type CloseDayErrorKind = 'already_closed' | 'cannot_close' | 'generic';

export function closeDayErrorKind(error: unknown): CloseDayErrorKind {
  if (!(error instanceof ApiError) || error.code === null) {
    return 'generic';
  }

  if (error.code === 'distribution_days.already_closed') {
    return 'already_closed';
  }

  if (error.code === 'distribution_days.cannot_close') {
    return 'cannot_close';
  }

  return 'generic';
}
