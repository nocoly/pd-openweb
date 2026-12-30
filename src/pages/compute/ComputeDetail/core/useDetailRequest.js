import { useEffect, useState } from 'react';
import { useComputeDetailProjectId } from './projectContext';

export default function useDetailRequest(load, { revision, poll, keepDataOnRefreshError = false } = {}) {
  const org = useComputeDetailProjectId();
  const [result, setResult] = useState();

  useEffect(() => {
    if (!org || !load) return;
    const abortController = new AbortController();
    const options = { abortController, silent: true, headers: { 'X-HAP-Compute-Org': org } };
    let pending = false;
    let hasData = false;
    let interval = typeof poll === 'number' ? poll : 0;
    let timer;

    const updateData = update =>
      setResult(current => (current?.updateData === updateData ? { ...current, data: update(current.data) } : current));

    const run = async () => {
      if (pending) return;
      pending = true;
      try {
        const data = await load(org, options);
        if (abortController.signal.aborted) return;
        setResult({ org, load, revision, data, updateData });
        hasData = true;
        interval = typeof poll === 'function' ? poll(data) : poll;
      } catch (error) {
        if ([401, 403, 404].includes(error.status)) interval = 0;
        else if (hasData && keepDataOnRefreshError) return;
        if (!abortController.signal.aborted) setResult({ org, load, revision, error });
      } finally {
        pending = false;
        if (!abortController.signal.aborted && interval) {
          clearTimeout(timer);
          timer = setTimeout(refresh, interval);
        }
      }
    };

    const refresh = () => {
      if (!document.hidden && interval) run();
    };

    if (poll) document.addEventListener('visibilitychange', refresh);
    if (typeof poll !== 'number' || !document.hidden) run();

    return () => {
      abortController.abort();
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [org, load, revision, poll, keepDataOnRefreshError]);

  return result && result.org === org && result.load === load && result.revision === revision
    ? result
    : { loading: Boolean(load) };
}
