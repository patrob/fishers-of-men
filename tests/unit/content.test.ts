import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DISCIPLES } from '../../src/data/disciples';
import { VERSES } from '../../src/data/scripture';

interface Chunk { chapterNumber?: number; verseNumber?: number; value?: string }
const squash = (s: string) => s.replace(/\s+/g, ' ').trim();

function webVerse(book: string, chapter: number, verse: number): string {
  const chunks = JSON.parse(readFileSync(`node_modules/world-english-bible/json/${book}.json`, 'utf8')) as Chunk[];
  return squash(chunks.filter((c) => c.chapterNumber === chapter && c.verseNumber === verse).map((c) => c.value ?? '').join(''));
}

describe('scripture', () => {
  it.each(Object.entries(VERSES))('quotes the World English Bible exactly: %s', (_id, v) => {
    for (const { verse, text } of v.parts) {
      const [before, after] = webVerse(v.book, v.chapter, verse).split(text);
      expect(text.length).toBeGreaterThan(20);
      expect(after, 'text must appear in the verse').toBeDefined();
      // Cuts fall between phrases: after a comma (and its "and"), a quotation mark or nothing at all.
      expect(before).toMatch(/(^|[,“‘]\s?|, and )$/);
      expect(text).toMatch(/[.,;?!]”?$/);
    }
    const numbers = v.parts.map((p) => p.verse);
    const range = numbers.length > 1 ? `${numbers[0]}–${numbers.at(-1)}` : `${numbers[0]}`;
    expect(v.label.toLowerCase().replace(/^1 /, '1')).toBe(`${v.book} ${v.chapter}:${range}`);
  });
});

describe('disciples', () => {
  it('lists eleven, without Judas Iscariot', () => {
    expect(DISCIPLES).toHaveLength(11);
    expect(new Set(DISCIPLES.map((d) => d.id)).size).toBe(11);
    expect(DISCIPLES.some((d) => /judas/i.test(d.name))).toBe(false);
  });

  it('lets Peter and John be played, and keeps the other nine locked', () => {
    expect(DISCIPLES.filter((d) => d.playable).map((d) => d.id)).toEqual(['peter', 'john']);
  });
});
