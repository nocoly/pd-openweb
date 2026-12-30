import React, { useEffect, useRef } from 'react';
import styled from 'styled-components';
import { Icon, QiniuUpload } from 'ming-ui';
import { Button, Flex } from 'ming-ui/antd-components';
import { getToken } from 'src/utils/services/request/authenticated';
import { alertIfNotUnauthorized } from 'src/utils/services/request/error';

const UPLOAD_BUCKET = 4;
const ICON_BUTTON_STYLE = {
  width: 66,
  height: 66,
  display: 'flex',
  border: '1px dashed var(--color-border-strong)',
  background: 'var(--color-background-card)',
  transition: 'none',
};
const UPLOAD_OPTIONS = {
  multi_selection: false,
  max_file_count: 1,
  filters: { mime_types: [{ extensions: 'png,jpeg,jpg' }] },
  max_file_size: '2m',
  type: 110,
};

const IconButton = styled(Button)`
  padding: 0;
  overflow: hidden;
  .uploadContent {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 64px;
    height: 64px;
    border-radius: 50%;
    overflow: hidden;
  }
  img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .uploadMask {
    position: absolute;
    inset: 0;
    display: none;
    align-items: center;
    justify-content: center;
    &::before {
      content: '';
      position: absolute;
      inset: 0;
      background: var(--color-background-overlay);
      opacity: 0.8;
    }
  }
  .plusIcon {
    position: relative;
    color: var(--color-text-primary);
  }
  &:not(:disabled):hover {
    opacity: 0.6;
    .uploadMask {
      display: flex;
    }
  }
`;

export default function AppIcon({ id, value, onChange, onLoadingChange, disabled, uploading }) {
  const uploaderRef = useRef(null);

  useEffect(() => {
    uploaderRef.current?.disableBrowse(disabled || uploading);
  }, [disabled, uploading]);

  useEffect(
    () => () => {
      uploaderRef.current = null;
    },
    [],
  );

  return (
    <Flex vertical align="start" gap={16}>
      <div className="textSecondary Font12">
        {_l('请上传格式为png、jpeg、jpg的图片，建议尺寸为200*200，文件大小不能超过2M')}
      </div>
      <QiniuUpload
        bucket={UPLOAD_BUCKET}
        options={{
          ...UPLOAD_OPTIONS,
          // 上传器未将取凭证失败转为 Error 事件，这里释放上传状态并清空本次队列。
          getToken: (files, type, args) =>
            getToken(files, type, args, { silent: true })
              .then(tokens => {
                if (!tokens.length) throw new Error(_l('获取上传凭证失败'));
                return tokens;
              })
              .catch(error => {
                if (uploaderRef.current) {
                  uploaderRef.current.disableBrowse(false);
                  onLoadingChange(false);
                  alertIfNotUnauthorized(error, error?.errorMessage || _l('上传失败，请重试'), 2);
                }

                return [];
              }),
        }}
        onInit={up => {
          uploaderRef.current = up;
          up.disableBrowse(disabled || uploading);
        }}
        onAdd={(up, files) => {
          up.disableBrowse(files.length > 0);
          onLoadingChange(files.length > 0);
        }}
        onUploaded={(up, file, response) => {
          onChange({ bucket: UPLOAD_BUCKET, key: response.key, url: file.url || `${file.serverName}${response.key}` });
          up.disableBrowse(false);
          onLoadingChange(false);
        }}
        onError={(up, error, message) => {
          up.disableBrowse(false);
          onLoadingChange(false);
          if (!error.uploadErrorHandled) alert(message || _l('上传失败，请重试'), 2);
        }}
      >
        <IconButton
          id={id}
          style={ICON_BUTTON_STYLE}
          shape="circle"
          loading={uploading}
          disabled={disabled || uploading}
          aria-label={_l('上传图标')}
          icon={
            <span className="uploadContent">
              {value?.url ? (
                <>
                  <img src={value.url} alt={_l('应用图标')} />
                  <span className="uploadMask">
                    <Icon icon="plus" className="Font24 plusIcon" />
                  </span>
                </>
              ) : (
                <Icon icon="plus" className="Font24 plusIcon" />
              )}
            </span>
          }
        />
      </QiniuUpload>
    </Flex>
  );
}
