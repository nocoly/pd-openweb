import React, { useState } from 'react';
import { useDeepCompareEffect } from 'react-use';
import _ from 'lodash';
import { arrayOf, bool, func, shape } from 'prop-types';
import styled from 'styled-components';
import { Icon } from 'ming-ui';
import { Button } from 'ming-ui/antd-components';
import worksheetAjax from 'src/api/worksheet';
import { getTitleTextFromRelateControl } from 'src/utils/domain/control/display';
import { getFilter } from 'src/utils/domain/worksheet/filterDynamic';
import { getVisibleQuickFilterItems, hasMoreQuickFilterItems } from 'src/utils/domain/worksheet/quickFilterDisplay';

const Con = styled.div`
  position: relative;
`;

const EMPTY_ARRAY = [];
const OPTION_BUTTON_STYLE = {
  maxWidth: 200,
  '--hap-control-height-sm': '28px',
  '--hap-button-padding-inline-sm': '12px',
};
const SELECTED_MULTIPLE_OPTION_BUTTON_STYLE = {
  ...OPTION_BUTTON_STYLE,
  borderColor: 'var(--hap-color-primary-border)',
};

export default function RelateRecordOptions(props) {
  const {
    selected,
    parentWorksheetId,
    relationViewId,
    formData = EMPTY_ARRAY,
    prefixRecords = EMPTY_ARRAY,
    staticRecords,
    control,
    multiple,
    onChange,
    appId,
  } = props;
  const [remoteRecords, setRemoteRecords] = useState([]);
  const [expanded, setExpanded] = useState(false);
  const hasStaticRecords = !_.isEmpty(staticRecords);
  const records = hasStaticRecords ? staticRecords : remoteRecords;

  useDeepCompareEffect(() => {
    if (hasStaticRecords) return;
    const filterControls = control?.advancedSetting?.filters ? getFilter({ control, formData, appId }) : EMPTY_ARRAY;

    const args = {
      worksheetId: control.dataSource,
      viewId: control.viewId,
      // 沿用快筛历史行为：动态条件不完整时查询可见记录。
      filterControls: filterControls || EMPTY_ARRAY,
      searchType: 1,
      pageSize: 50,
      pageIndex: 1,
      status: 1,
      isGetWorksheet: true,
      getType: 32,
    };

    if (parentWorksheetId && control && _.get(parentWorksheetId, 'length') === 24) {
      args.relationWorksheetId = parentWorksheetId;
      args.controlId = control.controlId;
    }

    if (relationViewId) {
      args.relationViewId = relationViewId;
    }

    let active = true;
    worksheetAjax.chooseRelationRows(args).then(res => {
      if (active) setRemoteRecords(res.data);
    });

    return () => {
      active = false;
    };
  }, [appId, control, formData, hasStaticRecords, parentWorksheetId, relationViewId]);
  return (
    <Con>
      {getVisibleQuickFilterItems(prefixRecords.concat(records), expanded).map((record, i) => {
        const title = record.rowid === 'isEmpty' ? record.name : getTitleTextFromRelateControl(control, record);
        const checked = _.find(selected, { rowid: record.rowid });
        return (
          <Button
            className="mTop2 mRight6 mBottom2 Normal"
            color={checked ? 'primary' : 'default'}
            variant={checked ? (multiple ? 'filled' : 'solid') : 'outlined'}
            shape="round"
            size="small"
            ellipsis
            style={checked && multiple ? SELECTED_MULTIPLE_OPTION_BUTTON_STYLE : OPTION_BUTTON_STYLE}
            title={title}
            key={record.rowid || i}
            aria-pressed={!!checked}
            icon={multiple && checked ? <Icon icon="hr_ok" className="Font13" /> : undefined}
            onClick={() => {
              if (record.rowid === 'isEmpty') {
                onChange(selected.length === 1 && selected[0].rowid === 'isEmpty' ? [] : [record]);
              } else if (_.find(selected, { rowid: record.rowid })) {
                onChange(selected.filter(r => r.rowid !== record.rowid && r.rowid !== 'isEmpty'));
              } else {
                onChange(multiple ? _.uniqBy(selected.concat(record).filter(r => r.rowid !== 'isEmpty')) : [record]);
              }
            }}
          >
            {title}
          </Button>
        );
      })}
      {hasMoreQuickFilterItems(prefixRecords.concat(records)) && (
        <Button
          className="mTop2 mBottom2 Normal"
          color="primary"
          variant="link"
          size="small"
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? _l('收起') : _l('更多')}
        </Button>
      )}
    </Con>
  );
}

RelateRecordOptions.propTypes = {
  multiple: bool,
  control: shape({}),
  selected: arrayOf(shape({})),
  onChange: func,
};
