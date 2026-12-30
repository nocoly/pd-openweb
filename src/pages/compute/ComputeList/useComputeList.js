import { useCallback, useEffect, useState } from 'react';
import computeApi from '../api/apps';

const initialQuery = {
  createdByMe: true,
  keyword: '',
  creatorId: '',
  page: 1,
  pageSize: 20,
  sortBy: 'createdAt',
  sortOrder: 'desc',
};

const useComputeList = projectId => {
  const [query, setQuery] = useState(initialQuery);
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!projectId) return;
    const abortController = new AbortController();
    computeApi
      .listApps(query, { abortController, silent: true, headers: { 'X-HAP-Compute-Org': projectId } })
      .then(data => {
        if (abortController.signal.aborted) return;
        if (!Array.isArray(data?.apps) || !Array.isArray(data.creators) || !Number.isInteger(data.total)) {
          throw new Error(_l('Compute 列表数据异常'));
        }

        setResult({ query, data });
      })
      .catch(error => {
        if (abortController.signal.aborted) return;
        setResult({ query });
        alert(error.message || _l('Compute 请求失败'), 2);
      });
    return () => abortController.abort();
  }, [projectId, query]);

  const loading = !!projectId && result?.query !== query;
  const data = loading ? null : result?.data;
  const updateQuery = useCallback(changes => setQuery(current => ({ ...current, page: 1, ...changes })), []);
  const reload = () => setQuery(current => ({ ...current }));

  const setScope = scope => {
    setQuery({ ...initialQuery, createdByMe: scope === 'mine' });
  };

  return { query, setScope, updateQuery, reload, data, loading };
};

export default useComputeList;
