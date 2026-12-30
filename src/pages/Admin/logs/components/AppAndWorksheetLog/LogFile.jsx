import React, { Component } from 'react';
import moment from 'moment';
import { Tooltip } from 'ming-ui/antd-components';
import { downloadFile } from 'src/utils/platform/browser/download';

// 下载走 API 域及其部署前缀，仅在受信任地址上追加现有下载鉴权。
export function getLogFileUrl(downloadUrl) {
  if (!downloadUrl) return '';
  try {
    const base = new URL(__api_server__.main, window.location.origin);
    const url = new URL(downloadUrl, base.href.endsWith('/') ? base.href : `${base.href}/`);
    if (!['http:', 'https:'].includes(url.protocol) || url.origin !== base.origin) return '';
    return downloadFile(url.href);
  } catch {
    return '';
  }
}

export default class LogFile extends Component {
  render() {
    const { downloadFileName, downloadUrl, downloadExpireTime } = this.props;
    if (!downloadFileName) return null;
    const expired =
      downloadExpireTime && moment(downloadExpireTime, 'YYYY-MM-DD HH:mm:ss', true).valueOf() <= Date.now();
    const url = getLogFileUrl(downloadUrl);

    if (expired || !url) {
      return (
        <Tooltip title={expired ? _l('文件已过期') : undefined}>
          <span className="textTertiary">{downloadFileName}</span>
        </Tooltip>
      );
    }

    return (
      <a href={url} target="_blank" rel="noopener noreferrer">
        {downloadFileName}
      </a>
    );
  }
}
