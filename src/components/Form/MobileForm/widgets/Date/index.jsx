import React, { memo, useMemo, useState } from 'react';
import cx from 'classnames';
import moment from 'moment';
import PropTypes from 'prop-types';
import { Icon } from 'ming-ui';
import { DatePicker } from 'ming-ui/antd-mobile-components';
import { getDatePickerConfigs, getDateToEn, getShowFormat, getTimeZoneText } from 'src/utils/domain/control/date';
import {
  dateAppZoneToServerZone,
  dateConvertToServerZone,
  dateConvertToUserZone,
  dateServerZoneToAppZone,
} from 'src/utils/platform/runtime/timeZone';
import { getDynamicBoundaryValue, isInvalidDateTimeValue } from '../../tools/dateTimePicker';

const getPrecision = ({ mode, formatMode }) => {
  if (['year', 'month'].includes(mode)) return mode;
  if (mode === 'date') return 'day';
  if (formatMode === 'YYYY-MM-DD HH') return 'hour';
  if (formatMode === 'YYYY-MM-DD HH:mm') return 'minute';
  return 'second';
};

const DateWidget = props => {
  const {
    value,
    controlName,
    formData,
    masterData,
    formDisabled,
    type,
    notConvertZone,
    disabled,
    hideIcon,
    advancedSetting = {},
    hint,
    appId,
  } = props;
  const showformat = getShowFormat(props);
  const appTimeZone = window[`timeZone_${appId}`];
  const timeZoneText = advancedSetting.showtimezone === '1' ? getTimeZoneText(props, appId) : '';
  const [showDatePicker, setShowDatePicker] = useState(false);
  const dateProps = getDatePickerConfigs(props);
  const precision = getPrecision(dateProps);
  const minDate = getDynamicBoundaryValue({ source: advancedSetting.min, formData, masterData, control: props });
  const maxDate = getDynamicBoundaryValue({ source: advancedSetting.max, formData, masterData, control: props });
  const dateTime = useMemo(() => {
    const normalizedValue = isInvalidDateTimeValue(value) ? '' : value;
    const isLocationBegin = !!minDate && advancedSetting.locationbegin === '1';
    const defaultValue = isLocationBegin ? moment(minDate).toDate() : new Date();

    if (!normalizedValue) return defaultValue;
    if (type === 15 || notConvertZone) return normalizedValue;
    if (advancedSetting.timezonetype === '1') return dateServerZoneToAppZone(normalizedValue, appTimeZone);
    return dateConvertToUserZone(normalizedValue);
  }, [value, minDate, advancedSetting.locationbegin, advancedSetting.timezonetype, type, notConvertZone, appTimeZone]);

  const handleChange = nextValue => {
    if (nextValue) {
      const date = moment(moment(nextValue).format(dateProps.formatMode));
      nextValue =
        type === 15
          ? date.format('YYYY-MM-DD')
          : notConvertZone
            ? date.format('YYYY-MM-DD HH:mm:ss')
            : advancedSetting.timezonetype === '1'
              ? dateAppZoneToServerZone(date, appTimeZone)
              : dateConvertToServerZone(date);
    }

    props.onChange(nextValue);
  };

  return (
    <>
      <div
        className={cx('customFormControlBox bgInput flexRow flexCenter', {
          controlEditReadonly: !formDisabled && value && disabled,
          controlDisabled: formDisabled,
        })}
        onClick={() => {
          !disabled && setShowDatePicker(true);
        }}
      >
        <span className={cx('flex ellipsis', { customFormPlaceholder: !value })}>
          {value ? getDateToEn(showformat, dateTime, advancedSetting.showformat) : hint}
          {value && timeZoneText && <span className="mLeft8">{timeZoneText}</span>}
        </span>
        {(!disabled || !formDisabled) && !hideIcon && (
          <Icon icon="arrow-right-border" className="Font16 textDisabled" />
        )}
      </div>
      {showDatePicker && (
        <DatePicker
          mode={type === 15 ? 'date' : 'datetime'}
          minuteStep={advancedSetting.timeinterval}
          title={controlName}
          visible={showDatePicker}
          precision={precision}
          value={dateTime}
          min={minDate ? moment(minDate).toDate() : undefined}
          max={maxDate ? moment(maxDate).toDate() : undefined}
          disabled={disabled}
          clearDisabled={!value}
          onClose={() => setShowDatePicker(false)}
          onConfirm={date => {
            handleChange(date);
            setShowDatePicker(false);
          }}
          onClear={() => {
            setShowDatePicker(false);
            handleChange(null);
          }}
        />
      )}
    </>
  );
};

DateWidget.propTypes = {
  value: PropTypes.string,
  controlName: PropTypes.string,
  formData: PropTypes.arrayOf(PropTypes.shape({})),
  masterData: PropTypes.object,
  triggerCustomEvent: PropTypes.func,
  formDisabled: PropTypes.bool,
  type: PropTypes.number,
  notConvertZone: PropTypes.bool,
  disabled: PropTypes.bool,
  hideIcon: PropTypes.bool,
  hint: PropTypes.string,
  advancedSetting: PropTypes.object,
};

export default memo(DateWidget);
