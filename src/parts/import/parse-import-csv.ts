import { BadRequestException } from '@nestjs/common';
import { parse } from 'csv-parse/sync';

export const IMPORT_COLUMNS = [
  'slug',
  'name',
  'brand',
  'description',
  'price',
  'category',
  'partNumbers',
  'vehicles',
] as const;

const REQUIRED_COLUMNS = ['slug', 'name', 'brand', 'description', 'category'];

export const MAX_IMPORT_ROWS = 5000;
export const MAX_IMPORT_BYTES = 2 * 1024 * 1024;

export type ImportRecord = Record<string, string>;

export interface ParsedCsv {
  // the header, so a row can tell "empty cell" from "no such column"
  columns: string[];
  records: ImportRecord[];
}

// Reads the whole file or rejects it with 400: a broken file or header means
// nothing can be trusted, unlike a bad row, which is only reported.
export function parseImportCsv(text: string): ParsedCsv {
  let columns: string[] = [];
  let records: ImportRecord[];

  try {
    records = parse(text, {
      columns: (header: string[]) => {
        columns = header.map((name) => name.trim());
        return columns;
      },
      bom: true,
      trim: true,
      skip_empty_lines: true,
    });
  } catch (error) {
    throw new BadRequestException(`Invalid CSV: ${(error as Error).message}`);
  }

  const known: readonly string[] = IMPORT_COLUMNS;
  const unknown = columns.filter((name) => !known.includes(name));
  if (unknown.length) {
    throw new BadRequestException(`Unknown column: ${unknown.join(', ')}`);
  }
  if (new Set(columns).size !== columns.length) {
    throw new BadRequestException('The same column appears twice');
  }
  const missing = REQUIRED_COLUMNS.filter((name) => !columns.includes(name));
  if (missing.length) {
    throw new BadRequestException(`Missing column: ${missing.join(', ')}`);
  }
  if (records.length > MAX_IMPORT_ROWS) {
    throw new BadRequestException(
      `Too many rows: ${records.length}, the limit is ${MAX_IMPORT_ROWS}`,
    );
  }

  return { columns, records };
}
