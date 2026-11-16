import type { PageSize } from '../dto/parts-page.dto.js';

export const PAGE_SIZES = [2, 6, 12, 24] as const;

export const DEFAULT_PAGE_SIZE = PAGE_SIZES[0];

export function normalizeLimit(value: string | undefined): PageSize {
  if (!value) return DEFAULT_PAGE_SIZE;
  const n = Number(value) as PageSize;
  return (PAGE_SIZES as readonly number[]).includes(n) ? n : DEFAULT_PAGE_SIZE;
}

export function parsePage(value: string | undefined) {
  const pageNum = Number(value);
  return Number.isInteger(pageNum) && pageNum > 0 ? pageNum : 1;
}
