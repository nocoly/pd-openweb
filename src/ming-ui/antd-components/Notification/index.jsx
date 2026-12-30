import React from 'react';
import notification from 'antd/es/notification';
import cx from 'classnames';
import styled from 'styled-components';
import useNotificationMotion from './useNotificationMotion';
import './index.less';

const DefaultBtn = styled.div`
  max-width: 120px;
  padding: 0 12px;
  line-height: 32px;
  text-overflow: ellipsis;
  white-space: nowrap;
  overflow: hidden;
  color: var(--color-primary);
  text-align: center;
  cursor: pointer;
  background: var(--color-background-secondary);
  &:hover {
    background: var(--color-background-hover);
  }
`;

const defaultClass = 'hap-notification';

const defaultProps = {
  placement: 'bottomLeft',
  duration: 5,
  bottom: 30,
};

function getIconName(type = 'success') {
  return (
    {
      success: 'check_circle',
      error: 'cancel',
      warning: 'error1',
      info: 'info',
    }[type] || ''
  );
}

function NotificationContent({ children, className, observeMotion }) {
  const ref = useNotificationMotion(observeMotion);

  return (
    <div ref={ref} className={className} title={typeof children === 'string' ? children : ''}>
      {children}
    </div>
  );
}

function NotificationIcon({ loading, type, color, observeMotion }) {
  const ref = useNotificationMotion(observeMotion);

  if (loading) {
    return (
      <div ref={ref} className="notificationIconWrap">
        <i className="icon-loading_button"></i>
      </div>
    );
  }

  return <i ref={ref} className={`${type} icon-${getIconName(type)}`} style={{ color }}></i>;
}

const getProps = (props, type = 'success') => {
  const { className, btnText, onBtnClick, loading, message, title, description, color, btn, actions, ...rest } = props;
  const notificationTitle = title ?? message;
  const notificationActions =
    actions ?? btn ?? (btnText ? <DefaultBtn onClick={onBtnClick}>{btnText}</DefaultBtn> : undefined);

  // 如果使用默认样式，传入按钮文字, 否则传入自定义按钮
  return {
    ...defaultProps,
    icon: (
      <NotificationIcon
        loading={loading}
        type={type}
        color={color}
        observeMotion={!notificationTitle && !description}
      />
    ),
    style: { borderTopColor: color },
    ...rest,
    actions: notificationActions,
    title: notificationTitle && (
      <NotificationContent className="ellipsis" observeMotion>
        {notificationTitle}
      </NotificationContent>
    ),
    description: description && (
      <NotificationContent className="notificationDescription" observeMotion={!notificationTitle}>
        {description}
      </NotificationContent>
    ),
    className: cx(defaultClass, type, className),
    closeIcon: <i className="closeNotice icon-close"></i>,
    onClose: () => {
      // 多窗口关闭
      if (props.key && window.platformENV.isHap) {
        window.mdyAPI(
          '',
          '',
          {
            accountId: md.global.Account.accountId,
            noticeId: props.key,
            type: props.removeReadType ? undefined : 3,
          },
          {
            ajaxOptions: {
              type: 'GET',
              url: `${md.global.Config.MdNoticeServer}/notice/read`,
            },
          },
        );
      }
    },
  };
};

const Notification = {
  ...notification,
  success(props) {
    return notification.success(getProps(props, 'success'));
  },
  error(props) {
    return notification.error(getProps(props, 'error'));
  },
  info(props) {
    return notification.info(getProps(props, 'info'));
  },
  warn(props) {
    return notification.warning(getProps(props, 'warning'));
  },
  warning(props) {
    return notification.warning(getProps(props, 'warning'));
  },
  close(key) {
    return notification.destroy(key);
  },
};

export default Notification;
