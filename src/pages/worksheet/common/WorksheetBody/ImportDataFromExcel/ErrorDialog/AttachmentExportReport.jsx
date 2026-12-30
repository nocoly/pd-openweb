import React, { Component } from 'react';
import { LoadDiv } from 'ming-ui';
import { Button, Flex } from 'ming-ui/antd-components';
import worksheetApi from 'src/api/worksheet';
import { ensureAppLangData, getTranslateInfo } from 'src/utils/services/app';
import { alertIfNotUnauthorized } from 'src/utils/services/request/error';
import ReportContent from './ReportContent';

export default class AttachmentExportReport extends Component {
  state = { loading: true, data: null, downloading: false };

  componentDidMount() {
    this.loadReport();
  }

  componentWillUnmount() {
    this.unmounted = true;
  }

  // 翻译包加载失败时由既有服务回退原名，不阻塞报告展示。
  loadReport = async () => {
    if (this.loading || this.unmounted) return;
    this.loading = true;
    this.setState({ loading: true, data: null });
    const data = await worksheetApi.getExportAttachmentsLog({ randomKey: this.props.fileKey }).catch(() => null);
    if (!this.unmounted && data?.resultCode === 1) await ensureAppLangData(data.appId);
    this.loading = false;
    if (!this.unmounted) this.setState({ data, loading: false });
  };

  // 同步标记防止连续点击重复请求，失败后恢复下载入口。
  downloadReport = async () => {
    if (this.downloading || this.unmounted) return;
    this.downloading = true;
    this.setState({ downloading: true });
    try {
      const url = await worksheetApi.downExportAttachmentsLog({ randomKey: this.props.fileKey });
      if (this.unmounted) return;
      if (!url || !/^https?:$/i.test(new URL(url, window.location.origin).protocol)) {
        throw new Error('Invalid report download URL');
      }

      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (error) {
      if (!this.unmounted) alertIfNotUnauthorized(error, _l('下载失败，请稍后重试'), 2);
    } finally {
      this.downloading = false;
      if (!this.unmounted) this.setState({ downloading: false });
    }
  };

  render() {
    const { loading, data, downloading } = this.state;
    if (loading) return <LoadDiv />;
    if (!data) {
      return (
        <Flex vertical align="center" gap={12}>
          <span>{_l('加载失败，请重试')}</span>
          <Button onClick={this.loadReport}>{_l('重试')}</Button>
        </Flex>
      );
    }

    if (data.resultCode !== 1) {
      return <div>{data.resultCode === 7 ? _l('无权限查看错误报告') : _l('报告不存在或已过期')}</div>;
    }

    const { appId, worksheetId, exportedCount, failedRowCount, logs } = data;

    return (
      <ReportContent
        summary={_l('共导出%0个附件，%1条记录的附件导出失败', exportedCount, failedRowCount)}
        downloadProps={{ loading: downloading, onClick: this.downloadReport }}
      >
        {logs.map(item => (
          <div key={`${item.rowId}:${item.controlId}`}>
            <span className="Bold">{item.title}</span>
            {item.controlId && `（${getTranslateInfo(appId, worksheetId, item.controlId).name || item.controlName}）`}
            {`：${item.errorMessage}`}
          </div>
        ))}
      </ReportContent>
    );
  }
}
