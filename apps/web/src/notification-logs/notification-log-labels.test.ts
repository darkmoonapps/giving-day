import { describe, expect, it } from 'vitest';
import { i18n } from '../i18n';
import {
  formatNotificationSentAt,
  notificationRecipientName,
  notificationStatusLabel,
  notificationTemplateLabel,
} from './notification-log-labels';

describe('notificationRecipientName', () => {
  it('joins first and last name for Holon fake data', () => {
    expect(notificationRecipientName('Yonatan', 'Bar', 'Volunteer')).toBe(
      'Yonatan Bar'
    );
  });

  it('falls back when names are missing', () => {
    expect(notificationRecipientName(null, null, 'Volunteer')).toBe(
      'Volunteer'
    );
    expect(notificationRecipientName('  ', '', 'Volunteer')).toBe('Volunteer');
  });
});

describe('notification template and status labels', () => {
  it('resolves Hebrew labels', async () => {
    await i18n.changeLanguage('he');
    const t = i18n.getFixedT('he', 'admin');
    expect(notificationTemplateLabel('confirm_reminder', t)).toBe(
      'תזכורת לאישור'
    );
    expect(notificationStatusLabel('sent', t)).toBe('נשלח');
    expect(notificationStatusLabel('failed', t)).toBe('נכשל');
  });

  it('resolves English labels', async () => {
    await i18n.changeLanguage('en');
    const t = i18n.getFixedT('en', 'admin');
    expect(notificationTemplateLabel('day_invite', t)).toBe(
      'Distribution day invite'
    );
    expect(notificationStatusLabel('clicked', t)).toBe('Clicked');
  });
});

describe('formatNotificationSentAt', () => {
  it('formats a valid ISO timestamp', () => {
    const formatted = formatNotificationSentAt(
      '2026-11-13T10:00:00.000Z',
      'en'
    );
    expect(formatted.length).toBeGreaterThan(0);
    expect(formatted).not.toBe('2026-11-13T10:00:00.000Z');
  });

  it('returns the raw value for invalid dates', () => {
    expect(formatNotificationSentAt('not-a-date', 'he')).toBe('not-a-date');
  });
});
