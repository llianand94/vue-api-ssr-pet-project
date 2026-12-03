import { Test, TestingModule } from '@nestjs/testing';
import { AdminPartsController } from './admin-parts.controller.js';
import { PartsService } from './parts.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';

describe('AdminPartsController', () => {
  let controller: AdminPartsController;
  const getPartForAdmin = vi.fn();

  beforeEach(async () => {
    getPartForAdmin.mockReset();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AdminPartsController],
      providers: [{ provide: PartsService, useValue: { getPartForAdmin } }],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AdminPartsController>(AdminPartsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('getPart returns what the service returns for the id', async () => {
    const part = { id: 7 };
    getPartForAdmin.mockResolvedValue(part);

    await expect(controller.getPart(7)).resolves.toBe(part);
    expect(getPartForAdmin).toHaveBeenCalledWith(7);
  });
});
