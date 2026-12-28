import { describe, expect, it } from 'vitest';
import { ApiError } from '../api/mutator';
import type { CityCoordinatorDto } from '../api/generated/api';
import {
  coordinatorErrorKeyFromUnknown,
  emptyAddCoordinatorEmailFormValues,
  isCoordinatorErrorKey,
  parseAddCoordinatorEmailForm,
  removeCoordinatorFromList,
} from './city-coordinators';

const NOA: CityCoordinatorDto = {
  membershipId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  userId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  firstName: 'Noa',
  lastName: 'Levi',
  email: 'noa.levi@example.test',
  phone: '+972502222222',
  status: 'active',
  createdAt: '2026-10-01T09:00:00.000Z',
  approvedAt: '2026-10-01T09:05:00.000Z',
};

const DANA: CityCoordinatorDto = {
  membershipId: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  userId: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
  firstName: 'Dana',
  lastName: 'Mizrahi',
  email: 'dana.mizrahi@example.test',
  phone: '+972503333333',
  status: 'active',
  createdAt: '2026-10-02T09:00:00.000Z',
  approvedAt: '2026-10-02T09:05:00.000Z',
};

describe('city-coordinators helpers', () => {
  it('parses a Holon coordinator email and rejects empty or invalid input', () => {
    expect(emptyAddCoordinatorEmailFormValues()).toEqual({ email: '' });
    expect(
      parseAddCoordinatorEmailForm({ email: '  dana.mizrahi@example.test  ' })
    ).toEqual({
      success: true,
      email: 'dana.mizrahi@example.test',
    });
    expect(parseAddCoordinatorEmailForm({ email: '' })).toEqual({
      success: false,
      error: 'required',
    });
    expect(parseAddCoordinatorEmailForm({ email: 'not-an-email' })).toEqual({
      success: false,
      error: 'invalid_email',
    });
  });

  it('maps last-coordinator and known API codes', () => {
    expect(isCoordinatorErrorKey('cities.last_coordinator')).toBe(true);
    expect(isCoordinatorErrorKey('cities.not_found')).toBe(false);
    expect(
      coordinatorErrorKeyFromUnknown(
        new ApiError(400, 'cities.last_coordinator', 'cities.last_coordinator')
      )
    ).toBe('cities.last_coordinator');
    expect(
      coordinatorErrorKeyFromUnknown(
        new ApiError(
          409,
          'cities.already_coordinator',
          'cities.already_coordinator'
        )
      )
    ).toBe('cities.already_coordinator');
    expect(
      coordinatorErrorKeyFromUnknown(
        new ApiError(404, 'cities.user_not_found', 'cities.user_not_found')
      )
    ).toBe('cities.user_not_found');
    expect(
      coordinatorErrorKeyFromUnknown(new ApiError(500, 'HTTP 500', null))
    ).toBe('coordinator_unexpected_error');
  });

  it('removes a coordinator from the Holon list by user id', () => {
    expect(removeCoordinatorFromList([NOA, DANA], DANA.userId)).toEqual([NOA]);
    expect(removeCoordinatorFromList([NOA], 'missing')).toEqual([NOA]);
  });
});
