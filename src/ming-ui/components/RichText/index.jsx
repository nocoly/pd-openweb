import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import cx from 'classnames';
import _, { get } from 'lodash';
import { Modal } from 'ming-ui/antd-components';
import autoSize from 'ming-ui/components/AutoSize';
import { createEditorConfig, loadCkeditor } from './config';
import {
  configureFullscreenContainer,
  EMPTY_BODY_COLLECTION_CLEANUP,
  mountBodyCollectionInDialog,
  mountBodyCollectionInFullscreen,
  remountBodyCollectionInDialog,
} from './fullscreen';
import { sanitizeRichText } from './sanitize';
import UploadAdapter from './UploadAdapter';
import {
  getRichTextImagePreviewSource,
  isWordContent,
  normalizeContent,
  preventWidgetResizeRedrawRecursion,
} from './utils';
import Wrapper from './Wrapper';
import './RichText.less';

const RichText = forwardRef((props, ref) => {
  const {
    bucket,
    projectId,
    appId,
    worksheetId,
    data,
    disabled,
    onSave,
    onActualSave,
    className,
    placeholder,
    minHeight,
    showTool,
    onClickNull,
    changeSetting,
    id,
    maxWidth,
    maxHeight,
    dropdownPanelPosition,
    toolbarList,
    isRemark,
    fullscreenTitle,
    clickInit = false,
    autoFocus = false,
    width,
    onBlur = () => {},
    onFocus = () => {},
  } = props;

  const [ckeditor, setCkeditor] = useState(null);
  const [previewImageSrc, setPreviewImageSrc] = useState(null);
  const [fullscreenState, setFullscreenState] = useState(null);
  const fullscreenContainer = fullscreenState?.container;
  const fullscreenTitleContainer = fullscreenState?.titleContainer;
  const MDEditor = ckeditor && ckeditor.editorModule;
  const CKEditor = ckeditor && ckeditor.CKEditor;
  // editorDiv 是外层布局节点；editorDom 是 CKEditor React 实例。
  const editorDiv = useRef();
  const editorDom = useRef();
  const imageClickTimeoutRef = useRef(null);
  // 当前 CKEditor 外置 UI 挂载关系对应的清理函数。
  const bodyCollectionCleanupRef = useRef(EMPTY_BODY_COLLECTION_CLEANUP);
  const lastSavedContentRef = useRef(data ?? '');

  const handleFullscreenEnter = useCallback(fullscreenWrapper => {
    setFullscreenState({
      container: fullscreenWrapper,
      titleContainer: fullscreenWrapper.querySelector('[data-ck-fullscreen="menu-bar"]'),
    });
    bodyCollectionCleanupRef.current = mountBodyCollectionInFullscreen({
      cleanup: bodyCollectionCleanupRef.current,
      bodyCollectionContainer: editorDom.current?.editor?.ui?.view?.body?.bodyCollectionContainer,
      fullscreenWrapper,
    });
  }, []);

  const resetFullscreenState = useCallback(() => {
    setPreviewImageSrc(null);
    setFullscreenState(null);
  }, []);

  const handleFullscreenLeave = useCallback(() => {
    resetFullscreenState();
    bodyCollectionCleanupRef.current = remountBodyCollectionInDialog({
      cleanup: bodyCollectionCleanupRef.current,
      bodyCollectionContainer: editorDom.current?.editor?.ui?.view?.body?.bodyCollectionContainer,
      editorRoot: editorDiv.current,
    });
  }, [resetFullscreenState]);

  const handleImageDoubleClick = useCallback(event => {
    const src = getRichTextImagePreviewSource(event.target);

    if (src) {
      clearTimeout(imageClickTimeoutRef.current);
      imageClickTimeoutRef.current = null;
      setPreviewImageSrc(src);
    }
  }, []);

  useImperativeHandle(ref, () => ({
    getData: () => (disabled ? (data ?? '') : (editorDom.current?.editor?.getData() ?? data ?? '')),
    focus: () => {
      if (editorDom.current && editorDom.current.editor) {
        editorDom.current.editor.focus();
        editorDom.current.editor.model.change(writer => {
          writer.setSelection(writer.createPositionAt(editorDom.current.editor.model.document.getRoot(), 'end'));
        });
      }
    },
    blur: () => {
      const editor = editorDom.current?.editor;
      if (!editor) return;
      const viewDoc = editor.editing?.view?.document;

      if (viewDoc?.isFocused) {
        const editorElement = editor.ui?.getEditableElement?.();

        if (editorElement) {
          editorElement.blur();
        }
      }
    },
  }));

  const initEditor = useCallback(() => {
    loadCkeditor().then(component => {
      setCkeditor(component);
      setTimeout(() => {
        if (!disabled && editorDom.current?.editor) {
          editorDom.current.editor.plugins.get('FileRepository').createUploadAdapter = loader => {
            return new UploadAdapter(loader, { projectId, appId, worksheetId }, { bucket });
          };

          if (clickInit || autoFocus) {
            editorDom.current.editor.focus();
            editorDom.current.editor.model.change(writer => {
              writer.setSelection(writer.createPositionAt(editorDom.current.editor.model.document.getRoot(), 'end'));
            });
          }
        }
      }, 20);
    });
  }, [appId, autoFocus, bucket, clickInit, disabled, projectId, worksheetId]);

  useEffect(() => {
    if (!disabled && !MDEditor && !clickInit) {
      initEditor();
    }
  }, [MDEditor, clickInit, disabled, initEditor]);

  useEffect(() => {
    lastSavedContentRef.current = data ?? '';
  }, [data]);

  useEffect(
    () => () => {
      clearTimeout(imageClickTimeoutRef.current);
      bodyCollectionCleanupRef.current();
      bodyCollectionCleanupRef.current = EMPTY_BODY_COLLECTION_CLEANUP;
    },
    [],
  );

  let content;

  if (disabled || !MDEditor) {
    content = (
      <div className="ck ck-reset ck-editor ck-rounded-corners ckByHtml" role="application" dir="ltr" lang="zh-cn">
        <div className="ck ck-editor__main" role="presentation">
          <div
            className="ck-blurred ck ck-content ck-editor__editable ck-rounded-corners ck-editor__editable_inline ck-read-only"
            lang="zh-cn"
            dir="ltr"
            role="textbox"
            contentEditable={false}
            dangerouslySetInnerHTML={{ __html: sanitizeRichText(data || placeholder) }}
          />
        </div>
      </div>
    );
  } else if (CKEditor) {
    const editorConfig = createEditorConfig({
      editorModule: MDEditor,
      translations: ckeditor.translations,
      toolbarList,
      showTool,
    });

    content = (
      <CKEditor
        editor={MDEditor.ClassicEditor}
        id={id}
        config={{
          ...editorConfig,
          fullscreen: {
            ...editorConfig.fullscreen,
            onEnterCallback: handleFullscreenEnter,
            onLeaveCallback: handleFullscreenLeave,
          },
        }}
        disabled={disabled}
        data={data}
        ref={editorDom}
        onReady={editor => {
          bodyCollectionCleanupRef.current();
          const bodyCollectionContainer = editor.ui?.view?.body?.bodyCollectionContainer;
          const editableElement = editor.ui?.getEditableElement?.();
          const editorRoot = editableElement || editorDiv.current;

          // 全屏插件会移动编辑区 DOM，监听需跟随编辑区而不是 React 外层。
          if (editableElement) {
            editableElement.addEventListener('dblclick', handleImageDoubleClick);
            editor.once('destroy', () => {
              editableElement.removeEventListener('dblclick', handleImageDoubleClick);
              resetFullscreenState();
            });
          }

          configureFullscreenContainer({ editor, editorRoot });
          bodyCollectionCleanupRef.current = mountBodyCollectionInDialog({
            bodyCollectionContainer,
            editorRoot,
          });

          if (get(editorDom, 'current.editor.editing.view.document')) {
            editorDom.current.editor.editing.view.document.on('clipboardInput', (evt, clipboardEvent) => {
              const clipboardData = clipboardEvent.dataTransfer.getData('text/html');

              if (clipboardData && isWordContent(clipboardData)) {
                const userChoice = window.confirm(
                  _l(
                    '正在粘贴来自 word 文档的内容。确定后，将清除格式以纯文本粘贴；取消后，将保留格式粘贴（由于格式兼容问题可能导致内容丢失）。',
                  ),
                );

                if (userChoice) {
                  const newData = new DataTransfer();
                  newData.setData('text/plain', clipboardEvent.dataTransfer.getData('text/plain'));
                  clipboardEvent.dataTransfer = newData;
                }
              }
            });
          }

          if (editor?.plugins) {
            editor.plugins.get('FileRepository').createUploadAdapter = loader => {
              return new UploadAdapter(loader, { projectId, appId, worksheetId });
            };

            if (editor.plugins.has('WidgetResize')) {
              preventWidgetResizeRedrawRecursion(editor.plugins.get('WidgetResize'));
            }
          }

          lastSavedContentRef.current = editor.getData();
        }}
        onChange={(event, editor) => {
          const currentData = editor.getData();
          if (normalizeContent(currentData) === normalizeContent(lastSavedContentRef.current)) return;
          changeSetting && changeSetting(true);
          if (onActualSave) {
            onActualSave(currentData);
          }
        }}
        onBlur={(event, editor) => {
          window.richTextDialogIsActive = false;
          const currentData = editor.getData();

          if (normalizeContent(currentData) !== normalizeContent(lastSavedContentRef.current)) {
            changeSetting && changeSetting(true);
            if (onSave) {
              lastSavedContentRef.current = currentData;
              onSave(currentData);
            }
          }

          onBlur();
        }}
        onFocus={() => {
          setTimeout(() => {
            !showTool && $(editorDiv.current).find('.ck-sticky-panel').show();
          }, 300);
          window.richTextDialogIsActive = true;
          onFocus();
        }}
      />
    );
  }

  return (
    <>
      <Wrapper
        className={cx(className, {
          clickInit,
          disabled,
          showTool,
          editorNull: disabled && !data,
          Hand: !!onClickNull,
          remarkControl: isRemark,
        })}
        $minHeight={minHeight}
        $maxWidth={maxWidth}
        $maxHeight={maxHeight}
        $dropdownPanelPosition={dropdownPanelPosition}
        ref={editorDiv}
        onClick={event => {
          if (disabled && _.isFunction(onClickNull)) {
            const imageSource = getRichTextImagePreviewSource(event.target);

            if (imageSource && event.detail === 1) {
              clearTimeout(imageClickTimeoutRef.current);
              imageClickTimeoutRef.current = setTimeout(() => {
                imageClickTimeoutRef.current = null;
                onClickNull();
              }, 500);
            } else if (!imageSource || event.detail === 0) {
              clearTimeout(imageClickTimeoutRef.current);
              imageClickTimeoutRef.current = null;
              onClickNull();
            }
          }

          if (!disabled && !MDEditor && clickInit) {
            initEditor();
          }
        }}
        onDoubleClick={disabled || !MDEditor ? handleImageDoubleClick : undefined}
        $width={width}
      >
        {content}
      </Wrapper>
      {previewImageSrc && (
        <Modal
          open
          footer={null}
          width="min(90vw, 1000px)"
          getContainer={fullscreenContainer || undefined}
          onCancel={() => setPreviewImageSrc(null)}
        >
          <img
            src={previewImageSrc}
            alt={_l('图片预览')}
            style={{ display: 'block', maxWidth: '100%', maxHeight: '75vh', margin: 'auto' }}
          />
        </Modal>
      )}
      {fullscreenTitleContainer && fullscreenTitle
        ? createPortal(
            <div className="mdRichTextFullscreenTitle" title={fullscreenTitle}>
              {fullscreenTitle}
            </div>,
            fullscreenTitleContainer,
          )
        : null}
    </>
  );
});

export default autoSize(RichText, { onlyWidth: true });
