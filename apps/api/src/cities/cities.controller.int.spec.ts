import {
  ExecutionContext,
  INestApplication,
  UnauthorizedException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import request from 'supertest';
import { AppModule } from '../app.module';
import type { UserWithMemberships } from '../abilities/ability.factory';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { configureApp } from '../configure-app';
import { PrismaService } from '../prisma/prisma.service';
import {
  APPLICANT_ID,
  CITY_A_ID,
  CITY_B_ID,
  COORDINATOR_A_ID,
  VOLUNTEER_A_ID,
  coordinatorA,
  coordinatorB,
  notOnboardedUser,
  onboardedApplicant,
  pendingVolunteer,
  superAdmin,
  volunteerA,
} from '../test/fake-users';
import { hashJoinToken } from './join-token';

describe('Cities HTTP authorization', () => {
  let app: INestApplication;
  let currentUser: UserWithMemberships | null = null;

  const settingsRow = {
    id: 'settings-1',
    cityId: CITY_A_ID,
    createdAt: new Date('2026-10-01T09:00:00.000Z'),
    updatedAt: new Date('2026-10-01T09:00:00.000Z'),
    centerAddress: '10 Warehouse Rd, Holon',
    centerLat: new Prisma.Decimal('32.011400'),
    centerLng: new Prisma.Decimal('34.774800'),
    defaultStartTime: new Date(Date.UTC(1970, 0, 1, 9, 0, 0)),
    defaultEndTime: new Date(Date.UTC(1970, 0, 1, 14, 0, 0)),
    confirmReminderAfterHours: 24,
    unpickedPushMinutesBeforeEnd: 60,
    missingFinalStatusWaitHours: 72,
    defaultLocale: 'he' as const,
    defaultTheme: 'wisteria-mint',
    orgName: 'Latet Holon',
    logoUrl: null,
    extra: { mapZoom: 14 },
  };

  const mockPrisma = {
    isConnected: vi.fn().mockResolvedValue(false),
    city: {
      findUnique: vi.fn().mockResolvedValue({
        id: CITY_A_ID,
        archivedAt: null,
      }),
      create: vi.fn(),
    },
    citySettings: {
      findUnique: vi.fn().mockResolvedValue(settingsRow),
      update: vi
        .fn()
        .mockImplementation(({ data }: { data: object }) =>
          Promise.resolve({ ...settingsRow, ...data })
        ),
      create: vi.fn(),
    },
    cityInvite: {
      findMany: vi.fn().mockResolvedValue([]),
      findUnique: vi.fn().mockResolvedValue(null),
      updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      update: vi.fn(),
      create: vi
        .fn()
        .mockImplementation(
          ({ data }: { data: { tokenHash: string; role: string } }) =>
            Promise.resolve({
              id: 'invite-1',
              cityId: CITY_A_ID,
              role: data.role,
              tokenHash: data.tokenHash,
              createdById: 'actor',
              expiresAt: null,
              maxUses: null,
              usedCount: 0,
              revokedAt: null,
              createdAt: new Date('2026-10-28T09:00:00.000Z'),
              updatedAt: new Date('2026-10-28T09:00:00.000Z'),
            })
        ),
    },
    cityMembership: {
      findMany: vi.fn().mockResolvedValue([]),
      findUnique: vi.fn().mockResolvedValue(null),
      findFirst: vi.fn().mockResolvedValue(null),
      create: vi.fn(),
      update: vi.fn(),
      count: vi.fn().mockResolvedValue(2),
    },
    distributionDay: {
      findFirst: vi.fn().mockResolvedValue(null),
    },
    dayParticipation: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    user: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
    },
    session: {
      updateMany: vi.fn(),
    },
    auditLog: {
      create: vi.fn().mockResolvedValue({}),
    },
    notificationLog: {
      findUnique: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue({}),
    },
    pushSubscription: {
      findMany: vi.fn().mockResolvedValue([]),
      update: vi.fn(),
    },
    messageTemplate: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    $transaction: vi.fn(),
    $queryRaw: vi.fn().mockResolvedValue([]),
    $connect: vi.fn(),
    $disconnect: vi.fn(),
  };

  beforeAll(async () => {
    mockPrisma.$transaction.mockImplementation(
      async (callback: (tx: typeof mockPrisma) => Promise<unknown>) =>
        callback(mockPrisma)
    );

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
    mockPrisma.city.findUnique.mockResolvedValue({
      id: CITY_A_ID,
      archivedAt: null,
    });
    mockPrisma.citySettings.findUnique.mockResolvedValue(settingsRow);
    mockPrisma.cityInvite.findMany.mockResolvedValue([]);
    mockPrisma.$transaction.mockImplementation(
      async (callback: (tx: typeof mockPrisma) => Promise<unknown>) =>
        callback(mockPrisma)
    );
  });

  describe('POST /api/cities', () => {
    const createdCity = {
      id: '22222222-2222-4222-8222-222222222222',
      slug: 'example-city',
      nameHe: 'עיר דוגמה',
      nameEn: 'Example City',
      timezone: 'Asia/Jerusalem',
      isActive: true,
    };

    it('allows a super admin to create a city', async () => {
      currentUser = superAdmin();
      mockPrisma.city.create.mockResolvedValue(createdCity);
      mockPrisma.citySettings.create.mockResolvedValue({
        ...settingsRow,
        cityId: createdCity.id,
      });

      const response = await request(app.getHttpServer())
        .post('/api/cities')
        .send({
          slug: 'example-city',
          nameHe: 'עיר דוגמה',
          nameEn: 'Example City',
        })
        .expect(201);

      expect(response.body).toEqual(createdCity);
    });

    it('returns 409 when the slug already exists', async () => {
      currentUser = superAdmin();
      mockPrisma.city.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('Unique constraint', {
          code: 'P2002',
          clientVersion: 'test',
          meta: { target: ['slug'] },
        })
      );

      const response = await request(app.getHttpServer())
        .post('/api/cities')
        .send({
          slug: 'holon',
          nameHe: 'חולון',
          nameEn: 'Holon',
        })
        .expect(409);

      expect(response.body.message).toBe('cities.duplicate_slug');
    });

    it('forbids a city coordinator', async () => {
      currentUser = coordinatorA();
      await request(app.getHttpServer())
        .post('/api/cities')
        .send({
          slug: 'example-city',
          nameHe: 'עיר דוגמה',
          nameEn: 'Example City',
        })
        .expect(403);
    });

    it('forbids a volunteer', async () => {
      currentUser = volunteerA();
      await request(app.getHttpServer())
        .post('/api/cities')
        .send({
          slug: 'example-city',
          nameHe: 'עיר דוגמה',
          nameEn: 'Example City',
        })
        .expect(403);
    });

    it('rejects unauthenticated create', async () => {
      await request(app.getHttpServer())
        .post('/api/cities')
        .send({
          slug: 'example-city',
          nameHe: 'עיר דוגמה',
          nameEn: 'Example City',
        })
        .expect(401);
    });

    it('rejects an unknown IANA timezone with 400', async () => {
      currentUser = superAdmin();

      await request(app.getHttpServer())
        .post('/api/cities')
        .send({
          slug: 'example-city',
          nameHe: 'עיר דוגמה',
          nameEn: 'Example City',
          timezone: 'Mars/Olympus',
        })
        .expect(400);

      expect(mockPrisma.city.create).not.toHaveBeenCalled();
    });
  });

  describe('unauthenticated', () => {
    it('rejects settings without a session', async () => {
      await request(app.getHttpServer())
        .get(`/api/cities/${CITY_A_ID}/settings`)
        .expect(401);
    });
  });

  describe('GET /api/cities/:cityId/settings', () => {
    it('allows a city coordinator', async () => {
      currentUser = coordinatorA();
      const response = await request(app.getHttpServer())
        .get(`/api/cities/${CITY_A_ID}/settings`)
        .expect(200);

      expect(response.body.centerAddress).toBe('10 Warehouse Rd, Holon');
    });

    it('allows a super admin', async () => {
      currentUser = superAdmin();
      await request(app.getHttpServer())
        .get(`/api/cities/${CITY_A_ID}/settings`)
        .expect(200);
    });

    it('forbids a volunteer', async () => {
      currentUser = volunteerA();
      await request(app.getHttpServer())
        .get(`/api/cities/${CITY_A_ID}/settings`)
        .expect(403);
    });

    it('forbids a pending member', async () => {
      currentUser = pendingVolunteer();
      await request(app.getHttpServer())
        .get(`/api/cities/${CITY_A_ID}/settings`)
        .expect(403);
    });

    it('hides another city from a coordinator', async () => {
      currentUser = coordinatorB();
      await request(app.getHttpServer())
        .get(`/api/cities/${CITY_A_ID}/settings`)
        .expect(404);
    });
  });

  describe('PATCH /api/cities/:cityId/settings', () => {
    it('allows a coordinator to update distribution hours', async () => {
      currentUser = coordinatorA();
      mockPrisma.citySettings.update.mockResolvedValue({
        ...settingsRow,
        defaultStartTime: new Date(Date.UTC(1970, 0, 1, 8, 0, 0)),
      });

      const response = await request(app.getHttpServer())
        .patch(`/api/cities/${CITY_A_ID}/settings`)
        .send({ defaultStartTime: '08:00' })
        .expect(200);

      expect(response.body.defaultStartTime).toBe('08:00:00');
    });

    it('forbids a volunteer update', async () => {
      currentUser = volunteerA();
      await request(app.getHttpServer())
        .patch(`/api/cities/${CITY_A_ID}/settings`)
        .send({ defaultStartTime: '08:00' })
        .expect(403);
    });

    it('hides another city from a coordinator', async () => {
      currentUser = coordinatorA();
      await request(app.getHttpServer())
        .patch(`/api/cities/${CITY_B_ID}/settings`)
        .send({ defaultStartTime: '08:00' })
        .expect(404);
    });

    it('rejects javascript: and http: logo URLs', async () => {
      currentUser = coordinatorA();

      await request(app.getHttpServer())
        .patch(`/api/cities/${CITY_A_ID}/settings`)
        .send({ logoUrl: 'javascript:alert(1)' })
        .expect(400);

      await request(app.getHttpServer())
        .patch(`/api/cities/${CITY_A_ID}/settings`)
        .send({ logoUrl: 'http://example.com/logo.svg' })
        .expect(400);
    });
  });

  describe('join links', () => {
    it('allows a coordinator to read status and regenerate a secret URL once', async () => {
      currentUser = coordinatorA();
      mockPrisma.cityInvite.findMany.mockResolvedValue([
        {
          id: 'invite-1',
          cityId: CITY_A_ID,
          role: 'volunteer',
          tokenHash: hashJoinToken('fake-join-token'),
          createdById: 'actor',
          expiresAt: null,
          maxUses: null,
          usedCount: 2,
          revokedAt: null,
          createdAt: new Date('2026-10-01T09:00:00.000Z'),
          updatedAt: new Date('2026-10-01T09:00:00.000Z'),
        },
      ]);

      const listed = await request(app.getHttpServer())
        .get(`/api/cities/${CITY_A_ID}/join-links`)
        .expect(200);

      expect(listed.body.links).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            role: 'volunteer',
            active: true,
            usedCount: 2,
          }),
        ])
      );
      expect(listed.body).not.toHaveProperty('token');
      expect(JSON.stringify(listed.body)).not.toContain('fake-join-token');
      expect(JSON.stringify(listed.body)).not.toContain(
        hashJoinToken('fake-join-token')
      );

      const regenerated = await request(app.getHttpServer())
        .post(`/api/cities/${CITY_A_ID}/join-links/volunteer/regenerate`)
        .expect(201);

      const rawToken = regenerated.body.token as string;
      expect(rawToken.length).toBeGreaterThan(20);
      expect(regenerated.body.url).toContain(`/join/${rawToken}`);
      expect(mockPrisma.cityInvite.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tokenHash: hashJoinToken(rawToken),
        }),
      });
    });

    it('allows a super admin to regenerate a coordinator link', async () => {
      currentUser = superAdmin();

      const response = await request(app.getHttpServer())
        .post(`/api/cities/${CITY_A_ID}/join-links/coordinator/regenerate`)
        .expect(201);

      expect(response.body.role).toBe('coordinator');
      expect(response.body.token).toEqual(expect.any(String));
      expect(response.body.url).toContain(response.body.token);
    });

    it('returns both role statuses so the coordinator UI can render without a secret URL', async () => {
      currentUser = coordinatorA();
      mockPrisma.cityInvite.findMany.mockResolvedValue([]);

      const listed = await request(app.getHttpServer())
        .get(`/api/cities/${CITY_A_ID}/join-links`)
        .expect(200);

      expect(listed.body.links).toEqual([
        {
          role: 'coordinator',
          active: false,
          createdAt: null,
          usedCount: 0,
        },
        {
          role: 'volunteer',
          active: false,
          createdAt: null,
          usedCount: 0,
        },
      ]);
      expect(listed.body).not.toHaveProperty('url');
      expect(JSON.stringify(listed.body)).not.toMatch(/"token"/);
    });

    it('forbids a volunteer from reading or rotating links', async () => {
      currentUser = volunteerA();
      await request(app.getHttpServer())
        .get(`/api/cities/${CITY_A_ID}/join-links`)
        .expect(403);
      await request(app.getHttpServer())
        .post(`/api/cities/${CITY_A_ID}/join-links/volunteer/regenerate`)
        .expect(403);
    });
  });

  describe('coordinators', () => {
    it('allows a coordinator to list city coordinators', async () => {
      currentUser = coordinatorA();
      mockPrisma.cityMembership.findMany.mockResolvedValue([]);

      await request(app.getHttpServer())
        .get(`/api/cities/${CITY_A_ID}/coordinators`)
        .expect(200);
    });

    it('allows a super admin to add a coordinator to any city', async () => {
      currentUser = superAdmin();
      const newUserId = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
      mockPrisma.user.findUnique.mockResolvedValue({
        id: newUserId,
        firstName: 'Avi',
        lastName: 'Mizrahi',
        email: 'avi.mizrahi@example.com',
        phone: '+972505555555',
        archivedAt: null,
      });
      mockPrisma.cityMembership.findUnique.mockResolvedValue(null);
      mockPrisma.cityMembership.create.mockResolvedValue({
        id: 'membership-new',
        cityId: CITY_A_ID,
        userId: newUserId,
        role: 'coordinator',
        status: 'active',
        createdAt: new Date('2026-10-01T09:00:00.000Z'),
        approvedAt: new Date('2026-10-01T09:00:00.000Z'),
        user: {
          id: newUserId,
          firstName: 'Avi',
          lastName: 'Mizrahi',
          email: 'avi.mizrahi@example.com',
          phone: '+972505555555',
          archivedAt: null,
        },
      });

      const response = await request(app.getHttpServer())
        .post(`/api/cities/${CITY_A_ID}/coordinators`)
        .send({ userId: newUserId })
        .expect(201);

      expect(response.body.userId).toBe(newUserId);
    });

    it('forbids a volunteer from listing or adding coordinators', async () => {
      currentUser = volunteerA();
      await request(app.getHttpServer())
        .get(`/api/cities/${CITY_A_ID}/coordinators`)
        .expect(404);
      await request(app.getHttpServer())
        .post(`/api/cities/${CITY_A_ID}/coordinators`)
        .send({ userId: 'ffffffff-ffff-4fff-8fff-ffffffffffff' })
        .expect(403);
    });

    it('hides another city from a coordinator', async () => {
      currentUser = coordinatorA();
      await request(app.getHttpServer())
        .get(`/api/cities/${CITY_B_ID}/coordinators`)
        .expect(404);
      await request(app.getHttpServer())
        .post(`/api/cities/${CITY_B_ID}/coordinators`)
        .send({ userId: 'ffffffff-ffff-4fff-8fff-ffffffffffff' })
        .expect(404);
    });

    it('forbids a volunteer from removing a coordinator', async () => {
      currentUser = volunteerA();
      await request(app.getHttpServer())
        .delete(
          `/api/cities/${CITY_A_ID}/coordinators/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa`
        )
        .expect(403);
    });
  });

  describe('join-link redemption and coordinator approval', () => {
    const volunteerInvite = {
      id: 'invite-volunteer',
      cityId: CITY_A_ID,
      role: 'volunteer' as const,
      tokenHash: hashJoinToken('fake-join-token'),
      createdById: 'actor',
      expiresAt: null,
      maxUses: null,
      usedCount: 0,
      revokedAt: null,
      createdAt: new Date('2026-10-01T09:00:00.000Z'),
      updatedAt: new Date('2026-10-01T09:00:00.000Z'),
    };

    const pendingMembership = {
      id: '99999999-9999-4999-8999-999999999999',
      cityId: CITY_A_ID,
      userId: APPLICANT_ID,
      role: 'volunteer' as const,
      status: 'pending' as const,
      inviteId: volunteerInvite.id,
      approvedById: null,
      approvedAt: null,
      homeArea: null,
      coordinatorNotes: null,
      createdAt: new Date('2026-10-28T09:00:00.000Z'),
      updatedAt: new Date('2026-10-28T09:00:00.000Z'),
      user: {
        id: APPLICANT_ID,
        firstName: 'Tamar',
        lastName: 'Shalev',
        email: 'tamar.shalev@example.com',
        phone: '+972506666666',
        locale: 'he' as const,
        archivedAt: null,
      },
    };

    const holonCity = {
      id: CITY_A_ID,
      archivedAt: null,
      isActive: true,
      slug: 'holon',
      nameHe: 'חולון',
      nameEn: 'Holon',
    };

    it('lets anyone preview a valid join token without authenticating', async () => {
      currentUser = null;
      mockPrisma.cityInvite.findUnique.mockResolvedValue(volunteerInvite);
      mockPrisma.city.findUnique.mockResolvedValue(holonCity);

      const response = await request(app.getHttpServer())
        .get('/api/join/fake-join-token')
        .expect(200);

      expect(response.body).toEqual({
        cityId: CITY_A_ID,
        citySlug: 'holon',
        cityNameHe: 'חולון',
        cityNameEn: 'Holon',
        role: 'volunteer',
      });
      expect(JSON.stringify(response.body)).not.toContain('fake-join-token');
      expect(mockPrisma.cityMembership.create).not.toHaveBeenCalled();
    });

    it('returns 404 for a revoked join-token preview', async () => {
      currentUser = null;
      mockPrisma.cityInvite.findUnique.mockResolvedValue({
        ...volunteerInvite,
        revokedAt: new Date('2026-10-02T09:00:00.000Z'),
      });

      await request(app.getHttpServer())
        .get('/api/join/fake-join-token')
        .expect(404);
    });

    it('lets an onboarded user redeem a valid token as pending', async () => {
      currentUser = onboardedApplicant();
      mockPrisma.cityInvite.findUnique.mockResolvedValue(volunteerInvite);
      mockPrisma.city.findUnique.mockResolvedValue(holonCity);
      mockPrisma.cityMembership.findUnique.mockResolvedValue(null);
      mockPrisma.cityMembership.create.mockResolvedValue(pendingMembership);
      mockPrisma.cityInvite.update.mockResolvedValue({
        ...volunteerInvite,
        usedCount: 1,
      });

      const response = await request(app.getHttpServer())
        .post('/api/join')
        .send({ token: 'fake-join-token' })
        .expect(200);

      expect(response.body.result).toBe('pending');
      expect(response.body.membership.status).toBe('pending');
      expect(response.body.membership.cityNameEn).toBe('Holon');
      expect(response.body.membership).not.toHaveProperty('token');
    });

    it('is idempotent when the applicant already has a pending membership', async () => {
      currentUser = onboardedApplicant();
      mockPrisma.cityInvite.findUnique.mockResolvedValue(volunteerInvite);
      mockPrisma.city.findUnique.mockResolvedValue(holonCity);
      mockPrisma.cityMembership.findUnique.mockResolvedValue(pendingMembership);

      const response = await request(app.getHttpServer())
        .post('/api/join')
        .send({ token: 'fake-join-token' })
        .expect(200);

      expect(response.body.result).toBe('already_pending');
      expect(mockPrisma.cityMembership.create).not.toHaveBeenCalled();
    });

    it('returns already_active for a member who already has city access', async () => {
      currentUser = volunteerA();
      mockPrisma.cityInvite.findUnique.mockResolvedValue(volunteerInvite);
      mockPrisma.city.findUnique.mockResolvedValue(holonCity);
      mockPrisma.cityMembership.findUnique.mockResolvedValue({
        ...pendingMembership,
        userId: volunteerA().id,
        status: 'active',
        approvedAt: new Date('2026-10-01T09:00:00.000Z'),
      });

      const response = await request(app.getHttpServer())
        .post('/api/join')
        .send({ token: 'fake-join-token' })
        .expect(200);

      expect(response.body.result).toBe('already_active');
      expect(response.body.membership.status).toBe('active');
    });

    it('rejects revoked and unknown tokens', async () => {
      currentUser = onboardedApplicant();
      mockPrisma.cityInvite.findUnique.mockResolvedValue({
        ...volunteerInvite,
        revokedAt: new Date('2026-10-02T09:00:00.000Z'),
      });

      await request(app.getHttpServer())
        .post('/api/join')
        .send({ token: 'fake-join-token' })
        .expect(404);

      mockPrisma.cityInvite.findUnique.mockResolvedValue(null);
      await request(app.getHttpServer())
        .post('/api/join')
        .send({ token: 'unknown-token' })
        .expect(404);
    });

    it('rejects an unauthenticated or not-onboarded redeem', async () => {
      await request(app.getHttpServer())
        .post('/api/join')
        .send({ token: 'fake-join-token' })
        .expect(401);

      currentUser = notOnboardedUser();
      await request(app.getHttpServer())
        .post('/api/join')
        .send({ token: 'fake-join-token' })
        .expect(403);
    });

    it('lets a coordinator list, approve, and reject pending memberships', async () => {
      currentUser = coordinatorA();
      mockPrisma.city.findUnique.mockResolvedValue(holonCity);
      mockPrisma.cityMembership.findMany.mockResolvedValue([pendingMembership]);

      const listed = await request(app.getHttpServer())
        .get(`/api/cities/${CITY_A_ID}/memberships/pending`)
        .expect(200);

      expect(listed.body.memberships).toHaveLength(1);
      expect(listed.body.memberships[0].userId).toBe(APPLICANT_ID);
      expect(JSON.stringify(listed.body)).not.toContain('fake-join-token');

      mockPrisma.cityMembership.findFirst.mockResolvedValue(pendingMembership);
      mockPrisma.cityMembership.update.mockResolvedValue({
        ...pendingMembership,
        status: 'active',
        approvedById: coordinatorA().id,
        approvedAt: new Date('2026-10-28T10:00:00.000Z'),
      });
      mockPrisma.notificationLog.findUnique.mockResolvedValue(null);
      mockPrisma.pushSubscription.findMany.mockResolvedValue([]);
      mockPrisma.messageTemplate.findMany.mockResolvedValue([]);

      const approved = await request(app.getHttpServer())
        .post(
          `/api/cities/${CITY_A_ID}/memberships/${pendingMembership.id}/approve`
        )
        .expect(200);

      expect(approved.body.status).toBe('active');
      expect(mockPrisma.notificationLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          userId: APPLICANT_ID,
          cityId: CITY_A_ID,
          templateKey: 'membership_approved',
          dedupeKey: `membership_approved:${pendingMembership.id}`,
          status: 'failed',
          error: 'notifications.no_subscription',
        }),
      });

      mockPrisma.cityMembership.findFirst.mockResolvedValue(pendingMembership);
      mockPrisma.cityMembership.update.mockResolvedValue({
        ...pendingMembership,
        status: 'removed',
      });
      mockPrisma.notificationLog.create.mockClear();

      const rejected = await request(app.getHttpServer())
        .post(
          `/api/cities/${CITY_A_ID}/memberships/${pendingMembership.id}/reject`
        )
        .expect(200);

      expect(rejected.body.status).toBe('removed');
      expect(mockPrisma.notificationLog.create).not.toHaveBeenCalled();
    });

    it('forbids volunteers from listing, approving, or rejecting', async () => {
      currentUser = volunteerA();

      await request(app.getHttpServer())
        .get(`/api/cities/${CITY_A_ID}/memberships/pending`)
        .expect(404);
      await request(app.getHttpServer())
        .post(
          `/api/cities/${CITY_A_ID}/memberships/${pendingMembership.id}/approve`
        )
        .expect(403);
      await request(app.getHttpServer())
        .post(
          `/api/cities/${CITY_A_ID}/memberships/${pendingMembership.id}/reject`
        )
        .expect(403);
    });

    it('hides another city from a coordinator', async () => {
      currentUser = coordinatorB();

      await request(app.getHttpServer())
        .get(`/api/cities/${CITY_A_ID}/memberships/pending`)
        .expect(404);
      await request(app.getHttpServer())
        .post(
          `/api/cities/${CITY_A_ID}/memberships/${pendingMembership.id}/approve`
        )
        .expect(404);
      await request(app.getHttpServer())
        .post(
          `/api/cities/${CITY_A_ID}/memberships/${pendingMembership.id}/reject`
        )
        .expect(404);
    });

    it('lets a super admin list pending memberships in any city', async () => {
      currentUser = superAdmin();
      mockPrisma.cityMembership.findMany.mockResolvedValue([pendingMembership]);

      const response = await request(app.getHttpServer())
        .get(`/api/cities/${CITY_A_ID}/memberships/pending`)
        .expect(200);

      expect(response.body.memberships[0].status).toBe('pending');
    });
  });

  describe('GET /cities/:cityId/volunteers', () => {
    const DAY_ID = '55555555-5555-4555-8555-555555555555';

    const activeVolunteer = {
      id: '66666666-6666-4666-8666-666666666666',
      cityId: CITY_A_ID,
      userId: VOLUNTEER_A_ID,
      role: 'volunteer' as const,
      status: 'active' as const,
      inviteId: null,
      approvedById: COORDINATOR_A_ID,
      approvedAt: new Date('2026-10-01T09:00:00.000Z'),
      homeArea: 'North',
      coordinatorNotes: null,
      createdAt: new Date('2026-10-01T09:00:00.000Z'),
      updatedAt: new Date('2026-10-01T09:00:00.000Z'),
      user: {
        id: VOLUNTEER_A_ID,
        firstName: 'Yonatan',
        lastName: 'Bar',
        email: 'yonatan.bar@example.com',
        phone: '+972502222222',
        archivedAt: null,
      },
    };

    it('lets a coordinator list Holon volunteers with filters', async () => {
      currentUser = coordinatorA();
      mockPrisma.cityMembership.findMany.mockResolvedValue([activeVolunteer]);
      mockPrisma.distributionDay.findFirst.mockResolvedValue({ id: DAY_ID });
      mockPrisma.dayParticipation.findMany.mockResolvedValue([
        {
          volunteerId: VOLUNTEER_A_ID,
          status: 'confirmed',
          cancelReason: null,
        },
      ]);

      const response = await request(app.getHttpServer())
        .get(`/api/cities/${CITY_A_ID}/volunteers`)
        .query({
          status: 'active',
          search: 'Yonatan',
          dayId: DAY_ID,
          dayResponse: 'confirmed',
        })
        .expect(200);

      expect(response.body.volunteers).toHaveLength(1);
      expect(response.body.volunteers[0]).toMatchObject({
        userId: VOLUNTEER_A_ID,
        firstName: 'Yonatan',
        status: 'active',
        homeArea: 'North',
        dayResponseStatus: 'confirmed',
      });
    });

    it('forbids volunteers and hides another city', async () => {
      currentUser = volunteerA();
      await request(app.getHttpServer())
        .get(`/api/cities/${CITY_A_ID}/volunteers`)
        .expect(404);

      currentUser = coordinatorB();
      await request(app.getHttpServer())
        .get(`/api/cities/${CITY_A_ID}/volunteers`)
        .expect(404);
    });

    it('lets a super admin list volunteers in any city', async () => {
      currentUser = superAdmin();
      mockPrisma.cityMembership.findMany.mockResolvedValue([activeVolunteer]);

      const response = await request(app.getHttpServer())
        .get(`/api/cities/${CITY_A_ID}/volunteers`)
        .expect(200);

      expect(response.body.volunteers[0].firstName).toBe('Yonatan');
    });

    it('rejects removed membership status with 400', async () => {
      currentUser = coordinatorA();

      await request(app.getHttpServer())
        .get(`/api/cities/${CITY_A_ID}/volunteers`)
        .query({ status: 'removed' })
        .expect(400);
    });
  });

  describe('volunteer profile management', () => {
    const membershipId = '66666666-6666-4666-8666-666666666666';
    const activeVolunteer = {
      id: membershipId,
      cityId: CITY_A_ID,
      userId: VOLUNTEER_A_ID,
      role: 'volunteer' as const,
      status: 'active' as const,
      inviteId: null,
      approvedById: COORDINATOR_A_ID,
      approvedAt: new Date('2026-10-01T09:00:00.000Z'),
      homeArea: 'North',
      coordinatorNotes: null,
      createdAt: new Date('2026-10-01T09:00:00.000Z'),
      updatedAt: new Date('2026-10-01T09:00:00.000Z'),
      user: {
        id: VOLUNTEER_A_ID,
        firstName: 'Yonatan',
        lastName: 'Bar',
        email: 'yonatan.bar@example.com',
        phone: '+972502222222',
        archivedAt: null,
      },
    };

    it('lets a coordinator update pause reactivate and remove a volunteer', async () => {
      currentUser = coordinatorA();
      mockPrisma.cityMembership.findFirst.mockResolvedValue(activeVolunteer);
      mockPrisma.cityMembership.update.mockResolvedValue({
        ...activeVolunteer,
        homeArea: 'Neve Erez',
        coordinatorNotes: 'Prefers morning pickups',
      });

      const updated = await request(app.getHttpServer())
        .patch(`/api/cities/${CITY_A_ID}/volunteers/${membershipId}`)
        .send({
          homeArea: 'Neve Erez',
          coordinatorNotes: 'Prefers morning pickups',
        })
        .expect(200);

      expect(updated.body).toMatchObject({
        membershipId,
        homeArea: 'Neve Erez',
        coordinatorNotes: 'Prefers morning pickups',
      });
      expect(mockPrisma.auditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            action: 'membership.update',
          }),
        })
      );

      mockPrisma.cityMembership.update.mockResolvedValue({
        ...activeVolunteer,
        status: 'paused',
      });
      const paused = await request(app.getHttpServer())
        .post(`/api/cities/${CITY_A_ID}/volunteers/${membershipId}/pause`)
        .expect(200);
      expect(paused.body.status).toBe('paused');

      mockPrisma.cityMembership.findFirst.mockResolvedValue({
        ...activeVolunteer,
        status: 'paused',
      });
      mockPrisma.cityMembership.update.mockResolvedValue({
        ...activeVolunteer,
        status: 'active',
      });
      const reactivated = await request(app.getHttpServer())
        .post(`/api/cities/${CITY_A_ID}/volunteers/${membershipId}/reactivate`)
        .expect(200);
      expect(reactivated.body.status).toBe('active');

      mockPrisma.cityMembership.findFirst.mockResolvedValue(activeVolunteer);
      mockPrisma.cityMembership.update.mockResolvedValue({
        ...activeVolunteer,
        status: 'removed',
      });
      mockPrisma.session.updateMany.mockResolvedValue({ count: 1 });
      const removed = await request(app.getHttpServer())
        .post(`/api/cities/${CITY_A_ID}/volunteers/${membershipId}/remove`)
        .expect(200);
      expect(removed.body.status).toBe('removed');
    });

    it('forbids a volunteer (403) and hides another city (404)', async () => {
      currentUser = volunteerA();
      await request(app.getHttpServer())
        .patch(`/api/cities/${CITY_A_ID}/volunteers/${membershipId}`)
        .send({ homeArea: 'Neve Erez' })
        .expect(403);
      await request(app.getHttpServer())
        .post(`/api/cities/${CITY_A_ID}/volunteers/${membershipId}/pause`)
        .expect(403);
      await request(app.getHttpServer())
        .post(`/api/cities/${CITY_A_ID}/volunteers/${membershipId}/remove`)
        .expect(403);

      currentUser = coordinatorB();
      await request(app.getHttpServer())
        .patch(`/api/cities/${CITY_A_ID}/volunteers/${membershipId}`)
        .send({ homeArea: 'Neve Erez' })
        .expect(404);
      await request(app.getHttpServer())
        .post(`/api/cities/${CITY_A_ID}/volunteers/${membershipId}/pause`)
        .expect(404);
      await request(app.getHttpServer())
        .post(`/api/cities/${CITY_A_ID}/volunteers/${membershipId}/remove`)
        .expect(404);
    });
  });
});
