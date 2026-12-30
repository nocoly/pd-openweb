import React from 'react';
import cx from 'classnames';
import _ from 'lodash';
import { Icon } from 'ming-ui';
import { Flex, Select, Tooltip } from 'ming-ui/antd-components';
import { getIconByType } from 'src/utils/domain/control/metadata';
import { isRelateRecordTableControl } from 'src/utils/domain/control/type';
import { canNotForCustomWrite, formatControlsBySectionId, getSectionId, isOnlyRead } from '../utils';
import AppointFieldsWrap from './AppointFieldsWrap';
import ControlDefaultValue from './ControlDefaultValue';

export default function AppointFieldList({
  controls,
  writeControls: configuredWriteControls,
  writeObject,
  currentSheetInfo,
  onChange,
  onDelete,
}) {
  const dataControls = formatControlsBySectionId(controls);
  const sectionIds = getSectionId(dataControls);
  const writeControls = [];

  dataControls.forEach(control => {
    const configuredControl = configuredWriteControls.find(item => item.controlId === control.controlId);
    if (!configuredControl) return;

    if (control.sectionId) {
      writeControls.push(dataControls.find(item => item.controlId === control.sectionId));
    }

    writeControls.push(configuredControl);
  });

  const visibleWriteControls = _.union(writeControls, 'controlId');
  if (!visibleWriteControls.length) return null;

  return (
    <AppointFieldsWrap className="appointFiltersList w100 mTop25 pTop15">
      <div className="headerCon flexRow w100 Font13">
        <span className="textSecondary controlname flex-shrink-0">{_l('字段')}</span>
        <span className="textSecondary actionListBox pLeft10 flex-shrink-0">{_l('属性')}</span>
        <span className="textSecondary Width250 InlineBlock valueDef">{_l('默认值')}</span>
      </div>
      <div className="appointList w100">
        {visibleWriteControls.map((item, index) => {
          const control = dataControls.find(dataControl => dataControl.controlId === item.controlId);
          if (!control) return null;

          const { type, controlName, sectionId } = control;
          const cannotWrite = canNotForCustomWrite(control);

          if (sectionIds.includes(item.controlId)) {
            return (
              <div className="itemBox mTop10 t-flex alignItemsCenter" key={item.controlId}>
                <Icon icon={getIconByType(type)} className="Font14 textTertiary mRight15" />
                <span title={controlName}>{controlName}</span>
              </div>
            );
          }

          const fieldLabel = controlName || (type === 22 ? _l('分段') : _l('备注'));
          const attributeOptions = [_l('只读'), _l('填写'), _l('必填')].map((label, optionIndex) => ({
            label,
            value: optionIndex + 1,
            disabled:
              cannotWrite || (([49, 21, 43].includes(type) || isRelateRecordTableControl(control)) && optionIndex > 1),
          }));
          const selectedAttribute = attributeOptions.find(option => option.value === item.type);

          return (
            <div className="itemBox mTop10 t-flex alignItemsCenter" key={item.controlId}>
              <span
                className={cx(
                  'widget controlname textPrimary Font13 WordBreak overflow_ellipsis Relative flex-shrink-0 Height36 LineHeight36',
                  {
                    isErr: cannotWrite,
                    isChild: !!sectionId,
                  },
                )}
              >
                <Icon icon={getIconByType(type)} className="Font14 textTertiary mRight15" />
                <span title={fieldLabel}>{fieldLabel}</span>
                {cannotWrite && (
                  <Tooltip
                    trigger="click"
                    color="var(--color-error)"
                    placement="bottomRight"
                    align={{ offset: [14, 0] }}
                    title={_l('该字段不支持自定义填写')}
                  >
                    <Icon icon="error_outline" className="Font14 Red mRight15 iconErr" />
                  </Tooltip>
                )}
              </span>
              {!isOnlyRead(type) && (
                <Tooltip
                  trigger="hover"
                  color="var(--color-error)"
                  placement="top"
                  title={
                    selectedAttribute?.disabled
                      ? cannotWrite
                        ? _l('该字段不支持自定义填写')
                        : _l('该字段不支持必填')
                      : undefined
                  }
                >
                  <Select
                    className="actionListBox flex-shrink-0"
                    value={item.type}
                    status={selectedAttribute?.disabled ? 'error' : undefined}
                    labelRender={({ label }) =>
                      selectedAttribute?.disabled ? (
                        <Flex align="center" gap={4} className="Red">
                          <span>{selectedAttribute.label}</span>
                          <Icon icon="error_outline" className="Font14" />
                        </Flex>
                      ) : (
                        selectedAttribute?.label || label
                      )
                    }
                    options={attributeOptions.filter(option => !option.disabled)}
                    onChange={value => {
                      if (type === 43 && value === 3) return;
                      onChange(
                        visibleWriteControls.map((writeControl, controlIndex) =>
                          controlIndex === index ? { ...writeControl, type: value } : writeControl,
                        ),
                      );
                    }}
                  />
                </Tooltip>
              )}
              <span className="Width250 InlineBlock valueDef">
                <ControlDefaultValue
                  item={item}
                  index={index}
                  writeControls={visibleWriteControls}
                  control={control}
                  currentSheetInfo={currentSheetInfo}
                  writeObject={writeObject}
                  onChange={onChange}
                />
              </span>
              <Icon
                icon="hr_delete"
                className="Font18 editAppointFilters Hand textTertiary mLeft8"
                onClick={() => onDelete(item)}
              />
            </div>
          );
        })}
      </div>
    </AppointFieldsWrap>
  );
}
