import React, { Component } from 'react';
import { connect } from 'react-redux';
import cx from 'classnames';
import _ from 'lodash';
import { ScrollView } from 'ming-ui';
import { Modal } from 'ming-ui/antd-components';
import { useDialogSelectUser } from 'ming-ui/functions/dialogSelectUser';
import { withOpeners } from 'ming-ui/hooks/useFunctionWrapComponent';
import MessageLayoutContext from '../../components/Message/MessageLayoutContext';
import { useOpenCardMessage } from '../../components/Message/useOpenCardMessage';
import * as actions from '../../redux/actions';
import * as utils from '../../utils';
import * as ajax from '../../utils/ajax';
import config from '../../utils/config';
import Constant from '../../utils/constant';
import { addGroupMembers } from '../../utils/group';
import Message from '../Message';
import './index.less';

class MessageView extends Component {
  constructor(props) {
    super(props);
    this.lastScrollHeight = 0;
    // 定位、翻页和回到最新消息共用请求版本，避免旧响应写入新的消息区间。
    this.messageRequestId = 0;
    this.loadingMessages = false;
    this.pendingGotoMessageId = '';
    this.retryMessageRequest = null;
    this.messageAnchor = null;
    this.isReadingLocatedMessage = false;
    this.state = {
      isMore: true,
      loading: true,
      isBottom: true,
      topUnread: 0,
      gotoMessageId: '',
      isDownLoadingMessage: false,
      direction: 'up',
      errorParam: false,
    };
  }
  shouldComponentUpdate(nextProps) {
    const { session } = this.props;

    if (session.id === nextProps.currentSession.value) {
      return true;
    }

    return false;
  }
  componentDidMount() {
    this.isUnmounted = false;
    const { session, sessionList } = this.props;
    const topUnread = sessionList.filter(item => item.value == session.id)[0];
    const type = session.isGroup ? Constant.SESSIONTYPE_GROUP : Constant.SESSIONTYPE_USER;
    window[`scrollView-${session.id}`] = this.scrollView;
    if (!topUnread) return;
    const unreadCount = topUnread.messageCount || topUnread.count;
    this.getMessage(
      {
        type,
        id: session.id,
        num: topUnread ? (unreadCount > config.MSG_LENGTH_MORE ? unreadCount : 0) : 0,
      },
      'up',
      res => {
        res = _.isArray(res) ? res.reverse() : [];
        const isAddUnreadLine = topUnread && unreadCount;

        if (isAddUnreadLine && res[res.length - unreadCount]) {
          res[res.length - unreadCount].unreadLine = true;
        }

        if (session.accountId && !session.isContact) {
          const remind = Object.assign({}, res[res.length - 1]);
          remind.id = Date.now();
          remind.isContact = false;
          remind.sysType = Constant.MSGTYPE_SYSTEM_ERROR;
          res.push(remind);
        }

        this.props.dispatch(actions.setMessage(session.id, utils.formatMessages(res)));
      },
    );
  }
  componentWillUnmount() {
    const { session } = this.props;
    this.messageRequestId += 1;
    this.isUnmounted = true;
    this.stopMessageAnchor();
    delete window[`scrollView-${session.id}`];
  }

  componentDidUpdate(prevProps) {
    if (prevProps !== this.props) {
      const { session, sessionList, currentSession, gotoMessage } = this.props;
      const gotoMessageId = gotoMessage[session.id]; // 右侧点击了搜索消息

      // 右侧点击了搜索消息
      if (gotoMessageId) {
        this.handleGotoMessage(gotoMessageId);
        prevProps.dispatch(actions.removeGotoMessage(session.id));
      } // 打开聊天框时，有10条以上的未读消息

      // 打开聊天框时，有10条以上的未读消息
      if (currentSession && currentSession.value) {
        const topUnread = sessionList.filter(item => item.value == session.id)[0] || {};

        if (topUnread.messageCount) {
          this.setState({
            topUnread: topUnread.messageCount > config.MSG_LENGTH_MORE ? topUnread.messageCount : 0,
          });
        }
      }
    }

    const { session, messages, sessionList } = prevProps;
    const { id } = session;
    const prevMessage = messages[id];
    const newMessages = this.props.messages[id];
    const topUnread = sessionList.filter(item => item.value == id)[0] || {};
    const { direction, isDownLoadingMessage } = this.state; // 加载完新消息，存在需要查询的消息

    if (this.state.gotoMessageId) {
      this.handleGotoMessage(this.state.gotoMessageId);
      return;
    }

    // 刚加载完第一页的数据
    if (!_.isArray(prevMessage)) {
      this.handleScrollEnd();
      return;
    } // 加载一页

    if (prevMessage.length && newMessages.indexOf(prevMessage[0]) > 0 && direction == 'up') {
      const requestId = this.messageRequestId;
      setTimeout(() => {
        if (!this.scrollView || this.isUnmounted || requestId !== this.messageRequestId) return;
        const { scrollTo, getScrollInfo } = this.scrollView;
        const { scrollHeight } = getScrollInfo();
        scrollTo({
          top: scrollHeight - this.lastScrollHeight,
        });
      }, 0);
      return;
    } // 刚发送的消息 & 收到新消息

    if (newMessages.length - prevMessage.length === 1) {
      const message = newMessages[newMessages.length - 1];

      if (message.isMine) {
        isDownLoadingMessage ? this.handleBottomEnd() : this.handleScrollEnd();
      }
    } // 已经打开的窗口，有新消息

    if (newMessages.length === prevMessage.length) {
      if (topUnread.count) {
        this.handleScrollEnd();
      } else {
        const endMessage = newMessages[newMessages.length - 1] || {};
        const { type, card, isMine, id } = endMessage;

        if (isMine && type === Constant.MSGTYPE_FILE && typeof id === 'number') {
          this.handleScrollEnd();
        }

        if (
          isMine &&
          type === Constant.MSGTYPE_CARD &&
          (card.md === 'worksheet' || card.md === 'kcfile') &&
          typeof id === 'number'
        ) {
          this.handleScrollEnd();
        }
      }
    }

    if (newMessages.length - prevMessage.length >= 1 && direction == 'up') {
      this.handleScrollEnd();
    }
  }
  handleScrollEnd() {
    if (this.messageAnchor || this.pendingGotoMessageId) return;
    const { session } = this.props;
    utils.scrollEnd(session.id, true);
  }
  stopMessageAnchor = () => {
    if (!this.messageAnchor) return;
    this.messageAnchor.observer?.disconnect();
    if (this.messageAnchor.frame != null) {
      window.cancelAnimationFrame(this.messageAnchor.frame);
    }

    this.messageAnchor = null;
  };
  handleAnchorKeyDown = event => {
    if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(event.key)) {
      this.stopMessageAnchor();
    }
  };
  alignMessageAnchor = () => {
    const anchor = this.messageAnchor;
    if (!anchor) return;
    const { session, currentSession } = this.props;

    if (this.isUnmounted || currentSession.value !== session.id || !anchor.viewport.contains(anchor.element)) {
      this.stopMessageAnchor();
      return;
    }

    const { scrollTop, clientHeight } = this.scrollView.getScrollInfo();
    const messageRect = anchor.element.getBoundingClientRect();
    const viewportRect = anchor.viewport.getBoundingClientRect();
    // 超高消息对齐顶部，普通消息保持居中；每次从实际布局计算，避免累积偏移。
    const offset = messageRect.top - viewportRect.top - Math.max(0, (clientHeight - messageRect.height) / 2);
    if (Math.abs(offset) > 1) this.scrollView.scrollTo({ top: Math.max(0, scrollTop + offset) });
  };
  scheduleMessageAnchor = () => {
    const anchor = this.messageAnchor;
    if (!anchor || anchor.frame != null) return;
    anchor.frame = window.requestAnimationFrame(() => {
      if (this.messageAnchor !== anchor) return;
      anchor.frame = null;
      this.alignMessageAnchor();
    });
  };
  startMessageAnchor(id) {
    this.stopMessageAnchor();
    const { viewport } = this.scrollView.getScrollInfo();
    const element = viewport?.ownerDocument.getElementById(`Message-${id}`);
    if (!element || !viewport.contains(element)) return;
    this.isReadingLocatedMessage = true;
    const observer = new ResizeObserver(this.scheduleMessageAnchor);
    this.messageAnchor = { viewport, element, observer, frame: null };
    observer.observe(viewport);
    // 同时覆盖图片预加载占位、图片失败回退以及知识中心图片的异步布局。
    viewport.querySelectorAll('[id^="Message-"]').forEach(message => observer.observe(message));
    this.alignMessageAnchor();
  }
  handleImageLayout = messageLength => {
    if (this.messageAnchor) {
      this.scheduleMessageAnchor();
    } else if (!this.isReadingLocatedMessage && !this.pendingGotoMessageId && !this.state.isDownLoadingMessage) {
      utils.scrollEnd(this.props.session.id, messageLength <= config.MSG_LENGTH_MORE);
    }
  };
  getMessage(param, direction, onSuccess) {
    this.stopMessageAnchor();
    const requestId = ++this.messageRequestId;
    this.loadingMessages = true;
    this.pendingGotoMessageId = '';
    this.retryMessageRequest = null;
    this.setState({
      loading: true,
      errorParam: false,
      gotoMessageId: '',
      direction,
    });
    return ajax
      .getMessage(param)
      .then(res => {
        if (this.isUnmounted || requestId !== this.messageRequestId) return;
        const isMore = res.length >= config.MSG_LENGTH_MORE;
        onSuccess(res);
        if (this.isUnmounted || requestId !== this.messageRequestId) return;
        this.loadingMessages = false;
        this.setState({
          loading: false,
          ...(direction === 'up' ? { isMore } : {}),
        });
      })
      .catch(() => {
        if (this.isUnmounted || requestId !== this.messageRequestId) return;
        this.loadingMessages = false;
        this.retryMessageRequest = () => this.getMessage(param, direction, onSuccess);
        this.setState({ loading: false, errorParam: param });
      });
  }
  handleGotoMessage(id) {
    const { session, messages } = this.props;
    const currentMessage = messages[session.id] || [];
    const message = _.find(currentMessage, { id });

    if (message && message.id) {
      // 点击已加载的消息也应使尚未返回的其他定位请求失效。
      if (this.pendingGotoMessageId) {
        this.messageRequestId += 1;
        this.pendingGotoMessageId = '';
        this.loadingMessages = false;
        this.setState({ loading: false, errorParam: false });
      }

      const { gotoMessageId } = this.state;

      if (gotoMessageId) {
        this.setState({ gotoMessageId: '', isDownLoadingMessage: true });
      }

      this.startMessageAnchor(id);
      utils.highlightMessage(id);
    } else {
      if (this.pendingGotoMessageId === id) return;
      this.stopMessageAnchor();
      const requestId = ++this.messageRequestId;
      this.pendingGotoMessageId = id;
      this.loadingMessages = true;
      this.retryMessageRequest = null;
      this.setState({ loading: true, errorParam: false, gotoMessageId: '' });
      const type = session.isGroup ? Constant.SESSIONTYPE_GROUP : Constant.SESSIONTYPE_USER;
      ajax
        .getMessageById({
          msgid: id,
          type,
          id: session.id,
          num: config.MSG_LENGTH_MORE,
        })
        .then(res => {
          if (this.isUnmounted || requestId !== this.messageRequestId) return;
          this.props.dispatch(actions.resetMessage(session.id, utils.formatMessages(res)));
          this.pendingGotoMessageId = '';
          this.loadingMessages = false;
          this.setState({
            loading: false,
            isMore: true,
            isDownLoadingMessage: true,
            gotoMessageId: res.some(message => message.id === id) ? id : '',
          });
        })
        .catch(() => {
          if (this.isUnmounted || requestId !== this.messageRequestId) return;
          this.pendingGotoMessageId = '';
          this.loadingMessages = false;
          this.setState({ loading: false });
          alert(_l('加载失败，请重试'), 2);
        });
    }
  }
  handleScroll = event => {
    if (!this.scrollView || this.messageAnchor) return;
    const { scrollTop } = event;
    const { getScrollInfo } = this.scrollView;
    const { clientHeight, maxScrollTop, scrollHeight } = getScrollInfo();
    const { loading, isMore, topUnread, isDownLoadingMessage } = this.state;
    const { session, messages, bottomUnreadMessage } = this.props;
    const type = session.isGroup ? Constant.SESSIONTYPE_GROUP : Constant.SESSIONTYPE_USER;
    const messageList = messages[session.id] || [];
    const $ChatPanel = $(`#ChatPanel-${session.id}`);
    const isBottom = $ChatPanel.data('isBottom') == undefined ? true : $ChatPanel.data('isBottom');
    const bottomUnread = bottomUnreadMessage[session.id] || [];
    const diff = maxScrollTop - scrollTop;
    if (diff <= 1 && !isDownLoadingMessage) this.isReadingLocatedMessage = false;

    if (scrollTop === 0 && isMore) {
      const { time } = messageList[0] || {};

      if (this.loadingMessages || loading || !time) {
        return;
      }

      this.lastScrollHeight = scrollHeight;
      this.getMessage(
        {
          sincetime: time,
          type,
          id: session.id,
        },
        'up',
        res => {
          res = _.isArray(res) ? res.reverse() : [];
          this.props.dispatch(actions.addPageMessage(session.id, utils.formatMessages(res)));
        },
      );
    } else if (Math.ceil(scrollTop) === maxScrollTop && isDownLoadingMessage) {
      const { time } = messageList[messageList.length - 1] || {};

      if (this.loadingMessages || loading || !time) {
        return;
      }

      this.getMessage(
        {
          sincetime: time,
          type,
          id: session.id,
          direction: 1,
        },
        'down',
        res => {
          const currentMessages = this.props.messages[session.id] || [];
          const hasNewMessages = res.some(message => !currentMessages.some(current => current?.id === message.id));

          if (hasNewMessages) {
            this.props.dispatch(actions.pushPageMessage(session.id, utils.formatMessages(res)));
          } else {
            this.setState({
              isDownLoadingMessage: false,
            });
            this.props.dispatch(actions.removeBottomUnreadMessage(session.id));
          }
        },
      );
    }

    if (maxScrollTop - scrollTop > clientHeight) {
      if (topUnread) {
        this.setState({
          topUnread: 0,
        });
        this.props.dispatch(
          actions.updateSessionList({
            id: session.id,
            messageCount: 0,
          }),
        );
      }

      if (isBottom) {
        $ChatPanel.data('isBottom', false);
        $ChatPanel.find('.ChatPanel-iconBottom').removeClass('hidden');
      }
    } else if (!isBottom && !isDownLoadingMessage) {
      $ChatPanel.data('isBottom', true);
      $ChatPanel.find('.ChatPanel-iconBottom').addClass('hidden');
    }

    if (diff <= 1 && bottomUnread.length && !isDownLoadingMessage) {
      this.props.dispatch(actions.removeBottomUnreadMessage(session.id));
      this.props.dispatch(actions.pushPageMessage(session.id, utils.formatMessages(bottomUnread)));
      this.handleScrollEnd();
    }
  };
  handleBottomEnd() {
    this.stopMessageAnchor();
    this.isReadingLocatedMessage = false;
    const { isDownLoadingMessage } = this.state;

    if (isDownLoadingMessage || this.pendingGotoMessageId) {
      const { session } = this.props;
      const type = session.isGroup ? Constant.SESSIONTYPE_GROUP : Constant.SESSIONTYPE_USER;
      this.setState({ isDownLoadingMessage: false });
      this.props.dispatch(actions.removeBottomUnreadMessage(session.id));
      this.getMessage(
        {
          type,
          id: session.id,
        },
        'up',
        res => {
          res = _.isArray(res) ? res.reverse() : [];
          this.props.dispatch(actions.resetMessage(session.id, utils.formatMessages(res)));
        },
      );
    } else {
      this.handleScrollEnd();
    }
  }
  handleTopUnreadScroll() {
    const { topUnread } = this.state;
    const { session, messages, sessionList } = this.props;
    const messageList = messages[session.id] || [];
    const message = messageList[messageList.length - topUnread] || {};
    const unreadMessage = sessionList.filter(item => item.value == session.id)[0] || {};
    const atId =
      unreadMessage.messageAtlist && unreadMessage.messageAtlist.length ? unreadMessage.messageAtlist[0] : false;
    const id = atId || message.id;
    const messageEl = $(`#Message-${id}`);
    const { scrollTo, getScrollInfo } = this.scrollView;
    const { maxScrollTop } = getScrollInfo();
    const top = messageEl.position() ? messageEl.position().top : 0;
    const scrollTop = maxScrollTop - Math.abs(top);

    // 指定的消息在不在可视区
    if (top + messageEl.height() <= messageEl.height()) {
      scrollTo({
        top: scrollTop,
      });
    }

    this.setState({
      topUnread: 0,
    });
    this.props.dispatch(
      actions.updateSessionList({
        id: session.id,
        messageCount: 0,
      }),
    );
    utils.highlightMessage(id);
  }
  handleRemoveTopUnread(event) {
    event.stopPropagation();
    const { session } = this.props;
    this.setState({
      topUnread: 0,
    });
    this.props.dispatch(
      actions.updateSessionList({
        id: session.id,
        messageCount: 0,
      }),
    );
  }
  handleBottomUnreadScroll() {
    const { isDownLoadingMessage } = this.state;

    if (isDownLoadingMessage) {
      this.handleBottomEnd();
    } else {
      this.handleScrollEnd();
    }
  }
  handleAddMembers = event => {
    if (event.target.classList.contains('addMember')) {
      const { session } = this.props;
      const { isForbidInvite, isAdmin } = session;

      if (isAdmin || !isForbidInvite) {
        addGroupMembers(
          {
            id: session.id,
            type: Constant.SESSIONTYPE_GROUP,
          },
          this.props.openDialogSelectUser,
        );
      } else {
        alert(_l('当前仅允许群主及管理员邀请新成员'), 2);
        return false;
      }
    }
  };
  renderInviteMessage() {
    const { session } = this.props;
    const targetText = session.isPost ? _l('群组') : _l('聊天');
    const inviteText = _l('邀请好友');
    const hideChat = md.global.SysSettings.forbidSuites.includes('6');
    return (
      <div className="ChatPanel-InviteMessage">
        <div className="InviteMessage-icon">
          <div className="InviteMessage-iconImg" />
        </div>
        <div className="InviteMessage-title">{_l('%0创建成功', targetText)}</div>
        {!hideChat && (
          <div
            className="InviteMessage-content"
            onClick={this.handleAddMembers}
            dangerouslySetInnerHTML={{
              __html: _l('快去%0加入当前%1吧', `<span class="addMember colorPrimary">${inviteText}</span>`, targetText),
            }}
          ></div>
        )}
      </div>
    );
  }
  handleLoadMore(direction) {
    const { loading, errorParam } = this.state;
    if (this.loadingMessages || loading) return;

    if (errorParam && direction === this.state.direction && this.retryMessageRequest) {
      this.retryMessageRequest();
    } else {
      if (direction === 'up') {
        this.handleScroll({
          scrollTop: 0,
        });
      } else {
        this.handleScrollEnd();
      }
    }
  }
  renderTopInfo() {
    const { session } = this.props;
    return (
      <div>
        {session.isGroup ? (
          this.renderInviteMessage()
        ) : (
          <div className="ChatPanel-messageInfo">{_l('没有更早的历史消息了')}</div>
        )}
      </div>
    );
  }
  renderLoading(direction) {
    const { loading, errorParam } = this.state;
    return (
      <div
        className="ChatPanel-messageInfo ChatPanel-messageLoading colorPrimary"
        onClick={this.handleLoadMore.bind(this, direction)}
      >
        {errorParam && direction === this.state.direction
          ? _l('加载失败，点击重新加载')
          : loading
            ? _l('加载中...')
            : _l('加载更多')}
      </div>
    );
  }
  renderTopUnread() {
    const { session, sessionList } = this.props;
    const { topUnread } = this.state;
    const unreadMessage = sessionList.filter(item => item.value == session.id)[0] || {};
    let atId =
      unreadMessage.messageAtlist && unreadMessage.messageAtlist.length ? unreadMessage.messageAtlist[0] : false;
    const messageEl = $(`#Message-${atId}`);

    if (messageEl?.length) {
      // at 消息在可视区就清除掉
      if (messageEl.position().top + messageEl.height() >= messageEl.height()) {
        atId = null;
      }
    }

    return (
      <div
        className={cx('ChatPanel-unreadTop', { hidden: !topUnread })}
        onClick={this.handleTopUnreadScroll.bind(this)}
      >
        <span className="ChatPanel-unreadTop-content colorPrimary">
          {atId ? _l('有人@了你') : _l('%0条未读消息', topUnread)}
        </span>
        <i className="icon-delete" onClick={this.handleRemoveTopUnread.bind(this)} />
      </div>
    );
  }
  renderBottomUnread() {
    const { session, bottomUnreadMessage } = this.props;
    const bottomUnread = bottomUnreadMessage[session.id] || [];
    const message = bottomUnread[bottomUnread.length - 1];
    const { sysType } = message;
    return (
      <div className="ChatPanel-unreadBottom bgColorPrimary" onClick={this.handleBottomUnreadScroll.bind(this)}>
        {sysType ? undefined : (
          <div className="userAvatar">
            <img
              src={
                'logo' in message ? message.logo : `${window.config.AttrPath}default.png?imageView2/1/w/100/h/100/q/100`
              }
            />
          </div>
        )}
        <div className="content">{sysType ? message.msg.con : `${message.fromAccount.name}: ${message.msg.con}`}</div>
        <div className="count">{_l('%0条新消息', bottomUnread.length)}</div>
      </div>
    );
  }
  renderIconBottom() {
    return (
      <div className="ChatPanel-iconBottom icon-bottom colorPrimary hidden" onClick={this.handleBottomEnd.bind(this)} />
    );
  }
  render() {
    const { isMore, isDownLoadingMessage } = this.state;
    const { session, messages, bottomUnreadMessage } = this.props;
    const bottomUnread = bottomUnreadMessage[session.id] || [];
    const { id } = session;
    const messageList = (messages[id] || []).filter(item => _.isObject(item));
    return (
      <div
        className="ChatPanel-sessionList"
        onWheelCapture={this.stopMessageAnchor}
        onTouchStartCapture={this.stopMessageAnchor}
        onPointerDownCapture={this.stopMessageAnchor}
        onKeyDownCapture={this.handleAnchorKeyDown}
      >
        {this.renderTopUnread()}
        <ScrollView
          onScroll={this.handleScroll}
          ref={scrollView => {
            this.scrollView = scrollView;
          }}
        >
          {isMore ? this.renderLoading('up') : this.renderTopInfo()}
          <MessageLayoutContext.Provider value={this.handleImageLayout}>
            {messageList.map((item, index) => (
              <Message
                modal={this.props.modal}
                openCardMessage={this.props.openCardMessage}
                key={item.id || item.waitingId}
                message={item}
                nextMessage={messageList[index - 1] || {}}
                session={session}
                onGotoMessage={this.handleGotoMessage.bind(this)}
                onRequestTextareaFocus={this.props.onRequestTextareaFocus}
              />
            ))}
          </MessageLayoutContext.Provider>
          {isDownLoadingMessage ? this.renderLoading('down') : undefined}
        </ScrollView>
        {bottomUnread.length ? this.renderBottomUnread() : undefined}
        {this.renderIconBottom()}
      </div>
    );
  }
}

const ConnectedMessageView = connect(state => {
  const { currentSession, messages, sessionList, gotoMessage, bottomUnreadMessage } = state.chat;

  return {
    currentSession,
    messages,
    sessionList,
    gotoMessage,
    bottomUnreadMessage,
  };
})(MessageView);

const MessageViewWithOpeners = withOpeners(ConnectedMessageView, {
  openDialogSelectUser: useDialogSelectUser,
  openCardMessage: useOpenCardMessage,
});

export default React.forwardRef(function MessageViewWithModal(props, ref) {
  const [modal, contextHolder] = Modal.useModal();
  return (
    <>
      {contextHolder}
      <MessageViewWithOpeners {...props} modal={modal} ref={ref} />
    </>
  );
});
