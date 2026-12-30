import React from 'react';
import _ from 'lodash';
import { arrayOf, func, number, shape, string } from 'prop-types';
import { Icon } from 'ming-ui';
import Rate from 'src/ming-ui/antd-mobile-components/Rate';
import { getScoreItems } from 'src/utils/domain/control/score';
import { FILTER_CONDITION_TYPE } from 'src/utils/domain/worksheet/filterConstants';
import { Option } from './Options';

const SCORE_RATE_STYLE = { '--star-size': '18px' };

function getVisibleScoreItems(control, advancedSetting) {
  // 快筛统一使用级别文案，不使用字段自定义名称，保留等级数量和外观。
  const items = getScoreItems({ ...control, advancedSetting: { ...control.advancedSetting, itemnames: '[]' } }, 'tile');

  if (String(advancedSetting.navshow) !== '2') return items;
  const selectedKeys = safeParse(advancedSetting.navfilters, 'array');
  return selectedKeys.map(key => _.find(items, { key: String(key) })).filter(_.identity);
}

export default function Score(props) {
  const { control, filterType, value, values = [], advancedSetting = {}, onChange = () => {} } = props;
  const multiple = String(advancedSetting.allowitem) === '2';
  // 上游已转换他表字段的 type，保留的 sourceControlType 用于识别源等级配置。
  const scoreControl = control.sourceControlType === 28 ? control.sourceControl || control : control;
  const items = getVisibleScoreItems(scoreControl, advancedSetting);

  if ([FILTER_CONDITION_TYPE.GTE, FILTER_CONDITION_TYPE.LTE].includes(filterType)) {
    const scoreItems = getScoreItems(scoreControl);
    const score = Number(value) || 0;
    const getColor = value => scoreItems[value - 1]?.color || 'var(--color-yellow)';
    return (
      <div className="controlWrapper">
        <div className="Font14 bold mBottom15 controlName">{control.controlName}</div>
        <Rate
          count={scoreItems.length}
          value={score}
          allowClear
          style={SCORE_RATE_STYLE}
          character={<Icon icon={scoreItems[0]?.icon} />}
          foregroundColor={getColor(score)}
          backgroundColor="var(--color-text-disabled)"
          onChange={score => onChange({ value: score ? String(score) : '', values: [] })}
        />
      </div>
    );
  }

  return (
    <div className="controlWrapper">
      <div className="flexRow valignWrapper mBottom15">
        <div className="Font14 bold flex ellipsis controlName">{control.controlName}</div>
        {!_.isEmpty(values) && (
          <div className="selected ellipsis">
            {multiple && values.length > 1
              ? _l('选中%0个', values.length)
              : _.get(_.find(items, { key: String(values[0]) }), 'text')}
          </div>
        )}
      </div>
      <div>
        {items.map(item => {
          const checked = values.includes(item.key);
          return (
            <Option
              key={item.key}
              className={checked ? 'checked' : ''}
              style={
                checked && multiple
                  ? {
                      color: 'var(--color-primary)',
                      border: '1px solid var(--color-primary)',
                      backgroundColor: 'var(--color-background-primary)',
                      padding: '3px 11px',
                    }
                  : undefined
              }
              onClick={() =>
                onChange({
                  values: checked
                    ? values.filter(value => value !== item.key)
                    : multiple
                      ? _.uniq(values.concat(item.key))
                      : [item.key],
                })
              }
            >
              {multiple && checked && <Icon icon="done" className="mRight4" />}
              {item.text}
            </Option>
          );
        })}
      </div>
    </div>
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
