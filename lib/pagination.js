/**
 * Paging shared by the lists. The page size is the same everywhere (25 unless
 * the person picks another), and the server never trusts the number it is
 * given: anything outside the allowed sizes falls back to the default.
 */
export const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];
export const DEFAULT_PAGE_SIZE = 25;
export const MAX_PAGE_SIZE = 100;

/** Read `page` and `pageSize` from URLSearchParams (or a plain object) into safe values. */
export function readPaging(source) {
  const get = (key) => (typeof source?.get === "function" ? source.get(key) : source?.[key]);
  const page = Math.max(1, Math.floor(Number(get("page"))) || 1);
  const asked = Math.floor(Number(get("pageSize")));
  const pageSize = PAGE_SIZE_OPTIONS.includes(asked) ? asked : DEFAULT_PAGE_SIZE;
  return { page, pageSize, skip: (page - 1) * pageSize, take: pageSize };
}

/** True when the request asked for a page, so older callers keep getting the full list. */
export function wantsPaging(source) {
  const get = (key) => (typeof source?.get === "function" ? source.get(key) : source?.[key]);
  return get("page") != null || get("pageSize") != null;
}

/** The `pagination` block returned next to a page of rows. */
export function pageInfo(total, { page, pageSize }) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  return { page: Math.min(page, totalPages), pageSize, total, totalPages };
}
