import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { JwtModule } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import {
  ACCESS_TTL_SECONDS,
  LOGIN_LIMIT,
  LOGIN_WINDOW_MS,
} from './auth.constants.js';

@Module({
  imports: [
    // only the login route uses it (@UseGuards(ThrottlerGuard)): there is no global guard,
    // so the public catalog and the admin are not limited
    ThrottlerModule.forRoot([{ ttl: LOGIN_WINDOW_MS, limit: LOGIN_LIMIT }]),
    JwtModule.registerAsync({
      inject: [ConfigService],
      global: true,
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow('JWT_SECRET'),
        signOptions: { expiresIn: ACCESS_TTL_SECONDS },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService],
})
export class AuthModule {}
