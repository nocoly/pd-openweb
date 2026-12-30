import React, { Fragment, useEffect, useState } from 'react';
import _ from 'lodash';
import { Checkbox, Select, Tooltip } from 'ming-ui/antd-components';
import { getAdvanceSetting, handleAdvancedSettingChange } from 'src/utils/domain/control/advancedSetting';
import { SettingItem } from '../../../styled';

export default function SubListOperate(props) {
  const { data, onChange, capabilities, getCheckboxStatus, batchMode, batchRelationOptions } = props;
  const { advancedSetting = {}, relationControls = [], controlId } = data;
  const { allowadd = '1', allowsingle, allowimport = '1', allowcopy = '1' } = advancedSetting;
  const batchcids = getAdvanceSetting(data, 'batchcids') || [];
  const [visible, setVisible] = useState(batchcids.length > 0);
  const has = capability => !capabilities || capabilities.includes(capability);
  const getState = (capability, isChecked) =>
    getCheckboxStatus ? getCheckboxStatus(capability, isChecked) : { checked: isChecked(data), indeterminate: false };
  const states = {
    allowAdd: getState('subListAllowAdd', control => _.get(control, 'advancedSetting.allowadd', '1') === '1'),
    allowSingle: getState('subListAllowSingle', control => _.get(control, 'advancedSetting.allowsingle') === '1'),
    batchRelate: getState('subListBatchRelate', control => {
      const value = getAdvanceSetting(control, 'batchcids') || [];
      return value.length > 0;
    }),
    allowImport: getState('subListAllowImport', control => _.get(control, 'advancedSetting.allowimport', '1') === '1'),
    allowCopy: getState('subListAllowCopy', control => _.get(control, 'advancedSetting.allowcopy', '1') === '1'),
    allowEdit: getState('subListAllowEdit', control => _.get(control, 'advancedSetting.allowedit', '1') === '1'),
    allowDelete: getState('subListAllowDelete', control => _.get(control, 'advancedSetting.allowcancel', '1') === '1'),
    allowOpen: getState('subListAllowOpen', control => _.get(control, 'advancedSetting.allowlink', '1') === '1'),
    allowBatch: getState('subListAllowBatch', control => _.get(control, 'advancedSetting.allowbatch', '1') === '1'),
    allowExport: getState('subListAllowExport', control => _.get(control, 'advancedSetting.allowexport', '1') === '1'),
  };
  const handleCheckboxChange = (capability, checked, getData) =>
    onChange(getData(checked), capability, getCheckboxStatus ? { sourceData: getData(!checked) } : undefined);

  const worksheetControls =
    batchRelationOptions ||
    relationControls
      .filter(item => item.type === 29)
      .map(({ controlId: value, controlName: label }) => ({ value, label }));

  useEffect(() => {
    setVisible(batchcids.length > 0);
  }, [controlId]);

  useEffect(() => {
    // 反向清空
    if (batchMode) return;
    if (allowsingle !== '1' && !batchcids.length && allowimport !== '1' && allowcopy !== '1' && allowadd === '1') {
      onChange(handleAdvancedSettingChange(data, { allowadd: '0' }));
    }
  }, [allowsingle, batchcids, allowimport, allowcopy, batchMode]);

  return (
    <Fragment>
      {has('subListAllowAdd') && (
        <div className="labelWrap">
          <Checkbox
            checked={states.allowAdd.checked}
            indeterminate={states.allowAdd.indeterminate}
            onChange={event => {
              const getData = checked =>
                handleAdvancedSettingChange(
                  data,
                  checked
                    ? {
                        allowadd: '1',
                        allowsingle: '1',
                      }
                    : {
                        allowadd: '0',
                        allowsingle: '0',
                        batchcids: JSON.stringify([]),
                        allowimport: '0',
                        allowcopy: '0',
                      },
                );
              handleCheckboxChange('subListAllowAdd', event.target.checked, getData);
              if (!event.target.checked) {
                setVisible(false);
              }
            }}
            size="small"
          >
            {_l('允许新增明细')}
          </Checkbox>
        </div>
      )}
      {allowadd === '1' && (
        <div className="pLeft24">
          {has('subListAllowSingle') && (
            <div className="labelWrap">
              <Checkbox
                checked={states.allowSingle.checked}
                indeterminate={states.allowSingle.indeterminate}
                onChange={event => {
                  handleCheckboxChange('subListAllowSingle', event.target.checked, checked =>
                    handleAdvancedSettingChange(data, { allowsingle: String(+checked) }),
                  );
                }}
                size="small"
              >
                {_l('单行新增')}
              </Checkbox>
            </div>
          )}
          {has('subListBatchRelate') && (
            <div className="labelWrap">
              <Checkbox
                checked={states.batchRelate.checked}
                indeterminate={states.batchRelate.indeterminate}
                onChange={event => {
                  const checked = event.target.checked;
                  setVisible(checked);
                  if (!checked || (batchMode && worksheetControls[0])) {
                    const defaultControlId = worksheetControls[0]?.value;
                    handleCheckboxChange('subListBatchRelate', checked, enabled =>
                      handleAdvancedSettingChange(data, {
                        batchcids: JSON.stringify(enabled && defaultControlId ? [defaultControlId] : []),
                      }),
                    );
                  }
                }}
                size="small"
              >
                {_l('选择关联记录字段新增')}
                <Tooltip
                  placement="bottom"
                  title={_l(
                    '如：在添加订单明细时需要先选择关联的产品。此时您可以设置为从产品字段添加明细。设置后，您可以直接一次选择多个产品，并为每个产品都添加一行订单明细',
                  )}
                >
                  <i className="icon-help textDisabled Font16 pointer"></i>
                </Tooltip>
              </Checkbox>
            </div>
          )}
          {has('subListBatchRelate') && visible && (
            <Select
              className="mTop10 w100"
              placeholder={_l('选择子表中的关联记录字段')}
              notFoundContent={_l('没有可选字段')}
              value={batchcids[0] || undefined}
              options={worksheetControls}
              onChange={value => {
                onChange(
                  handleAdvancedSettingChange(data, {
                    batchcids: JSON.stringify([value]),
                  }),
                  'subListBatchRelate',
                );
              }}
            />
          )}
          {has('subListAllowImport') && (
            <div className="labelWrap">
              <Checkbox
                checked={states.allowImport.checked}
                indeterminate={states.allowImport.indeterminate}
                onChange={event =>
                  handleCheckboxChange('subListAllowImport', event.target.checked, checked =>
                    handleAdvancedSettingChange(data, { allowimport: String(+checked) }),
                  )
                }
                size="small"
              >
                {_l('导入新增')}
              </Checkbox>
            </div>
          )}
          {has('subListAllowCopy') && (
            <div className="labelWrap">
              <Checkbox
                checked={states.allowCopy.checked}
                indeterminate={states.allowCopy.indeterminate}
                onChange={event =>
                  handleCheckboxChange('subListAllowCopy', event.target.checked, checked =>
                    handleAdvancedSettingChange(data, { allowcopy: String(+checked) }),
                  )
                }
                size="small"
              >
                {_l('复制')}
              </Checkbox>
            </div>
          )}
        </div>
      )}
      {has('subListAllowEdit') && (
        <div className="labelWrap">
          <Checkbox
            checked={states.allowEdit.checked}
            indeterminate={states.allowEdit.indeterminate}
            onChange={event =>
              handleCheckboxChange('subListAllowEdit', event.target.checked, checked =>
                handleAdvancedSettingChange(data, { allowedit: String(+checked) }),
              )
            }
            size="small"
          >
            {_l('可编辑已有明细')}
          </Checkbox>
        </div>
      )}
      {has('subListAllowDelete') && (
        <div className="labelWrap">
          <Checkbox
            checked={states.allowDelete.checked}
            indeterminate={states.allowDelete.indeterminate}
            onChange={event =>
              handleCheckboxChange('subListAllowDelete', event.target.checked, checked =>
                handleAdvancedSettingChange(data, { allowcancel: String(+checked) }),
              )
            }
            size="small"
          >
            {_l('可删除已有明细')}
          </Checkbox>
        </div>
      )}
      {(has('subListAllowOpen') || has('subListAllowBatch') || has('subListAllowExport')) && (
        <SettingItem>
          <div className=" settingItemTitle">{_l('其他')}</div>
          {has('subListAllowOpen') && (
            <div className="labelWrap">
              <Checkbox
                checked={states.allowOpen.checked}
                indeterminate={states.allowOpen.indeterminate}
                onChange={event =>
                  handleCheckboxChange('subListAllowOpen', event.target.checked, checked =>
                    handleAdvancedSettingChange(data, { allowlink: String(+checked) }),
                  )
                }
                size="small"
              >
                {_l('允许弹层打开')}
              </Checkbox>
            </div>
          )}
          {has('subListAllowBatch') && (
            <div className="labelWrap">
              <Checkbox
                checked={states.allowBatch.checked}
                indeterminate={states.allowBatch.indeterminate}
                onChange={event =>
                  handleCheckboxChange('subListAllowBatch', event.target.checked, checked =>
                    handleAdvancedSettingChange(data, { allowbatch: String(+checked) }),
                  )
                }
                size="small"
              >
                {_l('允许批量操作')}
              </Checkbox>
            </div>
          )}
          {has('subListAllowExport') && (
            <div className="labelWrap">
              <Checkbox
                checked={states.allowExport.checked}
                indeterminate={states.allowExport.indeterminate}
                onChange={event =>
                  handleCheckboxChange('subListAllowExport', event.target.checked, checked =>
                    handleAdvancedSettingChange(data, { allowexport: String(+checked) }),
                  )
                }
                size="small"
              >
                {_l('允许导出')}
              </Checkbox>
            </div>
          )}
        </SettingItem>
      )}
    </Fragment>
  );
}
