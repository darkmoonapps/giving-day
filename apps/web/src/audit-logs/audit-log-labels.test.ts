import { afterEach, describe, expect, it } from 'vitest';
import { i18n } from '../i18n';
import {
  AUDIT_ACTION_LABEL_KEYS,
  AUDIT_ENTITY_LABEL_KEYS,
  auditActionLabel,
  auditEntityLabel,
} from './audit-log-labels';

describe('audit log labels', () => {
  afterEach(async () => {
    await i18n.changeLanguage('he');
  });

  it('maps elder.view_pii and elder in Hebrew and English', async () => {
    expect(AUDIT_ACTION_LABEL_KEYS['elder.view_pii']).toBe(
      'audit_action_elder_view_pii'
    );
    expect(AUDIT_ENTITY_LABEL_KEYS.elder).toBe('audit_entity_elder');

    await i18n.changeLanguage('he');
    const tHe = i18n.getFixedT('he', 'admin');
    expect(auditActionLabel('elder.view_pii', tHe)).toBe('צפייה בפרטי מבוגר');
    expect(auditEntityLabel('elder', tHe)).toBe('מבוגר');

    await i18n.changeLanguage('en');
    const tEn = i18n.getFixedT('en', 'admin');
    expect(auditActionLabel('elder.view_pii', tEn)).toBe('View elder details');
    expect(auditEntityLabel('elder', tEn)).toBe('Elder');
  });
});
