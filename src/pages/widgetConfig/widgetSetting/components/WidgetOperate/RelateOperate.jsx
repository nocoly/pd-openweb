import React, { Fragment, useState } from 'react';
import { useSetState } from 'react-use';
import cx from 'classnames';
import { isEmpty } from 'lodash';
import _ from 'lodash';
import { Checkbox, Modal, Select, Tooltip } from 'ming-ui/antd-components';
import { withOpeners } from 'ming-ui/hooks/useFunctionWrapComponent';
import FilterItemTexts from 'src/pages/widgetConfig/widgetSetting/components/FilterData/FilterItemTexts';
import { getAdvanceSetting, handleAdvancedSettingChange } from 'src/utils/domain/control/advancedSetting';
import { formatViewToDropdown } from 'src/utils/domain/control/filters';
import { permitList } from 'src/utils/domain/control/formEnum';
import { SYSTEM_CONTROL } from 'src/utils/domain/control/widget';
import { isOpenPermit } from 'src/utils/domain/permission/worksheet';
import { SettingItem, SheetViewWrap } from '../../../styled';
import { useSelectConfig } from '../relateSheet/selectConfig';

const SELECT_FIELD_NAMES = { label: 'text', value: 'value' };
const SEARCH_RANGE_OPTIONS = [
  { label: _l('全部'), value: '1' },
  { label: _l('有查看权限的'), value: '0' },
];

const BATCH_OPTIONS = [
  {
    text: _l('导出'),
    key: 'batchexport',
    disabledKey: 'allowexport',
  },
  {
    text: _l('取消关联'),
    key: 'batchcancel',
    disabledKey: 'allowcancel',
  },
  {
    text: _l('删除'),
    key: 'batchdelete',
    disabledKey: 'allowdelete',
  },
  {
    text: _l('编辑'),
    key: 'batchedit',
  },
];

const BATCH_OPTIONS_RELATE_VIEW = [
  {
    text: _l('打印'),
    key: 'batchprint',
  },
  {
    text: _l('执行自定义动作'),
    key: 'batchbtn',
  },
];

function OperateDialog(props) {
  const { data, onClose, onOk, isRelateView } = props;
  const { batchcancel, batchdelete, batchedit = '1', batchexport, batchbtn, batchprint } = getAdvanceSetting(data);

  const [batchInfo, setBatchInfo] = useSetState({
    batchcancel,
    batchdelete,
    batchedit,
    batchexport,
    batchbtn,
    batchprint,
  });

  return (
    <Modal
      width={480}
      open
      title={_l('批量操作设置')}
      mask={{ closable: true }}
      keyboard
      onCancel={onClose}
      onOk={() => onOk(batchInfo)}
    >
      <div className="flexColumn pTop8">
        {BATCH_OPTIONS.map(item => {
          const defaultValue = getAdvanceSetting(data)[item.disabledKey] || '1';
          return (
            <div key={item.key} className="labelWrap mBottom10 ">
              <Checkbox
                {...(item.disabledKey ? { disabled: getAdvanceSetting(data, [item.disabledKey]) === 0 } : {})}
                checked={(batchInfo[item.key] || defaultValue) === '1'}
                onChange={event =>
                  setBatchInfo({
                    [item.key]: String(+event.target.checked),
                  })
                }
                size="small"
              >
                <span className="textPrimary">{item.text}</span>
              </Checkbox>
            </div>
          );
        })}
        {BATCH_OPTIONS_RELATE_VIEW.map(item => {
          return (
            <div key={item.key} className="labelWrap mBottom10 flexCenter">
              <Checkbox
                disabled={!isRelateView}
                checked={batchInfo[item.key] === '1'}
                onChange={event =>
                  setBatchInfo({
                    [item.key]: String(+event.target.checked),
                  })
                }
                size="small"
              >
                <span className="textPrimary">{item.text}</span>
              </Checkbox>
              {!isRelateView && (
                <span style={{ color: 'var(--color-warning-border)' }}>（{_l('未设置关联视图')}）</span>
              )}
            </div>
          );
        })}
      </div>
    </Modal>
  );
}

// 高级设置
function RelateOperate(props) {
  const {
    data,
    allControls,
    globalSheetControls,
    onChange,
    globalSheetInfo = {},
    openSelectConfig,
    capabilities,
    getCheckboxStatus,
    batchMode,
    batchViewOptions,
  } = props;
  const [visible, setVisible] = useState(false);
  const { enumDefault, enumDefault2 = 1, controlId, viewId } = data;

  let {
    showtype = String(enumDefault),
    allowlink,
    openview = '',
    searchrange = '1',
    allowbatch = '0',
    batchexport,
    batchdelete,
    batchcancel,
    allowimport = '0',
  } = getAdvanceSetting(data);
  const filters = getAdvanceSetting(data, 'filters') || [];
  const { loading = true, views = [], controls = [] } = window.subListSheetConfig[controlId] || {};
  const selectedViewIsDeleted = !loading && viewId && !_.find(views, sheet => sheet.viewId === viewId);
  const selectedOpenViewIsDelete = !loading && openview && !_.find(views, sheet => sheet.viewId === openview);
  const isRelateView = Boolean(data.viewId) && !selectedViewIsDeleted;
  const isList = enumDefault === 2 && _.includes(['2', '5', '6'], showtype);
  // 导入权限
  const excelImportSwitch = isOpenPermit(permitList.importSwitch, globalSheetInfo.switches, globalSheetInfo.viewId);
  const has = capability => !capabilities || capabilities.includes(capability);
  const getState = (capability, isChecked) =>
    getCheckboxStatus ? getCheckboxStatus(capability, isChecked) : { checked: isChecked(data), indeterminate: false };
  const allowSelectState = getState('relateAllowSelect', control => _.includes([0, 1], control.enumDefault2 ?? 1));
  const allowAddState = getState('relateAllowAdd', control => _.includes([0, 10], control.enumDefault2));
  const allowImportState = getState(
    'relateAllowImport',
    control => _.get(control, 'advancedSetting.allowimport') === '1',
  );
  const allowCancelState = getState(
    'relateAllowCancel',
    control => _.get(control, 'advancedSetting.allowcancel', '1') !== '0',
  );
  const allowDeleteState = getState(
    'relateAllowDelete',
    control => _.get(control, 'advancedSetting.allowdelete', '1') !== '0',
  );
  const allowOpenState = getState('relateAllowOpen', control =>
    Boolean(Number(_.get(control, 'advancedSetting.allowlink'))),
  );
  const allowExportState = getState(
    'relateAllowExport',
    control => _.get(control, 'advancedSetting.allowexport', '1') === '1',
  );
  const allowBatchState = getState('relateAllowBatch', control => _.get(control, 'advancedSetting.allowbatch') === '1');
  const showQuickState = getState(
    'relateShowQuick',
    control => _.get(control, 'advancedSetting.showquick', '1') === '1',
  );
  const handleCheckboxChange = (capability, checked, getData) =>
    onChange(getData(checked), capability, getCheckboxStatus ? { sourceData: getData(!checked) } : undefined);

  return (
    <Fragment>
      {has('relateAllowSelect') && (
        <div className="labelWrap labelBetween">
          <Checkbox
            className="allowSelectRecords textPrimary"
            disabled={_.includes([0, 1], enumDefault2) && showtype === '3'} // 下拉框不能取消勾选
            checked={allowSelectState.checked}
            indeterminate={allowSelectState.indeterminate}
            onChange={event => {
              // enumDefault2使用两位数代表两个字段的布尔值 所以此处有恶心判断
              if (!event.target.checked) {
                onChange(
                  {
                    ...handleAdvancedSettingChange(data, {
                      searchrange: '',
                      filters: '',
                    }),
                    enumDefault2: enumDefault2 === 0 ? 10 : 11,
                  },
                  'relateAllowSelect',
                  {
                    batchPatch: {
                      type: 'relationAction',
                      key: 'relationAction:select',
                      path: ['enumDefault2'],
                      action: 'select',
                      checked: false,
                    },
                  },
                );
              } else {
                onChange(
                  {
                    ...handleAdvancedSettingChange(data, {
                      searchrange: '1',
                    }),
                    enumDefault2: enumDefault2 === 10 ? 0 : 1,
                  },
                  'relateAllowSelect',
                  {
                    batchPatch: {
                      type: 'relationAction',
                      key: 'relationAction:select',
                      path: ['enumDefault2'],
                      action: 'select',
                      checked: true,
                    },
                  },
                );
              }
            }}
            size="small"
          >
            {_l('允许选择已有记录')}
          </Checkbox>
        </div>
      )}
      {has('relateSearchRange') && _.includes([0, 1], enumDefault2) && (
        <Fragment>
          {!isEmpty(filters) && (
            <FilterItemTexts
              {...props}
              filters={filters}
              globalSheetControls={globalSheetControls}
              loading={loading}
              controls={controls}
              allControls={allControls.concat(SYSTEM_CONTROL.filter(c => _.includes(['caid', 'ownerid'], c.controlId)))}
              editFn={() => openSelectConfig(props)}
            />
          )}
          <Select
            className={cx('w100', { mTop10: isEmpty(filters) })}
            options={SEARCH_RANGE_OPTIONS}
            value={searchrange}
            onChange={value => {
              onChange(
                handleAdvancedSettingChange(data, {
                  searchrange: value,
                }),
                'relateSearchRange',
              );
            }}
          />
        </Fragment>
      )}

      {has('relateAllowAdd') && (
        <div className="labelWrap">
          <Checkbox
            className="allowSelectRecords "
            checked={allowAddState.checked}
            indeterminate={allowAddState.indeterminate}
            onChange={event => {
              // enumDefault2使用两位数代表两个字段的布尔值 所以此处有恶心判断
              if (!event.target.checked) {
                onChange(
                  {
                    enumDefault2: enumDefault2 === 0 ? 1 : 11,
                  },
                  'relateAllowAdd',
                  {
                    batchPatch: {
                      type: 'relationAction',
                      key: 'relationAction:add',
                      path: ['enumDefault2'],
                      action: 'add',
                      checked: false,
                    },
                  },
                );
              } else {
                onChange(
                  {
                    enumDefault2: enumDefault2 === 1 ? 0 : 10,
                  },
                  'relateAllowAdd',
                  {
                    batchPatch: {
                      type: 'relationAction',
                      key: 'relationAction:add',
                      path: ['enumDefault2'],
                      action: 'add',
                      checked: true,
                    },
                  },
                );
              }
            }}
            size="small"
          >
            {_l('允许新增记录')}
          </Checkbox>
        </div>
      )}
      {has('relateAllowImport') && (batchMode || showtype === '6') && (
        <div className="labelWrap">
          <Checkbox
            className="allowSelectRecords "
            checked={allowImportState.checked}
            indeterminate={allowImportState.indeterminate}
            disabled={!excelImportSwitch && allowimport !== '1'}
            onChange={event => {
              handleCheckboxChange('relateAllowImport', event.target.checked, checked =>
                handleAdvancedSettingChange(data, { allowimport: String(+checked) }),
              );
            }}
            size="small"
          >
            {_l('允许导入新增')}
          </Checkbox>
        </div>
      )}
      {has('relateAllowCancel') && enumDefault === 2 && (
        <div className="labelWrap">
          <Checkbox
            checked={allowCancelState.checked}
            indeterminate={allowCancelState.indeterminate}
            onChange={event => {
              const getData = checked =>
                handleAdvancedSettingChange(data, {
                  allowcancel: String(+checked),
                  ...(!checked && batchcancel === '1'
                    ? {
                        batchcancel: '0',
                      }
                    : {}),
                });
              return handleCheckboxChange('relateAllowCancel', event.target.checked, getData);
            }}
            size="small"
          >
            {_l('允许取消关联')}
          </Checkbox>
        </div>
      )}
      {has('relateAllowDelete') && (batchMode || isList) && (
        <div className="labelWrap">
          <Checkbox
            checked={allowDeleteState.checked}
            indeterminate={allowDeleteState.indeterminate}
            onChange={event => {
              const getData = checked =>
                handleAdvancedSettingChange(data, {
                  allowdelete: String(+checked),
                  ...(!checked && batchdelete === '1'
                    ? {
                        batchdelete: '0',
                      }
                    : {}),
                });
              return handleCheckboxChange('relateAllowDelete', event.target.checked, getData);
            }}
            size="small"
          >
            {_l('允许删除记录')}
          </Checkbox>
        </div>
      )}
      {has('relateAllowOpen') && (
        <div className="labelWrap mTop8 mBottom8">
          <Checkbox
            checked={allowOpenState.checked}
            indeterminate={allowOpenState.indeterminate}
            onChange={event => {
              const getData = checked =>
                handleAdvancedSettingChange(data, {
                  allowlink: +checked,
                  openview: checked ? openview : '',
                });
              return handleCheckboxChange('relateAllowOpen', event.target.checked, getData);
            }}
            size="small"
          >
            {_l('允许打开记录')}
          </Checkbox>
        </div>
      )}
      {has('relateOpenView') && (batchMode ? allowOpenState.checked : +allowlink) ? (
        <SheetViewWrap>
          <div className="viewCon">{_l('视图')}</div>
          <Select
            className="flex"
            variant="borderless"
            allowClear
            loading={loading}
            placeholder={
              selectedOpenViewIsDelete || selectedViewIsDeleted ? (
                <span className="Red">{_l('已删除')}</span>
              ) : viewId && !selectedViewIsDeleted ? (
                _l('按关联视图配置')
              ) : (
                _l('未设置')
              )
            }
            options={batchViewOptions || formatViewToDropdown(views)}
            fieldNames={batchViewOptions ? undefined : SELECT_FIELD_NAMES}
            value={openview && !selectedOpenViewIsDelete ? openview : undefined}
            onChange={value => {
              onChange(handleAdvancedSettingChange(data, { openview: value }), 'relateOpenView');
            }}
          />
        </SheetViewWrap>
      ) : null}

      {(batchMode || isList) && (has('relateAllowExport') || has('relateAllowBatch') || has('relateShowQuick')) && (
        <SettingItem>
          <div className=" settingItemTitle">{_l('其他')}</div>
          {has('relateAllowExport') && (
            <div className="labelWrap">
              <Checkbox
                checked={allowExportState.checked}
                indeterminate={allowExportState.indeterminate}
                onChange={event => {
                  const getData = checked =>
                    handleAdvancedSettingChange(data, {
                      allowexport: String(+checked),
                      ...(!checked && batchexport === '1'
                        ? {
                            batchexport: '0',
                          }
                        : {}),
                    });
                  return handleCheckboxChange('relateAllowExport', event.target.checked, getData);
                }}
                size="small"
              >
                <span style={{ marginRight: '4px' }}>{_l('允许导出')}</span>
                <Tooltip placement="bottom" title={_l('勾选后支持在主记录详情中将已关联的记录导出为 Excel')}>
                  <i className="icon-help textTertiary Font16"></i>
                </Tooltip>
              </Checkbox>
            </div>
          )}
          {has('relateAllowBatch') && (
            <div className="labelWrap labelBetween">
              <Checkbox
                checked={allowBatchState.checked}
                indeterminate={allowBatchState.indeterminate}
                onChange={event => {
                  const getData = checked =>
                    handleAdvancedSettingChange(
                      data,
                      checked
                        ? {
                            allowbatch: '1',
                            batchedit: '1',
                            ...(isRelateView
                              ? {
                                  batchbtn: '1',
                                  batchprint: '1',
                                }
                              : {}),
                          }
                        : {
                            allowbatch: '0',
                            batchcancel: '0',
                            batchedit: '0',
                            batchdelete: '0',
                            batchexport: '0',
                            batchbtn: '0',
                            batchprint: '0',
                          },
                    );
                  handleCheckboxChange('relateAllowBatch', event.target.checked, getData);
                }}
                size="small"
              >
                {_l('允许批量操作')}
              </Checkbox>
              {!batchMode && allowbatch === '1' && (
                <Tooltip placement="bottom" title={_l('批量设置')}>
                  <i
                    className="icon-settings textTertiary Font16 Hand Right hoverColorPrimary"
                    onClick={() => setVisible(true)}
                  ></i>
                </Tooltip>
              )}
            </div>
          )}
          {has('relateShowQuick') && (
            <div className="labelWrap">
              <Checkbox
                checked={showQuickState.checked}
                indeterminate={showQuickState.indeterminate}
                onChange={event =>
                  handleCheckboxChange('relateShowQuick', event.target.checked, checked =>
                    handleAdvancedSettingChange(data, { showquick: String(+checked) }),
                  )
                }
                size="small"
              >
                <span style={{ marginRight: '4px' }}>{_l('显示记录快捷方式')}</span>
                <Tooltip placement="bottom" title={_l('点击后可以在下拉菜单中进行记录的其他操作')}>
                  <i className="icon-help textTertiary Font16"></i>
                </Tooltip>
              </Checkbox>
            </div>
          )}
        </SettingItem>
      )}

      {!batchMode && visible && (
        <OperateDialog
          data={data}
          isRelateView={isRelateView}
          onClose={() => setVisible(false)}
          onOk={info => {
            onChange(handleAdvancedSettingChange(data, info));
            setVisible(false);
          }}
        />
      )}
    </Fragment>
  );
}

export default withOpeners(RelateOperate, {
  openSelectConfig: useSelectConfig,
});
