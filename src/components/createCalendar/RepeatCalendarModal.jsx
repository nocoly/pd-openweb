import React from 'react';
import moment from 'moment';
import { Checkbox, DatePicker, InputNumber, Modal, Select } from 'ming-ui/antd-components';
import { DATE_FORMAT, getRepeatSummary, getRepeatUnit, getWeekDayOptions } from './calendarDate';

const getRepeatTypeOptions = () => [
  { label: _l('每天'), value: '0' },
  { label: _l('每周'), value: '1' },
  { label: _l('每月'), value: '2' },
  { label: _l('每年'), value: '3' },
];
const getRepeatEndOptions = () => [
  { label: _l('永不'), value: '0' },
  { label: _l('次数'), value: '1' },
  { label: _l('日期'), value: '2' },
];

export default function RepeatCalendarModal({ initialValue, start, onCancel, onSubmit }) {
  const [value, setValue] = React.useState(() => ({
    ...initialValue,
    weekDays: [...initialValue.weekDays],
    untilDate: moment(initialValue.untilDate),
  }));
  const weekDayOptions = getWeekDayOptions();

  const updateValue = nextValue => setValue(current => ({ ...current, ...nextValue }));

  return (
    <Modal
      open
      okText={_l('确定')}
      title={_l('重复')}
      width={570}
      className="repeatModalConfirm createCalendar_container"
      onCancel={onCancel}
      onOk={() => onSubmit(value)}
    >
      <div className="repeatCalendarForm">
        <div className="repeatCalendarRow">
          <div className="repeatCalendarLabel">{_l('重复类型')}</div>
          <Select
            className="w100"
            options={getRepeatTypeOptions()}
            value={value.type}
            onChange={type => updateValue({ type })}
          />
        </div>
        <div className="repeatCalendarRow">
          <div className="repeatCalendarLabel">{_l('重复频率')}</div>
          <div className="flexRow alignItemsCenter gap8">
            <span>{_l('每')}</span>
            <InputNumber
              controls={false}
              max={30}
              min={1}
              value={value.interval}
              onChange={interval => updateValue({ interval: interval || 1 })}
            />
            <span>{getRepeatUnit(value.type)}</span>
          </div>
        </div>
        {value.type === '1' && (
          <div className="repeatCalendarRow">
            <div className="repeatCalendarLabel">{_l('重复日期')}</div>
            <Checkbox.Group
              className="repeatWeekDays"
              options={weekDayOptions}
              value={value.weekDays}
              onChange={weekDays => updateValue({ weekDays })}
            />
          </div>
        )}
        <div className="repeatCalendarRow">
          <div className="repeatCalendarLabel">{_l('结束日期')}</div>
          <div className="flexRow alignItemsCenter gap12">
            <Select
              className="repeatEndType"
              options={getRepeatEndOptions()}
              value={value.endType}
              onChange={endType => updateValue({ endType })}
            />
            {value.endType === '1' && (
              <div className="flexRow alignItemsCenter gap8">
                <span>{_l('发生')}</span>
                <InputNumber
                  controls={false}
                  max={30}
                  min={1}
                  value={value.count}
                  onChange={count => updateValue({ count: count || 1 })}
                />
                <span>{_l('次后')}</span>
              </div>
            )}
            {value.endType === '2' && (
              <DatePicker
                allowClear={false}
                disabledDate={current => current && current.isBefore(moment(start).startOf('day'), 'day')}
                format={DATE_FORMAT}
                inputReadOnly
                value={value.untilDate}
                onChange={untilDate => untilDate && updateValue({ untilDate })}
              />
            )}
          </div>
        </div>
        <div className="repeatCalendarRow">
          <div className="repeatCalendarLabel">{_l('结果')}</div>
          <div className="repeatCalendarResult">{getRepeatSummary(value, start)}</div>
        </div>
      </div>
    </Modal>
  );
}
