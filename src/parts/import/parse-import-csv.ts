import { BadRequestException } from '@nestjs/common';
import { Info, parse } from 'csv-parse/sync';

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

export interface ImportRow {
  // the row of a spreadsheet: the header is row 1, an empty line is a row too,
  // a cell with line breaks is still one row
  row: number;
  record: ImportRecord;
}

export interface ParsedCsv {
  // the header, so a row can tell "empty cell" from "no such column"
  columns: string[];
  rows: ImportRow[];
}

// A file that is not UTF-8 (Excel saves Windows-1251 and others) would be read
// with broken letters and no error, so it is refused.
export function decodeUtf8(buffer: Buffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    throw new BadRequestException('The file must be UTF-8 text');
  }
}

// Reads the whole file or rejects it with 400: a broken file or header means
// nothing can be trusted, unlike a bad row, which is only reported.
export function parseImportCsv(text: string): ParsedCsv {
  let columns: string[] = [];
  let parsed: { record: ImportRecord; info: Info }[];

  try {
    parsed = parse(text, {
      columns: (header: string[]) => {
        columns = header.map((name) => name.trim());
        return columns;
      },
      bom: true,
      trim: true,
      skip_empty_lines: true,
      info: true,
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

  const rows = parsed
    // a line of commas only (Excel adds them at the end) is not a part
    .filter(({ record }) => Object.values(record).some((cell) => cell !== ''))
    .map(({ record, info }) => ({
      row: info.records + 1 + info.empty_lines,
      record,
    }));

  if (rows.length > MAX_IMPORT_ROWS) {
    throw new BadRequestException(
      `Too many rows: ${rows.length}, the limit is ${MAX_IMPORT_ROWS}`,
    );
  }

  return { columns, rows };
}
