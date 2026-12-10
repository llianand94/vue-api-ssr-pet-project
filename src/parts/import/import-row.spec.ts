import { ImportLookups, toImportedPart, vehicleKey } from './import-row.js';

const lookups: ImportLookups = {
  categories: new Map([['brakes', 2]]),
  vehicles: new Map([
    [
      vehicleKey({
        makeSlug: 'bmw',
        modelSlug: 'x5',
        generation: 'G05',
        engine: 'xDrive30d',
      }),
      3,
    ],
    [
      vehicleKey({
        makeSlug: 'bmw',
        modelSlug: 'x5',
        generation: 'G05',
        engine: '40i',
      }),
      5,
    ],
  ]),
};

const allColumns = [
  'slug',
  'name',
  'brand',
  'description',
  'price',
  'category',
  'partNumbers',
  'vehicles',
];

const record = (overrides: Record<string, string> = {}) => ({
  slug: 'brake-pads-bosch',
  name: 'Front brake pads',
  brand: 'Bosch',
  description: 'Front brake pad set',
  price: '49.90',
  category: 'brakes',
  partNumbers: '0 986 494 105|1302-7541',
  vehicles: 'bmw:x5:G05:xDrive30d|bmw:x5:G05:40i',
  ...overrides,
});

describe('toImportedPart', () => {
  it('turns a row into the fields of a part', () => {
    expect(toImportedPart(record(), allColumns, lookups)).toEqual({
      part: {
        slug: 'brake-pads-bosch',
        name: 'Front brake pads',
        brand: 'Bosch',
        description: 'Front brake pad set',
        price: 49.9,
        categoryId: 2,
        partNumbers: ['0 986 494 105', '1302-7541'],
        vehicleIds: [3, 5],
      },
      errors: [],
      failed: [],
    });
  });

  it('reports every problem of the row, not only the first one', () => {
    const result = toImportedPart(
      record({
        category: 'tyres',
        price: '49,90',
        vehicles: 'audi:a4:B9:35tdi',
      }),
      allColumns,
      lookups,
    );

    expect(result.errors).toEqual([
      'Unknown category "tyres"',
      'price must be a number like 49.90, got "49,90"',
      'Unknown vehicle: audi:a4:B9:35tdi',
    ]);
    expect(result.failed).toEqual(['categoryId', 'price', 'vehicleIds']);
  });

  it('still reads the cells that are fine, next to a bad one', () => {
    const { part } = toImportedPart(
      record({ category: 'tyres' }),
      allColumns,
      lookups,
    );

    expect(part).toMatchObject({
      slug: 'brake-pads-bosch',
      price: 49.9,
      vehicleIds: [3, 5],
    });
    expect(part).not.toHaveProperty('categoryId');
  });

  describe('price', () => {
    it('is null for an empty cell: price on request', () => {
      const { part } = toImportedPart(
        record({ price: '' }),
        allColumns,
        lookups,
      );

      expect(part?.price).toBeNull();
    });

    it.each(['49,90', 'abc', '-5', '1e3'])('is an error for "%s"', (price) => {
      const result = toImportedPart(record({ price }), allColumns, lookups);

      expect(result.errors).toEqual([
        expect.stringMatching(/price must be a number/),
      ]);
      expect(result.failed).toEqual(['price']);
    });
  });

  describe('a column that is in the header is the truth', () => {
    it('an empty partNumbers cell means no part numbers', () => {
      const { part } = toImportedPart(
        record({ partNumbers: '' }),
        allColumns,
        lookups,
      );

      expect(part?.partNumbers).toEqual([]);
    });

    it('an empty vehicles cell means no vehicles', () => {
      const { part } = toImportedPart(
        record({ vehicles: '' }),
        allColumns,
        lookups,
      );

      expect(part?.vehicleIds).toEqual([]);
    });
  });

  describe('a column that is not in the header is left alone', () => {
    const required = ['slug', 'name', 'brand', 'description', 'category'];

    it('leaves out price, partNumbers and vehicleIds', () => {
      const { part } = toImportedPart(record(), required, lookups);

      expect(part).not.toHaveProperty('price');
      expect(part).not.toHaveProperty('partNumbers');
      expect(part).not.toHaveProperty('vehicleIds');
    });
  });

  describe('category', () => {
    it('is found by slug, ignoring case', () => {
      const { part } = toImportedPart(
        record({ category: 'Brakes' }),
        allColumns,
        lookups,
      );

      expect(part?.categoryId).toBe(2);
    });

    it('is an error when unknown', () => {
      const result = toImportedPart(
        record({ category: 'tyres' }),
        allColumns,
        lookups,
      );

      expect(result.errors).toEqual(['Unknown category "tyres"']);
      expect(result.failed).toEqual(['categoryId']);
    });

    it('is an error when empty', () => {
      expect(
        toImportedPart(record({ category: '' }), allColumns, lookups).errors,
      ).toEqual(['category is required']);
    });
  });

  describe('vehicles', () => {
    it('are found by their key, ignoring case', () => {
      const { part } = toImportedPart(
        record({ vehicles: 'BMW:X5:g05:XDRIVE30D' }),
        allColumns,
        lookups,
      );

      expect(part?.vehicleIds).toEqual([3]);
    });

    it('name every unknown one in the error', () => {
      const result = toImportedPart(
        record({ vehicles: 'bmw:x5:G05:40i|audi:a4:B9:35tdi|vw:golf:8:1.5' }),
        allColumns,
        lookups,
      );

      expect(result.errors).toEqual([
        'Unknown vehicle: audi:a4:B9:35tdi, vw:golf:8:1.5',
      ]);
      expect(result.failed).toEqual(['vehicleIds']);
    });
  });
});
