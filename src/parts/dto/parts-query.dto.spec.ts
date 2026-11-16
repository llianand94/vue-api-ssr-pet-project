import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PartsQueryDto } from './parts-query.dto.js';
import { SearchPartsQueryDto } from './search-parts-query.dto.js';

const errorsFor = (cls: new () => object, plain: object) =>
  validate(plainToInstance(cls, plain));

describe('PartsQueryDto', () => {
  it('accepts an empty query', async () => {
    expect(await errorsFor(PartsQueryDto, {})).toHaveLength(0);
  });

  it('accepts typical values (they arrive as strings)', async () => {
    const query = {
      category: 'brakes',
      make: 'bmw',
      model: 'x5',
      vehicleId: '6',
      page: '2',
      limit: '6',
    };
    expect(await errorsFor(PartsQueryDto, query)).toHaveLength(0);
  });

  it('rejects a repeated param (it arrives as an array)', async () => {
    const errors = await errorsFor(PartsQueryDto, { make: ['a', 'b'] });

    expect(errors.map((e) => e.property)).toEqual(['make']);
  });

  it('rejects a value that is too long', async () => {
    const errors = await errorsFor(PartsQueryDto, {
      category: 'x'.repeat(101),
    });

    expect(errors.map((e) => e.property)).toEqual(['category']);
  });
});

describe('SearchPartsQueryDto', () => {
  it('accepts a missing q', async () => {
    expect(await errorsFor(SearchPartsQueryDto, {})).toHaveLength(0);
  });

  it('validates the inherited fields too', async () => {
    const errors = await errorsFor(SearchPartsQueryDto, {
      q: 'oil',
      make: ['a', 'b'],
    });

    expect(errors.map((e) => e.property)).toEqual(['make']);
  });

  it('rejects a q that is too long', async () => {
    const errors = await errorsFor(SearchPartsQueryDto, { q: 'x'.repeat(101) });

    expect(errors.map((e) => e.property)).toEqual(['q']);
  });
});
