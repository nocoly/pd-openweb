import React, { Component } from 'react';
import { LoadDiv } from 'ming-ui';
import { Flex, Modal } from 'ming-ui/antd-components';
import UploadFile from './UploadFile';
import './index.less';

const UPLOAD_MODAL_STYLES = {
  container: { height: 426 },
};
const PREVIEW_STYLE = { height: 340 };

export default class DialogUpload extends Component {
  constructor(props) {
    super(props);
    this.state = {};
  }
  fileUploaded = file => {
    this.props.fileUploaded(file);
  };
  render() {
    const { visible, initialFile } = this.props;
    return (
      <Modal
        width={544}
        styles={UPLOAD_MODAL_STYLES}
        title={_l('上传Excel文件')}
        open={visible}
        onCancel={() => this.props.onCancel()}
      >
        {initialFile ? (
          <Flex vertical align="center" justify="center" gap={16} style={PREVIEW_STYLE}>
            <LoadDiv />
            <span>{initialFile.name}</span>
            <span className="textSecondary">{_l('正在解析文件')}</span>
          </Flex>
        ) : (
          <UploadFile onCancel={this.props.onCancel} fileUploaded={this.fileUploaded} />
        )}
      </Modal>
    );
  }
}
