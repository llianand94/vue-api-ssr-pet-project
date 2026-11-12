import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { OptionDto } from './dto/option.dto.js';
import { VehicleDto } from './dto/vehicle.dto.js';

@Injectable()
export class VehiclesService {
  constructor(private readonly prisma: PrismaService) {}
  async getMakes(): Promise<OptionDto[]> {
    const makes = await this.prisma.vehicle.findMany({
      distinct: ['makeSlug', 'make'],
      orderBy: { id: 'asc' },
      select: { makeSlug: true, make: true },
    });
    return makes.map((m) => ({ slug: m.makeSlug, name: m.make }));
  }

  async getModels(makeSlug: string): Promise<OptionDto[]> {
    const models = await this.prisma.vehicle.findMany({
      where: { makeSlug },
      distinct: ['modelSlug', 'model'],
      orderBy: { id: 'asc' },
      select: { modelSlug: true, model: true },
    });
    return models.map((m) => ({ slug: m.modelSlug, name: m.model }));
  }

  async getVehicles(
    makeSlug?: string,
    modelSlug?: string,
  ): Promise<VehicleDto[]> {
    return this.prisma.vehicle.findMany({ where: { makeSlug, modelSlug } });
  }
}
