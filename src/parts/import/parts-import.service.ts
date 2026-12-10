import { HttpException, Injectable } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PrismaService } from '../../prisma/prisma.service.js';
import { PartsService } from '../parts.service.js';
import { CreatePartDto } from '../dto/create-part.dto.js';
import { ImportResultDto } from '../dto/import-result.dto.js';
import { toImportedPart, vehicleKey } from './import-row.js';
import { parseImportCsv } from './parse-import-csv.js';

@Injectable()
export class PartsImportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly partsService: PartsService,
  ) {}

  async importCsv(text: string): Promise<ImportResultDto> {
    const { columns, records } = parseImportCsv(text);

    const slugs = records.map((r) => r.slug).filter(Boolean);
    const [categories, vehicles, existing] = await Promise.all([
      this.prisma.category.findMany({ select: { id: true, slug: true } }),
      this.prisma.vehicle.findMany({
        select: {
          id: true,
          makeSlug: true,
          modelSlug: true,
          generation: true,
          engine: true,
        },
      }),
      this.prisma.part.findMany({
        where: { slug: { in: slugs } },
        select: { id: true, slug: true },
      }),
    ]);
    const lookups = {
      categories: new Map(categories.map((c) => [c.slug.toLowerCase(), c.id])),
      vehicles: new Map(vehicles.map((v) => [vehicleKey(v), v.id])),
    };
    const idBySlug = new Map(existing.map((p) => [p.slug, p.id]));

    const result: ImportResultDto = { created: 0, updated: 0, errors: [] };
    const seen = new Set<string>();

    for (const [index, record] of records.entries()) {
      // the row number a person sees in a spreadsheet: the header is row 1
      const row = index + 2;
      const fail = (message: string) => result.errors.push({ row, message });

      const mapped = toImportedPart(record, columns, lookups);
      if (mapped.error !== undefined) {
        fail(mapped.error);
        continue;
      }

      const dto = plainToInstance(CreatePartDto, mapped.part);
      const problems = await validate(dto);
      if (problems.length) {
        fail(
          problems
            .flatMap((p) => Object.values(p.constraints ?? {}))
            .join('; '),
        );
        continue;
      }

      if (seen.has(dto.slug)) {
        fail(`Slug "${dto.slug}" is repeated in the file`);
        continue;
      }
      seen.add(dto.slug);

      try {
        const id = idBySlug.get(dto.slug);
        if (id === undefined) {
          await this.partsService.createPart(dto);
          result.created++;
        } else {
          await this.partsService.updatePartForAdmin(id, dto);
          result.updated++;
        }
      } catch (error) {
        // a rule of the part (409, 400, 404): this row only. Anything else is a bug
        if (!(error instanceof HttpException)) throw error;
        fail(error.message);
      }
    }

    return result;
  }
}
