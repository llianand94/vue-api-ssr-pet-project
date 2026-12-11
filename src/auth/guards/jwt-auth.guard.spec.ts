import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { JwtAuthGuard, parseRoleCacheTtl } from './jwt-auth.guard.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { ACCESS_COOKIE } from '../auth.constants.js';

describe('JwtAuthGuard', () => {
  const verifyAsync = vi.fn();
  const findUnique = vi.fn();
  const configGet = vi.fn();
  const guard = new JwtAuthGuard(
    { verifyAsync } as unknown as JwtService,
    { user: { findUnique } } as unknown as PrismaService,
    { get: configGet } as unknown as ConfigService,
  );

  const contextWith = (request: object) =>
    ({
      switchToHttp: () => ({ getRequest: () => request }),
    }) as unknown as ExecutionContext;

  beforeEach(() => {
    verifyAsync.mockReset();
    findUnique.mockReset();
    configGet.mockReset();
    JwtAuthGuard.clearCache();
  });

  afterEach(() => {
    vi.useRealTimers();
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

  describe('role cache (AUTH_ROLE_CACHE_MS)', () => {
    const request = () => ({ cookies: { [ACCESS_COOKIE]: 't' } });
    const withTtl = (ms: string | undefined) =>
      configGet.mockImplementation((key: string) =>
        key === 'AUTH_ROLE_CACHE_MS' ? ms : undefined,
      );

    beforeEach(() => {
      vi.useFakeTimers();
      verifyAsync.mockResolvedValue({ sub: 1 });
      findUnique.mockResolvedValue({ id: 1, role: 'ADMIN' });
    });

    it('is off by default: every request reads the database', async () => {
      withTtl(undefined);

      await guard.canActivate(contextWith(request()));
      await guard.canActivate(contextWith(request()));

      expect(findUnique).toHaveBeenCalledTimes(2);
    });

    it('remembers the user for the given time', async () => {
      withTtl('30000');

      await guard.canActivate(contextWith(request()));
      vi.advanceTimersByTime(29_999);
      const second = request() as { cookies: object; user?: unknown };
      await guard.canActivate(contextWith(second));

      expect(findUnique).toHaveBeenCalledTimes(1);
      expect(second.user).toEqual({ id: 1, role: 'ADMIN' });
    });

    it('reads the database again when the time is up, and picks up a new role', async () => {
      withTtl('30000');
      await guard.canActivate(contextWith(request()));

      vi.advanceTimersByTime(30_000);
      findUnique.mockResolvedValue({ id: 1, role: 'USER' });
      const again = request() as { cookies: object; user?: unknown };
      await guard.canActivate(contextWith(again));

      expect(findUnique).toHaveBeenCalledTimes(2);
      expect(again.user).toEqual({ id: 1, role: 'USER' });
    });

    it('still verifies the token on every request', async () => {
      withTtl('30000');
      await guard.canActivate(contextWith(request()));

      verifyAsync.mockRejectedValue(new Error('jwt expired'));

      await expect(guard.canActivate(contextWith(request()))).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('does not remember a missing user', async () => {
      withTtl('30000');
      findUnique.mockResolvedValue(null);

      await expect(guard.canActivate(contextWith(request()))).rejects.toThrow(
        UnauthorizedException,
      );
      findUnique.mockResolvedValue({ id: 1, role: 'ADMIN' });

      await expect(guard.canActivate(contextWith(request()))).resolves.toBe(
        true,
      );
      expect(findUnique).toHaveBeenCalledTimes(2);
    });

    it('does not remember a database error', async () => {
      withTtl('30000');
      findUnique.mockRejectedValueOnce(new Error('connection lost'));

      await expect(guard.canActivate(contextWith(request()))).rejects.toThrow(
        'connection lost',
      );
      await expect(guard.canActivate(contextWith(request()))).resolves.toBe(
        true,
      );
      expect(findUnique).toHaveBeenCalledTimes(2);
    });

    it('keeps users apart', async () => {
      withTtl('30000');
      await guard.canActivate(contextWith(request()));

      verifyAsync.mockResolvedValue({ sub: 2 });
      findUnique.mockResolvedValue({ id: 2, role: 'DEMO' });
      const other = request() as { cookies: object; user?: unknown };
      await guard.canActivate(contextWith(other));

      expect(findUnique).toHaveBeenCalledTimes(2);
      expect(other.user).toEqual({ id: 2, role: 'DEMO' });
    });

    it('gives each request its own copy of the user', async () => {
      withTtl('30000');
      const first = request() as { cookies: object; user?: { role: string } };
      await guard.canActivate(contextWith(first));
      first.user!.role = 'USER';

      const second = request() as { cookies: object; user?: unknown };
      await guard.canActivate(contextWith(second));

      expect(second.user).toEqual({ id: 1, role: 'ADMIN' });
    });
  });

  describe('parseRoleCacheTtl', () => {
    it.each([
      ['30000', 30000],
      [' 500 ', 500],
      ['0', 0],
      [undefined, 0],
      ['', 0],
      ['-5', 0],
      ['1.5', 0],
      ['abc', 0],
      ['30s', 0],
    ])('reads %j as %d (anything unusable means off)', (value, expected) => {
      expect(parseRoleCacheTtl(value)).toBe(expected);
    });
  });
});
