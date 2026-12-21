import { describe, expect, it } from 'vitest';
import {
  coordinatorDeliveryRivkah,
  coordinatorDeliveryUnassigned,
} from '../test/distribution-day-fixtures';
import { buildElderCoverageRows, personDisplayName } from './elder-coverage';

describe('buildElderCoverageRows', () => {
  it('joins Holon deliveries with volunteer confirmation status', () => {
    const rows = buildElderCoverageRows(
      [coordinatorDeliveryRivkah, coordinatorDeliveryUnassigned],
      [
        {
          volunteerId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
          firstName: 'Yonatan',
          lastName: 'Bar',
          responseStatus: 'confirmed',
          cancelReason: null,
          respondedAt: '2026-10-29T10:00:00.000Z',
        },
        {
          volunteerId: '99999999-9999-4999-8999-999999999999',
          firstName: 'Dana',
          lastName: 'Levi',
          responseStatus: 'no_response',
          cancelReason: null,
          respondedAt: null,
        },
      ]
    );

    expect(rows).toEqual([
      {
        deliveryId: coordinatorDeliveryRivkah.id,
        elderId: coordinatorDeliveryRivkah.elder.id,
        elderName: 'Rivkah Levi',
        volunteerId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
        volunteerFirstName: 'Yonatan',
        volunteerLastName: 'Bar',
        confirmation: 'confirmed',
        deliveryStatus: 'assigned',
      },
      {
        deliveryId: coordinatorDeliveryUnassigned.id,
        elderId: coordinatorDeliveryUnassigned.elder.id,
        elderName: 'Yosef Abraham',
        volunteerId: null,
        volunteerFirstName: null,
        volunteerLastName: null,
        confirmation: 'none',
        deliveryStatus: 'unassigned',
      },
    ]);
  });

  it('treats an assigned volunteer without a participation row as pending', () => {
    const rows = buildElderCoverageRows(
      [
        {
          ...coordinatorDeliveryRivkah,
          status: 'picked',
        },
      ],
      []
    );

    expect(rows[0]?.confirmation).toBe('no_response');
    expect(rows[0]?.deliveryStatus).toBe('picked');
  });

  it('marks declined assignees from participation cancel reasons separately', () => {
    const rows = buildElderCoverageRows(
      [coordinatorDeliveryRivkah],
      [
        {
          volunteerId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
          firstName: 'Yonatan',
          lastName: 'Bar',
          responseStatus: 'declined',
          cancelReason: 'Family event in Holon',
          respondedAt: '2026-10-29T11:00:00.000Z',
        },
      ]
    );

    expect(rows[0]?.confirmation).toBe('declined');
  });
});

describe('personDisplayName', () => {
  it('joins names and falls back when empty', () => {
    expect(personDisplayName('Yonatan', 'Bar', 'Volunteer')).toBe(
      'Yonatan Bar'
    );
    expect(personDisplayName(null, null, 'Volunteer')).toBe('Volunteer');
    expect(personDisplayName('Dana', null, 'Volunteer')).toBe('Dana');
  });
});
