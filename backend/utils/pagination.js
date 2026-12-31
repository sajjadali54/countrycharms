function getPagination(query, defaultLimit) {
  const page = Math.min(10000, Math.max(1, Number.parseInt(query.page, 10) || 1));
  const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || defaultLimit));
  return { page, limit, skip: (page - 1) * limit };
}

module.exports = getPagination;
