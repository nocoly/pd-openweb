import React, { Fragment, useEffect, useRef, useState } from 'react';
import { Popup } from 'antd-mobile';
import styled from 'styled-components';
import { LoadDiv, UserName } from 'ming-ui';
import { Button, Checkbox, Input, Modal } from 'ming-ui/antd-components';
import { MobilePersonalInfo } from 'ming-ui/antd-mobile-components';
import useFunctionWrapComponent from 'ming-ui/hooks/useFunctionWrapComponent';
import chatbotApi from 'src/pages/workflow/apiV2/chatbot';
import { browserIsMobile } from 'src/utils/platform/browser/device';

const PopupWrapper = styled.div`
  padding: 16px;
  .footerBtns {
    display: flex;
    gap: 5px;
    margin-top: 20px;
  }
`;

const MOBILE_TEXTAREA_STYLE = { minHeight: 370, maxHeight: 370 };
const DESKTOP_TEXTAREA_STYLE = { minHeight: 110, maxHeight: 200 };

const getTextInfo = () => ({
  1: { title: _l('反馈'), desc: _l('请描述遇到的问题，反馈将通知对话机器人设计者'), okText: _l('发送') },
  2: {
    title: _l('反馈给平台'),
    desc: _l('描述使用过程中遇到的问题，提交反馈至平台，会自动收集提问、AI 回答、工具请求参数，不会收集具体业务数据。'),
    okText: _l('提交'),
  },
});

function GetHelp(props) {
  const { onClose, type = 1, chatbotId, messageId, instanceId, flowNodeId } = props; //type: 1: 用户反馈 2: 管理员反馈
  const [loading, setLoading] = useState(type === 1);
  const [owner, setOwner] = useState({});
  const [content, setContent] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedbackToPlatform, setFeedbackToPlatform] = useState(true);
  const [personalInfoVisible, setPersonalInfoVisible] = useState(false);
  const isMobile = browserIsMobile();
  const textareaRef = useRef();
  const textInfo = getTextInfo();
  const showPlatformFeedback = type === 1 && window.platformENV.isPlatform && !window.platformENV.isLocal;
  const platformFeedbackCheckbox = showPlatformFeedback ? (
    <Checkbox checked={feedbackToPlatform} onChange={event => setFeedbackToPlatform(event.target.checked)}>
      {_l('反馈给平台')}
    </Checkbox>
  ) : null;

  useEffect(() => {
    let focusTimer;
    let mounted = true;

    const init = async () => {
      if (type === 1) {
        const res = await chatbotApi.getOwner({ chatbotId });
        if (!mounted) return;

        res && setOwner(res);
        setLoading(false);
      }

      focusTimer = setTimeout(() => {
        textareaRef.current?.focus();
      }, 100);
    };

    init();

    return () => {
      mounted = false;
      clearTimeout(focusTimer);
    };
  }, [chatbotId, type]);

  const onSubmit = () => {
    setSubmitting(true);
    const opinion = content.trim();
    chatbotApi
      .feedback(
        type === 1
          ? { chatbotId, messageId, opinion, feedbackToPlatform: !!showPlatformFeedback && feedbackToPlatform }
          : { chatbotId, instanceId, flowNodeId, opinion },
      )
      .then(res => {
        setSubmitting(false);
        if (res) {
          alert(_l('反馈成功'));
          onClose();
        }
      })
      .catch(() => setSubmitting(false));
  };

  const renderContent = () => {
    if (loading) {
      return <LoadDiv />;
    }

    return (
      <Fragment>
        <div className="mBottom20">
          <span>{textInfo[type].desc}</span>
          {type === 1 && (
            <span onClick={() => isMobile && setPersonalInfoVisible(true)}>
              <UserName
                disabled={isMobile || md.global.Account.accountId?.startsWith('a#')}
                className="mLeft5"
                projectId={owner.companyId}
                user={{ userName: `@${owner.fullName}`, accountId: owner.accountId }}
                chatButton={location.href.indexOf('embed/chatbot') === 0}
              />
            </span>
          )}
          {isMobile && personalInfoVisible && (
            <MobilePersonalInfo
              visible
              accountId={owner.accountId}
              projectId={owner.companyId}
              onClose={() => setPersonalInfoVisible(false)}
            />
          )}
        </div>
        <Input.TextArea
          autoSize
          ref={textareaRef}
          style={isMobile ? MOBILE_TEXTAREA_STYLE : DESKTOP_TEXTAREA_STYLE}
          placeholder={_l('请输入描述')}
          value={content}
          onChange={event => setContent(event.target.value)}
        />
      </Fragment>
    );
  };

  return isMobile ? (
    <Popup visible className="mobileModal topRadius" onMaskClick={onClose}>
      <PopupWrapper>
        <div className="Font17 bold mTop8 mBottom12">{textInfo[type].title}</div>
        {renderContent()}
        {showPlatformFeedback && <div className="mTop20">{platformFeedbackCheckbox}</div>}
        <div className="footerBtns">
          <Button color="primary" variant="link" shape="round" className="flex" onClick={onClose}>
            {_l('取消')}
          </Button>
          <Button
            type="primary"
            className="flex"
            shape="round"
            loading={submitting}
            disabled={!content.trim()}
            onClick={onSubmit}
          >
            {textInfo[type].okText}
          </Button>
        </div>
      </PopupWrapper>
    </Popup>
  ) : (
    <Modal
      open
      mask={{ closable: true }}
      keyboard
      width={660}
      title={textInfo[type].title}
      cancelButtonProps={{ style: { display: 'none' } }}
      onCancel={onClose}
      okText={textInfo[type].okText}
      okDisabled={!content.trim()}
      confirmLoading={submitting}
      onOk={onSubmit}
      footerLeftElement={platformFeedbackCheckbox}
    >
      {renderContent()}
    </Modal>
  );
}

export default function useGetHelp() {
  return useFunctionWrapComponent(GetHelp);
}
