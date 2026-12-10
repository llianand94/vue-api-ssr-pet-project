import { fullTextQuery } from './full-text.js';

describe('fullTextQuery', () => {
  it('requires every word and lets each one continue', () => {
    expect(fullTextQuery('Brake pads')).toBe('+brake* +pads*');
  });

  it('keeps only letters and digits: no BOOLEAN MODE operators get through', () => {
    expect(fullTextQuery('+brake -pads "front" (a) ~x* <b> >c @d')).toBe(
      '+brake* +pads* +front* +x* +b* +c* +d*',
    );
  });

  it('splits words at dashes and keeps accented and non-latin letters', () => {
    expect(fullTextQuery('brake-pad Größe фильтр')).toBe(
      '+brake* +pad* +größe* +фильтр*',
    );
  });

  it('drops stopwords: a required stopword would match nothing', () => {
    expect(fullTextQuery('the oil filter')).toBe('+oil* +filter*');
  });

  it('is null when nothing usable is left', () => {
    expect(fullTextQuery('')).toBeNull();
    expect(fullTextQuery('  -+ ')).toBeNull();
    expect(fullTextQuery('the of')).toBeNull();
  });

  it('limits the number and the length of words', () => {
    const many = Array.from({ length: 20 }, (_, i) => `w${i}x`).join(' ');
    expect(fullTextQuery(many)?.split(' ')).toHaveLength(8);
    expect(fullTextQuery('a'.repeat(200) + 'b')).toBe(`+${'a'.repeat(84)}*`);
  });
});
