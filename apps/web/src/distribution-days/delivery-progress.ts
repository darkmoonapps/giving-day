import type { DashboardDeliveryCountsDto } from '../api/generated/api';

export interface DeliveryProgressCounts {
  totalActive: number;
  picked: number;
  finalized: number;
}

/**
 * Active deliveries exclude cancelled rows. Pickup progress counts packages that
 * have left the center (picked + final outcomes). Finalized counts delivered and
 * not-delivered packages.
 */
export function deliveryProgressFromCounts(
  deliveries: DashboardDeliveryCountsDto
): DeliveryProgressCounts {
  const totalActive =
    deliveries.unassigned +
    deliveries.assigned +
    deliveries.picked +
    deliveries.delivered +
    deliveries.notDelivered;
  const picked =
    deliveries.picked + deliveries.delivered + deliveries.notDelivered;
  const finalized = deliveries.delivered + deliveries.notDelivered;

  return { totalActive, picked, finalized };
}

export function progressPercent(count: number, total: number): number {
  if (total <= 0) {
    return 0;
  }
  return Math.min(100, Math.round((count / total) * 100));
}
