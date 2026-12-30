import React, { useState } from 'react';
import cx from 'classnames';
import _ from 'lodash';
import { arrayOf, func, shape, string } from 'prop-types';
import styled from 'styled-components';
import { QUICK_FILTER_MAX_ITEM_COUNT } from 'src/utils/domain/worksheet/quickFilterDisplay';
import { getNextOptionValues, QUICK_FILTER_TILE_ITEM_COUNT } from './optionSelection';
import OptionsList from './OptionsList';
import RightSidebar from './RightSidebar';

export const Option = styled.div`
  cursor: pointer;
  font-size: 12px;
  display: inline-block;
  margin: 0 12px 12px 0;
  color: var(--color-text-title);
  padding: 4px 12px;
  border-radius: 28px;
  max-width: 200px;
  user-select: none;
  background-color: var(--color-background-secondary);
  &.checked {
    color: var(--color-white);
    border-color: var(--color-primary);
    background-color: var(--color-primary);
  }
  &.more {
    padding: 3px 12px;
    border: 1px solid var(--color-border-secondary);
    background-color: var(--color-background-primary);
  }
`;

function pickOptions(options, navfilters) {
  try {
    const pickIds = JSON.parse(navfilters);
    return pickIds.map(key => _.find(options, { key })).filter(_.identity);
  } catch (err) {
    console.log(err);
    return options;
  }
}

export default function Options(props) {
  const { values = [], control, advancedSetting = {}, onChange = () => {} } = props;
  const { allowitem, navshow, navfilters, shownullitem, nullitemname } = advancedSetting;
  let { options } = control;
  const multiple = String(allowitem) === '2';
  const [moreVisible, setMoreVisible] = useState(false);

  if (String(navshow) === '2') {
    options = pickOptions(options, navfilters);
  }

  if (shownullitem === '1') {
    options = [
      {
        key: 'isEmpty',
        color: 'transparent',
        value: nullitemname || _l('为空'),
      },
    ].concat(options);
  }

  options = options.filter(o => !o.isDeleted).slice(0, QUICK_FILTER_MAX_ITEM_COUNT);
  // 候选范围限制不应隐藏已选值；范围外的历史选择只提供取消入口。
  const historicalSelected = _.uniq(values)
    .filter(key => !options.some(option => option.key === key))
    .map(key => ({
      key,
      value:
        key === 'isEmpty'
          ? nullitemname || _l('为空')
          : _.get(_.find(control.options, { key }), 'value') || _l('未命名'),
    }));
  const newOptions = options.slice(0, QUICK_FILTER_TILE_ITEM_COUNT);
  const isMore = options.length > QUICK_FILTER_TILE_ITEM_COUNT;

  const handleSetMoreVisible = () => {
    setMoreVisible(!moreVisible);
  };

  function handleChange(value) {
    onChange({
      ...value,
    });
  }

  return (
    <div className="controlWrapper">
      <div className="flexRow valignWrapper mBottom15">
        <div className="Font14 bold flex ellipsis controlName">{control.controlName}</div>
        {!_.isEmpty(values) && (
          <div className="selected ellipsis">
            {multiple
              ? _l('选择%0项', values.length)
              : _.get(_.find(options.concat(historicalSelected), { key: values[0] }), 'value')}
          </div>
        )}
      </div>
      <div>
        {newOptions.map(o => (
          <Option
            key={o.key}
            className={('ellipsis', cx({ checked: _.includes(values, o.key) }))}
            onClick={() => {
              handleChange({ values: getNextOptionValues(values, o.key, multiple) });
            }}
          >
            {o.value}
          </Option>
        ))}
        {historicalSelected.map(option => (
          <Option
            key={option.key}
            className="ellipsis checked"
            onClick={() => handleChange({ values: values.filter(value => value !== option.key) })}
          >
            {option.value}
          </Option>
        ))}
        {isMore && (
          <Option className="more" onClick={handleSetMoreVisible}>
            {_l('更多...')}
          </Option>
        )}
      </div>
      {moreVisible && (
        <RightSidebar name={control.controlName} onHideSidebar={handleSetMoreVisible}>
          <OptionsList
            multiple={multiple}
            selected={values}
            control={{ ...control, options }}
            onChange={newOptions => {
              handleChange({ values: newOptions });
            }}
          />
        </RightSidebar>
      )}
    </div>
  );
}

Options.propTypes = {
  values: arrayOf(string),
  control: shape({}),
  advancedSetting: shape({}),
  onChange: func,
};
