import React, { lazy, Suspense } from 'react';
import cx from 'classnames';
import _ from 'lodash';
import PropTypes from 'prop-types';
import styled, { css } from 'styled-components';
import { Icon, LoadDiv } from 'ming-ui';
import CellControl from 'worksheet/components/CellControls';
import { getAdvanceSetting } from 'src/utils/domain/control/advancedSetting';
import { getTitleTextFromRelateControl } from 'src/utils/domain/control/display';
import { controlState } from 'src/utils/domain/control/state';
import { checkControlCanSetStyle } from 'src/utils/domain/control/type';
import { checkCellIsEmpty } from 'src/utils/domain/control/value';
import TableSelectionOverflow from './TableSelectionOverflow';

const CardAttachments = lazy(() => import('./CardAttachments'));

const CellWrap = styled.div`
  min-width: 0;
  width: 100%;
  display: flex;
  flex-direction: ${({ $inheritCardStyle, $direction }) =>
    $inheritCardStyle && $direction !== '2' ? 'row' : 'column'};
  ${({ $inheritCardStyle, $direction }) => $inheritCardStyle && $direction !== '2' && 'align-items: center;'}

  .childTableCellName {
    min-width: 0;
    max-width: 100%;
    color: var(--color-text-secondary);
    font-size: 12px;
    line-height: 18px;
    margin-bottom: 3px;
    ${({ $inheritCardStyle, $direction }) =>
      $inheritCardStyle && $direction !== '2' && 'min-width: 70px; padding-right: 1em; margin-bottom: 0;'}
    ${({ $titleStyle }) => $titleStyle}
    ${({ $titleSize }) => $titleSize && `font-size: ${$titleSize} !important;`}
  }
  .childTableCellValue {
    min-width: 0;
    max-width: 100%;
    font-size: 14px;
    line-height: 18px;
    overflow: hidden;
    ${({ $valueStyle }) => $valueStyle}
    ${({ $valueSize }) => $valueSize && `font-size: ${$valueSize} !important;`}
  }
  .childTableCellValue.isMain {
    color: var(--color-text-title);
    font-size: 14px;
    font-weight: 600;
  }
  .customFormNull {
    margin: unset;
    width: 22px;
    height: 6px;
    background: var(--color-border-primary);
    border-radius: 3px;
  }
  /* 仅修正 H5 单选标签；提高局部优先级以覆盖表格已有的多行省略规则。 */
  ${({ $isTableSingleOption }) =>
    $isTableSingleOption &&
    css`
      &&& {
        .cell {
          display: flex !important;
          align-items: center;
        }
        .cellOptions {
          display: flex;
          min-width: 0;
          max-width: 100%;
        }
        .cellOptions .cellOption {
          display: block !important;
          max-width: 100%;
          white-space: nowrap !important;
          margin: 0;
          padding: 0 8px;
          line-height: 21px;
          border-radius: 40px;
        }
        .cellOptions .cellOption:not(.colored) {
          color: var(--color-text-primary);
          background-color: var(--color-background-tertiary);
        }
      }
    `}
  ${({ $isTableCell, $showFullSelections }) =>
    $isTableCell &&
    $showFullSelections &&
    css`
      &&& {
        .cell,
        .editableCellCon {
          display: block !important;
          max-width: 100%;
          -webkit-line-clamp: unset !important;
        }
        .cellUsers,
        .cellDepartments,
        .cellOptions {
          display: flex !important;
          flex-wrap: wrap;
          gap: 4px;
          max-height: none;
        }
        .cellUser,
        .cellDepartment,
        .cellOption {
          box-sizing: border-box;
          max-width: var(--mobile-selection-max-width, 100%);
          margin: 0 !important;
        }
        .cellUserHead {
          flex-shrink: 0;
        }
        .cell .userName,
        .cell .departmentName,
        .cell .cellOption {
          display: block !important;
          min-width: 0;
          overflow: hidden;
          white-space: nowrap !important;
          text-overflow: ellipsis;
          -webkit-line-clamp: unset !important;
        }
      }
    `}
  /* 普通表格字段沿用 TableWrap 行高规则，卡片默认最多展示三行 */
  ${({ $isTableCell }) =>
    !$isTableCell &&
    css`
      .cell:not(.cellRelateRecord),
      .cell .ellipsis:not(.departmentName):not(.userName):not(.cellOption),
      .editableCellCon:not(.cellRelateRecord),
      .worksheetCellPureString {
        max-width: 100% !important;
        overflow: hidden;
        word-break: break-all;
        text-overflow: ellipsis;
        white-space: pre-line;
        display: -webkit-box !important;
        -webkit-line-clamp: 3;
        -webkit-box-orient: vertical;
      }
      .mobileRelateRecordWrap {
        max-width: 100%;
        margin-right: 0;
        overflow: hidden;
        word-break: break-all;
        text-overflow: ellipsis;
        white-space: pre-line;
        display: -webkit-box !important;
        line-height: 16px !important;
        -webkit-line-clamp: 3;
        -webkit-box-orient: vertical;
      }
      .relateMultiple,
      .cellUsers,
      .cellDepartments,
      .cellOptions {
        display: flex !important;
        flex-wrap: wrap;
        max-height: 50px;
        overflow: hidden;
      }
      .childTableCellValue {
        .cellRelateRecordTags > div {
          margin: 0 !important;
        }
        .cellRelateRecordTags > div:first-of-type {
          padding: 4px 10px !important;
        }
        > div:first-of-type,
        > span:first-of-type {
          color: ${({ $inheritCardStyle }) => ($inheritCardStyle ? 'inherit' : 'var(--color-text-primary)')};
        }
        .cellRelateRecord .cellRelateRecordTags {
          display: inline-flex;
        }
      }
      .cellDepartments .cellDepartment,
      .cellUsers .cellUser,
      .cellRelateRecordMultiple,
      .cellRelateRecordTags > div {
        background: var(--color-background-tertiary);
      }
      .cellOptions .cellOption:not(.colored) {
        box-shadow: inset 0 0 0 1px var(--color-border-primary);
      }
      .cellOptions .cellOption {
        margin: 0 4px 4px 0 !important;
      }
      .cellOptionsParent {
        padding: 0 !important;
      }
      ${({ $showFullSelections }) =>
        $showFullSelections &&
        css`
          .cell:not(.cellRelateRecord),
          .editableCellCon:not(.cellRelateRecord) {
            display: block !important;
            -webkit-line-clamp: unset;
          }
          .cellUsers,
          .cellDepartments,
          .cellOptions {
            max-height: none;
          }
          .cellUser,
          .cellDepartments .cellDepartment,
          .cellOption {
            max-width: 100%;
            height: auto;
          }
          .userName,
          .departmentName {
            max-width: none;
            white-space: normal;
            overflow-wrap: anywhere;
          }
          .cellUserHead {
            flex-shrink: 0;
          }
          .cellOption {
            white-space: normal;
            overflow-wrap: anywhere;
          }
        `}
    `}
`;

const MultipleValueWrap = styled.div`
  display: inline-flex;
  align-items: center;
  max-width: 100%;
  height: 20px;
  padding: 5px 9px;
  border-radius: 3px;
  background: var(--color-background-tertiary);
  color: var(--color-text-primary);
  line-height: 20px;
`;

const fieldIcons = {
  10: 'multi_select',
  26: 'account_circle',
  27: 'department',
  48: 'user',
  14: 'attachment',
  29: 'link_record',
  51: 'Worksheet_query',
};

const CARD_COUNT_CONTROL_TYPES = [10, 14, 26, 27, 48];
const CARD_SELECTION_CONTROL_TYPES = [10, 26, 27, 48];

export function shouldShowCardMultipleValue(control) {
  return !_.includes(CARD_COUNT_CONTROL_TYPES, control.type);
}

export const getCardCellControl = (control, expanded = false) => {
  if (expanded && control.type === 30 && _.includes(CARD_COUNT_CONTROL_TYPES, control.sourceControlType)) {
    return {
      ...control,
      type: control.sourceControlType,
      canEdit: false,
      advancedSetting: {
        ..._.get(control, 'sourceControl.advancedSetting'),
        datamask: _.get(control, 'advancedSetting.datamask'),
      },
    };
  }

  if (control.type !== 29 || control.enumDefault === 2) return control;

  return {
    ...control,
    advancedSetting: {
      ...(control.advancedSetting || {}),
      showtype: '1',
    },
  };
};

export const getMultipleValueCount = value => {
  const parsedValue = safeParse(value, 'array');
  const count = _.isArray(parsedValue)
    ? parsedValue.length
    : _.isObject(parsedValue)
      ? ['attachments', 'knowledgeAtts', 'attachmentData'].reduce(
          (total, key) => total + (_.isArray(parsedValue[key]) ? parsedValue[key].length : 0),
          0,
        )
      : Number(parsedValue);

  if (!Number.isFinite(count) || count < 0) return 0;

  return count >= 1000 ? '999+' : count;
};

function isValidRecordCount(count) {
  return (
    (typeof count === 'number' || (typeof count === 'string' && count.trim() !== '')) &&
    Number.isFinite(Number(count)) &&
    Number(count) >= 0
  );
}

function getRecordCount(value, snapshotCount) {
  const parsedValue = safeParse(value, 'array');
  const latestCount = _.get(parsedValue, '0.count');
  if (isValidRecordCount(latestCount)) return Number(latestCount);

  const loadedCount = _.isArray(parsedValue) ? parsedValue.length : 0;
  if (isValidRecordCount(snapshotCount)) return Math.max(Number(snapshotCount), loadedCount);

  return _.isArray(parsedValue) ? loadedCount : value;
}

function renderSingleRelation(control, value, appId) {
  const parsed = safeParse(value, 'array');
  const record = parsed?.[0];
  const row = _.isEmpty(record?.row) ? safeParse(record?.sourcevalue) : record.row;
  const titleValue = [row?.titleValue, record?.titleValue, record?.name].find(value => !checkCellIsEmpty(value));
  const hasRecordTitle = record?.sid && (record.name != null || record.titleValue != null);

  if (_.isEmpty(row) && titleValue === undefined && !hasRecordTitle) {
    const count = record ? getRecordCount(parsed) : (parsed?.count ?? value);
    return isValidRecordCount(count) ? (
      getControlMultipleValue({ ...control, enumDefault: 2 }, count)
    ) : (
      <div className="customFormNull" />
    );
  }

  const title = getTitleTextFromRelateControl(
    { ...control, relationControls: control.relationControls || [] },
    { ...row, titleValue },
    { appId },
  );
  return <span className="mobileRelateRecordWrap">{title}</span>;
}

export const getControlMultipleValue = (control, value) => {
  // 单个值显示具体值
  if (
    (_.includes([26, 27, 48], control.type) && control.enumDefault !== 1) ||
    (_.includes([29, 51], control.type) && control.enumDefault !== 2)
  ) {
    return false;
  }

  const icon = fieldIcons[control.type];

  if (icon) {
    return (
      <MultipleValueWrap>
        <Icon icon={icon} className="mRight6 textTertiary" />
        <span>{getMultipleValueCount(value)}</span>
      </MultipleValueWrap>
    );
  }

  return false;
};

export default function MobileCardCellControl(props) {
  const {
    cellCellWrapClassName,
    control: sourceControl,
    row,
    showControlName = true,
    isMain = false,
    sheetSwitchPermit,
    worksheetId,
    projectId,
    viewId,
    appId,
    from,
    mode = 'mobileSub',
    masterData,
    rowHeight,
    rowFormData,
    canedit,
    style,
    updateCell,
    showMultipleValue: showMultipleValueProp = false,
    expanded = false,
    isTableCell = false,
    maxSelectionRows,
    inheritCardStyle = false,
    controlTitleStyle = {},
    controlValueStyle = {},
  } = props;
  const control = isTableCell ? getCardCellControl(sourceControl, true) : sourceControl;
  const attachmentPreviewFrom = props.attachmentPreviewFrom ?? (from || 4);
  const showMultipleValue = showMultipleValueProp || isTableCell;
  const isSingleRelation = control.type === 29 && control.enumDefault !== 2;
  const snapshotCount = row[`rq${control.controlId}`];
  const fieldValue = row[control.controlId];
  const value =
    isSingleRelation && fieldValue === undefined && isValidRecordCount(snapshotCount)
      ? Number(snapshotCount)
      : fieldValue;
  const isEmpty = checkCellIsEmpty(value);
  const showRecordCount = (expanded || isTableCell) && _.includes([29, 51], control.type);
  const multipleValue =
    !isEmpty &&
    !isSingleRelation &&
    (showRecordCount
      ? getControlMultipleValue({ ...control, enumDefault: 2 }, getRecordCount(value, snapshotCount))
      : !showMultipleValue && getControlMultipleValue(control, value));

  const cellControl = (
    <CellControl
      isMobileTable
      className={cx('cell flex', {
        cellOptionsParent: _.includes([9, 10, 11], control.type),
        ellipsis: control.type !== 29,
        relateMultiple: control.type === 29 && control.enumDefault === 2,
      })}
      sheetSwitchPermit={sheetSwitchPermit}
      cell={{
        ...control,
        value,
        // 检查项以勾选项显示、数值以数字显示
        advancedSetting:
          control.type === 36 || control.type === 6
            ? { ...getAdvanceSetting(control), showtype: '0' }
            : control.advancedSetting,
      }}
      row={row}
      rowHeight={rowHeight}
      from={from || (control.type == 29 && control.enumDefault === 2 ? 3 : 4)}
      mode={mode}
      masterData={masterData}
      rowFormData={rowFormData}
      projectId={projectId}
      worksheetId={worksheetId}
      viewId={viewId}
      canedit={canedit}
      appId={appId}
      style={style}
      updateCell={updateCell}
    />
  );

  return (
    <CellWrap
      className={cellCellWrapClassName}
      $inheritCardStyle={inheritCardStyle}
      $isTableCell={isTableCell}
      $isTableSingleOption={
        isTableCell && _.includes([9, 11], control.type === 30 ? control.sourceControlType : control.type)
      }
      $showFullSelections={showMultipleValue && _.includes(CARD_SELECTION_CONTROL_TYPES, control.type)}
      $titleStyle={controlTitleStyle.valueStyle}
      $titleSize={controlTitleStyle.size}
      $direction={controlTitleStyle.direction}
      $valueStyle={
        checkControlCanSetStyle(control.type === 30 ? control.sourceControlType : control.type)
          ? controlValueStyle.valueStyle
          : undefined
      }
      $valueSize={
        checkControlCanSetStyle(control.type === 30 ? control.sourceControlType : control.type)
          ? controlValueStyle.size
          : undefined
      }
    >
      {showControlName && <div className="childTableCellName ellipsis">{control.controlName}</div>}
      <div
        className={cx('childTableCellValue', {
          isMain,
          textPrimary:
            isTableCell && [28, 35, 40, 41].includes(control.type === 30 ? control.sourceControlType : control.type),
        })}
      >
        {isEmpty ? (
          <div className="customFormNull" />
        ) : isSingleRelation ? (
          renderSingleRelation(control, value, appId)
        ) : multipleValue ? (
          multipleValue
        ) : (expanded || isTableCell) && control.type === 14 ? (
          <Suspense fallback={<LoadDiv className="mTop10" />}>
            <CardAttachments
              value={value}
              fallback={getControlMultipleValue(control, value)}
              showAll={isTableCell && !maxSelectionRows}
              maxRows={isTableCell ? maxSelectionRows : undefined}
              previewOptions={{
                worksheetId,
                recordId: row.rowid,
                controlId: control.controlId,
                advancedSetting: control.advancedSetting || {},
                allowEdit:
                  attachmentPreviewFrom !== 21 &&
                  !props.isDraft &&
                  controlState(control, attachmentPreviewFrom).editable &&
                  _.get(control, 'advancedSetting.allowedit') === '1',
                onlyEditSelf: _.get(control, 'advancedSetting.onlyeditself') === '1',
                sourceControlId: control.sourceControlId,
                sheetSwitchPermit,
                viewId,
                projectId,
                from: attachmentPreviewFrom,
                masterData,
                disableDownload: props.disableDownload,
              }}
            />
          </Suspense>
        ) : isTableCell && maxSelectionRows && _.includes(CARD_SELECTION_CONTROL_TYPES, control.type) ? (
          <TableSelectionOverflow rows={maxSelectionRows}>{cellControl}</TableSelectionOverflow>
        ) : (
          cellControl
        )}
      </div>
    </CellWrap>
  );
}

MobileCardCellControl.propTypes = {
  control: PropTypes.shape({}).isRequired,
  row: PropTypes.shape({}).isRequired,
  className: PropTypes.string,
  showControlName: PropTypes.bool,
  showMultipleValue: PropTypes.bool,
  expanded: PropTypes.bool,
  attachmentPreviewFrom: PropTypes.number,
  isTableCell: PropTypes.bool,
  maxSelectionRows: PropTypes.number,
  isMain: PropTypes.bool,
};
