import React, { Component, Fragment } from 'react';
import cx from 'classnames';
import _ from 'lodash';
import PropTypes from 'prop-types';
import { Icon, ScrollView } from 'ming-ui';
import { Button, Dropdown, Modal, Radio, Tooltip } from 'ming-ui/antd-components';
import './index.less';

const TITLE_LINE_ITEMS = Array.from({ length: 10 }, (_, index) => ({ key: String(index), label: index + 1 }));

export default class ImportConfig extends Component {
  static propTypes = {
    hideImportConfig: PropTypes.func,
    nextStep: PropTypes.func,
    fileList: PropTypes.any,
    fileName: PropTypes.string,
    isTemplateFile: PropTypes.bool,
  };
  constructor(props) {
    super(props);
    let maxColumn = 4;
    if (!props.isTemplateFile)
      this.props.fileList.forEach(sheetItem => {
        sheetItem.rows.forEach(item => {
          if (item.rowNumber < 10 && item.cells.length > maxColumn) {
            maxColumn = item.cells.length;
          }
        });
        for (let i = 0; i < maxColumn; i++) {
          sheetItem.rows.forEach(rowItem => {
            if (!rowItem.cells[i]) {
              rowItem.cells.push({ columnNumber: i, value: '' });
            }
          });
        }
      });
    let maxColumnNumber = 0; // 获取第一个sheet 中实际列数最多的一行(第一列不为空且有值的列数最多)
    let maxValidColumn = 0; // 单行有效列数
    const worksheetExcelImportDataLimitCount = md.global.SysSettings.worksheetExcelImportDataLimitCount || 20000;
    const defaultSelectImportSheetIndex = _.findIndex(
      this.props.fileList,
      item => item.state && item.total <= worksheetExcelImportDataLimitCount,
    );
    const defaultSheet = this.props.fileList[defaultSelectImportSheetIndex];
    const defaultRows = props.isTemplateFile ? defaultSheet?.rows || [] : this.props.fileList[0].rows;
    defaultRows.forEach(rowItem => {
      if (rowItem.rowNumber < 10) {
        let validCells = rowItem.cells;

        if (_.findIndex(rowItem.cells, item => !item.value) > -1) {
          validCells = _.slice(
            rowItem.cells,
            0,
            _.findIndex(rowItem.cells, item => !item.value),
          );
        }

        const validColumnCount = props.isTemplateFile
          ? rowItem.cells.filter(item => item.value).length
          : validCells.length;

        if ((props.isTemplateFile || rowItem.cells[0].value) && validColumnCount > maxValidColumn) {
          maxValidColumn = validColumnCount;
          maxColumnNumber = rowItem.rowNumber;
        }
      }
    });

    const selectRow = Object.assign(
      {},
      defaultSelectImportSheetIndex !== -1
        ? props.isTemplateFile
          ? defaultSheet.rows.find(row => row.rowNumber === maxColumnNumber)
          : defaultSheet.rows[maxColumnNumber]
        : {},
    );

    if (
      !props.isTemplateFile &&
      defaultSelectImportSheetIndex !== -1 &&
      _.findIndex(this.props.fileList[defaultSelectImportSheetIndex].rows[maxColumnNumber].cells, item => !item.value) >
        -1
    ) {
      selectRow.cells = _.slice(
        selectRow.cells,
        0,
        _.findIndex(
          this.props.fileList[defaultSelectImportSheetIndex].rows[maxColumnNumber].cells,
          item => !item.value,
        ),
      ).filter(item => item.value);
    }

    this.state = {
      fileList: props.fileList || [],
      titleLine: maxColumnNumber + 1,
      importSheetIndex: _.get(this.props.fileList[defaultSelectImportSheetIndex] || {}, 'sheetNumber'), // 默认第一个可用工作表
      selectRow,
      showCancelDialog: false, // 取消弹层
    };
  }

  onChange = value => {
    const { fileList, isTemplateFile } = this.props;
    const selectSheet = _.find(fileList, item => item.sheetNumber === value);
    let maxColumnNumber = 0; // 获取第一个sheet 中实际列数最多的一行
    let maxValidColumn = 0; // 单行有效列数
    let maxValidColumnRow = {}; // 有效列最多的一行

    selectSheet.rows.forEach(rowItem => {
      if (rowItem.rowNumber < 10) {
        let validCells = rowItem.cells;

        if (_.findIndex(rowItem.cells, item => !item.value) > -1) {
          validCells = _.slice(
            rowItem.cells,
            0,
            _.findIndex(rowItem.cells, item => !item.value),
          );
        }

        const validColumnCount = isTemplateFile ? rowItem.cells.filter(item => item.value).length : validCells.length;

        if ((isTemplateFile || rowItem.cells[0].value) && validColumnCount > maxValidColumn) {
          maxValidColumn = validColumnCount;
          maxColumnNumber = rowItem.rowNumber;
          maxValidColumnRow = { ...rowItem, cells: isTemplateFile ? rowItem.cells : validCells };
        }
      }
    });

    this.setState({
      importSheetIndex: value,
      titleLine: maxColumnNumber + 1,
      hoverIndex: maxColumnNumber + 1,
      selectRow: maxValidColumnRow,
    });
  };

  selectLine(rowItem, rowIndex) {
    if (!rowItem) return;
    let selectCells = Object.assign({}, rowItem).cells;

    if (!this.props.isTemplateFile && _.findIndex(rowItem.cells, item => !item.value) > -1) {
      selectCells = _.slice(
        rowItem.cells,
        0,
        _.findIndex(rowItem.cells, item => !item.value),
      );
    }

    const selectRow = {
      ...rowItem,
      cells: selectCells,
    };
    this.setState({ titleLine: (this.props.isTemplateFile ? rowItem.rowNumber : rowIndex) + 1, selectRow });
  }

  //行数超2w行提示
  renderTooltip(item) {
    return (
      <Tooltip
        title={
          <span>
            {item.state
              ? _l(
                  '当前sheet行数超过单次导入上限（%0行），无法导入。',
                  md.global.SysSettings.worksheetExcelImportDataLimitCount || 20000,
                )
              : _l('当前工作表剩余总行数不足，无法导入此sheet。')}
          </span>
        }
        placement="bottom"
      >
        <span className="icon-error1 Font18" />
      </Tooltip>
    );
  }

  render() {
    const { fileName, fileList, hideImportConfig, isTemplateFile } = this.props;
    const { importSheetIndex, titleLine, selectRow, showCancelDialog, hoverIndex } = this.state;
    const selectSheet = _.find(fileList, item => item.sheetNumber === importSheetIndex) || {};
    const worksheetExcelImportDataLimitCount = md.global.SysSettings.worksheetExcelImportDataLimitCount || 20000;

    // 普通导入沿用原有空行处理，模板快照保留接口返回的行号和列内容。
    if (!isTemplateFile) {
      const emptyRows = (selectSheet.rows || []).filter(item => !(item.cells || []).some(cell => cell.value));
      const rows = (selectSheet.rows || []).filter(item => (item.cells || []).some(cell => cell.value));
      selectSheet.rows = rows.concat(emptyRows);
      selectSheet.rows.forEach((item, index) => {
        item.rowNumber = index;
      });
    }

    const columnCount = isTemplateFile
      ? Math.max(4, ...(selectSheet.rows || []).map(row => row.cells.length))
      : selectSheet.rows?.[0]?.cells.length || 0;
    const hasSheetImport = _.findIndex(fileList, item => item.state) > -1;

    return (
      <Fragment>
        <Modal
          rootClassName="workSheetImportExcel"
          open
          mask={{ closable: false }}
          keyboard
          width={960}
          title={isTemplateFile ? _l('选择模板导入内容') : _l('导入数据 - 选择内容（2/3）')}
          footer={null}
          styles={{
            container: { height: 560, paddingInline: 0 },
            header: { paddingInline: 24 },
          }}
          onCancel={hideImportConfig}
        >
          <div className="flexColumn h100">
            <div className="importConfigure flexRow flex">
              <div className="excelInfo h100 flexColumn">
                <div className="mLeft24 bold ellipsis Font15 mTop10" title={fileName}>
                  {fileName}
                </div>
                <ScrollView className="flex mTop15">
                  {fileList.map(item => {
                    const disabled = !item.state || item.total > worksheetExcelImportDataLimitCount;
                    return (
                      <div
                        key={item.sheetNumber}
                        className={cx('sheetItem Block', {
                          bgColorPrimaryTransparent: !disabled && item.sheetNumber === importSheetIndex,
                        })}
                      >
                        <Radio
                          value={item.sheetNumber}
                          children={disabled ? this.renderTooltip(item) : null}
                          checked={item.sheetNumber === importSheetIndex}
                          disabled={disabled}
                          size="small"
                          onChange={event => this.onChange(event.target.value, event)}
                          title={item.sheetName}
                        >
                          {item.sheetName}
                        </Radio>
                      </div>
                    );
                  })}
                </ScrollView>
              </div>
              {hasSheetImport && importSheetIndex >= 0 ? (
                <div className="importInfo mLeft24 mRight24 flex flexColumn">
                  <div className="excelTitle mTop10">
                    <span className="mRight12 textTertiary">{_l('选择表头:')}</span>
                    <span>{_l('第')}</span>
                    <Dropdown
                      trigger={['click']}
                      placement="bottom"
                      menu={{
                        items: isTemplateFile
                          ? selectSheet.rows
                              .filter(row => row.rowNumber < 10)
                              .map(row => ({ key: String(row.rowNumber), label: row.rowNumber + 1 }))
                          : TITLE_LINE_ITEMS,
                        selectable: true,
                        selectedKeys: [String(titleLine - 1)],
                        style: { minWidth: 50 },
                        onClick: ({ key }) => {
                          const rowIndex = Number(key);
                          this.selectLine(
                            selectSheet.rows.find(row => row.rowNumber === rowIndex),
                            rowIndex,
                          );
                        },
                      }}
                    >
                      <input readOnly value={titleLine} className="TxeCenter InlineBlock pointer" />
                    </Dropdown>
                    <span> {_l('行')}</span>
                    <span className="columnNumber mLeft8 mRight10">
                      {_l('共%0列有效', _.isEmpty(selectRow) ? 0 : selectRow.cells.length)}
                    </span>
                    <Tooltip
                      title={
                        isTemplateFile
                          ? _l('将按所选表头的列名和顺序校验导入文件。')
                          : _l(
                              '只有表头下方的数据才会被导入;表头字段不得为空，否则将导致空值字段之后的字段无法被导入。',
                            )
                      }
                      placement="bottom"
                    >
                      <span className="label">
                        <Icon icon="error1" className="Font15 textTertiary" />
                      </span>
                    </Tooltip>
                  </div>
                  <div className="flex mTop15">
                    <div className="excelDetailBox">
                      <table
                        cellSpacing="0"
                        cellPadding="0"
                        style={{
                          width: columnCount * 150 + 60,
                        }}
                      >
                        <tbody>
                          {selectSheet.rows
                            .filter(item => item.rowNumber < 10)
                            .map(rowItem => (
                              <tr
                                key={'tr-' + rowItem.rowNumber}
                                onClick={() => this.selectLine(rowItem, rowItem.rowNumber)}
                                onMouseEnter={() => this.setState({ hoverIndex: rowItem.rowNumber + 1 })}
                                onMouseLeave={() => this.setState({ hoverIndex: titleLine })}
                              >
                                <td className="index pointer">
                                  {titleLine === rowItem.rowNumber + 1 && (
                                    <span className="excelTitleImg">{_l('表头')}</span>
                                  )}
                                  {titleLine !== rowItem.rowNumber + 1 && hoverIndex === rowItem.rowNumber + 1 && (
                                    <span className="excelTitleHoverImg">{_l('表头')}</span>
                                  )}
                                  {titleLine !== rowItem.rowNumber + 1 && hoverIndex !== rowItem.rowNumber + 1 && (
                                    <span>{rowItem.rowNumber + 1}</span>
                                  )}
                                </td>
                                {(isTemplateFile
                                  ? Array.from(
                                      { length: columnCount },
                                      (_, columnIndex) =>
                                        rowItem.cells.find(cell => cell.columnNumber === columnIndex) || { value: '' },
                                    )
                                  : rowItem.cells
                                ).map((item, columnIndex) => (
                                  <td key={'td-' + columnIndex} title={item.value}>
                                    <span className="InlineBlock ellipsis">{item.value}</span>
                                  </td>
                                ))}
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="importInfo hasNoneSheetImport mLeft24 mRight24 flex">{_l('没有可以导入的表')}</div>
              )}
            </div>
            <div className="buttons">
              <Button
                className="mRight16"
                color="default"
                variant="filled"
                onClick={() => this.setState({ showCancelDialog: true })}
              >
                {_l('取消')}
              </Button>
              <Button
                type="primary"
                disabled={
                  !(hasSheetImport && importSheetIndex >= 0) ||
                  (isTemplateFile && !selectRow.cells?.some(item => item.value))
                }
                onClick={() => {
                  if (isTemplateFile || selectSheet.rows[titleLine - 1].cells[0].value) {
                    this.props.nextStep(selectRow, selectSheet);
                  } else {
                    alert(_l('表头第一列不得为空'), 3);
                  }
                }}
              >
                {_l('下一步')}
              </Button>
            </div>
          </div>
        </Modal>

        {showCancelDialog && (
          <Modal
            rootClassName="workSheetCancelDialog"
            open
            mask={{ closable: true }}
            keyboard
            title={_l('您确定要取消导入数据吗？')}
            width={480}
            onOk={hideImportConfig}
            onCancel={() => this.setState({ showCancelDialog: false })}
          />
        )}
      </Fragment>
    );
  }
}
