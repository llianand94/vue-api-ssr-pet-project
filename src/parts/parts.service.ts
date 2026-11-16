import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { PartsQueryDto } from './dto/parts-query.dto.js';
import { normalizeLimit } from './config/index.js';
import { PartDto } from './dto/part.dto.js';
import { Prisma } from '../generated/prisma/client.js';
import { PartsPageDto } from './dto/parts-page.dto.js';

const partInclude = {
  category: true,
  partNumbers: { take: 1, orderBy: { id: 'asc' } },
} satisfies Prisma.PartInclude;

type PartRow = Prisma.PartGetPayload<{ include: typeof partInclude }>;

export function reshape(p: PartRow): PartDto {
  const { id, slug, name, brand, partNumbers, price, description } = p;
  return {
    id,
    slug,
    name,
    brand,
    description,
    partNumber: partNumbers[0]?.number ?? '',
    price: price === null ? price : Number(price),
    categorySlug: p.category.slug,
  };
}

@Injectable()
export class PartsService {
  constructor(private readonly prisma: PrismaService) {}

  async getParts({
    category,
    limit,
    make,
    model,
    page: pageArg,
    vehicleId,
  }: PartsQueryDto): Promise<PartsPageDto> {
    const pageNum = Number(pageArg);
    const page = Number.isInteger(pageNum) && pageNum > 0 ? pageNum : 1;
    const pageSize = normalizeLimit(limit);

    const id = Number(vehicleId);
    const vehicle = {
      ...(make && { makeSlug: make }),
      ...(model && { modelSlug: model }),
      ...(Number.isInteger(id) && id > 0 && { id }),
    };
    const where = {
      ...(category && { category: { slug: category } }),
      ...(Object.keys(vehicle).length > 0 && {
        fitments: { some: { vehicle } },
      }),
    };

    const [parts, total] = await this.prisma.$transaction([
      this.prisma.part.findMany({
        include: partInclude,
        take: pageSize,
        skip: (page - 1) * pageSize,
        where,
        orderBy: { id: 'asc' },
      }),
      this.prisma.part.count({ where }),
    ]);

    return { items: parts.map(reshape), total, page, pageSize };
  }

  async getPart(slug: string): Promise<PartDto> {
    const part = await this.prisma.part.findUnique({
      where: { slug },
      include: partInclude,
    });
    if (!part) throw new NotFoundException('Part not found');
    return reshape(part);
  }
}
