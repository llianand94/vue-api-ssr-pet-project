import { Test, TestingModule } from '@nestjs/testing';
import { CategoriesService } from './categories.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

describe('CategoriesService', () => {
  let service: CategoriesService;
  const findMany = vi.fn();

  beforeEach(async () => {
    findMany.mockReset();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CategoriesService,
        { provide: PrismaService, useValue: { category: { findMany } } },
      ],
    }).compile();

    service = module.get<CategoriesService>(CategoriesService);
  });

  it('returns categories from the database', async () => {
    const rows = [
      { id: 1, slug: 'brakes', name: 'Brakes' },
      { id: 2, slug: 'filters', name: 'Filters' },
    ];
    findMany.mockResolvedValue(rows);

    await expect(service.findAll()).resolves.toEqual(rows);
  });

  it('selects id, slug and name, ordered by id', async () => {
    findMany.mockResolvedValue([]);

    await service.findAll();

    expect(findMany).toHaveBeenCalledWith({
      orderBy: { id: 'asc' },
      select: { id: true, slug: true, name: true },
    });
  });
});
