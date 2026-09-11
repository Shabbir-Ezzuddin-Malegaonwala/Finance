export type PageWindow = { page: number; skip: number; totalPages: number };

export const toSkip = (page: number, limit: number) => (page - 1) * limit;

export const clampPage = (requestedPage: number, limit: number, total: number): PageWindow => {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const page = Math.min(requestedPage, totalPages);
  return { page, skip: toSkip(page, limit), totalPages };
};
