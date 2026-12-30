import React from 'react';
import cx from 'classnames';
import PropTypes from 'prop-types';
import { UserName } from 'ming-ui';
import { Button, Tooltip } from 'ming-ui/antd-components';
import postAjax from 'src/api/post';
import PostComponent from '../postComponent';
import { PostCreationContext } from '../PostCreationProvider';
import FastCreateTaskSchedule from './fastCreateTaskSchedule';
import getPostPreviewHeight from './getPostPreviewHeight';
import PostMessage from './postMessage';

/**
 * 动态主体内容，包括动态内容和用户头像、姓名和发布到的群组
 */
class PostMain extends React.Component {
  static contextType = PostCreationContext;

  static propTypes = {
    className: PropTypes.string,
    children: PropTypes.any,
    postItem: PropTypes.object.isRequired,
    keywords: PropTypes.string,
    isSummary: PropTypes.bool,
    isReshare: PropTypes.bool,
    inlineMessage: PropTypes.bool,
    minHeight: PropTypes.number,
  };

  state = {
    isFullHeight: false,
    isOverflowing: false,
    previewHeight: undefined,
    isFastCreate: false,
    left: 0,
    top: 0,
    selectText: '',
    message: '',
  };

  postContentBodyRef = React.createRef();
  postContentInnerRef = React.createRef();

  componentDidMount() {
    this.scheduleOverflowUpdate();
    window.addEventListener('resize', this.scheduleOverflowUpdate);
    document.fonts?.addEventListener('loadingdone', this.scheduleOverflowUpdate);

    // 观察未裁切的正文，图片加载、字体和栏宽变化即使不改变外层高度也能触发重算。
    if (window.ResizeObserver) {
      this.resizeObserver = new window.ResizeObserver(this.scheduleOverflowUpdate);
      this.resizeObserver.observe(this.postContentInnerRef.current);
    }

    this.contentObserver = new MutationObserver(this.scheduleOverflowUpdate);
    this.contentObserver.observe(this.postContentInnerRef.current, {
      childList: true,
      characterData: true,
      subtree: true,
    });
  }

  componentDidUpdate(prevProps, prevState) {
    if (
      (prevState.isFullHeight && !this.state.isFullHeight) ||
      prevProps.postItem !== this.props.postItem ||
      prevProps.keywords !== this.props.keywords
    ) {
      this.scheduleOverflowUpdate();
    }
  }

  componentWillUnmount() {
    window.removeEventListener('resize', this.scheduleOverflowUpdate);
    document.fonts?.removeEventListener('loadingdone', this.scheduleOverflowUpdate);
    this.resizeObserver?.disconnect();
    this.contentObserver?.disconnect();
    cancelAnimationFrame(this.overflowFrame);
  }

  scheduleOverflowUpdate = () => {
    if (this.overflowFrame != null) return;

    this.overflowFrame = requestAnimationFrame(() => {
      this.overflowFrame = null;
      this.updateOverflowState();
    });
  };

  updateOverflowState = () => {
    const postContentBody = this.postContentBodyRef.current;
    const content = this.postContentInnerRef.current;

    if (!postContentBody || !content || this.state.isFullHeight) return;

    const style = getComputedStyle(postContentBody);
    const limit = parseFloat(style.getPropertyValue('--post-preview-limit'));
    // 详情页通过 CSS 取消高度限制，不能因预览计算重新折叠。
    const isOverflowing = style.maxHeight !== 'none' && content.getBoundingClientRect().height > limit;
    const previewHeight = isOverflowing ? getPostPreviewHeight(content, limit) : undefined;

    if (isOverflowing !== this.state.isOverflowing || previewHeight !== this.state.previewHeight) {
      this.setState({ isOverflowing, previewHeight });
    }
  };

  showMore = () => {
    this.setState({ isFullHeight: true });
  };

  hideMore = () => {
    this.setState({ isFullHeight: false });
  };

  getReplyMessage() {
    const replyID = this.props.postItem.replyID;
    const postID = this.props.postItem.postID;

    postAjax.getReplyMessage({ postID, commentID: replyID }).then(data => {
      if (data.Message) {
        this.setState({ message: data.Message });
      } else {
        this.setState({ message: _l('内容已删除') });
      }
    });
  }

  toggleCreateTaskSchedule = event => {
    const e = event || window.event;
    // Portal 内的预览事件也会沿 React 树冒泡，不能拦截正文 DOM 之外的 mouseup。
    if (!e.currentTarget.contains(e.target)) return;

    if (e.button !== 0 || this.state.isFastCreate) return; // 只左键松开时触发
    const selectedText = document
      .getSelection()
      .toString()
      .trim()
      .replace(/[\n\r]/g, '');

    if (selectedText) {
      const postContentRect = e.currentTarget.getBoundingClientRect();
      this.setState({
        isFastCreate: true,
        selectText: selectedText,
        left: e.clientX - postContentRect.left,
        top: e.clientY - postContentRect.top,
      });
    }

    e.stopPropagation();
  };

  handFastCreate = () => {
    this.setState({ isFastCreate: !this.state.isFastCreate });
  };

  render() {
    const postItem = this.props.postItem;
    let fastCreateHtml;

    if (this.state.isFastCreate) {
      fastCreateHtml = (
        <FastCreateTaskSchedule
          openCreateCalendar={this.context.openCreateCalendar}
          openCreateTask={this.context.openCreateTask}
          selectText={this.state.selectText}
          style={{ left: this.state.left, top: this.state.top }}
          handFastCreate={this.handFastCreate}
        />
      );
    }

    return (
      <div
        className={cx('postContent', this.props.className)}
        style={{ minHeight: this.props.minHeight }}
        onMouseUp={this.toggleCreateTaskSchedule}
      >
        {fastCreateHtml}
        <div className="postContentBodyContainer">
          <div
            ref={this.postContentBodyRef}
            className={cx('postContentBody', { isFullHeight: this.state.isFullHeight })}
            style={{ maxHeight: this.state.isFullHeight ? undefined : this.state.previewHeight }}
          >
            <div
              ref={this.postContentInnerRef}
              className="postContentBodyInner"
              onLoadCapture={this.scheduleOverflowUpdate}
            >
              {postItem.commentID ? (
                <span>
                  <UserName user={postItem.user} />
                  {postItem.replyMessage ? (
                    <span>
                      <span className=" Green"> {_l('回复')} </span>
                      <UserName user={postItem.replyUser} className="mRight5" />
                      <Tooltip
                        title={this.state.message || _l('加载中...')}
                        onMouseEnter={() => !this.state.message && this.getReplyMessage()}
                      >
                        <i className="colorPrimaryLight icon-replyto replyMessage" />
                      </Tooltip>
                    </span>
                  ) : undefined}
                  <span key={1}> : </span>
                </span>
              ) : undefined}
              <PostMessage
                postItem={postItem}
                keywords={this.props.keywords}
                inline={this.props.inlineMessage}
                plainText={!!postItem.commentID}
              />
            </div>
          </div>
          {this.state.isOverflowing && !this.state.isFullHeight && (
            <Button type="link" size="small" className="showMore" onClick={this.showMore}>
              {_l('更多...')}
            </Button>
          )}
        </div>

        {this.state.isOverflowing && this.state.isFullHeight && (
          <Button type="link" size="small" className="hideMore" onClick={this.hideMore}>
            {_l('收起')}
          </Button>
        )}
        {!this.props.isSummary && <PostComponent {...this.props} />}

        {this.props.children /* 转发的动态*/}
      </div>
    );
  }
}

export default PostMain;
