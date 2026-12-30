import { useCallback, useEffect, useRef, useState } from 'react';
import { alertIfNotUnauthorized } from 'src/utils/services/request/error';
import { RECORD_OPEN_MODE } from './components/RecordInfo/initialRecordMode';
import { getRecordOpenPreference, setRecordOpenPreference } from './recordOpenPreference';

const getOptions = () => [
  {
    key: RECORD_OPEN_MODE.VIEW,
    text: _l('默认查看'),
    description: _l('打开记录后先查看，需要修改时再编辑。'),
  },
  {
    key: RECORD_OPEN_MODE.EDIT,
    text: _l('默认编辑'),
    description: _l('打开记录后直接进入编辑状态，减少操作步骤。'),
  },
];

export default function useRecordOpenPreference() {
  const [mode, setMode] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const mountedRef = useRef(false);
  const pendingRef = useRef(false);

  const loadPreference = useCallback(() => {
    if (pendingRef.current) return;
    pendingRef.current = true;
    return getRecordOpenPreference({ refresh: true })
      .then(value => {
        if (mountedRef.current) setMode(value);
      })
      .catch(error => {
        if (mountedRef.current) alertIfNotUnauthorized(error, _l('加载失败'), 2);
      })
      .finally(() => {
        pendingRef.current = false;
        if (mountedRef.current) setLoading(false);
      });
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    loadPreference();
    return () => {
      mountedRef.current = false;
    };
  }, [loadPreference]);

  const retry = useCallback(() => {
    if (!mountedRef.current || pendingRef.current || mode !== null) return;
    setLoading(true);
    return loadPreference();
  }, [loadPreference, mode]);

  // 仅在设置已生效且调用方仍挂载时返回 true，由界面决定是否关闭选择面板。
  const save = useCallback(
    async key => {
      if (!mountedRef.current || pendingRef.current || mode === null) return false;
      if (key === mode) return true;

      pendingRef.current = true;
      setSaving(true);
      try {
        const result = await setRecordOpenPreference(key);
        if (!mountedRef.current) return false;
        if (result) {
          setMode(key);
          return true;
        }

        alert(_l('设置失败，请稍后再试'), 2);
      } catch (error) {
        if (mountedRef.current) alertIfNotUnauthorized(error, _l('设置失败，请稍后再试'), 2);
      } finally {
        pendingRef.current = false;
        if (mountedRef.current) setSaving(false);
      }

      return false;
    },
    [mode],
  );

  return { mode, loading, saving, options: getOptions(), retry, save };
}
