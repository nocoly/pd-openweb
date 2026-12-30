import React from 'react';
import _ from 'lodash';
import { arrayOf, func, number, shape, string } from 'prop-types';
import styled from 'styled-components';
import { Icon } from 'ming-ui';
import { Button, Rate, Select } from 'ming-ui/antd-components';
import { getScoreItems } from 'src/utils/domain/control/score';
import { FILTER_CONDITION_TYPE } from 'src/utils/domain/worksheet/filterConstants';

const FullLineCon = styled.div`
  display: flex;
  flex-wrap: wrap;
`;

const ScoreCompareCon = styled.div`
  display: flex;
  align-items: center;
  min-height: 34px;
`;

const ScoreSelectOption = styled.div`
  min-height: 30px;
  display: flex;
  align-items: center;
  gap: 3px;
`;

const OPTION_BUTTON_STYLE = {
  maxWidth: 200,
  '--hap-control-height-sm': '28px',
  '--hap-button-padding-inline-sm': '12px',
};
const SELECTED_MULTIPLE_OPTION_BUTTON_STYLE = {
  ...OPTION_BUTTON_STYLE,
  borderColor: 'var(--hap-color-primary-border)',
};
const SCORE_MULTIPLE_SELECT_STYLES = { item: { background: 'transparent' } };

const SCORE_RATE_STYLE = { fontSize: 18 };

function getVisibleScoreItems(control, advancedSetting) {
  // 快筛统一使用级别文案，不使用字段自定义名称，保留等级数量和外观。
  const items = getScoreItems({ ...control, advancedSetting: { ...control.advancedSetting, itemnames: '[]' } }, 'tile');

  if (String(advancedSetting.navshow) !== '2') return items;
  const selectedKeys = safeParse(advancedSetting.navfilters, 'array');
  return selectedKeys.map(key => _.find(items, { key: String(key) })).filter(_.identity);
}

export default function Score(props) {
  const { control, filterType, value, values = [], advancedSetting = {}, onChange = () => {} } = props;
  // 上游已转换他表字段的 type，保留的 sourceControlType 用于识别源等级配置。
  const scoreControl = control.sourceControlType === 28 ? control.sourceControl || control : control;
  const items = getVisibleScoreItems(scoreControl, advancedSetting);
  const multiple = String(advancedSetting.allowitem) === '2';

  if ([FILTER_CONDITION_TYPE.GTE, FILTER_CONDITION_TYPE.LTE].includes(filterType)) {
    const scoreItems = getScoreItems(scoreControl);
    const score = Number(value) || 0;
    const getColor = value => scoreItems[value - 1]?.color || 'var(--color-yellow)';
    return (
      <ScoreCompareCon>
        <Rate
          count={scoreItems.length}
          score={score}
          allowClear
          style={SCORE_RATE_STYLE}
          character={<Icon icon={scoreItems[0]?.icon} />}
          foregroundColor={getColor(score)}
          backgroundColor="var(--color-text-disabled)"
          hover={getColor}
          callback={score => onChange({ value: score ? String(score) : '', values: [] })}
        />
      </ScoreCompareCon>
    );
  }

  if (String(advancedSetting.direction) === '2') {
    return (
      <Select
        className="w100"
        mode={multiple ? 'multiple' : undefined}
        allowClear
        placeholder={_l('请选择')}
        options={items.map(item => ({ ...item, label: item.text, value: item.key }))}
        value={multiple ? values : values[0]}
        maxTagCount={multiple ? 0 : undefined}
        styles={multiple ? SCORE_MULTIPLE_SELECT_STYLES : undefined}
        maxTagPlaceholder={
          multiple
            ? () =>
                values.length === 1
                  ? _.get(_.find(items, { key: String(values[0]) }), 'text')
                  : _l('选中%0个', values.length)
            : undefined
        }
        optionRender={option => (
          <ScoreSelectOption title={option.data.text} aria-label={option.data.text}>
            {Array.from({ length: option.data.score }, (_, index) => (
              <Icon key={index} icon={option.data.icon} style={{ color: option.data.color }} className="Font16" />
            ))}
          </ScoreSelectOption>
        )}
        onChange={value => onChange({ values: multiple ? value || [] : value ? [value] : [] })}
      />
    );
  }

  return (
    <FullLineCon>
      {items.map(item => {
        const checked = values.includes(item.key);
        return (
          <Button
            className="mTop2 mRight6 mBottom2 Normal"
            color={checked ? 'primary' : 'default'}
            variant={checked ? (multiple ? 'filled' : 'solid') : 'outlined'}
            shape="round"
            size="small"
            ellipsis
            style={checked && multiple ? SELECTED_MULTIPLE_OPTION_BUTTON_STYLE : OPTION_BUTTON_STYLE}
            title={item.text}
            key={item.key}
            aria-pressed={checked}
            icon={multiple && checked ? <Icon icon="hr_ok" className="Font13" /> : undefined}
            onClick={() => {
              onChange({
                values: checked
                  ? values.filter(value => value !== item.key)
                  : multiple
                    ? _.uniq(values.concat(item.key))
                    : [item.key],
              });
            }}
          >
            {item.text}
          </Button>
        );
      })}
    </FullLineCon>
  );
}

Score.propTypes = {
  control: shape({}),
  filterType: number,
  value: string,
  values: arrayOf(string),
  advancedSetting: shape({}),
  onChange: func,
};
