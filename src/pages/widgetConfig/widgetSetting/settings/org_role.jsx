import React, { Fragment } from 'react';
import { Radio } from 'ming-ui/antd-components';
import { SettingItem } from '../../styled';
import RoleConfig from '../components/WidgetHighSetting/ControlSetting/RoleConfig';
import WidgetUserPermission from '../components/WidgetUserPermission';

const DISPLAY_OPTIONS = [
  {
    text: _l('单选'),
    value: 0,
  },
  {
    text: _l('多选'),
    value: 1,
  },
];

export default function OrgRole(props) {
  const { from, data, onChange, capabilities } = props;
  const { enumDefault } = data;
  const has = capability => !capabilities || capabilities.includes(capability);

  return (
    <Fragment>
      {has('peopleSelectType') && (
        <SettingItem>
          <div className="settingItemTitle">{_l('选择方式')}</div>
          <Radio.Group
            size="middle"
            value={enumDefault}
            options={(DISPLAY_OPTIONS || []).map(({ text, ...option }) => ({ ...option, label: text }))}
            onChange={event =>
              onChange(
                {
                  enumDefault: event.target.value,
                  unique: false,
                },
                'peopleSelectType',
              )
            }
          />
        </SettingItem>
      )}
      {!capabilities && <RoleConfig {...props} />}
      {has('userPermission') && from !== 'subList' && (
        <WidgetUserPermission {...props} onChange={nextData => onChange(nextData, 'userPermission')} />
      )}
    </Fragment>
  );
}
