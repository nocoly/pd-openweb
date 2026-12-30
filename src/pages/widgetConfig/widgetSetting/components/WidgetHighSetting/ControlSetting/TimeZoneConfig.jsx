import React from 'react';
import _ from 'lodash';
import { Checkbox, Tooltip } from 'ming-ui/antd-components';
import { getAdvanceSetting, handleAdvancedSettingChange } from 'src/utils/domain/control/advancedSetting';
import { SYSTEM_DATE_CONTROL } from 'src/utils/domain/control/widget';

function isDateTimeControl(control) {
  if (!control) return false;

  const { type, enumDefault, enumDefault2, unit, sourceControl, sourceControlType, strDefault } = control;

  if (type === 30) {
    return (strDefault || '')[0] !== '1' && isDateTimeControl(sourceControl || { type: sourceControlType });
  }

  if (type === 29 && enumDefault === 1) return isDateTimeControl(sourceControl);

  return (
    type === 16 ||
    (type === 37 && enumDefault2 === 16 && [2, 3].includes(enumDefault)) ||
    (type === 38 && enumDefault === 2 && unit === '1') ||
    (type === 53 && enumDefault2 === 16)
  );
}

export default function TimeZoneConfig({ data, onChange, allControls, capabilities }) {
  const isConcatenate = data.type === 32;
  const settingKey = isConcatenate ? 'usetimezone' : 'timezonetype';

  if (capabilities && !capabilities.includes(settingKey)) return null;

  if (isConcatenate) {
    const references = typeof data.dataSource === 'string' ? data.dataSource.match(/\$[^$]+\$/g) || [] : [];
    const hasDateTimeReference = control => references.includes(`$${control.controlId}$`) && isDateTimeControl(control);

    if (!_.some(allControls, hasDateTimeReference) && !SYSTEM_DATE_CONTROL.some(hasDateTimeReference)) return null;
  } else if (!isDateTimeControl(data)) {
    return null;
  }

  const controlName = isConcatenate ? _l('文本组合') : data.type === 37 ? _l('汇总') : _l('公式');

  return (
    <div className="labelWrap">
      <Checkbox
        size="small"
        checked={getAdvanceSetting(data)[settingKey] === '1'}
        onChange={event => {
          const value = event.target.checked ? '1' : '0';

          onChange(
            handleAdvancedSettingChange(
              data,
              isConcatenate ? { usetimezone: value } : { timezonetype: value, showtimezone: value },
            ),
          );
        }}
      >
        <span>{_l('按应用时区显示')}</span>
        <Tooltip
          placement="bottom"
          title={_l('勾选后，当%0含时间相关字段时，对应的时间将按照应用时区显示。', controlName)}
        >
          <i className="icon icon-help textTertiary Font16" />
        </Tooltip>
      </Checkbox>
    </div>
  );
}
