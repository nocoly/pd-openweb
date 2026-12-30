import React, { createContext, lazy, Suspense, useCallback, useContext, useEffect, useMemo, useRef } from 'react';
import { ZIndexContext } from 'ming-ui/antd-components';
import useFunctionWrapComponent, { openFunctionWrapComponent } from 'ming-ui/hooks/useFunctionWrapComponent';

const LoadableAttachmentsPreview = lazy(() => import('src/pages/kc/common/AttachmentsPreview'));
const PreviewAttachmentsContext = createContext(null);

const getPreviewAttachmentsProps = ({ options, extra }) => ({
  extra: extra || {},
  options,
  onClose: options?.closeCallback,
});

function AttachmentsPreviewHolder(props) {
  return (
    <Suspense fallback={null}>
      <LoadableAttachmentsPreview {...props} />
    </Suspense>
  );
}

export function openPreviewAttachments(open, options, extra) {
  return openFunctionWrapComponent(open, AttachmentsPreviewHolder, { options, extra }, getPreviewAttachmentsProps);
}

export function usePreviewAttachments() {
  const parentPreview = useContext(PreviewAttachmentsContext);
  const zIndex = useContext(ZIndexContext);
  const sharesParent = !!parentPreview && parentPreview.zIndex === zIndex;
  const { open, holder } = useFunctionWrapComponent(AttachmentsPreviewHolder, getPreviewAttachmentsProps);
  const mounted = useRef(!sharesParent);

  useEffect(() => {
    mounted.current = !sharesParent;
    return () => {
      mounted.current = false;
    };
  }, [sharesParent]);

  const openPreviewAttachments = useCallback(
    (options, extra) => {
      if (mounted.current) return open({ options, extra });
    },
    [open],
  );

  // 同一列表共享预览 holder；进入更深的 Modal/Popover 后必须使用当前层的 holder。
  if (sharesParent) {
    return { open: parentPreview.open, holder: null };
  }

  return { open: openPreviewAttachments, holder };
}

export function PreviewAttachmentsProvider({ children }) {
  const { open, holder } = usePreviewAttachments();
  const zIndex = useContext(ZIndexContext);
  const value = useMemo(() => ({ open, zIndex }), [open, zIndex]);

  return (
    <PreviewAttachmentsContext.Provider value={value}>
      {holder}
      {children}
    </PreviewAttachmentsContext.Provider>
  );
}

export const transformQiniuUrl = (file, options = {}) => {
  options = {
    index: 0,
    attachments: [],
    showThumbnail: true,
    hideFunctions: options.disableDownload ? ['editFileName', 'download', 'share', 'saveToKnowlege'] : ['editFileName'],
    ...options,
  };

  if (typeof file === 'string') {
    options.attachments = [
      {
        previewAttachmentType: 'QINIU',
        name: options.name || _l('图片预览'),
        path: file,
        privateDownloadUrl: file,
        ext: options.ext || (file.match(/\.(\w+)$/) || '')[1],
      },
    ];
  } else if (typeof file === 'object' && file.length) {
    options.attachments = file.map(f => ({
      previewAttachmentType: 'QINIU',
      name: _l('图片预览') + ((f.match(/\.(\w+)$/) || '')[1] || ''),
      path: f,
      ext: options.ext || (f.match(/\.(\w+)$/) || '')[1],
    }));
  }

  return options;
};
