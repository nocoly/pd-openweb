import accountSetting from 'src/api/accountSetting';
import { RECORD_OPEN_MODE } from './components/RecordInfo/initialRecordMode';

const unavailableCacheKeys = new Set();

const getStorageKey = () => {
  const accountId = window.md?.global?.Account?.accountId;
  return accountId ? `mobileRecordOpenMode:${accountId}` : null;
};

const getCachedValue = key => {
  if (!key || unavailableCacheKeys.has(key)) return null;
  try {
    const value = localStorage.getItem(key);
    return value === '0' || value === '1' ? value : null;
  } catch {
    return null;
  }
};

const setCachedValue = (key, value) => {
  try {
    safeLocalStorageSetItem(key, value);
    if (localStorage.getItem(key) === String(value)) {
      unavailableCacheKeys.delete(key);
      return;
    }
  } catch {
    // 本地读写失败不影响服务端结果，继续清理可能残留的旧缓存。
  }

  try {
    localStorage.removeItem(key);
  } catch {
    // 无法删除时在当前页面会话内跳过该账号的缓存，直到后续写入校验成功。
    unavailableCacheKeys.add(key);
  }
};

export const getRecordOpenPreference = async ({ refresh = false } = {}) => {
  const key = getStorageKey();
  if (!key) return RECORD_OPEN_MODE.VIEW;
  const cachedValue = getCachedValue(key);
  if (!refresh && cachedValue !== null) return cachedValue === '1' ? RECORD_OPEN_MODE.EDIT : RECORD_OPEN_MODE.VIEW;

  const settings = await accountSetting.getAccountSettings({}, { silent: true });
  // 请求期间用户可能已保存新设置，优先使用此时更新的本地值。
  const latestValue = getCachedValue(key);
  const value =
    latestValue !== null && latestValue !== cachedValue ? Number(latestValue) : settings?.recordEditMode === 1 ? 1 : 0;
  setCachedValue(key, value);
  return value === 1 ? RECORD_OPEN_MODE.EDIT : RECORD_OPEN_MODE.VIEW;
};

export const setRecordOpenPreference = async mode => {
  if (!Object.values(RECORD_OPEN_MODE).includes(mode)) return false;
  const key = getStorageKey();
  const settingValue = mode === RECORD_OPEN_MODE.EDIT ? 1 : 0;
  const result = await accountSetting.editAccountSetting({ settingType: 33, settingValue }, { silent: true });

  if (result && key) setCachedValue(key, settingValue);
  return result;
};
