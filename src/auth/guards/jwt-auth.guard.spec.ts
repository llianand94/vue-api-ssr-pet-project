import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { ACCESS_COOKIE } from '../auth.constants.js';

describe('JwtAuthGuard', () => {
  const verifyAsync = vi.fn();
  const findUnique = vi.fn();
  const guard = new JwtAuthGuard(
    { verifyAsync } as unknown as JwtService,
    { user: { findUnique } } as unknown as PrismaService,
  );

  const contextWith = (request: object) =>
    ({
      switchToHttp: () => ({ getRequest: () => request }),
    }) as unknown as ExecutionContext;

  beforeEach(() => {
    verifyAsync.mockReset();
    findUnique.mockReset();
  });

  it('rejects a request without the cookie', async () => {
    await expect(
      guard.canActivate(contextWith({ cookies: {} })),
    ).rejects.toThrow(UnauthorizedException);
    expect(verifyAsync).not.toHaveBeenCalled();
  });

  it('rejects an invalid or expired token', async () => {
    verifyAsync.mockRejectedValue(new Error('jwt expired'));
    const request = { cookies: { [ACCESS_COOKIE]: 'bad' } };

    await expect(guard.canActivate(contextWith(request))).rejects.toThrow(
      UnauthorizedException,
    );
    expect(findUnique).not.toHaveBeenCalled();
  });

  it('rejects a signed token without a numeric sub', async () => {
    verifyAsync.mockResolvedValue({ sub: 'abc' });
    const request = { cookies: { [ACCESS_COOKIE]: 't' } };

    await expect(guard.canActivate(contextWith(request))).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('rejects when the user no longer exists', async () => {
    verifyAsync.mockResolvedValue({ sub: 1 });
    findUnique.mockResolvedValue(null);
    const request = { cookies: { [ACCESS_COOKIE]: 't' } };

    await expect(guard.canActivate(contextWith(request))).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('puts the user with the fresh role from the database on the request', async () => {
    verifyAsync.mockResolvedValue({ sub: 1, role: 'ADMIN' });
    findUnique.mockResolvedValue({ id: 1, role: 'USER' });
    const request: { cookies: object; user?: unknown } = {
      cookies: { [ACCESS_COOKIE]: 't' },
    };

    await expect(guard.canActivate(contextWith(request))).resolves.toBe(true);
    expect(request.user).toEqual({ id: 1, role: 'USER' });
    expect(verifyAsync).toHaveBeenCalledWith('t', { algorithms: ['HS256'] });
  });
});
