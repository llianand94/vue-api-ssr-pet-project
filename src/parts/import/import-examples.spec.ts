import { readFileSync } from 'node:fs';
import { PartsService } from '../parts.service.js';
import { PartsImportService } from './parts-import.service.js';

// The files of examples/ must keep working. The real PartsService runs here (only
// the database is a mock), so the rules of a part, like duplicate numbers, apply.
const read = (name: string) =>
  readFileSync(new URL(`../../../examples/${name}`, import.meta.url), 'utf8');

const vehicle = (
  id: number,
  makeSlug: string,
  modelSlug: string,
  generation: string,
  engine: string,
) => ({ id, makeSlug, modelSlug, generation, engine });

// the part as the database returns it after a write; the import ignores it
const written = {
  id: 1,
  slug: 'x',
  name: 'x',
  brand: 'x',
  description: 'x',
  price: null,
  categoryId: 1,
  specs: null,
  partNumbers: [],
  fitments: [],
};

describe('the CSV examples', () => {
  let service: PartsImportService;
  const create = vi.fn();
  const update = vi.fn();
  const findParts = vi.fn();

  beforeEach(() => {
    for (const fn of [create, update, findParts]) fn.mockReset();
    create.mockResolvedValue(written);
    update.mockResolvedValue(written);
    findParts.mockResolvedValue([]);

    // the same data as prisma/seed.ts
    const prisma = {
      category: {
        findMany: vi.fn().mockResolvedValue([
          { id: 1, slug: 'brakes' },
          { id: 2, slug: 'filters' },
          { id: 3, slug: 'engine' },
          { id: 4, slug: 'suspension' },
        ]),
      },
      vehicle: {
        findMany: vi
          .fn()
          .mockResolvedValue([
            vehicle(1, 'volkswagen', 'golf', 'VII', '1.6 TDI'),
            vehicle(2, 'volkswagen', 'golf', 'VIII', '2.0 TDI'),
            vehicle(3, 'volkswagen', 'passat', 'B8', '2.0 TDI'),
            vehicle(5, 'bmw', '3-series', 'G20', '320d'),
            vehicle(6, 'bmw', 'x5', 'G05', 'xDrive30d'),
            vehicle(7, 'toyota', 'corolla', 'E210', '1.8 Hybrid'),
            vehicle(8, 'toyota', 'camry', 'XV70', '2.5'),
          ]),
      },
      part: {
        findMany: findParts,
        create,
        update,
      },
      fitment: { deleteMany: vi.fn(), createMany: vi.fn() },
      partNumber: { deleteMany: vi.fn(), createMany: vi.fn() },
      $transaction: (callback: (tx: unknown) => unknown) => callback(prisma),
    };
    service = new PartsImportService(
      prisma as never,
      new PartsService(prisma as never, { get: () => undefined } as never),
    );
  });

  it('parts-import.csv imports four parts without errors', async () => {
    const result = await service.importCsv(read('parts-import.csv'));

    expect(result).toEqual({ created: 4, updated: 0, errors: [] });
  });

  it('parts-import.csv: the quotes, the line break and the empty cells are read right', async () => {
    await service.importCsv(read('parts-import.csv'));
    const [first, second, third] = create.mock.calls.map(([args]) => args.data);

    expect(first).toMatchObject({
      description: 'Ventilated front brake discs, sold as a pair',
      price: 89.9,
      partNumbers: {
        create: [{ number: 'DF4189' }, { number: '09.A426.11' }],
      },
      fitments: {
        createMany: { data: [{ vehicleId: 1 }, { vehicleId: 2 }] },
      },
    });
    expect(second.price).toBeNull();
    expect(third.description).toBe(
      'Timing belt for the 2.0 TDI engine.\nReplace together with the tensioner.',
    );
    expect(third.fitments.createMany.data).toEqual([]);
  });

  it('parts-import.csv imported again only rewrites the parts', async () => {
    findParts.mockResolvedValue(
      [
        'brake-discs-brembo',
        'air-filter-mann',
        'timing-belt-gates',
        'shock-absorber-sachs-rear',
      ].map((slug, i) => ({ id: i + 1, slug })),
    );

    const result = await service.importCsv(read('parts-import.csv'));

    expect(result).toEqual({ created: 0, updated: 4, errors: [] });
    expect(create).not.toHaveBeenCalled();
  });

  it('parts-import-with-errors.csv reports seven rows and imports the two good ones', async () => {
    const result = await service.importCsv(
      read('parts-import-with-errors.csv'),
    );

    expect(result.created).toBe(2);
    expect(result.errors.map((e) => [e.row, e.message])).toEqual([
      [3, 'Unknown category "tyres"'],
      [4, 'price must be a number like 49.90, got "49,90"'],
      [5, 'Unknown vehicle: bmw:x5:G05:40i'],
      [6, 'Duplicate part numbers'],
      [7, expect.stringMatching(/name should not be empty/)],
      [8, 'Slug "spark-plug-ngk-iridium" is repeated in the file'],
      [
        10,
        'Unknown category "exhaust"; price must be a number like 49.90, got "1,5"',
      ],
    ]);
  });
});
