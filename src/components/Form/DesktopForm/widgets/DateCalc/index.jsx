import React from 'react';
import cx from 'classnames';
import { includes } from 'lodash';
import moment from 'moment';
import PropTypes from 'prop-types';
import { formatFormulaDate, getDateToEn, getShowFormat, getTimeZoneText } from 'src/utils/domain/control/date';
import { formatStrZero, toFixed } from 'src/utils/domain/control/number';
import { UNIT_TO_TEXT } from 'src/utils/domain/control/setting';
import { getAppTimeZone } from 'src/utils/platform/runtime/config';
import { dateConvertToUserZone, dateServerZoneToAppZone } from 'src/utils/platform/runtime/timeZone';

const DateCalc = ({ value, enumDefault, unit, advancedSetting, dot, appId }) => {
  let content;

  if (!value || (enumDefault === 3 && advancedSetting.hideneg === '1' && parseInt(value, 10) < 0)) {
    content = '';
  } else if (advancedSetting.autocarry === '1') {
    content = formatFormulaDate({ value, unit, dot });
  } else if (enumDefault === 1 || enumDefault === 3) {
    const prefix = advancedSetting.prefix || '';
    const suffix = prefix ? '' : advancedSetting.suffix || UNIT_TO_TEXT[unit] || '';
    const hideUnit = !!prefix || !!suffix;
    let formatValue = toFixed(value, dot);

    if (advancedSetting.dotformat === '1') {
      formatValue = formatStrZero(formatValue);
    }

    content = hideUnit ? (prefix ? `${prefix} ` : '') + formatValue + (suffix ? ` ${suffix}` : '') : formatValue;
  } else {
    const showFormat = getShowFormat({ advancedSetting: { ...advancedSetting, showtype: unit || '1' } });
    const appTimeZone = getAppTimeZone(appId);
    const useAppTimeZone =
      enumDefault === 2 && unit === '1' && advancedSetting.timezonetype === '1' && appTimeZone !== undefined;
    const convertTimeZone = useAppTimeZone ? date => dateServerZoneToAppZone(date, appTimeZone) : dateConvertToUserZone;

    if (includes(showFormat, ':')) {
      content = moment(value).year()
        ? getDateToEn(showFormat, convertTimeZone(moment(moment(value), showFormat)), advancedSetting.showformat)
        : moment(convertTimeZone(moment(value, showFormat))).format(showFormat);
    } else {
      content = moment(value).year()
        ? getDateToEn(showFormat, value, advancedSetting.showformat)
        : moment(moment(value, showFormat)).format(showFormat);
    }

    const timeZoneText =
      useAppTimeZone && advancedSetting.showtimezone === '1' ? getTimeZoneText({ advancedSetting }, appId) : '';
    if (timeZoneText) content += ` ${timeZoneText}`;
  }

  return <div className={cx('customFormControlBox customFormReadonly customFormTextareaBox')}>{content}</div>;
};

DateCalc.propTypes = {
  value: PropTypes.string,
  enumDefault: PropTypes.number,
  unit: PropTypes.string,
  advancedSetting: PropTypes.object,
  dot: PropTypes.number,
  appId: PropTypes.string,
};

export default DateCalc;
