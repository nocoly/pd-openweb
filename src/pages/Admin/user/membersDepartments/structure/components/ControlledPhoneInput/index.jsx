import React, { useMemo } from 'react';
import cx from 'classnames';
import _ from 'lodash';
import { Icon } from 'ming-ui';
import { Input } from 'ming-ui/antd-components';
import DialCodePopover from 'ming-ui/antd-components/PhoneNumberInput/DialCodePopover';
import {
  getDefaultCountry,
  getPhoneInputLocale,
  getPreferredCountries,
} from 'ming-ui/components/PhoneNumberInput/util';
import { normalizeControlledPhoneChange } from './utils';
import './index.less';

const ControlledPhoneInput = ({
  value = '',
  dialCode = '',
  onChange = _.noop,
  onBlur = _.noop,
  onFocus = _.noop,
  placeholder,
  status,
  className,
  allowDropdown = true,
  showDialCode = true,
}) => {
  const defaultCountry = useMemo(() => getDefaultCountry(), []);
  const preferredCountries = useMemo(() => getPreferredCountries(), []);
  const locale = useMemo(() => getPhoneInputLocale(), []);
  return (
    <div className={cx('controlledPhoneInput', className, { error: status === 'error' })}>
      {showDialCode && (
        <DialCodePopover
          code={dialCode}
          preferredCountries={preferredCountries}
          locale={locale}
          disabled={!allowDropdown}
          onSelectCode={nextDialCode => onChange({ value, dialCode: nextDialCode })}
        >
          <div
            className={cx('controlledPhoneDialCode', { disabled: !allowDropdown })}
            role="button"
            tabIndex={allowDropdown ? 0 : -1}
            aria-haspopup={allowDropdown ? 'dialog' : undefined}
          >
            <span>{dialCode}</span>
            {allowDropdown && <Icon icon="arrow-down" className="controlledPhoneDialCodeArrow" />}
          </div>
        </DialCodePopover>
      )}
      <Input
        key="phoneInput"
        value={value}
        placeholder={placeholder}
        onFocus={onFocus}
        onBlur={onBlur}
        onChange={event => {
          onChange(normalizeControlledPhoneChange(event.target.value, defaultCountry, dialCode));
        }}
      />
    </div>
  );
};

export default ControlledPhoneInput;
