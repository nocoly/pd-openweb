import React, { Fragment, useEffect, useRef } from 'react';
import _ from 'lodash';
import { Checkbox, Tooltip } from 'ming-ui/antd-components';
import { handleAdvancedSettingChange } from 'src/utils/domain/control/advancedSetting';
import { updateConfig } from 'src/utils/domain/control/editorSetting';
import { SettingItem } from '../../../styled';
import { getBatchCheckboxStatus } from '../../batch';
import SheetDealDataType from '../SheetDealDataType';

const getScanCodeConfig = () => [
  {
    text: _l('允许扫描条形码'),
    value: '1',
  },
  {
    text: _l('允许扫描二维码'),
    value: '2',
  },
];

export default ({ data, onChange, batchActive = [], batchMode }) => {
  let { strDefault, advancedSetting = {} } = data;
  strDefault = strDefault || '00';
  const { scantype, dismanual = 0, getinput, getsave } = advancedSetting;
  const [disableAlbum] = strDefault.split('');
  const scanCodeConfig = getScanCodeConfig();
  const scanEnabledStatus = getBatchCheckboxStatus({
    data,
    batchActive,
    batchMode,
    isChecked: control => _.includes(['0', '1', '2'], _.get(control, 'advancedSetting.scantype')),
  });
  const dismanualStatus = getBatchCheckboxStatus({
    data,
    batchActive,
    batchMode,
    isChecked: control => _.get(control, 'advancedSetting.dismanual') === '1',
  });
  const disableAlbumStatus = getBatchCheckboxStatus({
    data,
    batchActive,
    batchMode,
    isChecked: control => (control.strDefault || '00')[0] === '1',
  });
  const normalizedControlId = useRef();
  const hasNormalizedControl = useRef(false);

  useEffect(() => {
    if (batchMode) return;
    if (hasNormalizedControl.current && normalizedControlId.current === data.controlId) return;

    hasNormalizedControl.current = true;
    normalizedControlId.current = data.controlId;

    if (!_.includes(['0', '1', '2'], scantype)) {
      onChange({
        ...(dismanual || getinput || getsave
          ? handleAdvancedSettingChange(data, { dismanual: '0', getinput: '0', getsave: '0' })
          : {}),
        ...(data.strDefault ? { strDefault: updateConfig({ config: strDefault, value: 0, index: 0 }) } : {}),
      });
    }
  }, [batchMode, data, dismanual, getinput, getsave, onChange, scantype, strDefault]);

  return (
    <Fragment>
      <SettingItem>
        <div className="settingItemTitle">
          {_l('移动端输入')}
          <Tooltip
            placement="bottom"
            title={_l('通过启用设备摄像头实现扫码输入。仅移动app中扫码支持区分条形码、二维码，其他平台扫码不做区分。')}
          >
            <i className="icon-help textTertiary Font16 pointer"></i>
          </Tooltip>
        </div>
        {scanCodeConfig.map(i => {
          const status = getBatchCheckboxStatus({
            data,
            batchActive,
            batchMode,
            isChecked: control => _.includes(['0', i.value], _.get(control, 'advancedSetting.scantype')),
          });
          return (
            <div className="labelWrap" key={i.value}>
              <Checkbox
                checked={batchMode ? status.checked : _.includes(['0', i.value], scantype)}
                indeterminate={status.indeterminate}
                onChange={event => {
                  const checked = !event.target.checked;
                  let newScanType;
                  const filterValue = _.get(
                    _.find(scanCodeConfig, o => o.value !== i.value),
                    'value',
                  );

                  if (checked) {
                    newScanType = scantype === '0' ? filterValue : '';
                  } else {
                    newScanType = scantype ? '0' : i.value;
                  }

                  onChange(
                    {
                      ...handleAdvancedSettingChange(data, {
                        scantype: newScanType,
                      }),
                      strDefault: updateConfig({
                        config: strDefault,
                        value: +!checked,
                        index: 1,
                      }),
                    },
                    {
                      sourceData: {
                        ...handleAdvancedSettingChange(data, {
                          scantype: event.target.checked ? filterValue : i.value,
                        }),
                        strDefault: updateConfig({
                          config: strDefault,
                          value: +checked,
                          index: 1,
                        }),
                      },
                      batchPatch: {
                        type: 'enumFlags',
                        key: `scanType:${i.value}`,
                        path: ['advancedSetting', 'scantype'],
                        flag: i.value === '1' ? 'first' : 'second',
                        values: { none: '', first: '1', second: '2', both: '0' },
                        checked: event.target.checked,
                      },
                    },
                  );
                }}
                size="small"
              >
                {i.text}
              </Checkbox>
            </div>
          );
        })}
      </SettingItem>
      {scanEnabledStatus.checked && (
        <SettingItem>
          <div className="settingItemTitle" style={{ fontWeight: 'normal' }}>
            {_l('选项')}
          </div>
          <div className="labelWrap">
            <Checkbox
              checked={batchMode ? dismanualStatus.checked : dismanual === '1'}
              indeterminate={dismanualStatus.indeterminate}
              onChange={event =>
                onChange(
                  handleAdvancedSettingChange(data, {
                    dismanual: String(+event.target.checked),
                  }),
                  {
                    sourceData: handleAdvancedSettingChange(data, {
                      dismanual: String(+!event.target.checked),
                    }),
                  },
                )
              }
              size="small"
            >
              {_l('禁止手动输入')}
            </Checkbox>
          </div>
          <div className="labelWrap">
            <Checkbox
              checked={batchMode ? disableAlbumStatus.checked : disableAlbum === '1'}
              indeterminate={disableAlbumStatus.indeterminate}
              onChange={event =>
                onChange(
                  {
                    strDefault: updateConfig({
                      config: strDefault,
                      value: +event.target.checked,
                      index: 0,
                    }),
                  },
                  {
                    sourceData: {
                      ...data,
                      strDefault: updateConfig({
                        config: strDefault,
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
          <SheetDealDataType data={data} batchActive={batchActive} batchMode={batchMode} onChange={onChange} />
        </SettingItem>
      )}
    </Fragment>
  );
};
