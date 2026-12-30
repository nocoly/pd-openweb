import React, { Component } from 'react';
import cx from 'classnames';
import _ from 'lodash';
import { Flex, Tooltip } from 'ming-ui/antd-components';
import LoadDiv from 'ming-ui/components/LoadDiv';
import { withOpeners } from 'ming-ui/hooks/useFunctionWrapComponent';
import { usePreviewAttachments } from 'src/components/previewAttachments/previewAttachments';
import Config from 'src/pages/chat/utils/config';
import { alertIfNotUnauthorized } from 'src/utils/services/request/error';
import * as utils from '../../../utils/';
import FileMessage from '../FileMessage';
import MessageLayoutContext from '../MessageLayoutContext';
import { handleMessageFilePreview } from '../MessageToolbar';
import './index.less';

class ImageMessage extends Component {
  static contextType = MessageLayoutContext;

  constructor(props) {
    super(props);
    this.state = {
      loading: false,
      previewLoading: false,
      previewUrl: '',
      isError: false,
    };
  }
  componentDidMount() {
    const { message } = this.props;
    const { files } = message.msg;
    const previewUrl = message.kcFile ? files.url : _.get(files, 'thumbs.web_1') || files.url;
    this._isMounted = true;
    this.handleLoadImage(previewUrl)
      .then(() => {
        if (!this._isMounted) {
          return;
        }

        this.setState(
          {
            loading: true,
            previewUrl,
          },
          this.handleLayoutChange,
        );
      })
      .catch(() => {
        if (!this._isMounted) return;
        this.setState({ isError: true }, this.handleLayoutChange);
      });
  }
  componentWillUnmount() {
    this._isMounted = false;
  }
  handleLayoutChange = () => {
    if (!this._isMounted) return;
    const { session, messageLength } = this.props;

    if (this.context) {
      this.context(messageLength);
    } else {
      utils.scrollEnd(session.id, messageLength <= Config.MSG_LENGTH_MORE);
    }
  };
  handleLoadImage(url) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = resolve;
      image.onerror = reject;
      image.src = url;
    });
  }
  async handleMessageFilePreview() {
    const { message, session } = this.props;
    const { files } = message.msg;

    if (this.previewPending || (session.accountId && !session.isContact)) {
      return;
    }

    if (files.isEmotion) {
      return;
    } else if (message.kcFile) {
      this.props.openPreviewAttachments(
        {
          attachments: [message.kcFile],
          callFrom: 'kc',
          hideFunctions: ['editFileName'],
        },
        {},
      );
    } else {
      this.previewPending = true;
      this.setState({ previewLoading: true });
      try {
        await handleMessageFilePreview.call(this);
      } catch (error) {
        if (this._isMounted) {
          alertIfNotUnauthorized(error, _l('加载失败，请重试'), 2);
        }
      } finally {
        this.previewPending = false;
        if (this._isMounted) {
          this.setState({ previewLoading: false });
        }
      }
    }
  }
  render() {
    const { loading, previewLoading, previewUrl, isError } = this.state;
    const { message, session } = this.props;
    const { files } = message.msg;

    if (isError) {
      return <FileMessage message={message} session={session} />;
    }

    return (
      <div
        className={cx('Message-image', { 'Message-emotion-image': files.isEmotion, 'Message-image-loading': !loading })}
        aria-busy={previewLoading}
        onClick={this.handleMessageFilePreview.bind(this)}
      >
        {loading && message.kcFile ? (
          <Tooltip title={_l('来自知识中心')}>
            <div className="Message-image-kcIcon">
              <i className="icon icon-knowledge1" />
            </div>
          </Tooltip>
        ) : undefined}
        {loading ? (
          <img
            className={cx('Message-image-layer', { emotion: files.isEmotion })}
            src={previewUrl}
            alt={files.name}
            onLoad={this.handleLayoutChange}
          />
        ) : (
          <LoadDiv size="small" />
        )}
        {previewLoading && (
          <Flex className="Message-image-previewLoading" align="center" justify="center">
            <LoadDiv size="small" />
          </Flex>
        )}
      </div>
    );
  }
}

export default withOpeners(ImageMessage, { openPreviewAttachments: usePreviewAttachments });
