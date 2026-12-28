import { describe, expect, it } from 'vitest';
import {
  deliveryProgressFromCounts,
  progressPercent,
} from './delivery-progress';

describe('deliveryProgressFromCounts', () => {
  it('sums active deliveries and cumulative pickup/finalized counts', () => {
    expect(
      deliveryProgressFromCounts({
        unassigned: 1,
        assigned: 2,
        picked: 1,
        delivered: 3,
        notDelivered: 1,
        cancelled: 4,
      })
    ).toEqual({
      totalActive: 8,
      picked: 5,
      finalized: 4,
    });
  });

  it('returns zeros when every count is zero', () => {
    expect(
      deliveryProgressFromCounts({
        unassigned: 0,
        assigned: 0,
        picked: 0,
        delivered: 0,
        notDelivered: 0,
        cancelled: 0,
      })
    ).toEqual({
      totalActive: 0,
      picked: 0,
      finalized: 0,
    });
  });
});

describe('progressPercent', () => {
  it('rounds percentages and clamps to 100', () => {
    expect(progressPercent(1, 3)).toBe(33);
    expect(progressPercent(3, 3)).toBe(100);
    expect(progressPercent(5, 3)).toBe(100);
  });

  it('returns 0 when total is zero', () => {
    expect(progressPercent(0, 0)).toBe(0);
    expect(progressPercent(2, 0)).toBe(0);
  });
});
