import { BadRequestException } from '@nestjs/common';
import { MAX_IMPORT_ROWS, parseImportCsv } from './parse-import-csv.js';

const header = 'slug,name,brand,description,category';

describe('parseImportCsv', () => {
  it('reads the header and the rows', () => {
    const { columns, records } = parseImportCsv(
      `${header}\nbrake-pads,Pads,Bosch,Front pads,brakes\n`,
    );

    expect(columns).toEqual([
      'slug',
      'name',
      'brand',
      'description',
      'category',
    ]);
    expect(records).toEqual([
      {
        slug: 'brake-pads',
        name: 'Pads',
        brand: 'Bosch',
        description: 'Front pads',
        category: 'brakes',
      },
    ]);
  });

  it('accepts a BOM, which Excel puts at the start of a file', () => {
    const { columns } = parseImportCsv(`﻿${header}\n`);

    expect(columns[0]).toBe('slug');
  });

  it('keeps commas and line breaks inside quotes', () => {
    const { records } = parseImportCsv(
      `${header}\na,A,B,"Pads, front\nand rear",c\n`,
    );

    expect(records[0].description).toBe('Pads, front\nand rear');
  });

  it('trims the cells and skips empty lines', () => {
    const { records } = parseImportCsv(`${header}\n\n a , A , B , D , c \n\n`);

    expect(records).toHaveLength(1);
    expect(records[0].slug).toBe('a');
  });

  it('reads the optional columns', () => {
    const { columns } = parseImportCsv(
      `${header},price,partNumbers,vehicles\n`,
    );

    expect(columns).toContain('vehicles');
  });

  describe('rejects the whole file', () => {
    it.each([
      ['an unknown column', `${header},colour\n`, 'Unknown column: colour'],
      [
        'a missing column',
        'slug,name\n',
        'Missing column: brand, description, category',
      ],
      [
        'a repeated column',
        `${header},slug\n`,
        'The same column appears twice',
      ],
      ['an empty file', '', 'Missing column'],
    ])('for %s', (_, text, message) => {
      expect(() => parseImportCsv(text)).toThrow(BadRequestException);
      expect(() => parseImportCsv(text)).toThrow(message);
    });

    it('for a row with the wrong number of cells, naming the line', () => {
      expect(() => parseImportCsv(`${header}\na,b,c\n`)).toThrow(
        /Invalid CSV.*line 2/,
      );
    });

    it('for too many rows', () => {
      const rows = Array.from(
        { length: MAX_IMPORT_ROWS + 1 },
        (_, i) => `s${i},n,b,d,c`,
      );

      expect(() => parseImportCsv([header, ...rows].join('\n'))).toThrow(
        'Too many rows',
      );
    });
  });
});
