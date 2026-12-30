import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import { isValidPhoneNumber } from 'libphonenumber-js/max';
import { Button, Input, Space } from 'ming-ui/antd-components';
import {
  buildCountryOptions,
  getDefaultCode,
  normalizePhoneInput,
} from 'ming-ui/components/PhoneNumberInput/DialCodeSelect/utils';
import {
  getDefaultCountry,
  getPhoneInputLocale,
  getPreferredCountries,
} from 'ming-ui/components/PhoneNumberInput/util';
import DialCodePopover from './DialCodePopover';

const INPUT_STYLE = { flex: 1, minWidth: 0, height: 'auto' };
const TRIGGER_STYLE = { flexShrink: 0, height: 'auto' };
const FIXED_TRIGGER_STYLE = { ...TRIGGER_STYLE, cursor: 'default' };

const EMPTY_INPUT_PROPS = {};

const replacePhoneState = (state, nextState) =>
  state.sourceValue === nextState.sourceValue &&
  state.code === nextState.code &&
  state.numberValue === nextState.numberValue
    ? state
    : nextState;

const IntlTelInput = forwardRef(function IntlTelInput(
  {
    value,
    defaultValue,
    initialCountry,
    preferredCountries,
    onlyCountries,
    locale,
    allowDropdown = true,
    showDialCode = true,
    disabled,
    inputProps = EMPTY_INPUT_PROPS,
    className,
    getPopupContainer,
    onChange,
  },
  ref,
) {
  const [config] = useState(() => ({
    defaultCountry: initialCountry || getDefaultCountry(),
    preferredCountries: preferredCountries || getPreferredCountries(),
    onlyCountries,
    locale: locale || getPhoneInputLocale(),
  }));
  const [phoneState, dispatchPhoneState] = useReducer(replacePhoneState, null, () => ({
    ...normalizePhoneInput(value ?? defaultValue, config.defaultCountry, getDefaultCode(config.defaultCountry)),
    sourceValue: value,
  }));
  const currentPhone = useMemo(
    () =>
      value !== undefined && value !== phoneState.sourceValue
        ? { ...normalizePhoneInput(value, config.defaultCountry, phoneState.code), sourceValue: value }
        : phoneState,
    [value, phoneState, config.defaultCountry],
  );
  // 展示值直接从 props 派生；记住外部回填的区号，供随后清空号码时继续使用。
  useEffect(() => {
    if (currentPhone !== phoneState) dispatchPhoneState(currentPhone);
  }, [currentPhone, phoneState]);

  const countryOptions = useMemo(() => buildCountryOptions(config), [config]);
  const getCountryData = useCallback(
    code => {
      const country = countryOptions.find(item => item.code === code);
      return {
        name: country?.localName || '',
        iso2: country?.iso2.toLowerCase() || '',
        dialCode: country?.dialCode || '',
      };
    },
    [countryOptions],
  );
  const inputRef = useRef(null);
  const { code, numberValue, number } = currentPhone;
  useImperativeHandle(
    ref,
    () => ({
      getNumber: () => number,
      getSelectedCountryData: () => getCountryData(code),
      isValidNumber: () => !!number && isValidPhoneNumber(number),
      focus: () => inputRef.current?.focus(),
    }),
    [number, code, getCountryData],
  );

  const changePhone = nextPhone => {
    dispatchPhoneState({ ...nextPhone, sourceValue: value });
    onChange?.(nextPhone.number, {
      isValidNumber: !!nextPhone.number && isValidPhoneNumber(nextPhone.number),
      countryData: getCountryData(nextPhone.code),
    });
  };

  return (
    <Space.Compact block className={className} size={inputProps.size}>
      {showDialCode && (
        <DialCodePopover
          code={code}
          preferredCountries={config.preferredCountries}
          onlyCountries={config.onlyCountries}
          locale={config.locale}
          disabled={disabled || !allowDropdown}
          getPopupContainer={getPopupContainer}
          onSelectCode={nextCode => changePhone(normalizePhoneInput(numberValue, config.defaultCountry, nextCode))}
        >
          <Button
            disabled={disabled}
            style={allowDropdown ? TRIGGER_STYLE : FIXED_TRIGGER_STYLE}
            className="mdIntlTelDialCodeTrigger"
            aria-disabled={disabled || !allowDropdown}
            aria-haspopup="dialog"
            tabIndex={disabled || !allowDropdown ? -1 : 0}
          >
            <span className="mdIntlTelDialCodeLabel">{code}</span>
            {allowDropdown && <span className="mdIntlTelDialCodeArrow">▾</span>}
          </Button>
        </DialCodePopover>
      )}
      <Input
        {...inputProps}
        style={{ ...INPUT_STYLE, ...inputProps.style }}
        type="tel"
        disabled={disabled}
        ref={inputRef}
        value={numberValue}
        onChange={event => changePhone(normalizePhoneInput(event.target.value, config.defaultCountry, code))}
      />
    </Space.Compact>
  );
});

export default IntlTelInput;
