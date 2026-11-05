const positiveIntegerPattern = /^[1-9]\d*$/;

type PaginationOptions = {
  defaultLimit: number;
  maxLimit: number;
};

export type Pagination = {
  limit: number;
  offset: number;
  page: number;
};

function parsePositiveInteger(value: string | undefined, fallback: number) {
  if (value === undefined) {
    return fallback;
  }

  if (!positiveIntegerPattern.test(value)) {
    return null;
  }

  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

export function parsePagination(
  pageParam: string | undefined,
  limitParam: string | undefined,
  options: PaginationOptions,
): Pagination | null {
  const page = parsePositiveInteger(pageParam, 1);
  const requestedLimit = parsePositiveInteger(limitParam, options.defaultLimit);

  if (page === null || requestedLimit === null) {
    return null;
  }

  const limit = Math.min(options.maxLimit, requestedLimit);
  return { page, limit, offset: (page - 1) * limit };
}
