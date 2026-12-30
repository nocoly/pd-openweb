import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchAgentMessageProgress } from '../agentService';
import { getCurrentAccountId } from '../runtime/account';
import { readField } from '../valueUtils';
import { createProgressReader, hydrateHistoryMessage } from './history';

export default function useHistoryProgress(message, loadOnMount = false) {
  const source = message.historyProgress;
  const accountId = getCurrentAccountId();
  const scope = useMemo(() => ({ source, accountId }), [source, accountId]);
  const reader = useRef(null);
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!source) return undefined;
    const current = createProgressReader(controller =>
      fetchAgentMessageProgress(source.sessionId, source.messageId, controller),
    );
    reader.current = current;
    return () => {
      current.dispose();
      if (reader.current === current) reader.current = null;
    };
  }, [source, scope]);

  const load = useCallback(async () => {
    const current = reader.current;
    if (!source || !current || getCurrentAccountId() !== accountId) return;
    setResult({ scope, status: 'loading' });
    try {
      const snapshot = await current.read();
      if (reader.current !== current || getCurrentAccountId() !== accountId) return;
      const restored = snapshot && hydrateHistoryMessage(message, snapshot);
      const records = readField(snapshot, readField(snapshot, 'version') === 2 ? 'records' : 'groups');
      const empty = !snapshot || (Array.isArray(records) && records.length === 0);
      setResult({ scope, snapshot, status: restored ? 'loaded' : empty ? 'empty' : 'unsupported' });
    } catch (error) {
      if (reader.current !== current || getCurrentAccountId() !== accountId || error.name === 'AbortError') return;
      const status = error.status === 404 ? 'missing' : error.status === 501 ? 'unsupported' : 'error';
      setResult({ scope, status, retry: ![400, 404, 501].includes(error.status) });
    }
  }, [source, accountId, message, scope]);

  useEffect(() => {
    if (loadOnMount && source) load();
  }, [load, loadOnMount, source]);

  const current = result?.scope === scope ? result : null;
  const restored = useMemo(
    () => current?.status === 'loaded' && hydrateHistoryMessage(message, current.snapshot),
    [current, message],
  );
  return {
    message: restored || message,
    progress: source ? { status: current?.status || 'idle', retry: current?.retry, load } : null,
  };
}
