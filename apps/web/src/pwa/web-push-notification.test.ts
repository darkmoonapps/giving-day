import { describe, expect, it } from 'vitest';
import {
  PWA_APP_NAME,
  PWA_NOTIFICATION_ICON_PATH,
  parseWebPushPayload,
  resolveNotificationClickPath,
  resolveNotificationDisplay,
} from './web-push-notification';

const CITY_A_ID = '11111111-1111-4111-8111-111111111111';
const DAY_ID = '33333333-3333-4333-8333-333333333333';

describe('parseWebPushPayload', () => {
  it('reads title, body, and string data from an API-shaped payload', () => {
    expect(
      parseWebPushPayload({
        title: 'האם תוכלו לחלק ב-15.11.2026?',
        body: 'יום הנתינה בחולון',
        data: {
          cityId: CITY_A_ID,
          dayId: DAY_ID,
          date: '2026-11-15',
        },
      })
    ).toEqual({
      title: 'האם תוכלו לחלק ב-15.11.2026?',
      body: 'יום הנתינה בחולון',
      data: {
        cityId: CITY_A_ID,
        dayId: DAY_ID,
        date: '2026-11-15',
      },
    });
  });

  it('drops non-string data values and fills missing title or body', () => {
    expect(
      parseWebPushPayload({
        title: 'Reminder',
        data: {
          cityId: CITY_A_ID,
          count: 2,
          nested: { ok: true },
        },
      })
    ).toEqual({
      title: 'Reminder',
      body: '',
      data: { cityId: CITY_A_ID },
    });
  });

  it('returns empty fields for null or non-object payloads', () => {
    expect(parseWebPushPayload(null)).toEqual({
      title: '',
      body: '',
      data: {},
    });
    expect(parseWebPushPayload('not-json-object')).toEqual({
      title: '',
      body: '',
      data: {},
    });
  });
});

describe('resolveNotificationDisplay', () => {
  it('keeps a non-empty title and attaches the PWA icon as icon/badge', () => {
    expect(
      resolveNotificationDisplay({
        title: 'Reminder',
        body: 'יום הנתינה בחולון',
        data: { cityId: CITY_A_ID },
      })
    ).toEqual({
      title: 'Reminder',
      options: {
        body: 'יום הנתינה בחולון',
        data: { cityId: CITY_A_ID },
        icon: PWA_NOTIFICATION_ICON_PATH,
        badge: PWA_NOTIFICATION_ICON_PATH,
      },
    });
  });

  it('falls back to the PWA app name when title is empty or whitespace', () => {
    expect(
      resolveNotificationDisplay({
        title: '',
        body: 'Body only',
        data: {},
      })
    ).toEqual({
      title: PWA_APP_NAME,
      options: {
        body: 'Body only',
        data: {},
        icon: PWA_NOTIFICATION_ICON_PATH,
        badge: PWA_NOTIFICATION_ICON_PATH,
      },
    });

    expect(
      resolveNotificationDisplay({
        title: '   ',
        body: '',
        data: {},
      }).title
    ).toBe(PWA_APP_NAME);
  });
});

describe('resolveNotificationClickPath', () => {
  it('opens the volunteer day page when cityId and dayId are present', () => {
    expect(
      resolveNotificationClickPath({
        cityId: CITY_A_ID,
        dayId: DAY_ID,
        date: '2026-11-15',
      })
    ).toBe(`/cities/${CITY_A_ID}/days/${DAY_ID}`);
  });

  it('opens home when dayId is missing (e.g. membership_approved)', () => {
    expect(
      resolveNotificationClickPath({
        cityId: CITY_A_ID,
        membershipId: '55555555-5555-4555-8555-555555555555',
        templateKey: 'membership_approved',
      })
    ).toBe('/');
  });

  it('opens home when data is missing or incomplete', () => {
    expect(resolveNotificationClickPath(undefined)).toBe('/');
    expect(resolveNotificationClickPath({})).toBe('/');
    expect(resolveNotificationClickPath({ cityId: CITY_A_ID })).toBe('/');
    expect(resolveNotificationClickPath({ dayId: DAY_ID })).toBe('/');
    expect(resolveNotificationClickPath({ cityId: '', dayId: DAY_ID })).toBe(
      '/'
    );
  });
});
