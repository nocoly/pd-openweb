import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';

// 地图 SDK 异步加载；实例只在 effect 中创建，事件读取最近一次提交的 props。
export default function useMapChart(props, definition, onEvent) {
  const chartEl = useRef(null);
  const runtimeRef = useRef(null);
  const committedRef = useRef(null);

  useLayoutEffect(() => {
    committedRef.current = { props, onEvent };
  }, [props, onEvent]);

  useEffect(() => {
    let active = true;

    const emit = event => {
      if (active) committedRef.current.onEvent(event);
    };

    definition
      .load()
      .then(library => {
        if (!active || !chartEl.current) return;
        runtimeRef.current = definition.create(chartEl.current, committedRef.current.props, library, emit);
      })
      .catch(() => emit({ type: 'error' }));

    return () => {
      active = false;
      runtimeRef.current?.destroy();
      runtimeRef.current = null;
    };
  }, [definition]);

  useEffect(() => {
    runtimeRef.current?.update(props);
  });

  const run = useCallback((method, ...args) => runtimeRef.current?.[method]?.(...args), []);
  return { chartEl, run };
}
