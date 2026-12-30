import React, { memo, useState } from 'react';
import cx from 'classnames';
import moment from 'moment';
import PropTypes from 'prop-types';
import { Icon } from 'ming-ui';
import { DatePicker } from 'ming-ui/antd-mobile-components';
import { getDynamicBoundaryValue, isInvalidDateTimeValue } from '../../tools/dateTimePicker';

const formatValueToMoment = (value, format) => {
  if (!value || isInvalidDateTimeValue(value)) return null;

  if (moment.isMoment(value)) return value.clone();
  if (value instanceof Date) return moment(value);

  const dateValue = moment(
    value,
    [moment.ISO_8601, 'YYYY-MM-DD HH:mm:ss', 'YYYY-MM-DD HH:mm', 'YYYY-MM-DD', format],
    true,
  );
  return dateValue.isValid() ? dateValue : moment(value, format);
};

const Time = props => {
  const { value, controlName, formData, masterData, formDisabled, disabled, advancedSetting = {}, unit } = props;
  const defaultValue = new Date();
  const formatMode = unit === '6' ? 'HH:mm:ss' : 'HH:mm';
  const [showTimePicker, setShowTimePicker] = useState(false);
  const currentValue = formatValueToMoment(value, formatMode);
  const minDate = getDynamicBoundaryValue({ source: advancedSetting.min, formData, masterData, control: props });
  const maxDate = getDynamicBoundaryValue({ source: advancedSetting.max, formData, masterData, control: props });

  const handleChange = nextValue => {
    if (nextValue) {
      nextValue = moment(moment(nextValue).format('HH:mm:ss'), formatMode).format('HH:mm:ss');
    }

    props.onChange(nextValue);
  };

  return (
    <>
      <div
        className={cx('customFormControlBox bgInput flexRow flexCenter', {
          controlEditReadonly: !formDisabled && currentValue && disabled,
          controlDisabled: formDisabled,
        })}
        onClick={() => {
          !disabled && setShowTimePicker(true);
        }}
      >
        <span className={cx('flex ellipsis', { customFormPlaceholder: !currentValue })}>
          {currentValue ? currentValue.format(formatMode) : _l('请选择时间')}
        </span>
        {(!disabled || !formDisabled) && <Icon icon="arrow-right-border" className="Font16 textDisabled" />}
      </div>
      {showTimePicker && (
        <DatePicker
          mode="time"
          minuteStep={advancedSetting.timeinterval}
          title={controlName}
          visible={showTimePicker}
          precision={unit === '6' ? 'second' : 'minute'}
          value={currentValue || defaultValue}
          min={minDate ? formatValueToMoment(minDate, formatMode)?.toDate() : undefined}
          max={maxDate ? formatValueToMoment(maxDate, formatMode)?.toDate() : undefined}
          disabled={disabled}
          clearDisabled={!value}
          onClose={() => setShowTimePicker(false)}
          onConfirm={date => {
            handleChange(date);
            setShowTimePicker(false);
          }}
          onClear={() => {
            setShowTimePicker(false);
            handleChange(null);
          }}
        />
      )}
    </>
  );
};

Time.propTypes = {
  advancedSetting: PropTypes.object,
  from: PropTypes.number,
  type: PropTypes.number,
  disabled: PropTypes.bool,
  value: PropTypes.string,
  onChange: PropTypes.func,
  formData: PropTypes.arrayOf(PropTypes.shape({})),
  masterData: PropTypes.object,
  formDisabled: PropTypes.bool,
  controlName: PropTypes.string,
  unit: PropTypes.string,
};

export default memo(Time);
