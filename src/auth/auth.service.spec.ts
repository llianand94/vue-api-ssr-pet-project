import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { JwtService } from '@nestjs/jwt';
import argon2 from 'argon2';
import { UnauthorizedException } from '@nestjs/common';

describe('AuthService', () => {
  let service: AuthService;
  let jwt: JwtService;
  const findUnique = vi.fn();
  const signAsync = vi.fn();

  const password = '12345';
  let passwordHash;
  let user: { id: number; email: string; passwordHash: string; role: string };

  beforeAll(async () => {
    passwordHash = await argon2.hash(password);
    user = { id: 1, email: 'some@email.com', passwordHash, role: 'ADMIN' };
  });
  beforeEach(async () => {
    findUnique.mockReset();
    signAsync.mockReset();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: { user: { findUnique } } },
        { provide: JwtService, useValue: { signAsync } },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
  it('correct pass return token', async () => {
    findUnique.mockResolvedValue(user);
    const token = 'some_token';
    signAsync.mockResolvedValue(token);

    await expect(
      service.login({ email: user.email, password }),
    ).resolves.toEqual({
      email: user.email,
      id: user.id,
      role: user.role,
      token,
    });
    expect(signAsync).toHaveBeenCalledWith({ sub: user.id, role: user.role });
  });
  it('uncorrect password return 401', async () => {
    const uncorrectPass = '11111';
    findUnique.mockResolvedValue(user);

    await expect(
      service.login({ email: user.email, password: uncorrectPass }),
    ).rejects.toThrow(UnauthorizedException);
    expect(signAsync).not.toHaveBeenCalled();
  });
  it('user not found', async () => {
    findUnique.mockResolvedValue(null);

    await expect(
      service.login({ email: 'not_existed@email.com', password: '11111' }),
    ).rejects.toThrow(UnauthorizedException);
    expect(signAsync).not.toHaveBeenCalled();
  });
});
