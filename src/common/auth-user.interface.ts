import type { Request } from 'express';
import { Role } from '../generated/prisma/enums.js';

export interface AuthUser {
  id: number;
  role: Role;
}

export type AuthRequest = Request & { user: AuthUser };
