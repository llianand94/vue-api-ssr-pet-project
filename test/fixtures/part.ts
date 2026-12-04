import { Prisma } from '../../src/generated/prisma/client.js';
import { CreatePartDto } from '../../src/parts/dto/create-part.dto.js';
import { AdminPartRow } from '../../src/parts/parts.service.js';

// the one part every test helper describes (only primitives, safe to share)
export const base = {
  slug: 'brake-pads-bosch',
  name: 'Front brake pads',
  brand: 'Bosch',
  description: 'Front brake pad set',
  categoryId: 1,
};

// a vehicle row as Prisma returns it
export function vehicle(id: number) {
  return {
    id,
    make: 'BMW',
    makeSlug: 'bmw',
    model: 'X5',
    modelSlug: 'x5',
    generation: 'G05',
    yearFrom: 2018,
    yearTo: null,
    engine: 'xDrive30d',
  };
}

// a row as Prisma returns it with the admin select (what the database answers)
export const adminPartRow = (
  overrides: Partial<AdminPartRow> = {},
): AdminPartRow => ({
  id: 1,
  ...base,
  price: new Prisma.Decimal('49.90'),
  specs: { width: '142 mm' },
  partNumbers: [
    {
      id: 1,
      number: '0 986 494 105',
      numberNormalized: '0986494105',
      partId: 1,
    },
    { id: 2, number: '1302-7541', numberNormalized: '13027541', partId: 1 },
  ],
  fitments: [{ vehicle: vehicle(3) }, { vehicle: vehicle(5) }],
  ...overrides,
});

// the body a client sends to create a part (what the service receives)
export const createPartDto = (
  overrides: Partial<CreatePartDto> = {},
): CreatePartDto => ({
  ...base,
  price: 49.9,
  partNumbers: ['0 986 494 105', '1302-7541'],
  vehicleIds: [3, 5],
  ...overrides,
});
