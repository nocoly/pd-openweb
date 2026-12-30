import React, { useState } from 'react';
import _ from 'lodash';
import styled from 'styled-components';
import { Icon } from 'ming-ui';
import SelectUser from 'mobile/components/SelectUser';
import { getTabTypeBySelectUser } from 'src/utils/domain/control/controlSelection';
import { getFastFilterDepartmentIds } from 'src/utils/domain/worksheet/fastFilter';
import FilterRule from './FilterRule';

const DepartmentsCon = styled.div`
  position: relative;
  padding-right: ${props => (props.$showArrow ? '24px' : '0')};
  .addBtn {
    display: inline-block;
    width: 26px;
    height: 26px;
    border-radius: 50%;
    background: var(--color-background-secondary);
    text-align: center;
    line-height: 26px;
    font-size: 16px;
    color: var(--color-text-tertiary);
  }
  .rightArrow {
    position: absolute;
    top: 0;
    right: 0;
    display: flex;
    align-items: center;
    height: 28px;
    line-height: 1;
    font-size: 16px;
    color: var(--color-text-placeholder);
  }
`;
const DepartmentsItem = styled.span`
  display: inline-flex;
  align-items: center;
  vertical-align: middle;
  gap: 12px;
  height: 28px;
  max-width: 100%;
  box-sizing: border-box;
  background: var(--color-background-secondary);
  border-radius: 14px;
  margin: 0 8px 10px 0;
  padding-inline: 12px;
  .userName {
    min-width: 0;
    line-height: 20px;
    white-space: nowrap;
    text-overflow: ellipsis;
    overflow: hidden;
  }
  > .icon {
    flex-shrink: 0;
    line-height: 1;
  }
`;

export default function Departments(props) {
  const { control, values = [], advancedSetting = {}, onChange = () => {}, projectId, appId, isMultiple } = props;

  const [showSelectDepartment, setShowSelectDepartment] = useState(false);
  const [showFilterRule, setShowFilterRule] = useState(false);
  const nullItemName = advancedSetting.nullitemname || _l('为空');
  const isAppointedRange = String(advancedSetting.navshow) === '2';
  const appointedDepartmentIds = isAppointedRange ? getFastFilterDepartmentIds(advancedSetting.navfilters) : undefined;

  const openSelectDepartment = () => {
    if (isAppointedRange && !appointedDepartmentIds.length) {
      alert(_l('暂无可选部门'), 3);
      return;
    }

    setShowSelectDepartment(true);
  };

  const onSave = data => {
    onChange({
      values: isMultiple
        ? _.uniqBy([...values.filter(item => item.departmentId !== 'isEmpty'), ...data], 'departmentId')
        : data,
    });
  };

  const pickDepartment = () => {
    if (advancedSetting.shownullitem === '1') {
      setShowFilterRule(true);
    } else {
      openSelectDepartment();
    }
  };

  const deleteCurrentDepartment = item => {
    onChange({ values: values.filter(v => v.departmentId !== item.departmentId) });
  };

  return (
    <div className="controlWrapper">
      <div className="Font14 bold mBottom15 controlName">{control.controlName}</div>
      <DepartmentsCon $showArrow={!isMultiple && values.length > 0}>
        {values.map(item => (
          <DepartmentsItem key={item.departmentId}>
            <span className="userName">{item.departmentId === 'isEmpty' ? nullItemName : item.departmentName}</span>
            <Icon icon="close" onClick={() => deleteCurrentDepartment(item)} />
          </DepartmentsItem>
        ))}
        {((!isMultiple && _.isEmpty(values)) || isMultiple) && (
          <span className="addBtn" onClick={pickDepartment}>
            <Icon icon="add" />
          </span>
        )}
        {!isMultiple && !_.isEmpty(values) && (
          <Icon onClick={pickDepartment} icon="arrow-right-border" className="rightArrow" />
        )}
      </DepartmentsCon>

      <FilterRule
        visible={showFilterRule}
        nullItemName={nullItemName}
        onClose={() => setShowFilterRule(false)}
        onSelectEmpty={() => {
          onChange({ values: [{ departmentId: 'isEmpty', departmentName: nullItemName }] });
          setShowFilterRule(false);
        }}
        onSelectValue={() => {
          setShowFilterRule(false);
          openSelectDepartment();
        }}
      />

      {showSelectDepartment && (
        <SelectUser
          projectId={projectId || 'f67ec501-a8f8-4c8f-ab49-556d96ce26aa'}
          visible={true}
          type="department"
          onlyOne={!isMultiple}
          onClose={() => setShowSelectDepartment(false)}
          onSave={onSave}
          appId={appId}
          userType={getTabTypeBySelectUser(control)}
          departrangetype={isAppointedRange ? '1' : undefined}
          appointedDepartmentIds={appointedDepartmentIds}
        />
      )}
    </div>
  );
}
