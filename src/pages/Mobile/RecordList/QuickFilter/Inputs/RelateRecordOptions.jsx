import React, { useMemo, useState } from 'react';
import { useDeepCompareEffect } from 'react-use';
import cx from 'classnames';
import _ from 'lodash';
import { arrayOf, bool, func, shape } from 'prop-types';
import worksheetAjax from 'src/api/worksheet';
import { getTitleTextFromControls } from 'src/utils/domain/control/display';
import { getFilter } from 'src/utils/domain/worksheet/filterDynamic';
import { QUICK_FILTER_MAX_ITEM_COUNT } from 'src/utils/domain/worksheet/quickFilterDisplay';
import { Option } from './Options';
import { QUICK_FILTER_TILE_ITEM_COUNT } from './optionSelection';

const EMPTY_ARRAY = [];

export default function RelateRecordOptions(props) {
  const {
    selected,
    control = {},
    multiple,
    onChange,
    onSetMoreVisible,
    advancedSetting,
    prefixRecords = EMPTY_ARRAY,
    staticRecords = EMPTY_ARRAY,
    formData,
    parentWorksheetId,
    relationViewId,
    pageId,
    filterGroupId,
    parentAppId,
  } = props;
  const { navshow } = advancedSetting;
  const [remoteRecords, setRemoteRecords] = useState([]);
  const hasStaticRecords = navshow === '2' || !_.isEmpty(staticRecords);
  const filterControls = useMemo(() => {
    if (hasStaticRecords || navshow !== '3') return undefined;
    // 保留动态条件不完整时查询可见记录的行为；候选响应不重新计算“当前时间”。
    return control?.advancedSetting?.filters
      ? getFilter({ control, formData, appId: parentAppId }) || EMPTY_ARRAY
      : EMPTY_ARRAY;
  }, [control, formData, hasStaticRecords, navshow, parentAppId]);
  const records = hasStaticRecords ? staticRecords : remoteRecords;
  const allRecords = prefixRecords.concat(records);
  const newRecords = allRecords.slice(0, QUICK_FILTER_TILE_ITEM_COUNT);
  const isMore = allRecords.length > QUICK_FILTER_TILE_ITEM_COUNT;
  const historicalSelected = selected.filter(
    record => !allRecords.slice(0, QUICK_FILTER_MAX_ITEM_COUNT).some(item => item.rowid === record.rowid),
  );
  const args = {
    worksheetId: control.dataSource,
    viewId: control.viewId,
    searchType: 1,
    pageSize: QUICK_FILTER_MAX_ITEM_COUNT,
    pageIndex: 1,
    status: 1,
    isGetWorksheet: true,
    getType: 32,
    // 快速筛选通过主列表的工作表和视图校验来源。
    relationWorksheetId: parentWorksheetId,
    relationViewId,
    // 自定义页面筛选组件使用页面和筛选组件 ID 校验来源。
    ...(pageId ? { pageId, filterGroupId } : {}),
    langType: window.shareState.shareId ? getCurrentLangCode() : undefined,
  };

  if (!hasStaticRecords && navshow === '3') {
    args.filterControls = filterControls;
  }

  if (parentWorksheetId && control.controlId && _.get(parentWorksheetId, 'length') === 24) {
    args.relationWorksheetId = parentWorksheetId;
    args.controlId = control.controlId;
  }

  // 只在实际查询参数变化时刷新候选，无关字段输入不触发请求。
  useDeepCompareEffect(() => {
    if (hasStaticRecords) return;
    let active = true;
    worksheetAjax.chooseRelationRows(args).then(res => {
      if (active) setRemoteRecords(res.data);
    });

    return () => {
      active = false;
    };
  }, [args, hasStaticRecords]);
  return (
    <div>
      {newRecords.map((record, i) => {
        const title =
          record.rowid === 'isEmpty' || navshow === '2'
            ? record.name
            : getTitleTextFromControls(control.relationControls, record);
        return (
          <Option
            key={record.rowid || i}
            className={cx('ellipsis', { checked: _.find(selected, { rowid: record.rowid }) })}
            onClick={() => {
              if (record.rowid === 'isEmpty') {
                onChange(selected.length === 1 && selected[0].rowid === 'isEmpty' ? [] : [record]);
              } else if (_.find(selected, { rowid: record.rowid })) {
                onChange(selected.filter(r => r.rowid !== record.rowid && r.rowid !== 'isEmpty'));
              } else {
                const selectedRecord = { ...record, name: title };
                onChange(
                  multiple
                    ? _.uniqBy(
                        selected.concat(selectedRecord).filter(r => r.rowid !== 'isEmpty'),
                        'rowid',
                      )
                    : [selectedRecord],
                );
              }
            }}
          >
            {title}
          </Option>
        );
      })}
      {historicalSelected.map(record => (
        <Option
          key={record.rowid}
          className="ellipsis checked"
          onClick={() => onChange(selected.filter(item => item.rowid !== record.rowid))}
        >
          {record.name || getTitleTextFromControls(control.relationControls, record)}
        </Option>
      ))}
      {isMore && (
        <Option
          className="more"
          onClick={() =>
            onSetMoreVisible(
              prefixRecords
                .concat(records)
                .slice(0, QUICK_FILTER_MAX_ITEM_COUNT)
                .map(record => ({
                  ...record,
                  name:
                    record.rowid === 'isEmpty' || navshow === '2'
                      ? record.name
                      : getTitleTextFromControls(control.relationControls, record),
                })),
            )
          }
        >
          {_l('更多...')}
        </Option>
      )}
    </div>
  );
}

RelateRecordOptions.propTypes = {
  multiple: bool,
  control: shape({}),
  selected: arrayOf(shape({})),
  onChange: func,
  onSetMoreVisible: func,
};
