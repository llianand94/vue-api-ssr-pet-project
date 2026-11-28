import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { AuthRequest } from '../../common/auth-user.interface.js';
import { ACCESS_COOKIE } from '../auth.constants.js';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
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
    const user = await this.prisma.user.findUnique({
      where: { id: sub },
      select: { id: true, role: true },
    });
    if (!user) throw new UnauthorizedException();

    request.user = user;
    return true;
  }

  private extractToken(request: Request): string | undefined {
    return request.cookies?.[ACCESS_COOKIE];
  }
}
