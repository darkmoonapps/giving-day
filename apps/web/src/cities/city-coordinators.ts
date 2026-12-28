import { addCityCoordinatorSchema } from '@giving-day/shared';
import type { TFunction } from 'i18next';
import type { CityCoordinatorDto } from '../api/generated/api';
import { ApiError } from '../api/mutator';

export const COORDINATOR_ERROR_KEYS = [
  'cities.last_coordinator',
  'cities.already_coordinator',
  'cities.user_not_found',
  'cities.user_id_or_email_required',
] as const;

export type CoordinatorErrorKey = (typeof COORDINATOR_ERROR_KEYS)[number];

const FORM_ERROR_KEYS = ['required', 'invalid_email'] as const;

export type AddCoordinatorValidationKey = (typeof FORM_ERROR_KEYS)[number];

export interface AddCoordinatorEmailFormValues {
  email: string;
}

export type ParseAddCoordinatorEmailResult =
  | { success: true; email: string }
  | { success: false; error: AddCoordinatorValidationKey };

export function isAddCoordinatorValidationKey(
  value: string
): value is AddCoordinatorValidationKey {
  return (FORM_ERROR_KEYS as readonly string[]).includes(value);
}

export function isCoordinatorErrorKey(
  value: string
): value is CoordinatorErrorKey {
  return (COORDINATOR_ERROR_KEYS as readonly string[]).includes(value);
}

export function emptyAddCoordinatorEmailFormValues(): AddCoordinatorEmailFormValues {
  return { email: '' };
}

export function parseAddCoordinatorEmailForm(
  values: AddCoordinatorEmailFormValues
): ParseAddCoordinatorEmailResult {
  const email = values.email.trim();
  if (email.length === 0) {
    return { success: false, error: 'required' };
  }

  const parsed = addCityCoordinatorSchema.safeParse({ email });
  if (!parsed.success || parsed.data.email === undefined) {
    return { success: false, error: 'invalid_email' };
  }

  return { success: true, email: parsed.data.email };
}

export function coordinatorErrorKeyFromUnknown(
  error: unknown
): CoordinatorErrorKey | 'coordinator_unexpected_error' {
  if (error instanceof ApiError && error.code !== null) {
    if (isCoordinatorErrorKey(error.code)) {
      return error.code;
    }
  }

  return 'coordinator_unexpected_error';
}

const COORDINATOR_ERROR_MESSAGE_KEYS = {
  'cities.last_coordinator': 'coordinators_last_error',
  'cities.already_coordinator': 'coordinators_already_error',
  'cities.user_not_found': 'coordinators_user_not_found',
  'cities.user_id_or_email_required': 'coordinators_email_required',
  coordinator_unexpected_error: 'coordinators_unexpected_error',
} as const;

export function coordinatorErrorMessage(
  t: TFunction<'admin'>,
  error: unknown
): string {
  const key = coordinatorErrorKeyFromUnknown(error);
  return t(COORDINATOR_ERROR_MESSAGE_KEYS[key]);
}

export function removeCoordinatorFromList(
  coordinators: CityCoordinatorDto[],
  userId: string
): CityCoordinatorDto[] {
  return coordinators.filter((coordinator) => coordinator.userId !== userId);
}
