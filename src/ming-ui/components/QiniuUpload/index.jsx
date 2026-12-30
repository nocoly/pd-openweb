import React from 'react';
import _ from 'lodash';
import PropTypes from 'prop-types';
import createUploader from 'src/library/plupload/createUploader';
import RegExpValidator from 'src/utils/domain/validation/expression';

export default class QiniuUpload extends React.Component {
  static propTypes = {
    className: PropTypes.string,
    bucket: PropTypes.number,
    options: PropTypes.shape({}),
    children: PropTypes.element,
    onInit: PropTypes.func,
    onAdd: PropTypes.func,
    onUploaded: PropTypes.func,
    onUploadProgress: PropTypes.func,
    onBeforeUpload: PropTypes.func,
    onError: PropTypes.func,
    onUploadComplete: PropTypes.func,
  };

  componentDidMount() {
    const upload = this.upload;

    if (!upload) return;

    const { ownerDocument } = upload;

    const initialize = () => {
      if (!ownerDocument.documentElement.contains(upload)) return;

      this.uploadObserver?.disconnect();
      this.uploadObserver = null;
      this.initUploader();
    };

    const ownerWindow = ownerDocument.defaultView;
    // 弹层测量后可能将预渲染内容移出文档，等本次挂载提交结束再初始化上传运行时。
    this.uploadInitFrame = ownerWindow.requestAnimationFrame(() => {
      this.uploadInitFrame = null;

      if (ownerDocument.documentElement.contains(upload)) {
        initialize();
      } else {
        this.uploadObserver = new ownerWindow.MutationObserver(initialize);
        this.uploadObserver.observe(ownerDocument.documentElement, { childList: true, subtree: true });
      }
    });
    this.cancelUploadInit = () => ownerWindow.cancelAnimationFrame(this.uploadInitFrame);
  }

  initUploader() {
    const {
      options,
      onInit = () => {},
      onAdd = () => {},
      onUploaded = () => {},
      onUploadProgress = () => {},
      onBeforeUpload = () => {},
      onError = () => {},
      onUploadComplete = () => {},
      bucket,
      getTokenParam = {},
    } = this.props;

    if (this.upload) {
      this.uploader = createUploader(
        _.assign(
          {},
          {
            browse_button: this.upload,
            bucket,
            getTokenParam,
            init: {
              Init: onInit,
              FilesAdded: onAdd,
              BeforeUpload: (up, file) => {
                const fileExt = `.${RegExpValidator.getExtOfFileName(file.name)}`;
                up.settings.multipart_params = { token: file.token };
                up.settings.multipart_params.key = file.key;
                up.settings.multipart_params['x:serverName'] = file.serverName;
                up.settings.multipart_params['x:filePath'] = (file.key || '').replace(file.fileName, '');
                up.settings.multipart_params['x:fileName'] = (file.fileName || '').replace(/\.[^.]*$/, '');
                up.settings.multipart_params['x:originalFileName'] = encodeURIComponent(
                  file.name.indexOf('.') > -1 ? file.name.split('.').slice(0, -1).join('.') : file.name,
                );
                up.settings.multipart_params['x:fileExt'] = fileExt;
                onBeforeUpload(up, file);
              },
              FileUploaded: (up, file, info) => {
                onUploaded(up, file, info.response);
              },
              UploadProgress: (uploader, file) => {
                onUploadProgress(uploader, file);
              },
              UploadComplete: (up, files) => {
                onUploadComplete(up, files);
              },
              Error: (...args) => {
                onError(...args);
              },
            },
          },
          options,
        ),
      );
    }
  }

  componentWillUnmount() {
    if (this.uploadInitFrame != null) {
      this.cancelUploadInit();
      this.uploadInitFrame = null;
    }

    this.uploadObserver?.disconnect();
    this.uploadObserver = null;
    if (this.uploader) {
      this.uploader.destroy();
      this.uploader = null;
    }
  }

  render() {
    const { className, children } = this.props;
    return (
      <div className={`InlineBlock ${className || ''}`} ref={con => (this.upload = con)}>
        {children}
      </div>
    );
  }
}
