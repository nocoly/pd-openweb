import { createContext } from 'react';

export const FunctionWrapCloseContext = createContext(null);

// Only registered Modal instances delay disposal; other FunctionWrap content closes immediately.
export const createFunctionWrapCloseLifecycle = destroy => {
  const modals = new Set();
  const children = new Set();
  const listeners = new Set();
  let closing = false;
  let notifying = false;
  let destroyed = false;

  const finish = () => {
    if (!closing || notifying || destroyed || modals.size || children.size) return;
    destroyed = true;
    destroy();
  };

  const lifecycle = {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: () => closing,
    registerModal(id) {
      if (!closing) modals.add(id);
    },
    finishModal(id) {
      modals.delete(id);
      finish();
    },
    registerChild(child) {
      children.add(child);
      if (closing) child.close();
      return () => {
        children.delete(child);
        finish();
      };
    },
    close() {
      if (closing) return false;
      closing = true;
      notifying = true;
      try {
        listeners.forEach(listener => listener());
        children.forEach(child => child.close());
      } finally {
        notifying = false;
        finish();
      }

      return true;
    },
  };

  return lifecycle;
};
