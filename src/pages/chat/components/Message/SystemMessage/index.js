import React, { Component } from 'react';
import cx from 'classnames';
import _ from 'lodash';
import { useAddFriendConfirm } from 'ming-ui/functions/addFriendConfirm';
import { withOpeners } from 'ming-ui/hooks/useFunctionWrapComponent';
import { useAddFriends } from 'src/components/addFriends';
import Constant from '../../../utils/constant';
import './index.less';

class SystemMessage extends Component {
  constructor(props) {
    super(props);
  }
  addFriend() {
    const { session } = this.props;
    this.props.openAddFriendConfirm({
      accountId: session.id,
    });
  }
  invite() {
    this.props.openAddFriends({
      selectProject: true,
      friendVisible: false,
    });
  }
  handleClick(event) {
    const { target } = event;

    if (target.tagName === 'SPAN') {
      target.classList.contains('addFriend') && this.addFriend();
      target.classList.contains('invite') && this.invite();
    }
  }
  handleResetEdit = () => {
    const { message, session } = this.props;
    const textarea = $(`#ChatPanel-${session.id}`).find('.ChatPanel-Textarea .Textarea');
    const currentValue = textarea.val();
    const onChangeChatValue = window[`onChangeChatValue-${session.id}`] || _.noop;

    if (currentValue) {
      onChangeChatValue(`${currentValue} ${message.msg.oldCon}`);
    } else {
      onChangeChatValue(message.msg.oldCon);
    }

    setTimeout(() => {
      textarea.focus();
    }, 0);
  };
  render() {
    const { message, session } = this.props;
    const isFileTransfer = session.id === 'file-transfer';
    return (
      <div className="Message-sysType">
        <div
          className={cx('Message-sysType-icon', {
            'Message-sysType-reduceIcon': message.sysType === Constant.MSGTYPE_SYSTEM_ERROR,
          })}
        >
          <i className="icon-error_outline" />
        </div>
        {'isContact' in message ? (
          <div
            onClick={this.handleClick.bind(this)}
            className="Message-sysType-text"
            dangerouslySetInnerHTML={{
              __html: _l(
                `对方不是您的联系人，可以%0或%1成为组织成员`,
                `<span class="colorPrimary Font13 pointer addFriend">${_l('添加好友')}</span>`,
                `<span class="colorPrimary Font13 pointer invite">${_l('邀请')}</span>`,
              ),
            }}
          />
        ) : (
          <div onClick={this.handleClick.bind(this)} className="Message-sysType-text">
            {message.msg.con}
          </div>
        )}
        {_.get(message.msg, 'oldCon') && message.type === Constant.MSGTYPE_TEXT && !isFileTransfer && (
          <div className="Font13 pointer colorPrimary mLeft8" onClick={this.handleResetEdit}>
            {_l('重新编辑')}
          </div>
        )}
      </div>
    );
  }
}

const SystemMessageWithOpeners = withOpeners(SystemMessage, { openAddFriendConfirm: useAddFriendConfirm });

export default function SystemMessageWithAddFriends(props) {
  const { open: openAddFriends, holder: addFriendsHolder } = useAddFriends();

  return (
    <>
      {addFriendsHolder}
      <SystemMessageWithOpeners {...props} openAddFriends={openAddFriends} />
    </>
  );
}
