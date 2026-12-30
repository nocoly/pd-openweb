import React from 'react';
import { Checkbox, Flex, InputNumber } from 'ming-ui/antd-components';
import { getRoseConfig } from '../../../Charts/RoseChart/config';

const inputStyle = { width: 180 };

export default function rosePanelGenerator({ currentReport, onChangeStyle }) {
  const rose = getRoseConfig(currentReport.style?.rose);
  const update = patch => onChangeStyle({ rose: getRoseConfig({ ...rose, ...patch }) });
  const input = (key, label, props) => (
    <Flex key={key} justify="space-between" align="center" gap={8}>
      <span>{label}</span>
      <InputNumber
        aria-label={label}
        style={inputStyle}
        value={rose[key]}
        onChange={value => update({ [key]: value })}
        {...props}
      />
    </Flex>
  );

  return [
    {
      key: 'roseShape',
      label: _l('图形'),
      children: (
        <Flex vertical gap={16}>
          {input('radius', _l('圆形半径'), { min: 0.1, max: 1, step: 0.1, precision: 2 })}
          {input('innerRadius', _l('内半径'), { min: 0, max: rose.radius - 0.01, step: 0.01, precision: 2 })}
        </Flex>
      ),
    },
    {
      key: 'roseAxis',
      label: _l('半径轴'),
      children: (
        <Flex vertical gap={16}>
          <Checkbox
            checked={rose.axisLabelVisible}
            onChange={event => update({ axisLabelVisible: event.target.checked })}
          >
            {_l('数值刻度')}
          </Checkbox>
          <Checkbox
            checked={rose.axisGridVisible}
            onChange={event => update({ axisGridVisible: event.target.checked })}
          >
            {_l('网格线')}
          </Checkbox>
          {input('axisTickCount', _l('刻度数量'), { min: 2, max: 10, precision: 0 })}
          {input('axisMin', _l('最小值'), {
            placeholder: _l('自动'),
            onChange: value => {
              if (value !== null && rose.axisMax !== null && value >= rose.axisMax) {
                alert(_l('最小值必须小于最大值'), 2);
                return;
              }

              update({ axisMin: value });
            },
          })}
          {input('axisMax', _l('最大值'), {
            placeholder: _l('自动'),
            onChange: value => {
              if (value !== null && value <= (rose.axisMin ?? 0)) {
                alert(_l('最大值必须大于最小值'), 2);
                return;
              }

              update({ axisMax: value });
            },
          })}
        </Flex>
      ),
    },
  ];
}
