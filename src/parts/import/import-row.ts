import { ImportRecord } from './parse-import-csv.js';

export interface ImportLookups {
  // category slug (lowercase) -> id
  categories: Map<string, number>;
  // vehicleKey(...) -> id
  vehicles: Map<string, number>;
}

// the natural key of a vehicle, the same text the CSV has in "vehicles"
export const vehicleKey = (v: {
  makeSlug: string;
  modelSlug: string;
  generation: string;
  engine: string;
}) => [v.makeSlug, v.modelSlug, v.generation, v.engine].join(':').toLowerCase();

// what a CreatePartDto is made of; the rules are checked later by class-validator
export type ImportedPart = Record<string, unknown>;

export interface RowResult {
  // the fields that could be read; the rules are checked later by class-validator
  part: ImportedPart;
  // every problem of the cells, not only the first one
  errors: string[];
  // fields of the part that could not be read: their cells already have an error
  failed: string[];
}

const list = (cell: string) =>
  cell === '' ? [] : cell.split('|').map((item) => item.trim());

// One CSV row -> the fields of a part. A column that is in the header is the
// truth, even when the cell is empty; a column that is not there is left out,
// so an update does not touch that field.
export function toImportedPart(
  record: ImportRecord,
  columns: string[],
  lookups: ImportLookups,
): RowResult {
  const part: ImportedPart = {
    slug: record.slug,
    name: record.name,
    brand: record.brand,
    description: record.description,
  };
  const errors: string[] = [];
  const failed: string[] = [];

  const categoryId = lookups.categories.get(record.category.toLowerCase());
  if (categoryId === undefined) {
    errors.push(
      record.category
        ? `Unknown category "${record.category}"`
        : 'category is required',
    );
    failed.push('categoryId');
  } else {
    part.categoryId = categoryId;
  }

  if (columns.includes('price')) {
    if (record.price === '') {
      part.price = null;
    } else if (/^\d+(\.\d+)?$/.test(record.price)) {
      part.price = Number(record.price);
    } else {
      errors.push(`price must be a number like 49.90, got "${record.price}"`);
      failed.push('price');
    }
  }

  if (columns.includes('partNumbers')) {
    part.partNumbers = list(record.partNumbers);
  }

  if (columns.includes('vehicles')) {
    const keys = list(record.vehicles);
    const ids = keys.map((key) => lookups.vehicles.get(key.toLowerCase()));
    const unknown = keys.filter((_, i) => ids[i] === undefined);
    if (unknown.length) {
      errors.push(`Unknown vehicle: ${unknown.join(', ')}`);
      failed.push('vehicleIds');
    } else {
      part.vehicleIds = ids as number[];
    }
  }

  return { part, errors, failed };
}
