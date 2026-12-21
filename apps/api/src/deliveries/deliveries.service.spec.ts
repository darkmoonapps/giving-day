import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AbilityFactory } from '../abilities/ability.factory';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { DistributionDayEventsService } from '../events/distribution-day-events.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  CITY_A_ID,
  CITY_B_ID,
  COORDINATOR_A_ID,
  coordinatorA,
  coordinatorB,
  superAdmin,
  VOLUNTEER_A_ID,
  VOLUNTEER_B_ID,
  volunteerA,
} from '../test/fake-users';
import { DeliveriesService } from './deliveries.service';

const DAY_ID = '33333333-3333-4333-8333-333333333333';
const ELDER_RIVKAH_ID = '12121212-1212-4121-8121-121212121212';
const ELDER_YOSEF_ID = '13131313-1313-4131-8131-131313131313';
const MATCH_PERM_ID = '14141414-1414-4141-8141-141414141414';
const MATCH_ONETIME_ID = '15151515-1515-4151-8151-151515151515';
const DELIVERY_RIVKAH_ID = '16161616-1616-4161-8161-161616161616';
const DELIVERY_YOSEF_ID = '17171717-1717-4171-8171-171717171717';

describe('DeliveriesService', () => {
  let service: DeliveriesService;

  const publishedDay = {
    id: DAY_ID,
    createdAt: new Date('2026-10-28T09:00:00.000Z'),
    updatedAt: new Date('2026-10-28T09:00:00.000Z'),
    cityId: CITY_A_ID,
    date: new Date('2026-11-15T00:00:00.000Z'),
    startTime: new Date(Date.UTC(1970, 0, 1, 9, 0, 0)),
    endTime: new Date(Date.UTC(1970, 0, 1, 14, 0, 0)),
    notesForVolunteers: 'Bring a folding cart',
    internalNotes: 'Need extra rice bags',
    addOns: ['holiday honey'],
    status: 'published' as const,
    publishedAt: new Date('2026-10-28T09:00:00.000Z'),
    closedAt: null,
    createdById: COORDINATOR_A_ID,
  };

  const tamarContact = {
    name: 'Tamar Levi',
    relation: 'child' as const,
    phone: '+972506666666',
    isPrimary: true,
  };

  const rivkahElder = {
    id: ELDER_RIVKAH_ID,
    fullName: 'Rivkah Levi',
    street: '12 Example St',
    houseNumber: '12',
    entrance: 'B',
    floor: '3',
    apartment: '7',
    addressNotes: 'Knock loudly',
    notes: 'Entrance is around the back',
    contacts: [tamarContact],
  };

  const yosefElder = {
    id: ELDER_YOSEF_ID,
    fullName: 'Yosef Abraham',
    street: '4 Park Ave',
    houseNumber: '4',
    entrance: null,
    floor: null,
    apartment: null,
    addressNotes: null,
    notes: null,
    contacts: [],
  };

  const assignedRivkah = {
    id: DELIVERY_RIVKAH_ID,
    createdAt: new Date('2026-10-28T09:00:00.000Z'),
    updatedAt: new Date('2026-10-28T09:00:00.000Z'),
    cityId: CITY_A_ID,
    dayId: DAY_ID,
    elderId: ELDER_RIVKAH_ID,
    volunteerId: VOLUNTEER_A_ID,
    matchId: MATCH_PERM_ID,
    status: 'assigned' as const,
    notDeliveredReason: null,
    note: null,
    routeOrder: null,
    assignedAt: new Date('2026-10-28T09:00:00.000Z'),
    pickedAt: null,
    finalAt: null,
    resolution: null,
    resolvedById: null,
    elder: rivkahElder,
    volunteer: {
      id: VOLUNTEER_A_ID,
      firstName: 'Yonatan',
      lastName: 'Bar',
    },
  };

  const unassignedYosef = {
    ...assignedRivkah,
    id: DELIVERY_YOSEF_ID,
    elderId: ELDER_YOSEF_ID,
    volunteerId: null,
    matchId: MATCH_ONETIME_ID,
    status: 'unassigned' as const,
    assignedAt: null,
    elder: yosefElder,
    volunteer: null,
  };

  const mockPrisma = {
    city: { findUnique: vi.fn() },
    distributionDay: { findFirst: vi.fn() },
    elder: { findMany: vi.fn() },
    match: { findMany: vi.fn() },
    delivery: {
      createMany: vi.fn(),
      findMany: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    deliveryEvent: {
      createMany: vi.fn(),
      create: vi.fn(),
    },
    dayParticipation: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
    },
    cityMembership: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
    },
    user: {
      findUnique: vi.fn(),
    },
    $transaction: vi.fn(),
  };

  const mockNotifications = {
    notifyUser: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    mockPrisma.city.findUnique.mockResolvedValue({
      id: CITY_A_ID,
      archivedAt: null,
      nameHe: 'חולון',
      nameEn: 'Holon',
      settings: { centerAddress: '10 Warehouse Rd, Holon' },
    });
    mockPrisma.distributionDay.findFirst.mockResolvedValue(publishedDay);
    mockPrisma.elder.findMany.mockResolvedValue([]);
    mockPrisma.match.findMany.mockResolvedValue([]);
    mockPrisma.delivery.createMany.mockResolvedValue({ count: 0 });
    mockPrisma.delivery.findMany.mockResolvedValue([]);
    mockPrisma.delivery.findFirst.mockResolvedValue(null);
    mockPrisma.delivery.updateMany.mockResolvedValue({ count: 0 });
    mockPrisma.deliveryEvent.createMany.mockResolvedValue({ count: 0 });
    mockPrisma.deliveryEvent.create.mockResolvedValue({});
    mockPrisma.dayParticipation.findUnique.mockResolvedValue(null);
    mockPrisma.dayParticipation.findFirst.mockResolvedValue(null);
    mockPrisma.dayParticipation.findMany.mockResolvedValue([]);
    mockPrisma.cityMembership.findMany.mockResolvedValue([]);
    mockPrisma.cityMembership.findUnique.mockResolvedValue(null);
    mockPrisma.user.findUnique.mockResolvedValue({ locale: 'en' });
    mockPrisma.$transaction.mockImplementation(
      async (callback: (tx: typeof mockPrisma) => Promise<unknown>) =>
        callback(mockPrisma)
    );
    mockNotifications.notifyUser.mockResolvedValue('sent');

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DeliveriesService,
        AbilityFactory,
        { provide: PrismaService, useValue: mockPrisma },
        {
          provide: AuditLogsService,
          useValue: { record: vi.fn().mockResolvedValue(undefined) },
        },
        {
          provide: DistributionDayEventsService,
          useValue: { publish: vi.fn() },
        },
        {
          provide: NotificationsService,
          useValue: mockNotifications,
        },
      ],
    }).compile();

    service = module.get(DeliveriesService);
  });

  describe('prefillFromPermanentMatches', () => {
    it('creates assigned deliveries from current permanent matches', async () => {
      mockPrisma.elder.findMany.mockResolvedValue([{ id: ELDER_RIVKAH_ID }]);
      mockPrisma.match.findMany.mockResolvedValue([
        {
          id: MATCH_PERM_ID,
          elderId: ELDER_RIVKAH_ID,
          volunteerId: VOLUNTEER_A_ID,
        },
      ]);
      mockPrisma.delivery.findMany
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([
          {
            id: DELIVERY_RIVKAH_ID,
            volunteerId: VOLUNTEER_A_ID,
            status: 'assigned',
            _count: { events: 0 },
          },
        ]);

      const count = await service.prefillFromPermanentMatches(
        mockPrisma as never,
        {
          cityId: CITY_A_ID,
          dayId: DAY_ID,
          actorId: COORDINATOR_A_ID,
        }
      );

      expect(mockPrisma.elder.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            cityId: CITY_A_ID,
            status: 'active',
            archivedAt: null,
          },
        })
      );
      expect(mockPrisma.match.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            cityId: CITY_A_ID,
            type: 'permanent',
            endsAt: null,
            elder: expect.objectContaining({
              status: 'active',
              archivedAt: null,
            }),
          }),
        })
      );
      expect(mockPrisma.delivery.createMany).toHaveBeenCalledWith({
        data: [
          expect.objectContaining({
            cityId: CITY_A_ID,
            dayId: DAY_ID,
            elderId: ELDER_RIVKAH_ID,
            volunteerId: VOLUNTEER_A_ID,
            matchId: MATCH_PERM_ID,
            status: 'assigned',
          }),
        ],
        skipDuplicates: true,
      });
      expect(mockPrisma.deliveryEvent.createMany).toHaveBeenCalled();
      expect(count).toBe(1);
    });

    it('creates unassigned rows for active elders without a permanent match', async () => {
      mockPrisma.elder.findMany.mockResolvedValue([
        { id: ELDER_RIVKAH_ID },
        { id: ELDER_YOSEF_ID },
      ]);
      mockPrisma.match.findMany.mockResolvedValue([
        {
          id: MATCH_PERM_ID,
          elderId: ELDER_RIVKAH_ID,
          volunteerId: VOLUNTEER_A_ID,
        },
      ]);
      mockPrisma.delivery.findMany
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([
          {
            id: DELIVERY_RIVKAH_ID,
            volunteerId: VOLUNTEER_A_ID,
            status: 'assigned',
            _count: { events: 0 },
          },
          {
            id: DELIVERY_YOSEF_ID,
            volunteerId: null,
            status: 'unassigned',
            _count: { events: 0 },
          },
        ]);

      const count = await service.prefillFromPermanentMatches(
        mockPrisma as never,
        {
          cityId: CITY_A_ID,
          dayId: DAY_ID,
          actorId: COORDINATOR_A_ID,
        }
      );

      expect(mockPrisma.delivery.createMany).toHaveBeenCalledWith({
        data: expect.arrayContaining([
          expect.objectContaining({
            elderId: ELDER_RIVKAH_ID,
            volunteerId: VOLUNTEER_A_ID,
            matchId: MATCH_PERM_ID,
            status: 'assigned',
          }),
          expect.objectContaining({
            elderId: ELDER_YOSEF_ID,
            volunteerId: null,
            matchId: null,
            status: 'unassigned',
            assignedAt: null,
          }),
        ]),
        skipDuplicates: true,
      });
      expect(count).toBe(2);
    });

    it('ignores archived and non-active elders when prefilling deliveries', async () => {
      mockPrisma.elder.findMany.mockResolvedValue([]);
      mockPrisma.match.findMany.mockResolvedValue([]);

      const count = await service.prefillFromPermanentMatches(
        mockPrisma as never,
        {
          cityId: CITY_A_ID,
          dayId: DAY_ID,
          actorId: COORDINATOR_A_ID,
        }
      );

      expect(mockPrisma.elder.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            cityId: CITY_A_ID,
            status: 'active',
            archivedAt: null,
          },
        })
      );
      expect(mockPrisma.match.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            elder: {
              cityId: CITY_A_ID,
              status: 'active',
              archivedAt: null,
            },
          }),
        })
      );
      expect(count).toBe(0);
      expect(mockPrisma.delivery.createMany).not.toHaveBeenCalled();
    });

    it('skips insert when every active elder already has a row for the day', async () => {
      mockPrisma.elder.findMany.mockResolvedValue([
        { id: ELDER_RIVKAH_ID },
        { id: ELDER_YOSEF_ID },
      ]);
      mockPrisma.match.findMany.mockResolvedValue([
        {
          id: MATCH_PERM_ID,
          elderId: ELDER_RIVKAH_ID,
          volunteerId: VOLUNTEER_A_ID,
        },
      ]);
      mockPrisma.delivery.findMany.mockResolvedValue([
        { elderId: ELDER_RIVKAH_ID },
        { elderId: ELDER_YOSEF_ID },
      ]);

      const count = await service.prefillFromPermanentMatches(
        mockPrisma as never,
        {
          cityId: CITY_A_ID,
          dayId: DAY_ID,
          actorId: COORDINATOR_A_ID,
        }
      );

      expect(count).toBe(0);
      expect(mockPrisma.delivery.createMany).not.toHaveBeenCalled();
      expect(mockPrisma.deliveryEvent.createMany).not.toHaveBeenCalled();
    });

    it('does not write a second event when a concurrent prefill already inserted the row', async () => {
      mockPrisma.elder.findMany.mockResolvedValue([{ id: ELDER_YOSEF_ID }]);
      mockPrisma.match.findMany.mockResolvedValue([]);
      mockPrisma.delivery.findMany
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([
          {
            id: DELIVERY_YOSEF_ID,
            volunteerId: null,
            status: 'unassigned',
            _count: { events: 1 },
          },
        ]);

      const count = await service.prefillFromPermanentMatches(
        mockPrisma as never,
        {
          cityId: CITY_A_ID,
          dayId: DAY_ID,
          actorId: COORDINATOR_A_ID,
        }
      );

      expect(mockPrisma.delivery.createMany).toHaveBeenCalledWith(
        expect.objectContaining({ skipDuplicates: true })
      );
      expect(count).toBe(0);
      expect(mockPrisma.deliveryEvent.createMany).not.toHaveBeenCalled();
    });
  });

  describe('list', () => {
    it('returns every delivery and only confirmed volunteers as assignable', async () => {
      mockPrisma.delivery.findMany.mockResolvedValue([
        assignedRivkah,
        unassignedYosef,
      ]);
      mockPrisma.dayParticipation.findMany.mockResolvedValue([
        {
          volunteer: {
            id: VOLUNTEER_A_ID,
            firstName: 'Yonatan',
            lastName: 'Bar',
          },
        },
      ]);

      const result = await service.list(CITY_A_ID, DAY_ID, coordinatorA());

      expect(mockPrisma.dayParticipation.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            cityId: CITY_A_ID,
            dayId: DAY_ID,
            status: 'confirmed',
          }),
        })
      );
      expect(mockPrisma.cityMembership.findMany).not.toHaveBeenCalled();
      expect(result).toMatchObject({
        unassignedCount: 1,
        assignableVolunteers: [
          { id: VOLUNTEER_A_ID, firstName: 'Yonatan', lastName: 'Bar' },
        ],
      });
      expect(result.assignableVolunteers).toHaveLength(1);
      expect(result.deliveries[0]).toMatchObject({
        id: DELIVERY_YOSEF_ID,
        volunteerId: null,
        elder: { fullName: 'Yosef Abraham' },
        replacementSuggestions: [
          {
            id: VOLUNTEER_A_ID,
            firstName: 'Yonatan',
            lastName: 'Bar',
            homeArea: null,
          },
        ],
      });
      expect(result.deliveries[1]).toMatchObject({
        volunteerId: VOLUNTEER_A_ID,
        volunteer: { firstName: 'Yonatan' },
        replacementSuggestions: [],
      });
    });

    it('ranks replacement suggestions by volunteer home-area proximity', async () => {
      mockPrisma.delivery.findMany.mockResolvedValue([unassignedYosef]);
      mockPrisma.dayParticipation.findMany.mockResolvedValue([
        {
          volunteer: {
            id: VOLUNTEER_A_ID,
            firstName: 'Yonatan',
            lastName: 'Bar',
            memberships: [{ homeArea: 'Neve Erez' }],
          },
        },
        {
          volunteer: {
            id: VOLUNTEER_B_ID,
            firstName: 'Dana',
            lastName: 'Levi',
            memberships: [{ homeArea: 'Park' }],
          },
        },
      ]);

      const result = await service.list(CITY_A_ID, DAY_ID, coordinatorA());

      expect(result.deliveries[0]?.replacementSuggestions).toEqual([
        {
          id: VOLUNTEER_B_ID,
          firstName: 'Dana',
          lastName: 'Levi',
          homeArea: 'Park',
        },
        {
          id: VOLUNTEER_A_ID,
          firstName: 'Yonatan',
          lastName: 'Bar',
          homeArea: 'Neve Erez',
        },
      ]);
    });

    it('hides deliveries from a volunteer who has not confirmed', async () => {
      const result = await service.list(CITY_A_ID, DAY_ID, volunteerA());

      expect(result).toEqual({
        dayId: DAY_ID,
        cityId: CITY_A_ID,
        cityNameHe: 'חולון',
        cityNameEn: 'Holon',
        centerAddress: '10 Warehouse Rd, Holon',
        deliveries: [],
      });
      expect(result).not.toHaveProperty('assignableVolunteers');
      expect(mockPrisma.delivery.findMany).not.toHaveBeenCalled();
    });

    it('returns only own assigned deliveries after the volunteer confirms', async () => {
      mockPrisma.dayParticipation.findUnique.mockResolvedValue({
        id: '44444444-4444-4444-8444-444444444444',
        cityId: CITY_A_ID,
        dayId: DAY_ID,
        volunteerId: VOLUNTEER_A_ID,
        status: 'confirmed',
        respondedAt: new Date('2026-10-29T10:00:00.000Z'),
        cancelReason: null,
        finishedAt: null,
      });
      mockPrisma.delivery.findMany.mockResolvedValue([assignedRivkah]);

      const result = await service.list(CITY_A_ID, DAY_ID, volunteerA());

      expect(mockPrisma.delivery.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            cityId: CITY_A_ID,
            dayId: DAY_ID,
            volunteerId: VOLUNTEER_A_ID,
          }),
        })
      );
      expect(result.deliveries).toHaveLength(1);
      expect(result.deliveries[0]).toMatchObject({
        id: DELIVERY_RIVKAH_ID,
        elder: {
          fullName: 'Rivkah Levi',
          contacts: [tamarContact],
        },
      });
      expect(result.deliveries[0]).not.toHaveProperty('volunteerId');
      expect(result).toMatchObject({
        cityNameHe: 'חולון',
        cityNameEn: 'Holon',
        centerAddress: '10 Warehouse Rd, Holon',
      });
      expect(JSON.stringify(result)).not.toContain('buildingCode');
      expect(JSON.stringify(result)).toContain('+972506666666');
      expect(JSON.stringify(result)).not.toContain('+972502222222');
    });

    it('returns an empty center address when city settings omit one', async () => {
      mockPrisma.city.findUnique.mockResolvedValue({
        id: CITY_A_ID,
        archivedAt: null,
        nameHe: 'חולון',
        nameEn: 'Holon',
        settings: null,
      });
      mockPrisma.dayParticipation.findUnique.mockResolvedValue({
        id: '44444444-4444-4444-8444-444444444444',
        cityId: CITY_A_ID,
        dayId: DAY_ID,
        volunteerId: VOLUNTEER_A_ID,
        status: 'confirmed',
        respondedAt: new Date('2026-10-29T10:00:00.000Z'),
        cancelReason: null,
        finishedAt: null,
      });
      mockPrisma.delivery.findMany.mockResolvedValue([assignedRivkah]);

      const result = await service.list(CITY_A_ID, DAY_ID, volunteerA());

      expect(result.centerAddress).toBe('');
      expect(result.cityNameEn).toBe('Holon');
    });

    it('hides another city from a coordinator', async () => {
      await expect(
        service.list(CITY_A_ID, DAY_ID, coordinatorB())
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('assign', () => {
    it('lets a coordinator move a delivery to another volunteer', async () => {
      const reassigned = {
        ...assignedRivkah,
        volunteerId: VOLUNTEER_B_ID,
        volunteer: {
          id: VOLUNTEER_B_ID,
          firstName: 'Dana',
          lastName: 'Levi',
        },
      };
      mockPrisma.delivery.findFirst
        .mockResolvedValueOnce(assignedRivkah)
        .mockResolvedValueOnce(reassigned);
      mockPrisma.dayParticipation.findFirst.mockResolvedValue({
        volunteerId: VOLUNTEER_B_ID,
      });
      mockPrisma.delivery.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.assign(
        CITY_A_ID,
        DAY_ID,
        DELIVERY_RIVKAH_ID,
        { volunteerId: VOLUNTEER_B_ID },
        coordinatorA()
      );

      expect(result.volunteerId).toBe(VOLUNTEER_B_ID);
      expect(result.replacementSuggestions).toEqual([]);
      expect(mockPrisma.dayParticipation.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            cityId: CITY_A_ID,
            dayId: DAY_ID,
            volunteerId: VOLUNTEER_B_ID,
            status: 'confirmed',
          }),
        })
      );
      expect(mockPrisma.delivery.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: DELIVERY_RIVKAH_ID,
            status: { in: ['unassigned', 'assigned'] },
          }),
          data: expect.objectContaining({
            volunteerId: VOLUNTEER_B_ID,
            status: 'assigned',
          }),
        })
      );
      expect(mockPrisma.delivery.update).not.toHaveBeenCalled();
      expect(mockPrisma.deliveryEvent.create).toHaveBeenCalled();
      expect(mockNotifications.notifyUser).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: VOLUNTEER_B_ID,
          cityId: CITY_A_ID,
          locale: 'en',
          templateKey: 'reassigned',
          dayId: DAY_ID,
          deliveryId: DELIVERY_RIVKAH_ID,
          dedupeKey: `reassigned:${DELIVERY_RIVKAH_ID}:${VOLUNTEER_B_ID}`,
          vars: {
            date: '2026-11-15',
            elderName: 'Rivkah Levi',
          },
        })
      );
    });

    it('lets a coordinator unassign a delivery onto the needs-a-volunteer list', async () => {
      const unassigned = {
        ...assignedRivkah,
        volunteerId: null,
        status: 'unassigned' as const,
        assignedAt: null,
        volunteer: null,
      };
      mockPrisma.delivery.findFirst
        .mockResolvedValueOnce(assignedRivkah)
        .mockResolvedValueOnce(unassigned);
      mockPrisma.delivery.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.assign(
        CITY_A_ID,
        DAY_ID,
        DELIVERY_RIVKAH_ID,
        { volunteerId: null },
        coordinatorA()
      );

      expect(result.volunteerId).toBeNull();
      expect(result.status).toBe('unassigned');
      expect(result.replacementSuggestions).toEqual([]);
      expect(mockPrisma.dayParticipation.findFirst).not.toHaveBeenCalled();
      expect(mockPrisma.dayParticipation.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            cityId: CITY_A_ID,
            dayId: DAY_ID,
            status: 'confirmed',
          }),
        })
      );
      expect(mockNotifications.notifyUser).not.toHaveBeenCalled();
    });

    it('does not notify when the assigned volunteer did not change', async () => {
      mockPrisma.delivery.findFirst
        .mockResolvedValueOnce(assignedRivkah)
        .mockResolvedValueOnce(assignedRivkah);
      mockPrisma.dayParticipation.findFirst.mockResolvedValue({
        volunteerId: VOLUNTEER_A_ID,
      });
      mockPrisma.delivery.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.assign(
        CITY_A_ID,
        DAY_ID,
        DELIVERY_RIVKAH_ID,
        { volunteerId: VOLUNTEER_A_ID },
        coordinatorA()
      );

      expect(result.volunteerId).toBe(VOLUNTEER_A_ID);
      expect(mockNotifications.notifyUser).not.toHaveBeenCalled();
    });

    it('keeps the assignment when the reassigned push fails', async () => {
      const reassigned = {
        ...assignedRivkah,
        volunteerId: VOLUNTEER_B_ID,
        volunteer: {
          id: VOLUNTEER_B_ID,
          firstName: 'Dana',
          lastName: 'Levi',
        },
      };
      mockPrisma.delivery.findFirst
        .mockResolvedValueOnce(assignedRivkah)
        .mockResolvedValueOnce(reassigned);
      mockPrisma.dayParticipation.findFirst.mockResolvedValue({
        volunteerId: VOLUNTEER_B_ID,
      });
      mockPrisma.delivery.updateMany.mockResolvedValue({ count: 1 });
      mockNotifications.notifyUser.mockRejectedValue(
        new Error('push provider unavailable')
      );

      const result = await service.assign(
        CITY_A_ID,
        DAY_ID,
        DELIVERY_RIVKAH_ID,
        { volunteerId: VOLUNTEER_B_ID },
        coordinatorA()
      );

      expect(result.volunteerId).toBe(VOLUNTEER_B_ID);
      expect(mockPrisma.delivery.updateMany).toHaveBeenCalled();
      expect(mockNotifications.notifyUser).toHaveBeenCalled();
    });

    it('notifies when assigning an unassigned delivery to a volunteer', async () => {
      const assigned = {
        ...unassignedYosef,
        volunteerId: VOLUNTEER_B_ID,
        status: 'assigned' as const,
        assignedAt: new Date('2026-10-29T10:00:00.000Z'),
        volunteer: {
          id: VOLUNTEER_B_ID,
          firstName: 'Dana',
          lastName: 'Levi',
        },
      };
      mockPrisma.delivery.findFirst
        .mockResolvedValueOnce(unassignedYosef)
        .mockResolvedValueOnce(assigned);
      mockPrisma.dayParticipation.findFirst.mockResolvedValue({
        volunteerId: VOLUNTEER_B_ID,
      });
      mockPrisma.delivery.updateMany.mockResolvedValue({ count: 1 });
      mockPrisma.user.findUnique.mockResolvedValue({ locale: 'he' });

      const result = await service.assign(
        CITY_A_ID,
        DAY_ID,
        DELIVERY_YOSEF_ID,
        { volunteerId: VOLUNTEER_B_ID },
        coordinatorA()
      );

      expect(result.volunteerId).toBe(VOLUNTEER_B_ID);
      expect(mockNotifications.notifyUser).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: VOLUNTEER_B_ID,
          locale: 'he',
          templateKey: 'reassigned',
          deliveryId: DELIVERY_YOSEF_ID,
          dedupeKey: `reassigned:${DELIVERY_YOSEF_ID}:${VOLUNTEER_B_ID}`,
          vars: {
            date: '2026-11-15',
            elderName: 'Yosef Abraham',
          },
        })
      );
    });

    it('rejects assigning a non-volunteer', async () => {
      mockPrisma.delivery.findFirst.mockResolvedValue(unassignedYosef);

      await expect(
        service.assign(
          CITY_A_ID,
          DAY_ID,
          DELIVERY_YOSEF_ID,
          { volunteerId: COORDINATOR_A_ID },
          coordinatorA()
        )
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(mockPrisma.dayParticipation.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            cityId: CITY_A_ID,
            dayId: DAY_ID,
            volunteerId: COORDINATOR_A_ID,
            status: 'confirmed',
          }),
        })
      );
      expect(mockPrisma.delivery.updateMany).not.toHaveBeenCalled();
    });

    it('rejects assigning a volunteer who has not confirmed for the day', async () => {
      const callOrder: string[] = [];
      mockPrisma.delivery.findFirst.mockImplementation(async () => {
        callOrder.push('delivery');
        return unassignedYosef;
      });
      mockPrisma.dayParticipation.findFirst.mockImplementation(async () => {
        callOrder.push('participation');
        return null;
      });
      mockPrisma.delivery.updateMany.mockImplementation(async () => {
        callOrder.push('update');
        return { count: 1 };
      });

      await expect(
        service.assign(
          CITY_A_ID,
          DAY_ID,
          DELIVERY_YOSEF_ID,
          { volunteerId: VOLUNTEER_B_ID },
          coordinatorA()
        )
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(mockPrisma.$transaction).toHaveBeenCalled();
      expect(callOrder).toEqual(['delivery', 'participation']);
      expect(mockPrisma.delivery.updateMany).not.toHaveBeenCalled();
    });

    it('rejects assigning a volunteer who declined the day', async () => {
      mockPrisma.delivery.findFirst.mockResolvedValue(unassignedYosef);
      mockPrisma.dayParticipation.findFirst.mockResolvedValue(null);

      await expect(
        service.assign(
          CITY_A_ID,
          DAY_ID,
          DELIVERY_YOSEF_ID,
          { volunteerId: VOLUNTEER_B_ID },
          coordinatorA()
        )
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(mockPrisma.$transaction).toHaveBeenCalled();
      expect(mockPrisma.delivery.updateMany).not.toHaveBeenCalled();
    });

    it('rejects reassignment after pickup', async () => {
      mockPrisma.delivery.findFirst.mockResolvedValue({
        ...assignedRivkah,
        status: 'picked',
      });
      mockPrisma.dayParticipation.findFirst.mockResolvedValue({
        volunteerId: VOLUNTEER_B_ID,
      });
      mockPrisma.delivery.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.assign(
          CITY_A_ID,
          DAY_ID,
          DELIVERY_RIVKAH_ID,
          { volunteerId: VOLUNTEER_B_ID },
          coordinatorA()
        )
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(mockPrisma.delivery.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: { in: ['unassigned', 'assigned'] },
          }),
        })
      );
      expect(mockPrisma.deliveryEvent.create).not.toHaveBeenCalled();
    });

    it('does not overwrite a concurrent pickup inside the transaction', async () => {
      mockPrisma.delivery.findFirst.mockResolvedValue(assignedRivkah);
      mockPrisma.dayParticipation.findFirst.mockResolvedValue({
        volunteerId: VOLUNTEER_B_ID,
      });
      mockPrisma.delivery.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.assign(
          CITY_A_ID,
          DAY_ID,
          DELIVERY_RIVKAH_ID,
          { volunteerId: VOLUNTEER_B_ID },
          coordinatorA()
        )
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(mockPrisma.dayParticipation.findFirst).toHaveBeenCalled();
      expect(mockPrisma.delivery.updateMany).toHaveBeenCalled();
      expect(mockPrisma.delivery.update).not.toHaveBeenCalled();
      expect(mockPrisma.deliveryEvent.create).not.toHaveBeenCalled();
    });

    it('hides assign from a volunteer', async () => {
      await expect(
        service.assign(
          CITY_A_ID,
          DAY_ID,
          DELIVERY_RIVKAH_ID,
          { volunteerId: VOLUNTEER_B_ID },
          volunteerA()
        )
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('lets a super admin assign in any city', async () => {
      const assignedYosef = {
        ...unassignedYosef,
        volunteerId: VOLUNTEER_A_ID,
        status: 'assigned' as const,
        volunteer: assignedRivkah.volunteer,
      };
      mockPrisma.delivery.findFirst
        .mockResolvedValueOnce(unassignedYosef)
        .mockResolvedValueOnce(assignedYosef);
      mockPrisma.dayParticipation.findFirst.mockResolvedValue({
        volunteerId: VOLUNTEER_A_ID,
      });
      mockPrisma.delivery.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.assign(
        CITY_A_ID,
        DAY_ID,
        DELIVERY_YOSEF_ID,
        { volunteerId: VOLUNTEER_A_ID },
        superAdmin()
      );

      expect(result.volunteerId).toBe(VOLUNTEER_A_ID);
    });

    it('hides another city from a coordinator', async () => {
      await expect(
        service.assign(
          CITY_A_ID,
          DAY_ID,
          DELIVERY_RIVKAH_ID,
          { volunteerId: VOLUNTEER_B_ID },
          coordinatorB()
        )
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(CITY_B_ID).toHaveLength(36);
    });
  });

  describe('updateStatus', () => {
    const confirmedParticipation = {
      id: '44444444-4444-4444-8444-444444444444',
      cityId: CITY_A_ID,
      dayId: DAY_ID,
      volunteerId: VOLUNTEER_A_ID,
      status: 'confirmed' as const,
      respondedAt: new Date('2026-10-29T10:00:00.000Z'),
      cancelReason: null,
      finishedAt: null,
    };

    beforeEach(() => {
      mockPrisma.dayParticipation.findUnique.mockResolvedValue(
        confirmedParticipation
      );
    });

    it('lets a confirmed volunteer mark their assigned delivery picked', async () => {
      const picked = {
        ...assignedRivkah,
        status: 'picked' as const,
        pickedAt: new Date('2026-11-15T09:15:00.000Z'),
      };
      mockPrisma.delivery.findFirst
        .mockResolvedValueOnce(assignedRivkah)
        .mockResolvedValueOnce(picked);
      mockPrisma.delivery.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.updateStatus(
        CITY_A_ID,
        DAY_ID,
        DELIVERY_RIVKAH_ID,
        { status: 'picked' },
        volunteerA()
      );

      expect(result.status).toBe('picked');
      expect(result).not.toHaveProperty('volunteerId');
      expect(mockPrisma.delivery.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: DELIVERY_RIVKAH_ID,
            volunteerId: VOLUNTEER_A_ID,
            status: 'assigned',
          }),
          data: expect.objectContaining({
            status: 'picked',
            pickedAt: expect.any(Date),
          }),
        })
      );
      expect(mockPrisma.deliveryEvent.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            fromStatus: 'assigned',
            toStatus: 'picked',
            actorId: VOLUNTEER_A_ID,
          }),
        })
      );
    });

    it('lets a confirmed volunteer mark a picked delivery delivered', async () => {
      const picked = {
        ...assignedRivkah,
        status: 'picked' as const,
        pickedAt: new Date('2026-11-15T09:15:00.000Z'),
      };
      const delivered = {
        ...picked,
        status: 'delivered' as const,
        finalAt: new Date('2026-11-15T10:00:00.000Z'),
      };
      mockPrisma.delivery.findFirst
        .mockResolvedValueOnce(picked)
        .mockResolvedValueOnce(delivered);
      mockPrisma.delivery.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.updateStatus(
        CITY_A_ID,
        DAY_ID,
        DELIVERY_RIVKAH_ID,
        { status: 'delivered' },
        volunteerA()
      );

      expect(result.status).toBe('delivered');
      expect(mockPrisma.delivery.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: 'picked' }),
          data: expect.objectContaining({
            status: 'delivered',
            finalAt: expect.any(Date),
          }),
        })
      );
    });

    it('lets a confirmed volunteer mark a picked delivery not delivered with a note', async () => {
      const picked = {
        ...assignedRivkah,
        status: 'picked' as const,
        pickedAt: new Date('2026-11-15T09:15:00.000Z'),
      };
      const notDelivered = {
        ...picked,
        status: 'not_delivered' as const,
        note: 'Elder was not home in Holon',
        notDeliveredReason: 'not_home' as const,
        finalAt: new Date('2026-11-15T10:00:00.000Z'),
      };
      mockPrisma.delivery.findFirst
        .mockResolvedValueOnce(picked)
        .mockResolvedValueOnce(notDelivered);
      mockPrisma.delivery.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.updateStatus(
        CITY_A_ID,
        DAY_ID,
        DELIVERY_RIVKAH_ID,
        {
          status: 'not_delivered',
          note: '  Elder was not home in Holon  ',
          notDeliveredReason: 'not_home',
        },
        volunteerA()
      );

      expect(result).toMatchObject({
        status: 'not_delivered',
        note: 'Elder was not home in Holon',
        notDeliveredReason: 'not_home',
      });
      expect(mockPrisma.delivery.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'not_delivered',
            note: 'Elder was not home in Holon',
            notDeliveredReason: 'not_home',
          }),
        })
      );
      expect(mockPrisma.deliveryEvent.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            note: 'Elder was not home in Holon',
            toStatus: 'not_delivered',
          }),
        })
      );
    });

    it('rejects skipping pickup', async () => {
      mockPrisma.delivery.findFirst.mockResolvedValue(assignedRivkah);

      await expect(
        service.updateStatus(
          CITY_A_ID,
          DAY_ID,
          DELIVERY_RIVKAH_ID,
          { status: 'delivered' },
          volunteerA()
        )
      ).rejects.toMatchObject({ message: 'deliveries.invalid_transition' });
      expect(mockPrisma.delivery.updateMany).not.toHaveBeenCalled();
    });

    it('rejects not delivered without a note and reason', async () => {
      await expect(
        service.updateStatus(
          CITY_A_ID,
          DAY_ID,
          DELIVERY_RIVKAH_ID,
          { status: 'not_delivered' },
          volunteerA()
        )
      ).rejects.toMatchObject({ message: 'deliveries.invalid_status' });
      expect(mockPrisma.delivery.updateMany).not.toHaveBeenCalled();
    });

    it('rejects a volunteer who has not confirmed', async () => {
      mockPrisma.dayParticipation.findUnique.mockResolvedValue(null);

      await expect(
        service.updateStatus(
          CITY_A_ID,
          DAY_ID,
          DELIVERY_RIVKAH_ID,
          { status: 'picked' },
          volunteerA()
        )
      ).rejects.toMatchObject({ message: 'deliveries.not_confirmed' });
      expect(mockPrisma.delivery.findFirst).not.toHaveBeenCalled();
    });

    it('hides another volunteer delivery', async () => {
      mockPrisma.delivery.findFirst.mockResolvedValue(null);

      await expect(
        service.updateStatus(
          CITY_A_ID,
          DAY_ID,
          DELIVERY_RIVKAH_ID,
          { status: 'picked' },
          volunteerA()
        )
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(mockPrisma.delivery.updateMany).not.toHaveBeenCalled();
    });

    it('does not let a coordinator use the volunteer status endpoint', async () => {
      mockPrisma.dayParticipation.findUnique.mockResolvedValue(null);

      await expect(
        service.updateStatus(
          CITY_A_ID,
          DAY_ID,
          DELIVERY_RIVKAH_ID,
          { status: 'picked' },
          coordinatorA()
        )
      ).rejects.toMatchObject({ message: 'deliveries.not_confirmed' });
      expect(mockPrisma.delivery.updateMany).not.toHaveBeenCalled();
    });

    it('does not overwrite a concurrent status change', async () => {
      mockPrisma.delivery.findFirst.mockResolvedValue(assignedRivkah);
      mockPrisma.delivery.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.updateStatus(
          CITY_A_ID,
          DAY_ID,
          DELIVERY_RIVKAH_ID,
          { status: 'picked' },
          volunteerA()
        )
      ).rejects.toMatchObject({ message: 'deliveries.invalid_transition' });
      expect(mockPrisma.deliveryEvent.create).not.toHaveBeenCalled();
    });

    it('hides another city from a volunteer', async () => {
      await expect(
        service.updateStatus(
          CITY_B_ID,
          DAY_ID,
          DELIVERY_RIVKAH_ID,
          { status: 'picked' },
          volunteerA()
        )
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
