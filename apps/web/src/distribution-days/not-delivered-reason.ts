import type { DeliveryResponseDtoNotDeliveredReason } from '../api/generated/api';

export type NotDeliveredReasonI18nKey =
  | 'not_delivered_reason_not_home'
  | 'not_delivered_reason_refused'
  | 'not_delivered_reason_wrong_address'
  | 'not_delivered_reason_hospitalized'
  | 'not_delivered_reason_deceased'
  | 'not_delivered_reason_other';

const REASON_I18N_KEYS = {
  not_home: 'not_delivered_reason_not_home',
  refused: 'not_delivered_reason_refused',
  wrong_address: 'not_delivered_reason_wrong_address',
  hospitalized: 'not_delivered_reason_hospitalized',
  deceased: 'not_delivered_reason_deceased',
  other: 'not_delivered_reason_other',
} as const satisfies Record<
  Exclude<DeliveryResponseDtoNotDeliveredReason, null>,
  NotDeliveredReasonI18nKey
>;

export function notDeliveredReasonI18nKey(
  reason: DeliveryResponseDtoNotDeliveredReason
): NotDeliveredReasonI18nKey | null {
  if (reason === null) {
    return null;
  }
  return REASON_I18N_KEYS[reason];
}
