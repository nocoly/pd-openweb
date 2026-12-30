import { useCallback, useEffect, useImperativeHandle, useRef } from 'react';
import { useSetState } from 'react-use';
import _ from 'lodash';
import openAuthorAjax from 'src/api/openAuthor';

// 两类应用共用列表查询；筛选改变时立即作废旧请求，避免防抖期间回写旧结果。
export default function useOAuthApps(projectId, entityType, refreshRef) {
  const [state, setState] = useSetState({
    dataSource: [],
    keyword: '',
    sourceType: 0,
    loading: true,
    failed: false,
  });
  const requestRef = useRef(null);
  const searchRef = useRef(null);
  const paramsRef = useRef({ keywords: '', sourceType: 0 });

  const cancelRequest = useCallback(() => {
    const request = requestRef.current;
    requestRef.current = null;
    request?.abort?.();
  }, []);

  const load = useCallback(() => {
    cancelRequest();
    setState({ loading: true, failed: false });
    const request = openAuthorAjax.getAppConfigs({ projectId, entityType, ...paramsRef.current });
    requestRef.current = request;
    return request
      .then(dataSource => {
        if (requestRef.current === request) setState({ dataSource, loading: false, failed: false });
      })
      .catch(() => {
        if (requestRef.current === request) setState({ loading: false, failed: true });
      })
      .finally(() => {
        if (requestRef.current === request) requestRef.current = null;
      });
  }, [cancelRequest, entityType, projectId, setState]);

  useEffect(() => {
    const search = _.debounce(() => load(), 500);
    searchRef.current = search;
    load();
    return () => {
      search.cancel();
      searchRef.current = null;
      cancelRequest();
    };
  }, [cancelRequest, load]);

  const onSearch = keyword => {
    paramsRef.current = { ...paramsRef.current, keywords: keyword.trim() };
    cancelRequest();
    setState({ keyword, loading: true, failed: false });
    searchRef.current?.();
  };

  const onSourceChange = sourceType => {
    searchRef.current?.cancel();
    paramsRef.current = { ...paramsRef.current, sourceType };
    setState({ sourceType });
    return load();
  };

  const reload = useCallback(() => {
    searchRef.current?.cancel();
    return load();
  }, [load]);

  useImperativeHandle(refreshRef, () => reload, [reload]);

  const updateApp = values => {
    setState(prev => ({
      dataSource: prev.dataSource.map(item => (item.oAuthAppId === values.oAuthAppId ? { ...item, ...values } : item)),
    }));
    // 保存完成后作废在途查询，避免旧响应覆盖刚保存的配置。
    if (requestRef.current) reload();
  };

  return { ...state, onSearch, onSourceChange, reload, updateApp };
}
