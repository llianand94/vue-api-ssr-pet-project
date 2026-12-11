import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import {
  AdminPartRow,
  PartRow,
  PartsService,
  reshape,
} from './parts.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { missingWhere } from './missing.js';
import { Prisma } from '../generated/prisma/client.js';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import {
  adminPartRow,
  base,
  createPartDto,
  vehicle,
} from '../../test/fixtures/part.js';

// a row as Prisma returns it with include: { category, partNumbers }
function publicPartRow(overrides: Record<string, unknown> = {}): PartRow {
  return {
    id: 1,
    ...base,
    price: new Prisma.Decimal('49.90'),
    specs: null,
    updatedAt: new Date('2026-12-10T13:47:34.000Z'),
    category: { id: 1, slug: 'brakes', name: 'Brakes' },
    partNumbers: [
      {
        id: 1,
        number: '0 986 494 105',
        numberNormalized: '0986494105',
        partId: 1,
      },
    ],
    ...overrides,
  };
}

const expectedPart = {
  id: 1,
  slug: base.slug,
  name: base.name,
  brand: base.brand,
  description: base.description,
  partNumber: '0 986 494 105',
  price: 49.9,
  categorySlug: 'brakes',
};

describe('reshape', () => {
  it('maps a database row to the API shape', () => {
    expect(reshape(publicPartRow())).toEqual(expectedPart);
  });

  it('turns a Decimal price into a number', () => {
    expect(typeof reshape(publicPartRow()).price).toBe('number');
  });

  it('keeps a missing price as null (price on request)', () => {
    expect(reshape(publicPartRow({ price: null })).price).toBeNull();
  });

  it('uses an empty string when the part has no numbers', () => {
    expect(reshape(publicPartRow({ partNumbers: [] })).partNumber).toBe('');
  });

  describe('in search results (with the normalized query)', () => {
    const twoNumbers = {
      partNumbers: [
        {
          id: 1,
          number: '0 986 494 105',
          numberNormalized: '0986494105',
          partId: 1,
        },
        { id: 2, number: 'W 712/95', numberNormalized: 'W71295', partId: 1 },
      ],
    };

    it('shows the number that matched, not the first one', () => {
      expect(reshape(publicPartRow(twoNumbers), 'W712').partNumber).toBe(
        'W 712/95',
      );
    });

    it('matches inside a number, not only at its start', () => {
      expect(reshape(publicPartRow(twoNumbers), '1295').partNumber).toBe(
        'W 712/95',
      );
    });

    it('shows the first number when none matched (found by name)', () => {
      expect(reshape(publicPartRow(twoNumbers), 'BRAKE').partNumber).toBe(
        '0 986 494 105',
      );
    });

    it('shows the first number without a query', () => {
      expect(reshape(publicPartRow(twoNumbers)).partNumber).toBe(
        '0 986 494 105',
      );
    });
  });

  it('does not leak extra columns', () => {
    const result = reshape(publicPartRow());
    expect(result).not.toHaveProperty('categoryId');
    expect(result).not.toHaveProperty('specs');
    expect(result).not.toHaveProperty('category');
    expect(result).not.toHaveProperty('partNumbers');
  });
});

describe('PartsService', () => {
  let service: PartsService;

  const findMany = vi.fn();
  const findUnique = vi.fn();
  const update = vi.fn();
  const create = vi.fn();
  const deleteOne = vi.fn();

  const count = vi.fn();
  const findUniqueOrThrow = vi.fn();
  const fitmentDeleteMany = vi.fn();
  const fitmentCreateMany = vi.fn();
  const numberDeleteMany = vi.fn();
  const numberCreateMany = vi.fn();
  const $queryRaw = vi.fn();
  const categoryFindMany = vi.fn();
  const configGet = vi.fn();

  beforeEach(async () => {
    // reset all mocks
    findMany.mockReset();
    findUnique.mockReset();
    count.mockReset();
    findUniqueOrThrow.mockReset();
    fitmentDeleteMany.mockReset();
    fitmentCreateMany.mockReset();
    numberDeleteMany.mockReset();
    numberCreateMany.mockReset();
    update.mockReset();
    create.mockReset();
    deleteOne.mockReset();
    $queryRaw.mockReset();
    $queryRaw.mockResolvedValue([]);
    categoryFindMany.mockReset();
    configGet.mockReset();
    // default state for the lists: one page of rows and the total
    findMany.mockResolvedValue([publicPartRow()]);
    count.mockResolvedValue(17);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PartsService,
        { provide: ConfigService, useValue: { get: configGet } },
        {
          provide: PrismaService,
          useFactory: () => {
            const db = {
              part: {
                findMany,
                findUnique,
                findUniqueOrThrow,
                count,
                update,
                create,
                delete: deleteOne,
              },
              fitment: {
                deleteMany: fitmentDeleteMany,
                createMany: fitmentCreateMany,
              },
              partNumber: {
                deleteMany: numberDeleteMany,
                createMany: numberCreateMany,
              },
              category: { findMany: categoryFindMany },
              // the callback gets the same fake as the transaction client
              $transaction: (callback: (tx: unknown) => unknown) =>
                callback(db),
              $queryRaw,
            };
            return db;
          },
        },
      ],
    }).compile();

    service = module.get<PartsService>(PartsService);
  });

  describe('getPart', () => {
    // the part page also loads the fitments
    const pageRow = (overrides: Record<string, unknown> = {}) =>
      publicPartRow({ fitments: [], ...overrides });

    it('looks the part up by slug and returns it in the API shape', async () => {
      findUnique.mockResolvedValue(pageRow());
      const slug = 'brake-pads-bosch';
      const result = await service.getPart(slug);

      expect(findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { slug } }),
      );
      expect(result).toEqual({
        ...expectedPart,
        partNumbers: ['0 986 494 105'],
        specs: {},
        vehicles: [],
      });
    });

    it('returns the vehicles the part fits', async () => {
      findUnique.mockResolvedValue(
        pageRow({ fitments: [{ vehicle: vehicle(3) }, { vehicle: vehicle(5) }] }),
      );

      const result = await service.getPart('brake-pads-bosch');

      expect(result.vehicles).toEqual([vehicle(3), vehicle(5)]);
    });

    it('asks the database for the fitments, ordered by vehicle', async () => {
      findUnique.mockResolvedValue(pageRow());
      await service.getPart('brake-pads-bosch');
      const { include } = findUnique.mock.calls[0][0];
      expect(include.fitments).toEqual({
        select: { vehicle: true },
        orderBy: { vehicleId: 'asc' },
      });
    });

    it('returns the specs, and only name -> text pairs', async () => {
      findUnique.mockResolvedValue(
        pageRow({ specs: { width: '142 mm', teeth: 12, nested: { a: 1 } } }),
      );

      const result = await service.getPart('brake-pads-bosch');

      expect(result.specs).toEqual({ width: '142 mm' });
    });

    it('returns every part number, in the order they were added', async () => {
      findUnique.mockResolvedValue(
        pageRow({
          partNumbers: [
            {
              id: 1,
              number: '0 986 494 105',
              numberNormalized: '0986494105',
              partId: 1,
            },
            {
              id: 2,
              number: '1302-7541',
              numberNormalized: '13027541',
              partId: 1,
            },
          ],
        }),
      );

      const result = await service.getPart('brake-pads-bosch');

      expect(result.partNumbers).toEqual(['0 986 494 105', '1302-7541']);
      expect(result.partNumber).toBe('0 986 494 105');
    });

    it('asks the database for all part numbers, not just the first', async () => {
      findUnique.mockResolvedValue(pageRow());
      await service.getPart('brake-pads-bosch');

      const { include } = findUnique.mock.calls[0][0];
      expect(include.partNumbers).toEqual({ orderBy: { id: 'asc' } });
    });

    it('returns an empty list when the part has no numbers', async () => {
      findUnique.mockResolvedValue(pageRow({ partNumbers: [] }));

      const result = await service.getPart('brake-pads-bosch');

      expect(result.partNumbers).toEqual([]);
      expect(result.partNumber).toBe('');
    });

    it('throws NotFoundException when there is no such part', async () => {
      findUnique.mockResolvedValue(null);
      await expect(service.getPart('none')).rejects.toThrow(NotFoundException);
    });
  });

  describe('getPartForAdmin', () => {
    it('returns the whole part with plain numbers and vehicle ids', async () => {
      findUnique.mockResolvedValue(
        adminPartRow({
          partNumbers: [
            {
              id: 1,
              number: '0 986 494 105',
              numberNormalized: 'X',
              partId: 1,
            },
            { id: 2, number: '1302-7541', numberNormalized: 'Y', partId: 1 },
          ],
          fitments: [{ vehicle: vehicle(3) }, { vehicle: vehicle(5) }],
          specs: { width: '142 mm' },
        }),
      );

      await expect(service.getPartForAdmin(1)).resolves.toEqual({
        id: 1,
        slug: 'brake-pads-bosch',
        name: 'Front brake pads',
        brand: 'Bosch',
        description: 'Front brake pad set',
        price: 49.9,
        categoryId: 1,
        specs: { width: '142 mm' },
        partNumbers: ['0 986 494 105', '1302-7541'],
        vehicles: [vehicle(3), vehicle(5)],
      });
    });

    it('keeps a missing price as null', async () => {
      findUnique.mockResolvedValue(adminPartRow({ price: null, fitments: [] }));
      const part = await service.getPartForAdmin(1);
      expect(part.price).toBeNull();
      expect(part.vehicles).toEqual([]);
    });

    it('throws NotFoundException when there is no such part', async () => {
      findUnique.mockResolvedValue(null);
      await expect(service.getPartForAdmin(99)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('updatePartForAdmin', () => {
    it('writes the fields of the part itself', async () => {

      await service.updatePartForAdmin(1, { name: 'New name', price: null });

      expect(update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 1 },
          data: expect.objectContaining({ name: 'New name', price: null }),
        }),
      );
    });

    it('replaces the fitments with the given vehicleIds', async () => {

      await service.updatePartForAdmin(1, { vehicleIds: [1, 2] });

      expect(fitmentDeleteMany).toHaveBeenCalledWith({
        where: { partId: 1, vehicleId: { notIn: [1, 2] } },
      });
      expect(fitmentCreateMany).toHaveBeenCalledWith({
        data: [
          { partId: 1, vehicleId: 1 },
          { partId: 1, vehicleId: 2 },
        ],
        skipDuplicates: true,
      });
    });

    it('clears the fitments when vehicleIds is an empty list', async () => {

      await service.updatePartForAdmin(1, { vehicleIds: [] });

      expect(fitmentDeleteMany).toHaveBeenCalledWith({
        where: { partId: 1, vehicleId: { notIn: [] } },
      });
      expect(fitmentCreateMany).not.toHaveBeenCalled();
    });

    it('leaves the fitments alone when vehicleIds is not sent', async () => {

      await service.updatePartForAdmin(1, { name: 'New name', price: null });

      expect(fitmentDeleteMany).not.toHaveBeenCalled();
      expect(fitmentCreateMany).not.toHaveBeenCalled();
    });

    it('returns nothing and does not read the part back', async () => {
      await expect(
        service.updatePartForAdmin(1, { name: 'x' }),
      ).resolves.toBeUndefined();
      expect(findUniqueOrThrow).not.toHaveBeenCalled();
      expect(findUnique).not.toHaveBeenCalled();
    });

    it('replaces the part numbers and normalizes them', async () => {
      const partNumbers = ['a b', 'c-d'];
      const numbersNormalized = ['AB', 'CD'];

      await service.updatePartForAdmin(1, { partNumbers });

      expect(numberDeleteMany).toHaveBeenCalledWith({ where: { partId: 1 } });
      expect(numberCreateMany).toHaveBeenCalledWith({
        data: [
          {
            number: partNumbers[0],
            numberNormalized: numbersNormalized[0],
            partId: 1,
          },
          {
            number: partNumbers[1],
            numberNormalized: numbersNormalized[1],
            partId: 1,
          },
        ],
      });
    });

    it('replaces the specs', async () => {
      await service.updatePartForAdmin(1, { specs: { width: '142 mm' } });
      expect(update.mock.calls[0][0].data.specs).toEqual({ width: '142 mm' });
    });

    it('clears the specs for null and for an empty object', async () => {
      await service.updatePartForAdmin(1, { specs: null });
      await service.updatePartForAdmin(1, { specs: {} });
      expect(update.mock.calls[0][0].data.specs).toBe(Prisma.DbNull);
      expect(update.mock.calls[1][0].data.specs).toBe(Prisma.DbNull);
    });

    it('leaves the specs alone when they are not sent', async () => {
      await service.updatePartForAdmin(1, { name: 'x' });
      expect(update.mock.calls[0][0].data.specs).toBeUndefined();
    });

    it('removes all part numbers when an empty list is sent', async () => {

      await service.updatePartForAdmin(1, { partNumbers: [] });

      expect(numberDeleteMany).toHaveBeenCalledWith({ where: { partId: 1 } });
      expect(numberCreateMany).not.toHaveBeenCalled();
    });

    it('leaves the part numbers alone when they are not sent', async () => {
      await service.updatePartForAdmin(1, {});
      expect(numberDeleteMany).not.toHaveBeenCalled();
      expect(numberCreateMany).not.toHaveBeenCalled();
    });

    it('answers 400 and writes nothing when part numbers repeat after normalizing', async () => {
      await expect(
        service.updatePartForAdmin(1, {
          partNumbers: ['0 986-494 105', '0986494105'],
        }),
      ).rejects.toThrow(BadRequestException);
      expect(update).not.toHaveBeenCalled();
    });

    it('answers 400 for a part number with no letters or digits', async () => {
      await expect(
        service.updatePartForAdmin(1, { partNumbers: ['---'] }),
      ).rejects.toThrow(BadRequestException);
      expect(update).not.toHaveBeenCalled();
    });
  });

  describe('createPart', () => {
    it('writes the fields, the fitments and the normalized part numbers', async () => {
      create.mockResolvedValue(adminPartRow());
      const dto = createPartDto();
      await service.createPart(dto);

      expect(create.mock.calls[0][0].data).toMatchObject({
        slug: dto.slug,
        name: dto.name,
        fitments: {
          createMany: {
            data: dto.vehicleIds?.map((vehicleId) => ({ vehicleId })),
            skipDuplicates: true,
          },
        },
        partNumbers: {
          create: [
            { number: '0 986 494 105', numberNormalized: '0986494105' },
            { number: '1302-7541', numberNormalized: '13027541' },
          ],
        },
      });
    });

    it('writes the specs when they are given', async () => {
      create.mockResolvedValue(adminPartRow());
      await service.createPart(createPartDto({ specs: { width: '142 mm' } }));
      expect(create.mock.calls[0][0].data.specs).toEqual({ width: '142 mm' });
    });

    it('does not send fitments when vehicleIds is not given', async () => {
      create.mockResolvedValue(adminPartRow({ fitments: [] }));
      await service.createPart(createPartDto({ vehicleIds: undefined }));
      const { data } = create.mock.lastCall?.[0];
      expect(create).toHaveBeenCalledTimes(1);
      expect(data).not.toHaveProperty('fitments');
    });

    it('does not send partNumbers when partNumbers is not given', async () => {
      create.mockResolvedValue(adminPartRow({ partNumbers: [] }));
      await service.createPart(createPartDto({ partNumbers: undefined }));
      const { data } = create.mock.lastCall?.[0];
      expect(create).toHaveBeenCalledTimes(1);
      expect(data).not.toHaveProperty('partNumbers');
    });

    it('answers 400 and writes nothing when part numbers repeat after normalizing', async () => {
      await expect(
        service.createPart(
          createPartDto({ partNumbers: ['0 986-494 105', '0986494105'] }),
        ),
      ).rejects.toThrow(BadRequestException);
      expect(create).not.toHaveBeenCalled();
    });

    it('throws ConflictException when the slug is already taken', async () => {
      create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('dup', {
          code: 'P2002',
          clientVersion: 'test',
        }),
      );
      await expect(service.createPart(createPartDto())).rejects.toThrow(
        ConflictException,
      );
    });

    it('throws BadRequestException when the category or a vehicle does not exist', async () => {
      create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('fk', {
          code: 'P2003',
          clientVersion: 'test',
        }),
      );

      await expect(service.createPart(createPartDto())).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('getParts', () => {
    it('returns a page: items, total, page and pageSize', async () => {
      const result = await service.getParts({});

      expect(result).toEqual({
        items: [
          expect.objectContaining({
            slug: 'brake-pads-bosch',
            categorySlug: 'brakes',
          }),
        ],
        total: 17,
        page: 1,
        pageSize: 2,
      });
    });

    describe('pagination', () => {
      it('takes the first page of the default size when no params are given', async () => {
        await service.getParts({});

        expect(findMany).toHaveBeenCalledWith(
          expect.objectContaining({
            skip: 0,
            take: 2,
            orderBy: { id: 'asc' },
          }),
        );
      });

      it('skips earlier pages (query values arrive as strings)', async () => {
        const result = await service.getParts({ page: '3', limit: '6' });

        expect(findMany).toHaveBeenCalledWith(
          expect.objectContaining({ skip: 12, take: 6 }),
        );
        expect(result.page).toBe(3);
        expect(result.pageSize).toBe(6);
      });

      it.each(['0', '-1', 'abc', '1.5', ''])(
        'falls back to page 1 for page=%j',
        async (page) => {
          const result = await service.getParts({ page });

          expect(result.page).toBe(1);
          expect(findMany).toHaveBeenCalledWith(
            expect.objectContaining({ skip: 0 }),
          );
        },
      );

      it('does not trust the client page size', async () => {
        const result = await service.getParts({ limit: '100000' });

        expect(result.pageSize).toBe(2);
        expect(findMany).toHaveBeenCalledWith(
          expect.objectContaining({ take: 2 }),
        );
      });
    });

    describe('filters', () => {
      it('has no conditions when no filters are given', async () => {
        await service.getParts({});

        expect(findMany).toHaveBeenCalledWith(
          expect.objectContaining({ where: {} }),
        );
      });

      it('filters by category slug', async () => {
        await service.getParts({ category: 'brakes' });

        expect(findMany).toHaveBeenCalledWith(
          expect.objectContaining({
            where: { category: { slug: 'brakes' } },
          }),
        );
      });

      it('filters by make only', async () => {
        await service.getParts({ make: 'bmw' });

        expect(findMany).toHaveBeenCalledWith(
          expect.objectContaining({
            where: { fitments: { some: { vehicle: { makeSlug: 'bmw' } } } },
          }),
        );
      });

      it('filters by make and model', async () => {
        await service.getParts({ make: 'bmw', model: 'x5' });

        expect(findMany).toHaveBeenCalledWith(
          expect.objectContaining({
            where: {
              fitments: {
                some: { vehicle: { makeSlug: 'bmw', modelSlug: 'x5' } },
              },
            },
          }),
        );
      });

      it('filters by vehicle id as a number', async () => {
        await service.getParts({ vehicleId: '6' });

        expect(findMany).toHaveBeenCalledWith(
          expect.objectContaining({
            where: { fitments: { some: { vehicle: { id: 6 } } } },
          }),
        );
      });

      it('combines category and vehicle filters', async () => {
        await service.getParts({ category: 'brakes', make: 'bmw' });

        expect(findMany).toHaveBeenCalledWith(
          expect.objectContaining({
            where: {
              category: { slug: 'brakes' },
              fitments: { some: { vehicle: { makeSlug: 'bmw' } } },
            },
          }),
        );
      });

      it('counts with the same conditions, so total matches the filtered list', async () => {
        await service.getParts({ category: 'brakes', make: 'bmw' });

        const where = findMany.mock.calls[0]![0].where;
        expect(count).toHaveBeenCalledWith({ where });
      });

      it.each(['0', '-1', 'abc', '1.5', ''])(
        'ignores an unusable vehicle id instead of querying with NaN',
        async (id) => {
          await service.getParts({ vehicleId: id });

          expect(findMany).toHaveBeenCalledWith(
            expect.objectContaining({ where: {} }),
          );
        },
      );
    });

    it('loads the category and only the first part number', async () => {
      await service.getParts({});

      expect(findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          include: {
            category: true,
            partNumbers: { take: 1, orderBy: { id: 'asc' } },
          },
        }),
      );
    });
  });
  describe('searchParts', () => {
    // the OR block that every non-empty search must produce
    const orFor = (nq: string, text: string, slugText = text) => [
      { partNumbers: { some: { numberNormalized: { contains: nq } } } },
      { name: { contains: text } },
      { brand: { contains: text } },
      { slug: { contains: slugText } },
    ];

    describe('nothing to search for', () => {
      it.each([
        ['an empty q', { q: '' }],
        ['a missing q', {}],
        ['blank q', { q: '   ' }],
        ['only separators', { q: ' - / . ' }],
      ])('returns an empty page without querying for %s', async (_, query) => {
        const result = await service.searchParts(query);

        expect(result).toEqual({ items: [], total: 0, page: 1, pageSize: 2 });
        expect(findMany).not.toHaveBeenCalled();
        expect(count).not.toHaveBeenCalled();
      });

      it('keeps the requested page and size in the empty page', async () => {
        const result = await service.searchParts({
          q: '',
          page: '3',
          limit: '6',
        });

        expect(result).toEqual({ items: [], total: 0, page: 3, pageSize: 6 });
      });
    });

    describe('full-text search', () => {
      it('asks the FULLTEXT index for the words, in any order', async () => {
        await service.searchParts({ q: 'pads brake' });

        expect($queryRaw).toHaveBeenCalledTimes(1);
        expect($queryRaw.mock.calls[0]).toContain('+pads* +brake*');
      });

      it('adds the matches to the conditions and puts the best match first', async () => {
        $queryRaw.mockResolvedValue([{ id: 7 }, { id: 3n }]);

        await service.searchParts({ q: 'brake pads' });

        const args = findMany.mock.calls[0][0];
        expect(args.where.OR).toContainEqual({ id: { in: [7, 3] } });
        expect(args.orderBy).toEqual([
          {
            _relevance: {
              fields: ['name', 'description'],
              search: '+brake* +pads*',
              sort: 'desc',
            },
          },
          { id: 'asc' },
        ]);
      });

      it('keeps the order by id and the plain conditions when nothing matched', async () => {
        await service.searchParts({ q: 'oil' });

        const args = findMany.mock.calls[0][0];
        expect(args.where.OR).toHaveLength(4);
        expect(args.orderBy).toEqual({ id: 'asc' });
      });

      it('does not ask the index when no usable word is left', async () => {
        await service.searchParts({ q: 'the' });

        expect($queryRaw).not.toHaveBeenCalled();
      });

      it('skips the index and the relevance order when SEARCH_FULLTEXT is false', async () => {
        configGet.mockReturnValue('false');

        await service.searchParts({ q: 'brake pads' });

        const args = findMany.mock.calls[0][0];
        expect($queryRaw).not.toHaveBeenCalled();
        expect(args.where.OR).toHaveLength(4);
        expect(args.orderBy).toEqual({ id: 'asc' });
      });
    });

    describe('matching', () => {
      it('looks for a part number fragment OR a name', async () => {
        await service.searchParts({ q: 'oil' });

        expect(findMany).toHaveBeenCalledWith(
          expect.objectContaining({ where: { OR: orFor('OIL', 'oil') } }),
        );
      });

      it('normalizes the number part only: separators and case are dropped', async () => {
        await service.searchParts({ q: 'w 712/95' });

        expect(findMany).toHaveBeenCalledWith(
          expect.objectContaining({
            where: { OR: orFor('W71295', 'w 712/95', 'w-712/95') },
          }),
        );
      });

      it('keeps spaces in the name search, so a phrase can match', async () => {
        await service.searchParts({ q: '  front brake ' });

        expect(findMany).toHaveBeenCalledWith(
          expect.objectContaining({
            where: { OR: orFor('FRONTBRAKE', 'front brake', 'front-brake') },
          }),
        );
      });

      it('also looks at the brand and at the slug (words joined by dashes)', async () => {
        await service.searchParts({ q: 'Brake  Pads' });

        const { where } = findMany.mock.calls[0][0];
        expect(where.OR).toContainEqual({ brand: { contains: 'Brake  Pads' } });
        expect(where.OR).toContainEqual({ slug: { contains: 'brake-pads' } });
      });
    });

    describe('filters', () => {
      it('puts the vehicle condition next to OR, so both must hold', async () => {
        await service.searchParts({ q: 'oil', make: 'bmw', model: 'x5' });

        expect(findMany).toHaveBeenCalledWith(
          expect.objectContaining({
            where: {
              fitments: {
                some: { vehicle: { makeSlug: 'bmw', modelSlug: 'x5' } },
              },
              OR: orFor('OIL', 'oil'),
            },
          }),
        );
      });

      it('filters by vehicle id as a number', async () => {
        await service.searchParts({ q: 'oil', vehicleId: '6' });

        expect(findMany).toHaveBeenCalledWith(
          expect.objectContaining({
            where: {
              fitments: { some: { vehicle: { id: 6 } } },
              OR: orFor('OIL', 'oil'),
            },
          }),
        );
      });

      it('filters by category', async () => {
        await service.searchParts({ q: 'oil', category: 'filters' });

        expect(findMany).toHaveBeenCalledWith(
          expect.objectContaining({
            where: {
              category: { slug: 'filters' },
              OR: orFor('OIL', 'oil'),
            },
          }),
        );
      });

      it('ignores an unusable vehicle id', async () => {
        await service.searchParts({ q: 'oil', vehicleId: 'abc' });

        expect(findMany).toHaveBeenCalledWith(
          expect.objectContaining({ where: { OR: orFor('OIL', 'oil') } }),
        );
      });

      it('counts with the same conditions, so total matches the found list', async () => {
        await service.searchParts({
          q: 'oil',
          category: 'filters',
          make: 'bmw',
        });

        const where = findMany.mock.calls[0]![0].where;
        expect(count).toHaveBeenCalledWith({ where });
      });
    });

    describe('paging and result', () => {
      it('uses the first page of the default size by default', async () => {
        await service.searchParts({ q: 'oil' });

        expect(findMany).toHaveBeenCalledWith(
          expect.objectContaining({
            skip: 0,
            take: 2,
            orderBy: { id: 'asc' },
          }),
        );
      });

      it('skips earlier pages (query values arrive as strings)', async () => {
        const result = await service.searchParts({
          q: 'oil',
          page: '2',
          limit: '6',
        });

        expect(findMany).toHaveBeenCalledWith(
          expect.objectContaining({ skip: 6, take: 6 }),
        );
        expect(result.page).toBe(2);
        expect(result.pageSize).toBe(6);
      });

      it('does not trust the client page size', async () => {
        const result = await service.searchParts({ q: 'oil', limit: '100000' });

        expect(result.pageSize).toBe(2);
        expect(findMany).toHaveBeenCalledWith(
          expect.objectContaining({ take: 2 }),
        );
      });

      it('returns items in the API shape together with the total', async () => {
        const result = await service.searchParts({ q: 'brake' });

        expect(result).toEqual({
          items: [expectedPart],
          total: 17,
          page: 1,
          pageSize: 2,
        });
      });

      it('loads the category and all part numbers, to show the matching one', async () => {
        await service.searchParts({ q: 'oil' });

        expect(findMany).toHaveBeenCalledWith(
          expect.objectContaining({
            include: {
              category: true,
              partNumbers: { orderBy: { id: 'asc' } },
            },
          }),
        );
      });
    });
  });

  describe('getSlugs', () => {
    it('returns slugs', async () => {
      findMany.mockResolvedValue([{ slug: 'a' }, { slug: 'b' }]);

      const result = await service.getSlugs();
      expect(findMany).toHaveBeenCalledWith(
        expect.objectContaining({ select: { slug: true } }),
      );

      expect(result).toEqual(['a', 'b']);
    });
  });

  describe('getAdminStats', () => {
    it('shapes counts, all categories and the recent parts', async () => {
      const updatedAt = new Date('2026-12-10T13:47:34.000Z');
      // the counts are asked in this order: total, price, numbers, specs, vehicles
      for (const n of [10, 1, 2, 3, 4]) count.mockResolvedValueOnce(n);
      categoryFindMany.mockResolvedValue([
        { id: 5, slug: 'oil', name: 'Oil', _count: { parts: 0 } },
      ]);
      findMany.mockResolvedValue([
        { id: 9, slug: 'p', name: 'P', brand: 'B', updatedAt },
      ]);

      await expect(service.getAdminStats()).resolves.toEqual({
        total: 10,
        missing: { price: 1, numbers: 2, specs: 3, vehicles: 4 },
        categories: [{ id: 5, slug: 'oil', name: 'Oil', count: 0 }],
        recent: [
          {
            id: 9,
            slug: 'p',
            name: 'P',
            brand: 'B',
            updatedAt: '2026-12-10T13:47:34.000Z',
          },
        ],
      });
    });

    it('counts with the shared missing conditions', async () => {
      count.mockResolvedValue(0);
      categoryFindMany.mockResolvedValue([]);
      findMany.mockResolvedValue([]);

      await service.getAdminStats();

      expect(count.mock.calls.map(([arg]) => arg)).toEqual([
        undefined,
        { where: missingWhere('price') },
        { where: missingWhere('numbers') },
        { where: missingWhere('specs') },
        { where: missingWhere('vehicles') },
      ]);
    });

    it('lists categories by name and the 5 newest parts', async () => {
      count.mockResolvedValue(0);
      categoryFindMany.mockResolvedValue([]);
      findMany.mockResolvedValue([]);

      await service.getAdminStats();

      expect(categoryFindMany).toHaveBeenCalledWith(
        expect.objectContaining({ orderBy: { name: 'asc' } }),
      );
      expect(findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          take: 5,
          orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
        }),
      );
    });
  });

  describe('getPartsForAdmin', () => {
    const whereOfTheQuery = () => findMany.mock.calls[0][0].where;

    it.each([
      ['no q', {}],
      ['an empty q', { q: '' }],
      ['a blank q', { q: '   ' }],
    ])('lists every part for %s (no search condition)', async (_, query) => {
      await service.getPartsForAdmin(query);

      expect(whereOfTheQuery()).toEqual({});
    });

    it('searches when q is given', async () => {
      await service.getPartsForAdmin({ q: 'oil' });

      expect(whereOfTheQuery().OR).toHaveLength(4);
    });

    it('keeps the category filter and the paging in both cases', async () => {
      const paging = { category: 'brakes', page: '2', limit: '6' };

      await service.getPartsForAdmin(paging);
      await service.getPartsForAdmin({ ...paging, q: 'oil' });

      for (const [args] of findMany.mock.calls) {
        expect(args).toMatchObject({
          where: { category: { slug: 'brakes' } },
          take: 6,
          skip: 6,
        });
      }
    });

    it.each(['price', 'numbers', 'specs', 'vehicles'] as const)(
      'filters by missing=%s, with and without q',
      async (missing) => {
        await service.getPartsForAdmin({ missing });
        await service.getPartsForAdmin({ missing, q: 'oil', category: 'x' });

        const [plain, searched] = findMany.mock.calls.map(([a]) => a.where);
        expect(plain.AND).toEqual([missingWhere(missing)]);
        expect(searched.AND).toEqual([missingWhere(missing)]);
        expect(searched.OR).toHaveLength(4);
        expect(searched.category).toEqual({ slug: 'x' });
        // the total is counted with the same filter
        expect(count.mock.calls[0][0].where.AND).toEqual([
          missingWhere(missing),
        ]);
      },
    );

    it('answers in the page shape', async () => {
      const result = await service.getPartsForAdmin({});

      expect(result).toMatchObject({ total: 17, page: 1, pageSize: 2 });
      expect(result.items).toHaveLength(1);
    });
  });

  describe('deletePart', () => {
    it('deletes the part by id', async () => {
      deleteOne.mockResolvedValue(undefined);
      const result = await service.deletePart(1);
      expect(deleteOne).toHaveBeenCalledWith({ where: { id: 1 } });
      expect(result).toEqual(undefined);
    });

    it('throws NotFoundException when there is no such part', async () => {
      deleteOne.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('not found', {
          code: 'P2025',
          clientVersion: 'test',
        }),
      );

      await expect(service.deletePart(99)).rejects.toThrow(NotFoundException);
    });
  });
});
