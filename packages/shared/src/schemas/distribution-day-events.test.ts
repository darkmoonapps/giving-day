import { describe, expect, it } from 'vitest';
import {
  distributionDayLiveEventSchema,
  distributionDayLiveEventTypeSchema,
} from './distribution-day-events';

describe('distributionDayLiveEventSchema', () => {
  it('accepts ADR dashboard live event payloads', () => {
    const parsed = distributionDayLiveEventSchema.parse({
      type: 'volunteer-confirmed',
      dayId: '33333333-3333-4333-8333-333333333333',
      cityId: '11111111-1111-4111-8111-111111111111',
      at: '2026-10-29T10:00:00.000Z',
    });

    expect(parsed.type).toBe('volunteer-confirmed');
  });

  it('lists the event types the dashboard listens for', () => {
    expect(distributionDayLiveEventTypeSchema.options).toEqual([
      'volunteer-confirmed',
      'volunteer-declined',
      'volunteer-cancelled',
      'elder-unassigned',
      'delivery-assigned',
      'delivery-status-changed',
    ]);
  });
});
