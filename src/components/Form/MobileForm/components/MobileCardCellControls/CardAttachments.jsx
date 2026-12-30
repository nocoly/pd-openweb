import React, { useState } from 'react';
import { useMeasure } from 'react-use';
import _ from 'lodash';
import styled from 'styled-components';
import { previewAttachment } from 'worksheet/components/CellControls/Attachments';
import { usePreviewAttachments } from 'src/components/previewAttachments/previewAttachments';
import { getClassNameByExt } from 'src/utils/domain/file/classification';
import RegExpValidator from 'src/utils/domain/validation/expression';
import { shouldLoadAttachmentDetails } from '../../../components/Files/utils';

const THUMBNAIL_WIDTH = 44;
const THUMBNAIL_HEIGHT = 30;
const GAP = 6;
const AttachmentsWrap = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, ${THUMBNAIL_WIDTH}px);
  gap: ${GAP}px;
  width: 100%;
  .attachmentThumbnail {
    display: flex;
    align-items: center;
    justify-content: center;
    height: ${THUMBNAIL_HEIGHT}px;
    overflow: hidden;
    border-radius: 3px;
    background: var(--color-background-tertiary);
    color: var(--color-text-secondary);
    font-size: 13px;
    font-weight: 400;
  }
  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .fileIcon {
    width: 17px;
    height: 20px;
    background-size: contain;
    background-position: center;
    background-repeat: no-repeat;
  }
`;

function Thumbnail({ file, onClick }) {
  const ext = file.ext || file.fileExt || '';
  const url =
    file.previewUrl || file.viewUrl || file.url || (file.serverName && file.key ? file.serverName + file.key : '');
  const [failedUrl, setFailedUrl] = useState('');
  const isPicture = !file.isDelete && RegExpValidator.fileIsPicture(`.${ext.replace(/^\./, '')}`);
  return (
    <div className="attachmentThumbnail" onClick={onClick}>
      {isPicture && url && failedUrl !== url ? (
        <img
          // 按显示尺寸的 3 倍取缩略图，兼顾高密度屏清晰度与流量；仅替换已有缩放尺寸，保留水印、鉴权等参数。
          src={url.replace(
            /([?&|]imageView2\/\d\/w\/)\d+(\/h\/)\d+(?=\/|[&#|]|$)/,
            (_, widthPrefix, heightPrefix) =>
              `${widthPrefix}${THUMBNAIL_WIDTH * 3}${heightPrefix}${THUMBNAIL_HEIGHT * 3}`,
          )}
          alt={file.originalFilename || file.originalFileName || ''}
          onError={() => setFailedUrl(url)}
        />
      ) : (
        <span className={`fileIcon ${getClassNameByExt(ext)}`} />
      )}
    </div>
  );
}

export default function CardAttachments({ value, fallback, showAll = false, maxRows = 2, previewOptions }) {
  const [ref, { width }] = useMeasure();
  const { open: openPreviewAttachments, holder: previewAttachmentsHolder } = usePreviewAttachments();
  const parsed = safeParse(value, 'array');
  const firstFile = _.head(parsed);
  if (shouldLoadAttachmentDetails(value) && !firstFile?.ext && !firstFile?.fileExt) return fallback;

  const files = _.sortBy(
    Array.isArray(parsed)
      ? parsed
      : [].concat(parsed?.attachments || [], parsed?.knowledgeAtts || [], parsed?.attachmentData || []),
    'index',
  );
  const capacity = showAll ? files.length : Math.max(1, Math.floor((width + GAP) / (THUMBNAIL_WIDTH + GAP))) * maxRows;
  const visibleCount = files.length > capacity ? capacity - 1 : files.length;

  const handlePreview = (event, file) => {
    if (!previewOptions) return;
    event.stopPropagation();
    if (file.isDelete) {
      alert(_l('文件已删除'), 3);
      return;
    }

    if ((file.refId || file.refID) && !file.shareUrl) {
      alert(_l('您权限不足，无法预览，请联系管理员或文件上传者'), 3);
      return;
    }

    const availableFiles = files.filter(item => !item.isDelete);
    const attachments = availableFiles.map(item => ({
      ...item,
      fileID: item.fileID || item.fileId || (item.key ? `o_${item.key}` : undefined),
      ext: `.${(item.ext || item.fileExt || '').replace(/^\./, '')}`,
      originalFilename: item.originalFilename || item.originalFileName,
      previewUrl:
        item.previewUrl || item.viewUrl || item.url || (item.serverName && item.key ? item.serverName + item.key : ''),
      refId: item.refId || item.refID,
      origin: item,
    }));
    const index = availableFiles.indexOf(file);
    const { masterData } = previewOptions;
    const master = (_.isFunction(masterData) ? masterData() : masterData) || {};
    previewAttachment({
      ...previewOptions,
      attachments,
      index,
      fileId: attachments[index].fileID,
      allowEdit: !!previewOptions.allowEdit,
      masterWorksheetId: master.worksheetId,
      masterRecordId: master.recordId,
      masterControlId: master.controlId,
      openPreviewAttachments,
    });
  };

  return (
    <AttachmentsWrap ref={showAll ? undefined : ref}>
      {previewAttachmentsHolder}
      {files.slice(0, visibleCount).map(file => (
        <Thumbnail
          key={file.fileID || file.fileId || file.refId || file.refID || file.key}
          file={file}
          onClick={previewOptions ? event => handlePreview(event, file) : undefined}
        />
      ))}
      {files.length > capacity && <div className="attachmentThumbnail">+{files.length - visibleCount}</div>}
    </AttachmentsWrap>
  );
}
