import adminApi from '../../api/admin';

export const PAGE_SIZE = 20;

export function createAccessPager(org, app, range) {
  const params = { org, app, range };
  let rows = [];
  const cursors = new Set();
  let cursor;
  let complete = false;

  return async (page, query, matchingBucket, options) => {
    const word = query.trim().toLowerCase();
    const matches = row =>
      !word ||
      (matchingBucket && row.resource === matchingBucket) ||
      [row.message, row.path, row.resource, row.resourceLabel, row.requestId, row.statusCode].some(value =>
        String(value ?? '')
          .toLowerCase()
          .includes(word),
      );
    const filtered = rows.filter(matches);

    // 接口只支持游标。多找一条匹配记录才能判断是否还有下一页。
    while (!complete && filtered.length <= page * PAGE_SIZE) {
      let data;

      try {
        data = await adminApi.listAppAccessLogs({ ...params, cursor }, options);
        if (options.abortController.signal.aborted) return;
      } catch (error) {
        if (!options.abortController.signal.aborted && [401, 403, 404].includes(error.status)) {
          rows = [];
          cursor = undefined;
          cursors.clear();
        }

        throw error;
      }

      if (
        !Array.isArray(data?.logs) ||
        typeof data.hasMore !== 'boolean' ||
        (data.hasMore && (!data.nextCursor || cursors.has(data.nextCursor)))
      ) {
        throw new Error(_l('网站应用日志分页数据异常'));
      }

      rows.push(...data.logs);
      filtered.push(...data.logs.filter(matches));
      complete = !data.hasMore;
      cursor = data.nextCursor;
      if (cursor) cursors.add(cursor);
    }

    return { rows: filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), count: filtered.length, complete };
  };
}
