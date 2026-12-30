import React, { useRef } from 'react';
import { Flex, InputNumber, Segmented, Switch } from 'ming-ui/antd-components';
import { getSankeyStyle } from '../../../Charts/SankeyChart/config';

const inputStyle = { width: 180 };

function CategoryLabelSwitch({ position, onChange }) {
  const lastPosition = useRef('bottom');
  return (
    <Switch
      size="small"
      aria-label={_l('类别标签')}
      checked={position !== null}
      onClick={(checked, event) => event.stopPropagation()}
      onChange={checked => {
        if (!checked) lastPosition.current = position || 'bottom';
        onChange(checked ? lastPosition.current : null);
      }}
    />
  );
}

export default function sankeyPanelGenerator({ currentReport, onChangeStyle }) {
  const sankey = getSankeyStyle(currentReport.style?.sankey);
  const update = patch => onChangeStyle({ sankey: getSankeyStyle({ ...sankey, ...patch }) });
  const input = (key, label) => (
    <Flex key={key} align="center" justify="space-between" gap={8}>
      <span>{label}</span>
      <InputNumber
        aria-label={label}
        style={inputStyle}
        min={0}
        max={2}
        step={0.1}
        precision={2}
        value={Number((sankey[key] * 100).toFixed(2))}
        onChange={value => update({ [key]: value === null ? undefined : value / 100 })}
      />
    </Flex>
  );
  return [
    {
      key: 'sankeyShape',
      label: _l('图形'),
      children: (
        <Flex vertical gap={16}>
          {input('nodeWidthRatio', _l('节点宽度'))}
          {input('nodePaddingRatio', _l('上下间距'))}
        </Flex>
      ),
    },
    {
      key: 'sankeyCategory',
      label: _l('类别标签'),
      className: sankey.categoryLabelPosition !== null ? undefined : 'collapsible',
      extra: (
        <CategoryLabelSwitch
          position={sankey.categoryLabelPosition}
          onChange={categoryLabelPosition => update({ categoryLabelPosition })}
        />
      ),
      children: (
        <Flex vertical gap={8}>
          <span>{_l('位置')}</span>
          <Segmented
            block
            value={sankey.categoryLabelPosition ?? 'bottom'}
            options={[
              { value: 'top', label: _l('图形上方') },
              { value: 'bottom', label: _l('图形下方') },
            ]}
            onChange={categoryLabelPosition => update({ categoryLabelPosition })}
          />
        </Flex>
      ),
    },
  ];
}
