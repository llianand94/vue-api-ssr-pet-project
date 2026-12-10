import { Prisma } from '../generated/prisma/client.js';

export const MISSING_KINDS = ['price', 'numbers', 'specs', 'vehicles'] as const;

export type MissingKind = (typeof MISSING_KINDS)[number];

// One place for "what does missing mean": the stats counts and the admin list
// filter both use it, so the number on the dashboard equals the list length.
export function missingWhere(kind: MissingKind): Prisma.PartWhereInput {
  switch (kind) {
    case 'price':
      return { price: null };
    case 'numbers':
      return { partNumbers: { none: {} } };
    case 'vehicles':
      return { fitments: { none: {} } };
    case 'specs':
      // SQL NULL, JSON null, or an empty object
      return {
        OR: [
          { specs: { equals: Prisma.DbNull } },
          { specs: { equals: Prisma.JsonNull } },
          { specs: { equals: {} } },
        ],
      };
  }
}
