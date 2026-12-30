import worksheetAjax from 'src/api/worksheet';

const EMPTY_CURRENCIES = [];
const listeners = new Set();
let currencyList;
let currencyPromise;

/** 同步读取当前页面运行期间已加载的币种列表，不触发请求。 */
export const getCachedCurrencyInfos = () => currencyList || EMPTY_CURRENCIES;

/** 订阅成功加载的币种列表，供金额组件同步共享缓存。 */
export const subscribeCurrencyInfos = listener => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** 复用成功结果及进行中的请求；失败后清除 Promise，允许后续使用处重试。 */
export const getCurrencyInfos = () => {
  if (currencyList) return Promise.resolve(currencyList);

  if (!currencyPromise) {
    currencyPromise = worksheetAjax
      .getWorksheetCurrencyInfos()
      .then(list => {
        currencyList = list;
        listeners.forEach(listener => listener());
        return list;
      })
      .finally(() => {
        currencyPromise = undefined;
      });
  }

  return currencyPromise;
};
