import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service.js';
import { PartsQueryDto } from './dto/parts-query.dto.js';
import { normalizeLimit, parsePage } from './config/index.js';
import { PartDto } from './dto/part.dto.js';
import { PartDetailDto } from './dto/part-detail.dto.js';
import { Prisma } from '../generated/prisma/client.js';
import { PartsPageDto } from './dto/parts-page.dto.js';
import { SearchPartsQueryDto } from './dto/search-parts-query.dto.js';
import { normalizeNumber } from '../common/normalize-part-number.js';
import { fullTextQuery } from './full-text.js';
import { AdminPartDto } from './dto/admin-part.dto.js';
import { UpdatePartDto } from './dto/update-part.dto.js';
import { CreatePartDto } from './dto/create-part.dto.js';
import { AdminPartsQueryDto } from './dto/admin-parts-query.dto.js';
import { AdminStatsDto } from './dto/admin-stats.dto.js';
import { missingWhere, type MissingKind } from './missing.js';

// how many full-text matches one search takes into account
const FULL_TEXT_LIMIT = 1000;

const partInclude = {
  category: true,
  partNumbers: { take: 1, orderBy: { id: 'asc' } },
} satisfies Prisma.PartInclude;

export type PartRow = Prisma.PartGetPayload<{ include: typeof partInclude }>;

// nq: the normalized search query. In search results the number shown is the one
// that matched, so the user sees why the part was found; otherwise the first one
export function reshape(p: PartRow, nq?: string): PartDto {
  const { id, slug, name, brand, partNumbers, price, description } = p;
  const shown =
    (nq && partNumbers.find((n) => n.numberNormalized.includes(nq))) ||
    partNumbers[0];
  return {
    id,
    slug,
    name,
    brand,
    description,
    partNumber: shown?.number ?? '',
    price: price === null ? price : Number(price),
    categorySlug: p.category.slug,
  };
}

// the detail page shows every part number, the lists only the first one
const partDetailInclude = {
  category: true,
  partNumbers: { orderBy: { id: 'asc' } },
} satisfies Prisma.PartInclude;

// the part page also lists the vehicles; search results do not need them
const partPageInclude = {
  ...partDetailInclude,
  fitments: { select: { vehicle: true }, orderBy: { vehicleId: 'asc' } },
} satisfies Prisma.PartInclude;

type PartPageRow = Prisma.PartGetPayload<{
  include: typeof partPageInclude;
}>;

export function reshapeDetail(p: PartPageRow): PartDetailDto {
  return {
    ...reshape(p),
    partNumbers: p.partNumbers.map((n) => n.number),
    specs: readSpecs(p.specs),
    vehicles: p.fitments.map((f) => f.vehicle),
  };
}

// specs are stored as JSON; only "name": "text" pairs are served
function readSpecs(value: unknown): Record<string, string> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, string] => typeof entry[1] === 'string',
    ),
  );
}

// undefined = leave as it is; null or {} = clear
function specsInput(specs: Record<string, string> | null | undefined) {
  if (specs === undefined) return undefined;
  return specs === null || Object.keys(specs).length === 0
    ? Prisma.DbNull
    : specs;
}

function composePartsWhere({
  make,
  model,
  vehicleId,
  category,
  missing,
}: Pick<PartsQueryDto, 'make' | 'model' | 'vehicleId' | 'category'> & {
  missing?: MissingKind;
}) {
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
    // in AND, so its own OR does not clash with the search OR
    ...(missing && { AND: [missingWhere(missing)] }),
  };
}

const adminPartSelect = {
  id: true,
  slug: true,
  name: true,
  brand: true,
  description: true,
  price: true,
  categoryId: true,
  specs: true,
  partNumbers: { orderBy: { id: 'asc' } },
  fitments: { select: { vehicle: true }, orderBy: { vehicleId: 'asc' } },
} satisfies Prisma.PartSelect;

export type AdminPartRow = Prisma.PartGetPayload<{ select: typeof adminPartSelect }>;

function toAdminPart(row: AdminPartRow): AdminPartDto {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    brand: row.brand,
    description: row.description,
    price: row.price === null ? null : Number(row.price),
    categoryId: row.categoryId,
    specs: (row.specs as Record<string, unknown> | null) ?? null,
    partNumbers: row.partNumbers.map((n) => n.number),
    vehicles: row.fitments.map((f) => f.vehicle),
  };
}

function mapPrismaError(error: any): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    switch (error.code) {
      case 'P2025':
        throw new NotFoundException('Part not found');
      case 'P2002':
        throw new ConflictException('This slug is already taken');
      case 'P2003':
        throw new BadRequestException('Unknown category or vehicle');
    }
  }
  throw error;
}

// rows for the part_number table; rejects numbers that are empty or repeat
// each other once normalized ("0 986-494 105" and "0986494105" are one number)
export function fillPartNumbers(partNumbers: string[]) {
  const rows = partNumbers.map((number) => ({
    number,
    numberNormalized: normalizeNumber(number),
  }));
  const normalized = rows.map((row) => row.numberNormalized);
  if (normalized.some((n) => n === '')) {
    throw new BadRequestException('Part number has no letters or digits');
  }
  if (new Set(normalized).size !== normalized.length) {
    throw new BadRequestException('Duplicate part numbers');
  }
  return rows;
}

@Injectable()
export class PartsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  // SEARCH_FULLTEXT=false turns the MATCH ... AGAINST part of the search off, for
  // databases that do not support it (TiDB). Search by number, name, brand and slug stays.
  private get fullTextEnabled(): boolean {
    return this.config.get('SEARCH_FULLTEXT') !== 'false';
  }

  async getParts({
    category,
    limit,
    make,
    model,
    page: pageArg,
    vehicleId,
    missing,
  }: PartsQueryDto & { missing?: MissingKind }): Promise<PartsPageDto> {
    const page = parsePage(pageArg);
    const pageSize = normalizeLimit(limit);

    const where = composePartsWhere({
      make,
      model,
      vehicleId,
      category,
      missing,
    });

    const [parts, total] = await Promise.all([
      this.prisma.part.findMany({
        include: partInclude,
        take: pageSize,
        skip: (page - 1) * pageSize,
        where,
        orderBy: { id: 'asc' },
      }),
      this.prisma.part.count({ where }),
    ]);

    return { items: parts.map((part) => reshape(part)), total, page, pageSize };
  }

  // the admin list: the public search, but without q it is the whole list
  async getPartsForAdmin(query: AdminPartsQueryDto): Promise<PartsPageDto> {
    return query.q?.trim() ? this.searchParts(query) : this.getParts(query);
  }

  // the dashboard: totals, what is incomplete, per-category counts, last edits
  async getAdminStats(): Promise<AdminStatsDto> {
    // seven independent reads: in parallel they cost one round trip, not seven plus BEGIN/COMMIT
    const [total, price, numbers, specs, vehicles, categories, recent] =
      await Promise.all([
        this.prisma.part.count(),
        this.prisma.part.count({ where: missingWhere('price') }),
        this.prisma.part.count({ where: missingWhere('numbers') }),
        this.prisma.part.count({ where: missingWhere('specs') }),
        this.prisma.part.count({ where: missingWhere('vehicles') }),
        this.prisma.category.findMany({
          orderBy: { name: 'asc' },
          select: {
            id: true,
            slug: true,
            name: true,
            _count: { select: { parts: true } },
          },
        }),
        this.prisma.part.findMany({
          orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
          take: 5,
          select: {
            id: true,
            slug: true,
            name: true,
            brand: true,
            updatedAt: true,
          },
        }),
      ]);

    return {
      total,
      missing: { price, numbers, specs, vehicles },
      categories: categories.map(({ _count, ...c }) => ({
        ...c,
        count: _count.parts,
      })),
      recent: recent.map((p) => ({
        ...p,
        updatedAt: p.updatedAt.toISOString(),
      })),
    };
  }

  async getPart(slug: string): Promise<PartDetailDto> {
    const part = await this.prisma.part.findUnique({
      where: { slug },
      include: partPageInclude,
    });
    if (!part) throw new NotFoundException('Part not found');
    return reshapeDetail(part);
  }

  async getPartForAdmin(id: number): Promise<AdminPartDto> {
    const row = await this.prisma.part.findUnique({
      where: { id },
      select: adminPartSelect,
    });
    if (!row) throw new NotFoundException('Part not found');

    return toAdminPart(row);
  }

  // writes only: the client keeps what it sent, so the part is not read back
  async updatePartForAdmin(id: number, data: UpdatePartDto): Promise<void> {
    const partNumbers = data.partNumbers && fillPartNumbers(data.partNumbers);
    try {
      // the relations are replaced with direct deleteMany/createMany calls: the nested form
      // makes Prisma SELECT the ids first, and every such query is a round trip to the database
      await this.prisma.$transaction(async (tx) => {
        await tx.part.update({
          where: { id },
          data: {
            slug: data.slug,
            name: data.name,
            brand: data.brand,
            description: data.description,
            price: data.price,
            categoryId: data.categoryId,
            specs: specsInput(data.specs),
          },
          select: { id: true },
        });
        if (data.vehicleIds) {
          await tx.fitment.deleteMany({
            where: { partId: id, vehicleId: { notIn: data.vehicleIds } },
          });
          if (data.vehicleIds.length) {
            await tx.fitment.createMany({
              data: data.vehicleIds.map((vehicleId) => ({
                partId: id,
                vehicleId,
              })),
              skipDuplicates: true,
            });
          }
        }
        if (partNumbers) {
          await tx.partNumber.deleteMany({ where: { partId: id } });
          if (partNumbers.length) {
            await tx.partNumber.createMany({
              data: partNumbers.map((n) => ({ ...n, partId: id })),
            });
          }
        }
      });
    } catch (error) {
      mapPrismaError(error);
    }
  }

  async createPart(data: CreatePartDto): Promise<AdminPartDto> {
    const partNumbers = data.partNumbers && fillPartNumbers(data.partNumbers);
    try {
      const part = await this.prisma.part.create({
        data: {
          slug: data.slug,
          name: data.name,
          brand: data.brand,
          description: data.description,
          price: data.price,
          categoryId: data.categoryId,
          specs: specsInput(data.specs),
          ...(data.vehicleIds && {
            fitments: {
              createMany: {
                data: data.vehicleIds.map((vehicleId) => ({ vehicleId })),
                skipDuplicates: true,
              },
            },
          }),
          ...(partNumbers && { partNumbers: { create: partNumbers } }),
        },
        select: adminPartSelect,
      });
      return toAdminPart(part);
    } catch (error) {
      mapPrismaError(error);
    }
  }

  async searchParts({
    q = '',
    page: pageArg,
    limit,
    make,
    model,
    category,
    vehicleId,
    missing,
  }: SearchPartsQueryDto & { missing?: MissingKind }): Promise<PartsPageDto> {
    const nq = normalizeNumber(q).trim();
    const page = parsePage(pageArg);
    const pageSize = normalizeLimit(limit);

    if (!nq) return { items: [], total: 0, page, pageSize };

    // reshape applies the same rule (includes) to pick the number to show
    const numberMatch = { numberNormalized: { contains: nq } };
    const text = q.trim();
    // slugs are lowercase words joined by dashes: "brake pads" finds brake-pads-bosch
    const slugText = text.toLowerCase().replace(/\s+/g, '-');
    // words of the text in any order, in the name or the description (FULLTEXT index);
    // the "contains" conditions below keep fragments of a word and part numbers working
    const ft = this.fullTextEnabled ? fullTextQuery(text) : '';
    const ftIds = ft ? await this.fullTextIds(ft) : [];
    const where = {
      ...composePartsWhere({ make, model, vehicleId, category, missing }),
      OR: [
        { partNumbers: { some: numberMatch } },
        { name: { contains: text } },
        { brand: { contains: text } },
        { slug: { contains: slugText } },
        ...(ftIds.length ? [{ id: { in: ftIds } }] : []),
      ],
    };
    // best full-text match first; parts found only by fragment or number follow by id
    const orderBy: Prisma.PartOrderByWithRelationInput | Prisma.PartOrderByWithRelationInput[] =
      ft && ftIds.length
        ? [
            {
              _relevance: {
                fields: ['name', 'description'],
                search: ft,
                sort: 'desc',
              },
            },
            { id: 'asc' },
          ]
        : { id: 'asc' };

    const [parts, total] = await Promise.all([
      this.prisma.part.findMany({
        where,
        include: partDetailInclude,
        take: pageSize,
        skip: (page - 1) * pageSize,
        orderBy,
      }),
      this.prisma.part.count({ where }),
    ]);

    return {
      items: parts.map((part) => reshape(part, nq)),
      total,
      page,
      pageSize,
    };
  }

  // ids of the parts whose name and description match; the best ones when there are many
  private async fullTextIds(query: string): Promise<number[]> {
    const rows = await this.prisma.$queryRaw<{ id: number | bigint }[]>`
      SELECT id FROM part
      WHERE MATCH(name, description) AGAINST (${query} IN BOOLEAN MODE)
      ORDER BY MATCH(name, description) AGAINST (${query} IN BOOLEAN MODE) DESC
      LIMIT ${FULL_TEXT_LIMIT}`;
    return rows.map((row) => Number(row.id));
  }

  async getSlugs(): Promise<string[]> {
    const slugs = await this.prisma.part.findMany({
      select: { slug: true },
      orderBy: { id: 'asc' },
    });
    return slugs.map((p) => p.slug);
  }

  async deletePart(id: number): Promise<void> {
    try {
      await this.prisma.part.delete({ where: { id } });
    } catch (error) {
      mapPrismaError(error);
    }
  }
}
