import {
  ExecutionContext,
  INestApplication,
  UnauthorizedException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import request from 'supertest';
import { AppModule } from '../app.module';
import type { UserWithMemberships } from '../abilities/ability.factory';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { configureApp } from '../configure-app';
import { NOTIFICATION_PROVIDER } from '../notifications/notification.provider';
import { PrismaService } from '../prisma/prisma.service';
import {
  CITY_A_ID,
  COORDINATOR_A_ID,
  coordinatorA,
  coordinatorB,
  volunteerA,
} from '../test/fake-users';
import { DistributionDayEventsService } from './distribution-day-events.service';

const DAY_ID = '33333333-3333-4333-8333-333333333333';

describe('Distribution day SSE authorization', () => {
  let app: INestApplication;
  let currentUser: UserWithMemberships | null = null;
  let dayEvents: DistributionDayEventsService;
  let port: number;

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

  const mockPrisma = {
    isConnected: vi.fn().mockResolvedValue(false),
    city: {
      findUnique: vi.fn().mockResolvedValue({
        id: CITY_A_ID,
        archivedAt: null,
      }),
    },
    distributionDay: {
      findFirst: vi.fn().mockResolvedValue(publishedDay),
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
      .overrideProvider(NOTIFICATION_PROVIDER)
      .useValue({ send: vi.fn().mockResolvedValue({ ok: true }) })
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
    await app.listen(0);
    const address = app.getHttpServer().address() as AddressInfo;
    port = address.port;
    dayEvents = moduleFixture.get(DistributionDayEventsService);
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    currentUser = null;
    vi.clearAllMocks();
    mockPrisma.distributionDay.findFirst.mockResolvedValue(publishedDay);
  });

  describe('GET /api/events/distribution-day/:dayId', () => {
    it('opens an SSE stream for a city coordinator and delivers events', async () => {
      currentUser = coordinatorA();

      const opened = await new Promise<{
        status: number;
        contentType: string;
        body: string;
      }>((resolve, reject) => {
        let settled = false;
        let published = false;
        let body = '';

        const req = http.get(
          `http://127.0.0.1:${port}/api/events/distribution-day/${DAY_ID}`,
          (res) => {
            const contentType = String(res.headers['content-type'] ?? '');
            const status = res.statusCode ?? 0;

            res.setEncoding('utf8');
            res.on('data', (chunk: string) => {
              body += chunk;

              if (!published && body.includes(': connected')) {
                published = true;
                dayEvents.publish('volunteer-confirmed', {
                  dayId: DAY_ID,
                  cityId: CITY_A_ID,
                });
              }

              if (body.includes('volunteer-confirmed') && !settled) {
                settled = true;
                req.destroy();
                resolve({ status, contentType, body });
              }
            });

            res.on('error', (error) => {
              if (!settled) {
                settled = true;
                reject(error);
              }
            });
          }
        );

        req.on('error', (error) => {
          if (!settled) {
            settled = true;
            reject(error);
          }
        });
      });

      expect(opened.status).toBe(200);
      expect(opened.contentType).toMatch(/text\/event-stream/);
      expect(opened.body).toContain('event: volunteer-confirmed');
      expect(opened.body).toContain(DAY_ID);
    });

    it('forbids a volunteer from subscribing (403)', async () => {
      currentUser = volunteerA();
      await request(app.getHttpServer())
        .get(`/api/events/distribution-day/${DAY_ID}`)
        .expect(403);
    });

    it('hides another city from a coordinator (404)', async () => {
      currentUser = coordinatorB();
      await request(app.getHttpServer())
        .get(`/api/events/distribution-day/${DAY_ID}`)
        .expect(404);
    });

    it('returns 404 when the distribution day does not exist', async () => {
      currentUser = coordinatorA();
      mockPrisma.distributionDay.findFirst.mockResolvedValue(null);
      await request(app.getHttpServer())
        .get(`/api/events/distribution-day/${DAY_ID}`)
        .expect(404);
    });

    it('returns 400 for a non-UUID dayId without querying Prisma', async () => {
      currentUser = coordinatorA();
      await request(app.getHttpServer())
        .get('/api/events/distribution-day/not-a-uuid')
        .expect(400);
      expect(mockPrisma.distributionDay.findFirst).not.toHaveBeenCalled();
    });
  });
});
