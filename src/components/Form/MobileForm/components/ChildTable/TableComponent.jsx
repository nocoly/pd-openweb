import React, { Fragment, memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { connect } from 'react-redux';
import { bindActionCreators } from 'redux';
import { Checkbox } from 'antd-mobile';
import cx from 'classnames';
import _ from 'lodash';
import PropTypes from 'prop-types';
import styled from 'styled-components';
import { MobileConfirmPopup } from 'ming-ui/antd-mobile-components';
import { Table } from 'src/ming-ui/antd-components/AsyncAntd';
import * as actions from 'src/pages/worksheet/components/ChildTable/redux/actions';
import { controlState } from 'src/utils/domain/control/state';
import { getControlStyles } from 'src/utils/domain/control/style';
import { isRelateRecordTableControl } from 'src/utils/domain/control/type';
import { updateRulesData } from '../../../core/formUtils/updateRulesData';
import MobileCardCellControl from '../MobileCardCellControls/MobileCardCellControl';
import { addWidthToColumns, getTableBodyHeight, getTableScrollers } from './utils';

export const TableWrap = styled(Table)`
  height: 100%;
  .batchSelectCheckbox {
    --icon-size: 18px;
    .adm-checkbox-icon {
      border-radius: 2px;
    }
  }
  .hap-spin-nested-loading,
  .hap-spin-container,
  .hap-table,
  .hap-table-container {
    height: 100%;
  }
  .hap-table {
    ${({ $h5height }) => $h5height === '0' && 'font-size: 0.8em !important;'};
    ${({ $h5height }) => $h5height === '1' && 'font-size: 0.9em !important;'};
    ${({ $h5height }) => ($h5height === '2' || $h5height === '3') && 'font-size: 1em !important;'};
    color: var(--color-text-title) !important;
    border: 1px solid var(--color-border-secondary);
    border-radius: 8px;
    overflow: hidden;
    ${({ $noData, $showHeader }) => ($noData && !$showHeader ? 'border: none;' : $noData ? 'border-bottom: none;' : '')}
  }
  .hap-table-thead
    > tr
    > th:not(:last-child):not(.hap-table-selection-column):not(.hap-table-row-expand-icon-cell):not([colspan])::before,
  .hap-table-ping-right:not(.hap-table-has-fix-right) .hap-table-container::before,
  .hap-table-ping-right:not(.hap-table-has-fix-right) .hap-table-container::after {
    display: none;
  }
  .hap-table-tbody > tr.hap-table-row:hover > td,
  .hap-table-tbody > tr > td.hap-table-cell-row-hover {
    background-color: var(--color-background-primary);
  }

  .hap-table-tbody > tr > td {
    padding: 10px 12px;
    border-bottom: 1px solid var(--color-border-secondary);
  }

  .hap-table-thead > tr > th {
    padding: 12px;
    color: var(--color-text-primary);
    background: var(--color-background-tertiary);
    font-size: 13px;
    font-weight: 700;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    vertical-align: top;
  }
  .hap-table-body {
    max-height: ${({ $showExpand }) => ($showExpand ? 'calc(100% - 40px)' : 'none')};
    overflow-y: auto !important;
    overscroll-behavior: ${({ $showExpand }) => ($showExpand ? 'contain' : 'auto')};
    -webkit-overflow-scrolling: touch;
    scrollbar-width: thin;
    scrollbar-color: var(--color-text-disabled) transparent;

    &::-webkit-scrollbar {
      width: 6px;
      height: 6px;
    }

    &::-webkit-scrollbar-thumb {
      background-color: var(--color-text-disabled);
      border-radius: 6px;
    }
  }

  .hap-table-placeholder {
    display: none !important;
  }
  .compactness {
    height: 44px !important;

    .cellOptions .cellOption {
      margin-bottom: 0;
    }
    .customFormNull {
      margin: 0 !important;
    }
    .cell,
    .cell .ellipsis,
    .mobileRelateRecordWrap {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      vertical-align: top;
    }
  }
  .mobileRelateRecordWrap {
    display: block;
    overflow: hidden;
    word-break: break-all;
    text-overflow: ellipsis;
    white-space: nowrap;
    vertical-align: top;
  }
  /* 中等 */
  .mediumTable {
    height: 64px;
    .cell,
    .cell .ellipsis,
    .mobileRelateRecordWrap {
      display: -webkit-box !important;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      white-space: pre-wrap;
    }
    .relateMultiple {
      display: flex !important;
      align-items: center;
    }
  }
  /* 高 */
  .heightTable {
    height: 88px;
    .cell,
    .cell .ellipsis,
    .mobileRelateRecordWrap {
      display: -webkit-box !important;
      -webkit-line-clamp: 3;
      -webkit-box-orient: vertical;
      white-space: pre-wrap;
    }
    .relateMultiple {
      display: flex !important;
      align-items: center;
    }
  }
  /* 自适应 */
  .adaptive {
    min-height: 44px;
    td {
      padding: 8px 12px !important;
    }
    .cell,
    .cell .ellipsis,
    .mobileRelateRecordWrap {
      display: -webkit-box !important;
      -webkit-box-orient: vertical;
      white-space: pre-wrap;
      -webkit-line-clamp: unset !important;
    }
    .mobileRelateRecordWrap {
      white-space: pre-line;
    }
    .customFormNull {
      width: 22px;
      height: 6px;
      background: var(--color-border-primary);
      margin: 15px 0;
      border-radius: 3px;
    }
  }
  .cellUsers {
    .userName {
      word-break: break-all;
    }
  }
  .cellDepartments {
    width: 100%;
    .cellDepartment {
      max-width: 100%;
      .departmentName {
        white-space: nowrap;
      }
    }
  }
  .RelateRecordDropdown {
    .normalSelectedItem {
      white-space: nowrap !important;
    }
  }

  ${({ $controlStyles }) => $controlStyles || ''}
`;

const Pagination = styled.div`
  display: flex;
  text-align: center;
  align-items: center;
  height: 36px;
  margin-top: 10px;
  .prev,
  .next {
    height: 100%;
    line-height: 36px;
    color: var(--color-white);
    padding: 0 12px;
    background: var(--color-primary);
    border-radius: 3px;
    &.disabled {
      color: var(--color-text-disabled);
      background: var(--color-background-secondary);
    }
  }
`;

const INITIAL_EXPAND_RENDER_COUNT = 50;
const EXPAND_RENDER_STEP = 50;

const getWidthDataSource = (dataSource, showExpand) => {
  if (!showExpand || dataSource.length <= INITIAL_EXPAND_RENDER_COUNT) return dataSource;

  const step = Math.ceil(dataSource.length / INITIAL_EXPAND_RENDER_COUNT);
  return dataSource.filter((item, index) => index % step === 0).slice(0, INITIAL_EXPAND_RENDER_COUNT);
};

export const lineHeightInfo = { 0: 'compactness', 1: 'mediumTable', 2: 'heightTable', 3: 'adaptive' }; // h5height: 0=>紧凑 1=>中等 2=>高 3=>自适应

const getCurrentViewportSize = () => {
  const viewport = window.visualViewport;

  return {
    width: (viewport && viewport.width) || window.innerWidth || document.documentElement.clientWidth,
    height: (viewport && viewport.height) || window.innerHeight || document.documentElement.clientHeight,
  };
};

const TableContent = memo(function TableContent(props) {
  const {
    disabled,
    controls,
    rows,
    isEdit,
    sheetSwitchPermit,
    masterData,
    from,
    worksheetId,
    projectId,
    controlPermission,
    recordId,
    showControls = [],
    h5height,
    allowcancel,
    useUserPermission,
    rules,
    appId,
    control,
    showExpand,
    showHeader = true,
    pagination = {},
    cellErrors = {},
    onSave = _.noop,
    submitChildTableCheckData = _.noop,
    updatePagination = () => {},
    onOpen = () => {},
    onDelete = () => {},
    onRequestRemoveRelation,
    onSelectRow = () => {},
    isRelateRecordTable,
    isBatchOperate,
    selectedRowIds = [],
  } = props;
  const { pageIndex, count, pageSize } = pagination;
  const totalPage = Math.ceil(count / pageSize);
  const dataSource = useMemo(
    () => rows.slice((pageIndex - 1) * pageSize, pageIndex * pageSize),
    [pageIndex, pageSize, rows],
  );
  const renderKey = `${showExpand ? 1 : 0}-${pageIndex}-${pageSize}-${dataSource.length}`;
  const getInitialRenderCount = () =>
    showExpand ? Math.min(INITIAL_EXPAND_RENDER_COUNT, dataSource.length) : dataSource.length;
  const [renderState, setRenderState] = useState(() => ({ key: renderKey, count: getInitialRenderCount() }));
  const renderCount = renderState.key === renderKey ? renderState.count : getInitialRenderCount();
  const renderDataSource = useMemo(() => dataSource.slice(0, renderCount), [dataSource, renderCount]);
  const visibleColumns = useMemo(
    () =>
      showControls
        .map(item => _.find(controls, c => c.controlId === item))
        .filter(_.identity)
        .filter(c => c.type !== 34 && controlState(c).visible && !isRelateRecordTableControl(c)),
    [controls, showControls],
  );
  const widthConfigKey = useMemo(
    () =>
      JSON.stringify([
        appId,
        worksheetId,
        recordId,
        control?.controlId,
        control?.recordId,
        control?.worksheetId,
        visibleColumns.map(column => [
          column.controlId,
          column.controlName,
          column.type,
          column.sourceControlType,
          column.enumDefault,
          _.map(column.options, option => _.pick(option, ['key', 'value', 'isDeleted'])),
          _.pick(column.type === 30 ? column.sourceControl?.advancedSetting : column.advancedSetting, [
            'checktype',
            'allpath',
            'showdelete',
          ]),
        ]),
      ]),
    [appId, worksheetId, recordId, control?.controlId, control?.recordId, control?.worksheetId, visibleColumns],
  );
  const [columnWidths, setColumnWidths] = useState(null);

  useLayoutEffect(() => {
    const hasData = dataSource.length > 0;
    if (columnWidths?.key === widthConfigKey && (columnWidths.hasData || !hasData)) return;

    // 整表只保留一份宽度快照；空表首次收到数据时补算，翻页和追加数据复用。
    const measured = addWidthToColumns(visibleColumns, getWidthDataSource(dataSource, showExpand));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 回写真实 DOM 测量结果以在绘制前确定列宽，快照条件避免重复更新。
    setColumnWidths({
      key: widthConfigKey,
      hasData,
      widths: Object.fromEntries(measured.map(column => [column.controlId, column.width])),
    });
  }, [columnWidths, dataSource, showExpand, visibleColumns, widthConfigKey]);

  const sizedColumns = useMemo(() => {
    const widths = columnWidths?.key === widthConfigKey ? columnWidths.widths : {};

    return visibleColumns.map(column => ({ ...column, width: widths[column.controlId] }));
  }, [columnWidths, visibleColumns, widthConfigKey]);
  const columns = useMemo(() => {
    const showDeleteCol =
      _.findIndex(
        rows,
        row => /^temp/.test(row.rowid) || (allowcancel && (useUserPermission && !!recordId ? row.allowdelete : true)),
      ) > -1;
    const widths = columnWidths?.key === widthConfigKey ? columnWidths.widths : {};
    // 子表可能在更新行时同步修改选项配置，保留其原有刷新方式。
    const displayColumns = isRelateRecordTable
      ? sizedColumns
      : visibleColumns.map(column => ({ ...column, width: widths[column.controlId] }));

    if (isRelateRecordTable && isBatchOperate) {
      return [{ controlId: 'select', controlName: '', className: 'selectAction', width: 40 }].concat(displayColumns);
    } else if (!disabled && isEdit && showDeleteCol) {
      return [{ controlId: 'delete', controlName: '', className: 'deleteAction', width: 30 }].concat(displayColumns);
    }

    return displayColumns;
  }, [
    allowcancel,
    columnWidths,
    disabled,
    isBatchOperate,
    isEdit,
    isRelateRecordTable,
    recordId,
    rows,
    sizedColumns,
    useUserPermission,
    visibleColumns,
    widthConfigKey,
  ]);
  const tableScrollX = _.sumBy(columns, item => item.width || 180);
  const controlStyles = useMemo(() => getControlStyles(columns), [columns]);
  const timerRef = useRef(null);
  const tableRef = useRef(null);
  const touchRef = useRef(null);
  const getRowRuleData = useMemo(() => {
    const getData = _.memoize(record => {
      const ruleData = updateRulesData({
        rules,
        recordId: record.rowid,
        data: controls.map(v => ({ ...v, value: record[v.controlId] })),
      });
      return new Map(ruleData.map(item => [item.controlId, item]));
    });

    // 按记录对象复用规则结果，替换记录时重算，旧记录可随数据释放。
    getData.cache = new WeakMap();
    return getData;
  }, [controls, rules]);

  const canEditCheck = controlPermission?.editable && !control?.mobileCheckRuleLocked;
  const getCellContent = useMemo(() => {
    const renderCell = (record, item) => {
      const currentCell = getRowRuleData(record).get(item.controlId);
      const cellControl = {
        ...item,
        fieldPermission: currentCell ? currentCell.fieldPermission : item.fieldPermission,
      };

      const cell = (
        <MobileCardCellControl
          isTableCell
          maxSelectionRows={h5height === '3' ? undefined : h5height === '2' ? 2 : 1}
          control={cellControl}
          row={record}
          showControlName={false}
          sheetSwitchPermit={sheetSwitchPermit}
          worksheetId={worksheetId}
          projectId={projectId}
          appId={appId}
          from={cellControl.type === 14 || cellControl.sourceControlType === 14 ? from : undefined}
          style={
            _.includes([29, 51], cellControl.type)
              ? {
                  width: 180,
                  height:
                    h5height === '0'
                      ? 28
                      : h5height === '1'
                        ? 64
                        : h5height === '2'
                          ? 88
                          : cellControl.type == 29
                            ? ''
                            : 'auto',
                }
              : {}
          }
          masterData={masterData}
          rowFormData={() => controls.map(c => Object.assign({}, c, { value: record[c.controlId] }))}
          canedit={cellControl.type === 36 && canEditCheck}
          updateCell={({ value }) => {
            if (cellControl.type !== 36) return;

            onSave({ ...record, [cellControl.controlId]: value }, [cellControl.controlId]);

            if (isEdit) return;
            clearTimeout(timerRef.current);
            timerRef.current = setTimeout(() => {
              submitChildTableCheckData({ isQuickUpdateCheck: true });
            }, 500);
          }}
        />
      );

      return cell;
    };

    if (!isRelateRecordTable) return renderCell;

    // 删除、翻页时复用未变化记录的单元格，避免复杂字段及其布局测量重复执行。
    // 配置、权限、主记录或回调变化时重建缓存；被移除的记录可随 WeakMap 释放。
    const getCells = _.memoize(record => new Map(sizedColumns.map(item => [item.controlId, renderCell(record, item)])));
    getCells.cache = new WeakMap();
    return (record, item) => getCells(record).get(item.controlId);
  }, [
    appId,
    canEditCheck,
    controls,
    getRowRuleData,
    h5height,
    isEdit,
    isRelateRecordTable,
    masterData,
    onSave,
    projectId,
    sheetSwitchPermit,
    sizedColumns,
    submitChildTableCheckData,
    worksheetId,
    from,
  ]);

  useEffect(() => {
    const total = dataSource.length;

    if (!showExpand || total <= INITIAL_EXPAND_RENDER_COUNT) {
      return;
    }

    const useAnimationFrame = typeof window.requestAnimationFrame === 'function';
    let nextCount = INITIAL_EXPAND_RENDER_COUNT;
    let frame;

    const renderNext = () => {
      const update = () => {
        nextCount = Math.min(nextCount + EXPAND_RENDER_STEP, total);
        setRenderState({ key: renderKey, count: nextCount });

        if (nextCount < total) {
          renderNext();
        }
      };

      frame = useAnimationFrame ? window.requestAnimationFrame(update) : window.setTimeout(update, 16);
    };

    renderNext();

    return () => {
      if (useAnimationFrame) {
        window.cancelAnimationFrame(frame);
      } else {
        window.clearTimeout(frame);
      }
    };
  }, [dataSource.length, renderKey, showExpand]);

  useEffect(() => {
    if (!showExpand || !tableRef.current) return;

    const tableRoot = tableRef.current;

    const updateTableBodyHeight = () => {
      const bodyHeight = getTableBodyHeight(tableRoot);

      if (bodyHeight) {
        tableRoot.style.setProperty('--mobile-table-body-height', `${bodyHeight}px`);
      }
    };

    const frame = window.requestAnimationFrame(updateTableBodyHeight);
    const resizeObserver = window.ResizeObserver ? new window.ResizeObserver(updateTableBodyHeight) : null;

    resizeObserver?.observe(tableRoot);
    window.addEventListener('resize', updateTableBodyHeight);

    return () => {
      window.cancelAnimationFrame(frame);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', updateTableBodyHeight);
      tableRoot.style.removeProperty('--mobile-table-body-height');
    };
  }, [showExpand]);

  const changePage = type => {
    if ((type === 'prev' && pageIndex === 1) || (type === 'next' && pageIndex >= totalPage)) {
      return;
    }

    updatePagination({ pageIndex: type === 'prev' ? pageIndex - 1 : pageIndex + 1 });
  };

  const handleTouchStart = event => {
    const touch = event.touches[0];
    const { horizontalScroller, verticalScroller } = getTableScrollers(tableRef.current);

    touchRef.current =
      touch && (horizontalScroller || verticalScroller)
        ? {
            x: touch.clientX,
            y: touch.clientY,
            left: horizontalScroller?.scrollLeft || 0,
            top: verticalScroller?.scrollTop || 0,
            horizontalScroller,
            verticalScroller,
          }
        : null;
  };

  const handleTouchMove = event => {
    const touch = event.touches[0];
    const touchInfo = touchRef.current;

    if (!touch || !touchInfo) return;

    const offsetX = touch.clientX - touchInfo.x;
    const offsetY = touch.clientY - touchInfo.y;
    const absX = Math.abs(offsetX);
    const absY = Math.abs(offsetY);
    const viewportSize = getCurrentViewportSize();
    const isRotateHorizontal = viewportSize.width <= viewportSize.height;

    if (Math.max(absX, absY) < 4 || (!isRotateHorizontal && absY > absX)) return;

    // The rotated popup swaps the visible axes, so map the dominant swipe back to the table scroller.
    if (isRotateHorizontal && absX > absY) {
      const { verticalScroller } = touchInfo;

      if (!verticalScroller) return;

      const maxTop = verticalScroller.scrollHeight - verticalScroller.clientHeight;
      const nextTop = Math.max(0, Math.min(maxTop, touchInfo.top + offsetX));

      if (nextTop === verticalScroller.scrollTop) return;

      verticalScroller.scrollTop = nextTop;
    } else {
      const { horizontalScroller } = touchInfo;

      if (!horizontalScroller) return;

      const offset = isRotateHorizontal && absY > absX ? offsetY : offsetX;
      const maxLeft = horizontalScroller.scrollWidth - horizontalScroller.clientWidth;
      const nextLeft = Math.max(0, Math.min(maxLeft, touchInfo.left - offset));

      if (nextLeft === horizontalScroller.scrollLeft) return;

      horizontalScroller.scrollLeft = nextLeft;
    }

    if (event.cancelable) {
      event.preventDefault();
    }

    event.stopPropagation();
  };

  const clearTouch = () => {
    touchRef.current = null;
  };

  return (
    <Fragment>
      <div
        ref={tableRef}
        className="flex overflowHidden"
        style={{ minHeight: 0 }}
        onTouchStartCapture={showExpand ? handleTouchStart : undefined}
        onTouchMoveCapture={showExpand ? handleTouchMove : undefined}
        onTouchEndCapture={showExpand ? clearTouch : undefined}
        onTouchCancelCapture={showExpand ? clearTouch : undefined}
      >
        <TableWrap
          className="mobileRelationTable"
          $controlStyles={controlStyles}
          tableLayout="fixed"
          // 移动端没有行悬停高亮，关闭内部 hover 状态更新，避免点击前额外刷新宽表单元格。
          rowHoverable={false}
          rowClassName={record =>
            cx(lineHeightInfo[h5height], {
              errorRow: _.some(controls, v => cellErrors[record.rowid + '-' + v.controlId]),
            })
          }
          $h5height={h5height}
          $noData={_.isEmpty(dataSource)}
          $showExpand={showExpand}
          $showHeader={showHeader}
          pagination={false}
          showHeader={showHeader}
          dataSource={renderDataSource}
          scroll={
            showExpand
              ? { x: tableScrollX, y: 'var(--mobile-table-body-height, calc(100% - 40px))' }
              : { x: tableScrollX }
          }
          rowKey="rowid"
          columns={columns.map(item => ({
            dataIndex: item.controlId,
            title: (
              <div className={`ellipsis control-head-${item.controlId}`}>
                <span className="controlName ellipsis">{item.controlName}</span>
              </div>
            ),
            align: 'left',
            className: `${item.className} mobileTableItem control-val-${item.controlId}`,
            textWrap: 'word-break',
            width: item.width || 180,
            onCell: () => {
              return {
                style: {
                  maxWidth: item.width || 180,
                  minWidth: item.width || 180,
                },
              };
            },
            render: (text, record) => {
              if (item.controlId === 'select') {
                return (
                  <Checkbox
                    className="batchSelectCheckbox"
                    checked={selectedRowIds.includes(record.rowid)}
                    onClick={event => event.stopPropagation()}
                    onChange={selected => onSelectRow(record.rowid, selected)}
                  />
                );
              }

              if (item.controlId === 'delete') {
                const allowDelete =
                  /^temp/.test(record.rowid) ||
                  (allowcancel && (useUserPermission && !!recordId ? record.allowdelete : true));
                return allowDelete ? (
                  <div
                    className="action"
                    onClick={event => {
                      event.stopPropagation();
                      if (isRelateRecordTable) {
                        onRequestRemoveRelation(record.rowid);
                      } else {
                        onDelete(record.rowid);
                      }
                    }}
                  >
                    <i className={cx('icon Font16 Red', isRelateRecordTable ? 'icon-link_Dismiss' : 'icon-trash')}></i>
                  </div>
                ) : null;
              }

              return getCellContent(record, item);
            },
          }))}
          onRow={(record, index) => {
            return {
              onClick: event => {
                event.stopPropagation();
                onOpen((pageIndex - 1) * pageSize + +index);
              },
            };
          }}
        ></TableWrap>
      </div>
      {!isEdit && _.isEmpty(rows) && <div className="textTertiary mTop15 bold">{_l('暂无记录')}</div>}
      {totalPage > 1 && (
        <Pagination className="Font14">
          <div className={cx('prev mLeft16', { disabled: pageIndex === 1 })} onClick={() => changePage('prev')}>
            {_l('上一页')}
          </div>
          <div className="flex textPrimary Font15">
            <span className="colorPrimary bold">{pageIndex}</span>/<span>{totalPage}</span>
          </div>
          <div className={cx('next mRight16', { disabled: pageIndex >= totalPage })} onClick={() => changePage('next')}>
            {_l('下一页')}
          </div>
        </Pagination>
      )}
    </Fragment>
  );
});

function TableComponent(props) {
  const [removeRelationRowId, setRemoveRelationRowId] = useState();
  const requestRemoveRelation = useCallback(rowId => setRemoveRelationRowId(rowId), []);

  // 弹层开关不改变表格数据，避免宽表的所有单元格跟随弹层重新渲染。
  return (
    <Fragment>
      <TableContent {...props} onRequestRemoveRelation={requestRemoveRelation} />
      {props.isRelateRecordTable && (
        <MobileConfirmPopup
          confirmText={_l('取消关联')}
          confirmType="delete"
          title={_l('你确定要取消关联吗？')}
          closeOnMaskClick
          visible={removeRelationRowId !== undefined}
          onCancel={() => setRemoveRelationRowId(undefined)}
          onConfirm={() => {
            const rowId = removeRelationRowId;

            setRemoveRelationRowId(undefined);
            props.onDelete?.(rowId);
          }}
        />
      )}
    </Fragment>
  );
}

export { TableComponent };

TableComponent.propTypes = {
  controls: PropTypes.array, //子表值字段
  rows: PropTypes.array, // 子表记录
  isEdit: PropTypes.bool, // 是否可编辑
  sheetSwitchPermit: PropTypes.array, // 权限
  masterData: PropTypes.object, //主记录数据
  worksheetId: PropTypes.string,
  projectId: PropTypes.string,
  controlPermission: PropTypes.object, // 字段权限
  showControls: PropTypes.array, // 展示字段
  showExpand: PropTypes.bool,
  showHeader: PropTypes.bool,
  h5height: PropTypes.oneOf(['0', '1', '2', '3']), // 行高
  onSave: PropTypes.func, // 保存
  submitChildTableCheckData: PropTypes.func, // 更新检查项字段
  updatePagination: PropTypes.func,
  onOpen: PropTypes.func,
  onSelectRow: PropTypes.func,
  isRelateRecordTable: PropTypes.bool,
  isBatchOperate: PropTypes.bool,
  selectedRowIds: PropTypes.arrayOf(PropTypes.string),
};

const mapStateToProps = state => ({
  pagination: state.pagination,
});

const mapDispatchToProps = dispatch => ({
  updatePagination: bindActionCreators(actions.updatePagination, dispatch),
});

export default connect(mapStateToProps, mapDispatchToProps)(TableComponent);
