import React, { useState } from 'react';
import moment from 'moment';
import { Button, DatePicker, Flex, Form, Segmented, Select } from 'ming-ui/antd-components';
import { getUsageGranularityOptions, getUsageRangeOptions } from '../../../core/config';
import { presetRange, rangeDays, validRange } from '../../../core/usageRange';

const RangeFilter = ({ range, granularity, onRange, onGranularity }) => {
  const [preset, setPreset] = useState('7');

  const apply = next => {
    onRange(next);
    if (rangeDays(next) < 30) onGranularity('day');
  };

  const yesterday = presetRange('yesterday').to;
  return (
    <Flex vertical gap={16}>
      <Flex wrap align="center" gap={16}>
        <Select
          aria-label={_l('用量日期范围')}
          virtual={false}
          style={{ width: 200 }}
          value={preset}
          options={getUsageRangeOptions()}
          onChange={value => {
            setPreset(value);
            if (value !== 'custom') apply(presetRange(value));
          }}
        />
        <span className="textSecondary">
          {range.from > range.to ? _l('还没有已结算的日期') : _l('%0 至 %1', range.from, range.to)}
        </span>
        {rangeDays(range) >= 30 && (
          <Segmented
            aria-label={_l('汇总周期')}
            style={{ marginInlineStart: 'auto' }}
            options={getUsageGranularityOptions()}
            value={granularity}
            onChange={onGranularity}
          />
        )}
      </Flex>
      {preset === 'custom' && (
        <Form
          layout="inline"
          initialValues={{ dates: validRange(range) ? [range.from, range.to] : null }}
          onFinish={({ dates: [from, to] }) => apply({ from, to })}
        >
          <Form.Item
            label={_l('日期范围')}
            name="dates"
            getValueFromEvent={(_, dates) => dates}
            rules={[
              {
                validator: (_, dates) =>
                  dates && validRange({ from: dates[0], to: dates[1] })
                    ? Promise.resolve()
                    : Promise.reject(new Error(_l('请选择昨天及以前的有效日期，最多查询 366 天'))),
              },
            ]}
          >
            <DatePicker.RangePicker
              format="YYYY-MM-DD"
              minDate={moment('2000-01-01')}
              maxDate={moment(yesterday)}
              placeholder={[_l('起始日期'), _l('结束日期')]}
            />
          </Form.Item>
          <Form.Item>
            <Button type="primary" htmlType="submit">
              {_l('查询')}
            </Button>
          </Form.Item>
        </Form>
      )}
    </Flex>
  );
};

export default RangeFilter;
