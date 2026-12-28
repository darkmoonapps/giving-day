import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AbilityFactory } from '../abilities/ability.factory';
import { PrismaService } from '../prisma/prisma.service';
import {
  CITY_A_ID,
  CITY_B_ID,
  VOLUNTEER_A_ID,
  coordinatorA,
  coordinatorB,
  volunteerA,
} from '../test/fake-users';
import { NotificationLogsService } from './notification-logs.service';

const LOG_NEWER_ID = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const LOG_OLDER_ID = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
const DAY_ID = '33333333-3333-4333-8333-333333333333';
const DELIVERY_ID = '16161616-1616-4161-8161-161616161616';

describe('NotificationLogsService', () => {
  let service: NotificationLogsService;

  const mockPrisma = {
    notificationLog: {
      count: vi.fn(),
      findMany: vi.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationLogsService,
        AbilityFactory,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get(NotificationLogsService);
    vi.clearAllMocks();
    mockPrisma.notificationLog.count.mockResolvedValue(0);
    mockPrisma.notificationLog.findMany.mockResolvedValue([]);
  });

  describe('listForCity', () => {
    it('returns newest-first Holon entries with safe recipient summary', async () => {
      mockPrisma.notificationLog.count.mockResolvedValue(1);
      mockPrisma.notificationLog.findMany.mockResolvedValue([
        {
          id: LOG_NEWER_ID,
          cityId: CITY_A_ID,
          userId: VOLUNTEER_A_ID,
          templateKey: 'confirm_reminder',
          channel: 'push',
          dayId: DAY_ID,
          deliveryId: null,
          status: 'sent',
          error: null,
          sentAt: new Date('2026-11-13T10:00:00.000Z'),
          user: {
            id: VOLUNTEER_A_ID,
            firstName: 'Yonatan',
            lastName: 'Bar',
          },
        },
      ]);

      const result = await service.listForCity(
        CITY_A_ID,
        { page: 1, pageSize: 20 },
        coordinatorA()
      );

      expect(result).toEqual({
        entries: [
          {
            id: LOG_NEWER_ID,
            cityId: CITY_A_ID,
            userId: VOLUNTEER_A_ID,
            recipient: {
              id: VOLUNTEER_A_ID,
              firstName: 'Yonatan',
              lastName: 'Bar',
            },
            templateKey: 'confirm_reminder',
            channel: 'push',
            dayId: DAY_ID,
            deliveryId: null,
            status: 'sent',
            error: null,
            sentAt: '2026-11-13T10:00:00.000Z',
          },
        ],
        page: 1,
        pageSize: 20,
        total: 1,
      });
      expect(mockPrisma.notificationLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { cityId: CITY_A_ID },
          orderBy: { sentAt: 'desc' },
          skip: 0,
          take: 20,
          include: {
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
              },
            },
          },
        })
      );
    });

    it('applies dayId, userId, templateKey, and status filters with pagination', async () => {
      mockPrisma.notificationLog.count.mockResolvedValue(3);
      mockPrisma.notificationLog.findMany.mockResolvedValue([
        {
          id: LOG_OLDER_ID,
          cityId: CITY_A_ID,
          userId: VOLUNTEER_A_ID,
          templateKey: 'unpicked_warning',
          channel: 'push',
          dayId: DAY_ID,
          deliveryId: DELIVERY_ID,
          status: 'failed',
          error: 'push endpoint gone',
          sentAt: new Date('2026-11-13T09:00:00.000Z'),
          user: {
            id: VOLUNTEER_A_ID,
            firstName: 'Yonatan',
            lastName: 'Bar',
          },
        },
      ]);

      const result = await service.listForCity(
        CITY_A_ID,
        {
          page: 2,
          pageSize: 1,
          dayId: DAY_ID,
          userId: VOLUNTEER_A_ID,
          templateKey: 'unpicked_warning',
          status: 'failed',
        },
        coordinatorA()
      );

      expect(result.page).toBe(2);
      expect(result.pageSize).toBe(1);
      expect(result.total).toBe(3);
      expect(result.entries).toHaveLength(1);
      expect(mockPrisma.notificationLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            cityId: CITY_A_ID,
            dayId: DAY_ID,
            userId: VOLUNTEER_A_ID,
            templateKey: 'unpicked_warning',
            status: 'failed',
          },
          skip: 1,
          take: 1,
        })
      );
    });

    it('rejects invalid query values', async () => {
      await expect(
        service.listForCity(
          CITY_A_ID,
          { page: 0, pageSize: 20 },
          coordinatorA()
        )
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(mockPrisma.notificationLog.findMany).not.toHaveBeenCalled();
    });

    it('hides another city from a Holon coordinator with 404', async () => {
      await expect(
        service.listForCity(
          CITY_B_ID,
          { page: 1, pageSize: 20 },
          coordinatorA()
        )
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(mockPrisma.notificationLog.findMany).not.toHaveBeenCalled();
    });

    it('denies volunteers', async () => {
      await expect(
        service.listForCity(CITY_A_ID, { page: 1, pageSize: 20 }, volunteerA())
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('allows a coordinator from another city only for their city', async () => {
      mockPrisma.notificationLog.count.mockResolvedValue(0);
      mockPrisma.notificationLog.findMany.mockResolvedValue([]);

      await expect(
        service.listForCity(
          CITY_B_ID,
          { page: 1, pageSize: 10 },
          coordinatorB()
        )
      ).resolves.toEqual({
        entries: [],
        page: 1,
        pageSize: 10,
        total: 0,
      });
    });
  });
});
