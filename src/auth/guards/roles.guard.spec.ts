import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard.js';

describe('RolesGuard', () => {
  const getAllAndOverride = vi.fn();
  const guard = new RolesGuard({ getAllAndOverride } as unknown as Reflector);

  const contextWith = (user?: { role: string }) =>
    ({
      getHandler: () => undefined,
      getClass: () => undefined,
      switchToHttp: () => ({ getRequest: () => ({ user }) }),
    }) as unknown as ExecutionContext;

  beforeEach(() => getAllAndOverride.mockReset());

  it('lets everyone in when no roles are required', () => {
    getAllAndOverride.mockReturnValue(undefined);
    expect(guard.canActivate(contextWith())).toBe(true);
  });

  it('allows a user whose role is in the list', () => {
    getAllAndOverride.mockReturnValue(['USER', 'ADMIN']);
    expect(guard.canActivate(contextWith({ role: 'USER' }))).toBe(true);
  });

  it('denies a user whose role is not in the list', () => {
    getAllAndOverride.mockReturnValue(['ADMIN']);
    expect(guard.canActivate(contextWith({ role: 'USER' }))).toBe(false);
  });

  it('denies when there is no user on the request', () => {
    getAllAndOverride.mockReturnValue(['ADMIN']);
    expect(guard.canActivate(contextWith())).toBe(false);
  });
});
