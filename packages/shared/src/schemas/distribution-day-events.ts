import { z } from 'zod';

/**
 * Live Server-Sent Event types for the coordinator distribution-day dashboard
 * (ADR 0005). Payloads stay thin (ids only) so the client refreshes aggregates
 * over REST.
 */
export const distributionDayLiveEventTypeSchema = z.enum([
  'volunteer-confirmed',
  'volunteer-declined',
  'volunteer-cancelled',
  'elder-unassigned',
  'delivery-assigned',
  'delivery-status-changed',
]);

export const distributionDayLiveEventSchema = z.object({
  type: distributionDayLiveEventTypeSchema,
  dayId: z.string().uuid(),
  cityId: z.string().uuid(),
  at: z.string().datetime(),
});

export type DistributionDayLiveEventType = z.infer<
  typeof distributionDayLiveEventTypeSchema
>;
export type DistributionDayLiveEvent = z.infer<
  typeof distributionDayLiveEventSchema
>;
