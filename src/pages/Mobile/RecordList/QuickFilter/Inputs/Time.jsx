import React, { useState } from 'react';
import moment from 'moment';
import { func, number, shape, string } from 'prop-types';
import styled from 'styled-components';
import { TimeZoneTag } from 'ming-ui';
import { Input } from 'ming-ui/antd-components';
import { DatePicker } from 'ming-ui/antd-mobile-components';

const InputCon = styled(Input).attrs({ variant: 'filled' })`
  width: 100%;
  border-radius: 18px !important;
`;

export default function Time(props) {
  const { minValue, maxValue, appId, onChange = () => {}, control } = props;
  const [startDateVisible, setStartDateVisible] = useState(false);
  const [endDateVisible, setEndDateVisible] = useState(false);
  const unit = String(control.unit);
  const valueFormat = unit === '1' ? 'HH:mm' : 'HH:mm:ss';
  const precision = unit === '1' ? 'minute' : 'second';
  const startDateValue = minValue ? moment(minValue, valueFormat) : null;
  const endDateValue = maxValue ? moment(maxValue, valueFormat) : null;
  const startDateExtraObj = endDateValue ? { max: endDateValue.toDate() } : {};
  return (
    <div className="controlWrapper">
      <div className="flexRow valignWrapper mBottom15">
        <div className="Font14 bold flex ellipsis controlName">{control.controlName}</div>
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
      <div className="flexRow">
        <div className="flex">
          <InputCon
            readOnly
            className="centerAlign"
            placeholder={_l('开始')}
            value={minValue || ''}
            onClick={() => {
              setStartDateVisible(true);
            }}
          />
          {startDateVisible && (
            <DatePicker
              mode="time"
              precision={precision}
              visible={startDateVisible}
              value={startDateValue || ''}
              onClose={() => {
                setStartDateVisible(false);
              }}
              onConfirm={date => {
                onChange({
                  dateRange: 18,
                  filterType: 31,
                  minValue: moment(date).format(valueFormat),
                  maxValue: maxValue,
                });
                setStartDateVisible(false);
              }}
              onClear={() => {
                setStartDateVisible(false);
                onChange({
                  dateRange: 18,
                  filterType: 31,
                  minValue: null,
                  maxValue,
                });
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
            value={maxValue || ''}
            onClick={() => {
              setEndDateVisible(true);
            }}
          />
          {endDateVisible && (
            <DatePicker
              mode="time"
              precision={precision}
              visible={endDateVisible}
              value={endDateValue || ''}
              min={startDateValue ? startDateValue.toDate() : undefined}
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
                onChange({
                  dateRange: 18,
                  filterType: 31,
                  minValue,
                  maxValue: null,
                });
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}

Time.propTypes = {
  dateRange: number,
  advancedSetting: shape({}),
  minValue: string,
  maxValue: string,
  onChange: func,
};
