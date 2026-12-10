import { Test, TestingModule } from '@nestjs/testing';
import { AdminStatsController } from './admin-stats.controller.js';
import { PartsService } from './parts.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';

describe('AdminStatsController', () => {
  const getAdminStats = vi.fn();
  let controller: AdminStatsController;

  beforeEach(async () => {
    getAdminStats.mockReset();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AdminStatsController],
      providers: [{ provide: PartsService, useValue: { getAdminStats } }],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(AdminStatsController);
  });

  it('getStats returns what the service returns', async () => {
    const stats = { total: 1 };
    getAdminStats.mockResolvedValue(stats);

    await expect(controller.getStats()).resolves.toBe(stats);
  });
});
