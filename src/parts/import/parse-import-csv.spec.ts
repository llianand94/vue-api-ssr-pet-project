import { BadRequestException } from '@nestjs/common';
import {
  decodeUtf8,
  MAX_IMPORT_ROWS,
  parseImportCsv,
} from './parse-import-csv.js';

const header = 'slug,name,brand,description,category';

describe('parseImportCsv', () => {
  it('reads the header and the rows', () => {
    const { columns, rows } = parseImportCsv(
      `${header}\nbrake-pads,Pads,Bosch,Front pads,brakes\n`,
    );

    expect(columns).toEqual([
      'slug',
      'name',
      'brand',
      'description',
      'category',
    ]);
    expect(rows).toEqual([
      {
        row: 2,
        record: {
          slug: 'brake-pads',
          name: 'Pads',
          brand: 'Bosch',
          description: 'Front pads',
          category: 'brakes',
        },
      },
    ]);
  });

  it('accepts a BOM, which Excel puts at the start of a file', () => {
    const { columns } = parseImportCsv(`﻿${header}\n`);

    expect(columns[0]).toBe('slug');
  });

  it('keeps commas and line breaks inside quotes', () => {
    const { rows } = parseImportCsv(
      `${header}\na,A,B,"Pads, front\nand rear",c\n`,
    );

    expect(rows[0].record.description).toBe('Pads, front\nand rear');
  });

  it('trims the cells and skips empty lines', () => {
    const { rows } = parseImportCsv(`${header}\n\n a , A , B , D , c \n\n`);

    expect(rows).toHaveLength(1);
    expect(rows[0].record.slug).toBe('a');
  });

  describe('row numbers are the ones of a spreadsheet (the header is row 1)', () => {
    const rowOf = (text: string) => parseImportCsv(text).rows.map((r) => r.row);

    it('counts empty lines, they are rows of the table', () => {
      expect(rowOf(`${header}\n\n\na,A,B,D,c\nb,A,B,D,c\n`)).toEqual([4, 5]);
    });

    it('counts a cell with line breaks as one row', () => {
      expect(rowOf(`${header}\na,A,B,"two\nlines",c\nb,A,B,D,c\n`)).toEqual([
        2, 3,
      ]);
    });

    it('counts both together', () => {
      const text = `${header}\na,A,B,"x\ny",c\n\nb,A,B,D,c\n`;

      expect(rowOf(text)).toEqual([2, 4]);
    });

    it('works with Windows line endings', () => {
      expect(rowOf(`${header}\r\na,A,B,D,c\r\n\r\nb,A,B,D,c\r\n`)).toEqual([
        2, 4,
      ]);
    });
  });

  describe('a line of commas only (Excel adds them at the end)', () => {
    it('is not a part, but it still takes a row number', () => {
      const { rows } = parseImportCsv(
        `${header}\na,A,B,D,c\n,,,,\nb,A,B,D,c\n,,,,\n`,
      );

      expect(rows.map((r) => [r.row, r.record.slug])).toEqual([
        [2, 'a'],
        [4, 'b'],
      ]);
    });

    it('does not count for the limit of rows', () => {
      const blank = Array.from({ length: MAX_IMPORT_ROWS + 1 }, () => ',,,,');

      expect(parseImportCsv([header, ...blank].join('\n')).rows).toEqual([]);
    });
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

  describe('decodeUtf8', () => {
    it('reads UTF-8, letters outside ASCII too', () => {
      expect(decodeUtf8(Buffer.from('Тормозные колодки ü', 'utf8'))).toBe(
        'Тормозные колодки ü',
      );
    });

    it('drops the BOM', () => {
      expect(decodeUtf8(Buffer.from('\uFEFFslug', 'utf8'))).toBe('slug');
    });

    it('refuses a file in another encoding instead of reading broken letters', () => {
      // "Колодки" in Windows-1251
      const windows1251 = Buffer.from([
        0xca, 0xee, 0xeb, 0xee, 0xe4, 0xea, 0xe8,
      ]);

      expect(() => decodeUtf8(windows1251)).toThrow(BadRequestException);
      expect(() => decodeUtf8(windows1251)).toThrow(
        'The file must be UTF-8 text',
      );
    });
  });
});
