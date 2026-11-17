import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { configureApp } from './../src/app.setup.js';
import { PrismaService } from './../src/prisma/prisma.service.js';

const ORIGIN = 'http://localhost:5173';

// The real HTTP stack (prefix, validation, CORS, Swagger) with a fake database,
// so the test needs neither Docker nor a .env file.
describe('API (e2e)', () => {
  let app: INestApplication<App>;
  const findMany = vi.fn();
  const findPartSlugs = vi.fn();

  beforeAll(async () => {
    process.env.CORS_ORIGINS = ORIGIN;

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue({ category: { findMany }, part: { findMany: findPartSlugs } })
      .compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    findMany.mockReset();
    findMany.mockResolvedValue([{ slug: 'brakes', name: 'Brakes' }]);
    findPartSlugs.mockReset();
    findPartSlugs.mockResolvedValue([{ slug: 'a' }, { slug: 'b' }]);
  });

  it('serves routes under /api', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/categories')
      .expect(200);

    expect(res.body).toEqual([{ slug: 'brakes', name: 'Brakes' }]);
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
});
