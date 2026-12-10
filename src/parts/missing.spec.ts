import { missingWhere, MISSING_KINDS } from './missing.js';
import { Prisma } from '../generated/prisma/client.js';

describe('missingWhere', () => {
  it('knows the four kinds', () => {
    expect(MISSING_KINDS).toEqual(['price', 'numbers', 'specs', 'vehicles']);
  });

  it('price: price is null', () => {
    expect(missingWhere('price')).toEqual({ price: null });
  });

  it('numbers: no part_number rows', () => {
    expect(missingWhere('numbers')).toEqual({ partNumbers: { none: {} } });
  });

  it('vehicles: no fitments', () => {
    expect(missingWhere('vehicles')).toEqual({ fitments: { none: {} } });
  });

  it('specs: SQL NULL, JSON null or an empty object', () => {
    expect(missingWhere('specs')).toEqual({
      OR: [
        { specs: { equals: Prisma.DbNull } },
        { specs: { equals: Prisma.JsonNull } },
        { specs: { equals: {} } },
      ],
    });
  });
});
