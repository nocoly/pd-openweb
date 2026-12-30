import React from 'react';
import _ from 'lodash';
import { match } from 'path-to-regexp';
import { Icon } from 'ming-ui';
import { Notification } from 'ming-ui/antd-components';
import { renderBtnList } from 'ming-ui/functions/mdNotification';
import { getAttachmentExportReportKey } from 'src/pages/worksheet/common/WorksheetBody/ImportDataFromExcel/ErrorDialog/reportLink';
import { navigateTo } from 'src/router/navigation/navigateTo';
import { sanitizePostMessageHtml } from 'src/utils/core/sanitizeHtml';
import { CHAT_EVENT } from 'src/utils/domain/chat/events';
import { emitter } from 'src/utils/platform/browser/dom';
import { downloadFile } from 'src/utils/platform/browser/download';
import { getPathWithoutSubPath } from 'src/utils/platform/navigation/path';

const integrationParams = match('/integrationConnect/:id?/:tab?');

const getSafeNoticeLink = link => {
  if (!link) return '';

  try {
    const url = new URL(link, window.location.origin);
    return ['http:', 'https:'].includes(url.protocol) ? link : '';
  } catch {
    return '';
  }
};

function addWebUrlForWorksheetHref(content = '') {
  const webUrl = _.get(md, 'global.Config.WebUrl', '');

  if (!content || !webUrl) return content;

  return content.replace(/href=(['"])(\/worksheet\/[^'"]*?)\1/gi, (matched, quote, href = '') => {
    if (/^https?:\/\//i.test(href)) {
      return matched;
    }

    const baseUrl = webUrl.replace(/\/$/, '');
    return `href=${quote}${baseUrl}${href}${quote}`;
  });
}

export default function customNotice({ openImportErrorModal, enableBackgroundJobs = false }) {
  const { socket } = window.IM || {};

  if (socket) {
    const handleNoticeLink = function (evt) {
      if ($(evt.target).closest('.customNotification').length) {
        const rawHref = $(evt.target).closest('a').attr('href') || '';
        const href = rawHref.toLocaleLowerCase();

        const stop = () => {
          evt.preventDefault();
          evt.stopImmediatePropagation();
        };

        if (href.indexOf('exportattachmentserrorpage/') > -1) {
          const fileKey = getAttachmentExportReportKey(rawHref);
          if (!fileKey) return;
          stop();
          openImportErrorModal({ fileKey, isAttachmentExport: true });
          return;
        }

        if (href.indexOf('worksheetexcel') > -1) {
          const downloadUrl = `${__api_server__.main + href}`;

          window.open(downloadFile(downloadUrl));
          stop();
          return;
        }

        if (href.indexOf('excelerrorpage') > -1) {
          const id = href.slice(href.indexOf('excelerrorpage') + 15).split('/');

          openImportErrorModal({ fileKey: id[0] });
          stop();
        }

        if (href.indexOf('excelbatcherrorpage') > -1) {
          const id = href.slice(href.indexOf('excelbatcherrorpage') + 15).split('/');

          openImportErrorModal({ fileKey: id[1], isBatch: true });
          stop();
        }

        if (href.indexOf('applang') > -1) {
          navigateTo(`/app/${href.match(/applang\/(.*)/)[1]}/settings/language`);
          stop();
          return;
        }

        if (href.indexOf('importattachmentserrorpage') > -1) {
          const arr = href.split('/');

          openImportErrorModal({ fileKey: arr[arr.length - 1], isAttachmentImport: true });
          stop();
        }
      }
    };

    $('body').on('click', 'a', handleNoticeLink);

    const handleNotice = data => {
      const { id, status, title, msg, link, linkText, color, type, jobId } = data;
      const { params } = integrationParams(getPathWithoutSubPath(location.pathname)) || {};
      // 主站仅在排队或处理中提供后台作业入口，其他状态及独立入口沿用通知链接。
      const isBackgroundJob = enableBackgroundJobs && Boolean(jobId) && status === 1;
      let action = '';
      const formatMsg = addWebUrlForWorksheetHref(msg);
      const safeFormatMsg = sanitizePostMessageHtml(formatMsg);
      const safeLink = getSafeNoticeLink(link);
      const linkBtn = {
        text: linkText || _l('查看详情'),
        onClick: () => {
          if (isBackgroundJob) {
            emitter.emit(CHAT_EVENT.OPEN_BACKGROUND_JOBS);
          } else {
            window.open(safeLink, '_blank', 'noopener,noreferrer');
          }
        },
      };

      if (status === 1) {
        action = 'info';
      } else if (status === 2) {
        action = 'success';
      } else if (status === 3) {
        action = 'warning';
      } else {
        action = 'error';
      }

      // api集成导入升级 type=2 导出，type=101 api导入，type=102 api升级
      if (status === 2 && type === 102 && !_.isEmpty(params) && params.id === data.id) {
        setTimeout(() => {
          window.location.reload();
        }, 200);
      }

      // 引用关系--工作流模块
      if (status === 2 && type === 201) {
        setTimeout(() => {
          emitter.emit('refreshReference');
        }, 200);
      }

      Notification[action]({
        key: id,
        className: 'customNotification',
        closeIcon: <Icon icon="close" className="Font20 textTertiary hoverColorPrimary" />,
        duration: 5,
        message: title,
        description: <div dangerouslySetInnerHTML={{ __html: safeFormatMsg }} />,
        loading: status === 1,
        actions: isBackgroundJob || safeLink ? renderBtnList([linkBtn]) : undefined,
        color,
        onBtnClick: () => {
          Notification.close(id);
        },
      });
    };

    socket.on('custom', handleNotice);
    return () => {
      $('body').off('click', 'a', handleNoticeLink);
      socket.off('custom', handleNotice);
    };
  }
}
