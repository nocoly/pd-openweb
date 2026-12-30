import React, { useEffect, useRef } from 'react';
import _ from 'lodash';
import { arrayOf, bool, func, shape, string } from 'prop-types';
import { Select } from 'ming-ui/antd-components';
import { DeptSelectPopover } from 'ming-ui/functions/quickSelectDept';
import { getFastFilterDepartmentIds } from 'src/utils/domain/worksheet/fastFilter';

export default function Departments(props) {
  const { values = [], projectId, isMultiple, advancedSetting = {}, onChange = () => {} } = props;
  const valueRef = useRef();
  const nullItemName = advancedSetting.nullitemname || _l('为空');
  const options = values.map(value => ({
    label: value.departmentId === 'isEmpty' ? nullItemName : value.departmentName,
    value: value.departmentId,
  }));
  const selectedValue = isMultiple ? values.map(value => value.departmentId) : values[0]?.departmentId;
  const isAppointedRange = String(advancedSetting.navshow) === '2';
  const appointedDepartmentIds = isAppointedRange ? getFastFilterDepartmentIds(advancedSetting.navfilters) : undefined;
  const emptyDepartmentRange = isAppointedRange && !appointedDepartmentIds.length;
  const showNullItem = advancedSetting.shownullitem === '1';

  useEffect(() => {
    valueRef.current = values;
  }, [values]);

  return (
    <DeptSelectPopover
      unique={!isMultiple}
      projectId={projectId}
      isIncludeRoot={false}
      showCurrentUserDept
      showNullItem={showNullItem}
      emptyDepartmentRange={emptyDepartmentRange}
      nullItemName={nullItemName}
      selectedDepartment={values}
      departrangetype={isAppointedRange ? '1' : undefined}
      appointedDepartmentIds={appointedDepartmentIds}
      onOpenChange={visible => {
        if (visible && emptyDepartmentRange && !showNullItem) {
          alert(_l('暂无可选部门'), 3);
          return false;
        }

        if (visible && !_.find(md.global.Account.projects, item => item.projectId === projectId)) {
          alert(_l('您不是该组织成员，无法获取其部门列表，请联系组织管理员'), 3);
          return false;
        }
      }}
      selectFn={(data, isCancel = false) => {
        if (!data.length && !isCancel) {
          return;
        }

        if (!isMultiple) {
          onChange({ values: isCancel ? [] : data });
          return;
        }

        const departmentId = data[0]?.departmentId;
        const currentValues = valueRef.current;
        const nextValues =
          departmentId === 'isEmpty'
            ? isCancel
              ? []
              : data
            : isCancel
              ? currentValues.filter(item => item.departmentId !== departmentId)
              : _.uniqBy([...currentValues.filter(item => item.departmentId !== 'isEmpty'), ...data], 'departmentId');
        if (
          _.isEqual(
            currentValues.map(item => item.departmentId),
            nextValues.map(item => item.departmentId),
          )
        )
          return;
        valueRef.current = nextValues;
        onChange({ values: nextValues });
      }}
    >
      <Select
        className="w100"
        mode={isMultiple ? 'multiple' : undefined}
        open={false}
        showSearch={false}
        allowClear
        options={options}
        value={selectedValue}
        onClear={() => onChange({ values: [] })}
        onDeselect={departmentId => onChange({ values: values.filter(value => value.departmentId !== departmentId) })}
      />
    </DeptSelectPopover>
  );
}

Departments.propTypes = {
  isMultiple: bool,
  projectId: string,
  advancedSetting: shape({}),
  values: arrayOf(
    shape({
      departmentId: string,
      departmentName: string,
    }),
  ),
  onChange: func,
};
