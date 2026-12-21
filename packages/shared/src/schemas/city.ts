import { z } from 'zod';

export const cityRoleSchema = z.enum(['coordinator', 'volunteer']);

export const membershipStatusSchema = z.enum([
  'pending',
  'active',
  'paused',
  'removed',
]);

export const localeSchema = z.enum(['he', 'en']);

export const timeOfDaySchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/, 'validation.invalid_time');

export const CITY_DEFAULT_THEME = 'wisteria-mint';
export const GIVING_DAY_THEME_ATTRIBUTE = 'data-giving-day-theme';
export const DEFAULT_CITY_TIMEZONE = 'Asia/Jerusalem';
export const DEFAULT_CITY_CENTER_ADDRESS = '-';
export const DEFAULT_CITY_CENTER_LAT = 0;
export const DEFAULT_CITY_CENTER_LNG = 0;
export const CITY_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const CITY_SLUG_MAX_LENGTH = 64;
export const CITY_NAME_MAX_LENGTH = 200;
export const CITY_TIMEZONE_MAX_LENGTH = 100;

export function isIanaTimeZone(value: string): boolean {
  try {
    Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export const citySlugSchema = z
  .string()
  .trim()
  .transform((value) => value.toLowerCase())
  .pipe(
    z
      .string()
      .min(2, 'required')
      .max(CITY_SLUG_MAX_LENGTH, 'slug_too_long')
      .regex(CITY_SLUG_PATTERN, 'invalid_slug')
  );

export const cityNameSchema = z
  .string()
  .trim()
  .min(1, 'required')
  .max(CITY_NAME_MAX_LENGTH, 'required');

export const cityTimezoneSchema = z
  .string()
  .trim()
  .min(1)
  .max(CITY_TIMEZONE_MAX_LENGTH)
  .refine(isIanaTimeZone, 'invalid_timezone');

export const createCitySchema = z.object({
  slug: citySlugSchema,
  nameHe: cityNameSchema,
  nameEn: cityNameSchema,
  timezone: cityTimezoneSchema.optional(),
});

export const citySchema = z.object({
  id: z.string().uuid(),
  slug: z.string().min(1),
  nameHe: z.string().min(1),
  nameEn: z.string().min(1),
  timezone: z.string().min(1),
  isActive: z.boolean(),
});

export const citySettingsExtraSchema = z.record(z.string(), z.unknown());

export function isAbsoluteHttpsUrl(value: string): boolean {
  return /^https:\/\/[^/\s]+(\/.*)?$/i.test(value);
}

export const httpsUrlSchema = z
  .string()
  .refine(isAbsoluteHttpsUrl, 'validation.https_url_required');

export const citySettingsSchema = z.object({
  cityId: z.string().uuid(),
  centerAddress: z.string().min(1),
  centerLat: z.number(),
  centerLng: z.number(),
  defaultStartTime: timeOfDaySchema,
  defaultEndTime: timeOfDaySchema,
  confirmReminderAfterHours: z.number().int().min(0),
  unpickedPushMinutesBeforeEnd: z.number().int().min(0),
  missingFinalStatusWaitHours: z.number().int().min(0),
  defaultLocale: localeSchema,
  defaultTheme: z.string().min(1),
  orgName: z.string().nullable(),
  logoUrl: httpsUrlSchema.nullable(),
  extra: citySettingsExtraSchema,
});

export const updateCitySettingsSchema = citySettingsSchema
  .omit({ cityId: true })
  .partial();

export const cityJoinLinkStatusSchema = z.object({
  role: cityRoleSchema,
  active: z.boolean(),
  createdAt: z.string().datetime().nullable(),
  usedCount: z.number().int().min(0),
});

export const cityJoinLinksResponseSchema = z.object({
  links: z.array(cityJoinLinkStatusSchema),
});

export const cityJoinLinkCreatedSchema = z.object({
  role: cityRoleSchema,
  token: z.string().min(1),
  url: z.string().url(),
  createdAt: z.string().datetime(),
  usedCount: z.number().int().min(0),
});

export const cityCoordinatorSchema = z.object({
  membershipId: z.string().uuid(),
  userId: z.string().uuid(),
  firstName: z.string().nullable(),
  lastName: z.string().nullable(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  status: membershipStatusSchema,
  createdAt: z.string().datetime(),
  approvedAt: z.string().datetime().nullable(),
});

export const cityCoordinatorsResponseSchema = z.object({
  coordinators: z.array(cityCoordinatorSchema),
});

export const addCityCoordinatorSchema = z
  .object({
    userId: z.string().uuid().optional(),
    email: z.string().email().optional(),
  })
  .refine((value) => Boolean(value.userId || value.email), {
    message: 'cities.user_id_or_email_required',
  });

export const redeemJoinLinkRequestSchema = z.object({
  token: z.string().trim().min(1).max(128),
});

export const joinLinkPreviewSchema = z.object({
  cityId: z.string().uuid(),
  citySlug: z.string().min(1),
  cityNameHe: z.string().min(1),
  cityNameEn: z.string().min(1),
  role: cityRoleSchema,
});

export const redeemJoinLinkResultSchema = z.enum([
  'pending',
  'already_pending',
  'already_active',
  'rejected',
]);

export const redeemedCityMembershipSchema = z.object({
  membershipId: z.string().uuid(),
  cityId: z.string().uuid(),
  citySlug: z.string().min(1),
  cityNameHe: z.string().min(1),
  cityNameEn: z.string().min(1),
  role: cityRoleSchema,
  status: membershipStatusSchema,
});

export const redeemJoinLinkResponseSchema = z.object({
  result: redeemJoinLinkResultSchema,
  membership: redeemedCityMembershipSchema,
});

export const cityMembershipRecordSchema = z.object({
  membershipId: z.string().uuid(),
  userId: z.string().uuid(),
  firstName: z.string().nullable(),
  lastName: z.string().nullable(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  role: cityRoleSchema,
  status: membershipStatusSchema,
  createdAt: z.string().datetime(),
  approvedAt: z.string().datetime().nullable(),
});

export const cityPendingMembershipsResponseSchema = z.object({
  memberships: z.array(cityMembershipRecordSchema),
});

export const VOLUNTEER_SEARCH_MAX_LENGTH = 100;
export const HOME_AREA_MAX_LENGTH = 100;
export const COORDINATOR_NOTES_MAX_LENGTH = 2000;

function emptyStringToNull(value: unknown): unknown {
  if (typeof value === 'string' && value.trim().length === 0) {
    return null;
  }
  return value;
}

const optionalNullableHomeAreaSchema = z.preprocess(
  emptyStringToNull,
  z.string().trim().min(1).max(HOME_AREA_MAX_LENGTH).nullable().optional()
);

const optionalNullableCoordinatorNotesSchema = z.preprocess(
  emptyStringToNull,
  z
    .string()
    .trim()
    .min(1)
    .max(COORDINATOR_NOTES_MAX_LENGTH)
    .nullable()
    .optional()
);

export const volunteerDayResponseStatusSchema = z.enum([
  'confirmed',
  'declined',
  'no_response',
]);

export const listCityVolunteersQuerySchema = z
  .object({
    status: membershipStatusSchema.exclude(['removed']).optional(),
    search: z
      .string()
      .trim()
      .max(VOLUNTEER_SEARCH_MAX_LENGTH)
      .optional()
      .transform((value) =>
        value === undefined || value.length === 0 ? undefined : value
      ),
    dayId: z.string().uuid().optional(),
    dayResponse: volunteerDayResponseStatusSchema.optional(),
  })
  .superRefine((value, ctx) => {
    if (value.dayResponse !== undefined && value.dayId === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'cities.day_id_required_for_day_response',
        path: ['dayId'],
      });
    }
  });

export const updateCityVolunteerProfileSchema = z
  .object({
    homeArea: optionalNullableHomeAreaSchema,
    coordinatorNotes: optionalNullableCoordinatorNotesSchema,
  })
  .refine(
    (value) =>
      value.homeArea !== undefined || value.coordinatorNotes !== undefined,
    { message: 'cities.volunteer_profile_empty' }
  );

export const cityVolunteerListItemSchema = cityMembershipRecordSchema.extend({
  homeArea: z.string().nullable(),
  coordinatorNotes: z.string().nullable(),
  dayResponseStatus: volunteerDayResponseStatusSchema.nullable(),
  cancelReason: z.string().nullable(),
});

export const cityVolunteersResponseSchema = z.object({
  volunteers: z.array(cityVolunteerListItemSchema),
});

export type CitySlug = z.infer<typeof citySlugSchema>;
export type CityTimezone = z.infer<typeof cityTimezoneSchema>;
export type CreateCity = z.infer<typeof createCitySchema>;
export type City = z.infer<typeof citySchema>;
export type CityRole = z.infer<typeof cityRoleSchema>;
export type MembershipStatus = z.infer<typeof membershipStatusSchema>;
export type Locale = z.infer<typeof localeSchema>;
export type CitySettings = z.infer<typeof citySettingsSchema>;
export type UpdateCitySettings = z.infer<typeof updateCitySettingsSchema>;
export type CityJoinLinkStatus = z.infer<typeof cityJoinLinkStatusSchema>;
export type CityJoinLinksResponse = z.infer<typeof cityJoinLinksResponseSchema>;
export type CityJoinLinkCreated = z.infer<typeof cityJoinLinkCreatedSchema>;
export type CityCoordinator = z.infer<typeof cityCoordinatorSchema>;
export type CityCoordinatorsResponse = z.infer<
  typeof cityCoordinatorsResponseSchema
>;
export type AddCityCoordinator = z.infer<typeof addCityCoordinatorSchema>;
export type RedeemJoinLinkRequest = z.infer<typeof redeemJoinLinkRequestSchema>;
export type JoinLinkPreview = z.infer<typeof joinLinkPreviewSchema>;
export type RedeemJoinLinkResult = z.infer<typeof redeemJoinLinkResultSchema>;
export type RedeemedCityMembership = z.infer<
  typeof redeemedCityMembershipSchema
>;
export type RedeemJoinLinkResponse = z.infer<
  typeof redeemJoinLinkResponseSchema
>;
export type CityMembershipRecord = z.infer<typeof cityMembershipRecordSchema>;
export type CityPendingMembershipsResponse = z.infer<
  typeof cityPendingMembershipsResponseSchema
>;
export type VolunteerDayResponseStatus = z.infer<
  typeof volunteerDayResponseStatusSchema
>;
export type ListCityVolunteersQuery = z.infer<
  typeof listCityVolunteersQuerySchema
>;
export type UpdateCityVolunteerProfile = z.infer<
  typeof updateCityVolunteerProfileSchema
>;
export type CityVolunteerListItem = z.infer<typeof cityVolunteerListItemSchema>;
export type CityVolunteersResponse = z.infer<
  typeof cityVolunteersResponseSchema
>;
export type HttpsUrl = z.infer<typeof httpsUrlSchema>;
