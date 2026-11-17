import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { PartsQueryDto } from './dto/parts-query.dto.js';
import { normalizeLimit, parsePage } from './config/index.js';
import { PartDto } from './dto/part.dto.js';
import { Prisma } from '../generated/prisma/client.js';
import { PartsPageDto } from './dto/parts-page.dto.js';
import { SearchPartsQueryDto } from './dto/search-parts-query.dto.js';
import { normalizeNumber } from '../common/normalize-part-number.js';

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

function composePartsWhere({
  make,
  model,
  vehicleId,
  category,
}: Pick<PartsQueryDto, 'make' | 'model' | 'vehicleId' | 'category'>) {
  const id = Number(vehicleId);
  const vehicle = {
    ...(make && { makeSlug: make }),
    ...(model && { modelSlug: model }),
    ...(Number.isInteger(id) && id > 0 && { id }),
  };
  return {
    ...(category && { category: { slug: category } }),
    ...(Object.keys(vehicle).length > 0 && {
      fitments: { some: { vehicle } },
    }),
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
    const page = parsePage(pageArg);
    const pageSize = normalizeLimit(limit);

    const where = composePartsWhere({ make, model, vehicleId, category });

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

  async searchParts({
    q = '',
    page: pageArg,
    limit,
    make,
    model,
    category,
    vehicleId,
  }: SearchPartsQueryDto): Promise<PartsPageDto> {
    const nq = normalizeNumber(q).trim();
    const page = parsePage(pageArg);
    const pageSize = normalizeLimit(limit);

    if (!nq) return { items: [], total: 0, page, pageSize };

    const where = {
      ...composePartsWhere({ make, model, vehicleId, category }),
      OR: [
        {
          partNumbers: {
            some: { numberNormalized: { startsWith: nq } },
          },
        },
        { name: { contains: q.trim() } },
      ],
    };
    const [parts, total] = await this.prisma.$transaction([
      this.prisma.part.findMany({
        where,
        include: partInclude,
        take: pageSize,
        skip: (page - 1) * pageSize,
        orderBy: { id: 'asc' },
      }),
      this.prisma.part.count({ where }),
    ]);

    return { items: parts.map(reshape), total, page, pageSize };
  }

  async getSlugs(): Promise<string[]> {
    const slugs = await this.prisma.part.findMany({
      select: { slug: true },
      orderBy: { id: 'asc' },
    });
    return slugs.map((p) => p.slug);
  }
}
