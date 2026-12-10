import { BadRequestException, ConflictException, Logger } from '@nestjs/common';
import { PartsImportService } from './parts-import.service.js';

const header = 'slug,name,brand,description,category,price,partNumbers';
const line = (
  slug: string,
  rest = 'Pads,Bosch,Front pads,brakes,49.90,0 986 494 105',
) => `${slug},${rest}`;

describe('PartsImportService', () => {
  let service: PartsImportService;
  const findCategories = vi.fn();
  const findVehicles = vi.fn();
  const findParts = vi.fn();
  const createPart = vi.fn();
  const updatePartForAdmin = vi.fn();

  beforeEach(() => {
    for (const fn of [
      findCategories,
      findVehicles,
      findParts,
      createPart,
      updatePartForAdmin,
    ]) {
      fn.mockReset();
    }
    findCategories.mockResolvedValue([{ id: 2, slug: 'brakes' }]);
    findVehicles.mockResolvedValue([]);
    findParts.mockResolvedValue([]);

    service = new PartsImportService(
      {
        category: { findMany: findCategories },
        vehicle: { findMany: findVehicles },
        part: { findMany: findParts },
      } as never,
      { createPart, updatePartForAdmin } as never,
    );
  });

  it('creates the parts that are not in the database yet', async () => {
    const result = await service.importCsv(
      `${header}\n${line('a')}\n${line('b')}\n`,
    );

    expect(result).toEqual({ created: 2, updated: 0, errors: [] });
    expect(createPart).toHaveBeenCalledTimes(2);
    expect(updatePartForAdmin).not.toHaveBeenCalled();
  });

  it('hands the part to createPart with the category id and the number', async () => {
    await service.importCsv(`${header}\n${line('a')}\n`);

    expect(createPart.mock.calls[0][0]).toMatchObject({
      slug: 'a',
      categoryId: 2,
      price: 49.9,
      partNumbers: ['0 986 494 105'],
    });
  });

  it('rewrites a part that is found by slug', async () => {
    findParts.mockResolvedValue([{ id: 7, slug: 'a' }]);

    const result = await service.importCsv(
      `${header}\n${line('a')}\n${line('b')}\n`,
    );

    expect(result).toEqual({ created: 1, updated: 1, errors: [] });
    expect(updatePartForAdmin).toHaveBeenCalledWith(
      7,
      expect.objectContaining({ slug: 'a' }),
    );
    expect(createPart).toHaveBeenCalledTimes(1);
  });

  it('looks for the existing parts once, by the slugs of the file', async () => {
    await service.importCsv(`${header}\n${line('a')}\n${line('b')}\n`);

    expect(findParts).toHaveBeenCalledTimes(1);
    expect(findParts.mock.calls[0][0].where).toEqual({
      slug: { in: ['a', 'b'] },
    });
  });

  describe('a bad row is reported and the others are still imported', () => {
    it('reports an unknown category with the row of the table', async () => {
      const result = await service.importCsv(
        `${header}\n${line('a')}\n${line('b', 'Pads,Bosch,Front pads,tyres,49.90,1')}\n${line('c')}\n`,
      );

      expect(result.created).toBe(2);
      expect(result.errors).toEqual([
        { row: 3, message: 'Unknown category "tyres"' },
      ]);
    });

    it('reports a rule of the part: here a missing name', async () => {
      const result = await service.importCsv(
        `${header}\n${line('a', ',Bosch,Front pads,brakes,49.90,1')}\n`,
      );

      expect(result.created).toBe(0);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0]).toMatchObject({ row: 2 });
      expect(result.errors[0].message).toMatch(/name/);
    });

    it('reports every problem of one row, joined by a semicolon', async () => {
      const result = await service.importCsv(
        `${header}\n${line('a', ',Bosch,Front pads,tyres,49.90,0 986-494 105|0986494105')}\n`,
      );

      expect(result.created).toBe(0);
      expect(result.errors).toHaveLength(1);
      const { row, message } = result.errors[0];
      expect(row).toBe(2);
      expect(message.split('; ')).toEqual([
        'Unknown category "tyres"',
        expect.stringMatching(/name should not be empty/),
        'Duplicate part numbers',
      ]);
    });

    it('does not repeat an error: a bad price is one message', async () => {
      const result = await service.importCsv(
        `${header}\n${line('a', 'Pads,Bosch,Front pads,brakes,"49,90",1')}\n`,
      );

      expect(result.errors[0].message).toBe(
        'price must be a number like 49.90, got "49,90"',
      );
    });

    it('shows a repeated slug next to the other problems of that row', async () => {
      const result = await service.importCsv(
        `${header}\n${line('a')}\n${line('a', 'Pads,Bosch,Front pads,tyres,49.90,1')}\n`,
      );

      expect(result.errors).toEqual([
        {
          row: 3,
          message: 'Unknown category "tyres"; Slug "a" is repeated in the file',
        },
      ]);
    });

    it('a row with errors does not take its slug away from a later good row', async () => {
      const result = await service.importCsv(
        `${header}\n${line('a', 'Pads,Bosch,Front pads,tyres,49.90,1')}\n${line('a')}\n`,
      );

      expect(result.created).toBe(1);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].row).toBe(2);
    });

    it('numbers the rows like a spreadsheet, empty lines included', async () => {
      const result = await service.importCsv(
        `${header}\n\n${line('a')}\n,,,,,,\n${line('b', 'Pads,Bosch,Front pads,tyres,49.90,1')}\n`,
      );

      expect(result.created).toBe(1);
      expect(result.errors).toEqual([
        { row: 5, message: 'Unknown category "tyres"' },
      ]);
    });

    it('reports a slug that is repeated in the file, and imports the first one', async () => {
      const result = await service.importCsv(
        `${header}\n${line('a')}\n${line('a')}\n`,
      );

      expect(result.created).toBe(1);
      expect(result.errors).toEqual([
        { row: 3, message: 'Slug "a" is repeated in the file' },
      ]);
    });

    it('reports an error of the part itself (409, 400) for this row only', async () => {
      createPart.mockRejectedValueOnce(
        new ConflictException('This slug is already taken'),
      );
      createPart.mockRejectedValueOnce(
        new BadRequestException('Duplicate part numbers'),
      );

      const result = await service.importCsv(
        `${header}\n${line('a')}\n${line('b')}\n${line('c')}\n`,
      );

      expect(result.created).toBe(1);
      expect(result.errors).toEqual([
        { row: 2, message: 'This slug is already taken' },
        { row: 3, message: 'Duplicate part numbers' },
      ]);
    });

    it('stops on an unexpected error and keeps the report of the saved rows', async () => {
      createPart
        .mockResolvedValueOnce(undefined)
        .mockRejectedValueOnce(new Error('connection lost'));
      const log = vi
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => undefined);

      const result = await service.importCsv(
        `${header}\n${line('a')}\n${line('b')}\n${line('c')}\n`,
      );

      expect(result).toEqual({
        created: 1,
        updated: 0,
        errors: [],
        stoppedAtRow: 3,
      });
      expect(createPart).toHaveBeenCalledTimes(2);
      expect(log).toHaveBeenCalledOnce();
      log.mockRestore();
    });

    it('does not set stoppedAtRow when the import went to the end', async () => {
      const result = await service.importCsv(`${header}\n${line('a')}\n`);

      expect(result).not.toHaveProperty('stoppedAtRow');
    });
  });

  it('rejects a broken file before it touches anything', async () => {
    await expect(service.importCsv('slug,colour\n')).rejects.toThrow(
      BadRequestException,
    );
    expect(findCategories).not.toHaveBeenCalled();
    expect(createPart).not.toHaveBeenCalled();
  });

  it('an importing twice gives the same parts: the second run only rewrites', async () => {
    const csv = `${header}\n${line('a')}\n`;
    await service.importCsv(csv);
    findParts.mockResolvedValue([{ id: 1, slug: 'a' }]);

    const second = await service.importCsv(csv);

    expect(second).toEqual({ created: 0, updated: 1, errors: [] });
  });
});
