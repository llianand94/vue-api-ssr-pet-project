import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { LoginDto } from './dto/login.dto.js';
import { AuthService } from './auth.service.js';
import { RolesGuard } from './guards/roles.guard.js';
import { Roles } from './decorators/roles.decorator.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import type { Response } from 'express';
import { ConfigService } from '@nestjs/config';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { AuthRequest } from '../common/auth-user.interface.js';
import { Role } from '../generated/prisma/enums.js';
import {
  ACCESS_COOKIE,
  ACCESS_TTL_SECONDS,
  baseCookieOptions,
} from './auth.constants.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly config: ConfigService,
  ) {}

  private get isProd(): boolean {
    return this.config.get('NODE_ENV') === 'production';
  }

  @Post('login')
  @UseGuards(ThrottlerGuard)
  @HttpCode(200)
  async login(
    @Body() body: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ id: number; email: string; role: Role }> {
    const { token, ...rest } = await this.authService.login(body);
    res.cookie(ACCESS_COOKIE, token, {
      ...baseCookieOptions(this.isProd),
      maxAge: ACCESS_TTL_SECONDS * 1000,
    });
    return rest;
  }

  @Get('me')
  @Roles(['ADMIN', 'DEMO'])
  @UseGuards(JwtAuthGuard, RolesGuard)
  async getMe(@Req() request: AuthRequest) {
    return request.user;
  }

  @Post('logout')
  @HttpCode(204)
  async logout(@Res({ passthrough: true }) res: Response) {
    res.clearCookie(ACCESS_COOKIE, baseCookieOptions(this.isProd));
  }
}
