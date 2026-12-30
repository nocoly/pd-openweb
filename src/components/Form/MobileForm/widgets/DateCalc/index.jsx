import React, { memo } from 'react';
import cx from 'classnames';
import { includes } from 'lodash';
import _ from 'lodash';
import moment from 'moment';
import PropTypes from 'prop-types';
import { formatFormulaDate, getShowFormat, getTimeZoneText } from 'src/utils/domain/control/date';
import { formatStrZero, toFixed } from 'src/utils/domain/control/number';
import { UNIT_TO_TEXT } from 'src/utils/domain/control/setting';
import { getAppTimeZone } from 'src/utils/platform/runtime/config';
import { dateConvertToUserZone, dateServerZoneToAppZone } from 'src/utils/platform/runtime/timeZone';

const DateCalc = props => {
  const { value, enumDefault, unit, advancedSetting, dot, formDisabled, appId } = props;

  const getContent = () => {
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

      content = hideUnit ? [prefix, formatValue, suffix].filter(Boolean).join(' ') : formatValue;
    } else {
      const showFormat = getShowFormat({ advancedSetting: { ...advancedSetting, showtype: unit || '1' } });
      const appTimeZone = getAppTimeZone(appId);
      const useAppTimeZone =
        enumDefault === 2 && unit === '1' && advancedSetting.timezonetype === '1' && appTimeZone !== undefined;
      const convertTimeZone = useAppTimeZone
        ? date => dateServerZoneToAppZone(date, appTimeZone)
        : dateConvertToUserZone;

      if (includes(showFormat, ':')) {
        content = moment(value).year()
          ? moment(convertTimeZone(moment(moment(value), showFormat))).format(showFormat)
          : moment(convertTimeZone(moment(value, showFormat))).format(showFormat);
      } else {
        content = moment(value).year()
          ? moment(moment(moment(value), showFormat)).format(showFormat)
          : moment(moment(value, showFormat)).format(showFormat);
      }

      const timeZoneText =
        useAppTimeZone && advancedSetting.showtimezone === '1' ? getTimeZoneText({ advancedSetting }, appId) : '';
      if (timeZoneText) content += ` ${timeZoneText}`;
    }

    return content;
  };

  return (
    <div className={cx('customFormControlBox customFormReadonly', formDisabled ? 'readonlyCheck' : 'readonlyRefresh')}>
      {getContent()}
    </div>
  );
};

DateCalc.propTypes = {
  value: PropTypes.any,
  enumDefault: PropTypes.any,
  unit: PropTypes.string,
  advancedSetting: PropTypes.object,
  dot: PropTypes.number,
  formDisabled: PropTypes.bool,
  appId: PropTypes.string,
};

export default memo(DateCalc, (prevProps, nextProps) => {
  return _.isEqual(
    _.pick(prevProps, ['value', 'formDisabled', 'enumDefault', 'unit', 'advancedSetting', 'appId']),
    _.pick(nextProps, ['value', 'formDisabled', 'enumDefault', 'unit', 'advancedSetting', 'appId']),
  );
});
