import React, { useState } from 'react';
import cx from 'classnames';
import _ from 'lodash';
import { Button, Select } from 'ming-ui/antd-components';
import { getControlTypeName } from '../../../utils';

export default ({ controls, sorts, updateSource, multiple = false }) => {
  const [adding, setAdding] = useState(false);

  const renderTitle = controlId => {
    return <span>{_.find(controls, item => item.controlId === controlId).controlName}</span>;
  };

  const ruleControls = (controls || [])
    .filter(
      item =>
        _.includes([2, 6, 8, 15, 16, 28, 31, 37, 38, 46], item.type) || (item.type === 29 && item.enumDefault === 2),
    )
    .map(item => {
      return {
        label: (
          <div className="ellipsis">
            <span className="field">[{getControlTypeName(item)}]</span>
            <span>{item.controlName}</span>
          </div>
        ),
        value: item.controlId,
        searchText: item.controlName,
      };
    });

  const sourceSorts = multiple ? sorts || [] : (sorts || []).slice(0, 1);
  const visibleSorts = sourceSorts.filter(sort => controls?.some(item => item.controlId === sort.controlId));
  const rows = !visibleSorts.length || (multiple && adding) ? [...visibleSorts, {}] : visibleSorts;

  const canAddSort =
    !!visibleSorts.length &&
    !adding &&
    ruleControls.some(item => !visibleSorts.some(sort => sort.controlId === item.value));

  const getRules = controlId => {
    const control = (controls || []).find(item => item.controlId === controlId);
    if (!control) return [];
    const { type, enumDefault, enumDefault2 } = control;
    let ruleSort;

    if (
      _.includes([6, 8, 28, 31], type) ||
      (type === 29 && enumDefault === 2) ||
      (type === 37 && enumDefault2 === 6) ||
      (type === 38 && enumDefault === 1)
    ) {
      ruleSort = [
        { label: '1 → 9', value: true },
        { label: '9 → 1', value: false },
      ];
    } else if (type === 2) {
      ruleSort = [
        { label: _l('A → Z'), value: true },
        { label: _l('Z → A'), value: false },
      ];
    } else if (type === 46) {
      ruleSort = [
        { label: _l('最早的在前'), value: true },
        { label: _l('最晚的在前'), value: false },
      ];
    } else {
      ruleSort = [
        { label: _l('最新的在前'), value: false },
        { label: _l('最旧的在前'), value: true },
      ];
    }

    return ruleSort;
  };

  return (
    <div>
      {rows.map((sort, index) => (
        <div className="mTop15 flexRow" key={sort.controlId || 'new'}>
          <Select
            allowClear
            className="flowDropdown flex"
            disabled={!ruleControls.length}
            options={ruleControls.filter(
              item =>
                !multiple ||
                item.value === sort.controlId ||
                !visibleSorts.some(selected => selected.controlId === item.value),
            )}
            value={sort.controlId}
            showSearch
            optionFilterProp="searchText"
            labelRender={() => sort.controlId && renderTitle(sort.controlId)}
            placeholder={_l('选择字段')}
            onChange={controlId => {
              const nextSorts = [...visibleSorts];

              if (controlId) {
                nextSorts[index] = {
                  controlId,
                  isAsc: false,
                  controlType: controls.find(item => item.controlId === controlId).type,
                };
              } else {
                nextSorts.splice(index, 1);
              }

              setAdding(false);
              updateSource({ sorts: nextSorts });
            }}
          />
          <Select
            className="flowDropdown flex mLeft10"
            disabled={!sort.controlId}
            options={getRules(sort.controlId)}
            value={sort.isAsc}
            placeholder={_l('选择规则')}
            onChange={isAsc =>
              updateSource({
                sorts: visibleSorts.map((item, itemIndex) => (itemIndex === index ? { ...item, isAsc } : item)),
              })
            }
          />
          {multiple && rows.length > 1 && (
            <Button
              type="text"
              aria-label={_l('删除')}
              onClick={() => {
                if (!sort.controlId) setAdding(false);
                else updateSource({ sorts: visibleSorts.filter((_, itemIndex) => itemIndex !== index) });
              }}
            >
              <i className="icon-trash Font16" />
            </Button>
          )}
        </div>
      ))}
      {multiple && (
        <div className="addActionBtn mTop15">
          <span
            className={cx({ borderColorPrimary: canAddSort, 'textDisabled borderSecondary': !canAddSort })}
            role="button"
            tabIndex={canAddSort ? 0 : -1}
            aria-disabled={!canAddSort}
            onClick={() => canAddSort && setAdding(true)}
            onKeyDown={event => {
              if (canAddSort && (event.key === 'Enter' || event.key === ' ')) {
                event.preventDefault();
                setAdding(true);
              }
            }}
          >
            <i className="icon-add Font16" />
            {_l('排序字段')}
          </span>
        </div>
      )}
    </div>
  );
};
