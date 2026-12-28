import { describe, expect, it } from 'vitest';
import { ApiError } from '../api/mutator';
import {
  closeDayErrorKind,
  formatClosedAt,
  isCloseableDayStatus,
  isClosedDayStatus,
} from './close-distribution-day';

describe('close-distribution-day helpers', () => {
  it('matches API CLOSEABLE_STATUSES', () => {
    expect(isCloseableDayStatus('published')).toBe(true);
    expect(isCloseableDayStatus('in_progress')).toBe(true);
    expect(isCloseableDayStatus('draft')).toBe(false);
    expect(isCloseableDayStatus('closed')).toBe(false);
    expect(isCloseableDayStatus('cancelled')).toBe(false);
  });

  it('detects closed status', () => {
    expect(isClosedDayStatus('closed')).toBe(true);
    expect(isClosedDayStatus('published')).toBe(false);
  });

  it('formats closedAt for Hebrew and English locales', () => {
    const iso = '2026-11-15T14:05:00.000Z';
    expect(formatClosedAt(iso, 'en')).toMatch(/15/);
    expect(formatClosedAt(iso, 'he')).toMatch(/15/);
    expect(formatClosedAt('not-a-date', 'en')).toBe('not-a-date');
  });

  it('maps API error codes for close feedback', () => {
    expect(
      closeDayErrorKind(
        new ApiError(
          409,
          'distribution_days.already_closed',
          'distribution_days.already_closed'
        )
      )
    ).toBe('already_closed');
    expect(
      closeDayErrorKind(
        new ApiError(
          400,
          'distribution_days.cannot_close',
          'distribution_days.cannot_close'
        )
      )
    ).toBe('cannot_close');
    expect(closeDayErrorKind(new ApiError(500, 'HTTP 500', null))).toBe(
      'generic'
    );
    expect(closeDayErrorKind(new Error('boom'))).toBe('generic');
  });
});
