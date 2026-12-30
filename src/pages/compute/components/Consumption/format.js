import { RESOURCE } from '../../core/usageResources';

// 接口以万分之一信用点返回整数字符串，直接拆分可保留大额账单精度。
export const formatCredits = units => {
  const value = String(units);
  const digits = value.replace(/^-/, '').padStart(5, '0');
  const fraction = digits.slice(-4).replace(/0+$/, '');
  return (value.startsWith('-') ? '-' : '') + digits.slice(0, -4) + (fraction ? `.${fraction}` : '');
};

export const formatResource = (metric, value) => {
  if (value == null) return '–';
  const size = metric === RESOURCE.siteStorage || metric === RESOURCE.outflow;
  if (size && value > 0 && value < 0.005) return '<0.01';
  return value.toLocaleString(undefined, { maximumFractionDigits: size ? 2 : 4 });
};
