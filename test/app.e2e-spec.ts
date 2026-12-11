import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { configureApp } from './../src/app.setup.js';
import { PrismaService } from './../src/prisma/prisma.service.js';
import argon2 from 'argon2';
import { ThrottlerGuard } from '@nestjs/throttler';
import { JwtAuthGuard } from './../src/auth/guards/jwt-auth.guard.js';
import { adminPartRow, createPartDto } from './fixtures/part.js';

const ORIGIN = 'http://localhost:5173';

// The real HTTP stack (prefix, validation, CORS, Swagger) with a fake database,
// so the test needs neither Docker nor a .env file.
describe('API (e2e)', () => {
  let app: INestApplication<App>;
  const findMany = vi.fn();
  const findPartSlugs = vi.fn();
  const findPart = vi.fn();
  const findUser = vi.fn();
  const updatePart = vi.fn();
  const deleteFitments = vi.fn();
  const createFitments = vi.fn();
  const deleteNumbers = vi.fn();
  const createNumbers = vi.fn();
  const createPart = vi.fn();
  const deletePart = vi.fn();
  const countParts = vi.fn();
  const findVehicles = vi.fn();

  const password = 'secret-pass';
  const users = {
    admin: { id: 1, email: 'admin@test.dev', role: 'ADMIN' },
    user: { id: 2, email: 'user@test.dev', role: 'USER' },
    demo: { id: 3, email: 'demo@test.dev', role: 'DEMO' },
  };

  // logs in through the real endpoint and returns the Set-Cookie header
  async function login(email: string): Promise<string[]> {
    const res = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email, password })
      .expect(200);
    return res.headers['set-cookie'] as unknown as string[];
  }

  beforeAll(async () => {
    process.env.CORS_ORIGINS = ORIGIN;
    process.env.JWT_SECRET = 'e2e-secret';
    const passwordHash = await argon2.hash(password);
    // login finds the user by email, the guard by id
    findUser.mockImplementation(
      async ({ where }: { where: { email?: string; id?: number } }) => {
        const found = Object.values(users).find(
          (u) => u.email === where.email || u.id === where.id,
        );
        return found && { ...found, passwordHash };
      },
    );

    // the update runs in a transaction: the callback gets the same fake as its client
    const db = {
      category: { findMany },
      vehicle: { findMany: findVehicles },
      part: {
        findMany: findPartSlugs,
        findUnique: findPart,
        update: updatePart,
        create: createPart,
        delete: deletePart,
        count: countParts,
      },
      fitment: { deleteMany: deleteFitments, createMany: createFitments },
      partNumber: { deleteMany: deleteNumbers, createMany: createNumbers },
      $transaction: (callback: (tx: unknown) => unknown) => callback(db),
      // the full-text part of the search
      $queryRaw: vi.fn().mockResolvedValue([]),
      user: { findUnique: findUser },
    };

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      // every test logs in: the limit is tested in login-throttle.e2e-spec.ts
      .overrideGuard(ThrottlerGuard)
      .useValue({ canActivate: () => true })
      .overrideProvider(PrismaService)
      .useValue(db)
      .compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    // a role cache turned on in .env must not carry a user from one test to the next
    JwtAuthGuard.clearCache();
    findMany.mockReset();
    findMany.mockResolvedValue([{ id: 1, slug: 'brakes', name: 'Brakes' }]);
    findPartSlugs.mockReset();
    findPartSlugs.mockResolvedValue([{ slug: 'a' }, { slug: 'b' }]);
  });

  it('serves routes under /api', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/categories')
      .expect(200);

    expect(res.body).toEqual([{ id: 1, slug: 'brakes', name: 'Brakes' }]);
  });

  it('does not serve routes without the prefix', async () => {
    await request(app.getHttpServer()).get('/categories').expect(404);
  });

  it('allows the configured origin and nobody else', async () => {
    const allowed = await request(app.getHttpServer())
      .get('/api/categories')
      .set('Origin', ORIGIN);
    const other = await request(app.getHttpServer())
      .get('/api/categories')
      .set('Origin', 'http://evil.example');

    expect(allowed.headers['access-control-allow-origin']).toBe(ORIGIN);
    expect(other.headers['access-control-allow-origin']).toBeUndefined();
  });

  // 'slugs' must be declared before ':slug', otherwise it is taken for a slug
  it('serves /api/parts/slugs as a list of strings', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/parts/slugs')
      .expect(200);

    expect(res.body).toEqual(['a', 'b']);
  });

  it('serves a part with all its part numbers', async () => {
    findPart.mockReset();
    findPart.mockResolvedValue({
      id: 1,
      slug: 'brake-pads-bosch',
      name: 'Front brake pads',
      brand: 'Bosch',
      description: 'Front brake pad set',
      price: null,
      category: { slug: 'brakes' },
      partNumbers: [{ number: '0 986 494 105' }, { number: '1302-7541' }],
    });

    const res = await request(app.getHttpServer())
      .get('/api/parts/brake-pads-bosch')
      .expect(200);

    expect(res.body).toMatchObject({
      slug: 'brake-pads-bosch',
      partNumber: '0 986 494 105',
      partNumbers: ['0 986 494 105', '1302-7541'],
    });
  });

  it('rejects a repeated query param with 400', async () => {
    await request(app.getHttpServer())
      .get('/api/parts?make=bmw&make=vw')
      .expect(400);
  });

  it('documents the routes with the /api prefix', async () => {
    const res = await request(app.getHttpServer())
      .get('/docs-json')
      .expect(200);

    const paths = Object.keys(res.body.paths);
    expect(paths.length).toBeGreaterThan(0);
    expect(paths.every((path) => path.startsWith('/api/'))).toBe(true);
  });

  describe('admin part', () => {
    const part = {
      id: 1,
      slug: 'a',
      name: 'A',
      brand: 'B',
      description: 'D',
      price: null,
      categoryId: 1,
      specs: null,
      partNumbers: [{ number: '1 2' }],
      fitments: [{ vehicle: { id: 3, make: 'BMW' } }],
    };

    beforeEach(() => findPart.mockResolvedValue(part));

    it('answers 401 without a cookie', async () => {
      await request(app.getHttpServer()).get('/api/admin/parts/1').expect(401);
    });

    it('answers 403 to a plain user', async () => {
      const cookie = await login(users.user.email);
      await request(app.getHttpServer())
        .get('/api/admin/parts/1')
        .set('Cookie', cookie)
        .expect(403);
    });

    it('gives an admin the whole part', async () => {
      const cookie = await login(users.admin.email);
      const res = await request(app.getHttpServer())
        .get('/api/admin/parts/1')
        .set('Cookie', cookie)
        .expect(200);

      expect(res.body).toMatchObject({
        id: 1,
        partNumbers: ['1 2'],
        vehicles: [{ id: 3, make: 'BMW' }],
      });
    });

    it('answers 404 for a missing part and 400 for a bad id', async () => {
      const cookie = await login(users.admin.email);
      findPart.mockResolvedValue(null);
      await request(app.getHttpServer())
        .get('/api/admin/parts/99')
        .set('Cookie', cookie)
        .expect(404);
      await request(app.getHttpServer())
        .get('/api/admin/parts/abc')
        .set('Cookie', cookie)
        .expect(400);
    });
  });

  describe('admin part update', () => {
    // the body the admin form sends
    const body = {
      slug: 'oil-filter-mann',
      name: 'Oil filter',
      brand: 'MANN-FILTER',
      description: 'Spin-on oil filter',
      price: null,
      categoryId: 2,
      vehicleIds: [3, 6],
    };
    beforeEach(() => {
      updatePart.mockReset();
      createNumbers.mockReset();
    });

    it('answers 401 without a cookie', async () => {
      await request(app.getHttpServer())
        .patch('/api/admin/parts/2')
        .send(body)
        .expect(401);
      expect(updatePart).not.toHaveBeenCalled();
    });

    it('answers 403 to a plain user', async () => {
      const cookie = await login(users.user.email);
      await request(app.getHttpServer())
        .patch('/api/admin/parts/2')
        .set('Cookie', cookie)
        .send(body)
        .expect(403);
      expect(updatePart).not.toHaveBeenCalled();
    });

    it('updates the part for an admin and answers 204 without a body', async () => {
      const cookie = await login(users.admin.email);
      const res = await request(app.getHttpServer())
        .patch('/api/admin/parts/2')
        .set('Cookie', cookie)
        .send(body)
        .expect(204);

      expect(res.body).toEqual({});
      expect(updatePart).toHaveBeenCalledTimes(1);
    });

    it('passes the part numbers on to the database', async () => {
      const cookie = await login(users.admin.email);
      await request(app.getHttpServer())
        .patch('/api/admin/parts/2')
        .set('Cookie', cookie)
        .send({ partNumbers: ['W 712/95'] })
        .expect(204);

      expect(deleteNumbers).toHaveBeenCalledWith({ where: { partId: 2 } });
      expect(createNumbers).toHaveBeenCalledWith({
        data: [{ number: 'W 712/95', numberNormalized: 'W71295', partId: 2 }],
      });
    });

    it('answers 400 and writes nothing for invalid fields', async () => {
      const cookie = await login(users.admin.email);
      for (const bad of [
        { vehicleIds: ['a'] },
        { name: null },
        { categoryId: 1.5 },
        { partNumbers: [''] },
        { partNumbers: null },
        { partNumbers: ['a', 'a'] },
      ]) {
        await request(app.getHttpServer())
          .patch('/api/admin/parts/2')
          .set('Cookie', cookie)
          .send(bad)
          .expect(400);
      }
      expect(updatePart).not.toHaveBeenCalled();
    });
  });

  describe('admin part create', () => {
    beforeEach(() => {
      createPart.mockReset();
      createPart.mockResolvedValue(adminPartRow());
    });

    it('creates the part for an admin and returns it', async () => {
      const dto = createPartDto();
      const cookie = await login(users.admin.email);
      const res = await request(app.getHttpServer())
        .post('/api/admin/parts')
        .set('Cookie', cookie)
        .send(dto)
        .expect(201);

      expect(res.body).toMatchObject({
        id: 1,
        slug: dto.slug,
        name: dto.name,
        description: dto.description,
        price: dto.price,
        partNumbers: dto.partNumbers,
        vehicles: expect.arrayContaining(
          dto.vehicleIds!.map((id) => expect.objectContaining({ id })),
        ),
      });

      expect(createPart).toHaveBeenCalledTimes(1);
      expect(createPart.mock.calls[0][0].data).toMatchObject({
        slug: dto.slug,
        partNumbers: {
          create: [
            { number: dto.partNumbers![0] },
            { number: dto.partNumbers![1] },
          ],
        },
        fitments: {
          createMany: { data: [{ vehicleId: 3 }, { vehicleId: 5 }] },
        },
      });
    });

    it('answers 401 without a cookie', async () => {
      await request(app.getHttpServer())
        .post('/api/admin/parts')
        .send(createPartDto())
        .expect(401);
      expect(createPart).not.toHaveBeenCalled();
    });

    it('answers 403 to a plain user', async () => {
      const cookie = await login(users.user.email);
      await request(app.getHttpServer())
        .post('/api/admin/parts')
        .set('Cookie', cookie)
        .send(createPartDto())
        .expect(403);
      expect(createPart).not.toHaveBeenCalled();
    });

    it('answers 400 and writes nothing for an invalid body', async () => {
      const cookie = await login(users.admin.email);
      for (const bad of [
        createPartDto({ slug: undefined }),
        createPartDto({ slug: 'Bad Slug' }),
        createPartDto({ price: 1.999 }),
        createPartDto({ categoryId: 1.5 }),
        createPartDto({ vehicleIds: [3, 3] }),
        createPartDto({ partNumbers: [''] }),
      ]) {
        await request(app.getHttpServer())
          .post('/api/admin/parts')
          .set('Cookie', cookie)
          .send(bad)
          .expect(400);
      }
      expect(createPart).not.toHaveBeenCalled();
    });
  });

  describe('admin parts list', () => {
    const listed = {
      id: 1,
      slug: 'brake-pads-bosch',
      name: 'Front brake pads',
      brand: 'Bosch',
      description: 'Front brake pad set',
      price: null,
      category: { slug: 'brakes' },
      partNumbers: [{ number: '0 986 494 105', numberNormalized: '0986494105' }],
    };

    beforeEach(() => {
      findPartSlugs.mockResolvedValue([listed]);
      countParts.mockReset();
      countParts.mockResolvedValue(1);
    });

    it('answers 401 without a cookie', async () => {
      await request(app.getHttpServer()).get('/api/admin/parts').expect(401);
      expect(findPartSlugs).not.toHaveBeenCalled();
    });

    it('answers 403 to a plain user', async () => {
      const cookie = await login(users.user.email);
      await request(app.getHttpServer())
        .get('/api/admin/parts')
        .set('Cookie', cookie)
        .expect(403);
      expect(findPartSlugs).not.toHaveBeenCalled();
    });

    it('lists the parts as a page, without q it is not a search', async () => {
      const cookie = await login(users.admin.email);
      const res = await request(app.getHttpServer())
        .get('/api/admin/parts')
        .set('Cookie', cookie)
        .expect(200);

      expect(res.body).toMatchObject({ total: 1, page: 1, pageSize: 2 });
      expect(res.body.items[0]).toMatchObject({
        slug: 'brake-pads-bosch',
        partNumber: '0 986 494 105',
        categorySlug: 'brakes',
      });
      expect(findPartSlugs.mock.calls[0][0].where).not.toHaveProperty('OR');
    });

    it('searches when q is given', async () => {
      const cookie = await login(users.admin.email);
      await request(app.getHttpServer())
        .get('/api/admin/parts?q=bosch&category=brakes')
        .set('Cookie', cookie)
        .expect(200);

      expect(findPartSlugs.mock.calls[0][0].where).toMatchObject({
        category: { slug: 'brakes' },
        OR: expect.any(Array),
      });
    });

    it('rejects a repeated q with 400', async () => {
      const cookie = await login(users.admin.email);
      await request(app.getHttpServer())
        .get('/api/admin/parts?q=a&q=b')
        .set('Cookie', cookie)
        .expect(400);
      expect(findPartSlugs).not.toHaveBeenCalled();
    });
  });

  describe('admin import', () => {
    const header = 'slug,name,brand,description,category,partNumbers';
    const csv = (...rows: string[]) => Buffer.from([header, ...rows].join('\n'));
    const row = (slug: string, category = 'brakes') =>
      `${slug},Pads,Bosch,Front pads,${category},0 986 494 105`;

    beforeEach(() => {
      createPart.mockReset();
      createPart.mockResolvedValue(adminPartRow());
      findVehicles.mockReset();
      findVehicles.mockResolvedValue([]);
      // nothing in the database yet: every row is a new part
      findPartSlugs.mockResolvedValue([]);
    });

    it('answers 401 without a cookie', async () => {
      await request(app.getHttpServer())
        .post('/api/admin/import')
        .attach('file', csv(row('a')), 'parts.csv')
        .expect(401);
      expect(createPart).not.toHaveBeenCalled();
    });

    it('answers 403 to a plain user', async () => {
      const cookie = await login(users.user.email);
      await request(app.getHttpServer())
        .post('/api/admin/import')
        .set('Cookie', cookie)
        .attach('file', csv(row('a')), 'parts.csv')
        .expect(403);
      expect(createPart).not.toHaveBeenCalled();
    });

    it('imports the rows and reports the counts', async () => {
      const cookie = await login(users.admin.email);
      const res = await request(app.getHttpServer())
        .post('/api/admin/import')
        .set('Cookie', cookie)
        .attach('file', csv(row('a'), row('b')), 'parts.csv')
        .expect(200);

      expect(res.body).toEqual({ created: 2, updated: 0, errors: [] });
      expect(createPart).toHaveBeenCalledTimes(2);
      expect(createPart.mock.calls[0][0].data).toMatchObject({
        slug: 'a',
        categoryId: 1,
        partNumbers: { create: [{ number: '0 986 494 105' }] },
      });
    });

    it('reports a bad row and imports the others', async () => {
      const cookie = await login(users.admin.email);
      const res = await request(app.getHttpServer())
        .post('/api/admin/import')
        .set('Cookie', cookie)
        .attach('file', csv(row('a'), row('b', 'tyres'), row('c')), 'parts.csv')
        .expect(200);

      expect(res.body).toEqual({
        created: 2,
        updated: 0,
        errors: [{ row: 3, message: 'Unknown category "tyres"' }],
      });
    });

    it('answers 400 without a file', async () => {
      const cookie = await login(users.admin.email);
      await request(app.getHttpServer())
        .post('/api/admin/import')
        .set('Cookie', cookie)
        .expect(400);
    });

    it('answers 413 for a file over 2 MB and takes a file of exactly 2 MB', async () => {
      const cookie = await login(users.admin.email);
      const padded = (size: number) =>
        Buffer.concat([csv(row('a')), Buffer.alloc(size - csv(row('a')).length, '\n')]);

      await request(app.getHttpServer())
        .post('/api/admin/import')
        .set('Cookie', cookie)
        .attach('file', padded(2 * 1024 * 1024 + 1), 'big.csv')
        .expect(413);
      await request(app.getHttpServer())
        .post('/api/admin/import')
        .set('Cookie', cookie)
        .attach('file', padded(2 * 1024 * 1024), 'edge.csv')
        .expect(200);
    });

    it('answers 400 when the file is in the wrong field', async () => {
      const cookie = await login(users.admin.email);
      await request(app.getHttpServer())
        .post('/api/admin/import')
        .set('Cookie', cookie)
        .attach('document', csv(row('a')), 'parts.csv')
        .expect(400);
      expect(createPart).not.toHaveBeenCalled();
    });

    it('answers 400 for a file that is not UTF-8', async () => {
      const cookie = await login(users.admin.email);
      const windows1251 = Buffer.concat([
        Buffer.from(`${header}\na,`),
        Buffer.from([0xca, 0xee, 0xeb, 0xee, 0xe4, 0xea, 0xe8]),
        Buffer.from(',Bosch,Pads,brakes,1'),
      ]);
      const res = await request(app.getHttpServer())
        .post('/api/admin/import')
        .set('Cookie', cookie)
        .attach('file', windows1251, 'parts.csv')
        .expect(400);

      expect(res.body.message).toBe('The file must be UTF-8 text');
      expect(createPart).not.toHaveBeenCalled();
    });

    it('answers 400 and writes nothing for a wrong header', async () => {
      const cookie = await login(users.admin.email);
      const res = await request(app.getHttpServer())
        .post('/api/admin/import')
        .set('Cookie', cookie)
        .attach('file', Buffer.from('slug,colour\na,red'), 'parts.csv')
        .expect(400);

      expect(res.body.message).toMatch(/Unknown column: colour/);
      expect(createPart).not.toHaveBeenCalled();
    });
  });

  // the read-only demo account: it can look at the admin, it cannot change anything
  describe('demo role', () => {
    let cookie: string[];

    beforeEach(async () => {
      cookie = await login(users.demo.email);
      findPart.mockResolvedValue(adminPartRow());
      findPartSlugs.mockResolvedValue([]);
      countParts.mockReset();
      countParts.mockResolvedValue(0);
      updatePart.mockReset();
      createPart.mockReset();
      deletePart.mockReset();
    });

    it('is a session: /auth/me answers 200 with the DEMO role', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Cookie', cookie)
        .expect(200);

      // the fake database ignores `select`, so only the fields that matter are compared
      expect(res.body).toMatchObject({ id: users.demo.id, role: 'DEMO' });
    });

    it('reads the parts list and one part', async () => {
      await request(app.getHttpServer())
        .get('/api/admin/parts')
        .set('Cookie', cookie)
        .expect(200);
      await request(app.getHttpServer())
        .get('/api/admin/parts/1')
        .set('Cookie', cookie)
        .expect(200);
    });

    it('cannot create, update or delete a part: 403 and the database is not touched', async () => {
      const server = app.getHttpServer();
      await request(server)
        .post('/api/admin/parts')
        .set('Cookie', cookie)
        .send(createPartDto())
        .expect(403);
      await request(server)
        .patch('/api/admin/parts/1')
        .set('Cookie', cookie)
        .send({ name: 'New name' })
        .expect(403);
      await request(server)
        .delete('/api/admin/parts/1')
        .set('Cookie', cookie)
        .expect(403);

      expect(createPart).not.toHaveBeenCalled();
      expect(updatePart).not.toHaveBeenCalled();
      expect(deletePart).not.toHaveBeenCalled();
    });

    it('cannot import a CSV: 403', async () => {
      await request(app.getHttpServer())
        .post('/api/admin/import')
        .set('Cookie', cookie)
        .attach('file', Buffer.from('slug,name\na,A'), 'parts.csv')
        .expect(403);

      expect(createPart).not.toHaveBeenCalled();
    });
  });

  describe('admin part delete', () => {
    beforeEach(() => {
      deletePart.mockReset();
      deletePart.mockResolvedValue(undefined);
    });

    it('answers 401 without a cookie', async () => {
      await request(app.getHttpServer()).delete('/api/admin/parts/2').expect(401);
      expect(deletePart).not.toHaveBeenCalled();
    });

    it('answers 403 to a plain user', async () => {
      const cookie = await login(users.user.email);
      await request(app.getHttpServer())
        .delete('/api/admin/parts/2')
        .set('Cookie', cookie)
        .expect(403);
      expect(deletePart).not.toHaveBeenCalled();
    });

    it('deletes the part for an admin and answers 204 without a body', async () => {
      const cookie = await login(users.admin.email);
      const res = await request(app.getHttpServer())
        .delete('/api/admin/parts/2')
        .set('Cookie', cookie)
        .expect(204);

      expect(res.body).toEqual({});
      expect(deletePart).toHaveBeenCalledTimes(1);
      expect(deletePart).toHaveBeenCalledWith({ where: { id: 2 } });
    });
  });

  it('does not put the token in the login body and sets an httpOnly cookie', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: users.admin.email, password })
      .expect(200);

    expect(res.body).toEqual(users.admin);
    expect(res.headers['set-cookie'][0]).toMatch(/access_token=.*HttpOnly/);
  });
});
