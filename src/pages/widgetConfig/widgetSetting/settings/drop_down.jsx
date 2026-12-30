import React, { Fragment } from 'react';
import _ from 'lodash';
import { Select } from 'ming-ui/antd-components';
import { getAdvanceSetting, handleAdvancedSettingChange } from 'src/utils/domain/control/advancedSetting';
import { SettingItem } from '../../styled';
import SelectOptions from '../components/OptionList/SelectOptions';

const OPTIONS_DISPLAY = [
  {
    value: '0',
    label: _l('下拉菜单'),
    type: 11,
  },
  {
    value: '1',
    label: _l('平铺'),
    type: 9,
  },
  {
    value: '2',
    label: _l('进度'),
    type: 11,
  },
];

const MULTI_SELECT_DISPLAY = [
  {
    value: '0',
    label: _l('横向'),
  },
  {
    value: '1',
    label: _l('纵向'),
  },
];

export default function DropdownCom({ data, onChange, globalSheetInfo, fromPortal, fromExcel, capabilities }) {
  const { showtype = '0', direction, otherrequired = '0', readonlyshowall } = getAdvanceSetting(data);
  const FILTER_OPTIONS_DISPLAY = fromPortal ? OPTIONS_DISPLAY.filter(i => i.value !== '2') : OPTIONS_DISPLAY;
  const has = capability => !capabilities || capabilities.includes(capability);
  return (
    <Fragment>
      {has('optionShowType') && (
        <SettingItem>
          <div className="settingItemTitle">{_l('显示方式')}</div>
          <div className="labelWrap">
            <Select
              className="w100"
              options={FILTER_OPTIONS_DISPLAY}
              value={showtype}
              onChange={value => {
                onChange(
                  {
                    ...handleAdvancedSettingChange(data, {
                      showtype: value,
                      otherrequired: value === '2' ? '0' : otherrequired,
                      readonlyshowall: value === '1' ? readonlyshowall : '',
                    }),
                    type: _.get(
                      _.find(OPTIONS_DISPLAY, i => i.value === value),
                      'type',
                    ),
                    ...(value === '1' && _.isUndefined(direction) ? { size: 12 } : {}),
                    // 进度清除其他选项
                    ...(value === '2' ? { options: (data.options || []).filter(i => i.key !== 'other') } : {}),
                  },
                  'optionShowType',
                );
              }}
            />
          </div>
        </SettingItem>
      )}
      {has('optionMobileDirection') && showtype === '2' && (
        <SettingItem>
          <div className="settingItemTitle">{_l('移动端显示')}</div>
          <Select
            className="w100"
            value={direction || '0'}
            options={MULTI_SELECT_DISPLAY}
            onChange={value => onChange(handleAdvancedSettingChange(data, { direction: value }))}
          />
        </SettingItem>
      )}
      {!capabilities && !fromExcel && (
        <SelectOptions data={data} globalSheetInfo={globalSheetInfo} onChange={onChange} fromPortal={fromPortal} />
      )}
    </Fragment>
  );
}
