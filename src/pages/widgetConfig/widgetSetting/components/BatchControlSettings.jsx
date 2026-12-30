import React from 'react';
import _ from 'lodash';
import { getBatchCheckboxStatus, getCommonBatchSettingCapabilities } from '../batch';
import WidgetBase from './WidgetBase';
import ControlSetting from './WidgetHighSetting/ControlSetting';
import WidgetOperate from './WidgetOperate';
import SubListStyle from './WidgetStyle/SubListStyle';

export default function BatchControlSettings(props) {
  const { data = {}, batchActive = [], onChange, section } = props;
  const capabilities = getCommonBatchSettingCapabilities(batchActive, section);
  const subListRelationOptions = (data.relationControls || [])
    .filter(control => control.type === 29)
    .filter(control =>
      batchActive.every(item => (item.relationControls || []).some(current => current.controlId === control.controlId)),
    )
    .map(control => ({ value: control.controlId, label: control.controlName }));
  const relationViewLists = batchActive.map(
    item => _.get(window.subListSheetConfig || {}, [item.controlId, 'views']) || [],
  );
  const relationViewOptions = (relationViewLists[0] || [])
    .filter(view => relationViewLists.every(items => items.some(item => item.viewId === view.viewId)))
    .map(view => ({ value: view.viewId, label: view.name }));
  const emitChange = (capability, nextData, changeMeta) => onChange(nextData, capability, changeMeta);
  const getCheckboxStatus = (capability, isChecked) =>
    getBatchCheckboxStatus({ data, batchActive, batchMode: true, isChecked });
  const sharedProps = {
    ...props,
    data,
    batchMode: true,
    capabilities,
    getCheckboxStatus,
  };

  // 批量层只提供能力交集和半选状态；配置内容、顺序和交互均由单字段现有组件负责。
  if (section === 'base') {
    return (
      <WidgetBase
        {...sharedProps}
        onChange={(nextData, capability, changeMeta) => emitChange(capability || capabilities[0], nextData, changeMeta)}
      />
    );
  }

  if (section === 'option') {
    return (
      <WidgetOperate
        {...sharedProps}
        batchRelationOptions={subListRelationOptions}
        batchViewOptions={relationViewOptions}
        onChange={(nextData, capability, changeMeta) => emitChange(capability, nextData, changeMeta)}
      />
    );
  }

  if (section === 'highsetting') {
    return (
      <ControlSetting
        {...sharedProps}
        onChange={(nextData, capability, changeMeta) => emitChange(capability, nextData, changeMeta)}
      />
    );
  }

  if (section === 'table') {
    return (
      <SubListStyle
        {...sharedProps}
        onChange={(nextData, capability, changeMeta) => emitChange(capability, nextData, changeMeta)}
      />
    );
  }

  return null;
}
