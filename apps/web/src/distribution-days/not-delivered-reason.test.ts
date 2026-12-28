import { describe, expect, it } from 'vitest';
import { notDeliveredReasonI18nKey } from './not-delivered-reason';

describe('notDeliveredReasonI18nKey', () => {
  it('maps each known reason to an admin i18n key', () => {
    expect(notDeliveredReasonI18nKey('not_home')).toBe(
      'not_delivered_reason_not_home'
    );
    expect(notDeliveredReasonI18nKey('refused')).toBe(
      'not_delivered_reason_refused'
    );
    expect(notDeliveredReasonI18nKey('wrong_address')).toBe(
      'not_delivered_reason_wrong_address'
    );
    expect(notDeliveredReasonI18nKey('hospitalized')).toBe(
      'not_delivered_reason_hospitalized'
    );
    expect(notDeliveredReasonI18nKey('deceased')).toBe(
      'not_delivered_reason_deceased'
    );
    expect(notDeliveredReasonI18nKey('other')).toBe(
      'not_delivered_reason_other'
    );
  });

  it('returns null when no reason is present', () => {
    expect(notDeliveredReasonI18nKey(null)).toBeNull();
  });
});
