import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UpdatePartDto } from './update-part.dto.js';

const errorsFor = (plain: object) =>
  validate(plainToInstance(UpdatePartDto, plain));

describe('specs validation', () => {
  it.each([
    ['missing', undefined],
    ['null', null],
    ['empty', {}],
    ['name -> text pairs', { width: '142 mm', 'Outer ø': '12' }],
  ])('accepts %s', async (_, specs) => {
    expect(await errorsFor({ specs })).toHaveLength(0);
  });

  it.each([
    ['an array', ['a']],
    ['a string', 'width'],
    ['a number value', { teeth: 12 }],
    ['a nested value', { a: { b: '1' } }],
    ['an empty value', { width: '  ' }],
    ['an empty name', { ' ': '1' }],
    ['a too long name', { ['k'.repeat(101)]: '1' }],
    ['a too long value', { k: 'v'.repeat(256) }],
    [
      'more than 50 pairs',
      Object.fromEntries(Array.from({ length: 51 }, (_, i) => [`k${i}`, 'v'])),
    ],
  ])('rejects %s', async (_, specs) => {
    const errors = await errorsFor({ specs });
    expect(errors.map((e) => e.property)).toEqual(['specs']);
  });
});
