import { DEFAULT_PAGE_SIZE, normalizeLimit, PAGE_SIZES } from './index.js';

describe('normalizeLimit', () => {
  it.each(PAGE_SIZES)(
    'keeps the allowed size %i (as a string from the query)',
    (size) => {
      expect(normalizeLimit(String(size))).toBe(size);
    },
  );

  it('falls back to the default for a size that is not allowed', () => {
    expect(normalizeLimit('5')).toBe(DEFAULT_PAGE_SIZE);
    expect(normalizeLimit('1000')).toBe(DEFAULT_PAGE_SIZE);
    expect(normalizeLimit('-6')).toBe(DEFAULT_PAGE_SIZE);
  });

  it('falls back to the default for garbage and a missing value', () => {
    expect(normalizeLimit('abc')).toBe(DEFAULT_PAGE_SIZE);
    expect(normalizeLimit('')).toBe(DEFAULT_PAGE_SIZE);
    expect(normalizeLimit(undefined as never)).toBe(DEFAULT_PAGE_SIZE);
  });
});
