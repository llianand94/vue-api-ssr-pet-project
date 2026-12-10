import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { ThrottlerGuard } from '@nestjs/throttler';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { ACCESS_COOKIE } from './auth.constants.js';

describe('AuthController', () => {
  let controller: AuthController;
  const login = vi.fn();
  const configGet = vi.fn();
  const res = { cookie: vi.fn(), clearCookie: vi.fn() };

  beforeEach(async () => {
    login.mockReset();
    configGet.mockReset();
    res.cookie.mockReset();
    res.clearCookie.mockReset();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        { provide: AuthService, useValue: { login } },
        { provide: ConfigService, useValue: { get: configGet } },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ThrottlerGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AuthController>(AuthController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('login sets an httpOnly cookie and keeps the token out of the body', async () => {
    login.mockResolvedValue({
      id: 1,
      email: 'a@b.c',
      role: 'ADMIN',
      token: 't',
    });

    const body = await controller.login(
      { email: 'a@b.c', password: 'x' },
      res as never,
    );

    expect(body).toEqual({ id: 1, email: 'a@b.c', role: 'ADMIN' });
    expect(res.cookie).toHaveBeenCalledWith(
      ACCESS_COOKIE,
      't',
      expect.objectContaining({
        httpOnly: true,
        sameSite: 'lax',
        secure: false,
      }),
    );
  });

  it('login marks the cookie secure in production', async () => {
    configGet.mockReturnValue('production');
    login.mockResolvedValue({
      id: 1,
      email: 'a@b.c',
      role: 'ADMIN',
      token: 't',
    });

    await controller.login({ email: 'a@b.c', password: 'x' }, res as never);

    expect(res.cookie).toHaveBeenCalledWith(
      ACCESS_COOKIE,
      't',
      expect.objectContaining({ secure: true }),
    );
  });

  it('logout clears the cookie with the same path and flags', async () => {
    await controller.logout(res as never);

    expect(res.clearCookie).toHaveBeenCalledWith(
      ACCESS_COOKIE,
      expect.objectContaining({ path: '/', httpOnly: true, sameSite: 'lax' }),
    );
  });

  it('me returns the user from the request', async () => {
    const user = { id: 1, role: 'ADMIN' as const };
    await expect(controller.getMe({ user } as never)).resolves.toEqual(user);
  });
});
