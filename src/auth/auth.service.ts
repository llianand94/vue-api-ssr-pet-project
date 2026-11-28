import {
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { LoginDto } from './dto/login.dto.js';
import { PrismaService } from '../prisma/prisma.service.js';
import argon2 from 'argon2';
import { JwtService } from '@nestjs/jwt';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    const isValid =
      user?.passwordHash &&
      (await argon2.verify(user.passwordHash, dto.password));
    if (!isValid) throw new UnauthorizedException();
    const token = await this.jwt.signAsync({ sub: user.id, role: user.role });

    return { id: user.id, email: user.email, role: user.role, token };
  }
}
