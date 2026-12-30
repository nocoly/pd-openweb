import React, { useState } from 'react';
import cx from 'classnames';
import _ from 'lodash';
import moment from 'moment';
import { func, number, shape, string } from 'prop-types';
import styled from 'styled-components';
import { TimeZoneTag } from 'ming-ui';
import { Input } from 'ming-ui/antd-components';
import { DatePicker } from 'ming-ui/antd-mobile-components';
import { getDatePickerConfigs, getShowFormat, SYSTEM_DATE_CONTROL_IDS } from 'src/utils/domain/control/date';
import { DATE_TYPE } from 'src/utils/domain/worksheet/fastFilterConfig';
import { FILTER_CONDITION_TYPE } from 'src/utils/domain/worksheet/filterConstants';
import { formatProjectDate } from 'src/utils/services/projectDate';
import DateTimeList from './DateTimeList';
import { Option } from './Options';
import RightSidebar from './RightSidebar';

const InputCon = styled(Input).attrs({ variant: 'filled' })`
  width: 100%;
  border-radius: 18px !important;
`;

const replaceTimeValue = value => (value.replace ? value.replace(/[\u4e00-\u9fa5]+/g, '-') : value);

const formatValue = (control, value, valueFormat, projectId) => {
  if (!value) return '';
  const showType = _.get(control, 'advancedSetting.showtype');
  const format =
    control.controlId === 'ctime' || control.controlId === 'utime'
      ? 'YYYY-MM-DD HH:mm:ss'
      : showType === '2'
        ? 'YYYY-MM-DD HH:00'
        : valueFormat;
  const [dateFormat, ...timeFormat] = format.split(' ');
  // 完整系统日期使用组织格式，保留原有时间精度及仅年/月的展示。
  return SYSTEM_DATE_CONTROL_IDS.includes(control.controlId) && dateFormat === 'YYYY-MM-DD'
    ? formatProjectDate(value, projectId, timeFormat.join(' '))
    : moment(value).format(format);
};

const getPickerPrecision = ({ mode, formatMode }) => {
  if (['year', 'month'].includes(mode)) return mode;
  if (mode === 'date') return 'day';
  if (formatMode === 'YYYY-MM-DD HH') return 'hour';
  if (formatMode === 'YYYY-MM-DD HH:mm') return 'minute';
  return 'second';
};

export default function DateTime(props) {
  const {
    dateRange,
    dateRangeType,
    value,
    minValue,
    maxValue,
    advancedSetting = {},
    onChange = () => {},
    onRemove = () => {},
    control,
    appId,
    projectId,
  } = props;

  const filterType = props.filterType || FILTER_CONDITION_TYPE.DATE_BETWEEN;
  const [moreVisible, setMoreVisible] = useState(false);
  const [startDateVisible, setStartDateVisible] = useState(false);
  const [endDateVisible, setEndDateVisible] = useState(false);
  const allowedDateRange = advancedSetting?.daterange ? JSON.parse(advancedSetting.daterange) : [];
  const currentControl = dateRangeType
    ? { ...control, advancedSetting: { ...control.advancedSetting, showtype: String(dateRangeType) } }
    : control;
  const showType = _.get(currentControl, 'advancedSetting.showtype');
  const showValueFormat = getShowFormat(currentControl);
  const datePickerConfigs = getDatePickerConfigs(currentControl);
  const valueFormat = datePickerConfigs.formatMode;
  let date = _.includes(['4', '5'], showType)
    ? DATE_TYPE.map(os =>
        os.filter(o =>
          _.includes(showType === '5' ? [15, 16, 17, 18] : [7, 8, 9, 12, 13, 14, 15, 16, 17, 18], o.value),
        ),
      )
        .filter(item => item.length)
        .map(os => os.filter(o => _.includes(allowedDateRange.concat(18), o.value)))
    : DATE_TYPE.map(os => os.filter(o => _.includes(allowedDateRange.concat(18), o.value)));
  date = date.filter(v => v.length);
  const optionDate = _.flatten(date);
  const startDateValue = minValue ? moment(replaceTimeValue(minValue)).toDate() : null;
  const endDateValue = maxValue ? moment(replaceTimeValue(maxValue)).toDate() : null;
  const pickerPrecision = getPickerPrecision(datePickerConfigs);
  const pickerMode = ['hour', 'minute', 'second'].includes(pickerPrecision) ? 'datetime' : 'date';

  const handleSetMoreVisible = () => {
    setMoreVisible(!moreVisible);
  };

  const handleSelectOptionDate = value => {
    if (dateRange === value) {
      onChange({ dateRange: 0, minValue: undefined, maxValue: undefined });
    } else {
      const filterType = props.filterType || FILTER_CONDITION_TYPE.DATEENUM;
      onChange({
        filterType: filterType,
        dateRange: value,
        minValue: undefined,
        maxValue: undefined,
        value: undefined,
      });
    }
  };

  const startDateExtraObj = endDateValue ? { max: moment(replaceTimeValue(endDateValue)).toDate() } : {};
  return (
    <div className="controlWrapper">
      <div className="flexRow valignWrapper mBottom15">
        <div className="Font14 bold flex ellipsis controlName">{control.controlName}</div>
        {!!dateRange && dateRange !== 18 && (
          <div className="selected ellipsis">{_.get(_.find(optionDate, { value: dateRange }), 'text')}</div>
        )}
        <TimeZoneTag
          appId={appId}
          position={{
            position: 'unset',
            color: 'var(--color-text-tertiary) ',
            border: 'none',
            height: 'auto',
            lineHeight: 'unset',
            paddingLeft: '6px',
          }}
        />
      </div>
      {filterType === FILTER_CONDITION_TYPE.DATE_BETWEEN ? (
        <div className="flexRow">
          <div className="flex">
            <InputCon
              readOnly
              className="centerAlign"
              placeholder={_l('开始')}
              value={formatValue(currentControl, minValue, showValueFormat, projectId)}
              onClick={() => {
                setStartDateVisible(true);
              }}
            />
            {startDateVisible && (
              <DatePicker
                mode={pickerMode}
                precision={pickerPrecision}
                visible={startDateVisible}
                value={startDateValue ? moment(startDateValue) : ''}
                onClose={() => {
                  setStartDateVisible(false);
                }}
                onConfirm={date => {
                  onChange({
                    dateRange: 18,
                    filterType: 31,
                    minValue: moment(date).format(valueFormat),
                    maxValue: moment(date).format(valueFormat),
                  });
                  setStartDateVisible(false);
                }}
                onClear={() => {
                  setStartDateVisible(false);
                  if (maxValue) {
                    onChange({
                      dateRange: 18,
                      filterType: 31,
                      minValue: null,
                      maxValue,
                    });
                  } else {
                    onRemove();
                  }
                }}
                {...startDateExtraObj}
              />
            )}
          </div>
          <div className="flexRow valignWrapper mLeft7 mRight7">-</div>
          <div className="flex">
            <InputCon
              readOnly
              className="centerAlign"
              placeholder={_l('结束')}
              value={formatValue(currentControl, maxValue, showValueFormat, projectId)}
              onClick={() => {
                setEndDateVisible(true);
              }}
            />
            {endDateVisible && (
              <DatePicker
                mode={pickerMode}
                visible={endDateVisible}
                value={endDateValue ? moment(endDateValue) : ''}
                min={startDateValue || undefined}
                precision={pickerPrecision}
                onClose={() => {
                  setEndDateVisible(false);
                }}
                onConfirm={date => {
                  onChange({
                    dateRange: 18,
                    filterType: 31,
                    minValue: minValue,
                    maxValue: moment(date).format(valueFormat),
                  });
                  setEndDateVisible(false);
                }}
                onClear={() => {
                  setEndDateVisible(false);
                  if (minValue) {
                    onChange({
                      dateRange: 18,
                      filterType: 31,
                      minValue,
                      maxValue: null,
                    });
                  } else {
                    onRemove();
                  }
                }}
              />
            )}
          </div>
        </div>
      ) : (
        <div className="flexRow">
          <div className="flex">
            <InputCon
              readOnly
              className="centerAlign"
              placeholder={_l('请选择日期')}
              value={formatValue(currentControl, value, showValueFormat, projectId)}
              onClick={() => {
                setStartDateVisible(true);
              }}
            />
            {startDateVisible && (
              <DatePicker
                mode={pickerMode}
                precision={pickerPrecision}
                visible={startDateVisible}
                value={value ? replaceTimeValue(value) : ''}
                onClose={() => {
                  setStartDateVisible(false);
                }}
                onConfirm={date => {
                  onChange({
                    dateRange: 18,
                    filterType: filterType || FILTER_CONDITION_TYPE.DATEENUM,
                    value: moment(date).format(valueFormat),
                  });
                  setStartDateVisible(false);
                }}
                onClear={() => {
                  setStartDateVisible(false);
                  onChange({
                    dateRange: 18,
                    filterType: filterType || FILTER_CONDITION_TYPE.DATEENUM,
                    value: '',
                  });
                  onRemove();
                }}
                {...startDateExtraObj}
              />
            )}
          </div>
        </div>
      )}
      <div className="mTop12">
        {optionDate.slice(0, 10).map((item, i) => (
          <Option
            key={i}
            className={cx('ellipsis', { checked: dateRange === item.value })}
            onClick={() => {
              handleSelectOptionDate(item.value);
            }}
          >
            {item.text}
          </Option>
        ))}
        {optionDate.length > 10 && (
          <Option className="more" onClick={handleSetMoreVisible}>
            {_l('更多...')}
          </Option>
        )}
      </div>
      {moreVisible && (
        <RightSidebar name={control.controlName} onHideSidebar={handleSetMoreVisible}>
          <DateTimeList date={date} dateRange={dateRange} onSelectOptionDate={handleSelectOptionDate} />
        </RightSidebar>
      )}
    </div>
  );
}

DateTime.propTypes = {
  dateRange: number,
  advancedSetting: shape({}),
  minValue: string,
  maxValue: string,
  onChange: func,
};
