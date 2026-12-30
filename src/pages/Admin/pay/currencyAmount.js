import { useCallback, useEffect, useSyncExternalStore } from 'react';
import {
  getCachedCurrencyInfos,
  getCurrencyInfos,
  subscribeCurrencyInfos,
} from 'src/utils/services/worksheet/currencyCache';

/** 海外订单加载币种符号；国内始终使用人民币，不增加查询请求。 */
export const loadCurrencySymbols = records =>
  window.platformENV.isOverseas && records.some(item => item.currency)
    ? getCurrencyInfos().catch(() => {})
    : Promise.resolve();

/** 国内固定使用人民币；海外按币种查符号，未知币种保留代码；负号统一置于币种符号前。 */
export const formatCurrencyAmount = (amount, { currency } = {}, currencyList = getCachedCurrencyInfos()) => {
  if (amount === undefined || amount === null || amount === '') return '-';

  let symbol = '¥';

  if (window.platformENV.isOverseas) {
    const code = currency?.toUpperCase() || '';
    symbol = currencyList.find(item => item.currencyCode === code)?.symbol || code || '¥';
  }

  const amountText = String(amount);
  return amountText.startsWith('-') ? `-${symbol}${amountText.slice(1)}` : `${symbol}${amountText}`;
};

/** 海外付款栏和弹层加载币种缓存，完成后更新金额展示。 */
export function useCurrencyAmount(currency) {
  const currencyList = useSyncExternalStore(subscribeCurrencyInfos, getCachedCurrencyInfos, getCachedCurrencyInfos);

  useEffect(() => {
    if (!window.platformENV.isOverseas || !currency) return;

    getCurrencyInfos().catch(() => {});
  }, [currency]);

  return useCallback(amount => formatCurrencyAmount(amount, { currency }, currencyList), [currency, currencyList]);
}
