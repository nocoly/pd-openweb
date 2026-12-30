import { isValidPhoneNumber } from 'libphonenumber-js/max';
import _ from 'lodash';
import { buildCountryOptions, getDefaultCode, normalizePhoneInput } from './DialCodeSelect/utils';

export const getDefaultCountry = () => {
  return window.localStorage.getItem('DefaultCountry') || _.get(md, 'global.Config.DefaultRegion') || 'cn';
};

export const specialTelVerify = value => {
  // 香港补充问题报告中 OFCA 2026-11-03 已分配、当前号码库尚未识别的号段。
  // 5251 按业务要求额外放行。
  return /\+61\d{9,10}$|\+861[3-9]\d{9}$|\+84\d{9,10}$|^\+852(?:3849|406[0-3]|5251|7104|555[01]|845[01])\d{4}$/.test(
    value || '',
  );
};

export const getPhoneInputLocale = () => {
  return getCookie('i18n_langtag') || window.getDefaultLangKey();
};

export const getPreferredCountries = () => {
  return _.get(md, 'global.Config.DefaultConfig.preferredCountries') || [getDefaultCountry()];
};

export const getPhoneCountryData = (value, dialCode) => {
  const { code } = normalizePhoneInput(value, getDefaultCountry(), dialCode);
  const country = buildCountryOptions({
    preferredCountries: getPreferredCountries(),
    locale: getPhoneInputLocale(),
  }).find(item => item.code === code);
  return {
    name: country?.localName || '',
    iso2: country?.iso2.toLowerCase() || '',
    dialCode: country?.dialCode || '',
  };
};

export const telIsValidNumber = (value, dialCode) => {
  const defaultCountry = getDefaultCountry();
  const { code, number } = normalizePhoneInput(value, defaultCountry, dialCode || getDefaultCode(defaultCountry));
  const valid = !!number && isValidPhoneNumber(number);
  return valid && code === '+86'
    ? specialTelVerify(_.startsWith(value, '+86') ? value : '+86' + value)
    : valid || specialTelVerify(value);
};
