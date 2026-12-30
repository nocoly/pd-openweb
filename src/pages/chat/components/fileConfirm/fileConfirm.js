import React, { Component } from 'react';
import moment from 'moment';
import { Input, Modal } from 'ming-ui/antd-components';
import useFunctionWrapComponent from 'ming-ui/hooks/useFunctionWrapComponent';
import { formatFileSize } from 'src/utils/core/file';
import { getClassNameByExt } from 'src/utils/domain/file/classification';
import RegExpValidator from 'src/utils/domain/validation/expression';
import './style.less';

const FILE_NAME_INPUT_STYLE = { width: 334 };
const PREVIEW_STYLE = { display: 'block' };
const ILLEGAL_CHARACTERS = ['\\', '/', ':', '*', '?', '"', '<', '>', '|'];

class FileConfirmDialog extends Component {
  constructor(props) {
    super(props);
    const { name } = props.file;
    const dotIndex = name.lastIndexOf('.');
    this.ext = dotIndex > -1 ? name.slice(dotIndex + 1).toLowerCase() : '';
    const basename = dotIndex > -1 ? name.slice(0, dotIndex) : name;
    this.state = {
      name: basename === '剪切板贴图' ? moment().format(_l('上传于YYYY-MM-DD HH时mm分')) : basename,
      preview: '',
    };
  }

  componentDidMount() {
    const { file } = this.props;

    if (RegExpValidator.fileIsPicture('.' + this.ext) && typeof FileReader !== 'undefined') {
      this.reader = new FileReader();
      this.reader.onload = () => this.setState({ preview: this.reader.result });
      this.reader.readAsDataURL(file.getNative ? file.getNative() : file);
    }
  }

  componentWillUnmount() {
    if (this.reader) {
      this.reader.onload = null;
      if (this.reader.readyState === 1) this.reader.abort();
    }
  }

  handleCancel = () => {
    if (this.finished) return;
    this.finished = true;
    const { file, callback, onClose } = this.props;

    try {
      if (typeof callback?.noFn === 'function') callback.noFn(file);
      onClose();
    } catch (error) {
      this.finished = false;
      throw error;
    }
  };

  handleUpload = (name = this.state.name) => {
    if (this.finished) return;

    if (!name.trim()) return;

    if (ILLEGAL_CHARACTERS.some(character => name.includes(character))) {
      alert(_l('名称不能包含以下字符:') + ' ' + ILLEGAL_CHARACTERS.join(' '), 3);
      return;
    }

    const { file, callback, onClose } = this.props;
    if (typeof callback?.yesFn !== 'function') return;
    this.finished = true;
    try {
      file.name = name + (this.ext ? '.' + this.ext : '');
      callback.yesFn(file);
      onClose();
      return true;
    } catch (error) {
      this.finished = false;
      throw error;
    }
  };

  render() {
    const { file, visible } = this.props;
    const { name, preview } = this.state;
    return (
      <Modal
        open={visible}
        wrapClassName="fileConfirmDialog"
        width={540}
        title={_l('上传文件')}
        closable={false}
        maskClosable={false}
        cancelText={_l('取消')}
        okText={_l('上传')}
        okButtonProps={{ disabled: !name.trim() }}
        onCancel={this.handleCancel}
        onOk={() => this.handleUpload()}
      >
        <div className="fileConfirmDialogContainer">
          <div className="filePreview">
            {preview ? (
              <div className="thumbnailCon" style={PREVIEW_STYLE}>
                <div className="thumbnail">
                  <img src={preview} onError={() => this.setState({ preview: '' })} />
                </div>
              </div>
            ) : (
              <div className={`fileIcon ${getClassNameByExt('.' + this.ext)}`} style={PREVIEW_STYLE}>
                <span className="fileSize">{formatFileSize(file.size).replace(/ /g, '')}</span>
              </div>
            )}
          </div>
          <div className="dList">
            <div className="dItem">
              <div className="itemLabel">{_l('名称')}</div>
              <div className="itemContent">
                <Input
                  autoFocus
                  style={FILE_NAME_INPUT_STYLE}
                  placeholder={_l('名称')}
                  value={name}
                  onChange={event => this.setState({ name: event.target.value })}
                  onPressEnter={event => {
                    if (event.nativeEvent.isComposing) return;
                    event.preventDefault();
                    event.stopPropagation();
                    if (this.handleUpload(event.currentTarget.value)) this.props.onRequestTextareaFocus?.();
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      </Modal>
    );
  }
}

export function useFileConfirmDialog() {
  return useFunctionWrapComponent(FileConfirmDialog);
}
