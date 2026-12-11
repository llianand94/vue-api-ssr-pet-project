import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { PrismaService } from '../../prisma/prisma.service.js';
import type {
  AuthRequest,
  AuthUser,
} from '../../common/auth-user.interface.js';
import { ACCESS_COOKIE } from '../auth.constants.js';

// AUTH_ROLE_CACHE_MS: how long (ms) a user found in the database is remembered.
// Anything that is not a positive whole number means "off": every request reads the database.
export function parseRoleCacheTtl(value: string | undefined): number {
  return /^\d+$/.test(value?.trim() ?? '') ? Number(value!.trim()) : 0;
}

const CACHE_MAX_USERS = 1000;

@Injectable()
export class JwtAuthGuard implements CanActivate {
  // Nest builds one guard per module that uses it, so the cache is shared by all of them
  private static readonly cache = new Map<
    number,
    { user: AuthUser; expires: number }
  >();

  static clearCache() {
    JwtAuthGuard.cache.clear();
  }

  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthRequest>();
    const token = this.extractToken(request);
    if (!token) throw new UnauthorizedException();

    let sub: unknown;
    try {
      // pin the algorithm so a token cannot choose its own
      ({ sub } = await this.jwt.verifyAsync<{ sub: unknown }>(token, {
        algorithms: ['HS256'],
      }));
    } catch {
      throw new UnauthorizedException();
    }
    if (typeof sub !== 'number') throw new UnauthorizedException();

    // the role comes from the database, not from the token: a demoted or
    // deleted user loses access at once instead of when the token expires.
    // Outside the try on purpose: a database failure is a 500, not a 401.
    const user = await this.findUser(sub);
    if (!user) throw new UnauthorizedException();

    request.user = user;
    return true;
  }

  // With AUTH_ROLE_CACHE_MS set, a user found in the database is remembered for that long:
  // a demoted or deleted user keeps access for at most that long. Only a found user is
  // remembered, and a database error is never cached.
  private async findUser(id: number): Promise<AuthUser | null> {
    const cache = JwtAuthGuard.cache;
    const ttl = parseRoleCacheTtl(
      this.config.get<string>('AUTH_ROLE_CACHE_MS'),
    );
    const now = Date.now();

    if (ttl > 0) {
      const hit = cache.get(id);
      // a copy: whatever happens to request.user must not change the cached one
      if (hit && hit.expires > now) return { ...hit.user };
    }

    const user = await this.prisma.user.findUnique({
      where: { id },
      select: { id: true, role: true },
    });

    if (user && ttl > 0) {
      if (cache.size >= CACHE_MAX_USERS) {
        for (const [key, entry] of cache) {
          if (entry.expires <= now) cache.delete(key);
        }
        if (cache.size >= CACHE_MAX_USERS) cache.clear();
      }
      cache.set(id, { user: { ...user }, expires: now + ttl });
    } else {
      cache.delete(id);
    }
    return user;
  }

  private extractToken(request: Request): string | undefined {
    return request.cookies?.[ACCESS_COOKIE];
  }
}
