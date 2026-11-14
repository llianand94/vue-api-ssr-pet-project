import { Injectable } from '@nestjs/common';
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
  } as PartDto;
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
    const page =
      pageNum && Number.isInteger(pageNum) && Number(pageNum) > 0 ? pageNum : 1;
    const pageSize = normalizeLimit(limit);

    const id = Number(vehicleId);
    const vehicle = {
      ...(make && { makeSlug: make }),
      ...(model && { modelSlug: model }),
      ...(id && Number.isInteger(id) && id > 0 && { id }), // ?? need to convert and check vehicleId into string / check for garbage
    };
    const where = {
      ...(category && { category: { slug: category } }),
      ...(Object.keys(vehicle).length > 0 && {
        fitments: { some: { vehicle } },
      }),
    };

    const [parts, total] = await this.prisma.$transaction([
      this.prisma.part.findMany({
        include: {
          category: true,
          partNumbers: { take: 1, orderBy: { id: 'asc' } },
        },
        take: pageSize,
        skip: (page - 1) * pageSize,
        where,
        orderBy: { id: 'asc' },
      }),
      this.prisma.part.count({ where }),
    ]);

    return { items: parts.map(reshape), total, page, pageSize };
  }
}
