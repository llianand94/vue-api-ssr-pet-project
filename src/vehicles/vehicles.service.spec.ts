import { Test, TestingModule } from '@nestjs/testing';
import { VehiclesService } from './vehicles.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

describe('VehiclesService', () => {
  let service: VehiclesService;
  const findMany = vi.fn();

  beforeEach(async () => {
    findMany.mockReset();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        VehiclesService,
        { provide: PrismaService, useValue: { vehicle: { findMany } } },
      ],
    }).compile();

    service = module.get<VehiclesService>(VehiclesService);
  });

  describe('getMakes', () => {
    it('maps rows to { slug, name }', async () => {
      findMany.mockResolvedValue([
        { makeSlug: 'volkswagen', make: 'Volkswagen' },
        { makeSlug: 'bmw', make: 'BMW' },
      ]);

      await expect(service.getMakes()).resolves.toEqual([
        { slug: 'volkswagen', name: 'Volkswagen' },
        { slug: 'bmw', name: 'BMW' },
      ]);
    });

    it('asks for distinct makes ordered by id', async () => {
      findMany.mockResolvedValue([]);

      await service.getMakes();

      expect(findMany).toHaveBeenCalledWith({
        distinct: ['makeSlug', 'make'],
        orderBy: { id: 'asc' },
        select: { makeSlug: true, make: true },
      });
    });
  });

  describe('getModels', () => {
    it('maps rows to { slug, name }', async () => {
      findMany.mockResolvedValue([
        { modelSlug: '3-series', model: '3 Series' },
        { modelSlug: 'x5', model: 'X5' },
      ]);

      await expect(service.getModels('bmw')).resolves.toEqual([
        { slug: '3-series', name: '3 Series' },
        { slug: 'x5', name: 'X5' },
      ]);
    });

    it('filters by make slug', async () => {
      findMany.mockResolvedValue([]);

      await service.getModels('bmw');

      expect(findMany).toHaveBeenCalledWith({
        where: { makeSlug: 'bmw' },
        distinct: ['modelSlug', 'model'],
        orderBy: { id: 'asc' },
        select: { modelSlug: true, model: true },
      });
    });
  });

  describe('getVehicles', () => {
    it('returns rows as they are', async () => {
      const rows = [
        {
          id: 6,
          make: 'BMW',
          makeSlug: 'bmw',
          model: 'X5',
          modelSlug: 'x5',
          generation: 'G05',
          yearFrom: 2018,
          yearTo: null,
          engine: 'xDrive30d',
        },
      ];
      findMany.mockResolvedValue(rows);

      await expect(service.getVehicles('bmw', 'x5')).resolves.toEqual(rows);
    });

    it('filters by make and model slugs', async () => {
      findMany.mockResolvedValue([]);

      await service.getVehicles('bmw', 'x5');

      expect(findMany).toHaveBeenCalledWith({
        where: { makeSlug: 'bmw', modelSlug: 'x5' },
      });
    });

    it('passes undefined filters when no params are given', async () => {
      findMany.mockResolvedValue([]);

      await service.getVehicles();

      expect(findMany).toHaveBeenCalledWith({
        where: { makeSlug: undefined, modelSlug: undefined },
      });
    });
  });
});
