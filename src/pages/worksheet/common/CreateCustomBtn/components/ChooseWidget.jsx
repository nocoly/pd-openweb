import React from 'react';
import styled from 'styled-components';
import { canNotForCustomWrite, getFormatCustomWriteData } from 'src/pages/worksheet/common/CreateCustomBtn/utils.js';
import SortColumns from 'src/pages/worksheet/components/SortColumns';
import { ALL_SYS } from 'src/utils/domain/control/widget';

const ChooseWidgetWrap = styled.div`
  width: 300px;

  .sortColumnWrap {
    margin-top: 2px !important;
    padding: 6px 0;
    border-radius: 3px;
  }

  .columnCheckList {
    max-height: 360px !important;
  }

  .quickOperate {
    gap: 8px;
    padding-inline-end: 12px;
  }
`;

export default function ChooseWidget(props) {
  const isControlSelectable = control =>
    props.controlFilter ? props.controlFilter(control) : !canNotForCustomWrite(control);
  const { writeObject, relationControls = [], widgetList = [], writeControls = [], onChange } = props;
  const controls = (writeObject !== 1 ? relationControls : widgetList).filter(
    control => isControlSelectable(control) && !ALL_SYS.includes(control.controlId),
  );

  const getSelectedControlIds = () => {
    const selectedControlIds = writeControls.map(control => control.controlId);
    const selectedSectionIds = controls
      .filter(control => control.type === 52)
      .filter(section => {
        const childControlIds = controls
          .filter(control => control.sectionId === section.controlId)
          .map(control => control.controlId);
        return childControlIds.length && childControlIds.every(controlId => selectedControlIds.includes(controlId));
      })
      .map(section => section.controlId);

    return selectedControlIds.concat(selectedSectionIds);
  };

  const handleChange = ({ newShowControls = [] }) => {
    const nextWriteControls = newShowControls
      .map(controlId => {
        const configuredControl = writeControls.find(control => control.controlId === controlId);
        if (configuredControl) return configuredControl;

        const control = controls.find(item => item.controlId === controlId);
        return control && control.type !== 52 ? getFormatCustomWriteData(control) : undefined;
      })
      .filter(Boolean);

    onChange(nextWriteControls);
  };

  return (
    <ChooseWidgetWrap>
      <SortColumns
        layout={2}
        placeholder={_l('搜索字段')}
        columnTexts={{ selectAll: _l('全选'), clearAll: _l('清空'), empty: _l('暂无可选字段') }}
        noShowCount
        noempty={false}
        dragable={false}
        columns={controls}
        showControls={getSelectedControlIds()}
        onChange={handleChange}
      />
    </ChooseWidgetWrap>
  );
}
