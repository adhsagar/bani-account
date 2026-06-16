function parsePositiveInt(value, fallback, max = 100) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isInteger(parsed) || parsed < 0) return fallback;
  return Math.min(parsed, max);
}

function parsePagination(query, defaults = {}) {
  return {
    limit: parsePositiveInt(query.limit, defaults.limit || 50, defaults.maxLimit || 100),
    offset: parsePositiveInt(query.offset, defaults.offset || 0, defaults.maxOffset || 1000000)
  };
}

module.exports = { parsePositiveInt, parsePagination };
