import React, { Component, lazy, Suspense } from 'react';
import cx from 'classnames';
import _ from 'lodash';
import PropTypes from 'prop-types';
import styled from 'styled-components';
import { Icon } from 'ming-ui';
import { Flex, Modal, Tooltip } from 'ming-ui/antd-components';
import useFunctionWrapComponent from 'ming-ui/hooks/useFunctionWrapComponent';
import worksheetApi from 'src/api/worksheet';
import WorksheetItem from 'src/pages/worksheet/components/DialogImportExcelCreate/SetImportExcelCreateWorksheetOrApp/WorksheetItem';
import ReportContent from './ReportContent';

const AttachmentExportReport = lazy(() => import('./AttachmentExportReport'));
const MODAL_STYLES = {
  container: { height: 560 },
  body: { display: 'flex', flexDirection: 'column' },
};
const SHEET_STYLE = { flexShrink: 0 };
const BatchContent = styled(Flex)`
  flex: 1;
  min-height: 0;
  .workSheetViewsWrapper::before {
    background-image: linear-gradient(to right, var(--color-background-card) 30%, transparent 100%);
  }
  .workSheetViewsWrapper::after {
    background-image: linear-gradient(to left, var(--color-background-card) 30%, transparent 100%);
  }
`;

export default class ImportErrorModal extends Component {
  static propTypes = {
    fileKey: PropTypes.string,
    isBatch: PropTypes.bool,
    isAttachmentImport: PropTypes.bool,
    isAttachmentExport: PropTypes.bool,
    onClose: PropTypes.func,
  };

  constructor(props) {
    super(props);
    this.state = {
      complete: false,
      data: {},
      currentSheetInfo: {},
    };
  }

  componentDidMount() {
    if (this.props.isAttachmentExport) return;
    if (this.props.isBatch) {
      this.getBatchErrorLog();
    } else if (this.props.isAttachmentImport) {
      this.getAttachmentErrorLog();
    } else {
      this.getSuccess();
    }
  }

  getSuccess() {
    const { fileKey } = this.props;
    const requestData = { randomKey: fileKey };

    window
      .mdyAPI('', '', requestData, {
        ajaxOptions: {
          type: 'GET',
          url: `${md.global.Config.WorksheetDownUrl}/ExportExcel/GetSuccessCount`,
        },
        customParseResponse: true,
      })
      .then(result => {
        this.setState({
          complete: true,
          data: result.data || {},
        });
      });
  }

  getBatchErrorLog = () => {
    const { fileKey } = this.props;
    const requestData = { randomKey: fileKey };

    window
      .mdyAPI('', '', requestData, {
        ajaxOptions: {
          type: 'GET',
          url: `${md.global.Config.WorksheetDownUrl}/ExportExcel/GetImportLogs`,
        },
        customParseResponse: true,
      })
      .then(result => {
        const data = (result.data || []).map(it => ({
          ...it,
          sheetName: it.worksheetName,
          sheetId: it.worksheetId,
        }));
        const errorData = data.filter(it => it.errorCount);
        this.setState({
          complete: true,
          data,
          currentSheetInfo: errorData[0] || data[0] || {},
          selectedImportSheetIds: errorData.map(it => it.worksheetId),
        });
      });
  };

  getAttachmentErrorLog = () => {
    const { fileKey } = this.props;

    worksheetApi.getImportByAttachmentsLog({ randomKey: fileKey }).then(res => {
      res && this.setState({ complete: true, data: res });
    });
  };

  renderTitle = () => {
    const { isBatch } = this.props;
    const { currentSheetInfo = {} } = this.state;
    const temp = _.isEmpty(currentSheetInfo)
      ? this.state.data[0]
      : _.find(this.state.data, it => it.worksheetId === currentSheetInfo.worksheetId) || {};
    const data = (isBatch ? temp : this.state.data) || {};
    const { addCount = 0, errorCount, repeatCount, skipCount, updateCount = 0, repeated } = data;

    const formatNum = num => {
      return num.toString().replace(/(\d{1,3})(?=(?:\d{3})+$)/g, '$1,');
    };

    const aCount = addCount;
    const eCount = errorCount;
    const rCount = repeatCount;
    const sCount = skipCount;
    const uCount = updateCount;
    const txt1 = [
      repeated !== 3 ? _l('新增%0行', formatNum(aCount)) : '',
      uCount || repeated === 3 ? _l('更新%0行', formatNum(uCount)) : '',
      eCount ? _l('其中%0行错误', formatNum(eCount)) : '',
    ]
      .filter(o => o)
      .join(', ');
    const txt2 =
      sCount && rCount && sCount - rCount
        ? '；' + _l('跳过%0行（%1行重复，%2行错误）', formatNum(sCount), formatNum(rCount), formatNum(sCount - rCount))
        : sCount && rCount
          ? '；' + _l('跳过%0行重复', formatNum(sCount))
          : sCount
            ? '；' + _l('跳过%0行错误', formatNum(sCount))
            : '';

    return txt1 + txt2;
  };

  renderBatchExcelImport = () => {
    const { data, currentSheetInfo, selectedImportSheetIds = [] } = this.state;
    const temp = _.find(data, it => it.worksheetId === currentSheetInfo.worksheetId) || {};
    return (
      <BatchContent vertical gap={16}>
        <div style={SHEET_STYLE}>
          <WorksheetItem
            excelDetailData={data}
            currentSheetInfo={currentSheetInfo}
            selectedImportSheetIds={selectedImportSheetIds}
            updateCurrentSheetInfo={data => {
              this.setState({ currentSheetInfo: data });
            }}
            updateSelectedImportSheetIds={data => {
              this.setState({ selectedImportSheetIds: data });
            }}
            disabled={true}
          />
        </div>
        {this.renderExcelImport(temp.excelLogs)}
      </BatchContent>
    );
  };

  // 附件导入报告的统计、明细和下载入口。
  renderAttachmentImport = () => {
    const { fileKey } = this.props;
    const { createRowCount, updateRowCount, failAttachment, logs = [] } = this.state.data;

    const onDownload = () => {
      worksheetApi.downImportByAttachmentsLog({ randomKey: fileKey }).then(res => {
        res && window.open(res);
      });
    };

    return (
      <ReportContent
        summary={_l('新增%0行记录，更新%1行记录，其中%2个附件导入失败', createRowCount, updateRowCount, failAttachment)}
        downloadProps={{ onClick: onDownload }}
      >
        {logs.map((item, index) => {
          return (
            <Flex key={index} gap={8} wrap>
              <span className="Bold textPrimary">{item.fileName}</span>
              <span>{item.errorMessage}</span>
            </Flex>
          );
        })}
      </ReportContent>
    );
  };

  renderExcelImport = (errorLogs = []) => {
    const { fileKey, isBatch } = this.props;
    const { currentSheetInfo } = this.state;

    return (
      <ReportContent
        summary={
          <Flex align="center" gap={4}>
            <span>{this.renderTitle()}</span>
            <Tooltip
              title={_l('错误单元格分两种，非留白和留白类错误，留白类错误在错误报告中红字提示')}
              placement="bottom"
            >
              <Icon icon="help" className="Font14 pointer textTertiary" />
            </Tooltip>
          </Flex>
        }
        downloadProps={{
          href: `${md.global.Config.WorksheetDownUrl}/ExportExcel/LoadErrorLog?randomKey=${fileKey}${
            isBatch ? '&worksheetId=' + currentSheetInfo.sheetId : ''
          }`,
          target: '_blank',
          rel: 'noopener noreferrer',
        }}
      >
        {errorLogs.map((item, index) => {
          return (
            <Flex key={index} gap={8} wrap>
              <span className={item.logLvl !== 1 ? 'Red' : 'textTertiary'}>({_l('第%0行', item.rowNumber)})</span>
              <span className={cx('Bold', item.logLvl !== 1 ? 'Red' : 'textPrimary')}>{item.columnName}</span>
              <span className={cx({ Red: item.logLvl !== 1 })}>{item.describe}</span>
            </Flex>
          );
        })}
      </ReportContent>
    );
  };

  render() {
    const { isBatch, isAttachmentImport, isAttachmentExport, onClose } = this.props;
    const { complete, data } = this.state;
    if (!complete && !isAttachmentExport) return null;

    return (
      <Modal
        rootClassName="importErrorDialog"
        open
        mask={{ closable: true }}
        keyboard
        width={640}
        styles={MODAL_STYLES}
        title={_l('错误报告')}
        footer={null}
        onCancel={onClose}
      >
        {isBatch ? (
          this.renderBatchExcelImport()
        ) : isAttachmentExport ? (
          <Suspense fallback={null}>
            <AttachmentExportReport fileKey={this.props.fileKey} />
          </Suspense>
        ) : isAttachmentImport ? (
          this.renderAttachmentImport()
        ) : (
          this.renderExcelImport(data.excelLogs)
        )}
      </Modal>
    );
  }
}

export function useErrorDialog() {
  return useFunctionWrapComponent(ImportErrorModal);
}
