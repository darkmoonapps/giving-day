import { describe, expect, it, vi } from 'vitest';
import type { MessageEvent } from '@nestjs/common';
import { DistributionDayEventsService } from './distribution-day-events.service';

const DAY_ID = '33333333-3333-4333-8333-333333333333';
const CITY_ID = '11111111-1111-4111-8111-111111111111';

describe('DistributionDayEventsService', () => {
  it('does not throw when publishing with no subscribers', () => {
    const service = new DistributionDayEventsService();
    expect(() => {
      service.publish('volunteer-confirmed', {
        dayId: DAY_ID,
        cityId: CITY_ID,
      });
    }).not.toThrow();
  });

  it('flushes a connected comment then delivers typed MessageEvents', async () => {
    const service = new DistributionDayEventsService();
    const received: MessageEvent[] = [];

    const subscription = service.stream(DAY_ID).subscribe((event) => {
      received.push(event);
    });

    await vi.waitFor(() => {
      expect(received[0]).toMatchObject({ comment: 'connected' });
    });

    service.publish('volunteer-declined', {
      dayId: DAY_ID,
      cityId: CITY_ID,
    });

    await vi.waitFor(() => {
      expect(received.length).toBeGreaterThanOrEqual(2);
    });

    const event = received[1];
    expect(event?.type).toBe('volunteer-declined');
    expect(event?.data).toMatchObject({
      type: 'volunteer-declined',
      dayId: DAY_ID,
      cityId: CITY_ID,
    });
    expect(typeof (event?.data as { at: string }).at).toBe('string');
    subscription.unsubscribe();
  });

  it('isolates streams by day id', async () => {
    const service = new DistributionDayEventsService();
    const otherDay = '44444444-4444-4444-8444-444444444444';
    const received: string[] = [];

    const subscription = service.stream(DAY_ID).subscribe((event) => {
      if (typeof event.type === 'string') {
        received.push(event.type);
      }
    });

    service.publish('delivery-assigned', {
      dayId: otherDay,
      cityId: CITY_ID,
    });
    service.publish('elder-unassigned', {
      dayId: DAY_ID,
      cityId: CITY_ID,
    });

    await vi.waitFor(() => {
      expect(received).toEqual(['elder-unassigned']);
    });

    subscription.unsubscribe();
  });
});
