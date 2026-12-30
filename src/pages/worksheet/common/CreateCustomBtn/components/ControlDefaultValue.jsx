import React from 'react';
import _, { isArray } from 'lodash';
import { DEF_R_TYPES, DEF_TYPES } from '../config';
import Input from './Inputs';

export default function ControlDefaultValue({
  item,
  index,
  writeControls,
  control,
  sheetInfo,
  currentSheetInfo,
  writeObject,
  staticOnly = false,
  onChange,
}) {
  if (!DEF_TYPES.concat(DEF_R_TYPES).includes(control.type)) return null;

  const targetSheetInfo = sheetInfo || currentSheetInfo;
  let advancedSetting = { ..._.omit(control.advancedSetting, ['dynamicsrc', 'defaultfunc']), defaulttype: '' };

  if (control.type === 34 && item.defsource) {
    advancedSetting = { ...advancedSetting, defaulttype: '0' };
  }

  const getDefsource = () => {
    if (!item.defsource || ![9, 10, 11].includes(control.type)) return item.defsource;

    const defsource = safeParse(item.defsource, 'array');
    const list = safeParse(_.get(defsource, `[0].staticValue`));

    if (!list || !isArray(list)) {
      return JSON.stringify([{ ...defsource[0], staticValue: '' }]);
    }

    return JSON.stringify(list.map(value => ({ ...defsource[0], staticValue: value })));
  };

  return (
    <div className="inputDef Relative">
      <Input
        item={item}
        staticOnly={staticOnly}
        data={{
          ...control,
          advancedSetting: {
            ...advancedSetting,
            defsource: getDefsource(),
          },
        }}
        writeObject={staticOnly ? 1 : writeObject}
        allControls={_.get(targetSheetInfo, ['template', 'controls']) || []}
        emptyTip={_l('单条执行时，空值会清空字段；批量执行时，空值表示不更新该字段。')}
        onChange={data => {
          let { defsource } = data.advancedSetting || {};

          if ([9, 10, 11].includes(data.type)) {
            const dataDefsource = safeParse(defsource, 'array');
            defsource = JSON.stringify([
              {
                ...dataDefsource[0],
                staticValue: JSON.stringify(dataDefsource.map(value => value.staticValue)),
              },
            ]);
          }

          onChange(
            writeControls.map((writeControl, controlIndex) =>
              controlIndex === index ? { ...writeControl, defsource } : writeControl,
            ),
          );
        }}
        titleControl={(control.relationControls || []).find(item => item.attribute === 1)}
        globalSheetInfo={_.pick(targetSheetInfo, ['appId', 'groupId', 'name', 'worksheetId', 'projectId'])}
      />
    </div>
  );
}
