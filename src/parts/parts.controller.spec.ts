import { Test, TestingModule } from '@nestjs/testing';
import { PartsController } from './parts.controller.js';
import { PartsService } from './parts.service.js';

describe('PartsController', () => {
  let controller: PartsController;
  const getParts = vi.fn();
  const getPart = vi.fn();
  beforeEach(async () => {
    getParts.mockReset();
    getPart.mockReset();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [PartsController],
      providers: [{ provide: PartsService, useValue: { getParts, getPart } }],
    }).compile();

    controller = module.get<PartsController>(PartsController);
  });

  it('passes the query to the service and returns its page', async () => {
    const page = { items: [], total: 0, page: 2, pageSize: 6 };
    getParts.mockResolvedValue(page);
    const query = { category: 'brakes', page: '2', limit: '6' };

    await expect(controller.getParts(query)).resolves.toBe(page);
    expect(getParts).toHaveBeenCalledWith(query);
  });
  it('returns the part found by slug', async () => {
    const part = { id: 1, slug: 'brake-pads-bosch', /* ... */ };
    const slug = 'brake-pads-bosch';
    getPart.mockResolvedValue(part);

    await expect(controller.getPart(slug)).resolves.toBe(part);
    expect(getPart).toHaveBeenCalledWith(slug);
  });
});
