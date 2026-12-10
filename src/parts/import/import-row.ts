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

export type RowResult =
  | { part: ImportedPart; error?: undefined }
  | { part?: undefined; error: string };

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

  const categoryId = lookups.categories.get(record.category.toLowerCase());
  if (categoryId === undefined) {
    return {
      error: record.category
        ? `Unknown category "${record.category}"`
        : 'category is required',
    };
  }
  part.categoryId = categoryId;

  if (columns.includes('price')) {
    if (record.price === '') {
      part.price = null;
    } else if (/^\d+(\.\d+)?$/.test(record.price)) {
      part.price = Number(record.price);
    } else {
      return {
        error: `price must be a number like 49.90, got "${record.price}"`,
      };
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
      return { error: `Unknown vehicle: ${unknown.join(', ')}` };
    }
    part.vehicleIds = ids as number[];
  }

  return { part };
}
