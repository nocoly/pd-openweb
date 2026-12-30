import React, { useRef, useState } from 'react';
import cx from 'classnames';
import { v4 as uuidv4 } from 'uuid';
import { Button, Flex, Progress, Tag, Tooltip } from 'ming-ui/antd-components';
import webCacheAjax from 'src/api/webCache';
import { formatMsgDate } from 'src/pages/chat/utils';
import { pathCompletion } from 'src/utils/platform/navigation/path';
import { dateConvertToUserZone } from 'src/utils/platform/runtime/timeZone';
import { JOB_STATUS, JOB_TYPE } from '../constants';
import {
  canCancelJob,
  formatDuration,
  getJobSource,
  getJobTitle,
  getJobTypeText,
  getStatusText,
  isSafeFileUrl,
} from '../utils';

const STATUS_COLORS = {
  [JOB_STATUS.QUEUED]: 'warning',
  [JOB_STATUS.COMPLETED]: 'success',
  [JOB_STATUS.FAILED]: 'error',
  [JOB_STATUS.CANCELED]: 'default',
};

const CANCELED_TAG_STYLES = {
  root: {
    color: 'var(--color-text-secondary)',
    backgroundColor: 'var(--color-background-tertiary)',
  },
};

const JobStatus = ({ job }) => {
  if (job.status === JOB_STATUS.PROCESSING) {
    const progressText =
      job.jobType === JOB_TYPE.PERMANENT_DELETE || job.jobType === JOB_TYPE.BATCH_DELETE
        ? _l('%0 条 / %1%', job.processedCount?.toLocaleString() ?? '-', job.progress)
        : `${job.progress}%`;

    return (
      <div className="backendJobProgress flexRow alignItemsCenter">
        <span>{progressText}</span>
        <Progress type="circle" percent={job.progress} size={20} strokeWidth={12} showInfo={false} />
      </div>
    );
  }

  return (
    <Tag
      className="backendJobStatus"
      color={STATUS_COLORS[job.status]}
      variant="filled"
      closable={false}
      styles={job.status === JOB_STATUS.CANCELED ? CANCELED_TAG_STYLES : undefined}
    >
      {getStatusText(job.status)}
    </Tag>
  );
};

export default function JobCard({ job, langList, canceling, onCancel }) {
  const printingRef = useRef(false);
  const [printing, setPrinting] = useState(false);
  const title = getJobTitle(job, langList);
  const source = getJobSource(job);
  const controlNames =
    job.jobType === JOB_TYPE.CALIBRATION ? job.controlNames?.map(name => name || _l('字段已删除')) : undefined;

  const handleDownload = () => {
    if (isSafeFileUrl(job.printFileDownloadPath)) {
      window.open(job.printFileDownloadPath, '_blank', 'noopener,noreferrer');
    }
  };

  const handlePrint = async () => {
    if (printingRef.current || !isSafeFileUrl(job.printFilePreviewPath)) return;
    printingRef.current = true;
    setPrinting(true);

    try {
      const key = uuidv4();
      // 沿用打印预览页的参数缓存，文件已生成，不再提交生成请求。
      await webCacheAjax.add({
        key,
        moduleType: 1,
        value: JSON.stringify({
          appId: job.appId,
          projectId: job.projectId,
          worksheetId: job.worksheetId,
          name: job.printName,
          isDefault: false,
          isBatch: true,
          fileTypeNum: /\.xlsx(?:[?#]|$)/i.test(job.printFilePreviewPath) ? 5 : 2,
          printFilePreviewPath: job.printFilePreviewPath,
        }),
      });
      window.open(
        pathCompletion(`/printForm/${job.appId}/worksheet/preview/print/${key}`),
        '_blank',
        'noopener,noreferrer',
      );
    } catch {
      // 请求异常由接口层统一提示。
    } finally {
      printingRef.current = false;
      setPrinting(false);
    }
  };

  return (
    <div className="backendJobCard">
      <Flex align="center" gap={14} className="pBottom2">
        <div className="backendJobTitle ellipsis flex minWidth0" title={title}>
          {title}
        </div>
        <JobStatus job={job} />
      </Flex>
      <div className="backendJobCardBody">
        {!!controlNames?.length && (
          <div className="backendJobMeta ellipsis" title={controlNames.join('、')}>
            {_l('校准字段：%0', '')}
            {controlNames.map((name, index) => (
              <React.Fragment key={job.controlIds[index]}>
                {index > 0 && '、'}
                <span
                  className={cx({ textError: !job.controlNames[index] })}
                  title={!job.controlNames[index] ? job.controlIds[index] : undefined}
                >
                  {name}
                </span>
              </React.Fragment>
            ))}
          </div>
        )}
        {source && (
          <div className="backendJobMeta ellipsis" title={source}>
            {source}
          </div>
        )}
        <Flex className="backendJobFooter" align="center" justify="space-between" gap={14}>
          <div className="backendJobMeta flexRow alignItemsCenter">
            <span>{getJobTypeText(job.jobType)}</span>
            <span className="mLeft10">{formatMsgDate(dateConvertToUserZone(job.createdAt))}</span>
            {job.status === JOB_STATUS.COMPLETED && job.duration != null && (
              <span className="mLeft10">{formatDuration(job.duration)}</span>
            )}
          </div>
          <Flex className="backendJobActions" align="center" justify="flex-end" gap={20}>
            {job.jobType === JOB_TYPE.TEMPLATE_PRINT && job.status === JOB_STATUS.COMPLETED && (
              <>
                <Tooltip title={!job.printFilePreviewPath ? _l('文件过大，请下载文件本地打印') : undefined}>
                  <span className="inlineFlex">
                    <Button
                      type="link"
                      className="backendJobLink"
                      disabled={!isSafeFileUrl(job.printFilePreviewPath)}
                      loading={printing}
                      onClick={handlePrint}
                    >
                      {_l('打印')}
                    </Button>
                  </span>
                </Tooltip>
                <Button
                  type="link"
                  className="backendJobLink"
                  disabled={!isSafeFileUrl(job.printFileDownloadPath)}
                  onClick={handleDownload}
                >
                  {_l('下载文件')}
                </Button>
              </>
            )}
            {canCancelJob(job) && (
              <Button type="link" className="backendJobCancel" disabled={canceling} onClick={() => onCancel(job)}>
                {canceling ? _l('取消中...') : _l('取消')}
              </Button>
            )}
          </Flex>
        </Flex>
        {job.status === JOB_STATUS.FAILED && job.failureReason && (
          <div className="backendJobFailure">{job.failureReason}</div>
        )}
      </div>
    </div>
  );
}
