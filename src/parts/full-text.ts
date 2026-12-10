// InnoDB ignores these words (innodb_ft_default_stopword). A required stopword
// ("+the*") makes a BOOLEAN MODE query match nothing, so they are dropped first.
const STOPWORDS = new Set([
  'a', 'about', 'an', 'are', 'as', 'at', 'be', 'by', 'com', 'de', 'en', 'for',
  'from', 'how', 'i', 'in', 'is', 'it', 'la', 'of', 'on', 'or', 'that', 'the',
  'this', 'to', 'was', 'what', 'when', 'where', 'who', 'will', 'with', 'und',
  'www',
]);

const MAX_WORDS = 8;
const MAX_WORD_LENGTH = 84; // innodb_ft_max_token_size

// "Brake pads, front" -> "+brake* +pads* +front*": every word must be present
// (in any order, in the name or in the description) and may continue ("brak" finds "brake").
// Only letters and digits are kept, so the text cannot add BOOLEAN MODE operators.
// null when no usable word is left.
export function fullTextQuery(q: string): string | null {
  const words = (q.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])
    .filter((word) => !STOPWORDS.has(word))
    .slice(0, MAX_WORDS)
    .map((word) => `+${word.slice(0, MAX_WORD_LENGTH)}*`);
  return words.length ? words.join(' ') : null;
}
