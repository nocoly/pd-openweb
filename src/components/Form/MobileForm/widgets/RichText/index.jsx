import React, { Fragment, memo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import styled from 'styled-components';
import { RichText } from 'ming-ui';
import { PopupWrapper } from 'ming-ui/antd-mobile-components';
import { withOpeners } from 'ming-ui/hooks/useFunctionWrapComponent';
import { usePreviewAttachments } from 'src/components/previewAttachments/previewAttachments';
import { ADD_EVENT_ENUM } from 'src/utils/domain/control/formEnum';

const RichTextWrap = styled.div`
  .ck .ck-content {
    background: ${props =>
      props.$disabled ? 'var(--color-background-primary)' : 'var(--color-background-input)'} !important;
    border: ${props => (props.$disabled ? 'none' : '1px solid var(--color-border-primary)')} !important;
  }
  .ck .ck-content.ck-focused {
    background: var(--color-background-input) !important;
  }
`;

const FullscreenButton = styled.button`
  display: block;
  padding: 8px 0;
  border: 0;
  background: transparent;
  color: var(--color-text-tertiary);
  font-size: 12px;
`;

const RichTextPopup = styled(PopupWrapper)`
  .popupContentBox {
    display: flex;
    flex-direction: column;
    overflow-y: auto;
    padding: 0 12px env(safe-area-inset-bottom);

    /* 逐层传递弹层剩余高度；长内容仍由弹层滚动，避免把编辑区固定为最小高度。 */
    > ${RichTextWrap}, > ${RichTextWrap} > .autosize,
    .mobileRichTextPopupEditor,
    .mobileRichTextPopupEditor > .ck-editor,
    .mobileRichTextPopupEditor .ck-editor__main {
      display: flex;
      flex-direction: column;
      flex: 1 0 auto;
    }

    .mobileRichTextPopupEditor .ck-content,
    .mobileRichTextPopupEditor .ck-source-editing-area {
      flex: 1 0 auto;
    }

    .ck.ck-editor .ck-sticky-panel {
      display: block;
    }

    /* Popup 的 transform 会改变 fixed 定位参照，工具栏改由弹层滚动容器吸顶。 */
    .ck.ck-editor > .ck-editor__top {
      flex-shrink: 0;
      position: sticky;
      top: -1px;
      /* 顶部留白用于覆盖滚动缝隙，避免负偏移裁掉工具栏边框。 */
      padding-top: 1px;
      z-index: var(--ck-z-panel);
      background: var(--color-background-primary);
    }

    .ck-sticky-panel__placeholder {
      display: none !important;
    }

    .ck.ck-sticky-panel .ck-sticky-panel__content {
      position: static !important;
      width: 100% !important;
      margin-left: 0 !important;
      border: 0 !important;
      box-shadow: none;
    }

    .ck.ck-editor .ck-content {
      border: 0 !important;
      background: var(--color-background-primary) !important;
    }
  }
`;

const RichTextWidget = props => {
  const { openPreviewAttachments } = props;
  const {
    disabled,
    formDisabled,
    renderAsRecordInfo,
    value,
    triggerCustomEvent,
    type,
    flag,
    widgetStyle = {},
    projectId,
    appId,
    worksheetId,
    width,
    controlName,
    onChange,
  } = props;
  const { titlelayout_app = '1' } = widgetStyle;
  const displayRow = titlelayout_app === '2';

  const [popup, setPopup] = useState(null);
  const editorRef = useRef(null);
  const isRemark = type === 10010;
  const canEdit = !disabled && !formDisabled && !isRemark;
  const popupVisible = popup !== null && popup.flag === flag;
  const popupEditing = popupVisible && popup.editing && canEdit;

  const openPopup = () => {
    setPopup({ value: value || '', editing: canEdit, flag });
  };

  const closePopup = () => setPopup(null);

  const handleConfirm = () => {
    if (!canEdit) return;
    if (!popupEditing) {
      setPopup({ ...popup, editing: true });
      return;
    }

    const nextValue = editorRef.current?.table?.getData() ?? popup.value;

    if (nextValue !== (value || '')) {
      onChange(nextValue);
      triggerCustomEvent?.(ADD_EVENT_ENUM.CHANGE);
    }

    triggerCustomEvent?.(ADD_EVENT_ENUM.BLUR);
    closePopup();
  };

  const previewImage = e => {
    const target = e.target;

    // 判断是否点击的是 img
    if (target && target.tagName === 'IMG') {
      openPreviewAttachments({
        index: 0,
        attachments: [
          {
            name: controlName + '.png',
            path: target.src,
            previewAttachmentType: 'QINIU',
          },
        ],
        showThumbnail: true,
        hideFunctions: ['editFileName', 'download'],
      });
    }
  };

  return (
    <Fragment>
      <RichTextWrap
        $disabled
        onClick={event => {
          if ((canEdit || renderAsRecordInfo) && !isRemark) {
            event.preventDefault();
            openPopup();
          } else {
            previewImage(event);
          }
        }}
      >
        <RichText
          projectId={projectId}
          appId={appId}
          worksheetId={worksheetId}
          maxWidth={width}
          id={flag}
          data={value || ''}
          isRemark={isRemark}
          disabled
          minHeight={90}
          maxHeight={10000}
          autoSize={{ height: displayRow ? 'auto' : '100%' }}
        />
      </RichTextWrap>
      {!isRemark && (
        <FullscreenButton type="button" onClick={openPopup}>
          {_l('点击全屏打开')}
        </FullscreenButton>
      )}
      {popupVisible && (
        <RichTextPopup
          visible
          bodyClassName="heightPopupBody40"
          title={controlName || _l('富文本')}
          closeText={_l('关闭')}
          onClose={closePopup}
          onConfirm={canEdit ? handleConfirm : undefined}
          confirmText={popupEditing ? (renderAsRecordInfo ? _l('保存') : _l('确认')) : _l('编辑')}
        >
          <RichTextWrap $disabled={!popupEditing} onClick={popupEditing ? undefined : previewImage}>
            <RichText
              ref={editorRef}
              className="mobileRichTextPopupEditor"
              projectId={projectId}
              appId={appId}
              worksheetId={worksheetId}
              id={flag}
              data={popup.value}
              disabled={!popupEditing}
              autoFocus
              onFocus={() => triggerCustomEvent?.(ADD_EVENT_ENUM.FOCUS)}
              minHeight={90}
              maxHeight={10000}
            />
          </RichTextWrap>
        </RichTextPopup>
      )}
    </Fragment>
  );
};

RichTextWidget.propTypes = {
  disabled: PropTypes.bool,
  formDisabled: PropTypes.bool,
  renderAsRecordInfo: PropTypes.bool,
  value: PropTypes.string,
  onChange: PropTypes.func,
  triggerCustomEvent: PropTypes.func,
  type: PropTypes.number,
  flag: PropTypes.string,
  widgetStyle: PropTypes.object,
  projectId: PropTypes.string,
  appId: PropTypes.string,
  worksheetId: PropTypes.string,
  width: PropTypes.number,
  controlName: PropTypes.string,
};

export default withOpeners(memo(RichTextWidget), { openPreviewAttachments: usePreviewAttachments });
