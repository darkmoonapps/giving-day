import { NOTES_FOR_VOLUNTEERS_MAX_LENGTH } from '@giving-day/shared';
import { describe, expect, it } from 'vitest';
import { openDay } from '../test/distribution-day-fixtures';
import {
  dayToFormValues,
  isEditableDayStatus,
  parseDayDetailsForm,
} from './day-details-form';

describe('isEditableDayStatus', () => {
  it('allows draft, published, and in-progress days', () => {
    expect(isEditableDayStatus('draft')).toBe(true);
    expect(isEditableDayStatus('published')).toBe(true);
    expect(isEditableDayStatus('in_progress')).toBe(true);
    expect(isEditableDayStatus('closed')).toBe(false);
    expect(isEditableDayStatus('cancelled')).toBe(false);
  });
});

describe('dayToFormValues', () => {
  it('maps Holon day hours, notes, and add-ons into form strings', () => {
    expect(dayToFormValues(openDay)).toEqual({
      startTime: '09:00',
      endTime: '14:00',
      notesForVolunteers: 'Bring a folding cart',
      internalNotes: 'Need extra rice bags',
      addOns: 'holiday honey',
    });
  });
});

describe('parseDayDetailsForm', () => {
  it('accepts Holon hours, notes, and add-ons', () => {
    const result = parseDayDetailsForm({
      startTime: '08:00',
      endTime: '13:00',
      notesForVolunteers: 'Pick up an additional blanket/package',
      internalNotes: 'Order more water bottles',
      addOns: 'holiday honey, extra oil',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({
        startTime: '08:00',
        endTime: '13:00',
        notesForVolunteers: 'Pick up an additional blanket/package',
        internalNotes: 'Order more water bottles',
        addOns: ['holiday honey', 'extra oil'],
      });
    }
  });

  it('clears blank volunteer and internal notes', () => {
    const result = parseDayDetailsForm({
      startTime: '09:00',
      endTime: '14:00',
      notesForVolunteers: '   ',
      internalNotes: '   ',
      addOns: '',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.notesForVolunteers).toBeNull();
      expect(result.data.internalNotes).toBeNull();
      expect(result.data.addOns).toEqual([]);
    }
  });

  it('rejects a reversed time range', () => {
    const result = parseDayDetailsForm({
      startTime: '14:00',
      endTime: '09:00',
      notesForVolunteers: '',
      internalNotes: '',
      addOns: '',
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors.endTime).toBe('invalid_time_range');
    }
  });

  it('rejects an empty start time', () => {
    const result = parseDayDetailsForm({
      startTime: '',
      endTime: '14:00',
      notesForVolunteers: '',
      internalNotes: '',
      addOns: '',
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors.startTime).toBe('invalid_time');
    }
  });

  it('rejects a volunteer note longer than the max length', () => {
    const result = parseDayDetailsForm({
      startTime: '09:00',
      endTime: '14:00',
      notesForVolunteers: 'x'.repeat(NOTES_FOR_VOLUNTEERS_MAX_LENGTH + 1),
      internalNotes: '',
      addOns: '',
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors.notesForVolunteers).toBe('too_long');
    }
  });

  it('rejects an internal note longer than the max length', () => {
    const result = parseDayDetailsForm({
      startTime: '09:00',
      endTime: '14:00',
      notesForVolunteers: '',
      internalNotes: 'x'.repeat(NOTES_FOR_VOLUNTEERS_MAX_LENGTH + 1),
      addOns: '',
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors.internalNotes).toBe('too_long');
    }
  });

  it('rejects an add-on item longer than 200 characters', () => {
    const result = parseDayDetailsForm({
      startTime: '09:00',
      endTime: '14:00',
      notesForVolunteers: '',
      internalNotes: '',
      addOns: 'x'.repeat(201),
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors.addOns).toBe('too_long');
    }
  });
});
