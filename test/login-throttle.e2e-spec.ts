import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { configureApp } from './../src/app.setup.js';
import { PrismaService } from './../src/prisma/prisma.service.js';
import { LOGIN_LIMIT } from './../src/auth/auth.constants.js';

// the real ThrottlerGuard: the other e2e file switches it off
describe('login rate limit (e2e)', () => {
  let app: INestApplication<App>;
  const findUser = vi.fn();

  beforeAll(async () => {
    process.env.CORS_ORIGINS = 'http://localhost:5173';
    process.env.JWT_SECRET = 'e2e-secret';
    findUser.mockResolvedValue(null);

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue({ user: { findUnique: findUser } })
      .compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  const attempt = () =>
    request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'a@test.dev', password: 'wrong-pass' });

  it('does not limit the other routes', async () => {
    for (let i = 0; i <= LOGIN_LIMIT; i++) {
      await request(app.getHttpServer()).get('/api/auth/me').expect(401);
    }
  });

  it('answers 401 to wrong passwords, then 429 once the limit is used up', async () => {
    for (let i = 0; i < LOGIN_LIMIT; i++) {
      await attempt().expect(401);
    }

    await attempt().expect(429);
  });
});
