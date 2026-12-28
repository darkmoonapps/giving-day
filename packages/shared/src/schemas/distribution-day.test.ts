import { describe, expect, it } from 'vitest';
import {
  dateOnlySchema,
  distributionDayCoordinatorSchema,
  distributionDayVolunteerSchema,
  openDistributionDaySchema,
  updateDistributionDaySchema,
} from './distribution-day';

describe('distribution-day schemas', () => {
  const volunteerDay = {
    id: '33333333-3333-4333-8333-333333333333',
    cityId: '11111111-1111-4111-8111-111111111111',
    date: '2026-11-15',
    startTime: '09:00:00',
    endTime: '14:00:00',
    notesForVolunteers: 'Bring a folding cart',
    addOns: ['holiday honey'],
    status: 'published' as const,
    publishedAt: '2026-10-28T09:00:00.000Z',
    closedAt: null,
  };

  it('accepts a volunteer-visible open day without internal notes', () => {
    expect(distributionDayVolunteerSchema.parse(volunteerDay)).toEqual(
      volunteerDay
    );
    expect(
      distributionDayVolunteerSchema.parse({
        ...volunteerDay,
        internalNotes: 'do not leak',
        createdById: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      })
    ).toEqual(volunteerDay);
  });

  it('accepts coordinator fields on the coordinator schema', () => {
    const coordinatorDay = {
      ...volunteerDay,
      internalNotes: 'Need extra rice bags',
      createdById: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    };

    expect(distributionDayCoordinatorSchema.parse(coordinatorDay)).toEqual(
      coordinatorDay
    );
  });

  it('requires a calendar date to open a day', () => {
    expect(dateOnlySchema.safeParse('2026-11-15').success).toBe(true);
    expect(dateOnlySchema.safeParse('2026-13-01').success).toBe(false);
    expect(dateOnlySchema.safeParse('2026-11-15T09:00:00.000Z').success).toBe(
      false
    );
    expect(openDistributionDaySchema.parse({ date: '2026-11-15' })).toEqual({
      date: '2026-11-15',
    });
  });

  it('rejects a time window that does not end after it starts', () => {
    const parsed = openDistributionDaySchema.safeParse({
      date: '2026-11-15',
      startTime: '14:00',
      endTime: '09:00',
    });
    expect(parsed.success).toBe(false);
    if (parsed.success) {
      return;
    }
    expect(
      parsed.error.issues.some((issue) => issue.path[0] === 'endTime')
    ).toBe(true);
  });

  it('accepts an optional Holon time window and volunteer notes', () => {
    expect(
      openDistributionDaySchema.parse({
        date: '2026-11-15',
        startTime: '09:00',
        endTime: '14:00',
        notesForVolunteers: 'Bring a folding cart',
        internalNotes: 'Need extra rice bags',
        addOns: ['holiday honey'],
      })
    ).toEqual({
      date: '2026-11-15',
      startTime: '09:00',
      endTime: '14:00',
      notesForVolunteers: 'Bring a folding cart',
      internalNotes: 'Need extra rice bags',
      addOns: ['holiday honey'],
    });
  });

  it('accepts a partial update of hours and volunteer notes', () => {
    expect(
      updateDistributionDaySchema.parse({
        startTime: '08:00',
        endTime: '13:00',
        notesForVolunteers: 'Pick up an additional blanket/package',
      })
    ).toEqual({
      startTime: '08:00',
      endTime: '13:00',
      notesForVolunteers: 'Pick up an additional blanket/package',
    });
    expect(
      updateDistributionDaySchema.parse({ notesForVolunteers: null })
    ).toEqual({ notesForVolunteers: null });
    expect(updateDistributionDaySchema.safeParse({}).success).toBe(false);
  });

  it('accepts a partial update of internal notes and add-ons', () => {
    expect(
      updateDistributionDaySchema.parse({
        internalNotes: 'Need extra rice bags',
        addOns: ['holiday honey'],
      })
    ).toEqual({
      internalNotes: 'Need extra rice bags',
      addOns: ['holiday honey'],
    });
    expect(updateDistributionDaySchema.parse({ internalNotes: null })).toEqual({
      internalNotes: null,
    });
    expect(updateDistributionDaySchema.parse({ addOns: [] })).toEqual({
      addOns: [],
    });
  });
});
