import {
  BadRequestException,
  HttpException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PrismaService } from '../../prisma/prisma.service.js';
import { fillPartNumbers, PartsService } from '../parts.service.js';
import { CreatePartDto } from '../dto/create-part.dto.js';
import { ImportResultDto } from '../dto/import-result.dto.js';
import { toImportedPart, vehicleKey } from './import-row.js';
import { parseImportCsv } from './parse-import-csv.js';

@Injectable()
export class PartsImportService {
  private readonly logger = new Logger(PartsImportService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly partsService: PartsService,
  ) {}

  async importCsv(text: string): Promise<ImportResultDto> {
    const { columns, rows } = parseImportCsv(text);

    const slugs = rows.map(({ record }) => record.slug).filter(Boolean);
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

    for (const { row, record } of rows) {
      const mapped = toImportedPart(record, columns, lookups);
      const dto = plainToInstance(CreatePartDto, mapped.part);

      // every problem of the row is reported, not only the first one
      const problems = [...mapped.errors];
      const invalid = new Set<string>();
      for (const problem of await validate(dto)) {
        // the cell of this field already has its own, clearer error
        if (mapped.failed.includes(problem.property)) continue;
        invalid.add(problem.property);
        problems.push(...Object.values(problem.constraints ?? {}));
      }
      // the rules that live in the service: part numbers that are empty or repeat
      if (dto.partNumbers && !invalid.has('partNumbers')) {
        try {
          fillPartNumbers(dto.partNumbers);
        } catch (error) {
          if (!(error instanceof BadRequestException)) throw error;
          problems.push(error.message);
        }
      }
      if (seen.has(dto.slug)) {
        problems.push(`Slug "${dto.slug}" is repeated in the file`);
      }

      if (problems.length) {
        result.errors.push({ row, message: problems.join('; ') });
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
        // a rule of the part (409, 400, 404): this row only
        if (error instanceof HttpException) {
          result.errors.push({ row, message: error.message });
          continue;
        }
        // anything else (the database is gone, a deadlock) would repeat for every
        // next row: stop, keep the report of what is already saved
        this.logger.error(`Import stopped at row ${row}`, error);
        result.stoppedAtRow = row;
        break;
      }
    }

    return result;
  }
}
