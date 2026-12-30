import React, { Component } from 'react';
import copy from 'copy-to-clipboard';
import { Modal } from 'ming-ui/antd-components';
import useFunctionWrapComponent from 'ming-ui/hooks/useFunctionWrapComponent';
import './shareFolderOrTask.less';

export default class ShareFolderOrTask extends Component {
  static defaultProps = {
    shareUrl: '',
    shareMessage: '',
    linkText: '',
  };

  render() {
    const { shareUrl, shareMessage, linkText, onClose } = this.props;

    return (
      <Modal open wrapClassName="shareFolderOrTask" title={_l('获取链接与二维码')} onCancel={onClose}>
        <div className="qrCode">
          <img src={md.global.Config.AjaxApiUrl + 'code/CreateQrCodeImage?url=' + shareUrl} />
        </div>
        <div className="createShareDesc Font16">{shareMessage}</div>
        <div className="createShareCopy Font14">
          <span
            data-clipboard-text={shareUrl}
            onClick={() => {
              copy(shareUrl);
              alert(_l('已经复制到粘贴板，你可以使用Ctrl+V 贴到需要的地方去了哦'));
            }}
          >
            <i />
            {linkText}
          </span>
        </div>
      </Modal>
    );
  }
}

export function useShareFolderOrTaskModal() {
  return useFunctionWrapComponent(ShareFolderOrTask);
}
