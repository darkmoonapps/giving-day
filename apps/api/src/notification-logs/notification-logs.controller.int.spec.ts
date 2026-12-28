import {
  ExecutionContext,
  INestApplication,
  UnauthorizedException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../app.module';
import type { UserWithMemberships } from '../abilities/ability.factory';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { configureApp } from '../configure-app';
import { PrismaService } from '../prisma/prisma.service';
import {
  CITY_A_ID,
  CITY_B_ID,
  VOLUNTEER_A_ID,
  coordinatorA,
  coordinatorB,
  superAdmin,
  volunteerA,
} from '../test/fake-users';

const LOG_NEWER_ID = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const LOG_OLDER_ID = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
const DAY_ID = '33333333-3333-4333-8333-333333333333';

describe('NotificationLogs HTTP authorization', () => {
  let app: INestApplication;
  let currentUser: UserWithMemberships | null = null;

  const newerEntry = {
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
  };

  const olderEntry = {
    id: LOG_OLDER_ID,
    cityId: CITY_A_ID,
    userId: VOLUNTEER_A_ID,
    templateKey: 'day_invite',
    channel: 'push',
    dayId: DAY_ID,
    deliveryId: null,
    status: 'failed',
    error: 'push endpoint gone',
    sentAt: new Date('2026-11-13T09:00:00.000Z'),
    user: {
      id: VOLUNTEER_A_ID,
      firstName: 'Yonatan',
      lastName: 'Bar',
    },
  };

  const mockPrisma = {
    isConnected: vi.fn().mockResolvedValue(false),
    notificationLog: {
      count: vi.fn().mockResolvedValue(2),
      findMany: vi.fn().mockResolvedValue([newerEntry, olderEntry]),
    },
    $connect: vi.fn(),
    $disconnect: vi.fn(),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .overrideGuard(JwtAuthGuard)
      .useValue({
        canActivate: (context: ExecutionContext): boolean => {
          if (!currentUser) {
            throw new UnauthorizedException('auth.unauthenticated');
          }
          context.switchToHttp().getRequest().user = currentUser;
          return true;
        },
      })
      .compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    currentUser = null;
    vi.clearAllMocks();
    mockPrisma.notificationLog.count.mockResolvedValue(2);
    mockPrisma.notificationLog.findMany.mockResolvedValue([
      newerEntry,
      olderEntry,
    ]);
  });

  it('lists Holon notification logs newest first for a coordinator', async () => {
    currentUser = coordinatorA();

    const response = await request(app.getHttpServer())
      .get(`/api/cities/${CITY_A_ID}/notification-logs`)
      .expect(200);

    expect(response.body).toEqual({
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
        {
          id: LOG_OLDER_ID,
          cityId: CITY_A_ID,
          userId: VOLUNTEER_A_ID,
          recipient: {
            id: VOLUNTEER_A_ID,
            firstName: 'Yonatan',
            lastName: 'Bar',
          },
          templateKey: 'day_invite',
          channel: 'push',
          dayId: DAY_ID,
          deliveryId: null,
          status: 'failed',
          error: 'push endpoint gone',
          sentAt: '2026-11-13T09:00:00.000Z',
        },
      ],
      page: 1,
      pageSize: 20,
      total: 2,
    });
  });

  it('filters by dayId, userId, templateKey, and status', async () => {
    currentUser = coordinatorA();
    mockPrisma.notificationLog.count.mockResolvedValue(1);
    mockPrisma.notificationLog.findMany.mockResolvedValue([newerEntry]);

    const response = await request(app.getHttpServer())
      .get(
        `/api/cities/${CITY_A_ID}/notification-logs?dayId=${DAY_ID}&userId=${VOLUNTEER_A_ID}&templateKey=confirm_reminder&status=sent&page=1&pageSize=10`
      )
      .expect(200);

    expect(response.body.total).toBe(1);
    expect(response.body.pageSize).toBe(10);
    expect(mockPrisma.notificationLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          cityId: CITY_A_ID,
          dayId: DAY_ID,
          userId: VOLUNTEER_A_ID,
          templateKey: 'confirm_reminder',
          status: 'sent',
        },
        skip: 0,
        take: 10,
      })
    );
  });

  it('returns 404 for another city coordinator', async () => {
    currentUser = coordinatorB();

    await request(app.getHttpServer())
      .get(`/api/cities/${CITY_A_ID}/notification-logs`)
      .expect(404);
  });

  it('returns 403 for a volunteer', async () => {
    currentUser = volunteerA();

    await request(app.getHttpServer())
      .get(`/api/cities/${CITY_A_ID}/notification-logs`)
      .expect(403);
  });

  it('allows a super admin to read any city', async () => {
    currentUser = superAdmin();
    mockPrisma.notificationLog.count.mockResolvedValue(0);
    mockPrisma.notificationLog.findMany.mockResolvedValue([]);

    const response = await request(app.getHttpServer())
      .get(`/api/cities/${CITY_B_ID}/notification-logs?page=1&pageSize=10`)
      .expect(200);

    expect(response.body).toEqual({
      entries: [],
      page: 1,
      pageSize: 10,
      total: 0,
    });
  });

  it('requires authentication', async () => {
    await request(app.getHttpServer())
      .get(`/api/cities/${CITY_A_ID}/notification-logs`)
      .expect(401);
  });
});
