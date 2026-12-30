import React from 'react';
import { Checkbox } from 'ming-ui/antd-components';
import { updateConfig } from 'src/utils/domain/control/editorSetting';
import { getBatchCheckboxStatus } from '../../batch';

// 移动端设置
export default function WidgetOcr({ data, onChange, batchActive = [], batchMode }) {
  const { strDefault } = data;
  const [disableAlbum] = (strDefault || '00').split('');
  const status = getBatchCheckboxStatus({
    data,
    batchActive,
    batchMode,
    isChecked: control => (control.strDefault || '00')[0] === '1',
  });

  return (
    <div className="labelWrap">
      <Checkbox
        checked={batchMode ? status.checked : disableAlbum === '1'}
        indeterminate={status.indeterminate}
        onChange={event =>
          onChange(
            {
              strDefault: updateConfig({
                config: strDefault || '00',
                value: +event.target.checked,
                index: 0,
              }),
            },
            {
              sourceData: {
                ...data,
                strDefault: updateConfig({
                  config: strDefault || '00',
                  value: +!event.target.checked,
                  index: 0,
                }),
              },
            },
          )
        }
        size="small"
      >
        {_l('禁用相册')}
      </Checkbox>
    </div>
  );
}
