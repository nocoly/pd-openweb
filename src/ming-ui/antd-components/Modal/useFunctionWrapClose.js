import { useContext, useId, useLayoutEffect, useSyncExternalStore } from 'react';
import { FunctionWrapCloseContext } from '../../components/FunctionWrap/closeLifecycle';

const subscribe = () => () => {};

const getSnapshot = () => false;

export default function useFunctionWrapClose(open, afterClose) {
  const lifecycle = useContext(FunctionWrapCloseContext);
  const id = useId();
  const closing = useSyncExternalStore(
    lifecycle?.subscribe || subscribe,
    lifecycle?.getSnapshot || getSnapshot,
    getSnapshot,
  );

  useLayoutEffect(() => {
    if (open) lifecycle?.registerModal(id);
  }, [id, lifecycle, open]);

  // Keep the registration during the leave motion, including when business code sets open=false itself.
  useLayoutEffect(() => () => lifecycle?.finishModal(id), [id, lifecycle]);

  return {
    open: closing ? false : open,
    closing,
    isFunctionWrap: !!lifecycle,
    afterClose: (...args) => {
      try {
        afterClose?.(...args);
      } finally {
        lifecycle?.finishModal(id);
      }
    },
  };
}
